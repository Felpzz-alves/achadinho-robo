# Shopee links
- [x] Add the Links Shopee page and navigation for posted/scheduled products.
- [x] Save validated Shopee product links and unique case-insensitive Sub IDs across products, campaigns, sales and clicks.
- [x] Reuse encrypted credentials for three commission-sorted product suggestions; 14 focused checks and automatic compilation pass, without browser testing. Live Shopee suggestions require real user credentials.

# Guided onboarding and Shopee affiliate links
- [x] Add six-step onboarding using store data and a credential-status read.
- [x] Restore encrypted Shopee connection for short links, persist product affiliate links, and prefill campaigns; real Shopee generation remains unverified.
- [x] 51 focused checks pass and automatic compilation is OK; no browser checks. Align the stale unlimited-account test with the existing billing rule without changing access behavior.

# Mercado Pago subscriptions
- [x] Link Mercado Pago test connection — generated app credential check passed; Brazilian test seller confirmed.
- [x] Implement monthly/annual card subscriptions and Pix, signed/idempotent webhook, cancellation, daily reconciliation and period-aware access; preserve sem_limite, manual accounts and weekly counters. Webhook signature secret saved securely.
- [x] Focused billing checks — 24 unit checks and rolled-back DB checks pass; automatic compilation OK. Browser verification and test-user creation skipped at owner's request.
- [ ] Publish and complete a Mercado Pago test purchase with the owner's test buyer; external callbacks and live checkout remain unverified until publication/testing (test Pix is not bank-payable).

# Expanded editing workflow
- [x] Switch all app text/vision generation to the owner's Anthropic SDK, preserve prompts/validators, remove gateway usage; quick server syntax check and automatic compilation pass.
- [ ] Verify live Anthropic generation — owner must add ANTHROPIC_API_KEY in Project Settings → Secrets.
- [x] Reorder product tabs and add pending approval/default-edit bulk actions using shared single-item logic.
- [x] Add owner-scoped raw deletion preserving audio and weekly usage; processing block and real deletion verified, 39 orphan objects removed, six existing library rows preserved.
- [x] Fix long names, BRL entry and current onboarding links; three focused tests pass, signed-in checks at 1280px/390px show no horizontal overflow.
- [x] Verify shared commission status filtering and protect CSV campaign commissions from worker overwrites; three stale totals corrected, zero mismatches remain, 27 focused tests and live overwrite guard pass.
- [x] Gate multi-file CSV selections by plan in the UI and authenticated batch command; retain single-file Meta/Shopee imports for everyone and update plan features (no tests requested).
- [x] Add multi-file Meta/Shopee imports, removable file history, campaign-name matching and CSV priority; test parser and verify desktop/mobile flow.
- [x] Save ElevenLabs narration history, backfill existing audio, and add compact protected library download/reuse controls.
- [x] Apply plan-based ElevenLabs credentials, connection/editor notices and plan features; verify worker and desktop/mobile proportions.
- [x] Mirror the database's weekly quotas and internal unlimited flag; update plan/usage text and check desktop/mobile proportions.
- [x] Enforce Studio fair use and add secure referral capture, referral dashboard, and DB security checks without payments.
- [x] Add Studio with premium access and explicit billing totals; enforce Max's 50/week quota and verify compact four-plan layout.
- [x] Switch Pro upload enforcement and usage displays to 20 per São Paulo ISO week, preserving monthly counters and other plans.
- [x] Update plan prices and billing periods, new-signup three-day trial, and verify compact desktop/mobile layout without changing payments.
- [x] Remove Shopee Open API and use CSV-only campaign commissions; add the discreet Sub ID notice below the Campanhas title.
- [x] Complete Campanhas sales analysis, owner-scoped imports, Meta Ads connection, robot requests and conversion reporting; regression expectations corrected, build OK; browser checks skipped as requested. Live Meta authorization and Shopee API access depend on the user's provider accounts.
- [x] Add visual subtitle options in produtos/configuracoes legenda_opcoes; worker select unchanged and tested; 107 tests pass, build OK, basic security no issues (no deep analysis); signed-in product/default persistence, reload, form prefill and phone layout verified; republishing requested.
- [x] Add Erros tab, latest-job failure count, private raw player and retry/edit actions
- [x] Add product editing fields and encrypted per-user Shopee credentials without widening access
- [x] Shared category/subcategory lists, editable five hashtags, identification with edit-safe saves
- [x] Worker hook override, subtitle flags and opt-in verified/manual price narration
- [x] Replace tabs, grouped products, quota-safe multiple uploads and immediate editing jobs
- [x] Preview-synchronized voice recording, teleprompter, pricing search with explicit selection
- [x] Test security/business rules and signed-in error/retry flow — 99 tests pass; build OK; basic security checks no issues (no deep code analysis); private raw signed player, fresh queued retry, editing controls and phone layout verified. Publishing requested separately.

