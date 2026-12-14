/**
 * 唐风暗玉鎏金雕花 UI 控制器
 * - 注入矢量唐风缠枝莲纹 SVG 雕花角饰、开场宝相徽记、对话顶饰
 * - 掌控探索 HUD、4 格快捷遗物栏、场景内交互铭牌
 * - 神像低语电影级逐字显现与分支抉择
 * - 全屏半透明立绘雕花行囊与心境志
 * - 推门电影黑金过场转场
 */

import { RELICS, VOW_RECORDS } from '../world/WorldData.js';

const CORNER_SVG = `
<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M2 58V12C2 6.5 6.5 2 12 2H58" stroke="#E9D6A9" stroke-width="1.2" stroke-opacity="0.85"/>
  <path d="M8 46V16C8 11.6 11.6 8 16 8H46" stroke="#CBB07A" stroke-width="0.9" stroke-opacity="0.55"/>
  <path d="M12 12C18 12 22 16 22 22C16 22 12 18 12 12Z" stroke="#F3E4BE" stroke-width="1"/>
  <path d="M22 11C27 11 31 13.5 34 17C29.5 17.5 25.5 15.5 22 11Z" fill="#E9D6A9" fill-opacity="0.4"/>
  <path d="M11 22C11 27 13.5 31 17 34C17.5 29.5 15.5 25.5 11 22Z" fill="#E9D6A9" fill-opacity="0.4"/>
  <rect x="6" y="6" width="4" height="4" transform="rotate(45 8 8)" fill="#F3E4BE"/>
</svg>
`;

const CREST_SVG = `
<svg viewBox="0 0 110 26" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M4 13H40M70 13H106" stroke="#E9D6A9" stroke-width="1" stroke-opacity="0.65"/>
  <path d="M55 2L65 13L55 24L45 13L55 2Z" fill="#0B0E13" stroke="#F3E4BE" stroke-width="1.2"/>
  <path d="M55 6.5L60.5 13L55 19.5L49.5 13L55 6.5Z" fill="#F3E4BE" fill-opacity="0.9"/>
  <circle cx="38" cy="13" r="2" fill="#CBB07A"/>
  <circle cx="72" cy="13" r="2" fill="#CBB07A"/>
</svg>
`;

const EMBLEM_SVG = `
<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="50" cy="50" r="42" stroke="#E9D6A9" stroke-width="0.9" stroke-opacity="0.45" stroke-dasharray="3 4"/>
  <path d="M50 6L94 50L50 94L6 50L50 6Z" stroke="#E9D6A9" stroke-width="1.1" stroke-opacity="0.72"/>
  <path d="M50 18L82 50L50 82L18 50L50 18Z" stroke="#F3E4BE" stroke-width="1.2"/>
  <path d="M50 24C56 36 64 44 76 50C64 56 56 64 50 76C44 64 36 56 24 50C36 44 44 36 50 24Z" stroke="#F3E4BE" stroke-width="1" fill="#F3E4BE" fill-opacity="0.08"/>
  <path d="M50 40L60 50L50 60L40 50L50 40Z" fill="#F3E4BE"/>
  <circle cx="50" cy="10" r="2.2" fill="#F3E4BE"/>
  <circle cx="50" cy="90" r="2.2" fill="#F3E4BE"/>
  <circle cx="10" cy="50" r="2.2" fill="#F3E4BE"/>
  <circle cx="90" cy="50" r="2.2" fill="#F3E4BE"/>
</svg>
`;

