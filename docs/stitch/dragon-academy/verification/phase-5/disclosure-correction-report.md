# Phase 5 — Disclosure Correction Report

## Scope
- **Only file modified in this task:** `frontend/js/views-world-stage.js`
- **Change:** corrected the two existing World Stage disclosure strings (setup + live) only. No other source/HTML/CSS/backend/test/config/asset files modified.
- No reset/clean/stash/checkout/overwrite/format/commit.

## Before/after disclosure text

### Setup disclosure (line 366)
**Before (this task):**
`When you use voice, your browser may process audio for speech recognition. LinGrow saves your transcript and speech report, not raw audio recordings.`

**After:**
`Voice input may be processed by your browser's speech-recognition service or sent to LinGrow's server for speech processing when browser recognition is unavailable. World Stage saves your transcript and audience answers. The World Stage backend does not store raw audio recordings. Sessions and transcripts do not automatically expire, and there is currently no in-app option to delete them.`

### Live disclosure (line 588)
**Before (this task):**
`Transcript and report are saved; raw audio is not stored.`

**After:**
`Voice may be processed by browser speech recognition or LinGrow's server fallback. Your transcript and audience answers are saved; raw audio recordings are not stored by the World Stage backend. Sessions and transcripts do not automatically expire, and in-app deletion is currently unavailable.`

## Required factual points coverage (both disclosures)
1. **Browser speech recognition or server-side speech-processing fallback:** PASS (both mention browser speech recognition/service and LinGrow server fallback/sent to server for speech processing when browser recognition unavailable).
2. **Saves transcript text and audience answers:** PASS (both state transcript and audience answers are saved).
3. **Raw audio recordings not stored by World Stage backend:** PASS (both state raw audio recordings are not stored / not stored by the World Stage backend).
4. **No automatic expiry; no in-app deletion option:** PASS (both state sessions and transcripts do not automatically expire and in-app deletion is currently unavailable / no in-app option to delete them).

No unsupported claims added (no third-party retention, no encryption guarantees, no browser-local-only processing, no external-provider deletion claims, no privacy/security certifications).

## Exact source lines (after)
- `frontend/js/views-world-stage.js:366` — setup disclosure (`ws-privacy-note`, id preserved, icon/structure preserved)
- `frontend/js/views-world-stage.js:588` — live disclosure (`ws-privacy-note ws-privacy-note--live`, structure preserved)

## Diff (this task's disclosure changes)
The working tree already contained the uncommitted Phase 5 implementation. This task changed only the two disclosure strings. The git diff vs HEAD includes the pre-existing Phase 5 uncommitted changes; the disclosure-specific lines in that diff are:

```diff
+              <p class="ws-privacy-note" id="ws-privacy-note">${icon('shield', 14)} <span>Voice input may be processed by your browser&apos;s speech-recognition service or sent to LinGrow&apos;s server for speech processing when browser recognition is unavailable. World Stage saves your transcript and audience answers. The World Stage backend does not store raw audio recordings. Sessions and transcripts do not automatically expire, and there is currently no in-app option to delete them.</span></p>
+                <p class="ws-privacy-note ws-privacy-note--live">Voice may be processed by browser speech recognition or LinGrow&apos;s server fallback. Your transcript and audience answers are saved; raw audio recordings are not stored by the World Stage backend. Sessions and transcripts do not automatically expire, and in-app deletion is currently unavailable.</p>
```

No other lines were changed by this task. DOM structure, classes, IDs, event handlers, accessibility attributes, mic behavior, speech processing, API requests, and transcript persistence unchanged.

## Hashes

### Before this correction (after Phase 5 implementation, before this task)
- `frontend/js/views-world-stage.js`: `39C036E7BB3A737D04D19C118AD307678AB5422A2029C4A96123986EBA318922` (57217 bytes)

### After this correction
- `frontend/js/views-world-stage.js`: `735CF05C052517A2A0467ABAC0872E9A02CB0F53C8EF30D5FCC33A97EBA18F49` (57711 bytes)

### Phase 1–4 / protected files (before and after — unchanged)
| File | SHA-256 | Status |
|---|---|---|
| `frontend/index.html` | `C654900BB441843DE72F4E5485FD82F0D41E1EB6317B2DB86611020B44741334` | UNCHANGED |
| `frontend/js/map-home.js` | `F12946772A0B0233BF5F6D2A3C3ABF975B737E7E3593682B73D235F9B7C0B645` | UNCHANGED |
| `frontend/js/views-dragon-academy.js` | `F888BE2C24C8B134AB9760B59CB5F3C07DC78DF1D9045A9F43174A973AD412FE` | UNCHANGED |
| `frontend/js/views-student.js` | `5EDEF566B040C7D07471103C422065116223C69432E6D51FCF5CB7D33315A322` | UNCHANGED |
| `frontend/js/views-simulator.js` | `5F07714739F9A2A6EA73AB7F7BE0BB6C5362BE97531E803FF465C7EF53A747F0` | UNCHANGED |
| `frontend/css/dragon-stitch.css` | `65860C54CDCE68E8DBD91DC2432F1B77B65636139E76A9F9A4618A1299F45164` | UNCHANGED |
| `frontend/css/world-stage.css` | `077426AA25D9D80E36D5C09FEE56FAC0EC17950BB49C0448BD61B90E76339CEA` | UNCHANGED |
| `frontend/js/speech.js` | `B301855DC6434020B3E28F4EA40EE453EEA6BCF1F1B68ECF5ABE8E9995C0DFDF` | UNCHANGED |
| `frontend/js/mic-ui.js` | `8EEA74BAD792F4C9B5CA76792EB52A3303DF371E2A2F56C703DD8557FBB88DF2` | UNCHANGED |
| `frontend/js/app.js` | `3A6E5B0F08A316E2D9D58274080F140444F5FA09462364E9C22DEA5C64259C90` | UNCHANGED |

## Tests / checks
- `node --check frontend/js/views-world-stage.js` — **PASS** (exit 0).
- `git diff --check -- frontend/js/views-world-stage.js` — **PASS** (exit 0; LF/CRLF warning only, no whitespace/error markers).
- Disclosure factual-point review — **PASS** (all 4 points present in both setup and live disclosures).
- Phase 1–4 hash recheck — **PASS** (all unchanged).
- Only-file-modified check — **PASS** (`frontend/js/views-world-stage.js` only; no other tracked file changed by this task).

## Browser verification
Not performed (no browser launched). This task was text/copy correction only.

## Final `git status --short`
```
 M frontend/index.html
 M frontend/js/map-home.js
 M frontend/js/views-dragon-academy.js
 M frontend/js/views-simulator.js
 M frontend/js/views-student.js
 M frontend/js/views-world-stage.js
?? docs/stitch/
?? frontend/css/dragon-stitch.css
?? frontend/img/stitch/
?? opencode.jsonc
```

## Limitations
- This corrects the UI disclosure text only; it does not add consent controls, retention controls, deletion endpoints, or backend behavior changes.
- Server-side fallback/transcript-retention behavior remains as implemented; disclosure now describes it accurately.
- No browser rendering verification performed.

**Result:** Disclosure correction PASSED. No other source file was changed.
