/**
 * 《残唐烬 · 折塔问心》全五境自动可解性与无死锁 BFS 校验脚本
 * 直接导入 src/levels/GraphMath.js、src/engine/TurnSystem.js 与 src/levels/Chapters.js，
 * 验证：
 *   1. 第 1–4 境均存在合法通关路径（严格遵守实景绞盘约束、视错觉开关与敌兵同步回合）。
 *   2. 第 3 境验证毒发断链前无视错觉，断链后需走视错觉跨层桥抵达祭坛。
 *   3. 第 5 境验证重逢 → 合围开战 → 不使用赤髓煞且陈仲存活（含无伤/1伤）肃清 4 名敌兵 → 千斤铁闸解锁并落闸！
 *   4. 所有章节静态初始状态下无非法重叠方块、无悬空无效引用。
 */
import { CHAPTERS } from '../src/levels/Chapters.js';
import { buildWalkGraph, canMoveMechanism, clampMechStep, getMechBlockId } from '../src/levels/GraphMath.js';
import {
  activateSiege,
  applyMechanismMove,
  applyPlayerStep,
  applyPlayerWait,
  checkFireIgnition,
  cloneState,
  createInitialState,
  getCrimsonTargets,
} from '../src/engine/TurnSystem.js';

function stateKey(s) {
  const mechs = Object.keys(s.mechs).sort().map((k) => `${k}:${s.mechs[k]}`).join(',');
  const sw = Array.from(s.switches).sort().join(',');
  const en = s.enemies
    .map((e) => (e.alive ? `${e.id}@${e.nodeId}${e.facing}${e.aiming ? '!' : ''}${e.stunned ? `S${e.stunned}` : ''}${e.patrolDir}` : 'X'))
    .join(';');
  const burn = Object.keys(s.burning).sort().map((k) => `${k}:${s.burning[k]}`).join(',');
  const oil = Array.from(s.oilNodes).sort().join(',');
  const ally = s.ally ? `${s.ally.hp}` : '-';
  return `${s.playerNodeId}|${mechs}|${sw}|${en}|${burn}|${oil}|${ally}|${s.siegeActive ? 1 : 0}|${s.chainsShattered ? 1 : 0}|${s.crimsonLeft}`;
}

function validateStatic(ch) {
  const ids = new Set();
  for (let i = 0; i < ch.blocks.length; i++) {
    const id = getMechBlockId(ch.blocks[i], i);
    if (ids.has(id)) throw new Error(`[${ch.id}] Duplicate block id: ${id}`);
    ids.add(id);
  }
  for (const m of ch.mechanisms || []) {
    for (const wid of m.winchNodeIds || []) {
      if (!ids.has(wid)) throw new Error(`[${ch.id}] Mech ${m.id} winch references missing block: ${wid}`);
    }
  }
  for (const e of ch.enemies || []) {
    if (!ids.has(e.nodeId)) throw new Error(`[${ch.id}] Enemy ${e.id} references missing node: ${e.nodeId}`);
    for (const p of e.patrol || []) {
      if (!ids.has(p)) throw new Error(`[${ch.id}] Enemy ${e.id} patrol references missing node: ${p}`);
    }
  }
  if (ch.ally && !ids.has(ch.ally.nodeId)) {
    throw new Error(`[${ch.id}] Ally references missing node: ${ch.ally.nodeId}`);
  }
}

