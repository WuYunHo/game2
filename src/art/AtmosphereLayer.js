/**
 * 《残唐烬》前后分层动态氛围渲染管线（严格遵循指南第 4 节）
 * - bgCanvas：三段式天幕渐变、寒月（第伍章）、三层水墨远山、缓漂阴云、背景层丁达尔体积光柱（权重 ~0.65）
 * - fxCanvas：前景层柔雾体积光柱（权重 ~0.35）、三层低伏漂雾、三层受光粒子（进入光柱自动点亮为鎏金光尘 + 落叶）、
 *             1/4 → 1/8 → 1/16 多级降采样 Soft Bloom、底角摇曳草苇/蕨枝剪影、电影感玄墨暗角
 */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class AtmosphereLayer {
  constructor(bgCanvas, fxCanvas) {
    this.bgCanvas = bgCanvas;
    this.bgCtx = bgCanvas.getContext('2d');
    this.fxCanvas = fxCanvas;
    this.fxCtx = fxCanvas.getContext('2d');

    // Multi-level downsampled bloom pyramid (1/4 -> 1/8 -> 1/16)
    this.bloom0 = document.createElement('canvas');
    this.b0Ctx = this.bloom0.getContext('2d');
    this.bloom1 = document.createElement('canvas');
    this.b1Ctx = this.bloom1.getContext('2d');
    this.bloom2 = document.createElement('canvas');
    this.b2Ctx = this.bloom2.getContext('2d');

    this.width = 1280;
    this.height = 720;
    this.dpr = 1;
    this.time = 0;

    this.palette = null;
    this.vowRayRgb = null;
    this.activeRayRgb = [246, 228, 182];
    this.parallaxX = 0;
    this.parallaxY = 0;

    this.mountains = [];
    this.clouds = [];
    this.mistPuffs = [];
    this.particles = [];
    this.blades = [];
    this.bloomBoost = 0;

    // Story-driven dynamic atmosphere & monumental FX
    this.storyState = {
      heartscape: 0,
      targetHeartscape: 0,
      rage: 0,
      targetRage: 0,
      smokeLevel: 0,
      targetSmokeLevel: 0,
      siegeIntensity: 0,
      targetSiegeIntensity: 0,
      lampBoost: 0,
      targetLampBoost: 0,
      muralShift: 0,
      targetMuralShift: 0,
      gateClose: 0,
    };
    this.woodblockFlash = { age: 1, life: 0.16, strength: 0, crimson: false, angle: -0.65 };
    this.tinnitusFlash = 0;
    this.marchOffset = 0;

    // Pre-render soft feathered volumetric Tyndall god-ray shaft texture (smooth bell curve horizontally & fade vertically)
    this.raySprite = this._createFeatheredRayCanvas();
    this.rayCoolSprite = null;
  }

  _createFeatheredRayCanvas(rgb = [255, 250, 234]) {
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 256;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(c.width, c.height);
    const d = img.data;
    for (let y = 0; y < c.height; y++) {
      const v = y / (c.height - 1);
      // Soft top entry, rich upper-mid glow, gradual dissolve toward bottom
      const vFade = Math.sin(Math.min(1, v * 3.8) * Math.PI * 0.5) * Math.pow(1 - v, 1.35);
      for (let x = 0; x < c.width; x++) {
        const u = (x / (c.width - 1)) * 2 - 1; // -1..1
        const r = Math.abs(u);
        // Smooth soft-feathered wide outer mist + subtle bright inner core (zero hard edge!)
        const outer = Math.pow(Math.max(0, 1 - r), 2.2) * 0.65;
        const core = Math.exp(-r * r * 11.0) * 0.52;
        const a = Math.min(1, (outer + core) * vFade);
        const idx = (y * c.width + x) * 4;
        d[idx] = Math.min(255, Math.round(rgb[0] + core * 28));
        d[idx + 1] = Math.min(255, Math.round(rgb[1] + core * 22));
        d[idx + 2] = Math.min(255, Math.round(rgb[2] + core * 14));
        d[idx + 3] = Math.round(a * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  resize(width, height) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.75);

    for (const c of [this.bgCanvas, this.fxCanvas]) {
      c.width = Math.round(this.width * this.dpr);
      c.height = Math.round(this.height * this.dpr);
      c.style.width = `${this.width}px`;
      c.style.height = `${this.height}px`;
    }
    this.bgCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.fxCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Bloom pyramid dimensions
    this.bloom0.width = Math.max(64, Math.round(this.width / 4));
    this.bloom0.height = Math.max(36, Math.round(this.height / 4));
    this.bloom1.width = Math.max(32, Math.round(this.width / 8));
    this.bloom1.height = Math.max(18, Math.round(this.height / 8));
    this.bloom2.width = Math.max(16, Math.round(this.width / 16));
    this.bloom2.height = Math.max(9, Math.round(this.height / 16));
  }

  setPalette(palette, seed = 1) {
    this.palette = palette;
    this.activeRayRgb = this.vowRayRgb ? [...this.vowRayRgb] : [...palette.rayColor];
    this._rebuildRaySprites(this.activeRayRgb);
    this.bloomBoost = 0;

    // Story-driven dynamic atmosphere & monumental FX
    this.storyState = {
      heartscape: 0,
      targetHeartscape: 0,
      rage: 0,
      targetRage: 0,
      smokeLevel: 0,
      targetSmokeLevel: 0,
      siegeIntensity: 0,
      targetSiegeIntensity: 0,
      lampBoost: 0,
      targetLampBoost: 0,
      muralShift: 0,
      targetMuralShift: 0,
      gateClose: 0,
    };
    this.woodblockFlash = { age: 1, life: 0.16, strength: 0, crimson: false, angle: -0.65 };
    this.tinnitusFlash = 0;
    this.marchOffset = 0;

    const rand = mulberry32(seed * 997 + 17);

    // 3 distant misty shanshui mountain ridges
    this.mountains = [];
    const baseHeights = [0.64, 0.72, 0.80];
    const amps = [0.16, 0.12, 0.08];
    for (let l = 0; l < 3; l++) {
      const pts = [];
      const segs = 22;
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        // Dip gently near the center to frame the floating monument!
        const centerValley = 1 - 0.58 * Math.exp(-Math.pow((u - 0.5) / 0.24, 2));
        const ridge =
          (Math.sin(u * 9.5 + l * 2.1 + seed) * 0.45 +
            Math.sin(u * 21.3 + l * 4.7) * 0.28 +
            (rand() - 0.5) * 0.55 +
            0.35) *
          amps[l] *
          centerValley;
        pts.push({ u, v: baseHeights[l] - Math.max(0.01, ridge) });
      }
      this.mountains.push({
        pts,
        color: palette.mountains[l],
        parallax: 0.14 + l * 0.12,
      });
    }

    // Soft layered clouds
    this.clouds = [];
    for (let i = 0; i < 10; i++) {
      this.clouds.push({
        u: rand(),
        v: 0.1 + rand() * 0.36,
        rx: 0.16 + rand() * 0.22,
        ry: 0.045 + rand() * 0.06,
        speed: 0.002 + rand() * 0.004,
        alpha: 0.55 + rand() * 0.55,
      });
    }

    // 3 parallax layers of low-lying abyss mist
    this.mistPuffs = [];
    for (let i = 0; i < 14; i++) {
      const layer = i % 3;
      this.mistPuffs.push({
        u: rand(),
        v: 0.68 + layer * 0.1 + (rand() - 0.5) * 0.1,
        rx: 0.22 + rand() * 0.26,
        ry: 0.09 + rand() * 0.09,
        speed: (0.004 + rand() * 0.008) * (layer % 2 === 0 ? 1 : -0.7),
        alpha: 0.055 + layer * 0.022 + rand() * 0.025,
        parallax: 0.18 + layer * 0.08,
      });
    }

    // 3-layer illuminated dust motes & optional autumn leaves
    this.particles = [];
    const count = palette.dustCount || 90;
    for (let i = 0; i < count; i++) {
      const r = rand();
      const layer = r < 0.3 ? 0 : r < 0.72 ? 1 : 2;
      const isLeaf = Boolean(palette.hasLeaves && layer === 2 && rand() < 0.2);
      this.particles.push({
        x: rand() * this.width,
        y: rand() * this.height,
        vx: (palette.id === 'burial_mound' ? -20 : -8) - rand() * 14,
        vy: palette.ascendingDust ? -(8 + rand() * 16) : 5 + rand() * 12,
        size: isLeaf ? 4.2 + rand() * 3.4 : (layer === 0 ? 1.1 : layer === 1 ? 2.0 : 3.0) * (0.7 + rand() * 0.6),
        alpha: 0.24 + rand() * 0.48,
        phase: rand() * Math.PI * 2,
        freq: 0.6 + rand() * 1.3,
        layer,
        isLeaf,
        leafColor: isLeaf ? palette.leafColors[Math.floor(rand() * palette.leafColors.length)] : null,
        rot: rand() * Math.PI * 2,
        rotSpeed: (rand() - 0.5) * 2.1,
      });
    }

    // Subtle bottom-corner dark foliage/reed silhouettes (never cover center puzzle!)
    this.blades = [];
    const bladeCount = palette.reedStyle === 'reed' ? 44 : palette.reedStyle === 'fern' ? 38 : 16;
    for (let i = 0; i < bladeCount; i++) {
      const onLeft = i % 2 === 0;
      const edgeU = onLeft ? rand() * 0.22 : 1 - rand() * 0.22;
      const edgeFade = onLeft ? 1 - edgeU / 0.24 : 1 - (1 - edgeU) / 0.24;
      this.blades.push({
        u: edgeU,
        h: (26 + rand() * (palette.reedStyle === 'reed' ? 88 : 66)) * (0.45 + edgeFade * 0.65),
        w: 2.0 + rand() * 3.2,
        lean: (onLeft ? 0.28 : -0.28) + (rand() - 0.5) * 0.36,
        phase: rand() * Math.PI * 2,
        speed: 0.8 + rand() * 1.0,
      });
    }
  }

  _rebuildRaySprites(rgb) {
    this.raySprite = this._createFeatheredRayCanvas(rgb);
    this.rayCoolSprite = this._createFeatheredRayCanvas([142, 178, 222]);
    this._lastSpriteRgb = [...rgb];
  }

  setVowTint(rgbArray) {
    this.vowRayRgb = rgbArray ? [...rgbArray] : null;
  }

  pulseBloom(amount = 0.85) {
    this.bloomBoost = Math.max(this.bloomBoost, amount);
  }

  setParallax(px, py) {
    this.parallaxX = px;
    this.parallaxY = py;
  }

  setStoryState(patch = {}, instant = false) {
    const map = {
      heartscape: 'targetHeartscape',
      rage: 'targetRage',
      smokeLevel: 'targetSmokeLevel',
      siegeIntensity: 'targetSiegeIntensity',
      lampBoost: 'targetLampBoost',
      muralShift: 'targetMuralShift',
    };
    for (const [k, tk] of Object.entries(map)) {
      if (patch[k] !== undefined) {
        this.storyState[tk] = patch[k];
        if (instant) this.storyState[k] = patch[k];
      }
    }
    if (patch.gateClose !== undefined) {
      this.storyState.gateClose = patch.gateClose;
    }
  }

  resetChapterStory() {
    this.setStoryState({ heartscape: 0, smokeLevel: 0, siegeIntensity: 0, lampBoost: 0, muralShift: 0, gateClose: 0 }, true);
  }

  triggerWoodblockFlash(strength = 1.0, crimson = false) {
    this.woodblockFlash = {
      age: 0,
      life: 0.17,
      strength,
      crimson,
      angle: -0.45 - Math.random() * 0.45,
    };
    this.pulseBloom(0.65 * strength);
  }

  triggerTinnitusFlash() {
    this.tinnitusFlash = 1.0;
    this.pulseBloom(1.3);
  }

  _drawRealmMonuments(bg, w, h, t, pal) {
    const px = this.parallaxX * 26;
    const py = this.parallaxY * 10;
    const st = this.storyState;

    if (pal.id === 'courtyard') {
      // Far ruined monumental Late-Tang pavilion-gatehouse (single unified silhouette, zero seam overlap)
      bg.save();
      bg.globalAlpha = 0.72;
      bg.fillStyle = '#121d22';
      const gx = w * 0.14 + px * 0.6;
      const gy = h * 0.62 + py * 0.5;
      bg.beginPath();
      // Left wall & base
      bg.moveTo(gx - 68, gy + 120);
      bg.lineTo(gx - 68, gy - 42);
      // Lower sweeping Tang eave (left)
      bg.lineTo(gx - 102, gy - 48);
      bg.quadraticCurveTo(gx - 64, gy - 60, gx - 50, gy - 72);
      // Upper story left
      bg.lineTo(gx - 42, gy - 92);
      bg.lineTo(gx - 72, gy - 98);
      // Broken upper hip-gable roof ridge
      bg.quadraticCurveTo(gx - 16, gy - 122, gx + 18, gy - 114);
      bg.lineTo(gx + 34, gy - 92);
      bg.lineTo(gx + 52, gy - 74);
      // Collapsed lower right eave
      bg.lineTo(gx + 86, gy - 46);
      bg.lineTo(gx + 60, gy - 38);
      bg.lineTo(gx + 60, gy + 120);
      // Arched gateway cutout
      bg.lineTo(gx + 22, gy + 120);
      bg.lineTo(gx + 22, gy + 16);
      bg.arc(gx - 4, gy + 16, 26, 0, Math.PI, true);
      bg.lineTo(gx - 30, gy + 120);
      bg.closePath();
      bg.fill();
      // Broken 4-tier Tang pagoda spire on far right
      const rx = w * 0.87 + px * 0.5;
      const ry = h * 0.58 + py * 0.4;
      bg.beginPath();
      bg.moveTo(rx - 30, ry + 110);
      for (let tier = 0; tier < 3; tier++) {
        const tw = 58 - tier * 13;
        const ty = ry - tier * 26;
        bg.lineTo(rx - tw * 0.36, ty);
        bg.lineTo(rx - tw * 0.78, ty - 3);
        bg.quadraticCurveTo(rx - tw * 0.46, ty - 10, rx - tw * 0.28, ty - 22);
      }
      bg.lineTo(rx, ry - 94);
      bg.lineTo(rx + 10, ry - 74);
      for (let tier = 2; tier >= 0; tier--) {
        const tw = 58 - tier * 13;
        const ty = ry - tier * 26;
        bg.lineTo(rx + tw * 0.28, ty - 22);
        bg.quadraticCurveTo(rx + tw * 0.46, ty - 10, rx + tw * 0.78, ty - 3);
        bg.lineTo(rx + tw * 0.36, ty);
      }
      bg.lineTo(rx + 30, ry + 110);
      bg.closePath();
      bg.fill();
      bg.restore();

      // Rising war smoke beacons upon completion / alert
      if (st.smokeLevel > 0.02) {
        const beacons = [
          { x: w * 0.24 + px * 0.5, baseY: h * 0.58, scale: 1.0 },
          { x: w * 0.78 + px * 0.4, baseY: h * 0.54, scale: 0.78 },
        ];
        bg.save();
        for (const bc of beacons) {
          for (let i = 0; i < 8; i++) {
            const u = ((t * 0.09 + i / 8) % 1);
            const sx = bc.x + Math.sin(t * 0.7 + i * 1.4) * (10 + u * 28) + u * 36;
            const sy = bc.baseY - u * h * 0.48 * st.smokeLevel * bc.scale;
            const r = (14 + u * 56) * bc.scale;
            const sg = bg.createRadialGradient(sx, sy, 2, sx, sy, r);
            sg.addColorStop(0, `rgba(18, 16, 16, ${(1 - u) * 0.34 * st.smokeLevel})`);
            sg.addColorStop(1, 'rgba(18, 16, 16, 0)');
            bg.fillStyle = sg;
            bg.beginPath();
            bg.arc(sx, sy, r, 0, Math.PI * 2);
            bg.fill();
          }
          // Tiny distant ember glow at beacon base
          const eg = bg.createRadialGradient(bc.x, bc.baseY, 1, bc.x, bc.baseY, 26);
          eg.addColorStop(0, `rgba(255, 110, 42, ${0.52 * st.smokeLevel})`);
          eg.addColorStop(1, 'rgba(255, 110, 42, 0)');
          bg.fillStyle = eg;
          bg.beginPath();
          bg.arc(bc.x, bc.baseY, 26, 0, Math.PI * 2);
          bg.fill();
        }
        bg.restore();
      }
    } else if (pal.id === 'hall') {
      // Soaring shadowed Tang timber rafters & swaying tattered silk banners
      bg.save();
      bg.fillStyle = 'rgba(10, 9, 11, 0.72)';
      bg.fillRect(0, 0, w, h * 0.085);
      // Giant diagonal collar beams framing edges
      bg.strokeStyle = 'rgba(14, 12, 13, 0.78)';
      bg.lineWidth = Math.max(12, w * 0.016);
      bg.beginPath();
      bg.moveTo(-20, h * 0.14);
      bg.lineTo(w * 0.36, -10);
      bg.moveTo(w + 20, h * 0.16);
      bg.lineTo(w * 0.64, -10);
      bg.stroke();

      // Vertical shadow pillars on extreme edges
      bg.fillStyle = 'rgba(11, 10, 12, 0.62)';
      bg.fillRect(w * 0.05 + px * 0.8, 0, w * 0.028, h);
      bg.fillRect(w * 0.92 + px * 0.8, 0, w * 0.028, h);

      // 4 swaying tattered banners
      const banners = [0.16, 0.27, 0.73, 0.84];
      for (let i = 0; i < banners.length; i++) {
        const bx = w * banners[i] + px * 0.65;
        const bh = h * (i % 2 === 0 ? 0.34 : 0.24);
        const bw = 18;
        const sway = Math.sin(t * 0.9 + i * 1.9) * 10;
        bg.fillStyle = 'rgba(34, 24, 20, 0.42)';
        bg.beginPath();
        bg.moveTo(bx - bw * 0.5, 0);
        bg.lineTo(bx + bw * 0.5, 0);
        bg.quadraticCurveTo(bx + bw * 0.5 + sway * 0.5, bh * 0.6, bx + bw * 0.2 + sway, bh);
        bg.lineTo(bx + sway * 0.8, bh - 26);
        bg.lineTo(bx - bw * 0.4 + sway, bh - 6);
        bg.quadraticCurveTo(bx - bw * 0.5 + sway * 0.5, bh * 0.5, bx - bw * 0.5, 0);
        bg.closePath();
        bg.fill();
      }
      // Warm amber bloom when long-burning bronze lamp is ignited
      if (st.lampBoost > 0.02) {
        const lg = bg.createRadialGradient(w * 0.5, h * 0.5, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.48);
        lg.addColorStop(0, `rgba(255, 178, 88, ${0.2 * st.lampBoost})`);
        lg.addColorStop(1, 'rgba(0,0,0,0)');
        bg.fillStyle = lg;
        bg.fillRect(0, 0, w, h);
      }
      bg.restore();
    } else if (pal.id === 'altar') {
      // Chapter 3: Colossal cracked Buddha head & fractured halo rising when heartscape activates!
      const hs = st.heartscape;
      if (hs > 0.01) {
        bg.save();
        const cx = w * 0.5 + px * 0.45;
        const cy = h * (0.48 - (1 - hs) * 0.22) + py * 0.35;
        const R = Math.min(w, h) * (0.34 + hs * 0.08);
        bg.globalAlpha = hs * 0.52;

        // Fractured monumental solar halo
        bg.strokeStyle = 'rgba(242, 224, 178, 0.34)';
        bg.lineWidth = 2.2;
        bg.beginPath();
        bg.arc(cx, cy, R * 1.18, 0.2, Math.PI * 0.86);
        bg.stroke();
        bg.beginPath();
        bg.arc(cx, cy, R * 1.18, Math.PI * 1.08, Math.PI * 1.88);
        bg.stroke();
        bg.setLineDash([8, 12]);
        bg.lineWidth = 1.2;
        bg.beginPath();
        bg.arc(cx, cy, R * 1.36, t * 0.04, t * 0.04 + Math.PI * 2);
        bg.stroke();
        bg.setLineDash([]);

        // Colossal seamless single-path Buddha silhouette (zero internal alpha seams!)
        const bGrad = bg.createLinearGradient(cx, cy - R * 0.85, cx, h + 10);
        bGrad.addColorStop(0, '#0a1018');
        bGrad.addColorStop(0.68, '#0f1722');
        bGrad.addColorStop(1, pal.fogBottom);
        bg.globalAlpha = hs * 0.62;
        bg.fillStyle = bGrad;
        bg.beginPath();
        // Start at crown ushnisha apex
        bg.moveTo(cx, cy - R * 0.76);
        // Right ushnisha & brow
        bg.bezierCurveTo(cx + R * 0.14, cy - R * 0.76, cx + R * 0.19, cy - R * 0.65, cx + R * 0.17, cy - R * 0.54);
        bg.bezierCurveTo(cx + R * 0.36, cy - R * 0.48, cx + R * 0.44, cy - R * 0.30, cx + R * 0.44, cy - R * 0.12);
        // Right elongated pendant earlobe
        bg.bezierCurveTo(cx + R * 0.53, cy - R * 0.10, cx + R * 0.54, cy + R * 0.14, cx + R * 0.50, cy + R * 0.28);
        bg.bezierCurveTo(cx + R * 0.48, cy + R * 0.36, cx + R * 0.41, cy + R * 0.35, cx + R * 0.39, cy + R * 0.24);
        // Right jaw & neck
        bg.bezierCurveTo(cx + R * 0.36, cy + R * 0.40, cx + R * 0.28, cy + R * 0.48, cx + R * 0.22, cy + R * 0.53);
        bg.lineTo(cx + R * 0.25, cy + R * 0.62);
        // Right sweeping monumental shoulder
        bg.bezierCurveTo(cx + R * 0.78, cy + R * 0.66, cx + R * 1.12, cy + R * 0.92, cx + R * 1.38, h + 20);
        bg.lineTo(cx - R * 1.38, h + 20);
        // Left sweeping monumental shoulder
        bg.bezierCurveTo(cx - R * 1.12, cy + R * 0.92, cx - R * 0.78, cy + R * 0.66, cx - R * 0.25, cy + R * 0.62);
        bg.lineTo(cx - R * 0.22, cy + R * 0.53);
        // Left jaw & elongated earlobe
        bg.bezierCurveTo(cx - R * 0.28, cy + R * 0.48, cx - R * 0.36, cy + R * 0.40, cx - R * 0.39, cy + R * 0.24);
        bg.bezierCurveTo(cx - R * 0.41, cy + R * 0.35, cx - R * 0.48, cy + R * 0.36, cx - R * 0.50, cy + R * 0.28);
        bg.bezierCurveTo(cx - R * 0.54, cy + R * 0.14, cx - R * 0.53, cy - R * 0.10, cx - R * 0.44, cy - R * 0.12);
        // Left brow & ushnisha
        bg.bezierCurveTo(cx - R * 0.44, cy - R * 0.30, cx - R * 0.36, cy - R * 0.48, cx - R * 0.17, cy - R * 0.54);
        bg.bezierCurveTo(cx - R * 0.19, cy - R * 0.65, cx - R * 0.14, cy - R * 0.76, cx, cy - R * 0.76);
        bg.closePath();
        bg.fill();

        // Single glowing gold-crimson fracture slicing diagonally through the colossus
        bg.globalAlpha = hs * 0.68;
        bg.strokeStyle = 'rgba(252, 232, 182, 0.78)';
        bg.lineWidth = 2.6;
        bg.beginPath();
        bg.moveTo(cx - R * 0.11, cy - R * 0.72);
        bg.lineTo(cx + R * 0.04, cy - R * 0.22);
        bg.lineTo(cx - R * 0.06, cy + R * 0.18);
        bg.lineTo(cx + R * 0.14, cy + R * 0.68);
        bg.stroke();
        // Faint golden hairline rim along upper crown & shoulders
        bg.strokeStyle = 'rgba(242, 224, 178, 0.22)';
        bg.lineWidth = 1.4;
        bg.stroke();
        bg.restore();
      }
    } else if (pal.id === 'burial_mound') {
      // Chapter 4: Endless distant marching army silhouette & giant ragged "梁" banner creeping across horizon!
      this.marchOffset = (this.marchOffset + 0.008) % 1;
      const horizonY = h * 0.64 + py * 0.4;
      bg.save();
      bg.fillStyle = 'rgba(20, 21, 20, 0.52)';
      bg.strokeStyle = 'rgba(20, 21, 20, 0.58)';
      const count = 48;
      const span = w + 320;
      for (let i = 0; i < count; i++) {
        const x = ((i / count - t * 0.0045) % 1 + 1) % 1 * span - 160 + px * 0.5;
        const bob = Math.sin(t * 2.8 + i * 1.7) * 1.4;
        // Tiny marching soldier silhouette
        bg.fillRect(x - 2, horizonY - 12 + bob, 4, 16);
        // Slanted spear
        bg.lineWidth = 1.2;
        bg.beginPath();
        bg.moveTo(x + 1, horizonY - 2 + bob);
        bg.lineTo(x - 7, horizonY - 38 - (i % 3) * 6 + bob);
        bg.stroke();
        // Giant war banner every 16th soldier
        if (i % 16 === 6) {
          const fy = horizonY - 72 + bob;
          bg.lineWidth = 2.0;
          bg.beginPath();
          bg.moveTo(x, horizonY);
          bg.lineTo(x, fy);
          bg.stroke();
          const flutter = Math.sin(t * 3.1 + i) * 5;
          bg.fillStyle = 'rgba(84, 22, 18, 0.44)';
          bg.beginPath();
          bg.moveTo(x, fy);
          bg.lineTo(x + 34, fy + 6 + flutter);
          bg.lineTo(x + 26, fy + 16);
          bg.lineTo(x + 36, fy + 26 + flutter * 0.6);
          bg.lineTo(x, fy + 28);
          bg.closePath();
          bg.fill();
          bg.fillStyle = 'rgba(20, 21, 20, 0.52)';
        }
      }
      bg.restore();
    } else if (pal.id === 'ruined_temple') {
      // Chapter 5: Encroaching ring of crimson torches & bristling spears on both sides!
      const si = st.siegeIntensity;
      if (si > 0.02) {
        bg.save();
        const torchCount = Math.round(14 * Math.min(1.6, si));
        for (let i = 0; i < torchCount; i++) {
          const onLeft = i % 2 === 0;
          const rank = Math.floor(i / 2);
          const u = 0.04 + (rank / Math.max(1, torchCount / 2)) * 0.24 * Math.min(1.3, 0.7 + si * 0.4);
          const tx = (onLeft ? u : 1 - u) * w + px * (0.4 + (rank % 3) * 0.15);
          const ty = h * (0.56 + (rank % 4) * 0.065) + py * 0.35;
          const flick = 0.78 + Math.sin(t * 11 + i * 2.9) * 0.22;

          // Bristling angled spears behind torch
          bg.strokeStyle = `rgba(6, 7, 10, ${0.68 * Math.min(1, si)})`;
          bg.lineWidth = 1.6;
          bg.beginPath();
          bg.moveTo(tx - (onLeft ? 8 : -8), ty + 90);
          bg.lineTo(tx + (onLeft ? 18 : -18), ty - 52);
          bg.stroke();

          // Warm-crimson torch halo
          const r = (28 + (rank % 3) * 14) * flick * Math.min(1.4, si);
          const tg = bg.createRadialGradient(tx, ty, 1, tx, ty, r);
          tg.addColorStop(0, `rgba(255, 148, 56, ${0.78 * Math.min(1, si)})`);
          tg.addColorStop(0.35, `rgba(196, 48, 24, ${0.38 * Math.min(1, si)})`);
          tg.addColorStop(1, 'rgba(0,0,0,0)');
          bg.fillStyle = tg;
          bg.beginPath();
          bg.arc(tx, ty, r, 0, Math.PI * 2);
          bg.fill();
        }
        // Subtle crimson glow reflecting off low horizon smoke
        const sg = bg.createLinearGradient(0, h * 0.65, 0, h);
        sg.addColorStop(0, 'rgba(0,0,0,0)');
        sg.addColorStop(1, `rgba(98, 22, 16, ${Math.min(0.42, si * 0.24)})`);
        bg.fillStyle = sg;
        bg.fillRect(0, h * 0.65, w, h * 0.35);
        bg.restore();
      }
    }
  }

  _getRayGeometry(ray, t, parallaxScale = 1) {
    const w = this.width;
    const h = this.height;
    const sway = Math.sin(t * ray.speed * 0.6 + ray.phase) * 0.014;
    const topX = (ray.x + sway + this.storyState.muralShift * 0.08) * w + this.parallaxX * 36 * parallaxScale;
    const topW = ray.topW * w;
    const botX = topX + this.palette.rayAngle * h;
    const botW = ray.botW * w;
    const breath = 0.82 + Math.sin(t * ray.speed + ray.phase) * 0.18;
    const alpha = ray.alpha * breath * (1 + this.bloomBoost * 0.65);
    return { topX, topW, botX, botW, alpha, cool: Boolean(ray.cool) };
  }

  _sampleRayExposure(x, y, rays) {
    const tY = Math.max(0, Math.min(1, y / this.height));
    let exposure = 0;
    for (const r of rays) {
      const cx = r.topX + (r.botX - r.topX) * tY;
      const halfW = (r.topW + (r.botW - r.topW) * tY) * 0.62;
      const d = Math.abs(x - cx);
      if (d < halfW) {
        const k = 1 - d / halfW;
        exposure = Math.max(exposure, k * k * (1 - tY * 0.28));
      }
    }
    return exposure;
  }

  _drawRays(ctx, rays, weight, rgb, targetW = this.width, targetH = this.height) {
    if (
      !this._lastSpriteRgb ||
      Math.abs(rgb[0] - this._lastSpriteRgb[0]) +
        Math.abs(rgb[1] - this._lastSpriteRgb[1]) +
        Math.abs(rgb[2] - this._lastSpriteRgb[2]) >
        6
    ) {
      this._rebuildRaySprites(rgb);
    }
    const sx = targetW / this.width;
    const sy = targetH / this.height;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const r of rays) {
      const sprite = r.cool ? this.rayCoolSprite : this.raySprite;
      const topX = r.topX * sx;
      const botX = r.botX * sx;
      const dx = botX - topX;
      const dy = targetH + 40 * sy;
      const len = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx) - Math.PI / 2;
      const beamW = (r.topW + r.botW) * 0.92 * sx;

      ctx.save();
      ctx.translate(topX, -24 * sy);
      ctx.rotate(angle);
      ctx.globalAlpha = Math.min(0.95, r.alpha * weight * 1.15);
      // Draw 3 softly fanning overlapping feathered passes for a natural conical god-ray!
      ctx.drawImage(sprite, -beamW * 0.55, 0, beamW * 1.1, len);
      ctx.save();
      ctx.rotate(-0.045);
      ctx.globalAlpha *= 0.45;
      ctx.drawImage(sprite, -beamW * 0.48, 0, beamW * 0.96, len * 0.96);
      ctx.restore();
      ctx.save();
      ctx.rotate(0.045);
      ctx.globalAlpha *= 0.45;
      ctx.drawImage(sprite, -beamW * 0.48, 0, beamW * 0.96, len * 0.96);
      ctx.restore();
      ctx.restore();
    }
    ctx.restore();
  }

  updateAndRender(dt) {
    if (!this.palette) return;
    this.time += dt;
    this.bloomBoost = Math.max(0, this.bloomBoost - dt * 0.55);
    this.tinnitusFlash = Math.max(0, this.tinnitusFlash - dt * 1.15);

    const st = this.storyState;
    const lerp = (cur, tgt, rate) => cur + (tgt - cur) * Math.min(1, dt * rate);
    st.heartscape = lerp(st.heartscape, st.targetHeartscape, 1.35);
    st.rage = lerp(st.rage, st.targetRage, 2.2);
    st.smokeLevel = lerp(st.smokeLevel, st.targetSmokeLevel, 0.9);
    st.siegeIntensity = lerp(st.siegeIntensity, st.targetSiegeIntensity, 1.4);
    st.lampBoost = lerp(st.lampBoost, st.targetLampBoost, 1.8);
    st.muralShift = lerp(st.muralShift, st.targetMuralShift, 3.2);

    const targetRgb = this.vowRayRgb || this.palette.rayColor;
    for (let i = 0; i < 3; i++) {
      this.activeRayRgb[i] += (targetRgb[i] - this.activeRayRgb[i]) * Math.min(1, dt * 1.8);
    }
    const rgb = this.activeRayRgb.map((v) => Math.round(v));

    const t = this.time;
    const w = this.width;
    const h = this.height;
    const pal = this.palette;

    // =================== 1. BACK CANVAS ===================
    const bg = this.bgCtx;
    const skyGrad = bg.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, pal.sky[0]);
    skyGrad.addColorStop(0.54, pal.sky[1]);
    skyGrad.addColorStop(1, pal.sky[2]);
    bg.fillStyle = skyGrad;
    bg.fillRect(0, 0, w, h);

    // Subtle atmospheric horizon glow
    const hg = bg.createRadialGradient(w * 0.5, h * 0.56, 20, w * 0.5, h * 0.56, Math.max(w, h) * 0.58);
    hg.addColorStop(0, pal.horizonGlow);
    hg.addColorStop(1, 'rgba(0,0,0,0)');
    bg.fillStyle = hg;
    bg.fillRect(0, 0, w, h);

    // Pale frost-silver moon in Chapter 5 (painterly ink-wash mottled disc with wispy soft veil)
    if (pal.hasMoon) {
      const mx = w * 0.30 + this.parallaxX * 14;
      const my = h * 0.24 + this.parallaxY * 8;
      const halo = bg.createRadialGradient(mx, my, 16, mx, my, 210);
      halo.addColorStop(0, 'rgba(220, 234, 248, 0.34)');
      halo.addColorStop(0.28, 'rgba(182, 206, 234, 0.14)');
      halo.addColorStop(0.65, 'rgba(140, 168, 204, 0.04)');
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      bg.fillStyle = halo;
      bg.beginPath();
      bg.arc(mx, my, 210, 0, Math.PI * 2);
      bg.fill();

      // Soft-rimmed moon body
      const disc = bg.createRadialGradient(mx - 6, my - 6, 4, mx, my, 38);
      disc.addColorStop(0, 'rgba(238, 244, 250, 0.86)');
      disc.addColorStop(0.76, 'rgba(212, 224, 238, 0.72)');
      disc.addColorStop(0.94, 'rgba(184, 202, 224, 0.32)');
      disc.addColorStop(1, 'rgba(164, 188, 218, 0)');
      bg.fillStyle = disc;
      bg.beginPath();
      bg.arc(mx, my, 38, 0, Math.PI * 2);
      bg.fill();

      // Subtle sumi-ink lunar maria blotches
      bg.save();
      bg.globalAlpha = 0.14;
      bg.fillStyle = '#5a6b82';
      bg.beginPath();
      bg.arc(mx - 9, my - 5, 11, 0, Math.PI * 2);
      bg.arc(mx + 10, my + 8, 9, 0, Math.PI * 2);
      bg.arc(mx + 6, my - 12, 6, 0, Math.PI * 2);
      bg.fill();
      bg.restore();

      // Drifting wispy cloud strand partially crossing the lower moon
      const drift = Math.sin(t * 0.16) * 18;
      bg.save();
      bg.translate(mx + 12 + drift, my + 14);
      bg.scale(1, 0.24);
      const wc = bg.createRadialGradient(0, 0, 0, 0, 0, 82);
      wc.addColorStop(0, 'rgba(18, 24, 34, 0.56)');
      wc.addColorStop(0.6, 'rgba(18, 24, 34, 0.22)');
      wc.addColorStop(1, 'rgba(18, 24, 34, 0)');
      bg.fillStyle = wc;
      bg.beginPath();
      bg.arc(0, 0, 82, 0, Math.PI * 2);
      bg.fill();
      bg.restore();
    }

    // Slow drifting ink-wash clouds
    for (const c of this.clouds) {
      c.u = (c.u + c.speed * dt) % 1.4;
      const cx = (c.u - 0.2) * w + this.parallaxX * 18;
      const cy = c.v * h;
      const rx = c.rx * w;
      const ry = c.ry * h;
      bg.save();
      bg.translate(cx, cy);
      bg.scale(1, ry / rx);
      const cg = bg.createRadialGradient(0, 0, 0, 0, 0, rx);
      cg.addColorStop(0, pal.clouds);
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      bg.fillStyle = cg;
      bg.beginPath();
      bg.arc(0, 0, rx, 0, Math.PI * 2);
      bg.fill();
      bg.restore();
    }

    // 3 distant misty mountain silhouettes
    for (const m of this.mountains) {
      const ox = this.parallaxX * 42 * m.parallax;
      const oy = this.parallaxY * 14 * m.parallax;
      bg.fillStyle = m.color;
      bg.beginPath();
      bg.moveTo(-60, h + 20);
      for (const p of m.pts) {
        bg.lineTo(p.u * (w + 120) - 60 + ox, p.v * h + oy);
      }
      bg.lineTo(w + 60, h + 20);
      bg.closePath();
      bg.fill();
    }

    // Monumental story-driven silhouettes (smoke beacons, banners, colossus, marching army, siege torches)
    this._drawRealmMonuments(bg, w, h, t, pal);

    // Bottom deep haze blending seamlessly into WebGL screen-bottom mist fog
    const botMist = bg.createLinearGradient(0, h * 0.58, 0, h * 0.98);
    botMist.addColorStop(0, 'rgba(0,0,0,0)');
    botMist.addColorStop(0.62, pal.fogBottom);
    botMist.addColorStop(1, pal.fogBottom);
    bg.fillStyle = botMist;
    bg.fillRect(0, h * 0.58, w, h * 0.42);

    // Back-layer volumetric god rays (weight ~0.65)
    const backRays = pal.rays.map((r) => this._getRayGeometry(r, t, 0.88));
    this._drawRays(bg, backRays, 0.65, rgb);

    // =================== 2. FRONT FX CANVAS ===================
    const fx = this.fxCtx;
    fx.clearRect(0, 0, w, h);

    // Clear 1/4 bloom buffer
    const bw = this.bloom0.width;
    const bh = this.bloom0.height;
    this.b0Ctx.clearRect(0, 0, bw, bh);

    // Front-layer drifting low abyss mist
    const mc = pal.mistColor;
    for (const p of this.mistPuffs) {
      p.u += p.speed * dt;
      if (p.u > 1.35) p.u = -0.35;
      if (p.u < -0.35) p.u = 1.35;
      const px = p.u * w + this.parallaxX * 64 * p.parallax;
      const py = p.v * h;
      const rx = p.rx * w;
      const ry = p.ry * h;
      fx.save();
      fx.translate(px, py);
      fx.scale(1, ry / rx);
      const mg = fx.createRadialGradient(0, 0, 0, 0, 0, rx);
      mg.addColorStop(0, `rgba(${mc[0]}, ${mc[1]}, ${mc[2]}, ${p.alpha})`);
      mg.addColorStop(1, `rgba(${mc[0]}, ${mc[1]}, ${mc[2]}, 0)`);
      fx.fillStyle = mg;
      fx.beginPath();
      fx.arc(0, 0, rx, 0, Math.PI * 2);
      fx.fill();
      fx.restore();
    }

    // Front-layer soft god rays (weight ~0.35)
    const frontRays = pal.rays.map((r) => this._getRayGeometry(r, t, 1.0));
    this._drawRays(fx, frontRays, 0.34, rgb);
    this._drawRays(this.b0Ctx, frontRays, 0.42, rgb, bw, bh);

    // 3-layer illuminated floating dust motes & leaves (reverse upward in heartscape / ignite embers when rage > 0)
    const emberThreshold = Math.min(0.45, st.rage * 0.14 + st.siegeIntensity * 0.12);
    for (let pi = 0; pi < this.particles.length; pi++) {
      const p = this.particles[pi];
      const speedMul = p.layer === 0 ? 0.65 : p.layer === 1 ? 1.0 : 1.35;
      const isEmber = !p.isLeaf && (pi % 19) / 19 < emberThreshold;
      const vyEff = isEmber
        ? -Math.abs(p.vy) * 1.8 - 10
        : st.heartscape > 0.12
        ? -Math.abs(p.vy) * (1 + st.heartscape * 1.8) - 10
        : p.vy;
      p.x += (p.vx + Math.sin(t * p.freq + p.phase) * 9) * dt * speedMul;
      p.y += (vyEff + Math.cos(t * p.freq * 0.8 + p.phase) * 4) * dt * speedMul;
      if (p.x < -16) p.x = w + 16;
      if (p.x > w + 16) p.x = -16;
      if (p.y < -16) p.y = h + 16;
      if (p.y > h + 16) p.y = -16;

      if (isEmber) {
        const a = 0.55 + Math.sin(t * 7 + p.phase) * 0.32;
        fx.save();
        fx.globalCompositeOperation = 'screen';
        fx.fillStyle = `rgba(255, ${96 + (pi % 7) * 14}, 38, ${a})`;
        fx.beginPath();
        fx.arc(p.x, p.y, p.size * 1.05, 0, Math.PI * 2);
        fx.fill();
        fx.restore();
        continue;
      }

      if (p.isLeaf) {
        p.rot += p.rotSpeed * dt;
        fx.save();
        fx.translate(p.x, p.y);
        fx.rotate(p.rot);
        fx.fillStyle = p.leafColor;
        fx.globalAlpha = 0.62;
        fx.beginPath();
        fx.ellipse(0, 0, p.size, p.size * 0.42, 0, 0, Math.PI * 2);
        fx.fill();
        fx.restore();
        continue;
      }

      const lit = this._sampleRayExposure(p.x, p.y, frontRays);
      const twinkle = 0.72 + Math.sin(t * 2.8 + p.phase) * 0.28;
      if (lit > 0.08) {
        // Illuminated antique-gold dust mote inside god ray!
        const a = Math.min(0.92, (p.alpha * 0.55 + lit * 0.78) * twinkle);
        fx.save();
        fx.globalCompositeOperation = 'screen';
        fx.fillStyle = `rgba(${Math.min(255, rgb[0] + 18)}, ${Math.min(255, rgb[1] + 12)}, ${Math.min(255, rgb[2] + 6)}, ${a})`;
        fx.beginPath();
        fx.arc(p.x, p.y, p.size * (1 + lit * 0.45), 0, Math.PI * 2);
        fx.fill();
        fx.restore();

        // Feed bright dust mote into bloom buffer
        this.b0Ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a * 0.7})`;
        this.b0Ctx.beginPath();
        this.b0Ctx.arc((p.x / w) * bw, (p.y / h) * bh, Math.max(1.2, p.size * 0.8), 0, Math.PI * 2);
        this.b0Ctx.fill();
      } else {
        // Quiet muted ash-grey mote in ambient shadow
        fx.fillStyle = `rgba(182, 180, 172, ${p.alpha * 0.24 * twinkle})`;
        fx.beginPath();
        fx.arc(p.x, p.y, p.size * 0.75, 0, Math.PI * 2);
        fx.fill();
      }
    }

    // Multi-level downsampled Soft Bloom (1/4 -> 1/8 -> 1/16 -> screen composite)
    this.b1Ctx.clearRect(0, 0, this.bloom1.width, this.bloom1.height);
    this.b1Ctx.imageSmoothingEnabled = true;
    this.b1Ctx.drawImage(this.bloom0, 0, 0, this.bloom1.width, this.bloom1.height);

    this.b2Ctx.clearRect(0, 0, this.bloom2.width, this.bloom2.height);
    this.b2Ctx.imageSmoothingEnabled = true;
    this.b2Ctx.drawImage(this.bloom1, 0, 0, this.bloom2.width, this.bloom2.height);

    fx.save();
    fx.globalCompositeOperation = 'screen';
    fx.globalAlpha = 0.22 + this.bloomBoost * 0.24;
    fx.drawImage(this.bloom1, 0, 0, w, h);
    fx.globalAlpha = 0.18 + this.bloomBoost * 0.2;
    fx.drawImage(this.bloom2, 0, 0, w, h);
    fx.restore();

    // Subtle bottom-corner dark swaying grass/fern/reed silhouettes
    fx.save();
    fx.fillStyle = 'rgba(5, 7, 10, 0.86)';
    for (const b of this.blades) {
      const bx = b.u * w;
      const sway = Math.sin(t * b.speed + b.phase) * 0.14;
      const tipX = bx + Math.sin(b.lean + sway) * b.h;
      const tipY = h - Math.cos(b.lean + sway) * b.h;
      fx.beginPath();
      fx.moveTo(bx - b.w * 0.5, h + 4);
      fx.quadraticCurveTo(bx + (tipX - bx) * 0.3, h - b.h * 0.55, tipX, tipY);
      fx.quadraticCurveTo(bx + (tipX - bx) * 0.45 + b.w * 0.5, h - b.h * 0.5, bx + b.w * 0.5, h + 4);
      fx.closePath();
      fx.fill();
    }
    fx.restore();

    // Cinematic dark-obsidian radial vignette framing the corners
    const vigAlpha = Math.min(0.94, (pal.vignette ?? 0.64) + st.gateClose * 0.28 + this.tinnitusFlash * 0.25);
    const vig = fx.createRadialGradient(
      w * 0.5,
      h * 0.48,
      Math.min(w, h) * Math.max(0.14, 0.34 - st.gateClose * 0.14),
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.72
    );
    vig.addColorStop(0, 'rgba(3, 4, 6, 0)');
    vig.addColorStop(1, `rgba(3, 4, 6, ${vigAlpha})`);
    fx.fillStyle = vig;
    fx.fillRect(0, 0, w, h);

    // Subtle crimson-sumi ink veins in corners when 赤髓煞 rage > 0
    if (st.rage > 0.05) {
      const pulse = 0.72 + Math.sin(t * 2.8) * 0.28;
      const alpha = Math.min(0.55, st.rage * 0.16) * pulse;
      fx.save();
      const rg = fx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.36, w * 0.5, h * 0.5, Math.max(w, h) * 0.74);
      rg.addColorStop(0, 'rgba(0,0,0,0)');
      rg.addColorStop(1, `rgba(116, 14, 16, ${alpha})`);
      fx.fillStyle = rg;
      fx.fillRect(0, 0, w, h);
      // Organic branching ink tendrils in 4 corners
      fx.strokeStyle = `rgba(138, 18, 22, ${alpha * 0.9})`;
      fx.lineWidth = 1.4;
      const corners = [
        [0, 0, 1, 1],
        [w, 0, -1, 1],
        [0, h, 1, -1],
        [w, h, -1, -1],
      ];
      for (const [cx, cy, dx, dy] of corners) {
        const reach = Math.min(w, h) * (0.1 + st.rage * 0.055);
        for (let b = 0; b < 3; b++) {
          fx.beginPath();
          fx.moveTo(cx, cy);
          const mx = cx + dx * reach * (0.35 + b * 0.14);
          const my = cy + dy * reach * (0.55 - b * 0.12);
          const ex = cx + dx * reach * (0.7 + b * 0.18);
          const ey = cy + dy * reach * (0.92 - b * 0.22);
          fx.quadraticCurveTo(mx, my, ex, ey);
          fx.stroke();
        }
      }
      fx.restore();
    }

    // Chapter 3 tinnitus crimson-pale shatter flash
    if (this.tinnitusFlash > 0.01) {
      fx.save();
      fx.fillStyle = `rgba(248, 224, 210, ${this.tinnitusFlash * this.tinnitusFlash * 0.45})`;
      fx.fillRect(0, 0, w, h);
      fx.restore();
    }

    // Woodblock-print kill flash (stark brief ivory/crimson flash + calligrapher diagonal slash!)
    if (this.woodblockFlash.age < this.woodblockFlash.life) {
      this.woodblockFlash.age += dt;
      const u = Math.min(1, this.woodblockFlash.age / this.woodblockFlash.life);
      const peak = (1 - u) * (1 - u) * this.woodblockFlash.strength;
      fx.save();
      if (u < 0.28) {
        fx.fillStyle = this.woodblockFlash.crimson
          ? `rgba(182, 24, 20, ${peak * 0.42})`
          : `rgba(248, 240, 222, ${peak * 0.34})`;
        fx.fillRect(0, 0, w, h);
      }
      // Razor diagonal brush slash across center
      fx.translate(w * 0.5, h * 0.5);
      fx.rotate(this.woodblockFlash.angle);
      const len = Math.max(w, h) * 1.15;
      const thick = (1 - u) * (this.woodblockFlash.crimson ? 16 : 9) * this.woodblockFlash.strength;
      fx.fillStyle = this.woodblockFlash.crimson
        ? `rgba(255, 86, 56, ${peak * 0.92})`
        : `rgba(255, 246, 226, ${peak * 0.88})`;
      fx.beginPath();
      fx.moveTo(-len * 0.5, 0);
      fx.lineTo(0, -thick);
      fx.lineTo(len * 0.5, 0);
      fx.lineTo(0, thick);
      fx.closePath();
      fx.fill();
      fx.restore();
    }
  }
}
