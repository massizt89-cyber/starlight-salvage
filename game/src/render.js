// Drawing: the starfield, the dock, every entity, the tether and the HUD. The
// renderer reads the world and never changes it. All art is drawn with canvas paths
// — no image files — in one coherent palette, with large high-contrast text so the
// game still reads when a screenshot is shrunk.

import { CARGO, COMET, DOCK, FIELD, FLARE, FONT, FUEL, PALETTE, TUG } from './config.js';
import { tetherTip } from './tether.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './screens.js';

function drawStars(ctx, world, time) {
  for (const star of world.stars) {
    const twinkle = 0.55 + 0.45 * Math.sin(time * star.speed + star.phase);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = PALETTE.star;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawNebulae(ctx, world) {
  for (const nebula of world.nebulae) {
    const gradient = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
    gradient.addColorStop(0, nebula.color);
    gradient.addColorStop(1, 'rgba(11,16,38,0)');
    ctx.globalAlpha = 0.62;
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(nebula.x, nebula.y, nebula.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawDock(ctx, world, time) {
  const carrying = world.cargoes.some((cargo) => cargo.state === 'carried');
  ctx.save();
  ctx.translate(DOCK.x, DOCK.y);
  // Delivery ring: brighter while the tug carries cargo home.
  ctx.strokeStyle = PALETTE.dock;
  ctx.globalAlpha = carrying ? 0.75 : 0.3;
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, DOCK.deliverRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  // Solar panels.
  ctx.fillStyle = '#233a6e';
  ctx.fillRect(-14, -92, 28, 52);
  ctx.fillRect(-14, 40, 28, 52);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.strokeRect(-14, -92, 28, 52);
  ctx.strokeRect(-14, 40, 28, 52);
  // Station ring and hub.
  ctx.fillStyle = '#2a3560';
  ctx.beginPath();
  ctx.arc(0, 0, DOCK.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.dock;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#1a2342';
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Blinking docking lights.
  const blink = Math.sin(time * 3) > 0;
  ctx.fillStyle = blink ? PALETTE.dockLight : PALETTE.dock;
  for (const angle of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
    ctx.beginPath();
    ctx.arc(Math.cos(angle) * 48, Math.sin(angle) * 48, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.font = `700 17px ${FONT}`;
  ctx.fillStyle = PALETTE.dockLight;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KM CAHAYA', DOCK.x + 6, DOCK.y - DOCK.radius - 44);
  ctx.font = `600 14px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('DOCK', DOCK.x + 6, DOCK.y + DOCK.radius + 44);
}

function drawCargo(ctx, cargo, time) {
  ctx.save();
  ctx.translate(cargo.x, cargo.y);
  ctx.rotate(cargo.angle);
  if (cargo.kind === 'pod') {
    ctx.fillStyle = PALETTE.pod;
    ctx.beginPath();
    ctx.roundRect(-cargo.radius, -cargo.radius * 0.62, cargo.radius * 2, cargo.radius * 1.24, 8);
    ctx.fill();
    ctx.fillStyle = '#8a6a12';
    ctx.fillRect(-4, -cargo.radius * 0.62, 8, cargo.radius * 1.24);
    ctx.strokeStyle = '#8a6a12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-cargo.radius, -cargo.radius * 0.62, cargo.radius * 2, cargo.radius * 1.24, 8);
    ctx.stroke();
  } else if (cargo.kind === 'crate') {
    ctx.fillStyle = PALETTE.crate;
    ctx.fillRect(-cargo.radius, -cargo.radius, cargo.radius * 2, cargo.radius * 2);
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 3;
    ctx.strokeRect(-cargo.radius, -cargo.radius, cargo.radius * 2, cargo.radius * 2);
    ctx.beginPath();
    ctx.moveTo(-cargo.radius, 0);
    ctx.lineTo(cargo.radius, 0);
    ctx.moveTo(0, -cargo.radius);
    ctx.lineTo(0, cargo.radius);
    ctx.stroke();
  } else {
    const glow = 0.7 + 0.3 * Math.sin(time * 4 + cargo.x);
    ctx.globalAlpha = glow;
    ctx.fillStyle = PALETTE.crystal;
    ctx.beginPath();
    ctx.moveTo(0, -cargo.radius - 4);
    ctx.lineTo(cargo.radius, 0);
    ctx.lineTo(0, cargo.radius + 4);
    ctx.lineTo(-cargo.radius, 0);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff0fd';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(5, 0);
    ctx.lineTo(0, 6);
    ctx.lineTo(-5, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawAsteroid(ctx, rock) {
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.angle);
  ctx.beginPath();
  for (let i = 0; i < rock.verts.length; i += 1) {
    const angle = (i / rock.verts.length) * Math.PI * 2;
    const r = rock.radius * rock.verts[i];
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = PALETTE.asteroidDark;
  ctx.fill();
  ctx.strokeStyle = PALETTE.asteroid;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.arc(-rock.radius * 0.3, -rock.radius * 0.2, rock.radius * 0.18, 0, Math.PI * 2);
  ctx.arc(rock.radius * 0.35, rock.radius * 0.3, rock.radius * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMine(ctx, mine) {
  ctx.save();
  ctx.translate(mine.x, mine.y);
  ctx.strokeStyle = PALETTE.asteroid;
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 9, Math.sin(angle) * 9);
    ctx.lineTo(Math.cos(angle) * (mine.radius + 4), Math.sin(angle) * (mine.radius + 4));
    ctx.stroke();
  }
  ctx.fillStyle = '#2b2f3a';
  ctx.beginPath();
  ctx.arc(0, 0, mine.radius - 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.mine;
  ctx.lineWidth = 2;
  ctx.stroke();
  const blink = Math.sin(mine.blink) > 0.2;
  ctx.fillStyle = blink ? '#ff9d97' : PALETTE.mine;
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawComet(ctx, comet) {
  const len = Math.hypot(comet.vx, comet.vy) || 1;
  const tx = comet.x - (comet.vx / len) * 90;
  const ty = comet.y - (comet.vy / len) * 90;
  const gradient = ctx.createLinearGradient(comet.x, comet.y, tx, ty);
  gradient.addColorStop(0, PALETTE.comet);
  gradient.addColorStop(1, 'rgba(155,231,255,0)');
  ctx.strokeStyle = gradient;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(comet.x, comet.y);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(comet.x, comet.y, COMET.radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawFlare(ctx, flare, time) {
  if (flare.phase === 'warn') {
    const pulse = 0.5 + 0.4 * Math.sin(time * 8);
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = PALETTE.flareWarn;
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(flare.x, flare.y, FLARE.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    ctx.font = `800 34px ${FONT}`;
    ctx.fillStyle = PALETTE.flareWarn;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', flare.x, flare.y);
  } else {
    const gradient = ctx.createRadialGradient(flare.x, flare.y, 0, flare.x, flare.y, FLARE.radius);
    gradient.addColorStop(0, '#fff3d6');
    gradient.addColorStop(0.45, PALETTE.flare);
    gradient.addColorStop(1, 'rgba(255,107,53,0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(flare.x, flare.y, FLARE.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTether(ctx, world) {
  const tether = world.tether;
  if (tether.mode === 'idle') return;
  const tip = tetherTip(tether, world.tug);
  const midX = (world.tug.x + tip.x) / 2;
  const midY = (world.tug.y + tip.y) / 2;
  const sag = Math.min(26, Math.hypot(tip.x - world.tug.x, tip.y - world.tug.y) * 0.08);
  ctx.strokeStyle = PALETTE.tugTrim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(world.tug.x, world.tug.y);
  ctx.quadraticCurveTo(midX, midY + sag, tip.x, tip.y);
  ctx.stroke();
  ctx.fillStyle = PALETTE.tugTrim;
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawTug(ctx, world, time) {
  const tug = world.tug;
  // A soft glow so the tug reads at a glance even on a shrunk screenshot.
  const glow = ctx.createRadialGradient(tug.x, tug.y, 0, tug.x, tug.y, 40);
  glow.addColorStop(0, 'rgba(55,214,224,0.22)');
  glow.addColorStop(1, 'rgba(55,214,224,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(tug.x, tug.y, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(tug.x, tug.y);
  ctx.rotate(tug.angle);
  // Drawn a quarter larger than its collision circle: generous to the player, and
  // the ship stays visible when the frame is small.
  ctx.scale(1.25, 1.25);
  if (tug.invuln > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.35;
  // Engine flame, flickering while thrusting.
  if (tug.thrusting) {
    const flicker = 14 + 8 * Math.sin(time * 31);
    ctx.fillStyle = PALETTE.flame;
    ctx.beginPath();
    ctx.moveTo(-14, -6);
    ctx.lineTo(-14 - flicker, 0);
    ctx.lineTo(-14, 6);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a sleek nose, swept fins, a bright cockpit.
  ctx.fillStyle = PALETTE.tug;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-16, -6);
  ctx.lineTo(-16, 6);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.tugTrim;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.tugTrim;
  ctx.fillRect(-14, -3, 10, 6);
  ctx.fillStyle = '#123a4d';
  ctx.beginPath();
  ctx.arc(6, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawHeart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-9, -3, -6, -11, 0, -5);
  ctx.bezierCurveTo(6, -11, 9, -3, 0, 5);
  ctx.closePath();
  ctx.fillStyle = filled ? '#ff6b81' : 'rgba(255,255,255,0.18)';
  ctx.fill();
  ctx.restore();
}

function drawHud(ctx, world, ui) {
  const pad = 18;
  ctx.textBaseline = 'middle';
  // Score, top left.
  ctx.textAlign = 'left';
  ctx.font = `800 26px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`SCORE ${world.score}`, pad, 30);
  ctx.font = `600 17px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`BEST ${ui.best}`, pad, 56);
  if (world.combo > 0 && world.comboTimer > 0) {
    ctx.font = `800 19px ${FONT}`;
    ctx.fillStyle = PALETTE.pod;
    ctx.fillText(`COMBO x${world.combo + 1}`, pad, 82);
  }
  // Contract and quota, top centre.
  ctx.textAlign = 'center';
  ctx.font = `700 21px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`CONTRACT ${world.contract}  •  DELIVERED ${world.delivered}/${world.quota}`, FIELD.width / 2, 30);
  // Hull hearts, top right.
  const heartsX = FIELD.width - pad - world.maxHull * 26;
  for (let i = 0; i < world.maxHull; i += 1) {
    drawHeart(ctx, heartsX + i * 26 + 10, 28, 20, i < world.hull);
  }
  // Fuel bar, under the hearts.
  const barW = 170;
  const barX = FIELD.width - pad - barW;
  const barY = 48;
  const fuelRatio = Math.max(0, world.fuel / FUEL.max);
  const low = world.fuel <= FUEL.lowAt;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, 14, 7);
  ctx.fill();
  ctx.fillStyle = low ? PALETTE.bad : PALETTE.good;
  if (fuelRatio > 0) {
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW * fuelRatio, 14, 7);
    ctx.fill();
  }
  ctx.font = `700 14px ${FONT}`;
  ctx.fillStyle = low ? PALETTE.bad : PALETTE.muted;
  ctx.textAlign = 'right';
  ctx.fillText(low ? 'LOW FUEL' : 'FUEL', barX - 10, barY + 7);
  // Carried cargo, bottom right.
  const carried = world.cargoes.filter((cargo) => cargo.state === 'carried');
  if (carried.length > 0) {
    ctx.textAlign = 'right';
    ctx.font = `700 18px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(
      `CARRYING ${carried.map((cargo) => CARGO[cargo.kind].points).join(' + ')}  →  DOCK`,
      FIELD.width - pad,
      FIELD.height - 24,
    );
  }
  // Controls hint, bottom left.
  ctx.textAlign = 'left';
  ctx.font = `500 15px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('WASD thrust   •   click / SPACE tether   •   P pause   •   M sound', pad, FIELD.height - 24);
}

function drawAim(ctx, world, ui) {
  if (!ui.mouse.seen) return;
  const { x, y } = ui.mouse;
  ctx.strokeStyle = 'rgba(234,246,255,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 17, y);
  ctx.lineTo(x - 6, y);
  ctx.moveTo(x + 6, y);
  ctx.lineTo(x + 17, y);
  ctx.moveTo(x, y - 17);
  ctx.lineTo(x, y - 6);
  ctx.moveTo(x, y + 6);
  ctx.lineTo(x, y + 17);
  ctx.stroke();
}

/** Draw the whole frame: field, entities, effects and HUD. Menu overlays draw after. */
export function drawFrame(ctx, world, ui) {
  ctx.save();
  const shake = ui.effects.offset(ui.frozen);
  ctx.translate(shake.x, shake.y);
  const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  gradient.addColorStop(0, '#0d1330');
  gradient.addColorStop(1, PALETTE.backdrop);
  ctx.fillStyle = gradient;
  ctx.fillRect(-20, -20, FIELD.width + 40, FIELD.height + 40);
  drawNebulae(ctx, world);
  drawStars(ctx, world, ui.time);
  drawDock(ctx, world, ui.time);
  for (const flare of world.flares) drawFlare(ctx, flare, ui.time);
  for (const cargo of world.cargoes) drawCargo(ctx, cargo, ui.time);
  for (const rock of world.asteroids) drawAsteroid(ctx, rock);
  for (const mine of world.mines) drawMine(ctx, mine);
  for (const comet of world.comets) drawComet(ctx, comet);
  drawTether(ctx, world);
  drawTug(ctx, world, ui.time);
  ui.effects.draw(ctx, FONT);
  ctx.restore();
  if (ui.screen !== SCREEN_TITLE) drawHud(ctx, world, ui);
  if (ui.screen === SCREEN_PLAY) drawAim(ctx, world, ui);
}
