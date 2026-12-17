/**
 * 《残唐烬 · 折塔问心》克制型叙事 UI 控制器
 * 1. 底栏非阻塞低语条（8–24 字，绝不打断操作）
 * 2. 电影字幕对白条（仅痛点停顿，支持动作抉择）
 * 3. 暗玉鎏金遗物匣（I 键开关，6 件遗物 + 内联 SVG 印记）
 * 4. 死亡极速重来浮层（Z 悔一步 / R 秒重塑）
 * 5. 第伍境亲手落闸拖拽条
 */
import { RELICS, RELIC_ORDER } from '../data/StoryData.js';

export class NarrativeUI {
  constructor(audio) {
    this.audio = audio;
    this.el = {
      whisper: document.getElementById('story-whisper'),
      whisperSpeaker: document.getElementById('story-whisper-speaker'),
      whisperText: document.getElementById('story-whisper-text'),

      dialogue: document.getElementById('dialogue-bar'),
      dlgSpeaker: document.getElementById('dlg-speaker'),
      dlgText: document.getElementById('dlg-text'),
      dlgChoices: document.getElementById('dlg-choices'),
      dlgHint: document.getElementById('dlg-hint'),

      relicOverlay: document.getElementById('relic-overlay'),
      relicGrid: document.getElementById('relic-grid'),
      relicIcon: document.getElementById('relic-detail-icon'),
      relicName: document.getElementById('relic-detail-name'),
      relicSub: document.getElementById('relic-detail-sub'),
      relicQuote: document.getElementById('relic-detail-quote'),
      relicLore: document.getElementById('relic-detail-lore'),
      relicDetail: document.getElementById('relic-detail-extra'),
      relicCount: document.getElementById('relic-count-badge'),

      deathOverlay: document.getElementById('death-overlay'),
      deathReason: document.getElementById('death-reason'),

      gatePrompt: document.getElementById('finale-gate-prompt'),
      gateFill: document.getElementById('finale-gate-fill'),
      gateKnob: document.getElementById('finale-gate-knob'),
    };

    this._whisperTimer = null;
    this._dlgState = null;
    this._relicsOpen = false;
    this._selectedRelicId = 'plaque';
    this._unlockedRelics = new Set(['plaque']);

    // Click dialogue bar to advance when no choices are shown
    this.el.dialogue?.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      this.advanceDialogue();
    });

    document.getElementById('btn-close-relics')?.addEventListener('click', () => this.setRelicsOpen(false));
    this.el.relicOverlay?.querySelector('.modal-backdrop')?.addEventListener('click', () => this.setRelicsOpen(false));
  }

  get isDialogueOpen() {
    return Boolean(this._dlgState);
  }

  get isRelicsOpen() {
    return this._relicsOpen;
  }

  showWhisper(text, speaker = '', duration = 4200, tone = 'normal') {
    if (!this.el.whisper || !text) return;
    this.el.whisperSpeaker.textContent = speaker ? `${speaker}` : '';
    this.el.whisperSpeaker.style.display = speaker ? 'inline-block' : 'none';
    this.el.whisperText.textContent = text;
    this.el.whisper.classList.toggle('crimson', tone === 'crimson');
    this.el.whisper.classList.remove('hidden');
    clearTimeout(this._whisperTimer);
    this._whisperTimer = setTimeout(() => {
      this.el.whisper.classList.add('hidden');
    }, duration);
  }

  hideWhisper() {
    clearTimeout(this._whisperTimer);
    this.el.whisper?.classList.add('hidden');
  }

  /** Play a concise subtitle dialogue sequence. Returns Promise resolving when finished. */
  playDialogue(dialogueDef, { onAction = null, onChoice = null } = {}) {
    return new Promise((resolve) => {
      this.hideWhisper();
      document.body.classList.add('cinema-mode');
      this._dlgState = {
        lines: dialogueDef.lines || [],
        idx: 0,
        waitingChoice: false,
        pendingReply: null,
        onAction,
        onChoice,
        resolve,
      };
      this.el.dialogue.classList.remove('hidden');
      this._renderDialogueLine();
    });
  }

  _renderDialogueLine() {
    const st = this._dlgState;
    if (!st) return;

    if (st.pendingReply) {
      this.el.dlgSpeaker.textContent = st.pendingReply.speaker || '';
      this.el.dlgText.textContent = st.pendingReply.text;
      this.el.dlgChoices.innerHTML = '';
      this.el.dlgChoices.classList.add('hidden');
      this.el.dlgHint.classList.remove('hidden');
      st.waitingChoice = false;
      this.audio?.playDialogueTick('solemn');
      return;
    }

    if (st.idx >= st.lines.length) {
      this.closeDialogue();
      return;
    }

    const line = st.lines[st.idx];
    this.el.dlgSpeaker.textContent = line.speaker || '';
    this.el.dlgText.textContent = line.text;
    this.audio?.playDialogueTick('solemn');
    if (line.action && st.onAction) {
      st.onAction(line.action);
    }

    if (line.choices && line.choices.length > 0) {
      st.waitingChoice = true;
      this.el.dlgHint.classList.add('hidden');
      this.el.dlgChoices.innerHTML = '';
      line.choices.forEach((ch) => {
        const btn = document.createElement('button');
        btn.className = 'dlg-choice-btn';
        btn.innerHTML = `<span class="choice-diamond"></span><span>${ch.label}</span>`;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.audio?.playUi('soft');
          if (st.onChoice) st.onChoice(ch.effect, ch);
          if (ch.reply) {
            st.pendingReply = { speaker: line.speaker, text: ch.reply };
            st.idx += 1;
            this._renderDialogueLine();
          } else {
            st.waitingChoice = false;
            st.idx += 1;
            this._renderDialogueLine();
          }
        });
        this.el.dlgChoices.appendChild(btn);
      });
      this.el.dlgChoices.classList.remove('hidden');
    } else {
      st.waitingChoice = false;
      this.el.dlgChoices.innerHTML = '';
      this.el.dlgChoices.classList.add('hidden');
      this.el.dlgHint.classList.remove('hidden');
    }
  }

  advanceDialogue() {
    const st = this._dlgState;
    if (!st || st.waitingChoice) return;
    if (st.pendingReply) {
      st.pendingReply = null;
      this._renderDialogueLine();
      return;
    }
    st.idx += 1;
    this._renderDialogueLine();
  }

  closeDialogue() {
    const st = this._dlgState;
    if (!st) return;
    this._dlgState = null;
    this.el.dialogue.classList.add('hidden');
    document.body.classList.remove('cinema-mode');
    st.resolve();
  }

  setUnlockedRelics(set, latestId = null) {
    this._unlockedRelics = new Set(set);
    if (latestId && this._unlockedRelics.has(latestId)) {
      this._selectedRelicId = latestId;
    }
    if (this.el.relicCount) {
      this.el.relicCount.textContent = `${this._unlockedRelics.size}/${RELIC_ORDER.length}`;
    }
    if (this._relicsOpen) this._renderRelics();
  }

  setRelicsOpen(flag) {
    this._relicsOpen = Boolean(flag);
    this.el.relicOverlay?.classList.toggle('hidden', !this._relicsOpen);
    if (this._relicsOpen) {
      this.audio?.playUi('soft');
      this._renderRelics();
    }
  }

  _renderRelics() {
    if (!this.el.relicGrid) return;
    this.el.relicGrid.innerHTML = '';
    for (const id of RELIC_ORDER) {
      const r = RELICS[id];
      const owned = this._unlockedRelics.has(id);
      const item = document.createElement('button');
      item.className = `relic-slot${owned ? ' owned' : ''}${this._selectedRelicId === id ? ' selected' : ''}`;
      item.innerHTML = `
        <div class="relic-slot-icon">${owned ? r.svg : '<span class="relic-unknown">？</span>'}</div>
        <div class="relic-slot-name">${owned ? r.name : '未 寻 得'}</div>
      `;
      item.addEventListener('click', () => {
        if (!owned) return;
        this._selectedRelicId = id;
        this.audio?.playUi('soft');
        this._renderRelics();
      });
      this.el.relicGrid.appendChild(item);
    }

    const cur = RELICS[this._selectedRelicId];
    if (cur && this._unlockedRelics.has(cur.id)) {
      this.el.relicIcon.innerHTML = cur.svg;
      this.el.relicName.textContent = cur.name;
      this.el.relicSub.textContent = `${cur.subtitle} · ${cur.rarity}`;
      this.el.relicQuote.textContent = cur.quote;
      this.el.relicLore.textContent = cur.lore;
      this.el.relicDetail.textContent = cur.detail;
    }
  }

  showDeath(reason) {
    if (!this.el.deathOverlay) return;
    this.el.deathReason.textContent = reason || '身陷死局';
    this.el.deathOverlay.classList.remove('hidden');
  }

  hideDeath() {
    this.el.deathOverlay?.classList.add('hidden');
  }

  setFinaleGateVisible(visible, progress = 0) {
    if (!this.el.gatePrompt) return;
    this.el.gatePrompt.classList.toggle('hidden', !visible);
    this.updateFinaleGateProgress(progress);
  }

  updateFinaleGateProgress(progress) {
    const p = Math.max(0, Math.min(1, progress));
    if (this.el.gateFill) this.el.gateFill.style.height = `${Math.round(p * 100)}%`;
    if (this.el.gateKnob) this.el.gateKnob.style.top = `${Math.round(p * 100)}%`;
  }
}
