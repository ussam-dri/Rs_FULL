import { cn } from "@/lib/utils";
import type { Dictionary } from "@/i18n/fr";
import { offerBadge, offerTone, offerToneClass, type Offer } from "@/lib/offers";

type BadgeOffer = Pick<Offer, "scope" | "kind" | "value">;

/** Small offer picture with its banner laid over it: red for a discount, green for free delivery. */
export function OfferPicture({ src, offer, t, className }: { src: string; offer: BadgeOffer; t: Dictionary; className?: string }) {
  return (
    <div className={cn("relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-muted sm:h-28 sm:w-28", className)}>
      <img src={src} alt="" width={112} height={112} loading="lazy" className="h-full w-full object-cover" />
      <div data-testid="offer-banner" className={cn("absolute inset-x-0 top-0 px-1.5 py-1 text-center text-[11px] font-bold leading-tight shadow-soft sm:text-xs", offerToneClass[offerTone(offer)])} dir="ltr">{offerBadge(offer, t)}</div>
    </div>
  );
}
/** The same label as a pill, for offers without a picture. */
export function OfferPill({ offer, t }: { offer: BadgeOffer; t: Dictionary }) {
  return <span data-testid="offer-pill" className={cn("shrink-0 rounded-full px-3 py-1 text-sm font-bold", offerToneClass[offerTone(offer)])} dir="ltr">{offerBadge(offer, t)}</span>;
}
