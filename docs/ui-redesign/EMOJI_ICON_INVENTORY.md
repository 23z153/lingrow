# EMOJI & LEGACY ICON INVENTORY

Scanned: `frontend/` and `backend/src/` (seed and AI display text), excluding `node_modules`, `.git` and the unused `stitch_ui` mockups.
Baseline before the Phase 3 direction change: **587 emoji occurrences in 28 files**.

## Replaced in Phase 3 (shell, map, navigation)

| File | Before | After |
|---|---|---|
| `frontend/js/app.js` | 11 | **0** (strip chips, toasts, login brand, lock modal, error card, tutor chips/empty state) |
| `frontend/index.html` | drawer/FAB/send glyphs | **0** (inline Lucide SVGs) |
| `frontend/js/shell.js` (new) | — | **0** (Lucide only) |
| `frontend/js/map-home.js` (new) | — | **0** (Lucide only) |
| `frontend/js/loader.js` | egg peek glyph | **0** (dragon illustration in the egg; Ignis is allowed in loaders) |

One icon set is now used for everything built in this phase: **Lucide outline**, inline SVG, 24×24 viewBox, stroke 1.75, `currentColor`. Helper: `lucide(name, size)` in `frontend/js/icons.js` (51 icons).

## Remaining (to be migrated in their region phases)

| File | Emoji | Sample |
|---|---|---|
| `frontend/js/views-student.js` | 231 | 🎯 🛡️ ✨ 🔥 ⬅️ 🔄 ⚡ ➡️ |
| `frontend/js/views-dragon-academy.js` | 99 | 🏰 🌲 🌋 🌊 🏛️ 📚 |
| `frontend/js/views-onboarding.js` | 52 | ✨ 🥚 ⚡ ⏱️ 🔮 🛡️ 🎙️ |
| `frontend/js/views-idioms.js` | 20 | 🌫️ 🌿 📚 ⏰ 🔍 💬 🔊 📍 |
| `frontend/js/views-weakwords.js` | 18 | ⚠️ 🌐 ⚡ 📚 📖 🎁 🎙️ |
| `frontend/js/views-exams.js` | 17 | 📝 ⬅️ ⬇ 🟢 ⌛ 📋 🚩 |
| `frontend/js/dragon-mascot.js` | 14 | ★ ✨ ⚡ 🔥 💡 |
| `frontend/js/views-teacher.js` | 13 | 🔥 ⌛ 🔴 ▶ 👁️ ⏹️ 📊 |
| `frontend/js/views-admin.js` | 12 | 🔒 ✏️ 📹 💡 🔄 🛡️ ⚠️ |
| `frontend/js/views-reading.js` | 12 | 📘 🔊 🚩 ⏹ 👍 👎 🏅 |
| `frontend/js/discover/*.js` | 7 | ⚡ 🔊 🎤 🎬 |
| `frontend/js/views-world-stage.js` | 4 | 🐉 👏 |
| `frontend/js/views-simulator.js` | 3 | 🔥 |
| `frontend/css/{dragon-academy,idioms,style}.css` | 3 | 🐉 🌿 📱 (decorative content) |

Seeded / AI-generated display text (backend):

| File | Emoji | Use |
|---|---|---|
| `backend/src/services/audienceEngine.js` | 25 | audience reaction labels |
| `backend/src/services/challengeCatalog.js` | 18 | adventure challenge titles |
| `backend/src/services/interestTaxonomyService.js` | 15 | interest labels |
| `backend/src/services/worldStageEngine.js` | 4 | audience reactions |
| `backend/src/routes/profile.js`, `backend/src/services/progressionEngine.js`, `backend/src/services/twoModelPipeline.js` | 2 each | messages |
| `backend/src/models/InterestCategory.js`, `backend/src/routes/challenges.js`, `backend/src/services/gdService.js` | 1 each | labels |

These are user-visible strings returned by APIs, so removing them is part of each module's phase (changing them must not break tests that assert on exact strings).

## Legacy icon fonts

- Bootstrap Icons usages remaining: **157** (all in legacy view files; the shell and map no longer use them).
- Material Symbols usages in JS/HTML: **0** (the stylesheet link is still included until a final cleanup pass removes it and the Bootstrap Icons CDN).
- Icon-only buttons: every button created in Phase 3 markup has an `aria-label` (checked in `app.js`, `shell.js`, `map-home.js`, `loader.js`).
