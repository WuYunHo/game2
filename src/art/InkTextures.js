/**
 * 程序化细墨淡彩纹理生成器（Cold-press paper + Sumi ink linework + Matte watercolor）
 * 生成低饱和哑光手绘质感，避免 3D 塑料/光滑反光，还原《残唐烬》画风。
 */
import * as THREE from 'three';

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

function makeCanvas(size = 256) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return [c, c.getContext('2d')];
}

function finalizeTexture(canvas, repeat = false) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Add subtle watercolor blotches & cold-press paper grain */
function paintWatercolorBase(ctx, size, rand, baseHex = '#d8d8d4', variance = 22) {
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Soft watercolor wash mottling
  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = size * (0.1 + rand() * 0.28);
    const delta = (rand() - 0.5) * variance * 2;
    const v = Math.max(0, Math.min(255, Math.round(205 + delta)));
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${v}, ${v - 2}, ${v - 4}, ${0.08 + rand() * 0.1})`);
    g.addColorStop(1, `rgba(${v}, ${v}, ${v}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine cold-press speckles
  for (let i = 0; i < size * 7; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const dark = rand() < 0.55;
    ctx.fillStyle = dark
      ? `rgba(28, 30, 28, ${0.02 + rand() * 0.045})`
      : `rgba(250, 246, 238, ${0.02 + rand() * 0.04})`;
    ctx.fillRect(x, y, 1 + rand() * 1.4, 1 + rand() * 1.4);
  }
}

/** Paint delicate hand-drawn sumi ink line */
function inkLine(ctx, x1, y1, x2, y2, rand, alpha = 0.42, width = 1.2) {
  const steps = Math.max(3, Math.hypot(x2 - x1, y2 - y1) / 18);
  ctx.save();
  ctx.strokeStyle = `rgba(22, 24, 24, ${alpha})`;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const jitter = i === steps ? 0 : (rand() - 0.5) * 1.6;
    const nx = x1 + (x2 - x1) * t + jitter;
    const ny = y1 + (y2 - y1) * t + jitter;
    ctx.lineTo(nx, ny);
  }
  ctx.stroke();
  ctx.restore();
}

