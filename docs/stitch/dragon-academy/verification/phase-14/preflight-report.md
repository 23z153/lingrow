# Phase 14 — Read Aloud / Speaking Volcano Preflight Report (Read-Only)

- **Date:** 2026-12-25
- **Mode:** Strictly read-only preflight. No source, CSS, HTML, asset, test, backend, API, configuration, dependency, or database writes; no learner submissions; no XP/progress changes; no commits, resets, stashes, checkouts, or clean operations.
- **Evidence directory:** `docs/stitch/dragon-academy/verification/phase-14/`
- **Baseline file:** `docs/stitch/dragon-academy/verification/phase-14/baseline-20261225-145436.txt`
- **Current status:** `PHASE 14 PREFLIGHT COMPLETE — WAITING FOR EXPLICIT USER APPROVAL`

> Phase 14 did not call any HTTP endpoint. All learner/catalog data below was read with Mongoose `find`/`countDocuments`/`aggregate`/`distinct` queries only. Temporary audit scripts were stored outside the repository and removed before completion. No prior evidence file was overwritten.

---

## 1. Repo integrity and baseline

- **Branch:** `ui-redesign/dragon-map-shell`
- **HEAD:** `16d6a922648cee2d8e1eaebb0df7be50e80e0da2`
- **Baseline timestamp:** `20261225-145436`
- **Git status (unchanged work-in-progress set):**

```text
 M frontend/index.html
 M frontend/js/discover/discover.js
 M frontend/js/map-home.js
 M frontend/js/views-dragon-academy.js
 M frontend/js/views-idioms.js
 M frontend/js/views-reading.js
 M frontend/js/views-simulator.js
 M frontend/js/views-student.js
 M frontend/js/views-weakwords.js
 M frontend/js/views-world-stage.js
?? docs/stitch/
?? frontend/css/dragon-stitch.css
?? frontend/img/stitch/
?? opencode.jsonc
```

- **Evidence directories preserved:** `phase-2` through `phase-13` were present at baseline with their prior files; Phase 14 created only `baseline-20261225-145436.txt` and this report inside `phase-14/`.
- **Key protected-file hashes at baseline (full table in baseline file):**

| File | Bytes | SHA-256 (prefix) |
|---|---:|---|
| `frontend/js/views-student.js` | 335,705 | `8348EF79DBF42E0366EDD03463429FE268E0D9AF33BCA4E63030C202C3EEEA6C` |
| `frontend/css/dragon-stitch.css` | 190,096 | `F8D64B63EDBD85C1F8C9331D044D1AA53CB832428B762EFB51CAD4622D7676DC` |
| `frontend/js/app.js` | 72,443 | `3A6E5B0F08A316E2D9D58274080F140444F5FA09462364E9C22DEA5C64259C90` |
| `frontend/js/shell.js` | 17,001 | `AECC4D22C4A7C21B60DE5FED594DDB661ECC72AFC2DB70DB6DA477BFD9812D52` |
| `frontend/js/api.js` | 33,461 | `E4FA09471593CB9DEC63AC1D5B14E25DAB0929C8BD88EF14892FF01956C1E0C8` |
| `frontend/js/speech.js` | 19,619 | `B301855DC6434020B3E28F4EA40EE453EEA6BCF1F1B68ECF5ABE8E9995C0DFDF` |
| `frontend/js/mic-ui.js` | 5,953 | `8EEA74BAD792F4C9B5CA76792EB52A3303DF371E2A2F56C703DD8557FBB88DF2` |
| `frontend/js/practice-ui.js` | 6,345 | `59BBF396F0C07365236C8A22D738B8C24D3E15E36557105D608C4E4E140EA0B9` |
| `frontend/index.html` | 7,589 | `C654900BB441843DE72F4E5485FD82F0D41E1EB6317B2DB86611020B44741334` |
| `backend/src/routes/practice.js` | 8,736 | `EA3416CC23DA59211078839F39261DA3966B218C9FD503B13A5A1CBBE30E3EA6` |
| `backend/src/routes/weakwords.js` | 7,522 | `1E5A229ECF27E707906DF3DA784BD539CFBC9A93D7809B8AF67FCA2468A2A944` |
| `backend/src/routes/story.js` | 4,668 | `A8A21A2F0D6E221C2EE136B33868ECAF180938B8550F791DC58FB534BE3D4666` |
| `backend/src/routes/reading.js` | 18,706 | `196FB3B785A18204261A5371E3B7942F8BEB2F7B90E19F4029CDF7C84A8C5296` |

- **Phase 13 preservation checks (in baseline):**
  - `views-student prefix_identical_vs_phase13_backup=True`
  - `views-student suffix_identical_vs_phase13_backup=True`
  - `dragon-stitch.css phase13_backup_is_exact_prefix=True`
- **Discover baseline clarification:** raw-byte comparison in the baseline flagged eight `frontend/js/discover/*.js` files that are not in `git status`; re-checking showed those eight differ from `HEAD` only by working-tree CRLF vs normalized LF and are textually identical to `HEAD` (`git diff` empty). Only `frontend/js/discover/discover.js` is actually modified (`30B0CBD0…`, 5,975 B). The 10-modified/4-untracked status set above is unchanged.
- **Saved prior work:** all uncommitted Phase 1–13 work is preserved; no commit was created.

---

## 2. Actual next module ID

Using the centralized shell registry order (`frontend/js/shell.js`), the **actual next unfinished module after Story** is:

**`read-aloud` — “Speaking Volcano (Read Aloud)” — Speaking region, Intermediate tier.**

Evidence:

- `frontend/js/shell.js` region/module ordering:
  - Listen region modules: `listening`, `reading`, `discover`, `story`.
  - Speak region modules: `read-aloud`, `situational`, `simulator`, `world-stage`.
  - `story` is the last Listen module; `read-aloud` is the first Speak module.
- `frontend/js/shell.js` metadata: `'read-aloud': { plain: 'Read aloud', detail: 'Pronunciation scoring' }`; view-to-region map maps `read-aloud` → `speak`.
- `frontend/js/app.js`:
  - `NAV.student` item: `{ id: 'read-aloud', label: 'Speaking Volcano (Read Aloud)', icon: 'mic', minLevel: 'Intermediate' }`.
  - `S.levelConfig.modules` / nav gating includes `'read-aloud': 'Intermediate'`.
  - `VIEW_TITLES['read-aloud']`: `['Speaking Volcano (Read Aloud)', 'Pronunciation & vocal power training']`.
- `frontend/js/views-student.js`: renderer registered as `VIEW_RENDERERS['read-aloud']` at line 260. It is reachable through the student navigation/shell for Intermediate+ learners; the demo learner is Advanced with all tiers unlocked, so it is reachable there.
- Remaining module list after Story from the Phase 13 preflight: `read-aloud`, `situational`, `peer`, `debate`, `exams`, `adventures`, `tutor`. The next by shell order is confirmed as **`read-aloud`**.

---

## 3. Renderer architecture and boundaries

### SPA wiring

