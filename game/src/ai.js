// Team AI: pressing, screening, support runs and goalkeeper positioning.
// The AI shapes a move instead of chasing the ball: two press, one screens,
// the rest hold a shape that shifts with the ball, and the carrier passes or
// shoots by what the defence gives it.

import { MUD, PITCH, TEAM_RED, TEAMS, TUNING, goalMouth, pitchPoint } from './config.js';
import { inMud } from './engine.js';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function toward(p, tx, ty) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy) || 1;
  return { dx: dx / d, dy: dy / d, dist: d };
}

function shapeSpot(state, p) {
  const ballFx = (state.ball.x - PITCH.x) / PITCH.w;
  const shift = (ballFx - 0.5) * 0.34;
  const fx = clamp((p.home.x - PITCH.x) / PITCH.w + shift, 0.04, 0.96);
  const fy = (p.home.y - PITCH.y) / PITCH.h + clamp(((state.ball.y - PITCH.y) / PITCH.h - 0.5) * 0.18, -0.08, 0.08);
  return pitchPoint(fx, clamp(fy, 0.06, 0.94));
}

function avoidMud(p, move) {
  if (!inMud(p.x + move.dx * 46, p.y + move.dy * 46)) return move;
  for (const m of MUD) {
    const c = pitchPoint(m.x, m.y);
    const side = p.y <= c.y ? -1 : 1;
    return { dx: move.dx * 0.4, dy: side, dist: move.dist };
  }
  return move;
}

function keeperIntent(state, gk) {
  const mouth = goalMouth(gk.team);
  const dir = TEAMS[gk.team].attackDir;
  if (state.ball.owner === gk.id) {
    gk.aiT = (gk.aiT || 0) + 1;
    if (gk.aiT > 42) {
      gk.aiT = 0;
      return { dx: dir, dy: 0, pass: 1 };
    }
    return { dx: 0, dy: 0 };
  }
  gk.aiT = 0;
  const tx = mouth.x + dir * 26;
  const ty = clamp(mouth.cy + (state.ball.y - mouth.cy) * 0.25, mouth.top - 16, mouth.bottom + 16);
  const move = toward(gk, tx, ty);
  return { dx: move.dx, dy: move.dy, sprint: move.dist > 60 };
}

function carrierIntent(state, carrier) {
  const dir = TEAMS[carrier.team].attackDir;
  const target = goalMouth(1 - carrier.team);
  const toGoal = toward(carrier, target.x, target.cy);
  let nearestDef = null;
  let nearestD = Infinity;
  for (const p of state.players) {
    if (p.team === carrier.team || p.role === 'GK') continue;
    const d = Math.hypot(p.x - carrier.x, p.y - carrier.y);
    if (d < nearestD) {
      nearestD = d;
      nearestDef = p;
    }
  }
  const gk = state.players.find((p) => p.team !== carrier.team && p.role === 'GK');

  if (toGoal.dist < 390) {
    let laneBlocked = false;
    for (const p of state.players) {
      if (p.team === carrier.team || p.role === 'GK') continue;
      const dx = p.x - carrier.x;
      const dy = p.y - carrier.y;
      const d = Math.hypot(dx, dy);
      if (d < 72 && d > 1 && (dx / d) * toGoal.dx + (dy / d) * toGoal.dy > 0.8) laneBlocked = true;
    }
    if (laneBlocked && !carrier.aiT) {
      // Cut inside toward the middle to open the angle; pass only under pressure.
      if (nearestDef && nearestD < 42) {
        return { dx: dir, dy: carrier.y < PITCH.y + PITCH.h / 2 ? 0.6 : -0.6, pass: 1 };
      }
      const cutY = carrier.y < target.cy ? 0.85 : -0.85;
      return { dx: dir * 0.45, dy: cutY, sprint: carrier.stamina > 25 };
    }
    if (toGoal.dist >= 300 && laneBlocked) {
      const cutY = carrier.y < target.cy ? 0.85 : -0.85;
      return { dx: dir * 0.45, dy: cutY, sprint: carrier.stamina > 25 };
    }
    carrier.aiT = (carrier.aiT || 0) + 1;
    const aim = gk && gk.y > target.cy ? -0.95 : 0.95;
    if (carrier.aiT < 24) return { dx: toGoal.dx * 0.55, dy: aim * 0.25, shoot: 'hold' };
    carrier.aiT = 0;
    return { dx: toGoal.dx, dy: aim, shoot: 'release' };
  }
  carrier.aiT = 0;

  if (nearestDef && nearestD < 46) {
    const beatPresser = carrier.stamina > 35 && state.rng.next() < 0.45;
    if (!beatPresser) {
      const through = carrier.role === 'MF' && state.rng.next() < 0.4;
      return { dx: dir, dy: carrier.y < PITCH.y + PITCH.h / 2 ? 0.5 : -0.5, pass: through ? 2 : 1 };
    }
  }

  let move = { dx: toGoal.dx, dy: toGoal.dy, dist: toGoal.dist };
  if (nearestDef && nearestD < 130) {
    const away = toward(carrier, carrier.x * 2 - nearestDef.x, carrier.y * 2 - nearestDef.y);
    move = { dx: move.dx * 0.65 + away.dx * 0.55, dy: move.dy * 0.65 + away.dy * 0.55, dist: move.dist };
  }
  move = avoidMud(carrier, move);
  return { dx: move.dx, dy: move.dy, sprint: nearestD > 120 && carrier.stamina > 30 };
}

