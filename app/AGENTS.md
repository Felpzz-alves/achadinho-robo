# Central de Achadinhos (app)

Projeto independente (saiu do Lovable). Banco, login e arquivos ficam num projeto Supabase próprio;
o site roda como servidor Node (Nitro) no Railway; a cobrança é pela Kiwify.

- Banco: mudanças só por nova migração em `supabase/migrations/` (número seguinte), aplicada com `npx supabase db push`.
  Depois de mudar o banco, regenere `src/integrations/supabase/types.ts` (`npx supabase gen types typescript`).
- Segredos ficam nas variáveis do Railway (veja `.env.example`); nunca no repositório.
- Cobrança: `src/lib/kiwify*.ts` + `/api/public/kiwify-webhook`; o acesso é decidido no banco por `has_active_access`.

## Project rules
- All app data lives in Supabase tables with user_id + RLS; `src/lib/store.ts` keeps an in-memory cache per signed-in user and writes through (optimistic), so screens stay synchronous.
- Pure business rules (slots, results/alerts, captions, CSV) live in `src/lib/logic.ts` and are tested in `src/test/logic.test.ts`; keep UI free of rule logic.
- Every app screen lives under `src/routes/_authenticated/` (client-only gate, redirects to /login); AppShell renders pages only after the user's data has loaded.
- Shared editorial tables are readable by signed-in users and writable only through database-validated admin roles; private operational rows remain owner-scoped.
- Media uses a private bucket with user-ID folders and short-lived signed URLs; video attachment quotas are enforced by a locked subscription trigger as well as UI checks.
- Editing cards use shared pipeline/path selectors and the session-based media player with owner-only signing; final videos precede previews without widening storage access.
- Editing errors use the latest product job or error pipeline; retries create new owner-scoped queued rows preserving destination, and provider details become safe Portuguese notices.
- Subtitle options share a strict browser-safe schema; new-product entry points copy user defaults, and product/settings JSON maps through the existing owner-scoped adapters.
- New client-callable server functions live in `src/lib/*.functions.ts`, use authenticated middleware and the app bearer attacher; secrets and AI helpers remain server-only.
- Editing jobs are durable queued requests, never synthetic rendered videos; integration-dependent controls stay unavailable until their real provider is connected.
- Use the latest editing job's destination for posting eligibility; raw-video attachment remains the quota event for both destinations, and finished downloads use private signed URLs with client-side ZIP preparation before a separate download click.
- Poll signed-in user data every 15 seconds only while jobs are queued/processing; merge worker-updated fields into the editor without replacing unsaved inputs.
- Bind Zernio profiles to immutable user UUID external IDs; connection callbacks must verify account membership server-side before saving protected identifiers, and disconnect only clears the local account link.
- External workers use the shared-secret, whitelist-only server API in `worker-api.server.ts`; `/api/public/worker` is the canonical published endpoint and `/api/worker` is a compatibility alias, because only the public prefix bypasses hosting authentication. Never expose the admin key or log credentials and signed URLs.
- Editing text prompts and tag-aware validation live in `editing-text.ts`, with vision calls isolated in `ai/*.server.ts`; editor variations and worker narration share one standard, and the worker persists only validated narration.
- Campaign analysis is isolated in browser-safe `campaign-analysis.ts`, with owner-keyed queries and authenticated commands in `campaigns.functions.ts`; Zernio account choices are server-verified and campaign actions remain durable robot requests to preserve account isolation and avoid synthetic delivery states.
- Worker-discovered campaigns use a strict insert whitelist and an owner/platform partial unique index; Sub ID corrections use owner-scoped authenticated commands to prevent duplicates and cross-account edits.
- Sales imports refresh campaign commissions through an owner-scoped security-invoker SQL function that upserts only commission/order fields, preserving worker traffic metrics.
- All browser sales aggregates use eligibleSale; database refresh and metric-write guards share eligible_shopee_sale_status so worker writes cannot replace CSV-derived commissions.
- CSV files use atomic caller-scoped import/removal RPCs and row provenance; worker metric upserts explicitly use API source so the database's CSV-priority trigger prevents races and overwrites.
- Submit CSV selections as one authenticated batch and check the owner's subscription before processing any file; retain single-file calls for compatibility and per-file atomic imports.

- Plan cards and administrative price defaults share the browser-safe catalog in `src/lib/plans.ts`; billing-period offers support explicit totals independently of displayed monthly equivalents, without changing checkout.
- Referral attribution is assigned only by the signup database trigger and immutable afterward; authenticated dashboards use a caller-scoped minimal masked RPC rather than widening profile or subscription RLS.
- Mirror directly-applied quota changes using the exact live pg_get_functiondef output; keep the admin-only unlimited flag read-only in client code to preserve the database's enforcement.
- Resolve ElevenLabs credentials in one server-only helper shared by worker key retrieval and authenticated voice listing; return voice metadata, never house credentials, to the browser.
- Generated narrations are archived by a product-update trigger; reuse goes through an owner-scoped authenticated command and database trigger, while generated audio stays owner-private and consent-based shared audio remains gated.
- Product tabs share browser-safe workflow selectors; single and bulk approval/default editing reuse the same actions. Raw deletion reserves jobs through service-only owner-scoped commands, removes only unshared video paths through Storage, preserves narration rows, and never changes quota counters.
- All text and vision calls share `ai/anthropic.server.ts`, using the official server-only SDK, JPEG base64 blocks, native structured outputs, and unchanged downstream validators to prevent provider drift and credential exposure.
- Billing comes only from signed Kiwify webhooks (HMAC-SHA1 `signature` query param), logged and deduplicated in `kiwify_events`, applied by the service-only `apply_kiwify_access` RPC keyed by buyer e-mail; buyers without an account get the plan at signup. Shared subscription-access rules preserve manual/unlimited accounts.
- Shopee short links use owner-scoped authenticated commands and server-only encrypted credentials; only connection status reaches the browser to protect secrets.
