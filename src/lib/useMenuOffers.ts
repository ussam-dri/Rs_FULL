import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getOfferImages } from "./catalog.functions";
import { fetchOffers, type Offer } from "./offers";
import { nextOfferBoundary } from "./cart-offers";

export type MenuOffers = { offers?: Offer[]; offerImages?: Record<string, string>; offerNow?: number };

/** One shared offer clock per menu page; refresh edits and wake exactly at validity boundaries. */
export function useMenuOffers(): MenuOffers {
  const [now, setNow] = useState(0);
  const query = useQuery({ queryKey: ["offers"], queryFn: fetchOffers, staleTime: 0, refetchInterval: 30_000 });
  const loadImages = useServerFn(getOfferImages);
  const images = useQuery({ queryKey: ["offer-images", query.dataUpdatedAt], queryFn: () => loadImages(), enabled: !!query.data, staleTime: 30_000 });
  useEffect(() => { setNow(Date.now()); }, [query.dataUpdatedAt]);
  useEffect(() => {
    const current = Date.now();
    const boundary = nextOfferBoundary(query.data ?? [], current);
    if (boundary === null) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(Math.max(1, boundary - current + 1), 2_147_483_647));
    return () => window.clearTimeout(timer);
  }, [query.data, now]);
  return { offers: query.isError ? [] : query.data ?? [], offerImages: images.data ?? {}, offerNow: now };
}
