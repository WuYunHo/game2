/**
 * 晚唐至五代十国风格 3D 建筑构件与可交互机关库
 * 所有几何体均辅以深炭墨细线描边（addInkEdges），保持缓坡青瓦、暗胡桃木、
 * 外露简朴斗拱、氧化青铜与克制暖琥珀孤火的美学基调。
 */
import * as THREE from 'three';
import { addInkEdges, createInkMaterial } from './InkMaterials.js';

const _unitBox = new THREE.BoxGeometry(1, 1, 1);

function meshWithInk(geo, mat, inkColor, inkOpacity = 0.58, threshold = 24) {
  const m = new THREE.Mesh(geo, mat);
  m.add(addInkEdges(geo, inkColor, inkOpacity, threshold));
  return m;
}

/**
 * 1. Standard 1×1×1 unit stone/plaster/mechanism block
 */
export function buildUnitBlock(mats, { variant = 0, isMech = false, isSwitch = false, isCarved = false, style = 'stone', height = 1 } = {}) {
  const geo = height === 1 ? _unitBox : new THREE.BoxGeometry(1, height, 1);
  let mat;
  if (style === 'plaster') {
    mat = [mats.plaster, mats.plaster, mats.stoneTops[variant % 4], mats.stoneSolid, mats.plaster, mats.plaster];
  } else if (style === 'wood') {
    mat = mats.wood;
  } else {
    mat = mats.makeStoneBoxMaterials(variant, isMech, isSwitch, isCarved);
  }
  const m = meshWithInk(geo, mat, mats.palette.inkColor, isMech ? 0.68 : 0.52, 25);
  if (height !== 1) {
    m.position.y = 0.5 - height / 2;
  }

  // Subtle decorative bottom cornice lip for carved blocks
  if (isCarved) {
    const lipGeo = new THREE.BoxGeometry(1.06, 0.1, 1.06);
    const lip = meshWithInk(lipGeo, mats.stoneSolid, mats.palette.inkColor, 0.5, 25);
    lip.position.y = 0.44;
    lip.raycast = () => {};
    m.add(lip);
  }
  return m;
}

/**
 * 2. Walkable 4-step stone staircase ascending toward `dir` ('-x' | '-z' | '+x' | '+z')
 * Low entry sits at y = -0.5 on `-dir` edge; high exit sits at y = +0.5 on `+dir` edge.
 */
export function buildStairBlock(mats, dir = '-x', isMech = false) {
  const group = new THREE.Group();
  const steps = 4;
  const stepH = 1 / steps;
  const stepD = 1 / steps;

  // Build steps ascending toward +X in local space, then rotate group to match `dir`
  for (let i = 0; i < steps; i++) {
    const h = (i + 1) * stepH;
    const geo = new THREE.BoxGeometry(stepD, h, 1);
    const mat = mats.makeStoneBoxMaterials(i, isMech, false, false);
    const step = meshWithInk(geo, mat, mats.palette.inkColor, 0.6, 25);
    step.position.set(-0.5 + stepD * (i + 0.5), -0.5 + h / 2, 0);
    group.add(step);
  }

  // Slight low-profile curb/stringer detail on both sides for tactile Tang stonework
  const rotMap = {
    '+x': 0,
    '-z': Math.PI / 2,
    '-x': Math.PI,
    '+z': -Math.PI / 2,
  };
  group.rotation.y = rotMap[dir] ?? Math.PI;
  return group;
}

/**
 * 3. Deep supporting masonry pillar descending into the abyss mist
 */
export function buildSupportPillar(mats, depth = 6, width = 0.96, style = 'stone') {
  const group = new THREE.Group();
  const geo = new THREE.BoxGeometry(width, depth, width);
  // Tile UVs vertically on the 4 vertical faces so mossy stone masonry courses stay crisp & 1:1!
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const faceIdx = Math.floor(i / 4);
    if (faceIdx === 0 || faceIdx === 1 || faceIdx === 4 || faceIdx === 5) {
      uv.setY(i, uv.getY(i) * depth);
    }
  }
  uv.needsUpdate = true;

  const mat = style === 'wood' ? mats.wood : style === 'plaster' ? mats.plaster : mats.stoneSolid;
  const shaft = meshWithInk(geo, mat, mats.palette.inkColor, 0.66, 25);
  shaft.position.y = -0.5 - depth / 2;
  shaft.raycast = () => {};
  group.add(shaft);

  // Subtle carved dark-stone stringcourse belt bands (no bright top stripe glare)
  if (width > 0.6) {
    const bandGeo = new THREE.BoxGeometry(width + 0.05, 0.12, width + 0.05);
    const bandMat = mats.stoneSides[1];
    for (let y = -1.95; y > -depth + 0.6; y -= 2.4) {
      const band = meshWithInk(bandGeo, bandMat, mats.palette.inkColor, 0.52, 25);
      band.position.y = y;
      band.raycast = () => {};
      group.add(band);
    }
  }
  return group;
}

/**
 * 4. Late-Tang gentle-slope hip-and-gable pavilion roof (缓坡青灰筒瓦歇山顶 + 简朴斗拱)
 */
