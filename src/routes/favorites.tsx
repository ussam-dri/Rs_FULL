import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PiHeart } from "react-icons/pi";
import { ClientLayout } from "@/components/ClientLayout";
import { ItemSheet } from "@/components/ItemSheet";
import { useMenuOffers } from "@/lib/useMenuOffers";
import { MenuCard } from "@/components/MenuCard";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { useI18n } from "@/i18n";
import { useAuth } from "@/lib/auth";
import { useFavorites } from "@/lib/favorites";
import { menuQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/favorites")({
  head: () => pageHead("Favoris", "Retrouvez vos plats préférés de Dar Idtnaine, Bensergao, Agadir."),
  loader: ({ context }) => context.queryClient.ensureQueryData(menuQuery),
  component: Page,
  pendingComponent: () => <div className="mx-auto max-w-6xl p-8"><Skeleton className="h-44" /></div>,
  errorComponent: ({ reset }) => {
    const { t } = useI18n(); const router = useRouter();
    return <ErrorState title={t.common.errorTitle} body={t.common.errorBody} retryLabel={t.common.retry} onRetry={() => { void router.invalidate(); reset(); }} />;
  },
  notFoundComponent: () => <div>Dar Idtnaine</div>,
});

function Page() {
  const { t } = useI18n();
  const { user } = useAuth();
  const { data: menu } = useSuspenseQuery(menuQuery);
  const { ids } = useFavorites();
  const offerState = useMenuOffers();
  const [openId, setOpenId] = useState<string | null>(null);
  const items = menu.items.filter((i) => ids.includes(i.id));
  const openItem = menu.items.find((i) => i.id === openId);
  return (
    <ClientLayout>
      <main className="mx-auto w-full min-w-0 max-w-6xl px-5 py-10 md:px-8">
        <h1 className="text-3xl">{t.nav.favorites}</h1>
        {!user && items.length > 0 && <p className="mt-2 text-sm text-muted-foreground">{t.fav.guestNote} <Link to="/auth" className="font-semibold text-primary underline">{t.common.signIn}</Link></p>}
        {items.length === 0
          ? <EmptyState icon={<PiHeart />} title={t.fav.emptyTitle} body={t.favorites.empty} action={<Link to="/" hash="menu" className="inline-flex min-h-12 items-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary-dark">{t.shop.browse}</Link>} />
          : <div className="mt-6 grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map((item) => <MenuCard key={item.id} menu={menu} item={item} {...offerState} onOpen={() => setOpenId(item.id)} />)}</div>}
      </main>
      {openItem && <ItemSheet key={openItem.id} menu={menu} item={openItem} {...offerState} onClose={() => setOpenId(null)} />}
    </ClientLayout>
  );
}
