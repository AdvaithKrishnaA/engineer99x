# Engineer 99x

A cartoon lane runner about shipping one feature in one working week, built with
three.js. A 99x engineer can do almost anything alone. The last 1x comes from the
team.

**Play it:** https://engineer-99x.advaith-krishna-a.workers.dev

Successor to the 2D game [Engineer #099](https://meetadvaith.com/engineer-game).

## The game

You are the Engineer, carrying a stack of tasks from Monday kickoff to Friday, five
o'clock. Your PM runs with you.

- **Three lanes.** Jump the office chairs, slide under the calendar invites, go
  around the tech debt.
- **Swap who leads.** The Engineer squashes bugs; the PM cancels meetings. The wrong
  one in front gets hurt.
- **Say no.** Stakeholders throw extra tasks at the stack. NO blocks one, and
  holding NO cuts the top task. You hold three at most, start with two, and they
  come back slowly.
- **Mind the stack.** It sways when you change lane and drops tasks if it tips.
  More than five tasks is heavy: burnout climbs and jumps get shorter.
- **A team that grows.** The Designer joins on Tuesday (a steadier stack), QA on
  Wednesday (gentler bugs), and the CEO turns up on Friday with asks worth two.
- **Five days, then again.** Each day has its own lighting, music and mix of
  obstacles. Survive Friday and the next week is faster.

Burnout at 100 ends the run. Your best run is kept in your browser and nowhere else.

## Controls

| Action | Keyboard | Phone |
|---|---|---|
| Change lane | Left/Right or A/D | Swipe left/right |
| Jump | Up, W or Space | Swipe up |
| Slide | Down or S | Swipe down |
| Swap who leads | Shift or E | SWAP button |
| Say no | Enter or F | NO button |
| Cut the top task | Hold Enter or F | Hold NO |
| Pause | P or Esc | Pause button |
| Mute | M | Speaker button |

## Getting started

Needs Node 24 (`nvm use` picks it up from `.nvmrc`).

```bash
npm install
npm run dev
```

Then open the URL it prints.

| Script | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm test` | The rules tests. No browser needed |
| `npm run typecheck` | TypeScript, no output |
| `npm run check` | Types and tests together |
| `npm run build` | Type-check, then a static build in `dist/` |
| `npm run preview` | Serve the built `dist/` locally |
| `npm run deploy` | Build and deploy to Cloudflare |
| `npm run storyboard` | Regenerate `storyboard/index.html` (needs Python 3) |

Useful while developing, as URL parameters:

- `?bot` lets an autopilot play, so you can watch a whole week.
- `?seed=7` replays one exact run. The game is deterministic from its seed.
- `?debug` exposes the live game as `window.__e99` in a production build (it is
  always there in dev): `state`, `send(command)`, `sound` and `view`. For memory,
  `__e99.view.renderer.info.memory` should stay flat while playing.

## How the code is organised

The game is split so that the rules never touch graphics, and graphics never decide
rules.

```
src/
  main.ts          wires everything together and runs the fixed-step loop
  storage.ts       the only code that touches local storage
  sim/             the whole game as plain TypeScript: no three.js, no DOM
    config.ts        every tuning number, and the five days of the week
    sim.ts           state, commands, and one step of the game
    stack.ts         the stack of tasks as an inverted pendulum
    spawner.ts       what comes down the track, and when
    roadmap.ts       the lane the PM would point at
    team.ts          who has joined by which day
    bot.ts           a competent player in forty lines
  view/            draws the sim with three.js
    view.ts          ties models to the sim; hit reactions and camera
    env.ts           the office, and the lighting for each day
    rig.ts           the jointed character and its poses
    models/          boxes, people, obstacles and furniture, all made in code
    portraits.ts     renders the cast to images for the interface
    fx.ts            bursts and dust
    kit.ts           toon materials, outlines, textures, small helpers
    palette.ts       the colours, each with one job
  ui/              the DOM: HUD, title and guide, end screen, input
  audio/sound.ts   every effect and the music, synthesised with Web Audio
  styles/          CSS, one file per area, built on tokens.css
tests/             rules, the stack, the team, and whole simulated weeks
storyboard/        the original storyboard and the Python that draws it
```

Five things worth knowing before changing anything:

- **Tuning lives in one file.** `src/sim/config.ts` holds every number: speeds,
  burnout costs, how often asks arrive, what each day is made of.
- **The sim is deterministic.** It steps at a fixed 1/120 s from a seeded random
  generator, which is what makes the tests and `?seed` possible. The loop in
  `src/main.ts` rounds each frame to whole steps where it can, and the view draws
  the leftover fraction ahead, so the corridor never judders between steps. Balance is checked
  by having the bot play many weeks (`tests/week.test.ts`).
- **Obstacles share everything they can.** Hundreds come and go in a week, so
  their geometry, textures and unchanging materials are made once (`geo` and
  `once` in `src/view/kit.ts`). A material one obstacle animates by itself is
  marked `own` and disposed of with it.
- **Drawing is the cost, not the rules.** A frame of game logic takes about a
  tenth of a millisecond; nearly all the time goes on drawing. So: scenery is
  baked into as few meshes as possible (`bake` in `src/view/kit.ts`), the back
  row is built with fewer triangles (`distant`), far obstacles skip their outlines, the glow is worked out at half size, and the
  scene is drawn less sharply by itself if frames stay slow (`View.pace`). The HUD
  only animates `transform` and `opacity`, which never repaint the page.
- **Nothing is downloaded.** Characters, furniture, textures, the pictures in the
  instructions, the sound effects and the music are all generated in code.

`DESIGN.md` has the design, the decisions made while playtesting, and what from the
storyboard was left out.

### If the folder lives in iCloud Drive

macOS can evict files from a synced Documents folder to save space, and
`node_modules` is thousands of them: the dev server then hangs on start while
they are fetched back one by one. Keep the dependencies out of sync by installing
them into a folder iCloud ignores:

```bash
npm ci && mv node_modules node_modules.nosync && ln -s node_modules.nosync node_modules
```

After that use `npm install`, not `npm ci`, which would replace the link.

## Deploying

The build is plain static files, deployed to Cloudflare as static assets:

```bash
npm run deploy
```

This needs a Cloudflare account that wrangler is logged in to
(`npx wrangler login`). Any static host works too: serve `dist/`.

## Hard constraints

- **Static files only.** `wrangler.jsonc` has no `main` entry on purpose. With no
  Worker script, Cloudflare serves the files from its asset layer and playing the
  game costs zero Worker requests. Do not add a Worker or server routes.
- **No backend.** No accounts, no leaderboard, no tracking. The best run, the mute
  setting and "has seen the guide" are stored in the browser's local storage.
