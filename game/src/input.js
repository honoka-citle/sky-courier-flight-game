// Keyboard and mouse, normalised into one pilot-command object the flight
// model reads each frame. Mouse position steers like a gentle yoke; keys
// always win while held.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    mouseX: 0, mouseY: 0, mouseActive: false,
    pressed: new Set(),       // edge-triggered, cleared by the game loop
    anyKey: false,
  };

  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!keys.has(k)) input.pressed.add(k);
    keys.add(k);
    input.anyKey = true;
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * 2 - 1;
    input.mouseY = ((e.clientY - r.top) / r.height) * 2 - 1;
    input.mouseActive = true;
  });
  canvas.addEventListener('pointerdown', () => {
    input.pressed.add('click');
    input.anyKey = true;
  });
  return input;
}

// bank: -1 left .. 1 right; pitch: -1 dive .. 1 climb; throttle keys separate.
export function readCommands(input) {
  const k = input.keys;
  let bank = 0, pitch = 0;
  if (k.has('a') || k.has('arrowleft')) bank -= 1;
  if (k.has('d') || k.has('arrowright')) bank += 1;
  if (k.has('w') || k.has('arrowup')) pitch += 1;
  if (k.has('s') || k.has('arrowdown')) pitch -= 1;
  if (bank === 0 && input.mouseActive && Math.abs(input.mouseX) > 0.12) {
    bank = Math.max(-1, Math.min(1, input.mouseX * 1.4));
  }
  if (pitch === 0 && input.mouseActive && Math.abs(input.mouseY) > 0.14) {
    pitch = Math.max(-1, Math.min(1, -input.mouseY * 1.3));
  }
  return {
    bank, pitch,
    throttleUp: k.has('shift') || k.has('=') || k.has('+'),
    throttleDown: k.has('control') || k.has('-') || k.has('_'),
    boost: k.has(' ') || k.has('spacebar'),
    drop: input.pressed.has('f') || input.pressed.has('click'),
  };
}
