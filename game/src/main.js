// LOWTIDE LEAGUE — main.js
// Boots the game: canvas, input, sound, the match, the renderer, and the
// frame loop. With ?shot=<name>&seed=<n> in the address it stages one of
// the screenshot scenes from shots.js instead of the title screen, steps
// it a fixed number of frames so everything settles, and then holds the
// render — that is how the maker's screenshots are taken, in a browser,
// of the game's own code.

import { SoundDesk } from './audio.js';
import { Input } from './input.js';
import { Match } from './match.js';
import { Pitch } from './pitch.js';
import { makeRandom } from './random.js';
import { Renderer } from './render.js';
import { stageScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? (shot ? 1 : Date.now() % 100000));

const rand = makeRandom(seed);
const sound = new SoundDesk();
const input = new Input(canvas);
const match = new Match(rand, sound);
match.pitch = new Pitch(makeRandom(seed + 71));
const renderer = new Renderer();

if (params.get('demo') === '1') match.demo = true;

if (shot) {
  stageScene(match, shot);
  // Settle the scene: a fixed run of frames, the same every time.
  const steps = shot === 'goal' ? 16 : shot === 'play' ? 7 : shot === 'start' ? 5 : 12;
  for (let i = 0; i < steps; i++) match.update(1 / 60, input);
  // Hold it: keep drawing, stop simulating, so the photograph is exact.
  const hold = () => {
    renderer.draw(ctx, match);
    requestAnimationFrame(hold);
  };
  requestAnimationFrame(hold);
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    match.update(dt, input);
    renderer.draw(ctx, match);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
