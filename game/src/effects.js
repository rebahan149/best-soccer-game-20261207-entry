// LOWTIDE LEAGUE — effects.js
// The confetti and the noise of the moment: coloured paper over the pitch
// when a goal goes in, sparks off a post, floating words ("GOAL!", "OFF
// THE POST"), and a short screen shake on the biggest events. Everything
// is a particle with a life; nothing here touches the game's rules.

export class Effects {
  constructor(rand) {
    this.rand = rand;
    this.parts = [];
    this.texts = [];
    this.shakeT = 0;
    this.shakeAmp = 0;
  }

  confetti(x, y, colours, n = 110) {
    for (let i = 0; i < n; i++) {
      const a = this.rand.range(0, Math.PI * 2);
      const sp = this.rand.range(60, 430);
      this.parts.push({
        kind: 'paper',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 190,
        rot: this.rand.range(0, 6.28),
        vr: this.rand.range(-9, 9),
        life: this.rand.range(1.1, 2.3),
        age: 0,
        colour: this.rand.pick(colours),
        size: this.rand.range(3, 6.5),
      });
    }
  }

  sparks(x, y, n = 16) {
    for (let i = 0; i < n; i++) {
      const a = this.rand.range(0, Math.PI * 2);
      const sp = this.rand.range(40, 220);
      this.parts.push({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        rot: 0,
        vr: 0,
        life: this.rand.range(0.25, 0.55),
        age: 0,
        colour: '#ffe066',
        size: this.rand.range(1.4, 2.6),
      });
    }
  }

  word(x, y, text, colour = '#ffffff', size = 30) {
    this.texts.push({ x, y, text, colour, size, age: 0, life: 1.5 });
  }

  shake(amp = 7, seconds = 0.35) {
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeT = Math.max(this.shakeT, seconds);
  }

  /** The current shake offset; render translates the world by it. */
  offset() {
    if (this.shakeT <= 0) return { x: 0, y: 0 };
    const m = this.shakeAmp * (this.shakeT / 0.35);
    return { x: this.rand.range(-m, m), y: this.rand.range(-m, m) };
  }

  update(dt) {
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      if (this.shakeT <= 0) this.shakeAmp = 0;
    }
    for (const p of this.parts) {
      p.age += dt;
      p.vy += (p.kind === 'paper' ? 340 : 60) * dt;
      if (p.kind === 'paper') {
        p.vx *= 0.985;
        p.vy = Math.min(p.vy, 130); // paper flutters down, never dives
        p.rot += p.vr * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.parts = this.parts.filter((p) => p.age < p.life);
    for (const t of this.texts) {
      t.age += dt;
      t.y -= 26 * dt;
    }
    this.texts = this.texts.filter((t) => t.age < t.life);
  }

  draw(ctx) {
    for (const p of this.parts) {
      const fade = 1 - p.age / p.life;
      ctx.save();
      ctx.globalAlpha = Math.max(0, fade);
      ctx.translate(p.x, p.y);
      if (p.kind === 'paper') {
        ctx.rotate(p.rot);
        ctx.fillStyle = p.colour;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      } else {
        ctx.fillStyle = p.colour;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of this.texts) {
      const fade = 1 - t.age / t.life;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, fade * 1.6));
      ctx.font = `800 ${t.size}px system-ui, sans-serif`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(23,35,59,0.8)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.colour;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }
  }
}
