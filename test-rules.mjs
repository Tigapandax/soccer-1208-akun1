// Rules tests for the Senja Emas Cup engine. Run: node test-rules.mjs
// Every check drives the real engine and AI — no mocks.

import { PITCH, STEP, TUNING, pitchPoint } from './game/src/config.js';
import { aiIntents } from './game/src/ai.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_KICKOFF, PHASE_PLAY, createMatch, inMud, stepMatch } from './game/src/engine.js';

let passed = 0;
let failed = 0;
function check(name, ok, detail) {
  if (ok) {
    passed += 1;
    console.log(`PASS ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function runAi(state, steps, collect) {
  for (let i = 0; i < steps; i += 1) {
    const intents = { ...aiIntents(state, 0), ...aiIntents(state, 1) };
    stepMatch(state, intents, STEP);
    if (collect) collect(state);
    if (state.phase === PHASE_FULLTIME) break;
  }
  return state;
}

function toPlay(state) {
  runAi(state, 70);
  return state;
}

// 1. A match ends at full time.
{
  const s = runAi(createMatch(7), 8100);
  check('match reaches full time', s.phase === PHASE_FULLTIME && s.clockLeft === 0, `phase=${s.phase} clock=${s.clockLeft}`);
}

// 2. Goals happen for both sides across seeds, at a sane rate.
{
  let red = 0;
  let yellow = 0;
  let maxGoals = 0;
  for (let seed = 1; seed <= 12; seed += 1) {
    const s = runAi(createMatch(seed), 8100);
    red += s.score[0];
    yellow += s.score[1];
    maxGoals = Math.max(maxGoals, s.score[0] + s.score[1]);
  }
  check('both teams score across 12 seeds', red > 0 && yellow > 0, `red=${red} yellow=${yellow}`);
  check('goal rate is sane', maxGoals <= 10 && red + yellow >= 6, `total=${red + yellow} max=${maxGoals}`);
}

// 3. After a goal, kickoff resets with the conceding team in possession.
{
  let sawGoal = false;
  let resetOk = false;
  for (const seed of [5, 15, 13, 1, 9, 12]) {
    const s = createMatch(seed);
    for (let i = 0; i < 8100 && !resetOk; i += 1) {
      const prevPhase = s.phase;
      runAi(s, 1);
      if (s.phase === PHASE_GOAL) sawGoal = true;
      if (sawGoal && prevPhase === PHASE_GOAL && s.phase === PHASE_KICKOFF) {
        const owner = s.players[s.ball.owner];
        const lastScorerTeam = s.scorers[s.scorers.length - 1].team;
        resetOk = owner.team === 1 - lastScorerTeam && Math.abs(s.ball.x - (PITCH.x + PITCH.w / 2)) < 2;
      }
      if (s.phase === PHASE_FULLTIME) break;
    }
    if (resetOk) break;
    sawGoal = false;
  }
  check('kickoff reset after goal', sawGoal && resetOk, `sawGoal=${sawGoal} resetOk=${resetOk}`);
}

// 4. Out-of-bounds restarts of several kinds occur.
{
  const kinds = new Set();
  for (let seed = 1; seed <= 8; seed += 1) {
    const s = createMatch(seed);
    runAi(s, 8100, (st) => {
      for (const e of st.events) if (e.type === 'restart') kinds.add(e.kind);
    });
  }
  check('restarts occur (throw-in/corner/goal kick)', kinds.size >= 2, `kinds=${[...kinds].join(',')}`);
}

// 5. Sprinting drains stamina; standing still restores it.
{
  const s = toPlay(createMatch(3));
  const carrier = s.players.find((p) => p.team === 0 && p.role === 'FW');
  s.ball.owner = carrier.id;
  s.ball.x = carrier.x + 20;
  s.ball.y = carrier.y;
  const before = carrier.stamina;
  for (let i = 0; i < 60; i += 1) stepMatch(s, { [carrier.id]: { dx: 1, dy: 0, sprint: true } }, STEP);
  const drained = carrier.stamina;
  for (let i = 0; i < 120; i += 1) stepMatch(s, { [carrier.id]: { dx: 0, dy: 0 } }, STEP);
  check('stamina drains on sprint and regenerates idle', drained < before - 10 && carrier.stamina > drained + 10, `before=${before.toFixed(1)} drained=${drained.toFixed(1)} after=${carrier.stamina.toFixed(1)}`);
}

// 6. Mud slows the ball far more than grass.
{
  function rollSpeed(x, y) {
    const s = toPlay(createMatch(5));
    s.ball.owner = null;
    s.ball.x = x;
    s.ball.y = y;
    s.ball.vx = 400;
    s.ball.vy = 0;
    s.ball.shotBy = null;
    for (let i = 0; i < 25; i += 1) stepMatch(s, {}, STEP);
    return Math.hypot(s.ball.vx, s.ball.vy);
  }
  const mudC = pitchPoint(0.42, 0.36);
  const grassSpeed = rollSpeed(PITCH.x + 200, PITCH.y + PITCH.h * 0.82);
  const mudSpeed = rollSpeed(mudC.x - 40, mudC.y);
  check('mud kills ball speed vs grass', inMud(mudC.x, mudC.y) && mudSpeed < grassSpeed * 0.55, `grass=${grassSpeed.toFixed(0)} mud=${mudSpeed.toFixed(0)}`);
}

// 7. A charged shot rises and travels faster than a tap.
{
  const s = toPlay(createMatch(9));
  const carrier = s.players.find((p) => p.team === 0 && p.role === 'FW');
  s.ball.owner = carrier.id;
  carrier.x = PITCH.x + PITCH.w * 0.62;
  carrier.y = PITCH.y + PITCH.h / 2;
  for (let i = 0; i < 48; i += 1) stepMatch(s, { [carrier.id]: { dx: 1, dy: 0, shoot: 'hold' } }, STEP);
  const charge = s.charge ? s.charge.value : 0;
  stepMatch(s, { [carrier.id]: { dx: 1, dy: 0.4, shoot: 'release' } }, STEP);
  const speed = Math.hypot(s.ball.vx, s.ball.vy);
  let rose = false;
  for (let i = 0; i < 12; i += 1) {
    stepMatch(s, {}, STEP);
    if (s.ball.z > 4) rose = true;
  }
  check('charged shot: charge builds, ball fast and rises', charge > 0.8 && speed > 700 && rose && s.stats[carrier.team].shots >= 1, `charge=${charge.toFixed(2)} speed=${speed.toFixed(0)} rose=${rose}`);
}

// 8. Late tackles produce fouls and free kicks somewhere across seeds.
{
  let fouls = 0;
  let saves = 0;
  for (let seed = 1; seed <= 16; seed += 1) {
    const s = runAi(createMatch(seed), 8100);
    fouls += s.stats[0].fouls + s.stats[1].fouls;
    saves += s.stats[0].saves + s.stats[1].saves;
  }
  check('fouls happen across seeds', fouls > 0, `fouls=${fouls}`);
  check('keeper saves happen across seeds', saves > 0, `saves=${saves}`);
}

// 9. Determinism: same seed, same match.
{
  const a = runAi(createMatch(11), 8100);
  const b = runAi(createMatch(11), 8100);
  const key = (s) => JSON.stringify({ score: s.score, stats: s.stats, scorers: s.scorers });
  check('same seed replays identically', key(a) === key(b));
}

// 10. No NaN or runaway positions at full time.
{
  const s = runAi(createMatch(13), 8100);
  const finite = s.players.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.stamina));
  const inBounds = s.players.every((p) => p.x > PITCH.x - 40 && p.x < PITCH.x + PITCH.w + 40 && p.y > PITCH.y - 40 && p.y < PITCH.y + PITCH.h + 40);
  check('positions stay finite and in bounds', finite && inBounds);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