export function buildTangPavilion(mats, { width = 1.6, depth = 1.6, height = 1.7, withLantern = true, openFront = true, broken = false } = {}, animators = []) {
  const group = new THREE.Group();
  const ink = mats.palette.inkColor;

  // Four dark walnut corner columns (resting on y = 0.5)
  const colH = height;
  const colR = 0.065;
  const colGeo = new THREE.CylinderGeometry(colR, colR * 1.12, colH, 8);
  const halfW = width * 0.42;
  const halfD = depth * 0.42;
  const corners = [
    [-halfW, -halfD],
    [halfW, -halfD],
    [-halfW, halfD],
    [halfW, halfD],
  ];
  for (const [cx, cz] of corners) {
    const col = meshWithInk(colGeo, mats.wood, ink, 0.55, 28);
    col.position.set(cx, colH / 2, cz);
    col.raycast = () => {};
    group.add(col);
    // Stone plinth foot
    const plinth = meshWithInk(new THREE.BoxGeometry(0.19, 0.08, 0.19), mats.stoneSolid, ink, 0.5);
    plinth.position.set(cx, 0.04, cz);
    plinth.raycast = () => {};
    group.add(plinth);

    // Simplified exposed Tang dougong bracket set under each eave corner
    const dg1 = meshWithInk(new THREE.BoxGeometry(0.24, 0.07, 0.14), mats.wood, ink, 0.5);
    dg1.position.set(cx, colH - 0.08, cz);
    dg1.raycast = () => {};
    group.add(dg1);
    const dg2 = meshWithInk(new THREE.BoxGeometry(0.14, 0.07, 0.28), mats.wood, ink, 0.5);
    dg2.position.set(cx, colH - 0.01, cz);
    dg2.raycast = () => {};
    group.add(dg2);
  }

  // Timber lintel beams
  const beamX = meshWithInk(new THREE.BoxGeometry(width * 0.92, 0.11, 0.12), mats.wood, ink, 0.55);
  beamX.position.set(0, colH - 0.12, -halfD);
  beamX.raycast = () => {};
  group.add(beamX);
  const beamX2 = beamX.clone();
  beamX2.position.z = halfD;
  group.add(beamX2);

  const beamZ = meshWithInk(new THREE.BoxGeometry(0.12, 0.11, depth * 0.92), mats.wood, ink, 0.55);
  beamZ.position.set(-halfW, colH - 0.12, 0);
  beamZ.raycast = () => {};
  group.add(beamZ);
  const beamZ2 = beamZ.clone();
  beamZ2.position.x = halfW;
  group.add(beamZ2);

  // Subtle recessed dark-wood / plaster back-left wall panels when not fully open
  if (!openFront) {
    const wall = meshWithInk(new THREE.BoxGeometry(width * 0.78, colH * 0.88, 0.12), mats.plaster, ink, 0.5);
    wall.position.set(0, colH * 0.44, -halfD + 0.02);
    wall.raycast = () => {};
    group.add(wall);
    // Dark wooden double doorway recess
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.48, colH * 0.62, 0.15), mats.darkVoid);
    door.position.set(0, colH * 0.31, -halfD + 0.03);
    door.raycast = () => {};
    group.add(door);
    const frame = meshWithInk(new THREE.BoxGeometry(0.58, colH * 0.68, 0.13), mats.wood, ink, 0.5);
    frame.position.set(0, colH * 0.34, -halfD + 0.02);
    frame.raycast = () => {};
    group.add(frame);
  }

  // Graceful late-Tang two-tier shallow flared eaves (缓坡出檐深远)
  const roofW = width * 1.56;
  const lowerH = Math.max(0.24, width * 0.16);
  const upperH = Math.max(0.42, width * 0.30);
  const rOuter = (roofW * Math.SQRT2) / 2;
  const rMid = rOuter * 0.68;

  const lowerGeo = new THREE.CylinderGeometry(rMid, rOuter, lowerH, 4, 1);
  lowerGeo.rotateY(Math.PI / 4);
  const lowerRoof = meshWithInk(lowerGeo, mats.roof, ink, 0.78, 22);
  lowerRoof.position.y = colH + lowerH / 2 + 0.04;
  lowerRoof.raycast = () => {};
  group.add(lowerRoof);

  const upperGeo = new THREE.CylinderGeometry(rOuter * 0.2, rMid * 1.03, upperH, 4, 1);
  upperGeo.rotateY(Math.PI / 4);
  const upperRoof = meshWithInk(upperGeo, mats.roof, ink, 0.78, 22);
  upperRoof.position.y = colH + lowerH + upperH / 2 + 0.02;
  upperRoof.raycast = () => {};
  group.add(upperRoof);

  // Subtle weathered diagonal rafters protruding when broken
  if (broken) {
    for (let i = -1; i <= 1; i++) {
      const rafter = meshWithInk(new THREE.BoxGeometry(0.055, 0.055, roofW * 0.42), mats.wood, ink, 0.65);
      rafter.position.set(i * 0.22, colH + lowerH + 0.04, halfD + 0.12);
      rafter.rotation.x = 0.28 + i * 0.04;
      rafter.raycast = () => {};
      group.add(rafter);
    }
  }

  // Dark walnut underside soffit board
  const soffit = meshWithInk(new THREE.BoxGeometry(roofW * 0.92, 0.07, roofW * 0.92), mats.wood, ink, 0.62);
  soffit.position.y = colH + 0.04;
  soffit.raycast = () => {};
  group.add(soffit);

  // Main ridge beam + modest Tang chiwen finials
  const roofTopY = colH + lowerH + upperH + 0.04;
  const ridgeLen = width * 0.66;
  const ridge = meshWithInk(new THREE.BoxGeometry(ridgeLen, 0.095, 0.11), mats.roof, ink, 0.78);
  ridge.position.y = roofTopY + 0.04;
  ridge.raycast = () => {};
  group.add(ridge);

  for (const sx of [-1, 1]) {
    const fin = meshWithInk(new THREE.BoxGeometry(0.11, 0.21, 0.1), mats.roof, ink, 0.74);
    fin.position.set(sx * (ridgeLen / 2 - 0.01), roofTopY + 0.13, 0);
    fin.rotation.z = sx * -0.22;
    fin.raycast = () => {};
    group.add(fin);
  }

  // Tiny warm amber hanging lantern under the front-right eave (focal contrast!)
  if (withLantern) {
    const lantern = buildHangingLantern(mats, animators);
    lantern.position.set(halfW + 0.16, colH - 0.02, halfD + 0.16);
    group.add(lantern);
  }

  return group;
}

/**
 * 5. Tiny flickering warm amber hanging lantern
 */
