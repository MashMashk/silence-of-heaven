// Процедурный звук (Web Audio): ветер, шаги по снегу, колокола, скрип дерева, музыкальная шкатулка.
export class GameAudio {
  constructor() {
    this.ctx = null;
    this.volume = 0.7;
    this.muted = false;
    this.nextBell = 25;
    this.nextCreak = 14;
    this.t = 0;
    this.musicTimer = null;
    this.windGain = null;
  }
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch (e) {
      this.ctx = null;
      return;
    }
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume;
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp);
    comp.connect(ctx.destination);
    // шум
    const len = ctx.sampleRate * 4;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.0555;
      b1 = 0.985 * b1 + w * 0.0321;
      b2 = 0.95 * b2 + w * 0.1538;
      d[i] = (b0 + b1 + b2 + w * 0.1) * 0.35;
    }
    // реверберация
    this.reverb = ctx.createConvolver();
    const il = ctx.sampleRate * 3.2;
    const ir = ctx.createBuffer(2, il, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const ch = ir.getChannelData(c);
      for (let i = 0; i < il; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / il, 2.8);
    }
    this.reverb.buffer = ir;
    this.revGain = ctx.createGain();
    this.revGain.gain.value = 0.55;
    this.reverb.connect(this.revGain);
    this.revGain.connect(this.master);
    this.startWind();
  }
  startWind() {
    const ctx = this.ctx;
    for (const cfg of [{ f: 380, q: 0.7, g: 0.5, lf: 0.07 }, { f: 900, q: 1.4, g: 0.22, lf: 0.11 }]) {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      src.playbackRate.value = 0.8 + Math.random() * 0.3;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = cfg.f;
      bp.Q.value = cfg.q;
      const g = ctx.createGain();
      g.gain.value = cfg.g * 0.35;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = cfg.lf;
      const lg = ctx.createGain();
      lg.gain.value = cfg.g * 0.28;
      lfo.connect(lg);
      lg.connect(g.gain);
      const lfo2 = ctx.createOscillator();
      lfo2.frequency.value = cfg.lf * 0.6;
      const lg2 = ctx.createGain();
      lg2.gain.value = cfg.f * 0.35;
      lfo2.connect(lg2);
      lg2.connect(bp.frequency);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      src.start();
      lfo.start();
      lfo2.start();
    }
  }
  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : v, this.ctx.currentTime, 0.05);
  }
  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.05);
  }
  footstep(run) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 1.6 + Math.random() * 0.6;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1500 + Math.random() * 900;
    bp.Q.value = 0.8;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 500;
    const g = ctx.createGain();
    const amp = (run ? 0.9 : 0.6) * (0.8 + Math.random() * 0.4);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + (run ? 0.17 : 0.22));
    src.connect(bp);
    bp.connect(hp);
    hp.connect(g);
    g.connect(this.master);
    src.start(t, Math.random() * 3, 0.3);
    // глухой хруст
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(95, t);
    o.frequency.exponentialRampToValueAtTime(50, t + 0.1);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.12, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    o.connect(og);
    og.connect(this.master);
    o.start(t);
    o.stop(t + 0.14);
  }
  bell(strikes = 3) {
    const ctx = this.ctx;
    if (!ctx) return;
    const base = 196 * (Math.random() > 0.5 ? 1 : 0.89);
    const ratios = [1, 2.0, 2.4, 3.0, 4.15, 5.4];
    const gains = [0.5, 0.35, 0.22, 0.16, 0.09, 0.05];
    for (let s = 0; s < strikes; s++) {
      const t0 = ctx.currentTime + s * 3.1;
      ratios.forEach((r, i) => {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = base * r * (1 + (Math.random() - 0.5) * 0.002);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t0);
        g.gain.linearRampToValueAtTime(gains[i] * 0.22, t0 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 6.5 / (1 + i * 0.5));
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 1800;
        o.connect(g);
        g.connect(lp);
        lp.connect(this.master);
        lp.connect(this.reverb);
        o.start(t0);
        o.stop(t0 + 7);
      });
    }
  }
  creak(strength = 1) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    const f0 = 70 + Math.random() * 40;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.linearRampToValueAtTime(f0 * (1.4 + Math.random() * 0.5), t + 0.5);
    o.frequency.linearRampToValueAtTime(f0 * 0.9, t + 0.9);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 420;
    bp.Q.value = 5;
    const tr = ctx.createOscillator();
    tr.frequency.value = 28;
    const tg = ctx.createGain();
    tg.gain.value = 0.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.07 * strength, t + 0.12);
    g.gain.linearRampToValueAtTime(0.03 * strength, t + 0.6);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 1.0);
    tr.connect(tg);
    tg.connect(g.gain);
    o.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    g.connect(this.reverb);
    o.start(t);
    tr.start(t);
    o.stop(t + 1.05);
    tr.stop(t + 1.05);
  }
  knock() {
    const ctx = this.ctx;
    if (!ctx) return;
    for (let i = 0; i < 3; i++) {
      const t = ctx.currentTime + i * 0.28 + (i === 2 ? 0.1 : 0);
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(55, t + 0.1);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.5, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.connect(g);
      g.connect(this.master);
      g.connect(this.reverb);
      o.start(t);
      o.stop(t + 0.2);
    }
  }
  click() {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(1800, t);
    o.frequency.exponentialRampToValueAtTime(600, t + 0.03);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + 0.06);
  }
  startMusicBox() {
    if (!this.ctx || this.musicTimer) return;
    // вальс в ля миноре
    const N = { A4: 440, B4: 493.9, C5: 523.3, D5: 587.3, E5: 659.3, F5: 698.5, G5: 784, A5: 880, E4: 329.6, A3: 220, C4: 261.6, D4: 293.7, G4: 392 };
    const mel = ['E5', 'D5', 'C5', 'B4', 'C5', 'A4', null, 'A4', 'C5', 'E5', 'A5', 'G5', 'F5', 'E5', null, 'C5', 'E5', 'D5', 'C5', 'B4', 'C5', 'G4', null, 'A4'];
    const bass = ['A3', null, null, 'E4', null, null, 'A3', null, null, 'E4', null, null, 'D4', null, null, 'A3', null, null, 'E4', null, null, 'A3', null, null];
    let i = 0;
    const tick = () => {
      const ctx = this.ctx;
      const t = ctx.currentTime + 0.05;
      const n = mel[i % mel.length], b = bass[i % bass.length];
      for (const [name, vol, dur] of [[n, 0.09, 1.6], [b, 0.06, 1.2]]) {
        if (!name) continue;
        const f = N[name];
        for (const [m, gv] of [[1, 1], [2.76, 0.18], [5.4, 0.07]]) {
          const o = ctx.createOscillator();
          o.type = 'sine';
          o.frequency.value = f * m;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(vol * gv, t + 0.004);
          g.gain.exponentialRampToValueAtTime(0.0002, t + dur / (m > 1 ? 2 : 1));
          o.connect(g);
          g.connect(this.master);
          g.connect(this.reverb);
          o.start(t);
          o.stop(t + dur + 0.05);
        }
      }
      i++;
    };
    tick();
    this.musicTimer = setInterval(tick, 430);
  }
  stopMusicBox() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = null;
  }
  update(dt, active) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.t += dt;
    if (!active) return;
    if (this.t > this.nextBell) {
      this.bell(2 + ((Math.random() * 3) | 0));
      this.nextBell = this.t + 55 + Math.random() * 50;
    }
    if (this.t > this.nextCreak) {
      this.creak(0.45);
      this.nextCreak = this.t + 14 + Math.random() * 26;
    }
  }
  dispose() {
    this.stopMusicBox();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
