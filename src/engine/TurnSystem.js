/**
 * 《残唐烬 · 折塔问心》纯逻辑同步回合制战斗与机关结算引擎
 * 零 DOM / Three.js 依赖，供 MonumentEngine 与 Node 自动求解脚本共享，确保表现与校验 100% 一致。
 */
import {
  CARDINALS,
  buildSolidSet,
  buildWalkGraph,
  clampMechStep,
  dirKeyFromDelta,
  evalBlockTransform,
  findPath,
  getMechBlockId,
  isBlockActive,
  oppositeDirKey,
  rotateDirKey,
} from '../levels/GraphMath.js';

export function createInitialState(chapter, { vow = null } = {}) {
  const mechs = {};
  for (const m of chapter.mechanisms || []) {
    mechs[m.id] = m.initial;
  }

  const startBlockIdx = chapter.blocks.findIndex((b) => b.type === 'start');
  const startNodeId = startBlockIdx >= 0 ? getMechBlockId(chapter.blocks[startBlockIdx], startBlockIdx) : 'start';

  const oilNodes = new Set();
  for (let i = 0; i < chapter.blocks.length; i++) {
    const b = chapter.blocks[i];
    if (b.oil) oilNodes.add(getMechBlockId(b, i));
  }

  const enemies = (chapter.enemies || []).map((e) => ({
    id: e.id,
    kind: e.kind, // 'spearman' | 'crossbow' | 'shield'
    nodeId: e.nodeId,
    facing: e.facing || '-x',
    alive: !e.spawnOnSiege, // siege enemies activate on trigger
    pendingSiege: Boolean(e.spawnOnSiege),
    stunned: 0,
    aiming: false,
    alerted: Boolean(e.alerted),
    behavior: e.behavior || 'sentry', // 'sentry' | 'patrol' | 'guard' | 'hunt_player' | 'hunt_ally'
    patrol: e.patrol ? [...e.patrol] : [],
    patrolIdx: e.patrolIdx ?? 0,
    patrolDir: e.patrolDir ?? 1,
    range: e.range ?? (e.kind === 'crossbow' ? 6 : 3),
    slowEvery: e.slowEvery || 1, // optional: 2 = moves on even ticks
    moveTick: 0,
    aimLine: [],
    sightLine: [],
    strikeNodeId: null,
  }));

  const ally = chapter.ally
    ? {
        id: chapter.ally.id,
        nodeId: chapter.ally.nodeId,
        hp: chapter.ally.hp ?? 2,
        maxHp: chapter.ally.hp ?? 2,
        alive: true,
        active: false, // becomes targetable during siege
      }
    : null;

  const crimsonUnlocked = Boolean(chapter.crimsonUnlocked);
  const crimsonBase = crimsonUnlocked ? (chapter.crimsonCharges ?? 1) : 0;
  const crimsonLeft = crimsonUnlocked && vow === 'ember' ? crimsonBase + 1 : crimsonBase;
  const pebbleLeft = Boolean(chapter.vowPassiveUnlocked) && vow === 'godless' ? 1 : 0;

  const state = {
    playerNodeId: startNodeId,
    playerFacing: '+x',
    mechs,
    switches: new Set(),
    visitedTriggers: new Set(),
    collectedRelics: new Set(),
    oilNodes,
    spentBarrels: new Set(),
    burning: {}, // nodeId -> turns remaining (1..2)
    enemies,
    ally,
    allowIllusions: Boolean(chapter.initialAllowIllusions),
    freeMechanisms: Boolean(chapter.initialFreeMechanisms),
    chainsShattered: false,
    siegeActive: false,
    finaleGateReady: false,
    muralNotchesSeen: new Set(),
    turn: 0,
    vow,
    crimsonLeft,
    pebbleLeft,
    killsMech: 0,
    killsStealth: 0,
    killsCrimson: 0,
    killsFriendly: 0,
    playerDead: false,
    allyDead: false,
    deathReason: '',
    completed: false,
  };

  refreshTelegraphs(chapter, state);
  return state;
}

export function cloneState(s) {
  return {
    playerNodeId: s.playerNodeId,
    playerFacing: s.playerFacing,
    mechs: { ...s.mechs },
    switches: new Set(s.switches),
    visitedTriggers: new Set(s.visitedTriggers),
    collectedRelics: new Set(s.collectedRelics),
    oilNodes: new Set(s.oilNodes),
    spentBarrels: new Set(s.spentBarrels),
    burning: { ...s.burning },
    enemies: s.enemies.map((e) => ({
      ...e,
      patrol: [...e.patrol],
      aimLine: e.aimLine.map((c) => ({ ...c })),
      sightLine: e.sightLine.map((c) => ({ ...c })),
    })),
    ally: s.ally ? { ...s.ally } : null,
    allowIllusions: s.allowIllusions,
    freeMechanisms: s.freeMechanisms,
    chainsShattered: s.chainsShattered,
    siegeActive: s.siegeActive,
    finaleGateReady: s.finaleGateReady,
    muralNotchesSeen: new Set(s.muralNotchesSeen),
    turn: s.turn,
    vow: s.vow,
    crimsonLeft: s.crimsonLeft,
    pebbleLeft: s.pebbleLeft,
    killsMech: s.killsMech,
    killsStealth: s.killsStealth,
    killsCrimson: s.killsCrimson,
    killsFriendly: s.killsFriendly,
    playerDead: s.playerDead,
    allyDead: s.allyDead,
    deathReason: s.deathReason,
    completed: s.completed,
  };
}

