# Phase 8 Test Suite Inventory & Migration Matrix

Total: **31 suites**, **304 tests** (`backend/tests/*.test.js`).

| Existing suite | Test count | Jest-specific features | Vitest replacement | Migration status |
|---|---:|---|---|---|
| `adminGrammarImport.test.js` | 2 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `applicationWideThreeLevel.test.js` | 4 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `auth.test.js` | 14 | `jest.setTimeout(60000)` | `vi.setConfig({ testTimeout: 60000 })` | Migrated |
| `dailyWord.test.js` | 2 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `debatePhase1.test.js` | 10 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `debatePractice.test.js` | 18 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `debateRebuttal.test.js` | 20 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `debateRotation.test.js` | 8 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `debateXpBadges.test.js` | 20 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `departmentScraper.test.js` | 3 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `discover.test.js` | 14 | `jest.fn(...)` | `vi.fn(...)` | Migrated |
| `dragon.test.js` | 2 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `gate3bModuleGates.test.js` | 18 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `gate4FrontendIntegration.test.js` | 9 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `gdRoom.test.js` | 2 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `generalCurriculum.test.js` | 3 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `grammar.test.js` | 6 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `idioms.test.js` | 7 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `levelAccess.test.js` | 26 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `onboardingLevels.test.js` | 50 | `jest.spyOn(...)` (2 places) | `vi.spyOn(...)` | Migrated |
| `progress.test.js` | 2 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `schedulerLock.test.js` | 2 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `simulation.test.js` | 8 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `situational.test.js` | 2 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `story.test.js` | 1 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `threeLevelProgression.test.js` | 6 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `tutorLiveTask.test.js` | 2 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `twoModelPipeline.test.js` | 22 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `vocabQuizBuilder.test.js` | 2 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
| `weakwords.test.js` | 10 | `jest.fn(...)` | `vi.fn(...)` | Migrated |
| `worldStage.test.js` | 9 | Global `describe/test/expect` | Vitest `globals: true` | Migrated |
