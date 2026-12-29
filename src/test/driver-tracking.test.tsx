import { act, cleanup, render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n";
import { DriverTracker } from "@/components/DriverTracker";
import type { OrderRow } from "@/lib/orders";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
vi.mock("@/components/MapView", () => ({ MapView: () => null }));
afterEach(() => { cleanup(); vi.useRealTimers(); vi.clearAllMocks(); });

it("refreshes the client's selected driver every minute and stops when tracking closes", async () => {
  vi.useFakeTimers();
  rpc.mockResolvedValue({ data: null, error: null });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const order = { id: "own-order", latitude: 30.38, longitude: -9.56 } as OrderRow;
  const view = render(<QueryClientProvider client={client}><I18nProvider><DriverTracker order={order} /></I18nProvider></QueryClientProvider>);
  await act(async () => { await vi.advanceTimersByTimeAsync(0); });
  expect(rpc).toHaveBeenCalledTimes(1);
  expect(rpc).toHaveBeenCalledWith("order_driver_location", { p_order_id: "own-order" });
  await act(async () => { await vi.advanceTimersByTimeAsync(59_999); });
  expect(rpc).toHaveBeenCalledTimes(1);
  await act(async () => { await vi.advanceTimersByTimeAsync(1); });
  expect(rpc).toHaveBeenCalledTimes(2);
  view.unmount();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(rpc).toHaveBeenCalledTimes(2);
  client.clear();
});
