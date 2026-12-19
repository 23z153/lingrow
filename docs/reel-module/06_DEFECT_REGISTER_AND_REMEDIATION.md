# 06 — Defect Register & Remediation

**Backup before any code change:**
`C:\Users\HP\AppData\Local\Temp\opencode\backups\lingrow-ai-backup-20261217-095952`
with `BACKUP_MANIFEST_SHA256.txt` (5,205 entries).

Only files listed under "Changes" were modified/added by QA. No existing tracked working-tree modifications were
altered; no commit/push/deploy was performed; no `.env`/credentials touched.

## Fixed Defects

### DEF-R1 — English Booster side panel overflows/clips at ~1000 px and 360 px (Medium, UI/Layout)

- **Reproduction:**
  - At the real browser viewport 1000×700 (signed-in student on Discover): `.discover-side-panel` had
    `clientWidth=258`, `scrollWidth=324`; "+ Save Word" buttons had right edges 1020–1038 px (> 1000 px),
    visibly clipped.
  - In 360×800 viewport harness: `.discover-stage-card` width was 362 px with right edge 374 px (> 360 px);
    Discover shell width was 330 px; card and navigation controls were clipped.
  - 1440×900, 1366×768, 768×1024 and 390×844 passed.
- **Root cause:** `.discover-feed-layout` used `grid-template-columns: minmax(280px,420px) minmax(260px,1fr)`
  (and `1fr` under 920 px). Grid items default to `min-width:auto`, and the Booster vocabulary rows use the global
  non-wrapping `.row { display:flex; align-items:center }` containing word + part of speech + pronounce button +
  "+ Save Word". Their min-content width (~324–362 px) exceeded the available track (258 px at 1000 px; 330 px
  shell at 360 px), blowing out the track and clipping content.
- **Fix (`frontend/css/discover.css`, minimal):**
  - desktop columns → `minmax(280px, 420px) minmax(0, 1fr)`
  - mobile (≤920 px) → `minmax(0, 1fr)`
  - `.discover-side-panel { min-width: 0; }`
  - `.discover-side-panel .row { flex-wrap: wrap; }`
- **Regression tests:** `backend/tests/discoverReelUiRegression.test.js` — two tests asserting grid track
  definitions, side-panel `min-width:0`, and booster row wrap rule (static guard consistent with existing
  `frontendRace10D.test.js` / `phase12Regression.test.js` frontend guard style).
- **Verification after fix:** at 1000×700 → side panel `clientWidth=257 = scrollWidth=257`, Save Word buttons
  within view (right 911 ≤ 1000), no document horizontal overflow; at 360×800 → card 330 px (right 342 ≤ 360),
  no overflow; all 5 target viewports pass (see report 04).

### DEF-R2 — Like / Save / Mute rail toggles lack `aria-pressed` state (Low, Accessibility)

- **Reproduction:** audited controls showed Like/Save/Mute exposed state only through the `.active` CSS class;
  `aria-pressed` was `null` before and after toggling.
- **Fix (`frontend/js/discover/discover-feed.js`, minimal):** render initial
  `aria-pressed="${... ? 'true' : 'false'}"` on `#discover-mute-btn`, `#discover-like-btn`, `#discover-save-btn`,
  and update via `setAttribute('aria-pressed', ...)` after like/unlike and save/unsave responses.
- **Regression tests:** `discoverReelUiRegression.test.js` — asserts initial attributes and both dynamic
  `setAttribute('aria-pressed', ...)` updates.
- **Verification after fix:** rendered DOM showed `likePressed:"false"`, `savePressed:"false"`,
  `mutePressed:"true"`; toggling updates class and aria state.

### DEF-R3 — Admin video create returns 500 for non-numeric `durationSeconds` operator payload (Low, Input validation)

- **Reproduction:** admin `POST /api/v1/discover/admin/videos/create` with
  `durationSeconds: { "$gt": 5 }` returned **500**; `Number({...})` produced `NaN` and Mongoose threw a cast
  `ValidationError` that fell through to the generic 500 catch.
