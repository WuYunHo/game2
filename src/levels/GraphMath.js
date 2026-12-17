/**
 * 严格正交等轴测拓扑图、绞盘约束与寻路引擎（无 DOM/Three.js 依赖，供游戏与 Node 校验脚本共用）
 *
 * 规范相机：位于 (+D, +D, +D)，望向 (0, 0, 0)，up = (0, 1, 0)。
 * - 实景关（allowIllusions = false）：仅允许 k = 0 的真实物理相连，且机关受绞盘格（winchNodeIds）约束。
 * - 心象关（allowIllusions = true）：允许 p_L - p_U = (k, k, k), k > 0 的视错觉跨层通道，
 *   标准 WebGL 深度缓冲天然让 L 的顶面无缝遮住 U 的前立面，零穿模。
 */

export const CARDINALS = {
  '+x': [1, 0, 0],
  '-x': [-1, 0, 0],
  '+z': [0, 0, 1],
  '-z': [0, 0, -1],
};

export const DIR_KEYS = ['+x', '-x', '+z', '-z'];

export function isoProject(x, y, z) {
  return {
    sx: x - z,
    sy: -x + 2 * y - z,
    depth: x + y + z,
  };
}

/** Rotate vector [x,y,z] around axis ('x'|'y'|'z') by integer 90° steps (right-handed, matching Three.js) */
export function rotateVec90(v, axis, steps) {
  let [x, y, z] = v;
  const s = ((steps % 4) + 4) % 4;
  for (let i = 0; i < s; i++) {
    if (axis === 'y') {
      [x, z] = [z, -x];
    } else if (axis === 'x') {
      [y, z] = [-z, y];
    } else if (axis === 'z') {
      [x, y] = [-y, x];
    }
  }
  return [x, y, z];
}

export function dirKeyFromDelta(dx, dz) {
  const rx = Math.round(dx);
  const rz = Math.round(dz);
  if (rx === 1 && rz === 0) return '+x';
  if (rx === -1 && rz === 0) return '-x';
  if (rx === 0 && rz === 1) return '+z';
  if (rx === 0 && rz === -1) return '-z';
  return null;
}

export function rotateDirKey(dirKey, axis, steps) {
  const v = CARDINALS[dirKey];
  if (!v) return dirKey;
  const r = rotateVec90(v, axis || 'y', steps);
  return dirKeyFromDelta(r[0], r[2]) || dirKey;
}

export function oppositeDirKey(dirKey) {
  if (dirKey === '+x') return '-x';
  if (dirKey === '-x') return '+x';
  if (dirKey === '+z') return '-z';
  if (dirKey === '-z') return '+z';
  return dirKey;
}

export function clampMechStep(mech, val) {
  if (mech.type === 'slide') {
    return Math.max(mech.min, Math.min(mech.max, Math.round(val)));
  }
  if (mech.min !== undefined && mech.max !== undefined) {
    return Math.max(mech.min, Math.min(mech.max, Math.round(val)));
  }
  const r = Math.round(val);
  return ((r % 4) + 4) % 4;
}

export function getMechBlockId(block, index) {
  return block.id || `b_${index}`;
}

/** Compute exact world-space position, rotation step & up vector of a block given snapped state */
export function evalBlockTransform(block, chapter, state) {
  let pos = [...block.pos];
  let rotSteps = 0;
  let rotAxis = 'y';

  if (block.mechId) {
    const mech = chapter.mechanisms.find((m) => m.id === block.mechId);
    if (mech) {
      const val = state.mechs[mech.id] ?? mech.initial;
      if (mech.type === 'rotate') {
        rotAxis = mech.axis || 'y';
        rotSteps = val;
        const [px, py, pz] = mech.pivot;
        const rel = [pos[0] - px, pos[1] - py, pos[2] - pz];
        const r = rotateVec90(rel, rotAxis, rotSteps);
        pos = [px + r[0], py + r[1], pz + r[2]];
      } else if (mech.type === 'slide') {
        const ax = mech.axis || 'y';
        if (ax === 'x') pos[0] += val;
        if (ax === 'y') pos[1] += val;
        if (ax === 'z') pos[2] += val;
      }
    }
  }

  const up = rotateVec90([0, 1, 0], rotAxis, rotSteps);
  return { pos, rotAxis, rotSteps, up };
}

/** Is a block currently active/visible (all required switches activated, and not hidden by hideOnSwitch)? */
export function isBlockActive(block, state) {
  const switches = state.switches || new Set();
  if (block.requiresSwitch) {
    const reqs = Array.isArray(block.requiresSwitch) ? block.requiresSwitch : [block.requiresSwitch];
    for (const sid of reqs) {
      if (!switches.has(sid)) return false;
    }
  }
  if (block.hideOnSwitch) {
    const hides = Array.isArray(block.hideOnSwitch) ? block.hideOnSwitch : [block.hideOnSwitch];
    for (const sid of hides) {
      if (switches.has(sid)) return false;
    }
  }
  if (block.requiresFinaleGate && !state.finaleGateReady) return false;
  return true;
}

