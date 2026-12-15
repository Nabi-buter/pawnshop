// Fully procedural audio: generative music-box score, pad drones, rain, and SFX.
// No audio files — keeps the build tiny and the mood consistent.

class AudioEngine {
  ctx: AudioContext | null = null;
  master!: GainNode;
  music!: GainNode;
  sfx!: GainNode;
  amb!: GainNode;
  reverb!: ConvolverNode;
  rainNode: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  noise!: AudioBuffer;
  private musicTimer: number | null = null;
  private step = 0;
  private chord = 0;
  vol = { master: 0.8, music: 0.55, sfx: 0.8 };
  mood: 'night' | 'title' | 'dawn' = 'title';

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.music = ctx.createGain();
    this.sfx = ctx.createGain();
    this.amb = ctx.createGain();
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.impulse(2.8, 2.2);
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    this.reverb.connect(wet).connect(this.master);
    for (const g of [this.music, this.sfx, this.amb]) {
      g.connect(this.master);
    }
    this.music.connect(this.reverb);
    this.sfx.connect(this.reverb);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.applyVolumes();
    this.startMusic();
  }

  applyVolumes() {
    if (!this.ctx) return;
    this.master.gain.value = this.vol.master;
    this.music.gain.value = this.vol.music * 0.5;
    this.sfx.gain.value = this.vol.sfx * 0.6;
    this.amb.gain.value = this.vol.music * 0.5;
  }

  private impulse(sec: number, decay: number) {
    const ctx = this.ctx!;
    const len = ctx.sampleRate * sec;
    const b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }

  private tone(freq: number, t: number, dur: number, opts: { type?: OscillatorType; vol?: number; attack?: number; dest?: AudioNode; detune?: number; glide?: number } = {}) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = opts.type ?? 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (opts.glide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * opts.glide), t + dur);
    if (opts.detune) o.detune.value = opts.detune;
    const a = opts.attack ?? 0.005;
    const v = opts.vol ?? 0.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(opts.dest ?? this.sfx);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private noiseBurst(t: number, dur: number, opts: { freq?: number; q?: number; vol?: number; type?: BiquadFilterType; dest?: AudioNode } = {}) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = opts.type ?? 'bandpass';
    f.frequency.value = opts.freq ?? 2000;
    f.Q.value = opts.q ?? 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(opts.vol ?? 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(opts.dest ?? this.sfx);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  // ── music ──────────────────────────────────────────
  // A minor-ish progression with a music-box lead. Chords as semitone offsets from A2.
  private progressions = {
    night: [[0, 7, 12, 15], [-4, 3, 8, 12], [3, 10, 15, 19], [-2, 5, 10, 14]],
    title: [[0, 7, 12, 15], [5, 12, 17, 20], [-4, 3, 8, 12], [-5, 2, 7, 11]],
    dawn: [[3, 10, 15, 19], [8, 15, 20, 24], [5, 12, 17, 21], [10, 17, 22, 26]],
  };
  private hz(semi: number) {
    return 110 * Math.pow(2, semi / 12);
  }
  setMood(m: 'night' | 'title' | 'dawn') {
    this.mood = m;
  }
  startMusic() {
    if (this.musicTimer) return;
    const beat = 0.5; // seconds per step
    let next = this.ctx!.currentTime + 0.2;
    const tick = () => {
      if (!this.ctx) return;
      while (next < this.ctx.currentTime + 0.6) {
        this.musicStep(next, beat);
        next += beat;
      }
    };
    this.musicTimer = window.setInterval(tick, 120);
  }
  private musicStep(t: number, beat: number) {
    const prog = this.progressions[this.mood];
    const ch = prog[this.chord % prog.length];
    const pos = this.step % 16;
    if (pos === 0) {
      // pad chord
      for (const n of ch.slice(0, 3)) {
        for (const dt of [-6, 6]) this.tone(this.hz(n), t, beat * 16 + 1.5, { type: 'triangle', vol: 0.028, attack: 2.2, dest: this.music, detune: dt });
      }
      this.tone(this.hz(ch[0] - 12), t, beat * 16, { type: 'sine', vol: 0.06, attack: 1.5, dest: this.music });
    }
    // music box: sparse arpeggiated notes from the chord in upper octaves
    const density = this.mood === 'title' ? 0.45 : this.mood === 'dawn' ? 0.55 : 0.32;
    const pattern = [1, 0, 0.4, 0, 0.8, 0, 0.3, 0.2, 1, 0, 0.5, 0, 0.7, 0.2, 0.3, 0];
    if (Math.random() < pattern[pos] * density * 1.6) {
      const pool = [...ch.map((n) => n + 24), ...ch.map((n) => n + 36)];
      const n = pool[Math.floor(Math.random() * pool.length)];
      const f = this.hz(n);
      this.tone(f, t, 1.6, { vol: 0.07, dest: this.music });
      this.tone(f * 4.01, t, 0.35, { vol: 0.012, dest: this.music });
    }
    // soft clock tick in the night
    if (this.mood === 'night' && pos % 2 === 0) this.noiseBurst(t, 0.03, { freq: pos % 4 === 0 ? 3200 : 2600, q: 8, vol: 0.025, dest: this.amb });
    this.step++;
    if (this.step % 16 === 0) this.chord++;
  }

  rain(on: boolean) {
    if (!this.ctx) return;
    if (on && !this.rainNode) {
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 1400;
      const f2 = ctx.createBiquadFilter();
      f2.type = 'highpass';
      f2.frequency.value = 300;
      const g = ctx.createGain();
      g.gain.value = 0;
      g.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 2);
      src.connect(f).connect(f2).connect(g).connect(this.amb);
      src.start();
      this.rainNode = { src, gain: g };
    } else if (!on && this.rainNode) {
      const r = this.rainNode;
      r.gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 1.5);
      r.src.stop(this.ctx.currentTime + 1.6);
      this.rainNode = null;
    }
  }

  // ── sfx ────────────────────────────────────────────
  private now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }
  play(name: Sfx, arg = 0) {
    if (!this.ctx) return;
    const t = this.now();
    switch (name) {
      case 'door':
        for (const [f, d] of [[1318, 0], [1760, 0.12], [1318, 0.5]] as const) {
          this.tone(f, t + d, 1.4, { vol: 0.12 });
          this.tone(f * 2.76, t + d, 0.6, { vol: 0.03 });
        }
        break;
      case 'coin':
        for (let i = 0; i < 3; i++) {
          this.tone(2400 + Math.random() * 600, t + i * 0.06, 0.25, { type: 'triangle', vol: 0.08 });
          this.tone(3800 + Math.random() * 400, t + i * 0.06, 0.12, { vol: 0.03 });
        }
        break;
      case 'coins':
        for (let i = 0; i < 9; i++) this.tone(2000 + Math.random() * 1600, t + i * 0.05 + Math.random() * 0.03, 0.2, { type: 'triangle', vol: 0.06 });
        break;
      case 'discover': {
        const notes = [0, 4, 7, 12, 16];
        notes.forEach((n, i) => {
          this.tone(880 * Math.pow(2, n / 12), t + i * 0.07, 1.2, { vol: 0.09 });
          this.tone(880 * Math.pow(2, (n + 12) / 12), t + i * 0.07, 0.4, { vol: 0.02 });
        });
        break;
      }
      case 'bad':
        this.tone(140, t, 0.5, { type: 'sawtooth', vol: 0.05, glide: 0.6 });
        this.tone(147, t, 0.5, { type: 'sawtooth', vol: 0.05, glide: 0.6 });
        break;
      case 'legend': {
        const seq = [0, 7, 12, 16, 19, 24];
        seq.forEach((n, i) => {
          this.tone(440 * Math.pow(2, n / 12), t + i * 0.11, 2.4, { vol: 0.08 });
          this.tone(220 * Math.pow(2, n / 12), t + i * 0.11, 2.4, { type: 'triangle', vol: 0.03 });
        });
        break;
      }
      case 'click':
        this.noiseBurst(t, 0.03, { freq: 3000, q: 4, vol: 0.12 });
        break;
      case 'hover':
        this.tone(1800, t, 0.05, { vol: 0.015 });
        break;
      case 'paper':
        this.noiseBurst(t, 0.25, { freq: 4500, q: 0.7, vol: 0.08 });
        this.noiseBurst(t + 0.12, 0.2, { freq: 3500, q: 0.7, vol: 0.06 });
        break;
      case 'stamp':
        this.tone(90, t, 0.25, { vol: 0.25, glide: 0.5 });
        this.noiseBurst(t, 0.1, { freq: 800, q: 1, vol: 0.2 });
        break;
      case 'bell': {
        const f = 520 + arg * 400;
        this.tone(f, t, 2.2, { vol: 0.1 });
        this.tone(f * 2.41, t, 1.2, { vol: 0.04 });
        this.tone(f * 3.9, t, 0.6, { vol: 0.02 });
        break;
      }
      case 'curse':
        this.tone(110, t, 1.4, { type: 'sawtooth', vol: 0.04, glide: 0.7 });
        this.tone(116.5, t, 1.4, { type: 'sawtooth', vol: 0.04, glide: 0.7 });
        this.noiseBurst(t, 1, { freq: 300, q: 2, vol: 0.08 });
        break;
      case 'ghost':
        this.tone(660, t, 1.8, { vol: 0.05, attack: 0.4, glide: 1.5 });
        this.tone(990, t + 0.2, 1.6, { vol: 0.03, attack: 0.4, glide: 0.8 });
        break;
      case 'scale':
        this.tone(300, t, 0.15, { type: 'triangle', vol: 0.08 });
        this.tone(220, t + 0.25, 0.15, { type: 'triangle', vol: 0.06 });
        this.tone(260, t + 0.5, 0.2, { type: 'triangle', vol: 0.06 });
        break;
      case 'purr':
        for (let i = 0; i < 8; i++) this.noiseBurst(t + i * 0.09, 0.08, { freq: 120, q: 3, vol: 0.25, type: 'lowpass' });
        this.tone(1400, t + 0.7, 0.3, { vol: 0.02, glide: 1.3 });
        break;
      case 'hiss':
        this.noiseBurst(t, 0.6, { freq: 5000, q: 0.6, vol: 0.12 });
        break;
      case 'scan':
        this.tone(1200 + arg * 600, t, 0.06, { vol: 0.01 });
        break;
      case 'leave':
        this.tone(330, t, 0.3, { vol: 0.05, glide: 0.7 });
        break;
      case 'clock':
        for (let i = 0; i < 5; i++) {
          this.tone(392, t + i * 0.9, 2.5, { vol: 0.1 });
          this.tone(196, t + i * 0.9, 2.5, { type: 'triangle', vol: 0.05 });
        }
        break;
      case 'type':
        this.tone(700 + Math.random() * 200, t, 0.02, { type: 'square', vol: 0.008 });
        break;
      case 'open':
        this.tone(500, t, 0.12, { vol: 0.05, glide: 1.6 });
        break;
    }
  }
}

export type Sfx =
  | 'door' | 'coin' | 'coins' | 'discover' | 'bad' | 'legend' | 'click' | 'hover' | 'paper' | 'stamp' | 'bell' | 'curse' | 'ghost'
  | 'scale' | 'purr' | 'hiss' | 'scan' | 'leave' | 'clock' | 'type' | 'open';

export const audio = new AudioEngine();
