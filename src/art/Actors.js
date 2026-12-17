/**
 * 《残唐烬 · 折塔问心》3D 风格化角色、绞盘悬链线铁链、猛火油/烈焰、预警红线与永久残痕
 * 严格遵循宣纸设色铁律：全图低饱和玄墨青灰，仅朱砂丝绦/红缨/预警线/猛火油/血墨高饱和。
 */
import * as THREE from 'three';
import { addInkEdges, createInkMaterial } from './InkMaterials.js';
import { getInkTextures } from './InkTextures.js';

function withInk(geo, mat, ink = '#0d1014', op = 0.78, threshold = 24) {
  const m = new THREE.Mesh(geo, mat);
  m.add(addInkEdges(geo, ink, op, threshold));
  m.raycast = () => {};
  return m;
}

export function dirKeyToYaw(dirKey) {
  if (dirKey === '+x') return Math.PI / 2;
  if (dirKey === '-x') return -Math.PI / 2;
  if (dirKey === '+z') return 0;
  if (dirKey === '-z') return Math.PI;
  return 0;
}

// ============================================================================
// 1. EnemyActor（玄甲矛兵 / 强弩手 / 铁盾重卒）
// ============================================================================
export class EnemyActor {
  constructor(id, kind, palette) {
    this.id = id;
    this.kind = kind;
    this.group = new THREE.Group();
    this.body = new THREE.Group();
    this.group.add(this.body);

    const tex = getInkTextures();
    const ink = '#090b0e';
    const scale = kind === 'shield' ? 1.42 : kind === 'crossbow' ? 1.18 : 1.32;
    this.baseScale = scale;
    this.body.scale.setScalar(scale);

    // Contact shadow
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: tex.shadow,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.84 * (kind === 'shield' ? 1.18 : 1), 0.84 * (kind === 'shield' ? 1.18 : 1)), this.shadowMat);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.016;
    this.shadow.raycast = () => {};
    this.group.add(this.shadow);

    // Matte obsidian-iron Tang lamellar armor
    this.armorMat = createInkMaterial({
      top: '#323842',
      left: '#1c2128',
      right: '#0c0f14',
      fogColor: palette.fogBottom,
      fogStart: 0.14,
      highlightColor: '#ff6655',
    });
    this.armorTrimMat = createInkMaterial({
      top: '#5f5542',
      left: '#3f382c',
      right: '#211d17',
      fogColor: palette.fogBottom,
      fogStart: 0.14,
    });
    this.plumeMat = createInkMaterial({
      top: '#b82520',
      left: '#8c1a16',
      right: '#4d0d0b',
      emissive: '#220403',
      fogColor: palette.fogBottom,
      fogStart: 0.14,
    });
    this.steelMat = createInkMaterial({
      top: '#b8c0c8',
      left: '#7d8690',
      right: '#3e444c',
      fogColor: palette.fogBottom,
      fogStart: 0.14,
    });
    this.visorMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff5436') });

    // Heavy armored boots/legs
    const legGeo = new THREE.BoxGeometry(0.11, 0.28, 0.12);
    this.legL = withInk(legGeo, this.armorMat, ink);
    this.legL.position.set(-0.1, 0.14, 0);
    this.body.add(this.legL);
    this.legR = withInk(legGeo, this.armorMat, ink);
    this.legR.position.set(0.1, 0.14, 0);
    this.body.add(this.legR);

    // Broad armored lamellar skirt & torso
    const torsoW = kind === 'shield' ? 0.34 : 0.26;
    const skirt = withInk(new THREE.CylinderGeometry(torsoW * 0.78, torsoW * 1.12, 0.42, 8), this.armorMat, ink, 0.82);
    skirt.position.y = 0.44;
    this.body.add(skirt);

    const chest = withInk(new THREE.BoxGeometry(torsoW * 1.65, 0.34, torsoW * 1.15), this.armorMat, ink, 0.85);
    chest.position.y = 0.72;
    this.body.add(chest);

    // Layered shoulder pauldrons
    const pGeo = new THREE.BoxGeometry(0.17, 0.14, torsoW * 1.25);
    const pL = withInk(pGeo, this.armorTrimMat, ink);
    pL.position.set(-(torsoW * 0.88), 0.84, 0);
    pL.rotation.z = 0.25;
    this.body.add(pL);
    const pR = withInk(pGeo, this.armorTrimMat, ink);
    pR.position.set(torsoW * 0.88, 0.84, 0);
    pR.rotation.z = -0.25;
    this.body.add(pR);

    // Crimson sash / war skirt accent
    const sash = withInk(new THREE.BoxGeometry(torsoW * 1.4, 0.08, torsoW * 1.18), this.plumeMat, ink, 0.6);
    sash.position.y = 0.56;
    this.body.add(sash);

    // Helmet (兜鍪)
    const helmY = kind === 'crossbow' ? 0.98 : 1.03;
    const helm = withInk(new THREE.ConeGeometry(kind === 'shield' ? 0.21 : 0.17, 0.26, 8), this.armorMat, ink, 0.85);
    helm.position.y = helmY;
    this.body.add(helm);

    const faceGuard = withInk(new THREE.BoxGeometry(0.22, 0.14, 0.18), this.armorMat, ink, 0.8);
    faceGuard.position.set(0, helmY - 0.1, 0.03);
    this.body.add(faceGuard);

    // Glowing cold-ember visor slit (+Z forward)
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.032, 0.02), this.visorMat);
    visor.position.set(0, helmY - 0.09, 0.125);
    visor.raycast = () => {};
    this.body.add(visor);

    // Fluttering dark-crimson horsehair plume
    this.plumePivot = new THREE.Group();
    this.plumePivot.position.set(0, helmY + 0.12, -0.02);
    const plume = withInk(new THREE.ConeGeometry(0.055, kind === 'shield' ? 0.34 : 0.26, 6), this.plumeMat, ink, 0.6);
    plume.rotation.x = -2.25;
    plume.position.set(0, 0.02, -0.12);
    this.plumePivot.add(plume);
    this.body.add(this.plumePivot);

    // Kind-specific weapon silhouette
    this.weaponGroup = new THREE.Group();
    this.body.add(this.weaponGroup);
    this.boltGlowMat = null;

    if (kind === 'spearman') {
      const shaft = withInk(new THREE.CylinderGeometry(0.022, 0.025, 1.38, 6), this.armorTrimMat, ink, 0.6);
      shaft.rotation.x = Math.PI / 2 - 0.18;
      shaft.position.set(0.24, 0.66, 0.34);
      this.weaponGroup.add(shaft);
      const blade = withInk(new THREE.ConeGeometry(0.055, 0.28, 4), this.steelMat, ink, 0.78);
      blade.rotation.x = Math.PI / 2 - 0.18;
      blade.position.set(0.24, 0.78, 1.02);
      this.weaponGroup.add(blade);
      const tassel = withInk(new THREE.ConeGeometry(0.045, 0.14, 5), this.plumeMat, ink, 0.5);
      tassel.position.set(0.24, 0.68, 0.84);
      this.weaponGroup.add(tassel);
    } else if (kind === 'crossbow') {
      // Heavy horizontal crossbow pointing +Z
      this.body.position.y = -0.06;
      const stock = withInk(new THREE.BoxGeometry(0.08, 0.08, 0.72), this.armorTrimMat, ink);
      stock.position.set(0.06, 0.68, 0.38);
      this.weaponGroup.add(stock);
      const prod = withInk(new THREE.BoxGeometry(0.76, 0.05, 0.07), this.steelMat, ink);
      prod.position.set(0.06, 0.69, 0.66);
      this.weaponGroup.add(prod);
      this.boltGlowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff3b28'), transparent: true, opacity: 0.2 });
      const boltTip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.2, 4), this.boltGlowMat);
      boltTip.rotation.x = Math.PI / 2;
      boltTip.position.set(0.06, 0.7, 0.82);
      boltTip.raycast = () => {};
      this.weaponGroup.add(boltTip);
    } else if (kind === 'shield') {
      // Towering notched iron tower shield on front (+Z) + side cleaver
      const shield = withInk(new THREE.BoxGeometry(0.68, 0.88, 0.09), this.armorMat, ink, 0.9);
      shield.position.set(0, 0.52, 0.32);
      this.weaponGroup.add(shield);
      const rim = withInk(new THREE.BoxGeometry(0.56, 0.74, 0.03), this.armorTrimMat, ink, 0.7);
      rim.position.set(0, 0.52, 0.365);
      this.weaponGroup.add(rim);
      const boss = withInk(new THREE.OctahedronGeometry(0.09, 0), this.plumeMat, ink, 0.65);
      boss.position.set(0, 0.56, 0.41);
      this.weaponGroup.add(boss);
      // Horned crest on shield heavy helm
      const hornL = withInk(new THREE.ConeGeometry(0.035, 0.2, 5), this.steelMat, ink);
      hornL.position.set(-0.14, helmY + 0.08, 0.04);
      hornL.rotation.z = 0.55;
      this.body.add(hornL);
      const hornR = hornL.clone();
      hornR.position.x = 0.14;
      hornR.rotation.z = -0.55;
      this.body.add(hornR);
    }

    // Stunned ring marker (shown when Chen Zhong slams enemy)
    const stunGeo = new THREE.RingGeometry(0.22, 0.29, 6);
    this.stunMat = new THREE.MeshBasicMaterial({ color: 0xffd280, side: THREE.DoubleSide, transparent: true, opacity: 0 });
    this.stunRing = new THREE.Mesh(stunGeo, this.stunMat);
    this.stunRing.rotation.x = -Math.PI / 2;
    this.stunRing.position.y = 1.48;
    this.stunRing.raycast = () => {};
    this.body.add(this.stunRing);

    // Generous invisible hit cylinder for hovering/clicking enemy to assassinate
    this.hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.45, 1.75, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.hitMesh.position.y = 0.88;
    this.hitMesh.userData = { enemyId: id, isEnemy: true };
    this.group.add(this.hitMesh);

    this._materials = [this.armorMat, this.armorTrimMat, this.plumeMat, this.steelMat, this.visorMat, this.shadowMat, this.stunMat];
    if (this.boltGlowMat) this._materials.push(this.boltGlowMat);

    this.facingYaw = 0;
    this.targetYaw = 0;
    this.aiming = false;
    this.stunned = false;
    this.highlight = 0;
    this.lungeT = 0;
    this.deathAnim = null; // { cause, age }
    this.moveAnim = null;  // { from: Vector3, to: Vector3, t }
    this.phase = Math.random() * Math.PI * 2;
  }

  setFacing(dirKey, instant = false) {
    this.targetYaw = dirKeyToYaw(dirKey);
    if (instant) {
      this.facingYaw = this.targetYaw;
      this.body.rotation.y = this.facingYaw;
    }
  }

  setHighlight(v) {
    this.highlight = v;
  }

  triggerLunge() {
    this.lungeT = 1.0;
  }

  triggerDeath(cause) {
    this.deathAnim = { cause, age: 0, rotAxis: Math.random() > 0.5 ? 1 : -1 };
    this.hitMesh.visible = false;
    this.stunMat.opacity = 0;
  }

  restoreAlive() {
    this.deathAnim = null;
    this.moveAnim = null;
    this.group.visible = true;
    this.hitMesh.visible = true;
    this.body.scale.setScalar(this.baseScale);
    this.body.rotation.set(0, this.facingYaw, 0);
    this.body.position.set(0, this.kind === 'crossbow' ? -0.06 : 0, 0);
    this.shadowMat.opacity = 0.82;
    this.armorMat.uniforms.uHighlight.value = 0;
    this.armorMat.uniforms.uEmissive.value.set('#000000');
  }

  update(t, dt) {
    if (!this.group.visible) return;

    if (this.deathAnim) {
      this.deathAnim.age += dt;
      const a = this.deathAnim.age;
      if (this.deathAnim.cause === 'fall') {
        this.body.position.y -= dt * (6 + a * 26);
        this.body.rotation.x += dt * 7.5 * this.deathAnim.rotAxis;
        this.body.rotation.z += dt * 4.5;
        this.shadowMat.opacity = Math.max(0, 0.82 * (1 - a * 3));
        if (a > 0.72) this.group.visible = false;
      } else if (this.deathAnim.cause === 'crush') {
        const u = Math.min(1, a / 0.14);
        this.body.scale.set(this.baseScale * (1 + u * 0.55), this.baseScale * Math.max(0.06, 1 - u * 0.94), this.baseScale * (1 + u * 0.55));
        this.armorMat.uniforms.uEmissive.value.setRGB(0.45 * (1 - u), 0.05, 0.02);
        if (a > 0.42) this.group.visible = false;
      } else if (this.deathAnim.cause === 'fire') {
        const u = Math.min(1, a / 0.45);
        this.armorMat.uniforms.uEmissive.value.setRGB(1.2 * (1 - u), 0.48 * (1 - u), 0.08);
        this.body.scale.setScalar(this.baseScale * (1 - u * 0.45));
        this.body.rotation.x = u * 0.8;
        if (a > 0.48) this.group.visible = false;
      } else {
        // stealth / crimson / friendly_fire: sharp crumple sideways
        const u = Math.min(1, a / 0.28);
        const ease = 1 - Math.pow(1 - u, 3);
        this.body.rotation.z = ease * 1.48 * this.deathAnim.rotAxis;
        this.body.position.y = -ease * 0.16;
        this.armorMat.uniforms.uEmissive.value.setRGB(0.65 * (1 - u), 0.04, 0.02);
        this.shadowMat.opacity = Math.max(0, 0.82 * (1 - u));
        if (a > 0.36) this.group.visible = false;
      }
      return;
    }

    // Smooth step interpolation
    if (this.moveAnim) {
      this.moveAnim.t = Math.min(1, this.moveAnim.t + dt * 5.2);
      const u = this.moveAnim.t;
      const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      this.group.position.lerpVectors(this.moveAnim.from, this.moveAnim.to, ease);
      this.body.position.y = (this.kind === 'crossbow' ? -0.06 : 0) + Math.sin(u * Math.PI) * 0.09;
      if (u >= 1) this.moveAnim = null;
    } else {
      const baseY = this.kind === 'crossbow' ? -0.06 : 0;
      const breathe = Math.sin(t * 2.4 + this.phase) * 0.015;
      this.body.position.y = baseY + breathe;
    }

    // Shortest-angle yaw lerp
    let diff = this.targetYaw - this.facingYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.facingYaw += diff * Math.min(1, dt * 13);
    this.body.rotation.y = this.facingYaw;

    // Lunge thrust
    if (this.lungeT > 0) {
      this.lungeT = Math.max(0, this.lungeT - dt * 5.5);
      const thrust = Math.sin(this.lungeT * Math.PI) * 0.42;
      this.weaponGroup.position.z = thrust;
    } else {
      this.weaponGroup.position.z = 0;
    }

    // Plume wind sway
    this.plumePivot.rotation.z = Math.sin(t * 4.2 + this.phase) * 0.14;

    // Crossbow aiming pulse
    if (this.boltGlowMat) {
      this.boltGlowMat.opacity = this.aiming ? 0.85 + Math.sin(t * 14) * 0.15 : 0.12;
      if (this.aiming) {
        this.weaponGroup.position.x = Math.sin(t * 36) * 0.012;
      } else {
        this.weaponGroup.position.x = 0;
      }
    }

    // Stunned wobble
    if (this.stunned) {
      this.stunMat.opacity = 0.85;
      this.stunRing.rotation.z = t * 4.5;
      this.body.rotation.z = Math.sin(t * 7) * 0.14;
      this.visorMat.color.setHex(0x887a66);
    } else {
      this.stunMat.opacity = 0;
      this.body.rotation.z = 0;
      this.visorMat.color.setHex(this.aiming ? 0xff2211 : 0xff5436);
    }

    // Highlight when player hovers valid kill target
    this.armorMat.uniforms.uHighlight.value = this.highlight * (0.42 + Math.sin(t * 9) * 0.12);
  }

  dispose() {
    for (const m of this._materials) m.dispose();
  }
}

