// Balance check: 20 AI-vs-AI matches. Run: node test-balance.mjs
// Reports goals, results, shots and possession so tuning problems are visible.

import { STEP } from './game/src/config.js';
import { aiIntents } from './game/src/ai.js';
import { PHASE_FULLTIME, createMatch, possessionShare, stepMatch } from './game/src/engine.js';

function runAi(state, steps) {
  for (let i = 0; i < steps; i += 1) {
    const intents = { ...aiIntents(state, 0), ...aiIntents(state, 1) };
    stepMatch(state, intents, STEP);
    if (state.phase === PHASE_FULLTIME) break;
  }
  return state;
}

let redWins = 0;
let yellowWins = 0;
let draws = 0;
let totalGoals = 0;
let totalShots = 0;
let totalOnTarget = 0;
let bothScored = 0;
let maxGoals = 0;
let possRed = 0;
const seeds = 20;

for (let seed = 1; seed <= seeds; seed += 1) {
  const s = runAi(createMatch(seed), 8100);
  const [r, y] = s.score;
  if (r > y) redWins += 1;
  else if (y > r) yellowWins += 1;
  else draws += 1;
  totalGoals += r + y;
  maxGoals = Math.max(maxGoals, r + y);
  if (r > 0 && y > 0) bothScored += 1;
  totalShots += s.stats[0].shots + s.stats[1].shots;
  totalOnTarget += s.stats[0].onTarget + s.stats[1].onTarget;
  possRed += possessionShare(s)[0];
  console.log(`seed ${seed}: BANTENG ${r}–${y} KANCIL · shots ${s.stats[0].shots + s.stats[1].shots} · poss ${possessionShare(s)[0]}%`);
}

const avgGoals = totalGoals / seeds;
console.log(`\n${seeds} matches: BANTENG ${redWins}W · KANCIL ${yellowWins}W · draws ${draws}`);
console.log(`avg goals/match ${avgGoals.toFixed(2)} · max ${maxGoals} · both scored in ${bothScored}/${seeds}`);
console.log(`avg shots/match ${(totalShots / seeds).toFixed(1)} · on target ${(totalOnTarget / seeds).toFixed(1)} · avg BANTENG possession ${(possRed / seeds).toFixed(0)}%`);

let failed = 0;
function check(name, ok) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  if (!ok) failed += 1;
}
check('average goals between 1 and 7', avgGoals >= 1 && avgGoals <= 7);
check('both teams win sometimes', redWins > 0 && yellowWins > 0);
check('no blowout beyond 10 goals', maxGoals <= 10);
check('shots happen every match on average', totalShots / seeds >= 4);
process.exitCode = failed ? 1 : 0;
