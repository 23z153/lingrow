# Phase 4: Adaptive Vocabulary Difficulty System — Vocabulary Level Specification

## Overview

This specification defines the three English proficiency levels (Beginner, Intermediate, Advanced) for the LinGrow AI Vocabulary Forest adaptive difficulty system. Each level has defined vocabulary characteristics, content requirements, and example words. The specification ensures developmental appropriateness, educational quality, and progressive skill building.

---

## 1. Beginner — A1–A2

### 1.1 Proficiency Description

**CEFR Alignment**: A1 (Beginner) and A2 (Elementary)

**Learner capabilities**:
- Understand and use familiar everyday expressions and very basic phrases
- Introduce themselves and others, and ask/answer questions about personal details
- Interact in a simple way when the other person talks slowly and clearly
- Handle very short social exchanges

### 1.2 Vocabulary Characteristics

| Characteristic | Description |
|---|---|
| **Frequency** | High-frequency words; commonly used in daily life |
| **Semantic domain** | Familiar objects, actions, emotions, people, places, situations |
| **Part of speech focus** | Simple verbs, nouns, adjectives, adverbs |
| **Complexity** | One-syllable or two-syllable words; simple morphology |
| **Combinations** | Simple word combinations; rarely idiomatic |

### 1.3 Example Word List ( illustrative, not exhaustive )

| Word | Part of Speech | Meaning (simple) | Example Sentence |
|---|---|---|---|
| happy | adjective | feeling or showing pleasure | She is happy today. |
| beautiful | adjective | pleasing to the eye | A beautiful flower. |
| hungry | adjective | feeling need of food | I am hungry. |
| borrow | verb | use and return | Can you borrow a pencil? |
| arrive | verb | reach a destination | The train arrives at 5 PM. |
| friendly | adjective | kind and pleasant | A friendly person. |
| careful | adjective | taking care | Be careful with that. |
| improve | verb | get better | You can improve your English. |

### 1.3 Content Requirements

| Requirement | Detail |
|---|---|
| **English definition** | Simple, single-sentence definition; first-sentence framing |
| **Tamil meaning** | Where supported by existing translation system; no invention |
| **Example sentences** | Short (≤ 15 words), everyday situations; present tense; affirmative |
| **Pronunciation assistance** | phonetic hint or simple IPA if available |
| **Synonyms** | 1–2 very close synonyms (e.g., happy → glad) |
| **Antonyms** | 1 opposite (e.g., happy → sad) |
| **Daily-life usage** | Contexts: home, school, family, friends, simple chores |
| **Exercises** | Matching word to picture; fill-in-the-blank with word bank; word recognition from audio; true/false with simple statements |
| **Avoid** | Introducing several unfamiliar words in one definition; idioms; opaque metaphors |

### 1.4 Difficulty Metadata

| Field | Value/Range |
|---|---|
| `difficultyScore` | 2 (on 0-10 scale) |
| `collocations` | [] (empty by default; added during content authoring) |
| `antonyms` | 1 opposite word (e.g., for "hot": "cold") |
| `wordForms` | `{ base: "word" }` (simple base form) |
| `usageContext` | "daily life", "home", "school", "family" |

---

## 2. Intermediate — B1–B2

### 2.1 Proficiency Description

**CEFR Alignment**: B1 (Intermediate) and B2 (Upper Intermediate)

**Learner capabilities**:
- Deal with most situations likely to arise whilst travelling in an area where the language is spoken
- Produce simple connected text on familiar or personal topics
- Describe experiences and events, dreams, hopes and ambitions
- Briefly give reasons and explanations for opinions and plans

### 2.2 Vocabulary Characteristics

| Characteristic | Description |
|---|---|
| **Frequency** | Medium-complexity words; less common than Beginner but still frequent |
| **Semantic domain** | Workplace communication, academic discussions, social communication |
| **Part of speech focus** | Verbs (including phrasal verbs), nouns, adjectives, some adverbs |
| **Complexity** | Multi-syllable words; some irregular morphology |
| **Expressions** | Phrasal verbs, collocations, precise expressions |

### 2.3 Example Word List (illustrative)

