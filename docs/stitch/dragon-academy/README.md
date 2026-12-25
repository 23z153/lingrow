# LinGrow AI — Dragon Academy Stitch Reference Package

Reference-only preservation of Stitch project **LinGrow AI: Dragon Academy** (`projects/17402599972656584044`). These files are documentation/reference exports for future implementation work. No application source files are loaded by this directory.

## Directory structure

```text
docs/stitch/dragon-academy/
├── README.md
├── screens/
│   ├── student-dashboard-desktop.html
│   ├── student-dashboard-mobile.html
│   ├── academy-map-desktop.html
│   ├── academy-map-mobile.html
│   ├── grammar-lesson-desktop.html
│   ├── grammar-question-mobile.html
│   ├── speaking-simulator-desktop.html
│   └── speaking-simulator-mobile.html
├── assets/
│   ├── ai_partner_maya.jpg
│   ├── ignis_academy_hero.jpg
│   ├── region_grammar_castle.jpg
│   ├── region_speaking_arena.jpg
│   ├── region_vocab_library.jpg
│   ├── region_whispering_grove.jpg
│   ├── region_world_stage.jpg
│   └── student_avatar_arjun.jpg
├── design-system/
│   ├── manifest.json
│   ├── design-md.md
│   └── design-system-meta.json
└── reports/
    ├── asset-inventory.md
    ├── asset-inventory.json
    ├── screen-inventory.md
    ├── screen-inventory.json
    ├── implementation-mapping.md
    ├── stitch-screen-metadata.json
    ├── verification-report.md
    └── verification-results.json
```

## What is preserved

- **8 original screen HTML exports** — downloaded from Stitch MCP and saved without content changes. They still contain their original embedded base64 images (37 occurrences total), Tailwind CDN links, and prototype scripts.
- **Complete design-system manifest** — `design-system/manifest.json` (34,609 bytes; includes identity, 11 type tokens, 19 color tokens, surface tokens, 7 spacing tokens, 6 radius tokens, `designMd`, and 5 component families with 13 variant HTML snippets).
- **Complete design guidance** — `design-system/design-md.md` (8,547 bytes), byte-for-byte equal to `manifest.json`'s `designMd`.
- **8 unique embedded JPEG assets** — extracted from the HTML exports, deduplicated by SHA-256, using original filenames recovered from `data-stitch-original-src`.
- **Inventories and reports** — machine-readable and Markdown inventories, implementation mapping for the existing zero-build app, and verification results.

## Quick summary

| Item | Result |
|---|---:|
| Screen HTML exports | 8 (4 desktop, 4 mobile) |
| Embedded JPEG data-URI occurrences | 37 |
| Unique extracted JPEG assets | 8 |
| Duplicate occurrences skipped | 29 |
| Total unique extracted asset bytes | 6,820,861 B (6.50 MiB) |
| Embedded extraction failures | 0 |
| Extracted assets opened successfully | 8 / 8 |
| External image references not embedded | 8 (4 unique filenames) |
| External filenames with no embedded copy anywhere | 2 (`region_listening_observatory.jpg`, `region_reading_sanctuary.jpg`) |
| Per-screen screenshot files available via MCP | 0 (empty screenshot metadata) |

## Important missing / unextracted items

- **Missing external images:** Academy Map HTML references `region_listening_observatory.jpg` and `region_reading_sanctuary.jpg` only via external `lh3.googleusercontent.com` URLs. No embedded JPEG data for either filename exists in any of the 8 preserved screens, so they could not be extracted.
- **Name-only external matches:** `region_whispering_grove.jpg` and `region_world_stage.jpg` are also referenced externally in Academy Map HTML. Embedded copies of those filenames were extracted from the dashboard screens, but the external URLs were not fetched and byte identity is unverified.
- **Per-screen screenshots:** Stitch MCP returned `screenshot: {}` for every screen in both `list_screens` and `get_screen`, so no per-screen screenshots could be downloaded.

## Verification

- All 8 HTML exports retain their original extraction SHA-256 hashes and byte counts.
- `manifest.json` parses as valid JSON and its `designMd` matches `design-md.md` exactly.
- Every extracted asset matches its decoded reference SHA-256 and byte count, has valid JPEG SOI/EOI markers, and opened successfully with Windows PowerShell `System.Drawing.Image.FromFile` at the recorded dimensions.
- See [`reports/verification-report.md`](reports/verification-report.md) and [`reports/verification-results.json`](reports/verification-results.json) for the full results.

## Read-only scope

- No `frontend/` or `backend/` files were modified or added.
- No MongoDB schema or API contract was changed.
- No React/Vite app was created.
- The Stitch project was not modified.
- Only reference files under `docs/stitch/dragon-academy/` were added to the repository.
