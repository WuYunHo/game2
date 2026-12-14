/**
 * 2D 写意手绘质感主角渲染器（阿幺 · 残唐孤剑）
 * - 多段骨骼平滑动画（静立呼吸 / 轻灵奔跑 / 跃起飘衣 / 落地轻蹲缓冲 / 下蹲 / 推门 / 祈听）
 * - 真实 Verlet 物理布料链条（黑发长束 / 绯金长巾 / 月白发带）
 * - 实时环境圣光轮廓高光（Dynamic Rim Light）与落地柔和投影
 */

class ClothChain {
  constructor(count, segLen, gravity, drag) {
    this.count = count;
    this.segLen = segLen;
    this.gravity = gravity;
    this.drag = drag;
    this.nodes = [];
    for (let i = 0; i < count; i++) {
      this.nodes.push({ x: 0, y: 0, ox: 0, oy: 0 });
    }
    this.initialized = false;
  }

  reset(x, y, facing) {
    for (let i = 0; i < this.count; i++) {
      const nx = x - facing * i * this.segLen * 0.65;
      const ny = y + i * this.segLen * 0.55;
      this.nodes[i].x = nx;
      this.nodes[i].y = ny;
      this.nodes[i].ox = nx;
      this.nodes[i].oy = ny;
    }
    this.initialized = true;
  }

  update(anchorX, anchorY, windX, windY, dt) {
    if (!this.initialized) {
      this.reset(anchorX, anchorY, 1);
    }
    const clampedDt = Math.min(dt, 0.033);
    const dt2 = clampedDt * clampedDt * 60 * 60;

    this.nodes[0].x = anchorX;
    this.nodes[0].y = anchorY;
    this.nodes[0].ox = anchorX;
    this.nodes[0].oy = anchorY;

    for (let i = 1; i < this.count; i++) {
      const n = this.nodes[i];
      const vx = (n.x - n.ox) * this.drag;
      const vy = (n.y - n.oy) * this.drag;
      n.ox = n.x;
      n.oy = n.y;
      const flutter = Math.sin(performance.now() * 0.0045 + i * 0.72) * 0.16;
      n.x += vx + (windX + flutter * Math.abs(windX + 0.5)) * dt2 * 0.085;
      n.y += vy + (this.gravity + windY + flutter * 0.45) * dt2 * 0.085;
    }

    // Distance constraints (4 relaxation iterations for silky cloth feel)
    for (let iter = 0; iter < 4; iter++) {
      this.nodes[0].x = anchorX;
      this.nodes[0].y = anchorY;
      for (let i = 1; i < this.count; i++) {
        const a = this.nodes[i - 1];
        const b = this.nodes[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const diff = (dist - this.segLen) / dist;
        if (i === 1) {
          b.x -= dx * diff;
          b.y -= dy * diff;
        } else {
          a.x += dx * diff * 0.25;
          a.y += dy * diff * 0.25;
          b.x -= dx * diff * 0.75;
          b.y -= dy * diff * 0.75;
        }
      }
    }
  }
}

export class CharacterRenderer {
  constructor() {
    this.hairChain = new ClothChain(8, 6.2, 0.55, 0.90);
    this.scarfChain = new ClothChain(11, 7.6, 0.42, 0.92);
    this.ribbonChain = new ClothChain(7, 5.4, 0.34, 0.91);
    this.hemPhase = 0;
    this.breathPhase = 0;
    this.runCycle = 0;
    this.lastFootPhase = 0;
  }

  resetCloth(x, y, facing, scale) {
    this.hairChain.reset(x, y - 92 * scale, facing);
    this.scarfChain.reset(x, y - 80 * scale, facing);
    this.ribbonChain.reset(x, y - 96 * scale, facing);
  }

