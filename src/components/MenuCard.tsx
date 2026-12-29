import { PiForkKnife, PiHeart, PiHeartFill, PiPlus } from "react-icons/pi";
import { useI18n, pick } from "@/i18n";
import { useToast } from "@/components/Toast";
import { useFavorites } from "@/lib/favorites";
import { formatDH } from "@/lib/format";
import { weekdayName, type Menu, type MenuItem } from "@/lib/menu";
import { cartItemOffer, itemOfferDiscount } from "@/lib/cart-offers";
import { offerBadge, offerPicture } from "@/lib/offers";
import type { MenuOffers } from "@/lib/useMenuOffers";
import { cn } from "@/lib/utils";

export function MenuCard({ menu, item, onOpen, offers = [], offerImages = {}, offerNow = Date.now() }: { menu: Menu; item: MenuItem; onOpen: () => void } & MenuOffers) {
  const { t, lang } = useI18n();
  const toast = useToast();
  const { has, toggle } = useFavorites();
  const favorite = has(item.id);
  const prices = menu.variants.filter((v) => v.item_id === item.id && v.is_available).map((v) => Number(v.price));
  const base = prices.length > 0 ? Math.min(...prices) : Number(item.price);
  const offer = cartItemOffer(offers, item, base, offerNow);
  const discounted = base - itemOfferDiscount(offer, base);
  const picture = offer ? offerPicture(offer, offerImages, item.image_url) ?? item.image_url : item.image_url;
  const description = pick(item, "description", lang);
  const name = pick(item, "name", lang);
  return (
    <div className="relative min-w-0">
      <button type="button" onClick={onOpen} className={cn("grid h-full min-w-0 w-full grid-cols-[minmax(0,1fr)_auto] gap-4 rounded-2xl border bg-surface p-4 text-start shadow-soft transition-colors hover:border-primary", !item.is_available && "opacity-60")}>
        <span className="flex min-w-0 flex-col">
          <span className="break-words font-semibold">{name}</span>
          {description && <span className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">{description}</span>}
          {item.available_weekdays && <span className="mt-1 text-xs font-semibold text-primary">{t.shop.onlyOn} {item.available_weekdays.map((d) => weekdayName(d, lang)).join(", ")}</span>}
          <span className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-3 text-sm font-semibold">
            {!item.is_available ? t.shop.unavailable : <>
              {prices.length > 0 && <span>{t.home.from}</span>}
              {offer && <del className="text-xs font-normal text-muted-foreground">{formatDH(base, t.common.currency)}</del>}
              <span className={offer ? "font-bold text-primary" : ""}>{formatDH(discounted, t.common.currency)}</span>
            </>}
          </span>
        </span>
        <span className="relative shrink-0">
          {picture
            ? <img src={picture} alt="" width={104} height={104} loading="lazy" className="h-26 w-26 rounded-xl object-cover" />
            : <span className="flex h-26 w-26 items-center justify-center rounded-xl bg-muted text-primary"><PiForkKnife size={32} aria-hidden="true" /></span>}
          {offer && picture && <span data-testid="menu-offer-banner" className="absolute inset-x-0 bottom-0 rounded-b-xl bg-primary px-1 py-1 text-center text-xs font-bold text-primary-foreground" dir="ltr">{offerBadge(offer, t)}</span>}
          <span className="absolute -bottom-2 -end-2 flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-soft"><PiPlus size={18} aria-label={t.shop.add} /></span>
        </span>
      </button>
      <button
        type="button"
        aria-pressed={favorite}
        aria-label={`${favorite ? t.fav.remove : t.fav.add} : ${name}`}
        onClick={() => { void toggle(item.id).then((ok) => { if (!ok) toast("error", t.errors.generic); }); }}
        className={cn("absolute end-2 top-2 flex h-10 w-10 items-center justify-center rounded-full bg-surface shadow-soft transition-colors hover:text-primary", favorite ? "text-primary" : "text-muted-foreground")}
      >
        {favorite ? <PiHeartFill size={20} aria-hidden="true" /> : <PiHeart size={20} aria-hidden="true" />}
      </button>
    </div>
  );
}