- **Fix (`backend/src/routes/discover.js`, minimal):**
  ```js
  const parsedDuration = Number(durationSeconds);
  if (!Number.isFinite(parsedDuration)) {
    return res.status(400).json({ error: 'durationSeconds must be a number' });
  }
  ```
  and pass `parsedDuration` into `Video.create` instead of `Number(durationSeconds)`.
- **Regression test:** `discoverReelUiRegression.test.js` — supertest `DEF-R3` posts `{ $gt: 5 }` as admin and
  expects HTTP 400 with `durationSeconds must be a number`.
- **Verification after fix:** focused test passed (4/4 in file). App server was restarted as a single process
  (old listener PID 43012 stopped; new PID 89108, single listener on port 5000, health 200). Live call returned:
  `POST .../admin/videos/create` → **400** `{"error":"durationSeconds must be a number"}`; student feed still
  200 with exact 60:40 allocation `{interestCount:3, englishCount:2, ...}`.

## Observations (Not Product Defects)

1. **Stage 3 script pending-video false fail:** `stage3-security.mjs` uses a helper `mk()` where
   `autoApprove: o.autoApprove !== false` defaults to `true`; its "pending" case therefore created an APPROVED
   video and reported `FAIL`. The dedicated `pending-check.mjs` properly creates with `autoApprove:false` and
   confirmed `201 status=PENDING`, `feed contains pending? 0`, and unverified approve → 400. Test-script bug, not
   app behavior.
2. **Back button blank page:** in-app view switching uses `replaceState`, so `history.length` stays 2 and Back
   exits to the prior blank tab entry; Forward re-renders Discover. App-wide SPA navigation behavior, not a Reel
   module defect.
3. **Admin reports initial 0 items:** an early check after 3 reports showed 0; re-verification with direct Mongo
   and admin API showed 6–7 OPEN reports returned correctly including UI-submitted report. Treated as transient
   observation; endpoint verified working.
4. **Original fixture videos cannot play:** synthetic fixture `playbackRef` values point to `/videos/*.mp4` files
   that do not exist in the repo; native `<video>` displays "Unable to play media." Real playback was verified
   with dedicated real media fixtures for both `html5_video` and `youtube_iframe`.
5. **One reload landed on login:** mid-session one browser reload showed the login screen without
   `lingrow_token`; re-login restored state. Refresh persistence had been verified earlier (token, saved video,
   XP, quiz accuracy all retained). Likely token expiry/session cleanup; not reproduced as a Reel bug.
6. **Stale 401 console errors:** 2 unauthenticated 401 responses (`/api/auth/me`, `/api/v1/discover/feed`) occur
   during boot before login; harmless and disappear once authenticated.
7. **Accessibility minor gaps:** tab buttons 35 px tall (below 44 px), booster section titles are styled `div`s
   rather than heading elements, YouTube embed iframe outline is `none` by host page default; non-blocking.

## Changes Made by QA

| File | Type | Summary |
|---|---|---|
| `frontend/css/discover.css` | Modified | DEF-R1 grid track/min-width/wrap fix |
| `frontend/js/discover/discover-feed.js` | Modified | DEF-R2 aria-pressed for Like/Save/Mute |
| `backend/src/routes/discover.js` | Modified | DEF-R3 finite number validation for `durationSeconds` |
| `backend/tests/discoverReelUiRegression.test.js` | Added | 4 regression tests covering DEF-R1/R2/R3 |
| `frontend/__qa_viewport__.html` | Temporary | Created and **deleted** after responsive testing |
| `docs/reel-module/*.md` | Added | These QA reports |

**Server state after QA:** single app process PID 89108 (`node server.js`, backend dir) listening on 5000;
`GET /api/health` 200; QA fixtures/users remain in dev DB (`lingrow_ai`) for reproducibility.
