// LOWTIDE LEAGUE — match.js
// The match itself: two teams, the ball, the clock, and the phases a game
// of football moves through — title, countdown, play, the pause after a
// goal, half time, full time. This file owns the rules: who may win the
// ball and how (a lunge, a keeper's save, a deflection), what a pass or a
// shot does, and when the whistle blows. ai.js decides, players.js moves,
// ball.js rolls; match.js referees.

import { Ball } from './ball.js';
import { Brain } from './ai.js';
import { Effects } from './effects.js';
import { buildTeam } from './players.js';
import { CLOCK_SCALE, FIELD, FIELD_H, FIELD_W, GOAL, HALF_SECONDS, MID_X, MID_Y, SPEED, TEAMS } from './config.js';

export class Match {
  constructor(rand, sound) {
    this.rand = rand;
    this.sound = sound;
    this.brain = new Brain(rand);
    this.effects = new Effects(rand);
    this.ball = new Ball();
    this.teams = TEAMS.map((def, i) => buildTeam(def, i, rand));
    this.phase = 'title';
    this.phaseT = 0;
    this.half = 1;
    this.clock = HALF_SECONDS;
    this.score = [0, 0];
    this.paused = false;
    this.demo = false;
    this.controlled = null;
    this.switchT = 0;
    this.humanCharge = null;
    this.prevKeys = { pass: false, shoot: false, lunge: false };
    this.intended = null; // the receiver a pass was played to
    this.crowdHeat = 0.12;
    this.ripples = { left: 0, right: 0 };
    this.banner = null; // {title, sub, until}
    this.lastScorer = null;
    this.time = 0;
    this.refreshHomes();
    this.placeAtHomes();
    this.ball.reset(1);
  }

  // ---- geometry of the day: who attacks which way, and where home is ----

  attackDir(team) {
    return TEAMS[team].dir * (this.half === 2 ? -1 : 1);
  }

  ownGoalX(team) {
    return this.attackDir(team) > 0 ? FIELD.x0 : FIELD.x1;
  }

  theirGoalX(team) {
    return this.attackDir(team) > 0 ? FIELD.x1 : FIELD.x0;
  }

  homeFor(player) {
    const dir = this.attackDir(player.team);
    const fx = player.spot[0];
    const fy = player.spot[1];
    return {
      x: dir > 0 ? FIELD.x0 + fx * FIELD_W : FIELD.x1 - fx * FIELD_W,
      y: FIELD.y0 + fy * FIELD_H,
    };
  }

  refreshHomes() {
    for (const side of this.teams) {
      for (const p of side) p.home = this.homeFor(p);
    }
  }

  placeAtHomes() {
    for (const side of this.teams) {
      for (const p of side) {
        p.x = p.home.x;
        p.y = p.home.y;
        p.vx = 0;
        p.vy = 0;
        p.face = this.attackDir(p.team) > 0 ? 0 : Math.PI;
        p.desired = { x: 0, y: 0, sprint: false };
      }
    }
  }

  // ---- the flow of the match ----

  startMatch() {
    this.score = [0, 0];
    this.half = 1;
    this.refreshHomes();
    this.setupKickoff(0);
    this.sound.whistle();
  }

  setupKickoff(kickTeam) {
    // A goal does not stop the clock; a new half does reset it.
    if (this.phase !== 'goal') this.clock = HALF_SECONDS;
    this.refreshHomes();
    this.placeAtHomes();
    this.ball.reset(this.attackDir(kickTeam));
    const fw = this.teams[kickTeam].find((p) => p.role === 'FW');
    const mf = this.teams[kickTeam].find((p) => p.role === 'MF');
    const dir = this.attackDir(kickTeam);
    fw.x = MID_X - dir * 14;
    fw.y = MID_Y;
    fw.face = dir > 0 ? 0 : Math.PI;
    mf.x = MID_X - dir * 92;
    mf.y = MID_Y + 26;
    this.ball.owner = fw;
    this.intended = null;
    this.controlled = this.teams[0].find((p) => p.role === 'MF');
    this.phase = 'countdown';
    this.phaseT = 1.5;
    this.showBanner(this.half === 1 && this.score[0] === 0 && this.score[1] === 0 ? 'KICK OFF' : 'BACK UNDER WAY', TEAMS[kickTeam].name + ' to kick off', 1.5);
  }

