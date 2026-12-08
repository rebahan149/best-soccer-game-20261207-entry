# LOWTIDE LEAGUE — design spec

An original arena soccer game for the make.fun "best soccer game" bounty.
Written from this spec, file by file, in one build session. No code, names,
art or music from any existing game.

## The idea

Five-a-side arena soccer on a walled harbour pitch at sunset. The home side,
the **Coral Bay Mariners** (coral shirts, white shorts), host the **Dune
Rovers** (amber shirts, navy shorts). Arena walls keep the ball live off the
boards except in the goal mouths, so the game never stops for throw-ins: it is
all pass, press, shoot. Two halves, a real clock, a scoreboard, a crowd that
erupts when the ball crosses the line.

## The match

- 5 v 5: goalkeeper, two defenders, one midfielder, one forward per side.
- Two halves of 75 real seconds. The clock on the scoreboard counts match
  minutes (scaled), so a half reads 0:00 to 45:00. Teams swap ends at half
  time. At full time the result board names the winner (or a draw).
- Kickoff at the start, after every goal, and at the second half. A three
  second countdown, a whistle, then play.
- Goals: the ball fully crosses the line inside the mouth. Goal flash, crowd
  eruption, confetti, scorer celebration, then kickoff to the scored-on side.
- No offsides, no fouls; a mistimed lunge leaves the lunger on the floor for a
  beat. That is the whole law book, and the game says so on its title screen.

## Controls (keyboard and mouse)

- Move: arrow keys or WASD. The controlled player is ringed; control switches
  to the teammate nearest the ball when the other side wins it or a pass is
  played.
- Sprint: hold Shift. Sprinting drains stamina; a tired player is slower in
  everything, so shape a move instead of chasing the ball.
- Pass: X or J — a ground pass to the teammate best placed in the aim
  direction, weighted so it can be intercepted.
- Shoot: Z or K, or hold and release the mouse button — hold to charge; a
  charged shot rises (the ball lifts off its shadow) and can beat the keeper
  high, or blaze over if overcharged.
- Lunge: C or L without the ball — a short burst at the carrier; win it clean
  or end up on the turf.
- Mouse: the pointer aims passes and shots while it moves; click shoots.
- Enter or click starts; P pauses; R restarts from the full-time board; M
  mutes.

## The players and the ball

- Every player has a home spot in the formation, a top speed, stamina that
  drains on sprints and lunges and returns at a jog, and a facing.
- The AI holds its shape first: the nearest one or two press the ball, the
  rest fall back to their spots and mark the passing lane. The keeper tracks
  the ball's line, comes off his line for a loose ball in the box, and dives
  at shots inside his reach.
- The ball rolls with friction, spins, bounces off the arena boards and the
  posts, and carries a height: chipped and charged shots rise and fall, and
  only a ball below bar height can score.

## Look and sound

- Canvas 2D, 1280x800. A striped pitch with painted lines (touchlines, half
  way line, centre circle, boxes, penalty spots), goals with nets that ripple
  on a goal, harbour stands on both long sides with a dotted crowd, boards
  with invented sponsors (LOWTIDE COLA, PIER NINE PIES, CORAL AIR), a sunset
  sky band and floodlight glow.
- Players are drawn as shirted figures seen from above: boots, shirt with a
  number, head, a nose for facing, a soft shadow. The ball has pentagon
  patches and a shadow that separates as it rises.
- The scoreboard bar shows both crests, names, score, half and the clock;
  big centre banners carry KICK OFF, GOAL, HALF TIME and FULL TIME.
- Sound is synthesised in WebAudio, no files: whistle, kick thump, board
  clank, post ping, crowd swell on a goal, a low groan when the home side
  concedes.

## Files (game/)

- index.html — the page: canvas, a hint line, the module script.
- src/config.js — every constant: pitch, timing, colours, the two teams.
- src/random.js — a seeded generator (mulberry32) so staged scenes repeat.
- src/audio.js — the WebAudio synth: whistle, thump, ping, cheer, groan.
- src/input.js — keyboard and mouse state, aim, charge.
- src/pitch.js — draws pitch, boards, stands and crowd (crowd lives here).
- src/ball.js — the ball: roll, spin, height, board and post bounces.
- src/players.js — the player: build a side, move, stamina, draw a figure.
- src/ai.js — decisions: press, shape, support, the keeper.
- src/effects.js — particles: confetti, sparks, floating words, shake.
- src/match.js — the match: phases, clock, score, kickoffs, banners.
- src/render.js — draws the scene and the scoreboard each frame.
- src/shots.js — staged scenes for the maker's screenshots (?shot=...).
- src/main.js — boots the match, runs the loop, wires input to the team.

## Screenshots (screenshots/, taken with headless Chrome at 1280x800)

1. 1-kickoff.jpg — the cover: kickoff formation, whole pitch, scoreboard 0-0.
2. 2-attack.jpg — a Mariners attack at the Rovers box, shot about to fly.
3. 3-goal.jpg — the ball in the net, scorer celebrating, crowd erupting.
4. 4-fulltime.jpg — full time, the result board over the pitch.
