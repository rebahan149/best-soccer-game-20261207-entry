// LOWTIDE LEAGUE — ball.js
// The ball: position, velocity, spin, and a height (z) so charged shots
// rise off the turf and fall again. It rolls with friction, bounces off
// the arena boards and the two posts, and reports the one event the match
// cares about most — crossing a goal line inside the mouth, low enough
// under the bar. A ball flying at the mouth over bar height hits an
// invisible crossbar line and drops, which keeps "over the bar" honest.

import { BALL_R, FIELD, GOAL, MID_Y, SPEED } from './config.js';

export class Ball {
  constructor() {
    this.reset(0);
  }

  reset(dir) {
    this.x = (FIELD.x0 + FIELD.x1) / 2;
    this.y = MID_Y;
    this.vx = 0;
    this.vy = 0;
    this.z = 0;
    this.vz = 0;
    this.spin = 0;
    this.angle = 0;
    this.owner = null; // the player dribbling it, or null when loose
    this.lastTouch = -1; // team index that struck it last
    this.kickCooldown = 0; // brief window after a kick when it cannot be re-won
    void dir;
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  /** Strike the ball: direction, pace, and lift (0 = along the ground). */
  kick(dx, dy, pace, lift, team) {
    const len = Math.hypot(dx, dy) || 1;
    this.vx = (dx / len) * pace;
    this.vy = (dy / len) * pace;
    this.vz = lift * 260;
    this.spin = (dx * dy >= 0 ? 1 : -1) * pace * 0.004;
    this.owner = null;
    this.lastTouch = team;
    this.kickCooldown = 0.22;
  }

  /**
   * Step the ball. Returns an event string for the match: 'goal-left',
   * 'goal-right', 'post', 'board', 'bar', or null. The left goal is the
   * one on FIELD.x0; a goal there is scored by the side attacking left.
   */
  step(dt, onEvent) {
    if (this.kickCooldown > 0) this.kickCooldown -= dt;
    if (this.owner) {
      // Dribbled: the ball rides just ahead of its owner's feet (the owner
      // sets its place in players/match code before this runs).
      this.vx = 0;
      this.vy = 0;
      return null;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const keep = Math.pow(SPEED.ballFriction, dt);
    this.vx *= keep;
    this.vy *= keep;
    if (this.speed < 4) {
      this.vx = 0;
      this.vy = 0;
    }
    this.angle += (this.vx * 0.02 + this.spin) * dt * 8;

    // Height: gravity pulls a lifted ball back to the turf.
    if (this.z > 0 || this.vz > 0) {
      this.vz -= 900 * dt;
      this.z += this.vz * dt;
      if (this.z <= 0) {
        this.z = 0;
        this.vz = this.vz < -140 ? -this.vz * 0.35 : 0; // a small bounce
      }
    }

    const top = MID_Y - GOAL.mouth / 2;
    const bottom = MID_Y + GOAL.mouth / 2;

    // Posts: solid circles at the four mouth corners (two per goal).
    for (const gx of [FIELD.x0, FIELD.x1]) {
      for (const gy of [top, bottom]) {
        const dx = this.x - gx;
        const dy = this.y - gy;
        const d = Math.hypot(dx, dy);
        const min = GOAL.postR + BALL_R - 1;
        if (d > 0.001 && d < min) {
          const nx = dx / d;
          const ny = dy / d;
          this.x = gx + nx * min;
          this.y = gy + ny * min;
          const dot = this.vx * nx + this.vy * ny;
          if (dot < 0) {
            this.vx -= 1.7 * dot * nx;
            this.vy -= 1.7 * dot * ny;
            onEvent?.('post');
          }
        }
      }
    }

    // Goal lines.
    for (const side of [-1, 1]) {
      const gx = side < 0 ? FIELD.x0 : FIELD.x1;
      const crossed = side < 0 ? this.x - BALL_R < gx : this.x + BALL_R > gx;
      if (!crossed) continue;
      const inMouth = this.y > top && this.y < bottom;
      if (inMouth && this.z <= GOAL.barHeight) {
        // Let it travel into the net a little, then the match takes over.
        if (Math.abs(this.x - gx) > GOAL.depth - 6) {
          this.x = gx + side * (GOAL.depth - 6);
          this.vx = 0;
          this.vy = 0;
          return side < 0 ? 'goal-left' : 'goal-right';
        }
        return null; // inside the mouth, on its way in
      }
      if (inMouth && this.z > GOAL.barHeight) {
        // Over the bar: it strikes the line's height and drops dead.
        this.x = gx - side * BALL_R;
        this.vx *= -0.25;
        this.vz = Math.min(this.vz, 0);
        this.z = GOAL.barHeight;
        onEvent?.('bar');
        continue;
      }
      // The board beside the mouth.
      this.x = gx - side * BALL_R;
      this.vx = Math.abs(this.vx) * (side < 0 ? 1 : -1) * 0.62;
      onEvent?.('board');
    }

    // Top and bottom boards.
    if (this.y - BALL_R < FIELD.y0) {
      this.y = FIELD.y0 + BALL_R;
      this.vy = Math.abs(this.vy) * 0.62;
      onEvent?.('board');
    }
    if (this.y + BALL_R > FIELD.y1) {
      this.y = FIELD.y1 - BALL_R;
      this.vy = -Math.abs(this.vy) * 0.62;
      onEvent?.('board');
    }
    return null;
  }

  draw(ctx) {
    // Shadow first: it stays on the turf and shrinks as the ball rises.
    const shrink = Math.max(0.45, 1 - this.z / 90);
    ctx.fillStyle = 'rgba(10,40,16,0.35)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 4, BALL_R * shrink + 2, (BALL_R * shrink + 2) * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    // The ball itself, lifted by its height.
    const cy = this.y - this.z * 0.55;
    const g = ctx.createRadialGradient(this.x - 3, cy - 3, 1, this.x, cy, BALL_R + 1);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#cfd6dd');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(this.x, cy, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(23,35,59,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Pentagon patches that turn with the ball.
    ctx.fillStyle = '#22304a';
    for (let i = 0; i < 5; i++) {
      const a = this.angle + (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(this.x + Math.cos(a) * BALL_R * 0.58, cy + Math.sin(a) * BALL_R * 0.58, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(this.x, cy, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}
