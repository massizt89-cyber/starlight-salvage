// The salvage tether: a thrown line that grabs cargo and reels it to the tug. The
// tether is a small state machine — idle, flying out, attached to cargo, or returning
// empty — and the world owns its state; this module only moves it and reports what
// happened, so the rules stay testable without the renderer.

import { TUG } from './config.js';

export function createTether() {
  return { mode: 'idle', tipX: 0, tipY: 0, aimX: 0, aimY: 0, target: null };
}

function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

/**
 * Throw the tether from the tug toward (aimX, aimY), clamped to `range`. A tether
 * already holding cargo lets it go first: the cargo keeps drifting where it was.
 */
export function fireTether(tether, tug, aimX, aimY, range) {
  if (tether.target && tether.target.state === 'towed') {
    tether.target.state = 'free';
    tether.target.vx = (tether.target.x - tug.x) * 0.6;
    tether.target.vy = (tether.target.y - tug.y) * 0.6;
  }
  const dx = aimX - tug.x;
  const dy = aimY - tug.y;
  const len = Math.hypot(dx, dy) || 1;
  const reach = Math.min(range, len);
  tether.mode = 'flying';
  tether.tipX = tug.x;
  tether.tipY = tug.y;
  tether.aimX = tug.x + (dx / len) * reach;
  tether.aimY = tug.y + (dy / len) * reach;
  tether.target = null;
}

/**
 * Move the tether one step. Returns { attached, loaded }: the cargo just grabbed, and
 * the cargo just reeled all the way to the tug (both null when nothing happened).
 */
export function updateTether(tether, dt, tug, cargoes, options) {
  const result = { attached: null, loaded: null };
  if (tether.mode === 'idle') return result;

  if (tether.mode === 'flying') {
    const dx = tether.aimX - tether.tipX;
    const dy = tether.aimY - tether.tipY;
    const left = Math.hypot(dx, dy);
    const step = TUG.tetherSpeed * dt;
    if (left <= step) {
      tether.tipX = tether.aimX;
      tether.tipY = tether.aimY;
      tether.mode = 'returning';
    } else {
      tether.tipX += (dx / left) * step;
      tether.tipY += (dy / left) * step;
    }
    for (const cargo of cargoes) {
      if (cargo.state !== 'free') continue;
      const grab = cargo.radius + 8 + options.attachBonus;
      if (distance(tether.tipX, tether.tipY, cargo.x, cargo.y) <= grab) {
        cargo.state = 'towed';
        tether.target = cargo;
        tether.mode = 'attached';
        result.attached = cargo;
        break;
      }
    }
    return result;
  }

  if (tether.mode === 'returning') {
    const dx = tug.x - tether.tipX;
    const dy = tug.y - tether.tipY;
    const left = Math.hypot(dx, dy);
    const step = TUG.tetherSpeed * 1.4 * dt;
    if (left <= step) {
      tether.mode = 'idle';
    } else {
      tether.tipX += (dx / left) * step;
      tether.tipY += (dy / left) * step;
    }
    return result;
  }

  // Attached: reel the cargo toward the tug along the line.
  const cargo = tether.target;
  if (!cargo || cargo.state !== 'towed') {
    tether.mode = 'idle';
    tether.target = null;
    return result;
  }
  const dx = tug.x - cargo.x;
  const dy = tug.y - cargo.y;
  const dist = Math.hypot(dx, dy) || 1;
  const reel = options.reelSpeed * options.towFactor(cargo);
  const step = reel * dt;
  if (dist <= TUG.radius + cargo.radius + 4 || dist <= step) {
    cargo.state = 'carried';
    cargo.x = tug.x;
    cargo.y = tug.y + TUG.radius + cargo.radius;
    tether.mode = 'idle';
    tether.target = null;
    result.loaded = cargo;
    return result;
  }
  cargo.x += (dx / dist) * step;
  cargo.y += (dy / dist) * step;
  cargo.vx = 0;
  cargo.vy = 0;
  tether.tipX = cargo.x;
  tether.tipY = cargo.y;
  return result;
}

/** The point the tether line is drawn to (the tip, or the held cargo). */
export function tetherTip(tether, tug) {
  if (tether.mode === 'attached' && tether.target) {
    return { x: tether.target.x, y: tether.target.y };
  }
  if (tether.mode === 'idle') return { x: tug.x, y: tug.y };
  return { x: tether.tipX, y: tether.tipY };
}
