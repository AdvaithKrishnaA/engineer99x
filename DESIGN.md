# Engineer 99x: design

What the game is, the decisions behind it, and what from the original storyboard is
still unbuilt. Tuning numbers are not repeated here: they live in
`src/sim/config.ts`.

## Premise

Engineer 99x has one working week to carry a feature from Monday kickoff to Friday,
five o'clock. The feature is a physical stack of tasks. Stakeholders add to it. The
PM, the Designer and QA help. A 99x engineer can do almost anything alone; the last
1x comes from the team.

Tone: affectionate satire of engineers and PMs alike. Nobody is the villain, and the
PM is always an ally.

## Core loop

- Three lanes, camera behind and above the team. Moves: change lane, jump, slide.
- **Swap** toggles who leads. The Engineer always carries the stack.
  - Engineer in front: bugs are squashed on contact, meetings hurt.
  - PM in front: meetings are cancelled on contact, bugs hurt.
- **No** blocks one incoming ask. Up to three charges, starting with two so the
  first green token is worth collecting; one comes back every so often
  (faster while the PM leads) or from a green token.
- **Hold No** cuts the top task off the stack. It also costs one charge.
- The PM lights the safest lane a few metres ahead.

## The stack

- Starts as three planned tasks. Each ask that lands adds one; the CEO's adds two.
- It is one inverted pendulum: it leans into lane changes, lags jumps, and past the
  tipping angle the top task falls. Taller means floppier.
- Up to five tasks weigh nothing. Each one beyond that adds burnout every second and
  takes a little off every jump. Never refusing an ask burns the player out by
  midweek on weight alone.

## Burnout

0 to 100. Hits raise it, it fades slowly by itself, chai lowers it, and cancelling a
meeting gives a little back. At 100 the run ends: "Out of office".

## Cast

| Who | When | What they do |
|---|---|---|
| Engineer 99x | always | Carries the stack. Squashes bugs when leading. |
| PM | Monday | Says no, cuts tasks, lights the safe lane, cancels meetings when leading, sees asks sooner. |
| Designer | Tuesday | A design system: the stack sways less. |
| QA | Wednesday | Bugs hurt less and show their lane change sooner. |
| VP | all week | Rides in on a scooter and throws one extra task. |
| CEO | Friday | The same, but the ask is worth two tasks and hits harder. |

Obstacles: bugs (some scuttle to the next lane), standup meetings, office chairs
(some roll across; jump them), calendar invites (slide under), tech-debt crates (go
around). Pickups: chai and green tokens.

## The week

Five days of 55 seconds each. A day ends on the clock, a card introduces the next
day and whoever joins, and play resumes without a click. Each day has its own
lighting, music and obstacle mix:

1. **Monday, Kickoff.** Chairs, invites and the first asks. The opening rows teach
   one thing at a time.
2. **Tuesday, Design review.** Standups and invites everywhere. Lead with the PM.
3. **Wednesday, Build.** Bugs and tech debt, and the bugs scuttle.
4. **Thursday, Crunch.** Asks come faster and burnout fades slower.
5. **Friday, Ship.** Everything at once, plus the CEO.

Finishing Friday shows the end screen and offers the next week, which is faster.
The team stays for every later week, so nobody is introduced twice: a later Monday
shows the team side by side, midweek cards introduce no one, and only the CEO, who
does turn up again each Friday, gets a card ("Back again").

## Decisions, and why

These came out of playtesting with the author and should be kept.

- **Words.** The stack is "tasks". Never "scope" or "descope" in anything the player
  reads (they were confusing): say "extra task", "cut the top task". The code follows
  the same vocabulary (`cutTop`, `week`).
- **Look.** Cartoon, not realistic: cel shading, ink outlines, big heads, high
  contrast, a chubby Engineer (`girth` in `src/view/models/people.ts`). Pickups must
  be easy to spot without being loud.
- **Palette.** Off-white paper, black ink, electric blue, lilac, orange, forest
  green, coral, with dot-grid patterns. Each colour has one job (see
  `src/view/palette.ts`, mirrored in `src/styles/tokens.css`). The scene uses a
  neutral tone map so colours appear as specified. The building itself (columns,
  wall band) is a quiet terracotta; bright orange is kept for things that matter.
- **Small effects stay soft.** Dust is a few grey puffs that swell and fade.
- **No automatic saves by the PM.** When the stack tips, the top task falls.
- **Instructions.** The first screen is only the title, a tagline and Play. Then one
  picture-led step at a time on a card that never changes size. A newcomer cannot
  start until the last step. The best run sits in its own small card.
- **Interface rules.** Every size, colour, radius and shadow comes from the tokens.
  Buttons are uppercase pills, right-aligned, main action last and lilac. The SWAP
  and NO thumb buttons share one size and layout.
- **HUD.** Two lines at every width. Top: the two bars, pause, mute. Second line, in
  small chips: the score (fixed width) and "in front" on the left, the SWAP side;
  the task count on the right, the NO side. Those two chips wear their button's
  colour. When a bar is too narrow its details are hidden, never moved onto another
  row: vertical space matters.
- **End screen.** Pictures and numbers, hardly any reading: a five-day strip, the
  score as the loudest thing, four picture tiles with one number and one word each,
  a few small tags and one sign-off line.
- **Sound.** All synthesised in the browser; a mute button on every screen.
- **Difficulty.** Harder through variety rather than speed alone: scuttling bugs,
  rolling chairs, jump-then-slide pairs, three-lane walls, gates only the right
  lead passes cleanly, and a combo multiplier that a hit resets.
- **A hit never slows the game.** It costs burnout and the combo, and the team
  stumbles, but there is no freeze and no drop in speed: both read as lag.

Balance is checked by simulating a careful player across many seeds (`src/sim/bot.ts`
and the tests): Monday costs that player about one hit, Friday six to ten.

## Technical guardrails

- three.js, Vite, TypeScript. A static build served as Cloudflare static assets with
  **no Worker script**, so playing costs zero Worker requests.
- No backend, accounts, leaderboard or tracking. The best run is kept in the
  browser's local storage only.
- All art and sound are made in code. Nothing is downloaded at run time.

## From the storyboard, not built

The storyboard in `storyboard/index.html` was the starting point and is kept for
reference. These parts of it were dropped or are still open:

- Set pieces: the boardroom table run, the server room, a "legacy mode" in the
  style of the original 2D game.
- A deploy door that needs a full team to open. The week ends on the clock instead.
- Sales, Marketing and a DevOps teammate. Teammates being pulled into meetings.
