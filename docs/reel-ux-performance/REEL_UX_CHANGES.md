# Reel UX Changes

Only `frontend/js/discover/*` + `frontend/css/discover.css` (+ additive `Api.request` signal option) changed. No classroom UI exists in the Reel viewer (verified again: no booster/speaking/quiz markup in feed JS); separate learning modules untouched.

- **Back button:** circular arrow in the Discover header (all tabs) → `setView('dashboard')` (fallback `history.back()`), styled for light + reel-dark themes, focus-visible ring.
- **Share control:** new rail button (bi-share). Uses `navigator.share` when available, else clipboard copy of the canonical `/#discover` URL, with toast feedback. Client-side only — no invented counts/statistics, no new backend route.
- **Tap-to-toggle:** tapping the stage (excluding buttons/links) toggles play/pause via existing player SPIKE (`togglePlay`); state reflected by existing `data-reel-state` sync. Verified in browser: tap → paused, tap → playing.
- **Kept:** minimal dark header (heading + compact tabs), 9:16 stage, bottom meta (creator/title/short desc/category·level·duration), action rail (Like/Save/Share/Not-for-me/Report/Mute) with 44px targets + `aria-pressed`, top category/allocation chips, thin progress bar, skeleton/empty/error/exhausted states, reduced-motion support.
- No large cards/headers added; header remains slim (subtitle auto-hidden ≤900px as before).
