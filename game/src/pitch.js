// LOWTIDE LEAGUE — pitch.js
// Draws everything that does not move with the play: the sunset sky, the
// two harbour stands and their crowd, the advertising boards, the striped
// pitch and its painted lines, and the two goals. The crowd is a field of
// dots built once from a seeded generator; how high they bounce is the
// `heat` the match hands in, which spikes when a goal goes in.

import { BAR, COLOURS, CROWD_COLOURS, FIELD, GOAL, MID_X, MID_Y, SPONSORS, VIEW } from './config.js';

export class Pitch {
  constructor(rand) {
    this.crowd = [];
    // Two stands, top and bottom, each a few rows deep.
    for (const stand of [{ y0: 84, rows: 4 }, { y0: 730, rows: 4 }]) {
      for (let row = 0; row < stand.rows; row++) {
        for (let x = 26; x < VIEW.width - 20; x += 11) {
          this.crowd.push({
            x: x + rand.range(-3, 3),
            y: stand.y0 + row * 13 + rand.range(-2, 2),
            colour: rand.pick(CROWD_COLOURS),
            phase: rand.range(0, Math.PI * 2),
            size: rand.range(2.2, 3.4),
          });
        }
      }
    }
    this.flashSeed = rand;
  }

  draw(ctx, time, heat, ripples) {
    this.drawSky(ctx);
    this.drawStands(ctx, time, heat);
    this.drawGrass(ctx);
    this.drawBoards(ctx);
    this.drawLines(ctx);
    this.drawGoal(ctx, -1, ripples.left);
    this.drawGoal(ctx, 1, ripples.right);
  }

  drawSky(ctx) {
    const g = ctx.createLinearGradient(0, BAR.height, 0, VIEW.height);
    g.addColorStop(0, COLOURS.skyTop);
    g.addColorStop(0.16, COLOURS.skyLow);
    g.addColorStop(0.3, COLOURS.standDark);
    g.addColorStop(1, COLOURS.standDark);
    ctx.fillStyle = g;
    ctx.fillRect(0, BAR.height, VIEW.width, VIEW.height - BAR.height);
  }