export function applyVowToState(chapter, state, vow) {
  state.vow = vow;
  if (chapter.crimsonUnlocked) {
    const base = chapter.crimsonCharges ?? 1;
    state.crimsonLeft = Math.max(state.crimsonLeft, vow === 'ember' ? base + 1 : base);
  }
  if (chapter.vowPassiveUnlocked && vow === 'godless') {
    state.pebbleLeft = Math.max(state.pebbleLeft, 1);
  }
}

export function hasLivingEnemies(state) {
  return state.enemies.some((e) => e.alive);
}

export function getEnemyAt(state, nodeId) {
  return state.enemies.find((e) => e.alive && e.nodeId === nodeId) || null;
}

export function isBurning(state, nodeId) {
  return (state.burning[nodeId] || 0) > 0;
}

export function getPhysicalNeighbor(graph, nodeId, dirKey) {
  const list = graph.adj.get(nodeId) || [];
  const edge = list.find((e) => !e.isIllusion && e.dir === dirKey);
  return edge ? edge.to : null;
}

export function getTallBlockerSet(chapter, state) {
  const { solidSet } = buildSolidSet(chapter, state);
  const tall = new Set(solidSet);
  for (let i = 0; i < chapter.blocks.length; i++) {
    const b = chapter.blocks[i];
    if (!isBlockActive(b, state)) continue;
    if (b.type === 'solid' && b.blocksSight) {
      const { pos } = evalBlockTransform(b, chapter, state);
      tall.add(`${Math.round(pos[0])},${Math.round(pos[1]) + 1},${Math.round(pos[2])}`);
    }
  }
  return tall;
}

/** Trace a crossbow line along `enemy.facing` at same elevation `y`. */
export function traceCrossbowRay(chapter, state, graph, enemy, tallSet) {
  const origin = graph.nodes.get(enemy.nodeId);
  if (!origin) return { cells: [], hit: null };
  const d = CARDINALS[enemy.facing];
  if (!d) return { cells: [], hit: null };
  const [ox, oy, oz] = origin.pos;
  const cells = [];
  let hit = null;

  for (let step = 1; step <= (enemy.range || 6); step++) {
    const tx = ox + d[0] * step;
    const ty = oy;
    const tz = oz + d[2] * step;
    const bodyKey = `${tx},${ty + 1},${tz}`;
    if (tallSet.has(bodyKey)) break;

    const cellKey = `${tx},${ty},${tz}`;
    const nodeId = graph.posToNodeId.get(cellKey) || null;
    cells.push({ x: tx, y: ty, z: tz, nodeId });

    if (nodeId) {
      const other = state.enemies.find((e) => e.alive && e.id !== enemy.id && e.nodeId === nodeId);
      if (other) {
        hit = { kind: 'enemy', enemy: other, nodeId };
        break;
      }
      if (state.ally?.alive && state.ally.active && state.ally.nodeId === nodeId) {
        hit = { kind: 'ally', ally: state.ally, nodeId };
        break;
      }
      if (state.playerNodeId === nodeId) {
        hit = { kind: 'player', nodeId };
        break;
      }
    }
  }
  return { cells, hit };
}

/** Recompute ground red-tile telegraphs & crossbow aim lines. */
export function refreshTelegraphs(chapter, state, events = null) {
  const graph = buildWalkGraph(chapter, state, { allowIllusions: false });
  const tallSet = getTallBlockerSet(chapter, state);

  for (const e of state.enemies) {
    e.strikeNodeId = null;
    e.aimLine = [];
    e.sightLine = [];
    if (!e.alive || e.stunned > 0) {
      if (!e.alive || e.stunned > 0) e.aiming = false;
      continue;
    }

    if (e.kind === 'crossbow') {
      const { cells, hit } = traceCrossbowRay(chapter, state, graph, e, tallSet);
      e.sightLine = cells;
      if (!e.aiming && hit && (hit.kind === 'player' || hit.kind === 'ally')) {
        e.aiming = true;
        if (events) events.push({ type: 'crossbow_lock', enemyId: e.id, nodeId: e.nodeId });
      }
      if (e.aiming) {
        e.aimLine = cells;
      }
    } else {
      const frontId = getPhysicalNeighbor(graph, e.nodeId, e.facing);
      if (frontId) {
        e.strikeNodeId = frontId;
      }
    }
  }
}

