/**
 * 电影级程序化暗黑唐风声景与厚重音效引擎（Web Audio API）
 * - 完整母线母带链：暖低频搁架 EQ + 高频削刺 + 模拟磁带软饱和 + 动态总线压缩
 * - 实体古刹声学混响：立体声石柱早期反射 + 预延迟 + 暗调低通阻尼长尾（随三张地图动态变化空间感）
 * - 多层立体声环境声场：深沉山风低频压迫 + 孤刹檐隙寒风 + 地下低鸣 + 续灯微火噼啪 + 心境共鸣
 * - 厚重实体音效库：
 *   · 晚唐多吨铸铜梵钟（撞木重击 + 铜体 FM 激振 + 次倍频深嗡 + 自然双频拍振）
 *   · 古刹暮鼓 / 镇世大鼓（张皮下潜冲击 + 鼓腔低频共鸣）
 *   · 三材质厚重脚步（足跟次低频实锤 + 石板/空心木殿/湿润巨岩质感 + 碎砾与衣袂重量）
 *   · 纵跃 / 轻功踏风二段跃 / 随坠速加权的沉重双足落地 / 俯身衣料声
 *   · 厚重古木祠门（铁环脱扣 + 干木门轴粘滑吱呀 + 门槛摩擦 + 落位闷响）
 *   · 莲纹青铜石门（地震级锁栓震动 + 巨石碾磨轰鸣 + 青铜共振 + 深谷梵钟）
 *   · 墨玉石磬/编钟/古琴质感 UI 交互、遗物专属材质收录、点亮青铜盏、祭坛三心境史诗铭刻
 */

