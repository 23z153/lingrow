# Operations Runbook — Discover Realm

## Routine Checks
- **Health:** `GET /api/health` (overall backend + Ollama status).
- **Provider & Job Status:** `GET /api/v1/discover/admin/sources` and `GET /api/v1/discover/admin/jobs`.
- **Manual Discovery Trigger:** `POST /api/v1/discover/admin/jobs/run` (or via Admin Portal -> System Health -> Discover Moderation & Ingestion).

## Troubleshooting
- **Empty Student Feed:** Check if `YOUTUBE_API_KEY` is configured or if admin-created LinGrow/Institution videos are `APPROVED` with `permissionVerified: true` and `shortFormVerified: true`.
- **Quota Exceeded:** `YouTubeProvider` halts discovery with `QUOTA_EXCEEDED` and records `lastError` on `VideoSource` without crashing the server; quota resets daily.
- **High Report Volume:** Videos with `>= 3` reports automatically transition from `APPROVED` to `NEEDS_REVIEW`.

## Staging Setup & Browser E2E Verification
- **YouTube Provider Setup:** Set `YOUTUBE_API_KEY` in `backend/.env` (never commit `.env`). When unset, `YouTubeProvider` reports `unconfigured` and LinGrow/Institution/Creator content continues to operate normally.
- **Browser E2E Verification:** `playwright-core` is installed in `backend` `devDependencies` and targets local Chrome/Edge without bundling extra browsers. Ensure `window.LINGROW_API_BASE` matches the server origin if running on a non-5000 staging port.
