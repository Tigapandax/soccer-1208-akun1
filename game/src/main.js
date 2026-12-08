// Boot and game loop. Three modes share one renderer: the title screen with
// an AI demo behind it, the playable match (you lead BANTENG), and frozen
// screenshot scenes selected with ?shot=kickoff|attack|goal|fulltime&seed=15.

import { STEP, TEAM_YELLOW } from './config.js';
import { aiIntents, humanTeamIntents } from './ai.js';
import { PHASE_FULLTIME, createMatch, stepMatch } from './engine.js';
import { createInput, humanIntent } from './input.js';
import { drawMatch } from './render.js';
import { SHOT_TICKERS, buildShotState } from './shots.js';
import { commentaryFor, idleLine } from './commentary.js';
import { playEventSound } from './sound.js';
import { makeRng } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 7);

if (shotName) {
  const state = buildShotState(shotName, seed);
  drawMatch(ctx, state, { ticker: SHOT_TICKERS[shotName] || '' });
} else {
  const input = createInput(canvas);
  const tickerRng = makeRng(seed * 31 + 5);
  let mode = 'title';
  let state = createMatch(seed);
  let ticker = 'Derby senja siap dimulai di lapangan kampung.';
  let tickerT = 0;
  let last = performance.now();
  let acc = 0;

  function consumeEvents() {
    for (const event of state.events) {
      if (event.type === 'pass') continue;
      ticker = commentaryFor(event, tickerRng);
      tickerT = 3.2;
      if (mode === 'play') playEventSound(event.type);
    }
    state.events.length = 0;
  }

  function frame(now) {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= STEP) {
      acc -= STEP;
      tickerT -= STEP;
      if (mode === 'title') {
        const intents = { ...aiIntents(state, 0), ...aiIntents(state, TEAM_YELLOW) };
        stepMatch(state, intents, STEP);
        if (state.phase === PHASE_FULLTIME) state = createMatch(seed + Math.floor(now / 1000) % 97);
        if (input.started) {
          mode = 'play';
          state = createMatch(seed);
          ticker = 'Kamu memimpin BANTENG. Selamat bertanding!';
          tickerT = 3.2;
        }
      } else {
        const intent = humanIntent(state, input);
        const intents = { ...humanTeamIntents(state, intent), ...aiIntents(state, TEAM_YELLOW) };
        stepMatch(state, intents, STEP);
        if (state.phase === PHASE_FULLTIME && input.started) {
          state = createMatch(seed + Math.floor(now / 1000) % 97);
        }
      }
      input.started = false;
      consumeEvents();
      if (tickerT <= 0) {
        ticker = idleLine(tickerRng);
        tickerT = 4.5;
      }
    }
    drawMatch(ctx, state, { ticker, title: mode === 'title' });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
