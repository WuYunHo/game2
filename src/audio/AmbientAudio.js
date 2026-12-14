/**
 * 电影级程序化神圣氛围声景引擎（Web Audio API）
 * - 三张地图专属环境音床（寒山风声 / 古祠低鸣 / 祭坛五声圣乐和声）
 * - 晚唐古铜梵钟（多泛音长余韵）
 * - 细腻脚步声、推开古木门/青铜石门音效、鎏金雕花 UI 轻鸣
 */

export class AmbientAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.initialized = false;
    this.currentProfile = null;
    this.droneNodes = [];
    this.windGain = null;
    this.windFilter = null;
    this.reverbNode = null;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.68;
    this.master.connect(this.ctx.destination);

    this.reverbNode = this._createReverb(3.4, 2.4);
    const reverbGain = this.ctx.createGain();
    reverbGain.gain.value = 0.42;
    this.reverbNode.connect(reverbGain);
    reverbGain.connect(this.master);

    this._setupWindBed();
    this.initialized = true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.68, this.ctx.currentTime, 0.12);
    }
    return this.muted;
  }

  _createReverb(duration, decay) {
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * duration);
    const impulse = this.ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.5;
      }
    }
    const conv = this.ctx.createConvolver();
    conv.buffer = impulse;
    return conv;
  }

  _setupWindBed() {
    const bufferSize = this.ctx.sampleRate * 4;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      output[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = output[i];
      output[i] *= 2.8;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 340;
    this.windFilter.Q.value = 1.6;

    // Gentle LFO breathing on wind filter
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.09;
    lfoGain.gain.value = 110;
    lfo.connect(lfoGain);
    lfoGain.connect(this.windFilter.frequency);
    lfo.start();

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.001;

    noise.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    this.windGain.connect(this.reverbNode);
    noise.start();
  }

  setProfile(profile) {
    this.currentProfile = profile;
    if (!this.initialized || !this.ctx) return;

    const now = this.ctx.currentTime;
    // Fade out previous harmonic pad
    for (const item of this.droneNodes) {
      try {
        item.gain.gain.setTargetAtTime(0.0001, now, 0.7);
        item.osc.stop(now + 2.6);
      } catch {}
    }
    this.droneNodes = [];

    const profiles = {
      courtyard: {
        windLevel: 0.14,
        windFreq: 380,
        notes: [146.83, 220.0, 293.66], // D3, A3, D4
        padGain: 0.022,
      },
      hall: {
        windLevel: 0.055,
        windFreq: 190,
        notes: [110.0, 164.81, 220.0, 329.63], // A2, E3, A3, E4
        padGain: 0.028,
      },
      altar: {
        windLevel: 0.09,
        windFreq: 460,
        notes: [146.83, 220.0, 261.63, 329.63, 440.0], // D3, A3, C4, E4, A4 (Sacred ethereal)
        padGain: 0.032,
      },
    };

    const cfg = profiles[profile] || profiles.courtyard;
    this.windGain.gain.setTargetAtTime(cfg.windLevel, now, 0.9);
    this.windFilter.frequency.setTargetAtTime(cfg.windFreq, now, 1.0);

    cfg.notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = (idx - 1.5) * 3.5;

      filter.type = 'lowpass';
      filter.frequency.value = 680;

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.setTargetAtTime(cfg.padGain / Math.sqrt(cfg.notes.length), now, 1.4);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.reverbNode);
      gain.connect(this.master);
      osc.start(now);

      this.droneNodes.push({ osc, gain });
    });
  }

  playFootstep(surface = 'stone', soft = false) {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.075);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 2.6);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const baseFreq = surface === 'hall' ? 520 : surface === 'altar' ? 780 : 620;
    filter.frequency.value = baseFreq + (Math.random() - 0.5) * 140;
    filter.Q.value = 2.0;

    const gain = this.ctx.createGain();
    gain.gain.value = soft ? 0.055 : 0.09;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    if (surface !== 'courtyard') {
      gain.connect(this.reverbNode);
    }
    src.start(now);
  }

  playSacredBell(pitchScale = 1.0) {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Ancient bronze temple bell partials
    const partials = [
      { mult: 1.0, amp: 0.22, decay: 5.5 },
      { mult: 2.01, amp: 0.12, decay: 4.1 },
      { mult: 2.76, amp: 0.08, decay: 3.0 },
      { mult: 4.07, amp: 0.045, decay: 2.0 },
      { mult: 5.43, amp: 0.025, decay: 1.3 },
    ];
    const baseFreq = 196 * pitchScale;

    partials.forEach((p) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * p.mult, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(p.amp, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);

      osc.connect(gain);
      gain.connect(this.master);
      gain.connect(this.reverbNode);
      osc.start(now);
      osc.stop(now + p.decay + 0.1);
    });
  }

  playDoor(kind = 'wood') {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    if (kind === 'stone') {
      // Heavy ancient bronze/stone rumble
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(64, now);
      osc.frequency.linearRampToValueAtTime(48, now + 0.85);
      filter.type = 'lowpass';
      filter.frequency.value = 180;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      gain.connect(this.reverbNode);
      osc.start(now);
      osc.stop(now + 1.1);
      this.playSacredBell(0.75);
    } else {
      // Creaking weathered shrine wood door + hush
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.55);
      filter.type = 'bandpass';
      filter.frequency.value = 320;
      filter.Q.value = 3.5;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      gain.connect(this.reverbNode);
      osc.start(now);
      osc.stop(now + 0.75);
    }
  }

  playUiChime(type = 'soft') {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs =
      type === 'open'
        ? [587.33, 880.0]
        : type === 'relic'
          ? [523.25, 659.25, 987.77]
          : [659.25];

    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      const t = now + idx * 0.065;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.048, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
      osc.connect(gain);
      gain.connect(this.master);
      gain.connect(this.reverbNode);
      osc.start(t);
      osc.stop(t + 0.7);
    });
  }
}
