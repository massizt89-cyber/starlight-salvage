// The game state and its rules: the tug, the drifting cargo, the hazards, fuel, hull,
// scoring, contracts and upgrades. The simulation is a fixed-step function of its
// state plus the player's input, driven by one seeded generator, so the same seed and
// the same inputs always play the same game. Rendering and sound read the state and
// the per-step events; they never write back into it.

import {
  ASTEROID,
  CARGO,
  COMBO,
  COMET,
  DOCK,
  FIELD,
  FLARE,
  FUEL,
  HULL_START,
  MINE,
  QUOTA,
  TUG,
  UPGRADES,
} from './config.js';
import { createRandom, pick, range } from './random.js';
import { createTether, fireTether, updateTether } from './tether.js';

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function quotaFor(contract) {
  return QUOTA.first + (contract - 1) * QUOTA.perContract;
}

export function cargoTargetFor(contract) {
  return Math.min(10, 6 + contract);
}

export function asteroidCountFor(contract) {
  return Math.min(ASTEROID.max, ASTEROID.base + ASTEROID.perContract * (contract - 1));
}

export function mineCountFor(contract) {
  if (contract < MINE.firstContract) return 0;
  return Math.min(MINE.max, MINE.perContract * (contract - MINE.firstContract + 1));
}

function rollCargoKind(random) {
  const roll = random();
  if (roll < 0.12) return 'crystal';
  if (roll < 0.45) return 'crate';
  return 'pod';
}

function freeSpot(world, minTug, minDock) {
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const x = range(world.random, 60, FIELD.width - 60);
    const y = range(world.random, 60, FIELD.height - 60);
    if (distance(x, y, world.tug.x, world.tug.y) < minTug) continue;
    if (distance(x, y, DOCK.x, DOCK.y) < minDock) continue;
    return { x, y };
  }
  return { x: FIELD.width / 2, y: FIELD.height / 2 };
}

function makeCargo(world, kind) {
  const spot = freeSpot(world, 200, 130);
  const spec = CARGO[kind];
  const angle = world.random() * Math.PI * 2;
  return {
    id: world.nextId,
    kind,
    x: spot.x,
    y: spot.y,
    vx: Math.cos(angle) * spec.drift,
    vy: Math.sin(angle) * spec.drift,
    radius: spec.radius,
    state: 'free',
    spin: range(world.random, -1.5, 1.5),
    angle: world.random() * Math.PI * 2,
  };
}

function makeAsteroid(world) {
  const spot = freeSpot(world, 240, 150);
  const radius = range(world.random, ASTEROID.minRadius, ASTEROID.maxRadius);
  const speed =
    ASTEROID.speed + ASTEROID.speedPerContract * (world.contract - 1) + range(world.random, 0, ASTEROID.speedJitter);
  const angle = world.random() * Math.PI * 2;
  const verts = [];
  const count = 9;
  for (let i = 0; i < count; i += 1) {
    verts.push(range(world.random, 0.74, 1.16));
  }
  return {
    x: spot.x,
    y: spot.y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius,
    verts,
    spin: range(world.random, -0.9, 0.9),
    angle: world.random() * Math.PI * 2,
  };
}

function makeMine(world) {
  const spot = freeSpot(world, 300, 160);
  const angle = world.random() * Math.PI * 2;
  return {
    x: spot.x,
    y: spot.y,
    vx: Math.cos(angle) * MINE.drift,
    vy: Math.sin(angle) * MINE.drift,
    radius: MINE.radius,
    blink: world.random() * Math.PI * 2,
  };
}

function bounceOffWalls(body, radius) {
  if (body.x < radius) {
    body.x = radius;
    body.vx = Math.abs(body.vx);
  } else if (body.x > FIELD.width - radius) {
    body.x = FIELD.width - radius;
    body.vx = -Math.abs(body.vx);
  }
  if (body.y < radius) {
    body.y = radius;
    body.vy = Math.abs(body.vy);
  } else if (body.y > FIELD.height - radius) {
    body.y = FIELD.height - radius;
    body.vy = -Math.abs(body.vy);
  }
}

function bounceOffDock(body, radius) {
  const d = distance(body.x, body.y, DOCK.x, DOCK.y);
  const min = DOCK.radius + radius;
  if (d >= min || d === 0) return;
  const nx = (body.x - DOCK.x) / d;
  const ny = (body.y - DOCK.y) / d;
  body.x = DOCK.x + nx * min;
  body.y = DOCK.y + ny * min;
  const dot = body.vx * nx + body.vy * ny;
  if (dot < 0) {
    body.vx -= 2 * dot * nx;
    body.vy -= 2 * dot * ny;
  }
}

