# Dragon Academy — Extraction and Verification Report

**Overall verification status: PASS** — 33 checks run, 33 passed, 0 failed.  
**Project:** LinGrow AI: Dragon Academy (`projects/17402599972656584044`)  
**Reference root:** `docs/stitch/dragon-academy/`  
**Machine-readable results:** [`verification-results.json`](verification-results.json)

---

## 1. Preserved screen HTML exports

All 8 downloaded Stitch HTML exports were saved as-is under `screens/`. Their current UTF-8 byte counts and SHA-256 hashes match the values recorded immediately after download from Stitch MCP. The difference between HTML character count and byte count is due to multi-byte UTF-8 characters (such as em dashes and curly quotes).

| Preserved file | Device | Stitch dimensions | HTML chars | UTF-8 bytes | Integrity |
|---|---|---:|---:|---:|---|
| `screens/student-dashboard-desktop.html` | DESKTOP | 1280 × 1151 | 8,325,919 | 8,325,935 | SHA-256 matches |
| `screens/student-dashboard-mobile.html` | MOBILE | 390 × 1249 | 7,418,615 | 7,418,625 | SHA-256 matches |
| `screens/academy-map-desktop.html` | DESKTOP | 1280 × 1024 | 10,154,792 | 10,154,827 | SHA-256 matches |
| `screens/academy-map-mobile.html` | MOBILE | 390 × 1256 | 9,252,212 | 9,252,225 | SHA-256 matches |
| `screens/grammar-lesson-desktop.html` | DESKTOP | 1280 × 1024 | 1,959,195 | 1,959,204 | SHA-256 matches |
| `screens/grammar-question-mobile.html` | MOBILE | 390 × 884 | 19,444 | 19,451 | SHA-256 matches |
| `screens/speaking-simulator-desktop.html` | DESKTOP | 1280 × 1024 | 5,463,284 | 5,463,295 | SHA-256 matches |
| `screens/speaking-simulator-mobile.html` | MOBILE | 390 × 884 | 830,874 | 830,880 | SHA-256 matches |

The export files deliberately retain their original embedded base64 JPEG data, Tailwind CDN references, and prototype scripts. They are preserved exports, not optimized production assets.

Full SHA-256 hashes and per-screen asset lists are in [`screen-inventory.md`](screen-inventory.md) and [`screen-inventory.json`](screen-inventory.json).

---

## 2. Preserved design system

| File | Size | SHA-256 | Verification |
|---|---:|---|---|
| `design-system/manifest.json` | 34,609 bytes (34,561 chars) | `3622844b8eb3f8032b7045ce4f53f435569ccc3d93c6c1ede9e894a0282b1758` | Valid JSON; all expected keys present |
| `design-system/design-md.md` | 8,547 bytes (8,513 chars) | `f6030bf9792b39369ede3e3cc3c2ec29385c7da6f272e2e2802aace3ce981dfb` | Complete design guidance |
| `design-system/design-system-meta.json` | 1,349 bytes | `5fb39186ca571ea281257aeac699dddbe7827f2f9324a271b76a61176a0a13a8` | Matches manifest and designMd metadata |

Verified properties:

- Manifest top-level keys: `components`, `identity`, `isGeneratingComponents`, `designMd`, `source`, `version`, `tokens`.
- `manifest.designMd` is exactly equal to the contents of `design-md.md`.
- Token groups: `type` (11), `colors` (19), `surface` (2 theme maps), `spacing` (7), `radius` (6).
- Components: 5 families — Badge (2 variants), Button (3), Card (3), Tabs (2), Typography (3) — **13 variant HTML snippets total**.
- `identity` is present with name, statement, description, and voice guidance.

---

## 3. Extracted JPEG assets

All 8 unique embedded JPEG assets were extracted from the preserved screen HTML exports. Every asset was checked three ways:

1. Decoded bytes and SHA-256 match the source data-URI payload.
2. JPEG structure has valid SOI (`FF D8`) and EOI (`FF D9`) markers and a parsed SOF frame with matching dimensions.
3. Independent image-open verification using Windows PowerShell 5.1 `System.Drawing.Image.FromFile` succeeded and returned the same width and height.

| Filename | Dimensions | Exact bytes | System.Drawing open | Dimensions match | JPEG 8-bit / components |
|---|---:|---:|---|---|---|
| `assets/ai_partner_maya.jpg` | 1024 × 1024 | 611,911 | Passed | Passed | 8-bit, 3 components |
| `assets/ignis_academy_hero.jpg` | 1376 × 768 | 678,544 | Passed | Passed | 8-bit, 3 components |
| `assets/region_grammar_castle.jpg` | 1200 × 896 | 783,449 | Passed | Passed | 8-bit, 3 components |
| `assets/region_speaking_arena.jpg` | 1200 × 896 | 909,901 | Passed | Passed | 8-bit, 3 components |
| `assets/region_vocab_library.jpg` | 1200 × 896 | 1,309,892 | Passed | Passed | 8-bit, 3 components |
| `assets/region_whispering_grove.jpg` | 1200 × 896 | 988,439 | Passed | Passed | 8-bit, 3 components |
| `assets/region_world_stage.jpg` | 1200 × 896 | 875,911 | Passed | Passed | 8-bit, 3 components |
| `assets/student_avatar_arjun.jpg` | 1024 × 1024 | 662,814 | Passed | Passed | 8-bit, 3 components |

