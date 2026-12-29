import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PiTag } from "react-icons/pi";
import { ClientLayout } from "@/components/ClientLayout";
import { Alert, Card, EmptyState, Spinner } from "@/components/ui";
import { useI18n, pick } from "@/i18n";
import { formatDH } from "@/lib/format";
import { OfferPicture, OfferPill } from "@/components/OfferPicture";
import { getOfferImages } from "@/lib/catalog.functions";
import { fetchOffers, isRunning, offerPicture } from "@/lib/offers";
import { menuQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/offers")({
  head: () => pageHead("Offres", "Les offres en cours chez Dar Idtnaine, Café & Restaurant à Bensergao, Agadir."),
  component: Page,
});

function Page() {
  const { t, lang } = useI18n();
  const offers = useQuery({ queryKey: ["offers"], queryFn: fetchOffers, staleTime: 30_000 });
  const menu = useQuery(menuQuery);
  const loadImages = useServerFn(getOfferImages);
  const images = useQuery({ queryKey: ["offer-images"], queryFn: () => loadImages(), staleTime: 30 * 60_000 });
  const running = (offers.data ?? []).filter((o) => isRunning(o));
  const when = new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Casablanca" });
  return (
    <ClientLayout>
      <main className="mx-auto w-full min-w-0 max-w-3xl px-5 py-10">
        <h1 className="text-3xl">{t.nav.offers}</h1>
        {offers.isPending ? <Spinner label={t.common.loading} /> : offers.isError ? <div className="mt-6"><Alert tone="error">{t.common.errorBody}</Alert></div>
          : running.length === 0 ? <EmptyState icon={<PiTag />} title={t.offers.empty} action={<Link to="/" hash="menu" className="inline-flex min-h-12 items-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary-dark">{t.shop.browse}</Link>} />
          : <ul className="mt-6 space-y-4">{running.map((o) => {
            const item = o.scope === "item" ? menu.data?.items.find((i) => i.id === o.item_id) : undefined;
            const category = o.scope === "category" ? menu.data?.categories.find((c) => c.id === o.category_id) : undefined;
            const target = item ? pick(item, "name", lang) : category ? pick(category, "name", lang) : o.scope === "cart" || o.scope === "delivery" ? t.offer.wholeOrder : "";
            const description = pick(o, "description", lang);
            const picture = offerPicture(o, images.data, item?.image_url);
            return (
              <li key={o.id}><Card className="border">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
                  <div className="min-w-0">
                    <h2 className="min-w-0 break-words text-xl">{pick(o, "title", lang)}</h2>
                    {description && <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>}
                    <dl className="mt-4 space-y-1 text-sm">
                      {target && <div className="flex flex-wrap gap-x-2"><dt className="text-muted-foreground">{t.offer.appliesTo}</dt><dd className="font-semibold">{target}</dd></div>}
                      {Number(o.min_order) > 0 && <div className="flex flex-wrap gap-x-2"><dt className="text-muted-foreground">{t.shop.minOrder}</dt><dd className="font-semibold">{formatDH(o.min_order, t.common.currency)}</dd></div>}
                      {o.ends_at && <div className="flex flex-wrap gap-x-2"><dt className="text-muted-foreground">{t.offer.until}</dt><dd className="font-semibold">{when.format(new Date(o.ends_at))}</dd></div>}
                    </dl>
                  </div>
                  {picture ? <OfferPicture src={picture} offer={o} t={t} /> : <OfferPill offer={o} t={t} />}
                </div>
                <p className="mt-3 text-xs text-muted-foreground">{t.offer.auto}</p>
              </Card></li>
            );
          })}</ul>}
      </main>
    </ClientLayout>
  );
}