// ============================================================================
// 2. AllyActor（三师兄 · 陈仲 · 铁链锁柱）
// ============================================================================
export class AllyActor {
  constructor(palette) {
    this.group = new THREE.Group();
    const tex = getInkTextures();
    const ink = '#0c0e12';

    // Iron-ringed stone post tucked on the back corner (-X, -Z) of his tile
    const postMat = createInkMaterial({ top: '#6d747c', left: '#4a515a', right: '#282d34', fogColor: palette.fogBottom });
    const ironMat = createInkMaterial({ top: '#50565c', left: '#34393e', right: '#181b1f', fogColor: palette.fogBottom });
    const post = withInk(new THREE.CylinderGeometry(0.11, 0.13, 1.55, 7), postMat, ink, 0.78);
    post.position.set(-0.26, 0.77, -0.26);
    this.group.add(post);
    const ring = withInk(new THREE.TorusGeometry(0.14, 0.03, 6, 10), ironMat, ink);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(-0.26, 0.56, -0.26);
    this.group.add(ring);

    // Shadow
    const shMat = new THREE.MeshBasicMaterial({ map: tex.shadow, transparent: true, opacity: 0.76, depthWrite: false });
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.86), shMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.016;
    sh.raycast = () => {};
    this.group.add(sh);

    // Kneeling body
    this.body = new THREE.Group();
    this.body.position.set(0.08, 0, 0.08);
    this.group.add(this.body);

