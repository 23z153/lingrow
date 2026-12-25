# Dragon Academy Asset Inventory

- **Project:** LinGrow AI: Dragon Academy (`projects/17402599972656584044`)
- **Reference root:** `docs/stitch/dragon-academy/`
- **Generated:** 2026-12-24T12:14:56.339Z
- **Source:** preserved HTML exports in `screens/` (37 embedded JPEG data-URI occurrences)
- **Deduplication:** SHA-256 of decoded JPEG bytes

## Summary

| Metric | Result |
|---|---:|
| Preserved screen HTML files scanned | 8 |
| Embedded JPEG data-URI occurrences found | 37 |
| Unique embedded JPEG assets extracted | 8 |
| Duplicate occurrences skipped | 29 |
| Total unique asset bytes | 6,820,861 B (6.50 MiB) |
| Embedded extraction failures | 0 |
| Assets opened with System.Drawing.Image.FromFile | 8 / 8 |
| External image references (not embedded) | 8 |
| External filenames with no embedded copy anywhere | 2 |

## Extracted assets

All filenames below are the original filenames recovered from `data-stitch-original-src` in the screen exports. Every asset is a baseline 8-bit, 3-component JPEG.

| Filename | Dimensions (W×H px) | File size | Source screens (embedded occurrences) | Alt text(s) |
|---|---:|---:|---|---|
| [`ai_partner_maya.jpg`](../assets/ai_partner_maya.jpg) | 1024 × 1024 | 611,911 B (0.58 MiB) | `speaking-simulator-desktop` (3)<br>`speaking-simulator-mobile` (1) | "Maya Lin" |
| [`ignis_academy_hero.jpg`](../assets/ignis_academy_hero.jpg) | 1376 × 768 | 678,544 B (0.65 MiB) | `student-dashboard-desktop` (1)<br>`student-dashboard-mobile` (1) | "Ignis the Academy Dragon"; "Ignis the Academy Dragon beside glowing cobalt arches" |
| [`region_grammar_castle.jpg`](../assets/region_grammar_castle.jpg) | 1200 × 896 | 783,449 B (0.75 MiB) | `student-dashboard-desktop` (1)<br>`student-dashboard-mobile` (1)<br>`academy-map-desktop` (2)<br>`academy-map-mobile` (2)<br>`grammar-lesson-desktop` (1) | "Grammar Castle" |
| [`region_speaking_arena.jpg`](../assets/region_speaking_arena.jpg) | 1200 × 896 | 909,901 B (0.87 MiB) | `student-dashboard-desktop` (1)<br>`student-dashboard-mobile` (1)<br>`academy-map-desktop` (3)<br>`academy-map-mobile` (3)<br>`speaking-simulator-desktop` (1) | "Speaking Arena"; "Speaking Arena backdrop" |
| [`region_vocab_library.jpg`](../assets/region_vocab_library.jpg) | 1200 × 896 | 1,309,892 B (1.25 MiB) | `student-dashboard-desktop` (1)<br>`student-dashboard-mobile` (1)<br>`academy-map-desktop` (2)<br>`academy-map-mobile` (2) | "Vocabulary Library" |
| [`region_whispering_grove.jpg`](../assets/region_whispering_grove.jpg) | 1200 × 896 | 988,439 B (0.94 MiB) | `student-dashboard-desktop` (1)<br>`student-dashboard-mobile` (1) | "Whispering Grove" |
| [`region_world_stage.jpg`](../assets/region_world_stage.jpg) | 1200 × 896 | 875,911 B (0.84 MiB) | `student-dashboard-desktop` (1)<br>`student-dashboard-mobile` (1) | "World Stage" |
| [`student_avatar_arjun.jpg`](../assets/student_avatar_arjun.jpg) | 1024 × 1024 | 662,814 B (0.63 MiB) | `student-dashboard-desktop` (1)<br>`academy-map-desktop` (1)<br>`grammar-lesson-desktop` (1)<br>`speaking-simulator-desktop` (2) | "Arjun Mehta" |