  update(player, dt, scale, windStrength = 1.0, onFootstep = null) {
    this.breathPhase += dt * 2.05;
    this.hemPhase += dt * (2.4 + Math.abs(player.vx) * 0.025);

    const speedRatio = Math.min(1, Math.abs(player.vx) / 280);
    if (player.onGround && speedRatio > 0.08 && !player.enteringDoor) {
      const rate = player.crouching ? 4.8 : 9.4;
      this.runCycle += dt * rate * (0.45 + speedRatio * 0.65);
      const stepTrigger = Math.floor(this.runCycle / Math.PI);
      if (stepTrigger !== this.lastFootPhase) {
        this.lastFootPhase = stepTrigger;
        if (onFootstep) onFootstep(player.crouching);
      }
    } else if (player.onGround) {
      // Gently settle run cycle
      this.runCycle += (Math.round(this.runCycle / Math.PI) * Math.PI - this.runCycle) * Math.min(1, dt * 8);
    }

    const crouchDrop = player.crouchBlend * 28 * scale;
    const landDrop = player.landSquash * 14 * scale;
    const bob =
      player.onGround && speedRatio > 0.1
        ? Math.abs(Math.sin(this.runCycle)) * -5.5 * scale * (1 - player.crouchBlend * 0.6)
        : Math.sin(this.breathPhase) * 1.4 * scale;

    const lean = (player.vx / 280) * 0.14 + player.crouchBlend * 0.18 * player.facing;
    const headX = player.x + Math.sin(lean) * 86 * scale;
    const headY = player.y - 96 * scale + crouchDrop + landDrop + bob;

    const neckX = player.x + Math.sin(lean) * 76 * scale;
    const neckY = player.y - 82 * scale + crouchDrop + landDrop + bob;

    // Wind + opposite motion drag for silky billowing scarf & hair
    const ambientWind = (Math.sin(performance.now() * 0.0012) * 0.7 + 0.55) * windStrength;
    const motionWindX = -player.vx * 0.022 - player.facing * 0.8 + ambientWind * 1.3;
    const motionWindY = -player.vy * 0.008 - Math.abs(player.vx) * 0.003;

    this.hairChain.segLen = 6.2 * scale;
    this.scarfChain.segLen = 7.4 * scale;
    this.ribbonChain.segLen = 5.4 * scale;

    this.hairChain.update(headX - player.facing * 6 * scale, headY + 3 * scale, motionWindX * 0.9, motionWindY, dt);
    this.scarfChain.update(neckX - player.facing * 3 * scale, neckY + 2 * scale, motionWindX * 1.25, motionWindY - 0.18, dt);
    this.ribbonChain.update(headX - player.facing * 8 * scale, headY - 2 * scale, motionWindX * 1.38, motionWindY - 0.25, dt);
  }

