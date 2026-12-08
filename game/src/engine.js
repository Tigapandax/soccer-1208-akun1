// Match engine: ball physics, possession, goals, restarts, stamina, mud and
// momentum. Pure state stepping with a fixed dt and a seeded rng, so a match
// replays identically in the browser, in the screenshot scenes and in tests.

import { GOAL, MATCH_SECONDS, MUD, PITCH, TEAM_RED, TEAM_YELLOW, TEAMS, TUNING, goalMouth, pitchPoint } from './config.js';
import { makeRng } from './random.js';

export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_RESTART = 'restart';
export const PHASE_FULLTIME = 'fulltime';

const CENTER = pitchPoint(0.5, 0.5);

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function inMud(x, y) {
  for (const m of MUD) {
    const c = pitchPoint(m.x, m.y);
    const dx = (x - c.x) / m.rx;
    const dy = (y - c.y) / m.ry;
    if (dx * dx + dy * dy <= 1) return true;
  }
  return false;
}

function makePlayers() {
  const players = [];
  for (const team of TEAMS) {
    for (const sheet of team.players) {
      const home = pitchPoint(sheet.home[0], sheet.home[1]);
      players.push({
        id: players.length,
        team: team.id,
        role: sheet.role,
        name: sheet.name,
        number: sheet.number,
        home,
        x: home.x,
        y: home.y,
        vx: 0,
        vy: 0,
        dirx: team.attackDir,
        diry: 0,
        stamina: TUNING.staminaMax,
        stumbleT: 0,
        tackleCd: 0,
        kickCd: 0,
      });
    }
  }
  return players;
}

function emptyStats() {
  return { shots: 0, onTarget: 0, possession: 0, tackles: 0, fouls: 0, mudSlips: 0, saves: 0 };
}

export function createMatch(seed) {
  const state = {
    rng: makeRng(seed),
    seed,
    time: 0,
    clockLeft: MATCH_SECONDS,
    phase: PHASE_KICKOFF,
    phaseT: 1.0,
    players: makePlayers(),
    ball: { x: CENTER.x, y: CENTER.y, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: TEAM_RED, shotBy: null, passTarget: null },
    score: [0, 0],
    momentum: [20, 20],
    semangatT: [0, 0],
    stats: [emptyStats(), emptyStats()],
    scorers: [],
    events: [],
    banner: null,
    charge: null,
    restart: null,
    kickoffTeam: TEAM_RED,
    controlled: [4, 9],
    lastScorer: null,
  };
  placeKickoff(state, TEAM_RED);
  return state;
}

function placeKickoff(state, team) {
  for (const p of state.players) {
    p.x = p.home.x;
    p.y = p.home.y;
    p.vx = 0;
    p.vy = 0;
    p.dirx = TEAMS[p.team].attackDir;
    p.diry = 0;
  }
  const taker = state.players.find((p) => p.team === team && p.role === 'FW');
  taker.x = CENTER.x - TEAMS[team].attackDir * 16;
  taker.y = CENTER.y;
  state.ball.x = CENTER.x;
  state.ball.y = CENTER.y;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.z = 0;
  state.ball.vz = 0;
  state.ball.owner = taker.id;
  state.ball.lastTouch = team;
  state.ball.shotBy = null;
  state.ball.passTarget = null;
  state.charge = null;
  state.phase = PHASE_KICKOFF;
  state.phaseT = 1.0;
  state.kickoffTeam = team;
  state.banner = { text: 'KICKOFF', sub: `${TEAMS[team].name} memulai`, t: 1.0 };
}

function setBanner(state, text, sub, t) {
  state.banner = { text, sub, t };
}

function pushEvent(state, type, team, name, kind) {
  state.events.push({ type, team, name: name || '', kind: kind || '', time: state.time });
}

export function matchMinute(state) {
  return Math.min(90, Math.floor(((MATCH_SECONDS - state.clockLeft) / MATCH_SECONDS) * 90) + 1);
}

function teamPlayers(state, team) {
  return state.players.filter((p) => p.team === team);
}