function supportIntent(state, p, carrier) {
  const dir = TEAMS[p.team].attackDir;
  const spot = shapeSpot(state, p);
  let tx = spot.x + dir * 60;
  let ty = spot.y;
  if (p.role === 'FW') {
    tx = clamp(carrier.x + dir * 190, PITCH.x + 30, PITCH.x + PITCH.w - 30);
    ty = carrier.y < PITCH.y + PITCH.h / 2 ? PITCH.y + PITCH.h * 0.72 : PITCH.y + PITCH.h * 0.28;
  }
  const move = toward(p, tx, ty);
  return { dx: move.dx, dy: move.dy, sprint: move.dist > 150 && p.stamina > 35 };
}

function defendIntents(state, team, carrier) {
  const out = {};
  const mates = state.players.filter((p) => p.team === team && p.role !== 'GK');
  const sorted = [...mates].sort((a, b) => Math.hypot(a.x - carrier.x, a.y - carrier.y) - Math.hypot(b.x - carrier.x, b.y - carrier.y));
  const mouth = goalMouth(team);
  sorted.forEach((p, i) => {
    if (i === 0) {
      const lead = 0.22;
      const move = toward(p, carrier.x + carrier.vx * lead, carrier.y + carrier.vy * lead);
      out[p.id] = { dx: move.dx, dy: move.dy, sprint: p.stamina > 18, tackle: move.dist < TUNING.tackleRange + 8 };
    } else if (i === 1) {
      const tx = (carrier.x + mouth.x) / 2;
      const ty = (carrier.y + mouth.cy) / 2;
      const move = toward(p, tx, ty);
      out[p.id] = { dx: move.dx, dy: move.dy, sprint: move.dist > 90 && p.stamina > 30 };
    } else {
      const spot = shapeSpot(state, p);
      const move = toward(p, spot.x, spot.y);
      out[p.id] = { dx: move.dx, dy: move.dy, sprint: move.dist > 160 && p.stamina > 40 };
    }
  });
  return out;
}

function looseIntents(state, team) {
  const out = {};
  const b = state.ball;
  const mates = state.players.filter((p) => p.team === team && p.role !== 'GK');
  const sorted = [...mates].sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y));
  sorted.forEach((p, i) => {
    if (i < 2) {
      const lead = clamp(Math.hypot(p.x - b.x, p.y - b.y) / 500, 0, 0.5);
      const move = toward(p, b.x + b.vx * lead, b.y + b.vy * lead);
      out[p.id] = { dx: move.dx, dy: move.dy, sprint: p.stamina > 15 };
    } else {
      const spot = shapeSpot(state, p);
      const move = toward(p, spot.x, spot.y);
      out[p.id] = { dx: move.dx, dy: move.dy };
    }
  });
  return out;
}

export function aiIntents(state, team) {
  const intents = {};
  const gk = state.players.find((p) => p.team === team && p.role === 'GK');
  intents[gk.id] = keeperIntent(state, gk);
  const owner = state.ball.owner !== null ? state.players[state.ball.owner] : null;
  if (owner && owner.team === team) {
    for (const p of state.players) {
      if (p.team !== team || p.role === 'GK') continue;
      intents[p.id] = p.id === owner.id ? carrierIntent(state, p) : supportIntent(state, p, owner);
    }
  } else if (owner) {
    Object.assign(intents, defendIntents(state, team, owner));
  } else {
    Object.assign(intents, looseIntents(state, team));
  }
  return intents;
}

export function humanTeamIntents(state, humanIntent) {
  const intents = aiIntents(state, TEAM_RED);
  const controlled = state.controlled[TEAM_RED];
  intents[controlled] = humanIntent;
  return intents;
}