- `frontend/index.html` loads the shared stylesheet `css/dragon-stitch.css?v=1.0` at line 24 and scripts including `js/speech.js?v=9.11` (line 98), `js/mic-ui.js?v=1.0` (line 102), `js/practice-ui.js?v=1.0` (line 103), and `js/views-student.js?v=12.0` (line 105).
- `views-student.js` is a shared vanilla-JS renderer file (not a separate read-aloud module). Its renderer registrations in order include:

| Renderer | Line |
|---|---:|
| `dashboard` | 5 |
| **`read-aloud`** | **260** |
| `vocabulary` | 549 |
| `peer` | 1220 |
| `listening` | 2016 |
| `story` | 2301 |
| `debate` | 2658 |
| `tutor` | 4258 |
| `lessons` | 4874 |
| `progress` | 5030 |
| `grammar` | 5195 |
| `situational` | 6036 |
| `profile` | 6488 |

### Exact read-aloud boundary

- The complete read-aloud region is **lines 259–547** of `frontend/js/views-student.js`:
  - line 259: comment `/* READ ALOUD */` (renderer begins at line 260);
  - lines 260–341: `VIEW_RENDERERS['read-aloud'] = async (mount, opts = {}) => { ... }`;
  - lines 343–546: `function openReadAloudPractice(passage) { ... }`;
  - line 547: separator blank line before `/* VOCABULARY */` at line 548 and `VIEW_RENDERERS['vocabulary']` at line 549.
- Byte breakdown (LF line endings, file total 335,705 bytes):
  - Protected prefix (lines 1–258): bytes `0–14,193` (14,193 bytes);
  - Read-aloud block (lines 259–547): bytes `14,193–25,777` (11,584 bytes);
  - Protected suffix (lines 548–6686): bytes `25,777–335,705` (309,928 bytes). This suffix contains Vocabulary, Peer, Listening, **Story (starts line 2301)**, Debate, Tutor, Lessons, Progress, Grammar, Situational, and Profile renderers.

### Current renderer flow

- Initial load: `Promise.all([Api.passages(null, refresh), Api.getInterestTaxonomy().catch(() => ({ categories: [] }))])`, then `mount.innerHTML` is replaced with:
  - `PracticeUI.head({ title: 'Read aloud', fantasy: 'Speaking Volcano', subtitle: ..., iconName: 'mic', backView: 'speak' })`;
  - toolbar buttons `#edit-volcano-interests-btn` (“Customize interests”) and `#refresh-passages-btn` (“Show different passages”);
  - `.passage-grid#passage-grid` and `#practice-area.practice-area`;
  - `PracticeUI.bindBack(mount)`.
- Empty passage list: renders `PracticeUI.empty(...)` with a “Load passages” button that calls the renderer again with `{ refresh: true }`.
- Passage cards: `<button type="button" class="passage-card" data-id="...">` containing level pill, optional interest label, estimated reading time, title, word count/source metadata. Card click calls `openReadAloudPractice(passage)`.
- Practise panel (`openReadAloudPractice`):
  - renders `.practice-panel` with title/source line, `#listen-ref` (“Listen”), `#passage-text.passage-box.practice-passage`, `#mic-mount.mic-mount`, `#live-transcript` (`aria-live="polite"`), and `#result-area`;
  - `#listen-ref` calls `SpeechOutput.speak(passage.text)` (line 379);
  - microphone UI uses `MicUI.markup` / `MicUI.startWaveform` / `MicUI.stopWaveform` and `SpeechInput.start({ continuous: false, maxRestarts: 2, onResult, onEnd, onError })`;
  - stop path has a 3,500 ms `stopWatchdog`; final transcript calls `submitAttempt(transcript, seconds)`;
  - `submitAttempt` calls `Api.submitReadAloud({ passageId, transcript, seconds })`, renders `PracticeUI.result(...)`, adds local XP via `addStudentXP(xpGain)` only when `xpGain > 0`, and posts missed (`bad`/`ok`) words through `Api.postWeakWordsBulk({ words, source: 'read-aloud' }).catch(() => {})`;
  - error path renders `PracticeUI.error(...)` with a retry button calling `submitAttempt(transcript, seconds)` again;
  - result view includes `PracticeUI.result` score/fluency bars, word-by-word chips, “Read again” and “Choose another passage” buttons.
- Initial-load loading/error: the renderer awaits API calls before replacing `mount`; it has no renderer-owned skeleton/loading/error state for the initial fetch. Generic app-level loader/error handling in `frontend/js/app.js` (`setView`, loader around lines 780–800; catch/error card around lines 830–850) is the existing fallback. Refresh-button failure uses button loader plus `apiError(err)` toast and leaves the old view in place.
- Existing markup uses legacy/shared classes (`practice-*`, `passage-grid`, `passage-card`, `pill`, etc.), not `.da-*` classes; this module has not yet received a Stitch-scoped visual redesign.

### Shared lifecycle hooks (related files, protected)

- `frontend/js/app.js` `setView` (line 701 onward) cleans up:
  - exam hall timers (`cleanupExamHallTimers`),
  - microphone/waveform via `MicUI.stopAll()` (line 704),
  - `SimulatorCleanup`, `WorldStageCleanup`, `SituationalCleanup`,
  - Discover cleanup when leaving `discover` (lines 714–715).
- There is **no** `SpeechOutput.stop()` call in `setView` and **no** read-aloud cleanup hook. `MicUI.stopAll()` (`mic-ui.js` around line 131) calls `stopWaveform()` and `SpeechInput.stop()` if listening, so microphone hardware/recognizer release on navigation is covered globally; read-aloud’s TTS and in-flight promise/timer lifecycle are not covered by a dedicated hook.
- `MicUI.startWaveform` requests `getUserMedia({ audio: true })` and `MicUI.stopAll` stops the stream and closes the audio context; `SpeechInput` can fall back to `_startLocalRecorder` in `speech.js` after repeated cloud recognition network errors, which uses `Api.transcribeAudio` (POST `/practice/transcribe`).
- `PracticeUI.error` has `role="alert"` and `PracticeUI.empty` has `role="status"`; `PracticeUI.result` is plain markup with no live-region/focus management, and `#result-area` has no `aria-live`. The read-aloud renderer also does not explicitly move focus to the opened passage/result.

---

## 4. API, backend, and database architecture

### Frontend API client (`frontend/js/api.js`)

- `passages(level, refresh = false)` (around lines 169–177): builds query params (`level`, `refresh=1`), invalidates the `practice` cache when refreshing, calls `GET /practice/passages` via `getCached(..., 180000)` (3-minute TTL).
- `submitReadAloud(payload)` (line 179): invalidates `practice` and `progress` caches, then `POST /practice/attempts`.
- `myReadAloudAttempts()`: cached `GET /practice/attempts/me` (30,000 ms).
- `getInterestTaxonomy()` (line 588): `GET /profile/interests/taxonomy`.
- `postWeakWordsBulk(payload)` (line 516): invalidates `weakwords` cache, then `POST /weakwords/bulk`.

### Backend mount and route gates