/** Check if player can perform a normal (non-crimson) stealth/flank assassination on `enemy`. */
export function canStealthKill(graph, state, enemy) {
  if (!enemy || !enemy.alive) return false;
  if (enemy.kind === 'shield') return false; // iron shield heavy immune to normal melee!
  const list = graph.adj.get(state.playerNodeId) || [];
  const edge = list.find((e) => !e.isIllusion && e.to === enemy.nodeId);
  if (!edge) return false;
  // Player stands in `oppositeDirKey(edge.dir)` relative to the enemy.
  // If that equals `enemy.facing`, the player is directly in FRONT of the enemy -> cannot stab (unless stunned!).
  if (enemy.stunned > 0) return true;
  const playerSideFromEnemy = oppositeDirKey(edge.dir);
  return playerSideFromEnemy !== enemy.facing;
}

/** Return valid enemy IDs reachable by 赤髓煞 (up to 2 steps away physically, or 1-2 line steps ignoring front/shield). */
export function getCrimsonTargets(chapter, state) {
  if (state.crimsonLeft <= 0 || state.playerDead || state.allyDead) return [];
  const graph = buildWalkGraph(chapter, state, { allowIllusions: state.allowIllusions });
  const targets = [];
  for (const e of state.enemies) {
    if (!e.alive) continue;
    const blocked = new Set();
    if (state.ally?.alive) blocked.add(state.ally.nodeId);
    for (const o of state.enemies) {
      if (o.alive && o.id !== e.id) blocked.add(o.nodeId);
    }
    const path = findPath(graph.adj, state.playerNodeId, e.nodeId, {
      blockedSet: blocked,
      allowTargetOccupied: true,
    });
    if (path && path.length >= 1 && path.length <= 2) {
      targets.push({ enemy: e, path });
    }
  }
  return targets;
}

/** Spawn Chapter 5 siege enemies & activate ally targeting. */
export function activateSiege(chapter, state, events = []) {
  if (state.siegeActive) return;
  state.siegeActive = true;
  if (state.ally) state.ally.active = true;
  for (const e of state.enemies) {
    if (e.pendingSiege) {
      e.pendingSiege = false;
      e.alive = true;
      events.push({ type: 'enemy_spawn', enemyId: e.id, nodeId: e.nodeId });
    }
  }
  events.push({ type: 'siege_start' });
  refreshTelegraphs(chapter, state, events);
}

/** Check and flood-fill oil ignition from active braziers / fires. */
export function checkFireIgnition(chapter, state, events) {
  const graph = buildWalkGraph(chapter, state, { allowIllusions: false });
  const fireCoords = [];
  const oilCoords = []; // { key, id, pos, isBarrel }

  for (let i = 0; i < chapter.blocks.length; i++) {
    const b = chapter.blocks[i];
    if (!isBlockActive(b, state)) continue;
    const id = getMechBlockId(b, i);
    const { pos, up } = evalBlockTransform(b, chapter, state);
    if (up[1] < 0.9 && !b.oilBarrel) continue;
    const p = [Math.round(pos[0]), Math.round(pos[1]), Math.round(pos[2])];

    const isBrazier = b.fire || (b.prop && b.prop.kind === 'brazier');
    if (isBrazier) fireCoords.push(p);
    if (state.burning[id] > 0) fireCoords.push(p);

    if (b.oilBarrel && !state.spentBarrels.has(id)) {
      oilCoords.push({ id, pos: p, isBarrel: true });
    } else if (state.oilNodes.has(id) && !(state.burning[id] > 0)) {
      oilCoords.push({ id, pos: p, isBarrel: false });
    }
  }

  if (oilCoords.length === 0 || fireCoords.length === 0) return false;

  const isAdj = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[2] - b[2]) <= 1 && Math.abs(a[1] - b[1]) === 0;
  const ignited = new Set();
  const queue = [];

  for (const o of oilCoords) {
    if (fireCoords.some((f) => isAdj(o.pos, f))) {
      ignited.add(o.id);
      queue.push(o);
    }
  }
  if (queue.length === 0) return false;

  while (queue.length > 0) {
    const cur = queue.shift();
    for (const o of oilCoords) {
      if (ignited.has(o.id)) continue;
      if (isAdj(cur.pos, o.pos)) {
        ignited.add(o.id);
        queue.push(o);
      }
    }
  }

  const ignitedList = [];
  for (const id of ignited) {
    const meta = oilCoords.find((o) => o.id === id);
    if (meta.isBarrel) {
      state.spentBarrels.add(id);
      events.push({ type: 'barrel_explode', nodeId: id, pos: meta.pos });
    } else {
      state.oilNodes.delete(id);
    }
    state.burning[id] = 3; // lasts through this turn + 2 full enemy turns (decremented at end)
    ignitedList.push({ nodeId: id, pos: meta.pos });
  }
  events.push({ type: 'fire_ignite', tiles: ignitedList });

  // Immediately burn any living enemies on ignited tiles
  for (const e of state.enemies) {
    if (!e.alive) continue;
    if (ignited.has(e.nodeId) || state.burning[e.nodeId] > 0) {
      const node = graph.nodes.get(e.nodeId);
      e.alive = false;
      state.killsMech += 1;
      events.push({
        type: 'enemy_kill',
        cause: 'fire',
        enemyId: e.id,
        kind: e.kind,
        nodeId: e.nodeId,
        pos: node ? [...node.pos] : null,
      });
    }
  }

  // Player safety check (if somehow standing in fire)
  if (ignited.has(state.playerNodeId)) {
    state.playerDead = true;
    state.deathReason = '葬身猛火油海';
    events.push({ type: 'player_die', cause: 'fire', nodeId: state.playerNodeId });
  }

  return true;
}

