/**
 * 电影级圣光与氛围渲染管线
 * - 16:9 高清手绘原画等比宽银幕运镜与微推镜（Camera Pan + Sacred Zoom）
 * - 动态斜射丁达尔体积圣光柱（Volumetric God Rays，随视差轻移 + 呼吸律动）
 * - 实时点光源、长明灯烛火、神像裂隙圣光脉动
 * - 离屏柔和泛光（Offscreen Soft Bloom Pass）
 * - 互动前景暗部风吹草叶与柏枝剪影（角色走过会自然拂动避让）
 * - 三层神圣粒子系统（漂进光柱时自动被照亮化作鎏金光尘！）
 * - 场景内精致唐风菱形交互光纹光标
 */

export class AtmosphereRenderer {
  constructor() {
    this.bloomCanvas = document.createElement('canvas');
    this.bloomCtx = this.bloomCanvas.getContext('2d');
    this.particles = [];
    this.foregroundBlades = [];
    this.time = 0;
    this.currentMapId = null;
  }

  initForMap(mapCfg) {
    this.currentMapId = mapCfg.id;
    this.particles = [];
    const count = mapCfg.id === 'altar' ? 115 : mapCfg.id === 'hall' ? 95 : 85;
    for (let i = 0; i < count; i++) {
      this.particles.push(this._spawnParticle(mapCfg, true));
    }

    // Generate organic foreground silhouettes (grass / reeds / fallen cypress shoots)
    this.foregroundBlades = [];
    const bladeCount = mapCfg.id === 'courtyard' ? 120 : mapCfg.id === 'altar' ? 56 : 32;
    for (let i = 0; i < bladeCount; i++) {
      this.foregroundBlades.push({
        u: Math.random(), // normalized along world width
        height: 28 + Math.random() * (mapCfg.id === 'courtyard' ? 68 : 42),
        width: 2.2 + Math.random() * 3.8,
        lean: (Math.random() - 0.5) * 0.45,
        phase: Math.random() * Math.PI * 2,
        speed: 0.9 + Math.random() * 1.1,
        depth: 1.08 + Math.random() * 0.28,
        bend: 0,
        isFern: mapCfg.id === 'courtyard' && Math.random() < 0.22,
      });
    }
  }

  _spawnParticle(mapCfg, randomY = false) {
    const layer = Math.random() < 0.28 ? 0 : Math.random() < 0.72 ? 1 : 2;
    const isAltar = mapCfg.id === 'altar';
    const isHall = mapCfg.id === 'hall';
    return {
      x: Math.random() * mapCfg.width,
      yNorm: randomY ? Math.random() : isAltar ? 0.95 + Math.random() * 0.1 : -0.05,
      vx: isHall ? (Math.random() - 0.5) * 8 : -10 - Math.random() * 18,
      vy: isAltar ? -(10 + Math.random() * 20) : isHall ? 6 + Math.random() * 14 : 14 + Math.random() * 22,
      size: (layer === 0 ? 1.1 : layer === 1 ? 2.1 : 3.4) * (0.7 + Math.random() * 0.7),
      alpha: 0.22 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      layer, // 0 far, 1 mid, 2 foreground
      parallax: layer === 0 ? 0.78 : layer === 1 ? 1.0 : 1.28,
      driftFreq: 0.6 + Math.random() * 1.4,
      isLeaf: mapCfg.id === 'courtyard' && layer === 2 && Math.random() < 0.18,
    };
  }