- `backend/src/app.js:145`: `app.use('/api/practice', requireAuth, requireOnboarded, require('./routes/practice'));`
  - **No `requireModuleAccess('read-aloud')`** on the mount.
- `backend/src/config/levelAccess.js` `MODULE_MIN_LEVEL` (around line 125) defines `'read-aloud': LEVELS.INTERMEDIATE` (alongside `'practice'`, `'simulator'`, `'idioms'`, `'peer'` Intermediate; `world-stage`, `debate` Advanced).
- `backend/src/middleware/levelGate.js`:
  - `requireModuleAccess(moduleKey)` maps `MODULE_MIN_LEVEL[moduleKey]` to `requireLevel(...)`;
  - `requireMinXP(minXP = 0, moduleName, minLevel = null)` checks `meetsLevel = canAccess(req.user, reqLevelName)` and `meetsXP = userXP >= minXP`, and returns 403 only if `!meetsLevel && !meetsXP`. For `requireMinXP(0, 'Read Aloud')`, `reqLevelName` defaults to `Beginner` (accessible to every valid student tier) and `userXP >= 0` is always true; therefore this guard is **non-discriminating** and never supplies the missing Intermediate module gate.
- `backend/src/routes/practice.js` endpoints:
  - `POST /transcribe` (lines 16–29): raw octet-stream PCM input → `transcribePcm16` local Whisper fallback;
  - `GET /daily-status` (lines 32–53): returns batch date/count/scheduler status (reads `Passage`);
  - `GET /passages` (lines 56–155): `requireAuth` + `requireMinXP(0, 'Read Aloud')`; computes highest unlocked level; validates optional `req.query.level` via `canUserAccessLevel`; if personalization is active, calls `getPersonalizedSpeakingVolcanoPassages(...)`; then fills to 5 with shared-passage aggregate fallback excluding recent attempts; returns enriched passages with estimated reading time;
  - `POST /attempts` (lines 157–219): `requireAuth`; requires truthy `passageId` and `transcript`; loads `Passage.findById`; checks only `canUserAccessLevel(req.user, passage.level)`; calls `scorePronunciation`; creates `ReadAloudAttempt`; computes XP; awards XP/badge/progression; returns `{ attempt, xpGain, progression }`;
  - `GET /attempts/me` (lines 221–224): latest 50 attempts for the current user.

### Write-on-read and scheduled writes

- `backend/src/routes/practice.js:78–93`: `shouldPersonalize = process.env.NODE_ENV !== 'test' || hasUserInterests || refresh || req.query.personalized === '1'`. In normal runtime (`NODE_ENV !== 'test'`), every `GET /passages` enters the personalized service.
- `backend/src/services/speakingVolcanoScraperService.js` `getPersonalizedSpeakingVolcanoPassages` (around lines 350+):
  - reads existing user-scoped `Passage` documents for today/level;
  - if fewer than requested or refresh, scrapes live Wikimedia endpoints (`fetchWikimediaCandidates`, `getWikimediaEndpoint`, clean extract) and calls `Passage.create({...})` (around line 447) for newly scraped candidates;
  - has a curated fallback path that reads `ReadingPassage` documents and creates `Passage` rows (`Passage.create` around line 325);
  - returns combined passages.
  - Thus **GET can write to the database and make live external network calls**.
- `backend/server.js:64` starts `startSpeakingVolcanoScheduler(60 * 60 * 1000)` on server startup after DB/index setup; `backend/src/services/speakingVolcanoScheduler.js` schedules an initial tick (5 s) and hourly daily sweep calling `getPersonalizedSpeakingVolcanoPassages` for active onboarded students and creating up to five passages per student. It is a background write source independent of requests.
- `Passage` model (`backend/src/models/Passage.js`): fields include `title`, `level` enum, `text`, `wordCount`, `source` enum `['scraped','curated']` (default `curated`), `sourceName`, `sourceUrl`, `license`, `interestKeys`, `targetUser` (default null), `externalKey`, `batchDate`, `active` (default true). Non-unique field indexes on `interestKeys`, `targetUser`, `externalKey`, `batchDate`, `active`; no compound unique dedupe key observed.
- `ReadAloudAttempt` model (`backend/src/models/ReadAloudAttempt.js`): user/passage required, transcript, accuracy 0–100 and other scoring metrics; no unique/composite idempotency index observed.
- `ChallengeProgress` model (`backend/src/models/ChallengeProgress.js`): `{ user, challengeId }` unique index; category/score/xpEarned/level; progression engine keys passage activity as `passage:<passageId>`.

### XP/progression write path

- `scorePronunciation` in `backend/src/services/llmService.js` (function starts line 78): deterministic word-diff/heuristic scoring (`diffWords` + `heuristicAccuracy`, statuses good/ok/bad; accuracy = percentage with good=1, ok=0.5, bad=0). It also computes sentence/fluency/accent metrics; no external audio evaluation in this function path.
- `backend/src/routes/practice.js`:
  - `xpGain = Math.round(10 + result.accuracy / 5)` → likely 10–30 XP for accuracy 0–100 (line 197);
  - `await awardXP(req.user, xpGain)` (line 198);
  - `await maybeAwardBadge(req.user, 'first_read_aloud')` (line 199);
  - `await recordActivityCompletion({ user, activityId: passage._id.toString(), activityType: 'passage', level: passage.level || 'Beginner', category: 'read-aloud', score: result.accuracy, xp: xpGain })` (lines 202–210).
- `backend/src/services/progressionEngine.js` `recordActivityCompletion` (lines 34–108):
  - computes `recordKey = getActivityKey(activityType, activityId)` → `passage:<id>`;
  - does `ChallengeProgress.findOne` then `findOneAndUpdate` upsert (find-then-upsert is not atomic);
  - if `isFirstTime && xp > 0`, calls `awardXP(userDoc, xpAwarded)` at line 88.
- `backend/src/services/progressService.js` `awardXP` (around line 27): updates `User.xp` with `$inc` and records a learning activity ledger entry; it does not dedupe by attempt/request.
- **Net effect on a first-ever passage submission:** route direct `awardXP` + progression-engine first-time `awardXP` = **2 × xpGain server-side**, while the route response only exposes `xpGain` (base amount). On repeat submissions for the same passage, direct `awardXP` still occurs every time (progression engine adds no first-time award after the first record). Concurrent first-time requests can also race the find-then-upsert check.

### Weak-word side effect

- `backend/src/routes/weakwords.js` is mounted at `backend/src/app.js:141` with `requireAuth, requireOnboarded, requireModuleAccess('weakwords')`.
- `POST /api/weakwords/bulk` (lines 80–144): accepts up to 50 words, allows `validSources` including `read-aloud`; for each sanitized word, finds existing `WeakWord` by `{ userId, word }`; existing words get `missCount += 1`, `correctStreak = 0`, `stage = 'learning'`, `nextReviewAt = new Date()`, `source = safeSource`; new words are enriched via `enrichWordWithFastModel(cleanWord)` and created with `missCount: 1`, `stage: 'new'`, `source: 'read-aloud'`. No idempotency or request dedupe. The read-aloud renderer fires this automatically for `bad`/`ok` words after a scored attempt and swallows errors.
- `GET /api/profile/interests/taxonomy` is normally a read; `interestTaxonomyService.getActiveTaxonomy` can call `ensureSeededTaxonomy()` if no active categories exist (source-level fallback; not triggered or measured in Phase 14).

