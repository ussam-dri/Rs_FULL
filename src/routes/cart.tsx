import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { PiCrosshair, PiMinus, PiPlus, PiShoppingBag, PiTrash } from "react-icons/pi";
import { ClientLayout } from "@/components/ClientLayout";
import { OfferPicture, OfferPill } from "@/components/OfferPicture";
import { getOfferImages } from "@/lib/catalog.functions";
import { cartItemOffer, nextOfferBoundary } from "@/lib/cart-offers";
import { fetchOffers, offerPicture } from "@/lib/offers";
import { MapView } from "@/components/MapView";
import { Alert, Button, Card, EmptyState, ErrorState, Field, Skeleton } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { useI18n, pick } from "@/i18n";
import { useAuth } from "@/lib/auth";
import { useCart } from "@/lib/cart";
import { formatDH } from "@/lib/format";
import { deliveryAddress } from "@/lib/geo";
import { useGpsLocation } from "@/lib/useGpsLocation";
import { orderErrorText, unitPrice } from "@/lib/menu";
import { normalizeMoroccanPhone } from "@/lib/phone";
import { menuQuery, storeStatusQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { supabase } from "@/integrations/supabase/client";

type Quote = { lines: { unit_price: number; unit_discount: number; line_total: number }[]; subtotal: number; item_discount: number; offer_discount: number; delivery_fee: number; total: number; min_order: number; below_min_order: boolean };

export const Route = createFileRoute("/cart")({
  head: () => pageHead("Panier", "Votre panier Dar Idtnaine : vérifiez vos plats et commandez en livraison à Agadir, paiement à la livraison."),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(menuQuery), context.queryClient.ensureQueryData(storeStatusQuery)]),
  component: CartPage,
  pendingComponent: () => <div className="mx-auto max-w-3xl p-8"><Skeleton className="h-72" /></div>,
  errorComponent: ({ reset }) => {
    const { t } = useI18n(); const router = useRouter();
    return <ErrorState title={t.common.errorTitle} body={t.common.errorBody} retryLabel={t.common.retry} onRetry={() => { void router.invalidate(); reset(); }} />;
  },
  notFoundComponent: () => <div>Dar Idtnaine</div>,
});

