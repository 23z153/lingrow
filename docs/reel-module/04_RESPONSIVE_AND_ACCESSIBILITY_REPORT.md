# 04 — Responsive (5 Viewports) & Accessibility Report

## 1. Responsive Testing Method

The browser tool has no viewport-emulation API. A temporary same-origin harness
`frontend/__qa_viewport__.html` (deleted after testing) embedded the app in an exact-size iframe
(`width × height` set to the target CSS viewport, visually scaled to fit the 1000×700 host window).
A cross-origin `about:blank` iframe approach was rejected first because `localStorage` access is blocked
cross-origin; the same-origin harness preserved the logged-in session (`lingrow_token` present in every run).
Layout was measured inside the iframe context with `window.innerWidth/Height` equal to the target viewport,
and each viewport was screenshotted.

## 2. Viewport Matrix — After Fix

Metrics checked at each viewport: document horizontal overflow, grid column template, stage card size and
within-viewport status, side-panel `scrollWidth` vs `clientWidth`, nav controls, rail buttons, Save Word buttons,
tab buttons, player presence.

| Viewport | Grid columns | Stage card (w×h) | Card in view | Horizontal overflow | Side panel scroll/client | Nav in view | Rails in view | Save Word in view | Tabs in view |
|---|---|---|---|---|---|---|---|---|---|
| 1440×900 desktop | `420px 698.6px` | 420 × 684 | yes | none | 697 / 697 | yes | yes | yes | yes |
| 1366×768 laptop | `420px 625px` | 420 × 584 | yes | none | 623 / 623 | yes | yes | yes | yes |
| 768×1024 tablet | `737.6px` (1 col) | 738 × 778 | yes | none | 736 / 736 | yes | yes | yes | yes |
| 390×844 mobile | `360px` (1 col) | 360 × 640 | yes | none | 358 / 358 | yes | yes | yes | yes |
| 360×800 small mobile | `329.6px` (1 col) | 330 × 586 | yes | none | 328 / 328 | yes | yes | yes | yes |
| 1000×700 host window | `420px 258.6px` | — (420 wide stage col) | yes | none | 257 / 257 | yes | yes | yes (x 802–911 ≤ 1000) | yes |

- At 768×1024 and below the layout collapses to one column with a hamburger sidebar toggle; player still mounts
  (`hasPlayer=true`) and all controls remain reachable.
- At 1000×700 the booster header pill wraps below the title and each vocab row wraps speak/save actions onto the
  next line; no clipping.

## 3. Defect Found Before Fix (DEF-R1)

Measured **before** the CSS fix:

| Viewport | Observation |
|---|---|
| 1000×700 (real host viewport) | `.discover-side-panel` `clientWidth=258`, `scrollWidth=324` → overflow; "Save Word" buttons right edges 1020–1038 px > 1000 px, clipped. Grid columns resolved to `418.6px 260px`; collapse breakpoint only at ≤920px. |
| 360×800 | Stage card width 362 px (left 12, right 374) exceeded 360 px viewport; shell width 330 px; card and nav clipped (column `362.138px`). |
| 1440×900, 1366×768, 768×1024, 390×844 | Passed even before fix. |

**Root cause:** `.discover-feed-layout` used `minmax(280px,420px) minmax(260px,1fr)` and, at ≤920px,
`1fr`; grid items default to `min-width:auto`, so the non-wrapping `.row` vocab lines (word + part-of-speech +
speak button + "+ Save Word") imposed a min-content width (~324–362 px) that exceeded the 258 px track at
1000 px and the 330 px shell at 360 px, causing the grid track/content to blow out and clip.

**Fix (smallest safe CSS change in `frontend/css/discover.css`):**
```css
.discover-feed-layout {
  grid-template-columns: minmax(280px, 420px) minmax(0, 1fr);
}
@media (max-width: 920px) {
  .discover-feed-layout { grid-template-columns: minmax(0, 1fr); }
}
.discover-side-panel { min-width: 0; }
.discover-side-panel .row { flex-wrap: wrap; }
```

Verified post-fix at all five viewports plus the 1000×700 host window (table above).
Regression coverage: `backend/tests/discoverReelUiRegression.test.js` (DEF-R1 tests).