export class UiController {
  constructor(audio) {
    this.audio = audio;
    this.callbacks = {};

    this.el = {
      titleCurtain: document.getElementById('title-curtain'),
      titleEmblem: document.getElementById('title-emblem'),
      btnEnterWorld: document.getElementById('btn-enter-world'),
      hudLayer: document.getElementById('hud-layer'),
      hudLocName: document.getElementById('hud-loc-name'),
      hudLocSub: document.getElementById('hud-loc-sub'),
      hudMapTrail: document.getElementById('hud-map-trail'),
      quickSlots: document.getElementById('quick-slots'),
      btnInventory: document.getElementById('btn-inventory'),
      btnAudio: document.getElementById('btn-audio'),
      audioIcon: document.getElementById('audio-icon'),
      worldPrompt: document.getElementById('world-prompt'),
      promptKey: document.getElementById('prompt-key'),
      promptLabel: document.getElementById('prompt-label'),
      promptSub: document.getElementById('prompt-sub'),
      areaCard: document.getElementById('area-card'),
      areaChapter: document.getElementById('area-chapter'),
      areaTitle: document.getElementById('area-title'),
      areaSubtitle: document.getElementById('area-subtitle'),
      sacredToast: document.getElementById('sacred-toast'),
      toastText: document.getElementById('toast-text'),
      dialogueOverlay: document.getElementById('dialogue-overlay'),
      dialogueBox: document.getElementById('dialogue-box'),
      dlgSpeaker: document.getElementById('dlg-speaker'),
      dlgRole: document.getElementById('dlg-role'),
      dlgText: document.getElementById('dlg-text'),
      dlgGrant: document.getElementById('dlg-grant'),
      dlgChoices: document.getElementById('dlg-choices'),
      dlgContinue: document.getElementById('dlg-continue'),
      inventoryOverlay: document.getElementById('inventory-overlay'),
      invTabs: document.getElementById('inv-tabs'),
      invGrid: document.getElementById('inv-grid'),
      invVowList: document.getElementById('inv-vow-list'),
      btnCloseInv: document.getElementById('btn-close-inv'),
      detailImg: document.getElementById('detail-img'),
      detailRarity: document.getElementById('detail-rarity'),
      detailName: document.getElementById('detail-name'),
      detailSubtitle: document.getElementById('detail-subtitle'),
      detailLore: document.getElementById('detail-lore'),
      detailQuote: document.getElementById('detail-quote'),
      detailExtra: document.getElementById('detail-extra'),
      detailCol: document.getElementById('inv-detail-col'),
      statRelics: document.getElementById('stat-relics'),
      statMaps: document.getElementById('stat-maps'),
      statVow: document.getElementById('stat-vow'),
      transitionVeil: document.getElementById('transition-veil'),
      veilChapter: document.getElementById('veil-chapter'),
      veilName: document.getElementById('veil-name'),
      barHeartFill: document.getElementById('bar-heart-fill'),
      barBreathFill: document.getElementById('bar-breath-fill'),
    };

    // Dialogue state
    this.dlgState = null;
    this.typeTimer = null;
    this.areaCardTimer = null;
    this.toastTimer = null;

    // Inventory state
    this.currentInvTab = 'all';
    this.selectedRelicId = 'plaque';
    this.latestGameState = null;

    this._injectSvgOrnaments();
    this._bindUiEvents();
  }

  _injectSvgOrnaments() {
    document.querySelectorAll('.filigree-corner').forEach((el) => {
      el.innerHTML = CORNER_SVG;
    });
    document.querySelectorAll('.dialogue-crest').forEach((el) => {
      el.innerHTML = CREST_SVG;
    });
    if (this.el.titleEmblem) {
      this.el.titleEmblem.innerHTML = EMBLEM_SVG;
    }
  }

  bindEngineActions({ onStart, onToggleInventory, onClickPrompt, onOpenQuickSlot }) {
    this.callbacks = { onStart, onToggleInventory, onClickPrompt, onOpenQuickSlot };
  }

