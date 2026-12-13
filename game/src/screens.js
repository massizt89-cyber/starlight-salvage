// The menu screens: title, pause, upgrade choice and game over. Each one draws over
// the live field, dims it, and says plainly what to press next. The upgrade cards use
// one shared layout so the click test in main.js and the drawing here always agree.

import { FIELD, FONT, PALETTE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_UPGRADE = 'upgrade';
export const SCREEN_OVER = 'over';

function panel(ctx, x, y, w, h, alpha) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.stroke();
}

function centred(ctx, text, x, y, font, color) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function dim(ctx, alpha) {
  ctx.fillStyle = '#05070f';
  ctx.globalAlpha = alpha;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.globalAlpha = 1;
}

export function drawTitle(ctx, best) {
  dim(ctx, 0.45);
  centred(ctx, 'STARLIGHT SALVAGE', FIELD.width / 2, 218, `800 72px ${FONT}`, PALETTE.text);
  centred(ctx, 'Tether the drifting cargo. Dodge the rocks. Feed the dock.', FIELD.width / 2, 282, `500 24px ${FONT}`, PALETTE.muted);
  panel(ctx, FIELD.width / 2 - 330, 322, 660, 158, 0.92);
  centred(ctx, 'WASD / ARROWS — thrust      MOUSE / SPACE — fire tether', FIELD.width / 2, 356, `600 21px ${FONT}`, PALETTE.text);
  centred(ctx, 'Deliver cargo to the dock to score and refuel.', FIELD.width / 2, 392, `500 20px ${FONT}`, PALETTE.muted);
  centred(ctx, 'P — pause      M — sound on/off', FIELD.width / 2, 428, `500 20px ${FONT}`, PALETTE.muted);
  centred(ctx, 'Finish the quota to pick a salvage upgrade.', FIELD.width / 2, 458, `500 20px ${FONT}`, PALETTE.muted);
  if (best > 0) {
    centred(ctx, `BEST  ${best}`, FIELD.width / 2, 522, `700 26px ${FONT}`, PALETTE.pod);
  }
  centred(ctx, 'Press ENTER or click to launch', FIELD.width / 2, 580, `700 28px ${FONT}`, PALETTE.tugTrim);
}

export function drawPause(ctx) {
  dim(ctx, 0.55);
  centred(ctx, 'PAUSED', FIELD.width / 2, 310, `800 56px ${FONT}`, PALETTE.text);
  centred(ctx, 'Press P or ENTER to keep flying', FIELD.width / 2, 372, `500 24px ${FONT}`, PALETTE.muted);
  centred(ctx, 'M — sound on/off', FIELD.width / 2, 408, `500 20px ${FONT}`, PALETTE.muted);
}

/** The three upgrade cards, laid out once for drawing and click-testing alike. */
export function layoutUpgradeCards() {
  const width = 300;
  const height = 216;
  const gap = 26;
  const total = width * 3 + gap * 2;
  const x0 = (FIELD.width - total) / 2;
  const y = 268;
  return [0, 1, 2].map((i) => ({ x: x0 + i * (width + gap), y, width, height }));
}

export function drawUpgrade(ctx, world) {
  dim(ctx, 0.55);
  centred(ctx, 'CONTRACT COMPLETE!', FIELD.width / 2, 168, `800 52px ${FONT}`, PALETTE.good);
  centred(
    ctx,
    `Contract ${world.contract} done — score ${world.score}. Choose one salvage upgrade:`,
    FIELD.width / 2,
    218,
    `500 24px ${FONT}`,
    PALETTE.text,
  );
  const cards = layoutUpgradeCards();
  world.upgradeOptions.forEach((option, index) => {
    const card = cards[index];
    panel(ctx, card.x, card.y, card.width, card.height, 0.95);
    centred(ctx, `${index + 1}`, card.x + card.width / 2, card.y + 42, `800 30px ${FONT}`, PALETTE.tugTrim);
    centred(ctx, option.name, card.x + card.width / 2, card.y + 88, `700 24px ${FONT}`, PALETTE.text);
    // The description wraps onto two lines at the middle word boundary.
    const words = option.desc.split(' ');
    const half = Math.ceil(words.length / 2);
    centred(ctx, words.slice(0, half).join(' '), card.x + card.width / 2, card.y + 130, `500 19px ${FONT}`, PALETTE.muted);
    centred(ctx, words.slice(half).join(' '), card.x + card.width / 2, card.y + 158, `500 19px ${FONT}`, PALETTE.muted);
    centred(ctx, 'click or press ' + (index + 1), card.x + card.width / 2, card.y + 190, `500 16px ${FONT}`, PALETTE.muted);
  });
  centred(ctx, 'The next contract brings faster rocks and new hazards.', FIELD.width / 2, 540, `500 20px ${FONT}`, PALETTE.muted);
}

export function drawOver(ctx, world, best) {
  dim(ctx, 0.6);
  const title = world.over === 'fuel' ? 'STRANDED IN THE DARK' : 'HULL BREACHED';
  const line =
    world.over === 'fuel'
      ? 'The tank ran dry before the cargo came home.'
      : 'The tug took one hit too many from the debris field.';
  centred(ctx, title, FIELD.width / 2, 258, `800 54px ${FONT}`, PALETTE.bad);
  centred(ctx, line, FIELD.width / 2, 316, `500 23px ${FONT}`, PALETTE.muted);
  panel(ctx, FIELD.width / 2 - 230, 352, 460, 118, 0.92);
  centred(ctx, `SCORE  ${world.score}`, FIELD.width / 2, 392, `800 32px ${FONT}`, PALETTE.text);
  centred(ctx, `BEST  ${best}      CONTRACT  ${world.contract}`, FIELD.width / 2, 436, `600 21px ${FONT}`, PALETTE.muted);
  centred(ctx, 'Press R or click to fly again', FIELD.width / 2, 528, `700 27px ${FONT}`, PALETTE.tugTrim);
}
