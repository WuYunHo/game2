/**
 * 《残唐烬 · 折塔问心》声景与机关音效适配器
 * 复用程序化唐风声景引擎（./AmbientAudio.js），
 * 并补充五声音阶石磬机关咔哒声、视错觉接缝共鸣泛音、镇心石印与莲台绽放音效。
 */
import { AmbientAudio } from './AmbientAudio.js';

// Tang-dynasty moody pentatonic frequencies (D minor / Yo-like ancient scale)
const PENTA = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33, 698.46, 783.99];

export class MonumentAudio {
  constructor() {
    this.base = new AmbientAudio();
    this.ready = false;
    this.lastTickMs = 0;
  }

  init() {
    try {
      this.base.init();
      this.ready = true;
    } catch {
      this.ready = false;
    }
  }

  get muted() {
    return this.base.muted;
  }

  toggleMute() {
    if (!this.ready) this.init();
    if (!this.ready) return true;
    return this.base.toggleMute();
  }

  setRealm(profile) {
    if (!this.ready) return;
    try {
      this.base.setProfile(profile);
    } catch {
      // ignore if profile unrecognized
    }
  }

  setVow(vowId) {
    if (!this.ready) return;
    try {
      this.base.setVowAtmosphere(vowId);
    } catch {
      // ignore
    }
  }

  playStart() {
    this.init();
    if (!this.ready) return;
    this.base.playExperienceStart();
  }

  playChapterReveal(profile) {
    if (!this.ready) return;
    this.base.playAreaReveal(profile);
  }

  playStep(profile = 'courtyard') {
    if (!this.ready) return;
    this.base.playFootstep(profile, true);
  }

  playUi(type = 'soft') {
    if (!this.ready) return;
    this.base.playUiChime(type);
  }

