import { createServerFn } from "@tanstack/react-start";
export const getPublicMenu = createServerFn({ method: "GET" }).handler(async () => {
  const { readMenu } = await import("./catalog.server");
  return readMenu();
});
export const getPublicStoreStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { readStoreStatus } = await import("./catalog.server");
  return readStoreStatus();
});
export const getOfferImages = createServerFn({ method: "GET" }).handler(async () => {
  const { readOfferImages } = await import("./catalog.server");
  return readOfferImages();
});