---

## 5. Real learner data snapshot (read-only DB query)

Read-only Mongoose snapshot during Phase 14, using the running local database connection configured in `backend/.env`. No HTTP endpoint was called and no DB write was performed.

### Demo learner (`student@lingrow.demo`)

| Field | Value |
|---|---|
| Role | `student` |
| Level | `Advanced` |
| Onboarding completed | `true` |
| XP | `2517` |
| Unlocked levels | `['Beginner','Intermediate','Advanced']` |
| Timezone | `Asia/Kolkata` |
| Streak / longest streak | `1` / `3` |
| Interests | 4 keys; free-text flag `false` |

### Passage catalog

| Metric | Value |
|---|---:|
| Total passages / active passages | 3,116 / 3,116 |
| Active by level | Beginner 112, Intermediate 202, Advanced 2,802 |
| Active shared (`targetUser: null`) | 3,016 |
| Active user-scoped (`targetUser != null`) | 100 |
| Active targeted to demo | 35 (all Advanced) |
| Active targeted to demo for today (`batchDate` = `2026-12-25`) | 5 |
| Active source field | scraped 3,110; null/legacy 6 |
| Distinct batch dates | `null`, `2026-12-18`, `2026-12-21`, `2026-12-22`, `2026-12-23`, `2026-12-24`, `2026-12-25` |
| `ReadingPassage` rows | 0 total / 0 approved (statuses list empty) |

### Demo read-aloud and related progress

- `ReadAloudAttempt`: **1 total across all users, 1 for demo** — historical attempt created `2026-10-05T13:17:48.116Z` with `accuracy: 0`, `pronunciationScore: 0`, `fluency: 2`, `pace: 24`. No new attempts were created in Phase 14.
- `ChallengeProgress` for demo: **0 `read-aloud` records**, **0 `passage:*` keys**. Total demo progression records = 4 (`discover`, `interview`, `listening`, `world-stage`).
- Demo `WeakWord` total = **8**; by source: `read-aloud` 4, `manual` 2, `simulator` 1, `world-stage` 1. Historical read-aloud words: `algorithm` (missCount 3, new), `asynchronous` (4, learning), `optimization` (3, almost), `repository` (5, mastered), all created `2026-11-08`.
- Demo `StoryAttempt` count = **0** (matching the Phase 13 baseline).
- Recent demo `DailyActivity`: `2026-12-25` totalActivities 8, xpEarned 238; `2026-12-23` total 5 / 160 XP; `2026-12-22` total 3 / 89 XP.
- **Integrity interpretation:** the single historical read-aloud attempt has no corresponding `ChallengeProgress` record, which is consistent with legacy/pre-engine data; it is not evidence that the current double-XP path ran. Current data confirms no read-aloud submissions occurred during Phase 14. Counts are a point-in-time snapshot and the running backend scheduler may change catalog rows asynchronously.

---

## 6. Mutation and XP audit

| Action | HTTP/backend path | Reads | Writes / side effects | XP / badge / progression | Risk notes |
|---|---|---|---|---|---|
| Open Read Aloud view | `GET /api/profile/interests/taxonomy` | interest categories (and files) | Usually none; source can reseed taxonomy if empty | None | Secondary write-on-read possibility if taxonomy table is empty |
| Open / refresh Read Aloud | `GET /api/practice/passages` (`refresh=1` on refresh) | passages, recent attempts, user | **Write-on-read:** personalized service creates `Passage` documents (up to 5/user/day; refresh forces new live scrape) and may make live Wikimedia HTTP calls; fallback creates curated rows from `ReadingPassage` | None directly | GET not safe; external network dependency; DB growth; concurrent scheduler may also create rows |
| Submit scored reading | `POST /api/practice/attempts` | passage, user | Creates `ReadAloudAttempt`; `ChallengeProgress` upsert keyed `passage:<passageId>`; badge record; user XP `$inc`; daily learning activity entry | Direct `+xpGain` (10–30), first-time progression `+xpGain` again, badge `first_read_aloud`; response returns only `xpGain` | Double XP on first passage; repeat-farm direct XP; no idempotency; no rate/duplicate guard in route; non-atomic first-time check; response under-reports total progress XP vs server |
| Client local XP display | `addStudentXP(xpGain)` in `app.js` / read-aloud line 476 | S.user | Local UI state only | Adds base `xpGain` to local display | Diverges from server on first-time double award; after navigation response can still call this before host check |
| Missed words | `POST /api/weakwords/bulk` (`source: 'read-aloud'`) | WeakWord docs | Upserts/creates `WeakWord`; increments missCount on existing; resets streak/stage; enrichment model call for new words | None direct | No idempotency; replay inflates missCount; client catch swallows errors; mutates learner SRS data |
| Local STT fallback | `POST /api/practice/transcribe` | raw PCM | None intended (model inference) | None | Requires missing `@xenova/transformers`; would fail/500 in current install; not called in preflight |
| Listen TTS | browser `SpeechOutput.speak` | local TTS | Browser audio/state only | None | No route-level cleanup; speech continues if leaving view (unless another screen cancels it) |
| Radial/interaction UI | card click, Listen, mic, retry, read again | DOM | DOM/state/timers only | None | Retry/watchdog and listen paths lack single-flight/cleanup guards |

**Phase 14 mutation confirmation:** no attempt POST, weak-word POST, passage GET, refresh GET, or transcribe POST was sent. Only `find`/`count`/`aggregate`/`distinct` reads were executed. No repository source/config/dependency/test file was written.

---

## 7. Stitch references and assets

### Available Stitch screens (8 total; 4 desktop, 4 mobile)

`docs/stitch/dragon-academy/reports/screen-inventory.md` lists:

1. Student Dashboard — Desktop (`student-dashboard-desktop.html`)
2. Student Dashboard — Mobile (`student-dashboard-mobile.html`)
3. Academy Map — Desktop (`academy-map-desktop.html`)
4. Academy Map — Mobile (`academy-map-mobile.html`)
5. Grammar Lesson — Desktop (`grammar-lesson-desktop.html`)
6. Grammar Question — Mobile (`grammar-question-mobile.html`)
7. Speaking Simulator — Desktop (`speaking-simulator-desktop.html`)
8. Speaking Simulator — Mobile (`speaking-simulator-mobile.html`)

**There is no dedicated Read Aloud / Speaking Volcano Stitch screen.** No per-screen Stitch screenshots were available (`screenshot: {}` in the inventory). The nearest speaking-domain references are the Speaking Simulator screens and the Academy Map “Speaking Arena” realm metadata; neither should be described as a Read Aloud mockup. No Stitch reference or asset was invented for this report.

### Design system tokens and direction

