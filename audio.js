/**
 * IceAudioEngine — Procedural Web Audio API foley synthesizer
 * Generates crisp, crackling ice chips, brittle icicle snaps,
 * crystalline shatters, stress creaks, shard tinkles, and gem chimes.
 */
class IceAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.noiseBuffer = null;
    this.crispNoiseBuffer = null;
    this.enabled = true;
    this.lastTinkleAt = 0;
  }

  unlock() {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();

        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 6;
        this.compressor.attack.value = 0.002;
        this.compressor.release.value = 0.12;

        // High-shelf sparkle EQ for crisp icy clarity
        const sparkleEQ = this.ctx.createBiquadFilter();
        sparkleEQ.type = 'highshelf';
        sparkleEQ.frequency.value = Math.min(3400, this.ctx.sampleRate * 0.42);
        sparkleEQ.gain.value = 4.5;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.enabled ? 0.78 : 0;

        this.compressor.connect(sparkleEQ);
        sparkleEQ.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this._buildNoiseBuffers();
      }

      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } catch {
      this.ctx = null;
    }
  }

  _clampFreq(freq) {
    const nyquist = this.ctx ? this.ctx.sampleRate * 0.45 : 8000;
    return Math.max(40, Math.min(freq, nyquist));
  }

  setEnabled(on) {
    this.enabled = !!on;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.enabled ? 0.78 : 0, this.ctx.currentTime, 0.015);
    }
  }

  _buildNoiseBuffers() {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * 0.5);

    // Standard white noise buffer
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;

    // Sparse impulse/crackle noise buffer (great for brittle ice fractures)
    const cBuf = this.ctx.createBuffer(1, len, sr);
    const cData = cBuf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const r = Math.random();
      if (r < 0.08) {
        cData[i] = (Math.random() * 2 - 1) * 1.0;
      } else if (r < 0.25) {
        cData[i] = (Math.random() * 2 - 1) * 0.35;
      } else {
        cData[i] = (Math.random() * 2 - 1) * 0.06;
      }
    }
    this.crispNoiseBuffer = cBuf;
  }

  _noiseBurst({
    time,
    duration = 0.04,
    gain = 0.25,
    filterType = 'bandpass',
    freq = 4200,
    q = 2.5,
    crisp = false,
  }) {
    if (!this.ctx || !this.compressor || !this.noiseBuffer || !this.crispNoiseBuffer) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = crisp ? this.crispNoiseBuffer : this.noiseBuffer;
      const maxOffset = Math.max(0, src.buffer.duration - duration - 0.03);
      const offset = Math.random() * maxOffset;

      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(this._clampFreq(freq), time);
      filter.Q.setValueAtTime(q, time);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(gain, time + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.compressor);

      src.start(time, offset, duration + 0.01);
      src.stop(time + duration + 0.02);
    } catch {
      // Ignore audio scheduling errors on restricted devices
    }
  }

  _crystalPing({
    time,
    freq = 2800,
    endFreq = null,
    duration = 0.055,
    gain = 0.12,
    type = 'triangle',
  }) {
    if (!this.ctx || !this.compressor) return;
    try {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(this._clampFreq(freq), time);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(this._clampFreq(endFreq), time + duration);
      }

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(gain, time + 0.0025);
      g.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      osc.connect(g);
      g.connect(this.compressor);

      osc.start(time);
      osc.stop(time + duration + 0.01);
    } catch {
      // Ignore audio scheduling errors on restricted devices
    }
  }

  /**
   * Crisp ice pick chip — sharp transient + micro-crackle + crystalline ping
   * @param {number} progress 0..1 damage progress (pitch rises slightly)
   * @param {number} hardness 1=clear ice, 1.3=packed, 1.6=blue ice
   */
  playChip(progress = 0, hardness = 1) {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const pitchScale = 0.92 + progress * 0.32 + (Math.random() - 0.5) * 0.14;

    // 1. Sharp metallic/ice pick impact tap
    this._noiseBurst({
      time: now,
      duration: 0.024,
      gain: 0.34,
      filterType: 'highpass',
      freq: 3600 * pitchScale,
      q: 1.2,
      crisp: false,
    });

    // 2. Brittle ice micro-crackle cluster (2-3 tiny fractures)
    const cracks = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < cracks; i++) {
      const dt = 0.006 + i * (0.009 + Math.random() * 0.008);
      this._noiseBurst({
        time: now + dt,
        duration: 0.022 + Math.random() * 0.018,
        gain: 0.24 - i * 0.05,
        filterType: 'bandpass',
        freq: (2800 + Math.random() * 3800) * pitchScale,
        q: 3.4,
        crisp: true,
      });
    }

    // 3. Crystalline resonant ping
    const baseFreq = (1950 + hardness * 420 + Math.random() * 650) * pitchScale;
    this._crystalPing({
      time: now,
      freq: baseFreq,
      endFreq: baseFreq * 0.86,
      duration: 0.048,
      gain: 0.11,
      type: 'triangle',
    });
    this._crystalPing({
      time: now + 0.003,
      freq: baseFreq * 1.618,
      duration: 0.032,
      gain: 0.06,
      type: 'sine',
    });
  }

  /**
   * Dry brittle icicle SNAP! — sounds like snapping a thick icicle clean off
   */
  playSnap(length = 3) {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const sizeFactor = Math.max(0.75, 1.18 - length * 0.06);

    // Punchy mid-high snap crack
    this._noiseBurst({
      time: now,
      duration: 0.045,
      gain: 0.55,
      filterType: 'bandpass',
      freq: 2200 * sizeFactor,
      q: 1.4,
      crisp: false,
    });

    // Ultra-crisp high-frequency fracture crackle
    this._noiseBurst({
      time: now + 0.004,
      duration: 0.065,
      gain: 0.48,
      filterType: 'highpass',
      freq: 4600,
      q: 1.0,
      crisp: true,
    });

    // Secondary brittle stress crack
    this._noiseBurst({
      time: now + 0.022,
      duration: 0.035,
      gain: 0.3,
      filterType: 'bandpass',
      freq: 5200 * sizeFactor,
      q: 4.0,
      crisp: true,
    });

    // Hollow glassy icicle ring (inharmonic overtones)
    const f1 = (1680 + Math.random() * 340) * sizeFactor;
    this._crystalPing({ time: now, freq: f1, duration: 0.11, gain: 0.16, type: 'sine' });
    this._crystalPing({ time: now + 0.004, freq: f1 * 1.78, duration: 0.085, gain: 0.11, type: 'triangle' });
    this._crystalPing({ time: now + 0.01, freq: f1 * 2.63, duration: 0.06, gain: 0.07, type: 'sine' });
  }

  /**
   * Full crystalline shatter — when an ice block breaks or a falling icicle smashes on impact
   * @param {number} intensity 0.6..2.0
   */
  playShatter(intensity = 1.0) {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const power = Math.min(2.0, Math.max(0.5, intensity));

    // 1. Crisp explosive crunch
    this._noiseBurst({
      time: now,
      duration: 0.075,
      gain: 0.45 * Math.min(1.3, power),
      filterType: 'bandpass',
      freq: 2600 + Math.random() * 600,
      q: 1.1,
      crisp: false,
    });

    this._noiseBurst({
      time: now + 0.005,
      duration: 0.12,
      gain: 0.42 * Math.min(1.3, power),
      filterType: 'highpass',
      freq: 4800,
      q: 0.9,
      crisp: true,
    });

    // 2. Cascading shower of crisp ice shard tinkles & crackles
    const shardCount = Math.floor(6 + power * 5);
    for (let i = 0; i < shardCount; i++) {
      const dt = 0.015 + Math.pow(Math.random(), 1.35) * (0.14 + power * 0.07);
      const freq = 2600 + Math.random() * 5400;
      this._crystalPing({
        time: now + dt,
        freq,
        endFreq: freq * (0.94 + Math.random() * 0.08),
        duration: 0.025 + Math.random() * 0.045,
        gain: (0.045 + Math.random() * 0.055) * Math.min(1.25, power),
        type: i % 2 === 0 ? 'sine' : 'triangle',
      });

      if (i % 2 === 0) {
        this._noiseBurst({
          time: now + dt,
          duration: 0.018 + Math.random() * 0.016,
          gain: 0.16,
          filterType: 'bandpass',
          freq: 3800 + Math.random() * 4200,
          q: 4.5,
          crisp: true,
        });
      }
    }
  }

  /**
   * Heavy frost hammer impact — low icy thud + crisp fracture shockwave
   */
  playHammer() {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    // Deep icy thump
    this._crystalPing({
      time: now,
      freq: 170,
      endFreq: 52,
      duration: 0.13,
      gain: 0.36,
      type: 'triangle',
    });
    // Shockwave ice crackle
    this._noiseBurst({
      time: now + 0.005,
      duration: 0.11,
      gain: 0.46,
      filterType: 'bandpass',
      freq: 3200,
      q: 1.6,
      crisp: true,
    });
    this.playChip(0.7, 1.4);
  }

  /**
   * Soft snowball whoosh
   */
  playThrow() {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this._noiseBurst({
      time: now,
      duration: 0.07,
      gain: 0.18,
      filterType: 'bandpass',
      freq: 1400,
      q: 1.5,
      crisp: false,
    });
  }

  /**
   * Tiny shard bounce tinkle (rate-limited so it stays airy and crisp)
   */
  playTinkle() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastTinkleAt < 0.032) return;
    this.lastTinkleAt = now;

    const freq = 4200 + Math.random() * 3800;
    this._crystalPing({
      time: now,
      freq,
      duration: 0.024,
      gain: 0.035,
      type: 'sine',
    });
  }

  /**
   * Sparkly Minecraft-style chime when freeing a frozen gem
   */
  playGem() {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = [1046.5, 1318.5, 1568.0, 2093.0];
    notes.forEach((n, idx) => {
      this._crystalPing({
        time: now + idx * 0.045,
        freq: n,
        duration: 0.14,
        gain: 0.11,
        type: 'triangle',
      });
    });
  }

  /**
   * Energetic crystalline fanfare when the Frost Hammer unlocks for 10s
   */
  playHammerUnlock() {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1567.98];
    notes.forEach((n, idx) => {
      this._crystalPing({
        time: now + idx * 0.042,
        freq: n,
        duration: 0.18,
        gain: 0.14,
        type: 'triangle',
      });
    });
    this._noiseBurst({
      time: now,
      duration: 0.08,
      gain: 0.25,
      filterType: 'highpass',
      freq: 4500,
      q: 1.0,
      crisp: true,
    });
  }

  /**
   * Subtle crystalline power-down when the 10s Hammer window expires
   */
  playHammerExpire() {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = [783.99, 659.25, 523.25];
    notes.forEach((n, idx) => {
      this._crystalPing({
        time: now + idx * 0.055,
        freq: n,
        duration: 0.12,
        gain: 0.09,
        type: 'sine',
      });
    });
  }

  /**
   * Short dull clink when trying to select locked Hammer
   */
  playLocked() {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    this._crystalPing({
      time: now,
      freq: 220,
      endFreq: 150,
      duration: 0.08,
      gain: 0.14,
      type: 'triangle',
    });
  }
}

window.IceAudioEngine = IceAudioEngine;