    const tunicMat = createInkMaterial({ top: '#5c646d', left: '#3c434b', right: '#20252b', fogColor: palette.fogBottom });
    this.corruptMat = createInkMaterial({ top: '#3c2026', left: '#241016', right: '#12070a', emissive: '#38090e', fogColor: palette.fogBottom });
    const skinMat = createInkMaterial({ top: '#c9bba8', left: '#9e907e', right: '#6b6052', fogColor: palette.fogBottom });
    const bandMat = createInkMaterial({ top: '#a84436', left: '#7d2f25', right: '#471813', fogColor: palette.fogBottom });

    // Kneeling legs/lower robe
    const lower = withInk(new THREE.CylinderGeometry(0.22, 0.29, 0.34, 8), tunicMat, ink);
    lower.position.y = 0.17;
    this.body.add(lower);
    // Hunched torso
    const torso = withInk(new THREE.BoxGeometry(0.38, 0.36, 0.24), tunicMat, ink);
    torso.position.y = 0.48;
    torso.rotation.x = 0.2;
    this.body.add(torso);
    // Left corrupted black-crimson shoulder (赤髓腐骨毒)
    const corrupt = withInk(new THREE.SphereGeometry(0.15, 8, 6), this.corruptMat, ink);
    corrupt.position.set(-0.18, 0.58, 0.02);
    this.body.add(corrupt);
    // Head + faded headband
    const head = withInk(new THREE.SphereGeometry(0.13, 10, 8), skinMat, ink);
    head.position.set(0, 0.78, 0.07);
    this.body.add(head);
    const band = withInk(new THREE.TorusGeometry(0.125, 0.026, 6, 10), bandMat, ink);
    band.rotation.x = Math.PI / 2 - 0.15;
    band.position.set(0, 0.83, 0.06);
    this.body.add(band);