  showBanner(title, sub, seconds) {
    this.banner = { title, sub, until: this.time + seconds };
  }

  endHalf() {
    this.sound.whistle(true);
    if (this.half === 1) {
      this.phase = 'halftime';
      this.phaseT = 3.2;
      this.showBanner('HALF TIME', `${TEAMS[0].short} ${this.score[0]} — ${this.score[1]} ${TEAMS[1].short}`, 3.2);
    } else {
      this.phase = 'fulltime';
      this.phaseT = 0;
      const [a, b] = this.score;
      const sub = a === b ? 'Honours even at the harbour' : `${a > b ? TEAMS[0].name : TEAMS[1].name} take the game`;
      this.showBanner('FULL TIME', `${TEAMS[0].short} ${a} — ${b} ${TEAMS[1].short} · ${sub}`, 9999);
      if (a !== b) {
        const winners = this.teams[a > b ? 0 : 1];
        for (const p of winners) p.celebrateT = 6;
        this.crowdHeat = a > b ? 1 : 0.55;
        this.sound.cheer(a > b);
      }
    }
  }

  onGoal(side) {
    // side is 'left' or 'right': the net the ball crossed into. The scorer
    // is the side attacking that net.
    const scorer = this.attackDir(0) === (side === 'left' ? -1 : 1) ? 0 : 1;
    this.score[scorer]++;
    const gx = side === 'left' ? FIELD.x0 : FIELD.x1;
    this.ripples[side] = 1;
    this.crowdHeat = 1;
    this.effects.confetti(gx, MID_Y, [TEAMS[scorer].shirt, TEAMS[scorer].trim, '#ffffff', '#ffd43b']);
    this.effects.shake(8, 0.4);
    this.sound.whistle();
    this.sound.cheer(scorer === 0);
    if (scorer !== 0) this.sound.groan();
    const scorerPlayer = this.teams[scorer].find((p) => p === this.ball.lastTouchPlayer) ?? this.teams[scorer].find((p) => p.role === 'FW');
    if (scorerPlayer) scorerPlayer.celebrateT = 2.8;
    this.lastScorer = { team: scorer, number: scorerPlayer?.number ?? 9 };
    this.showBanner('GOAL!', `${TEAMS[scorer].name} · No. ${this.lastScorer.number} · ${TEAMS[0].short} ${this.score[0]} — ${this.score[1]} ${TEAMS[1].short}`, 2.8);
    this.phase = 'goal';
    this.phaseT = 2.8;
    this.ball.owner = null;
  }

  // ---- per-frame update ----

  update(dt, input) {
    this.time += dt;
    this.effects.update(dt);
    this.crowdHeat = Math.max(0.12, this.crowdHeat - dt * 0.16);
    this.ripples.left = Math.max(0, this.ripples.left - dt * 1.1);
    this.ripples.right = Math.max(0, this.ripples.right - dt * 1.1);
    if (this.switchT > 0) this.switchT -= dt;
    input.tick(this.time);

    let ev;
    while ((ev = input.takeEvent()) !== null) {
      if (ev === 'mute') this.sound.toggleMute();
      if (ev === 'pause' && (this.phase === 'play' || this.paused)) this.paused = !this.paused;
      if (ev === 'start') {
        this.sound.ensure();
        if (this.phase === 'title') this.startMatch();
        else if (this.phase === 'fulltime') this.startMatch();
      }
      if (ev === 'press') {
        this.sound.ensure();
        if (this.phase === 'title' || this.phase === 'fulltime') this.startMatch();
      }
      if (ev === 'restart' && this.phase === 'fulltime') this.startMatch();
    }
    if (this.paused) return;

    switch (this.phase) {
      case 'title':
        this.idlePlayers(dt);
        break;
      case 'countdown':
        this.idlePlayers(dt);
        this.phaseT -= dt;
        if (this.phaseT <= 0) {
          this.phase = 'play';
          this.sound.whistle();
        }
        break;
      case 'play':
        this.playPhase(dt, input);
        break;
      case 'goal':
        this.idlePlayers(dt, true);
        this.phaseT -= dt;
        if (this.phaseT <= 0) {
          if (this.clock <= 0) this.endHalf();
          else this.setupKickoff(1 - this.lastScorer.team);
        }
        break;
      case 'halftime':
        this.idlePlayers(dt);
        this.phaseT -= dt;
        if (this.phaseT <= 0) {
          this.half = 2;
          this.setupKickoff(1);
        }
        break;
      case 'fulltime':
        this.idlePlayers(dt, true);
        break;
    }
  }

