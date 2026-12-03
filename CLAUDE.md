# CLAUDE

Guidance for AI coding agents working on Engineer 99x. Read `DESIGN.md` before
changing how the game plays or looks.

## Stack

- three.js + Vite + TypeScript, tested with vitest. Node 24 (`.nvmrc`).
- Deployed to Cloudflare as static assets only. `wrangler.jsonc` has no `main` and
  must never get one: no Worker script, no server routes, no backend.

## Layout

- `src/sim/` is the whole game as plain TypeScript: deterministic from a seed, no
  three.js, no DOM. Every tuning number is in `src/sim/config.ts`.
- `src/view/` draws the sim with three.js. `src/ui/` is the DOM: HUD, screens,
  input. `src/audio/` synthesises sound. `src/storage.ts` is the only code that
  touches local storage. `src/styles/` is the CSS, one file per area.
- A rule change belongs in `src/sim/` with a test in `tests/`.

## Conventions

- Never use em dashes, in copy or in comments.
- Player-facing words: "tasks", "cut the top task", "week". Never "scope",
  "descope" or "sprint" (the PM's line "Not this sprint." is the one exception).
- Colours come from `src/view/palette.ts` and the tokens in
  `src/styles/tokens.css`; do not write raw colours in components.
- All art and sound are made in code. Do not add downloaded assets.
- Do not create geometry, textures or materials per obstacle: use `geo.*`, `mat()`
  and `once()` from `src/view/kit.ts`. A material animated per instance is marked
  `own` so the view disposes of it. Check `__e99.view.renderer.info.memory` stays
  flat over a `?bot` run after touching `src/view/`.
- HUD animations use `transform` and `opacity` only. Anything else (width,
  box-shadow) repaints the HUD over the 3D scene on every frame.
- Static scenery goes through `bake()`. Check draw calls
  (`__e99.view.renderer.info.render.calls`) after adding to the scene.
- Run `npm run check` (types and tests) before calling a change done, and look at
  the game in a browser for anything visual. `?bot` plays by itself, `?seed=7`
  replays a run.
