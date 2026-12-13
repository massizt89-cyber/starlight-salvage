// Particles, floating score text and screen shake: the feedback layer. Everything here
// is cosmetic; the world never reads it back, so it cannot change a game's outcome.

export function createEffects() {
  const sparks = [];
  const texts = [];
  let trauma = 0;

  return {
    burst(x, y, color, count, speed) {
      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const power = speed * (0.3 + Math.random() * 0.7);
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * power,
          vy: Math.sin(angle) * power,
          life: 0.45 + Math.random() * 0.4,
          age: 0,
          size: 2 + Math.random() * 3,
          color,
        });
      }
    },
    thrust(x, y, angle) {
      const spread = 0.5;
      const a = angle + Math.PI + (Math.random() - 0.5) * spread;
      const power = 90 + Math.random() * 70;
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * power,
        vy: Math.sin(a) * power,
        life: 0.25 + Math.random() * 0.2,
        age: 0,
        size: 2 + Math.random() * 2,
        color: Math.random() < 0.5 ? '#ffb347' : '#37d6e0',
      });
    },
    floatText(x, y, text, color) {
      texts.push({ x, y, text, color, age: 0, life: 1.1 });
    },
    shake(amount) {
      trauma = Math.min(1, trauma + amount);
    },
    update(dt) {
      trauma = Math.max(0, trauma - dt * 1.6);
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const p = sparks[i];
        p.age += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 1 - 2.2 * dt;
        p.vy *= 1 - 2.2 * dt;
        if (p.age >= p.life) sparks.splice(i, 1);
      }
      for (let i = texts.length - 1; i >= 0; i -= 1) {
        const t = texts[i];
        t.age += dt;
        t.y -= 34 * dt;
        if (t.age >= t.life) texts.splice(i, 1);
      }
    },
    /** The current shake offset in pixels; zero when frozen for a screenshot. */
    offset(frozen) {
      if (frozen || trauma <= 0) return { x: 0, y: 0 };
      const power = trauma * trauma * 14;
      return {
        x: (Math.random() * 2 - 1) * power,
        y: (Math.random() * 2 - 1) * power,
      };
    },
    draw(ctx, font) {
      for (const p of sparks) {
        const fade = 1 - p.age / p.life;
        ctx.globalAlpha = fade;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 20px ${font}`;
      for (const t of texts) {
        const fade = 1 - t.age / t.life;
        ctx.globalAlpha = fade;
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x, t.y);
      }
      ctx.globalAlpha = 1;
    },
    clear() {
      sparks.length = 0;
      texts.length = 0;
      trauma = 0;
    },
  };
}
