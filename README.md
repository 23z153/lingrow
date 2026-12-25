# 🐉 LinGrow AI — Dragon Academy Edition

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.19-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas%20%7C%20Local-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Anthropic Claude](https://img.shields.io/badge/LLM-Anthropic%20Claude-D97706?logo=anthropic&logoColor=white)](https://console.anthropic.com/)
[![Ollama](https://img.shields.io/badge/Local%20AI-Qwen%20%2B%20DeepSeek--R1-black?logo=ollama&logoColor=white)](https://ollama.ai/)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)

**LinGrow AI** is an intelligent English communication, pronunciation, and speaking mastery platform wrapped in a rich gamified **Dragon Academy** fantasy realm. Designed for college students, job seekers, and ESL learners, LinGrow AI transforms language practice into an epic adventure—featuring pronunciation labs, vocabulary forges, a 243-topic grammar quest, live peer group discussions, an audience-reactive public speaking stage, situational roleplays, and a dual-model AI tutor.

---

## 📑 Table of Contents

- [🌟 Highlights & Core Pillars](#-highlights--core-pillars)
- [🏰 The Dragon Academy World & Realms](#-the-dragon-academy-world--realms)
- [📚 The 243-Topic Question Bank (`LinGrow_QBank`)](#-the-243-topic-question-bank-lingrow_qbank)
- [🎙️ Live Group Discussions (GD) & Peer Practice](#️-live-group-discussions-gd--peer-practice)
- [🎭 World Stage & Audience Reaction Engine](#-world-stage--audience-reaction-engine)
- [💼 Communication & Situational Simulator](#-communication--situational-simulator)
- [🧠 Two-Model Local AI Architecture & AI Tutor](#-two-model-local-ai-architecture--ai-tutor)
- [🏫 Teacher & Administrator Portals](#-teacher--administrator-portals)
- [🛡️ Production Hardening & Security](#️-production-hardening--security)
- [📁 Project Architecture & Directory Layout](#-project-architecture--directory-layout)
- [🚀 Quick Start Guide](#-quick-start-guide)
  - [Prerequisites](#prerequisites)
  - [1. Backend Setup](#1-backend-setup)
  - [2. Importing Question Bank & Seeding Accounts](#2-importing-question-bank--seeding-accounts)
  - [3. Frontend Setup](#3-frontend-setup)
  - [4. Demo Accounts](#4-demo-accounts)
- [🐳 Docker Deployment](#-docker-deployment)
- [🧪 Running Automated Tests](#-running-automated-tests)
- [⚙️ Environment Variables Reference](#️-environment-variables-reference)

---

## 🌟 Highlights & Core Pillars

| Pillar | Description | Implementation Status |
|---|---|---|
| **Dragon Academy Gamification** | Dynamic procedural SVG dragon mascot with idle breathing, fire-breath, victory backflips, failure/rekindle animations, streaks, flame auras, and elemental masteries. | **Real & Active** |
| **Personal Dashboard & Activity Heatmap** | Real-time personalized student overview, LeetCode-style single-month activity calendar (`DailyActivity`), timezone-aware streak tracking (`Asia/Kolkata` default), and live recent mastery feeds. | **Real & Active** |
| **Daily Vocabulary Challenge** | Personalized 5-word daily challenge backed by a deterministic 6-day rotational distribution engine (`VocabularyWord`, `VocabularyRotation`, `DailyVocabularyAssignment`), 10-field learning cards, TTS audio, and a 5-question varied quiz. | **Real & Active** |
| **Comprehensive Curriculum** | **243 grammar topics** spanning 5 proficiency tiers with **12,150 curated MCQs** from `LinGrow_QBank`, with sequential unlock gating (50% passing threshold). | **Real & Active** |
| **Idioms & Phrasal Verbs Grove** | Dedicated **4-stage learning module** (Discover, Understand, Use, Master) for **Level 4-5 students** with separable/inseparable handling, base-verb grouping, and LinGrow_QBank style distractor rationales. | **Real & Active** |
| **Live Group Discussions (GD)** | Multi-participant real-time transcript sync (1s interval), auto-silence speech detection, explicit submit, and centered bubble conversation UI. | **Real & Active** |
| **1-on-1 Peer Practice Duels** | Anonymized 2-student live matchmaking with P2P WebRTC live voice + Web Audio formant masking, queue polling (`GET /api/peer/queue/status`), instant AI Sparring Partner switching, synchronized transcript turns + TTS fallback, post-duel 4-metric evaluation, server XP + `Peer Duelist` badge, WeakWords logging, and 1–5 star ratings. | **Real & Active** |
| **Dragon Debate Arena** | 3-round adversarial debate arena supporting **1v1 vs Veritas-Drake AI** (Opening → Counter-Rebuttal → Closing Verdict) AND **Live 1v1 Student-vs-Student WebRTC Voice Debates** (`/api/debate/live/*`) with queue matchmaking, FOR/AGAINST side assignment, Web Audio formant voice masking, 3-round argument logging, and AI Judge scoring + XP. | **Real & Active** |
| **Weak Words Lab** | Persistent error-tracking engine capturing mispronounced or failed words across all exercises, with targeted spaced-repetition drills. | **Real & Active** |
| **World Stage** | Public speaking simulator with an interactive **Audience Engine** (bored, engaged, impressed, critical) reacting dynamically to speech tempo, pauses, and clarity. | **Real & Active** |
| **Communication Simulator** | Scenario-based dialogue engine (Job Interviews, Tech Pitches, Campus Encounters, Daily Conversations) with instant multi-criteria rubric feedback. | **Real & Active** |
| **AI Tutor ("Draco")** | Floating Action Button (FAB) and collapsible drawer with persistent cross-session memory, syllabus RAG context extraction, and conversation management. | **Real & Active** |
| **Two-Model Local AI** | Sequential pipeline on consumer GPUs (NVIDIA RTX 3050 6GB): Primary generator (Qwen2.5) + Strict verifier (DeepSeek-R1) via Ollama, plus Anthropic Claude cloud API support. | **Real & Active** |
| **Exam Hall** | Teacher-controlled scheduled MCQ assessments mixing non-duplicate Grammar Bank slots and custom questions, frozen snapshots, server-synced waiting lobbies, autosave & resume, server timers, auto-submit, negative marking, 4 result-release policies, analytics, and CSV export. | **Real & Active** |
| **Scholar's Citadel** | Interest-personalized Reading Comprehension module across 15 extendable realms & 5 CEFR tiers (A1–C2), 60 curated passages + validated two-model AI generation (`in-flight` locked), ~70/30 recommendation feed, adaptive difficulty, tap-a-word glossary & Vocabulary Forge export, TTS narration, WPM tracking, and class analytics. | **Real & Active** |
| **Speech-to-Text & TTS** | Client-side speech recognition (`SpeechRecognition` API) with real-time word-diff alignment (`diffWords`) and browser speech synthesis (`SpeechSynthesis` API). | **Real & Active** |
| **Teacher & Admin Portals** | Class performance analytics, live GD room observation, custom test creation, content library syllabus editor, and system health latency monitoring. | **Real & Active** |

---

## 🏰 The Dragon Academy World & Realms

The student journey is organized into legendary realms across the Dragon Kingdom:

```
                          ┌────────────────────────┐
                          │   👑 DRAGON KINGDOM    │
                          │   (Kingdom Realm Map)  │
                          └───────────┬────────────┘
         ┌──────────────────┬─────────┴─────────┬──────────────────┐
         ▼                  ▼                   ▼                  ▼
  🌲 Whispering Woods  🌋 Fire Peaks     ⚡ Dragon Spire    🌊 Echo Caverns
  (Vocabulary Forge)   (Pronunciation)    (Grammar Quest)   (Listening Lab)
```

1. **🌲 Whispering Woods (Vocabulary Forge)**:
   - Interactive flashcard mastery system with definition reveals, phonetic transcriptions, part-of-speech categorization, and contextual example sentences.
   - Word audio pronunciation playback via text-to-speech.
   - Mastery level progression: New ➔ Familiar ➔ Mastered.

2. **🌋 Fire Peaks (Pronunciation & Read-Aloud)**:
   - Passage-reading lab with live browser microphone capture (`SpeechRecognition`).
   - Word-by-word diff alignment (`diffWords` in `llmService.js`) comparing spoken transcript against the reference text.
   - Real-time scoring on accuracy, completeness, and fluency with color-coded phonetic feedback:
     - 🟢 **Green**: Accurately pronounced.
     - 🟡 **Yellow**: Minor hesitation / variation.
     - 🔴 **Red**: Mispronounced or skipped (automatically fed into the **Weak Words Lab**).

3. **⚡ Dragon Spire (Grammar Quest)**:
   - Full 243-topic curriculum powered by `LinGrow_QBank`.
   - Practice trials with 50 MCQs per topic, instant explanation modals, and distractor rationale.
   - Sequential unlock mechanism: Each topic requires a **50% passing mark** to unlock the subsequent topic in the mastery tree.

4. **🌊 Echo Caverns (Listening Lab)**:
   - Audio passage listening exercises with replay limits to simulate real test conditions.
   - Targeted comprehension questions assessing main idea, key details, and implicit meaning.

5. **⚔️ The Arena (Debate, Story & Stage)**:
   - **Debate Arena**: Multi-turn structured debating against an AI opponent with argument scoring, counter-argument evaluation, and rebuttal rounds.
   - **Story Continuation**: Open-ended creative narrative builder challenging students to speak or write coherent subsequent chapters.

6. **🌿 The Whispering Grove: Idioms & Phrasal Verbs (Level 4–5)**:
   - Designed for upper-intermediate and placement-ready students.
   - **4-Stage Learning Cycle**:
     1. **Discover**: 2–4 line contextual scenario dialogue, literal vs. figurative comparison, register tag, region usage note, and phrasal verb separability breakdown.
     2. **Understand**: Contextual MCQ evaluation featuring detailed LinGrow_QBank style explanations and distractor rationales for options A, B, C, and D.
     3. **Use**: Fill-in-the-blank, sentence rewrite, and live speech recording challenge with browser `SpeechRecognition` and word-diff scoring.
     4. **Master**: Spaced-repetition retention cycle (*New ➔ Familiar ➔ Mastered*) with automatic review scheduling.
   - **Phrasal Verb Base-Verb Clustering**: Organizes multi-meaning phrasal verbs by base root (`look`, `take`, `put`, `turn`, `get`, `bring`).

---

## 📚 The 243-Topic Question Bank (`LinGrow_QBank`)

The repository integrates a complete, production-grade question bank located in `LinGrow_QBank/`:

- **243 Comprehensive Grammar Topics** categorized under canonical English classifications (Parts of Speech, Subject-Verb Agreement, Verb Tenses, Conditionals, Gerunds & Infinitives, Active & Passive Voice, Modals, Relative Clauses, and Advanced Syntax).
- **12,150 Curated Multiple-Choice Questions** (50 questions per topic JSON file), complete with:
  - Question prompt & 4 options (A, B, C, D)
  - Correct answer mapping
  - In-depth pedagogical explanation
  - Distractor rationales (why incorrect choices are wrong)
  - Target grammar rules and difficulty tags

### Curriculum Tier Structure

```
Level 1: Foundations        ── Topics 001 - 048  (Nouns, Pronouns, Basic Tenses, Articles)
Level 2: Elementary         ── Topics 049 - 096  (Prepositions, Conjunctions, Continuous Tenses)
Level 3: Intermediate       ── Topics 097 - 144  (Perfect Tenses, Modals, Passive Voice, Conditionals)
Level 4: Upper-Intermediate ── Topics 145 - 192  (Clauses, Gerunds/Infinitives, Reported Speech)
Level 5: Advanced & Fluency ── Topics 193 - 243  (Inversion, Cleft Sentences, Subjunctive, Idioms)
```

### Importing the Question Bank
The database importer automatically resolves the local question bank path across OS environments (Linux, macOS, Windows):
```bash
cd backend
npm run import-qbank
```
*(Also automatically imported whenever running `npm run seed`).*

---

## 🎙️ Live Group Discussions (GD) & Peer Practice

Designed specifically for placement preparation and group interview readiness:

### 1. Live Group Discussion (GD) Rooms
- **Centered Bubble Conversation Feed**: Real-time transcript feed styled with clear speaker avatars, participant name tags, timestamps, and easy-to-read speech bubbles.
- **Real-Time Multi-Participant Sync**: Sub-second synchronization across all participants in active rooms via low-latency polling.
- **Hands-Free Speech Recognition**: Live mic capture with auto-silence detection that automatically packages and submits spoken thoughts after natural pauses.
- **Manual Send & Controls**: Explicit "Send Speech" button and mic mute/unmute toggles.
- **Teacher Observation Mode**: Teachers can enter GD rooms in spectator mode to observe interactions and issue targeted feedback.

### 2. 1-on-1 Anonymized Voice Practice
- **Peer Matchmaking Queue**: Fast matchmaking system pairing students anonymously.
- **Topic Cards**: Automatically provided discussion prompts (e.g., *“Should AI replace standardized testing?”*).
- **Segmented Control**: Clear toggle switch separating GD Rooms from 1-on-1 Practice.
- **Session Ratings**: Peer feedback on clarity, etiquette, and confidence.

---

## 🎭 World Stage & Audience Reaction Engine

The **World Stage** (`views-world-stage.js`, `/api/world-stage`) simulates high-stakes public speaking:

```
┌────────────────────────────────────────────────────────┐
│                      WORLD STAGE                       │
│  [Speech Topic: Pitching Clean Energy to City Council] │
│                                                        │
│  AUDIENCE REACTIONS:                                   │
│  😀 Engaged (65%)   🤔 Pensive (25%)   🥱 Bored (10%)  │
│                                                        │
│  METRICS:                                              │
│  Pacing: 135 wpm    Fillers: 2 ("um", "like")          │
│  Clarity: 88%       Confidence Score: 92/100           │
└────────────────────────────────────────────────────────┘
```

- **Dynamic Audience Engine** (`backend/src/services/audienceEngine.js`): Simulates diverse audience archetypes (Academic, Executive, Youth, Skeptical). The audience visually reacts in real time to speech patterns:
  - Fast tempo with low pauses ➔ Heightened engagement or overwhelm.
  - Excessive pauses or filler words ➔ Audience restlessness and boredom.
  - Clear, structured arguments ➔ Applause and high engagement.
- **Comprehensive Rubric Evaluation**: Post-speech breakdown on Vocabulary Diversity, Pacing, Articulation, Confidence, and Filler-Word Frequency.

---

## 💼 Communication & Situational Simulator

The **Communication Simulator** (`views-simulator.js`, `/api/simulation`) bridges academic English with real-world scenarios:

- **Interactive Scenarios**:
  - *Job Interview*: Answering behavioral questions, technical backgrounds, and salary expectations.
  - *Tech Startup Pitch*: Presenting a problem, architecture, and value proposition to venture investors.
  - *Academic Defense*: Responding to faculty critique and methodological inquiries.
  - *Social Casual*: Ordering food, asking directions, networking at conferences.
- **Turn-by-Turn Adaptive AI**: The simulated persona replies contextually based on the user's spoken or written inputs, probing deeper or steering the conversation naturally.

---

## 🧠 Two-Model Local AI Architecture & AI Tutor

LinGrow AI includes a dedicated local neural pipeline designed for zero-API-cost local inference, specifically optimized for **NVIDIA RTX 3050 Laptop GPUs (6GB VRAM)**:

```
USER QUERY / ESSAY / SPEECH
          │
          ▼
   INTENT ROUTER
   (Checks if query needs Syllabus RAG, Web Search, or General Grammar)
          │
          ▼
   QWEN 2.5 (3B / 7B) ──► Generates Draft Response
          │
          ▼
   DEEPSEEK-R1 (1.5B / 8B) ──► Strict Verifier (Checks grammar accuracy & tone)
          │
          ├──────────────► Correct: Issues Verification Badge & Sends
          └──────────────► Error: Rewrites Draft with Precise Correction
```

### Persistent AI Tutor ("Draco")
- Accessible anywhere in the application via the floating dragon icon.
- **Persistent Conversation Memory** (`TutorMemory`, `TutorMessage`): Remembers user strengths, recurring grammar mistakes, and topics discussed across sessions.
- **RAG & Syllabus-Aware**: Uses `@xenova/transformers` for in-memory semantic search over curriculum documents.
- **Dual Engine Fallback**: Automatically connects to local Ollama (`qwen2.5` + `deepseek-r1`) if available, falls back to Anthropic Claude Sonnet if configured in `.env`, or utilizes the intelligent rule-based offline heuristic engine.

---

## 🏫 Teacher & Administrator Portals

### 🧑‍🏫 Teacher Portal (`views-teacher.js`)
- **Class Overview & Analytics**: Class-wide completion rates, average pronunciation scores, and grammar unlock progress.
- **Per-Student Diagnostics**: View individual weak words, recent debate attempts, and speaking recordings.
- **Live GD Supervision**: Monitor active student group discussion rooms in real time.
- **Custom Assignment & Test Distribution**: Create custom tests from the 12,150 question bank and assign them to specific student classes.
- **Exam Hall Control Center (`views-exams.js`)**: Build mixed bank + custom MCQ exams with frozen snapshots, re-roll slots, schedule automatic start via DB-backed poller, monitor live sessions, control 4 release modes (with unrelease), and export analytics CSVs.

### 📝 Exam Hall API Summary (`/api/exams`, JWT + RBAC)
- **Teacher / Admin:** `GET /api/exams/topics`, `POST /api/exams/draw-preview`, `GET/POST /api/exams`, `GET/PATCH/DELETE /api/exams/:id`, `POST /api/exams/:id/duplicate`, `POST /api/exams/:id/reroll`, `POST /api/exams/:id/schedule`, `POST /api/exams/:id/cancel-schedule`, `POST /api/exams/:id/start-now`, `POST /api/exams/:id/extend`, `POST /api/exams/:id/close`, `POST /api/exams/:id/release-results`, `POST /api/exams/:id/unrelease-results`, `GET /api/exams/:id/live`, `GET /api/exams/:id/results`, `GET /api/exams/:id/results/csv`.
- **Student:** `GET /api/exams/my`, `GET /api/exams/:id/lobby`, `POST /api/exams/:id/start`, `GET /api/exams/:id/questions`, `PUT /api/exams/:id/answers`, `POST /api/exams/:id/submit`, `GET /api/exams/:id/my-result`.

### 🏛️ Scholar's Citadel & Interest Onboarding API Summary (`/api/reading`, `/api/profile`)
- **Profile & Interests (`/api/profile`):** `GET /api/profile/interests/taxonomy`, `PUT /api/profile/interests`, `POST /api/profile/interests/map-freetext`, `POST /api/profile/interests/taxonomy` *(Teacher/Admin)*.
- **Student Reading (`/api/reading`, `requireOnboarded`):** `GET /api/reading/feed`, `GET /api/reading/passages/:id`, `POST /api/reading/passages/:id/start`, `POST /api/reading/passages/:id/submit`, `POST /api/reading/passages/:id/flag`, `POST /api/reading/attempts/:attemptId/feedback`, `GET /api/reading/history`, `GET /api/reading/progress`, `GET /api/reading/words/:word`, `POST /api/reading/words/:word/forge`.
- **Teacher / Admin (`/api/reading`):** `GET /api/reading/analytics`, `GET/POST /api/reading/admin/passages`, `PUT /api/reading/admin/passages/:id`, `PATCH /api/reading/admin/passages/:id/status`, `POST /api/reading/admin/generate`.

### ⚔️ Dragon Debate Arena Live 1v1 WebRTC API Summary (`/api/debate/live`, `requireOnboarded` + `requireModuleAccess('debate')`)
- **Matchmaking & Signalling:** `POST /api/debate/live/queue`, `GET /api/debate/live/queue/status`, `POST /api/debate/live/queue/leave`, `GET /api/debate/live/matches/me`, `GET /api/debate/live/matches/:id?sinceSignalId=...`, `POST /api/debate/live/matches/:id/signal`.
- **3-Round Clash & AI Judging:** `POST /api/debate/live/matches/:id/turn`, `POST /api/debate/live/matches/:id/end` *(computes FOR vs AGAINST verdict, awards idempotent server XP/badges, and logs missed debate keyTerms to `WeakWord`)* .

### 🛡️ Administrator Console (`views-admin.js`)
- **User & Role Provisioning**: Manage student, teacher, and admin accounts.
- **Curriculum Library Editor**: Add, edit, or reorder curriculum passages, vocabulary lists, and debate topics.
- **System Health & Telemetry**: Real-time database latency, active sessions, and API response metrics.

---

## 🛡️ Production Hardening & Security

- **Dual-Token Auth Pipeline**:
  - Short-lived JWT **access tokens** (15-minute default) passed via `Authorization: Bearer <token>`.
  - Rotating **refresh tokens** stored in `httpOnly`, `SameSite=Lax` cookies scoped strictly to `/api/auth`.
  - Only the SHA-256 hash of the refresh token is stored in MongoDB (`User.refreshTokenHash`)—preventing token reuse even in the event of a database compromise.
- **Transparent Refresh Cycle**: The client API interceptor (`frontend/js/api.js`) automatically intercepts 401 errors, requests a new access token via `/api/auth/refresh`, and transparently retries the original request.
- **Email Verification Flow**: Configurable verification emails with SMTP support (Nodemailer) or safe console logging (`[email:mock]`) for local development without external dependencies.
- **Strict Role-Based Access Control (RBAC)**: Route middleware enforcing `student`, `teacher`, and `admin` permission boundaries.
- **Cache-Busted Asset Pipeline**: Version-controlled asset URLs (`?v=7.2`) across all scripts and stylesheets to guarantee client synchronization without stale browser cache collisions.
- **Input Sanitization & UI Caret Control**: Protection against XSS, plus explicit CSS/JS caret suppression across interactive surfaces.

---

## 📁 Project Architecture & Directory Layout

```
lingrow-ai/
├── README.md                          # Comprehensive project documentation
├── docker-compose.yml                 # Multi-container orchestration (App + Mongo)
├── LinGrow_QBank/                     # 243-topic curriculum (12,150 MCQs)
│   ├── Level 1/                       # Topics 001 - 048
│   ├── Level 2/                       # Topics 049 - 096
│   ├── Level 3/                       # Topics 097 - 144
│   ├── Level 4/                       # Topics 145 - 192
│   └── Level 5/                       # Topics 193 - 243
├── backend/
│   ├── server.js                      # Application entrypoint
│   ├── Dockerfile                     # Production container spec
│   ├── package.json                   # Dependencies, scripts & test config
│   ├── .env.example                   # Environment configuration template
│   ├── two_model_ai/                  # Local dual-model AI service (Qwen + DeepSeek)
│   │   ├── README.md                  # Two-model GPU architecture guide
│   │   └── main.py                    # Sequential model executor
│   ├── src/
│   │   ├── app.js                     # Express app setup, routing, static handler
│   │   ├── seed.js                    # Multi-role database seeder & QBank importer
│   │   ├── seedIdioms.js              # Level 4-5 Idioms & Phrasal Verbs curriculum seeder
│   │   ├── importQBank.js             # Automated 243-topic JSON parser & importer
│   │   ├── importPassages.js          # Curated 60-passage Scholar's Citadel importer (`npm run import-passages`)
│   │   ├── config/
│   │   │   ├── db.js                  # MongoDB Mongoose connection manager
│   │   │   ├── levelAccess.js         # 3-tier access matrix & module gating
│   │   │   └── readingConfig.js       # 5-tier (CEFR A1-C2) Scholar's Citadel readability bands
│   │   ├── middleware/auth.js         # JWT auth & RBAC route guards
│   │   ├── utils/tokens.js            # Access/refresh token generation & hashing
│   │   ├── models/                    # 30+ Mongoose data models
│   │   │   ├── User.js, Badge.js, GrammarTopic.js, GDRoom.js, PeerSession.js...
│   │   │   ├── WeakWord.js, WorldStageScenario.js, SimulationSession.js...
│   │   │   ├── IdiomPhrase.js, IdiomProgress.js...
│   │   │   ├── Exam.js, ExamAttempt.js...
│   │   │   ├── DailyActivity.js, VocabularyWord.js, VocabularyRotation.js, DailyVocabularyAssignment.js...
│   │   │   ├── ReadingPassage.js, ReadingAttempt.js, InterestCategory.js...
│   │   │   └── TutorMemory.js, TutorMessage.js, DebateAttempt.js...
│   │   ├── services/                  # Business logic & AI engines
│   │   │   ├── llmService.js          # Claude API, word-diff alignment, prompt engines
│   │   │   ├── audienceEngine.js      # Real-time World Stage audience simulation
│   │   │   ├── simulationEngine.js    # Multi-persona conversational roleplay
│   │   │   ├── gdService.js           # Live GD room sync & speech coordination
│   │   │   ├── examService.js         # Exam Hall builder, snapshot, grading & analytics
│   │   │   ├── examScheduler.js       # DB-backed poller for auto-start, close & release
│   │   │   ├── activityService.js     # Monthly activity heatmap & timezone-aware streak engine
│   │   │   ├── vocabularyDistributionService.js # 6-day rotational allocation & 5-question quiz
│   │   │   ├── readingService.js      # Passage validation, AI pipeline lock, grading, WPM, XP & analytics
│   │   │   ├── peerService.js         # 1-on-1 Peer Practice Duels matching, AI partner turns & rubric scoring
│   │   │   ├── recommendationService.js # 70/30 interest/exploration feed & adaptive tier engine
│   │   │   ├── readabilityService.js  # Word count, avg sentence length & Flesch-Kincaid metrics
│   │   │   ├── interestTaxonomyService.js # Extendable interest taxonomy & free-text mapper
│   │   │   ├── weakWordService.js     # Mistake logging & spaced repetition logic
│   │   │   ├── ragService.js          # In-memory document embeddings (@xenova)
│   │   │   └── emailService.js        # SMTP & mock verification email delivery
│   │   └── routes/                    # Modular Express REST endpoints
│   │       ├── auth.js, gd.js, peer.js, grammar.js, vocabulary.js, practice.js...
│   │       ├── dashboard.js, dailyChallenge.js, idioms.js, weakwords.js...
│   │       ├── worldStage.js, simulation.js, tutor.js, debate.js, story.js...
│   │       └── test.js, exam.js, reading.js, profile.js, admin.js, progress.js, teacher.js...
│   └── tests/                         # Automated Jest & Supertest test suites
│   └── tests/                         # 31 automated Vitest & Supertest test suites
│       ├── setup.js                   # In-memory Mongo test environment
│       ├── auth.test.js, idioms.test.js, gdRoom.test.js, debatePractice.test.js...
│       ├── interestOnboarding.test.js, readingCitadel.test.js, personalDashboardDailyChallenge.test.js...
│       ├── peerDuels.test.js...
│       └── grammar.test.js, weakwords.test.js, simulation.test.js, examHall.test.js...
└── frontend/                          # Zero-build static web client
    ├── index.html                     # Main single-page application shell
    ├── css/
    │   ├── style.css                  # Core typography, dark/light themes & design tokens
    │   ├── dragon-academy.css         # Fantasy Dragon Academy styling & animations
    │   ├── world-stage.css            # World Stage audience chamber UI
    │   ├── weakwords.css              # Weak Words Lab & drill cards
    │   ├── reading.css                # Scholar's Citadel reader, glossary & analytics UI
    │   └── exams.css                  # Exam Hall builder, lobby, runner & analytics styles
    └── js/
        ├── app.js                     # Application controller & navigation router
        ├── api.js                     # Fetch client with auto-refresh token retry
        ├── speech.js                  # SpeechRecognition (STT) & SpeechSynthesis (TTS)
        ├── peer-webrtc.js             # P2P WebRTC voice audio & Web Audio pitch-masking engine
        ├── dragon-mascot.js           # Procedural animated Dragon Mascot controller
        ├── icons.js                   # SVG icon definitions & theme icons
        ├── views-dragon-academy.js    # Realm map, Dragon Kingdom dashboard & quest hubs
        ├── views-student.js           # Read-aloud, vocab, grammar, debate, peer GD views
        ├── views-exams.js             # Exam Hall teacher control center & student runner
        ├── views-reading.js           # Scholar's Citadel feed, distraction-free reader & analytics
        ├── views-onboarding.js        # Dragon Egg level placement & interest onboarding modal/view
        ├── views-idioms.js            # Whispering Grove 4-stage Idioms & Phrasal Verbs player
        ├── views-weakwords.js         # Weak Words Lab dashboard & drill sessions
        ├── views-world-stage.js       # World Stage speech recording & audience feed
        ├── views-simulator.js         # Communication Simulator roleplays
        ├── views-teacher.js           # Teacher dashboard, class rosters & assignments
        └── views-admin.js             # Admin management, syllabus library & telemetry
```

---

## 🚀 Quick Start Guide

### Prerequisites
- [Node.js](https://nodejs.org/) v18.0.0 or higher
- [MongoDB](https://www.mongodb.com/) (Local instance running on `mongodb://127.0.0.1:27017` or a free MongoDB Atlas cloud cluster)
- *(Optional)* [Ollama](https://ollama.ai/) for local offline two-model AI (`qwen2.5:3b` and `deepseek-r1:1.5b`)
- *(Optional)* Anthropic API key for Claude-powered scoring and evaluation

---

### 1. Backend Setup

```bash
# Navigate to the backend directory
cd backend

# Install dependencies
npm install

# Create environment file from template
cp .env.example .env
```

Edit `.env` to configure your database connection:
```ini
MONGO_URI=mongodb://127.0.0.1:27017/lingrow_ai
# Or MongoDB Atlas:
# MONGO_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/lingrow_ai?retryWrites=true&w=majority

JWT_SECRET=super_secret_dragon_token_key_change_in_production
PORT=5000
NODE_ENV=development
```

---

### 2. Importing Question Bank & Seeding Accounts

Run the comprehensive seed script. This automatically creates the demo accounts, starter lessons, debate topics, and imports all **243 topics and 12,150 MCQs** from `LinGrow_QBank`:

```bash
npm run seed
```

*(You can also re-run just the question bank importer at any time with `npm run import-qbank`).*

Now start the backend server:
```bash
npm start
# Server will listen on http://0.0.0.0:5000 (http://localhost:5000)
```

---

### 3. Frontend Setup

The frontend consists of pure, modern vanilla JavaScript and CSS—**no bundling or build step required**.

#### Option A: Direct Express Serving (Recommended)
The backend is already configured to serve the `frontend/` directory statically. Simply open your browser and navigate to:
👉 **`http://localhost:5000`**

#### Option B: Live Server / Dedicated Static Server
If you prefer running a dedicated static development server:
```bash
npx serve frontend -p 3000
```
*(Ensure `CORS_ORIGIN` in `backend/.env` includes `http://localhost:3000`).*

---

### 4. Demo Accounts

All seeded accounts share the default development password: **`password123`**

| Role | Email Address | Access Level |
|---|---|---|
| **Student 1** | `student@lingrow.demo` | Dragon Kingdom, Realms, GD Rooms, World Stage, AI Tutor |
| **Student 2** | `student2@lingrow.demo` | Secondary student account for multi-browser live GD testing |
| **Teacher** | `teacher@lingrow.demo` | Class performance analytics, student review, live GD monitoring |
| **Admin** | `admin@lingrow.demo` | System health, user management, full content syllabus editor |

---

## 🐳 Docker Deployment

The project includes a ready-to-deploy `docker-compose.yml`:

```bash
# 1. Configure backend environment
cp backend/.env.example backend/.env

# 2. Build and start MongoDB and the API container
docker compose up --build -d

# 3. Seed demo accounts and import the Question Bank
docker compose run --rm seed

# 4. Open the application
# Visit http://localhost:5000 in your browser
```

> **Staging (validated Phase 9):** run production mode against an isolated
> `lingrow_staging` database — see `backend/.env.staging.example` and
> `docs/deployment/PHASE_9_STAGING_OPERATIONAL_REPORT.md`. Health vs readiness:
> `GET /api/health` (liveness) and `GET /api/readiness` (503 when MongoDB is down).
>
> **Discover automatic discovery (Phase 10):** admins can register trusted
> YouTube channels for keyless RSS polling (no API key needed) — see
> `docs/discover/PHASE_10_DISCOVERY_SOURCE_GUIDE.md`. The student feed enforces
> an exact 60% interests / 40% English allocation over verified Shorts only.

---

## 🧪 Running Automated Tests

LinGrow AI includes a 31-suite test suite powered by **Vitest**, **Supertest**, and **mongodb-memory-server** (an isolated in-memory MongoDB that requires zero local database setup):

```bash
cd backend
npm test
```

### Test Coverage Highlights:
- **Authentication**: Registration, password hashing, token expiration, refresh rotation, logout cookie clearing, email verification.
- **Dragon Academy & Progression**: XP awarding, leveling curves, streak maintenance, badge unlock logic.
- **Curriculum & Grammar**: Sequential topic unlocking, 50% passing threshold rules, quiz scoring.
- **Group Discussions (GD)**: Room lifecycle, multi-participant transcript sync, auto-silence message broadcasting.
- **Weak Words**: Mistake recording, spaced repetition scheduling, word mastery state transitions.
- **World Stage & Simulation**: Audience reaction calculations, multi-turn roleplay session persistence.
- **Two-Model Pipeline**: Intent routing, verifier verification logic, fallback to offline heuristics.

---

## ⚙️ Environment Variables Reference

| Variable | Required? | Default | Description |
|---|---|---|---|
| `MONGO_URI` | **Yes** | `mongodb://127.0.0.1:27017/lingrow_ai` | MongoDB connection string (Local or MongoDB Atlas). |
| `JWT_SECRET` | **Yes** | — | Secret string used to sign JWT access tokens. |
| `ACCESS_TOKEN_EXPIRES_IN` | No | `15m` | Lifetime of the bearer access token. |
| `REFRESH_TOKEN_EXPIRES_IN_DAYS` | No | `30` | Lifetime of the httpOnly refresh cookie. |
| `PORT` | No | `5000` | Port the Node.js/Express server listens on. |
| `NODE_ENV` | No | `development` | Environment mode (`development` or `production`). |
| `FRONTEND_URL` | No | `http://localhost:5000` | URL used for email verification links. |
| `ANTHROPIC_API_KEY` | Optional | — | Anthropic Claude API key for cloud AI scoring. |
| `ANTHROPIC_MODEL` | Optional | `claude-sonnet-4-6` | Anthropic Claude model version. |
| `OLLAMA_BASE_URL` | Optional | `http://127.0.0.1:11434` | Endpoint for local two-model AI inference. |
| `PRIMARY_MODEL` | Optional | `qwen2.5:3b` | Primary generator model for local AI. |
| `DRAFT_MODEL` | Optional | `qwen2.5:7b` | Generator model used for Scholar's Citadel passages & complex RAG/drafting. |
| `VERIFIER_MODEL` | Optional | `deepseek-r1:1.5b` | Verifier model for local AI factual checks. |
| `READING_BG_GENERATION` | Optional | `true` | Set to `false` to disable background AI passage generation from student feed requests. |
| `SMTP_HOST` | Optional | — | SMTP server host for real verification emails. |
| `SMTP_PORT` | Optional | `587` | SMTP port (e.g., 587 or 465). |
| `SMTP_USER` | Optional | — | SMTP username / API key. |
| `SMTP_PASS` | Optional | — | SMTP password / Secret. |
| `CORS_ORIGIN` | Optional | `http://localhost:5173,...` | Allowed CORS origins when hosting frontend independently. |
| `YOUTUBE_API_KEY` | Optional | — | Official YouTube Data API v3 key for Discover Realm candidate ingestion. |
| `DISCOVER_SCHEDULER_ENABLED` | Optional | `1` | Set to `0` to disable background Discover ingestion/availability timers. |
| `DISCOVER_DISCOVERY_INTERVAL_MS` | Optional | `14400000` | Discovery cycle interval in ms (default 4 hours). |
| `DISCOVER_AVAILABILITY_INTERVAL_MS` | Optional | `43200000` | Availability/license expiration refresh interval in ms (default 12 hours). |

---

## 🎬 Discover Realm (Interest-Based Short-Form Video Learning)

Discover Realm lets students watch authorized short-form videos matched to their personal interests (Technology, Programming, Science, Business, and Other Interests) alongside **English Booster** exercises (vocabulary, sentence patterns, listening, pronunciation/speaking via `speech.js`, and quizzes with idempotent XP).

- **API Prefix:** `/api/v1/discover` ([discover.js](backend/src/routes/discover.js))
- **Frontend Modules:** `frontend/js/discover/*.js` and `frontend/css/discover.css`
- **Documentation:** See [`docs/discover/`](docs/discover/PRD.md) for PRD, SRS, Architecture, Schema, API Spec, Content Source Policy, Validation, Recommendation Engine, Security, Privacy, Testing, Deployment, and Runbook.

---

## 📜 License

This project is licensed under the MIT License — see the LICENSE file for details.
Built with ❤️ for learners reaching for global communication fluency.
