# Third Video Root Cause

## Affected reel (exact)
- Position in student feed (student `student@lingrow.demo`, Advanced): **Reel 3**
- DB record: `discovervideos._id = 6b2366f2af6bd35540d7887b`
- `externalId`: `reel-e2e-eng-14`
- Title: `English learning tip 14`
- Creator: `LinGrow Studio`
- Description: `An English learning tip.`
- Category: English / `allocationCategory: ENGLISH`
- Level: `B1`
- Duration: `20` seconds
- Provider/source: `sourceType=lingrow`, `playbackType=html5_video`
- Playback ref: `/videos/reel-e2e-eng-14` (local relative path, no file extension)
- Thumbnail: empty
- Status before fix: `APPROVED`, `pipelineStatus:DISCOVERED`, `shortFormStatus:null`
- Embedding/permission docs existed (not the failure point).

## Symptom
Reel card rendered correctly. Video player showed `Unable to play media.` on scroll to the 3rd reel.

## Root cause (confirmed)
The referenced local media asset does **not exist**. The path `/videos/reel-e2e-eng-14` (and the same pattern for other seeded fixtures) had no real file anywhere in the repo/storage.

Because the Express SPA fallback returned `index.html` with **HTTP 200 `text/html`** for unknown non-API paths, the browser `<video>` element received HTML instead of video bytes and failed with a media decode/playback error ("Unable to play media").

Evidence:
- `GET /videos/reel-e2e-eng-14` (before fix) returned `HTTP 200`, `Content-Type: text/html; charset=UTF-8`, body = SPA `index.html` (6143 bytes).
- No `reel-e2e-*` media files existed under frontend/backend.
- The video is a seeded fixture record with a fake local playbackRef, not a real LinGrow Studio media asset.

## Not the cause
- Not a YouTube/provider-routing mismatch (record was correctly `html5_video`/lingrow).
- Not a codec/MIME/range issue of a real media file (no media file existed).
- Not a YouTube embed/permission issue.
- Not an auth issue (feed API returned 200 and card rendered).

## Fix applied
1. **SPA fallback guard (code):** `backend/src/app.js` now returns `404 JSON {error:"Media not found"}` for missing `/videos/*` and `/media/*` paths instead of falling back to SPA HTML. This prevents 200-HTML-masquerading-as-video failures.
2. **Data quarantine (no deletion):** 42 approved `html5_video` lingrow fixture records with confirmed-missing fake local refs (`/videos/reel-e2e-*`, `/videos/reel-fix-*`, and other fake fixture paths) were set to `status:NEEDS_REVIEW`, `pipelineStatus:QUARANTINED`, `rejectionReason:"Missing local media asset (fake fixture playbackRef); quarantined pending verified replacement."` The affected record (`English learning tip 14`, `6b2366f2af6bd35540d7887b`) was among them. No records deleted.
3. **Player/feed behavior already safe:** player shows error state and scrolling continues; failed media does not block next reel; no XP/watch completion is awarded by the client for failed playback.

## Result
- `GET /videos/reel-e2e-eng-14` now returns **404 JSON** (not 200 HTML).
- Student feed no longer includes the broken record (student API `GET /videos/:id` returns 404 "Video not available").
- Feed now contains only actually playable approved items (real MP4 fixture + YouTube fixture). Scrolling between remaining reels works with no "Unable to play media".