    // Binding rusted chain links between post and Chen Zhong's waist
    this.chainLinks = [];
    for (let i = 0; i < 6; i++) {
      const link = withInk(new THREE.TorusGeometry(0.045, 0.016, 5, 8), ironMat, ink, 0.5);
      this.group.add(link);
      this.chainLinks.push(link);
    }

    // Subtle warm-amber aura showing he is alive & needs protection (turns crimson when hp === 1)
    this.auraMat = new THREE.MeshBasicMaterial({ color: 0xe8d4a2, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false });
    this.aura = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.42, 4), this.auraMat);
    this.aura.rotation.x = -Math.PI / 2;
    this.aura.rotation.z = Math.PI / 4;
    this.aura.position.y = 0.025;
    this.aura.raycast = () => {};
    this.group.add(this.aura);

    this.hp = 2;
    this.maxHp = 2;
    this.recoilAmt = 0;
    this.slamT = 0;
    this.dead = false;
    this.faceYaw = Math.PI / 4;
    this._materials = [postMat, ironMat, shMat, tunicMat, this.corruptMat, skinMat, bandMat, this.auraMat];
  }

  setHp(hp) {
    this.hp = hp;
    this.dead = hp <= 0;
    this.auraMat.color.setHex(hp <= 1 ? 0xd93829 : 0xe8d4a2);
    if (!this.dead) {
      this.body.rotation.z = 0;
      this.body.position.y = 0;
    }
  }

  triggerRecoil() {
    this.recoilAmt = 1.0;
  }

  triggerSlam() {
    this.slamT = 1.0;
  }

  update(t, dt) {
    if (this.dead) {
      this.body.rotation.z += (1.35 - this.body.rotation.z) * Math.min(1, dt * 8);
      this.body.position.y += (-0.1 - this.body.position.y) * Math.min(1, dt * 8);
      this.auraMat.opacity = 0.1;
      return;
    }

    this.recoilAmt = Math.max(0, this.recoilAmt - dt * 1.6);
    this.slamT = Math.max(0, this.slamT - dt * 3.8);

    const breathe = Math.sin(t * (this.hp <= 1 ? 5.2 : 2.8)) * (this.hp <= 1 ? 0.032 : 0.018);
    const back = this.recoilAmt * 0.18;
    const slam = Math.sin(this.slamT * Math.PI) * 0.28;
    this.body.position.set(0.08 - back + slam * 0.4, breathe, 0.08 - back + slam * 0.4);
    this.body.rotation.y = this.faceYaw + Math.sin(this.slamT * Math.PI) * 0.9;
    this.auraMat.opacity = (this.hp <= 1 ? 0.55 : 0.35) + Math.sin(t * (this.hp <= 1 ? 7 : 3)) * 0.18;

    // Update sagging chain between post (-0.26, 0.56, -0.26) and waist
    const ax = -0.26, ay = 0.56, az = -0.26;
    const bx = this.body.position.x - 0.1, by = 0.44 + breathe, bz = this.body.position.z - 0.08;
    const sag = Math.max(0.02, 0.12 - slam * 0.1 + back * 0.05);
    for (let i = 0; i < this.chainLinks.length; i++) {
      const u = (i + 0.5) / this.chainLinks.length;
      const link = this.chainLinks[i];
      link.position.set(
        ax + (bx - ax) * u,
        ay + (by - ay) * u - Math.sin(u * Math.PI) * sag,
        az + (bz - az) * u
      );
      link.rotation.set(i % 2 === 0 ? Math.PI / 2 : 0, Math.PI / 4, 0);
    }
  }

  dispose() {
    for (const m of this._materials) m.dispose();
  }
}

