import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { PiReceipt, PiUserCircle } from "react-icons/pi";
import { ClientLayout } from "@/components/ClientLayout";
import { DriverTracker } from "@/components/DriverTracker";
import { OrderCard } from "@/components/OrderCard";
import { Alert, Button, EmptyState, Spinner } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { useI18n } from "@/i18n";
import { useAuth } from "@/lib/auth";
import { useGpsLocation } from "@/lib/useGpsLocation";
import { orderErrorText } from "@/lib/menu";
import { fetchMyOrders, isFinishedOrder } from "@/lib/orders";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/orders")({
  validateSearch: (search: Record<string, unknown>): { tab?: "history" } => (search["tab"] === "history" ? { tab: "history" } : {}),
  head: () => pageHead("Mes commandes", "Suivez vos commandes Dar Idtnaine, de la préparation à la livraison."), component: Page });

function Page() {
  const { t } = useI18n();
  const { tab } = Route.useSearch();
  const { user, loading } = useAuth();
  const qc = useQueryClient(); const toast = useToast();
  const [trackingIds, setTrackingIds] = useState<Set<string>>(new Set());
  const [busyId, setBusyId] = useState<string | null>(null);
  const orders = useQuery({ queryKey: ["my-orders", user?.id], enabled: !!user, refetchInterval: 20_000, queryFn: () => fetchMyOrders(user?.id ?? "") });
  const gps = useGpsLocation(!!user && !!orders.data?.some((o) => trackingIds.has(o.id) && (o.status === "picked_up" || o.status === "on_the_way")));
  const history = tab === "history";
  const current = (orders.data ?? []).filter((o) => !isFinishedOrder(o.status));
  const finished = (orders.data ?? []).filter((o) => isFinishedOrder(o.status));
  const shown = history ? finished : current;
  const tabClass = (active: boolean) => cn("inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold", active ? "bg-secondary text-secondary-foreground" : "bg-muted text-foreground hover:bg-border");
  function toggleTracking(id: string) {
    setTrackingIds((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  }
  async function cancel(id: string) {
    setBusyId(id);
    const { error } = await supabase.rpc("set_order_status", { p_order_id: id, p_status: "cancelled" });
    setBusyId(null);
    toast(error ? "error" : "success", error ? orderErrorText(t, error.message) : t.track.cancelled);
    await qc.invalidateQueries({ queryKey: ["my-orders"] });
  }
  return (
    <ClientLayout>
      <main className="mx-auto max-w-3xl px-5 py-10">
        <h1 className="mb-7 text-3xl">{t.nav.orders}</h1>
        {gps.error && <Alert tone="info">{gps.error === "denied" ? t.geo.denied : t.geo.unavailable}</Alert>}
        {loading || (user && orders.isPending) ? <Spinner label={t.common.loading} />
          : !user ? <EmptyState icon={<PiUserCircle />} title={t.account.guestTitle} body={t.account.guestBody} action={<Link to="/auth" className="inline-flex min-h-12 items-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground">{t.common.signIn}</Link>} />
          : orders.isError ? <Alert tone="error">{t.common.errorBody}</Alert>
          : orders.data?.length === 0 ? <EmptyState icon={<PiReceipt />} title={t.orders.empty} action={<Link to="/" hash="menu" className="inline-flex min-h-12 items-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground">{t.shop.browse}</Link>} />
          : <>
            <nav className="mb-6 flex flex-wrap gap-2" aria-label={t.nav.orders}>
              <Link to="/orders" className={tabClass(!history)} aria-current={!history ? "page" : undefined}>{t.orders.current}<span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">{current.length}</span></Link>
              <Link to="/orders" search={{ tab: "history" }} className={tabClass(history)} aria-current={history ? "page" : undefined}>{t.orders.history}<span className="rounded-full bg-surface px-2 py-0.5 text-xs text-foreground">{finished.length}</span></Link>
            </nav>
            {shown.length === 0 ? <p className="rounded-2xl border bg-surface p-5 text-sm text-muted-foreground">{history ? t.orders.noHistory : t.orders.noCurrent}</p> : <div className="space-y-5">{shown.map((o) => <OrderCard key={o.id} order={o} collapsible defaultCollapsed={history}>{o.status === "new" ? <Button variant="outline" block loading={busyId === o.id} onClick={() => void cancel(o.id)}>{t.track.cancel}</Button> : o.status === "picked_up" || o.status === "on_the_way" ? <>
            <Button variant="outline" block aria-expanded={trackingIds.has(o.id)} aria-controls={`driver-tracking-${o.id}`} onClick={() => toggleTracking(o.id)}>{trackingIds.has(o.id) ? t.geo.hideTracking : t.geo.trackDriver}</Button>
            {trackingIds.has(o.id) && <div id={`driver-tracking-${o.id}`}><DriverTracker order={o} /></div>}
          </> : null}</OrderCard>)}</div>}
          </>}
      </main>
    </ClientLayout>
  );
}
