// Keyboard, mouse and touch, folded into one small input shape the world
// reads each step: held (charge / reel), pressed (the edge: cast, jig, strike),
// depthDir (sink or lift the bait) and lean (work the rod against the fish).
// Discrete commands (panels, spots, bait, pause) go through a callback.

export function createInput(canvas, onCommand) {
  const keys = new Set();
  let pointerHeld = false;
  let pressedEdge = false;
  let aimX = null;

  const ACTION_KEYS = ['Space', 'Enter', 'KeyJ'];
  const COMMANDS = {
    KeyP: 'pause', KeyM: 'mute', KeyL: 'log', Tab: 'log', KeyB: 'shop',
    KeyQ: 'bait-prev', KeyE: 'bait-next', KeyR: 'restart', Escape: 'close',
    Digit1: 'spot-pier', Digit2: 'spot-kelp', Digit3: 'spot-channel',
  };

  addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (ACTION_KEYS.includes(event.code) || event.code === 'Tab' || event.code.startsWith('Arrow')) {
      event.preventDefault();
    }
    keys.add(event.code);
    if (ACTION_KEYS.includes(event.code)) pressedEdge = true;
    const command = COMMANDS[event.code];
    if (command) onCommand(command);
  });
  addEventListener('keyup', (event) => keys.delete(event.code));
  addEventListener('blur', () => { keys.clear(); pointerHeld = false; });

  function pointerPos(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width * 1280,
      y: (event.clientY - rect.top) / rect.height * 720,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    const pos = pointerPos(event);
    aimX = pos.x;
    // Clicks on panel buttons are handled by main through onCommand('click').
    if (onCommand('click', pos)) return;
    pointerHeld = true;
    pressedEdge = true;
  });
  canvas.addEventListener('pointermove', (event) => { aimX = pointerPos(event).x; });
  const release = () => { pointerHeld = false; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  return {
    /** Read and clear the per-step input. */
    read() {
      const held = pointerHeld || ACTION_KEYS.some((k) => keys.has(k));
      const input = {
        held,
        pressed: pressedEdge,
        depthDir: (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0)
          - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0),
        lean: (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0)
          - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0),
        reelIn: keys.has('KeyX'),
        aimX,
      };
      pressedEdge = false;
      return input;
    },
  };
}
