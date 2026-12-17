/**
 * 主角：阿幺 · 孤刹行者（3D 细墨淡彩风格化角色）
 * 融合《纪念碑谷》极简高辨识度锥形剪影与《残唐烬》素麻披风、晚唐斗笠、
 * 褪色朱砂丝绦与腰间一点暖琥珀微灯，确保在深沉冷郁的建筑群中始终清晰醒目。
 */
import * as THREE from 'three';
import { addInkEdges, createInkMaterial } from './InkMaterials.js';
import { getInkTextures } from './InkTextures.js';

export class Traveler {
  constructor(palette) {
    this.group = new THREE.Group();
    this.body = new THREE.Group();
    this.group.add(this.body);

    const tex = getInkTextures();
    const ink = '#101214';

    // Soft contact shadow right on the walkable flagstone
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: tex.shadow,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.72), this.shadowMat);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.015;
    this.shadow.raycast = () => {};
    this.group.add(this.shadow);

    // Materials (high-contrast weathered pale ivory linen + dark indigo robe + cinnabar sash)
    const cloakMat = createInkMaterial({
      top: '#f2ead8',
      left: '#dcd2bc',
      right: '#9e9584',
      fogColor: palette.fogBottom,
      fogStart: 0.14,
      paperStrength: 0.02,
    });

    const robeMat = createInkMaterial({
      top: '#38404a',
      left: '#242a32',
      right: '#13161c',
      fogColor: palette.fogBottom,
      fogStart: 0.14,
    });

    const hatMat = createInkMaterial({
      top: '#e7dec9',
      left: '#c5b89a',
      right: '#847862',
      fogColor: palette.fogBottom,
      fogStart: 0.14,
    });

    const ribbonMat = createInkMaterial({
      top: '#b34b3c',
      left: '#8c372b',
      right: '#521e17',
      fogColor: palette.fogBottom,
      fogStart: 0.14,
    });

    const goldMat = new THREE.MeshBasicMaterial({ color: 0xf4e2b8 });

    const withInk = (geo, mat, op = 0.72) => {
      const m = new THREE.Mesh(geo, mat);
      m.add(addInkEdges(geo, ink, op, 28));
      m.raycast = () => {};
      return m;
    };

    // Tiny legs (alternating during walk)
    const legGeo = new THREE.CylinderGeometry(0.036, 0.03, 0.24, 6);
    this.legL = withInk(legGeo, robeMat, 0.65);
    this.legL.position.set(-0.07, 0.12, 0);
    this.body.add(this.legL);

    this.legR = withInk(legGeo, robeMat, 0.65);
    this.legR.position.set(0.07, 0.12, 0);
    this.body.add(this.legR);

    // Inner dark-indigo tunic
    const tunic = withInk(new THREE.ConeGeometry(0.19, 0.62, 10), robeMat, 0.68);
    tunic.position.y = 0.46;
    this.body.add(tunic);

    // Pale weathered ivory-linen traveling cloak (iconic flowing silhouette!)
    this.cloak = withInk(new THREE.ConeGeometry(0.245, 0.64, 10), cloakMat, 0.76);
    this.cloak.position.y = 0.56;
    this.body.add(this.cloak);

    // Subtle dark ink scarf collar
    const scarf = withInk(new THREE.TorusGeometry(0.11, 0.036, 6, 10), robeMat, 0.65);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.84;
    this.body.add(scarf);

    // Flowing faded cinnabar-rust ribbon sash trailing from the back
    this.ribbonPivot = new THREE.Group();
    this.ribbonPivot.position.set(0, 0.82, -0.1);
    const rib = withInk(new THREE.BoxGeometry(0.06, 0.42, 0.018), ribbonMat, 0.55);
    rib.position.set(0, -0.2, -0.04);
    rib.rotation.x = 0.24;
    this.ribbonPivot.add(rib);
    this.body.add(this.ribbonPivot);

    // Stylized head (clean ivory/shadow sphere)
    const head = withInk(new THREE.SphereGeometry(0.105, 10, 8), cloakMat, 0.62);
    head.position.y = 0.96;
    this.body.add(head);

    // Iconic Late-Tang wide conical woven bamboo hat (斗笠) with tiny antique-gold finial
    const hatGroup = new THREE.Group();
    hatGroup.position.y = 1.07;
    const hatCone = withInk(new THREE.ConeGeometry(0.32, 0.22, 14), hatMat, 0.78);
    hatGroup.add(hatCone);
    const hatFinial = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), goldMat);
    hatFinial.position.y = 0.13;
    hatGroup.add(hatFinial);
    hatGroup.rotation.x = -0.05; // slight dignified tilt
    this.hat = hatGroup;
    this.body.add(hatGroup);

    // Tiny flickering warm-amber waist lantern carried on right side
    this.lanternPivot = new THREE.Group();
    this.lanternPivot.position.set(0.22, 0.58, 0.12);
    const lCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.055, 0),
      new THREE.MeshBasicMaterial({ color: 0xffd182 })
    );
    lCore.raycast = () => {};
    this.lanternPivot.add(lCore);

    // Subtle sheathed short blade at left waist
    const bladeMat = createInkMaterial({ top: '#7f8994', left: '#4f5760', right: '#252a30', fogColor: palette.fogBottom, fogStart: 0.14 });
    this.blade = withInk(new THREE.BoxGeometry(0.032, 0.44, 0.055), bladeMat, ink, 0.7);
    this.blade.position.set(-0.22, 0.48, -0.02);
    this.blade.rotation.x = 0.65;
    this.body.add(this.blade);

    this.lanternGlowMat = new THREE.SpriteMaterial({
      map: tex.glow,
      color: 0xffbf66,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lGlow = new THREE.Sprite(this.lanternGlowMat);
    lGlow.scale.set(0.75, 0.75, 1);
    lGlow.raycast = () => {};
    this.lanternPivot.add(lGlow);
    this.body.add(this.lanternPivot);

    this.cloakMat = cloakMat;
    this.ribbonMat = ribbonMat;
    this._materials = [cloakMat, robeMat, hatMat, ribbonMat, goldMat, this.shadowMat, this.lanternGlowMat, bladeMat];
    this.facingYaw = 0;
    this.targetYaw = 0;
    this.walkPhase = 0;
    this.isWalking = false;
    this.isBowing = false;
    this.isDead = false;
    this.bowAmt = 0;
    this.rage = 0;
    this.crimsonArmed = false;
    this.lungeT = 0;
  }

  setRage(level) {
    this.rage = Math.max(0, Math.min(4, level));
    const u = this.rage / 4;
    // Gradually stain weathered ivory cloak toward blood-mud as killing intent deepens
    this.cloakMat.uniforms.uColorTop.value.set('#f2ead8').lerp(new THREE.Color('#d8bdb2'), u * 0.85);
    this.cloakMat.uniforms.uColorLeft.value.set('#dcd2bc').lerp(new THREE.Color('#a47166'), u * 0.9);
    this.cloakMat.uniforms.uColorRight.value.set('#9e9584').lerp(new THREE.Color('#5a2c28'), u * 0.95);
    this.ribbonMat.uniforms.uColorTop.value.set('#b34b3c').lerp(new THREE.Color('#d4241c'), u);
  }

  setCrimsonArmed(v) {
    this.crimsonArmed = Boolean(v);
  }

  triggerLunge() {
    this.lungeT = 1.0;
  }

  triggerDie() {
    this.isDead = true;
    this.isWalking = false;
  }

  restoreAlive() {
    this.isDead = false;
    this.isBowing = false;
    this.bowAmt = 0;
    this.body.rotation.set(0, this.facingYaw, 0);
    this.body.position.set(0, 0, 0);
    this.hat.rotation.x = -0.05;
  }

  setPalette(palette) {
    for (let i = 0; i < 4; i++) {
      this._materials[i].uniforms.uFogColor.value.set(palette.fogBottom);
    }
  }

  setShadowFade(factor) {
    // Softly shrink shadow right at an optical-illusion seam midpoint to prevent clipping
    this.shadowMat.opacity = 0.72 * factor;
    this.shadow.scale.setScalar(0.6 + 0.4 * factor);
  }

  faceDirection(dx, dz) {
    if (Math.hypot(dx, dz) < 0.001) return;
    this.targetYaw = Math.atan2(dx, dz);
  }

  update(t, dt) {
    if (this.isDead) {
      this.body.rotation.z += (1.42 - this.body.rotation.z) * Math.min(1, dt * 10);
      this.body.position.y += (-0.12 - this.body.position.y) * Math.min(1, dt * 10);
      this.lanternGlowMat.opacity = Math.max(0.08, this.lanternGlowMat.opacity - dt * 2.5);
      return;
    }

    // Shortest-angle yaw interpolation
    let diff = this.targetYaw - this.facingYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.facingYaw += diff * Math.min(1, dt * 14);
    this.body.rotation.y = this.facingYaw;

    if (this.isWalking) {
      this.walkPhase += dt * 11.5;
      const bob = Math.abs(Math.sin(this.walkPhase)) * 0.085;
      this.body.position.y = bob;
      this.body.rotation.x = 0.07;
      this.cloak.rotation.z = Math.sin(this.walkPhase) * 0.06;
      this.legL.rotation.x = Math.sin(this.walkPhase) * 0.55;
      this.legR.rotation.x = -Math.sin(this.walkPhase) * 0.55;
      this.ribbonPivot.rotation.x = 0.45 + Math.sin(this.walkPhase * 1.3) * 0.22;
      this.lanternPivot.position.y = 0.58 + Math.sin(this.walkPhase) * 0.04;
    } else {
      // Gentle breathing idle
      this.body.position.y += (Math.sin(t * 2.1) * 0.014 - this.body.position.y) * Math.min(1, dt * 8);
      this.body.rotation.x += (0 - this.body.rotation.x) * Math.min(1, dt * 8);
      this.cloak.rotation.z += (0 - this.cloak.rotation.z) * Math.min(1, dt * 8);
      this.legL.rotation.x += (0 - this.legL.rotation.x) * Math.min(1, dt * 10);
      this.legR.rotation.x += (0 - this.legR.rotation.x) * Math.min(1, dt * 10);
      this.ribbonPivot.rotation.x = 0.16 + Math.sin(t * 2.4) * 0.12;
      this.lanternPivot.position.y = 0.58 + Math.sin(t * 2.1 + 0.5) * 0.015;
    }

    // Graceful bow & raised lantern on reaching the sacred lotus altar
    const targetBow = this.isBowing ? 1 : 0;
    this.bowAmt += (targetBow - this.bowAmt) * Math.min(1, dt * 3.5);
    if (this.bowAmt > 0.005) {
      this.hat.rotation.x = -0.05 + this.bowAmt * 0.28;
      this.lanternPivot.position.y = 0.58 + this.bowAmt * 0.52;
      this.lanternPivot.position.z = 0.12 + this.bowAmt * 0.24;
      this.lanternGlowMat.opacity = 0.78 + this.bowAmt * 0.22;
    } else {
      this.lanternGlowMat.opacity = 0.68 + Math.sin(t * 8.2) * 0.08 + Math.cos(t * 17.4) * 0.05;
    }

    // Lunge thrust & crimson aura
    if (this.lungeT > 0) {
      this.lungeT = Math.max(0, this.lungeT - dt * 5.2);
      this.body.rotation.x = Math.sin(this.lungeT * Math.PI) * 0.42;
      this.blade.rotation.x = 0.65 + Math.sin(this.lungeT * Math.PI) * 1.6;
    } else {
      this.blade.rotation.x += (0.65 - this.blade.rotation.x) * Math.min(1, dt * 12);
    }

    if (this.crimsonArmed) {
      const p = 0.45 + Math.sin(t * 10) * 0.25;
      this.cloakMat.uniforms.uEmissive.value.setRGB(p * 0.55, p * 0.06, p * 0.04);
      this.lanternGlowMat.color.setHex(0xff3b28);
    } else {
      this.cloakMat.uniforms.uEmissive.value.setRGB(0, 0, 0);
      this.lanternGlowMat.color.setHex(0xffbf66);
    }
  }

  dispose() {
    for (const m of this._materials) m.dispose();
  }
}
