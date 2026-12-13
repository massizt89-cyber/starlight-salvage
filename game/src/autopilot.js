// The autopilot that stages the screenshot scenes. It plays the real rules forward
// from a fresh world — steering, firing the tether, delivering cargo — so each
// screenshot frame is what a real game looks like. Two skills: a careful pilot that
// survives and delivers, and a reckless one that chases cargo and ignores danger,
// which is how the game-over scene is reached honestly.

import { DOCK, FLARE, TUG } from './config.js';
import { distance, tetherRange } from './world.js';

function steerToward(world, goalX, goalY, arrive) {
  const tug = world.tug;
  const dx = goalX - tug.x;
  const dy = goalY - tug.y;
  const dist = Math.hypot(dx, dy) || 1;
  const want = arrive && dist < 140 ? (dist / 140) * TUG.maxSpeed * 0.6 : TUG.maxSpeed * 0.85;
  const desiredX = (dx / dist) * want;
  const desiredY = (dy / dist) * want;
  let sx = (desiredX - tug.vx) / TUG.maxSpeed;
  let sy = (desiredY - tug.vy) / TUG.maxSpeed;
  const mag = Math.hypot(sx, sy);
  if (mag > 1) {
    sx /= mag;
    sy /= mag;
  }
  return { tx: sx, ty: sy };
}

function avoidance(world) {
  const tug = world.tug;
  let ax = 0;
  let ay = 0;
  const push = (x, y, radius, strength) => {
    const d = distance(tug.x, tug.y, x, y);
    const range = radius + 130;
    if (d > 0 && d < range) {
      const force = ((range - d) / range) * strength;
      ax += ((tug.x - x) / d) * force;
      ay += ((tug.y - y) / d) * force;
    }
  };
  for (const rock of world.asteroids) push(rock.x, rock.y, rock.radius, 1.6);
  for (const mine of world.mines) push(mine.x, mine.y, mine.radius, 2.2);
  for (const comet of world.comets) push(comet.x, comet.y, comet.radius, 2.0);
  for (const flare of world.flares) push(flare.x, flare.y, FLARE.radius, 2.4);
  // Stay off the walls a little.
  if (tug.x < 90) ax += 0.8;
  if (tug.x > 1190) ax -= 0.8;
  if (tug.y < 90) ay += 0.8;
  if (tug.y > 630) ay -= 0.8;
  return { ax, ay };
}

function nearestCargo(world) {
  const tug = world.tug;
  let best = null;
  let bestScore = Infinity;
  for (const cargo of world.cargoes) {
    if (cargo.state !== 'free') continue;
    const d = distance(tug.x, tug.y, cargo.x, cargo.y);
    const score = d - (cargo.kind === 'crystal' ? 60 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = cargo;
    }
  }
  return best;
}

function maybeFire(world) {
  const tug = world.tug;
  if (world.tether.mode !== 'idle') return null;
  const carried = world.cargoes.filter((cargo) => cargo.state === 'carried').length;
  if (carried >= TUG.carryMax) return null;
  const cargo = nearestCargo(world);
  if (!cargo) return null;
  const d = distance(tug.x, tug.y, cargo.x, cargo.y);
  if (d > tetherRange(world) * 0.92) return null;
  // Lead the target a little: the tether takes time to get there.
  const flight = d / TUG.tetherSpeed;
  return { x: cargo.x + cargo.vx * flight, y: cargo.y + cargo.vy * flight };
}

/** The careful pilot: deliver cargo, keep clear of everything dangerous. */
export function carefulPilot(world) {
  const carried = world.cargoes.filter((cargo) => cargo.state === 'carried').length;
  const towing = world.tether.mode === 'attached';
  const goal =
    carried > 0 || towing
      ? { x: DOCK.x + 40, y: DOCK.y }
      : (() => {
          const cargo = nearestCargo(world);
          return cargo ? { x: cargo.x, y: cargo.y } : { x: DOCK.x + 40, y: DOCK.y };
        })();
  const steer = steerToward(world, goal.x, goal.y, true);
  const avoid = avoidance(world);
  let tx = steer.tx + avoid.ax;
  let ty = steer.ty + avoid.ay;
  const mag = Math.hypot(tx, ty);
  if (mag > 1) {
    tx /= mag;
    ty /= mag;
  }
  const aim = maybeFire(world);
  return { tx, ty, fire: aim !== null, fireAim: aim };
}

/** The reckless pilot: chase cargo and dock it at full speed, hazards ignored. */
export function recklessPilot(world) {
  const carried = world.cargoes.filter((cargo) => cargo.state === 'carried').length;
  const towing = world.tether.mode === 'attached';
  const cargo = nearestCargo(world);
  const goal =
    carried > 0 || towing
      ? { x: DOCK.x + 40, y: DOCK.y }
      : cargo
        ? { x: cargo.x, y: cargo.y }
        : { x: 640, y: 360 };
  const steer = steerToward(world, goal.x, goal.y, false);
  const aim = maybeFire(world);
  return { tx: steer.tx, ty: steer.ty, fire: aim !== null, fireAim: aim };
}
