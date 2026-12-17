/**
 * 等轴测细墨淡彩 NPR 着色器与材质库
 * 关键特性：
 * 1. 基于世界空间法线（而非相机距离）进行三面分明的水彩淡彩着色：
 *    - 顶面受冷境天光最亮（可行走面清晰直观）
 *    - +Z / 左侧受微弱天光与暖韵呈中灰
 *    - +X / 右侧落入深沉玄墨/青灰阴影
 * 2. 刻意**不使用**相机距离雾，改用极克制的屏幕底部云雾渐隐（仅在深渊下缘生效），
 *    从而确保沿 (k, k, k) 视线对齐的视错觉接缝色彩完全一致、无缝融合！
 * 3. 叠印轻微屏幕空间冷压旧纸肌理，使旋转/滑动的 3D 构件宛如同一幅流动的宣纸淡彩画。
 */
import * as THREE from 'three';
import { getInkTextures } from './InkTextures.js';

const VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec4 vClipPos;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vClipPos = projectionMatrix * viewMatrix * wp;
    gl_Position = vClipPos;
  }
`;

const FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uHasMap;
  uniform vec2 uUvScale;
  uniform vec3 uColorTop;
  uniform vec3 uColorLeft;
  uniform vec3 uColorRight;
  uniform vec3 uFogColor;
  uniform float uFogStart;
  uniform float uFogEnd;
  uniform vec3 uEmissive;
  uniform float uHighlight;
  uniform vec3 uHighlightColor;
  uniform float uOpacity;
  uniform float uPaperStrength;
  uniform vec3 uTint;

  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec4 vClipPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    vec3 n = normalize(vWorldNormal);

    // Canonical isometric tri-tone separation (matches Monument Valley clarity + matte gouache!)
    // Camera sits at (+1, +1, +1): +Y is top, +Z is front-left, +X is front-right.
    float wTop = smoothstep(0.15, 0.85, n.y);
    float wLeft = smoothstep(-0.2, 0.85, n.z * 0.88 - n.x * 0.45);
    float wBack = smoothstep(0.25, 0.9, -n.x * 0.55 - n.z * 0.55);

    vec3 sideCol = mix(uColorRight, uColorLeft, wLeft);
    sideCol = mix(sideCol, uColorLeft * 0.78, wBack * 0.55);
    vec3 baseCol = mix(sideCol, uColorTop, wTop);

    // Subtle painterly bottom shading for underside faces
    if (n.y < -0.1) {
      baseCol *= 0.58;
    }

    // Multiply hand-painted watercolor/ink texture (both decoded to linear in Three.js r152+)
    if (uHasMap > 0.5) {
      vec3 tex = texture2D(uMap, vUv * uUvScale).rgb;
      baseCol *= mix(vec3(1.0), tex * 1.38, 0.84);
    }

    baseCol *= uTint;

    // Gentle screen-space cold-press paper grain (keeps illusion seams unified!)
    vec2 ndc = vClipPos.xy / max(vClipPos.w, 0.0001);
    float screenY = ndc.y * 0.5 + 0.5;
    vec2 grainCoord = floor((ndc * 0.5 + 0.5) * vec2(760.0, 480.0));
    float grain = (hash21(grainCoord) - 0.5) * uPaperStrength;
    baseCol += vec3(grain, grain * 0.96, grain * 0.90);

    // Subtle warm/gold highlight when hovering/dragging mechanisms or reachable tiles
    baseCol = mix(baseCol, uHighlightColor, clamp(uHighlight, 0.0, 0.65));
    baseCol += uEmissive;

    // Abyss mist fade strictly in screen-bottom band (never betrays (k,k,k) optical depth!)
    float fogFactor = 1.0 - smoothstep(uFogEnd, uFogStart, screenY);
    baseCol = mix(baseCol, uFogColor, fogFactor * 0.96);

    gl_FragColor = vec4(baseCol, uOpacity);
    #include <colorspace_fragment>
  }
`;

export function createInkMaterial({
  map = null,
  uvScale = [1, 1],
  top = '#8e9688',
  left = '#5f6960',
  right = '#38413e',
  fogColor = '#162328',
  fogStart = 0.28,
  fogEnd = 0.02,
  emissive = '#000000',
  highlightColor = '#f3e4be',
  opacity = 1.0,
  paperStrength = 0.018,
  tint = '#ffffff',
  side = THREE.FrontSide,
  transparent = false,
  polygonOffset = false,
} = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uMap: { value: map },
      uHasMap: { value: map ? 1.0 : 0.0 },
      uUvScale: { value: new THREE.Vector2(uvScale[0], uvScale[1]) },
      uColorTop: { value: new THREE.Color(top) },
      uColorLeft: { value: new THREE.Color(left) },
      uColorRight: { value: new THREE.Color(right) },
      uFogColor: { value: new THREE.Color(fogColor) },
      uFogStart: { value: fogStart },
      uFogEnd: { value: fogEnd },
      uEmissive: { value: new THREE.Color(emissive) },
      uHighlight: { value: 0.0 },
      uHighlightColor: { value: new THREE.Color(highlightColor) },
      uOpacity: { value: opacity },
      uPaperStrength: { value: paperStrength },
      uTint: { value: new THREE.Color(tint) },
    },
    side,
    transparent: transparent || opacity < 0.99,
    polygonOffset,
    polygonOffsetFactor: polygonOffset ? 1 : 0,
    polygonOffsetUnits: polygonOffset ? 1 : 0,
  });
}

/**
 * Create a clean delicate dark-charcoal sumi ink outline overlay for any geometry.
 */