- Source of truth: `docs/stitch/dragon-academy/design-system/design-md.md` and `manifest.json`.
- Core palette: Electric Cobalt `#2456E6`, Deep Midnight `#10172A`, Coral `#FF6B4A`, Reward Amber `#FFB020`, Success `#15803D`, Error `#C62828`; light surfaces `#F4F7FB` background / `#FFFFFF` surface / `#EEF0F6` surface-container / `#10172A` on-surface / `#454650` on-surface-variant / `#DCE1EC` outline-variant; dark surfaces `#0B1220` background / `#151F32` surface / `#1E293B` surface-container / `#293044` outline-variant / `#F4F7FB` on-surface.
- Typography: Instrument Sans for display/headlines, Manrope for body/UI, Red Hat Mono for timers/XP/phonetic/transcript numerics; tokens exist in `dragon-stitch.css` `:root` (`--da-font-*`).
- Rhythm/layout: 8px spacing base; 24px desktop gutters / 16px mobile gutters; 44px+ touch targets; tonal surface layering with 1px outline-variant hairlines and restrained elevation; gradients reserved for hero/progression moments; reduced-motion support required.
- Existing DA CSS pattern: `frontend/css/dragon-stitch.css` defines `:root` `--da-*` tokens (lines 9+) and uses scoped append-only sections per phase. Phase 13’s `.da-story` section begins at line 4871 and runs to EOF (`css_lines=4985`, 190,096 bytes). It is the closest precedent for an append-only, scope-isolated redesign style.

### Local assets (verified present)

- `docs/stitch/dragon-academy/assets/`: 8 unique JPEGs — `ai_partner_maya.jpg`, `ignis_academy_hero.jpg`, `region_grammar_castle.jpg`, `region_speaking_arena.jpg` (909,901 B, 1200×896), `region_vocab_library.jpg`, `region_whispering_grove.jpg`, `region_world_stage.jpg`, `student_avatar_arjun.jpg`.
- `frontend/img/stitch/`: 6 JPEGs — `ignis_academy_hero.jpg`, `region_grammar_castle.jpg`, `region_speaking_arena.jpg`, `region_vocab_library.jpg`, `region_whispering_grove.jpg`, `region_world_stage.jpg`.
- Missing/unresolved external Stitch image references from `asset-inventory.md`: `region_listening_observatory.jpg` and `region_reading_sanctuary.jpg` have no embedded copy anywhere; `region_whispering_grove.jpg` and `region_world_stage.jpg` external references lack embedded copies (name-only local matches are not byte-verified). No new asset will be fabricated or downloaded in Phase 14.

---

## 8. Confirmed defects

These are confirmed from source inspection and/or fresh read-only DB data. None was fixed in Phase 14.

1. **Missing module-level backend gate for `read-aloud` (confirmed — source).** `/api/practice` is mounted only with `requireAuth, requireOnboarded`; `MODULE_MIN_LEVEL['read-aloud'] = Intermediate` is not applied. `GET /passages`’s `requireMinXP(0, 'Read Aloud')` always passes for a valid student (Beginner access + XP ≥ 0), and `POST /attempts` checks only the passage’s level. Frontend nav gating is not a server authorization control.
2. **Write-on-read on `GET /api/practice/passages` (confirmed — source and DB consistency).** Personalized path creates `Passage` rows and performs live Wikimedia scraping/fallback work during a GET; `refresh=1` forces fresh scraping. Background scheduler (`backend/server.js:64`) can also create passages asynchronously. Current DB has 3,116 active passages, including 35 demo-targeted and 5 demo-targeted today.
3. **Double XP on first completion per passage (confirmed — source).** Route direct `awardXP(req.user, xpGain)` plus progression engine’s first-time `awardXP(userDoc, xp)` awards `2 × xpGain` server-side for a first recorded passage; response and client local update use only base `xpGain`.
4. **Repeat XP farming and no attempt idempotency (confirmed — source/model).** Every `POST /attempts` creates a new `ReadAloudAttempt` and pays direct XP again; neither route nor `ReadAloudAttempt` model has an idempotency key/unique request index/dedupe; replay or UI retry earns more XP. `ChallengeProgress` unique key only caps progression-record duplication, not direct XP.
5. **Under-scoped content authorization on `POST /attempts` (confirmed — source).** It checks only `canUserAccessLevel(req.user, passage.level)`; it does not verify `passage.active !== false`, does not verify that `passage.targetUser` is null or the requesting user, and does not verify module entitlement. A known passage ID from another user’s targeted set or an inactive passage is not ownership-checked by this route. Transcript/seconds are accepted as truthy values with no content/audio proof or length/sanity validation.
6. **No client single-flight/duplicate guard in read-aloud flow (confirmed — source).** `submitAttempt` has no in-flight flag or disabled state; the error retry button can resubmit while a request is pending; `stopRecording` watchdog and `finishRecording`/`onEnd` both call `submitAttempt` on separate async paths without dedupe; there is no request abort and no post-await navigation guard before `addStudentXP(xpGain)` (line 476) and weak-word posting. Runtime race/double-submit was not exercised in this read-only phase.
7. **No dedicated read-aloud cleanup on view change (confirmed — source).** `setView` stops microphones globally via `MicUI.stopAll()` (which covers waveform stream and `SpeechInput.stop()`), but has no `SpeechOutput.stop()` and no read-aloud cleanup hook. `#listen-ref` can leave browser speech synthesis speaking after leaving the view; local `stopWatchdog` is not cleared by a module hook (its callback is partially guarded by `document.contains(area)`); in-flight submit can resolve after navigation and still execute `addStudentXP`.
8. **Missing in-renderer initial loading/error and result-announcement accessibility (confirmed — source).** Initial passage/taxonomy fetch does not render an in-renderer skeleton or error/retry state (relies on generic app.js loader/sealed-chamber error); refresh failure only shows toast and leaves old UI. `#result-area` and `PracticeUI.result` have no `role="status"`/`aria-live` or focus movement to the result; only transcript has `aria-live="polite"`.
9. **Local STT fallback dependency absent (confirmed — source/install).** `backend/src/services/localSttService.js` requires `@xenova/transformers`; it is absent from `backend/package.json` and `backend/node_modules/@xenova/transformers` does not exist. The `/practice/transcribe` fallback used by `speech.js` after cloud STT failures is therefore broken in the current install.
10. **Weak-word bulk side effect lacks idempotency and errors are swallowed (confirmed — source).** `POST /api/weakwords/bulk` increments `missCount`/resets stage for every call and creates via enrichment; the read-aloud renderer catches and discards errors (`catch(() => {})`). Repeated submissions/retries can inflate weak-word counts or silently drop updates.

---

## 9. Suspected risks / unverified behavior

These are not claimed as reproduced defects; they are risks requiring later approval-phase verification.

