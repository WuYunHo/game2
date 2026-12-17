/**
 * 《残唐烬 · 折塔问心》主入口
 * 串联三层氛围管线、实景绞盘/心象视错觉引擎、同步回合叙事控制器与暗玉鎏金 UI。
 */
import { AtmosphereLayer } from './art/AtmosphereLayer.js';
import { VOW_TINTS } from './art/Palettes.js';
import { MonumentAudio } from './audio/MonumentAudio.js';
import { DIALOGUES, RELICS, VOW_PASSIVES, buildFinaleVerdict } from './data/StoryData.js';
import { MonumentEngine } from './engine/MonumentEngine.js';
import { CHAPTERS } from './levels/Chapters.js';
import { NarrativeUI } from './ui/NarrativeUI.js';

const CORNER_SVG = `
<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M2 58V12C2 6.5 6.5 2 12 2H58" stroke="#E9D6A9" stroke-width="1.2" stroke-opacity="0.85"/>
  <path d="M8 46V16C8 11.6 11.6 8 16 8H46" stroke="#CBB07A" stroke-width="0.9" stroke-opacity="0.55"/>
  <path d="M12 12C18 12 22 16 22 22C16 22 12 18 12 12Z" stroke="#F3E4BE" stroke-width="1"/>
  <rect x="6" y="6" width="4" height="4" transform="rotate(45 8 8)" fill="#F3E4BE"/>
</svg>`;

const CREST_SVG = `
<svg viewBox="0 0 110 26" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M4 13H40M70 13H106" stroke="#E9D6A9" stroke-width="1" stroke-opacity="0.65"/>
  <path d="M55 2L65 13L55 24L45 13L55 2Z" fill="#0B0E13" stroke="#F3E4BE" stroke-width="1.2"/>
  <path d="M55 6.5L60.5 13L55 19.5L49.5 13L55 6.5Z" fill="#F3E4BE" fill-opacity="0.9"/>
  <circle cx="38" cy="13" r="2" fill="#CBB07A"/>
  <circle cx="72" cy="13" r="2" fill="#CBB07A"/>
</svg>`;

const EMBLEM_SVG = `
<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="50" cy="50" r="42" stroke="#E9D6A9" stroke-width="0.9" stroke-opacity="0.45" stroke-dasharray="3 4"/>
  <path d="M50 6L94 50L50 94L6 50L50 6Z" stroke="#E9D6A9" stroke-width="1.1" stroke-opacity="0.72"/>
  <path d="M50 18L82 50L50 82L18 50L50 18Z" stroke="#F3E4BE" stroke-width="1.2"/>
  <path d="M50 12V88" stroke="#B34B3C" stroke-width="1.4" stroke-opacity="0.8"/>
  <path d="M50 40L60 50L50 60L40 50L50 40Z" fill="#F3E4BE"/>
  <circle cx="50" cy="10" r="2.2" fill="#F3E4BE"/>
  <circle cx="50" cy="90" r="2.2" fill="#F3E4BE"/>
</svg>`;

function injectFiligreeSvgs() {
  document.querySelectorAll('.filigree-corner').forEach((n) => (n.innerHTML = CORNER_SVG));
  document.querySelectorAll('.modal-crest').forEach((n) => (n.innerHTML = CREST_SVG));
  const emblem = document.getElementById('title-emblem');
  if (emblem) emblem.innerHTML = EMBLEM_SVG;
}

