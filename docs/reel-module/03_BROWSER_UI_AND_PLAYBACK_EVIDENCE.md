# 03 — Browser UI & Playback Evidence

**Tool:** in-app browser (Chromium-based), host viewport 1000×700 CSS px, DPR ≈ 1.25.
**App:** `http://127.0.0.1:5000/#discover`, signed in via Demo login `student (Advanced)` + Sign in
(password `password123`).

## 1. Initial Render

- Discover view loaded: heading "🎬 Discover Realm", subtitle, tabs Feed / Interests / Progress & Saved.
- Feed rendered 8 reels (`limit=8`), first card `Python programming tip 19` ("Python programming tip" fixtures),
  nav "▲ Previous 1 / 8 ▼ Next", allocation pill "🎯 FOR YOUR INTERESTS".
- English Booster side panel populated from `/videos/:id/booster` for the current video
  (Key Vocabulary with pronounce + "+ Save Word", Useful Sentence Patterns, Speaking practice, Quick Quiz).
- Later reloads surfaced the two real playback fixtures at positions 1–2 (YouTube fixture then real MP4), and
  prefetch grew the loaded reel list from 8 → 20 → 37 items.

## 2. Tab Switching

| Tab | Observed |
|---|---|
| Feed | Reel card + booster panel + nav; allocation pill switches per card (`🎯 FOR YOUR INTERESTS` / `🗣️ IMPROVE YOUR ENGLISH`) |
| Interests | "Personalize Your Discover Realm" with category chips; Python selected (`pressed=true`) |
| Progress & Saved | Cards "Words Learned", "Quiz Accuracy", "Discover XP Earned", Activity Summary, Saved Videos list; initially zeros, updated after interactions |

## 3. Reel Navigation

- **Next button:** title changed `tip 18 → tip 16 → English tip 14 → tip 15`; allocation pill alternated
  INTEREST / ENGLISH appropriately; counter incremented each step.
- **Keyboard `ArrowDown`:** advanced from position 4/8 to 5/8 (key handler also supports `ArrowUp`, `j`, `k`,
  ignoring inputs/textareas/selects).
- **Prefetch:** list grew 8 → 20 → 37 as the end was approached.
- **Boundary:** at 37/37, "▼ Next" was `disabled=true`, "▲ Previous" enabled; clicking Previous moved to 36/37.
- **Previous at start:** disabled at index 0 (rendered `disabled` on initial card).
- **Touch swipe:** handler present (touchstart/touchend with >50px vertical delta → next/prev), code-reviewed; not
  executable in desktop Chromium.

## 4. Interactions Through UI

| Action | Result |
|---|---|
| Like | Button gained `active` class; second click removed it (unlike); `aria-pressed` now toggles true/false (DEF-R2 fix) |
| Save | Button gained `active`; toast "✨ Saved for revision!"; second video save verified via API; saved list updated in Progress tab |
| Report | Opened "Report Video" modal; selected reason `playback_broken` in combobox; entered details; Submit → modal closed + toast "📜 Report submitted for moderator review." |
| Booster Quiz | Selected first option for both of 2 questions; Submit Quiz → "Accuracy: 100% (2/2) · +20 XP earned!" |
| Booster Save Word / Speaking | API-verified in report 02; UI buttons present and wired; speaking UI returns score/XP from API |
| Progress tab after actions | Quiz Accuracy 100%, Discover XP Earned 20 XP, Saved videos 1 (saved video title listed), Words Learned 0 (booster vocab save not performed through UI in this run) |

## 5. Refresh & History

- **Refresh:** after reload on `#discover`, `lingrow_token` present, Discover re-rendered (1/8),
  `/saved` still returned 1 item ("English learning tip 2"), `/progress` still `xpEarned: 20`, `quizAccuracy: 100`.
- One later reload mid-session landed on the login screen (`lingrow_token` absent); re-login through Demo button
  restored everything. Not reproducible as a Reel defect; noted as an observation (possibly token expiry/cleanup).
  Refresh persistence was explicitly verified before that event.
- **Back / Forward:** clicking sidebar "Dragon Kingdom" set `#dashboard`; clicking "Discover Realm" set `#discover`.
  Browser **Back** returned to the tab's previous blank entry (body empty, `history.length` unchanged at 2) because
  in-app view switches use `replaceState`; **Forward** restored `#discover` with the reel freshly rendered (1/8).
  This is app-wide SPA navigation behavior, not specific to the Reel module.