export function buildHangingLantern(mats, animators = [], scale = 1) {
  const group = new THREE.Group();
  group.scale.setScalar(scale);
  const ink = mats.palette.inkColor;

  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.24, 4), mats.iron);
  cord.position.y = -0.12;
  cord.raycast = () => {};
  group.add(cord);

  const cap = meshWithInk(new THREE.ConeGeometry(0.11, 0.06, 4), mats.wood, ink, 0.55);
  cap.rotation.y = Math.PI / 4;
  cap.position.y = -0.25;
  cap.raycast = () => {};
  group.add(cap);

  const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(mats.palette.lanternColor) });
  const core = meshWithInk(new THREE.BoxGeometry(0.1, 0.14, 0.1), coreMat, ink, 0.65);
  core.position.y = -0.35;
  core.raycast = () => {};
  group.add(core);

  const glowMat = new THREE.SpriteMaterial({
    map: mats.tex.glow,
    color: new THREE.Color(mats.palette.lanternColor),
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glow = new THREE.Sprite(glowMat);
  glow.position.y = -0.35;
  glow.scale.set(0.95, 0.95, 1);
  glow.raycast = () => {};
  group.add(glow);

  const phase = Math.random() * Math.PI * 2;
  animators.push((t) => {
    const flicker = 0.86 + Math.sin(t * 7.3 + phase) * 0.08 + Math.sin(t * 17.1 + phase * 1.9) * 0.06;
    glowMat.opacity = 0.58 * flicker;
    glow.scale.setScalar(0.9 * (0.94 + flicker * 0.08));
    group.rotation.z = Math.sin(t * 1.4 + phase) * 0.04;
  });

  return group;
}

/**
 * 6. Tang Stone Lantern (石灯笼, matching scene_courtyard.jpg)
 */
export function buildStoneLantern(mats, animators = []) {
  const group = new THREE.Group();
  const ink = mats.palette.inkColor;

  const base = meshWithInk(new THREE.CylinderGeometry(0.18, 0.22, 0.12, 6), mats.stoneSolid, ink, 0.55);
  base.position.y = 0.06;
  group.add(base);

  const post = meshWithInk(new THREE.CylinderGeometry(0.075, 0.095, 0.44, 6), mats.stoneSolid, ink, 0.55);
  post.position.y = 0.34;
  group.add(post);

  const tray = meshWithInk(new THREE.CylinderGeometry(0.19, 0.13, 0.08, 6), mats.stoneSolid, ink, 0.55);
  tray.position.y = 0.6;
  group.add(tray);

  const fire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.14, 6),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(mats.palette.lanternColor) })
  );
  fire.position.y = 0.71;
  group.add(fire);

  const roof = meshWithInk(new THREE.ConeGeometry(0.28, 0.18, 6), mats.stoneSolid, ink, 0.6);
  roof.position.y = 0.88;
  group.add(roof);

  const finial = meshWithInk(new THREE.OctahedronGeometry(0.055, 0), mats.stoneSolid, ink, 0.55);
  finial.position.y = 1.0;
  group.add(finial);

  const glowMat = new THREE.SpriteMaterial({
    map: mats.tex.glow,
    color: new THREE.Color(mats.palette.lanternColor),
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glow = new THREE.Sprite(glowMat);
  glow.position.y = 0.71;
  glow.scale.set(0.85, 0.85, 1);
  group.add(glow);

  const phase = Math.random() * Math.PI * 2;
  animators.push((t) => {
    const f = 0.88 + Math.sin(t * 6.1 + phase) * 0.08 + Math.cos(t * 14.3 + phase) * 0.04;
    glowMat.opacity = 0.52 * f;
  });

  group.traverse((o) => { o.raycast = () => {}; });
  return group;
}

/**
 * 7. Ancient Gnarled Cypress Tree (苍柏) or Bare Dead Tree with tiny perched crow silhouettes
 */
export function buildTree(mats, { dead = false, scale = 1, seed = 1 } = {}, animators = []) {
  const group = new THREE.Group();
  group.scale.setScalar(scale);
  const ink = mats.palette.inkColor;

  // Slightly crooked trunk segments
  const leanX = ((seed * 37) % 10 - 5) * 0.02;
  const leanZ = ((seed * 53) % 10 - 5) * 0.02;
  const t1 = meshWithInk(new THREE.CylinderGeometry(0.09, 0.14, 0.9, 6), mats.wood, ink, 0.6);
  t1.position.set(0, 0.45, 0);
  t1.rotation.set(leanZ, 0, leanX);
  group.add(t1);

  const t2 = meshWithInk(new THREE.CylinderGeometry(0.055, 0.09, 0.85, 6), mats.wood, ink, 0.6);
  t2.position.set(-leanX * 2.5, 1.22, leanZ * 2.5);
  t2.rotation.set(-leanZ * 1.4, 0, -leanX * 1.8);
  group.add(t2);

  // Side branches
  const b1 = meshWithInk(new THREE.CylinderGeometry(0.022, 0.048, 0.68, 5), mats.wood, ink, 0.55);
  b1.position.set(0.28, 1.05, 0.08);
  b1.rotation.z = -0.95;
  group.add(b1);

  const b2 = meshWithInk(new THREE.CylinderGeometry(0.018, 0.04, 0.62, 5), mats.wood, ink, 0.55);
  b2.position.set(-0.26, 1.32, -0.14);
  b2.rotation.z = 1.02;
  b2.rotation.x = -0.25;
  group.add(b2);

  if (!dead) {
    // Layered flat-ish ink-wash cypress foliage clouds (low-poly faceted silhouettes)
    const canopy = new THREE.Group();
    const puffs = [
      [0, 1.78, 0, 0.56, 0.28, 0.52],
      [0.44, 1.32, 0.14, 0.42, 0.22, 0.38],
      [-0.42, 1.56, -0.16, 0.44, 0.22, 0.40],
      [0.18, 2.08, -0.1, 0.38, 0.2, 0.34],
      [-0.18, 1.98, 0.22, 0.34, 0.18, 0.32],
    ];
    for (const [px, py, pz, sx, sy, sz] of puffs) {
      const g = new THREE.DodecahedronGeometry(1, 0);
      const m = meshWithInk(g, mats.foliage, ink, 0.5, 28);
      m.position.set(px, py, pz);
      m.scale.set(sx, sy, sz);
      canopy.add(m);
    }
    group.add(canopy);
    animators.push((t) => {
      canopy.rotation.z = Math.sin(t * 0.9 + seed) * 0.028;
      canopy.rotation.x = Math.cos(t * 0.7 + seed) * 0.018;
    });
  } else {
    // Expressive gnarled bare upper limbs + perched tiny dark crow silhouettes + waving crimson cloth
    const b3 = meshWithInk(new THREE.CylinderGeometry(0.012, 0.032, 0.78, 5), mats.wood, ink, 0.65);
    b3.position.set(0.18, 1.88, -0.12);
    b3.rotation.set(-0.32, 0, -0.62);
    group.add(b3);

    const b4 = meshWithInk(new THREE.CylinderGeometry(0.01, 0.026, 0.72, 5), mats.wood, ink, 0.65);
    b4.position.set(-0.32, 1.72, 0.14);
    b4.rotation.set(0.28, 0, 0.88);
    group.add(b4);

    const b5 = meshWithInk(new THREE.CylinderGeometry(0.008, 0.02, 0.54, 4), mats.wood, ink, 0.6);
    b5.position.set(0.56, 1.24, 0.14);
    b5.rotation.z = -1.25;
    group.add(b5);

    const crowMat = new THREE.MeshBasicMaterial({ color: 0x0d1014 });
    const crowPositions = [
      [0.44, 1.24, 0.12],
      [-0.38, 1.48, -0.18],
      [0.24, 2.16, -0.16],
    ];
    for (const [cx, cy, cz] of crowPositions) {
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.058, 6, 5), crowMat);
      body.scale.set(1.45, 0.9, 0.8);
      body.position.set(cx, cy, cz);
      group.add(body);
    }

    const cloth = meshWithInk(new THREE.BoxGeometry(0.068, 0.44, 0.015), mats.ribbon, ink, 0.5);
    cloth.position.set(-0.22, 1.15, -0.1);
    group.add(cloth);
    animators.push((t) => {
      cloth.rotation.z = 0.24 + Math.sin(t * 2.6 + seed) * 0.2;
    });
  }

  group.traverse((o) => { o.raycast = () => {}; });
  return group;
}

