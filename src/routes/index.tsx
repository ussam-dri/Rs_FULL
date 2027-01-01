import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PiArrowRight, PiCaretDown, PiMapPin, PiMoney, PiPhone } from "react-icons/pi";
import heroPhoto from "@/assets/restaurant-front.webp.asset.json";
import { ItemSheet } from "@/components/ItemSheet";
import { useMenuOffers } from "@/lib/useMenuOffers";
import { MenuCard } from "@/components/MenuCard";
import { ClientLayout } from "@/components/ClientLayout";
import { ErrorState, Skeleton } from "@/components/ui";
import { useI18n, pick } from "@/i18n";
import { menuQuery, storeStatusQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { formatMoroccanPhone } from "@/lib/phone";

export const Route = createFileRoute("/")({
  head: () => pageHead("Café & Restaurant"),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(menuQuery), context.queryClient.ensureQueryData(storeStatusQuery)]),
  component: Index,
  pendingComponent: () => <div className="mx-auto max-w-6xl p-8"><Skeleton className="h-72" /><Skeleton className="mt-8 h-44" /></div>,
  errorComponent: ({ reset }) => {
    const { t } = useI18n(); const router = useRouter();
    return <ErrorState title={t.common.errorTitle} body={t.common.errorBody} retryLabel={t.common.retry} onRetry={() => { void router.invalidate(); reset(); }} />;
  },
  notFoundComponent: () => <div>Dar Idtnaine</div>,
});

function Index() {
  const { t, lang } = useI18n();
  const { data: menu } = useSuspenseQuery(menuQuery);
  const { data: store } = useSuspenseQuery(storeStatusQuery);
  const offerState = useMenuOffers();
  const [openId, setOpenId] = useState<string | null>(null);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(() => new Set());
  const openItem = menu.items.find((i) => i.id === openId);
  const canOrder = store.accepting_orders && store.is_open;
  return (
    <ClientLayout home>
      <section className="relative isolate overflow-hidden bg-secondary text-secondary-foreground">
        <img src={heroPhoto.url} alt="" fetchPriority="high" width={1086} height={1448} className="absolute inset-0 -z-20 size-full object-cover object-[center_32%]" />
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-secondary/95 via-secondary/85 to-secondary/75 md:via-secondary/80 md:to-secondary/45 rtl:bg-linear-to-l" aria-hidden="true" />
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-5 pb-16 pt-10 md:px-8 md:pb-32 md:pt-24">
          <div className="min-w-0"><div className="mb-5 flex flex-wrap items-center gap-2 text-xs tracking-widest uppercase text-secondary-foreground/85"><PiMapPin size={16} />{t.app.city}<span className="mx-2 h-1 w-1 rounded-full bg-primary" /><span className="text-secondary-foreground">{canOrder ? t.status.open : store.accepting_orders ? t.status.closed : t.status.notAccepting}</span></div><h1 className="text-4xl font-medium leading-[1.15] md:text-6xl">{t.app.name}<br /><span className="text-accent">{t.app.tagline}</span></h1><p className="mt-5 max-w-lg text-sm leading-7 text-secondary-foreground/90">{t.app.description}</p><a href="#menu" className="mt-7 inline-flex min-h-12 items-center gap-6 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary-dark">{t.home.menu}<PiArrowRight size={20} className="rtl:rotate-180" /></a></div>
        </div>
      </section>
      <main className="mx-auto w-full min-w-0 max-w-6xl px-5 md:px-8">
        <div className="mt-6 grid gap-4 rounded-2xl border bg-surface p-5 shadow-soft sm:grid-cols-3 md:mt-8"><div className="flex items-center gap-3"><span className="rounded-full bg-muted p-3 text-primary"><PiMapPin size={22} /></span><div><p className="text-xs text-muted-foreground">{t.app.city}</p><p className="mt-1 text-sm font-semibold">Dar Idtnaine</p></div></div><div className="flex items-center gap-3"><span className="rounded-full bg-muted p-3 text-primary"><PiMoney size={22} /></span><p className="text-sm font-medium">{t.home.cashOnly}</p></div><a href={`tel:${store.phone ?? ""}`} className="flex min-h-11 items-center gap-3"><span className="rounded-full bg-muted p-3 text-primary"><PiPhone size={22} /></span><span className="text-sm font-semibold" dir="ltr">{formatMoroccanPhone(store.phone)}</span></a></div>
        <section id="menu" className="min-w-0 pt-10">
          <div className="mb-4 flex min-w-0 flex-wrap items-end justify-between gap-2"><h2 className="text-3xl font-medium">{t.home.menu}</h2><span className="text-xs text-muted-foreground">{t.shop.illustrative}</span></div>
          {!canOrder && <div className="mb-4 rounded-2xl bg-muted px-4 py-3 text-sm" role="status">{store.accepting_orders ? t.shop.closedNow : t.shop.paused}</div>}
          <nav aria-label={t.home.menu} className="no-scrollbar sticky top-0 z-30 -mx-5 flex gap-2 overflow-x-auto bg-background px-5 py-3 md:-mx-8 md:px-8">
            {menu.categories.map((cat) => <a key={cat.id} href={`#cat-${cat.id}`} className="flex min-h-11 shrink-0 items-center rounded-full border bg-surface px-4 text-sm font-medium hover:border-primary hover:text-primary">{pick(cat, "name", lang)}</a>)}
          </nav>
          {menu.categories.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">{t.home.emptyMenu}</p>}
          {menu.categories.map((cat) => {
            const items = menu.items.filter((i) => i.category_id === cat.id);
            if (items.length === 0) return null;
            const isExpanded = expandedCategories.has(cat.id);
            const visibleItems = isExpanded ? items : items.slice(0, 3);
            return (
              <section key={cat.id} id={`cat-${cat.id}`} className="scroll-mt-20 pt-8" aria-labelledby={`cat-title-${cat.id}`}>
                <h3 id={`cat-title-${cat.id}`} className="mb-4 text-xl font-semibold">{pick(cat, "name", lang)}</h3>
                <div id={`cat-items-${cat.id}`} className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleItems.map((item) => <MenuCard key={item.id} menu={menu} item={item} {...offerState} onOpen={() => setOpenId(item.id)} />)}
                </div>
                {items.length > 3 && (
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    aria-controls={`cat-items-${cat.id}`}
                    onClick={() => setExpandedCategories((current) => {
                      const next = new Set(current);
                      if (next.has(cat.id)) next.delete(cat.id);
                      else next.add(cat.id);
                      return next;
                    })}
                    className="mx-auto mt-4 flex min-h-11 w-fit items-center justify-center gap-2 rounded-full border bg-surface px-5 text-sm font-semibold transition-colors hover:border-primary hover:text-primary"
                  >
                    {isExpanded ? t.home.showLess : t.home.showMore}
                    <PiCaretDown className={isExpanded ? "rotate-180" : ""} aria-hidden="true" />
                  </button>
                )}
              </section>
            );
          })}
        </section>
      </main>
      {openItem && <ItemSheet key={openItem.id} menu={menu} item={openItem} {...offerState} onClose={() => setOpenId(null)} />}
    </ClientLayout>
  );
}