/** Check chapter 5 siege completion -> ready final iron gate! */
function checkSiegeCleared(chapter, state, events) {
  if (chapter.id !== 'ruined_temple') return;
  if (state.siegeActive && !state.finaleGateReady && !hasLivingEnemies(state) && !state.playerDead && !state.allyDead) {
    state.finaleGateReady = true;
    events.push({ type: 'finale_gate_ready' });
  }
}

/**
 * Resolve enemy turn (crossbow fire -> melee strike -> movement -> decrement fire/stun -> refresh telegraphs).
 */
export function resolveEnemyTurn(chapter, state, events) {
  if (state.playerDead || state.allyDead) return;
  if (!hasLivingEnemies(state)) {
    // Still decrement active fires
    for (const nid of Object.keys(state.burning)) {
      state.burning[nid] -= 1;
      if (state.burning[nid] <= 0) delete state.burning[nid];
    }
    return;
  }

  const graph = buildWalkGraph(chapter, state, { allowIllusions: false });
  const tallSet = getTallBlockerSet(chapter, state);
  const actedThisTurn = new Set();

  // 1. Crossbowmen FIRE if aiming
  for (const e of state.enemies) {
    if (!e.alive || e.kind !== 'crossbow' || !e.aiming || e.stunned > 0) continue;
    const origin = graph.nodes.get(e.nodeId);
    const { cells, hit } = traceCrossbowRay(chapter, state, graph, e, tallSet);
    e.aiming = false;
    actedThisTurn.add(e.id);
    const endCell = cells.length > 0 ? cells[cells.length - 1] : origin ? { x: origin.pos[0], y: origin.pos[1], z: origin.pos[2] } : null;
    events.push({
      type: 'crossbow_fire',
      enemyId: e.id,
      from: origin ? [...origin.pos] : null,
      to: endCell ? [endCell.x, endCell.y, endCell.z] : null,
      hitKind: hit ? hit.kind : null,
    });

    if (hit) {
      if (hit.kind === 'enemy') {
        const victim = hit.enemy;
        const vNode = graph.nodes.get(victim.nodeId);
        victim.alive = false;
        state.killsFriendly += 1;
        state.killsMech += 1;
        events.push({
          type: 'enemy_kill',
          cause: 'friendly_fire',
          enemyId: victim.id,
          kind: victim.kind,
          nodeId: victim.nodeId,
          pos: vNode ? [...vNode.pos] : null,
        });
      } else if (hit.kind === 'player') {
        state.playerDead = true;
        state.deathReason = '遭强弩贯穿胸口';
        events.push({ type: 'player_die', cause: 'arrow', byEnemyId: e.id, nodeId: state.playerNodeId });
      } else if (hit.kind === 'ally') {
        state.ally.hp = 0;
        state.ally.alive = false;
        state.allyDead = true;
        state.deathReason = '陈仲中弩倒在石柱旁';
        events.push({ type: 'ally_die', cause: 'arrow', nodeId: state.ally.nodeId });
      }
    }
  }

  // 2. Melee enemies STRIKE targets directly in front
  for (const e of state.enemies) {
    if (!e.alive || e.kind === 'crossbow' || e.stunned > 0) continue;
    if (state.playerDead || state.allyDead) break;
    const frontId = getPhysicalNeighbor(graph, e.nodeId, e.facing);
    if (!frontId) continue;

    if (frontId === state.playerNodeId) {
      actedThisTurn.add(e.id);
      state.playerDead = true;
      state.deathReason = e.kind === 'shield' ? '被铁盾重卒砸碎肋骨' : '遭玄甲长矛正面刺穿';
      events.push({ type: 'enemy_strike', enemyId: e.id, targetNodeId: frontId });
      events.push({ type: 'player_die', cause: 'melee', byEnemyId: e.id, nodeId: state.playerNodeId });
      continue;
    }

    if (state.ally?.alive && state.ally.active && frontId === state.ally.nodeId) {
      actedThisTurn.add(e.id);
      events.push({ type: 'enemy_strike', enemyId: e.id, targetNodeId: frontId });
      if (state.ally.hp > 1) {
        state.ally.hp -= 1;
        e.stunned = 2; // stays stunned through next player turn (1 full turn skipped)
        events.push({ type: 'ally_counter', enemyId: e.id, allyHp: state.ally.hp });
      } else {
        state.ally.hp = 0;
        state.ally.alive = false;
        state.allyDead = true;
        state.deathReason = '陈仲力竭倒在铁链之下';
        events.push({ type: 'ally_die', cause: 'melee', nodeId: state.ally.nodeId });
      }
    }
  }

  // 3. Movement & turning for enemies that didn't act
  if (!state.playerDead && !state.allyDead) {
    for (const e of state.enemies) {
      if (!e.alive || actedThisTurn.has(e.id)) continue;
      if (e.stunned > 0) continue;
      if (e.kind === 'crossbow') continue;
      if (e.behavior === 'sentry') continue;

      e.moveTick += 1;
      if (e.slowEvery > 1 && e.moveTick % e.slowEvery !== 0) continue;

      const blocked = new Set();
      for (const o of state.enemies) {
        if (o.alive && o.id !== e.id) blocked.add(o.nodeId);
      }
      if (state.ally?.alive) blocked.add(state.ally.nodeId);
      blocked.add(state.playerNodeId);
      for (const nid of Object.keys(state.burning)) {
        if (state.burning[nid] > 0) blocked.add(nid);
      }

      if (e.behavior === 'patrol' && e.patrol.length >= 2) {
        let nextIdx = e.patrolIdx + e.patrolDir;
        if (nextIdx >= e.patrol.length || nextIdx < 0) {
          e.patrolDir *= -1;
          nextIdx = e.patrolIdx + e.patrolDir;
        }
        const targetId = e.patrol[nextIdx];
        const edge = (graph.adj.get(e.nodeId) || []).find((ed) => !ed.isIllusion && ed.to === targetId);
        if (edge && !blocked.has(targetId)) {
          const fromId = e.nodeId;
          e.nodeId = targetId;
          e.patrolIdx = nextIdx;
          if (edge.dir) e.facing = edge.dir;
          events.push({ type: 'enemy_move', enemyId: e.id, from: fromId, to: targetId, facing: e.facing });
        } else {
          // Blocked or bridge flipped -> face target if player is right there, else reverse patrol direction
          if (edge && targetId === state.playerNodeId && edge.dir) {
            e.facing = edge.dir;
            events.push({ type: 'enemy_turn', enemyId: e.id, facing: e.facing });
          } else {
            e.patrolDir *= -1;
            const revIdx = e.patrolIdx + e.patrolDir;
            if (revIdx >= 0 && revIdx < e.patrol.length) {
              const revEdge = (graph.adj.get(e.nodeId) || []).find((ed) => !ed.isIllusion && ed.to === e.patrol[revIdx]);
              if (revEdge && revEdge.dir) {
                e.facing = revEdge.dir;
                events.push({ type: 'enemy_turn', enemyId: e.id, facing: e.facing });
              }
            }
          }
        }
        continue;
      }

      // Guard / hunt_player / hunt_ally
      let goalId = null;
      if (e.behavior === 'hunt_ally') {
        const pathAlly = state.ally?.alive && state.ally.active
          ? findPath(graph.adj, e.nodeId, state.ally.nodeId, { blockedSet: blocked, allowTargetOccupied: true, physicalOnly: true })
          : null;
        const pathPlayer = findPath(graph.adj, e.nodeId, state.playerNodeId, { blockedSet: blocked, allowTargetOccupied: true, physicalOnly: true });
        if (pathPlayer && pathPlayer.length === 1) {
          goalId = state.playerNodeId;
        } else if (pathAlly) {
          goalId = state.ally.nodeId;
        } else if (pathPlayer) {
          goalId = state.playerNodeId;
        }
      } else if (e.behavior === 'hunt_player') {
        goalId = state.playerNodeId;
      }

      if (goalId) {
        const path = findPath(graph.adj, e.nodeId, goalId, {
          blockedSet: blocked,
          allowTargetOccupied: true,
          physicalOnly: true,
        });
        if (path && path.length > 0) {
          const step = path[0];
          if (step.to === goalId) {
            // Adjacent to target -> turn to face target (gives player 1 turn warning!)
            if (step.edge.dir && e.facing !== step.edge.dir) {
              e.facing = step.edge.dir;
              events.push({ type: 'enemy_turn', enemyId: e.id, facing: e.facing });
            }
          } else if (!blocked.has(step.to)) {
            const fromId = e.nodeId;
            e.nodeId = step.to;
            if (step.edge.dir) e.facing = step.edge.dir;
            events.push({ type: 'enemy_move', enemyId: e.id, from: fromId, to: step.to, facing: e.facing });
            // If after moving we are now adjacent to goalId, turn to face goalId immediately so the red warning telegraph is crystal clear
            const afterEdge = (graph.adj.get(e.nodeId) || []).find((ed) => !ed.isIllusion && ed.to === goalId);
            if (afterEdge && afterEdge.dir && e.facing !== afterEdge.dir) {
              e.facing = afterEdge.dir;
              events.push({ type: 'enemy_turn', enemyId: e.id, facing: e.facing });
            }
          }
        }
      }
    }
  }

  // 4. Decrement stunned counters & burning timers
  for (const e of state.enemies) {
    if (e.alive && e.stunned > 0 && !events.some((ev) => ev.type === 'ally_counter' && ev.enemyId === e.id)) {
      e.stunned -= 1;
    } else if (e.alive && e.stunned === 2 && events.some((ev) => ev.type === 'ally_counter' && ev.enemyId === e.id)) {
      // keep at 1 for the upcoming player turn
      e.stunned = 1;
    }
  }

  for (const nid of Object.keys(state.burning)) {
    state.burning[nid] -= 1;
    if (state.burning[nid] <= 0) delete state.burning[nid];
  }

  // 5. Re-check siege clear & refresh telegraphs
  checkSiegeCleared(chapter, state, events);
  refreshTelegraphs(chapter, state, events);
}

