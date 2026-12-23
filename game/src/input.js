// Input: keyboard (arrows / WASD, Space for items, Shift to drift) and the
// mouse (clickable menu buttons). Keys are read as a live set each frame so
// holding a key steers continuously; clicks are delivered as events.

export const KEY_UP = ['ArrowUp', 'KeyW'];
export const KEY_DOWN = ['ArrowDown', 'KeyS'];
export const KEY_LEFT = ['ArrowLeft', 'KeyA'];
export const KEY_RIGHT = ['ArrowRight', 'KeyD'];

export function createInput(canvas) {
  const keys = new Set();
  // Latched presses: a quick tap lands here on keydown and stays until a
  // consumer reads it, so a press between two frames is never lost.
  const pressed = new Set();
  const clicks = [];

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      keys.add(e.code);
      pressed.add(e.code);
    }
  }
  function onKeyUp(e) {
    keys.delete(e.code);
  }
  function onMouse(e) {
    const rect = canvas.getBoundingClientRect();
    clicks.push({
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    });
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onMouse);

  return {
    keys,
    has(code) { return keys.has(code); },
    anyOf(list) { return list.some((c) => keys.has(c)); },
    /** Pull and clear the click queue (one entry per press). */
    drainClicks() {
      const out = clicks.splice(0, clicks.length);
      return out;
    },
    /** True once when the code was pressed since the last check. */
    pressedOnce(code) {
      if (pressed.has(code)) {
        pressed.delete(code);
        return true;
      }
      return false;
    },
  };
}

/** The player's drive input for this frame, from the live key set. */
export function playerDrive(input) {
  const steer = (input.anyOf(KEY_LEFT) ? -1 : 0) + (input.anyOf(KEY_RIGHT) ? 1 : 0);
  return {
    throttle: input.anyOf(KEY_UP),
    brake: input.anyOf(KEY_DOWN),
    steer,
    drift: input.has('ShiftLeft') || input.has('ShiftRight'),
    useItem: input.pressedOnce('Space'),
  };
}