  drawStands(ctx, time, heat) {
    for (const stand of [{ y: 78, h: 76 }, { y: 724, h: 70 }]) {
      ctx.fillStyle = COLOURS.standLight;
      ctx.fillRect(14, stand.y, VIEW.width - 28, stand.h);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(14, stand.y, VIEW.width - 28, 5);
    }
    const bounce = 0.7 + heat * 5.5;
    const speed = 2.2 + heat * 7;
    for (const fan of this.crowd) {
      const hop = Math.abs(Math.sin(time * speed + fan.phase)) * bounce;
      ctx.fillStyle = fan.colour;
      ctx.beginPath();
      ctx.arc(fan.x, fan.y - hop, fan.size, 0, Math.PI * 2);
      ctx.fill();
    }
    // Camera flashes while the crowd is hot.
    if (heat > 0.45) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 5; i++) {
        const fx = this.flashSeed.range(30, VIEW.width - 30);
        const fy = this.flashSeed.chance(0.5) ? this.flashSeed.range(84, 148) : this.flashSeed.range(732, 788);
        ctx.beginPath();
        ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawGrass(ctx) {
    // Apron first, then the striped field inside it.
    ctx.fillStyle = COLOURS.grassApron;
    ctx.fillRect(FIELD.x0 - 26, FIELD.y0 - 14, FIELD.x1 - FIELD.x0 + 52, FIELD.y1 - FIELD.y0 + 28);
    const stripes = 14;
    const w = (FIELD.x1 - FIELD.x0) / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? COLOURS.grassA : COLOURS.grassB;
      ctx.fillRect(FIELD.x0 + i * w, FIELD.y0, w + 1, FIELD.y1 - FIELD.y0);
    }
    // A soft worn patch in each goalmouth.
    ctx.fillStyle = 'rgba(120,96,50,0.10)';
    for (const gx of [FIELD.x0, FIELD.x1]) {
      ctx.beginPath();
      ctx.ellipse(gx, MID_Y, 46, GOAL.mouth * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawBoards(ctx) {
    ctx.fillStyle = COLOURS.board;
    ctx.fillRect(FIELD.x0 - 26, FIELD.y0 - 18, FIELD.x1 - FIELD.x0 + 52, 14); // top
    ctx.fillRect(FIELD.x0 - 26, FIELD.y1 + 4, FIELD.x1 - FIELD.x0 + 52, 14); // bottom
    ctx.fillRect(FIELD.x0 - 26, FIELD.y0 - 18, 8, FIELD.y1 - FIELD.y0 + 36); // left
    ctx.fillRect(FIELD.x1 + 18, FIELD.y0 - 18, 8, FIELD.y1 - FIELD.y0 + 36); // right
    ctx.fillStyle = COLOURS.boardEdge;
    ctx.fillRect(FIELD.x0 - 26, FIELD.y0 - 4, FIELD.x1 - FIELD.x0 + 52, 2.5);
    ctx.fillRect(FIELD.x0 - 26, FIELD.y1 + 1.5, FIELD.x1 - FIELD.x0 + 52, 2.5);
    // Sponsor words along the top board, painted small and even.
    ctx.fillStyle = COLOURS.ink;
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const words = SPONSORS.concat(SPONSORS);
    const span = (FIELD.x1 - FIELD.x0) / 6;
    for (let i = 0; i < 6; i++) {
      ctx.fillText(words[i], FIELD.x0 + span * (i + 0.5), FIELD.y0 - 11);
    }
  }

  drawLines(ctx) {
    ctx.strokeStyle = COLOURS.line;
    ctx.fillStyle = COLOURS.line;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(FIELD.x0, FIELD.y0, FIELD.x1 - FIELD.x0, FIELD.y1 - FIELD.y0);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(MID_X, FIELD.y0);
    ctx.lineTo(MID_X, FIELD.y1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(MID_X, MID_Y, 72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(MID_X, MID_Y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Boxes and spots at both ends.
    for (const dir of [-1, 1]) {
      const gx = dir < 0 ? FIELD.x0 : FIELD.x1;
      const inward = -dir; // toward the centre
      ctx.strokeRect(
        Math.min(gx, gx + inward * 158),
        MID_Y - 152,
        158,
        304,
      );
      ctx.strokeRect(
        Math.min(gx, gx + inward * 62),
        MID_Y - 96,
        62,
        192,
      );
      ctx.beginPath();
      ctx.arc(gx + inward * 104, MID_Y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      // The penalty arc, clipped by the box edge in spirit: a short arc.
      ctx.beginPath();
      ctx.arc(gx + inward * 104, MID_Y, 62, dir < 0 ? -0.93 : Math.PI - 0.93, dir < 0 ? 0.93 : Math.PI + 0.93);
      ctx.stroke();
    }
  }

  /** One goal: net box behind the line, mesh, and two white posts. */
  drawGoal(ctx, side, ripple) {
    const gx = side < 0 ? FIELD.x0 : FIELD.x1;
    const back = gx - side * GOAL.depth;
    const top = MID_Y - GOAL.mouth / 2;
    const bottom = MID_Y + GOAL.mouth / 2;
    const sag = (ripple ?? 0) * 7;
    // Net box.
    ctx.fillStyle = 'rgba(240,244,248,0.20)';
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(back - side * sag, top + 6);
    ctx.lineTo(back - side * sag, bottom - 6);
    ctx.lineTo(gx, bottom);
    ctx.closePath();
    ctx.fill();
    // Mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const t = i / 5;
      ctx.beginPath();
      ctx.moveTo(gx + (back - gx) * t, top + 8 * t);
      ctx.lineTo(gx + (back - gx) * t, bottom - 8 * t);
      ctx.stroke();
    }
    for (let i = 1; i < 4; i++) {
      const y = top + (GOAL.mouth * i) / 4;
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.lineTo(back - side * sag, y);
      ctx.stroke();
    }
    // Posts.
    ctx.fillStyle = '#ffffff';
    for (const y of [top, bottom]) {
      ctx.beginPath();
      ctx.arc(gx, y, GOAL.postR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.stroke();
    }
  }

  /** Floodlight glow over the finished scene, drawn last but one. */
  drawGlow(ctx) {
    for (const [x, y] of [[FIELD.x0, FIELD.y0], [FIELD.x1, FIELD.y0], [FIELD.x0, FIELD.y1], [FIELD.x1, FIELD.y1]]) {
      const g = ctx.createRadialGradient(x, y, 10, x, y, 340);
      g.addColorStop(0, COLOURS.flood);
      g.addColorStop(1, 'rgba(255,236,190,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 340, y - 340, 680, 680);
    }
  }
}