const el = {
  bgCanvas: document.getElementById('bg-canvas'),
  sceneCanvas: document.getElementById('scene-canvas'),
  fxCanvas: document.getElementById('fx-canvas'),
  letterboxTop: document.getElementById('letterbox-top'),
  letterboxBottom: document.getElementById('letterbox-bottom'),
  titleCurtain: document.getElementById('title-curtain'),
  btnEnterWorld: document.getElementById('btn-enter-world'),
  hudLayer: document.getElementById('hud-layer'),
  hudChapterKicker: document.getElementById('hud-chapter-kicker'),
  hudModeBadge: document.getElementById('hud-mode-badge'),
  hudLocName: document.getElementById('hud-loc-name'),
  hudLocSub: document.getElementById('hud-loc-sub'),
  hudSeals: document.getElementById('hud-seals'),
  hudWhisper: document.getElementById('hud-whisper'),
  hudWhisperText: document.getElementById('hud-whisper-text'),
  chapterTrail: document.getElementById('chapter-trail'),
  btnRelics: document.getElementById('btn-relics'),
  btnHint: document.getElementById('btn-hint'),
  btnReset: document.getElementById('btn-reset'),
  btnAudio: document.getElementById('btn-audio'),
  audioIcon: document.getElementById('audio-icon'),
  hintBanner: document.getElementById('hint-banner'),
  hintText: document.getElementById('hint-text'),
  btnCloseHint: document.getElementById('btn-close-hint'),
  sacredToast: document.getElementById('sacred-toast'),
  toastText: document.getElementById('toast-text'),
  areaCard: document.getElementById('area-card'),
  areaChapter: document.getElementById('area-chapter'),
  areaTitle: document.getElementById('area-title'),
  areaQuote: document.getElementById('area-quote'),
  clearOverlay: document.getElementById('clear-overlay'),
  clearKicker: document.getElementById('clear-kicker'),
  clearTitle: document.getElementById('clear-title'),
  clearQuote: document.getElementById('clear-quote'),
  vowSection: document.getElementById('vow-section'),
  vowGrid: document.getElementById('vow-grid'),
  vowChosenNote: document.getElementById('vow-chosen-note'),
  verdictSection: document.getElementById('verdict-section'),
  verdictTitle: document.getElementById('verdict-title'),
  verdictStats: document.getElementById('verdict-stats'),
  btnNextChapter: document.getElementById('btn-next-chapter'),
  btnNextLabel: document.getElementById('btn-next-label'),
  btnStayChapter: document.getElementById('btn-stay-chapter'),
  transitionVeil: document.getElementById('transition-veil'),
  veilChapter: document.getElementById('veil-chapter'),
  veilName: document.getElementById('veil-name'),
  // Tactical dock
  hudTurnPill: document.getElementById('hud-turn-pill'),
  hudTurnText: document.getElementById('hud-turn-text'),
  hudEnemyText: document.getElementById('hud-enemy-text'),
  hudAllyWrap: document.getElementById('hud-ally-wrap'),
  hudAllyText: document.getElementById('hud-ally-text'),
  btnCrimson: document.getElementById('btn-crimson'),
  crimsonCount: document.getElementById('crimson-count'),
  btnPebble: document.getElementById('btn-pebble'),
  pebbleCount: document.getElementById('pebble-count'),
  btnWait: document.getElementById('btn-wait'),
  btnUndo: document.getElementById('btn-undo'),
  // Death quick retry
  btnDeathUndo: document.getElementById('btn-death-undo'),
  btnDeathReset: document.getElementById('btn-death-reset'),
  // Finale gate track
  gateTrack: document.getElementById('finale-gate-track'),
};

injectFiligreeSvgs();

const audio = new MonumentAudio();
const atmosphere = new AtmosphereLayer(el.bgCanvas, el.fxCanvas);
const narrative = new NarrativeUI(audio);

let currentChapterIdx = 0;
let started = false;
let transitioning = false;
let hintVisible = false;
let peekActive = false;
let hoverHintStr = '';
let selectedVowId = null;
let totalRage = 0;
let firstBloodShown = false;
const unlockedRelics = new Set(['plaque']);
const clearedChapters = new Set();
const chapterStats = {}; // chapterId -> { turn, killsMech, killsStealth, killsCrimson }
let areaCardTimer = null;
let toastTimer = null;
let clearModalOpen = false;
let isDeadModal = false;

narrative.setUnlockedRelics(unlockedRelics);

