// Boot, the fixed-step loop and the screen state machine. The game runs at a fixed
// 60 steps a second whatever the display's rate; rendering happens once per frame.
// With ?shot= in the URL the game stages one screenshot scene and holds it frozen,
// so a capture is the same frame every time.

import { BEST_KEY, FIELD, STEP } from './config.js';
import { isMuted, sfx, toggleMute, unlockAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_FIRE, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createEffects } from './particles.js';
import { chooseUpgrade, createWorld, fireTetherFrom, stepWorld } from './world.js';
import { drawFrame } from './render.js';
import {
  SCREEN_OVER,
  SCREEN_PAUSE,
  SCREEN_PLAY,
  SCREEN_TITLE,
  SCREEN_UPGRADE,
  drawOver,
  drawPause,
  drawTitle,
  drawUpgrade,
  layoutUpgradeCards,
} from './screens.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const input = createInput(canvas);
const effects = createEffects();

function loadBest() {
  try {
    const value = Number(window.localStorage.getItem(BEST_KEY));
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  } catch {
    return 0;
  }
}

function saveBest(best) {
  try {
    window.localStorage.setItem(BEST_KEY, String(best));
  } catch {
    /* A missing best score must never break the game. */
  }
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function announce(text) {
  if (status) status.textContent = text;
}

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const shotMode = shotName !== null;
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) && seedParam !== 0 ? seedParam : (Date.now() % 2147483647) || 1;

let world = createWorld(seed);
let screen = SCREEN_TITLE;
let best = loadBest();
let frozen = false;

if (shotMode) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  best = staged.best;
  frozen = true;
  announce(`Starlight Salvage screenshot scene: ${shotName}.`);
} else {
  announce('Starlight Salvage. Press Enter or click to launch.');
}

function startRun() {
  const nextSeed = (Date.now() % 2147483647) || 1;
  world = createWorld(nextSeed);
  effects.clear();
  screen = SCREEN_PLAY;
  announce('Flying. Deliver cargo to the dock.');
}

function handleEvents(events) {
  for (const event of events) {
    if (event.type === 'delivered') {
      sfx.deliver();
      effects.burst(event.x, event.y, '#f2c94c', 22, 190);
      effects.floatText(event.x, event.y - 30, `+${event.points}`, '#ffe9b0');
      announce(`Delivered. Score ${world.score}, ${world.delivered} of ${world.quota}.`);
    } else if (event.type === 'hit') {
      sfx.hit();
      effects.shake(0.7);
      effects.burst(event.x, event.y, '#ff7a72', 26, 240);
    } else if (event.type === 'attached') {
      sfx.attach();
    } else if (event.type === 'loaded') {
      sfx.load();
      effects.floatText(world.tug.x, world.tug.y - 34, 'LOADED', '#37d6e0');
    } else if (event.type === 'lowFuel') {
      sfx.lowFuel();
    } else if (event.type === 'flareWarn') {
      sfx.flareWarn();
    } else if (event.type === 'flareBurst') {
      sfx.flareBurst();
      effects.burst(event.x, event.y, '#ff6b35', 18, 160);
    } else if (event.type === 'mineExploded') {
      effects.burst(event.x, event.y, '#e5534b', 30, 260);
      effects.shake(0.5);
    }
  }
}

function pointInRect(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.width && point.y >= rect.y && point.y <= rect.y + rect.height;
}

