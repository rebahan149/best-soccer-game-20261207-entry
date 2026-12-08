// LOWTIDE LEAGUE — shots.js
// Staged scenes for the maker's screenshots, reached with ?shot=<name>.
// Each scene arranges a real match — real players, the real ball, the real
// scoreboard — at a moment worth photographing, then main.js steps it a
// few frames so kits settle and confetti is mid-air, and holds it. The
// scenes are renders of the game's own code, taken in a browser; nothing
// here draws anything the game itself does not draw.

import { FIELD, MID_Y } from './config.js';

function place(player, x, y, face) {
  player.x = x;
  player.y = y;
  player.vx = 0;
  player.vy = 0;
  player.face = face;
  player.home = { x, y }; // staged players stay where they were put
}

function byRole(match, team, role) {
  return match.teams[team].find((p) => p.role === role);
}

function byRoleIdx(match, team, role, idx) {
  return match.teams[team].filter((p) => p.role === role)[idx];
}

export function stageScene(match, name) {
  match.demo = true; // no human hand in a photograph
  match.banner = null;
  switch (name) {
    case 'start': {
      match.setupKickoff(0);
      match.phase = 'play';
      match.banner = null;
      break;
    }
    case 'play': {
      match.half = 1;
      match.score = [1, 0];
      match.clock = 29.2; // the board reads about 27:30
      match.phase = 'play';
      const fw = byRole(match, 0, 'FW');
      const mf = byRole(match, 0, 'MF');
      const df1 = byRoleIdx(match, 0, 'DF', 0);
      const df2 = byRoleIdx(match, 0, 'DF', 1);
      const gk = byRole(match, 0, 'GK');
      place(fw, 884, 428, 0.1);
      place(mf, 742, 372, 0.3);
      place(df1, 420, 300, 0);
      place(df2, 452, 560, 0);
      place(gk, 140, 452, 0);
      const rgk = byRole(match, 1, 'GK');
      const rdf1 = byRoleIdx(match, 1, 'DF', 0);
      const rdf2 = byRoleIdx(match, 1, 'DF', 1);
      const rmf = byRole(match, 1, 'MF');
      const rfw = byRole(match, 1, 'FW');
      place(rgk, 1138, 452, Math.PI);
      place(rdf1, 986, 372, Math.PI - 0.4);
      place(rdf2, 1010, 512, Math.PI + 0.3);
      place(rmf, 820, 540, Math.PI);
      place(rfw, 690, 452, Math.PI);
      // The forward has just struck it: the ball is in flight, rising a
      // little, the keeper beginning his dive, the shooter following in.
      fw.kickAnimT = 0.25;
      match.ball.owner = null;
      match.ball.x = 972;
      match.ball.y = 430;
      match.ball.vx = 640;
      match.ball.vy = -12;
      match.ball.z = 8;
      match.ball.vz = 60;
      match.ball.lastTouch = 0;
      rgk.diveT = 0.3;
      rgk.diveDir = -1;
      match.controlled = fw;
      break;
    }
    case 'goal': {
      match.half = 2;
      match.score = [2, 1];
      match.clock = 41;
      match.phase = 'goal';
      match.phaseT = 2.8;
      const fw = byRole(match, 0, 'FW');
      const mf = byRole(match, 0, 'MF');
      place(fw, 1076, 428, 0);
      fw.celebrateT = 2.8;
      place(mf, 950, 500, 0.4);
      place(byRoleIdx(match, 0, 'DF', 0), 560, 320, 0);
      place(byRoleIdx(match, 0, 'DF', 1), 590, 580, 0);
      place(byRole(match, 0, 'GK'), 140, 440, 0);
      const rgk = byRole(match, 1, 'GK');
      place(rgk, 1122, 520, Math.PI);
      rgk.downT = 2.4; // beaten, on the turf by his post
      place(byRoleIdx(match, 1, 'DF', 0), 1030, 350, Math.PI);
      place(byRoleIdx(match, 1, 'DF', 1), 1052, 545, Math.PI);
      place(byRole(match, 1, 'MF'), 830, 452, Math.PI);
      place(byRole(match, 1, 'FW'), 720, 380, Math.PI);
      match.ball.owner = null;
      match.ball.x = FIELD.x1 + 26;
      match.ball.y = MID_Y - 6;
      match.ball.vx = 0;
      match.ball.vy = 0;
      match.ripples.right = 1;
      match.crowdHeat = 1;
      match.lastScorer = { team: 0, number: 9 };
      match.showBanner('GOAL!', 'Coral Bay Mariners · No. 9 · MAR 2 — 1 ROV', 9999);
      match.effects.confetti(FIELD.x1 - 6, MID_Y, ['#ef6461', '#0e7c86', '#ffffff', '#ffd43b'], 130);
      break;
    }
    case 'end': {
      match.half = 2;
      match.score = [3, 2];
      match.clock = 0;
      match.phase = 'fulltime';
      const spots = [
        [0, 'GK', 150, 440], [0, 'MF', 700, 400], [0, 'FW', 760, 470],
        [1, 'GK', 1130, 452], [1, 'MF', 520, 500], [1, 'FW', 470, 390],
      ];
      for (const [team, role, x, y] of spots) place(byRole(match, team, role), x, y, team === 0 ? 0 : Math.PI);
      place(byRoleIdx(match, 0, 'DF', 0), 380, 300, 0);
      place(byRoleIdx(match, 0, 'DF', 1), 400, 590, 0);
      place(byRoleIdx(match, 1, 'DF', 0), 900, 310, Math.PI);
      place(byRoleIdx(match, 1, 'DF', 1), 880, 600, Math.PI);
      for (const p of match.teams[0]) p.celebrateT = 6;
      match.ball.owner = null;
      match.ball.x = 640;
      match.ball.y = MID_Y;
      match.crowdHeat = 0.9;
      match.showBanner('FULL TIME', 'MAR 3 — 2 ROV · Coral Bay Mariners take the game', 9999);
      break;
    }
    default:
      break;
  }
}
