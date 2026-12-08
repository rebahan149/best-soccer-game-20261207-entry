// LOWTIDE LEAGUE — input.js
// Keyboard and mouse state, read by the match each frame. The keyboard
// moves the controlled player; the mouse aims: while the pointer has moved
// lately it overrides the facing for passes and shots, and holding the
// button charges a shot that fires on release. Single key presses (start,
// pause, mute, restart) are queued as events so the match can act on the
// press rather than the held state.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.events = [];
    this.mouse = { x: 0, y: 0, down: false, downAt: 0, seenAt: -10, released: null };
    this.now = 0;

    addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!e.repeat) {
        if (k === 'enter') this.events.push('start');
        if (k === 'p') this.events.push('pause');
        if (k === 'm') this.events.push('mute');
        if (k === 'r') this.events.push('restart');
      }
      this.keys.add(k);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => this.keys.clear());

    const rect = () => canvas.getBoundingClientRect();
    canvas.addEventListener('mousemove', (e) => {
      const r = rect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
      this.mouse.seenAt = this.now;
    });
    canvas.addEventListener('mousedown', (e) => {
      e.preventDefault();
      this.mouse.down = true;
      this.mouse.downAt = this.now;
      this.events.push('press');
    });
    addEventListener('mouseup', () => {
      if (!this.mouse.down) return;
      this.mouse.down = false;
      this.mouse.released = { held: this.now - this.mouse.downAt, x: this.mouse.x, y: this.mouse.y };
    });
  }

  /** Called once a frame with the match clock, in seconds. */
  tick(nowSeconds) {
    this.now = nowSeconds;
  }

  /** The movement vector from the keys, normalised, as {x, y}. */
  moveVector() {
    const k = this.keys;
    let x = 0;
    let y = 0;
    if (k.has('arrowleft') || k.has('a')) x -= 1;
    if (k.has('arrowright') || k.has('d')) x += 1;
    if (k.has('arrowup') || k.has('w')) y -= 1;
    if (k.has('arrowdown') || k.has('s')) y += 1;
    const len = Math.hypot(x, y);
    return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
  }

  get sprint() {
    return this.keys.has('shift');
  }

  get passDown() {
    return this.keys.has('x') || this.keys.has('j');
  }

  get shootDown() {
    return this.keys.has('z') || this.keys.has('k');
  }

  get lungeDown() {
    return this.keys.has('c') || this.keys.has('l');
  }

  /** True while the pointer is fresh enough to be the aim. */
  get mouseAiming() {
    return this.now - this.mouse.seenAt < 2.5;
  }

  /** Take (and clear) the next queued press event, or null. */
  takeEvent() {
    return this.events.length > 0 ? this.events.shift() : null;
  }

  /** Take the mouse-release record, if the button was just let go. */
  takeRelease() {
    const r = this.mouse.released;
    this.mouse.released = null;
    return r;
  }
}