function getAggregateStats() {
  const out = { turn: 0, killsMech: 0, killsStealth: 0, killsCrimson: 0 };
  for (const s of Object.values(chapterStats)) {
    out.turn += s.turn || 0;
    out.killsMech += s.killsMech || 0;
    out.killsStealth += s.killsStealth || 0;
    out.killsCrimson += s.killsCrimson || 0;
  }
  return out;
}

function refreshWhisper() {
  let msg = hoverHintStr;
  if (peekActive) {
    msg = engine.state?.allowIllusions
      ? '观象 · 视错觉破除，松手归位'
      : selectedVowId === 'guardian' && engine.state?.enemies.some((e) => e.alive)
      ? '观象 · 心眼预判敌兵未来二步，松手归位'
      : '观象 · 窥破碑阴与暗处，松手归位';
  }
  if (msg) {
    el.hudWhisperText.textContent = msg;
    el.hudWhisper.classList.remove('hidden');
  } else {
    el.hudWhisper.classList.add('hidden');
  }
}

function showToast(text, duration = 2800) {
  el.toastText.textContent = text;
  el.sacredToast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.sacredToast.classList.add('hidden'), duration);
}

function showAreaCard(chapter) {
  el.areaChapter.textContent = chapter.chapterTag;
  el.areaTitle.textContent = chapter.name;
  el.areaQuote.textContent = chapter.quote;
  el.areaCard.classList.remove('hidden');
  clearTimeout(areaCardTimer);
  areaCardTimer = setTimeout(() => el.areaCard.classList.add('hidden'), 3200);
}

function renderTrail() {
  el.chapterTrail.innerHTML = '';
  CHAPTERS.forEach((ch, idx) => {
    if (idx > 0) {
      const line = document.createElement('span');
      line.className = 'trail-line';
      el.chapterTrail.appendChild(line);
    }
    const btn = document.createElement('button');
    btn.className = 'trail-node';
    if (idx === currentChapterIdx) btn.classList.add('current');
    else if (clearedChapters.has(ch.id)) btn.classList.add('cleared');
    btn.textContent = `${ch.roman}·${ch.shortName}`;
    btn.title = `前往 ${ch.chapterTag} · ${ch.name}`;
    btn.addEventListener('click', () => {
      if (idx === currentChapterIdx || transitioning) return;
      audio.playUi('soft');
      goToChapter(idx, true);
    });
    el.chapterTrail.appendChild(btn);
  });
}

function renderSeals(chapter, litSet) {
  const switchIds = Array.from(
    new Set(chapter.blocks.filter((b) => b.type === 'switch' && b.switchId).map((b) => b.switchId))
  );
  el.hudSeals.innerHTML = '';
  switchIds.forEach((sid, i) => {
    const item = document.createElement('span');
    item.className = `seal-item${litSet.has(sid) ? ' lit' : ''}`;
    const label = switchIds.length === 1 ? '镇心石印' : `石印 ${['壹', '贰', '叁'][i] || i + 1}`;
    item.innerHTML = `<span class="seal-diamond"></span><span>${label}</span>`;
    el.hudSeals.appendChild(item);
  });
}

function updateHudForChapter(chapter) {
  el.hudChapterKicker.textContent = chapter.chapterTag;
  el.hudLocName.textContent = chapter.name;
  el.hudLocSub.textContent = chapter.subtitle;
  el.hintText.textContent = chapter.hint;
  setHintVisible(false);
  renderTrail();
  renderSeals(chapter, new Set());
}

function setHintVisible(flag) {
  hintVisible = flag;
  el.hintBanner.classList.toggle('hidden', !flag);
  el.btnHint.classList.toggle('active', flag);
}

