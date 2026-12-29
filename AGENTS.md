<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project architecture
- Use TanStack Start file routes with React/TypeScript and Tailwind v4; this is the supported web runtime.
- Build custom interface primitives with Tailwind and Phosphor react-icons only, because the brief forbids other UI/icon/chart/drag-and-drop libraries.
- Keep UI copy in src/i18n and Cloud Auth profiles/roles in separate protected tables; the brief requires multilingual UI and non-escalatable roles.
- Orders are read-only via the Data API; mutations use validated database functions to preserve server pricing, snapshots and status rules.
- Maps render with MapLibre on OpenFreeMap styles through the shared MapView component, loaded in the browser only; the user chose a keyless map provider.

- Menu edits use one manager-only database function for atomic dish, variant and option updates; private menu uploads are signed only for anonymously readable published dishes.
- Notifications use standard Web Push from server functions, with signing keys derived from one stored secret and subscriptions readable only by server code; the notification-only worker in public/ never caches pages.