/** Predict next `steps` positions of each enemy (for Guardian vow peek preview). Does NOT mutate state! */
export function predictEnemyPositions(chapter, state, steps = 2) {
  const sim = cloneState(state);
  const out = {};
  for (const e of sim.enemies) {
    if (e.alive) out[e.id] = [];
  }
  for (let s = 0; s < steps; s++) {
    resolveEnemyTurn(chapter, sim, []);
    const graph = buildWalkGraph(chapter, sim, { allowIllusions: false });
    for (const e of sim.enemies) {
      if (!e.alive || !out[e.id]) continue;
      const n = graph.nodes.get(e.nodeId);
      if (n) out[e.id].push({ nodeId: e.nodeId, pos: [...n.pos], facing: e.facing });
    }
    if (sim.playerDead || sim.allyDead) break;
  }
  return out;
}

/**
 * Trigger switch/relic/story on stepping onto `nodeId`.
 */
function handleTileArrival(chapter, state, nodeId, events) {
  const idx = chapter.blocks.findIndex((b, i) => getMechBlockId(b, i) === nodeId);
  if (idx < 0) return;
  const b = chapter.blocks[idx];

  if (b.type === 'switch' && b.switchId && !state.switches.has(b.switchId)) {
    state.switches.add(b.switchId);
    events.push({ type: 'switch_activated', switchId: b.switchId, nodeId });
  }

  if (b.relicId && !state.collectedRelics.has(b.relicId)) {
    state.collectedRelics.add(b.relicId);
    events.push({ type: 'relic_collected', relicId: b.relicId, nodeId });
  }

  if (b.shatterChains && !state.chainsShattered) {
    state.chainsShattered = true;
    state.freeMechanisms = true;
    state.allowIllusions = true;
    events.push({ type: 'chains_shatter', nodeId });
  }

  if (b.triggerId && !state.visitedTriggers.has(b.triggerId)) {
    state.visitedTriggers.add(b.triggerId);
    events.push({ type: 'story_trigger', triggerId: b.triggerId, nodeId });
  }

  if (b.type === 'goal' && !state.completed && !chapter.requireFinaleGate) {
    state.completed = true;
    events.push({ type: 'chapter_complete', nodeId });
  }
}