// ============================================================================
// 3. WinchPad（绞盘格）& CatenaryChain（悬链线铁链）
// ============================================================================
export function buildWinchPad(mats, animators = []) {
  const group = new THREE.Group();
  const ink = mats.palette.inkColor;
  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#8f846e'),
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const outer = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.39, 8), ringMat);
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = 0.514;
  outer.raycast = () => {};
  group.add(outer);

  const postMat = mats.iron.clone();
  const capMat = mats.bronze.clone();
  const post = withInk(new THREE.CylinderGeometry(0.055, 0.072, 0.46, 6), postMat, ink, 0.65);
  post.position.set(-0.32, 0.72, -0.32);
  group.add(post);
  const wheel = withInk(new THREE.TorusGeometry(0.11, 0.024, 6, 10), capMat, ink, 0.6);
  wheel.position.set(-0.32, 0.9, -0.32);
  wheel.rotation.x = Math.PI / 2;
  group.add(wheel);

  let engaged = false;
  let promptT = 0;
  let visible = true;

  animators.push((t, dt) => {
    if (!visible) return;
    if (promptT > 0) promptT = Math.max(0, promptT - dt * 1.1);
    const pulse = Math.sin(t * (promptT > 0 ? 14 : 3.2)) * 0.5 + 0.5;
    if (promptT > 0) {
      ringMat.color.setHex(0xffe9b0);
      ringMat.opacity = 0.5 + pulse * 0.48;
      outer.scale.setScalar(1.02 + pulse * 0.14);
      capMat.uniforms.uHighlight.value = 0.55;
    } else if (engaged) {
      ringMat.color.setHex(0xf3e0a8);
      ringMat.opacity = 0.72 + pulse * 0.24;
      outer.scale.setScalar(1.06 + pulse * 0.05);
      capMat.uniforms.uHighlight.value = 0.45;
      wheel.rotation.z += dt * 0.6;
    } else {
      ringMat.color.setHex(0x7c7668);
      ringMat.opacity = 0.34 + pulse * 0.12;
      outer.scale.setScalar(0.98);
      capMat.uniforms.uHighlight.value = 0.0;
    }
  });

  return {
    group,
    anchorLocal: new THREE.Vector3(-0.32, 0.82, -0.32),
    setEngaged(v) {
      engaged = v;
    },
    pulsePrompt() {
      promptT = 1.25;
    },
    hide() {
      visible = false;
      group.visible = false;
    },
    show() {
      visible = true;
      group.visible = true;
    },
    dispose() {
      ringMat.dispose();
      postMat.dispose();
      capMat.dispose();
    },
  };
}

export class CatenaryChain {
  constructor(mats, linkCount = 15) {
    this.group = new THREE.Group();
    this.mat = mats.iron.clone();
    this.mat.uniforms.uColorTop.value.set('#8f8470');
    this.mat.uniforms.uColorLeft.value.set('#5a544a');
    this.mat.uniforms.uColorRight.value.set('#282622');
    this.links = [];
    const geo = new THREE.TorusGeometry(0.068, 0.028, 6, 10);
    for (let i = 0; i < linkCount; i++) {
      const m = new THREE.Mesh(geo, this.mat);
      m.raycast = () => {};
      this.group.add(m);
      this.links.push(m);
    }
    this.geo = geo;
    this.engaged = false;
    this.dragging = false;
    this.promptT = 0;
    this.sag = 0.55;
    this.shattered = false;
    this._dir = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
  }

