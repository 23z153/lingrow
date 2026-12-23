# VIEW CHECKLIST — 30 views × (360 px, 1440 px)

Checked after every phase. `OK` = renders, no horizontal overflow, no console errors.
Checked by: browser (sized iframes against the running app, one iframe resized between measurements).

Legend: ☐ pending · ☑ passed · ✗ failed (note added)

## Phase 2 (shell, tokens, loaders) — 2026-12-22

All 30 views: **no horizontal overflow at 360×800 or 1440×900, content rendered, no stuck loaders.**
Roles: Advanced student for 1–24; teacher for 25–27; admin for 28–30.

| # | View | Role | 360 px | 1440 px | Notes |
|---|---|---|---|---|---|
| 1 | dashboard | student | ☑ | ☑ | 13 children, loads fully |
| 2 | kingdoms | student | ☑ | ☑ | |
| 3 | adventures | student | ☑ | ☑ | |
| 4 | world-stage | student | ☑ | ☑ | |
| 5 | discover | student | ☑ | ☑ | |
| 6 | tutor | student | ☑ | ☑ | |
| 7 | weakwords | student | ☑ | ☑ | |
| 8 | idioms | student | ☑ | ☑ | |
| 9 | grammar | student | ☑ | ☑ | |
| 10 | vocabulary | student | ☑ | ☑ | |
| 11 | read-aloud | student | ☑ | ☑ | |
| 12 | listening | student | ☑ | ☑ | |
| 13 | reading | student | ☑ | ☑ | |
| 14 | situational | student | ☑ | ☑ | |
| 15 | story | student | ☑ | ☑ | |
| 16 | simulator | student | ☑ | ☑ | |
| 17 | peer | student | ☑ | ☑ | GD and 1-on-1 tabs both verified |
| 18 | debate | student | ☑ | ☑ | |
| 19 | progress | student | ☑ | ☑ | |
| 20 | lessons | student | ☑ | ☑ | |
| 21 | exams | student | ☑ | ☑ | |
| 22 | profile | student | ☑ | ☑ | |
| 23 | onboarding | student (gate) | ☑ | ☑ | rendered via hash as an onboarded user |
| 24 | interests-onboarding | student (gate) | ☑ | ☑ | rendered via hash as an onboarded user |
| 25 | t-dashboard | teacher | ☑ | ☑ | |
| 26 | t-exams | teacher | ☑ | ☑ | |
| 27 | t-gd | teacher | ☑ | ☑ | |
| 28 | a-users | admin | ☑ | ☑ | |
| 29 | a-content | admin | ☑ | ☑ | |
| 30 | a-health | admin | ☑ | ☑ | |

Both themes spot-checked (`light` + `dark`): shell surfaces follow the tokens in both.

## Phase 3 (map home, navigation, direction change)  2026-12-22

All 30 views re-checked at 360x800 and 1440x900: **? no horizontal overflow, content rendered**.
Student views checked on the Advanced student; staff views on teacher/admin accounts.
`dashboard` now redirects to `map` by design (approved change #1), so it renders the map.
`map` is included in the student run (replacing dashboard) and verified separately at
360/390/768/1440 in both themes: no overflow, nav fixed at the bottom <=860px, static at 1440.

## Steps 1-3 (Speak / Build / Listen-read pass)  2026-12-23

All 30 views re-checked at 360 and 1440 (student on the Advanced account, staff on teacher/admin): **no horizontal overflow**.
Changed screens (map, read-aloud, grammar, reading) also checked at 390 and 768 in both themes: no overflow.
Browser checks: read-aloud renders (5 passage cards, mic states idle?recording?processing?retry verified, watchdog), grammar quiz shows 10 progress dots and live "n of 10 answered", reading prose is Nunito Sans at 68ch measure.