/**
 * Execute 1 player step along an adjacent tile (including stealth assassination if `targetNodeId` holds a valid enemy).
 */
export function applyPlayerStep(chapter, state, targetNodeId, { isCrimson = false, consumeTurn = true } = {}) {
  const events = [];
  if (state.playerDead || state.allyDead || state.completed || state.finaleGateReady) {
    return { ok: false, events };
  }

  const graph = buildWalkGraph(chapter, state, { allowIllusions: state.allowIllusions });
  if (isBurning(state, targetNodeId)) return { ok: false, reason: 'fire', events };
  if (state.ally?.alive && state.ally.nodeId === targetNodeId) return { ok: false, reason: 'ally', events };

  const enemy = getEnemyAt(state, targetNodeId);
  const fromNode = graph.nodes.get(state.playerNodeId);
  const toNode = graph.nodes.get(targetNodeId);
  if (!fromNode || !toNode) return { ok: false, events };

  if (isCrimson) {
    const valid = getCrimsonTargets(chapter, state).find((t) => t.enemy.nodeId === targetNodeId);
    if (!valid) return { ok: false, reason: 'no_target', events };
    state.crimsonLeft -= 1;
    valid.enemy.alive = false;
    state.killsCrimson += 1;
    state.playerNodeId = targetNodeId;
    const dx = toNode.pos[0] - fromNode.pos[0];
    const dz = toNode.pos[2] - fromNode.pos[2];
    const dk = dirKeyFromDelta(Math.sign(dx), Math.sign(dz));
    if (dk) state.playerFacing = dk;
    if (consumeTurn && hasLivingEnemies(state) || consumeTurn) state.turn += 1;
    events.push({
      type: 'enemy_kill',
      cause: 'crimson',
      enemyId: valid.enemy.id,
      kind: valid.enemy.kind,
      nodeId: targetNodeId,
      pos: [...toNode.pos],
    });
    handleTileArrival(chapter, state, targetNodeId, events);
    checkSiegeCleared(chapter, state, events);
    if (consumeTurn && !state.completed && !state.finaleGateReady) {
      resolveEnemyTurn(chapter, state, events);
    } else {
      refreshTelegraphs(chapter, state);
    }
    return { ok: true, events };
  }

  // Normal 1-tile adjacent move or stealth assassination
  const edge = (graph.adj.get(state.playerNodeId) || []).find((e) => e.to === targetNodeId);
  if (!edge) return { ok: false, events };

  if (enemy) {
    if (!canStealthKill(graph, state, enemy)) {
      return { ok: false, reason: enemy.kind === 'shield' ? 'shield' : 'front', events };
    }
    enemy.alive = false;
    state.killsStealth += 1;
    state.playerNodeId = targetNodeId;
    if (edge.dir) state.playerFacing = edge.dir;
    if (consumeTurn) state.turn += 1;
    events.push({
      type: 'enemy_kill',
      cause: 'stealth',
      enemyId: enemy.id,
      kind: enemy.kind,
      nodeId: targetNodeId,
      pos: [...toNode.pos],
    });
    handleTileArrival(chapter, state, targetNodeId, events);
    checkSiegeCleared(chapter, state, events);
    if (consumeTurn && !state.completed && !state.finaleGateReady) {
      resolveEnemyTurn(chapter, state, events);
    } else {
      refreshTelegraphs(chapter, state);
    }
    return { ok: true, events };
  }

  // Plain walk step
  state.playerNodeId = targetNodeId;
  if (edge.dir) state.playerFacing = edge.dir;
  const activeCombat = hasLivingEnemies(state);
  if (consumeTurn && activeCombat) state.turn += 1;
  events.push({ type: 'player_move', from: fromNode.id, to: targetNodeId, isIllusion: edge.isIllusion });
  handleTileArrival(chapter, state, targetNodeId, events);
  checkSiegeCleared(chapter, state, events);
  if (consumeTurn && activeCombat && !state.completed && !state.finaleGateReady) {
    resolveEnemyTurn(chapter, state, events);
  } else {
    refreshTelegraphs(chapter, state);
  }
  return { ok: true, events };
}

