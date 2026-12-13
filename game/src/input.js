// Keyboard and pointer input. Held keys give a thrust direction; one-shot presses
// (confirm, fire, pause, mute, upgrade picks) are queued as bit flags and taken once by
// the loop, so a press between two frames is never lost and never counted twice. The
// pointer position is reported in the game's logical coordinates.

import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_FIRE = 2;
export const ACTION_PAUSE = 4;
export const ACTION_MUTE = 8;
export const ACTION_RESTART = 16;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Enter']);
const FIRE = new Set(['Space']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const PICK = new Map([
  ['Digit1', 0],
  ['Digit2', 1],
  ['Digit3', 2],
]);

export function createInput(canvas) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let actions = 0;
  let pick = -1;
  let fireAim = null;
  let mouse = { x: FIELD.width / 2, y: FIELD.height / 2, seen: false };
  let clickPoint = null;

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * FIELD.width,
      y: ((clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (FIRE.has(event.code)) {
      if (!event.repeat) {
        actions |= ACTION_FIRE;
        fireAim = null;
      }
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (PICK.has(event.code)) {
      if (!event.repeat) pick = PICK.get(event.code);
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    up = false;
    down = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    mouse = { ...toLogical(event.clientX, event.clientY), seen: true };
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toLogical(event.clientX, event.clientY);
    mouse = { ...point, seen: true };
    clickPoint = point;
    actions |= ACTION_CONFIRM | ACTION_FIRE;
    fireAim = point;
  });

  return {
    /** Thrust direction, each component -1, 0 or 1, normalised for diagonals. */
    thrust() {
      const x = (right ? 1 : 0) - (left ? 1 : 0);
      const y = (down ? 1 : 0) - (up ? 1 : 0);
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.SQRT2;
        return { x: x * inv, y: y * inv };
      }
      return { x, y };
    },
    /** The pointer in logical coordinates, and whether it has moved yet. */
    pointer() {
      return mouse;
    },
    /** Where the last fire press aimed: a point for the mouse, null for auto-aim. */
    takeFireAim() {
      const aim = fireAim;
      fireAim = null;
      return aim;
    },
    /** The last click point, once, for menu buttons. */
    takeClick() {
      const point = clickPoint;
      clickPoint = null;
      return point;
    },
    /** The last upgrade pick key (0, 1, 2), or -1. */
    takePick() {
      const taken = pick;
      pick = -1;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
