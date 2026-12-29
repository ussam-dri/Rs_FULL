import { createFileRoute, notFound } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { DriverPage } from "@/components/DriverPage";

// Staff-only address: accounts without the delivery role get the ordinary "not found" page.
export const Route = createFileRoute("/_authenticated/ow/delivery")({
  validateSearch: (search: Record<string, unknown>): { tab?: "history" } => (search["tab"] === "history" ? { tab: "history" } : {}),
  beforeLoad: async ({ context }) => {
    const { data } = await supabase.rpc("has_role", { _user_id: context.userId, _role: "driver" });
    if (data !== true) throw notFound();
  },
  head: () => ({ meta: [{ title: "Dar Idtnaine" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: Page,
});
function Page() {
  const { userId } = Route.useRouteContext();
  const { tab } = Route.useSearch();
  return <DriverPage userId={userId} history={tab === "history"} path="/ow/delivery" />;
}