/** Check whether a block is walkable (flat tile, start, switch, inspect, goal, or stair) */
export function isWalkableType(type) {
  return (
    type === 'tile' ||
    type === 'start' ||
    type === 'switch' ||
    type === 'inspect' ||
    type === 'goal' ||
    type === 'stair'
  );
}

/** Check whether a block is a winch for `mechId` */
export function isWinchUnlocked(mech, playerNode, options = {}) {
  const { freeMechanisms = false, finaleGateReady = false, switches = new Set() } = options;
  if (mech.requiresFinaleGate) {
    return Boolean(finaleGateReady);
  }
  if (mech.requiresSwitch) {
    const reqs = Array.isArray(mech.requiresSwitch) ? mech.requiresSwitch : [mech.requiresSwitch];
    for (const sid of reqs) {
      if (!switches.has(sid)) return false;
    }
  }
  if (freeMechanisms || mech.free) return true;
  if (!mech.winchNodeIds || mech.winchNodeIds.length === 0) return true;
  return Boolean(playerNode && mech.winchNodeIds.includes(playerNode.id));
}

export function buildSolidSet(chapter, state) {
  const solidSet = new Set();
  const blockByCell = new Map();
  for (let i = 0; i < chapter.blocks.length; i++) {
    const b = chapter.blocks[i];
    if (!isBlockActive(b, state)) continue;
    if (b.passThrough) continue;
    const { pos } = evalBlockTransform(b, chapter, state);
    const key = `${Math.round(pos[0])},${Math.round(pos[1])},${Math.round(pos[2])}`;
    solidSet.add(key);
    if (!blockByCell.has(key)) blockByCell.set(key, { block: b, index: i, id: getMechBlockId(b, i), pos });
  }
  return { solidSet, blockByCell };
}

/**
 * Compute world-space walkable surface center, up vector, and open edge portals for every active walkable block.
 */
export function buildWalkNodes(chapter, state) {
  const nodes = new Map();

  for (let i = 0; i < chapter.blocks.length; i++) {
    const b = chapter.blocks[i];
    if (!isWalkableType(b.type)) continue;
    if (!isBlockActive(b, state)) continue;

    const id = getMechBlockId(b, i);
    const { pos, rotAxis, rotSteps, up } = evalBlockTransform(b, chapter, state);
    if (up[1] < 0.9) continue; // tipped sideways or upside-down -> not walkable

    const portals = [];
    const blocked = new Set(b.blockedDirs || []);

    if (b.type === 'stair') {
      const baseDir = CARDINALS[b.dir || '-x'];
      const hiDir = rotateVec90(baseDir, rotAxis, rotSteps);
      const loDir = [-hiDir[0], -hiDir[1], -hiDir[2]];
      portals.push({
        pos: [pos[0] + hiDir[0] * 0.5, pos[1] + 0.5, pos[2] + hiDir[2] * 0.5],
        normal: hiDir,
        kind: 'stair-hi',
      });
      portals.push({
        pos: [pos[0] + loDir[0] * 0.5, pos[1] - 0.5, pos[2] + loDir[2] * 0.5],
        normal: loDir,
        kind: 'stair-lo',
      });
    } else {
      for (const dk of DIR_KEYS) {
        if (blocked.has(dk)) continue;
        const d = rotateVec90(CARDINALS[dk], rotAxis, rotSteps);
        portals.push({
          pos: [pos[0] + d[0] * 0.5, pos[1] + 0.5, pos[2] + d[2] * 0.5],
          normal: d,
          kind: 'flat',
        });
      }
    }

    const surfaceCenter = b.type === 'stair' ? [pos[0], pos[1], pos[2]] : [pos[0], pos[1] + 0.5, pos[2]];

    nodes.set(id, {
      id,
      index: i,
      block: b,
      pos: [Math.round(pos[0]), Math.round(pos[1]), Math.round(pos[2])],
      surfaceCenter,
      portals,
      mechId: b.mechId || null,
      type: b.type,
      switchId: b.switchId || null,
      allowIllusion: b.allowIllusion !== false,
    });
  }

  return nodes;
}

/**
 * Build adjacency list combining physical (k = 0) and optional seamless optical-illusion (k > 0 on L - U) edges.
 */