/**
 * 8. Sacred Seated Stone Buddha Statue with subtle glowing kintsugi cracks (镇世残尊 / 断头石佛)
 */
export function buildBuddhaStatue(mats, { headless = false, scale = 1.15 } = {}, animators = []) {
  const group = new THREE.Group();
  group.scale.setScalar(scale);
  const ink = mats.palette.inkColor;

  // Lotus pedestal
  const ped = meshWithInk(new THREE.CylinderGeometry(0.56, 0.66, 0.24, 8), mats.statue, ink, 0.6);
  ped.position.y = 0.12;
  group.add(ped);
  const ped2 = meshWithInk(new THREE.CylinderGeometry(0.62, 0.54, 0.18, 8), mats.statue, ink, 0.6);
  ped2.position.y = 0.33;
  group.add(ped2);

  // Crossed legs base
  const legs = meshWithInk(new THREE.CylinderGeometry(0.48, 0.54, 0.28, 10), mats.statue, ink, 0.6);
  legs.position.y = 0.55;
  legs.scale.set(1.12, 1, 0.82);
  group.add(legs);

  // Torso (draped calm silhouette)
  const torso = meshWithInk(new THREE.CylinderGeometry(0.28, 0.36, 0.72, 10), mats.statue, ink, 0.6);
  torso.position.y = 1.02;
  torso.scale.set(1.08, 1, 0.76);
  group.add(torso);

  // Shoulders
  const shoulders = meshWithInk(new THREE.SphereGeometry(0.32, 8, 6), mats.statue, ink, 0.55);
  shoulders.position.y = 1.3;
  shoulders.scale.set(1.22, 0.55, 0.78);
  group.add(shoulders);

  if (!headless) {
    const head = meshWithInk(new THREE.SphereGeometry(0.22, 10, 8), mats.statue, ink, 0.6);
    head.position.y = 1.66;
    head.scale.set(0.92, 1.12, 0.94);
    group.add(head);
    // Ushnisha topknot
    const knot = meshWithInk(new THREE.SphereGeometry(0.11, 8, 6), mats.statue, ink, 0.55);
    knot.position.y = 1.9;
    group.add(knot);
  } else {
    // Weathered jagged neck break
    const neck = meshWithInk(new THREE.CylinderGeometry(0.12, 0.15, 0.12, 7), mats.statue, ink, 0.65);
    neck.position.y = 1.48;
    neck.rotation.z = 0.22;
    group.add(neck);
  }

  // Delicate glowing kintsugi gold crack veins across the chest & lotus base
  const crackMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(mats.palette.goldAccent),
    transparent: true,
    opacity: 0.78,
  });
  const crackPts = [
    [
      new THREE.Vector3(-0.08, 1.32, 0.27),
      new THREE.Vector3(0.02, 1.12, 0.29),
      new THREE.Vector3(-0.05, 0.92, 0.3),
      new THREE.Vector3(0.08, 0.72, 0.32),
    ],
    [
      new THREE.Vector3(0.02, 1.12, 0.29),
      new THREE.Vector3(0.18, 1.0, 0.26),
    ],
  ];
  for (const pts of crackPts) {
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.016, 4, false), crackMat);
    group.add(tube);
  }

  // Subtle sacred aura behind the statue
  const haloMat = new THREE.SpriteMaterial({
    map: mats.tex.glow,
    color: new THREE.Color(mats.palette.goldAccent),
    transparent: true,
    opacity: headless ? 0.14 : 0.26,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.position.set(0, 1.45, -0.2);
  halo.scale.set(2.4, 2.4, 1);
  group.add(halo);

  animators.push((t) => {
    const p = 0.78 + Math.sin(t * 1.4) * 0.22;
    crackMat.opacity = 0.55 + p * 0.35;
    haloMat.opacity = (headless ? 0.11 : 0.2) * (0.85 + p * 0.22);
  });

  // Orient facing diagonally toward isometric camera (+X, +Z)
  group.rotation.y = Math.PI / 4;
  group.traverse((o) => { o.raycast = () => {}; });
  return group;
}

/**
 * 9. Incense Brazier / Ember Basin with rising sinusoidal smoke wisps
 */
export function buildBrazier(mats, animators = [], scale = 1) {
  const group = new THREE.Group();
  group.scale.setScalar(scale);
  const ink = mats.palette.inkColor;

  const bowl = meshWithInk(new THREE.CylinderGeometry(0.22, 0.14, 0.16, 8), mats.bronze, ink, 0.6);
  bowl.position.y = 0.18;
  group.add(bowl);

  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const leg = meshWithInk(new THREE.CylinderGeometry(0.028, 0.02, 0.14, 5), mats.bronze, ink, 0.55);
    leg.position.set(Math.cos(a) * 0.12, 0.07, Math.sin(a) * 0.12);
    group.add(leg);
  }

  const ember = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 7, 5),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(mats.palette.lanternColor) })
  );
  ember.scale.set(1.2, 0.55, 1.2);
  ember.position.y = 0.26;
  group.add(ember);

  const glowMat = new THREE.SpriteMaterial({
    map: mats.tex.glow,
    color: new THREE.Color(mats.palette.lanternColor),
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glow = new THREE.Sprite(glowMat);
  glow.position.y = 0.34;
  glow.scale.set(1.05, 1.05, 1);
  group.add(glow);

  // Subtle curling incense smoke puffs
  const puffs = [];
  for (let i = 0; i < 4; i++) {
    const sm = new THREE.SpriteMaterial({
      map: mats.tex.glow,
      color: 0xdad5c8,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(sm);
    group.add(sp);
    puffs.push({ sp, sm, offset: i / 4 });
  }

  const phase = Math.random() * Math.PI * 2;
  animators.push((t) => {
    glowMat.opacity = 0.55 + Math.sin(t * 8.4 + phase) * 0.14 + Math.cos(t * 19.2 + phase) * 0.06;
    for (const p of puffs) {
      const u = (t * 0.22 + p.offset) % 1;
      p.sp.position.set(Math.sin(t * 1.3 + p.offset * 8) * (0.04 + u * 0.14), 0.34 + u * 1.15, Math.cos(t * 1.1 + p.offset * 6) * 0.06);
      const s = 0.18 + u * 0.42;
      p.sp.scale.set(s, s * 1.2, 1);
      p.sm.opacity = Math.sin(u * Math.PI) * 0.14;
    }
  });

  group.traverse((o) => { o.raycast = () => {}; });
  return group;
}

/**
 * 10. Tang Stone Memorial Archway / Paifang (牌坊 / 残门)
 */
export function buildStoneArch(mats, axis = 'x') {
  const group = new THREE.Group();
  const ink = mats.palette.inkColor;
  const pH = 1.65;

  for (const s of [-0.42, 0.42]) {
    const pil = meshWithInk(new THREE.BoxGeometry(0.14, pH, 0.18), mats.stoneSolid, ink, 0.6);
    pil.position.set(0, pH / 2, s);
    group.add(pil);
  }
  const lintel = meshWithInk(new THREE.BoxGeometry(0.24, 0.22, 1.24), mats.carved, ink, 0.6);
  lintel.position.set(0, pH + 0.08, 0);
  group.add(lintel);

  const cap = meshWithInk(new THREE.BoxGeometry(0.42, 0.12, 1.48), mats.roof, ink, 0.62);
  cap.position.set(0, pH + 0.25, 0);
  group.add(cap);

  if (axis === 'z') group.rotation.y = Math.PI / 2;
  group.traverse((o) => { o.raycast = () => {}; });
  return group;
}

/**
 * 11. Cracked Stone Stele (残碑) / Upright Broken Sword (断唐剑 / 卷刃朴刀) / Chained Pillar (铁链石柱)
 */
export function buildStele(mats, tilt = 0.05) {
  const group = new THREE.Group();
  const ink = mats.palette.inkColor;
  const base = meshWithInk(new THREE.BoxGeometry(0.46, 0.12, 0.28), mats.stoneSolid, ink, 0.55);
  base.position.y = 0.06;
  group.add(base);
  const slab = meshWithInk(new THREE.BoxGeometry(0.36, 0.88, 0.12), mats.carved, ink, 0.6);
  slab.position.y = 0.54;
  slab.rotation.z = tilt;
  group.add(slab);
  group.rotation.y = Math.PI / 4;
  group.traverse((o) => { o.raycast = () => {}; });
  return group;
}

export function buildUprightSword(mats, withRibbon = true, animators = []) {
  const group = new THREE.Group();
  const ink = mats.palette.inkColor;
  const blade = meshWithInk(new THREE.BoxGeometry(0.065, 0.72, 0.02), mats.iron, ink, 0.65);
  blade.position.y = 0.36;
  group.add(blade);
  const guard = meshWithInk(new THREE.BoxGeometry(0.22, 0.045, 0.06), mats.gold, ink, 0.6);
  guard.position.y = 0.74;
  group.add(guard);
  const hilt = meshWithInk(new THREE.CylinderGeometry(0.024, 0.022, 0.22, 6), mats.wood, ink, 0.55);
  hilt.position.y = 0.87;
  group.add(hilt);
  if (withRibbon) {
    const rib = meshWithInk(new THREE.BoxGeometry(0.045, 0.28, 0.012), mats.ribbon, ink, 0.45);
    rib.position.set(0.08, 0.82, 0);
    group.add(rib);
    animators.push((t) => {
      rib.rotation.z = 0.38 + Math.sin(t * 3.1) * 0.22;
    });
  }
  group.rotation.z = -0.14;
  group.rotation.y = Math.PI / 4;
  group.traverse((o) => { o.raycast = () => {}; });
  return group;
}

export function buildChainedPillar(mats, height = 2.1) {
  const group = new THREE.Group();
  const ink = mats.palette.inkColor;
  const col = meshWithInk(new THREE.CylinderGeometry(0.18, 0.21, height, 8), mats.stoneSolid, ink, 0.6);
  col.position.y = height / 2;
  group.add(col);
  // Iron chain rings wrapped diagonally
  for (let i = 0; i < 6; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.024, 5, 10), mats.iron);
    ring.position.y = 0.38 + i * 0.26;
    ring.rotation.set(Math.PI / 2 + 0.28 * (i % 2 === 0 ? 1 : -1), 0, 0.2);
    group.add(ring);
  }
  group.traverse((o) => { o.raycast = () => {}; });
  return group;
}

/**
 * 12. Pressure Switch Plate (镇心石印) — glows with antique kintsugi gold when pressed
 */
export function buildSwitchPlate(mats) {
  const group = new THREE.Group();
  const ink = mats.palette.inkColor;

  const plateMat = createInkMaterial({
    top: '#8c7a52',
    left: '#5c5036',
    right: '#352e1f',
    emissive: '#1e1608',
    fogColor: mats.palette.fogBottom,
  });

  const plate = meshWithInk(new THREE.BoxGeometry(0.56, 0.09, 0.56), plateMat, ink, 0.65);
  plate.rotation.y = Math.PI / 4;
  plate.position.y = 0.545;
  plate.raycast = () => {};
  group.add(plate);

  const gemMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#c7ac72') });
  const gem = meshWithInk(new THREE.OctahedronGeometry(0.11, 0), gemMat, ink, 0.6);
  gem.scale.set(1, 0.55, 1);
  gem.position.y = 0.61;
  gem.raycast = () => {};
  group.add(gem);

  const glowMat = new THREE.SpriteMaterial({
    map: mats.tex.glow,
    color: new THREE.Color('#f6e4b6'),
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glow = new THREE.Sprite(glowMat);
  glow.position.y = 0.68;
  glow.scale.set(1.1, 1.1, 1);
  glow.raycast = () => {};
  group.add(glow);

  return {
    group,
    setActivated(active) {
      plate.position.y = active ? 0.51 : 0.545;
      gem.position.y = active ? 0.57 : 0.61;
      plateMat.uniforms.uColorTop.value.set(active ? '#f3e4be' : '#8c7a52');
      plateMat.uniforms.uEmissive.value.set(active ? '#7a6028' : '#1e1608');
      gemMat.color.set(active ? '#fff6dc' : '#c7ac72');
      glowMat.opacity = active ? 0.85 : 0.22;
      glow.scale.setScalar(active ? 1.55 : 1.1);
    },
  };
}

/**
 * 13. Sacred Lotus Goal Altar (问心莲台)
 */
export function buildGoalAltar(mats, animators = []) {
  const group = new THREE.Group();
  const ink = mats.palette.inkColor;

  // Flat inlaid stone diamond ring on top face
  const ring = meshWithInk(new THREE.BoxGeometry(0.76, 0.05, 0.76), mats.gold, ink, 0.6);
  ring.rotation.y = Math.PI / 4;
  ring.position.y = 0.525;
  group.add(ring);

  // Inner dark jade recess
  const inner = meshWithInk(new THREE.BoxGeometry(0.56, 0.06, 0.56), mats.bronze, ink, 0.6);
  inner.rotation.y = Math.PI / 4;
  inner.position.y = 0.53;
  group.add(inner);

  // 8 subtle curved lotus petals around perimeter
  const petalGeo = new THREE.ConeGeometry(0.11, 0.24, 4);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const petal = meshWithInk(petalGeo, mats.gold, ink, 0.5);
    petal.position.set(Math.cos(a) * 0.42, 0.58, Math.sin(a) * 0.42);
    petal.rotation.z = -Math.cos(a) * 0.65;
    petal.rotation.x = Math.sin(a) * 0.65;
    group.add(petal);
  }

  // Hovering 45° golden diamond relic (baoxiang emblem)
  const relicGroup = new THREE.Group();
  relicGroup.position.y = 1.65;
  const relicMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#fbf0d2') });
  const relic = meshWithInk(new THREE.OctahedronGeometry(0.18, 0), relicMat, ink, 0.65);
  relic.scale.set(0.85, 1.35, 0.85);
  relicGroup.add(relic);

  const haloRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.015, 6, 4),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(mats.palette.goldAccent) })
  );
  relicGroup.add(haloRing);
  group.add(relicGroup);

  // Soft feathered vertical volumetric light ribbon (smooth Gaussian fade laterally & vertically — zero hard cylinder edge!)
  const beamMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(mats.palette.goldAccent) },
      uOpacity: { value: 0.24 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        float edge = abs(dot(normalize(vNormalV), normalize(vViewDir)));
        float radial = pow(edge, 2.4);
        float vert = smoothstep(0.0, 0.16, vUv.y) * pow(max(0.0, 1.0 - vUv.y), 1.85);
        float a = radial * vert * uOpacity;
        gl_FragColor = vec4(uColor, a);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.48, 3.6, 18, 1, true), beamMat);
  beam.position.y = 2.25;
  group.add(beam);

  const glowMat = new THREE.SpriteMaterial({
    map: mats.tex.glow,
    color: new THREE.Color('#fff1cc'),
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glow = new THREE.Sprite(glowMat);
  glow.position.y = 1.65;
  glow.scale.set(1.6, 1.6, 1);
  group.add(glow);

  let bloomBoost = 0;
  let completed = false;

  animators.push((t, dt) => {
    if (completed) {
      bloomBoost = Math.min(1, bloomBoost + dt * 1.4);
    }
    relicGroup.rotation.y = t * (0.9 + bloomBoost * 2.2);
    haloRing.rotation.z = -t * 0.6;
    relicGroup.position.y = 1.65 + Math.sin(t * 2.1) * 0.1 + bloomBoost * 1.1;
    relicGroup.scale.setScalar(1 + bloomBoost * 0.5);
    beamMat.uniforms.uOpacity.value = 0.24 + Math.sin(t * 1.8) * 0.06 + bloomBoost * 0.52;
    beam.scale.x = beam.scale.z = 1 + bloomBoost * 1.1;
    beam.scale.y = 1 + bloomBoost * 0.55;
    glowMat.opacity = 0.5 + Math.sin(t * 2.1) * 0.1 + bloomBoost * 0.4;
    glow.scale.setScalar(1.55 + bloomBoost * 2.2);
    glow.position.y = relicGroup.position.y;
  });

  group.traverse((o) => { o.raycast = () => {}; });
  return {
    group,
    triggerBloom() {
      completed = true;
    },
  };
}

/**
 * 14. Interactive Rotary Wheel Handle (青铜转枢)
 * Styled like an oxidized late-Tang bronze astrolabe wheel with bright antique-gold turning pegs.
 */
export function buildWheelHandle(mats, axis = 'y', mechId, animators = []) {
  const group = new THREE.Group();
  const ink = mats.palette.inkColor;

  const bronzeMat = mats.bronze.clone();
  const goldMat = mats.gold.clone();

  // Orient wheel plane perpendicular to `axis` (local wheel lies in XZ plane around +Y)
  const wheel = new THREE.Group();
  if (axis === 'x') wheel.rotation.z = -Math.PI / 2;
  if (axis === 'z') wheel.rotation.x = Math.PI / 2;
  group.add(wheel);

  // Outer carved bronze rim (bold radius 0.62 so it clearly protrudes around 1x1 stone pivot!)
  const rimR = axis === 'y' ? 0.62 : 0.48;
  const rim = meshWithInk(new THREE.TorusGeometry(rimR, 0.068, 8, 18), bronzeMat, ink, 0.65, 28);
  rim.rotation.x = Math.PI / 2;
  wheel.add(rim);

  // Center axle shaft extending cleanly up into the underside of the rotating stone pivot (zero gap!)
  const hub = meshWithInk(new THREE.CylinderGeometry(0.18, 0.2, 0.3, 8), bronzeMat, ink, 0.65);
  wheel.add(hub);
  if (axis === 'y') {
    const neck = meshWithInk(new THREE.CylinderGeometry(0.16, 0.16, 1.05, 8), mats.wood, ink, 0.6);
    neck.position.y = 0.48;
    wheel.add(neck);
  }
  const centerGem = meshWithInk(new THREE.OctahedronGeometry(0.12, 0), goldMat, ink, 0.65);
  centerGem.position.y = 0.2;
  wheel.add(centerGem);

  // 4 spokes + prominent antique-gold gripping pegs (classic Monument Valley wheel affordance!)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    if (i < 2) {
      const spoke = meshWithInk(new THREE.BoxGeometry(rimR * 2.15, 0.065, 0.09), bronzeMat, ink, 0.6);
      spoke.rotation.y = a;
      wheel.add(spoke);
    }

    // Radially protruding capstan peg (super legible in isometric view!)
    const pegR = rimR + 0.14;
    const peg = meshWithInk(new THREE.CylinderGeometry(0.062, 0.068, 0.34, 8), goldMat, ink, 0.65);
    peg.position.set(Math.cos(a) * pegR, 0.04, Math.sin(a) * pegR);
    peg.rotation.z = Math.PI / 2;
    peg.rotation.y = -a;
    wheel.add(peg);

    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.082, 8, 6),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff4d4') })
    );
    tip.position.set(Math.cos(a) * (pegR + 0.18), 0.04, Math.sin(a) * (pegR + 0.18));
    wheel.add(tip);
  }

  // Soft pulsing golden aura so the player immediately spots interactive handles
  const haloMat = new THREE.SpriteMaterial({
    map: mats.tex.glow,
    color: new THREE.Color('#f3e4be'),
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.set(1.85, 1.85, 1);
  group.add(halo);

  // Generous invisible hit sphere for effortless mouse/touch dragging
  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.92, 10, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.userData = { mechId, isHandle: true };
  group.add(hitMesh);

  let hoverAmt = 0;
  let targetHover = 0;
  let locked = false;
  const phase = Math.random() * Math.PI * 2;
  animators.push((t, dt) => {
    hoverAmt += (targetHover - hoverAmt) * Math.min(1, dt * 12);
    if (locked) {
      haloMat.opacity = 0.04 + hoverAmt * 0.1;
      halo.scale.setScalar(1.3);
      bronzeMat.uniforms.uTint.value.set('#62656a');
      goldMat.uniforms.uTint.value.set('#5c5952');
      goldMat.uniforms.uEmissive.value.set('#000000');
      bronzeMat.uniforms.uHighlight.value = hoverAmt * 0.12;
      goldMat.uniforms.uHighlight.value = hoverAmt * 0.14;
    } else {
      const pulse = 0.28 + Math.sin(t * 2.5 + phase) * 0.1;
      haloMat.opacity = pulse + hoverAmt * 0.42;
      halo.scale.setScalar(1.8 + hoverAmt * 0.45);
      bronzeMat.uniforms.uTint.value.set('#ffffff');
      goldMat.uniforms.uTint.value.set('#ffffff');
      goldMat.uniforms.uEmissive.value.set('#382a12');
      bronzeMat.uniforms.uHighlight.value = hoverAmt * 0.3;
      goldMat.uniforms.uHighlight.value = hoverAmt * 0.5;
    }
  });

  return {
    group,
    hitMesh,
    setHover(v) {
      targetHover = v;
    },
    setLocked(v) {
      locked = Boolean(v);
    },
    dispose() {
      bronzeMat.dispose();
      goldMat.dispose();
    },
  };
}

/**
 * 15. Interactive Slider Drag Studs (鎏金滑栓) attached to a sliding block's camera-facing faces (+X & +Z)
 */
export function buildSliderStuds(mats, axis = 'y', mechId, animators = []) {
  const group = new THREE.Group();
  const ink = mats.palette.inkColor;
  const goldMat = mats.gold.clone();
  const bronzeMat = mats.bronze.clone();

  const addFaceStuds = (face) => {
    const panel = new THREE.Group();
    if (face === '+x') {
      panel.position.x = 0.51;
      panel.rotation.y = Math.PI / 2;
    } else if (face === '+z') {
      panel.position.z = 0.51;
    }
    // Recessed bronze plaque
    const plate = meshWithInk(new THREE.BoxGeometry(0.72, 0.72, 0.04), bronzeMat, ink, 0.6);
    panel.add(plate);

    // 3 aligned bright antique-gold diamond pins pointing along slide direction
    const offsets = [-0.2, 0, 0.2];
    for (const off of offsets) {
      const stud = meshWithInk(new THREE.CylinderGeometry(0.068, 0.075, 0.14, 6), goldMat, ink, 0.65);
      stud.rotation.x = Math.PI / 2;
      stud.position.z = 0.06;
      if (axis === 'y') {
        stud.position.y = off;
      } else {
        stud.position.x = off;
      }
      panel.add(stud);

      const cap = new THREE.Mesh(
        new THREE.CircleGeometry(0.052, 6),
        new THREE.MeshBasicMaterial({ color: new THREE.Color('#fbf0d2') })
      );
      cap.position.set(stud.position.x, stud.position.y, 0.135);
      panel.add(cap);
    }
    group.add(panel);
  };

  addFaceStuds('+x');
  addFaceStuds('+z');

  // Soft pulsing glow on the studs
  const haloMat = new THREE.SpriteMaterial({
    map: mats.tex.glow,
    color: new THREE.Color('#f3e4be'),
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.position.set(0.45, 0.0, 0.45);
  halo.scale.set(1.5, 1.5, 1);
  group.add(halo);

  // Invisible hit box slightly protruding around the side studs (leaves top face clickable to walk!)
  const hitMeshX = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 1.08, 1.08),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMeshX.position.set(0.62, -0.05, 0);
  hitMeshX.userData = { mechId, isHandle: true };
  group.add(hitMeshX);

  const hitMeshZ = new THREE.Mesh(
    new THREE.BoxGeometry(1.08, 1.08, 0.42),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMeshZ.position.set(0, -0.05, 0.62);
  hitMeshZ.userData = { mechId, isHandle: true };
  group.add(hitMeshZ);

  let hoverAmt = 0;
  let targetHover = 0;
  let locked = false;
  const phase = Math.random() * Math.PI * 2;
  animators.push((t, dt) => {
    hoverAmt += (targetHover - hoverAmt) * Math.min(1, dt * 12);
    if (locked) {
      haloMat.opacity = 0.03 + hoverAmt * 0.08;
      halo.scale.setScalar(1.15);
      bronzeMat.uniforms.uTint.value.set('#5e6166');
      goldMat.uniforms.uTint.value.set('#58544c');
      goldMat.uniforms.uEmissive.value.set('#000000');
      bronzeMat.uniforms.uHighlight.value = hoverAmt * 0.1;
      goldMat.uniforms.uHighlight.value = hoverAmt * 0.12;
    } else {
      haloMat.opacity = 0.22 + Math.sin(t * 2.4 + phase) * 0.08 + hoverAmt * 0.4;
      halo.scale.setScalar(1.48 + hoverAmt * 0.42);
      bronzeMat.uniforms.uTint.value.set('#ffffff');
      goldMat.uniforms.uTint.value.set('#ffffff');
      goldMat.uniforms.uEmissive.value.set('#382a12');
      bronzeMat.uniforms.uHighlight.value = hoverAmt * 0.3;
      goldMat.uniforms.uHighlight.value = hoverAmt * 0.52;
    }
  });

  return {
    group,
    hitMeshes: [hitMeshX, hitMeshZ],
    setHover(v) {
      targetHover = v;
    },
    setLocked(v) {
      locked = Boolean(v);
    },
    dispose() {
      goldMat.dispose();
      bronzeMat.dispose();
    },
  };
}

/**
 * 16. Subtle carved guide rail groove behind/along a slider's travel path
 */
export function buildSliderRail(mats, fromPos, toPos) {
  const group = new THREE.Group();
  const a = new THREE.Vector3(...fromPos);
  const b = new THREE.Vector3(...toPos);
  const dir = new THREE.Vector3().subVectors(b, a);
  const isVertical = Math.abs(dir.y) >= Math.abs(dir.x) && Math.abs(dir.y) >= Math.abs(dir.z);
  const len = dir.length() + (isVertical ? 0.6 : 0.9);
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);

  // Offset rail so it NEVER pokes through the walkable top tile!
  const railOffset = isVertical
    ? new THREE.Vector3(-0.48, -0.35, -0.48) // neat rear-corner guide post behind the lift
    : new THREE.Vector3(0, -0.58, 0);        // clean recessed stone/wood beam underneath horizontal ferry

  mid.add(railOffset);
  const railGeo = new THREE.BoxGeometry(isVertical ? 0.14 : 0.18, len, isVertical ? 0.14 : 0.18);
  const rail = meshWithInk(railGeo, mats.wood, mats.palette.inkColor, 0.65);
  rail.position.copy(mid);
  if (Math.abs(dir.x) > 0.5) rail.rotation.z = Math.PI / 2;
  if (Math.abs(dir.z) > 0.5) rail.rotation.x = Math.PI / 2;
  group.add(rail);

  // Subtle brass tick notches at each integer stop
  const steps = Math.round(dir.length());
  const stepVec = dir.clone().normalize();
  for (let i = 0; i <= steps; i++) {
    const p = a.clone().addScaledVector(stepVec, i).add(railOffset);
    const tick = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.08, 0.24),
      mats.gold
    );
    tick.position.copy(p);
    group.add(tick);
  }

  group.traverse((o) => { o.raycast = () => {}; });
  return group;
}