  playTone(freq, duration = 0.7, gainPeak = 0.08, delay = 0, type = 'triangle') {
    if (!this.ready || this.muted || !this.base.ctx) return;
    const ctx = this.base.ctx;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    const dest = this.base.sfxBus || this.base.master || ctx.destination;
    g.connect(dest);
    if (this.base.reverbSend) {
      const rg = ctx.createGain();
      rg.gain.value = 0.42;
      g.connect(rg);
      rg.connect(this.base.reverbSend);
    }
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  /** Tactile jade/stone ratchet tick as player drags a wheel or slider */
  playMechanismTick(stepIndex = 0) {
    const now = performance.now();
    if (now - this.lastTickMs < 65) return;
    this.lastTickMs = now;
    const f = PENTA[Math.abs(stepIndex) % 5];
    this.playTone(f * 0.5, 0.22, 0.07, 0, 'sine');
    this.playTone(f, 0.14, 0.04, 0.01, 'triangle');
  }

  /** Soft heavy stone snap when releasing a mechanism */
  playMechanismSnap(stepIndex = 0) {
    if (!this.ready || this.muted) return;
    const f = PENTA[Math.abs(stepIndex) % 5];
    this.playTone(92, 0.26, 0.09, 0, 'sine');
    this.playTone(f, 0.45, 0.055, 0.02, 'triangle');
  }

  /** Ethereal two-note jade-chime harmonic when an optical-illusion bridge locks together! */
  playIllusionConnect() {
    if (!this.ready || this.muted) return;
    this.playTone(PENTA[4], 1.15, 0.065, 0.0, 'sine');
    this.playTone(PENTA[6], 1.45, 0.055, 0.09, 'sine');
    this.playTone(PENTA[7], 1.8, 0.032, 0.18, 'triangle');
  }

  /** Subtle muted clunk when trying to rotate a tilting block the traveler is standing on */
  playBlocked() {
    this.playTone(138, 0.18, 0.06, 0, 'triangle');
    this.playTone(118, 0.22, 0.05, 0.06, 'sine');
  }

  /** Diamond pressure switch activation + rising stone rumble */
  playSwitchSeal() {
    if (!this.ready || this.muted) return;
    this.base.playDoor('stone');
    this.playTone(PENTA[0], 0.9, 0.075, 0.04, 'triangle');
    this.playTone(PENTA[3], 1.2, 0.07, 0.16, 'sine');
    this.playTone(PENTA[5], 1.5, 0.06, 0.28, 'sine');
  }

  /** Sacred lotus altar bloom & bronze bell toll */
  playAltarBloom() {
    if (!this.ready || this.muted) return;
    this.base.playSacredBell(0.96, { gain: 0.9 });
    [0, 2, 3, 5, 7].forEach((idx, i) => {
      this.playTone(PENTA[idx], 1.8, 0.055, 0.12 + i * 0.11, 'sine');
    });
  }

  playVowInscribe(vowId) {
    if (!this.ready || this.muted) return;
    this.base.playVowInscribe(vowId);
  }

  _playNoiseBurst({ duration = 0.14, freq = 900, q = 2.0, gainPeak = 0.12, delay = 0, endFreq = null, type = 'bandpass' } = {}) {
    if (!this.ready || this.muted || !this.base.ctx) return;
    const ctx = this.base.ctx;
    const now = ctx.currentTime + delay;
    const len = Math.max(128, Math.floor(ctx.sampleRate * duration));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = type;
    filt.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) filt.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    filt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filt);
    filt.connect(g);
    const dest = this.base.sfxBus || this.base.master || ctx.destination;
    g.connect(dest);
    if (this.base.reverbSend) {
      const rg = ctx.createGain();
      rg.gain.value = 0.35;
      g.connect(rg);
      rg.connect(this.base.reverbSend);
    }
    src.start(now);
    src.stop(now + duration + 0.03);
  }

  playWinchEngage() {
    if (!this.ready || this.muted) return;
    this.playTone(520, 0.12, 0.055, 0, 'triangle');
    this.playTone(780, 0.16, 0.038, 0.04, 'sine');
    this._playNoiseBurst({ duration: 0.06, freq: 1800, q: 4, gainPeak: 0.06 });
  }

  playWinchLocked() {
    if (!this.ready || this.muted) return;
    try { this.base.playChainRattle(); } catch {}
    this.playBlocked();
  }

  playWinchRatchet(step = 0) {
    if (!this.ready || this.muted) return;
    this.playMechanismTick(step);
    this._playNoiseBurst({ duration: 0.075, freq: 640 + (Math.abs(step) % 3) * 140, q: 3.5, gainPeak: 0.085 });
  }

  playArmorStep() {
    if (!this.ready || this.muted) return;
    this.playTone(84, 0.14, 0.09, 0, 'sine');
    this._playNoiseBurst({ duration: 0.06, freq: 1450, q: 5, gainPeak: 0.045, delay: 0.015 });
  }

  playBowDraw() {
    if (!this.ready || this.muted || !this.base.ctx) return;
    const ctx = this.base.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.34);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(900, now);
    f.Q.value = 4.5;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.06, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    osc.connect(f);
    f.connect(g);
    g.connect(this.base.sfxBus || this.base.master || ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  playBowFire() {
    if (!this.ready || this.muted) return;
    this._playNoiseBurst({ duration: 0.14, freq: 2600, endFreq: 520, q: 2.2, gainPeak: 0.14 });
    this.playTone(210, 0.1, 0.06, 0, 'triangle');
  }

  playSlashKill() {
    if (!this.ready || this.muted) return;
    try { this.base.playSwordDraw(); } catch {}
    try { this.base.playTempleDrum(0.75, 0.95); } catch {}
    this._playNoiseBurst({ duration: 0.16, freq: 3200, endFreq: 680, q: 1.8, gainPeak: 0.16 });
  }

  playCrushKill() {
    if (!this.ready || this.muted) return;
    try { this.base.playDoor('stone'); } catch {}
    try { this.base.playTempleDrum(0.52, 1.25); } catch {}
    this._playNoiseBurst({ duration: 0.32, freq: 380, endFreq: 90, q: 1.1, gainPeak: 0.22, type: 'lowpass' });
  }

  playFallKill() {
    if (!this.ready || this.muted) return;
    this._playNoiseBurst({ duration: 0.42, freq: 920, endFreq: 180, q: 1.6, gainPeak: 0.11 });
    this.playTone(130, 0.22, 0.055, 0.36, 'triangle');
    this._playNoiseBurst({ duration: 0.16, freq: 1100, q: 2.5, gainPeak: 0.07, delay: 0.38 });
  }

  playFireIgnite() {
    if (!this.ready || this.muted) return;
    this._playNoiseBurst({ duration: 0.72, freq: 240, endFreq: 1400, q: 0.9, gainPeak: 0.24, type: 'bandpass' });
    this._playNoiseBurst({ duration: 0.45, freq: 2200, endFreq: 700, q: 1.8, gainPeak: 0.12, delay: 0.12 });
    try { this.base.playTempleDrum(0.62, 0.85); } catch {}
  }

  /** Chapter 3 signature: tinnitus drop + shattering iron chains + solemn bronze bell */
  playChainShatter() {
    if (!this.ready || this.muted) return;
    try { this.base.playChainRattle(); } catch {}
    this.playTone(2480, 1.35, 0.028, 0.0, 'sine');
    this.playTone(62, 0.9, 0.18, 0.02, 'sine');
    this._playNoiseBurst({ duration: 0.55, freq: 2800, endFreq: 320, q: 1.5, gainPeak: 0.2, delay: 0.05 });
    setTimeout(() => {
      if (!this.ready || this.muted) return;
      try { this.base.playSacredBell(0.76, { gain: 1.05 }); } catch {}
      this.playIllusionConnect();
    }, 420);
  }

  playWarHorn() {
    if (!this.ready || this.muted) return;
    try { this.base.playWarHorn(); } catch {}
  }

  playLampIgnite() {
    if (!this.ready || this.muted) return;
    try {
      this.base.playLampIgnite();
      this.base.setLampLit(true);
    } catch {}
  }

  playRelicGrant(id) {
    if (!this.ready || this.muted) return;
    try { this.base.playRelicGrant(id); } catch {}
  }

  playDialogueTick(tone = 'solemn') {
    if (!this.ready || this.muted) return;
    try { this.base.playDialogueTick(tone); } catch {}
  }

  playCrimsonActivate() {
    if (!this.ready || this.muted) return;
    try { this.base.playTempleDrum(0.48, 1.15, 0); } catch {}
    try { this.base.playTempleDrum(0.44, 0.9, 0.16); } catch {}
    this.playTone(72, 0.55, 0.12, 0, 'sawtooth');
  }

  playPebbleToss() {
    if (!this.ready || this.muted) return;
    this.playTone(1180, 0.07, 0.065, 0.05, 'triangle');
    this.playTone(940, 0.06, 0.045, 0.13, 'triangle');
  }

  playAllyCounter() {
    if (!this.ready || this.muted) return;
    try { this.base.playChainRattle(); } catch {}
    try { this.base.playTempleDrum(0.65, 1.15); } catch {}
    this._playNoiseBurst({ duration: 0.18, freq: 1400, endFreq: 320, q: 2, gainPeak: 0.16 });
  }

  playPlayerDie() {
    if (!this.ready || this.muted) return;
    try { this.base.playSwordDraw(); } catch {}
    try { this.base.playTempleDrum(0.38, 1.35); } catch {}
    this.playTone(110, 0.9, 0.12, 0.05, 'sine');
  }

  playGateGrind() {
    if (!this.ready || this.muted) return;
    this._playNoiseBurst({ duration: 0.12, freq: 260, endFreq: 180, q: 2.2, gainPeak: 0.14 });
    this.playTone(68, 0.18, 0.08, 0, 'sawtooth');
  }

  playGateSlam() {
    if (!this.ready || this.muted) return;
    try { this.base.playDoor('stone'); } catch {}
    try { this.base.playTempleDrum(0.36, 1.5); } catch {}
    this._playNoiseBurst({ duration: 0.65, freq: 240, endFreq: 45, q: 0.9, gainPeak: 0.3, type: 'lowpass' });
  }
}