export function buildWalkGraph(chapter, state, { allowIllusions = false } = {}) {
  const nodes = buildWalkNodes(chapter, state);
  const adj = new Map();
  const posToNodeId = new Map();
  for (const id of nodes.keys()) adj.set(id, []);

  const list = Array.from(nodes.values());
  const EPS = 0.06;
  const { solidSet } = buildSolidSet(chapter, state);

  const blockedNodes = new Set();
  for (const A of list) {
    if (A.type !== 'stair' && solidSet.has(`${A.pos[0]},${A.pos[1] + 1},${A.pos[2]}`)) {
      blockedNodes.add(A.id);
    } else {
      posToNodeId.set(`${A.pos[0]},${A.pos[1]},${A.pos[2]}`, A.id);
    }
  }

  const edges = [];

  for (let i = 0; i < list.length; i++) {
    const A = list[i];
    if (blockedNodes.has(A.id)) continue;

    for (let j = i + 1; j < list.length; j++) {
      const B = list[j];
      if (blockedNodes.has(B.id)) continue;

      for (const pA of A.portals) {
        for (const pB of B.portals) {
          const dot = pA.normal[0] * pB.normal[0] + pA.normal[1] * pB.normal[1] + pA.normal[2] * pB.normal[2];
          if (dot > -0.95) continue;

          const dx = pB.pos[0] - pA.pos[0];
          const dy = pB.pos[1] - pA.pos[1];
          const dz = pB.pos[2] - pA.pos[2];

          if (Math.abs(dx - dy) > EPS || Math.abs(dy - dz) > EPS) continue;
          const k = (dx + dy + dz) / 3;
          const isIllusion = Math.abs(k) > EPS;

          if (isIllusion) {
            if (!allowIllusions) continue;
            if (!A.allowIllusion || !B.allowIllusion) continue;
            const aIsUpper = pA.normal[0] > 0.5 || pA.normal[2] > 0.5;
            const kUL = aIsUpper ? k : -k;
            if (kUL < -EPS) continue;
            if (Math.abs(kUL) > 8.5) continue;
          }

          const dirAB = dirKeyFromDelta(pA.normal[0], pA.normal[2]);
          const dirBA = dirKeyFromDelta(pB.normal[0], pB.normal[2]);

          const edgeAB = {
            to: B.id,
            fromPortal: pA.pos,
            toPortal: pB.pos,
            dir: dirAB,
            k,
            isIllusion,
            seamKey: `${A.id}<->${B.id}`,
          };
          const edgeBA = {
            to: A.id,
            fromPortal: pB.pos,
            toPortal: pA.pos,
            dir: dirBA,
            k: -k,
            isIllusion,
            seamKey: `${A.id}<->${B.id}`,
          };

          if (!adj.get(A.id).some((e) => e.to === B.id)) {
            adj.get(A.id).push(edgeAB);
            adj.get(B.id).push(edgeBA);
            edges.push({ a: A.id, b: B.id, k, isIllusion, portalA: pA.pos, portalB: pB.pos });
          }
        }
      }
    }
  }

  return { nodes, adj, edges, posToNodeId, solidSet, blockedNodes };
}

/**
 * Shortest path BFS from startId to targetId.
 * Optional `blockedSet` (Set of nodeIds) avoids occupied/burning tiles; `allowTargetOccupied` permits ending on targetId.
 */
export function findPath(adj, startId, targetId, { blockedSet = null, allowTargetOccupied = false, physicalOnly = false } = {}) {
  if (startId === targetId) return [];
  if (!adj.has(startId) || !adj.has(targetId)) return null;

  const visited = new Set([startId]);
  const parent = new Map();
  const queue = [startId];

  while (queue.length > 0) {
    const cur = queue.shift();
    for (const edge of adj.get(cur) || []) {
      if (physicalOnly && edge.isIllusion) continue;
      if (visited.has(edge.to)) continue;
      const isTarget = edge.to === targetId;
      if (blockedSet && blockedSet.has(edge.to) && !(isTarget && allowTargetOccupied)) continue;
      visited.add(edge.to);
      parent.set(edge.to, { prev: cur, edge });
      if (isTarget) {
        const path = [];
        let node = targetId;
        while (node !== startId) {
          const info = parent.get(node);
          path.push({ from: info.prev, to: node, edge: info.edge });
          node = info.prev;
        }
        path.reverse();
        return path;
      }
      queue.push(edge.to);
    }
  }
  return null;
}

/**
 * Check if moving mechanism `mech` is allowed while the player stands on `playerNode`.
 * Returns { allowed: boolean, reason: '' | 'winch' | 'tilt' | 'locked' }.
 */
export function canMoveMechanism(mech, playerNode, options = {}) {
  if (!isWinchUnlocked(mech, playerNode, options)) {
    return { allowed: false, reason: mech.requiresFinaleGate || mech.requiresSwitch ? 'locked' : 'winch' };
  }
  if (playerNode && playerNode.mechId === mech.id) {
    if (mech.type === 'rotate' && (mech.axis || 'y') !== 'y') {
      return { allowed: false, reason: 'tilt' };
    }
  }
  return { allowed: true, reason: '' };
}