export function addInkEdges(geometry, color = '#121817', opacity = 0.76, threshold = 22) {
  const edges = new THREE.EdgesGeometry(geometry, threshold);
  const mat = new THREE.LineBasicMaterial({
    color: new THREE.Color(color),
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const lines = new THREE.LineSegments(edges, mat);
  lines.scale.setScalar(1.0018);
  lines.raycast = () => {}; // never intercept pointer picking
  return lines;
}

/**
 * Build a full palette-bound material bundle for one chapter.
 */
export function createPaletteMaterials(palette) {
  const tex = getInkTextures();

  const stoneTops = tex.flagstone.map((m) =>
    createInkMaterial({
      map: m,
      top: palette.stoneTop,
      left: palette.stoneLeft,
      right: palette.stoneRight,
      fogColor: palette.fogBottom,
      highlightColor: palette.goldAccent,
    })
  );

  const stoneSides = tex.masonry.map((m) =>
    createInkMaterial({
      map: m,
      top: palette.stoneTop,
      left: palette.stoneLeft,
      right: palette.stoneRight,
      fogColor: palette.fogBottom,
      highlightColor: palette.goldAccent,
    })
  );

  const stoneSolid = createInkMaterial({
    map: tex.masonry[0],
    top: palette.stoneTop,
    left: palette.stoneLeft,
    right: palette.stoneRight,
    fogColor: palette.fogBottom,
  });

  const mechTop = createInkMaterial({
    map: tex.mechTop,
    top: palette.mechTint,
    left: palette.stoneLeft,
    right: palette.stoneRight,
    fogColor: palette.fogBottom,
    highlightColor: '#f8e6ba',
  });

  const mechSide = createInkMaterial({
    map: tex.masonry[1],
    top: palette.mechTint,
    left: palette.stoneLeft,
    right: palette.stoneRight,
    tint: '#e8dfcc',
    fogColor: palette.fogBottom,
    highlightColor: '#f8e6ba',
  });

  const switchTop = createInkMaterial({
    map: tex.switchTop,
    top: palette.stoneTop,
    left: palette.stoneLeft,
    right: palette.stoneRight,
    fogColor: palette.fogBottom,
  });

  const carved = createInkMaterial({
    map: tex.carved,
    top: palette.stoneTop,
    left: palette.stoneLeft,
    right: palette.stoneRight,
    fogColor: palette.fogBottom,
  });

  const plaster = createInkMaterial({
    map: tex.plaster,
    top: palette.plasterTop,
    left: palette.plasterLeft,
    right: palette.plasterRight,
    fogColor: palette.fogBottom,
  });

  const wood = createInkMaterial({
    map: tex.wood,
    top: palette.woodTop,
    left: palette.woodLeft,
    right: palette.woodRight,
    fogColor: palette.fogBottom,
  });

  const roof = createInkMaterial({
    map: tex.roof,
    uvScale: [2.2, 1.3],
    top: palette.roofTop,
    left: palette.roofLeft,
    right: palette.roofRight,
    fogColor: palette.fogBottom,
  });

  const bronze = createInkMaterial({
    map: null,
    top: '#8c9278',
    left: palette.bronzeBase,
    right: '#2f3833',
    fogColor: palette.fogBottom,
    highlightColor: '#ffecc0',
  });

  const gold = createInkMaterial({
    map: null,
    top: palette.goldAccent,
    left: '#b89a60',
    right: '#6f5a34',
    emissive: '#382a12',
    fogColor: palette.fogBottom,
    highlightColor: '#fff6da',
  });

  const goldBright = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#f7e6bd'),
  });

  const darkVoid = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#090b0f'),
  });

  const foliage = createInkMaterial({
    map: null,
    top: palette.foliageHighlight,
    left: palette.foliageColor,
    right: '#19221d',
    fogColor: palette.fogBottom,
  });

  const ribbon = createInkMaterial({
    map: null,
    top: '#9c4539',
    left: '#7a332a',
    right: '#4c1e18',
    fogColor: palette.fogBottom,
  });

  const statue = createInkMaterial({
    map: tex.masonry[0],
    top: '#9ca398',
    left: '#6c746c',
    right: '#3e4644',
    fogColor: palette.fogBottom,
  });

  const iron = createInkMaterial({
    map: null,
    top: '#4e565e',
    left: '#343a40',
    right: '#1c2024',
    fogColor: palette.fogBottom,
  });

  const fogMask = new THREE.MeshBasicMaterial({
    color: new THREE.Color(palette.fogBottom),
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });

  return {
    palette,
    tex,
    stoneTops,
    stoneSides,
    stoneSolid,
    mechTop,
    mechSide,
    switchTop,
    carved,
    plaster,
    wood,
    roof,
    bronze,
    gold,
    goldBright,
    darkVoid,
    foliage,
    ribbon,
    statue,
    iron,
    fogMask,
    makeStoneBoxMaterials(variant = 0, isMech = false, isSwitch = false, isCarved = false) {
      if (isMech) {
        return [mechSide, mechSide, mechTop, mechSide, mechSide, mechSide];
      }
      const top = isSwitch ? switchTop : stoneTops[Math.abs(variant) % stoneTops.length];
      const side = isCarved ? carved : stoneSides[Math.abs(variant) % stoneSides.length];
      return [side, side, top, stoneSolid, side, side];
    },
    dispose() {
      const seen = new Set();
      const kill = (m) => {
        if (!m || seen.has(m)) return;
        seen.add(m);
        if (m.dispose) m.dispose();
      };
      stoneTops.forEach(kill);
      stoneSides.forEach(kill);
      [
        stoneSolid,
        mechTop,
        mechSide,
        switchTop,
        carved,
        plaster,
        wood,
        roof,
        bronze,
        gold,
        goldBright,
        darkVoid,
        foliage,
        ribbon,
        statue,
        iron,
        fogMask,
      ].forEach(kill);
    },
  };
}