export class AmbientAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.masterPre = null;
    this.heavyBus = null;
    this.sfxBus = null;
    this.ambientBus = null;
    this.ambientDuckGain = null;

    this.reverbSend = null;
    this.reverbPreDelay = null;
    this.reverbNode = null;
    this.reverbReturn = null;
    this.reverbLP = null;

    this.muted = false;
    this.initialized = false;
    this.currentProfile = 'courtyard';
    this.lampLit = false;
    this.activeVow = null;

    // Continuous ambient nodes
    this.droneNodes = [];
    this.windLowGain = null;
    this.windLowFilter = null;
    this.windHighGain = null;
    this.windHighFilter = null;
    this.subRoomGain = null;
    this.subRoomOsc = null;
    this.hearthGain = null;

    // Reusable noise buffers
    this._noiseWhite = null;
    this._noisePink = null;
    this._noiseBrown = null;
    this._noiseGravel = null;

    // Subtle organic variation & throttling state
    this._stepParity = 0;
    this._lastTickTime = 0;
    this._lastLampIgniteTime = 0;
    this._ambientAccentTimer = null;
    this._crackleTimer = null;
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

    // 1. Pre-generate shared noise buffers (zero runtime allocation stutter)
    this._buildNoiseBuffers();

    // 2. Master mastering chain:
    //    masterPre -> lowShelf(+3.8dB@115Hz) -> presenceTame(-2.2dB@3.2kHz)
    //              -> warmSaturator -> masterCompressor -> masterGain -> destination
    this.masterPre = this.ctx.createGain();
    this.masterPre.gain.value = 1.0;

    const lowShelf = this.ctx.createBiquadFilter();
    lowShelf.type = 'lowshelf';
    lowShelf.frequency.value = 115;
    lowShelf.gain.value = 3.8;

    const presenceTame = this.ctx.createBiquadFilter();
    presenceTame.type = 'peaking';
    presenceTame.frequency.value = 3200;
    presenceTame.Q.value = 1.1;
    presenceTame.gain.value = -2.2;

    const warmSaturator = this._createSaturator(1.38);

    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 14;
    compressor.ratio.value = 4.2;
    compressor.attack.value = 0.008;
    compressor.release.value = 0.19;

    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.86;

    this.masterPre.connect(lowShelf);
    lowShelf.connect(presenceTame);
    presenceTame.connect(warmSaturator);
    warmSaturator.connect(compressor);
    compressor.connect(this.master);
    this.master.connect(this.ctx.destination);

    // 3. Dedicated buses
    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = 1.0;
    this.sfxBus.connect(this.masterPre);

    // Heavy impact bus with richer analog thickness for bells, drums, doors, landings, vows
    this.heavyBus = this.ctx.createGain();
    this.heavyBus.gain.value = 1.0;
    const heavySat = this._createSaturator(2.05);
    const heavyWarm = this.ctx.createBiquadFilter();
    heavyWarm.type = 'lowshelf';
    heavyWarm.frequency.value = 140;
    heavyWarm.gain.value = 2.6;
    this.heavyBus.connect(heavyWarm);
    heavyWarm.connect(heavySat);
    heavySat.connect(this.masterPre);

    // Ambient bus with automatic subtle ducking on monumental impacts
    this.ambientBus = this.ctx.createGain();
    this.ambientBus.gain.value = 1.0;
    this.ambientDuckGain = this.ctx.createGain();
    this.ambientDuckGain.gain.value = 1.0;
    this.ambientBus.connect(this.ambientDuckGain);
    this.ambientDuckGain.connect(this.masterPre);

    // 4. Sculpted Dark Stone Monastery / Mountain Chasm Reverb
    this.reverbSend = this.ctx.createGain();
    this.reverbSend.gain.value = 1.0;

    this.reverbPreDelay = this.ctx.createDelay(0.15);
    this.reverbPreDelay.delayTime.value = 0.028;

    this.reverbNode = this._createCathedralReverb(4.3);

    const reverbHP = this.ctx.createBiquadFilter();
    reverbHP.type = 'highpass';
    reverbHP.frequency.value = 42;

    this.reverbLP = this.ctx.createBiquadFilter();
    this.reverbLP.type = 'lowpass';
    this.reverbLP.frequency.value = 2150;

    const reverbBody = this.ctx.createBiquadFilter();
    reverbBody.type = 'peaking';
    reverbBody.frequency.value = 165;
    reverbBody.Q.value = 0.9;
    reverbBody.gain.value = 3.2;

    this.reverbReturn = this.ctx.createGain();
    this.reverbReturn.gain.value = 0.48;

    this.reverbSend.connect(this.reverbPreDelay);
    this.reverbPreDelay.connect(this.reverbNode);
    this.reverbNode.connect(reverbHP);
    reverbHP.connect(this.reverbLP);
    this.reverbLP.connect(reverbBody);
    reverbBody.connect(this.reverbReturn);
    this.reverbReturn.connect(this.masterPre);

    // 5. Setup continuous multi-layered wind & room-pressure bed
    this._setupWindAndRoomBed();
    this._startAmbientSchedulers();

    this.initialized = true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.86, now, 0.1);
      if (!this.muted) {
        this.playUiChime('soft');
      }
    }
    return this.muted;
  }

  /* ============================================================================
   * Internal DSP Utilities
   * ========================================================================== */

  _createSaturator(drive = 1.5) {
    const shaper = this.ctx.createWaveShaper();
    const samples = 1024;
    const curve = new Float32Array(samples);
    const norm = Math.tanh(drive);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      // Slight asymmetry adds warm even harmonics (tube/bronze character)
      const shaped = Math.tanh(drive * (x + 0.04 * x * x)) / norm;
      curve[i] = Math.max(-1, Math.min(1, shaped));
    }
    shaper.curve = curve;
    shaper.oversample = '2x';
    return shaper;
  }

  _createPanner(pan = 0) {
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      return panner;
    }
    return this.ctx.createGain();
  }

  _buildNoiseBuffers() {
    const sr = this.ctx.sampleRate;

    // 1) Stereo White Noise (3s)
    const wLen = sr * 3;
    this._noiseWhite = this.ctx.createBuffer(2, wLen, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = this._noiseWhite.getChannelData(ch);
      for (let i = 0; i < wLen; i++) d[i] = Math.random() * 2 - 1;
    }

    // 2) Stereo Pink Noise (4s, Paul Kellet filter - warm & natural)
    const pLen = sr * 4;
    this._noisePink = this.ctx.createBuffer(2, pLen, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = this._noisePink.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < pLen; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        d[i] = Math.max(-0.98, Math.min(0.98, (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.115));
        b6 = white * 0.115926;
      }
    }

    // 3) Stereo Brown Noise (5s, deep tectonic/wind rumble)
    const bLen = sr * 5;
    this._noiseBrown = this.ctx.createBuffer(2, bLen, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = this._noiseBrown.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < bLen; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.022 * white) / 1.022;
        d[i] = Math.max(-1, Math.min(1, last * 3.1));
      }
    }

    // 4) Granular Grit / Gravel / Crackle Buffer (2s)
    const gLen = sr * 2;
    this._noiseGravel = this.ctx.createBuffer(1, gLen, sr);
    const gd = this._noiseGravel.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < gLen; i++) {
      const r = Math.random();
      let sample = 0;
      if (r > 0.986) {
        sample = (Math.random() * 2 - 1) * (0.65 + Math.random() * 0.35);
      } else if (r > 0.93) {
        sample = (Math.random() * 2 - 1) * 0.22;
      } else {
        sample = (Math.random() * 2 - 1) * 0.05;
      }
      lp = lp * 0.45 + sample * 0.55;
      gd[i] = lp;
    }
  }

  _createCathedralReverb(duration = 4.3) {
    const sr = this.ctx.sampleRate;
    const length = Math.floor(sr * duration);
    const impulse = this.ctx.createBuffer(2, length, sr);

    // Distinct asymmetric stone-pillar / sanctuary early reflections (seconds, amp)
    const earlyRefs = [
      [
        { t: 0.014, a: 0.48 },
        { t: 0.027, a: 0.36 },
        { t: 0.045, a: 0.28 },
        { t: 0.068, a: 0.22 },
        { t: 0.094, a: 0.16 },
      ],
      [
        { t: 0.018, a: 0.46 },
        { t: 0.033, a: 0.34 },
        { t: 0.054, a: 0.27 },
        { t: 0.079, a: 0.20 },
        { t: 0.106, a: 0.15 },
      ],
    ];

    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lowState = 0;
      let midState = 0;

      for (let i = 0; i < length; i++) {
        const progress = i / length;
        const white = Math.random() * 2 - 1;

        // Low frequency dark body (resonates deeply & long in stone vaults)
        lowState = lowState * 0.945 + white * 0.055;
        const lowEnv = Math.pow(1 - progress, 1.85);

        // Mid-high shimmer (absorbed faster by ancient wood, stone, mist)
        midState = midState * 0.72 + white * 0.28;
        const midEnv = Math.pow(1 - progress, 3.35);

        // Gentle fade-in over first 18ms so diffuse tail never smears dry transient
        const onset = Math.min(1, i / (sr * 0.018));
        data[i] = (lowState * lowEnv * 1.45 + midState * midEnv * 0.38) * onset;
      }

      // Stamp warm sculpted early stone reflections
      for (const ref of earlyRefs[ch]) {
        const idx = Math.floor(ref.t * sr);
        for (let k = 0; k < 24 && idx + k < length; k++) {
          const decay = Math.exp(-k / 7);
          const sign = k % 2 === 0 ? 1 : -0.6;
          data[idx + k] += ref.a * decay * sign * 0.42;
        }
      }
    }

    const conv = this.ctx.createConvolver();
    conv.buffer = impulse;
    return conv;
  }

  _duckAmbient(depth = 0.62, holdSec = 0.45, releaseSec = 0.85) {
    if (!this.ambientDuckGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const param = this.ambientDuckGain.gain;
    param.cancelScheduledValues(now);
    param.setTargetAtTime(depth, now, 0.035);
    param.setTargetAtTime(1.0, now + holdSec, releaseSec);
  }

  _createNoiseSource(buffer, loop = false, offsetRandom = true) {
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = loop;
    const offset = offsetRandom && !loop ? Math.random() * Math.max(0.1, buffer.duration - 0.6) : 0;
    return { src, offset };
  }

  _isReady() {
    return this.initialized && this.ctx && !this.muted;
  }

  /* ============================================================================
   * Continuous Multi-Layered Environmental Soundscape
   * ========================================================================== */

  _setupWindAndRoomBed() {
    // 1. Deep Low-Frequency Wind Rumble (stereo brown noise -> modulated lowpass)
    const lowNoise = this.ctx.createBufferSource();
    lowNoise.buffer = this._noiseBrown;
    lowNoise.loop = true;

    this.windLowFilter = this.ctx.createBiquadFilter();
    this.windLowFilter.type = 'lowpass';
    this.windLowFilter.frequency.value = 170;
    this.windLowFilter.Q.value = 0.9;

    const lfoLow = this.ctx.createOscillator();
    const lfoLowGain = this.ctx.createGain();
    lfoLow.frequency.value = 0.065;
    lfoLowGain.gain.value = 58;
    lfoLow.connect(lfoLowGain);
    lfoLowGain.connect(this.windLowFilter.frequency);
    lfoLow.start();

    this.windLowGain = this.ctx.createGain();
    this.windLowGain.gain.value = 0.001;

    lowNoise.connect(this.windLowFilter);
    this.windLowFilter.connect(this.windLowGain);
    this.windLowGain.connect(this.ambientBus);
    lowNoise.start();

    // 2. Desolate High Eave / Cypress Draft (stereo pink noise -> resonant drifting bandpass)
    const highNoise = this.ctx.createBufferSource();
    highNoise.buffer = this._noisePink;
    highNoise.loop = true;

    this.windHighFilter = this.ctx.createBiquadFilter();
    this.windHighFilter.type = 'bandpass';
    this.windHighFilter.frequency.value = 440;
    this.windHighFilter.Q.value = 3.1;

    const lfoHigh = this.ctx.createOscillator();
    const lfoHighGain = this.ctx.createGain();
    lfoHigh.frequency.value = 0.11;
    lfoHighGain.gain.value = 145;
    lfoHigh.connect(lfoHighGain);
    lfoHighGain.connect(this.windHighFilter.frequency);
    lfoHigh.start();

    const windPan = this._createPanner(0);
    if (windPan.pan) {
      const panLfo = this.ctx.createOscillator();
      const panDepth = this.ctx.createGain();
      panLfo.frequency.value = 0.045;
      panDepth.gain.value = 0.42;
      panLfo.connect(panDepth);
      panDepth.connect(windPan.pan);
      panLfo.start();
    }

    this.windHighGain = this.ctx.createGain();
    this.windHighGain.gain.value = 0.001;

    highNoise.connect(this.windHighFilter);
    this.windHighFilter.connect(this.windHighGain);
    this.windHighGain.connect(windPan);
    windPan.connect(this.ambientBus);
    windPan.connect(this.reverbSend);
    highNoise.start();

    // 3. Subtle Sub-Bass Architectural Pressure Tone (gives headphones deep physical space)
    this.subRoomOsc = this.ctx.createOscillator();
    this.subRoomOsc.type = 'sine';
    this.subRoomOsc.frequency.value = 55.0;

    const subBreath = this.ctx.createGain();
    subBreath.gain.value = 0.86;

    const subLfo = this.ctx.createOscillator();
    const subLfoGain = this.ctx.createGain();
    subLfo.frequency.value = 0.08;
    subLfoGain.gain.value = 0.14;
    subLfo.connect(subLfoGain);
    subLfoGain.connect(subBreath.gain);
    subLfo.start();

    this.subRoomGain = this.ctx.createGain();
    this.subRoomGain.gain.value = 0.0001;

    this.subRoomOsc.connect(subBreath);
    subBreath.connect(this.subRoomGain);
    this.subRoomGain.connect(this.ambientBus);
    this.subRoomOsc.start();

    // 4. Subtle Oil-Lamp Hearth Warmth Layer (activates in 'hall' when lampLit is true)
    const hearthNoise = this.ctx.createBufferSource();
    hearthNoise.buffer = this._noiseBrown;
    hearthNoise.loop = true;

    const hearthBP = this.ctx.createBiquadFilter();
    hearthBP.type = 'bandpass';
    hearthBP.frequency.value = 260;
    hearthBP.Q.value = 1.4;

    this.hearthGain = this.ctx.createGain();
    this.hearthGain.gain.value = 0.0001;

    hearthNoise.connect(hearthBP);
    hearthBP.connect(this.hearthGain);
    this.hearthGain.connect(this.ambientBus);
    hearthNoise.start();
  }

  _startAmbientSchedulers() {
    // Sparse atmospheric world breaths (every 10-16s)
    const scheduleAccent = () => {
      const delay = 10000 + Math.random() * 7000;
      this._ambientAccentTimer = setTimeout(() => {
        if (this._isReady() && this.ctx.state === 'running') {
          this._playSubtleEnvironmentBreath();
        }
        scheduleAccent();
      }, delay);
    };
    scheduleAccent();

    // Warm oil-lamp wick crackle when inside lit ancient shrine
    const scheduleCrackle = () => {
      const delay = 420 + Math.random() * 1450;
      this._crackleTimer = setTimeout(() => {
        if (this._isReady() && this.ctx.state === 'running' && this.currentProfile === 'hall' && this.lampLit) {
          this._playHearthCrackle();
        }
        scheduleCrackle();
      }, delay);
    };
    scheduleCrackle();
  }

  _playSubtleEnvironmentBreath() {
    const now = this.ctx.currentTime;
    if (this.currentProfile === 'courtyard') {
      // Distant desolate mountain gust sweeping past stone wall
      const { src, offset } = this._createNoiseSource(this._noisePink);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(220, now);
      bp.frequency.exponentialRampToValueAtTime(540, now + 1.4);
      bp.frequency.exponentialRampToValueAtTime(190, now + 3.4);
      bp.Q.value = 3.8;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.036, now + 1.3);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.5);

      const pan = this._createPanner((Math.random() - 0.5) * 1.1);
      src.connect(bp);
      bp.connect(gain);
      gain.connect(pan);
      pan.connect(this.reverbSend);
      src.start(now, offset, 3.6);
    } else if (this.currentProfile === 'hall') {
      // Distant weathered roof-beam slow timber settle
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(92 + Math.random() * 18, now);
      osc.frequency.exponentialRampToValueAtTime(66, now + 0.52);

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 260;
      bp.Q.value = 5.5;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.016, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.56);

      const pan = this._createPanner((Math.random() - 0.5) * 1.3);
      osc.connect(bp);
      bp.connect(gain);
      gain.connect(pan);
      pan.connect(this.reverbSend);
      osc.start(now);
      osc.stop(now + 0.6);
    } else if (this.currentProfile === 'altar') {
      // Deep far-off sky-rift monolith resonance breath
      const base = this.activeVow === 'ember' ? 65.4 : this.activeVow === 'godless' ? 82.4 : 73.42;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(base * 2, now);
      osc.frequency.linearRampToValueAtTime(base * 1.98, now + 3.6);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 310;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.028, now + 1.5);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.8);

      const pan = this._createPanner((Math.random() - 0.5) * 0.8);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(pan);
      pan.connect(this.reverbSend);
      osc.start(now);
      osc.stop(now + 3.9);
    }
  }

  _playHearthCrackle() {
    const now = this.ctx.currentTime;
    const { src, offset } = this._createNoiseSource(this._noiseGravel);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400 + Math.random() * 1400;
    bp.Q.value = 2.6;

    const gain = this.ctx.createGain();
    const peak = 0.015 + Math.random() * 0.022;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045 + Math.random() * 0.04);

    const pan = this._createPanner((Math.random() - 0.5) * 0.4);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(pan);
    pan.connect(this.ambientBus);
    pan.connect(this.reverbSend);
    src.start(now, offset, 0.12);
  }

  setProfile(profile, options = {}) {
    this.currentProfile = profile || 'courtyard';
    if (options.lampLit !== undefined) this.lampLit = !!options.lampLit;
    if (options.activeVow !== undefined) this.activeVow = options.activeVow;
    if (!this.initialized || !this.ctx) return;

    const now = this.ctx.currentTime;

    // Fade out previous harmonic pad smoothly
    for (const item of this.droneNodes) {
      try {
        item.gain.gain.cancelScheduledValues(now);
        item.gain.gain.setTargetAtTime(0.0001, now, 0.75);
        item.oscA.stop(now + 2.8);
        if (item.oscB) item.oscB.stop(now + 2.8);
        if (item.lfo) item.lfo.stop(now + 2.8);
      } catch {}
    }
    this.droneNodes = [];

    // Vow-tinted altar chords
    let altarNotes = [73.42, 110.0, 146.83, 220.0, 261.63, 329.63]; // D2, A2, D3, A3, C4, E4
    if (this.activeVow === 'guardian') {
      altarNotes = [73.42, 110.0, 146.83, 220.0, 293.66, 329.63]; // Luminous open fifths + ninth
    } else if (this.activeVow === 'ember') {
      altarNotes = [65.41, 73.42, 110.0, 146.83, 233.08, 293.66]; // Deep smoldering dark minor
    } else if (this.activeVow === 'godless') {
      altarNotes = [73.42, 110.0, 146.83, 220.0, 261.63]; // Stark austere hollow cold
    }

    const profiles = {
      courtyard: {
        windLow: 0.22,
        windLowFreq: 175,
        windHigh: 0.082,
        windHighFreq: 420,
        windHighQ: 2.8,
        subFreq: 73.42, // D2
        subLevel: 0.055,
        reverbReturn: 0.42,
        reverbLP: 2250,
        notes: [73.42, 146.83, 220.0, 293.66], // D2, D3, A3, D4
        padGain: 0.042,
        padCutoff: 520,
      },
      hall: {
        windLow: 0.11,
        windLowFreq: 120,
        windHigh: 0.026,
        windHighFreq: 250,
        windHighQ: 3.6,
        subFreq: 55.0, // A1 - brooding enclosed wooden-stone chamber
        subLevel: 0.072,
        reverbReturn: 0.58,
        reverbLP: 1780,
        notes: [55.0, 110.0, 164.81, 220.0, 261.63], // A1, A2, E3, A3, C4
        padGain: 0.048,
        padCutoff: 440,
      },
      altar: {
        windLow: 0.18,
        windLowFreq: 145,
        windHigh: 0.062,
        windHighFreq: 510,
        windHighQ: 4.0,
        subFreq: 55.0,
        subLevel: 0.088,
        reverbReturn: 0.78,
        reverbLP: 2450,
        notes: altarNotes,
        padGain: 0.058,
        padCutoff: 640,
      },
      burial: {
        windLow: 0.28,
        windLowFreq: 155,
        windHigh: 0.115,
        windHighFreq: 355,
        windHighQ: 2.3,
        subFreq: 65.41, // C2 bleak wasteland dread
        subLevel: 0.064,
        reverbReturn: 0.44,
        reverbLP: 1850,
        notes: [65.41, 98.0, 146.83, 185.0, 220.0], // Bleak Huainan marsh minor
        padGain: 0.044,
        padCutoff: 410,
      },
      temple: {
        windLow: 0.14,
        windLowFreq: 112,
        windHigh: 0.046,
        windHighFreq: 280,
        windHighQ: 3.4,
        subFreq: 55.0, // A1 cold empty temple gloom
        subLevel: 0.078,
        reverbReturn: 0.62,
        reverbLP: 1680,
        notes: [55.0, 110.0, 130.81, 164.81, 220.0], // Mournful A-minor stillness
        padGain: 0.046,
        padCutoff: 390,
      },
      ambush: {
        windLow: 0.25,
        windLowFreq: 138,
        windHigh: 0.095,
        windHighFreq: 440,
        windHighQ: 2.6,
        subFreq: 49.0, // G1/D2 heavy pre-battle tension
        subLevel: 0.105,
        reverbReturn: 0.56,
        reverbLP: 1920,
        notes: [55.0, 73.42, 110.0, 146.83, 155.56], // Dark D-minor b2 confrontation drone
        padGain: 0.062,
        padCutoff: 510,
      },
    };

    const cfg = profiles[this.currentProfile] || profiles.courtyard;

    // Smoothly morph spatial acoustics & wind layers
    this.windLowGain.gain.setTargetAtTime(cfg.windLow, now, 1.0);
    this.windLowFilter.frequency.setTargetAtTime(cfg.windLowFreq, now, 1.1);
    this.windHighGain.gain.setTargetAtTime(cfg.windHigh, now, 1.0);
    this.windHighFilter.frequency.setTargetAtTime(cfg.windHighFreq, now, 1.1);
    this.windHighFilter.Q.setTargetAtTime(cfg.windHighQ, now, 1.1);

    this.subRoomOsc.frequency.setTargetAtTime(cfg.subFreq, now, 1.2);
    this.subRoomGain.gain.setTargetAtTime(cfg.subLevel, now, 1.2);

    this.reverbReturn.gain.setTargetAtTime(cfg.reverbReturn, now, 0.9);
    this.reverbLP.frequency.setTargetAtTime(cfg.reverbLP, now, 0.9);

    this._syncHearthBed(now);

    // Build rich detuned stereo bowed/organ dark drone voices
    cfg.notes.forEach((freq, idx) => {
      const oscA = this.ctx.createOscillator();
      const oscB = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      const pan = this._createPanner(
        idx === 0 ? 0 : (idx % 2 === 0 ? -1 : 1) * Math.min(0.55, 0.18 + idx * 0.09)
      );

      const isBass = freq < 120;
      oscA.type = isBass ? 'triangle' : 'sawtooth';
      oscB.type = isBass ? 'sine' : 'triangle';

      oscA.frequency.value = freq;
      oscB.frequency.value = freq;
      oscA.detune.value = -4.2 - idx * 0.7;
      oscB.detune.value = 4.6 + idx * 0.8;

      filter.type = 'lowpass';
      filter.frequency.value = isBass ? 240 : cfg.padCutoff + idx * 40;
      filter.Q.value = isBass ? 0.7 : 1.4;

      // Slow organic harmonic breathing on filter cutoff
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 0.05 + idx * 0.017;
      lfoGain.gain.value = isBass ? 38 : 115;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start(now);

      // Weight lower fundamentals higher so the bed feels genuinely deep
      const weight = isBass ? 1.45 : Math.max(0.55, 1.05 - idx * 0.12);
      const targetGain = (cfg.padGain * weight) / Math.sqrt(cfg.notes.length);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.setTargetAtTime(targetGain, now, 1.5);

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      gain.connect(pan);
      pan.connect(this.ambientBus);
      pan.connect(this.reverbSend);

      oscA.start(now);
      oscB.start(now);

      this.droneNodes.push({ oscA, oscB, gain, lfo });
    });
  }

  _syncHearthBed(now = this.ctx ? this.ctx.currentTime : 0) {
    if (!this.hearthGain || !this.ctx) return;
    let level = 0.0001;
    if (this.currentProfile === 'hall' && this.lampLit) level = 0.058;
    else if (this.currentProfile === 'temple') level = 0.048;
    else if (this.currentProfile === 'ambush') level = 0.095;
    this.hearthGain.gain.setTargetAtTime(level, now, 1.0);
  }

  setLampLit(lit) {
    this.lampLit = !!lit;
    if (this.initialized && this.ctx) {
      this._syncHearthBed(this.ctx.currentTime);
    }
  }

  setVowAtmosphere(vowId) {
    this.activeVow = vowId;
    if (this.initialized && this.ctx && this.currentProfile === 'altar') {
      // Gently morph the altar drone into the inscribed vow's timbre
      this.setProfile('altar', { lampLit: this.lampLit, activeVow: vowId });
    }
  }

  /* ============================================================================
   * Character Movement Foley (Heavy, Grounded, Surface-Aware)
   * ========================================================================== */

  playFootstep(surface = 'courtyard', soft = false) {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    this._stepParity = 1 - this._stepParity;

    // Slight alternating left/right foot & organic pitch/pan variance
    const pitchVar = 0.92 + Math.random() * 0.16;
    const heelBias = this._stepParity === 0 ? 1.0 : 0.91;
    const pan = this._createPanner((this._stepParity === 0 ? -0.07 : 0.07) + (Math.random() - 0.5) * 0.04);
    pan.connect(this.sfxBus);

    // Surface physical profiles
    const surf = {
      courtyard: {
        thudStart: 138,
        thudEnd: 42,
        thudDur: 0.082,
        thudAmp: 0.30,
        bodyFreq: 390,
        bodyQ: 1.8,
        bodyAmp: 0.17,
        gritFreq: 2150,
        gritAmp: 0.14,
        revSend: 0.16,
      },
      hall: {
        thudStart: 118,
        thudEnd: 46,
        thudDur: 0.105,
        thudAmp: 0.34,
        bodyFreq: 185, // Hollow ancient timber floor resonance!
        bodyQ: 3.4,
        bodyAmp: 0.24,
        gritFreq: 1350,
        gritAmp: 0.085,
        revSend: 0.42,
      },
      altar: {
        thudStart: 152,
        thudEnd: 38,
        thudDur: 0.095,
        thudAmp: 0.36,
        bodyFreq: 280, // Dense cold granite monolith
        bodyQ: 2.3,
        bodyAmp: 0.21,
        gritFreq: 1850,
        gritAmp: 0.125,
        revSend: 0.56,
      },
      burial_mound: {
        thudStart: 126,
        thudEnd: 36,
        thudDur: 0.09,
        thudAmp: 0.31,
        bodyFreq: 310, // Wet muddy flagstones & dry gravel
        bodyQ: 1.6,
        bodyAmp: 0.19,
        gritFreq: 2350,
        gritAmp: 0.16,
        revSend: 0.18,
      },
      ruined_temple: {
        thudStart: 146,
        thudEnd: 40,
        thudDur: 0.098,
        thudAmp: 0.35,
        bodyFreq: 255, // Cracked ancient stone tiles & dust
        bodyQ: 2.5,
        bodyAmp: 0.22,
        gritFreq: 1920,
        gritAmp: 0.135,
        revSend: 0.48,
      },
    }[surface] || {
      thudStart: 138,
      thudEnd: 42,
      thudDur: 0.082,
      thudAmp: 0.30,
      bodyFreq: 390,
      bodyQ: 1.8,
      bodyAmp: 0.17,
      gritFreq: 2150,
      gritAmp: 0.14,
      revSend: 0.16,
    };

    const softScale = soft ? 0.54 : 1.0;

    // Layer 1: Grounded Boot Heel Sub-Thud (physical weight!)
    const thudOsc = this.ctx.createOscillator();
    thudOsc.type = 'sine';
    thudOsc.frequency.setValueAtTime(surf.thudStart * pitchVar, now);
    thudOsc.frequency.exponentialRampToValueAtTime(surf.thudEnd * pitchVar, now + surf.thudDur);

    const thudGain = this.ctx.createGain();
    const thudPeak = surf.thudAmp * heelBias * softScale;
    thudGain.gain.setValueAtTime(0.0001, now);
    thudGain.gain.linearRampToValueAtTime(thudPeak, now + 0.005);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + surf.thudDur + 0.025);

    thudOsc.connect(thudGain);
    thudGain.connect(pan);
    thudOsc.start(now);
    thudOsc.stop(now + surf.thudDur + 0.04);

    // Layer 2: Surface Resonant Body Knock (stone slab / hollow temple timber)
    const { src: bodySrc, offset: bodyOff } = this._createNoiseSource(this._noisePink);
    const bodyFilter = this.ctx.createBiquadFilter();
    bodyFilter.type = 'bandpass';
    bodyFilter.frequency.value = surf.bodyFreq * pitchVar;
    bodyFilter.Q.value = surf.bodyQ;

    const bodyGain = this.ctx.createGain();
    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(surf.bodyAmp * heelBias * softScale, now + 0.006);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

    bodySrc.connect(bodyFilter);
    bodyFilter.connect(bodyGain);
    bodyGain.connect(pan);

    if (surf.revSend > 0.05) {
      const revTap = this.ctx.createGain();
      revTap.gain.value = surf.revSend * softScale;
      bodyGain.connect(revTap);
      thudGain.connect(revTap);
      revTap.connect(this.reverbSend);
    }
    bodySrc.start(now, bodyOff, 0.12);

    // Layer 3: Staggered Toe-Roll Grit / Pine Needles / Dust Scuff (+11ms)
    const gritT = now + 0.011;
    const { src: gritSrc, offset: gritOff } = this._createNoiseSource(this._noiseGravel);
    const gritFilter = this.ctx.createBiquadFilter();
    gritFilter.type = 'bandpass';
    gritFilter.frequency.value = surf.gritFreq * (0.88 + Math.random() * 0.24);
    gritFilter.Q.value = 1.6;

    const gritGain = this.ctx.createGain();
    gritGain.gain.setValueAtTime(0.0001, gritT);
    gritGain.gain.linearRampToValueAtTime(surf.gritAmp * softScale, gritT + 0.008);
    gritGain.gain.exponentialRampToValueAtTime(0.0001, gritT + 0.072);

    gritSrc.connect(gritFilter);
    gritFilter.connect(gritGain);
    gritGain.connect(pan);
    gritSrc.start(gritT, gritOff, 0.095);

    // Layer 4: Subtle Heavy Robe & Belt Brush (adds physical silhouette weight)
    if (!soft) {
      const { src: clothSrc, offset: clothOff } = this._createNoiseSource(this._noisePink);
      const clothFilter = this.ctx.createBiquadFilter();
      clothFilter.type = 'bandpass';
      clothFilter.frequency.value = 680 + Math.random() * 240;
      clothFilter.Q.value = 1.1;

      const clothGain = this.ctx.createGain();
      clothGain.gain.setValueAtTime(0.0001, now + 0.015);
      clothGain.gain.linearRampToValueAtTime(0.042, now + 0.042);
      clothGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.125);

      clothSrc.connect(clothFilter);
      clothFilter.connect(clothGain);
      clothGain.connect(pan);
      clothSrc.start(now + 0.015, clothOff, 0.14);
    }
  }

  playJump(surface = 'courtyard', isDoubleJump = false) {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;

    if (!isDoubleJump) {
      // Firm stone/timber takeoff push + heavy robe whoosh
      const pushOsc = this.ctx.createOscillator();
      pushOsc.type = 'triangle';
      pushOsc.frequency.setValueAtTime(118, now);
      pushOsc.frequency.exponentialRampToValueAtTime(52, now + 0.09);

      const pushGain = this.ctx.createGain();
      pushGain.gain.setValueAtTime(0.0001, now);
      pushGain.gain.linearRampToValueAtTime(0.28, now + 0.008);
      pushGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

      pushOsc.connect(pushGain);
      pushGain.connect(this.sfxBus);
      pushOsc.start(now);
      pushOsc.stop(now + 0.13);

      // Cloak & air upward sweep
      const { src, offset } = this._createNoiseSource(this._noisePink);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(240, now);
      bp.frequency.exponentialRampToValueAtTime(860, now + 0.17);
      bp.Q.value = 1.5;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.045);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.sfxBus);
      const revTap = this.ctx.createGain();
      revTap.gain.value = surface === 'courtyard' ? 0.18 : 0.36;
      gain.connect(revTap);
      revTap.connect(this.reverbSend);
      src.start(now, offset, 0.25);
    } else {
      // Second jump (轻功踏风微跃): agile dark air-cut + crisp cloth snap + faint cold resonance
      const { src, offset } = this._createNoiseSource(this._noisePink);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(340, now);
      bp.frequency.exponentialRampToValueAtTime(1380, now + 0.16);
      bp.Q.value = 2.2;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.19, now + 0.032);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.sfxBus);

      const revTap = this.ctx.createGain();
      revTap.gain.value = 0.34;
      gain.connect(revTap);
      revTap.connect(this.reverbSend);
      src.start(now, offset, 0.27);

      // Subtle aerodynamic chest thump
      const airPulse = this.ctx.createOscillator();
      airPulse.type = 'sine';
      airPulse.frequency.setValueAtTime(165, now);
      airPulse.frequency.exponentialRampToValueAtTime(72, now + 0.085);
      const airGain = this.ctx.createGain();
      airGain.gain.setValueAtTime(0.0001, now);
      airGain.gain.linearRampToValueAtTime(0.16, now + 0.008);
      airGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      airPulse.connect(airGain);
      airGain.connect(this.sfxBus);
      airPulse.start(now);
      airPulse.stop(now + 0.13);
    }
  }

  playLand(surface = 'courtyard', intensity = 1.0) {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const power = Math.max(0.5, Math.min(1.45, intensity));

    // Heavy two-footed grounded shock (two micro-staggered heel impacts 18ms apart)
    const offsets = [0, 0.018];
    offsets.forEach((dt, idx) => {
      const t = now + dt;
      const weight = idx === 0 ? 1.0 : 0.72;

      // Deep sub-punch into heavyBus
      const sub = this.ctx.createOscillator();
      sub.type = 'sine';
      const startF = surface === 'hall' ? 102 : surface === 'altar' ? 124 : 114;
      const endF = surface === 'hall' ? 38 : 32;
      sub.frequency.setValueAtTime(startF, t);
      sub.frequency.exponentialRampToValueAtTime(endF, t + 0.125);

      const subGain = this.ctx.createGain();
      subGain.gain.setValueAtTime(0.0001, t);
      subGain.gain.linearRampToValueAtTime(0.46 * power * weight, t + 0.006);
      subGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);

      sub.connect(subGain);
      subGain.connect(this.heavyBus);

      const revSend = this.ctx.createGain();
      revSend.gain.value = surface === 'courtyard' ? 0.22 : surface === 'hall' ? 0.48 : 0.65;
      subGain.connect(revSend);
      revSend.connect(this.reverbSend);

      sub.start(t);
      sub.stop(t + 0.19);
    });

    // Surface structural impact body + scattered stone/wood dust
    const { src: bodySrc, offset: bodyOff } = this._createNoiseSource(this._noisePink);
    const bodyFilter = this.ctx.createBiquadFilter();
    bodyFilter.type = 'bandpass';
    bodyFilter.frequency.value = surface === 'hall' ? 175 : surface === 'altar' ? 270 : 340;
    bodyFilter.Q.value = surface === 'hall' ? 2.8 : 1.7;

    const bodyGain = this.ctx.createGain();
    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(0.32 * power, now + 0.008);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);

    bodySrc.connect(bodyFilter);
    bodyFilter.connect(bodyGain);
    bodyGain.connect(this.heavyBus);
    bodySrc.start(now, bodyOff, 0.2);

    // Debris scatter + heavy cloth settle
    const { src: gritSrc, offset: gritOff } = this._createNoiseSource(this._noiseGravel);
    const gritFilter = this.ctx.createBiquadFilter();
    gritFilter.type = 'bandpass';
    gritFilter.frequency.value = surface === 'hall' ? 980 : 1850;
    gritFilter.Q.value = 1.2;

    const gritGain = this.ctx.createGain();
    gritGain.gain.setValueAtTime(0.0001, now + 0.01);
    gritGain.gain.linearRampToValueAtTime(0.22 * power, now + 0.025);
    gritGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);

    gritSrc.connect(gritFilter);
    gritFilter.connect(gritGain);
    gritGain.connect(this.sfxBus);
    gritSrc.start(now + 0.01, gritOff, 0.22);
  }

  playCrouch(entering = true) {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;

    const { src, offset } = this._createNoiseSource(this._noisePink);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    if (entering) {
      bp.frequency.setValueAtTime(720, now);
      bp.frequency.exponentialRampToValueAtTime(340, now + 0.14);
    } else {
      bp.frequency.setValueAtTime(360, now);
      bp.frequency.exponentialRampToValueAtTime(760, now + 0.14);
    }
    bp.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.sfxBus);
    src.start(now, offset, 0.18);

    if (entering) {
      const settle = this.ctx.createOscillator();
      settle.type = 'sine';
      settle.frequency.setValueAtTime(94, now + 0.02);
      settle.frequency.exponentialRampToValueAtTime(48, now + 0.11);
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.0001, now + 0.02);
      sg.gain.linearRampToValueAtTime(0.11, now + 0.032);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      settle.connect(sg);
      sg.connect(this.sfxBus);
      settle.start(now + 0.02);
      settle.stop(now + 0.14);
    }
  }

  /* ============================================================================
   * Monumental Sacred Instruments (Multi-Ton Bronze Bell & Temple Dusk Drum)
   * ========================================================================== */

  playSacredBell(pitchScale = 1.0, options = {}) {
    if (!this._isReady()) return;
    const delay = options.delay || 0;
    const now = this.ctx.currentTime + delay;
    const vol = options.gain !== undefined ? options.gain : 1.0;
    const dark = options.dark !== undefined ? options.dark : 1.0;
    const duck = options.duck !== undefined ? options.duck : true;

    if (duck) {
      this._duckAmbient(0.56, 0.65 + delay, 1.35);
    }

    // Much lower, authoritative ancient multi-ton temple bell fundamental (~130.8Hz C3 default)
    const baseFreq = 130.81 * pitchScale;

    // Layer 1: Heavy Wooden Battering Beam Impact (撞钟木实击胸口重锤)
    const strikeSub = this.ctx.createOscillator();
    strikeSub.type = 'sine';
    strikeSub.frequency.setValueAtTime(Math.min(115, baseFreq * 0.85), now);
    strikeSub.frequency.exponentialRampToValueAtTime(32, now + 0.19);

    const strikeSubGain = this.ctx.createGain();
    strikeSubGain.gain.setValueAtTime(0.0001, now);
    strikeSubGain.gain.linearRampToValueAtTime(0.58 * vol, now + 0.008);
    strikeSubGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    strikeSub.connect(strikeSubGain);
    strikeSubGain.connect(this.heavyBus);
    strikeSub.start(now);
    strikeSub.stop(now + 0.32);

    // Dense woody beam slap transient
    const { src: woodSrc, offset: woodOff } = this._createNoiseSource(this._noisePink);
    const woodLP = this.ctx.createBiquadFilter();
    woodLP.type = 'lowpass';
    woodLP.frequency.value = 520;
    const woodGain = this.ctx.createGain();
    woodGain.gain.setValueAtTime(0.0001, now);
    woodGain.gain.linearRampToValueAtTime(0.32 * vol, now + 0.005);
    woodGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    woodSrc.connect(woodLP);
    woodLP.connect(woodGain);
    woodGain.connect(this.heavyBus);
    woodSrc.start(now, woodOff, 0.1);

    // Layer 2: Cast-Bronze FM Metallic Clang Transient (铸铜厚壁击振金属咬合感)
    const fmCarrier = this.ctx.createOscillator();
    const fmMod = this.ctx.createOscillator();
    const fmModGain = this.ctx.createGain();
    const fmOutGain = this.ctx.createGain();
    const fmBP = this.ctx.createBiquadFilter();

    fmCarrier.type = 'sine';
    fmMod.type = 'sine';
    fmCarrier.frequency.value = baseFreq * 2.38;
    fmMod.frequency.value = baseFreq * 3.71;

    fmModGain.gain.setValueAtTime(baseFreq * 5.8, now);
    fmModGain.gain.exponentialRampToValueAtTime(12, now + 0.34);

    fmBP.type = 'bandpass';
    fmBP.frequency.value = Math.min(2400, baseFreq * 7.2);
    fmBP.Q.value = 1.1;

    fmOutGain.gain.setValueAtTime(0.0001, now);
    fmOutGain.gain.linearRampToValueAtTime(0.24 * vol, now + 0.006);
    fmOutGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);

    fmMod.connect(fmModGain);
    fmModGain.connect(fmCarrier.frequency);
    fmCarrier.connect(fmBP);
    fmBP.connect(fmOutGain);
    fmOutGain.connect(this.heavyBus);
    fmOutGain.connect(this.reverbSend);
    fmCarrier.start(now);
    fmMod.start(now);
    fmCarrier.stop(now + 0.55);
    fmMod.stop(now + 0.55);

    // Layer 3: Authentic Ancient Bronze Bell Modal Partials + Natural Slow Beating
    // Includes sub-octave Hum (0.5x), beating Prime pair, tragic Minor Tierce (1.19x), Quint & Inharmonics
    const partials = [
      { mult: 0.50, detune: 0, amp: 0.34, decay: 8.2, attack: 0.032, pan: 0.0 },
      { mult: 0.503, detune: 2, amp: 0.18, decay: 7.4, attack: 0.045, pan: -0.08 },
      { mult: 1.00, detune: -3, amp: 0.28, decay: 6.6, attack: 0.014, pan: -0.16 },
      { mult: 1.0055, detune: 4, amp: 0.24, decay: 6.1, attack: 0.018, pan: 0.16 },
      { mult: 1.192, detune: -2, amp: 0.15 * dark, decay: 5.2, attack: 0.020, pan: 0.24 },
      { mult: 1.498, detune: 3, amp: 0.14, decay: 4.5, attack: 0.015, pan: -0.24 },
      { mult: 2.00, detune: 0, amp: 0.13, decay: 3.6, attack: 0.010, pan: 0.12 },
      { mult: 2.756, detune: -4, amp: 0.085, decay: 2.5, attack: 0.008, pan: -0.28 },
      { mult: 3.88, detune: 5, amp: 0.045, decay: 1.5, attack: 0.006, pan: 0.30 },
      { mult: 5.14, detune: 0, amp: 0.022, decay: 0.9, attack: 0.005, pan: -0.18 },
    ];

    const bellSum = this.ctx.createGain();
    bellSum.gain.value = vol;
    bellSum.connect(this.heavyBus);

    const bellRev = this.ctx.createGain();
    bellRev.gain.value = 0.85 * vol;
    bellSum.connect(bellRev);
    bellRev.connect(this.reverbSend);

    partials.forEach((p) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const pan = this._createPanner(p.pan);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * p.mult, now);
      osc.detune.value = p.detune;

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(p.amp, now + p.attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);

      osc.connect(gain);
      gain.connect(pan);
      pan.connect(bellSum);

      osc.start(now);
      osc.stop(now + p.decay + 0.12);
    });
  }

  playTempleDrum(pitchScale = 1.0, intensity = 1.0, delay = 0) {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime + delay;
    const vol = Math.max(0.3, Math.min(1.5, intensity));

    if (delay <= 0.05) {
      this._duckAmbient(0.58, 0.4, 0.95);
    }

    // 1. Massive taut oxhide sub-membrane boom
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(112 * pitchScale, now);
    osc.frequency.exponentialRampToValueAtTime(42 * pitchScale, now + 0.24);
    osc.frequency.exponentialRampToValueAtTime(34 * pitchScale, now + 1.45);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.72 * vol, now + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.14 * vol, now + 0.36);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);

    osc.connect(gain);
    gain.connect(this.heavyBus);

    const revTap = this.ctx.createGain();
    revTap.gain.value = 0.72;
    gain.connect(revTap);
    revTap.connect(this.reverbSend);

    osc.start(now);
    osc.stop(now + 1.95);

    // 2. Wooden barrel cavity resonance (1.58x drum overtone)
    const body = this.ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(178 * pitchScale, now);
    body.frequency.exponentialRampToValueAtTime(84 * pitchScale, now + 0.28);

    const bodyLP = this.ctx.createBiquadFilter();
    bodyLP.type = 'lowpass';
    bodyLP.frequency.value = 340;

    const bodyGain = this.ctx.createGain();
    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(0.34 * vol, now + 0.008);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);

    body.connect(bodyLP);
    bodyLP.connect(bodyGain);
    bodyGain.connect(this.heavyBus);
    bodyGain.connect(revTap);
    body.start(now);
    body.stop(now + 0.68);

    // 3. Heavy felt-wrapped mallet slap transient
    const { src, offset } = this._createNoiseSource(this._noisePink);
    const slapBP = this.ctx.createBiquadFilter();
    slapBP.type = 'bandpass';
    slapBP.frequency.value = 260 * pitchScale;
    slapBP.Q.value = 1.1;

    const slapGain = this.ctx.createGain();
    slapGain.gain.setValueAtTime(0.0001, now);
    slapGain.gain.linearRampToValueAtTime(0.42 * vol, now + 0.004);
    slapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

    src.connect(slapBP);
    slapBP.connect(slapGain);
    slapGain.connect(this.heavyBus);
    src.start(now, offset, 0.12);
  }

  /* ============================================================================
   * Heavy Physical Doors (Ancient Shrine Timber Gate & Colossal Bronze/Stone Portal)
   * ========================================================================== */

  playDoor(kind = 'wood') {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    this._duckAmbient(0.5, 0.9, 1.1);

    if (kind === 'stone') {
      // === 莲纹青铜石门：巨栓震落 + 多吨石板碾磨 + 青铜共鸣 + 幽谷梵钟 ===

      // 1. Seismic lock-release sub-boom
      const lockSub = this.ctx.createOscillator();
      lockSub.type = 'sine';
      lockSub.frequency.setValueAtTime(76, now);
      lockSub.frequency.exponentialRampToValueAtTime(24, now + 0.45);
      const lockSubGain = this.ctx.createGain();
      lockSubGain.gain.setValueAtTime(0.0001, now);
      lockSubGain.gain.linearRampToValueAtTime(0.66, now + 0.015);
      lockSubGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
      lockSub.connect(lockSubGain);
      lockSubGain.connect(this.heavyBus);
      lockSubGain.connect(this.reverbSend);
      lockSub.start(now);
      lockSub.stop(now + 0.68);

      // 2. Heavy cast-bronze latch clang (inharmonic metallic clank)
      [182, 317, 514, 742].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        osc.type = i % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.96, now + 0.35);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.16 / (i * 0.55 + 1), now + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42 - i * 0.06);
        osc.connect(g);
        g.connect(this.heavyBus);
        g.connect(this.reverbSend);
        osc.start(now);
        osc.stop(now + 0.48);
      });

      // 3. Multi-ton monolith stone-on-stone grinding rumble (t=0.08..1.55s)
      const { src: grindLow, offset: glOff } = this._createNoiseSource(this._noiseBrown);
      const glLP = this.ctx.createBiquadFilter();
      glLP.type = 'lowpass';
      glLP.frequency.setValueAtTime(165, now + 0.08);
      glLP.frequency.linearRampToValueAtTime(115, now + 0.95);
      glLP.frequency.linearRampToValueAtTime(82, now + 1.55);
      glLP.Q.value = 1.6;

      // Irregular tremor modulation in series before envelope so start/end stay completely click-free
      const tremorGate = this.ctx.createGain();
      tremorGate.gain.value = 0.82;
      const tremor = this.ctx.createOscillator();
      const tremorGain = this.ctx.createGain();
      tremor.frequency.value = 6.5;
      tremorGain.gain.value = 0.18;

      const glGain = this.ctx.createGain();
      glGain.gain.setValueAtTime(0.0001, now + 0.08);
      glGain.gain.linearRampToValueAtTime(0.58, now + 0.32);
      glGain.gain.linearRampToValueAtTime(0.44, now + 1.15);
      glGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.65);

      tremor.connect(tremorGain);
      tremorGain.connect(tremorGate.gain);
      tremor.start(now + 0.08);
      tremor.stop(now + 1.68);

      grindLow.connect(glLP);
      glLP.connect(tremorGate);
      tremorGate.connect(glGain);
      glGain.connect(this.heavyBus);
      glGain.connect(this.reverbSend);
      grindLow.start(now + 0.08, glOff, 1.65);

      // 4. Resonant granite slab body & dusty stone scrape
      const { src: slabSrc, offset: slabOff } = this._createNoiseSource(this._noisePink);
      const slabBP1 = this.ctx.createBiquadFilter();
      slabBP1.type = 'bandpass';
      slabBP1.frequency.setValueAtTime(118, now + 0.1);
      slabBP1.frequency.linearRampToValueAtTime(88, now + 1.45);
      slabBP1.Q.value = 3.2;

      const slabBP2 = this.ctx.createBiquadFilter();
      slabBP2.type = 'bandpass';
      slabBP2.frequency.setValueAtTime(265, now + 0.1);
      slabBP2.frequency.linearRampToValueAtTime(195, now + 1.45);
      slabBP2.Q.value = 2.6;

      const slabGain = this.ctx.createGain();
      slabGain.gain.setValueAtTime(0.0001, now + 0.1);
      slabGain.gain.linearRampToValueAtTime(0.32, now + 0.36);
      slabGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);

      slabSrc.connect(slabBP1);
      slabSrc.connect(slabBP2);
      slabBP1.connect(slabGain);
      slabBP2.connect(slabGain);
      slabGain.connect(this.heavyBus);
      slabGain.connect(this.reverbSend);
      slabSrc.start(now + 0.1, slabOff, 1.55);

      // Gritty crumbling sand/stone dust
      const { src: dustSrc, offset: dustOff } = this._createNoiseSource(this._noiseGravel);
      const dustBP = this.ctx.createBiquadFilter();
      dustBP.type = 'bandpass';
      dustBP.frequency.value = 1450;
      dustBP.Q.value = 1.4;
      const dustGain = this.ctx.createGain();
      dustGain.gain.setValueAtTime(0.0001, now + 0.14);
      dustGain.gain.linearRampToValueAtTime(0.11, now + 0.42);
      dustGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.42);
      dustSrc.connect(dustBP);
      dustBP.connect(dustGain);
      dustGain.connect(this.sfxBus);
      dustGain.connect(this.reverbSend);
      dustSrc.start(now + 0.14, dustOff, 1.38);

      // 5. Deep abyssal bronze bell bloom carrying into the transition veil (sample-accurate)
      this.playSacredBell(0.72, { gain: 0.85, duck: false, delay: 0.24 });

      // 6. Final heavy monolith threshold settle thud
      const settleT = now + 1.24;
      const settleOsc = this.ctx.createOscillator();
      settleOsc.type = 'sine';
      settleOsc.frequency.setValueAtTime(62, settleT);
      settleOsc.frequency.exponentialRampToValueAtTime(26, settleT + 0.28);
      const settleGain = this.ctx.createGain();
      settleGain.gain.setValueAtTime(0.0001, settleT);
      settleGain.gain.linearRampToValueAtTime(0.44, settleT + 0.015);
      settleGain.gain.exponentialRampToValueAtTime(0.0001, settleT + 0.36);
      settleOsc.connect(settleGain);
      settleGain.connect(this.heavyBus);
      settleGain.connect(this.reverbSend);
      settleOsc.start(settleT);
      settleOsc.stop(settleT + 0.42);
    } else {
      // === 古祠厚木门：铁扣脱闩 + 干裂厚木门轴粘滑低吟 + 门槛沉重摩擦 + 落位闷响 ===

      // 1. Heavy wooden bar & iron ring unseating thud
      const latchOsc = this.ctx.createOscillator();
      latchOsc.type = 'triangle';
      latchOsc.frequency.setValueAtTime(118, now);
      latchOsc.frequency.exponentialRampToValueAtTime(44, now + 0.12);
      const latchGain = this.ctx.createGain();
      latchGain.gain.setValueAtTime(0.0001, now);
      latchGain.gain.linearRampToValueAtTime(0.46, now + 0.008);
      latchGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      latchOsc.connect(latchGain);
      latchGain.connect(this.heavyBus);
      latchGain.connect(this.reverbSend);
      latchOsc.start(now);
      latchOsc.stop(now + 0.19);

      // Weathered dull iron door-ring rattle
      [395, 678].forEach((freq, i) => {
        const ring = this.ctx.createOscillator();
        ring.type = 'sine';
        ring.frequency.value = freq;
        const rg = this.ctx.createGain();
        rg.gain.setValueAtTime(0.0001, now + 0.01);
        rg.gain.linearRampToValueAtTime(0.065 / (i + 1), now + 0.016);
        rg.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        ring.connect(rg);
        rg.connect(this.sfxBus);
        rg.connect(this.reverbSend);
        ring.start(now + 0.01);
        ring.stop(now + 0.19);
      });

      // 2. Ancient dry timber stick-slip hinge groan (organic irregular pitch curve + wood body formants)
      const creakStart = now + 0.08;
      const creakOsc = this.ctx.createOscillator();
      creakOsc.type = 'sawtooth';
      creakOsc.frequency.setValueAtTime(76, creakStart);
      creakOsc.frequency.linearRampToValueAtTime(108, creakStart + 0.24);
      creakOsc.frequency.linearRampToValueAtTime(84, creakStart + 0.48);
      creakOsc.frequency.linearRampToValueAtTime(98, creakStart + 0.68);
      creakOsc.frequency.exponentialRampToValueAtTime(58, creakStart + 0.96);

      // Stick-slip FM grit simulating dry wooden pivot biting into stone socket
      const slipMod = this.ctx.createOscillator();
      const slipDepth = this.ctx.createGain();
      slipMod.type = 'sawtooth';
      slipMod.frequency.setValueAtTime(17, creakStart);
      slipMod.frequency.linearRampToValueAtTime(11, creakStart + 0.92);
      slipDepth.gain.setValueAtTime(22, creakStart);
      slipDepth.gain.linearRampToValueAtTime(14, creakStart + 0.92);
      slipMod.connect(slipDepth);
      slipDepth.connect(creakOsc.frequency);

      // Two parallel wooden door-panel resonance formants
      const woodFormant1 = this.ctx.createBiquadFilter();
      woodFormant1.type = 'bandpass';
      woodFormant1.frequency.value = 195;
      woodFormant1.Q.value = 4.6;

      const woodFormant2 = this.ctx.createBiquadFilter();
      woodFormant2.type = 'bandpass';
      woodFormant2.frequency.value = 485;
      woodFormant2.Q.value = 3.8;

      const creakGain = this.ctx.createGain();
      creakGain.gain.setValueAtTime(0.0001, creakStart);
      creakGain.gain.linearRampToValueAtTime(0.24, creakStart + 0.16);
      creakGain.gain.linearRampToValueAtTime(0.18, creakStart + 0.65);
      creakGain.gain.exponentialRampToValueAtTime(0.0001, creakStart + 1.02);

      creakOsc.connect(woodFormant1);
      creakOsc.connect(woodFormant2);
      woodFormant1.connect(creakGain);
      woodFormant2.connect(creakGain);
      creakGain.connect(this.heavyBus);
      creakGain.connect(this.reverbSend);

      creakOsc.start(creakStart);
      slipMod.start(creakStart);
      creakOsc.stop(creakStart + 1.06);
      slipMod.stop(creakStart + 1.06);

      // 3. Heavy timber mass dragging across threshold & shrine air whoosh
      const { src: dragSrc, offset: dragOff } = this._createNoiseSource(this._noiseBrown);
      const dragLP = this.ctx.createBiquadFilter();
      dragLP.type = 'lowpass';
      dragLP.frequency.value = 210;
      const dragGain = this.ctx.createGain();
      dragGain.gain.setValueAtTime(0.0001, creakStart);
      dragGain.gain.linearRampToValueAtTime(0.32, creakStart + 0.22);
      dragGain.gain.exponentialRampToValueAtTime(0.0001, creakStart + 1.05);
      dragSrc.connect(dragLP);
      dragLP.connect(dragGain);
      dragGain.connect(this.heavyBus);
      dragGain.connect(this.reverbSend);
      dragSrc.start(creakStart, dragOff, 1.1);

      // 4. Deep muted wooden door settle thump
      const settleT = now + 0.88;
      const settleOsc = this.ctx.createOscillator();
      settleOsc.type = 'sine';
      settleOsc.frequency.setValueAtTime(84, settleT);
      settleOsc.frequency.exponentialRampToValueAtTime(36, settleT + 0.18);
      const settleGain = this.ctx.createGain();
      settleGain.gain.setValueAtTime(0.0001, settleT);
      settleGain.gain.linearRampToValueAtTime(0.38, settleT + 0.012);
      settleGain.gain.exponentialRampToValueAtTime(0.0001, settleT + 0.26);
      settleOsc.connect(settleGain);
      settleGain.connect(this.heavyBus);
      settleGain.connect(this.reverbSend);
      settleOsc.start(settleT);
      settleOsc.stop(settleT + 0.3);
    }
  }

  /* ============================================================================
   * Cinematic Narrative, Ritual, Relic & World Climax SFX
   * ========================================================================== */

  playExperienceStart() {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;

    // 1. Massive temple dusk drum (暮鼓) anchoring the first heartbeat
    this.playTempleDrum(0.86, 1.15);

    // 2. Monumental ancient cast-bronze bell (古刹梵钟) arriving 110ms after the drum
    this.playSacredBell(0.82, { gain: 1.02, duck: false, delay: 0.11 });

    // 3. Desolate cold mountain wind rushing through the gate as the curtain dissolves
    const { src, offset } = this._createNoiseSource(this._noisePink);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(180, now);
    bp.frequency.exponentialRampToValueAtTime(640, now + 0.85);
    bp.frequency.exponentialRampToValueAtTime(240, now + 2.4);
    bp.Q.value = 1.9;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.55);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.sfxBus);
    gain.connect(this.reverbSend);
    src.start(now, offset, 2.7);
  }

  playAreaReveal(mapId = 'courtyard') {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;

    // Solemn low cinematic swell + distant muffled temple drum pulse
    const root =
      mapId === 'hall' || mapId === 'ruined_temple'
        ? 55.0
        : mapId === 'burial_mound'
          ? 65.41
          : 73.42;
    const fifth = root * 1.5;

    [root, fifth, root * 2].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(160, now);
      lp.frequency.linearRampToValueAtTime(420, now + 0.85);
      lp.frequency.exponentialRampToValueAtTime(140, now + 2.5);

      const gain = this.ctx.createGain();
      const peak = idx === 0 ? 0.24 : 0.11;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.65);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.65);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.heavyBus);
      gain.connect(this.reverbSend);
      osc.start(now);
      osc.stop(now + 2.75);
    });

    // Restrained distant drum heartbeat landing as the scene veil lifts
    this.playTempleDrum(mapId === 'altar' ? 0.78 : 0.92, 0.46, 0.24);
  }

  playDialogueStart(tone = 'solemn', interactableId = '', bellOnStart = false) {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;

    if (tone === 'divine' || interactableId === 'colossus_deity') {
      // Colossal ancient deity awakening: deep tectonic sub-breath + monumental low bronze bell
      this._duckAmbient(0.45, 1.1, 1.4);

      const tect = this.ctx.createOscillator();
      tect.type = 'sawtooth';
      tect.frequency.setValueAtTime(46, now);
      tect.frequency.linearRampToValueAtTime(36.7, now + 1.8);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(140, now);
      lp.frequency.linearRampToValueAtTime(220, now + 0.6);
      lp.frequency.exponentialRampToValueAtTime(85, now + 2.4);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.32, now + 0.45);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);

      tect.connect(lp);
      lp.connect(g);
      g.connect(this.heavyBus);
      g.connect(this.reverbSend);
      tect.start(now);
      tect.stop(now + 2.7);

      this.playTempleDrum(0.72, 0.85);
      this.playSacredBell(0.68, { gain: 1.08, dark: 1.25, duck: false, delay: 0.095 });
    } else if (bellOnStart || tone === 'sacred') {
      // Weathered statue / sacred altar shrine
      const pitch = interactableId === 'sword_pedestal' ? 0.88 : interactableId === 'altar_lamp' ? 1.06 : 0.9;
      this.playSacredBell(pitch, { gain: 0.92 });
    } else {
      // Solemn stone stele / weathered Tang mural inspect
      this.playUiChime('open');
    }
  }

  playDialogueTick(tone = 'solemn') {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    // Throttle cleanly (~82ms) so rapid typing feels rhythmic & tactile, never jittery
    if (now - this._lastTickTime < 0.082) return;
    this._lastTickTime = now;

    const pitchVar = 0.92 + Math.random() * 0.16;

    if (tone === 'divine' || tone === 'sacred') {
      // Ultra-soft muted ancient stone-chime / wooden fish micro-pulse
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const f = (tone === 'divine' ? 168 : 225) * pitchVar;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + 0.048);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 540;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.048, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.062);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.sfxBus);

      const rev = this.ctx.createGain();
      rev.gain.value = 0.25;
      gain.connect(rev);
      rev.connect(this.reverbSend);

      osc.start(now);
      osc.stop(now + 0.075);
    } else {
      // Dry stone-ink / aged wood micro-tap
      const { src, offset } = this._createNoiseSource(this._noisePink);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 740 * pitchVar;
      bp.Q.value = 3.2;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.036, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.sfxBus);
      src.start(now, offset, 0.045);
    }
  }

  playLampIgnite() {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    this._lastLampIgniteTime = now;
    this._duckAmbient(0.62, 0.6, 1.1);

    // 1. Oil-lamp wick catch & warm flame bloom whoosh
    const { src: flameSrc, offset: fOff } = this._createNoiseSource(this._noisePink);
    const flameBP = this.ctx.createBiquadFilter();
    flameBP.type = 'bandpass';
    flameBP.frequency.setValueAtTime(220, now);
    flameBP.frequency.exponentialRampToValueAtTime(980, now + 0.18);
    flameBP.frequency.exponentialRampToValueAtTime(290, now + 0.95);
    flameBP.Q.value = 1.3;

    const flameGain = this.ctx.createGain();
    flameGain.gain.setValueAtTime(0.0001, now);
    flameGain.gain.linearRampToValueAtTime(0.36, now + 0.09);
    flameGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);

    flameSrc.connect(flameBP);
    flameBP.connect(flameGain);
    flameGain.connect(this.heavyBus);
    flameGain.connect(this.reverbSend);
    flameSrc.start(now, fOff, 1.25);

    // Low warm combustion puff
    const puffOsc = this.ctx.createOscillator();
    puffOsc.type = 'sine';
    puffOsc.frequency.setValueAtTime(115, now);
    puffOsc.frequency.exponentialRampToValueAtTime(46, now + 0.28);
    const puffGain = this.ctx.createGain();
    puffGain.gain.setValueAtTime(0.0001, now);
    puffGain.gain.linearRampToValueAtTime(0.38, now + 0.035);
    puffGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    puffOsc.connect(puffGain);
    puffGain.connect(this.heavyBus);
    puffOsc.start(now);
    puffOsc.stop(now + 0.4);

    // 2. Burst of crisp lively ember crackles
    [0.05, 0.14, 0.28, 0.46, 0.68].forEach((delay) => {
      const t = now + delay;
      const { src, offset } = this._createNoiseSource(this._noiseGravel);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1600 + Math.random() * 1400;
      bp.Q.value = 2.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxBus);
      g.connect(this.reverbSend);
      src.start(t, offset, 0.1);
    });

    // 3. Glowing golden bronze temple qing (青铜莲盏共鸣清磬) + warm harmonic bloom
    const qingT = now + 0.16;
    const notes = [146.83, 220.0, 293.66, 440.0, 587.33]; // Warm luminous D-A pentatonic bloom
    notes.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx < 2 ? 'triangle' : 'sine';
      osc.frequency.value = f;
      osc.detune.value = (idx - 2) * 3;

      const g = this.ctx.createGain();
      const peak = idx === 0 ? 0.22 : 0.13 / Math.sqrt(idx + 0.5);
      g.gain.setValueAtTime(0.0001, qingT + idx * 0.035);
      g.gain.linearRampToValueAtTime(peak, qingT + idx * 0.035 + 0.045);
      g.gain.exponentialRampToValueAtTime(0.0001, qingT + 4.4 - idx * 0.35);

      osc.connect(g);
      g.connect(this.heavyBus);
      g.connect(this.reverbSend);
      osc.start(qingT + idx * 0.035);
      osc.stop(qingT + 4.6);
    });
  }

  playRelicGrant(relicId = 'plaque') {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;

    // Avoid overlapping double-boom if lampLit ignited right before granting the 'lamp' relic
    if (relicId === 'lamp' && now - this._lastLampIgniteTime < 0.35) {
      // Just layer a gentle tactile golden seal chime 320ms later (sample-accurate)
      this._playBianzhongChord([220.0, 329.63, 440.0], 0.14, 2.8, 0.085, 0.32);
      return;
    }

    this._duckAmbient(0.58, 0.55, 1.0);

    if (relicId === 'tally') {
      // === 玄铁半符：沉重寒铁入掌铿鸣 + 剑脊共鸣 + 低沉镇世钟韵 ===
      // Heavy iron metallic impact transient
      const ironRatios = [1.0, 1.47, 2.13, 3.09, 4.42];
      const ironBase = 248;
      ironRatios.forEach((r, i) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(ironBase * r, now);
        osc.frequency.exponentialRampToValueAtTime(ironBase * r * 0.992, now + 1.8);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.18 / (i * 0.45 + 1), now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 2.2 / (i * 0.5 + 1));
        osc.connect(g);
        g.connect(this.heavyBus);
        g.connect(this.reverbSend);
        osc.start(now);
        osc.stop(now + 2.4);
      });

      // Heavy iron weight drop sub-thud
      this.playTempleDrum(0.95, 0.72);
      // Solemn bronze chord
      this._playBianzhongChord([110.0, 164.81, 220.0, 329.63], 0.22, 3.8, 0.09);
    } else if (relicId === 'scroll') {
      // === 雁门血档残卷：陈旧焦纸翻卷沙沙声 + 低沉哀婉古琴/编钟和弦 ===
      const { src, offset } = this._createNoiseSource(this._noisePink);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(520, now);
      bp.frequency.exponentialRampToValueAtTime(1650, now + 0.19);
      bp.frequency.exponentialRampToValueAtTime(720, now + 0.42);
      bp.Q.value = 1.6;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxBus);
      g.connect(this.reverbSend);
      src.start(now, offset, 0.52);

      // Weighty dark D-minor / suspended bianzhong & low sub-pulse
      this._playBianzhongChord([110.0, 146.83, 220.0, 261.63], 0.21, 3.6, 0.11);
    } else if (relicId === 'blade') {
      // === 陈仲的卷刃朴刀：沉重冷铁出鞘鸣响 + 悲壮低音编钟 ===
      this.playSwordDraw();
      this.playTempleDrum(0.86, 0.56, 0.08);
      this._playBianzhongChord([98.0, 146.83, 220.0], 0.2, 3.4, 0.1, 0.12);
    } else if (relicId === 'cinnabar') {
      // === 赤髓残药囊：低沉诡谲暗鸣 ===
      this.playTempleDrum(0.76, 0.52);
      this._playBianzhongChord([98.0, 116.54, 174.61], 0.19, 3.5, 0.12, 0.06);
    } else {
      // Default monumental relic acquisition
      this._playBianzhongChord([110.0, 164.81, 220.0, 293.66], 0.22, 3.6, 0.09);
    }
  }

  _playBianzhongChord(freqs, amp = 0.2, decay = 3.4, stagger = 0.085, delay = 0) {
    const now = this.ctx.currentTime + delay;

    // Deep grounding sub-anchor
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freqs[0] * 0.5, now);
    const subG = this.ctx.createGain();
    subG.gain.setValueAtTime(0.0001, now);
    subG.gain.linearRampToValueAtTime(amp * 1.15, now + 0.045);
    subG.gain.exponentialRampToValueAtTime(0.0001, now + decay);
    sub.connect(subG);
    subG.connect(this.heavyBus);
    subG.connect(this.reverbSend);
    sub.start(now);
    sub.stop(now + decay + 0.1);

    freqs.forEach((f, idx) => {
      const t = now + idx * stagger;
      const pan = this._createPanner((idx - (freqs.length - 1) / 2) * 0.22);

      // Bronze mallet strike fundamental + overtone + slight beating twin
      [
        { m: 1.0, a: 1.0, d: decay },
        { m: 1.004, a: 0.55, d: decay * 0.88 },
        { m: 2.01, a: 0.32, d: decay * 0.55 },
        { m: 2.76, a: 0.14, d: decay * 0.3 },
      ].forEach((p) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = f * p.m;

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime((amp * p.a) / Math.sqrt(freqs.length), t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + p.d);

        osc.connect(g);
        g.connect(pan);
        osc.start(t);
        osc.stop(t + p.d + 0.1);
      });

      pan.connect(this.heavyBus);
      pan.connect(this.reverbSend);
    });
  }

  playVowInscribe(vowId = 'guardian') {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    this._duckAmbient(0.38, 1.6, 1.8);

    // 1. Monumental ceremonial temple drum shockwave
    const drumPitch = vowId === 'ember' ? 0.72 : vowId === 'godless' ? 0.84 : 0.8;
    this.playTempleDrum(drumPitch, 1.32);

    // 2. Massive sub-bass sky-rift resonance drop
    const subDrop = this.ctx.createOscillator();
    subDrop.type = 'sine';
    subDrop.frequency.setValueAtTime(88, now);
    subDrop.frequency.exponentialRampToValueAtTime(36.7, now + 0.95);
    const subG = this.ctx.createGain();
    subG.gain.setValueAtTime(0.0001, now);
    subG.gain.linearRampToValueAtTime(0.55, now + 0.04);
    subG.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);
    subDrop.connect(subG);
    subG.connect(this.heavyBus);
    subG.connect(this.reverbSend);
    subDrop.start(now);
    subDrop.stop(now + 3.4);

    // 3. Vow-specific signature sound & colossal bronze bell (sample-accurate)
    if (vowId === 'guardian') {
      // 守心微光 · 银金月华：庄严温润五声金钟与银金光瀑共鸣
      this.playSacredBell(0.84, { gain: 1.05, dark: 0.75, duck: false, delay: 0.12 });
      this._playBianzhongChord([146.83, 220.0, 293.66, 329.63, 440.0], 0.24, 5.2, 0.11, 0.14);
    } else if (vowId === 'ember') {
      // 焚世孤烬 · 琥珀残金：赤髓烈焰呼啸 + 低沉悲壮战鼓重钟
      const { src, offset } = this._createNoiseSource(this._noiseBrown);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(160, now);
      bp.frequency.exponentialRampToValueAtTime(740, now + 0.55);
      bp.frequency.exponentialRampToValueAtTime(210, now + 2.4);
      bp.Q.value = 1.1;
      const fg = this.ctx.createGain();
      fg.gain.setValueAtTime(0.0001, now);
      fg.gain.linearRampToValueAtTime(0.45, now + 0.24);
      fg.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
      src.connect(bp);
      bp.connect(fg);
      fg.connect(this.heavyBus);
      fg.connect(this.reverbSend);
      src.start(now, offset, 2.8);

      this.playSacredBell(0.66, { gain: 1.15, dark: 1.45, duck: false, delay: 0.14 });
      this._playBianzhongChord([110.0, 146.83, 233.08, 293.66], 0.23, 4.8, 0.12, 0.16);
    } else {
      // 无神独行 · 苍穹霜白：三尺寒铁出鞘清冽剑鸣 + 凛冽风霜 + 孤冷玄铁钟
      const blade = this.ctx.createOscillator();
      blade.type = 'sawtooth';
      blade.frequency.setValueAtTime(420, now + 0.05);
      blade.frequency.exponentialRampToValueAtTime(1180, now + 0.42);
      const bladeBP = this.ctx.createBiquadFilter();
      bladeBP.type = 'bandpass';
      bladeBP.frequency.setValueAtTime(980, now + 0.05);
      bladeBP.frequency.exponentialRampToValueAtTime(2450, now + 0.48);
      bladeBP.Q.value = 7.5;
      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(0.0001, now + 0.05);
      bg.gain.linearRampToValueAtTime(0.24, now + 0.14);
      bg.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);
      blade.connect(bladeBP);
      bladeBP.connect(bg);
      bg.connect(this.heavyBus);
      bg.connect(this.reverbSend);
      blade.start(now + 0.05);
      blade.stop(now + 1.55);

      // Cold frost wind slash
      const { src, offset } = this._createNoiseSource(this._noisePink);
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(900, now + 0.04);
      hp.frequency.exponentialRampToValueAtTime(360, now + 1.6);
      hp.Q.value = 2.4;
      const wg = this.ctx.createGain();
      wg.gain.setValueAtTime(0.0001, now + 0.04);
      wg.gain.linearRampToValueAtTime(0.26, now + 0.18);
      wg.gain.exponentialRampToValueAtTime(0.0001, now + 1.75);
      src.connect(hp);
      hp.connect(wg);
      wg.connect(this.sfxBus);
      wg.connect(this.reverbSend);
      src.start(now + 0.04, offset, 1.85);

      this.playSacredBell(0.94, { gain: 1.0, dark: 1.1, duck: false, delay: 0.15 });
      this._playBianzhongChord([110.0, 164.81, 261.63], 0.2, 4.6, 0.12, 0.17);
    }
  }

  /* ============================================================================
   * Weighty Dark-Jade, Rosewood & Bronze UI Interactions
   * ========================================================================== */

  playUiChime(type = 'soft') {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;

    if (type === 'relic') {
      this.playRelicGrant('plaque');
      return;
    }

    if (type === 'open') {
      // Heavy filigree scroll / dark-jade satchel opening: silk brush + low wood clasp + bronze fifth
      const { src, offset } = this._createNoiseSource(this._noisePink);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(360, now);
      bp.frequency.exponentialRampToValueAtTime(1180, now + 0.14);
      bp.Q.value = 1.5;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.14, now + 0.035);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxBus);
      src.start(now, offset, 0.22);

      // Weighty rosewood/jade clasp thud
      this._playWoodJadeClick(now, 148, 56, 0.24);

      // Resonant ancient bronze interval (A3 -> E4 with deep A2 shadow)
      this._playBronzeNote(110.0, now, 0.09, 1.35);
      this._playBronzeNote(220.0, now + 0.012, 0.11, 1.15);
      this._playBronzeNote(329.63, now + 0.075, 0.085, 1.05);
      return;
    }

    if (type === 'close') {
      // Weighted closing clasp: reverse fabric settle + firm low thud + muted descending interval
      const { src, offset } = this._createNoiseSource(this._noisePink);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(980, now);
      bp.frequency.exponentialRampToValueAtTime(320, now + 0.13);
      bp.Q.value = 1.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.12, now + 0.025);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxBus);
      src.start(now, offset, 0.18);

      this._playWoodJadeClick(now + 0.02, 134, 48, 0.28);
      this._playBronzeNote(220.0, now + 0.015, 0.075, 0.72);
      this._playBronzeNote(146.83, now + 0.06, 0.09, 0.92);
      return;
    }

    if (type === 'confirm') {
      // Deep decisive choice press (carved jade seal stamp)
      this._playWoodJadeClick(now, 132, 46, 0.34);
      this._playBronzeNote(146.83, now, 0.11, 1.15);
      this._playBronzeNote(220.0, now + 0.045, 0.095, 1.0);
      return;
    }

    // Default 'soft' / 'tab' / dialogue advance: dark carved jade & wood tactile knock + warm muted stone-chime
    const pitchVar = 0.96 + Math.random() * 0.08;
    this._playWoodJadeClick(now, 158 * pitchVar, 62 * pitchVar, 0.22);
    this._playBronzeNote(293.66 * pitchVar, now + 0.005, 0.068, 0.62);
    this._playBronzeNote(146.83 * pitchVar, now, 0.058, 0.72);
  }

  _playWoodJadeClick(time, startFreq, endFreq, amp = 0.22) {
    // Grounded low-mid tactile knock (replaces cheap high-pitched clicks)
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(startFreq, time);
    osc.frequency.exponentialRampToValueAtTime(endFreq, time + 0.052);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 680;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(amp, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.068);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(time);
    osc.stop(time + 0.085);
  }

  _playBronzeNote(freq, time, amp = 0.09, decay = 0.95) {
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.value = freq;
    osc2.frequency.value = freq * 2.008;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(1800, freq * 3.8), time);
    lp.frequency.exponentialRampToValueAtTime(Math.max(320, freq * 1.4), time + decay * 0.7);

    const g1 = this.ctx.createGain();
    g1.gain.setValueAtTime(0.0001, time);
    g1.gain.linearRampToValueAtTime(amp, time + 0.01);
    g1.gain.exponentialRampToValueAtTime(0.0001, time + decay);

    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.0001, time);
    g2.gain.linearRampToValueAtTime(amp * 0.28, time + 0.007);
    g2.gain.exponentialRampToValueAtTime(0.0001, time + decay * 0.42);

    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(lp);
    g2.connect(lp);
    lp.connect(this.sfxBus);

    const rev = this.ctx.createGain();
    rev.gain.value = 0.46;
    lp.connect(rev);
    rev.connect(this.reverbSend);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + decay + 0.08);
    osc2.stop(time + decay * 0.45 + 0.08);
  }

  /* ============================================================================
   * Dramatic Pre-Battle Cinematics (Iron Chains / Northern War-Horn / Sword Draw)
   * ========================================================================== */

  playChainRattle() {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const offsets = [0, 0.075, 0.165, 0.285, 0.42];
    offsets.forEach((off, idx) => {
      const t = now + off;
      const pan = this._createPanner(-0.22 + (Math.random() - 0.5) * 0.18);
      pan.connect(this.sfxBus);

      const partials = [780 + idx * 64, 1520 - idx * 80, 2680 + idx * 145];
      partials.forEach((freq, pi) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = pi === 0 ? 'triangle' : 'square';
        osc.frequency.setValueAtTime(freq * (0.94 + Math.random() * 0.12), t);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.78, t + 0.19);

        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = freq;
        bp.Q.value = 3.2;

        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.085 / (pi + 1), t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);

        osc.connect(bp);
        bp.connect(g);
        g.connect(pan);
        const rev = this.ctx.createGain();
        rev.gain.value = 0.45;
        g.connect(rev);
        rev.connect(this.reverbSend);
        osc.start(t);
        osc.stop(t + 0.26);
      });
    });
  }

  playWarHorn() {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    this._duckAmbient(0.46, 1.3, 1.4);

    // Deep bronze / ox-horn war blast echoing across Huainan reeds
    const freqs = [110.0, 164.81, 220.0, 329.63];
    freqs.forEach((base, idx) => {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      const pan = this._createPanner(0.38);

      osc.type = idx < 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(base * 0.91, now);
      osc.frequency.exponentialRampToValueAtTime(base, now + 0.48);
      osc.frequency.setValueAtTime(base, now + 1.65);
      osc.frequency.exponentialRampToValueAtTime(base * 0.95, now + 2.55);
      osc.detune.value = (idx - 1.5) * 4.5;

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(210, now);
      filter.frequency.linearRampToValueAtTime(560, now + 0.65);
      filter.frequency.exponentialRampToValueAtTime(175, now + 2.65);
      filter.Q.value = 2.4;

      const peak = idx === 0 ? 0.24 : idx === 1 ? 0.13 : 0.065;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.46);
      gain.gain.setValueAtTime(peak * 0.92, now + 1.6);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.75);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(pan);
      pan.connect(this.heavyBus);
      pan.connect(this.reverbSend);
      osc.start(now);
      osc.stop(now + 2.85);
    });

    // Ominous marching war drums in the mist
    this.playTempleDrum(0.74, 0.72, 0.35);
    this.playTempleDrum(0.72, 0.88, 1.05);
    this.playTempleDrum(0.70, 0.96, 1.68);
  }

  playSwordDraw() {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const pan = this._createPanner(-0.08);
    pan.connect(this.sfxBus);

    // Metallic Tang blade ringing overtones
    const ringFreqs = [1396.91, 2217.46, 3322.44, 4698.64];
    ringFreqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * 0.95, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.025, now + 0.14);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.11 / (idx * 0.65 + 1), now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.95 - idx * 0.14);

      osc.connect(g);
      g.connect(pan);
      const rev = this.ctx.createGain();
      rev.gain.value = 0.52;
      g.connect(rev);
      rev.connect(this.reverbSend);
      osc.start(now);
      osc.stop(now + 1.05);
    });

    // Steel sliding cleanly out of wood/lacquer scabbard
    const { src, offset } = this._createNoiseSource(this._noiseWhite);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1900, now);
    bp.frequency.exponentialRampToValueAtTime(5200, now + 0.22);
    bp.Q.value = 4.6;

    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.linearRampToValueAtTime(0.19, now + 0.05);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

    src.connect(bp);
    bp.connect(ng);
    ng.connect(pan);
    src.start(now, offset, 0.28);
  }
}