1. **Real microphone, SpeechRecognition, and TTS behavior is unverified.** Phase 14 ran no browser; headless/real-device audio capture, permission flows, browser voice availability, accent handling, and audible output remain untested. `SpeechInput` has complex restart/fallback behavior in `speech.js`.
2. **Runtime concurrency race in progression.** `recordActivityCompletion` does `findOne` then `findOneAndUpdate` upsert and only then awards first-time XP; two concurrent first-time attempts could both observe no record and both award progression XP (in addition to direct XP). Not reproduced; requires controlled concurrency test or backend fix.
3. **Live Wikimedia scraping reliability/quota/quality.** `GET /passages` and hourly scheduler depend on external Wikimedia endpoints and network availability; timeouts, rate limits, changed page content, or copyright/source metadata gaps could yield slow/empty/uneven batches. No network calls or live scrape tests were performed in Phase 14.
4. **Passage dedupe/scheduler race.** `Passage` has no unique compound key for `(targetUser, batchDate, level, externalKey)`; the hourly scheduler and a user-triggered refresh could create overlapping rows. Database growth is plausible; not measured beyond the 3,116-row snapshot.
5. **Taxonomy reseed write-on-read edge case.** `getActiveTaxonomy` can write seed categories if none exist; this was not triggered in the current populated DB and was not exercised.
6. **Client/server XP divergence.** Because the server double-awards first-time progression XP while the response carries only `xpGain`, the local topbar/XP can under-report until refresh; future verification must compare read-only DB XP with displayed UI and not claim parity.
7. **Weak-word enrichment network dependency/failure latency.** New weak words call `enrichWordWithFastModel`; timeouts or model failures could delay/fail bulk saves, and client `.catch` hides failures from learners.
8. **Viewport, contrast, focus, and reduced-motion validation of proposed new `.da-readaloud` styling** is unverified until browser implementation testing; CSS scope leakage or contrast regressions are possible if selectors are not confined under `.da-readaloud`.
9. **Catalog snapshot drift.** Phase 14 DB counts are a point-in-time read; the running backend server scheduler can add/modify passage documents after the snapshot. Verification after implementation must record fresh before/after counts.
10. **No Stitch Read Aloud reference exists.** Visual approval is necessarily a design-system-based proposal; it cannot be scored against a dedicated Stitch export.

---

## 10. Proposed visual direction (for approval only; not implemented)

**Concept:** *“Speaking Volcano — Ember Stage”*: an architectural fantasy practice arena built from the existing Dragon Academy design system rather than a new illustration-heavy or childish style. It should pair the prestige of the Speaking Arena realm with calm, high-legibility reading and recording controls.

- **Hero band (`.da-readaloud-hero`):** deep-midnight-to-Electric-Cobalt gradient with restrained coral/amber ember accent line; eyebrow `SPEAK · SPEAKING VOLCANO`; H1 `Speaking Volcano`; concise subtitle about pronunciation and fluency; honest context chips (e.g., passage level/interest and “5 passages in this batch” only when the real API response provides them); primary/ghost actions for “Customize interests” and “Show different passages.” Optionally use the existing local `frontend/img/stitch/region_speaking_arena.jpg` as a subtle, low-opacity hero accent (no new asset); do not imply a Stitch screen for this view.
- **Passage cards (`.da-readaloud-grid` / `.da-readaloud-card`):** desktop 2-column grid, mobile single column; each card remains a semantic `<button>` with clear title, level pill (text label + color), interest pill, reading-time/word-count/source metadata, hover lift and strong `focus-visible` ring. Avoid color-only status; respect reduced motion. Show an in-renderer skeleton state while initial passages load and a clear empty state with a real action.
- **Practice panel (`.da-readaloud-panel`):** card surface with title, source/license link, and interest metadata; large comfortable reading typography for the passage (Manrope, generous line-height, readable measure, horizontally safe for long scraped text); toolbar with a Listen control (can toggle speech start/stop within the block) and a prominent 48px+ microphone action with waveform/state label (“Tap to read”, “Listening…”, “Scoring…”, “Try again”); live transcript region styled as a calm transcript card with `aria-live="polite"`.
- **Result panel (`.da-readaloud-result`):** contextual score summary (accuracy/pronunciation and fluency bars; keep Ignis cheering/encouraging if the existing global is available, otherwise a CSS emblem), honest `+{xpGain} XP` display that reflects the API response without claiming server progression total parity; word-by-word chips with text/icon legend (`good`/`ok`/`bad`, not color alone); clear primary “Read again” and ghost “Choose another passage” actions; `role="status"`/live announcement or managed focus so screen-reader users hear the result. Error state uses a clear retry action and disables resubmission while pending.
- **Palette/type:** reuse `--da-*` tokens (surface/background/on-surface/outline-variant, cobalt primary, coral/amber accents) and `--da-font-display` / `--da-font-body` / `--da-font-mono` from `dragon-stitch.css`; define scoped local variables (`--da-ra-*`) under `.da-readaloud` for light/dark modes. Light: `#F4F7FB` background, `#FFFFFF` cards, `#10172A` text, `#2456E6` primary, `#EFEFFF` primary-soft, `#FF6B4A`/`#FFB020` accents. Dark: `#0B1220` background, `#151F32` cards, `#293044` hairlines, `#EDF3FF` text, `#2456E6`/`#7CA6FF` primary accents. Gradients only in hero/result emphasis, matching the design system’s restraint.
- **Responsive/accessibility:** desktop max-width ~1180px with balanced two-column card grid; mobile single column with 16px gutters and 44px+ touch targets; keyboard order follows visual order; visible focus ring; `prefers-reduced-motion` disables shimmer/waveform transitions; semantic headings, button labels, `aria-live` status, and source links with `rel="noopener noreferrer"`. No external fonts/assets/dependencies added; all new CSS scoped under `.da-readaloud`.

---

## 11. Exact implementation scope (proposed; awaiting approval)

### In scope (only if explicitly approved)

1. **`frontend/js/views-student.js` — replace only the read-aloud block, lines 259–547 (bytes 14,193–25,777).**
   - Replace the markup and renderer/practice logic inside `/* READ ALOUD */` through the closing of `openReadAloudPractice` with the new `.da-readaloud` design.
   - Preserve byte-identical:
     - prefix bytes `0–14,193` (lines 1–258), including dashboard/notification code;
     - suffix bytes `25,777–335,705` (lines 548–6686), including Vocabulary at line 549, Listening at 2016, **Phase 13 Story at 2301**, Debate, Tutor, Lessons, Progress, Grammar, Situational, and Profile.
   - Preserve existing API contracts: `Api.passages(null, refresh)`, `Api.getInterestTaxonomy()`, `Api.submitReadAloud({ passageId, transcript, seconds })`, `Api.postWeakWordsBulk({ words, source: 'read-aloud' })`, `SpeechOutput` / `SpeechInput` / `MicUI` usage, `backView: 'speak'`, `xpGain > 0 → addStudentXP(xpGain)`, and weak-word posting semantics. Do not change endpoints or backend payload shapes.
   - In-block client hardening allowed: single-flight submit/retry disable, clear local timers when panel is replaced, stop TTS before replay/switching, focus management, in-panel state labels, accessible result announcement, and honest display of the returned `xpGain`. No new global dependencies.