| Word | Part of Speech | Meaning | Example Sentence |
|---|---|---|---|
| reluctant | adjective | not willing; hesitant | He was reluctant to speak in public. |
| accomplish | verb | finish successfully | She accomplished her goals. |
| emphasize | verb | give emphasis to | The teacher emphasized the key point. |
| persuade | verb | convince someone | She persuaded me to join. |
| efficient | adjective | achieving maximum productivity | An efficient system. |
| approach | noun/verb | method or arrive at | A new approach is needed. |
| consequence | noun | result of an action | Every action has a consequence. |
| maintain | verb | keep in existing state | maintain a healthy lifestyle. |

### 2.3 Content Requirements

| Requirement | Detail |
|---|---|
| **English definition** | Clear but more detailed than Beginner; may be two sentences |
| **Tamil meaning** | Where supported; no invention |
| **Example sentences** | Contextual (1 sentence); shows word in use; may include phrasal verb |
| **Synonyms** | 2–3 close synonyms (e.g., "reluctant" → "hesitant", "unwilling", "shy") |
| **Antonyms** | 1–2 opposites (e.g., "reluctant" → "eager", "willing") |
| **Collocations** | 2–3 common word partnerships (e.g., "make a decision", "take action") |
| **Phrasal verbs** | 1–2 associated phrasal verbs (e.g., "give up", "look forward to") |
| **Word forms** | verb forms (ed, ing), adjective comparatives (er, est) |
| **Professional/academic scenarios** | Workplace, school, training situations |
| **Exercises** | Choose word based on context; fill-in-the-blank; synonym/antonym matching; identify correct collocation; error correction |
| **Avoid** | Overly obscure words; advanced idioms without explanation |

### 2.4 Difficulty Metadata

| Field | Value/Range |
|---|---|
| `difficultyScore` | 5 (on 0-10 scale) |
| `collocations` | 2–3 common phrase partnerships |
| `antonyms` | 1–2 opposite words |
| `wordForms` | `{ base, ed, ing, comparative?, superlative? }` |
| `usageContext` | "workplace", "academic", "social", "professional" |

---

## 3. Advanced — C1–C2

### 3.1 Proficiency Description

**CEFR Alignment**: C1 (Advanced) and C2 (Proficient)

**Learner capabilities**:
- Express ideas fluently and spontaneously without much obvious searching for expressions
- Use language flexibly and effectively for social, academic and professional purposes
- Formulate ideas and opinions precisely and relate their contribution skilfully to those of other speakers
- Understand a wide range of demanding, longer clauses, and recognize implicit meaning

### 3.2 Vocabulary Characteristics

| Characteristic | Description |
|---|---|
| **Frequency** | Sophisticated, less frequent words; rare in casual speech |
| **Semantic domain** | Academic and professional language; abstract concepts |
| **Part of speech focus** | Abstract nouns, sophisticated adjectives, formal verbs, Latin/Greek-derived terms |
| **Complexity** | multi-syllable; irregularities; subtle semantic distinctions |
| **Expressions** | Advanced idioms, nuanced meanings, register distinctions |

### 3.3 Example Word List (illustrative)

| Word | Part of Speech | Meaning | Example Sentence |
|---|---|---|---|
| ubiquitous | adjective | seeming to be everywhere | Smartphones are ubiquitous among teenagers. |
| meticulous | adjective | showing great attention to detail | A meticulous researcher. |
| ambiguous | adjective | open to more than one interpretation | The instructions were ambiguous. |
| exacerbate | verb | make a situation worse | Poor communication exacerbates the problem. |
| pragmatic | adjective | dealing with things sensibly | A pragmatic approach to problems. |
| indispensable | adjective | absolutely necessary | Water is indispensable for life. |
| unprecedented | adjective | never done or known before | Unprecedented heatwave this summer. |
| conscientious | adjective | wishing to do well | A conscientious student. |

### 3.3 Content Requirements

