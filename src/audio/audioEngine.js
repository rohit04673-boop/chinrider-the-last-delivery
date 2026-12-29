// Original procedural Web Audio API sound & music engine for CHINRIDER
// Zero copyrighted audio; safe for commercial deployment.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.engineGain = null;
    this.rainGain = null;

    this.volumes = {
      master: 0.78,
      music: 0.58,
      sfx: 0.8
    };
    this.muted = false;
    this.unlocked = false;

    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.musicTimer = null;
    this.currentTheme = null;
    this.stepIdx = 0;
  }

  unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this._applyVolumes();
      this._initEngine();
      this._initRainAmbience();
      this._initWindAmbience();
      this._initSurfaceAudio();
      this.unlocked = true;
      if (this.currentTheme) this.playTheme(this.currentTheme);
    } catch {}
  }

  _initWindAmbience() {
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'lowpass';
    this.windFilter.frequency.value = 320;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;

    noise.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.sfxGain);
    noise.start();
  }

  updateListener(x, y, z, heading) {
    if (!this.ctx || !this.ctx.listener) return;
    const l = this.ctx.listener;
    if (l.positionX) {
      l.positionX.value = x;
      l.positionY.value = y;
      l.positionZ.value = z;
      l.forwardX.value = -Math.sin(heading);
      l.forwardY.value = 0;
      l.forwardZ.value = -Math.cos(heading);
      l.upX.value = 0;
      l.upY.value = 1;
      l.upZ.value = 0;
    }
  }

  _initSurfaceAudio() {
    const bufferSize = this.ctx.sampleRate * 1.5;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    this.surfaceFilter = this.ctx.createBiquadFilter();
    this.surfaceFilter.type = 'bandpass';
    this.surfaceFilter.frequency.value = 340;
    this.surfaceFilter.Q.value = 1.1;

    this.surfaceGain = this.ctx.createGain();
    this.surfaceGain.gain.value = 0;

    if (this.ctx.createStereoPanner) {
      this.surfacePanner = this.ctx.createStereoPanner();
      noise.connect(this.surfaceFilter);
      this.surfaceFilter.connect(this.surfaceGain);
      this.surfaceGain.connect(this.surfacePanner);
      this.surfacePanner.connect(this.sfxGain);
    } else {
      noise.connect(this.surfaceFilter);
      this.surfaceFilter.connect(this.surfaceGain);
      this.surfaceGain.connect(this.sfxGain);
    }
    noise.start();
  }

  _applyVolumes() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volumes.master, now, 0.06);
    this.musicGain.gain.setTargetAtTime(this.volumes.music, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.volumes.sfx, now, 0.08);
  }

  setVolume(channel, value) {
    this.volumes[channel] = Math.max(0, Math.min(1, value));
    this._applyVolumes();
  }

  setMuted(muted) {
    this.muted = muted;
    this._applyVolumes();
  }

  _initEngine() {
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;

    this.engineOsc1 = this.ctx.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc1.frequency.value = 58;

    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.value = 116;

    this.engineOsc1.connect(filter);
    this.engineOsc2.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.sfxGain);

    this.engineOsc1.start();
    this.engineOsc2.start();
    this.engineFilter = filter;
  }

  _initRainAmbience() {
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.6;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    filter.Q.value = 0.6;

    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;

    noise.connect(filter);
    filter.connect(this.rainGain);
    this.rainGain.connect(this.sfxGain);
    noise.start();
  }

  updateBike(rpm, speed, isPlaying, isRaining, surface = 'asphalt', pan = 0) {
    if (!this.unlocked || !this.engineGain) return;
    const now = this.ctx.currentTime;
    const targetEngine = isPlaying ? 0.08 + Math.min(0.11, Math.abs(speed) * 0.004) : 0.0;
    this.engineGain.gain.setTargetAtTime(targetEngine, now, 0.08);
    const baseFreq = 42 + (rpm / 9800) * 145;
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(280 + (rpm / 9800) * 900, now, 0.06);

    const targetRain = isRaining ? 0.11 : 0.0;
    this.rainGain.gain.setTargetAtTime(targetRain, now, 0.25);

    // Speed-proportional wind rush
    if (this.windGain && this.windFilter) {
      const spd = Math.abs(speed);
      const wGain = isPlaying ? Math.min(0.09, Math.max(0, (spd - 4) * 0.0035)) : 0;
      this.windGain.gain.setTargetAtTime(wGain, now, 0.12);
      this.windFilter.frequency.setTargetAtTime(240 + spd * 38, now, 0.12);
    }

    // Spatial surface-reactive rolling sound (asphalt / dirt 'mitti' / water 'paani' / steel)
    if (this.surfaceGain && this.surfaceFilter) {
      const moving = isPlaying && Math.abs(speed) > 1.2;
      const intensity = moving ? Math.min(0.085, Math.abs(speed) * 0.0032) : 0;
      let freq = 360;
      let q = 0.9;
      if (surface === 'water') {
        freq = 1650;
        q = 0.7;
      } else if (surface === 'dirt') {
        freq = 195;
        q = 1.6;
      } else if (surface === 'steel') {
        freq = 920;
        q = 4.2;
      }
      this.surfaceFilter.frequency.setTargetAtTime(freq, now, 0.08);
      this.surfaceFilter.Q.setTargetAtTime(q, now, 0.08);
      this.surfaceGain.gain.setTargetAtTime(intensity * (surface === 'water' ? 1.5 : 1.0), now, 0.1);
      if (this.surfacePanner) {
        this.surfacePanner.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, pan)), now, 0.08);
      }
    }
  }

  _playNote(freq, duration, { type = 'sine', gain = 0.14, attack = 0.03, release = 0.4, filterFreq = 2200 } = {}) {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = filterFreq;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration + release);
    osc.connect(f);
    f.connect(g);
    g.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + duration + release + 0.05);
  }

  playTheme(theme) {
    this.currentTheme = theme;
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (!this.unlocked) return;
    this.stepIdx = 0;

    if (theme === 'intro') {
      // Cinematic atmospheric pad + subtle Indian pentatonic melody
      const melody = [220, 261.63, 293.66, 329.63, 392.0, 329.63, 293.66, 261.63];
      this.musicTimer = setInterval(() => {
        const n = melody[this.stepIdx % melody.length];
        if (this.stepIdx % 4 === 0) {
          this._playNote(110, 2.2, { type: 'sawtooth', gain: 0.055, attack: 0.5, release: 1.4, filterFreq: 380 });
          this._playNote(164.81, 2.2, { type: 'triangle', gain: 0.045, attack: 0.6, release: 1.2, filterFreq: 520 });
        }
        this._playNote(n, 0.7, { type: 'triangle', gain: 0.08, attack: 0.05, release: 0.8, filterFreq: 1400 });
        this.stepIdx++;
      }, 950);
    } else if (theme === 'gameplay') {
      // Energetic urban pulse
      const bass = [82.41, 82.41, 98.0, 82.41, 73.42, 73.42, 98.0, 110.0];
      const lead = [329.63, 0, 392.0, 329.63, 293.66, 0, 392.0, 440.0];
      this.musicTimer = setInterval(() => {
        const i = this.stepIdx % 8;
        this._playNote(bass[i], 0.24, { type: 'sawtooth', gain: 0.065, attack: 0.01, release: 0.16, filterFreq: 320 });
        if (lead[i] > 0) {
          this._playNote(lead[i], 0.18, { type: 'triangle', gain: 0.045, attack: 0.02, release: 0.22, filterFreq: 1600 });
        }
        this.stepIdx++;
      }, 360);
    } else if (theme === 'ending') {
      // Emotional piano + atmospheric strings + soft distant pulse
      const chords = [
        [220.0, 261.63, 329.63], // Am
        [174.61, 220.0, 261.63], // F
        [196.0, 246.94, 293.66], // G
        [164.81, 196.0, 246.94]  // Em
      ];
      const piano = [440.0, 523.25, 493.88, 392.0, 329.63, 392.0, 440.0, 523.25];
      this.musicTimer = setInterval(() => {
        const c = chords[Math.floor(this.stepIdx / 2) % chords.length];
        if (this.stepIdx % 2 === 0) {
          // Lush string swell
          c.forEach((f) => {
            this._playNote(f, 2.6, { type: 'sawtooth', gain: 0.032, attack: 0.75, release: 1.8, filterFreq: 680 });
          });
        }
        // Expressive piano arpeggio note
        const pn = piano[this.stepIdx % piano.length];
        this._playNote(pn, 0.9, { type: 'sine', gain: 0.095, attack: 0.02, release: 1.4, filterFreq: 1900 });
        this._playNote(pn * 0.5, 1.1, { type: 'triangle', gain: 0.04, attack: 0.02, release: 1.5, filterFreq: 1100 });
        this.stepIdx++;
      }, 1150);
    }
  }

  stopTheme() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  playCollision(intensity = 0.6) {
    if (!this.unlocked) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.28);
    g.gain.setValueAtTime(0.28 * intensity, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  playHorn() {
    if (!this.unlocked) return;
    const now = this.ctx.currentTime;
    // Classic dual-tone Indian vehicle horn
    [410, 515].forEach((freq) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = freq * 1.8;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.06, now + 0.02);
      g.gain.setValueAtTime(0.06, now + 0.22);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(f);
      f.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.32);
    });
  }

  playNotification() {
    if (!this.unlocked) return;
    const notes = [587.33, 880.0];
    notes.forEach((n, i) => {
      setTimeout(() => {
        this._playNote(n, 0.22, { type: 'sine', gain: 0.14, attack: 0.01, release: 0.3 });
      }, i * 110);
    });
  }

  playPickup() {
    if (!this.unlocked) return;
    [523.25, 659.25, 783.99].forEach((n, i) => {
      setTimeout(() => {
        this._playNote(n, 0.25, { type: 'triangle', gain: 0.14, attack: 0.01, release: 0.35 });
      }, i * 95);
    });
  }

  playSuccess() {
    if (!this.unlocked) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => {
      setTimeout(() => {
        this._playNote(n, 0.45, { type: 'triangle', gain: 0.15, attack: 0.02, release: 0.7 });
      }, i * 115);
    });
  }
}
