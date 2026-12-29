import { useEffect, useRef, useState } from "react";
import { PiMinus, PiPlus, PiX, PiForkKnife } from "react-icons/pi";
import { useI18n, pick } from "@/i18n";
import { useCart } from "@/lib/cart";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui";
import { formatDH } from "@/lib/format";
import { availableOn, casablancaDow, groupSelectionValid, unitPrice, weekdayName, type Menu, type MenuItem } from "@/lib/menu";
import { cartItemOffer, itemOfferDiscount } from "@/lib/cart-offers";
import { offerBadge, offerPicture } from "@/lib/offers";
import type { MenuOffers } from "@/lib/useMenuOffers";
import { cn } from "@/lib/utils";

export function ItemSheet({ menu, item, onClose, offers = [], offerImages = {}, offerNow = Date.now() }: { menu: Menu; item: MenuItem; onClose: () => void } & MenuOffers) {
  const { t, lang } = useI18n();
  const { add } = useCart();
  const toast = useToast();
  const ref = useRef<HTMLDialogElement>(null);
  const variants = menu.variants.filter((v) => v.item_id === item.id);
  const groups = menu.itemGroups.filter((g) => g.item_id === item.id).sort((a, b) => a.sort_order - b.sort_order)
    .flatMap((link) => menu.groups.filter((g) => g.id === link.group_id))
    .map((g) => ({ ...g, options: menu.additives.filter((a) => a.group_id === g.id) }));
  const [variantId, setVariantId] = useState<string | null>(variants.find((v) => v.is_available)?.id ?? null);
  const [picked, setPicked] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const [showRequiredError, setShowRequiredError] = useState(false);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);

  const canOrder = availableOn(item, casablancaDow()) && (variants.length === 0 || variantId !== null);
  const valid = groups.every((g) => groupSelectionValid(g, g.options.filter((o) => picked.includes(o.id)).length));
  const unit = unitPrice(menu, { item_id: item.id, variant_id: variantId, additive_ids: picked }) ?? 0;
  const base = Number(menu.variants.find((v) => v.id === variantId)?.price ?? item.price);
  const offer = cartItemOffer(offers, item, base, offerNow);
  const discountedUnit = unit - itemOfferDiscount(offer, base);
  const picture = offer ? offerPicture(offer, offerImages, item.image_url) ?? item.image_url : item.image_url;
  const description = pick(item, "description", lang);

  function toggle(group: (typeof groups)[number], id: string) {
    setPicked((prev) => {
      if (prev.includes(id)) return prev.filter((p) => p !== id);
      const others = group.options.map((o) => o.id).filter((o) => prev.includes(o));
      if (group.max_select === 1) return [...prev.filter((p) => !others.includes(p)), id];
      return others.length >= group.max_select ? prev : [...prev, id];
    });
  }
  function submit() {
    if (!canOrder) return;
    if (!valid) {
      setShowRequiredError(true);
      return;
    }
    add({ item_id: item.id, variant_id: variantId, additive_ids: picked, quantity, note });
    toast("success", t.shop.added);
    onClose();
  }
  const choice = "flex min-w-0 min-h-12 w-full items-center justify-between gap-3 rounded-2xl border px-4 text-start text-sm transition-colors";
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} aria-labelledby="item-sheet-title"
      className="m-auto mb-0 max-h-[92dvh] w-full max-w-[min(100%,32rem)] overflow-y-auto rounded-t-3xl bg-surface p-0 text-foreground shadow-lift backdrop:bg-secondary/60 sm:mb-auto sm:rounded-3xl">
      <div className="relative">
        {picture
          ? <img src={picture} alt="" width={512} height={512} className="aspect-[4/3] w-full object-cover" />
          : <div className="flex aspect-[4/3] w-full items-center justify-center bg-muted text-primary"><PiForkKnife size={56} aria-hidden="true" /></div>}
        {offer && picture && <span data-testid="dish-offer-banner" className="absolute bottom-0 inset-x-0 bg-primary px-4 py-2 text-center font-bold text-primary-foreground" dir="ltr">{offerBadge(offer, t)}</span>}
        <button type="button" onClick={onClose} aria-label={t.common.close} className="absolute end-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-surface shadow-soft"><PiX size={20} aria-hidden="true" /></button>
      </div>
      <div className="min-w-0 space-y-6 p-5">
        <div>
          <h2 id="item-sheet-title" className="text-2xl font-medium">{pick(item, "name", lang)}</h2>
          {description && <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>}
          {item.available_weekdays && <p className="mt-2 text-sm font-semibold text-primary">{t.shop.onlyOn} {item.available_weekdays.map((d) => weekdayName(d, lang)).join(", ")}</p>}
        </div>
        {variants.length > 0 && (
          <fieldset className="min-w-0 space-y-2">
            <legend className="mb-2 text-sm font-semibold">{t.shop.size} <span className="font-normal text-muted-foreground">· {t.shop.required}</span></legend>
            {variants.map((v) => (
              <button key={v.id} type="button" role="radio" aria-checked={variantId === v.id} disabled={!v.is_available} onClick={() => setVariantId(v.id)} className={cn(choice, variantId === v.id ? "border-primary bg-primary/5 font-semibold" : "border-border", !v.is_available && "opacity-50")}>
                <span className="min-w-0 break-words">{pick(v, "name", lang)}</span><span className="shrink-0">{(() => {
                  const discount = itemOfferDiscount(cartItemOffer(offers, item, Number(v.price), offerNow), Number(v.price));
                  return <>{discount > 0 && <del className="me-2 text-xs text-muted-foreground">{formatDH(v.price, t.common.currency)}</del>}<span className={discount > 0 ? "text-primary" : ""}>{formatDH(Number(v.price) - discount, t.common.currency)}</span></>;
                })()}</span>
              </button>
            ))}
          </fieldset>
        )}
        {groups.map((g) => (
          <fieldset key={g.id} className="min-w-0 space-y-2">
            <legend className="mb-2 text-sm font-semibold">{pick(g, "name", lang)} <span className="font-normal text-muted-foreground">· {g.min_select > 0 ? t.shop.required : t.shop.optional}{g.max_select > 1 ? `, ${t.shop.upTo} ${g.max_select}` : ""}</span></legend>
            {g.options.map((o) => {
              const on = picked.includes(o.id);
              return (
                <button key={o.id} type="button" role={g.max_select === 1 ? "radio" : "checkbox"} aria-checked={on} disabled={!o.is_available} onClick={() => toggle(g, o.id)} className={cn(choice, on ? "border-primary bg-primary/5 font-semibold" : "border-border", !o.is_available && "opacity-50")}>
                  <span className="min-w-0 break-words">{pick(o, "name", lang)}</span>{Number(o.price) > 0 && <span className="shrink-0">+ {formatDH(o.price, t.common.currency)}</span>}
                </button>
              );
            })}
          </fieldset>
        ))}
        <label className="block text-sm font-semibold">{t.shop.note}
          <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={2} placeholder={t.shop.notePlaceholder} className="mt-2 w-full rounded-2xl border bg-surface px-4 py-3 text-[15px] font-normal focus:border-primary focus:outline-hidden" />
        </label>
        <div className="grid min-w-0 grid-cols-1 items-center gap-4 sm:grid-cols-[auto_minmax(0,1fr)]">
          <div className="flex w-fit items-center gap-1 rounded-full border" role="group" aria-label={t.shop.quantity}>
            <button type="button" aria-label={t.shop.decrease} disabled={quantity <= 1} onClick={() => setQuantity((q) => q - 1)} className="flex h-12 w-12 items-center justify-center rounded-full disabled:opacity-40"><PiMinus aria-hidden="true" /></button>
            <span className="w-6 text-center font-semibold" aria-live="polite">{quantity}</span>
            <button type="button" aria-label={t.shop.increase} disabled={quantity >= 50} onClick={() => setQuantity((q) => q + 1)} className="flex h-12 w-12 items-center justify-center rounded-full disabled:opacity-40"><PiPlus aria-hidden="true" /></button>
          </div>
          <div className="space-y-2">
            {offer && <p className="text-end text-sm"><del className="text-muted-foreground">{formatDH(unit * quantity, t.common.currency)}</del></p>}
            <Button block disabled={!canOrder} onClick={submit} aria-describedby={showRequiredError && !valid ? "item-required-options-error" : undefined}>
              {canOrder ? `${t.shop.addToCart} · ${formatDH(discountedUnit * quantity, t.common.currency)}` : item.available_weekdays && item.is_available ? t.shop.notToday : t.shop.unavailable}
            </Button>
            {showRequiredError && !valid && <p id="item-required-options-error" role="alert" className="text-sm font-semibold text-danger">{t.shop.requiredOptions}</p>}
          </div>
        </div>
      </div>
    </dialog>
  );
}
