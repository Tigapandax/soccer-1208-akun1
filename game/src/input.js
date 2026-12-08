// Human controls for BANTENG: WASD/arrows to move, Shift to sprint, X to
// pass, C for a through ball, hold Space (or mouse) to charge a shot and
// release to fire it at the far corner, Z to tackle. Mouse click passes
// toward the click.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 640, y: 360, down: false },
    passQueued: 0,
    tackleQueued: false,
    shootHeld: false,
    shootReleased: false,
    started: false,
  };

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!input.keys.has(k)) {
      if (k === 'x') input.passQueued = 1;
      if (k === 'c') input.passQueued = 2;
      if (k === 'z') input.tackleQueued = true;
      if (k === ' ') input.shootHeld = true;
      if (k === 'enter') input.started = true;
    }
    input.keys.add(k);
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    input.keys.delete(k);
    if (k === ' ' && input.shootHeld) {
      input.shootHeld = false;
      input.shootReleased = true;
    }
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', () => {
    input.mouse.down = true;
    input.shootHeld = true;
    input.started = true;
  });
  window.addEventListener('mouseup', () => {
    if (input.mouse.down && input.shootHeld) input.shootReleased = true;
    input.mouse.down = false;
    input.shootHeld = false;
  });
  return input;
}

export function humanIntent(state, input) {
  const p = state.players[state.controlled[0]];
  let dx = 0;
  let dy = 0;
  if (input.keys.has('a') || input.keys.has('arrowleft')) dx -= 1;
  if (input.keys.has('d') || input.keys.has('arrowright')) dx += 1;
  if (input.keys.has('w') || input.keys.has('arrowup')) dy -= 1;
  if (input.keys.has('s') || input.keys.has('arrowdown')) dy += 1;
  const intent = {
    dx,
    dy,
    sprint: input.keys.has('shift'),
    pass: 0,
    shoot: null,
    tackle: false,
  };
  if (input.passQueued) {
    intent.pass = input.passQueued;
    input.passQueued = 0;
    if (dx === 0 && dy === 0) {
      intent.dx = input.mouse.x - p.x;
      intent.dy = input.mouse.y - p.y;
    }
  }
  if (input.tackleQueued) {
    intent.tackle = true;
    input.tackleQueued = false;
  }
  if (input.shootReleased) {
    intent.shoot = 'release';
    intent.dy = Math.max(-1, Math.min(1, (input.mouse.y - p.y) / 160)) || dy;
    input.shootReleased = false;
  } else if (input.shootHeld) {
    intent.shoot = 'hold';
  }
  return intent;
}
