# Phase 10B — Security Review (discovery & publishing delta)

Scope: changes introduced by Phase 10B only. Baseline auth (bcrypt passwords, hashed rotating refresh tokens, DB-checked `requireAuth`, router-wide admin/teacher gates, per-user scoping, rate limits) was re-verified in the Phase 10 audit and the 45-check staging harness; nothing regressed (full suite 323/323).

## Verification integrity

- `VERIFIED_YOUTUBE_SHORT` requires the full evidence bundle (trusted registry channel + authoritative Data-API duration ≤180s + vertical player dimensions + `embeddable===true` + `privacyStatus==='public'`). Missing/unknown fields degrade to B-category or quarantine — never upgrade on inference.
- `embeddable` is now strictly `=== true` from Data-API status (previously `!== false` treated absent status as embeddable — tightened in 10B).
- Embed permission is recorded as `youtube_standard_embed` only: permission to *play via the official player*, explicitly not download/modify/reuse rights. No streams are downloaded or proxied anywhere in the new code.
- RSS alone can never set `permissionVerified`, `embedAllowed`, or `shortFormVerified` (all false until Data-API evidence exists).

## Access control

- New endpoints are admin-only: `POST /admin/verification/run` (tested: student → 403), channel CRUD/poll, quarantine list (Phase 10). Students/teachers cannot influence discovery sources, verification, or publishing.
- Feed serializer still strips `approvedBy/createdBy/rejectionReason/reportCount/__v`. New student-visible fields (`shortFormStatus`, `allocationCategory`) contain no moderation internals.

## Classifier / prompt-injection

- Metadata is framed as untrusted data in the prompt; model output is enum/range-validated (contentType, englishCategory, difficulty, confidence clamped) and **cannot** override deterministic gates — live probe: injected instructions + blocked terms → validation REJECTED regardless of classifier output.
- Fixed a latent defect: the classification service called `chatCompletion` with the wrong (positional) signature, so the Ollama branch silently always fell back. Call fixed to the object form with model from `getModelConfig()`; rules fallback retained on any failure/timeout.

## Fetch hardening (verification adapter reuse)

Data-API calls keep the existing protections: API key only from env (never logged — error messages sanitized in pipeline), `redirect:'error'`, abort timeouts. RSS fetching unchanged (size cap, timeout, Atom-shape validation, malformed entries skipped).

## Residual risks (unchanged from Phase 10 audit)

Access token in `localStorage` (XSS window; moderate), no in-app TLS/proxy layer (deployment-owned), no account-erasure/retention policy yet (legal review needed), generous auth rate limit (500/15min). None were introduced or worsened by 10B; none are claimed resolved.