export function createWorld(seed) {
  const world = {
    seed,
    random: createRandom(seed),
    time: 0,
    contract: 1,
    quota: quotaFor(1),
    delivered: 0,
    score: 0,
    combo: 0,
    comboTimer: 0,
    fuel: FUEL.start,
    fuelWarned: false,
    hull: HULL_START,
    maxHull: HULL_START,
    tug: { x: 170, y: 360, vx: 0, vy: 0, angle: 0, invuln: 0, thrusting: false },
    cargoes: [],
    asteroids: [],
    mines: [],
    flares: [],
    comets: [],
    tether: createTether(),
    upgrades: { hull: 0, tether: 0, thrusters: 0, reel: 0, magnet: 0 },
    upgradeOptions: [],
    over: null,
    upgradePending: false,
    flareTimer: FLARE.interval * 0.6,
    cometTimer: COMET.interval * 0.5,
    mineTimer: MINE.respawn,
    spawnTimer: 0,
    nextId: 1,
    events: [],
    stars: [],
    nebulae: [],
  };
  for (let i = 0; i < 180; i += 1) {
    world.stars.push({
      x: world.random() * FIELD.width,
      y: world.random() * FIELD.height,
      r: range(world.random, 0.6, 2.1),
      phase: world.random() * Math.PI * 2,
      speed: range(world.random, 0.6, 2.2),
    });
  }
  for (let i = 0; i < 5; i += 1) {
    world.nebulae.push({
      x: world.random() * FIELD.width,
      y: world.random() * FIELD.height,
      r: range(world.random, 130, 260),
      color: pick(world.random, ['#1b2a6b', '#0f4c5c', '#3b1d5e']),
    });
  }
  resetField(world);
  return world;
}

/** (Re)build the field for the current contract, keeping score, fuel, hull and upgrades. */
export function resetField(world) {
  world.tug.x = 170;
  world.tug.y = 360;
  world.tug.vx = 0;
  world.tug.vy = 0;
  world.tug.angle = 0;
  world.tug.invuln = 0;
  world.tug.thrusting = false;
  world.cargoes = [];
  world.asteroids = [];
  world.mines = [];
  world.flares = [];
  world.comets = [];
  world.tether = createTether();
  world.delivered = 0;
  world.quota = quotaFor(world.contract);
  world.combo = 0;
  world.comboTimer = 0;
  world.over = null;
  world.upgradePending = false;
  world.upgradeOptions = [];
  world.flareTimer = FLARE.interval * 0.6;
  world.cometTimer = COMET.interval * 0.5;
  world.mineTimer = MINE.respawn;
  world.spawnTimer = 0;
  for (let i = 0; i < cargoTargetFor(world.contract); i += 1) {
    world.cargoes.push(makeCargo(world, rollCargoKind(world.random)));
    world.nextId += 1;
  }
  for (let i = 0; i < asteroidCountFor(world.contract); i += 1) {
    world.asteroids.push(makeAsteroid(world));
  }
  for (let i = 0; i < mineCountFor(world.contract); i += 1) {
    world.mines.push(makeMine(world));
  }
}

export function tetherRange(world) {
  return TUG.tetherRange + world.upgrades.tether * 70;
}

export function reelSpeed(world) {
  return TUG.reelSpeed * Math.pow(1.4, world.upgrades.reel);
}

export function fuelDrainFactor(world) {
  return Math.max(0.5, Math.pow(0.8, world.upgrades.thrusters));
}

/**
 * Throw the tether. With an aim point it flies there; without one it auto-aims at the
 * nearest free cargo in range, or straight ahead when none is close enough.
 */
export function fireTetherFrom(world, aim) {
  if (world.over || world.upgradePending) return false;
  const tug = world.tug;
  let target = aim;
  if (!target) {
    let best = null;
    let bestDist = tetherRange(world);
    for (const cargo of world.cargoes) {
      if (cargo.state !== 'free') continue;
      const d = distance(tug.x, tug.y, cargo.x, cargo.y);
      if (d <= bestDist) {
        bestDist = d;
        best = cargo;
      }
    }
    target = best
      ? { x: best.x, y: best.y }
      : { x: tug.x + Math.cos(tug.angle) * tetherRange(world), y: tug.y + Math.sin(tug.angle) * tetherRange(world) };
  }
  fireTether(world.tether, tug, target.x, target.y, tetherRange(world));
  world.events.push({ type: 'fired', x: tug.x, y: tug.y });
  return true;
}

