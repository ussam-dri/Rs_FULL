import { useState, type ReactNode } from "react";
import { PiMapPin, PiPhone, PiCheckCircleFill, PiCaretDown, PiCaretUp } from "react-icons/pi";
import { useI18n, pick } from "@/i18n";
import { formatDH } from "@/lib/format";
import { formatMoroccanPhone } from "@/lib/phone";
import type { OrderRow } from "@/lib/orders";
import { cn } from "@/lib/utils";

/** One order with its frozen lines. `staff` adds the customer's contact and delivery details; `collapsible` lets the reader fold it down to number, status and total. */
export function OrderCard({ order, staff = false, collapsible = false, defaultCollapsed = false, children }: { order: OrderRow; staff?: boolean; collapsible?: boolean; defaultCollapsed?: boolean; children?: ReactNode }) {
  const [collapsed, setCollapsed] = useState(collapsible && defaultCollapsed);
  const detailsId = `order-details-${order.id}`;
  const { t, lang } = useI18n();
  const done = order.status === "delivered";
  const accepted = order.status === "accepted";
  const stopped = order.status === "cancelled" || order.status === "failed";
  const items = [...order.order_items].sort((a, b) => a.sort_order - b.sort_order);
  return (
    <article className="rounded-2xl border bg-surface p-5 shadow-soft">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold">{t.track.order} #{order.order_number}</h2>
          {!collapsed && <p className="mt-1 text-xs text-muted-foreground">{new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Casablanca" }).format(new Date(order.created_at))}</p>}
        </div>
        <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold", accepted ? "bg-success text-primary-foreground ring-2 ring-success/20" : done ? "bg-success-soft text-success" : stopped ? "bg-danger-soft text-danger" : "bg-muted text-foreground")}>{accepted && <PiCheckCircleFill size={18} aria-hidden="true" />}{t.orderStatus[order.status]}</span>
      </div>
      {collapsed && <div className="mt-3 flex justify-between text-base font-semibold"><span>{t.shop.total}</span><span>{formatDH(order.total, t.common.currency)}</span></div>}
      <div id={detailsId} hidden={collapsed}>
      {staff && (
        <div className="mt-4 space-y-2 rounded-xl bg-muted p-4 text-sm">
          <p className="font-semibold">{order.customer_name}</p>
          <a href={`tel:${order.customer_phone}`} className="flex min-h-11 items-center gap-2 font-semibold text-primary"><PiPhone size={18} aria-hidden="true" /><span dir="ltr">{formatMoroccanPhone(order.customer_phone)}</span></a>
          <p className="flex gap-2"><PiMapPin size={18} className="mt-0.5 shrink-0" aria-hidden="true" /><span>{[order.address, order.neighbourhood, order.landmark].filter(Boolean).join(" · ")}</span></p>
          {order.delivery_note && <p className="text-muted-foreground">{order.delivery_note}</p>}
          {order.pay_with != null && <p>{t.manage.payWith} {formatDH(order.pay_with, t.common.currency)} · {t.manage.change} {formatDH(order.change_due, t.common.currency)}</p>}
        </div>
      )}
      <ul className="mt-4 space-y-3 text-sm">
        {items.map((line) => (
          <li key={line.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
            <div className="min-w-0">
              <p className="font-medium">{line.quantity} × {pick(line, "name", lang)}{line.variant_name ? ` (${line.variant_name})` : ""}</p>
              {line.order_item_additives.length > 0 && <p className="text-xs text-muted-foreground">{line.order_item_additives.map((a) => pick(a, "name", lang)).join(", ")}</p>}
              {line.note && <p className="text-xs text-muted-foreground">{line.note}</p>}
            </div>
            <span className="shrink-0 font-semibold">{formatDH(line.line_total, t.common.currency)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 space-y-1 border-t pt-4 text-sm">
        <div className="flex justify-between text-muted-foreground"><span>{t.shop.delivery}</span><span>{Number(order.delivery_fee) === 0 ? t.shop.free : formatDH(order.delivery_fee, t.common.currency)}</span></div>
        <div className="flex justify-between text-base font-semibold"><span>{t.shop.total}</span><span>{formatDH(order.total, t.common.currency)}</span></div>
      </div>
      {(order.cancel_reason && order.cancel_reason !== "client") || order.failure_reason ? <p className="mt-3 text-sm text-danger">{order.failure_reason ?? order.cancel_reason}</p> : null}
      {children && <div className="mt-4 space-y-3">{children}</div>}
      </div>
      {collapsible && <button type="button" aria-expanded={!collapsed} aria-controls={detailsId} onClick={() => setCollapsed((c) => !c)} className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-primary hover:bg-muted">{collapsed ? <PiCaretDown aria-hidden="true" /> : <PiCaretUp aria-hidden="true" />}{collapsed ? t.orders.expand : t.orders.collapse}</button>}
    </article>
  );
}