function nearestOutfielder(state, team, point) {
  let best = null;
  let bestD = Infinity;
  for (const p of teamPlayers(state, team)) {
    if (p.role === 'GK') continue;
    const d = dist(p, point);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function updateControlled(state) {
  for (const team of [TEAM_RED, TEAM_YELLOW]) {
    const owner = state.ball.owner !== null ? state.players[state.ball.owner] : null;
    if (owner && owner.team === team) {
      state.controlled[team] = owner.id;
    } else {
      const near = nearestOutfielder(state, team, state.ball);
      if (near) state.controlled[team] = near.id;
    }
  }
}

function addMomentum(state, team, amount) {
  state.momentum[team] = clamp(state.momentum[team] + amount, 0, 100);
  if (state.momentum[team] >= 100 && state.semangatT[team] <= 0) {
    state.semangatT[team] = TUNING.semangatSeconds;
    state.momentum[team] = 40;
    setBanner(state, 'SEMANGAT!', `${TEAMS[team].name} terbakar semangat`, 1.4);
    pushEvent(state, 'momentum', team);
  }
}

function releaseBall(state, vx, vy, vz, byPlayer) {
  const b = state.ball;
  b.vx = vx;
  b.vy = vy;
  b.vz = vz || 0;
  b.owner = null;
  b.lastTouch = byPlayer.team;
  byPlayer.kickCd = 0.35;
  state.charge = null;
}

function executePass(state, carrier, intent) {
  const mates = teamPlayers(state, carrier.team).filter((p) => p.id !== carrier.id && p.role !== 'GK');
  if (mates.length === 0) return;
  const aimx = intent.dx || carrier.dirx;
  const aimy = intent.dy || carrier.diry;
  let best = mates[0];
  let bestScore = -Infinity;
  for (const m of mates) {
    const dx = m.x - carrier.x;
    const dy = m.y - carrier.y;
    const d = Math.hypot(dx, dy) || 1;
    const align = (dx / d) * aimx + (dy / d) * aimy;
    const forward = TEAMS[carrier.team].attackDir * (dx / d);
    const score = align * 2 + forward * 0.6 - d / 900;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  const through = intent.pass === 2;
  const lead = through ? 0.85 : 0.32;
  const tx = best.x + best.vx * lead + (through ? TEAMS[carrier.team].attackDir * 70 : 0);
  const ty = best.y + best.vy * lead;
  const dx = tx - state.ball.x;
  const dy = ty - state.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = through ? TUNING.throughSpeed : TUNING.passSpeed;
  state.ball.passTarget = best.id;
  releaseBall(state, (dx / d) * speed, (dy / d) * speed, 0, carrier);
  pushEvent(state, through ? 'through' : 'pass', carrier.team, carrier.name);
}

function executeShot(state, carrier, intent) {
  const target = goalMouth(1 - carrier.team);
  const aim = clamp(intent.dy || 0, -1, 1);
  const ty = target.cy + aim * (GOAL.mouth / 2 - 4) + state.rng.range(-10, 10);
  const dx = target.x - state.ball.x;
  const dy = ty - state.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const power = state.charge ? state.charge.value : 0.35;
  const speed = TUNING.shotSpeedMin + power * (TUNING.shotSpeedMax - TUNING.shotSpeedMin);
  const onTarget = ty > target.top && ty < target.bottom;
  state.stats[carrier.team].shots += 1;
  if (onTarget) {
    state.stats[carrier.team].onTarget += 1;
    addMomentum(state, carrier.team, 16);
  }
  state.ball.shotBy = carrier.id;
  state.ball.blockTried = new Set();
  state.ball.passTarget = null;
  releaseBall(state, (dx / d) * speed, (dy / d) * speed, 90 + power * 190, carrier);
  pushEvent(state, 'shot', carrier.team, carrier.name);
}

function executeTackle(state, tackler) {
  if (tackler.tackleCd > 0 || state.ball.owner === null) return;
  const carrier = state.players[state.ball.owner];
  if (carrier.team === tackler.team) return;
  const d = dist(tackler, carrier);
  tackler.tackleCd = 0.9;
  if (d > TUNING.tackleRange + 14) return;
  const roll = state.rng.next();
  if (d <= TUNING.stealRange && roll < 0.72) {
    state.stats[tackler.team].tackles += 1;
    addMomentum(state, tackler.team, 7);
    const dx = tackler.x - carrier.x;
    const dy = tackler.y - carrier.y;
    const len = Math.hypot(dx, dy) || 1;
    state.ball.owner = null;
    state.ball.vx = (dx / len) * 150 + tackler.vx * 0.4;
    state.ball.vy = (dy / len) * 150 + tackler.vy * 0.4;
    state.ball.pickupLock = { playerId: tackler.id, t: 0.14 };
    state.ball.lastTouch = tackler.team;
    state.ball.shotBy = null;
    state.charge = null;
    carrier.stumbleT = 0.35;
    pushEvent(state, 'tackle', tackler.team, tackler.name);
  } else if (roll > 0.86) {
    state.stats[tackler.team].fouls += 1;
    startRestart(state, 'freekick', carrier.team, carrier.x, carrier.y);
    pushEvent(state, 'foul', tackler.team, tackler.name);
  } else {
    tackler.stumbleT = 0.5;
  }
}

function startRestart(state, kind, team, x, y) {
  state.phase = PHASE_RESTART;
  state.phaseT = 0.9;
  state.restart = { kind, team, x: clamp(x, PITCH.x + 14, PITCH.x + PITCH.w - 14), y: clamp(y, PITCH.y + 14, PITCH.y + PITCH.h - 14) };
  state.ball.x = state.restart.x;
  state.ball.y = state.restart.y;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.z = 0;
  state.ball.vz = 0;
  state.ball.owner = null;
  state.ball.shotBy = null;
  state.ball.passTarget = null;
  state.charge = null;
  const labels = { throwin: 'LEMPARAN KE DALAM', corner: 'TENDANGAN SUDUT', goalkick: 'TENDANGAN GAWANG', freekick: 'TENDANGAN BEBAS' };
  setBanner(state, labels[kind] || 'RESTART', TEAMS[team].name, 0.9);
  pushEvent(state, 'restart', team, '', kind);
}

function finishRestart(state) {
  const r = state.restart;
  if (!r) {
    state.phase = PHASE_PLAY;
    return;
  }
  const taker = r.kind === 'goalkick'
    ? teamPlayers(state, r.team).find((p) => p.role === 'GK')
    : nearestOutfielder(state, r.team, r);
  taker.x = r.x - TEAMS[r.team].attackDir * 12;
  taker.y = r.y;
  state.ball.owner = taker.id;
  state.ball.lastTouch = r.team;
  state.restart = null;
  state.phase = PHASE_PLAY;
  if (r.kind === 'corner') {
    const target = goalMouth(1 - r.team);
    const dx = target.x - state.ball.x;
    const dy = target.cy - state.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    state.ball.owner = null;
    state.ball.vx = (dx / d) * 380;
    state.ball.vy = (dy / d) * 380;
    state.ball.vz = 150;
    state.ball.lastTouch = r.team;
  }
}

function onGoal(state, scoringTeam) {
  state.score[scoringTeam] += 1;
  const scorer = state.ball.shotBy !== null ? state.players[state.ball.shotBy] : null;
  const minute = matchMinute(state);
  state.scorers.push({ team: scoringTeam, name: scorer ? scorer.name : 'Gol bunuh diri', minute });
  state.lastScorer = scorer ? scorer.name : '';
  addMomentum(state, scoringTeam, 34);
  state.phase = PHASE_GOAL;
  state.phaseT = 2.4;
  setBanner(state, 'GOAL!', `${TEAMS[scoringTeam].name} ${state.score[0]}–${state.score[1]} · ${state.lastScorer} ${minute}'`, 2.4);
  pushEvent(state, 'goal', scoringTeam, state.lastScorer);
}

function movePlayer(state, p, intent, dt) {
  let dx = intent ? intent.dx || 0 : 0;
  let dy = intent ? intent.dy || 0 : 0;
  const len = Math.hypot(dx, dy);
  if (len > 1) {
    dx /= len;
    dy /= len;
  }
  const isCarrier = state.ball.owner === p.id;
  const muddy = inMud(p.x, p.y);
  const wantSprint = intent && intent.sprint && len > 0.1 && p.stamina > 4;
  let speed = wantSprint ? TUNING.sprintSpeed : TUNING.walkSpeed;
  if (isCarrier) speed *= TUNING.dribbleFactor;
  if (muddy) speed *= TUNING.mudPlayerFactor;
  if (state.semangatT[p.team] > 0) speed *= 1.12;
  if (p.stumbleT > 0) speed *= 0.35;
  p.vx = dx * speed;
  p.vy = dy * speed;
  p.x = clamp(p.x + p.vx * dt, PITCH.x - 8, PITCH.x + PITCH.w + 8);
  p.y = clamp(p.y + p.vy * dt, PITCH.y - 8, PITCH.y + PITCH.h + 8);
  if (len > 0.1) {
    p.dirx = dx;
    p.diry = dy;
  }
  if (wantSprint && len > 0.1) {
    p.stamina = clamp(p.stamina - TUNING.staminaDrain * dt, 0, TUNING.staminaMax);
    if (muddy && isCarrier && state.rng.next() < dt * 1.6) {
      state.stats[p.team].mudSlips += 1;
      p.stumbleT = Math.max(p.stumbleT, 0.3);
      pushEvent(state, 'mud', p.team, p.name);
    }
  } else {
    const regen = state.semangatT[p.team] > 0 ? TUNING.staminaRegen * 2 : TUNING.staminaRegen;
    p.stamina = clamp(p.stamina + regen * dt * (len > 0.1 ? 0.55 : 1), 0, TUNING.staminaMax);
  }
  p.stumbleT = Math.max(0, p.stumbleT - dt);
  p.tackleCd = Math.max(0, p.tackleCd - dt);
  p.kickCd = Math.max(0, p.kickCd - dt);
}

function keeperDive(state, dt) {
  const b = state.ball;
  if (b.shotBy === null || b.owner !== null) return;
  const defending = 1 - state.players[b.shotBy].team;
  const gk = teamPlayers(state, defending).find((p) => p.role === 'GK');
  const mouth = goalMouth(defending);
  const toward = defending === TEAM_RED ? b.vx < 0 : b.vx > 0;
  if (!toward) return;
  // Reaction limit: the keeper only starts the dive once the shot is close,
  // so a well-placed corner from range can beat the dive.
  if (Math.abs(mouth.x - b.x) > 190) return;
  const t = Math.abs((mouth.x - b.x) / (b.vx || 1));
  const crossY = b.y + b.vy * t;
  const diveSpeed = 142;
  const dy = clamp(crossY - gk.y, -diveSpeed * dt, diveSpeed * dt);
  gk.y = clamp(gk.y + dy, mouth.top - 30, mouth.bottom + 30);
  gk.diry = dy > 0 ? 1 : -1;
}

function stepBall(state, dt) {
  const b = state.ball;
  if (b.owner !== null) {
    const carrier = state.players[b.owner];
    b.x = carrier.x + carrier.dirx * (TUNING.playerRadius + TUNING.ballRadius + 2);
    b.y = carrier.y + carrier.diry * (TUNING.playerRadius + TUNING.ballRadius + 2);
    b.vx = carrier.vx;
    b.vy = carrier.vy;
    b.z = 0;
    b.vz = 0;
    state.stats[carrier.team].possession += dt;
    return;
  }
  const friction = inMud(b.x, b.y) ? TUNING.ballFrictionMud : TUNING.ballFrictionGrass;
  const keep = Math.exp(-friction * dt);
  b.vx *= keep;
  b.vy *= keep;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z = Math.max(0, b.z + b.vz * dt);
  b.vz -= 620 * dt;
  if (b.z === 0) b.vz = 0;

  // Goal or out of bounds. A ball whose centre crosses inside the mouth is
  // a goal even if it passes close to a post; posts only bounce balls whose
  // centre is outside the mouth.
  const left = goalMouth(TEAM_RED);
  const right = goalMouth(TEAM_YELLOW);
  if (b.x <= PITCH.x - 4 || b.x >= PITCH.x + PITCH.w + 4) {
    const mouth = b.x <= PITCH.x ? left : right;
    const defending = b.x <= PITCH.x ? TEAM_RED : TEAM_YELLOW;
    if (b.y > mouth.top && b.y < mouth.bottom) {
      onGoal(state, 1 - defending);
      return;
    }
    for (const py of [mouth.top, mouth.bottom]) {
      const d = Math.hypot(b.x - mouth.x, b.y - py);
      if (d < GOAL.post + TUNING.ballRadius + 3 && d > 0) {
        b.vx = -b.vx * 0.55;
        b.x = mouth.x + (defending === TEAM_RED ? 6 : -6);
        pushEvent(state, 'post', 1 - defending);
        return;
      }
    }
    if (b.lastTouch === defending) {
      const cx = defending === TEAM_RED ? PITCH.x + 16 : PITCH.x + PITCH.w - 16;
      const cy = b.y < mouth.cy ? PITCH.y + 16 : PITCH.y + PITCH.h - 16;
      startRestart(state, 'corner', 1 - defending, cx, cy);
    } else {
      const gk = teamPlayers(state, defending).find((p) => p.role === 'GK');
      startRestart(state, 'goalkick', defending, gk.x + TEAMS[defending].attackDir * 30, mouth.cy);
    }
    return;
  }
  if (b.y <= PITCH.y - 4 || b.y >= PITCH.y + PITCH.h + 4) {
    const y = b.y <= PITCH.y ? PITCH.y + 12 : PITCH.y + PITCH.h - 12;
    startRestart(state, 'throwin', 1 - b.lastTouch, b.x, y);
    return;
  }

  // Keeper save and blocks.
  const speed = Math.hypot(b.vx, b.vy);
  if (b.shotBy !== null && speed > 240) {
    const defending = 1 - state.players[b.shotBy].team;
    const gk = teamPlayers(state, defending).find((p) => p.role === 'GK');
    if (dist(b, gk) < TUNING.keeperReach && b.z < 46) {
      state.stats[defending].saves += 1;
      addMomentum(state, defending, 10);
      b.shotBy = null;
      b.lastTouch = defending;
      if (speed < 540) {
        b.owner = gk.id;
        b.vx = 0;
        b.vy = 0;
        b.z = 0;
        pushEvent(state, 'catch', defending, gk.name);
      } else {
        const away = TEAMS[defending].attackDir;
        b.vx = away * state.rng.range(220, 330);
        b.vy = state.rng.range(-260, 260);
        b.vz = 60;
        pushEvent(state, 'save', defending, gk.name);
      }
      return;
    }
    for (const p of teamPlayers(state, defending)) {
      if (p.role === 'GK') continue;
      // One block attempt per defender per shot: the roll happens once when
      // the ball first reaches the defender, not every frame it overlaps.
      if (b.blockTried && b.blockTried.has(p.id)) continue;
      if (dist(b, p) < TUNING.playerRadius + TUNING.ballRadius + 2 && b.z < 24) {
        if (!b.blockTried) b.blockTried = new Set();
        b.blockTried.add(p.id);
        if (state.rng.next() < 0.45) {
          b.vx = -b.vx * 0.35 + state.rng.range(-60, 60);
          b.vy = -b.vy * 0.35 + state.rng.range(-90, 90);
          b.shotBy = null;
          b.lastTouch = defending;
          pushEvent(state, 'block', defending, p.name);
          return;
        }
      }
    }
  }

  // Pick up a loose ball: the nearest player wins it, so a tackler who knocks
  // the ball loose usually keeps it instead of the carrier re-taking it.
  if (speed < 400) {
    let best = null;
    let bestD = Infinity;
    for (const p of state.players) {
      if (p.kickCd > 0.18) continue;
      if (b.pickupLock && b.pickupLock.t > 0 && b.pickupLock.playerId !== p.id) continue;
      const d = dist(b, p);
      if (d < TUNING.playerRadius + TUNING.ballRadius + 3 && d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best) {
      b.owner = best.id;
      b.lastTouch = best.team;
      b.shotBy = null;
      b.passTarget = null;
      b.pickupLock = null;
      if (best.role === 'GK') pushEvent(state, 'catch', best.team, best.name);
      return;
    }
  }
  if (b.pickupLock) {
    b.pickupLock.t -= dt;
    if (b.pickupLock.t <= 0) b.pickupLock = null;
  }
}

export function stepMatch(state, intents, dt) {
  if (state.phase === PHASE_FULLTIME) return state;
  state.time += dt;
  state.clockLeft = Math.max(0, state.clockLeft - dt);
  if (state.banner) {
    state.banner.t -= dt;
    if (state.banner.t <= 0) state.banner = null;
  }
  for (const team of [TEAM_RED, TEAM_YELLOW]) {
    state.momentum[team] = clamp(state.momentum[team] - TUNING.momentumDecay * dt, 0, 100);
    state.semangatT[team] = Math.max(0, state.semangatT[team] - dt);
  }

  if (state.phase === PHASE_KICKOFF || state.phase === PHASE_GOAL || state.phase === PHASE_RESTART) {
    state.phaseT -= dt;
    if (state.phase === PHASE_GOAL && state.phaseT <= 0) {
      placeKickoff(state, 1 - (state.scorers.length ? state.scorers[state.scorers.length - 1].team : TEAM_RED));
    } else if (state.phase === PHASE_KICKOFF && state.phaseT <= 0) {
      state.phase = PHASE_PLAY;
    } else if (state.phase === PHASE_RESTART && state.phaseT <= 0) {
      finishRestart(state);
    }
    if (state.clockLeft <= 0) endMatch(state);
    return state;
  }

  updateControlled(state);

  for (const p of state.players) {
    const intent = intents[p.id] || null;
    movePlayer(state, p, intent, dt);
  }

  const owner = state.ball.owner !== null ? state.players[state.ball.owner] : null;
  if (owner) {
    const intent = intents[owner.id] || {};
    if (intent.pass) {
      executePass(state, owner, intent);
    } else if (intent.shoot === 'hold') {
      if (!state.charge || state.charge.playerId !== owner.id) state.charge = { playerId: owner.id, value: 0 };
      state.charge.value = clamp(state.charge.value + dt / TUNING.chargeSeconds, 0, 1);
    } else if (intent.shoot === 'release') {
      executeShot(state, owner, intent);
    }
  }
  for (const p of state.players) {
    const intent = intents[p.id];
    if (intent && intent.tackle) executeTackle(state, p);
  }

  keeperDive(state, dt);
  stepBall(state, dt);

  if (state.clockLeft <= 0 && state.phase === PHASE_PLAY) endMatch(state);
  return state;
}

function endMatch(state) {
  state.phase = PHASE_FULLTIME;
  state.charge = null;
  const [r, y] = state.score;
  const sub = r === y ? 'Hasil imbang' : `${TEAMS[r > y ? TEAM_RED : TEAM_YELLOW].name} menang`;
  setBanner(state, 'FULL TIME', `${TEAMS[TEAM_RED].name} ${r}–${y} ${TEAMS[TEAM_YELLOW].name} · ${sub}`, 999);
  pushEvent(state, 'fulltime', r === y ? -1 : r > y ? TEAM_RED : TEAM_YELLOW);
}

export function possessionShare(state) {
  const total = state.stats[0].possession + state.stats[1].possession;
  if (total <= 0) return [50, 50];
  const red = Math.round((state.stats[0].possession / total) * 100);
  return [red, 100 - red];
}