2. **`frontend/css/dragon-stitch.css` — append-only Phase 14 section.**
   - Append a new marker section at EOF after line 4985, e.g. `Phase 14 - Read Aloud / Speaking Volcano`.
   - Add only `.da-readaloud`-scoped rules (including `[data-theme="dark"] .da-readaloud`, scoped media queries, reduced-motion, and prefixed keyframes such as `da-ra-*`).
   - Existing 190,096 bytes must remain an exact prefix; do not edit existing `.da-*` sections, root tokens, or legacy styles in place.
3. **Verification evidence under `docs/stitch/dragon-academy/verification/phase-14/` only** (after approval), with pre-edit backups recorded there; never overwrite prior phase evidence.

### Explicitly out of scope / not claimed fixed

- Backend route/middleware/model/service changes (`practice.js`, `weakwords.js`, `progressionEngine.js`, `progressService.js`, `speakingVolcanoScraperService.js`, `speakingVolcanoScheduler.js`, `localSttService.js`), package/dependency installation (`@xenova/transformers`), DB schema/data migrations, API contract changes, or any XP/idempotency/authorization backend fixes (defects D1–D5, D9, D10 remain deferred maintenance items).
- Shared frontend files `app.js`, `api.js`, `speech.js`, `mic-ui.js`, `practice-ui.js`, `shell.js`, `index.html`, other renderer files/CSS, assets, tests.
- **Default decision on TTS navigation cleanup (D7):** excluded from the two-file scope because `setView` lives in `frontend/js/app.js`. If the approver wants that fixed in the same implementation, explicitly approve one additional minimal `app.js` change (read-aloud cleanup hook / `SpeechOutput.stop()` on `setView`); otherwise it remains a documented residual defect and the implementation only handles TTS within the read-aloud block.
- No real learner submissions, no live scrape/refresh calls, no weak-word writes, no XP changes during implementation verification.

---

## 12. Verification plan (to run only after explicit approval)

### Pre-edit protection

1. Recompute `git status --short` and SHA-256 of protected files against `baseline-20261225-145436.txt`.
2. Make timestamped copies in `phase-14/` before any edit:
   - `views-student.js.<timestamp>.bak`
   - `dragon-stitch.css.<timestamp>.bak`
   Do not overwrite any prior phase backup/evidence.
3. Record pre-change read-only DB snapshot for demo learner and catalog counts (XP, attempts, progression, weak words, passages, approved reading passages).

### Static and boundary verification

- Run `node --check frontend/js/views-student.js` (and any lightweight local HTML/script smoke if applicable) with no new dependencies.
- Run `git diff --check -- frontend/js/views-student.js frontend/css/dragon-stitch.css`.
- Byte-boundary proof: compare edited `views-student.js` prefix bytes `0–14,193` and suffix bytes `25,777–end` against the pre-edit backup; verify only the read-aloud range differs. Compare edited `dragon-stitch.css` first 190,096 bytes against backup exactly; verify all new bytes are after the original EOF and scoped under `.da-readaloud`.
- Recompute SHA-256 for every protected file and confirm unchanged against baseline (including App/API/Speech/MicUI/PracticeUI/shell/index, backend routes, Phase 13 Story block, all Phase 1–13 evidence).
- Run targeted existing backend tests if relevant and non-mutating in test environment (e.g. `backend/tests/speakingVolcano.test.js`, gate/level-access tests) only per approved test protocol; do not run tests that write to the shared non-test DB. No backend code is changed in the default scope.

### Browser verification (mocked/intercepted; no real mutations)

- Use a browser harness (e.g. Playwright) with API interception:
  - intercept `GET /api/practice/passages` and `GET /api/profile/interests/taxonomy` with deterministic fixtures (derived from read-only DB content) so no write-on-read occurs;
  - intercept `POST /api/practice/attempts` and `POST /api/weakwords/bulk` with controlled success/error fixtures; fail the test if any real request escapes interception;
  - never call live Wikimedia, never submit learner attempts, never write DB.
- State matrix:
  1. Initial loading skeleton/state and passage cards (desktop 1280px, mobile 390px; light and dark).
  2. Empty passage list + “Load passages” action.
  3. Initial API error and refresh error/retry behavior.
  4. Open passage panel, Listen TTS start/stop with stubbed `SpeechOutput`, switch passage, “Choose another passage”, and navigation away (verify TTS cleanup within block; if `app.js` hook approved, verify global stop too).
  5. Microphone states: unsupported/denied/retry, recording waveform, stopped/processing, late transcript, error retry; verify watchdog/onEnd cannot create a second request.
  6. Successful mocked result: verify displayed score/fluency/`+xpGain` matches fixture, word chips/legend are accessible, result is announced/focus managed, “Read again” resets state, and only one request is issued on double-click/retry.
  7. Weak-word payload only sends expected `bad`/`ok` words with `source: 'read-aloud'`; verify failed bulk call does not break result.
  8. Refresh button sends refresh intent through intercepted API, shows loader/disabled state, and handles rejection.
  9. Edit-interests button opens existing modal if present / falls back as before without triggering live passage writes.
  10. Keyboard navigation, focus-visible styles, accessible names/roles, `aria-live` transcript/result status, color-independent status indicators, contrast tokens, reduced-motion media query, and 44px touch targets.
- Capture screenshots/evidence under `phase-14/` with clear labels; record any unverified real-audio limitations honestly.

### Data-integrity check after verification

- Read-only DB comparison before/after: demo XP remains `2517`, demo `ReadAloudAttempt` remains `1`, demo read-aloud progression `0`, demo weak words remain `8`, `ReadingPassage` approved remains `0`, passage totals unchanged unless explicitly expected test-clean snapshot. Any change caused by verification is a failure requiring investigation (no test writes allowed).
- Final `git status --short` includes only the approved edited files plus Phase 14 evidence/backups; no commits/resets; all protected hashes match baseline.

---

## 13. Cross-phase technical-debt register

All prior phases remain preserved; none of these items was fixed in Phase 14. Status terms: **Confirmed open** (verified in prior audit or current source/DB check), **Open — not re-tested** (prior documented findings; no fresh runtime claim).