function syncTacticalHud(snap) {
  const ch = CHAPTERS[currentChapterIdx];
  renderSeals(ch, snap.switches);

  // Mode badge (Real vs Heartscape)
  if (snap.allowIllusions) {
    el.hudModeBadge.textContent = '心象 · 视错觉既启';
    el.hudModeBadge.classList.add('heartscape');
  } else if (snap.finaleGateReady) {
    el.hudModeBadge.textContent = '终幕 · 亲手落闸';
    el.hudModeBadge.classList.remove('heartscape');
  } else {
    el.hudModeBadge.textContent = '实景 · 铁链绞盘';
    el.hudModeBadge.classList.remove('heartscape');
  }

  const inCombat = snap.livingEnemies > 0;
  el.hudTurnPill.classList.toggle('hidden', !inCombat && snap.turn === 0);
  el.hudTurnText.textContent = `第 ${snap.turn} 动`;
  el.hudEnemyText.textContent = inCombat ? `敌 ${snap.livingEnemies}` : '已肃清';
  el.hudEnemyText.classList.toggle('cleared', !inCombat);

  if (snap.allyActive && snap.allyHp !== null) {
    el.hudAllyWrap.classList.remove('hidden');
    el.hudAllyText.textContent = `陈仲 ${snap.allyHp}/2`;
    el.hudAllyText.classList.toggle('danger', snap.allyHp <= 1);
  } else {
    el.hudAllyWrap.classList.add('hidden');
  }

  el.btnWait.classList.toggle('hidden', !inCombat || snap.finaleGateReady);
  el.btnUndo.classList.toggle('hidden', snap.undoCount === 0 || snap.finaleGateReady);

  const showCrimson = snap.crimsonUnlocked && inCombat && !snap.finaleGateReady;
  el.btnCrimson.classList.toggle('hidden', !showCrimson);
  el.btnCrimson.classList.toggle('active', snap.crimsonArmed);
  el.btnCrimson.disabled = snap.crimsonLeft <= 0;
  el.crimsonCount.textContent = String(snap.crimsonLeft);

  const showPebble = selectedVowId === 'godless' && ch.vowPassiveUnlocked && inCombat && !snap.finaleGateReady;
  el.btnPebble.classList.toggle('hidden', !showPebble);
  el.btnPebble.classList.toggle('active', snap.pebbleArmed);
  el.btnPebble.disabled = snap.pebbleLeft <= 0;
  el.pebbleCount.textContent = String(snap.pebbleLeft);

  chapterStats[ch.id] = { turn: snap.turn, ...snap.stats };
}

function renderVowChoices() {
  el.vowGrid.innerHTML = '';
  Object.values(VOW_TINTS).forEach((vow) => {
    const passive = VOW_PASSIVES[vow.id];
    const card = document.createElement('button');
    card.className = `vow-card${selectedVowId === vow.id ? ' selected' : ''}`;
    card.innerHTML = `
      <div class="vow-swatch" style="background:${vow.goldHex};box-shadow:0 0 10px ${vow.rayHex};"></div>
      <div class="vow-name">${vow.name}</div>
      <div class="vow-tint">${vow.label}</div>
      <div class="vow-passive-name">${passive.ability}</div>
      <div class="vow-passive-desc">${passive.desc}</div>
    `;
    card.addEventListener('click', () => {
      selectedVowId = vow.id;
      engine.setVow(vow.id);
      audio.playVowInscribe(vow.id);
      el.vowChosenNote.textContent = `${vow.quote} —— 已铭记「${vow.name}」`;
      el.vowChosenNote.classList.remove('hidden');
      renderVowChoices();
    });
    el.vowGrid.appendChild(card);
  });
}