### Occurrence and deduplication detail

| Filename | Embedded occurrences | Duplicates skipped | SHA-256 |
|---|---:|---:|---|
| `ai_partner_maya.jpg` | 4 | 3 | `e890f7ebef9fce9cb27ec8a535de6918f8b3268da9c336b5b152d0edda4324b3` |
| `ignis_academy_hero.jpg` | 2 | 1 | `8f54aee20ec1b31851e1af592d871846738473a4b6e74e524a78814a3cc858ef` |
| `region_grammar_castle.jpg` | 7 | 6 | `8cc2253af2f5195c671e428f4e5ae7e65beef74ee38481cdcb691b26250b5159` |
| `region_speaking_arena.jpg` | 9 | 8 | `d1686bb006488dbf44488bb9609ae4c0ef68561d9e80cfa8caf79cf60d8e6aa6` |
| `region_vocab_library.jpg` | 6 | 5 | `d4cf8cc675e7adf242ccc267eb67cf8d156bc4c233dc19272cf2092bf0e8672c` |
| `region_whispering_grove.jpg` | 2 | 1 | `76d8b39401e8545203e302371eb1879c2fa97ef8e809d93619f0f74debb83f51` |
| `region_world_stage.jpg` | 2 | 1 | `ac48686c36dbb748fa7e75c4950e8c44b97f38e6df9864f8abfd24c37e2c4ada` |
| `student_avatar_arjun.jpg` | 5 | 4 | `45fb11d215f4cab5f3ed94eb1b1267a0c2ebd584ea5031b99f1e7c63817b71fb` |

## Missing / unextracted external images

These images are referenced in the Academy Map HTML exports as external `https://lh3.googleusercontent.com/...` URLs, not as embedded `data:image/...;base64` payloads. They were therefore **not** extracted into `assets/`, and the external URLs were not fetched.

| Original filename | Referenced by | Status |
|---|---|---|
| `region_whispering_grove.jpg` | `academy-map-desktop` (alt: "Whispering Grove") | Not embedded; not extracted. Filename matches extracted local asset `region_whispering_grove.jpg`, but external bytes were not fetched or verified. |
| `region_listening_observatory.jpg` | `academy-map-desktop` (alt: "Listening Observatory") | Not embedded; not extracted. No embedded copy exists in any of the 8 preserved screens. |
| `region_reading_sanctuary.jpg` | `academy-map-desktop` (alt: "Reading Sanctuary") | Not embedded; not extracted. No embedded copy exists in any of the 8 preserved screens. |
| `region_world_stage.jpg` | `academy-map-desktop` (alt: "World Stage") | Not embedded; not extracted. Filename matches extracted local asset `region_world_stage.jpg`, but external bytes were not fetched or verified. |
| `region_whispering_grove.jpg` | `academy-map-mobile` (alt: "Whispering Grove") | Not embedded; not extracted. Filename matches extracted local asset `region_whispering_grove.jpg`, but external bytes were not fetched or verified. |
| `region_listening_observatory.jpg` | `academy-map-mobile` (alt: "Listening Observatory") | Not embedded; not extracted. No embedded copy exists in any of the 8 preserved screens. |
| `region_reading_sanctuary.jpg` | `academy-map-mobile` (alt: "Reading Sanctuary") | Not embedded; not extracted. No embedded copy exists in any of the 8 preserved screens. |
| `region_world_stage.jpg` | `academy-map-mobile` (alt: "World Stage") | Not embedded; not extracted. Filename matches extracted local asset `region_world_stage.jpg`, but external bytes were not fetched or verified. |

**Unique unresolved external filenames:** `region_listening_observatory.jpg`, `region_reading_sanctuary.jpg`.

**External filenames with a name-only local match (not byte-verified):** `region_whispering_grove.jpg`, `region_world_stage.jpg`.

No embedded JPEG extraction failed. See `verification-report.md` for the per-asset open verification and `asset-inventory.json` for machine-readable data.