  /** Players drift to their homes and wait; used outside open play. */
  idlePlayers(dt, celebrate = false) {
    for (const side of this.teams) {
      for (const p of side) {
        if (celebrate && p.celebrateT > 0) {
          p.desired = { x: 0, y: 0, sprint: false };
        } else {
          const dx = p.home.x - p.x;
          const dy = p.home.y - p.y;
          p.desired = Math.hypot(dx, dy) > 8 ? { x: dx, y: dy, sprint: false } : { x: 0, y: 0, sprint: false };
        }
        p.step(dt);
      }
    }
    if (this.ball.owner) this.dribbleBall();
    else this.ball.step(dt, (e) => this.ballEvent(e));
  }

  playPhase(dt, input) {
    this.clock -= dt;
    if (this.clock <= 0) {
      this.clock = 0;
      this.endHalf();
      return;
    }
    const world = this.world();

    // Decide everyone: the human's player by hand, the rest by the brain.
    for (const side of this.teams) {
      for (const p of side) {
        let action = null;
        if (!this.demo && p === this.controlled && p.team === 0) {
          action = this.humanControl(p, input, world);
        } else {
          action = this.brain.decide(p, world, dt);
        }
        if (action) this.execute(p, action, world);
        p.step(dt);
      }
    }
    this.separatePlayers();

    // The ball: dribbled, or free.
    if (this.ball.owner) this.dribbleBall();
    else {
      const event = this.ball.step(dt, (e) => this.ballEvent(e));
      if (event === 'goal-left') return this.onGoal('left');
      if (event === 'goal-right') return this.onGoal('right');
      this.looseBallContests();
    }
    this.lungeContests();
  }

  world() {
    return {
      ball: this.ball,
      teams: this.teams,
      time: this.time,
      intended: this.intended,
      attackDir: (t) => this.attackDir(t),
      ownGoalX: (t) => this.ownGoalX(t),
      theirGoalX: (t) => this.theirGoalX(t),
    };
  }

  dribbleBall() {
    const o = this.ball.owner;
    const fx = Math.cos(o.face);
    const fy = Math.sin(o.face);
    this.ball.x = o.x + fx * 17;
    this.ball.y = o.y + fy * 17;
    this.ball.z = 0;
    this.ball.vz = 0;
    this.ball.angle += o.speedNow * 0.02;
  }

  ballEvent(kind) {
    if (kind === 'post') {
      this.sound.post();
      this.effects.sparks(this.ball.x, this.ball.y);
      this.effects.word(this.ball.x, this.ball.y - 26, 'OFF THE POST!', '#ffe066', 20);
    } else if (kind === 'bar') {
      this.sound.post();
      this.effects.word(this.ball.x, this.ball.y - 26, 'OVER THE BAR', '#ffffff', 20);
    } else if (kind === 'board') {
      if (this.ball.speed > 320) this.sound.board();
    }
  }

