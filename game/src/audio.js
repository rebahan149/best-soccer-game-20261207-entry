// LOWTIDE LEAGUE — audio.js
// All sound is synthesised with WebAudio at the moment it is needed; the
// game ships no audio files. A whistle is a warbling square tone, a kick a
// low thump, the post a short metal ping, and the crowd a swell of filtered
// noise that rises on a goal and falls away. M mutes the whole desk.

export class SoundDesk {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.crowdGain = null;
  }

  /** The context is made on the first user gesture, as browsers require. */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.startCrowdBed();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.crowdGain && this.ctx) {
      this.crowdGain.gain.setTargetAtTime(this.muted ? 0 : 0.015, this.ctx.currentTime, 0.2);
    }
    return this.muted;
  }

  /** A looped bed of crowd murmur under everything, very low. */
  startCrowdBed() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // brownish murmur
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = this.muted ? 0 : 0.015;
    src.connect(filter).connect(this.crowdGain).connect(ctx.destination);
    src.start();
  }

  /** One tone with an envelope; the building block of whistle and ping. */
  tone(freq, seconds, type, volume, slideTo, warble) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
    if (warble) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = warble;
      lfoGain.gain.value = freq * 0.06;
      lfo.connect(lfoGain).connect(osc.frequency);
      lfo.start(t0);
      lfo.stop(t0 + seconds);
    }
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds);
  }

  /** A burst of noise with an envelope: thumps, clanks and cheers. */
  noise(seconds, volume, filterFreq, type = 'lowpass') {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const len = Math.ceil(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t0);
  }

  whistle(long = false) {
    this.tone(2350, long ? 0.7 : 0.28, 'square', 0.05, null, 28);
  }

  kick(power = 0.5) {
    this.noise(0.09 + power * 0.08, 0.12 + power * 0.2, 300);
    this.tone(90, 0.1, 'sine', 0.25, 45);
  }

  post() {
    this.tone(1240, 0.35, 'triangle', 0.18, 1180);
    this.tone(1860, 0.22, 'triangle', 0.08, 1800);
  }

  board() {
    this.noise(0.07, 0.1, 900);
  }

  blip() {
    this.tone(660, 0.07, 'sine', 0.08, 880);
  }

  /** The crowd rises: the bed swells and a cheer burst rides over it. */
  cheer(big = true) {
    if (!this.ctx || !this.crowdGain) return;
    const t = this.ctx.currentTime;
    const peak = this.muted ? 0 : big ? 0.11 : 0.05;
    this.crowdGain.gain.cancelScheduledValues(t);
    this.crowdGain.gain.setTargetAtTime(peak, t, 0.08);
    this.crowdGain.gain.setTargetAtTime(this.muted ? 0 : 0.015, t + 1.4, 0.9);
    this.noise(big ? 1.1 : 0.5, big ? 0.2 : 0.08, 1200, 'bandpass');
  }

  /** A low groan when the home crowd's side concedes. */
  groan() {
    this.tone(196, 0.6, 'sawtooth', 0.05, 147);
    this.tone(147, 0.7, 'sawtooth', 0.04, 110);
  }
}