function openClearModal(chapter) {
  clearedChapters.add(chapter.id);
  clearModalOpen = true;
  renderTrail();
  document.body.classList.add('cinema-mode');
  engine.setInteractive(false);
  narrative.setFinaleGateVisible(false);

  const isFinal = chapter.index === CHAPTERS.length - 1;
  const hasVow = Boolean(chapter.hasVowChoice);

  if (isFinal) {
    const stats = getAggregateStats();
    const verdict = buildFinaleVerdict({ vow: selectedVowId, totalRage, stats, relicCount: unlockedRelics.size });
    el.clearKicker.textContent = '残唐烬 · 第一折 完';
    el.clearTitle.textContent = verdict.title;
    el.clearQuote.textContent = verdict.line;
    el.vowSection.classList.add('hidden');
    el.verdictSection.classList.remove('hidden');
    el.verdictTitle.textContent = `${verdict.title} · ${verdict.vowName}`;
    el.verdictStats.innerHTML = `
      <div class="vstat"><span>总计步数</span><strong>${stats.turn} 动</strong></div>
      <div class="vstat"><span>机关杀敌</span><strong>${stats.killsMech} 人</strong></div>
      <div class="vstat"><span>暗杀割喉</span><strong>${stats.killsStealth} 人</strong></div>
      <div class="vstat"><span>赤髓煞</span><strong class="${totalRage > 0 ? 'crimson-txt' : ''}">${totalRage} 次</strong></div>
      <div class="vstat"><span>遗物收录</span><strong>${verdict.relicCount}/${verdict.totalRelics}</strong></div>
      <div class="vstat"><span>所立心境</span><strong>${verdict.vowName}</strong></div>
    `;
    el.btnNextLabel.textContent = '重 游 初 境';
  } else if (hasVow) {
    el.clearKicker.textContent = `第${chapter.roman}境 · 心象既明`;
    el.clearTitle.textContent = chapter.name;
    el.clearQuote.textContent = chapter.clearQuote || chapter.quote;
    el.verdictSection.classList.add('hidden');
    el.vowSection.classList.remove('hidden');
    renderVowChoices();
    const next = CHAPTERS[chapter.index + 1];
    el.btnNextLabel.textContent = `步入 · ${next.shortName}`;
  } else {
    el.clearKicker.textContent = `第${chapter.roman}境 · 残局既破`;
    el.clearTitle.textContent = chapter.name;
    el.clearQuote.textContent = chapter.clearQuote || chapter.quote;
    el.vowSection.classList.add('hidden');
    el.verdictSection.classList.add('hidden');
    const next = CHAPTERS[chapter.index + 1];
    el.btnNextLabel.textContent = `步入 · ${next.shortName}`;
  }
  el.clearOverlay.classList.remove('hidden');
}

function closeClearModal() {
  clearModalOpen = false;
  el.clearOverlay.classList.add('hidden');
  document.body.classList.remove('cinema-mode');
  el.letterboxTop.style.height = '';
  el.letterboxBottom.style.height = '';
}

async function handleStoryTrigger(triggerId) {
  switch (triggerId) {
    case 'ch1_lantern':
      narrative.showWhisper('“记住，人不是牲口。” 东侧断阶破雾升起。', '沈玄度 · 绝笔', 4200);
      break;
    case 'ch2_lamp':
      narrative.showWhisper('长明灯续燃，暖光漫过供案——也照亮了墙角啃剩的枯骨。', '残香古祠', 4400);
      break;
    case 'ch2_mural':
      narrative.showWhisper('砖缝里的残卷写着「天祐四义」与「雁门」。东侧佛阶已启。', '雁门残卷', 4400);
      break;
    case 'ch3_shatter':
      if (!engine.seenDialogues.has('ch3_shatter')) {
        engine.seenDialogues.add('ch3_shatter');
        engine.setInteractive(false);
        await new Promise((r) => setTimeout(r, 680));
        await narrative.playDialogue(DIALOGUES.ch3_shatter);
        engine.setInteractive(true);
      }
      break;
    case 'ch3_echo_master':
      narrative.showWhisper('“阿幺，别回头！往江里跳——” 东侧心象桥显现。', '沈玄度 · 残影', 4600);
      break;
    case 'ch3_echo_pei':
      narrative.showWhisper('“你谁都救不了，就像沈玄度当年一样。” 残佛天阶升起。', '裴烬雪 · 残影', 4600, 'crimson');
      break;
    case 'ch4_cart':
      narrative.showWhisper('“人血、腐骨、曼陀罗。大梁喂给死士的不是粮。”', '赤髓残药囊', 4600, 'crimson');
      break;
    case 'ch4_mark':
      narrative.showWhisper('“老幺，往前。别点太亮的火。” 荒庙石阶已启。', '三师兄暗号', 4400);
      break;
    case 'ch5_blade':
      narrative.showWhisper('刻意插在铁链够不着的地方——他怕自己毒发发疯伤人。', '卷刃朴刀', 4600);
      break;
    case 'ch5_reunion':
      if (!engine.seenDialogues.has('ch5_reunion')) {
        engine.seenDialogues.add('ch5_reunion');
        engine.setInteractive(false);
        await narrative.playDialogue(DIALOGUES.ch5_reunion(selectedVowId, totalRage), {
          onAction: (act) => engine.triggerDialogueAction(act),
          onChoice: (eff) => engine.triggerDialogueAction(eff),
        });
        engine.startSiege();
        engine.setInteractive(true);
      } else {
        engine.startSiege();
      }
      break;
    default:
      break;
  }
}