  /**
   * Compute dynamic lighting intensity & tint at a world X position
   */
  sampleLightingAt(mapCfg, worldX, worldWidth, state) {
    const u = worldX / worldWidth;
    const tintOverride = this._getVowTint(mapCfg.id, state.activeVow);
    let exposure = 0.18;
    let lightDir = -0.3;
    let r = tintOverride ? tintOverride[0] : mapCfg.palette.ambientLight[0];
    let g = tintOverride ? tintOverride[1] : mapCfg.palette.ambientLight[1];
    let b = tintOverride ? tintOverride[2] : mapCfg.palette.ambientLight[2];

    for (const ray of mapCfg.lightZones) {
      const dist = Math.abs(u - ray.u);
      if (dist < ray.halfWidth * 1.6) {
        const factor = Math.pow(Math.max(0, 1 - dist / (ray.halfWidth * 1.6)), 1.5) * ray.intensity;
        if (factor > exposure) {
          exposure = Math.min(1, exposure + factor * 0.85);
          lightDir = ray.angle;
        }
      }
    }

    for (const pl of mapCfg.pointLights) {
      const dist = Math.abs(u - pl.u);
      const radiusU = pl.radiusU || 0.08;
      if (dist < radiusU) {
        const activeInt = pl.requiresFlag && !state.flags[pl.requiresFlag] ? pl.baseIntensity || 0.35 : pl.intensity;
        const boost = (1 - dist / radiusU) * activeInt * 0.65;
        exposure = Math.min(1, exposure + boost);
      }
    }

    return {
      lightExposure: Math.min(1, exposure),
      lightDir,
      lightColor: [r, g, b],
    };
  }

  _getVowTint(mapId, activeVow) {
    if (mapId !== 'altar' || !activeVow) return null;
    if (activeVow === 'guardian') return [236, 240, 214]; // Silver-gold moonlight
    if (activeVow === 'ember') return [255, 198, 134]; // Solemn amber-gold sunset
    if (activeVow === 'godless') return [214, 232, 250]; // Pure cold frost silver
    return null;
  }

  update(dt, mapCfg, player, worldWidth) {
    this.time += dt;

    // Update particles
    for (const p of this.particles) {
      p.x += (p.vx + Math.sin(this.time * p.driftFreq + p.phase) * 9) * dt;
      p.yNorm += (p.vy / 900) * dt;

      if (p.x < -80) p.x = worldWidth + 40;
      if (p.x > worldWidth + 80) p.x = -40;
      if (p.yNorm > 1.08) {
        p.yNorm = -0.06;
        p.x = Math.random() * worldWidth;
      } else if (p.yNorm < -0.08) {
        p.yNorm = 1.05;
        p.x = Math.random() * worldWidth;
      }
    }

    // Update interactive grass sway when player walks past
    const playerU = player.x / worldWidth;
    for (const blade of this.foregroundBlades) {
      const du = blade.u - playerU;
      let targetBend = 0;
      if (Math.abs(du) < 0.032 && player.onGround) {
        const push = (1 - Math.abs(du) / 0.032) * (Math.abs(player.vx) / 260 + 0.35);
        targetBend = (du >= 0 ? 1 : -1) * push * 0.55 + (player.vx / 280) * 0.25;
      }
      blade.bend += (targetBend - blade.bend) * Math.min(1, dt * 7.5);
    }
  }