  /** A loose ball is won: keepers save, outfielders control or deflect. */
  looseBallContests() {
    const b = this.ball;
    if (b.kickCooldown > 0 || b.z > 30) return;
    const near = [];
    for (const side of this.teams) {
      for (const p of side) {
        if (p.downT > 0) continue;
        const d = Math.hypot(p.x - b.x, p.y - b.y);
        if (d < 24) near.push({ p, d });
      }
    }
    if (near.length === 0) return;
    near.sort((a, c) => a.d - c.d);
    const { p } = near[0];
    if (p.isKeeper) {
      if (b.speed > 640) {
        // Too hot to hold: parry it toward the nearest board.
        const dirY = b.y < MID_Y ? -1 : 1;
        b.kick(0.2 * (p.team === 0 ? 1 : -1), dirY, 430, 0.35, p.team);
        this.sound.kick(0.5);
        this.effects.word(p.x, p.y - 30, 'PARRIED!', '#ffffff', 20);
      } else {
        b.owner = p;
        b.vx = 0;
        b.vy = 0;
        this.intended = null;
      }
      return;
    }
    if (b.speed > 540) {
      // A shot is not controlled, only deflected.
      const ang = Math.atan2(b.y - p.y, b.x - p.x);
      b.kick(Math.cos(ang), Math.sin(ang), b.speed * 0.42, 0.05, p.team);
      this.sound.kick(0.3);
      return;
    }
    b.owner = p;
    b.vx = 0;
    b.vy = 0;
    this.intended = null;
    if (p.team === 0 && !this.demo) this.controlled = p;
  }

  /** Lunges resolve here: a burst at the carrier, won or wasted. */
  lungeContests() {
    const b = this.ball;
    if (!b.owner) return;
    for (const side of this.teams) {
      for (const p of side) {
        if (!p.lungeT || p.lungeT <= 0 || p.lungeHit) continue;
        const carrier = b.owner;
        if (carrier.team === p.team) continue;
        const d = Math.hypot(p.x - carrier.x, p.y - carrier.y);
        if (d < 27) {
          p.lungeHit = true;
          if (this.rand.chance(0.74)) {
            b.owner = p;
            this.intended = null;
            if (p.team === 0 && !this.demo) this.controlled = p;
            this.sound.kick(0.25);
          } else {
            p.downT = 0.95;
            this.effects.word(p.x, p.y - 26, 'SOLD HIMSELF!', '#ff8787', 17);
          }
        }
      }
    }
  }

