// Screenshot scenes: each scene plays the real match rules forward with the
// AI on both sides and freezes at a moment worth showing. Deterministic per
// seed, so the dossier always shows the same four frames.

import { PITCH, STEP, TEAM_RED } from './config.js';
import { aiIntents } from './ai.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, createMatch, inMud, stepMatch } from './engine.js';

function runAi(state, steps) {
  for (let i = 0; i < steps; i += 1) {
    const intents = { ...aiIntents(state, 0), ...aiIntents(state, 1) };
    stepMatch(state, intents, STEP);
  }
  return state;
}

function kickoffScene(seed) {
  const state = createMatch(seed);
  runAi(state, 95);
  return state;
}

function attackScene(seed) {
  const state = createMatch(seed);
  let best = null;
  let bestScore = -Infinity;
  for (let i = 0; i < 7200; i += 1) {
    runAi(state, 1);
    const owner = state.ball.owner !== null ? state.players[state.ball.owner] : null;
    if (!owner || owner.team !== TEAM_RED || state.phase !== PHASE_PLAY) continue;
    const fx = (owner.x - PITCH.x) / PITCH.w;
    if (fx < 0.6) continue;
    let nearestDef = Infinity;
    for (const p of state.players) {
      if (p.team === TEAM_RED) continue;
      nearestDef = Math.min(nearestDef, Math.hypot(p.x - owner.x, p.y - owner.y));
    }
    // Prefer a clean look at goal: deep in the final third, clear of the
    // mud, with daylight between carrier and the nearest defender.
    let score = fx * 100 + Math.min(nearestDef, 160) * 0.5;
    if (inMud(owner.x, owner.y)) score -= 120;
    if (state.score[TEAM_RED] >= 1) score += 40;
    if (score > bestScore) {
      bestScore = score;
      best = JSON.parse(JSON.stringify({ ...state, rng: undefined }));
    }
    if (state.phase === PHASE_FULLTIME) break;
  }
  const frozen = best ? revive(best, seed) : state;
  const owner = frozen.ball.owner !== null ? frozen.players[frozen.ball.owner] : null;
  if (owner) {
    frozen.charge = { playerId: owner.id, value: 0.72 };
    owner.dirx = 1;
    owner.diry = -0.2;
  }
  return frozen;
}

function revive(snapshot, seed) {
  const fresh = createMatch(seed);
  Object.assign(fresh, snapshot);
  return fresh;
}

function goalScene(seed) {
  const state = createMatch(seed);
  for (let i = 0; i < 7200; i += 1) {
    runAi(state, 1);
    if (state.phase === PHASE_GOAL) {
      runAi(state, 26);
      return state;
    }
    if (state.phase === PHASE_FULLTIME) break;
  }
  return state;
}

function fulltimeScene(seed) {
  const state = createMatch(seed);
  runAi(state, 8100);
  return state;
}

export function buildShotState(name, seed) {
  if (name === 'kickoff') return kickoffScene(seed);
  if (name === 'attack') return attackScene(seed);
  if (name === 'goal') return goalScene(seed);
  return fulltimeScene(seed);
}

export const SHOT_TICKERS = {
  kickoff: 'Peluit berbunyi, derby senja dimulai!',
  attack: 'Tembakan dilepas! Kiper bersiap!',
  goal: 'GOOOL! Penonton di warung kopi berdiri semua!',
  fulltime: 'Peluit panjang! Pertandingan selesai!',
};