const engine = new MonumentEngine(el.sceneCanvas, atmosphere, audio, {
  onHoverHint(str) {
    hoverHintStr = str;
    refreshWhisper();
  },
  onPeekChange(active) {
    peekActive = active;
    refreshWhisper();
  },
  onToast(text) {
    showToast(text);
  },
  onWhisper(text, speaker, duration, tone) {
    narrative.showWhisper(text, speaker, duration, tone);
  },
  onStateChange(snap) {
    syncTacticalHud(snap);
  },
  onSwitchActivated() {
    showToast('镇心石印已启 · 暗阶升起', 2400);
  },
  onRelicCollected(relicId) {
    unlockedRelics.add(relicId);
    narrative.setUnlockedRelics(unlockedRelics, relicId);
    const r = RELICS[relicId];
    if (r) showToast(`拾得遗物【${r.name}】 · 按 I 细阅`, 3200);
  },
  onChainsShatter() {
    showToast('赤髓毒发 · 铁链尽断 · 心象视错觉已启', 3800);
  },
  onIllusionConnect() {
    narrative.showWhisper('“换一寸光景，断崖便成了路。”', '心象', 3000);
  },
  onStoryTrigger(id) {
    handleStoryTrigger(id);
  },
  onEnemyKilled(ev) {
    if (ev.cause === 'friendly_fire') {
      narrative.showWhisper('借刀杀人——强弩穿透了他自己的同袍。', '荒野杀局', 3600, 'crimson');
    } else if (ev.cause === 'fire') {
      narrative.showWhisper('猛火油吞没了重甲。烈焰之下，众生平等。', '烈火', 3400, 'crimson');
    } else if (ev.cause === 'crush') {
      narrative.showWhisper('鎏金镇柱轰然砸落，闷响震落半梁尘灰。', '机关杀', 3400);
    } else if (ev.cause === 'fall') {
      narrative.showWhisper('铁甲撞击深谷的回声，很久才停。', '坠崖', 3200);
    } else if (ev.cause === 'crimson') {
      narrative.showWhisper('黑血涌上眼底。这一刀太快，也太痛快了。', '赤髓煞', 3800, 'crimson');
    } else if (ev.cause === 'stealth' && !firstBloodShown) {
      firstBloodShown = true;
      narrative.showWhisper('他腰牌上刻着「蔡州」。也是个刚被抓来的庄稼汉。', '首杀', 4800);
    }
  },
  onRageDelta(delta) {
    totalRage = Math.max(0, totalRage + delta);
    engine.setTotalRage(totalRage);
  },
  onDeathState(reason) {
    if (reason) {
      isDeadModal = true;
      narrative.showDeath(reason);
    } else {
      isDeadModal = false;
      narrative.hideDeath();
    }
  },
  async onFinaleGateReady() {
    engine.setInteractive(false);
    await new Promise((r) => setTimeout(r, 750));
    await narrative.playDialogue(DIALOGUES.ch5_pre_gate);
    narrative.setFinaleGateVisible(true, 0);
    engine.setInteractive(true);
    narrative.showWhisper('按住千斤铁闸（或右侧滑轨）向下拖拽到底，将他关在火光彼端。', '终幕', 6000);
  },
  onFinaleGateProgress(p) {
    narrative.updateFinaleGateProgress(p);
    const h = Math.round(p * 110);
    el.letterboxTop.style.height = `${h}px`;
    el.letterboxBottom.style.height = `${h}px`;
  },
  onFinaleGateSlammed(chapter) {
    narrative.setFinaleGateVisible(false);
    narrative.hideWhisper();
    engine.setInteractive(false);
    el.letterboxTop.style.height = '50vh';
    el.letterboxBottom.style.height = '50vh';
    setTimeout(() => {
      el.letterboxTop.style.height = '';
      el.letterboxBottom.style.height = '';
      openClearModal(chapter);
    }, 1050);
  },
  onChapterComplete(chapter) {
    openClearModal(chapter);
  },
});

