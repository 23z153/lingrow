# Responsive Test Report — Five Viewports

**Tool:** in-app Chromium browser at host viewport 1000×700 CSS px.
**Method:** temporary same-origin harness `frontend/__qa_viewport__.html` embedded the live app (`/#discover`) in an iframe sized exactly to each target CSS viewport (visually scaled to fit the host); layout measured inside the iframe context (`window.innerWidth/innerHeight` equal to the target viewport). Harness file was deleted after testing. Session was the signed-in demo student; each viewport loaded the final feed (batch size 10, final CSS).

## 1. Viewport Metrics (Final Code)

| Viewport | Feed (w×h) | Stage (w×h) | Stage aspect | Doc overflow X/Y | Tabs in view | Actions in view (button count) | Meta/action overlap | Active player boxes | Playing | Layout / legacy UI |
|---|---|---|---|---|---:|---:|---:|---:|---|---|
| **1440×900** | 1185×773 | 435×773 | 0.5627 | false / false | yes | yes (5) | false | 1 | true | `.view--reel` + `discover-reel-active`; no legacy grid/booster text |
| **1366×768** | 1111×641 | 360×641 | 0.5616 | false / false | yes | yes (5) | false | 1 | true | same |
| **768×1024** | 768×916 | 515×916 | 0.5622 | false / false | yes | yes (5) | false | 1 | true | same |
| **390×844** | 390×703 | 390×694 | **0.5625** | false / false | yes | yes (5) | false | 1 | true | same |
| **360×800** | 360×659 | 360×640 | **0.5625** | false / false | yes | yes (5) | false | 1 | true | same |

Additional measurements:

- Feed `scroll-snap-type: y mandatory` at every viewport; feed width matched main content area (1185px at 1440 desktop with sidebar; full width 384/390/360/768 where sidebar collapses).
- Stage always fully within viewport (`stageInView: true`), stage width never exceeded feed width; bottom overlay meta never overlapped the right action rail.
- Top header heights: 61px desktop (1440/1366), 46px at 768×1024, 79px at 390/360.
- Scrollable feed heights with 10 items: 7727 / 6407 / 9164 / 7032 / 6592px (one viewport-height per reel, no document scroll).
- `.discover-tab-btn` tabs all in view; 5 action buttons (Like, Save, Not for me, Report, Mute) all in view; all 5 reels-free of classroom/booster text at each viewport.

### Mobile aspect-ratio fix (DEF-R7)

During testing, the initial ≤520px rule forced `.reel-stage { width: 100%; height: 100%; aspect-ratio: auto; }`, producing 0.5548 (390×844) and 0.5463 (360×800) stage ratios (video area not exact 9:16). Fixed with:

```css
@media (max-width: 520px) {
  .reel-stage {
    height: min(100%, calc(100vw * 16 / 9));
    width: auto;
    max-width: 100%;
    aspect-ratio: 9 / 16;
    margin: 0 auto;
    box-shadow: none;
  }
}
```

Re-measured after fix: both phone viewports report exactly **0.5625**.

## 2. Responsive Controls & Accessibility

- Action buttons are 44×44px minimum tap targets with visible labels (labels hidden only at `max-height: 700px`), clear `.active` state on Like/Save, `aria-pressed` updated in JS.
- Text overlays use white/near-white text with text-shadow over a dark bottom vignette; top chips use dark translucent backgrounds with light text.
- Tabs have `role="tablist"`/`aria-label`; feed has `role="feed"`, `aria-label`, `aria-busy` during initial load; feed container is focusable; buttons have `type="button"` and `aria-label`s.
- `prefers-reduced-motion: reduce` disables tab/action/progress transitions and skeleton/spinner animations.
- Focus-visible outlines are defined for tabs (cyan) and action buttons.

## 3. Screenshots

All screenshots captured from the actual app via the same-origin viewport harness; mobile screenshots re-captured after the 9:16 fix.

| Viewport | File |
|---|---|
| 1440×900 | ![1440x900](screenshots/reel-1440x900.jpeg) `screenshots/reel-1440x900.jpeg` |
| 1366×768 | ![1366x768](screenshots/reel-1366x768.jpeg) `screenshots/reel-1366x768.jpeg` |
| 768×1024 | ![768x1024](screenshots/reel-768x1024.jpeg) `screenshots/reel-768x1024.jpeg` |
| 390×844 | ![390x844](screenshots/reel-390x844.jpeg) `screenshots/reel-390x844.jpeg` |
| 360×800 | ![360x800](screenshots/reel-360x800.jpeg) `screenshots/reel-360x800.jpeg` |

Admin daily ingestion panel (System Health, 1000×700 host):

![admin daily ingestion](screenshots/admin-daily-ingestion.jpeg)

Using standard Markdown image links for inline preview; files are in `docs/reel-upgrade/screenshots/`.

## 4. Per-Viewport Functional Notes

- **Desktop (1440/1366):** 9:16 stage centered in wide dark feed area; right action rail sits inside the stage; meta bottom-left; no page scroll; sidebar/app chrome preserved outside reel view.
- **Tablet (768×1024):** sidebar collapses by existing app responsive behavior; reel feed full width; stage centered 515×916 (≈9:16); tabs/actions all visible.
- **Phones (390×844, 360×800):** header wraps cleanly; subtitle hidden below 900px; stage bounded to exact 9:16 with slight dark letterbox margin (≈4–10px) because feed viewport is slightly taller than 9:16; actions and meta remain inside viewport and non-overlapping.
- **Old classroom/quiz interface:** absent (`oldUI: false`, `boosterText: false`) at all five viewports.

## 5. Limitations

- No real mobile device/browser or OS-level virtual keyboard/viewport-chrome testing; exact CSS viewports were measured inside a same-origin iframe harness in Chromium (equivalent CSS layout viewport; screenshots show the scaled harness frame within the 1000×700 host window).
- Screenshot shows the HTML5 flower fixture (landscape media inside 9:16 stage, object-fit contain), hence black bars inside the stage around the video; UI chrome remains correctly positioned.
- Browser zoom/text-scaling beyond default was not tested.
