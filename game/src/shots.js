// The screenshot scenes behind ?shot=start|play|end|upgrade. Each one plays the real
// rules forward from a fresh world for a fixed stretch, steered by an autopilot, so
// the frame is what a real game looks like and the same seed always gives the same
// frame. The start scene drifts the ambient field under the title; the play scene
// delivers cargo with the careful pilot; the end scene sends the reckless pilot into
// a third-contract debris field until the tug is lost; the upgrade scene plays until
// the first contract is complete and the upgrade choice appears.

import { STEP } from './config.js';
import { carefulPilot, recklessPilot } from './autopilot.js';
import { chooseUpgrade, createWorld, fireTetherFrom, resetField, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_UPGRADE } from './screens.js';

const START_SECONDS = 5;
const PLAY_MIN_SECONDS = 10;
const PLAY_LIMIT_SECONDS = 45;
const END_LIMIT_SECONDS = 600;
const UPGRADE_LIMIT_SECONDS = 300;

function runPilot(world, pilot, seconds, stopWhen) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const input = pilot(world);
    if (input.fire) fireTetherFrom(world, input.fireAim);
    stepWorld(world, STEP, { tx: input.tx, ty: input.ty }, true);
    if (stopWhen && stopWhen(world)) break;
  }
}

/**
 * Stage the named scene and return the screen to draw over it and the best score
 * to show. `world` is reset in place; any unknown name stages the title scene.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    // Play until the frame shows the loop at its best: the tether holding cargo
    // mid-field, with deliveries already on the board. Falls back to the time
    // limit if that exact moment never comes.
    const steps = Math.floor(PLAY_LIMIT_SECONDS / STEP);
    for (let index = 0; index < steps; index += 1) {
      const input = carefulPilot(world);
      if (input.fire) fireTetherFrom(world, input.fireAim);
      stepWorld(world, STEP, { tx: input.tx, ty: input.ty }, true);
      if (world.over !== null || world.upgradePending) break;
      const elapsed = index * STEP;
      if (
        elapsed >= PLAY_MIN_SECONDS &&
        world.tether.mode === 'attached' &&
        world.tug.x > 350 &&
        world.tug.x < 950 &&
        world.delivered >= 2
      ) {
        break;
      }
    }
    const over = world.over !== null;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.score };
  }
  if (name === 'end') {
    world.contract = 3;
    resetField(world);
    // Play until the tug is lost. If the pilot somehow completes a contract on the
    // way, it takes the first upgrade and keeps flying: the scene ends at a real
    // game over, never at a menu.
    const steps = Math.floor(END_LIMIT_SECONDS / STEP);
    for (let index = 0; index < steps; index += 1) {
      const input = recklessPilot(world);
      if (input.fire) fireTetherFrom(world, input.fireAim);
      stepWorld(world, STEP, { tx: input.tx, ty: input.ty }, true);
      if (world.upgradePending) chooseUpgrade(world, 0);
      if (world.over !== null) break;
    }
    return { screen: SCREEN_OVER, best: world.score };
  }
  if (name === 'upgrade') {
    runPilot(world, carefulPilot, UPGRADE_LIMIT_SECONDS, (state) => state.upgradePending || state.over !== null);
    if (world.upgradePending) return { screen: SCREEN_UPGRADE, best: world.score };
    return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY, best: world.score };
  }
  // Start: the ambient field drifts under the title screen.
  for (let index = 0; index < START_SECONDS / STEP; index += 1) {
    stepWorld(world, STEP, { tx: 0, ty: 0 }, false);
  }
  return { screen: SCREEN_TITLE, best: 0 };
}

/** Build a fresh world for a shot: exported so the capture check can stage offline. */
export function worldForShot(seed) {
  return createWorld(seed);
}
