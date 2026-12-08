// LOWTIDE LEAGUE — players.js
// The footballers. A player has a formation home, a facing, a stride, and
// stamina that sprinting and lunging spend and jogging wins back; a tired
// player is slower at everything, which is the game's whole argument for
// passing instead of chasing. Movement is steered by whoever owns the
// player this frame — the human through match.js, or the AI in ai.js —
// both writing a desired velocity that this file integrates.

import { FIELD, PLAYER_R, SPEED } from './config.js';

const KEEPER_SHIRTS = ['#2f9e44', '#7048e8'];

export class Player {
  constructor(team, def, roleDef, index, rand) {
    this.team = team; // 0 or 1
    this.def = def; // the team's entry in TEAMS
    this.role = roleDef.role;
    this.number = roleDef.number;
    this.spot = roleDef.spot;
    this.skin = def.skin[index % def.skin.length];
    this.shirt = roleDef.role === 'GK' ? KEEPER_SHIRTS[team] : def.shirt;
    this.speedMul = roleDef.role === 'GK' ? 1.02 : rand.range(0.93, 1.06);
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.face = team === 0 ? 0 : Math.PI;
    this.home = { x: 0, y: 0 };
    this.desired = { x: 0, y: 0, sprint: false };
    this.stamina = 1;
    this.stride = rand.range(0, 6);
    this.downT = 0; // seconds left lying on the turf after a missed lunge
    this.celebrateT = 0;
    this.diveT = 0; // keeper dive animation timer
    this.diveDir = 0;
    this.kickAnimT = 0;
  }

  get isKeeper() {
    return this.role === 'GK';
  }

  get speedNow() {
    return Math.hypot(this.vx, this.vy);
  }

  /** Top speed right now: role base, personal variation, tired legs. */
  topSpeed(sprint) {
    const base = this.isKeeper ? SPEED.keeper : sprint ? SPEED.sprint : SPEED.jog;
    return base * this.speedMul * (0.7 + 0.3 * this.stamina);
  }

  /** Spend stamina on a lunge; false if too tired to try. */
  spendLunge() {
    if (this.stamina < 0.2) return false;
    this.stamina = Math.max(0, this.stamina - 0.18);
    return true;
  }

  step(dt) {
    if (this.downT > 0) {
      this.downT -= dt;
      this.vx *= 0.8;
      this.vy *= 0.8;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      return;
    }
    if (this.celebrateT > 0) this.celebrateT -= dt;
    if (this.diveT > 0) this.diveT -= dt;
    if (this.kickAnimT > 0) this.kickAnimT -= dt;

    const want = this.desired;
    const mag = Math.hypot(want.x, want.y);
    const top = this.topSpeed(want.sprint && mag > 0);
    let tx = 0;
    let ty = 0;
    if (mag > 0.01) {
      tx = (want.x / mag) * Math.min(top, top * mag);
      ty = (want.y / mag) * Math.min(top, top * mag);
      this.face = Math.atan2(want.y, want.x);
    }
    // Accelerate toward the desired velocity; snappier when fresh.
    const accel = 9 + 5 * this.stamina;
    this.vx += (tx - this.vx) * Math.min(1, accel * dt);
    this.vy += (ty - this.vy) * Math.min(1, accel * dt);
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.stride += this.speedNow * dt * 0.055;

    // Stamina: sprinting spends it, everything else wins a little back.
    if (want.sprint && this.speedNow > SPEED.jog * 0.9) {
      this.stamina = Math.max(0, this.stamina - 0.21 * dt);
    } else {
      this.stamina = Math.min(1, this.stamina + 0.085 * dt);
    }

    // Keep everyone on the pitch (keepers may guard their line).
    const pad = PLAYER_R - 2;
    this.x = Math.max(FIELD.x0 + pad, Math.min(FIELD.x1 - pad, this.x));
    this.y = Math.max(FIELD.y0 + pad, Math.min(FIELD.y1 - pad, this.y));
  }