  setEngaged(v) {
    this.engaged = v;
  }

  setDragging(v) {
    this.dragging = v;
  }

  pulsePrompt() {
    this.promptT = 1.25;
  }

  restore() {
    this.shattered = false;
    this.group.visible = true;
  }

  update(aWorld, bWorld, t, dt) {
    if (this.shattered || !this.group.visible) return;
    if (this.promptT > 0) this.promptT = Math.max(0, this.promptT - dt * 1.1);
    const dist = aWorld.distanceTo(bWorld);
    const targetSag = this.engaged ? Math.min(0.08, dist * 0.03) : Math.min(0.75, 0.18 + dist * 0.16);
    this.sag += (targetSag - this.sag) * Math.min(1, dt * 10);

    if (this.promptT > 0) {
      this.mat.uniforms.uHighlight.value = 0.55;
      this.mat.uniforms.uHighlightColor.value.set('#ffe7a8');
    } else if (this.engaged) {
      this.mat.uniforms.uHighlight.value = this.dragging ? 0.42 : 0.22;
      this.mat.uniforms.uHighlightColor.value.set('#f3e0a8');
    } else {
      this.mat.uniforms.uHighlight.value = 0;
    }

    this._dir.subVectors(bWorld, aWorld);
    const yaw = Math.atan2(this._dir.x, this._dir.z);
    for (let i = 0; i < this.links.length; i++) {
      const u = (i + 0.5) / this.links.length;
      const vib = this.dragging ? Math.sin(t * 48 + i * 1.7) * 0.025 : 0;
      const m = this.links[i];
      m.position.set(
        aWorld.x + this._dir.x * u,
        aWorld.y + this._dir.y * u - Math.sin(u * Math.PI) * this.sag + vib,
        aWorld.z + this._dir.z * u
      );
      m.rotation.set(i % 2 === 0 ? Math.PI / 2 : 0, yaw, 0);
    }
  }

  /** Shatter into flying iron links drifting upward into ash (Chapter 3 climax!) */
  shatter(worldRoot, effects) {
    if (this.shattered) return;
    this.shattered = true;
    this.group.visible = false;
    const mat = new THREE.MeshBasicMaterial({ color: 0xf4dfab, transparent: true, opacity: 1 });
    const shards = this.links.map((l) => {
      const s = new THREE.Mesh(this.geo, mat);
      s.position.copy(l.position);
      s.rotation.copy(l.rotation);
      s.raycast = () => {};
      worldRoot.add(s);
      return {
        mesh: s,
        vx: (Math.random() - 0.5) * 4.5,
        vy: 1.8 + Math.random() * 4.8,
        vz: (Math.random() - 0.5) * 4.5,
        rx: (Math.random() - 0.5) * 14,
        ry: (Math.random() - 0.5) * 14,
      };
    });
    effects.push({
      age: 0,
      life: 1.45,
      update: (u, dt = 0.016) => {
        mat.opacity = 1 - u * u;
        for (const sh of shards) {
          sh.mesh.position.x += sh.vx * dt;
          sh.mesh.position.y += sh.vy * dt;
          sh.mesh.position.z += sh.vz * dt;
          sh.mesh.rotation.x += sh.rx * dt;
          sh.mesh.rotation.y += sh.ry * dt;
          sh.mesh.scale.setScalar(Math.max(0.1, 1 - u * 0.7));
        }
      },
      destroy: () => {
        for (const sh of shards) worldRoot.remove(sh.mesh);
        mat.dispose();
      },
    });
  }

  dispose() {
    this.geo.dispose();
    this.mat.dispose();
  }
}

// ============================================================================
// 4. Oil Slick, Oil Barrel, Fire Column, Iron Gate, Inspect Marker, Peek Rune
// ============================================================================
let _oilTex = null;
function getOilTexture() {
  if (_oilTex) return _oilTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 58);
  g.addColorStop(0, 'rgba(18, 14, 12, 0.92)');
  g.addColorStop(0.55, 'rgba(42, 26, 16, 0.84)');
  g.addColorStop(0.82, 'rgba(110, 62, 24, 0.42)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(64, 64, 56, 48, 0.35, 0, Math.PI * 2);
  ctx.fill();
  // Glossy oil sheen streak
  ctx.strokeStyle = 'rgba(210, 152, 78, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(58, 56, 22, 0.2, 1.5);
  ctx.stroke();
  _oilTex = new THREE.CanvasTexture(c);
  _oilTex.colorSpace = THREE.SRGBColorSpace;
  return _oilTex;
}

