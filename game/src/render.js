// Renderer: draws the dusk village pitch, both teams, the ball and the
// broadcast HUD (scoreboard, clock, momentum, commentary ticker) on canvas.
// Everything is vector drawing from match state — no images, no network.

import { GOAL, MUD, PITCH, TEAMS, TUNING, VIEW, goalMouth, pitchPoint } from './config.js';
import { matchMinute, possessionShare } from './engine.js';

const FONT = '"Arial Black", Arial, sans-serif';
const FONT_BODY = 'Arial, sans-serif';

function hash(n) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

function drawSky(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#241b3a');
  grad.addColorStop(0.35, '#5b2a4a');
  grad.addColorStop(0.62, '#b3543f');
  grad.addColorStop(1, '#2c1e33');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // String lights over the pitch.
  ctx.strokeStyle = 'rgba(255,214,150,0.5)';
  ctx.lineWidth = 1.5;
  for (let row = 0; row < 2; row += 1) {
    const y0 = 34 + row * 26;
    ctx.beginPath();
    ctx.moveTo(30, y0);
    ctx.quadraticCurveTo(VIEW.width / 2, y0 + 26, VIEW.width - 30, y0);
    ctx.stroke();
    for (let i = 0; i <= 24; i += 1) {
      const t = i / 24;
      const x = 30 + t * (VIEW.width - 60);
      const y = y0 + Math.sin(t * Math.PI) * 20;
      ctx.fillStyle = i % 3 === 0 ? '#ffd166' : i % 3 === 1 ? '#ff8fa3' : '#a7e8bd';
      ctx.beginPath();
      ctx.arc(x, y + 4, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Crowd banks with waving flags.
  const excited = state.semangatT[0] > 0 || state.semangatT[1] > 0 || state.phase === 'goal';
  for (const bankY of [86, VIEW.height - 52]) {
    for (let i = 0; i < 90; i += 1) {
      const x = 24 + hash(i * 3 + bankY) * (VIEW.width - 48);
      const y = bankY + hash(i * 7 + bankY) * 16;
      const wave = Math.sin(state.time * (excited ? 9 : 3) + i) * (excited ? 3.4 : 1.2);
      ctx.fillStyle = i % 4 === 0 ? '#d7263d' : i % 4 === 1 ? '#f2c230' : '#e8dcc8';
      ctx.beginPath();
      ctx.arc(x, y + wave * 0.4, 3.4, 0, Math.PI * 2);
      ctx.fill();
      if (i % 9 === 0) {
        ctx.fillStyle = i % 18 === 0 ? '#d7263d' : '#f2c230';
        ctx.fillRect(x + 3, y - 8 + wave, 9, 6);
      }
    }
  }

  // Food-stall silhouettes on both touchlines.
  ctx.fillStyle = 'rgba(20,12,26,0.85)';
  for (const sx of [8, VIEW.width - 66]) {
    for (let s = 0; s < 3; s += 1) {
      const y = 180 + s * 150;
      ctx.fillRect(sx, y, 58, 44);
      ctx.beginPath();
      ctx.moveTo(sx - 4, y);
      ctx.lineTo(sx + 29, y - 18);
      ctx.lineTo(sx + 62, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(sx + 29, y + 16, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(20,12,26,0.85)';
    }
  }
}

function drawPitch(ctx) {
  const stripes = 10;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#3e7d3a' : '#35702f';
    ctx.fillRect(PITCH.x + (PITCH.w / stripes) * i, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  // Worn dirt near the centre and boxes.
  ctx.fillStyle = 'rgba(150,116,72,0.28)';
  ctx.beginPath();
  ctx.ellipse(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 130, 74, 0, 0, Math.PI * 2);
  ctx.fill();

  for (const m of MUD) {
    const c = pitchPoint(m.x, m.y);
    ctx.fillStyle = '#6d4a2f';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, m.rx, m.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a3c25';
    for (let i = 0; i < 14; i += 1) {
      const a = hash(i * 13 + m.x * 100) * Math.PI * 2;
      const r = hash(i * 29 + m.y * 100) * 0.8;
      ctx.beginPath();
      ctx.ellipse(c.x + Math.cos(a) * m.rx * r, c.y + Math.sin(a) * m.ry * r, 9, 4, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,235,200,0.75)';
    ctx.font = `bold 11px ${FONT_BODY}`;
    ctx.textAlign = 'center';
    ctx.fillText('LUMPUR', c.x, c.y + 4);
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();

  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    const cy = PITCH.y + PITCH.h / 2;
    ctx.strokeRect(side === 0 ? gx : gx - 150, cy - 130, 150, 260);
    ctx.strokeRect(side === 0 ? gx : gx - 62, cy - 64, 62, 128);
    ctx.beginPath();
    ctx.arc(gx + dir * 108, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Goal frame and net.
    const mouth = goalMouth(side);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i += 1) {
      const yy = mouth.top + (GOAL.mouth / 4) * i;
      ctx.beginPath();
      ctx.moveTo(gx, yy);
      ctx.lineTo(gx - dir * GOAL.depth, yy);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(gx, mouth.top);
    ctx.lineTo(gx - dir * GOAL.depth, mouth.top);
    ctx.lineTo(gx - dir * GOAL.depth, mouth.bottom);
    ctx.lineTo(gx, mouth.bottom);
    ctx.stroke();
  }
}

function drawPlayer(ctx, state, p) {
  const team = TEAMS[p.team];
  const r = TUNING.playerRadius;
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + r - 2, r, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (state.controlled[p.team] === p.id && p.team === 0 && state.phase === 'play') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 5 + Math.sin(state.time * 6) * 1.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(p.x - 16, p.y + r + 6, 32, 5);
    ctx.fillStyle = p.stamina > 25 ? '#7ee787' : '#ff7b72';
    ctx.fillRect(p.x - 16, p.y + r + 6, 32 * (p.stamina / TUNING.staminaMax), 5);
  }

  ctx.fillStyle = p.role === 'GK' ? team.gkKit : team.kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = team.shorts;
  ctx.beginPath();
  ctx.arc(p.x, p.y + 4, r - 3, 0.25 * Math.PI, 0.75 * Math.PI);
  ctx.fill();
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 2, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.kitDark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + p.dirx * (r + 4), p.y + p.diry * (r + 4));
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 10px ${FONT_BODY}`;
  ctx.textAlign = 'center';
  ctx.fillText(String(p.number), p.x, p.y + r + 12);

  if (state.ball.owner === p.id) {
    ctx.font = `bold 12px ${FONT_BODY}`;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const w = ctx.measureText(p.name).width + 12;
    ctx.fillRect(p.x - w / 2, p.y - r - 24, w, 16);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(p.name, p.x, p.y - r - 12);
  }
}

function drawBall(ctx, state) {
  const b = state.ball;
  const scale = 1 + b.z / 110;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x + b.z * 0.22, b.y + 6, TUNING.ballRadius * scale, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, b.y - b.z * 0.35, TUNING.ballRadius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#222';
  for (let i = 0; i < 3; i += 1) {
    const a = state.time * 2 + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * 3.4 * scale, b.y - b.z * 0.35 + Math.sin(a) * 3.4 * scale, 1.8 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCharge(ctx, state) {
  if (!state.charge) return;
  const carrier = state.players[state.charge.playerId];
  const target = goalMouth(1 - carrier.team);
  const len = 60 + state.charge.value * 130;
  const dx = target.x - carrier.x;
  const dy = target.cy - carrier.y;
  const d = Math.hypot(dx, dy) || 1;
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(carrier.x, carrier.y);
  ctx.lineTo(carrier.x + (dx / d) * len, carrier.y + (dy / d) * len);
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(carrier.x - 26, carrier.y - 58, 52, 9);
  ctx.fillStyle = state.charge.value > 0.8 ? '#ff7b72' : '#ffd166';
  ctx.fillRect(carrier.x - 26, carrier.y - 58, 52 * state.charge.value, 9);
  ctx.fillStyle = '#fff';
  ctx.font = `bold 10px ${FONT_BODY}`;
  ctx.textAlign = 'center';
  ctx.fillText('TEMBAK!', carrier.x, carrier.y - 64);
}

function clockText(state) {
  const s = Math.ceil(state.clockLeft);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function drawHud(ctx, state, ticker) {
  const cx = VIEW.width / 2;
  ctx.fillStyle = 'rgba(12,8,20,0.82)';
  ctx.beginPath();
  ctx.roundRect(cx - 270, 10, 540, 58, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = TEAMS[0].kit;
  ctx.font = `24px ${FONT}`;
  ctx.fillText(TEAMS[0].name, cx - 168, 46);
  ctx.fillStyle = TEAMS[1].kit;
  ctx.fillText(TEAMS[1].name, cx + 168, 46);
  ctx.fillStyle = '#ffffff';
  ctx.font = `30px ${FONT}`;
  ctx.fillText(`${state.score[0]} – ${state.score[1]}`, cx, 48);
  ctx.font = `bold 15px ${FONT_BODY}`;
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(`${clockText(state)} · ${matchMinute(state)}'`, cx, 64);

  for (const team of [0, 1]) {
    const x = team === 0 ? cx - 262 : cx + 152;
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x, 56, 110, 6);
    ctx.fillStyle = state.semangatT[team] > 0 ? '#ffd166' : TEAMS[team].kit;
    ctx.fillRect(x, 56, 110 * (state.momentum[team] / 100), 6);
    if (state.semangatT[team] > 0) {
      ctx.fillStyle = '#ffd166';
      ctx.font = `bold 10px ${FONT_BODY}`;
      ctx.fillText('SEMANGAT!', x + 55, 52);
    }
  }

  ctx.fillStyle = 'rgba(12,8,20,0.8)';
  ctx.fillRect(0, VIEW.height - 34, VIEW.width, 34);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold 16px ${FONT_BODY}`;
  ctx.textAlign = 'center';
  ctx.fillText(ticker || '', cx, VIEW.height - 12);
}

function drawBanner(ctx, state) {
  if (!state.banner || state.phase === 'fulltime') return;
  const cx = VIEW.width / 2;
  const cy = PITCH.y + PITCH.h / 2;
  ctx.fillStyle = 'rgba(10,6,16,0.55)';
  ctx.fillRect(cx - 330, cy - 62, 660, 124);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - 330, cy - 62, 660, 124);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = `52px ${FONT}`;
  ctx.fillText(state.banner.text, cx, cy + 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 19px ${FONT_BODY}`;
  ctx.fillText(state.banner.sub, cx, cy + 38);

  if (state.phase === 'goal') {
    for (let i = 0; i < 60; i += 1) {
      const x = cx - 320 + hash(i * 17) * 640;
      const fall = (hash(i * 31) * 200 + (2.4 - state.phaseT) * 130) % 240;
      ctx.fillStyle = i % 3 === 0 ? '#d7263d' : i % 3 === 1 ? '#f2c230' : '#7ee787';
      ctx.fillRect(x, cy - 110 + fall, 7, 4);
    }
  }
}

function drawFulltime(ctx, state) {
  const cx = VIEW.width / 2;
  const cy = VIEW.height / 2;
  ctx.fillStyle = 'rgba(10,6,16,0.88)';
  ctx.beginPath();
  ctx.roundRect(cx - 330, cy - 190, 660, 380, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = `40px ${FONT}`;
  ctx.fillText('FULL TIME', cx, cy - 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = `34px ${FONT}`;
  ctx.fillText(`${TEAMS[0].name} ${state.score[0]} – ${state.score[1]} ${TEAMS[1].name}`, cx, cy - 82);

  const poss = possessionShare(state);
  const rows = [
    ['Tembakan', state.stats[0].shots, state.stats[1].shots],
    ['Tepat sasaran', state.stats[0].onTarget, state.stats[1].onTarget],
    ['Penguasaan bola', `${poss[0]}%`, `${poss[1]}%`],
    ['Tekel berhasil', state.stats[0].tackles, state.stats[1].tackles],
    ['Penyelamatan kiper', state.stats[0].saves, state.stats[1].saves],
    ['Kepleset di lumpur', state.stats[0].mudSlips, state.stats[1].mudSlips],
  ];
  ctx.font = `bold 17px ${FONT_BODY}`;
  rows.forEach((row, i) => {
    const y = cy - 44 + i * 27;
    ctx.fillStyle = TEAMS[0].kit;
    ctx.fillText(String(row[1]), cx - 190, y);
    ctx.fillStyle = '#e8dcc8';
    ctx.fillText(row[0], cx, y);
    ctx.fillStyle = TEAMS[1].kit;
    ctx.fillText(String(row[2]), cx + 190, y);
  });

  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold 15px ${FONT_BODY}`;
  const scorerText = state.scorers.length
    ? state.scorers.map((s) => `${s.name} ${s.minute}'`).join(' · ')
    : 'Tidak ada gol — derby tanpa pemenang';
  ctx.fillText(scorerText, cx, cy + 132);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 16px ${FONT_BODY}`;
  ctx.fillText('ENTER / KLIK — MAIN LAGI', cx, cy + 162);
}

function drawTitle(ctx, state) {
  const cx = VIEW.width / 2;
  ctx.fillStyle = 'rgba(10,6,16,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = `58px ${FONT}`;
  ctx.fillText('SENJA EMAS CUP', cx, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 21px ${FONT_BODY}`;
  ctx.fillText('Derby Lapangan Kampung · Banteng Muda vs Kancil FC', cx, 228);
  ctx.font = `17px ${FONT_BODY}`;
  ctx.fillStyle = '#e8dcc8';
  const lines = [
    'Pertandingan 2 menit · 5 lawan 5 · lapangan tanah berlumpur',
    'WASD / panah — bergerak · SHIFT — sprint (stamina!)',
    'X — umpan · C — umpan terobosan · Z — tekel',
    'Tahan SPASI / mouse — charge tembakan, lepas untuk menembak',
    'Hindari lumpur, bangun momentum sampai SEMANGAT!',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, 300 + i * 30));
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold 22px ${FONT_BODY}`;
  ctx.fillText('ENTER / KLIK UNTUK KICKOFF', cx, 510);
}

export function drawMatch(ctx, state, opts) {
  const options = opts || {};
  drawSky(ctx, state);
  drawPitch(ctx);
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, state, p);
  drawBall(ctx, state);
  drawCharge(ctx, state);
  drawHud(ctx, state, options.ticker);
  drawBanner(ctx, state);
  if (state.phase === 'fulltime') drawFulltime(ctx, state);
  if (options.title) drawTitle(ctx, state);
}
