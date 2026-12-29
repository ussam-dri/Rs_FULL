import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { OrderCard } from "@/components/OrderCard";
import { Alert, Button, Card, Spinner } from "@/components/ui";
import { useI18n, pick } from "@/i18n";
import { formatDH } from "@/lib/format";
import { fetchHistory, fetchOrderStats } from "@/lib/orders";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

const PERIODS = [["last24", 1], ["last7", 7], ["last30", 30], ["all", 0]] as const;
type Period = (typeof PERIODS)[number][0];
const PAGE = 20;

/** Finished orders with figures. `manager` shows revenue, best sellers and every delivery person; otherwise only `driverId`'s deliveries. */
export function OrderHistory({ manager, driverId }: { manager: boolean; driverId?: string }) {
  const { t, lang } = useI18n();
  const [period, setPeriod] = useState<Period>("last7");
  const [picked, setPicked] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const from = useMemo(() => {
    const days = PERIODS.find(([key]) => key === period)?.[1] ?? 7;
    return days === 0 ? "2020-01-01T00:00:00.000Z" : new Date(Date.now() - days * 86_400_000).toISOString();
  }, [period]);
  const driver = manager ? picked || null : driverId ?? null;
  const drivers = useQuery({
    queryKey: ["driver-names"], enabled: manager,
    queryFn: async () => {
      const { data, error } = await supabase.from("drivers").select("id,display_name").order("display_name").order("id");
      if (error) throw error;
      return data;
    },
  });
  const stats = useQuery({ queryKey: ["order-stats", from, driver], queryFn: () => fetchOrderStats(from, driver), placeholderData: keepPreviousData });
  const list = useQuery({ queryKey: ["order-history", from, driver, limit], queryFn: () => fetchHistory(from, driver, limit), placeholderData: keepPreviousData });
  const names = new Map((drivers.data ?? []).map((d) => [d.id, d.display_name]));
  const dayFormat = new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", timeZone: "UTC" });
  const timeFormat = new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Casablanca" });
  const s = stats.data;
  const peak = Math.max(1, ...(s?.days ?? []).map((d) => (manager ? Number(d.revenue) : d.orders)));
  const figures = s ? [
    { label: t.hist.orders, value: String(s.total) },
    { label: t.hist.delivered, value: String(s.delivered) },
    { label: t.hist.notDelivered, value: String(s.cancelled + s.failed) },
    manager ? { label: t.hist.revenue, value: formatDH(s.revenue, t.common.currency) } : { label: t.hist.cash, value: formatDH(s.cash, t.common.currency) },
  ] : [];

  return (
    <section aria-labelledby="history-title" className="space-y-6">
      <h1 id="history-title" className="text-3xl">{t.hist.title}</h1>
      <div className="flex flex-wrap items-center gap-2">
        {PERIODS.map(([key]) => (
          <button key={key} type="button" aria-pressed={period === key} onClick={() => { setPeriod(key); setLimit(PAGE); }} className={cn("min-h-11 rounded-full border px-4 text-sm font-semibold", period === key ? "border-primary bg-primary text-primary-foreground" : "bg-surface hover:bg-muted")}>{t.hist[key]}</button>
        ))}
        {manager && (
          <select aria-label={t.hist.perDriver} value={picked} onChange={(e) => { setPicked(e.target.value); setLimit(PAGE); }} className="min-h-11 rounded-full border bg-surface px-4 text-sm">
            <option value="">{t.hist.allDrivers}</option>
            {(drivers.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.display_name}</option>)}
          </select>
        )}
      </div>
      {stats.isPending ? <Spinner label={t.common.loading} /> : stats.isError || !s ? <Alert tone="error">{t.common.errorBody}</Alert> : <>
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {figures.map((f) => <div key={f.label} className="rounded-2xl border bg-surface p-4 shadow-soft"><dt className="text-xs text-muted-foreground">{f.label}</dt><dd className="mt-1 text-2xl font-semibold">{f.value}</dd></div>)}
        </dl>
        <div className="grid gap-6 lg:grid-cols-2">
          {s.days.length > 0 && <Card>
            <h2 className="mb-4 text-xl">{t.hist.perDay}</h2>
            <ul className="space-y-2 text-sm">
              {[...s.days].reverse().map((d) => {
                const value = manager ? Number(d.revenue) : d.orders;
                return (
                  <li key={d.day} className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-3">
                    <span className="text-muted-foreground">{dayFormat.format(new Date(`${d.day}T12:00:00Z`))}</span>
                    <span className="h-3 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${Math.round((value / peak) * 100)}%` }} /></span>
                    <span className="font-semibold">{manager ? formatDH(d.revenue, t.common.currency) : d.orders} <span className="font-normal text-muted-foreground">{manager ? `· ${d.orders}` : ""}</span></span>
                  </li>
                );
              })}
            </ul>
          </Card>}
          {manager && s.top_items.length > 0 && <Card>
            <h2 className="mb-4 text-xl">{t.hist.topItems}</h2>
            <ol className="space-y-2 text-sm">{s.top_items.map((item) => <li key={item.name_fr} className="flex justify-between gap-3"><span className="min-w-0 truncate">{pick(item, "name", lang)}</span><span className="shrink-0 font-semibold">× {item.quantity}</span></li>)}</ol>
          </Card>}
          {manager && s.drivers.length > 0 && <Card>
            <h2 className="mb-4 text-xl">{t.hist.perDriver}</h2>
            <div className="overflow-x-auto"><table className="w-full text-start text-sm">
              <thead><tr className="text-xs text-muted-foreground"><th className="pb-2 text-start font-medium">{t.geo.driver}</th><th className="pb-2 text-end font-medium">{t.hist.delivered}</th><th className="pb-2 text-end font-medium">{t.hist.failed}</th><th className="pb-2 text-end font-medium">{t.hist.cash}</th></tr></thead>
              <tbody>{s.drivers.map((d) => <tr key={d.id} className="border-t"><td className="py-2 font-semibold">{d.name}</td><td className="py-2 text-end">{d.delivered}</td><td className="py-2 text-end">{d.failed}</td><td className="py-2 text-end">{formatDH(d.cash, t.common.currency)}</td></tr>)}</tbody>
            </table></div>
          </Card>}
        </div>
      </>}
      {list.isPending ? <Spinner label={t.common.loading} /> : list.isError ? <Alert tone="error">{t.common.errorBody}</Alert>
        : list.data.length === 0 ? <Card><p className="text-sm text-muted-foreground">{t.hist.empty}</p></Card>
        : <div className="space-y-5">
          {list.data.map((o) => {
            const driverName = o.driver_id ? names.get(o.driver_id) : undefined;
            return (
              <OrderCard key={o.id} order={o} staff>
                {manager && driverName && <p className="text-sm"><span className="text-muted-foreground">{t.geo.driver} :</span> <span className="font-semibold">{driverName}</span></p>}
                {o.status === "delivered" && <p className="text-sm">{t.hist.cash} : <span className="font-semibold">{formatDH(o.cash_collected, t.common.currency)}</span>{o.delivered_at ? <span className="text-muted-foreground"> · {t.hist.deliveredAt} {timeFormat.format(new Date(o.delivered_at))}</span> : null}</p>}
              </OrderCard>
            );
          })}
          {list.data.length >= limit && <Button block variant="outline" loading={list.isFetching} onClick={() => setLimit((n) => n + PAGE)}>{t.hist.more}</Button>}
        </div>}
    </section>
  );
}