**Extraction summary:** 37 data-URI occurrences found across 8 HTML files → 29 duplicates skipped by SHA-256 → 8 unique files, totaling 6,820,861 bytes (6.50 MiB). All original filenames were recovered and preserved. No embedded extraction failed.

Complete per-asset source screens, occurrence counts, alt text, and hashes are in [`asset-inventory.md`](asset-inventory.md) and [`asset-inventory.json`](asset-inventory.json).

---

## 4. Missing or failed extractions (honest disclosure)

### Embedded images

- **Failed embedded extractions:** 0
- **Missing embedded assets:** none beyond the external references described below

### External image references in Academy Map HTML

Both `academy-map-desktop.html` and `academy-map-mobile.html` contain 4 external image URLs each (8 references total, 4 unique filenames) hosted at `lh3.googleusercontent.com`. These were **not embedded data URIs**, were not fetched during extraction, and therefore are not present in `assets/`.

| External filename | Referenced by | Extraction status |
|---|---|---|
| `region_listening_observatory.jpg` | Academy Map Desktop and Mobile | **Missing** — no embedded copy exists anywhere in the preserved screens |
| `region_reading_sanctuary.jpg` | Academy Map Desktop and Mobile | **Missing** — no embedded copy exists anywhere in the preserved screens |
| `region_whispering_grove.jpg` | Academy Map Desktop and Mobile | External URL not fetched; embedded copy extracted from dashboard screens. Byte identity between external URL and extracted file is **unverified**. |
| `region_world_stage.jpg` | Academy Map Desktop and Mobile | External URL not fetched; embedded copy extracted from dashboard screens. Byte identity between external URL and extracted file is **unverified**. |

### Per-screen screenshots

- `list_screens` and `get_screen` returned `screenshot: {}` for all 8 screens.
- No per-screen screenshot file resource was available to download via Stitch MCP. No per-screen screenshots are included in this package.
- The project thumbnail file name exists in project metadata, but the signed download URL was intentionally omitted from the saved `stitch-screen-metadata.json`.

---

## 5. Repository and read-only verification

- `git diff --name-only`: **empty** — no tracked repository files were modified.
- `git status --short -- frontend backend`: **empty** — no frontend or backend files were added or modified.
- No backend routes, MongoDB schemas, or API contracts were changed.
- No React/Vite application was created.
- No Stitch project or screen was modified.
- All generated repository files are contained under `docs/stitch/dragon-academy/`.
- The only other untracked path reported by git is `opencode.jsonc`, which was not created or modified by this task.
- Temporary extraction/verification helper scripts were kept outside the repository in the local temp directory and are not part of the project.

### Generated reference files

- `README.md`
- `screens/` — 8 original HTML exports
- `assets/` — 8 extracted, deduplicated JPEG files
- `design-system/manifest.json`, `design-system/design-md.md`, `design-system/design-system-meta.json`
- `reports/asset-inventory.md`, `reports/asset-inventory.json`
- `reports/screen-inventory.md`, `reports/screen-inventory.json`
- `reports/implementation-mapping.md`
- `reports/stitch-screen-metadata.json`
- `reports/verification-report.md`
- `reports/verification-results.json`

### Automated verification checks (33/33 passed)

The verification script checked:

- 8/8 screen HTML files exist, byte/chars counts match, and SHA-256 matches the download-time extraction record.
- Manifest is valid JSON with the expected top-level keys.
- Manifest `designMd` matches `design-md.md` exactly.
- Design-system manifest has 5 component families, 13 variants, and 5 token groups.
- Design-system metadata matches manifest/designMd lengths.
- Exactly 8 asset files exist; each matches its extraction byte count and SHA-256.
- 8/8 assets have valid JPEG SOI/EOI markers and passed independent `System.Drawing` open with matching dimensions.
- Required report/reference files exist and JSON files parse.
- Signed thumbnail URL is omitted from saved metadata.
- All 8 screens have empty screenshot metadata recorded as a limitation.
- The two unresolved external filenames are disclosed accurately.
- No tracked repo files were modified; no frontend/backend git changes exist.

For the complete check-by-check log and per-file SHA-256 inventory, see [`verification-results.json`](verification-results.json).