export function buildOilSlick() {
  const mat = new THREE.MeshBasicMaterial({
    map: getOilTexture(),
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.96), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.512;
  m.raycast = () => {};
  return { mesh: m, dispose: () => mat.dispose() };
}

export function buildOilBarrel(mats) {
  const g = new THREE.Group();
  const ink = mats.palette.inkColor;
  const woodMat = createInkMaterial({ top: '#4a2b1c', left: '#311a10', right: '#1a0d07', fogColor: mats.palette.fogBottom });
  const sealMat = new THREE.MeshBasicMaterial({ color: 0xe87b2c });
  const body = withInk(new THREE.CylinderGeometry(0.3, 0.34, 0.62, 10), woodMat, ink, 0.78);
  body.position.y = 0.31;
  g.add(body);
  const band1 = withInk(new THREE.TorusGeometry(0.32, 0.025, 5, 12), mats.iron, ink);
  band1.rotation.x = Math.PI / 2;
  band1.position.y = 0.16;
  g.add(band1);
  const band2 = band1.clone();
  band2.position.y = 0.46;
  g.add(band2);
  const seal = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), sealMat);
  seal.position.set(0, 0.31, 0.33);
  seal.rotation.z = Math.PI / 4;
  seal.raycast = () => {};
  g.add(seal);
  const seal2 = seal.clone();
  seal2.position.set(0.33, 0.31, 0);
  seal2.rotation.y = Math.PI / 2;
  g.add(seal2);
  return { group: g, dispose: () => { woodMat.dispose(); sealMat.dispose(); } };
}

export function buildFireColumn(mats) {
  const g = new THREE.Group();
  const outerMat = new THREE.MeshBasicMaterial({ color: 0xff5a18, transparent: true, opacity: 0.85, depthWrite: false });
  const innerMat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.92, depthWrite: false });
  const cones = [];
  for (let i = 0; i < 4; i++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.18 + (i % 2) * 0.08, 0.72 + i * 0.12, 6), i % 2 === 0 ? outerMat : innerMat);
    c.position.set((Math.random() - 0.5) * 0.42, 0.38, (Math.random() - 0.5) * 0.42);
    c.raycast = () => {};
    g.add(c);
    cones.push({ mesh: c, phase: i * 1.7 + Math.random(), baseH: c.position.y });
  }
  const glowMat = new THREE.SpriteMaterial({
    map: mats.tex.glow,
    color: 0xff7b29,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glow = new THREE.Sprite(glowMat);
  glow.position.y = 0.52;
  glow.scale.set(1.75, 1.75, 1);
  glow.raycast = () => {};
  g.add(glow);

  return {
    group: g,
    update(t) {
      for (const c of cones) {
        const f = 0.75 + Math.sin(t * 14 + c.phase) * 0.25 + Math.cos(t * 21 + c.phase) * 0.12;
        c.mesh.scale.set(1, f, 1);
        c.mesh.position.y = c.baseH * f;
      }
      glowMat.opacity = 0.72 + Math.sin(t * 12) * 0.16;
    },
    dispose() {
      outerMat.dispose();
      innerMat.dispose();
      glowMat.dispose();
    },
  };
}

export function buildIronGate(mats) {
  const g = new THREE.Group();
  const ink = mats.palette.inkColor;
  const barMat = createInkMaterial({ top: '#3c434c', left: '#23282e', right: '#0e1115', fogColor: mats.palette.fogBottom });
  const frameTop = withInk(new THREE.BoxGeometry(2.6, 0.34, 0.28), barMat, ink, 0.85);
  frameTop.position.y = 1.45;
  g.add(frameTop);
  const frameMid = withInk(new THREE.BoxGeometry(2.6, 0.2, 0.24), mats.bronze, ink, 0.75);
  frameMid.position.y = 0.55;
  g.add(frameMid);
  for (let i = -3; i <= 3; i++) {
    const bar = withInk(new THREE.BoxGeometry(0.11, 2.0, 0.14), barMat, ink, 0.78);
    bar.position.set(i * 0.36, 0.55, 0);
    g.add(bar);
    const spike = withInk(new THREE.ConeGeometry(0.065, 0.22, 4), barMat, ink, 0.7);
    spike.rotation.x = Math.PI;
    spike.position.set(i * 0.36, -0.52, 0);
    g.add(spike);
  }
  return { group: g, dispose: () => barMat.dispose() };
}

export function buildInspectMarker(mats, colorHex = '#f5dfb0', animators = []) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(colorHex), transparent: true, opacity: 0.92 });
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), mat);
  gem.position.y = 1.05;
  gem.raycast = () => {};
  g.add(gem);
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(colorHex), transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.29, 4), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.52;
  ring.raycast = () => {};
  g.add(ring);
  const phase = Math.random() * Math.PI * 2;
  let active = true;
  animators.push((t) => {
    if (!active) return;
    gem.position.y = 1.02 + Math.sin(t * 2.8 + phase) * 0.08;
    gem.rotation.y = t * 1.4 + phase;
    ring.scale.setScalar(0.95 + Math.sin(t * 2.8 + phase) * 0.08);
  });
  return {
    group: g,
    setCollected(v) {
      active = !v;
      g.visible = !v;
    },
    dispose() {
      mat.dispose();
      ringMat.dispose();
    },
  };
}

