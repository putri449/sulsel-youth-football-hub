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

Rules outside this block are the project's own. Change application integration
pieces below in Lovable where an MCP/editor workflow is required. Copilot may
create database migrations directly when the requested change is scoped and
reviewable.

- **Database migrations.** Copilot may add new SQL migrations under
  `drizzle/migrations/` and mirror Lovable/Supabase migrations under
  `supabase/migrations/`. Never edit already-published migrations or rewrite
  Lovable git history. Create only additive migrations unless the user
  explicitly requests a replacement; include reversibility and security checks
  when applicable. When Lovable MCP is available, coordinate schema deployment
  through it; otherwise report which migration still needs publishing.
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

## Database migration workflow
- Keep migration filenames ordered and descriptive, for example
  `0008_training_overview_auth_scope.sql` for the Drizzle journal and a matching
  timestamped Supabase migration for Lovable/Supabase.
- Prefer `CREATE OR REPLACE FUNCTION`, explicit `auth.uid()` binding, caller
  authorization, `SECURITY INVOKER` for read projections, and least-privilege
  `REVOKE`/`GRANT` statements. Do not use client-side-only role checks.
- Never place secrets, private child identifiers, or personal data in migration
  comments or generated filenames.
- For every new Drizzle migration, create an identical Supabase mirror with a
  timestamp filename and matching description suffix. Run
  `bun run db:migration:test` before push; Docker Desktop must be running for
  PostgreSQL Testcontainers. Run
  `bun run db:migration:dry-run` before production deployment, then
  `bun run db:migration:push` only after the remote preview is approved.
- Validate migrations with the repository's SQL/tests and Supabase database
  advisors when local or hosted tooling is available. Lovable MCP deployment may
  be required even after files are committed.

## SFE architecture
- Keep the responsive web/PWA on TanStack Start, with authenticated application pages under the existing pathless layout; native mobile is outside product scope.
- Foundation workflows use Lovable Cloud PostgreSQL RPC functions and caller-scoped reads with RLS; roles are separate assignments, never editable person fields.
- Keep domain UI and shared forms under src/components/sfe, query projections under src/lib/sfe-data.ts, and module navigation catalog under src/lib/sfe-modules.ts; operational modules use caller-checked PostgreSQL RPC projections and writes, never client-side role authorization alone.
- Child identifiers and private documents must never enter public projections or service-worker caches; document access uses audited short-lived signed links.
