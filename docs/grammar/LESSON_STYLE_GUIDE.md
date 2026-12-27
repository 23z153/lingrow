# Grammar Castle — Lesson Style Guide

**Goal:** After finishing a topic page, a student who did not know the concept can **explain it**, **recognise it**, and **use it correctly**.

## 1. Writing Tone & Readability
- Write for non-native English learners.
- Use short sentences (aim for 8–16 words) and everyday vocabulary.
- Define any grammar term the **first time** it appears (e.g., *a **subject** is who or what the sentence is about*).
- One idea per section. Use short paragraphs, bullet points, and highlighted rule boxes.
- Adjust depth by level:
  - **Beginner:** concrete everyday situations, simple SVO examples, minimal jargon.
  - **Intermediate:** contrast closely related forms, explain meaning shifts and natural usage.
  - **Advanced:** register, subtle exceptions, rhetorical effect, formal vs. informal use.

## 2. Learning-Science Rules
| Principle | Requirement |
|---|---|
| Low cognitive load | Keep each section focused on one concept. |
| Worked examples | Show 3–5 solved examples ordered **easy (1) → medium (2) → harder (3)** before asking the student to try. |
| Active recall | Include 2–3 ungraded **Quick Checks** with instant explanation (`why`) and unlimited retries. |
| Dual coding | Every visual diagram sits beside the exact sentence(s) it explains. |
| Confidence first | Start with a short, unmistakable example before introducing tricky cases. |
| Safe failure | Never shame learners. Use calm **"Not yet"** feedback plus the reason. |
| Autonomy | Students can always click **Skip to test** — no forced waiting, timers, or lives. |

## 3. Required Lesson Sections (JSON)
Every lesson file in `LinGrow_Lessons/topic_<id>.json` must conform to `LinGrow_Lessons/schema/lesson.schema.json`:
1. `status` — **always `"draft"`** on import. Only a human publishes.
2. `version` — integer starting at `1`.
3. `readingMinutes` — realistic estimate (typically `3`–`7`).
4. `hook` — short real-life situation showing why this grammar rule matters.
5. `outcomes` — 2–3 action statements (*“Spot whether…”*, *“Fix…”*, *“Write…”*).
6. `definition` — plain-English explanation defining new terms inline.
7. `visuals` — 1–3 structured JSON diagrams (`sentenceAnatomy`, `timeline`, `positionScene`, `comparison`, `decisionFlow`, `buildingBlocks`). Never use AI images for text diagrams. Every visual needs a clear `alt` text description and must not rely on colour alone.
8. `rules` — broken into digestible parts with `{ title, explanation, pattern }`.
9. `examples` — at least 3 worked examples, ordered `difficulty: 1 → 2 → 3`.
10. `quickChecks` — 2–4 ungraded MCQs with `{ prompt, options, answer, why }`.
11. `mistakes` — at least 2 `{ wrong, right, why }` pairs.
12. `memoryTrick` — one memorable line, acronym, or mental test.
13. `summary` — 3–5 short bullets for a 30-second recap.

## 4. Test Alignment & Originality
- Read **all 50 questions** in `LinGrow_QBank/topic_<id>.json` before writing the lesson so the lesson teaches every skill tested.
- **Never copy** any test question, prompt, quoted sentence, or option into `examples`, `mistakes`, or `quickChecks`.
- Do **not** edit test questions. Flag any questionable or ambiguous items separately for human review.

## 5. Safety Rules
- **No raw HTML** in any string field. Content is escaped and rendered through fixed components.
- **No placeholder text** (*"Core principles…"*, *"TODO"*, *"TBD"*, *"lorem ipsum"*).