## 6. Playback Verification

### 6.1 HTML5 Video (`playbackType: html5_video`)
Fixture: `reel-real-mp4-flower` (admin-created, `reel-real-mp4-flower`,
`playbackRef: https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4`).

| Property / action | Observed |
|---|---|
| `<video>` element present | yes, `controls=true`, `playsInline=true`, `muted=true`, `loop=true` |
| `readyState` | 4 (HAVE_ENOUGH_DATA) |
| `duration` | 5.055 s |
| Intrinsic dimensions | 960 × 540 |
| Initial state | paused before `.play()` |
| Calling `play()` | resolved, `paused=false`, `error=null` |
| `currentTime` progression | 1.4618 s → 2.4612 s after 1 s wait |
| Visual screenshot | real flower video frame rendered inside the 9:16 stage card (video covers frame) |
| Media error | none |

### 6.2 YouTube IFrame (`playbackType: youtube_iframe`)
Fixture: `6b2374d806540508759ad27a`, `externalId: M7lc1UVf-VE` (official YouTube IFrame API demo video),
inserted into `discovervideos` + `discovervideopermissions` (permissionVerified, embedAllowed, shortFormVerified)
because live YouTube approval requires a Data API key not present in this environment.

| Property / action | Observed |
|---|---|
| `window.YT.Player` loaded | true (`https://www.youtube.com/iframe_api` reachable; youtube.com 200) |
| Iframe rendered | 1 iframe inside `.discover-player-box` |
| Iframe src | `https://www.youtube.com/embed/M7lc1UVf-VE?autoplay=0&mute=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=1&origin=http%3A%2F%2F127.0.0.1%3A5000...` |
| `getVideoId()` | `M7lc1UVf-VE` |
| State before | 5 (CUED) |
| `playVideo()` | returned true |
| State after (4 polls over 4.5 s) | 1 (PLAYING) at every poll, timed 1.5 s, 3.0 s, 4.5 s after start |
| Unavailable fallback (`#discover-player-unavailable`) | not shown (video valid) |
| Iframe a11y attrs | `title="YouTube Developers Live: Embedded Web Player Customization"`, `allowFullscreen=true`, `allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"` |

### 6.3 Fallback / Error Paths (code review + observed)
- Original synthetic fixture videos reference `/videos/*.mp4` files that do not exist on disk (no media assets in
  repo); the native `<video>` element displayed "Unable to play media." as expected for missing files. This is
  fixture data absence, not a player defect.
- `discover-player.js` blocks unsafe `playbackRef` (`isSafeSrc` requires relative `/` or `https://`), and shows
  "Blocked unsafe video playback reference."
- YouTube error handler maps IFrame error codes 100/101/150/152 to explicit unavailable/embedding-disabled
  messages; API script failure falls back to a plain `youtube-nocookie.com` iframe.

## 7. Performance (browser)

- `setView('discover')` → stage card, booster panel, and player mounted in **28 ms** (same frame-batch measurement).
- Discover shell node count: 105.
- Resource timings: `/api/v1/discover/feed?limit=8` 8–11 ms, `/videos/:id/booster` 6–7 ms, `/interact` 7–8 ms.

## 8. Console / Network

- Error-level console messages: 2 × `Failed to load resource: 401 (Unauthorized)` from pre-login boot
  (`/api/auth/me` and `/api/v1/discover/feed` before authentication). No JavaScript runtime exceptions.
- Warnings: `Unrecognized feature: 'web-share'` (YouTube embed), `powerPreference ignored on Windows`
  (WebGL/AdaClient from YouTube iframe) — third-party embed warnings, not app errors.

## 9. Screenshots Captured (evidence paths in browser export cache)

- Desktop feed with YouTube IFrame fixture:
  `...\browser-exports\...\6bdbde94-0009-4550-984f-bb6737219c76\0\screenshot.jpeg`
- Desktop feed with real MP4 playback:
  `...\browser-exports\...\391ab228-1c2a-4912-9d19-e70bce29bb10\0\screenshot.jpeg`
- Post-fix 1000×700 layout (wrapped booster rows):
  `...\browser-exports\...\f844d361-485a-4bef-8eb2-479654de0406\0\screenshot.jpeg`
- Booster quiz result and Progress tab, plus 5 responsive viewport screenshots — captured during this session
  (see report 04 for viewport metrics).
