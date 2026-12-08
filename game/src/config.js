// SENJA EMAS CUP — pitch geometry, team sheets and tuning constants.
// One file, one job: every number the engine, the AI and the renderer share.

export const VIEW = { width: 1280, height: 720 };
export const PITCH = { x: 110, y: 116, w: 1060, h: 512 };
export const GOAL = { mouth: 128, depth: 26, post: 3 };
export const STEP = 1 / 60;
export const MATCH_SECONDS = 120;

export const TEAM_RED = 0;
export const TEAM_YELLOW = 1;

export const TEAMS = [
  {
    id: TEAM_RED,
    name: 'BANTENG',
    short: 'BAN',
    kit: '#d7263d',
    kitDark: '#9e1b2e',
    gkKit: '#2e5e4e',
    shorts: '#f4f1de',
    attackDir: 1,
    players: [
      { role: 'GK', name: 'Arga', number: 1, home: [0.045, 0.5] },
      { role: 'DF', name: 'Seno', number: 4, home: [0.2, 0.5] },
      { role: 'MF', name: 'Bimo', number: 8, home: [0.34, 0.28] },
      { role: 'MF', name: 'Dimas', number: 10, home: [0.34, 0.72] },
      { role: 'FW', name: 'Rizki', number: 9, home: [0.46, 0.5] },
    ],
  },
  {
    id: TEAM_YELLOW,
    name: 'KANCIL',
    short: 'KAN',
    kit: '#f2c230',
    kitDark: '#c79a1d',
    gkKit: '#5b3a8e',
    shorts: '#232323',
    attackDir: -1,
    players: [
      { role: 'GK', name: 'Bima', number: 1, home: [0.955, 0.5] },
      { role: 'DF', name: 'Ilham', number: 5, home: [0.8, 0.5] },
      { role: 'MF', name: 'Raka', number: 7, home: [0.66, 0.28] },
      { role: 'MF', name: 'Yoga', number: 11, home: [0.66, 0.72] },
      { role: 'FW', name: 'Fajar', number: 9, home: [0.54, 0.5] },
    ],
  },
];

// Two mud patches on the village pitch: the ball dies in them and sprinters slip.
export const MUD = [
  { x: 0.42, y: 0.36, rx: 74, ry: 34 },
  { x: 0.68, y: 0.68, rx: 84, ry: 38 },
];

export const TUNING = {
  playerRadius: 13,
  ballRadius: 8,
  walkSpeed: 168,
  sprintSpeed: 262,
  dribbleFactor: 0.82,
  mudPlayerFactor: 0.55,
  ballFrictionGrass: 0.62,
  ballFrictionMud: 3.1,
  passSpeed: 430,
  throughSpeed: 520,
  shotSpeedMin: 460,
  shotSpeedMax: 860,
  chargeSeconds: 0.7,
  staminaMax: 100,
  staminaDrain: 24,
  staminaRegen: 13,
  tackleRange: 34,
  stealRange: 26,
  keeperReach: 32,
  momentumDecay: 1.4,
  semangatSeconds: 8,
};

export function pitchPoint(fx, fy) {
  return { x: PITCH.x + fx * PITCH.w, y: PITCH.y + fy * PITCH.h };
}

export function goalMouth(team) {
  const cy = PITCH.y + PITCH.h / 2;
  const x = team === TEAM_RED ? PITCH.x : PITCH.x + PITCH.w;
  return { x, top: cy - GOAL.mouth / 2, bottom: cy + GOAL.mouth / 2, cy };
}