/** Execute player wait in place (Space, 1 turn). */
export function applyPlayerWait(chapter, state) {
  const events = [];
  if (state.playerDead || state.allyDead || state.completed || state.finaleGateReady) {
    return { ok: false, events };
  }
  if (!hasLivingEnemies(state)) return { ok: false, events };
  state.turn += 1;
  events.push({ type: 'player_wait', nodeId: state.playerNodeId });
  resolveEnemyTurn(chapter, state, events);
  return { ok: true, events };
}

/** Execute Godless vow passive: toss pebble at an enemy to rotate them 180°/toward adjacent tile & cancel aim. */
export function applyPebbleToss(chapter, state, enemyId) {
  const events = [];
  if (state.pebbleLeft <= 0 || state.playerDead || state.allyDead) return { ok: false, events };
  const enemy = state.enemies.find((e) => e.alive && e.id === enemyId);
  if (!enemy) return { ok: false, events };
  state.pebbleLeft -= 1;
  enemy.facing = oppositeDirKey(enemy.facing);
  enemy.aiming = false;
  events.push({ type: 'pebble_toss', enemyId: enemy.id, facing: enemy.facing, nodeId: enemy.nodeId });
  if (hasLivingEnemies(state)) {
    state.turn += 1;
    resolveEnemyTurn(chapter, state, events);
  } else {
    refreshTelegraphs(chapter, state);
  }
  return { ok: true, events };
}

/**
 * Execute mechanism move from `oldVal` to `newVal` (1 notch in combat, or free in peace).
 * Handles: trapdoor tilt fall-kills, turntable enemy rotation, slider vertical/horizontal crush kills,
 * mural notch reveals, oil+brazier ignition, final gate slam, and enemy turn!
 */