| Requirement | Detail |
|---|---|
| **English definition** | Detailed, nuanced explanation of meaning differences |
| **Tamil meaning** | Where supported; no invention of unverified content |
| **Example sentences** | Complex (may be multi-clause); academic/professional contexts; demonstrates nuance |
| **Synonyms** | Precise distinctions between similar words (e.g., "ambiguous" vs. "vague", "unclear") |
| **Antonyms** | Where appropriate (e.g., "conscientious" → "careless", "negligent") |
| **Collocations** | 3+ advanced collocations (e.g., "ubiquitous in", "meticulous attention to") |
| **Idioms and expressions** | 1–2 relevant idioms with explanation |
| **Formal/informal register** | Note on when to use formal vs. informal |
| **Academic/professional usage** | Examples from essays, reports, debates, meetings |
| **Exercises** | Contextual interpretation; precise word selection; distinguish between similar words; interpret idioms; register analysis |
| **Avoid** | Making advanced content unnecessarily obscure; teaching obscure trivia; words not useful for authentic communication |

### 3.4 Difficulty Metadata

| Field | Value/Range |
|---|---|
| `difficultyScore` | 8 (on 0-10 scale) |
| `collocations` | 3+ advanced phrase partnerships |
| `antonyms` | 1–2 opposite words where meaningful |
| `wordForms` | Full derivation: base, ed, ing, comparative, superlative, related nouns/verbs |
| `usageContext` | "academic", "formal", "professional", "technical", "literary" |

---

## 5. Cross-Level Guidelines

### 5.1 No Automatic Upgrading

- Learner's official proficiency level (`user.level`) is not changed automatically
- Progression follows cumulative rules: Beginner → Intermediate → Advanced
- Level change requires placement system or teacher/admin override

### 5.2 No Invention of Tamil

- Tamil meanings are only displayed where supported by existing translation system
- Unverified Tamil is never claimed as human-reviewed
- New vocabulary without Tamil support shows English definition only

### 5.3 Content Quality over Quantity

- Educational quality prioritized over number of words
- Each word teaches useful, authentic English
- Advanced content is not made unnecessarily obscure

### 5.4 Consistency Across Modules

- Same level enum (`Beginner`/`Intermediate`/`Advanced`) used across all modules
- `MODULE_MIN_LEVEL` in `levelAccess.js` maps vocabulary → BEGINNER
- `getAllowedLevels()` provides cumulative unlocked levels

### 5.5 Difficulty Score Scale

| Score | Level | Description |
|---|---|---|
| 0–1 | Too easy | Not displayed; word is at baseline for level |
| 2–3 | Beginner | A1–A2 |
| 4–5 | Intermediate | B1–B2 |
| 6–7 | Upper-Intermediate | Not formally a level but used for gradation |
| 8–10 | Advanced | C1–C2 |

### 5.5 Transition Between Levels

When a learner moves from one level to the next:

- All previously mastered Beginner words remain accessible
- Intermediate words appear at `difficultyScore: 5`
- Advanced words appear at `difficultyScore: 8`
- Daily vocabulary mix: 70% at current level, 20% from previous level, 10% from next level (as revision)

---

## 6. Implementation Notes for Content Authors

### 6.1 Adding Difficulty Metadata

```json
{
  "word": "authentic",
  "partOfSpeech": "adjective",
  "level": "Beginner",
  "meaning": "Of undisputed origin; genuine and real",
  "example": "The restaurant serves authentic Mediterranean dishes.",
  "difficultyScore": 2,
  "collocations": ["authentic cuisine", "authentic story"],
  "antonyms": ["fake", "counterfeit"],
  "wordForms": {"base": "authentic"},
  "usageContext": "daily life"
}
```

### 6.2 Adding Collocations

```json
"collocations": [
  "authentic cuisine",
  "authentic story",
  "authentic voice"
]
```

### 6.3 Adding Antonyms

```json
"antonyms": ["fake", "counterfeit", "insincere"]
```

### 6.4 Adding Word Forms

```json
"wordForms": {
  "base": "authentic",
  "comparative": "more authentic",
  "superlative": "most authentic"
}
```

### 6.5 Usage Context

```json
"usageContext": "daily life"
```

---

## 7. Summary Table

| Field | Beginner | Intermediate | Advanced |
|---|---|---|---|
| `difficultyScore` | 2 | 5 | 8 |
| `collocations` | [] | 2–3 phrases | 3+ phrases |
| `antonyms` | 1 word | 1–2 words | 1–2 words |
| `wordForms` | `{base}` | `{base, ed, ing, cmp?, sup?}` | Full derivation |
| `usageContext` | "daily life" | "workplace"/"academic" | "academic"/"formal"/"professional" |
