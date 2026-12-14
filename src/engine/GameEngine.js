/**
 * 核心 2D 横版探索主循环引擎
 * - 丝滑物理移动（加速/惯性缓停/重力跳跃/二段轻功微跃/落地轻蹲缓冲/下蹲）
 * - 宽银幕电影相机（前瞻偏移 + 平滑阻尼 + 聆听神像低语时柔和微推镜）
 * - 三张互联地图无缝推门淡出/淡入切图（自动保存访问记录与门洞精准落点）
 */

import { MAPS, RELICS, DIALOGUES, VOW_RECORDS } from '../world/WorldData.js';
import { CharacterRenderer } from './CharacterRenderer.js';
import { AtmosphereRenderer } from './AtmosphereRenderer.js';

export class GameEngine {
  constructor(canvas, audio, ui) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.audio = audio;
    this.ui = ui;

    this.characterRenderer = new CharacterRenderer();
    this.atmosphere = new AtmosphereRenderer();

    this.images = {};
    this.keys = new Set();

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.worldWidth = 1920;
    this.worldHeight = 1080;
    this.groundY = 820;

    this.currentMapId = 'courtyard';
    this.cameraX = 0;
    this.cameraZoom = 1.0;
    this.targetZoom = 1.0;

    this.player = {
      u: MAPS.courtyard.spawnU,
      x: 0,
      y: 0,
      groundY: 0,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: true,
      jumpsUsed: 0,
      crouching: false,
      crouchBlend: 0,
      landSquash: 0,
      enteringDoor: false,
      doorFade: 1,
      praying: false,
    };

    this.state = {
      started: false,
      inDialogue: false,
      inInventory: false,
      transitioning: false,
      flags: {
        lampLit: false,
      },
      discoveredMaps: new Set(['courtyard']),
      ownedRelics: new Set(['plaque']),
      equippedQuickSlots: ['plaque', null, null, null],
      activeVow: null,
      vowsUnlocked: new Set(),
      visitedInteractables: new Set(),
    };

    this.activeInteractable = null;
    this.lastTime = 0;
    this.rafId = null;