## 4. Accessibility Audit

Performed on the loaded Discover feed at 1000×700 (post-login, real video fixture).

### Controls & names
- **30 interactive controls** audited (`button, a, input, select, textarea, iframe, video`) inside `.discover-shell`.
- **0 controls without an accessible name** (buttons use `aria-label` or visible text; textarea has placeholder;
  video has `aria-label` = title; iframe has an accessible `title`).
- Icon-only rail buttons use `aria-label` ("Toggle mute", "Like video", "Save video", "Not interested",
  "Report video"); booster word buttons expose "Pronounce <word>" plus visible text.
- **DEF-R2 fixed:** Like, Save, and Mute rail buttons previously exposed state only via CSS `active` class.
  `aria-pressed` is now rendered initially (`false`/`true` from `userState.liked`/`saved`/`feedState.muted`) and
  updated in the click handlers (`setAttribute('aria-pressed', ...)`).

### Headings & structure
- Discover view uses `H2` "🎬 Discover Realm" → `H3` "⚡ English Booster" (subsections in booster cards use styled
  `div`s rather than headings). No skipped heading level inside the module; top-level view heading is H2 across
  the app (app shell owns the page H1/brand).
- Semantic landmarks present (`main`, tabs rendered as buttons inside a tablist container).

### Images & media
- Dragon avatar `<img>` has `alt="Astral Dragon"`.
- `<video>` has `aria-label` equal to video title, native `controls=true`, `playsInline=true`.
- YouTube `<iframe>` has a non-empty `title` and `allowFullscreen=true`.

### Color contrast (WCAG AA sample)
| Element | Text | Background | Font | Ratio | AA normal (≥4.5) |
|---|---|---|---|---|---|
| `.discover-tab-btn` | rgb(124,58,237) | rgb(237,233,254) | 13px / 600 | 4.80 | pass |
| `.discover-tab-btn.active` | rgb(124,58,237) | rgb(237,233,254) | 13px / 600 | 4.80 | pass |
| `.discover-meta-creator` | rgb(203,213,225) | rgb(11,16,32) | 12px / 400 | 12.75 | pass |
| `.discover-booster-card div` | rgb(15,23,42) | rgb(241,245,249) | 13.5px / 700 | 16.30 | pass |
| `.discover-booster-card b` | rgb(15,23,42) | rgb(241,245,249) | 12.5px / 700 | 16.30 | pass |
| `.discover-topic-pill` | white | rgb(124,58,237) | 11.5px / 700 | 5.70 | pass |
| `.discover-allocation-pill` | rgb(248,250,252) | rgb(11,16,32) | 15px / 400 | 18.10 | pass |
| `.discover-meta-title` | white | rgb(11,16,32) | 15px / 700 | 18.93 | pass |

### Keyboard & focus
- Tab order moved through Feed/Interests tab buttons and stage card; visible focus outlines observed:
  buttons `solid 2.4px rgb(56,189,248)` (astral), stage card `solid 2.4px rgb(245,158,11)`.
- Global app CSS defines `*:focus-visible { outline: 3px solid rgba(124,58,237,0.40); outline-offset: 2px; }`
  and `button:focus-visible, a:focus-visible` with 3px astral outline.
- Reel keyboard shortcuts `ArrowDown/ArrowUp` and `j/k` verified live (ArrowDown moved 4/8 → 5/8).
- YouTube iframe receives focus via host browser (native frame); computed outline `none` on the iframe element
  itself — minor third-party embed limitation.
- `prefers-reduced-motion: reduce` disables transitions on `.discover-rail-btn`, `.discover-tab-btn`,
  `.discover-chip`.

### Minor accessibility observations (non-blocking)
- Tab buttons are 35 px tall (below 44×44 px touch-target guideline) and icon rail buttons are 42×42 px.
- Booster section titles ("1. Key Vocabulary", "2. Useful Sentence Patterns", etc.) are styled `<div>`s rather
  than real headings; adding headings would improve screen-reader navigation.
- Autoplay is not used (`autoplay:0` for YouTube, `preload=metadata` for video); media controls are native/visible.
