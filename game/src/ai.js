// LOWTIDE LEAGUE — ai.js
// The football brain, such as it is. Every AI player thinks a few times a
// second and writes a desired velocity (and sometimes a kick) for
// players.js to carry out. The shape comes first: off the ball, a side
// holds its formation, slid toward wherever the ball is; the nearest one
// or two press it; a carrier dribbles at the goal, passes when a presser
// gets close and a mate is freer, and shoots when the goal is near enough
// to be worth it. The keeper minds his line, rushes a loose ball in his
// box, dives at shots, and launches what he catches up the pitch.

import { FIELD, GOAL, MID_Y, SPEED } from './config.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class Brain {
  constructor(rand) {
    this.rand = rand;
    this.state = new WeakMap(); // player -> {thinkT, actT, holdT}
  }

  slot(player) {
    let s = this.state.get(player);
    if (!s) {
      s = { thinkT: this.rand.range(0, 0.15), actT: 0, holdT: 0, plan: null };
      this.state.set(player, s);
    }
    return s;
  }

  /**
   * Decide one player for this frame. `world` is the match's view:
   * {ball, teams, attackDir(team), goalX(team, own)}. Returns a kick
   * action {kind:'pass'|'shoot'|'launch', target} or null; movement is
   * written to player.desired.
   */
  decide(player, world, dt) {
    const s = this.slot(player);
    s.thinkT -= dt;
    if (s.actT > 0) s.actT -= dt;
    if (player.downT > 0) {
      player.desired = { x: 0, y: 0, sprint: false };
      return null;
    }
    if (s.thinkT <= 0) {
      s.thinkT = 0.13;
      s.plan = this.makePlan(player, world);
    }
    return this.followPlan(player, world, s, dt);
  }

  makePlan(player, world) {
    const { ball } = world;
    const myGoalX = world.ownGoalX(player.team);
    const theirGoalX = world.theirGoalX(player.team);
    const owner = ball.owner;
    const ballMine = owner === player;
    const teamHas = owner && owner.team === player.team;
    const loose = !owner && ball.kickCooldown <= 0;

    if (player.isKeeper) {
      return { kind: 'keeper', myGoalX };
    }
    if (ballMine) {
      return { kind: 'carry', theirGoalX };
    }
    if (teamHas) {
      // Support: the midfielder and the far defender push up a little,
      // everyone else keeps the shape, slid toward the ball.
      const push = player.role === 'MF' || player.role === 'FW' ? 0.32 : 0.14;
      return { kind: 'shape', slide: push, towardBall: true };
    }
    if (loose) {
      const rank = this.looseRank(player, world);
      if (rank <= 1) return { kind: 'chase' };
      return { kind: 'shape', slide: 0.1, towardBall: true };
    }
    // The other side has it: the nearest press, the second covers, the
    // rest fall back and stand between a foe and our goal.
    const rank = this.pressureRank(player, world);
    if (rank === 0) return { kind: 'press', second: false };
    if (rank === 1) return { kind: 'press', second: true };
    return { kind: 'shape', slide: 0.22, towardBall: false, mark: true };
  }

  /** How close this player is to a loose ball, 0 = closest on his team. */
  looseRank(player, world) {
    const d = (p) => Math.hypot(p.x - world.ball.x, p.y - world.ball.y);
    const mine = d(player);
    return world.teams[player.team].filter((p) => p !== player && d(p) < mine).length;
  }

  pressureRank(player, world) {
    const carrier = world.ball.owner;
    if (!carrier) return 99;
    const d = (p) => Math.hypot(p.x - carrier.x, p.y - carrier.y);
    const mine = d(player);
    return world.teams[player.team].filter((p) => !p.isKeeper && p !== player && d(p) < mine).length;
  }

  followPlan(player, world, s, dt) {
    const { ball } = world;
    const plan = s.plan ?? { kind: 'shape', slide: 0.1, towardBall: true };
    switch (plan.kind) {
      case 'keeper':
        return this.keeper(player, world, s, plan, dt);
      case 'carry':
        return this.carry(player, world, s, plan);
      case 'chase':
        this.moveTo(player, ball.x, ball.y, true);
        return null;
      case 'press': {
        const carrier = ball.owner;
        if (!carrier) return null;
        const lead = plan.second ? 0.25 : 0.05;
        const tx = carrier.x + carrier.vx * lead;
        const ty = carrier.y + carrier.vy * lead;
        this.moveTo(player, tx, ty, !plan.second);
        // The first presser lunges when he arrives and the moment is fair.
        if (!plan.second && s.actT <= 0 && Math.hypot(player.x - carrier.x, player.y - carrier.y) < 30) {
          s.actT = 0.9;
          return { kind: 'lunge' };
        }
        return null;
      }
      default: {
        // Shape: home, slid along x toward the ball or back toward goal,
        // and (when marking) nudged toward the line from a foe to our net.
        let tx = player.home.x + (ball.x - player.home.x) * plan.slide * (plan.towardBall ? 1 : 0.4);
        let ty = player.home.y + (ball.y - player.home.y) * plan.slide * 0.55;
        if (plan.mark) {
          const foe = this.nearestFoe(player, world);
          if (foe) {
            const gx = world.ownGoalX(player.team);
            tx = tx * 0.6 + (foe.x + (gx - foe.x) * 0.25) * 0.4;
            ty = ty * 0.6 + (foe.y + (MID_Y - foe.y) * 0.25) * 0.4;
          }
        }
        this.moveTo(player, tx, ty, false, 10);
        return null;
      }
    }
  }

  nearestFoe(player, world) {
    let best = null;
    let bd = Infinity;
    for (const foe of world.teams[1 - player.team]) {
      if (foe.isKeeper) continue;
      const d = Math.hypot(foe.x - player.x, foe.y - player.y);
      if (d < bd) {
        bd = d;
        best = foe;
      }
    }
    return best;
  }

  /** The carrier: dribble at goal, and choose pass or shot. */
  carry(player, world, s, plan) {
    const { ball } = world;
    const gx = plan.theirGoalX;
    const gy = MID_Y;
    const distGoal = Math.hypot(gx - player.x, gy - player.y);
    const foe = this.nearestFoe(player, world);
    const foeDist = foe ? Math.hypot(foe.x - player.x, foe.y - player.y) : Infinity;

    if (s.actT <= 0) {
      // Shoot when close and the angle is not hopeless.
      if (distGoal < 305 && Math.abs(player.y - MID_Y) < 235) {
        s.actT = 0.8;
        const err = this.rand.range(-0.05, 0.05) + (distGoal / 305) * this.rand.range(-0.05, 0.05);
        return { kind: 'shoot', tx: gx, ty: gy + err * 300, power: this.rand.range(0.55, 0.9) };
      }
      // Pass when pressed and a mate is freer or further on.
      if (foeDist < 74) {
        const mate = this.bestPass(player, world);
        if (mate) {
          s.actT = 0.7;
          return { kind: 'pass', target: mate };
        }
      }
      // A long hopeful ball from deep, now and then.
      if (distGoal > 640 && this.rand.chance(0.012)) {
        s.actT = 1;
        return { kind: 'shoot', tx: gx, ty: gy + this.rand.range(-70, 70), power: 0.95 };
      }
    }

    // Dribble: at the goal, veering away from the nearest presser.
    let tx = gx;
    let ty = gy + Math.sin(world.time * 0.7 + player.number) * 60;
    if (foe && foeDist < 90) {
      ty = player.y + (player.y - foe.y) * 1.4;
      tx = player.x + (gx - player.x) * 0.7;
    }
    this.moveTo(player, tx, ty, distGoal > 260 && player.stamina > 0.35);
    void ball;
    return null;
  }

  /** The best pass: a mate more advanced than me, weighted by openness. */
  bestPass(player, world) {
    const dir = world.attackDir(player.team);
    let best = null;
    let bestScore = 0.25; // a pass must be worth something
    for (const mate of world.teams[player.team]) {
      if (mate === player || mate.isKeeper || mate.downT > 0) continue;
      const advance = (mate.x - player.x) * dir;
      const foe = this.nearestFoe(mate, world);
      const openness = foe ? Math.hypot(foe.x - mate.x, foe.y - mate.y) : 120;
      const score = advance * 0.02 + openness * 0.012 - Math.abs(mate.y - player.y) * 0.002;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  /** The keeper: line, rush, dive, and distribution are plans in one. */
  keeper(player, world, s, plan, dt) {
    const { ball } = world;
    const gx = plan.myGoalX;
    const dirIn = gx === FIELD.x0 ? 1 : -1; // the way up the pitch from his goal
    const lineX = gx + (gx === FIELD.x0 ? 16 : -16);
    const owner = ball.owner;

    // He has it: hold a breath, then launch it long to a mate.
    if (owner === player) {
      player.desired = { x: 0, y: 0, sprint: false };
      s.holdT += dt;
      if (s.holdT > 0.7 && s.actT <= 0) {
        s.holdT = 0;
        s.actT = 1;
        const mates = world.teams[player.team].filter((p) => !p.isKeeper);
        const target = mates.reduce((a, b) => ((a.x - gx) * dirIn > (b.x - gx) * dirIn ? a : b));
        return { kind: 'launch', target };
      }
      return null;
    }
    s.holdT = 0;

    // A loose ball in the box and he is the closest of his side: rush it.
    const inBox = Math.abs(ball.x - gx) < 170 && Math.abs(ball.y - MID_Y) < 165;
    if (!owner && inBox && this.looseRank(player, world) === 0 && ball.z < 24) {
      this.moveTo(player, ball.x, ball.y, true);
      return null;
    }

    // A shot on its way: if it will cross his line near the mouth, dive.
    const coming = (gx === FIELD.x0 && ball.vx < -260) || (gx === FIELD.x1 && ball.vx > 260);
    if (coming && Math.abs(ball.x - gx) < 300) {
      const tHit = Math.abs((gx - ball.x) / ball.vx);
      const yAt = ball.y + ball.vy * tHit;
      if (Math.abs(yAt - MID_Y) < GOAL.mouth / 2 + 46 && ball.z < 44) {
        player.diveT = 0.32;
        player.diveDir = yAt >= player.y ? 1 : -1;
        this.moveTo(player, lineX, yAt, true);
        return null;
      }
    }

    // Otherwise: on his line, tracking the ball's height up the pitch.
    const ty = clamp(ball.y, MID_Y - GOAL.mouth / 2 + 8, MID_Y + GOAL.mouth / 2 - 8);
    this.moveTo(player, lineX, ty, false, 4);
    void s;
    return null;
  }

  /** Steer the player toward a point; deadzone stops the jitter. */
  moveTo(player, tx, ty, sprint, deadzone = 6) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const d = Math.hypot(dx, dy);
    if (d < deadzone) {
      player.desired = { x: 0, y: 0, sprint: false };
      return;
    }
    const slow = d < 60 ? d / 60 : 1;
    player.desired = { x: dx * slow, y: dy * slow, sprint: sprint && d > 90 };
  }
}