let last = performance.now();
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;

  if (frozen) {
    drawFrame(ctx, world, {
      screen,
      time: world.time,
      frozen: true,
      mouse: { x: 0, y: 0, seen: false },
      best,
      effects,
    });
    if (screen === SCREEN_TITLE) drawTitle(ctx, best);
    else if (screen === SCREEN_UPGRADE) drawUpgrade(ctx, world);
    else if (screen === SCREEN_OVER) drawOver(ctx, world, best);
    return;
  }

  const actions = input.takeActions();
  const click = input.takeClick();
  const pick = input.takePick();

  if (actions & ACTION_MUTE) {
    toggleMute();
  }

  if (screen === SCREEN_TITLE) {
    if (actions & (ACTION_CONFIRM | ACTION_FIRE)) {
      unlockAudio();
      sfx.click();
      startRun();
    }
  } else if (screen === SCREEN_PLAY) {
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSE;
      announce('Paused.');
    } else {
      if (actions & ACTION_FIRE) {
        const aim = input.takeFireAim();
        if (fireTetherFrom(world, aim)) sfx.fire();
      }
      accumulator += elapsed;
      let steps = 0;
      while (accumulator >= STEP && steps < 4) {
        const thrust = input.thrust();
        const events = stepWorld(world, STEP, { tx: thrust.x, ty: thrust.y }, true);
        handleEvents(events);
        accumulator -= STEP;
        steps += 1;
        if (world.over || world.upgradePending) break;
      }
      if (steps === 4) accumulator = 0;
      if (world.tug.thrusting) {
        const backX = world.tug.x - Math.cos(world.tug.angle) * 18;
        const backY = world.tug.y - Math.sin(world.tug.angle) * 18;
        effects.thrust(backX, backY, world.tug.angle);
        effects.thrust(backX, backY, world.tug.angle);
      }
      if (world.over) {
        screen = SCREEN_OVER;
        if (world.score > best) {
          best = world.score;
          saveBest(best);
        }
        sfx.lose();
        announce(world.over === 'fuel' ? 'Stranded. Game over.' : 'Hull breached. Game over.');
      } else if (world.upgradePending) {
        screen = SCREEN_UPGRADE;
        sfx.win();
        announce(`Contract ${world.contract} complete. Choose an upgrade.`);
      }
    }
  } else if (screen === SCREEN_PAUSE) {
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
      screen = SCREEN_PLAY;
      announce('Flying.');
    }
  } else if (screen === SCREEN_UPGRADE) {
    let chosen = pick;
    if (chosen === -1 && click) {
      const cards = layoutUpgradeCards();
      for (let i = 0; i < cards.length; i += 1) {
        if (pointInRect(click, cards[i])) {
          chosen = i;
          break;
        }
      }
    }
    if (chosen >= 0 && chosen < world.upgradeOptions.length) {
      unlockAudio();
      if (chooseUpgrade(world, chosen)) {
        sfx.upgrade();
        screen = SCREEN_PLAY;
        announce(`Contract ${world.contract}. Deliver ${world.quota} cargo.`);
      }
    }
  } else if (screen === SCREEN_OVER) {
    if (actions & (ACTION_RESTART | ACTION_CONFIRM | ACTION_FIRE)) {
      unlockAudio();
      sfx.click();
      startRun();
    }
  }

  // The field keeps drifting behind the menus; pause holds it still.
  if (screen !== SCREEN_PLAY && screen !== SCREEN_PAUSE) {
    accumulator += elapsed;
    let steps = 0;
    while (accumulator >= STEP && steps < 4) {
      stepWorld(world, STEP, { tx: 0, ty: 0 }, false);
      accumulator -= STEP;
      steps += 1;
    }
    if (steps === 4) accumulator = 0;
  } else if (screen === SCREEN_PAUSE) {
    accumulator = 0;
  }

  effects.update(elapsed);
  drawFrame(ctx, world, {
    screen,
    time: world.time,
    frozen: false,
    mouse: input.pointer(),
    best,
    effects,
  });
  if (screen === SCREEN_TITLE) drawTitle(ctx, best);
  else if (screen === SCREEN_PAUSE) drawPause(ctx);
  else if (screen === SCREEN_UPGRADE) drawUpgrade(ctx, world);
  else if (screen === SCREEN_OVER) drawOver(ctx, world, best);
  void isMuted;
}

requestAnimationFrame(frame);
