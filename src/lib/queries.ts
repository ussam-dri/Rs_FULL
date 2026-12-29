import { queryOptions } from "@tanstack/react-query";
import { getPublicMenu, getPublicStoreStatus } from "./catalog.functions";
export const menuQuery = queryOptions({ queryKey: ["menu"], queryFn: () => getPublicMenu(), staleTime: 60_000 });
export const storeStatusQuery = queryOptions({ queryKey: ["store-status"], queryFn: () => getPublicStoreStatus(), staleTime: 60_000 });