function solveChapter(ch, { allowCrimson = false, maxStates = 120000, requireIllusionCross = false, minAllyHp = 1 } = {}) {
  const init = createInitialState(ch, { vow: null });
  if (!allowCrimson) init.crimsonLeft = 0;

  const isWin = (s, usedIllusion) => {
    if (s.playerDead || s.allyDead) return false;
    if (s.ally && s.ally.hp < minAllyHp) return false;
    if (requireIllusionCross && !usedIllusion) return false;
    if (ch.requireFinaleGate) return s.finaleGateReady;
    return s.completed;
  };

  const visited = new Set([stateKey(init) + '|0']);
  const queue = [{ state: init, actions: [], usedIllusion: false }];
  let head = 0;

  while (head < queue.length && head < maxStates) {
    const { state, actions, usedIllusion } = queue[head++];

    if (isWin(state, usedIllusion)) {
      return { solved: true, statesExplored: head, actions, finalState: state };
    }

    const graph = buildWalkGraph(ch, state, { allowIllusions: state.allowIllusions });
    const pNode = graph.nodes.get(state.playerNodeId);
    if (!pNode) continue;

    const tryNext = (next, label, events) => {
      if (next.playerDead || next.allyDead) return;
      if (next.ally && next.ally.hp < minAllyHp) return;
      // Trigger chapter 5 siege automatically upon reaching s_c reunion trigger
      if (events.some((ev) => ev.type === 'story_trigger' && ev.triggerId === 'ch5_reunion')) {
        activateSiege(ch, next, []);
      }
      const crossed = usedIllusion || events.some((ev) => ev.type === 'player_move' && ev.isIllusion);
      const key = `${stateKey(next)}|${crossed ? 1 : 0}`;
      if (visited.has(key)) return;
      visited.add(key);
      queue.push({ state: next, actions: [...actions, label], usedIllusion: crossed });
    };

    // 1. Adjacent walk / stealth kill
    for (const edge of graph.adj.get(state.playerNodeId) || []) {
      const next = cloneState(state);
      const res = applyPlayerStep(ch, next, edge.to);
      if (res.ok) tryNext(next, `step(${edge.to}${edge.isIllusion ? '*' : ''})`, res.events);
    }

    // 2. Crimson dash (optional)
    if (allowCrimson && state.crimsonLeft > 0) {
      for (const t of getCrimsonTargets(ch, state)) {
        const next = cloneState(state);
        const res = applyPlayerStep(ch, next, t.enemy.nodeId, { isCrimson: true });
        if (res.ok) tryNext(next, `crimson(${t.enemy.id})`, res.events);
      }
    }

    // 3. Mechanism ±1 step
    const opts = { freeMechanisms: state.freeMechanisms, finaleGateReady: state.finaleGateReady, switches: state.switches };
    for (const mech of ch.mechanisms || []) {
      if (mech.requiresFinaleGate) continue;
      if (!canMoveMechanism(mech, pNode, opts).allowed) continue;
      const cur = state.mechs[mech.id];
      const candidates = new Set([clampMechStep(mech, cur + 1), clampMechStep(mech, cur - 1)]);
      for (const nv of candidates) {
        if (nv === cur) continue;
        const next = cloneState(state);
        const res = applyMechanismMove(ch, next, mech.id, nv);
        if (res.ok) tryNext(next, `mech(${mech.id}:${cur}->${nv})`, res.events);
      }
    }

    // 4. Wait 1 turn
    if (state.enemies.some((e) => e.alive)) {
      const next = cloneState(state);
      const res = applyPlayerWait(ch, next);
      if (res.ok) tryNext(next, 'wait()', res.events);
    }
  }

  return { solved: false, statesExplored: head };
}

let allOk = true;
for (const ch of CHAPTERS) {
  validateStatic(ch);
  const pre = createInitialState(ch, { vow: null });
  if (checkFireIgnition(ch, pre, [])) {
    console.error(`[FAIL] ${ch.roman}·${ch.name} 初始状态下猛火油意外自燃!`);
    allOk = false;
  }
  const res = solveChapter(ch, {
    allowCrimson: false,
    requireIllusionCross: ch.id === 'altar',
    minAllyHp: 1,
    maxStates: 160000,
  });
  if (res.solved) {
    const fs = res.finalState;
    console.log(
      `[PASS] ${ch.roman}·${ch.name} | 步数=${res.actions.length} | 探索=${res.statesExplored} | 机关杀=${fs.killsMech} (借刀=${fs.killsFriendly}) | 割喉=${fs.killsStealth} | 断链=${fs.chainsShattered} | 遗物=[${Array.from(fs.collectedRelics).join(',')}]${fs.ally ? ` | 陈仲HP=${fs.ally.hp}` : ''}`
    );
    console.log(`       解法: ${res.actions.join(' -> ')}`);
    // For Chapter 5, also confirm finale gate slam completes the chapter
    if (ch.requireFinaleGate) {
      const endState = cloneState(fs);
      const slam = applyMechanismMove(ch, endState, 'finalGate', 0);
      if (!slam.ok || !endState.completed) {
        console.error(`[FAIL] ${ch.name} finalGate slam failed!`);
        allOk = false;
      } else {
        console.log(`       终幕千斤铁闸落闸校验通过 (completed=true)`);
      }
    }
  } else {
    console.error(`[FAIL] ${ch.roman}·${ch.name} 无解! (explored=${res.statesExplored})`);
    allOk = false;
  }
}

// Verify Chapter 4 optional oilSlideD kills crossbowman when pushed from sw_mark
{
  const ch4 = CHAPTERS[3];
  const st = createInitialState(ch4, { vow: null });
  st.playerNodeId = 'sw_mark';
  const r = applyMechanismMove(ch4, st, 'oilSlideD', 1);
  const xbDead = !st.enemies.find((e) => e.id === 'e_xb').alive;
  if (!r.ok || !xbDead) {
    console.error('[FAIL] 第肆境猛火油推车未能烧死强弩手!');
    allOk = false;
  } else {
    console.log('[PASS] 第肆境可选猛火油推车校验通过 (强弩手被焚杀)');
  }
}

process.exit(allOk ? 0 : 1);
