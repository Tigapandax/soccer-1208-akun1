# Senja Emas Cup

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Tigapandax/soccer-1208-akun1/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Tigapandax/soccer-1208-akun1/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

A 5-a-side village soccer derby at dusk: BANTENG (red) vs KANCIL (yellow) on a
dirt-and-grass pitch with string lights, food stalls and two mud patches that
kill the ball and slip sprinters.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

You lead BANTENG. WASD/arrows move, Shift sprints (stamina!), X passes, C plays
a through ball, Z tackles, and holding Space (or the mouse) charges a shot that
rises toward the far corner on release. Shots on target and goals build a
momentum meter; fill it and your team goes SEMANGAT — faster, with quicker
stamina recovery, while the crowd waves flags. Matches run 2 minutes with
kickoffs, throw-ins, corners, goal kicks, free kicks after late tackles, and a
full-time stats panel (shots, on target, possession, tackles, keeper saves,
mud slips).

## Structure

- `game/src/config.js` — pitch geometry, team sheets, tuning constants
- `game/src/engine.js` — pure match stepping: ball physics, possession,
  goals, restarts, stamina, mud, momentum
- `game/src/ai.js` — pressing, screening, support runs, keeper positioning
- `game/src/render.js` — canvas drawing: dusk pitch, players, HUD, banners
- `game/src/input.js` — keyboard/mouse controls for BANTENG
- `game/src/commentary.js` — Indonesian village commentary ticker
- `game/src/sound.js` — synthesized whistle, kicks and crowd (WebAudio)
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=...&seed=15`)
- `game/src/main.js` — boot, title/demo/play modes, fixed-step loop
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` via the vendored builder

## Tests

```sh
node test-rules.mjs    # rules: goals, restarts, stamina, mud, fouls, determinism
node test-balance.mjs  # AI-vs-AI balance across seeds
```

Screenshot scenes render real match states: kickoff shape, a charged shot in
the final third, a goal celebration, and the full-time panel.
