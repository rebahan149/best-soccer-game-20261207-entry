// LOWTIDE LEAGUE — render.js
// Draws one frame: the pitch and its crowd, the players and the ball in
// depth order, the effects, the floodlight glow, and then the furniture of
// a broadcast — the scoreboard bar with both crests, the score, the half
// and the clock; the centre banners (KICK OFF, GOAL, HALF TIME, FULL
// TIME); the title card; and the shot-charge meter while the human winds
// one up.

import { BAR, COLOURS, FIELD, MID_X, MID_Y, TEAMS, VIEW } from './config.js';

export class Renderer {
  constructor() {
    this.trail = [];
  }

  draw(ctx, match) {
    ctx.fillStyle = '#141c2e';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const shake = match.effects.offset();
    ctx.save();
    ctx.translate(shake.x, shake.y);

    match.pitch?.draw(ctx, match.time, match.crowdHeat, match.ripples);

    // The ball's trail while it flies: a fading ribbon of ghosts.
    const b = match.ball;
    if (!b.owner && b.speed > 430) {
      this.trail.push({ x: b.x, y: b.y, z: b.z, age: 0 });
    }
    for (const g of this.trail) g.age += 1 / 60;
    this.trail = this.trail.filter((g) => g.age < 0.22);
    for (const g of this.trail) {
      ctx.fillStyle = `rgba(255,255,255,${0.16 * (1 - g.age / 0.22)})`;
      ctx.beginPath();
      ctx.arc(g.x, g.y - g.z * 0.55, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Entities in depth order, far side of the pitch first.
    const drawables = [];
    for (const side of match.teams) {
      for (const p of side) drawables.push({ y: p.y, draw: () => p.draw(ctx, p === match.controlled && !match.demo) });
    }
    drawables.push({ y: b.y + 1, draw: () => b.draw(ctx) });
    drawables.sort((a, c) => a.y - c.y);
    for (const d of drawables) d.draw();

    match.effects.draw(ctx);
    match.pitch?.drawGlow(ctx);
    ctx.restore();

    this.drawBar(ctx, match);
    if (match.humanCharge !== null) this.drawCharge(ctx, match);
    if (match.banner && match.time < match.banner.until) this.drawBanner(ctx, match);
    if (match.phase === 'title') this.drawTitle(ctx, match);
    if (match.paused) this.drawPaused(ctx);
  }

  drawBar(ctx, match) {
    ctx.fillStyle = '#141c2e';
    ctx.fillRect(0, 0, VIEW.width, BAR.height);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, BAR.height - 2, VIEW.width, 2);

    const [home, away] = TEAMS;
    const cy = BAR.height / 2;
    // Crests: a shirt-coloured disc with the short name.
    const crest = (x, team, align) => {
      ctx.fillStyle = team.shirt;
      ctx.beginPath();
      ctx.arc(x, cy, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(team.short, x, cy + 1);
      ctx.fillStyle = COLOURS.paper;
      ctx.font = '600 17px system-ui, sans-serif';
      ctx.textAlign = align;
      ctx.fillText(team.name, align === 'left' ? x + 28 : x - 28, cy + 1);
    };
    crest(44, home, 'left');
    crest(VIEW.width - 44, away, 'right');

    // The score, big in the middle.
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${match.score[0]} — ${match.score[1]}`, MID_X - 52, cy + 1);

    // The clock and the half, right of the score.
    ctx.textAlign = 'left';
    ctx.font = '700 22px ui-monospace, monospace';
    ctx.fillStyle = '#ffd43b';
    ctx.fillText(match.clockText(), MID_X + 26, cy - 8);
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(253,248,236,0.75)';
    const phaseWord = match.phase === 'title' ? 'AT THE HARBOUR' : match.half === 1 ? '1ST HALF' : '2ND HALF';
    ctx.fillText(phaseWord, MID_X + 27, cy + 14);

    // A hint at the far right of the bar is crowded out by the away crest;
    // the controls live on the title card and under the pitch instead.
    ctx.fillStyle = 'rgba(253,248,236,0.55)';
    ctx.font = '500 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WASD / arrows move · Shift sprint · X pass · Z or hold mouse to shoot · C lunge · P pause', MID_X, VIEW.height - 6);
  }

  drawCharge(ctx, match) {
    const p = match.controlled;
    if (!p) return;
    const w = 54;
    const x = p.x - w / 2;
    const y = p.y - 46;
    ctx.fillStyle = 'rgba(20,28,46,0.85)';
    ctx.fillRect(x - 2, y - 2, w + 4, 10);
    const power = match.humanCharge;
    ctx.fillStyle = power < 0.6 ? '#69db7c' : power < 0.85 ? '#ffd43b' : '#ff6b6b';
    ctx.fillRect(x, y, w * power, 6);
  }

  drawBanner(ctx, match) {
    const { title, sub } = match.banner;
    const age = match.banner.until - match.time;
    const alpha = Math.min(1, age / 0.4, 1);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    const y = MID_Y - 40;
    ctx.fillStyle = 'rgba(20,28,46,0.82)';
    const w = Math.max(430, title.length * 44 + 120);
    ctx.fillRect(MID_X - w / 2, y - 52, w, 118);
    ctx.fillStyle = '#ffd43b';
    ctx.fillRect(MID_X - w / 2, y - 52, w, 4);
    ctx.fillRect(MID_X - w / 2, y + 62, w, 4);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, MID_X, y);
    ctx.font = '600 19px system-ui, sans-serif';
    ctx.fillStyle = COLOURS.paper;
    ctx.fillText(sub, MID_X, y + 42);
    ctx.restore();
  }

  drawTitle(ctx, match) {
    ctx.fillStyle = 'rgba(16,22,38,0.55)';
    ctx.fillRect(0, BAR.height, VIEW.width, VIEW.height - BAR.height);
    const cx = MID_X;
    const cy = MID_Y - 30;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd43b';
    ctx.font = '800 64px system-ui, sans-serif';
    ctx.fillText('LOWTIDE LEAGUE', cx, cy - 108);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 21px system-ui, sans-serif';
    ctx.fillText('Harbour arena football · Coral Bay Mariners v Dune Rovers', cx, cy - 62);
    ctx.font = '500 17px system-ui, sans-serif';
    ctx.fillStyle = COLOURS.paper;
    const lines = [
      'Five a side, two halves, walls in play — the ball only stops in a net.',
      'Pass to shape a move: sprinting everywhere just makes tired legs.',
      '',
      'Move WASD / arrows · Sprint Shift · Pass X · Shoot Z (hold) or mouse',
      'Lunge C · Pause P · Mute M',
      '',
      'Press ENTER or click to kick off',
    ];
    lines.forEach((line, i) => ctx.fillText(line, cx, cy + i * 27));
    void match;
  }

  drawPaused(ctx) {
    ctx.fillStyle = 'rgba(16,22,38,0.5)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', MID_X, MID_Y);
  }
}
