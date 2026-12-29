import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { PiCopy, PiMapPin, PiNavigationArrow, PiTruck } from "react-icons/pi";
import { MapView, type MapPoint } from "@/components/MapView";
import { OrderCard } from "@/components/OrderCard";
import { OrderHistory } from "@/components/OrderHistory";
import { Alert, Button, EmptyState, Field, Spinner } from "@/components/ui";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { useToast } from "@/components/Toast";
import { useI18n } from "@/i18n";
import { formatDH } from "@/lib/format";
import { coordinateText, copyCoordinates, googleMapsDirections, type Coords } from "@/lib/geo";
import { orderErrorText } from "@/lib/menu";
import { fetchOpenOrders, restaurantQuery, type OrderRow, type OrderStatus } from "@/lib/orders";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

const SEND_EVERY_MS = 15_000;

export function DriverPage({ userId, history, path }: { userId: string; history: boolean; path: "/ow/delvery" | "/ow/delivery" }) {
  const { t } = useI18n();
  const qc = useQueryClient(); const toast = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cash, setCash] = useState<Record<string, string>>({});
  const [reason, setReason] = useState<Record<string, string>>({});
  const [me, setMe] = useState<Coords | null>(null);
  const [locationOff, setLocationOff] = useState(false);
  const lastSent = useRef(0);
  const self = useQuery({
    queryKey: ["driver-self", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("drivers").select("id").eq("user_id", userId).eq("is_active", true).maybeSingle();
      if (error) throw error;
      return data?.id ?? null;
    },
  });
  const driverId = self.data ?? null;
  const orders = useQuery({ queryKey: ["driver-orders", driverId], enabled: !!driverId && !history, refetchInterval: 10_000, queryFn: () => fetchOpenOrders(driverId ?? "") });
  const restaurant = useQuery(restaurantQuery);

  // While this page is open, the phone's position is sent to the restaurant every few seconds.
  useEffect(() => {
    if (!driverId) return;
    if (!("geolocation" in navigator)) { setLocationOff(true); return; }
    const watch = navigator.geolocation.watchPosition((p) => {
      const here = { lat: p.coords.latitude, lng: p.coords.longitude };
      setMe(here); setLocationOff(false);
      if (Date.now() - lastSent.current < SEND_EVERY_MS) return;
      lastSent.current = Date.now();
      // The request is only sent once it is awaited or chained.
      void supabase.rpc("set_driver_location", { p_latitude: here.lat, p_longitude: here.lng }).then(({ error }) => { if (error) lastSent.current = 0; });
    }, () => setLocationOff(true), { enableHighAccuracy: true, maximumAge: 10_000, timeout: 30_000 });
    return () => navigator.geolocation.clearWatch(watch);
  }, [driverId]);

  async function copyDestination(coords: Coords) {
    try { await copyCoordinates(coords); toast("success", t.geo.copied); }
    catch { toast("error", t.geo.copyFailed); }
  }

  async function move(order: OrderRow, status: OrderStatus) {
    setBusyId(order.id);
    const raw = (cash[order.id] ?? String(order.total)).trim();
    const amount = raw === "" ? NaN : Number(raw.replace(",", "."));
    const note = (reason[order.id] ?? "").trim();
    const { error } = await supabase.rpc("set_order_status", {
      p_order_id: order.id, p_status: status,
      ...(status === "delivered" && Number.isFinite(amount) ? { p_cash_collected: amount } : {}),
      ...(status === "failed" && note ? { p_note: note } : {}),
    });
    setBusyId(null);
    if (error) toast("error", orderErrorText(t, error.message));
    await qc.invalidateQueries({ queryKey: ["driver-orders"] });
  }

  const points: MapPoint[] = [];
  if (restaurant.data) points.push({ id: "restaurant", ...restaurant.data, kind: "restaurant", label: t.geo.restaurant });
  for (const o of orders.data ?? []) if (o.latitude != null && o.longitude != null) points.push({ id: o.id, lat: o.latitude, lng: o.longitude, kind: "customer", label: `#${o.order_number}` });
  if (me) points.push({ id: "me", ...me, kind: "driver", label: t.geo.you });
  const tab = (active: boolean) => cn("flex min-h-11 items-center rounded-full border px-5 text-sm font-semibold", active ? "border-primary bg-primary text-primary-foreground" : "bg-surface hover:bg-muted");

  return (
    <main className="mx-auto max-w-lg px-5 py-8">
      <div className="mb-5 flex items-center justify-between gap-3"><p className="font-display text-2xl">{t.driver.title}</p><LanguageSwitch tone="light" /></div>
      <nav className="mb-6 flex gap-2" aria-label={t.driver.title}>
        <Link to={path} search={{}} className={tab(!history)}>{t.hist.live}</Link>
        <Link to={path} search={{ tab: "history" }} className={tab(history)}>{t.hist.title}</Link>
      </nav>
      {self.isPending ? <Spinner label={t.common.loading} /> : self.isError ? <Alert tone="error">{t.common.errorBody}</Alert>
        : !driverId ? <EmptyState icon={<PiTruck />} title={t.driver.noDeliveries} action={<Link to="/" className="text-primary">{t.common.home}</Link>} />
        : history ? <OrderHistory manager={false} driverId={driverId} />
        : <div className="space-y-5">
          <h1 className="sr-only">{t.hist.live}</h1>
          <p className={cn("flex items-start gap-2 text-sm", locationOff ? "text-danger" : "text-muted-foreground")}><PiMapPin size={18} className="mt-0.5 shrink-0" aria-hidden="true" /><span>{locationOff ? t.geo.sharingOff : t.geo.sharing}</span></p>
          {orders.isPending ? <Spinner label={t.common.loading} /> : orders.isError ? <Alert tone="error">{t.common.errorBody}</Alert>
            : orders.data.length === 0 ? <EmptyState icon={<PiTruck />} title={t.driver.noDeliveries} action={<Link to="/" className="text-primary">{t.common.home}</Link>} />
            : <>
              <MapView points={points} className="h-72" />
              {orders.data.map((o) => (
                <OrderCard key={o.id} order={o} staff>
                  {o.latitude != null && o.longitude != null && <div className="space-y-1">
                    <div className="flex flex-wrap gap-3">
                      <a href={googleMapsDirections({ lat: o.latitude, lng: o.longitude })} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center gap-2 text-sm font-semibold text-primary"><PiNavigationArrow size={18} aria-hidden="true" />{t.geo.route}</a>
                      <Button variant="ghost" size="sm" onClick={() => void copyDestination({ lat: o.latitude!, lng: o.longitude! })}><PiCopy size={18} aria-hidden="true" />{t.geo.copy}</Button>
                    </div>
                    <p dir="ltr" className="select-all text-xs text-muted-foreground">{coordinateText({ lat: o.latitude, lng: o.longitude })}</p>
                  </div>}
                  <p className="text-sm font-semibold">{t.deliver.collect} : {formatDH(o.total, t.common.currency)}</p>
                  {o.status === "ready" && <Button block loading={busyId === o.id} onClick={() => void move(o, "picked_up")}>{t.deliver.pickedUp}</Button>}
                  {o.status === "picked_up" && <Button block loading={busyId === o.id} onClick={() => void move(o, "on_the_way")}>{t.deliver.onTheWay}</Button>}
                  {o.status === "on_the_way" && <>
                    <Field label={t.deliver.cash} inputMode="decimal" dir="ltr" value={cash[o.id] ?? String(o.total)} onChange={(e) => setCash((c) => ({ ...c, [o.id]: e.target.value }))} />
                    <Button block loading={busyId === o.id} onClick={() => void move(o, "delivered")}>{t.deliver.delivered}</Button>
                  </>}
                  {(o.status === "picked_up" || o.status === "on_the_way") && <>
                    <Field label={t.deliver.reason} value={reason[o.id] ?? ""} onChange={(e) => setReason((r) => ({ ...r, [o.id]: e.target.value }))} maxLength={200} />
                    <Button block variant="outline" disabled={!(reason[o.id] ?? "").trim() || busyId === o.id} onClick={() => void move(o, "failed")}>{t.deliver.failed}</Button>
                  </>}
                </OrderCard>
              ))}
            </>}
        </div>}
    </main>
  );
}