- [ ] Live Shopee lookup and microphone recording checks — need real per-user Shopee credentials and an interactive microphone session; UI/manual fallback verified.

# Editing-tab previews
- [x] Include all preview stages in Em edição and prefer final over preview video
- [x] Show owner-only signed portrait players and worker messages on editing cards
- [x] Run tests, verify signed-in playback and prepare republishing — 81 tests pass; real owner preview plays on desktop/mobile, 9:16, muted, controls, autoplay off; worker message visible; no page errors; basic security checks report no findings

# Owner narration standard
- [x] Share the owner’s narration prompt and tag-aware cleanup across editor and robot
- [x] Add authenticated frame-based narration, validation and product-script persistence
- [x] Prepare republishing: 75 tests pass; real robot narration returned 52 spoken words and saved/read back correctly (original script restored); editor returned 50/52/51 words with tags preserved; security basic checks report no findings

# Editing robot text
- [x] Add authenticated frame-based headline operation and bounded JPEG validation
- [x] Generate plain narration variations and enforce cleanup before returning
- [x] Run regression tests and verify both AI calls — headline HTTP 200 using a stored video frame; narration AI returned 50/50/53-word variations; signed-in UI check had no own products available

# Security scan remediation
- [x] Restrict shared editorial reads to admins and users with active access
- [x] Align library media reads with paid audio access and audit other storage reads
- [x] Run tests, verify worker compatibility, rerun the security scan and report the result — 49 tests pass; no active findings remain

# Narrow worker API
- [x] Shared-secret authentication, whitelisted operations, private media URLs and ElevenLabs key retrieval
- [x] Verify API security tests and live endpoint — 46 tests pass; both URLs return safe 503 until configured
- [x] WORKER_SECRET saved through the secure form; both endpoints now answer 401 to unauthenticated calls
- [ ] Owner pastes the same WORKER_SECRET value into the worker host (Railway variables)

# Phase 2 worker integration
- [x] Worker status fields, read-only scheduling identifiers, active-job refresh
- [x] ElevenLabs per-user voices and selected voice
- [x] Zernio Instagram connection and automatic-posting preference
- [x] Pure logic tests and signed-out endpoint protection checks
- [ ] Signed-in worker, ElevenLabs and Instagram end-to-end verification — requires a signed-in preview session and actual provider authorization; temporary-account permission was previously declined

# Edit-only downloads
- [x] Request secure entry of ZERNIO_API_KEY
- [x] Per-video and bulk editing destinations; exclude download-only jobs from posting
- [x] Finished videos, private downloads, ZIP captions and progress
- [x] Verify destinations, quota parity and ZIP contents in tests (30 tests passed; destination column and shared quota trigger confirmed)
- [ ] Signed-in browser download check — blocked because temporary-account permission was declined and no signed-in preview session is available

# Version 2 — phase 1
- [x] Refined design, journey navigation and tutorial
- [x] Dashboard periods, charts and posting monitor
- [x] Connection states and encrypted ElevenLabs credentials
- [x] Shared Investigator data and administrator tools
- [x] Private video/audio uploads, templates, scripts and editing queue
- [x] Posting schedules and product captions
- [x] Campaign tabs, defaults and existing results imports
- [x] Plans, trial, quotas and consent
- [x] Preserve examples/backups; verify signed-in flows and tests

Phase 1 deferrals superseded by Phase 2 for worker rendering, ElevenLabs voice generation and Zernio posting. Campaign creation and payments remain deferred.
Style analysis uses the submitted description; no server-side video-frame extraction is claimed.
Owner admin assignment remains intentionally unconfigured until the owner provides the chosen account.