# UI REDESIGN DIRECTION — LinGrow AI

Status: current direction for all remaining work (supersedes the first brief's palette and icon rules).
Scope: student side is the focus; teacher and admin inherit the tokens only.

## 1. Concept

Not a course website: no card-grid home, no sidebar, no course list. The home is the
Dragon Kingdom learning path. The map is rich; practice screens are calm: one task per
screen (goal → activity → instant feedback → next step).

## 2. Colors (CSS variables only)

| Token | Light | Dark |
|---|---|---|
| bg | #F7F8FA | #0F131D |
| surface | #FFFFFF | #171C29 |
| border | #E3E6EC | #2A3142 |
| text | #141B2D | #EDF0F7 |
| muted | #525C72 | #A3ACC0 |
| primary | #3730A3 | #A5B4FC |
| on-primary | #FFFFFF | #141B2D |
| reward | #F59E0B | #FBBF24 |
| success | #15803D | #4ADE80 |
| error | #BE123C | #FB7185 |

- Amber (reward) is only for streak, XP and rewards, never small text on light backgrounds.
- Regions differ by icon, name and position only. No region accents.
- No rainbow gradients, no neon glows.

## 3. Icons

- One set: Lucide outline, inline SVG in `icons.js`, stroke 1.75, 20 or 24px.
- No emojis anywhere in the UI, including toasts, buttons, headings, empty states,
  AI output and seeded display text.
- Every icon-only button has an accessible label.

## 4. Typography

- Headings/page titles: Fraunces 600/700 (page titles only).
- Body and controls: Nunito Sans 400/600/700.
- Numbers: Nunito Sans with tabular figures.
- Scale: 14, 16, 18, 22, 28, 36px. Body 16px, line height 1.6. `font-display: swap`.

## 5. Shape & spacing

8px spacing system, 12px radius, thin borders, very soft shadows.

## 6. Labels

The plain function is the main label ("Grammar"); the fantasy name is secondary
("Grammar Castle").

## 7. Mascot

Ignus appears only in onboarding, loaders and achievements.

## 8. Shell

- Desktop: top strip (streak, XP, level, theme, sound, profile) + five destinations
  (Map, Practise, Speak, Together, Me).
- Mobile (≤860px): fixed bottom navigation with the same five destinations,
  44px+ targets, safe-area insets, `100dvh` layouts.
- Map home: Continue, 3-step daily goal, upcoming exams, five regions with progress,
  search and list view. `#dashboard` redirects to the map.

## 9. Motion

tap 120ms · panels 240ms · region zoom 450ms · rewards ≤900ms ·
`cubic-bezier(.22,1,.36,1)`; animate transform/opacity only; respect
`prefers-reduced-motion`.

## 10. Quality bar

Keyboard access, visible focus, 4.5:1 text contrast, screen-reader status for loaders.
Every screen has loading, empty, error and success states; errors say how to recover.
Inline styles move to CSS as each view is redesigned; no `!important`.