/** Paint a subtle watercolor moss tuft (greenish tint encoded so multiply blends gracefully) */
function paintMossSpot(ctx, x, y, r, rand, alpha = 0.36) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(116, 138, 96, ${alpha})`);
  g.addColorStop(0.65, `rgba(128, 148, 108, ${alpha * 0.55})`);
  g.addColorStop(1, 'rgba(130, 148, 110, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * 1. Walkable weathered flagstone top face (2×2 flagstones, subtle moss in cracks, crisp inner bevel)
 */
function buildFlagstoneTop(variant = 0) {
  const size = 256;
  const rand = mulberry32(101 + variant * 37);
  const [c, ctx] = makeCanvas(size);
  paintWatercolorBase(ctx, size, rand, '#e0dfd8', 18);

  // Outer slight rim highlight (gives crisp architectural tile readability)
  ctx.strokeStyle = 'rgba(255, 250, 238, 0.26)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, size - 8, size - 8);

  // Subtle recessed inner frame
  ctx.strokeStyle = 'rgba(40, 42, 38, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, size - 20, size - 20);

  // 2x2 or offset flagstone joint seams
  const midX = size * (0.48 + (rand() - 0.5) * 0.08);
  const midY = size * (0.50 + (rand() - 0.5) * 0.08);
  inkLine(ctx, 8, midY, size - 8, midY, rand, 0.28, 1.4);
  inkLine(ctx, midX, 8, midX, midY, rand, 0.25, 1.3);
  const midX2 = size * (0.52 + (rand() - 0.5) * 0.14);
  inkLine(ctx, midX2, midY, midX2, size - 8, rand, 0.25, 1.3);

  // Delicate secondary crack
  if (variant % 2 === 0) {
    inkLine(ctx, midX, midY, midX + 34, midY - 26, rand, 0.2, 0.9);
    inkLine(ctx, midX + 34, midY - 26, midX + 52, midY - 18, rand, 0.15, 0.7);
  } else {
    inkLine(ctx, 22, midY + 4, 48, midY + 28, rand, 0.2, 0.9);
  }

  // Moss wisps clinging near edges & joints
  for (let i = 0; i < 4; i++) {
    const corner = rand() < 0.5;
    const mx = corner ? (rand() < 0.5 ? 14 : size - 14) : midX + (rand() - 0.5) * 30;
    const my = corner ? (rand() < 0.5 ? 14 : size - 14) : midY + (rand() - 0.5) * 30;
    paintMossSpot(ctx, mx, my, 12 + rand() * 18, rand, 0.28);
  }

  // Subtle weathered outer edge ink
  ctx.strokeStyle = 'rgba(20, 22, 22, 0.26)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);

  return finalizeTexture(c, false);
}

/**
 * 2. Stacked mossy stone masonry side face (iconic cross-section from the art guide!)
 */
function buildMasonrySide(variant = 0) {
  const size = 256;
  const rand = mulberry32(307 + variant * 53);
  const [c, ctx] = makeCanvas(size);
  paintWatercolorBase(ctx, size, rand, '#d6d5ce', 20);

  // Horizontal masonry courses (3 or 4 rows)
  const rows = [0, 56, 124, 192, 256];
  for (let r = 0; r < rows.length - 1; r++) {
    const y0 = rows[r];
    const y1 = rows[r + 1];
    // Slight tone variance per stone block
    const splits = r % 2 === 0 ? [0, 92, 184, 256] : [0, 58, 150, 224, 256];
    for (let s = 0; s < splits.length - 1; s++) {
      const x0 = splits[s];
      const x1 = splits[s + 1];
      const shade = Math.round(198 + (rand() - 0.5) * 34);
      ctx.fillStyle = `rgba(${shade}, ${shade - 2}, ${shade - 4}, 0.26)`;
      ctx.fillRect(x0 + 1, y0 + 1, x1 - x0 - 2, y1 - y0 - 2);

      // Vertical mortar joint
      if (s > 0) {
        inkLine(ctx, x0, y0, x0, y1, rand, 0.34, 1.3);
      }
      // Subtle top edge highlight on each stone
      ctx.fillStyle = 'rgba(255, 250, 240, 0.14)';
      ctx.fillRect(x0 + 2, y0 + 2, x1 - x0 - 4, 3);
    }
    if (r > 0) {
      inkLine(ctx, 0, y0, size, y0, rand, 0.38, 1.5);
    }
  }

  // Slight hanging moss lip under the top coping slab
  const lipGrad = ctx.createLinearGradient(0, 0, 0, 28);
  lipGrad.addColorStop(0, 'rgba(32, 36, 30, 0.28)');
  lipGrad.addColorStop(1, 'rgba(32, 36, 30, 0)');
  ctx.fillStyle = lipGrad;
  ctx.fillRect(0, 0, size, 28);

  // Carved subtle top coping line
  inkLine(ctx, 0, 22, size, 22, rand, 0.36, 1.6);

  for (let i = 0; i < 6; i++) {
    paintMossSpot(ctx, rand() * size, 6 + rand() * 34, 10 + rand() * 18, rand, 0.38);
  }

  // Bottom ambient occlusion darkening
  const botGrad = ctx.createLinearGradient(0, size - 52, 0, size);
  botGrad.addColorStop(0, 'rgba(18, 20, 22, 0)');
  botGrad.addColorStop(1, 'rgba(18, 20, 22, 0.22)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, size - 52, size, 52);

  return finalizeTexture(c, true);
}

/**
 * 3. Peeling dull lime-plaster wall revealing old grey bricks (晚唐斑驳泥墙)
 */
function buildPlasterSide() {
  const size = 256;
  const rand = mulberry32(509);
  const [c, ctx] = makeCanvas(size);
  paintWatercolorBase(ctx, size, rand, '#e4e0d5', 16);

  // Exposed grey brick patches
  const patches = [
    { x: 42, y: 158, w: 68, h: 46 },
    { x: 162, y: 66, w: 54, h: 38 },
  ];
  for (const p of patches) {
    ctx.save();
    ctx.fillStyle = 'rgba(128, 126, 120, 0.42)';
    ctx.beginPath();
    ctx.ellipse(p.x + p.w / 2, p.y + p.h / 2, p.w / 2, p.h / 2, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.clip();
    for (let y = p.y; y < p.y + p.h; y += 11) {
      inkLine(ctx, p.x, y, p.x + p.w, y, rand, 0.38, 1.0);
      const off = ((y / 11) | 0) % 2 ? 12 : 0;
      for (let x = p.x + off; x < p.x + p.w; x += 24) {
        inkLine(ctx, x, y, x, y + 11, rand, 0.32, 0.9);
      }
    }
    ctx.restore();
    // Peeling edge ink
    ctx.strokeStyle = 'rgba(30, 28, 26, 0.32)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(p.x + p.w / 2, p.y + p.h / 2, p.w / 2, p.h / 2, 0.1, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Hairline wall cracks
  inkLine(ctx, 118, 28, 134, 96, rand, 0.24, 0.9);
  inkLine(ctx, 134, 96, 124, 148, rand, 0.2, 0.8);

  // Lower damp stain & moss
  const damp = ctx.createLinearGradient(0, size - 78, 0, size);
  damp.addColorStop(0, 'rgba(62, 68, 56, 0)');
  damp.addColorStop(1, 'rgba(42, 46, 38, 0.28)');
  ctx.fillStyle = damp;
  ctx.fillRect(0, size - 78, size, 78);

  return finalizeTexture(c, true);
}

/**
 * 4. Carved Tang relief plinth (for goal altars & grand monumental bases, like scene_altar.jpg)
 */
function buildCarvedRelief() {
  const size = 256;
  const rand = mulberry32(719);
  const [c, ctx] = makeCanvas(size);
  paintWatercolorBase(ctx, size, rand, '#d9d7ce', 14);

  // Double recessed rectangular frame
  ctx.strokeStyle = 'rgba(26, 26, 24, 0.42)';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 26, size - 36, size - 52);
  ctx.strokeStyle = 'rgba(255, 248, 232, 0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(23, 31, size - 46, size - 62);

  // Subtle Tang lotus diamond medallion in center
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.strokeStyle = 'rgba(24, 24, 22, 0.38)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -52);
  ctx.lineTo(52, 0);
  ctx.lineTo(0, 52);
  ctx.lineTo(-52, 0);
  ctx.closePath();
  ctx.stroke();

  // Four stylized lotus petals
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.quadraticCurveTo(22, -32, 0, -48);
    ctx.quadraticCurveTo(-22, -32, 0, -14);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(44, 42, 34, 0.22)';
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Corner L-scrolls
  const corners = [
    [32, 40, 1, 1],
    [size - 32, 40, -1, 1],
    [32, size - 40, 1, -1],
    [size - 32, size - 40, -1, -1],
  ];
  ctx.strokeStyle = 'rgba(28, 28, 26, 0.35)';
  ctx.lineWidth = 2;
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + sy * 24);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + sx * 24, cy);
    ctx.stroke();
  }

  return finalizeTexture(c, false);
}

/**
 * 5. Movable mechanism stone (subtle engraved diamond + antique-bronze inlay border so players know it moves!)
 */
function buildMechanismTop() {
  const size = 256;
  const rand = mulberry32(821);
  const [c, ctx] = makeCanvas(size);
  paintWatercolorBase(ctx, size, rand, '#e4dfd2', 14);

  // Subtle brass-inlaid double border
  ctx.strokeStyle = 'rgba(204, 174, 112, 0.48)';
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, size - 28, size - 28);
  ctx.strokeStyle = 'rgba(30, 28, 24, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(20, 20, size - 40, size - 40);

  // Small center 45° diamond motif
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = 'rgba(196, 166, 106, 0.42)';
  ctx.lineWidth = 2.2;
  ctx.strokeRect(-14, -14, 28, 28);
  ctx.restore();

  return finalizeTexture(c, false);
}

/**
 * 6. Weathered dark walnut timber grain
 */
function buildWoodTexture() {
  const size = 256;
  const rand = mulberry32(941);
  const [c, ctx] = makeCanvas(size);
  paintWatercolorBase(ctx, size, rand, '#cfc5b8', 18);

  for (let i = 0; i < 38; i++) {
    const x = rand() * size;
    inkLine(ctx, x, 0, x + (rand() - 0.5) * 8, size, rand, 0.16 + rand() * 0.2, 0.9 + rand() * 1.1);
  }
  return finalizeTexture(c, true);
}

/**
 * 7. Late-Tang ribbed grey-blue clay roof tiles (青灰筒瓦)
 */
function buildRoofTileTexture() {
  const size = 256;
  const rand = mulberry32(1103);
  const [c, ctx] = makeCanvas(size);
  paintWatercolorBase(ctx, size, rand, '#c9d1d4', 14);

  const colW = 21.33;
  for (let x = 0; x < size + colW; x += colW) {
    const g = ctx.createLinearGradient(x, 0, x + colW, 0);
    g.addColorStop(0, 'rgba(20, 26, 30, 0.36)');
    g.addColorStop(0.35, 'rgba(235, 242, 244, 0.18)');
    g.addColorStop(0.75, 'rgba(30, 38, 44, 0.12)');
    g.addColorStop(1, 'rgba(16, 20, 24, 0.38)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, colW, size);
    inkLine(ctx, x, 0, x, size, rand, 0.34, 1.0);
  }
  // Horizontal overlapping tile courses
  for (let y = 18; y < size; y += 22) {
    inkLine(ctx, 0, y, size, y, rand, 0.28, 1.0);
  }
  // Sparse moss on weathered tiles
  for (let i = 0; i < 7; i++) {
    paintMossSpot(ctx, rand() * size, rand() * size, 12 + rand() * 20, rand, 0.32);
  }
  return finalizeTexture(c, true);
}

/**
 * 8. Pressure switch lotus-diamond inlay texture
 */
function buildSwitchTop() {
  const size = 256;
  const rand = mulberry32(1297);
  const [c, ctx] = makeCanvas(size);
  paintWatercolorBase(ctx, size, rand, '#dcd8cc', 12);

  ctx.save();
  ctx.translate(size / 2, size / 2);
  // Concentric antique rings & rotated diamond
  ctx.strokeStyle = 'rgba(26, 26, 24, 0.45)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 82, 0, Math.PI * 2);
  ctx.stroke();

  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = 'rgba(182, 154, 96, 0.32)';
  ctx.fillRect(-52, -52, 104, 104);
  ctx.strokeStyle = 'rgba(32, 28, 22, 0.5)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-52, -52, 104, 104);
  ctx.restore();
  return finalizeTexture(c, false);
}

/**
 * 9. Soft radial glow sprite texture (for amber lanterns, lotus altar, kintsugi halos)
 */
function buildGlowSprite() {
  const size = 128;
  const [c, ctx] = makeCanvas(size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255, 252, 240, 1.0)');
  g.addColorStop(0.22, 'rgba(255, 232, 180, 0.72)');
  g.addColorStop(0.55, 'rgba(255, 198, 120, 0.22)');
  g.addColorStop(1, 'rgba(255, 180, 100, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return finalizeTexture(c, false);
}

/**
 * 10. Soft contact shadow disc
 */
function buildShadowDisc() {
  const size = 128;
  const [c, ctx] = makeCanvas(size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(10, 12, 14, 0.52)');
  g.addColorStop(0.55, 'rgba(10, 12, 14, 0.22)');
  g.addColorStop(1, 'rgba(10, 12, 14, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return finalizeTexture(c, false);
}

let _cache = null;

export function getInkTextures() {
  if (_cache) return _cache;
  _cache = {
    flagstone: [buildFlagstoneTop(0), buildFlagstoneTop(1), buildFlagstoneTop(2), buildFlagstoneTop(3)],
    masonry: [buildMasonrySide(0), buildMasonrySide(1)],
    plaster: buildPlasterSide(),
    carved: buildCarvedRelief(),
    mechTop: buildMechanismTop(),
    switchTop: buildSwitchTop(),
    wood: buildWoodTexture(),
    roof: buildRoofTileTexture(),
    glow: buildGlowSprite(),
    shadow: buildShadowDisc(),
  };
  return _cache;
}