/** Vertical blood-ink inscription on the back of a stele/block, revealed ONLY when peeking! */
export function buildPeekRune(text, face = '-z') {
  const c = document.createElement('canvas');
  c.width = 180;
  c.height = 300;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 180, 300);
  // Subtle dark sumi-ink halo behind the blood calligraphy for instant legibility
  const bg = ctx.createRadialGradient(90, 150, 14, 90, 150, 128);
  bg.addColorStop(0, 'rgba(6, 7, 10, 0.72)');
  bg.addColorStop(0.65, 'rgba(6, 7, 10, 0.36)');
  bg.addColorStop(1, 'rgba(6, 7, 10, 0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 180, 300);

  ctx.font = '400 38px "Noto Serif SC", "Songti SC", "STSong", "SimSun", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.96)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#e03a2d';
  const chars = Array.from(text);
  const startY = 150 - ((chars.length - 1) * 44) / 2;
  chars.forEach((ch, idx) => {
    const jitter = idx % 2 === 0 ? -3 : 3;
    ctx.fillText(ch, 90 + jitter, startY + idx * 44);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(1.28, 2.1, 1);
  if (face === '-z') sp.position.set(0, 1.55, -0.52);
  else if (face === '-x') sp.position.set(-0.52, 1.55, 0);
  else sp.position.set(0, 1.55, 0.52);
  sp.raycast = () => {};
  return {
    sprite: sp,
    text,
    setOpacity(o) {
      mat.opacity = o;
      sp.visible = o > 0.02;
    },
    dispose() {
      tex.dispose();
      mat.dispose();
    },
  };
}

// ============================================================================
// 5. Permanent Battle Decals (Blood Ink / Scorch / Broken Spear) & Death Ghost
// ============================================================================
let _bloodTex = null;
let _scorchTex = null;
function makeSplatterTex(isScorch) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2 + (i % 3) * 0.25;
    const dist = i < 4 ? i * 5 : 14 + ((i * 19) % 34);
    const r = i < 3 ? 18 + (i % 2) * 8 : 4 + ((i * 7) % 10);
    const x = 64 + Math.cos(ang) * dist;
    const y = 64 + Math.sin(ang) * dist;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    if (isScorch) {
      g.addColorStop(0, 'rgba(10, 9, 9, 0.88)');
      g.addColorStop(0.7, 'rgba(34, 24, 18, 0.52)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      g.addColorStop(0, 'rgba(92, 16, 14, 0.92)');
      g.addColorStop(0.65, 'rgba(128, 22, 18, 0.64)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function spawnBattleDecal(parentHolder, cause = 'stealth') {
  const isScorch = cause === 'fire';
  if (isScorch && !_scorchTex) _scorchTex = makeSplatterTex(true);
  if (!isScorch && !_bloodTex) _bloodTex = makeSplatterTex(false);
  const mat = new THREE.MeshBasicMaterial({
    map: isScorch ? _scorchTex : _bloodTex,
    transparent: true,
    opacity: isScorch ? 0.86 : 0.88,
    depthWrite: false,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), mat);
  m.rotation.x = -Math.PI / 2;
  m.rotation.z = Math.random() * Math.PI * 2;
  m.position.y = 0.519;
  m.raycast = () => {};
  parentHolder.add(m);
  return {
    mesh: m,
    dispose() {
      parentHolder.remove(m);
      mat.dispose();
    },
  };
}

export function spawnDeathGhost(worldRoot, pos, effects) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xe6dfd0, transparent: true, opacity: 0.42, depthWrite: false });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.68, 8), mat);
  cone.position.set(pos[0], pos[1] + 0.34, pos[2]);
  cone.rotation.z = 0.35;
  cone.raycast = () => {};
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.16, 10), mat);
  hat.position.set(0.12, 0.36, 0);
  hat.rotation.z = 0.4;
  cone.add(hat);
  worldRoot.add(cone);
  effects.push({
    age: 0,
    life: 4.5,
    update(u) {
      mat.opacity = 0.38 * (1 - u * u);
      cone.position.y = pos[1] + 0.34 + u * 0.22;
    },
    destroy() {
      worldRoot.remove(cone);
      cone.geometry.dispose();
      hat.geometry.dispose();
      mat.dispose();
    },
  });
}

// ============================================================================
// 6. Heartscape Memory Shadows (Chapter 3 giant silhouettes flanking illusion bridges)
// ============================================================================
export function buildMemoryShadow(variant = 'master') {
  const g = new THREE.Group();
  const col = variant === 'master' ? 0xf0f4f8 : 0xe4b8b0;
  const mat = new THREE.MeshBasicMaterial({
    color: col,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.56, 2.05, 10), mat);
  robe.position.y = 1.02;
  g.add(robe);
  const shoulders = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.55, 10), mat);
  shoulders.position.y = 1.88;
  g.add(shoulders);
  if (variant === 'master') {
    // Wide conical Tang hat + heavy broken broadsword planted in stone
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.32, 14), mat);
    hat.position.y = 2.34;
    hat.rotation.z = 0.08;
    g.add(hat);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.85, 0.04), mat);
    blade.position.set(0.54, 0.92, 0.12);
    blade.rotation.z = -0.18;
    g.add(blade);
  } else {
    // High-collared billowing black-fur mantle silhouette (Pei Jinxue) + trailing scarf
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.24, 0.36, 10, 1, true), mat);
    collar.position.y = 2.22;
    g.add(collar);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.38, 6), mat);
    crown.position.y = 2.52;
    g.add(crown);
    const sash = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 1.5), mat);
    sash.position.set(-0.46, 1.45, -0.1);
    sash.rotation.z = 0.35;
    sash.material.side = THREE.DoubleSide;
    g.add(sash);
  }
  g.traverse((o) => { o.raycast = () => {}; });
  return {
    group: g,
    setVisible(v) {
      mat.opacity = v ? 0.26 : 0.0;
    },
    dispose: () => mat.dispose(),
  };
}