  draw(ctx, controlled) {
    const t = this.stride;
    // Shadow.
    ctx.fillStyle = 'rgba(10,40,16,0.32)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 5, 13, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (this.downT > 0) {
      // On the turf: a flattened figure, boots up.
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.face + Math.PI / 2);
      ctx.fillStyle = this.def.shorts;
      ctx.fillRect(-11, -4, 22, 8);
      ctx.fillStyle = this.shirt;
      ctx.beginPath();
      ctx.ellipse(0, 2, 12, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = this.skin;
      ctx.beginPath();
      ctx.arc(0, 12, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    const fx = Math.cos(this.face);
    const fy = Math.sin(this.face);
    const px = -fy; // perpendicular
    const py = fx;
    const moving = this.speedNow > 12;
    const strideSwing = moving ? Math.sin(t) * 5 : 0;

    // Boots, swinging with the stride, behind and ahead.
    ctx.fillStyle = '#1c2432';
    for (const s of [-1, 1]) {
      const bx = this.x + px * s * 6 + fx * strideSwing * s - fx * 3;
      const by = this.y + py * s * 6 + fy * strideSwing * s - fy * 3;
      ctx.beginPath();
      ctx.arc(bx, by, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Arms: out for balance, up when celebrating, wide when diving.
    ctx.strokeStyle = this.shirt;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      let hx;
      let hy;
      if (this.celebrateT > 0) {
        hx = this.x + px * s * 7 + fx * 4;
        hy = this.y + py * s * 7 + fy * 4 - 12;
      } else if (this.diveT > 0) {
        hx = this.x + px * s * 16 * this.diveDir + fx * 6;
        hy = this.y + py * s * 16 * this.diveDir + fy * 6;
      } else {
        hx = this.x + px * s * 11 + fx * (moving ? Math.sin(t + s) * 2 : 0);
        hy = this.y + py * s * 11 + fy * (moving ? Math.sin(t + s) * 2 : 0) + 2;
      }
      ctx.beginPath();
      ctx.moveTo(this.x + px * s * 8, this.y + py * s * 8);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      if (this.isKeeper) {
        ctx.fillStyle = '#fdf8ec';
        ctx.beginPath();
        ctx.arc(hx, hy, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Shorts, then the shirt over them, then the head.
    ctx.fillStyle = this.def.shorts;
    ctx.beginPath();
    ctx.arc(this.x - fx * 3, this.y - fy * 3, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = this.shirt;
    ctx.beginPath();
    ctx.arc(this.x + fx * 2, this.y + fy * 2, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = this.def.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    // The shirt number.
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(this.number), this.x + fx * 2, this.y + fy * 2 + 0.5);
    // Head.
    ctx.fillStyle = this.skin;
    ctx.beginPath();
    ctx.arc(this.x + fx * 6, this.y + fy * 6, 5.2, 0, Math.PI * 2);
    ctx.fill();

    if (controlled) {
      // The ring and marker of the player under the human's hand.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.x, this.y, PLAYER_R + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd43b';
      ctx.beginPath();
      ctx.moveTo(this.x, this.y - PLAYER_R - 16);
      ctx.lineTo(this.x - 6, this.y - PLAYER_R - 25);
      ctx.lineTo(this.x + 6, this.y - PLAYER_R - 25);
      ctx.closePath();
      ctx.fill();
      // A thin stamina arc under the ring: green fresh, red spent.
      ctx.strokeStyle = this.stamina > 0.35 ? '#69db7c' : '#ff8787';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(this.x, this.y, PLAYER_R + 8, Math.PI * 0.15, Math.PI * 0.15 + Math.PI * 1.7 * this.stamina);
      ctx.stroke();
    }
  }
}

/** Build one side's five players from its team definition. */
export function buildTeam(def, teamIndex, rand) {
  return def.formation.map((roleDef, i) => new Player(teamIndex, def, roleDef, i, rand));
}