async function goToChapter(idx, withVeil = true, keepVisitedStory = false) {
  if (transitioning) return;
  transitioning = true;
  closeClearModal();
  narrative.hideDeath();
  narrative.hideWhisper();
  narrative.setFinaleGateVisible(false);
  isDeadModal = false;

  const ch = CHAPTERS[idx];
  currentChapterIdx = idx;

  if (withVeil) {
    el.veilChapter.textContent = ch.chapterTag;
    el.veilName.textContent = ch.name;
    el.transitionVeil.classList.remove('hidden');
    await new Promise((r) => setTimeout(r, 560));
  }

  // When resetting a chapter in place, refund crimson rage spent during that aborted attempt
  if (keepVisitedStory && engine.state && engine.state.killsCrimson > 0) {
    totalRage = Math.max(0, totalRage - engine.state.killsCrimson);
  }
  engine.loadChapter(ch, { vow: selectedVowId, totalRage, keepVisitedStory });
  updateHudForChapter(ch);
  hoverHintStr = '';
  peekActive = false;
  refreshWhisper();

  if (withVeil) {
    await new Promise((r) => setTimeout(r, 220));
    el.transitionVeil.classList.add('hidden');
    await new Promise((r) => setTimeout(r, 280));
  }

  transitioning = false;
  if (started) {
    engine.setInteractive(true);
    audio.playChapterReveal(ch.realm);
    showAreaCard(ch);
    if (ch.entryWhisper && !keepVisitedStory) {
      setTimeout(() => {
        if (currentChapterIdx === ch.index && !narrative.isDialogueOpen) {
          narrative.showWhisper(ch.entryWhisper.text, ch.entryWhisper.speaker, 4600);
        }
      }, 1400);
    }
  }
}

// Wire Finale Gate Vertical Drag Track
let gateTrackDragging = false;
function updateGateFromClientY(clientY, commit = false) {
  const rect = el.gateTrack.getBoundingClientRect();
  const p = (clientY - rect.top) / Math.max(1, rect.height);
  engine.setFinaleGateNormalized(p, commit);
}
el.gateTrack?.addEventListener('pointerdown', (e) => {
  gateTrackDragging = true;
  el.gateTrack.setPointerCapture?.(e.pointerId);
  updateGateFromClientY(e.clientY, false);
});
window.addEventListener('pointermove', (e) => {
  if (!gateTrackDragging) return;
  updateGateFromClientY(e.clientY, false);
});
window.addEventListener('pointerup', (e) => {
  if (!gateTrackDragging) return;
  gateTrackDragging = false;
  updateGateFromClientY(e.clientY, true);
});

// Wire HUD Buttons
el.btnEnterWorld.addEventListener('click', () => {
  if (started) return;
  started = true;
  audio.playStart();
  const ch = CHAPTERS[currentChapterIdx];
  audio.setRealm(ch.realm);
  el.titleCurtain.classList.add('hidden');
  el.hudLayer.classList.remove('hidden');
  engine.setInteractive(true);
  setTimeout(() => showAreaCard(ch), 380);
  if (ch.entryWhisper) {
    setTimeout(() => narrative.showWhisper(ch.entryWhisper.text, ch.entryWhisper.speaker, 4800), 2100);
  }
});