  /** Keep bodies from stacking: a gentle pairwise push apart. */
  separatePlayers() {
    const all = [...this.teams[0], ...this.teams[1]];
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i];
        const c = all[j];
        const dx = c.x - a.x;
        const dy = c.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < 25) {
          const push = ((25 - d) / 2) * 0.7;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          c.x += nx * push;
          c.y += ny * push;
        }
      }
    }
  }

  // ---- kicks ----

  execute(player, action, world) {
    const b = this.ball;
    switch (action.kind) {
      case 'pass': {
        if (b.owner !== player) return;
        const t = action.target;
        const dist = Math.hypot(t.x - player.x, t.y - player.y);
        const lead = dist / SPEED.passSpeed;
        const tx = t.x + t.vx * lead * 0.85;
        const ty = t.y + t.vy * lead * 0.85;
        b.lastTouchPlayer = player;
        b.kick(tx - player.x, ty - player.y, Math.min(SPEED.passSpeed + 60, Math.max(250, dist * 1.85)), 0, player.team);
        this.intended = t;
        player.kickAnimT = 0.22;
        this.sound.kick(0.35);
        if (player.team === 0 && !this.demo && t.team === 0) this.controlled = t;
        break;
      }
      case 'shoot': {
        if (b.owner !== player) return;
        const power = action.power ?? 0.7;
        b.lastTouchPlayer = player;
        b.kick(action.tx - player.x, action.ty - player.y, SPEED.shotMin + power * (SPEED.shotMax - SPEED.shotMin), 0.15 + power * 0.75, player.team);
        player.kickAnimT = 0.26;
        this.sound.kick(0.4 + power * 0.5);
        break;
      }
      case 'launch': {
        if (b.owner !== player) return;
        const t = action.target;
        b.lastTouchPlayer = player;
        b.kick(t.x - player.x, t.y - player.y, 660, 0.7, player.team);
        this.intended = t;
        player.kickAnimT = 0.26;
        this.sound.kick(0.7);
        break;
      }
      case 'lunge': {
        if (b.owner && b.owner.team !== player.team && player.spendLunge()) {
          const c = b.owner;
          const ang = Math.atan2(c.y - player.y, c.x - player.x);
          player.vx = Math.cos(ang) * 430;
          player.vy = Math.sin(ang) * 430;
          player.lungeT = 0.26;
          player.lungeHit = false;
        }
        break;
      }
    }
    void world;
  }

  // ---- the human's hand ----

  humanControl(player, input, world) {
    const move = input.moveVector();
    player.desired = { x: move.x, y: move.y, sprint: input.sprint };
    const b = this.ball;

    // Facing: the aim while the mouse is live, else the way he runs,
    // else the ball.
    if (input.mouseAiming) {
      player.face = Math.atan2(input.mouse.y - player.y, input.mouse.x - player.x);
    } else if (move.x === 0 && move.y === 0 && b.owner !== player) {
      player.face = Math.atan2(b.y - player.y, b.x - player.x);
    }

    const owns = b.owner === player;

    // Shooting: charge while held (key or mouse), fire on release.
    const charging = owns && (input.shootDown || input.mouse.down);
    if (charging) {
      this.humanCharge = Math.min(1, (this.humanCharge ?? 0) + 0.011);
    } else if (this.humanCharge !== null && owns) {
      const power = this.humanCharge;
      this.humanCharge = null;
      const aim = this.aimPoint(player, input);
      return { kind: 'shoot', tx: aim.x, ty: aim.y, power: Math.max(0.3, power) };
    } else if (this.humanCharge !== null && !owns) {
      this.humanCharge = null;
    }
    const release = input.takeRelease();
    void release;

    // Passing on the press edge.
    if (owns && input.passDown && !this.prevKeys.pass) {
      const mate = this.humanPassTarget(player, input, world);
      if (mate) {
        this.prevKeys.pass = input.passDown;
        return { kind: 'pass', target: mate };
      }
    }
    this.prevKeys.pass = input.passDown;
    this.prevKeys.shoot = input.shootDown;

    // Lunge on the press edge, when the other side has it.
    if (!owns && b.owner && b.owner.team !== player.team && input.lungeDown && !this.prevKeys.lunge) {
      this.prevKeys.lunge = input.lungeDown;
      return { kind: 'lunge' };
    }
    this.prevKeys.lunge = input.lungeDown;
    return null;
  }

  aimPoint(player, input) {
    if (input.mouseAiming) return { x: input.mouse.x, y: input.mouse.y };
    const gx = this.theirGoalX(player.team);
    return { x: gx, y: MID_Y + Math.sin(this.time * 1.3) * 30 };
  }

  /** The teammate a human pass goes to: best placed in the aim cone. */
  humanPassTarget(player, input, world) {
    const aim = this.aimPoint(player, input);
    const aimAng = Math.atan2(aim.y - player.y, aim.x - player.x);
    let best = null;
    let bestScore = -Infinity;
    for (const mate of world.teams[player.team]) {
      if (mate === player || mate.isKeeper || mate.downT > 0) continue;
      const ang = Math.atan2(mate.y - player.y, mate.x - player.x);
      let diff = Math.abs(ang - aimAng);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      const dist = Math.hypot(mate.x - player.x, mate.y - player.y);
      const score = (1.4 - diff) * 100 - dist * 0.12;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  /** The scoreboard clock as it is shown: MM:SS of match time. */
  clockText() {
    const elapsed = (HALF_SECONDS - this.clock) * CLOCK_SCALE + (this.half - 1) * 2700;
    const total = Math.max(0, Math.floor(elapsed));
    const mm = String(Math.floor(total / 60)).padStart(2, '0');
    const ss = String(total % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }
}
