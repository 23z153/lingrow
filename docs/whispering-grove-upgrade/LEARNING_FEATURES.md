# LEARNING FEATURES — Whispering Grove

## 1. Four-stage journey (preserved, redesigned)

### Stage 1 · Discover
Expression + audio pronunciation, meaning, one scenario, 2–3 dialogue lines (expression highlighted), literal vs. figurative meanings, register/region note, and for phrasal verbs: separability + grammar note + multiple meanings. Single "Continue" action.

### Stage 2 · Understand
The existing contextual MCQ. Clean options with selected/correct/wrong states. After submission: short explanation; when wrong, the rationale for the chosen option and for the correct option only (all rationales are never shown before answering). Correct → continue; wrong → try again. +10 XP preserved but now awarded only once per expression.

### Stage 3 · Use
Three compact activities in one panel:
- A · Fill in the blank (30%) — option chips.
- B · Sentence rewrite (40%) — textarea with inline "includes target phrase" validation.
- C · Speak it (30%) — mic capture via the current `SpeechInput.start({...})` API plus an editable transcript fallback.

One final result screen: score ring, per-part bars, model answers, XP, continue/retry. Server-side scoring is unchanged (30/40/30, pass ≥ 60). Fully empty submissions are rejected (400) and an empty fill answer can never be correct.

### Stage 4 · Master
Expression, meaning, one usage example, a **server-graded recall challenge** (4 meaning options, deterministic order per expression), and a mastery panel (state, interval, next review, reviews, lapses). No answer key is sent to the browser; grading happens on `POST /:id/review`.

## 2. New feature: Grove Conversations (optional)

Purpose: practise the expression in a realistic exchange without affecting the four-stage flow.

1. Six situations: job interview, college discussion, workplace meeting, talking to a friend, handling a difficult situation, team collaboration. Category-relevant situations are listed first ("For you").
2. The partner opens with a message.
3. The student replies in natural language.
4. Evaluation: meaning, context, grammar, naturalness, expression usage.
5. Feedback: short coach note, a better example, and the partner's follow-up.

### Evaluation pipeline
- Reuses the shared AI infrastructure: the same `ollamaClient` and configured `PRIMARY_MODEL` as the AI Tutor, with JSON-format output. No new AI provider.
- The model's raw JSON is validated field by field (`idiomConversationService.parseEvaluation`): all five criteria must be integers 0–100, feedback is required, strings are truncated. The **overall score is computed by the server** (weighted 25/20/20/15/20) and never taken from the model.
- A deterministic check (`containsExpression`) verifies the reply actually contains the expression (exact idiom phrase; phrasal verbs may be split by an object). When it is missing, the expression criterion is capped at 25.
- Timeout (default 45 s, `IDIOM_CONVERSATION_TIMEOUT_MS`) and invalid model output produce coded, retryable errors (`CONVERSATION_TIMEOUT` 504, `CONVERSATION_INVALID_AI_RESPONSE` 502, `CONVERSATION_AI_UNAVAILABLE` 503). No score is fabricated; the UI shows a retry state and the lesson stays usable.
- Conversation outcomes are appended to the existing progress history (`stage: 'conversation'`) and a high-scoring correct use nudges `easeFactor`; mastery/review dates are not changed by this optional feature.

### API
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/idioms/:id/conversation/scenarios` | Situations for the expression's category |
| POST | `/api/idioms/:id/conversation/reply` | Validate + grade one reply |

Both are behind the existing auth/onboarding/module-access guards.

## 3. Expression intelligence

Shown only where it helps the current lesson: meaning, contextual example, type, level, category, register/region note, grammar pattern and separability for phrasal verbs, multiple meanings, related expressions (via base-verb grouping in the library), and common confusions in the MCQ rationales. The main card stays minimal (expression, type, meaning, state).