    this._preloadImages();
    this._bindEvents();
    this._handleResize();
    this._enterMap('courtyard', MAPS.courtyard.spawnU, 1, false);
  }

  _preloadImages() {
    for (const key of Object.keys(MAPS)) {
      const img = new Image();
      img.src = MAPS[key].bgPath;
      this.images[key] = img;
    }
    // Preload portrait & relic images so inventory opens with zero pop-in
    const extras = ['./public/assets/art/portrait_protagonist.jpg', ...Object.values(RELICS).map((r) => r.iconPath)];
    extras.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }

  _bindEvents() {
    window.addEventListener('resize', () => this._handleResize());

    window.addEventListener('keydown', (e) => {
      const code = e.code;

      // Inventory toggle
      if ((code === 'Tab' || code === 'KeyI' || code === 'KeyB') && this.state.started && !this.state.transitioning && !this.state.inDialogue) {
        e.preventDefault();
        this.toggleInventory();
        return;
      }

      if (code === 'Escape') {
        if (this.state.inInventory) {
          this.toggleInventory(false);
          return;
        }
        if (this.state.inDialogue) {
          this.ui.advanceDialogue();
          return;
        }
      }

      if (this.state.inDialogue) {
        if (code === 'Space' || code === 'Enter' || code === 'KeyE') {
          e.preventDefault();
          this.ui.advanceDialogue();
        }
        return;
      }

      if (this.state.inInventory || !this.state.started || this.state.transitioning) return;

      // Interact / Enter Door (E or W or ArrowUp near interactable)
      if (code === 'KeyE' || code === 'Enter') {
        if (this.activeInteractable) {
          e.preventDefault();
          this.triggerInteract(this.activeInteractable);
          return;
        }
      }

      if ((code === 'KeyW' || code === 'ArrowUp') && !this.keys.has(code)) {
        // When standing directly in front of a door, W / ArrowUp naturally enters the door!
        if (this.activeInteractable && this.activeInteractable.type === 'door' && this.player.onGround) {
          e.preventDefault();
          this.triggerInteract(this.activeInteractable);
          return;
        }
        // Otherwise W / ArrowUp jumps smoothly!
        e.preventDefault();
        this._tryJump();
      }

      if (code === 'Space' && !this.keys.has(code)) {
        e.preventDefault();
        this._tryJump();
      }

      // Quick slot inspect keys 1-4
      if (code.startsWith('Digit')) {
        const idx = Number(code.slice(5)) - 1;
        if (idx >= 0 && idx < 4 && this.state.equippedQuickSlots[idx]) {
          this.toggleInventory(true, this.state.equippedQuickSlots[idx]);
          return;
        }
      }

      this.keys.add(code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
    });
  }

  _handleResize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Compute world dimensions keeping the majestic sky rift & colossal statue crown fully unclipped
    const aspect = 16 / 9;
    this.worldHeight = Math.max(this.height * 1.04, (this.width * 1.18) / aspect);
    this.worldWidth = this.worldHeight * aspect;
    this.bgOffsetY = (this.height - this.worldHeight) * 0.22;

    const mapCfg = MAPS[this.currentMapId];
    this.groundY = this.bgOffsetY + mapCfg.groundYRatio * this.worldHeight;

    this.player.x = this.player.u * this.worldWidth;
    this.player.groundY = this.groundY;
    if (this.player.onGround) {
      this.player.y = this.groundY;
    }
    this._clampCamera(true);
  }

  startExperience() {
    this.audio.init();
    this.state.started = true;
    this.audio.setProfile(MAPS[this.currentMapId].ambientProfile);
    this.audio.playSacredBell(0.92);
    this.ui.showTitleCard(MAPS[this.currentMapId]);
    this.ui.syncHud(this.state, MAPS[this.currentMapId]);
  }

  startLoop() {
    this.lastTime = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this._update(dt);
      this._render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _enterMap(mapId, spawnU, facing = 1, showCard = true) {
    this.currentMapId = mapId;
    const mapCfg = MAPS[mapId];
    this.state.discoveredMaps.add(mapId);

    const aspect = 16 / 9;
    this.worldHeight = Math.max(this.height * 1.04, (this.width * 1.18) / aspect);
    this.worldWidth = this.worldHeight * aspect;
    this.bgOffsetY = (this.height - this.worldHeight) * 0.22;
    this.groundY = this.bgOffsetY + mapCfg.groundYRatio * this.worldHeight;

    this.player.u = spawnU;
    this.player.x = spawnU * this.worldWidth;
    this.player.groundY = this.groundY;
    this.player.y = this.groundY;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.facing = facing;
    this.player.onGround = true;
    this.player.jumpsUsed = 0;
    this.player.crouching = false;
    this.player.crouchBlend = 0;
    this.player.enteringDoor = false;
    this.player.doorFade = 1;
    this.player.praying = false;

    const charScale = this.worldHeight / 920;
    this.characterRenderer.resetCloth(this.player.x, this.player.y, facing, charScale);
    this.atmosphere.initForMap(mapCfg);
    this._clampCamera(true);

    if (this.state.started) {
      this.audio.setProfile(mapCfg.ambientProfile);
    }
    this.ui.syncHud(this.state, mapCfg);
    if (showCard) {
      this.ui.showTitleCard(mapCfg);
    }
  }

  _tryJump() {
    if (this.player.jumpsUsed >= 2) return;
    const scale = this.worldHeight / 920;
    this.player.onGround = false;
    this.player.crouching = false;
    this.player.vy = this.player.jumpsUsed === 0 ? -570 * scale : -495 * scale;
    this.player.jumpsUsed += 1;
    this.audio.playFootstep(this.currentMapId, true);
  }

  triggerInteract(interactable) {
    if (!interactable || this.state.transitioning || this.state.inDialogue) return;

    if (interactable.type === 'door') {
      this._transitionThroughDoor(interactable);
      return;
    }

    const dlg = DIALOGUES[interactable.dialogueId];
    if (!dlg) return;

    this.state.inDialogue = true;
    this.state.visitedInteractables.add(interactable.id);
    this.player.vx = 0;
    this.player.praying = interactable.type === 'deity' || interactable.type === 'shrine';
    this.targetZoom = interactable.type === 'deity' ? 1.075 : 1.04;
    this.keys.clear();

    if (dlg.bellOnStart) {
      this.audio.playSacredBell(interactable.id === 'colossus_deity' ? 0.82 : 1.05);
    } else {
      this.audio.playUiChime('open');
    }

    this.ui.hidePrompt();
    this.ui.openDialogue(dlg, {
      onGrantRelic: (relicId) => this._grantRelic(relicId),
      onSetFlag: (flagName) => {
        this.state.flags[flagName] = true;
        this.audio.playSacredBell(1.18);
        this.ui.syncHud(this.state, MAPS[this.currentMapId]);
      },
      onChooseVow: (vowId) => {
        this.state.activeVow = vowId;
        this.state.vowsUnlocked.add(vowId);
        this.audio.playSacredBell(vowId === 'ember' ? 0.72 : vowId === 'godless' ? 1.15 : 0.9);
        this.ui.showToast(`心境已铭刻 · ${VOW_RECORDS[vowId].title}`);
        this.ui.syncHud(this.state, MAPS[this.currentMapId]);
      },
      onClose: () => {
        this.state.inDialogue = false;
        this.player.praying = false;
        this.targetZoom = 1.0;
        this.ui.syncHud(this.state, MAPS[this.currentMapId]);
      },
    });
  }

  _grantRelic(relicId) {
    if (!relicId || !RELICS[relicId]) return;
    if (this.state.ownedRelics.has(relicId)) return;

    this.state.ownedRelics.add(relicId);
    const emptySlot = this.state.equippedQuickSlots.indexOf(null);
    if (emptySlot !== -1) {
      this.state.equippedQuickSlots[emptySlot] = relicId;
    }
    this.audio.playUiChime('relic');
    this.ui.showToast(`收录遗物 · 【${RELICS[relicId].name}】`);
    this.ui.syncHud(this.state, MAPS[this.currentMapId]);
  }

  _transitionThroughDoor(door) {
    this.state.transitioning = true;
    this.player.enteringDoor = true;
    this.player.vx = 0;
    this.keys.clear();
    this.ui.hidePrompt();
    this.audio.playDoor(door.doorSound || 'wood');

    // Step gently into the doorway light then ink-gold fade transition
    const doorX = door.u * this.worldWidth;
    const startX = this.player.x;
    const startTime = performance.now();

    const stepIntoLight = () => {
      const p = Math.min(1, (performance.now() - startTime) / 420);
      this.player.x = startX + (doorX - startX) * p;
      this.player.doorFade = 1 - p * 0.85;
      if (p < 1) {
        requestAnimationFrame(stepIntoLight);
      }
    };
    requestAnimationFrame(stepIntoLight);

    this.ui.runDoorTransition(MAPS[door.targetMap], () => {
      this._enterMap(door.targetMap, door.targetU, door.targetFacing || 1, true);
    }, () => {
      this.state.transitioning = false;
      this.player.enteringDoor = false;
      this.player.doorFade = 1;
    });
  }

  toggleInventory(forceState = null, focusRelicId = null) {
    const next = forceState !== null ? forceState : !this.state.inInventory;
    if (next === this.state.inInventory && !focusRelicId) return;
    this.state.inInventory = next;
    this.keys.clear();
    if (next) {
      this.audio.playUiChime('open');
      this.ui.hidePrompt();
      this.ui.openInventory(this.state, focusRelicId);
    } else {
      this.audio.playUiChime('soft');
      this.ui.closeInventory();
    }
  }

  /**
   * Direct fast-travel helper exposed for subtle map breadcrumb pill if player clicks it
   */
  jumpToInteractableOrDoor() {
    if (this.activeInteractable) {
      this.triggerInteract(this.activeInteractable);
    }
  }

  _update(dt) {
    const mapCfg = MAPS[this.currentMapId];
    const scale = this.worldHeight / 920;

    // Smooth camera zoom
    this.cameraZoom += (this.targetZoom - this.cameraZoom) * Math.min(1, dt * 3.2);

    // Player movement physics
    if (this.state.started && !this.state.inDialogue && !this.state.inInventory && !this.state.transitioning) {
      const moveLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
      const moveRight = this.keys.has('KeyD') || this.keys.has('ArrowRight');
      const crouchKey = this.keys.has('KeyS') || this.keys.has('ArrowDown');

      this.player.crouching = crouchKey && this.player.onGround;
      const moveDir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);

      const maxSpeed = (this.player.crouching ? 105 : 275) * scale;
      const accel = (this.player.onGround ? 1550 : 950) * scale;
      const decel = (this.player.onGround ? 1750 : 380) * scale;

      if (moveDir !== 0) {
        this.player.facing = moveDir;
        this.player.vx += moveDir * accel * dt;
        if (Math.abs(this.player.vx) > maxSpeed) {
          this.player.vx = Math.sign(this.player.vx) * maxSpeed;
        }
      } else {
        const drop = decel * dt;
        if (Math.abs(this.player.vx) <= drop) this.player.vx = 0;
        else this.player.vx -= Math.sign(this.player.vx) * drop;
      }

      // Vertical physics
      if (!this.player.onGround) {
        this.player.vy += 1520 * scale * dt;
        this.player.y += this.player.vy * dt;
        if (this.player.y >= this.groundY) {
          this.player.y = this.groundY;
          this.player.vy = 0;
          this.player.onGround = true;
          this.player.jumpsUsed = 0;
          this.player.landSquash = 1.0;
          this.audio.playFootstep(this.currentMapId, false);
        }
      }

      this.player.x += this.player.vx * dt;
      const minX = mapCfg.minU * this.worldWidth;
      const maxX = mapCfg.maxU * this.worldWidth;
      if (this.player.x < minX) {
        this.player.x = minX;
        this.player.vx = 0;
      } else if (this.player.x > maxX) {
        this.player.x = maxX;
        this.player.vx = 0;
      }
      this.player.u = this.player.x / this.worldWidth;
    } else if (!this.player.enteringDoor) {
      this.player.vx *= Math.max(0, 1 - dt * 10);
    }

    // Smooth crouch blend & landing squash decay
    const targetCrouch = this.player.crouching ? 1 : 0;
    this.player.crouchBlend += (targetCrouch - this.player.crouchBlend) * Math.min(1, dt * 12);
    this.player.landSquash = Math.max(0, this.player.landSquash - dt * 5.2);

    // Update silky cloth & hair physics
    this.characterRenderer.update(this.player, dt, scale, mapCfg.windStrength, (soft) => {
      this.audio.playFootstep(this.currentMapId, soft);
    });

    // Camera smooth cinematic lead
    this._clampCamera(false, dt);

    // Find nearest interactable
    this.activeInteractable = null;
    if (this.state.started && !this.state.inDialogue && !this.state.inInventory && !this.state.transitioning) {
      let bestDist = Infinity;
      for (const item of mapCfg.interactables) {
        const d = Math.abs(this.player.u - item.u);
        if (d <= item.radiusU && d < bestDist) {
          bestDist = d;
          this.activeInteractable = item;
        }
      }

      if (this.activeInteractable) {
        const sx = this.activeInteractable.u * this.worldWidth - this.cameraX;
        const sy = this.groundY - (this.activeInteractable.markerYOffset || 160) - 26;
        const label =
          this.activeInteractable.labelAfterFlag && this.state.flags[this.activeInteractable.labelAfterFlag]
            ? this.activeInteractable.labelDone
            : this.activeInteractable.label;
        this.ui.showPrompt({
          x: sx,
          y: sy,
          label,
          subLabel: this.activeInteractable.subLabel,
          isDoor: this.activeInteractable.type === 'door',
        });
      } else {
        this.ui.hidePrompt();
      }
    }

    this.atmosphere.update(dt, mapCfg, this.player, this.worldWidth);
  }

  _clampCamera(instant = false, dt = 0.016) {
    const maxCam = Math.max(0, this.worldWidth - this.width);
    const lookAhead = this.player.facing * Math.min(72, this.width * 0.055);
    const desired = Math.max(0, Math.min(maxCam, this.player.x + lookAhead - this.width * 0.5));
    if (instant) {
      this.cameraX = desired;
    } else {
      this.cameraX += (desired - this.cameraX) * Math.min(1, dt * 4.2);
    }
  }

  _render() {
    const mapCfg = MAPS[this.currentMapId];
    this.atmosphere.render({
      ctx: this.ctx,
      width: this.width,
      height: this.height,
      mapCfg,
      bgImage: this.images[this.currentMapId],
      cameraX: this.cameraX,
      cameraZoom: this.cameraZoom,
      worldWidth: this.worldWidth,
      worldHeight: this.worldHeight,
      bgOffsetY: this.bgOffsetY || 0,
      groundY: this.groundY,
      player: this.player,
      characterRenderer: this.characterRenderer,
      state: this.state,
      activeInteractable: this.activeInteractable,
    });
  }
}
