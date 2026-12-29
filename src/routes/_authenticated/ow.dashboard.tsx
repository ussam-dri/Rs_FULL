import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { Logo } from "@/components/Logo";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { MapView, type MapPoint } from "@/components/MapView";
import { OrderCard } from "@/components/OrderCard";
import { MenuEditor } from "@/components/MenuEditor";
import { OrderHistory } from "@/components/OrderHistory";
import { OffersEditor } from "@/components/OffersEditor";
import { NotificationSender } from "@/components/NotificationSender";
import { Alert, Button, Card, Field, Spinner } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { useI18n } from "@/i18n";
import { orderErrorText, weekdayName } from "@/lib/menu";
import { fetchOpenOrders, restaurantQuery, type OrderRow, type OrderStatus } from "@/lib/orders";
import { supabase } from "@/integrations/supabase/client";
import { useGpsLocation } from "@/lib/useGpsLocation";
import { cn } from "@/lib/utils";

// Staff-only address: accounts without the manager role get the ordinary "not found" page.
export const Route = createFileRoute("/_authenticated/ow/dashboard")({
  validateSearch: (search: Record<string, unknown>): { tab?: "history" | "menu" | "offers" | "notify" } => {
    const tab = search["tab"];
    return tab === "history" || tab === "menu" || tab === "offers" || tab === "notify" ? { tab } : {};
  },
  beforeLoad: async ({ context }) => {
    const { data } = await supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (data !== true) throw notFound();
  },
  head: () => ({ meta: [{ title: "Dar Idtnaine" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: Dashboard,
});

type Slot = { open: string; close: string };
type Hours = Record<string, Slot[]>;
const DAYS = [1, 2, 3, 4, 5, 6, 0];
const NEXT: Partial<Record<OrderStatus, OrderStatus>> = { new: "accepted", accepted: "preparing", preparing: "ready" };

function parseHours(value: unknown): Hours {
  const out: Hours = {};
  if (typeof value !== "object" || value === null) return out;
  for (const [day, slots] of Object.entries(value)) {
    if (!Array.isArray(slots)) continue;
    out[day] = slots.flatMap((s: unknown) => {
      const slot = s as Record<string, unknown> | null;
      return slot && typeof slot["open"] === "string" && typeof slot["close"] === "string" ? [{ open: slot["open"], close: slot["close"] }] : [];
    });
  }
  return out;
}

function Dashboard() {
  const { t, lang } = useI18n();
  const qc = useQueryClient(); const toast = useToast();
  const settings = useQuery({
    queryKey: ["admin-settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("settings").select("accepting_orders,opening_hours,delivery_fee,min_order").eq("id", 1).single();
      if (error) throw error;
      return data;
    },
  });
  const orders = useQuery({ queryKey: ["admin-orders"], refetchInterval: 10_000, queryFn: () => fetchOpenOrders() });
  const drivers = useQuery({
    queryKey: ["admin-drivers"], refetchInterval: 15_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("drivers").select("id,display_name,phone,is_active,last_latitude,last_longitude,location_updated_at").order("display_name").order("id");
      if (error) throw error;
      return data;
    },
  });

  const [hours, setHours] = useState<Hours>({});
  const [fee, setFee] = useState("0"); const [minOrder, setMinOrder] = useState("0");
  const [saving, setSaving] = useState(false); const [busyId, setBusyId] = useState<string | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null); const [cancelReason, setCancelReason] = useState("");
  const [driverPhone, setDriverPhone] = useState(""); const [driverName, setDriverName] = useState(""); const [driverError, setDriverError] = useState("");
  useEffect(() => {
    if (!settings.data) return;
    setHours(parseHours(settings.data.opening_hours)); setFee(String(settings.data.delivery_fee)); setMinOrder(String(settings.data.min_order));
  }, [settings.data]);
  const hasHours = Object.values(hours).some((slots) => slots.length > 0);
  const refreshStore = async () => { await Promise.all([qc.invalidateQueries({ queryKey: ["admin-settings"] }), qc.invalidateQueries({ queryKey: ["store-status"] })]); };

  async function toggleAccepting() {
    if (!settings.data) return;
    setSaving(true);
    const { error } = await supabase.from("settings").update({ accepting_orders: !settings.data.accepting_orders }).eq("id", 1);
    setSaving(false);
    if (error) toast("error", t.errors.generic);
    await refreshStore();
  }
  async function saveSettings(e: FormEvent) {
    e.preventDefault();
    const deliveryFee = Number(fee.replace(",", ".")); const min = Number(minOrder.replace(",", "."));
    if (fee.trim() === "" || minOrder.trim() === "" || !Number.isFinite(deliveryFee) || deliveryFee < 0 || !Number.isFinite(min) || min < 0) { toast("error", t.errors.generic); return; }
    setSaving(true);
    const { error } = await supabase.from("settings").update({ opening_hours: hours, delivery_fee: deliveryFee, min_order: min }).eq("id", 1);
    setSaving(false);
    toast(error ? "error" : "success", error ? t.errors.generic : t.manage.saved);
    await refreshStore();
  }
  async function run(id: string, action: () => PromiseLike<{ error: { message: string } | null }>) {
    setBusyId(id);
    const { error } = await action();
    setBusyId(null);
    if (error) toast("error", orderErrorText(t, error.message));
    await qc.invalidateQueries({ queryKey: ["admin-orders"] });
    return !error;
  }
  async function cancel(order: OrderRow) {
    if (await run(order.id, () => supabase.rpc("set_order_status", { p_order_id: order.id, p_status: "cancelled", p_note: cancelReason }))) { setCancelId(null); setCancelReason(""); }
  }
  async function addDriver(e: FormEvent) {
    e.preventDefault(); setDriverError("");
    const { error } = await supabase.rpc("admin_add_driver", { p_phone: driverPhone, p_name: driverName });
    if (error) { setDriverError(orderErrorText(t, error.message)); return; }
    setDriverPhone(""); setDriverName(""); toast("success", t.manage.driverAdded);
    await qc.invalidateQueries({ queryKey: ["admin-drivers"] });
  }
  const setSlot = (day: number, patch: Partial<Slot> | null) => setHours((h) => {
    const current = h[String(day)]?.[0] ?? { open: "09:00", close: "22:00" };
    return { ...h, [String(day)]: patch === null ? [] : [{ ...current, ...patch }] };
  });
  const timeInput = "min-h-11 rounded-xl border bg-surface px-3 text-sm";
  const activeDrivers = (drivers.data ?? []).filter((d) => d.is_active);
  const { tab } = Route.useSearch();
  const gps = useGpsLocation(!tab);
  const restaurant = useQuery(restaurantQuery);
  const points: MapPoint[] = [];
  if (restaurant.data) points.push({ id: "restaurant", ...restaurant.data, kind: "restaurant", label: t.geo.restaurant });
  for (const o of orders.data ?? []) if (o.latitude != null && o.longitude != null) points.push({ id: o.id, lat: o.latitude, lng: o.longitude, kind: "customer", label: `#${o.order_number}` });
  for (const d of activeDrivers) if (d.last_latitude != null && d.last_longitude != null) points.push({ id: d.id, lat: d.last_latitude, lng: d.last_longitude, kind: "driver", label: d.display_name });
  const clock = new Intl.DateTimeFormat(lang, { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Casablanca" });
  const tabClass = (active: boolean) => cn("flex min-h-11 items-center rounded-full border px-5 text-sm font-semibold", active ? "border-primary bg-primary text-primary-foreground" : "bg-surface hover:bg-muted");

  return (
    <div className="min-h-screen">
      <header className="bg-secondary text-secondary-foreground"><div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5 md:px-8"><Link to="/" aria-label={t.app.name}><Logo /></Link><LanguageSwitch /></div></header>
      <nav className="mx-auto flex max-w-6xl flex-wrap gap-2 px-5 pt-6 md:px-8" aria-label={t.admin.title}>
        <Link to="/ow/dashboard" search={{}} className={tabClass(!tab)}>{t.hist.live}</Link>
        <Link to="/ow/dashboard" search={{ tab: "history" }} className={tabClass(tab === "history")}>{t.hist.title}</Link>
        <Link to="/ow/dashboard" search={{ tab: "menu" }} className={tabClass(tab === "menu")}>{t.editor.title}</Link>
        <Link to="/ow/dashboard" search={{ tab: "offers" }} className={tabClass(tab === "offers")}>{t.admin.offers}</Link>
        <Link to="/ow/dashboard" search={{ tab: "notify" }} className={tabClass(tab === "notify")}>{t.push.tab}</Link>
      </nav>
      {tab === "offers" ? <main className="mx-auto w-full min-w-0 max-w-6xl px-5 py-8 md:px-8"><OffersEditor /></main> : tab === "notify" ? <main className="mx-auto w-full min-w-0 max-w-6xl px-5 py-8 md:px-8"><NotificationSender /></main> : tab === "menu" ? <main className="mx-auto w-full min-w-0 max-w-6xl px-5 py-8 md:px-8"><MenuEditor /></main> : tab === "history" ? <main className="mx-auto max-w-6xl px-5 py-8 md:px-8"><OrderHistory manager /></main> : <main className="mx-auto grid max-w-6xl gap-8 px-5 py-8 md:px-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section aria-labelledby="live-orders">
          <h1 id="live-orders" className="mb-5 text-3xl">{t.admin.liveOrders}</h1>
          <h2 className="mb-3 text-xl">{t.geo.driversMap}</h2>
          {gps.error && <Alert tone="info">{gps.error === "denied" ? t.geo.denied : t.geo.unavailable}</Alert>}
          <MapView points={points} className="mb-6 h-80" />
          {orders.isPending ? <Spinner label={t.common.loading} /> : orders.isError ? <Alert tone="error">{t.common.errorBody}</Alert>
            : orders.data.length === 0 ? <Card><p className="text-sm text-muted-foreground">{t.manage.noOrders}</p></Card>
            : <div className="space-y-5">{orders.data.map((o) => {
              const next = NEXT[o.status];
              const canPlan = o.status === "new" || o.status === "accepted" || o.status === "preparing" || o.status === "ready";
              return (
                <OrderCard key={o.id} order={o} staff>
                  {canPlan && (
                    <label className="block text-sm font-semibold">{t.admin.drivers}
                      <select value={o.driver_id ?? ""} disabled={busyId === o.id} onChange={(e) => { const id = e.target.value; void run(o.id, () => supabase.rpc("assign_driver", { p_order_id: o.id, ...(id ? { p_driver_id: id } : { p_driver_id: null as unknown as string }) })); }} className="mt-2 min-h-12 w-full rounded-2xl border bg-surface px-4 text-[15px] font-normal">
                        <option value="">{t.manage.noDriver}</option>
                        {activeDrivers.map((d) => <option key={d.id} value={d.id}>{d.display_name}</option>)}
                      </select>
                    </label>
                  )}
                  {next && <Button block loading={busyId === o.id} onClick={() => void run(o.id, () => supabase.rpc("set_order_status", { p_order_id: o.id, p_status: next }))}>{next === "accepted" ? t.manage.accept : next === "preparing" ? t.manage.startPreparing : t.manage.markReady}</Button>}
                  {canPlan && (cancelId === o.id ? <>
                    <Field label={t.manage.cancelReason} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} maxLength={200} />
                    <Button block variant="danger" disabled={!cancelReason.trim() || busyId === o.id} onClick={() => void cancel(o)}>{t.manage.confirmCancel}</Button>
                  </> : <Button block variant="outline" onClick={() => { setCancelId(o.id); setCancelReason(""); }}>{t.track.cancel}</Button>)}
                </OrderCard>
              );
            })}</div>}
        </section>
        <div className="space-y-6">
          <Card>
            <h2 className="text-xl">{t.admin.accepting}</h2>
            {settings.isPending ? <Spinner label={t.common.loading} /> : settings.isError ? <Alert tone="error">{t.common.errorBody}</Alert> : <>
              <p className="mt-3 text-sm"><span className={settings.data.accepting_orders ? "font-semibold text-success" : "font-semibold text-danger"}>{settings.data.accepting_orders ? t.admin.acceptingOn : t.admin.acceptingOff}</span></p>
              {!hasHours && <p className="mt-2 text-sm text-muted-foreground">{t.manage.hoursNeeded}</p>}
              <Button block className="mt-4" variant={settings.data.accepting_orders ? "outline" : "primary"} loading={saving} onClick={() => void toggleAccepting()}>{settings.data.accepting_orders ? t.manage.turnOff : t.manage.turnOn}</Button>
            </>}
          </Card>
          <Card>
            <h2 className="mb-4 text-xl">{t.manage.hours}</h2>
            <form onSubmit={(e) => void saveSettings(e)} className="space-y-4">
              {DAYS.map((day) => {
                const slot = hours[String(day)]?.[0];
                const name = weekdayName(day, lang);
                return (
                  <div key={day} className="space-y-2 border-b pb-3">
                    <label className="flex min-h-11 items-center gap-3 text-sm font-semibold"><input type="checkbox" className="h-5 w-5 accent-primary" checked={!!slot} onChange={(e) => setSlot(day, e.target.checked ? {} : null)} /><span className="capitalize">{name}</span>{!slot && <span className="font-normal text-muted-foreground">· {t.manage.closedDay}</span>}</label>
                    {slot && <div className="flex items-center gap-2" dir="ltr">
                      <input type="time" aria-label={`${name} ${t.manage.opens}`} value={slot.open} onChange={(e) => setSlot(day, { open: e.target.value })} className={timeInput} required />
                      <span aria-hidden="true">–</span>
                      <input type="time" aria-label={`${name} ${t.manage.closes}`} value={slot.close} onChange={(e) => setSlot(day, { close: e.target.value })} className={timeInput} required />
                    </div>}
                  </div>
                );
              })}
              <Field label={t.manage.deliveryFee} value={fee} onChange={(e) => setFee(e.target.value)} inputMode="decimal" dir="ltr" />
              <Field label={t.manage.minOrder} value={minOrder} onChange={(e) => setMinOrder(e.target.value)} inputMode="decimal" dir="ltr" />
              <Button block type="submit" loading={saving}>{t.common.save}</Button>
            </form>
          </Card>
          <Card>
            <h2 className="mb-4 text-xl">{t.admin.drivers}</h2>
            {activeDrivers.length > 0 && <ul className="mb-5 space-y-2 text-sm">{activeDrivers.map((d) => <li key={d.id}><div className="flex justify-between gap-3"><span className="font-semibold">{d.display_name}</span><span dir="ltr" className="text-muted-foreground">{d.phone}</span></div><p className="text-xs text-muted-foreground">{d.location_updated_at ? `${t.geo.updated} : ${clock.format(new Date(d.location_updated_at))}` : t.geo.noPosition}</p></li>)}</ul>}
            <form onSubmit={(e) => void addDriver(e)} className="space-y-4">
              <Field label={t.manage.driverName} value={driverName} onChange={(e) => setDriverName(e.target.value)} maxLength={80} required />
              <Field label={t.manage.driverPhone} value={driverPhone} onChange={(e) => setDriverPhone(e.target.value)} type="tel" dir="ltr" hint={t.auth.phoneHint} required />
              {driverError && <Alert tone="error">{driverError}</Alert>}
              <Button block variant="outline" type="submit">{t.manage.addDriver}</Button>
            </form>
          </Card>
        </div>
      </main>}
    </div>
  );
}