el.btnRelics.addEventListener('click', () => {
  if (!started || narrative.isDialogueOpen) return;
  el.areaCard.classList.add('hidden');
  narrative.setRelicsOpen(!narrative.isRelicsOpen);
});
el.btnHint.addEventListener('click', () => {
  audio.playUi('soft');
  setHintVisible(!hintVisible);
});
el.btnCloseHint.addEventListener('click', () => {
  audio.playUi('soft');
  setHintVisible(false);
});
el.btnReset.addEventListener('click', () => {
  if (!started || transitioning || narrative.isDialogueOpen) return;
  audio.playUi('soft');
  goToChapter(currentChapterIdx, false, true);
  showToast('本境残局已重塑', 1800);
});
el.btnAudio.addEventListener('click', () => {
  const muted = audio.toggleMute();
  el.audioIcon.textContent = muted ? '静' : '声';
  el.btnAudio.classList.toggle('muted', muted);
  if (!muted) audio.setRealm(CHAPTERS[currentChapterIdx].realm);
});

el.btnCrimson.addEventListener('click', () => engine.toggleCrimson());
el.btnPebble.addEventListener('click', () => engine.togglePebble());
el.btnWait.addEventListener('click', () => engine.waitTurn());
el.btnUndo.addEventListener('click', () => engine.undo());
el.btnDeathUndo.addEventListener('click', () => engine.undo());
el.btnDeathReset.addEventListener('click', () => goToChapter(currentChapterIdx, false, true));

el.btnNextChapter.addEventListener('click', () => {
  const ch = CHAPTERS[currentChapterIdx];
  if (ch.hasVowChoice && !selectedVowId) {
    // Default softly to guardian if player clicks without picking, or prompt!
    showToast('请先择定一道心境', 2200);
    return;
  }
  audio.playUi('soft');
  const nextIdx = (currentChapterIdx + 1) % CHAPTERS.length;
  if (nextIdx === 0 && currentChapterIdx === CHAPTERS.length - 1) {
    // Full restart after finishing Chapter 5
    totalRage = 0;
    selectedVowId = null;
    atmosphere.setVowTint(null);
    for (const k of Object.keys(chapterStats)) delete chapterStats[k];
  }
  goToChapter(nextIdx, true);
});
el.btnStayChapter.addEventListener('click', () => {
  audio.playUi('soft');
  closeClearModal();
  if (currentChapterIdx === CHAPTERS.length - 1) {
    goToChapter(currentChapterIdx, false, false);
  } else {
    engine.setInteractive(true);
  }
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (!started || transitioning) return;
  if (narrative.isDialogueOpen) {
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      narrative.advanceDialogue();
    }
    return;
  }
  if (isDeadModal) {
    if (e.code === 'KeyZ') engine.undo();
    else if (e.code === 'KeyR') goToChapter(currentChapterIdx, false, true);
    return;
  }
  if (clearModalOpen) return;

  if (e.code === 'KeyI') {
    el.areaCard.classList.add('hidden');
    narrative.setRelicsOpen(!narrative.isRelicsOpen);
  } else if (e.code === 'Escape') {
    if (narrative.isRelicsOpen) narrative.setRelicsOpen(false);
    else if (hintVisible) setHintVisible(false);
  } else if (narrative.isRelicsOpen) {
    return;
  } else if (e.code === 'KeyH') {
    setHintVisible(!hintVisible);
  } else if (e.code === 'KeyR') {
    el.btnReset.click();
  } else if (e.code === 'KeyM') {
    el.btnAudio.click();
  } else if (e.code === 'KeyZ') {
    engine.undo();
  } else if (e.code === 'Space') {
    e.preventDefault();
    engine.waitTurn();
  } else if (e.code === 'KeyF') {
    engine.toggleCrimson();
  } else if (e.code === 'KeyG') {
    engine.togglePebble();
  }
});

// Expose gentle debug hook for verification
window.__CANTANG = { engine, CHAPTERS, goToChapter: (i) => goToChapter(i, false) };

// Boot with live Chapter 1 behind the title curtain
engine.loadChapter(CHAPTERS[0]);
updateHudForChapter(CHAPTERS[0]);
engine.start();