export function applyMechanismMove(chapter, state, mechId, rawNewVal, { consumeTurn = true } = {}) {
  const events = [];
  const mech = (chapter.mechanisms || []).find((m) => m.id === mechId);
  if (!mech) return { ok: false, events };
  if (state.playerDead || state.allyDead || state.completed) return { ok: false, events };
  if (state.finaleGateReady && !mech.requiresFinaleGate) return { ok: false, events };

  const oldVal = state.mechs[mechId] ?? mech.initial;
  const newVal = clampMechStep(mech, rawNewVal);
  if (newVal === oldVal) return { ok: false, events };

  const wasCombat = hasLivingEnemies(state);
  const prevGraph = buildWalkGraph(chapter, state, { allowIllusions: state.allowIllusions });
  const prevPositions = new Map();
  for (const e of state.enemies) {
    if (!e.alive) continue;
    const n = prevGraph.nodes.get(e.nodeId);
    if (n) prevPositions.set(e.id, [...n.pos]);
  }

  // Swept cells for slider crushing (every integer stop along the sweep)
  const mechBlocks = chapter.blocks
    .map((b, i) => ({ b, i, id: getMechBlockId(b, i) }))
    .filter(({ b }) => b.mechId === mechId && isBlockActive(b, state) && !b.passThrough);

  const sweptCells = new Set();
  if (mech.type === 'slide') {
    const dir = Math.sign(newVal - oldVal);
    for (let v = oldVal + dir; dir > 0 ? v <= newVal : v >= newVal; v += dir) {
      const tmp = { ...state, mechs: { ...state.mechs, [mechId]: v } };
      for (const { b } of mechBlocks) {
        const { pos } = evalBlockTransform(b, chapter, tmp);
        sweptCells.add(`${Math.round(pos[0])},${Math.round(pos[1])},${Math.round(pos[2])}`);
      }
    }
    // Prevent crushing the player or ally with a slider they aren't riding
    const pNode = prevGraph.nodes.get(state.playerNodeId);
    if (pNode && pNode.mechId !== mechId && sweptCells.has(`${pNode.pos[0]},${pNode.pos[1] + 1},${pNode.pos[2]}`)) {
      return { ok: false, reason: 'blocked_player', events };
    }
    if (state.ally?.alive) {
      const aNode = prevGraph.nodes.get(state.ally.nodeId);
      if (aNode && aNode.mechId !== mechId && sweptCells.has(`${aNode.pos[0]},${aNode.pos[1] + 1},${aNode.pos[2]}`)) {
        return { ok: false, reason: 'blocked_ally', events };
      }
    }
  }

  // Apply mechanism new state
  state.mechs[mechId] = newVal;
  const deltaSteps = mech.type === 'rotate' ? ((newVal - oldVal) % 4 + 4) % 4 : newVal - oldVal;
  events.push({ type: 'mech_moved', mechId, oldVal, newVal, deltaSteps });

  // Mural notch triggers (e.g. Ch 2 3-notch Yanmen fragments)
  if (mech.muralNotches && mech.muralNotches[newVal] && !state.muralNotchesSeen.has(`${mechId}:${newVal}`)) {
    state.muralNotchesSeen.add(`${mechId}:${newVal}`);
    events.push({ type: 'mural_notch', mechId, notch: newVal, text: mech.muralNotches[newVal] });
  }

  // Resolve effects on living enemies
  for (const e of state.enemies) {
    if (!e.alive) continue;
    const bIdx = chapter.blocks.findIndex((b, i) => getMechBlockId(b, i) === e.nodeId);
    if (bIdx < 0) continue;
    const eBlock = chapter.blocks[bIdx];

    if (eBlock.mechId === mechId) {
      const { up } = evalBlockTransform(eBlock, chapter, state);
      if (up[1] < 0.9) {
        // Trapdoor tipped sideways -> FALL KILL!
        e.alive = false;
        state.killsMech += 1;
        events.push({
          type: 'enemy_kill',
          cause: 'fall',
          enemyId: e.id,
          kind: e.kind,
          nodeId: e.nodeId,
          pos: prevPositions.get(e.id) || null,
        });
      } else if (mech.type === 'rotate' && (mech.axis || 'y') === 'y') {
        // Rotate enemy facing along with turntable!
        e.facing = rotateDirKey(e.facing, 'y', deltaSteps);
        events.push({ type: 'enemy_rotated', enemyId: e.id, facing: e.facing });
      }
    } else if (mech.type === 'slide') {
      const ep = prevPositions.get(e.id);
      if (ep) {
        const bodyKey = `${ep[0]},${ep[1] + 1},${ep[2]}`;
        if (sweptCells.has(bodyKey)) {
          e.alive = false;
          state.killsMech += 1;
          events.push({
            type: 'enemy_kill',
            cause: 'crush',
            enemyId: e.id,
            kind: e.kind,
            nodeId: e.nodeId,
            pos: [...ep],
          });
        }
      }
    }
  }

  // Check oil + brazier ignition
  checkFireIgnition(chapter, state, events);

  // Check Chapter 5 final iron gate slam!
  if (mech.requiresFinaleGate && newVal === mech.min) {
    state.completed = true;
    events.push({ type: 'finale_gate_slammed' });
    events.push({ type: 'chapter_complete', nodeId: state.playerNodeId });
    return { ok: true, events };
  }

  checkSiegeCleared(chapter, state, events);
  if (consumeTurn && wasCombat && !state.completed && !state.finaleGateReady) {
    state.turn += 1;
    resolveEnemyTurn(chapter, state, events);
  } else {
    refreshTelegraphs(chapter, state);
  }
  return { ok: true, events };
}