  /**
   * Render complete scene with sacred lighting, character, bloom, and foreground parallax
   */
  render({
    ctx,
    width,
    height,
    mapCfg,
    bgImage,
    cameraX,
    cameraZoom,
    worldWidth,
    worldHeight,
    bgOffsetY = 0,
    groundY,
    player,
    characterRenderer,
    state,
    activeInteractable,
  }) {
    const t = this.time;
    const vowTint = this._getVowTint(mapCfg.id, state.activeVow);
    const rayBaseRgb = vowTint || mapCfg.palette.godRayColor;

    // Ensure offscreen bloom buffer is sized to 1/4 viewport
    const bw = Math.max(240, Math.floor(width / 4));
    const bh = Math.max(135, Math.floor(height / 4));
    if (this.bloomCanvas.width !== bw || this.bloomCanvas.height !== bh) {
      this.bloomCanvas.width = bw;
      this.bloomCanvas.height = bh;
    }
    const bctx = this.bloomCtx;
    bctx.clearRect(0, 0, bw, bh);

    // Clear main canvas
    ctx.fillStyle = '#07090c';
    ctx.fillRect(0, 0, width, height);

    // Subtle sacred camera zoom transform centered near player / screen middle
    ctx.save();
    if (cameraZoom > 1.0005) {
      const focusX = width * 0.5;
      const focusY = height * 0.56;
      ctx.translate(focusX, focusY);
      ctx.scale(cameraZoom, cameraZoom);
      ctx.translate(-focusX, -focusY);
    }

    // 1. Hand-painted master background artwork
    if (bgImage && bgImage.complete && bgImage.naturalWidth > 0) {
      ctx.drawImage(bgImage, -cameraX, bgOffsetY, worldWidth, worldHeight);
    } else {
      // Elegant fallback twilight wash while loading
      const fallback = ctx.createLinearGradient(0, 0, 0, height);
      fallback.addColorStop(0, mapCfg.palette.skyTop);
      fallback.addColorStop(0.55, mapCfg.palette.skyMid);
      fallback.addColorStop(1, mapCfg.palette.skyHorizon);
      ctx.fillStyle = fallback;
      ctx.fillRect(0, 0, width, height);
    }

    // 2. Subtle vow color grading wash on altar scene when player makes a vow
    if (vowTint && mapCfg.id === 'altar') {
      ctx.save();
      ctx.globalCompositeOperation = 'color';
      ctx.fillStyle = `rgba(${vowTint[0]}, ${vowTint[1]}, ${vowTint[2]}, 0.16)`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // 3. Far ambient mist drift (slow horizontal parallax haze near horizon)
    this._drawMistLayer(ctx, width, height, cameraX, groundY, mapCfg, vowTint, t);

    // 4. Far particles (behind light rays & character)
    this._drawParticles(ctx, bctx, width, height, bw, bh, cameraX, worldWidth, mapCfg, rayBaseRgb, 0, t);

    // 5. Scene-specific sacred micro-animations (statue golden vein pulse, lantern flame, sword resonance)
    this._drawSacredLandmarks(ctx, bctx, width, height, bw, bh, cameraX, worldWidth, worldHeight, bgOffsetY, mapCfg, state, rayBaseRgb, t);

    // 6. Back volumetric god-ray pass (gentle parallax 0.88x for majestic depth)
    this._drawVolumetricRays(ctx, bctx, width, height, bw, bh, cameraX, worldWidth, mapCfg, rayBaseRgb, state, t, 0.65);

    // 7. Player character with real-time sacred rim lighting
    const charScale = worldHeight / 920;
    const lighting = this.sampleLightingAt(mapCfg, player.x, worldWidth, state);
    ctx.save();
    ctx.translate(-cameraX, 0);
    characterRenderer.render(ctx, player, charScale, lighting);
    ctx.restore();

    // 8. Front soft volumetric light haze & mid particles (particles glow brilliantly inside light shafts!)
    this._drawVolumetricRays(ctx, bctx, width, height, bw, bh, cameraX, worldWidth, mapCfg, rayBaseRgb, state, t, 0.35);
    this._drawParticles(ctx, bctx, width, height, bw, bh, cameraX, worldWidth, mapCfg, rayBaseRgb, 1, t);

    // 9. Point light halos (lanterns, eternal oil lamp, doorway mist, deity heartlight)
    this._drawPointLights(ctx, bctx, width, height, bw, bh, cameraX, worldWidth, worldHeight, bgOffsetY, mapCfg, state, vowTint, t);

    // 10. In-world Tang ornamental diamond marker above nearby interactables
    this._drawInteractableMarkers(ctx, bctx, width, height, bw, bh, cameraX, worldWidth, groundY, mapCfg, activeInteractable, state, rayBaseRgb, t);

    // 11. Interactive foreground swaying grass & branch silhouettes (high parallax depth 1.25x)
    this._drawForegroundFoliage(ctx, width, height, cameraX, worldWidth, groundY, mapCfg, t);

    // 12. Foreground floating dust / petals / ash
    this._drawParticles(ctx, bctx, width, height, bw, bh, cameraX, worldWidth, mapCfg, rayBaseRgb, 2, t);

    // 13. Real Offscreen Soft Sacred Bloom Pass!
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.filter = 'blur(18px)';
    ctx.globalAlpha = mapCfg.id === 'altar' ? 0.62 : mapCfg.id === 'hall' ? 0.56 : 0.46;
    ctx.drawImage(this.bloomCanvas, 0, 0, width, height);
    ctx.filter = 'blur(6px)';
    ctx.globalAlpha = 0.28;
    ctx.drawImage(this.bloomCanvas, 0, 0, width, height);
    ctx.restore();

    ctx.restore(); // End zoom transform

    // 14. Cinematic dark vignette & subtle top/bottom museum framing
    this._drawCinematicVignette(ctx, width, height, mapCfg);
  }

  _drawMistLayer(ctx, width, height, cameraX, groundY, mapCfg, vowTint, t) {
    ctx.save();
    const mistY = groundY - height * 0.14;
    const rgb = vowTint || (mapCfg.id === 'hall' ? [198, 174, 134] : [164, 188, 186]);
    for (let i = 0; i < 3; i++) {
      const drift = ((t * (7 + i * 3.5) + i * 420) % (width * 1.4)) - width * 0.2;
      const sx = drift - cameraX * (0.18 + i * 0.08);
      const r = width * (0.38 + i * 0.12);
      const grad = ctx.createRadialGradient(sx, mistY + i * 24, 10, sx, mistY + i * 24, r);
      grad.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${mapCfg.id === 'hall' ? 0.055 : 0.085})`);
      grad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, mistY - r * 0.6, width, height - (mistY - r * 0.6));
    }
    ctx.restore();
  }

  _drawVolumetricRays(ctx, bctx, width, height, bw, bh, cameraX, worldWidth, mapCfg, rgb, state, t, weight) {
    const scaleX = bw / width;
    const scaleY = bh / height;
    const vowBoost = mapCfg.id === 'altar' && state.activeVow ? 1.22 : 1.0;

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    bctx.save();
    bctx.globalCompositeOperation = 'lighter';

    mapCfg.lightZones.forEach((ray, idx) => {
      const parallaxOffset = cameraX * 0.90;
      const cx = ray.u * worldWidth - parallaxOffset;
      const halfW = ray.halfWidth * worldWidth;
      const breath = 0.84 + 0.16 * Math.sin(t * 0.55 + idx * 1.7);
      const sway = Math.sin(t * 0.32 + idx * 2.1) * 18;
      const alpha = mapCfg.palette.godRayAlpha * ray.intensity * breath * weight * vowBoost;

      const topShift = Math.tan(ray.angle) * height * 1.05;
      const topX = cx + topShift + sway;
      const botX = cx + sway * 0.3;

      const grad = ctx.createLinearGradient(topX, -height * 0.08, botX, height * 0.95);
      grad.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha * 1.15})`);
      grad.addColorStop(0.52, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha * 0.58})`);
      grad.addColorStop(0.86, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha * 0.22})`);
      grad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);

      const drawShaft = (targetCtx, sx, sy, multAlpha = 1) => {
        targetCtx.save();
        targetCtx.scale(sx, sy);
        if (multAlpha !== 1) targetCtx.globalAlpha = multAlpha;
        targetCtx.fillStyle = grad;
        targetCtx.beginPath();
        targetCtx.moveTo(topX - halfW * 0.58, -height * 0.08);
        targetCtx.lineTo(topX + halfW * 0.58, -height * 0.08);
        targetCtx.lineTo(botX + halfW * 1.15, height * 0.96);
        targetCtx.lineTo(botX - halfW * 1.15, height * 0.96);
        targetCtx.closePath();
        targetCtx.fill();

        // Inner intense core filament
        targetCtx.globalAlpha *= 0.55;
        targetCtx.beginPath();
        targetCtx.moveTo(topX - halfW * 0.18, -height * 0.08);
        targetCtx.lineTo(topX + halfW * 0.22, -height * 0.08);
        targetCtx.lineTo(botX + halfW * 0.44, height * 0.92);
        targetCtx.lineTo(botX - halfW * 0.36, height * 0.92);
        targetCtx.closePath();
        targetCtx.fill();
        targetCtx.restore();
      };

      drawShaft(ctx, 1, 1, 1);
      if (weight > 0.5) {
        drawShaft(bctx, scaleX, scaleY, 0.72);
        // Soft ground bounce halo where the sacred shaft kisses the stone floor
        const bounceY = height * mapCfg.groundYRatio;
        const bounceGrad = ctx.createRadialGradient(botX, bounceY, 4, botX, bounceY, halfW * 1.1);
        bounceGrad.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha * 0.42})`);
        bounceGrad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
        ctx.fillStyle = bounceGrad;
        ctx.beginPath();
        ctx.ellipse(botX, bounceY, halfW * 1.1, 22, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    ctx.restore();
    bctx.restore();
  }

  _drawPointLights(ctx, bctx, width, height, bw, bh, cameraX, worldWidth, worldHeight, bgOffsetY, mapCfg, state, vowTint, t) {
    const scaleX = bw / width;
    const scaleY = bh / height;

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    bctx.save();
    bctx.globalCompositeOperation = 'lighter';

    mapCfg.pointLights.forEach((pl, idx) => {
      const sx = pl.u * worldWidth - cameraX;
      const sy = bgOffsetY + pl.v * worldHeight;
      if (sx < -400 || sx > width + 400) return;

      const isLit = !pl.requiresFlag || !!state.flags[pl.requiresFlag];
      const baseInt = isLit ? pl.intensity : pl.baseIntensity || 0.32;
      const flicker =
        1 +
        Math.sin(t * 5.2 + idx * 3.1) * (pl.flicker || 0.08) * 0.55 +
        Math.sin(t * 11.7 + idx) * (pl.flicker || 0.08) * 0.35;
      const radius = (pl.radiusU || 0.09) * worldWidth * (isLit ? 1.0 : 0.65) * (0.97 + 0.03 * flicker);
      const col = pl.useVowTint && vowTint ? vowTint : pl.color;
      const intensity = baseInt * flicker;

      const grad = ctx.createRadialGradient(sx, sy, 2, sx, sy, radius);
      grad.addColorStop(0, `rgba(${col[0]}, ${col[1]}, ${col[2]}, ${0.52 * intensity})`);
      grad.addColorStop(0.32, `rgba(${col[0]}, ${col[1]}, ${col[2]}, ${0.22 * intensity})`);
      grad.addColorStop(0.7, `rgba(${col[0]}, ${col[1]}, ${col[2]}, ${0.06 * intensity})`);
      grad.addColorStop(1, `rgba(${col[0]}, ${col[1]}, ${col[2]}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, radius, 0, Math.PI * 2);
      ctx.fill();

      // Feed into soft Bloom buffer
      bctx.save();
      bctx.scale(scaleX, scaleY);
      bctx.fillStyle = grad;
      bctx.beginPath();
      bctx.arc(sx, sy, radius * 1.15, 0, Math.PI * 2);
      bctx.fill();
      bctx.restore();
    });

    ctx.restore();
    bctx.restore();
  }

  _drawSacredLandmarks(ctx, bctx, width, height, bw, bh, cameraX, worldWidth, worldHeight, bgOffsetY, mapCfg, state, rayRgb, t) {
    const scaleX = bw / width;
    const scaleY = bh / height;

    // Sacred pulse ring around deity statue / altar sword / lit lamp
    if (mapCfg.id === 'courtyard') {
      const sx = mapCfg.landmarks.statueHeart.u * worldWidth - cameraX;
      const sy = bgOffsetY + mapCfg.landmarks.statueHeart.v * worldHeight;
      const pulse = 0.5 + 0.5 * Math.sin(t * 1.45);
      this._drawSacredOrb(ctx, bctx, scaleX, scaleY, sx, sy, 28 + pulse * 10, rayRgb, 0.28 + pulse * 0.16);
    } else if (mapCfg.id === 'hall') {
      const sx = mapCfg.landmarks.lampFlame.u * worldWidth - cameraX;
      const sy = bgOffsetY + mapCfg.landmarks.lampFlame.v * worldHeight;
      const lit = !!state.flags.lampLit;
      const pulse = 0.5 + 0.5 * Math.sin(t * 4.2);
      this._drawSacredOrb(ctx, bctx, scaleX, scaleY, sx, sy, lit ? 32 + pulse * 8 : 14 + pulse * 4, [255, 212, 132], lit ? 0.72 : 0.34);

      // Subtle rising incense wisp
      ctx.save();
      ctx.strokeStyle = `rgba(235, 224, 198, ${lit ? 0.16 : 0.07})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i < 18; i++) {
        const py = sy - 8 - i * 8.5;
        const px = sx + Math.sin(t * 1.2 + i * 0.45) * (3 + i * 0.9);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    } else if (mapCfg.id === 'altar') {
      // Giant deity brow / chest sacred resonance glow
      const sx = mapCfg.landmarks.colossusHeart.u * worldWidth - cameraX;
      const sy = bgOffsetY + mapCfg.landmarks.colossusHeart.v * worldHeight;
      const pulse = 0.5 + 0.5 * Math.sin(t * 1.2);
      const boost = state.activeVow ? 1.4 : 1.0;
      this._drawSacredOrb(ctx, bctx, scaleX, scaleY, sx, sy, (64 + pulse * 22) * boost, rayRgb, (0.34 + pulse * 0.18) * boost);

      // Subtle sacred water reflection shimmer along terrace floor
      const waterY = bgOffsetY + mapCfg.groundYRatio * worldHeight + 4;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const wGrad = ctx.createLinearGradient(sx - 240, waterY, sx + 220, waterY);
      wGrad.addColorStop(0, 'rgba(255,240,200,0)');
      wGrad.addColorStop(0.5, `rgba(${rayRgb[0]}, ${rayRgb[1]}, ${rayRgb[2]}, ${0.14 + pulse * 0.06})`);
      wGrad.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = wGrad;
      ctx.fillRect(sx - 240, waterY - 2, 460, 14);
      ctx.restore();

      // Broken sword resonance glyph
      const swX = mapCfg.landmarks.swordPedestal.u * worldWidth - cameraX;
      const swY = bgOffsetY + mapCfg.landmarks.swordPedestal.v * worldHeight;
      this._drawSacredOrb(ctx, bctx, scaleX, scaleY, swX, swY, 22 + pulse * 8, [255, 226, 168], 0.44);
    }
  }

  _drawSacredOrb(ctx, bctx, scaleX, scaleY, x, y, radius, rgb, alpha) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const g = ctx.createRadialGradient(x, y, 1, x, y, radius);
    g.addColorStop(0, `rgba(255, 250, 232, ${Math.min(1, alpha * 1.1)})`);
    g.addColorStop(0.35, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha * 0.55})`);
    g.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    bctx.save();
    bctx.scale(scaleX, scaleY);
    bctx.globalCompositeOperation = 'lighter';
    bctx.fillStyle = g;
    bctx.beginPath();
    bctx.arc(x, y, radius * 1.35, 0, Math.PI * 2);
    bctx.fill();
    bctx.restore();
  }

  _drawParticles(ctx, bctx, width, height, bw, bh, cameraX, worldWidth, mapCfg, rayRgb, targetLayer, t) {
    const scaleX = bw / width;
    const scaleY = bh / height;

    ctx.save();
    bctx.save();
    bctx.scale(scaleX, scaleY);

    for (const p of this.particles) {
      if (p.layer !== targetLayer) continue;
      const sx = p.x - cameraX * p.parallax;
      if (sx < -20 || sx > width + 20) continue;
      const sy = p.yNorm * height;

      // Check if particle drifts through a volumetric light shaft -> illuminates into sacred gold!
      const u = p.x / worldWidth;
      let litFactor = 0.25;
      for (const ray of mapCfg.lightZones) {
        const d = Math.abs(u - ray.u);
        if (d < ray.halfWidth * 1.25) {
          litFactor = Math.max(litFactor, (1 - d / (ray.halfWidth * 1.25)) * ray.intensity);
        }
      }

      const twinkle = 0.65 + 0.35 * Math.sin(t * 2.4 + p.phase);
      const a = p.alpha * twinkle * (0.45 + litFactor * 0.75);

      if (p.isLeaf) {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(t * 1.2 + p.phase);
        ctx.fillStyle = `rgba(116, 86, 56, ${a * 0.75})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 2.2, p.size * 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        continue;
      }

      ctx.globalCompositeOperation = litFactor > 0.45 ? 'screen' : 'source-over';
      const r = Math.round(170 + (rayRgb[0] - 170) * litFactor);
      const g = Math.round(172 + (rayRgb[1] - 172) * litFactor);
      const b = Math.round(176 + (rayRgb[2] - 176) * litFactor);

      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${a})`;
      ctx.beginPath();
      ctx.arc(sx, sy, p.size * (0.85 + litFactor * 0.45), 0, Math.PI * 2);
      ctx.fill();

      if (litFactor > 0.58 && p.size > 1.8) {
        bctx.fillStyle = `rgba(${rayRgb[0]}, ${rayRgb[1]}, ${rayRgb[2]}, ${a * 0.55})`;
        bctx.beginPath();
        bctx.arc(sx, sy, p.size * 2.4, 0, Math.PI * 2);
        bctx.fill();
      }
    }

    ctx.restore();
    bctx.restore();
  }

  _drawInteractableMarkers(ctx, bctx, width, height, bw, bh, cameraX, worldWidth, groundY, mapCfg, activeInteractable, state, rayRgb, t) {
    const scaleX = bw / width;
    const scaleY = bh / height;

    for (const item of mapCfg.interactables) {
      const sx = item.u * worldWidth - cameraX;
      if (sx < -80 || sx > width + 80) continue;

      const isActive = activeInteractable && activeInteractable.id === item.id;
      const hoverY = groundY - (item.markerYOffset || 135) + Math.sin(t * 2.2 + item.u * 10) * 5;
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.8);
      const baseAlpha = isActive ? 0.96 : 0.42;

      ctx.save();
      ctx.translate(sx, hoverY);

      // Soft ambient glow behind diamond rune
      const glowR = isActive ? 34 + pulse * 8 : 16;
      ctx.globalCompositeOperation = 'screen';
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, glowR);
      g.addColorStop(0, `rgba(${rayRgb[0]}, ${rayRgb[1]}, ${rayRgb[2]}, ${isActive ? 0.55 : 0.2})`);
      g.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, glowR, 0, Math.PI * 2);
      ctx.fill();

      // Delicate Tang ornamental double-diamond glyph
      ctx.globalCompositeOperation = 'source-over';
      const sz = isActive ? 9.5 : 5.5;
      ctx.strokeStyle = `rgba(246, 228, 184, ${baseAlpha})`;
      ctx.lineWidth = isActive ? 1.5 : 1.0;
      ctx.beginPath();
      ctx.moveTo(0, -sz);
      ctx.lineTo(sz, 0);
      ctx.lineTo(0, sz);
      ctx.lineTo(-sz, 0);
      ctx.closePath();
      ctx.stroke();

      // Inner luminous core
      ctx.fillStyle = `rgba(255, 246, 222, ${baseAlpha})`;
      ctx.beginPath();
      ctx.moveTo(0, -sz * 0.42);
      ctx.lineTo(sz * 0.42, 0);
      ctx.lineTo(0, sz * 0.42);
      ctx.lineTo(-sz * 0.42, 0);
      ctx.closePath();
      ctx.fill();

      // Expanding delicate ring when active
      if (isActive) {
        const ringR = 13 + ((t * 14) % 14);
        const ringA = Math.max(0, 1 - ((t * 14) % 14) / 14) * 0.5;
        ctx.strokeStyle = `rgba(246, 226, 178, ${ringA})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, -ringR);
        ctx.lineTo(ringR, 0);
        ctx.lineTo(0, ringR);
        ctx.lineTo(-ringR, 0);
        ctx.closePath();
        ctx.stroke();

        // Feed active glyph to bloom buffer
        bctx.save();
        bctx.scale(scaleX, scaleY);
        bctx.fillStyle = `rgba(${rayRgb[0]}, ${rayRgb[1]}, ${rayRgb[2]}, 0.5)`;
        bctx.beginPath();
        bctx.arc(sx, hoverY, 22, 0, Math.PI * 2);
        bctx.fill();
        bctx.restore();
      }

      ctx.restore();
    }
  }

  _drawForegroundFoliage(ctx, width, height, cameraX, worldWidth, groundY, mapCfg, t) {
    ctx.save();
    const baseY = height + 8;

    // Foreground swaying grass & reeds along bottom frame edge (gives strong 2.5D cinema depth)
    for (const b of this.foregroundBlades) {
      const sx = b.u * worldWidth - cameraX * b.depth;
      if (sx < -80 || sx > width + 80) continue;

      const sway = Math.sin(t * b.speed + b.phase) * 0.14 + b.bend;
      const tipX = sx + Math.sin(b.lean + sway) * b.height;
      const tipY = baseY - Math.cos(b.lean + sway) * b.height;
      const ctrlX = sx + Math.sin(b.lean + sway * 0.4) * b.height * 0.55;
      const ctrlY = baseY - b.height * 0.52;

      ctx.strokeStyle =
        mapCfg.id === 'courtyard'
          ? 'rgba(9, 13, 12, 0.88)'
          : mapCfg.id === 'altar'
            ? 'rgba(8, 11, 16, 0.78)'
            : 'rgba(8, 7, 8, 0.72)';
      ctx.lineWidth = b.width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, baseY);
      ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
      ctx.stroke();
    }

    // Subtle shadowed overhanging cypress branch corner silhouettes on courtyard
    if (mapCfg.id === 'courtyard') {
      const topSway = Math.sin(t * 0.75) * 6;
      ctx.fillStyle = 'rgba(7, 10, 11, 0.65)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(width * 0.18, 0);
      ctx.quadraticCurveTo(width * 0.1 + topSway, height * 0.09, 0, height * 0.15);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(width, 0);
      ctx.lineTo(width * 0.84, 0);
      ctx.quadraticCurveTo(width * 0.91 - topSway, height * 0.08, width, height * 0.14);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawCinematicVignette(ctx, width, height, mapCfg) {
    ctx.save();
    const cx = width * 0.5;
    const cy = height * 0.5;
    const outerR = Math.hypot(cx, cy) * 1.06;
    const vGrad = ctx.createRadialGradient(cx, cy * 0.94, outerR * 0.44, cx, cy, outerR);
    vGrad.addColorStop(0, 'rgba(0,0,0,0)');
    vGrad.addColorStop(0.75, 'rgba(4, 6, 9, 0.24)');
    vGrad.addColorStop(1, mapCfg.id === 'hall' ? 'rgba(3, 4, 6, 0.72)' : 'rgba(4, 6, 10, 0.58)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}