| Phase / module | Prior status | Open debt carried forward | Phase 14 treatment / fresh evidence |
|---|---|---|---|
| **Phase 5 — World Stage** | Conditionally verified (audit notes final-attempt evidence package incomplete; report records no real demo end-to-end session) | Missing final-attempt evidence package; backend session/answer gates & empty-session XP farming; heuristic evaluation/estimated-WPM labeling; **`@xenova/transformers` missing from deps (local Whisper broken)**; `speech.js` local recorder cleanup/double-mic-stream behavior unchanged | Not re-tested. Fresh source/install check confirms `@xenova/transformers` absent from backend package.json and node_modules; relevant to read-aloud local STT fallback. Remains open. |
| **Phase 6 — Listening** | Conditionally verified | First-completion double XP (`awardXP` direct + `recordActivityCompletion` first-time); audited in `phase-6/xp-discrepancy-audit.md`; other listening UX/audio limitations as reported | Not re-tested at runtime. Fresh `progressionEngine.js` read confirms first-time `awardXP` still exists (line 88); same pattern confirmed in read-aloud route. Open. |
| **Phase 7 — Reading** | Conditionally verified | 0 approved local passages (no real submit path); backend `submitPassageAttempt` replay/idempotency can regrade/re-award XP; other report limitations | **Fresh DB snapshot confirms ReadingPassage total = 0, approved = 0**; backend untouched. Open. |
| **Phase 8 — Vocabulary** | Conditionally verified | Backend trusts client `correctIndex`; no server assessment/review idempotency; missing level gates on some endpoints; failed spoken still awards XP; `mastered` latch; daily set reshuffle; real submissions mocked only | Not re-tested. Backend untouched. Open — not re-tested. |
| **Phase 9 — Idioms** | Conditionally verified | Mocked Stage 2/3/review only; Stage-3 no-speech baseline 75 inflation; first-pass XP concurrency race; search debounce cleanup gap; TTS/mic headless-only | Not re-tested. Backend untouched. Open — not re-tested. |
| **Phase 10 — Weak Words** | Conditionally verified | `GET /daily` write-on-read; fallback self-attestation; `/result` repeat-correct +5 XP farming; bulk missCount inflation; real persistence mocked only | Fresh source read confirms `/api/weakwords/bulk` increments missCount without idempotency; fresh DB shows demo weak words 8 (4 read-aloud); no writes. Open. |
| **Phase 11 — Lessons** | Conditionally verified | Double XP on first completion (`awardXP` + progression); repeat completion farming; no section-index validation; locked content in payload; missing mount module gate; `completedSections` API gap | Not re-tested; backend untouched. Open — not re-tested. |
| **Phase 12A — Discover** | Conditionally verified (12B untouched) | Report modal/progress/booster pending-guard gaps; backend speaking/vocab-save XP non-atomic; audio/player headless limitations; Phase 12B candidates untouched | Baseline CRLF clarification only; `discover.js` still modified from Phase 12A, other discover files textually match HEAD; no edits. Open — not re-tested. |
| **Phase 13 — Story** | Conditionally verified | First-attempt double XP; repeat XP farming; length-dominated heuristic scoring; catalogue skew (Advanced heavy; empty titles); frontend single-flight only (not backend idempotency); real submissions mocked only | **Fresh preservation proof:** views-student prefix/suffix identical to Phase 13 backups (`True/True`); Story block untouched in protected suffix; backend route hash matches baseline. Open — not re-tested. |
| **Cross-cutting / Phase 14 new findings** | New preflight findings | Read-aloud missing module mount gate; write-on-read `GET /passages` + scheduler writes; double/repeat XP; missing POST authorization checks; client single-flight/cleanup gaps; local STT dependency missing; weak-word bulk replay | Documented in sections 8–9; **not fixed** (out of scope). Candidate for separate backend maintenance phase. |

---

## 14. Protected files and rollback

### Protected files (must remain unchanged unless explicitly approved)

- **Frontend shell/shared:** `frontend/js/shell.js`, `frontend/js/app.js`, `frontend/js/api.js`, `frontend/js/speech.js`, `frontend/js/mic-ui.js`, `frontend/js/practice-ui.js`, `frontend/index.html`.
- **Other renderers/assets:** `frontend/js/views-dragon-academy.js`, `map-home.js`, `views-world-stage.js`, `views-simulator.js`, `views-weakwords.js`, `views-idioms.js`, `views-reading.js`, all `frontend/js/discover/*.js` (including `discover.js`), all other JS/CSS/HTML/images, including `frontend/css/dragon-stitch.css` existing 190,096-byte prefix.
- **Backend:** all `backend/src/**` routes, services, models, middleware, config; `backend/server.js`; `backend/package.json`; `backend/package-lock.json`; `.env*`; backend tests.
- **Evidence:** `docs/stitch/dragon-academy/verification/phase-2` through `phase-13`; no existing evidence overwritten. Phase 14 baseline `baseline-20261225-145436.txt` kept intact.
- **Git hygiene:** never use `git reset`, `git stash`, `git checkout`, `git clean`, or restore that could discard the uncommitted Phase 1–13 work; no commits in Phase 14.

### Rollback procedure for the future implementation (after approval)

1. Restore the two approved files from their timestamped Phase 14 backups using copy (not git reset/checkout):
   - `views-student.js.<timestamp>.bak` → `frontend/js/views-student.js`
   - `dragon-stitch.css.<timestamp>.bak` → `frontend/css/dragon-stitch.css`
2. Run `node --check frontend/js/views-student.js`.
3. Recompute SHA-256 and compare to baseline: `views-student.js` `8348EF79…C3EEEA6C` and `dragon-stitch.css` `F8D64B63…2D7676DC`; confirm all other baseline hashes unchanged and only approved files/evidence remain in `git status`.
4. Re-read demo/catalog counts read-only to confirm verification did not mutate learner data.
5. Delete only newly created Phase 14 backup/temporary artifacts if approved; never remove prior phase evidence.

**Current preflight rollback:** nothing to roll back in repository files; only the two authorized Phase 14 evidence files were added (baseline + this report). Temporary scripts outside the repo are deleted before final response.

---

## 15. Explicit approval checklist

Please reply explicitly with approval/decline for each item before any implementation begins (preflight remains stopped):

- [ ] **Target confirmed:** approve `read-aloud` / “Speaking Volcano (Read Aloud)” as the next module after Story.
- [ ] **Visual direction approved:** approve the *Speaking Volcano — Ember Stage* direction based on existing DA tokens/design system; acknowledge there is no dedicated Stitch Read Aloud screen.
- [ ] **Two-file implementation scope approved:** `frontend/js/views-student.js` read-aloud block lines 259–547 only (prefix/suffix byte-identical) + append-only `.da-readaloud` section at EOF of `frontend/css/dragon-stitch.css`; no other source/backend/CSS/HTML changes.
- [ ] **Optional `app.js` TTS cleanup decision:** approve adding a minimal `app.js` `setView` cleanup hook (third file) **or** explicitly leave TTS-on-navigation as a documented residual defect in the 2-file scope.
- [ ] **Backend defects deferred:** acknowledge D1–D5/D9/D10 (module gate, write-on-read, double/repeat XP, POST authorization, local STT dependency, weak-word bulk idempotency) will not be fixed or claimed fixed in Phase 14 implementation.
- [ ] **Verification plan approved:** mocked/intercepted browser checks plus read-only DB before/after checks; no real submissions, live scraping, weak-word writes, XP/progress mutations, or dependency installs.
- [ ] **Evidence/backups approved:** create timestamped backups and verification evidence only under `docs/stitch/dragon-academy/verification/phase-14/`; never overwrite prior phase evidence; no commits.
- [ ] **Limitations acknowledged:** real microphone/TTS acoustic verification may remain conditional; real backend submission behavior is intentionally not exercised in the default mocked verification.

Until explicit approval is given: **no implementation changes are authorized.** Preflight evidence is complete.

PHASE 14 PREFLIGHT COMPLETE — WAITING FOR EXPLICIT USER APPROVAL