  render(ctx, player, scale, lighting) {
    const { lightExposure = 0.35, lightColor = [248, 228, 180], lightDir = -0.3 } = lighting;
    const alpha = player.doorFade !== undefined ? player.doorFade : 1;
    if (alpha <= 0.01) return;

    const f = player.facing;
    const speedRatio = Math.min(1, Math.abs(player.vx) / 280);
    const crouch = player.crouchBlend;
    const squash = player.landSquash;
    const airborne = player.onGround ? 0 : 1;

    const crouchDrop = crouch * 29 * scale;
    const landDrop = squash * 13 * scale;
    const runBob =
      player.onGround && speedRatio > 0.08
        ? Math.abs(Math.sin(this.runCycle)) * -5.8 * scale * (1 - crouch * 0.55)
        : Math.sin(this.breathPhase) * 1.4 * scale;

    const baseX = player.x;
    const baseY = player.y;

    ctx.save();
    ctx.globalAlpha = alpha;

    // 1. Soft grounded shadow + elongated twilight cast shadow
    const jumpHeight = Math.max(0, player.groundY - player.y);
    const shadowScale = Math.max(0.35, 1 - jumpHeight / (220 * scale));
    ctx.save();
    const shadowGrad = ctx.createRadialGradient(
      baseX,
      player.groundY + 2 * scale,
      2 * scale,
      baseX,
      player.groundY + 2 * scale,
      36 * scale * shadowScale
    );
    shadowGrad.addColorStop(0, `rgba(4, 6, 9, ${0.68 * shadowScale})`);
    shadowGrad.addColorStop(0.55, `rgba(6, 9, 13, ${0.32 * shadowScale})`);
    shadowGrad.addColorStop(1, 'rgba(6, 9, 13, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.ellipse(baseX, player.groundY + 2 * scale, 38 * scale * shadowScale, 8.5 * scale * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle sacred puddle / stone glow reflection beneath feet when bathed in light
    if (lightExposure > 0.22) {
      const glowR = (38 + lightExposure * 24) * scale;
      const gGrad = ctx.createRadialGradient(baseX, player.groundY + 1 * scale, 1, baseX, player.groundY + 1 * scale, glowR);
      gGrad.addColorStop(0, `rgba(${lightColor[0]}, ${lightColor[1]}, ${lightColor[2]}, ${0.18 * lightExposure * shadowScale})`);
      gGrad.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = gGrad;
      ctx.beginPath();
      ctx.ellipse(baseX, player.groundY + 2 * scale, glowR, 11 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 2. Back-layer flowing crimson-gold scarf & hair ribbon (drawn behind torso)
    this._drawClothRibbon(ctx, this.scarfChain.nodes, 11.5 * scale, 3.2 * scale, '#7c3330', '#a95443', lightColor, lightExposure * 0.9);
    this._drawClothRibbon(ctx, this.ribbonChain.nodes, 4.2 * scale, 1.2 * scale, '#b8b2a4', '#e5ddc9', lightColor, lightExposure * 0.7);
    this._drawClothRibbon(ctx, this.hairChain.nodes, 9.5 * scale, 2.5 * scale, '#12151a', '#262d36', lightColor, lightExposure * 0.85);

    // 3. Articulated Painterly Silhouette
    const lean = (player.vx / 280) * 0.16 + crouch * 0.22 * f + (player.praying ? -0.05 * f : 0);
    const hipX = baseX + Math.sin(lean) * 44 * scale;
    const hipY = baseY - 46 * scale + crouchDrop + landDrop + runBob;
    const shoulderX = baseX + Math.sin(lean) * 80 * scale;
    const shoulderY = baseY - 82 * scale + crouchDrop + landDrop + runBob;
    const headX = baseX + Math.sin(lean) * 93 * scale + (player.praying ? f * 2 * scale : 0);
    const headY = baseY - 96 * scale + crouchDrop + landDrop + runBob;

    // Legs & boots (graceful striding / crouched kneel / airborne tuck)
    const stride = Math.sin(this.runCycle) * speedRatio * (1 - crouch * 0.55);
    const liftA = Math.max(0, Math.cos(this.runCycle)) * speedRatio * 13 * scale;
    const liftB = Math.max(0, -Math.cos(this.runCycle)) * speedRatio * 13 * scale;

    const footAX = baseX + (airborne ? f * 10 * scale : stride * 24 * scale + crouch * f * 10 * scale);
    const footAY = baseY - (airborne ? (player.vy < 0 ? 12 : 6) * scale : liftA);
    const footBX = baseX + (airborne ? -f * 13 * scale : -stride * 24 * scale - crouch * f * 12 * scale);
    const footBY = baseY - (airborne ? (player.vy < 0 ? 18 : 10) * scale : liftB);

    // Back leg & dark martial boot
    this._drawLimb(ctx, hipX - f * 3 * scale, hipY, footBX, footBY - 3 * scale, 5.8 * scale, '#1b2028', '#11151b');
    this._drawBoot(ctx, footBX, footBY, f, scale, '#12151a');
    // Front leg & dark martial boot
    this._drawLimb(ctx, hipX + f * 3 * scale, hipY, footAX, footAY - 3 * scale, 6.2 * scale, '#242b35', '#151920');
    this._drawBoot(ctx, footAX, footAY, f, scale, '#181c23');

    // Wrapped Tang scabbard resting quietly at waist
    ctx.save();
    ctx.strokeStyle = '#2c2927';
    ctx.lineWidth = 4.6 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hipX - f * 30 * scale, hipY + 13 * scale);
    ctx.lineTo(hipX + f * 18 * scale, hipY - 8 * scale);
    ctx.stroke();
    // Antique brass hilt & guard accent
    ctx.strokeStyle = `rgb(${Math.round(182 + lightExposure * 62)}, ${Math.round(154 + lightExposure * 54)}, ${Math.round(102 + lightExposure * 40)})`;
    ctx.lineWidth = 2.6 * scale;
    ctx.beginPath();
    ctx.moveTo(hipX + f * 12 * scale, hipY - 12 * scale);
    ctx.lineTo(hipX + f * 16 * scale, hipY - 2 * scale);
    ctx.stroke();
    ctx.restore();

    // Flowing Late Tang layered robe skirt (moonlight ivory under-robe + ink-slate outer coat)
    const billow = (-player.vx * 0.075 - f * 4 + Math.sin(this.hemPhase) * 3.5) * scale;
    const hemY = baseY - (airborne ? 14 : 9) * scale + crouch * 6 * scale;

    // Inner dark charcoal trouser & under-robe shadow
    ctx.save();
    const innerGrad = ctx.createLinearGradient(hipX - 18 * scale, hipY, hipX + 18 * scale, hemY);
    innerGrad.addColorStop(0, '#dcd5c3');
    innerGrad.addColorStop(0.6, '#c5beac');
    innerGrad.addColorStop(1, '#8c877c');
    ctx.fillStyle = innerGrad;
    ctx.beginPath();
    ctx.moveTo(hipX - f * 10 * scale, hipY - 3 * scale);
    ctx.lineTo(hipX + f * 11 * scale, hipY - 2 * scale);
    ctx.quadraticCurveTo(hipX + f * 19 * scale + billow * 0.45, (hipY + hemY) * 0.5, baseX + f * 19 * scale + billow * 0.65, hemY);
    ctx.quadraticCurveTo(baseX + billow * 0.9, hemY + 4 * scale, baseX - f * 22 * scale + billow * 1.35, hemY - 2 * scale);
    ctx.closePath();
    ctx.fill();

    // Flowing moonlight-ivory Late Tang robe outer panel (matching portrait!) with charcoal-gold trim
    const outerGrad = ctx.createLinearGradient(shoulderX, shoulderY, hipX, hemY);
    outerGrad.addColorStop(0, '#e8e2d2');
    outerGrad.addColorStop(0.58, '#cbc4b3');
    outerGrad.addColorStop(1, '#948f82');
    ctx.fillStyle = outerGrad;
    ctx.beginPath();
    ctx.moveTo(shoulderX - f * 12 * scale, shoulderY);
    ctx.lineTo(shoulderX + f * 10 * scale, shoulderY + 2 * scale);
    ctx.lineTo(hipX + f * 11 * scale, hipY + 2 * scale);
    ctx.quadraticCurveTo(hipX - f * 2 * scale + billow * 0.72, (hipY + hemY) * 0.52, baseX - f * 24 * scale + billow * 1.5, hemY - 5 * scale);
    ctx.lineTo(hipX - f * 12 * scale, hipY + 3 * scale);
    ctx.closePath();
    ctx.fill();

    // Charcoal & antique gold Tang crossed-collar lapel trim (matching portrait!)
    ctx.strokeStyle = '#1e2228';
    ctx.lineWidth = 4.2 * scale;
    ctx.beginPath();
    ctx.moveTo(shoulderX + f * 7 * scale, shoulderY + 2 * scale);
    ctx.lineTo(hipX + f * 2 * scale, hipY + 1 * scale);
    ctx.stroke();

    ctx.strokeStyle = `rgba(218, 190, 128, ${0.58 + lightExposure * 0.35})`;
    ctx.lineWidth = 1.4 * scale;
    ctx.beginPath();
    ctx.moveTo(shoulderX + f * 7 * scale, shoulderY + 2 * scale);
    ctx.lineTo(hipX + f * 2 * scale, hipY + 1 * scale);
    ctx.moveTo(hipX + f * 9 * scale, hipY + 2 * scale);
    ctx.quadraticCurveTo(hipX - f * 1 * scale + billow * 0.6, (hipY + hemY) * 0.52, baseX - f * 23 * scale + billow * 1.4, hemY - 5 * scale);
    ctx.stroke();

    // Dark charcoal waist obi & antique gold cord
    ctx.fillStyle = '#23262c';
    ctx.beginPath();
    ctx.roundRect(hipX - 10.5 * scale, hipY - 5.5 * scale, 21 * scale, 7 * scale, 2 * scale);
    ctx.fill();
    ctx.fillStyle = `rgba(222, 192, 128, ${0.65 + lightExposure * 0.3})`;
    ctx.fillRect(hipX - 9.5 * scale, hipY - 2.6 * scale, 19 * scale, 1.6 * scale);

    // Graceful wide-sleeved moonlight-ivory front arm with charcoal-gold cuff
    const armSwing = -stride * 0.55 + (player.praying ? 0.35 : 0);
    const handX = shoulderX + f * (5 + Math.sin(armSwing) * 16) * scale;
    const handY = shoulderY + (28 - Math.abs(Math.sin(armSwing)) * 5) * scale;
    ctx.fillStyle = '#ddd6c5';
    ctx.beginPath();
    ctx.moveTo(shoulderX - f * 4 * scale, shoulderY + 3 * scale);
    ctx.lineTo(shoulderX + f * 7 * scale, shoulderY + 5 * scale);
    ctx.lineTo(handX + f * 5 * scale, handY);
    ctx.quadraticCurveTo(handX - f * 11 * scale + billow * 0.28, handY + 8 * scale, shoulderX - f * 10 * scale, shoulderY + 18 * scale);
    ctx.closePath();
    ctx.fill();
    // Dark charcoal wrist cuff
    ctx.strokeStyle = '#22262e';
    ctx.lineWidth = 3.2 * scale;
    ctx.beginPath();
    ctx.moveTo(handX + f * 4 * scale, handY - 1 * scale);
    ctx.lineTo(handX - f * 4 * scale, handY + 4 * scale);
    ctx.stroke();

    // Soft painterly drapery fold shadows across moonlight robe
    ctx.strokeStyle = 'rgba(72, 76, 84, 0.28)';
    ctx.lineWidth = 1.6 * scale;
    ctx.beginPath();
    ctx.moveTo(hipX - f * 3 * scale, hipY + 4 * scale);
    ctx.quadraticCurveTo(hipX - f * 6 * scale + billow * 0.45, (hipY + hemY) * 0.55, baseX - f * 12 * scale + billow * 1.05, hemY - 3 * scale);
    ctx.moveTo(hipX + f * 4 * scale, hipY + 4 * scale);
    ctx.quadraticCurveTo(hipX + f * 6 * scale + billow * 0.35, (hipY + hemY) * 0.58, baseX + f * 6 * scale + billow * 0.65, hemY - 2 * scale);
    ctx.stroke();

    // Hanging muted jade & crimson waist tassel swinging gently
    const tasselSwing = Math.sin(this.hemPhase * 1.1) * 3.5 * scale - player.vx * 0.025 * scale;
    ctx.strokeStyle = '#9a3f34';
    ctx.lineWidth = 2.0 * scale;
    ctx.beginPath();
    ctx.moveTo(hipX + f * 3 * scale, hipY + 2 * scale);
    ctx.quadraticCurveTo(hipX + f * 4 * scale + tasselSwing * 0.5, hipY + 13 * scale, hipX + f * 2 * scale + tasselSwing, hipY + 23 * scale);
    ctx.stroke();

    // Delicate pale hand resting at wide sleeve opening
    ctx.fillStyle = '#e5d9c6';
    ctx.beginPath();
    ctx.ellipse(handX + f * 1.5 * scale, handY + 2.5 * scale, 2.8 * scale, 3.6 * scale, f * 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Collar scarf wrap around neck (layered painterly folds in crimson-gold)
    const collarGrad = ctx.createLinearGradient(shoulderX - 11 * scale, shoulderY - 6 * scale, shoulderX + 11 * scale, shoulderY + 9 * scale);
    collarGrad.addColorStop(0, '#b55644');
    collarGrad.addColorStop(0.55, '#8c3932');
    collarGrad.addColorStop(1, '#5d2120');
    ctx.fillStyle = collarGrad;
    ctx.beginPath();
    ctx.ellipse(shoulderX + f * 1 * scale, shoulderY + 1.5 * scale, 12 * scale, 5.6 * scale, lean * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(232, 184, 134, ${0.35 + lightExposure * 0.3})`;
    ctx.lineWidth = 1.1 * scale;
    ctx.beginPath();
    ctx.arc(shoulderX + f * 1 * scale, shoulderY + 1 * scale, 9.5 * scale, Math.PI * 0.12, Math.PI * 0.82);
    ctx.stroke();

    // Refined painterly head & serene profile silhouette (chin, nose bridge, subtle eye)
    ctx.fillStyle = '#e8dccb';
    ctx.beginPath();
    ctx.arc(headX + f * 1.5 * scale, headY + 0.8 * scale, 9.2 * scale, 0, Math.PI * 2);
    ctx.fill();
    // Delicate chin & cheek profile taper
    ctx.beginPath();
    ctx.moveTo(headX + f * 7.8 * scale, headY - 3.5 * scale);
    ctx.quadraticCurveTo(headX + f * 11.4 * scale, headY + 1.2 * scale, headX + f * 9.8 * scale, headY + 3.2 * scale);
    ctx.quadraticCurveTo(headX + f * 8.4 * scale, headY + 8.6 * scale, headX + f * 2.5 * scale, headY + 9.2 * scale);
    ctx.lineTo(headX - f * 2 * scale, headY + 6 * scale);
    ctx.closePath();
    ctx.fill();

    // Subtle serene eye & brow in profile
    ctx.strokeStyle = 'rgba(34, 30, 32, 0.72)';
    ctx.lineWidth = 1.25 * scale;
    ctx.beginPath();
    ctx.moveTo(headX + f * 5.2 * scale, headY + 0.6 * scale);
    ctx.lineTo(headX + f * 8.1 * scale, headY + 0.9 * scale);
    ctx.stroke();

    // Rich ink-black hair crown, side lock & soft wispy bangs
    const hairGrad = ctx.createLinearGradient(headX - 10 * scale, headY - 12 * scale, headX + 8 * scale, headY + 12 * scale);
    hairGrad.addColorStop(0, '#232a33');
    hairGrad.addColorStop(0.55, '#14181f');
    hairGrad.addColorStop(1, '#0c0f14');
    ctx.fillStyle = hairGrad;
    ctx.beginPath();
    ctx.arc(headX - f * 1.6 * scale, headY - 1.5 * scale, 10.3 * scale, Math.PI * 0.45, Math.PI * 2.05);
    ctx.closePath();
    ctx.fill();
    // Sweeping front fringe locks
    ctx.beginPath();
    ctx.moveTo(headX - f * 5 * scale, headY - 9.5 * scale);
    ctx.quadraticCurveTo(headX + f * 9.2 * scale, headY - 9.2 * scale, headX + f * 10.4 * scale, headY - 1.2 * scale);
    ctx.quadraticCurveTo(headX + f * 6.5 * scale, headY - 3.6 * scale, headX + f * 3.8 * scale, headY + 2.5 * scale);
    ctx.quadraticCurveTo(headX + f * 2.8 * scale, headY - 3.0 * scale, headX - f * 1.2 * scale, headY + 8.8 * scale);
    ctx.quadraticCurveTo(headX - f * 6.2 * scale, headY + 5.2 * scale, headX - f * 8.5 * scale, headY - 2 * scale);
    ctx.closePath();
    ctx.fill();

    // High Tang topknot & pale moonlight silk ribbon tie
    ctx.fillStyle = '#1b212a';
    ctx.beginPath();
    ctx.ellipse(headX - f * 6.5 * scale, headY - 8.2 * scale, 4.9 * scale, 4.1 * scale, -f * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e6decb';
    ctx.lineWidth = 2.0 * scale;
    ctx.beginPath();
    ctx.moveTo(headX - f * 10 * scale, headY - 5.4 * scale);
    ctx.lineTo(headX - f * 3.2 * scale, headY - 9.5 * scale);
    ctx.stroke();

    // 4. Sacred Environmental Rim Light (glorious pale gold highlight along silhouette edge facing the light!)
    if (lightExposure > 0.08) {
      const rimSide = lightDir < 0 ? -1 : 1;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.strokeStyle = `rgba(${lightColor[0]}, ${lightColor[1]}, ${lightColor[2]}, ${0.32 + lightExposure * 0.56})`;
      ctx.lineWidth = (1.6 + lightExposure * 1.4) * scale;
      ctx.lineCap = 'round';
      ctx.shadowColor = `rgba(${lightColor[0]}, ${lightColor[1]}, ${lightColor[2]}, ${0.75 * lightExposure})`;
      ctx.shadowBlur = 10 * scale;

      // Head & shoulder rim halo
      ctx.beginPath();
      ctx.arc(headX + rimSide * 1.2 * scale, headY - 1 * scale, 10.5 * scale, rimSide < 0 ? Math.PI * 0.85 : -Math.PI * 0.4, rimSide < 0 ? Math.PI * 1.55 : Math.PI * 0.35);
      ctx.stroke();

      // Shoulder-to-robe rim stroke
      ctx.beginPath();
      ctx.moveTo(shoulderX + rimSide * 8 * scale, shoulderY + 1 * scale);
      ctx.quadraticCurveTo(hipX + rimSide * 10 * scale, hipY, baseX + rimSide * 14 * scale + billow * 0.5, hemY - 6 * scale);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Subtle sacred aura halo when praying/listening to a deity statue
    if (player.praying) {
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.003);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const aura = ctx.createRadialGradient(shoulderX, shoulderY + 14 * scale, 4, shoulderX, shoulderY + 14 * scale, 72 * scale);
      aura.addColorStop(0, `rgba(${lightColor[0]}, ${lightColor[1]}, ${lightColor[2]}, ${0.22 + pulse * 0.12})`);
      aura.addColorStop(1, 'rgba(255, 236, 188, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(shoulderX, shoulderY + 14 * scale, 72 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
  }

  _drawLimb(ctx, x1, y1, x2, y2, width, colorTop, colorBot) {
    const grad = ctx.createLinearGradient(x1, y1, x2, y2);
    grad.addColorStop(0, colorTop);
    grad.addColorStop(1, colorBot);
    ctx.strokeStyle = grad;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  _drawBoot(ctx, x, y, f, scale, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x + f * 3.5 * scale, y - 2.2 * scale, 6.2 * scale, 2.8 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawClothRibbon(ctx, nodes, startWidth, endWidth, darkColor, lightColorHex, rimRgb, rimAmount) {
    if (!nodes || nodes.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 0; i < nodes.length - 1; i++) {
      const t = i / (nodes.length - 1);
      const a = nodes[i];
      const b = nodes[i + 1];
      const w = startWidth * (1 - t) + endWidth * t;

      const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      grad.addColorStop(0, t < 0.45 ? darkColor : lightColorHex);
      grad.addColorStop(1, lightColorHex);
      ctx.strokeStyle = grad;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      if (rimAmount > 0.15) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.strokeStyle = `rgba(${rimRgb[0]}, ${rimRgb[1]}, ${rimRgb[2]}, ${0.14 * rimAmount * (1 - t * 0.4)})`;
        ctx.lineWidth = w * 0.48;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y - w * 0.28);
        ctx.lineTo(b.x, b.y - w * 0.28);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }
}