  _bindUiEvents() {
    this.el.btnEnterWorld.addEventListener('click', () => {
      this.el.titleCurtain.classList.add('hidden');
      this.el.hudLayer.classList.remove('hidden');
      if (this.callbacks.onStart) this.callbacks.onStart();
    });

    this.el.btnInventory.addEventListener('click', () => {
      if (this.callbacks.onToggleInventory) this.callbacks.onToggleInventory();
    });

    this.el.btnCloseInv.addEventListener('click', () => {
      if (this.callbacks.onToggleInventory) this.callbacks.onToggleInventory(false);
    });

    this.el.btnAudio.addEventListener('click', () => {
      this.audio.init();
      const muted = this.audio.toggleMute();
      this.el.btnAudio.classList.toggle('muted', muted);
      this.el.audioIcon.textContent = muted ? '静' : '声';
    });

    this.el.worldPrompt.addEventListener('click', () => {
      if (this.callbacks.onClickPrompt) this.callbacks.onClickPrompt();
    });

    this.el.dialogueBox.addEventListener('click', (e) => {
      if (e.target.closest('.dlg-choice-btn')) return;
      this.advanceDialogue();
    });

    this.el.invTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.inv-tab');
      if (!btn) return;
      this.audio.playUiChime('soft');
      this.currentInvTab = btn.dataset.tab;
      this.el.invTabs.querySelectorAll('.inv-tab').forEach((t) => t.classList.toggle('active', t === btn));
      this._renderInventoryContent();
    });
  }

  syncHud(state, mapCfg) {
    this.latestGameState = state;
    this.el.hudLocName.textContent = mapCfg.name;
    this.el.hudLocSub.textContent = mapCfg.subtitle.split('·').pop().trim();

    // Update top-left symbolic heart & breath glow bars with progression
    const relicPct = 62 + (state.ownedRelics.size / Object.keys(RELICS).length) * 38;
    const breathPct = state.flags.lampLit ? 100 : 86;
    this.el.barHeartFill.style.width = `${Math.round(relicPct)}%`;
    this.el.barBreathFill.style.width = `${breathPct}%`;

    // Update map breadcrumb trail
    this.el.hudMapTrail.querySelectorAll('.trail-node').forEach((node) => {
      const id = node.dataset.map;
      node.classList.toggle('discovered', state.discoveredMaps.has(id));
      node.classList.toggle('current', id === mapCfg.id);
    });

    // Update 4-slot vertical quick bar
    this.el.quickSlots.innerHTML = '';
    state.equippedQuickSlots.forEach((relicId, idx) => {
      const slot = document.createElement('div');
      slot.className = `q-slot ${relicId ? 'filled' : ''}`;
      if (relicId && RELICS[relicId]) {
        slot.title = `${RELICS[relicId].name} (按 ${idx + 1} 检视)`;
        slot.innerHTML = `<img src="${RELICS[relicId].iconPath}" alt="${RELICS[relicId].name}" /><span class="q-slot-idx">${idx + 1}</span>`;
        slot.addEventListener('click', () => {
          if (this.callbacks.onOpenQuickSlot) this.callbacks.onOpenQuickSlot(relicId);
        });
      } else {
        slot.innerHTML = `<span class="q-slot-empty-dot"></span><span class="q-slot-idx">${idx + 1}</span>`;
      }
      this.el.quickSlots.appendChild(slot);
    });
  }

  showPrompt({ x, y, label, subLabel, isDoor }) {
    const clampedX = Math.max(120, Math.min(window.innerWidth - 120, x));
    const clampedY = Math.max(110, Math.min(window.innerHeight - 130, y));
    this.el.worldPrompt.style.left = `${clampedX}px`;
    this.el.worldPrompt.style.top = `${clampedY}px`;
    this.el.promptKey.textContent = isDoor ? 'W / E' : 'E';
    this.el.promptLabel.textContent = label;
    this.el.promptSub.textContent = subLabel || '';
    this.el.worldPrompt.classList.remove('hidden');
  }

  hidePrompt() {
    this.el.worldPrompt.classList.add('hidden');
  }

  showTitleCard(mapCfg) {
    clearTimeout(this.areaCardTimer);
    this.el.areaChapter.textContent = mapCfg.chapterTag;
    this.el.areaTitle.textContent = mapCfg.name;
    this.el.areaSubtitle.textContent = mapCfg.subtitle;
    this.el.areaCard.classList.remove('hidden');
    this.areaCardTimer = setTimeout(() => {
      this.el.areaCard.classList.add('hidden');
    }, 3200);
  }

  showToast(message) {
    clearTimeout(this.toastTimer);
    this.el.toastText.textContent = message;
    this.el.sacredToast.classList.remove('hidden');
    this.toastTimer = setTimeout(() => {
      this.el.sacredToast.classList.add('hidden');
    }, 3400);
  }

  runDoorTransition(targetMapCfg, onMidpoint, onComplete) {
    this.el.veilChapter.textContent = targetMapCfg.chapterTag;
    this.el.veilName.textContent = targetMapCfg.name;
    this.el.transitionVeil.classList.remove('hidden');

    setTimeout(() => {
      if (onMidpoint) onMidpoint();
      setTimeout(() => {
        this.el.transitionVeil.classList.add('hidden');
        if (onComplete) onComplete();
      }, 360);
    }, 640);
  }

  /* ---------------- Dialogue & Deity Whispers ---------------- */
  openDialogue(dlg, hooks) {
    document.body.classList.add('cinema-mode');
    this.dlgState = {
      dlg,
      hooks,
      queue: [...dlg.nodes],
      index: 0,
      typing: false,
      fullText: '',
      granted: false,
      waitingChoice: false,
    };

    this.el.dlgSpeaker.textContent = dlg.speaker;
    this.el.dlgRole.textContent = dlg.role || '';
    this.el.dialogueOverlay.classList.remove('hidden');
    this._showCurrentDialogueNode();
  }

  _showCurrentDialogueNode() {
    const st = this.dlgState;
    if (!st) return;
    const node = st.queue[st.index];
    if (!node) {
      this.closeDialogue();
      return;
    }

    st.fullText = node.text;
    st.typing = true;
    st.waitingChoice = false;

    this.el.dlgText.textContent = '';
    this.el.dlgGrant.classList.add('hidden');
    this.el.dlgChoices.classList.add('hidden');
    this.el.dlgChoices.innerHTML = '';
    this.el.dlgContinue.classList.remove('hidden');

    // Trigger reward/flag once when node with grantText appears
    if (node.grantText && !st.granted) {
      st.granted = true;
      if (st.dlg.setFlag && st.hooks.onSetFlag) st.hooks.onSetFlag(st.dlg.setFlag);
      if (st.dlg.rewardRelic && st.hooks.onGrantRelic) st.hooks.onGrantRelic(st.dlg.rewardRelic);
      this.el.dlgGrant.textContent = node.grantText;
      this.el.dlgGrant.classList.remove('hidden');
    }

    clearInterval(this.typeTimer);
    let charIdx = 0;
    this.typeTimer = setInterval(() => {
      charIdx += 2;
      if (charIdx >= st.fullText.length) {
        this.el.dlgText.textContent = st.fullText;
        clearInterval(this.typeTimer);
        st.typing = false;
        this._revealNodeChoicesIfAny(node);
      } else {
        this.el.dlgText.textContent = st.fullText.slice(0, charIdx);
      }
    }, 26);
  }

  _revealNodeChoicesIfAny(node) {
    const st = this.dlgState;
    if (!st || !node.choices || !node.choices.length) return;

    st.waitingChoice = true;
    this.el.dlgContinue.classList.add('hidden');
    this.el.dlgChoices.innerHTML = '';

    node.choices.forEach((choice) => {
      const btn = document.createElement('button');
      btn.className = 'dlg-choice-btn';
      btn.textContent = choice.label;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.audio.playUiChime('open');
        if (choice.vow && st.hooks.onChooseVow) {
          st.hooks.onChooseVow(choice.vow);
        }
        // Append choice response nodes and advance
        const responseNodes = (choice.response || []).map((text) => ({ text }));
        st.queue = [...st.queue.slice(0, st.index + 1), ...responseNodes];
        st.waitingChoice = false;
        st.index += 1;
        this._showCurrentDialogueNode();
      });
      this.el.dlgChoices.appendChild(btn);
    });
    this.el.dlgChoices.classList.remove('hidden');
  }

  advanceDialogue() {
    const st = this.dlgState;
    if (!st) return;

    if (st.typing) {
      clearInterval(this.typeTimer);
      this.el.dlgText.textContent = st.fullText;
      st.typing = false;
      this._revealNodeChoicesIfAny(st.queue[st.index]);
      return;
    }

    if (st.waitingChoice) return;

    this.audio.playUiChime('soft');
    st.index += 1;
    if (st.index >= st.queue.length) {
      this.closeDialogue();
    } else {
      this._showCurrentDialogueNode();
    }
  }

  closeDialogue() {
    clearInterval(this.typeTimer);
    document.body.classList.remove('cinema-mode');
    this.el.dialogueOverlay.classList.add('hidden');
    const hooks = this.dlgState ? this.dlgState.hooks : null;
    this.dlgState = null;
    if (hooks && hooks.onClose) hooks.onClose();
  }

  /* ---------------- Full-Screen Filigree Inventory ---------------- */
  openInventory(state, focusRelicId = null) {
    this.latestGameState = state;
    if (focusRelicId && RELICS[focusRelicId]) {
      this.selectedRelicId = focusRelicId;
      this.currentInvTab = 'all';
      this.el.invTabs.querySelectorAll('.inv-tab').forEach((t) => {
        t.classList.toggle('active', t.dataset.tab === 'all');
      });
    }
    this._renderInventoryContent();
    this.el.inventoryOverlay.classList.remove('hidden');
  }

  closeInventory() {
    this.el.inventoryOverlay.classList.add('hidden');
  }

  _renderInventoryContent() {
    const state = this.latestGameState;
    if (!state) return;

    this.el.statRelics.textContent = `${state.ownedRelics.size} / ${Object.keys(RELICS).length}`;
    this.el.statMaps.textContent = `${state.discoveredMaps.size} / 3`;
    this.el.statVow.textContent = state.activeVow ? VOW_RECORDS[state.activeVow].title.replace('心境 · ', '') : '尚未问心';

    if (this.currentInvTab === 'vow') {
      this.el.invGrid.classList.add('hidden');
      this.el.invVowList.classList.remove('hidden');
      this.el.invVowList.innerHTML = '';

      const allVows = Object.values(VOW_RECORDS);
      if (state.vowsUnlocked.size === 0) {
        const empty = document.createElement('div');
        empty.className = 'vow-card';
        empty.innerHTML = `
          <div class="vow-card-title">尚未向天光问心</div>
          <div class="vow-card-desc">穿过苍柏残径与残香古祠，前往深处的「断唐祭坛」，在晚唐镇世巨像前聆听天光低语，即可铭刻你的乱世心境。</div>
        `;
        this.el.invVowList.appendChild(empty);
      } else {
        allVows.forEach((v) => {
          if (!state.vowsUnlocked.has(v.id)) return;
          const card = document.createElement('div');
          card.className = `vow-card ${state.activeVow === v.id ? 'active' : ''}`;
          card.innerHTML = `
            <div class="vow-card-title">${v.title}${state.activeVow === v.id ? ' · 当前共鸣' : ''}</div>
            <div class="vow-card-sub">${v.subtitle}</div>
            <div class="vow-card-desc">${v.description}</div>
          `;
          this.el.invVowList.appendChild(card);
        });
      }
      this._renderRelicDetail(this.selectedRelicId);
      return;
    }

    this.el.invVowList.classList.add('hidden');
    this.el.invGrid.classList.remove('hidden');
    this.el.invGrid.innerHTML = '';

    const allRelics = Object.values(RELICS).filter((r) => {
      if (this.currentInvTab === 'all') return true;
      if (this.currentInvTab === 'relic') return r.category === 'relic' || r.category === 'vessel';
      return r.category === this.currentInvTab;
    });

    // Always render 8 delicate filigree grid slots (4x2) for balanced museum composition
    const totalSlots = 8;
    for (let i = 0; i < totalSlots; i++) {
      const relic = allRelics[i];
      const cell = document.createElement('div');

      if (relic && state.ownedRelics.has(relic.id)) {
        cell.className = `inv-cell owned ${this.selectedRelicId === relic.id ? 'selected' : ''}`;
        cell.innerHTML = `
          <img src="${relic.iconPath}" alt="${relic.name}" />
          <span class="inv-cell-name">${relic.name}</span>
        `;
        cell.addEventListener('click', () => {
          this.audio.playUiChime('soft');
          this.selectedRelicId = relic.id;
          this._renderInventoryContent();
        });
      } else if (relic) {
        cell.className = 'inv-cell locked';
        cell.innerHTML = `<span class="inv-cell-locked-mark">未 觅 得</span>`;
      } else {
        cell.className = 'inv-cell locked';
        cell.innerHTML = `<span class="q-slot-empty-dot"></span>`;
      }

      this.el.invGrid.appendChild(cell);
    }

    this._renderRelicDetail(this.selectedRelicId);
  }

  _renderRelicDetail(relicId) {
    const relic = RELICS[relicId] || RELICS.plaque;
    this.el.detailImg.src = relic.iconPath;
    this.el.detailRarity.textContent = relic.rarity;
    this.el.detailName.textContent = relic.name;
    this.el.detailSubtitle.textContent = relic.subtitle;
    this.el.detailLore.textContent = relic.lore;
    this.el.detailQuote.textContent = relic.quote;
    this.el.detailExtra.textContent = relic.detail;
  }
}