function rollUpgradeOptions(world) {
  const pool = [...UPGRADES];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(world.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  world.upgradeOptions = pool.slice(0, 3);
}

/** Apply an upgrade pick and start the next contract. */
export function chooseUpgrade(world, index) {
  const option = world.upgradeOptions[index];
  if (!option || !world.upgradePending) return false;
  if (option.id === 'hull') {
    world.upgrades.hull += 1;
    world.maxHull = Math.min(5, world.maxHull + 1);
    world.hull = Math.min(world.maxHull, world.hull + 1);
  } else {
    world.upgrades[option.id] += 1;
  }
  world.contract += 1;
  world.fuel = Math.min(FUEL.max, world.fuel + FUEL.contractBonus);
  resetField(world);
  world.events.push({ type: 'upgraded', id: option.id });
  return true;
}

function damage(world, cause, x, y) {
  world.hull -= 1;
  world.tug.invuln = TUG.invulnerable;
  const away = Math.atan2(world.tug.y - y, world.tug.x - x);
  world.tug.vx += Math.cos(away) * 240;
  world.tug.vy += Math.sin(away) * 240;
  world.events.push({ type: 'hit', x: world.tug.x, y: world.tug.y, cause });
  if (world.hull <= 0) {
    world.hull = 0;
    world.over = 'hull';
    world.events.push({ type: 'over', reason: 'hull', x: world.tug.x, y: world.tug.y });
  }
}

function deliverCarried(world) {
  const carried = world.cargoes.filter((cargo) => cargo.state === 'carried');
  if (carried.length === 0) return;
  for (const cargo of carried) {
    if (world.comboTimer > 0) world.combo += 1;
    else world.combo = 0;
    world.comboTimer = COMBO.window;
    const bonus = Math.min(world.combo * COMBO.step, COMBO.cap);
    const points = CARGO[cargo.kind].points + bonus;
    world.score += points;
    world.delivered += 1;
    const fuelBonus =
      cargo.kind === 'pod' ? FUEL.podBonus : cargo.kind === 'crate' ? FUEL.crateBonus : FUEL.crystalBonus;
    world.fuel = Math.min(FUEL.max, world.fuel + fuelBonus);
    if (world.fuel > FUEL.lowAt + 10) world.fuelWarned = false;
    world.events.push({ type: 'delivered', x: DOCK.x + 60, y: DOCK.y, points, kind: cargo.kind, bonus });
  }
  world.cargoes = world.cargoes.filter((cargo) => cargo.state !== 'carried');
  if (world.delivered >= world.quota) {
    world.upgradePending = true;
    rollUpgradeOptions(world);
    world.events.push({ type: 'upgrade' });
  }
}

function driftEntities(world, dt) {
  for (const cargo of world.cargoes) {
    if (cargo.state !== 'free') continue;
    cargo.x += cargo.vx * dt;
    cargo.y += cargo.vy * dt;
    cargo.angle += cargo.spin * dt;
    bounceOffWalls(cargo, cargo.radius);
    bounceOffDock(cargo, cargo.radius);
  }
  for (const rock of world.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.angle += rock.spin * dt;
    bounceOffWalls(rock, rock.radius);
    bounceOffDock(rock, rock.radius);
  }
  for (const mine of world.mines) {
    mine.blink += dt * 4;
    mine.x += mine.vx * dt;
    mine.y += mine.vy * dt;
    bounceOffWalls(mine, mine.radius);
    bounceOffDock(mine, mine.radius);
  }
  for (let i = world.comets.length - 1; i >= 0; i -= 1) {
    const comet = world.comets[i];
    comet.x += comet.vx * dt;
    comet.y += comet.vy * dt;
    if (comet.x < -40 || comet.x > FIELD.width + 40 || comet.y < -40 || comet.y > FIELD.height + 40) {
      world.comets.splice(i, 1);
    }
  }
}

/**
 * Advance the simulation one fixed step. `input` is { tx, ty, fire, fireAim }.
 * When `active` is false the field only drifts (title, pause and menu screens):
 * no fuel burn, no damage, no spawning, no deliveries.
 */
export function stepWorld(world, dt, input, active) {
  world.events = [];
  world.time += dt;
  const tug = world.tug;

  if (!active) {
    tug.vx *= Math.max(0, 1 - TUG.damping * dt);
    tug.vy *= Math.max(0, 1 - TUG.damping * dt);
    tug.x += tug.vx * dt;
    tug.y += tug.vy * dt;
    bounceOffWalls(tug, TUG.radius);
    driftEntities(world, dt);
    return world.events;
  }

  if (world.over || world.upgradePending) {
    driftEntities(world, dt);
    return world.events;
  }

  // Thrust and drag. Carried cargo weighs the tug down a little.
  const carriedCount = world.cargoes.filter((cargo) => cargo.state === 'carried').length;
  const towing = world.tether.mode === 'attached';
  tug.thrusting = input.tx !== 0 || input.ty !== 0;
  if (tug.thrusting) {
    tug.vx += input.tx * TUG.thrust * dt;
    tug.vy += input.ty * TUG.thrust * dt;
  }
  const drag = Math.exp(-TUG.damping * dt);
  tug.vx *= drag;
  tug.vy *= drag;
  const maxSpeed = TUG.maxSpeed * (1 - 0.12 * carriedCount) * (towing ? 0.92 : 1);
  const speed = Math.hypot(tug.vx, tug.vy);
  if (speed > maxSpeed) {
    tug.vx = (tug.vx / speed) * maxSpeed;
    tug.vy = (tug.vy / speed) * maxSpeed;
  }
  tug.x += tug.vx * dt;
  tug.y += tug.vy * dt;
  if (speed > 24) tug.angle = Math.atan2(tug.vy, tug.vx);
  bounceOffWalls(tug, TUG.radius);
  if (tug.invuln > 0) tug.invuln -= dt;

  // Fuel: a steady burn, more while thrusting. Empty tank strands the tug.
  const burn = (FUEL.drain + (tug.thrusting ? FUEL.thrustDrain : 0)) * fuelDrainFactor(world);
  world.fuel -= burn * dt;
  if (world.fuel <= FUEL.lowAt && !world.fuelWarned) {
    world.fuelWarned = true;
    world.events.push({ type: 'lowFuel' });
  }
  if (world.fuel <= 0) {
    world.fuel = 0;
    world.over = 'fuel';
    world.events.push({ type: 'over', reason: 'fuel', x: tug.x, y: tug.y });
    return world.events;
  }
  if (world.comboTimer > 0) world.comboTimer -= dt;

  // Tether: reel cargo in, and report grabs and loads.
  const tetherResult = updateTether(
    world.tether,
    dt,
    tug,
    world.cargoes,
    {
      reelSpeed: reelSpeed(world),
      attachBonus: world.upgrades.magnet * 14,
      towFactor: (cargo) => CARGO[cargo.kind].tow,
    },
  );
  if (tetherResult.attached) {
    world.events.push({ type: 'attached', x: tetherResult.attached.x, y: tetherResult.attached.y });
  }
  if (tetherResult.loaded) {
    world.events.push({ type: 'loaded', x: tug.x, y: tug.y, kind: tetherResult.loaded.kind });
  }

  // Carried cargo trails behind the tug.
  let slot = 0;
  for (const cargo of world.cargoes) {
    if (cargo.state !== 'carried') continue;
    const behind = tug.angle + Math.PI;
    const dist = 34 + slot * 26;
    const targetX = tug.x + Math.cos(behind) * dist;
    const targetY = tug.y + Math.sin(behind) * dist;
    cargo.x += (targetX - cargo.x) * Math.min(1, 12 * dt);
    cargo.y += (targetY - cargo.y) * Math.min(1, 12 * dt);
    slot += 1;
  }

  // Magnet: nearby free cargo drifts gently toward the tug.
  if (world.upgrades.magnet > 0) {
    for (const cargo of world.cargoes) {
      if (cargo.state !== 'free') continue;
      const d = distance(cargo.x, cargo.y, tug.x, tug.y);
      if (d > 0 && d < 120) {
        cargo.vx += ((tug.x - cargo.x) / d) * 26 * dt;
        cargo.vy += ((tug.y - cargo.y) / d) * 26 * dt;
      }
    }
  }

  driftEntities(world, dt);

  // Keep the field stocked with cargo.
  world.spawnTimer -= dt;
  const loose = world.cargoes.filter((cargo) => cargo.state === 'free' || cargo.state === 'towed').length;
  if (loose < cargoTargetFor(world.contract) && world.spawnTimer <= 0) {
    world.cargoes.push(makeCargo(world, rollCargoKind(world.random)));
    world.nextId += 1;
    world.spawnTimer = 0.5;
  }

  // Mines creep toward the tug when it comes close, and respawn after exploding.
  for (const mine of world.mines) {
    const d = distance(mine.x, mine.y, tug.x, tug.y);
    if (d > 0 && d < MINE.chaseRadius) {
      mine.vx += ((tug.x - mine.x) / d) * MINE.chase * dt;
      mine.vy += ((tug.y - mine.y) / d) * MINE.chase * dt;
      const mineSpeed = Math.hypot(mine.vx, mine.vy);
      if (mineSpeed > 90) {
        mine.vx = (mine.vx / mineSpeed) * 90;
        mine.vy = (mine.vy / mineSpeed) * 90;
      }
    }
  }
  if (world.contract >= MINE.firstContract) {
    world.mineTimer -= dt;
    if (world.mineTimer <= 0) {
      if (world.mines.length < mineCountFor(world.contract)) world.mines.push(makeMine(world));
      world.mineTimer = MINE.respawn;
    }
  }

  // Solar flares: a warning circle, then a burst that hurts inside it.
  if (world.contract >= FLARE.firstContract) {
    world.flareTimer -= dt;
    if (world.flareTimer <= 0) {
      const spot = freeSpot(world, 170, 120);
      world.flares.push({ x: spot.x, y: spot.y, phase: 'warn', timer: FLARE.warn, hitDone: false });
      world.events.push({ type: 'flareWarn', x: spot.x, y: spot.y });
      world.flareTimer = FLARE.interval;
    }
  }
  for (let i = world.flares.length - 1; i >= 0; i -= 1) {
    const flare = world.flares[i];
    flare.timer -= dt;
    if (flare.phase === 'warn' && flare.timer <= 0) {
      flare.phase = 'burst';
      flare.timer = FLARE.burst;
      world.events.push({ type: 'flareBurst', x: flare.x, y: flare.y });
    } else if (flare.phase === 'burst' && flare.timer <= 0) {
      world.flares.splice(i, 1);
    }
  }

  // Comets streak across the field.
  if (world.contract >= COMET.firstContract) {
    world.cometTimer -= dt;
    if (world.cometTimer <= 0) {
      const fromLeft = world.random() < 0.5;
      const y = range(world.random, 80, FIELD.height - 80);
      const targetY = range(world.random, 80, FIELD.height - 80);
      const dx = fromLeft ? FIELD.width + 80 : -FIELD.width - 80;
      const dy = targetY - y;
      const len = Math.hypot(dx, dy) || 1;
      world.comets.push({
        x: fromLeft ? -30 : FIELD.width + 30,
        y,
        vx: (dx / len) * COMET.speed,
        vy: (dy / len) * COMET.speed,
        radius: COMET.radius,
      });
      world.cometTimer = COMET.interval;
    }
  }

  // Collisions with the tug, while it is not invulnerable.
  if (tug.invuln <= 0) {
    for (const rock of world.asteroids) {
      if (distance(tug.x, tug.y, rock.x, rock.y) < TUG.radius + rock.radius - 3) {
        damage(world, 'asteroid', rock.x, rock.y);
        rock.vx = -rock.vx;
        rock.vy = -rock.vy;
        break;
      }
    }
    if (tug.invuln <= 0) {
      for (let i = world.mines.length - 1; i >= 0; i -= 1) {
        const mine = world.mines[i];
        if (distance(tug.x, tug.y, mine.x, mine.y) < TUG.radius + mine.radius) {
          world.mines.splice(i, 1);
          world.events.push({ type: 'mineExploded', x: mine.x, y: mine.y });
          damage(world, 'mine', mine.x, mine.y);
          break;
        }
      }
    }
    if (tug.invuln <= 0) {
      for (let i = world.comets.length - 1; i >= 0; i -= 1) {
        const comet = world.comets[i];
        if (distance(tug.x, tug.y, comet.x, comet.y) < TUG.radius + comet.radius) {
          world.comets.splice(i, 1);
          damage(world, 'comet', comet.x, comet.y);
          break;
        }
      }
    }
    if (tug.invuln <= 0) {
      for (const flare of world.flares) {
        if (flare.phase === 'burst' && !flare.hitDone && distance(tug.x, tug.y, flare.x, flare.y) < FLARE.radius) {
          flare.hitDone = true;
          damage(world, 'flare', flare.x, flare.y);
          break;
        }
      }
    }
  }

  // Deliveries at the dock.
  if (!world.over && carriedCount > 0 && distance(tug.x, tug.y, DOCK.x, DOCK.y) < DOCK.deliverRadius) {
    deliverCarried(world);
  }

  return world.events;
}