function CartPage() {
  const { t, lang } = useI18n();
  const { user, profile } = useAuth();
  const { lines, ready, setQuantity, remove, clear } = useCart();
  const { data: menu } = useSuspenseQuery(menuQuery);
  const { data: store } = useSuspenseQuery(storeStatusQuery);
  const toast = useToast(); const navigate = useNavigate(); const qc = useQueryClient();
  const idempotencyKey = useRef<string | null>(null);
  const [form, setForm] = useState({ name: "", phone: "", address: "", neighbourhood: "", landmark: "", note: "", payWith: "" });
  const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const { coords, setCoords, locating, error: locationError, locate } = useGpsLocation(!!user && ready && lines.length > 0);
  const geoError = locationError === "denied" ? t.geo.denied : locationError ? t.geo.unavailable : "";
  useEffect(() => { setForm((f) => ({ ...f, name: f.name || (profile?.full_name ?? ""), phone: f.phone || (profile?.phone ?? "") })); }, [profile]);

  const [offerTime, setOfferTime] = useState(() => Date.now());
  const offers = useQuery({ queryKey: ["offers"], queryFn: fetchOffers, staleTime: 0, refetchInterval: 30_000 });
  const loadImages = useServerFn(getOfferImages);
  const images = useQuery({ queryKey: ["offer-images", offers.dataUpdatedAt], queryFn: () => loadImages(), enabled: !!offers.data, staleTime: 30_000 });
  useEffect(() => {
    const boundary = nextOfferBoundary(offers.data ?? [], Date.now());
    if (boundary === null) return;
    const timer = window.setTimeout(() => setOfferTime(Date.now()), Math.min(boundary - Date.now() + 1, 2_147_483_647));
    return () => window.clearTimeout(timer);
  }, [offers.data, offerTime]);

  const payload = lines.map((l) => ({ item_id: l.item_id, variant_id: l.variant_id, additive_ids: l.additive_ids, quantity: l.quantity, note: l.note }));
  const quote = useQuery({
    queryKey: ["quote", payload, offerTime, offers.dataUpdatedAt],
    staleTime: 0,
    refetchInterval: 30_000,
    enabled: ready && lines.length > 0,
    retry: false,
    queryFn: async () => {
      const { data, error: err } = await supabase.rpc("quote_order", { p_items: payload });
      if (err) throw new Error(err.message);
      return data as unknown as Quote;
    },
  });
  const canOrder = store.accepting_orders && store.is_open;
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || !quote.data) return;
    setError("");
    if (form.name.trim().length < 2) { setError(t.orderErrors.INVALID_NAME); return; }
    if (!normalizeMoroccanPhone(form.phone)) { setError(t.orderErrors.INVALID_PHONE); return; }
    const address = deliveryAddress(form.address, coords, t.geo.shared);
    if (address.length < 5) { setError(t.orderErrors.INVALID_ADDRESS); return; }
    const payWith = form.payWith.trim() === "" ? null : Number(form.payWith.replace(",", "."));
    if (payWith !== null && (!Number.isFinite(payWith) || payWith < quote.data.total)) { setError(t.orderErrors.PAY_WITH_TOO_LOW); return; }
    setBusy(true);
    idempotencyKey.current ??= crypto.randomUUID();
    const { error: err } = await supabase.rpc("place_order", {
      p_items: payload,
      p_customer: { full_name: form.name, phone: form.phone, address, neighbourhood: form.neighbourhood, landmark: form.landmark, delivery_note: form.note },
      p_idempotency_key: idempotencyKey.current,
      p_language: lang,
      ...(payWith !== null ? { p_pay_with: payWith } : {}),
      ...(coords ? { p_latitude: coords.lat, p_longitude: coords.lng } : {}),
    });
    setBusy(false);
    if (err) { setError(orderErrorText(t, err.message)); void qc.invalidateQueries({ queryKey: ["store-status"] }); return; }
    idempotencyKey.current = null;
    clear();
    await qc.invalidateQueries({ queryKey: ["my-orders"] });
    toast("success", t.shop.placed);
    await navigate({ to: "/orders" });
  }

  return (
    <ClientLayout>
      <main className="mx-auto w-full min-w-0 max-w-3xl px-5 py-10">
        <h1 className="mb-7 text-3xl">{t.shop.cart}</h1>
        {!ready ? <Skeleton className="h-40" /> : lines.length === 0 ? (
          <EmptyState icon={<PiShoppingBag />} title={t.shop.emptyCart} body={t.shop.emptyCartBody} action={<Link to="/" hash="menu" className="inline-flex min-h-12 items-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground">{t.shop.browse}</Link>} />
        ) : (
          <div className="space-y-5">
            <Card>
              <ul className="divide-y">
                {lines.map((line, index) => {
                  const item = menu.items.find((i) => i.id === line.item_id);
                  const variant = menu.variants.find((v) => v.id === line.variant_id);
                  const extras = menu.additives.filter((a) => line.additive_ids.includes(a.id));
                  const unit = unitPrice(menu, line);
                  const priced = quote.isError ? undefined : quote.data?.lines[index];
                  const offer = item && priced && Number(priced.unit_discount) > 0 && !offers.isError ? cartItemOffer(offers.data ?? [], item, Number(priced.unit_price)) : null;
                  const picture = offer ? offerPicture(offer, images.data, item?.image_url) ?? item?.image_url : item?.image_url;
                  const total = priced ? Number(priced.line_total) : unit === null ? null : unit * line.quantity;
                  return (
                    <li key={line.key} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-4 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        {picture && <div className="mb-3">{offer ? <OfferPicture src={picture} offer={offer} t={t} /> : <img src={picture} alt="" width={96} height={96} loading="lazy" className="h-24 w-24 rounded-2xl object-cover" />}</div>}
                        {offer && !picture && <div className="mb-2"><OfferPill offer={offer} t={t} /></div>}
                        <p className="font-semibold">{item ? pick(item, "name", lang) : t.shop.unavailable}{variant ? ` (${pick(variant, "name", lang)})` : ""}</p>
                        {extras.length > 0 && <p className="mt-1 text-xs text-muted-foreground">{extras.map((a) => pick(a, "name", lang)).join(", ")}</p>}
                        {line.note && <p className="mt-1 text-xs text-muted-foreground">{line.note}</p>}
                        <div className="mt-3 flex items-center gap-1">
                          <button type="button" aria-label={t.shop.decrease} onClick={() => setQuantity(line.key, line.quantity - 1)} className="flex h-11 w-11 items-center justify-center rounded-full border"><PiMinus aria-hidden="true" /></button>
                          <span className="w-8 text-center font-semibold">{line.quantity}</span>
                          <button type="button" aria-label={t.shop.increase} onClick={() => setQuantity(line.key, line.quantity + 1)} className="flex h-11 w-11 items-center justify-center rounded-full border"><PiPlus aria-hidden="true" /></button>
                          <button type="button" aria-label={t.shop.remove} onClick={() => remove(line.key)} className="ms-2 flex h-11 w-11 items-center justify-center rounded-full text-danger hover:bg-danger-soft"><PiTrash aria-hidden="true" /></button>
                        </div>
                      </div>
                      <div className="text-end">
                        {priced && Number(priced.unit_discount) > 0 && unit !== null && <del className="block text-xs text-muted-foreground">{formatDH(unit * line.quantity, t.common.currency)}</del>}
                        <span className={offer ? "font-bold text-primary" : "font-semibold"}>{total === null ? "" : formatDH(total, t.common.currency)}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>
            <Card>
              {quote.isError ? <Alert tone="error">{orderErrorText(t, quote.error.message)}</Alert> : !quote.data ? <Skeleton className="h-20" /> : (
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between"><dt>{t.shop.subtotal}</dt><dd>{formatDH(quote.data.subtotal, t.common.currency)}</dd></div>
                  {quote.data.item_discount + quote.data.offer_discount > 0 && <div className="flex justify-between text-success"><dt>{t.shop.discount}</dt><dd>- {formatDH(quote.data.item_discount + quote.data.offer_discount, t.common.currency)}</dd></div>}
                  <div className="flex justify-between"><dt>{t.shop.delivery}</dt><dd>{quote.data.delivery_fee === 0 ? t.shop.free : formatDH(quote.data.delivery_fee, t.common.currency)}</dd></div>
                  <div className="flex justify-between border-t pt-3 text-lg font-semibold"><dt>{t.shop.total}</dt><dd>{formatDH(quote.data.total, t.common.currency)}</dd></div>
                  {quote.data.below_min_order && <p className="text-danger">{t.shop.minOrder} : {formatDH(quote.data.min_order, t.common.currency)}</p>}
                  <p className="text-xs text-muted-foreground">{t.home.cashOnly}</p>
                </dl>
              )}
            </Card>
            {!canOrder && <Alert tone="info">{store.accepting_orders ? t.shop.closedNow : t.shop.paused}</Alert>}
            {!user ? (
              <Link to="/auth" className="flex min-h-14 items-center justify-center rounded-full bg-primary px-6 font-semibold text-primary-foreground">{t.shop.signInToOrder}</Link>
            ) : (
              <Card>
                <h2 className="mb-5 text-xl">{t.shop.checkout}</h2>
                <form onSubmit={(e) => void submit(e)} className="space-y-5" noValidate>
                  <Field label={t.auth.fullName} value={form.name} onChange={set("name")} autoComplete="name" required />
                  <Field label={t.auth.phone} value={form.phone} onChange={set("phone")} type="tel" dir="ltr" autoComplete="tel" hint={t.auth.phoneHint} required />
                  <div className="space-y-3">
                    <Button type="button" block variant="outline" loading={locating} onClick={() => void locate()}><PiCrosshair size={20} aria-hidden="true" />{t.geo.use}</Button>
                    {geoError && <Alert tone="error">{geoError}</Alert>}
                    {coords && <>
                      <p className="text-sm font-semibold text-success" role="status">{t.geo.saved}</p>
                      <MapView points={[{ id: "me", ...coords, kind: "customer", label: t.geo.you }]} className="h-48" />
                      <Button type="button" variant="ghost" size="sm" onClick={() => setCoords(null)}>{t.geo.remove}</Button>
                    </>}
                  </div>
                  <Field label={t.shop.address} value={form.address} onChange={set("address")} autoComplete="street-address" hint={coords ? t.geo.addressOptional : t.shop.addressHint} maxLength={300} required={!coords} />
                  <Field label={t.shop.neighbourhood} value={form.neighbourhood} onChange={set("neighbourhood")} maxLength={120} />
                  <Field label={t.shop.landmark} value={form.landmark} onChange={set("landmark")} maxLength={200} />
                  <Field label={t.shop.deliveryNote} value={form.note} onChange={set("note")} maxLength={300} />
                  <Field label={t.shop.payWith} value={form.payWith} onChange={set("payWith")} inputMode="decimal" dir="ltr" hint={t.shop.payWithHint} />
                  {error && <Alert tone="error">{error}</Alert>}
                  <Button block size="lg" type="submit" loading={busy} disabled={!canOrder || !quote.data || quote.data.below_min_order}>{t.shop.placeOrder}{quote.data ? ` · ${formatDH(quote.data.total, t.common.currency)}` : ""}</Button>
                </form>
              </Card>
            )}
          </div>
        )}
      </main>
    </ClientLayout>
  );
}
