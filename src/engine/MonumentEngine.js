/**
 * 《残唐烬 · 折塔问心》主渲染与交互引擎（Three.js 正交等轴测）
 * - 实景关：严格物理连接 + 绞盘悬链线铁链绑定 + 同步回合智斗（敌兵红线预警、割喉、翻板坠杀、砸杀、借刀杀人、猛火油）
 * - 心象关：第叁境触剑毒发 → 铁链寸寸崩断 → 开启视错觉跨层通道与上帝手自由拖拽
 * - 视听签名：0.09s 顿帧 + 木刻一闪 + 永久血墨/焦痕 + 死影残墨 + 观象碑阴血字 + 第伍境亲手落闸
 */
import * as THREE from 'three';
import { REALM_PALETTES, VOW_TINTS } from '../art/Palettes.js';
import { createPaletteMaterials } from '../art/InkMaterials.js';
import { getInkTextures } from '../art/InkTextures.js';
import {
  buildUnitBlock,
  buildStairBlock,
  buildSupportPillar,
  buildTangPavilion,
  buildStoneLantern,
  buildTree,
  buildBuddhaStatue,
  buildBrazier,
  buildStoneArch,
  buildStele,
  buildUprightSword,
  buildChainedPillar,
  buildSwitchPlate,
  buildGoalAltar,
  buildWheelHandle,
  buildSliderStuds,
  buildSliderRail,
} from '../art/TangProps.js';
import {
  AllyActor,
  CatenaryChain,
  EnemyActor,
  buildFireColumn,
  buildInspectMarker,
  buildIronGate,
  buildMemoryShadow,
  buildOilBarrel,
  buildOilSlick,
  buildPeekRune,
  buildWinchPad,
  dirKeyToYaw,
  spawnBattleDecal,
  spawnDeathGhost,
} from '../art/Actors.js';
import { Traveler } from '../art/Traveler.js';
import {
  buildWalkGraph,
  canMoveMechanism,
  clampMechStep,
  findPath,
  getMechBlockId,
  isBlockActive,
  isWalkableType,
  isWinchUnlocked,
} from '../levels/GraphMath.js';
import {
  activateSiege,
  applyMechanismMove,
  applyPebbleToss,
  applyPlayerStep,
  applyPlayerWait,
  applyVowToState,
  canStealthKill,
  cloneState,
  createInitialState,
  getCrimsonTargets,
  getEnemyAt,
  hasLivingEnemies,
  isBurning,
  predictEnemyPositions,
  refreshTelegraphs,
} from './TurnSystem.js';

const CANONICAL_YAW = Math.PI / 4;
const CANONICAL_PITCH = Math.atan(Math.SQRT1_2);
const CAM_DIST = 48;
const WALK_SPEED = 4.0; // crisp tactical pace

export class MonumentEngine {
  constructor(canvas, atmosphere, audio, callbacks = {}) {
    this.canvas = canvas;
    this.atmosphere = atmosphere;
    this.audio = audio;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0x000000, 0);

    this.scene = new THREE.Scene();
    this.worldRoot = new THREE.Group();
    this.scene.add(this.worldRoot);

    this.telegraphGroup = new THREE.Group();
    this.worldRoot.add(this.telegraphGroup);

    this.camera = new THREE.OrthographicCamera(-8, 8, 4.5, -4.5, 0.1, 200);
    this.cameraTarget = new THREE.Vector3(0, 2, 0);
    this.baseViewHeight = 14.0;
    this.zoom = 1.0;
    this.targetZoom = 1.0;

    // 3D peek orbit (springs back to 0 on release)
    this.peekYaw = 0;
    this.peekPitch = 0;
    this.targetPeekYaw = 0;
    this.targetPeekPitch = 0;
    this.isPeeking = false;
    this.keysHeld = new Set();

    // Camera impact & hitstop
    this.shakeAmt = 0;
    this.hitstopTimer = 0;

    // Hover diamond reticle
    this.hoverRing = this._buildHoverDiamond();
    this.hoverRing.visible = false;
    this.scene.add(this.hoverRing);

    // Chapter runtime state
    this.chapter = null;
    this.palette = null;
    this.mats = null;
    this.state = null;
    this.undoStack = []; // { state, decalCount }
    this.vow = null;
    this.totalRage = 0;
    this.seenDialogues = new Set();
    this.seenPeekRunes = new Set();

    this.traveler = null;
    this.enemyActors = new Map();
    this.allyActor = null;
    this.mechRuntimes = new Map();
    this.blockEntries = [];
    this.blockById = new Map();
    this.switchControllers = new Map();
    this.winchPads = new Map();
    this.chains = [];
    this.oilMeshes = new Map();
    this.barrelMeshes = new Map();
    this.fireCols = new Map();
    this.inspectMarkers = new Map();
    this.peekRunes = [];
    this.memoryShadows = [];
    this.decals = [];
    this.goalController = null;
    this.walkPickMeshes = [];
    this.handlePickMeshes = [];
    this.enemyPickMeshes = [];
    this.animators = [];
    this.effects = [];
    this.telegraphDisposables = [];
    this.graph = { nodes: new Map(), adj: new Map(), edges: [], posToNodeId: new Map(), solidSet: new Set() };
    this.knownIllusionSeams = new Set();
    this.disposables = [];

    // Traveler traversal state
    this.walkQueue = [];
    this.activeStep = null;
    this.walkT = 0;
    this.stepSoundPlayed = false;
    this.risingLockTimer = 0;
    this.actionLockTimer = 0;

    // Ability modes
    this.crimsonArmed = false;
    this.pebbleArmed = false;

    // Pointer interaction state
    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2();
    this.hoveredMechId = null;
    this.hoveredEnemyId = null;
    this.dragMech = null;
    this.dragStartSnap = 0;
    this.dragStartClient = { x: 0, y: 0 };
    this.dragLastClient = { x: 0, y: 0 };
    this.dragMoved = false;
    this.peekDragActive = false;
    this.peekLastClient = { x: 0, y: 0 };
    this.active = false;
    this._wasPeekActiveForTelegraph = false;

    this.time = 0;
    this._lastTs = 0;
    this._raf = null;
    this._bindEvents();
    this.resize();
  }

  _buildHoverDiamond() {
    const group = new THREE.Group();
    const shape = new THREE.BufferGeometry();
    const s = 0.39;
    const verts = new Float32Array([
      -s, 0, -s, s, 0, -s,
      s, 0, -s, s, 0, s,
      s, 0, s, -s, 0, s,
      -s, 0, s, -s, 0, -s,
    ]);
    shape.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    this.hoverRingMat = new THREE.LineBasicMaterial({ color: 0xf6e6be, transparent: true, opacity: 0.85, depthTest: true });
    const outer = new THREE.LineSegments(shape, this.hoverRingMat);
    outer.rotation.y = Math.PI / 4;
    outer.raycast = () => {};
    group.add(outer);

    const inner = outer.clone();
    inner.scale.setScalar(0.55);
    group.add(inner);

    const dot = new THREE.Mesh(
      new THREE.PlaneGeometry(0.12, 0.12),
      new THREE.MeshBasicMaterial({ color: 0xfbf2d6, transparent: true, opacity: 0.9, depthWrite: false })
    );
    dot.rotation.x = -Math.PI / 2;
    dot.rotation.z = Math.PI / 4;
    dot.raycast = () => {};
    this.hoverDotMat = dot.material;
    group.add(dot);
    return group;
  }

  setInteractive(flag) {
    this.active = Boolean(flag);
    if (!this.active) {
      this.hoverRing.visible = false;
      this.canvas.style.cursor = 'default';
      this.dragMech = null;
      this.peekDragActive = false;
      this.keysHeld.clear();
    }
  }

  setVow(vowId) {
    this.vow = vowId;
    const tint = VOW_TINTS[vowId];
    if (tint) {
      this.atmosphere.setVowTint(tint.rayRgb);
      this.atmosphere.pulseBloom(0.95);
      this.audio.setVow(vowId);
    }
    if (this.chapter && this.state) {
      applyVowToState(this.chapter, this.state, vowId);
      this._rebuildTelegraphs();
      this._emitState();
    }
  }

  setTotalRage(n) {
    this.totalRage = Math.max(0, n);
    this.atmosphere.setStoryState({ rage: this.totalRage });
    if (this.traveler) this.traveler.setRage(this.totalRage);
  }

  toggleCrimson() {
    if (!this.active || !this.state || this.state.crimsonLeft <= 0 || this.state.playerDead || this.state.allyDead || this.state.finaleGateReady) {
      return;
    }
    this.pebbleArmed = false;
    this.crimsonArmed = !this.crimsonArmed;
    if (this.crimsonArmed) this.audio.playCrimsonActivate();
    else this.audio.playUi('soft');
    this.traveler?.setCrimsonArmed(this.crimsonArmed);
    this._rebuildTelegraphs();
    this._emitState();
  }

  togglePebble() {
    if (!this.active || !this.state || this.state.pebbleLeft <= 0 || this.state.playerDead || this.state.allyDead || this.state.finaleGateReady) {
      return;
    }
    this.crimsonArmed = false;
    this.traveler?.setCrimsonArmed(false);
    this.pebbleArmed = !this.pebbleArmed;
    this.audio.playUi('soft');
    this._rebuildTelegraphs();
    this._emitState();
  }

  waitTurn() {
    if (!this.active || !this.state || this.activeStep || this.walkQueue.length > 0 || this._isAnyMechanismMoving() || this.actionLockTimer > 0) {
      return;
    }
    if (!hasLivingEnemies(this.state)) return;
    this._pushUndo();
    const res = applyPlayerWait(this.chapter, this.state);
    if (res.ok) {
      const pNode = this.graph.nodes.get(this.state.playerNodeId);
      if (pNode) this._spawnClickRipple(pNode.surfaceCenter, true, 0xcbb07a);
      this.audio.playUi('soft');
      this._processEvents(res.events);
    }
  }

  undo() {
    if (!this.state || this.undoStack.length === 0 || this.state.completed || this.state.finaleGateReady) return;
    const wasDead = this.state.playerDead;
    const deadPos = wasDead && this.traveler ? [this.traveler.group.position.x, this.traveler.group.position.y, this.traveler.group.position.z] : null;

    const snap = this.undoStack.pop();
    const prevRageDelta = this.state.killsCrimson - snap.state.killsCrimson;
    if (prevRageDelta > 0 && this.callbacks.onRageDelta) {
      this.callbacks.onRageDelta(-prevRageDelta);
    }

    this.state = snap.state;
    this.walkQueue = [];
    this.activeStep = null;
    this.crimsonArmed = false;
    this.pebbleArmed = false;
    this.actionLockTimer = 0;
    this.traveler?.setCrimsonArmed(false);
    this.traveler?.restoreAlive();

    // Trim decals spawned after this snapshot
    while (this.decals.length > snap.decalCount) {
      const d = this.decals.pop();
      d.dispose();
    }

    // Snap mechanisms instantly back
    for (const rt of this.mechRuntimes.values()) {
      const v = this.state.mechs[rt.def.id] ?? rt.def.initial;
      rt.snappedVal = v;
      rt.lastTickStep = v;
      rt.isSnapping = false;
      rt.currentVal = rt.def.type === 'rotate' ? v * (Math.PI / 2) : v;
      rt.targetVal = rt.currentVal;
      this._applyMechTransform(rt);
    }

    // Restore blocks, switches, chains, inspect markers, enemies, ally, fires
    this._syncBlockVisibility(true);
    for (const [sid, ctrl] of this.switchControllers.entries()) {
      ctrl.setActivated(this.state.switches.has(sid));
    }
    for (const [nid, mk] of this.inspectMarkers.entries()) {
      const entry = this.blockById.get(nid);
      mk.setCollected(Boolean(entry && entry.def.relicId && this.state.collectedRelics.has(entry.def.relicId)));
    }
    if (!this.state.chainsShattered) {
      for (const c of this.chains) c.chain.restore();
      for (const pad of this.winchPads.values()) pad.show();
      this.atmosphere.setStoryState({ heartscape: 0 }, true);
    }
    this._rebuildGraph(false);
    this._syncTravelerToCurrentNode();
    this._syncAllActorsInstant();
    this._syncOilAndFire();
    this._updateWinchStates();
    this._rebuildTelegraphs();

    if (deadPos) {
      spawnDeathGhost(this.worldRoot, deadPos, this.effects);
    }
    this.audio.playUi('soft');
    this.callbacks.onDeathState?.(null);
    this._emitState();
  }

  /** Called by Chapter 5 after reunion dialogue ends */
  startSiege() {
    if (!this.chapter || !this.state) return;
    const events = [];
    activateSiege(this.chapter, this.state, events);
    this.atmosphere.setStoryState({ siegeIntensity: 0.95 });
    this.audio.playWarHorn();
    this.shakeAmt = 0.22;
    this._syncAllActorsInstant();
    this._rebuildTelegraphs();
    this._emitState();
  }

  /** Play crisp on-board posture action during Chapter 5 dialogue */
  triggerDialogueAction(action) {
    if (action === 'ally_recoil' && this.allyActor) {
      this.allyActor.triggerRecoil();
      this.audio.playWinchLocked();
    } else if (action === 'step_closer' && this.traveler && this.allyActor) {
      const dir = new THREE.Vector3().subVectors(this.allyActor.group.position, this.traveler.group.position);
      this.traveler.faceDirection(dir.x, dir.z);
      this.traveler.triggerLunge();
      setTimeout(() => this.allyActor?.triggerRecoil(), 180);
    } else if (action === 'hold_blade' && this.traveler) {
      this.traveler.triggerLunge();
      this.audio.playUi('soft');
    }
  }

  /** External normalized drag input (0 = open/up, 1 = slammed/down) for the Ch 5 finale gate UI bar */
  setFinaleGateNormalized(p, commit = false) {
    if (!this.state || !this.state.finaleGateReady || this.state.completed) return;
    const rt = Array.from(this.mechRuntimes.values()).find((r) => r.def.requiresFinaleGate);
    if (!rt) return;
    const clamped = Math.max(0, Math.min(1, p));
    const val = rt.def.max - clamped * (rt.def.max - rt.def.min);
    rt.currentVal = val;
    rt.targetVal = val;
    rt.isSnapping = false;
    this._applyMechTransform(rt);
    this.atmosphere.setStoryState({ gateClose: clamped * 0.72, siegeIntensity: 1.0 + clamped * 0.75 });
    this.callbacks.onFinaleGateProgress?.(clamped);

    const tickStep = Math.round(clamped * 8);
    if (tickStep !== rt._gateTick) {
      rt._gateTick = tickStep;
      this.audio.playGateGrind();
      this.shakeAmt = Math.max(this.shakeAmt, 0.04 + clamped * 0.06);
    }

    if (commit) {
      if (clamped >= 0.84) {
        rt.targetVal = rt.def.min;
        rt.currentVal = rt.def.min;
        this._applyMechTransform(rt);
        this.state.mechs[rt.def.id] = rt.def.min;
        this.state.completed = true;
        this.audio.playGateSlam();
        this.shakeAmt = 0.42;
        this.atmosphere.setStoryState({ gateClose: 1.0 });
        this.callbacks.onFinaleGateProgress?.(1);
        this.callbacks.onFinaleGateSlammed?.(this.chapter);
      } else {
        // Snap smoothly back up slightly if released too early
        rt.targetVal = Math.max(rt.def.min + 1, Math.round(val));
        rt.isSnapping = true;
      }
    }
  }

  loadChapter(chapter, { vow = this.vow, totalRage = this.totalRage, keepVisitedStory = false } = {}) {
    const prevSeen = keepVisitedStory ? new Set(this.seenDialogues) : new Set();
    this._clearChapter();
    this.seenDialogues = prevSeen;
    this.vow = vow;
    this.totalRage = totalRage;

    this.chapter = chapter;
    this.palette = REALM_PALETTES[chapter.realm];
    this.mats = createPaletteMaterials(this.palette);
    this.atmosphere.setPalette(this.palette, chapter.index + 1);
    this.atmosphere.resetChapterStory();
    this.atmosphere.setStoryState({ rage: totalRage }, true);
    if (vow && VOW_TINTS[vow]) {
      this.atmosphere.setVowTint(VOW_TINTS[vow].rayRgb);
    }
    this.audio.setRealm(this.palette.audioProfile);

    this.cameraTarget.set(...chapter.cameraCenter);
    this.baseViewHeight = chapter.viewHeight || 14.0;
    this.zoom = 1.0;
    this.targetZoom = 1.0;
    this.peekYaw = this.peekPitch = this.targetPeekYaw = this.targetPeekPitch = 0;
    this.isPeeking = false;
    this.walkQueue = [];
    this.activeStep = null;
    this.risingLockTimer = 0;
    this.actionLockTimer = 0;
    this.crimsonArmed = false;
    this.pebbleArmed = false;
    this.undoStack = [];

    this.state = createInitialState(chapter, { vow });

    // 1. Mechanism runtime groups
    for (const mech of chapter.mechanisms || []) {
      const group = new THREE.Group();
      if (mech.type === 'rotate') group.position.set(...mech.pivot);
      this.worldRoot.add(group);

      const rt = {
        def: mech,
        group,
        currentVal: mech.type === 'rotate' ? mech.initial * (Math.PI / 2) : mech.initial,
        targetVal: mech.type === 'rotate' ? mech.initial * (Math.PI / 2) : mech.initial,
        snappedVal: mech.initial,
        lastTickStep: mech.initial,
        handle: null,
        isSnapping: false,
        anchorObj: null,
        _gateTick: 0,
      };
      this.mechRuntimes.set(mech.id, rt);
      this._applyMechTransform(rt);

      if (mech.type === 'slide' && mech.rail && !mech.hideRail) {
        this.worldRoot.add(buildSliderRail(this.mats, mech.rail.from, mech.rail.to));
      }
    }

    // 2. Blocks
    for (let i = 0; i < chapter.blocks.length; i++) {
      const b = chapter.blocks[i];
      const id = getMechBlockId(b, i);
      const isMech = Boolean(b.mechId);
      const isWalk = isWalkableType(b.type);

      const holder = new THREE.Group();
      const parent = isMech ? this.mechRuntimes.get(b.mechId).group : this.worldRoot;

      let lx = b.pos[0];
      let ly = b.pos[1];
      let lz = b.pos[2];
      if (isMech) {
        const mech = this.mechRuntimes.get(b.mechId).def;
        if (mech.type === 'rotate') {
          lx -= mech.pivot[0];
          ly -= mech.pivot[1];
          lz -= mech.pivot[2];
        }
      }
      holder.position.set(lx, ly, lz);
      parent.add(holder);

      if (b.isIronGate) {
        const gate = buildIronGate(this.mats);
        holder.add(gate.group);
        this.disposables.push(gate);
        const rt = this.mechRuntimes.get(b.mechId);
        if (rt) {
          const hit = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.6, 0.9), new THREE.MeshBasicMaterial({ visible: false }));
          hit.position.y = 0.5;
          hit.userData = { mechId: b.mechId, isHandle: true };
          holder.add(hit);
          this.handlePickMeshes.push(hit);
          const studs = buildSliderStuds(this.mats, 'y', b.mechId, this.animators);
          studs.group.position.set(0, 0.55, 0.1);
          holder.add(studs.group);
          rt.handle = studs;
          this.disposables.push(studs);
          this.handlePickMeshes.push(...studs.hitMeshes);
        }
      } else {
        let mainMesh;
        if (b.type === 'stair') {
          mainMesh = buildStairBlock(this.mats, b.dir || '-x', isMech);
        } else {
          mainMesh = buildUnitBlock(this.mats, {
            variant: i,
            isMech,
            isSwitch: b.type === 'switch',
            isCarved: Boolean(b.carved),
            style: b.style || 'stone',
            height: b.height || 1,
          });
          if (b.width && b.width !== 1) {
            mainMesh.scale.x = b.width;
            mainMesh.scale.z = b.width;
          }
        }
        holder.add(mainMesh);

        if (isWalk) {
          mainMesh.traverse((obj) => {
            if (obj.isMesh) {
              obj.userData.nodeId = id;
              obj.userData.isWalkable = true;
              this.walkPickMeshes.push(obj);
            }
          });
        } else {
          mainMesh.traverse((obj) => {
            if (obj.isMesh) obj.raycast = () => {};
          });
        }

        if (b.pillar) {
          holder.add(buildSupportPillar(this.mats, b.pillar, b.width || 0.96, b.pillarStyle || b.style || 'stone'));
        }
      }

      if (b.type === 'switch' && b.switchId) {
        const swCtrl = buildSwitchPlate(this.mats);
        holder.add(swCtrl.group);
        this.switchControllers.set(b.switchId, swCtrl);
      }

      if (b.type === 'goal') {
        const gCtrl = buildGoalAltar(this.mats, this.animators);
        holder.add(gCtrl.group);
        this.goalController = gCtrl;
      }

      if (b.oil) {
        const slick = buildOilSlick();
        holder.add(slick.mesh);
        this.oilMeshes.set(id, slick);
        this.disposables.push(slick);
      }

      if (b.oilBarrel) {
        const barrel = buildOilBarrel(this.mats);
        barrel.group.position.y = 0.5;
        holder.add(barrel.group);
        this.barrelMeshes.set(id, barrel);
        this.disposables.push(barrel);
        // Make the oil barrel itself directly clickable/draggable as its slider handle!
        if (b.mechId) {
          const bHit = new THREE.Mesh(
            new THREE.CylinderGeometry(0.46, 0.48, 0.95, 8),
            new THREE.MeshBasicMaterial({ visible: false })
          );
          bHit.position.y = 0.85;
          bHit.userData = { mechId: b.mechId, isHandle: true };
          holder.add(bHit);
          this.handlePickMeshes.push(bHit);
        }
      }

      if (b.type === 'inspect' || (b.relicId && b.type !== 'switch')) {
        const mk = buildInspectMarker(this.mats, b.markerColor || '#f5dfb0', this.animators);
        holder.add(mk.group);
        this.inspectMarkers.set(id, mk);
        this.disposables.push(mk);
      }

      if (b.peekInscription) {
        const rune = buildPeekRune(b.peekInscription.text || b.peekInscription, b.peekInscription.face || '-z');
        holder.add(rune.sprite);
        this.peekRunes.push({ rune, whisper: b.peekInscription.whisper || null, id: `${chapter.id}:${id}` });
        this.disposables.push(rune);
      }

      if (isMech && !b.isIronGate) {
        const rt = this.mechRuntimes.get(b.mechId);
        if (rt.def.type === 'slide' && rt.def.studBlockId === id) {
          const studs = buildSliderStuds(this.mats, rt.def.axis, rt.def.id, this.animators);
          holder.add(studs.group);
          rt.handle = studs;
          rt.anchorObj = holder;
          this.disposables.push(studs);
          this.handlePickMeshes.push(...studs.hitMeshes);
        }
      }

      if (b.prop) {
        const propObj = this._buildProp(b.prop);
        if (propObj) {
          propObj.position.y = 0.5;
          holder.add(propObj);
        }
      }

      const initiallyActive = isBlockActive(b, this.state);
      const entry = {
        id,
        def: b,
        holder,
        baseLocalY: ly,
        active: initiallyActive,
        riseProgress: initiallyActive ? 1 : 0,
        riseDelay: 0,
      };
      if (!initiallyActive) {
        holder.visible = false;
        holder.position.y = ly - 12;
      }
      this.blockEntries.push(entry);
      this.blockById.set(id, entry);
    }

    // 3. Rotary bronze wheel handles
    for (const rt of this.mechRuntimes.values()) {
      if (rt.def.type === 'rotate') {
        const handle = buildWheelHandle(this.mats, rt.def.axis || 'y', rt.def.id, this.animators);
        const off = rt.def.handleOffset || (rt.def.axis === 'x' ? [0, -0.78, 0.78] : rt.def.axis === 'z' ? [0.78, -0.78, 0] : [0, -1.42, 0]);
        handle.group.position.set(...off);
        rt.group.add(handle.group);
        rt.handle = handle;
        rt.anchorObj = handle.group;
        this.disposables.push(handle);
        this.handlePickMeshes.push(handle.hitMesh);
      }
    }

    // 4. Winch pads & 3D catenary iron chains (Scheme 1!)
    if (!this.state.freeMechanisms) {
      const winchIds = new Set();
      for (const mech of chapter.mechanisms || []) {
        if (mech.requiresFinaleGate || mech.free || !mech.winchNodeIds) continue;
        for (const wid of mech.winchNodeIds) {
          winchIds.add(wid);
        }
      }
      for (const wid of winchIds) {
        const entry = this.blockById.get(wid);
        if (!entry) continue;
        const pad = buildWinchPad(this.mats, this.animators);
        entry.holder.add(pad.group);
        this.winchPads.set(wid, pad);
        this.disposables.push(pad);
      }
      for (const mech of chapter.mechanisms || []) {
        if (mech.requiresFinaleGate || mech.free || !mech.winchNodeIds) continue;
        // Render visual chains for primary winch tiles (avoid visual clutter on >2 winches if self-pivot + 1 remote)
        const visualWinches = mech.chainWinchIds || mech.winchNodeIds;
        for (const wid of visualWinches) {
          if (!this.winchPads.has(wid)) continue;
          const chain = new CatenaryChain(this.mats, 13);
          this.worldRoot.add(chain.group);
          this.chains.push({ mechId: mech.id, winchNodeId: wid, chain });
          this.disposables.push(chain);
        }
      }
    }

    // 5. Walk graph + Traveler
    this._rebuildGraph(false);
    this.traveler = new Traveler(this.palette);
    this.traveler.setRage(totalRage);
    this.worldRoot.add(this.traveler.group);
    this._syncTravelerToCurrentNode();
    this.traveler.faceDirection(1, -1);

    // 6. Enemies & Ally (Chen Zhong)
    for (const e of this.state.enemies) {
      const actor = new EnemyActor(e.id, e.kind, this.palette);
      actor.setFacing(e.facing, true);
      actor.group.visible = e.alive;
      actor.hitMesh.visible = e.alive;
      this.worldRoot.add(actor.group);
      this.enemyActors.set(e.id, actor);
      this.enemyPickMeshes.push(actor.hitMesh);
      this.disposables.push(actor);
    }

    if (this.state.ally) {
      this.allyActor = new AllyActor(this.palette);
      this.worldRoot.add(this.allyActor.group);
      this.disposables.push(this.allyActor);
    }

    this._syncAllActorsInstant();
    this._syncOilAndFire();
    this._updateWinchStates();
    this._rebuildTelegraphs();
    this._updateCamera(0);
    this.resize();
    this._emitState();
  }

  _buildProp(prop) {
    switch (prop.kind) {
      case 'pavilion':
        return buildTangPavilion(this.mats, prop, this.animators);
      case 'stone_lantern':
        return buildStoneLantern(this.mats, this.animators);
      case 'cypress':
        return buildTree(this.mats, { dead: false, scale: prop.scale ?? 1, seed: prop.seed ?? 1 }, this.animators);
      case 'dead_tree':
        return buildTree(this.mats, { dead: true, scale: prop.scale ?? 1, seed: prop.seed ?? 1 }, this.animators);
      case 'buddha':
        return buildBuddhaStatue(this.mats, { headless: Boolean(prop.headless), scale: prop.scale ?? 1.2 }, this.animators);
      case 'brazier':
        return buildBrazier(this.mats, this.animators, prop.scale ?? 1);
      case 'arch':
        return buildStoneArch(this.mats, prop.axis || 'x');
      case 'stele':
        return buildStele(this.mats, prop.tilt ?? 0.04);
      case 'sword':
        return buildUprightSword(this.mats, prop.withRibbon !== false, this.animators);
      case 'chained_pillar':
        return buildChainedPillar(this.mats, prop.height ?? 2.1);
      case 'shadow_master':
      case 'shadow_pei': {
        const sh = buildMemoryShadow(prop.kind === 'shadow_master' ? 'master' : 'pei');
        sh.setVisible(false);
        this.memoryShadows.push(sh);
        this.disposables.push(sh);
        return sh.group;
      }
      default:
        return null;
    }
  }

  _clearChapter() {
    while (this.worldRoot.children.length > 0) {
      this.worldRoot.remove(this.worldRoot.children[0]);
    }
    this._clearTelegraphs();
    this.worldRoot.add(this.telegraphGroup);

    for (const d of this.disposables) d?.dispose?.();
    this.disposables = [];
    for (const d of this.decals) d?.dispose?.();
    this.decals = [];
    for (const f of this.fireCols.values()) f?.dispose?.();
    this.fireCols.clear();
    if (this.traveler) {
      this.traveler.dispose();
      this.traveler = null;
    }
    if (this.mats) {
      this.mats.dispose();
      this.mats = null;
    }
    this.enemyActors.clear();
    this.allyActor = null;
    this.mechRuntimes.clear();
    this.blockEntries = [];
    this.blockById.clear();
    this.switchControllers.clear();
    this.winchPads.clear();
    this.chains = [];
    this.oilMeshes.clear();
    this.barrelMeshes.clear();
    this.inspectMarkers.clear();
    this.peekRunes = [];
    this.memoryShadows = [];
    this.goalController = null;
    this.walkPickMeshes = [];
    this.handlePickMeshes = [];
    this.enemyPickMeshes = [];
    this.animators = [];
    this.effects = [];
    this.knownIllusionSeams.clear();
    this.hoveredMechId = null;
    this.hoveredEnemyId = null;
    this.dragMech = null;
  }

  _pushUndo() {
    if (!this.state) return;
    this.undoStack.push({ state: cloneState(this.state), decalCount: this.decals.length });
    if (this.undoStack.length > 48) this.undoStack.shift();
  }

  _emitState() {
    if (!this.state || !this.chapter) return;
    this.callbacks.onStateChange?.({
      chapterId: this.chapter.id,
      turn: this.state.turn,
      livingEnemies: this.state.enemies.filter((e) => e.alive).length,
      switches: new Set(this.state.switches),
      undoCount: this.undoStack.length,
      crimsonLeft: this.state.crimsonLeft,
      crimsonUnlocked: Boolean(this.chapter.crimsonUnlocked),
      crimsonArmed: this.crimsonArmed,
      pebbleLeft: this.state.pebbleLeft,
      pebbleArmed: this.pebbleArmed,
      allowIllusions: this.state.allowIllusions,
      freeMechanisms: this.state.freeMechanisms,
      finaleGateReady: this.state.finaleGateReady,
      allyHp: this.state.ally ? this.state.ally.hp : null,
      allyActive: Boolean(this.state.ally?.active),
      stats: {
        killsMech: this.state.killsMech,
        killsStealth: this.state.killsStealth,
        killsCrimson: this.state.killsCrimson,
        killsFriendly: this.state.killsFriendly,
      },
    });
  }

  _applyMechTransform(rt) {
    const ax = rt.def.axis || 'y';
    if (rt.def.type === 'rotate') {
      rt.group.rotation.set(ax === 'x' ? rt.currentVal : 0, ax === 'y' ? rt.currentVal : 0, ax === 'z' ? rt.currentVal : 0);
    } else if (rt.def.type === 'slide') {
      rt.group.position.set(ax === 'x' ? rt.currentVal : 0, ax === 'y' ? rt.currentVal : 0, ax === 'z' ? rt.currentVal : 0);
    }
    rt.group.updateMatrixWorld(true);
  }

  _syncBlockVisibility(instant = false) {
    let delayIdx = 0;
    let anyRisen = false;
    for (const entry of this.blockEntries) {
      const nowActive = isBlockActive(entry.def, this.state);
      if (nowActive && !entry.active) {
        entry.active = true;
        entry.holder.visible = true;
        if (instant || entry.def.isIronGate) {
          entry.riseProgress = 1;
          entry.holder.position.y = entry.baseLocalY;
        } else {
          entry.riseProgress = 0;
          entry.riseDelay = Math.min(0.55, delayIdx * 0.055);
          delayIdx++;
          anyRisen = true;
        }
      } else if (!nowActive && entry.active) {
        entry.active = false;
        entry.holder.visible = false;
      }
    }
    if (anyRisen && !instant) this.risingLockTimer = 0.72;
  }

  _rebuildGraph(announceNewIllusions = true) {
    if (!this.chapter || !this.state) return;
    this.graph = buildWalkGraph(this.chapter, this.state, { allowIllusions: this.state.allowIllusions });

    const currentSeams = new Set();
    let newIllusionEdge = null;
    for (const e of this.graph.edges) {
      if (!e.isIllusion) continue;
      const key = `${e.a}<->${e.b}`;
      currentSeams.add(key);
      if (announceNewIllusions && !this.knownIllusionSeams.has(key)) {
        newIllusionEdge = e;
      }
    }
    this.knownIllusionSeams = currentSeams;

    if (newIllusionEdge) {
      const p = newIllusionEdge.k > 0 ? newIllusionEdge.portalB : newIllusionEdge.portalA;
      this._spawnSeamGlint(p);
      this.audio.playIllusionConnect();
      this.atmosphere.pulseBloom(0.38);
      this.callbacks.onIllusionConnect?.(newIllusionEdge);
    }
  }

  _getBlockSurfaceWorld(nodeId) {
    const entry = this.blockById.get(nodeId);
    if (!entry) return null;
    const localCenter = new THREE.Vector3(0, entry.def.type === 'stair' ? 0 : 0.5, 0);
    entry.holder.updateMatrixWorld(true);
    entry.holder.localToWorld(localCenter);
    this.worldRoot.worldToLocal(localCenter);
    return localCenter;
  }

  _syncTravelerToCurrentNode() {
    if (!this.traveler || !this.state || this.activeStep) return;
    const p = this._getBlockSurfaceWorld(this.state.playerNodeId);
    if (p) this.traveler.group.position.copy(p);
  }

  _syncAllActorsInstant() {
    for (const e of this.state.enemies) {
      const actor = this.enemyActors.get(e.id);
      if (!actor) continue;
      if (e.alive) {
        actor.restoreAlive();
        const p = this._getBlockSurfaceWorld(e.nodeId);
        if (p) actor.group.position.copy(p);
        actor.setFacing(e.facing, true);
        actor.aiming = e.aiming;
        actor.stunned = e.stunned > 0;
      } else {
        actor.group.visible = false;
        actor.hitMesh.visible = false;
      }
    }
    if (this.allyActor && this.state.ally) {
      const p = this._getBlockSurfaceWorld(this.state.ally.nodeId);
      if (p) this.allyActor.group.position.copy(p);
      this.allyActor.setHp(this.state.ally.hp);
    }
  }

  _syncRidingEnemies() {
    for (const e of this.state.enemies) {
      if (!e.alive) continue;
      const actor = this.enemyActors.get(e.id);
      if (!actor || actor.moveAnim || actor.deathAnim) continue;
      const entry = this.blockById.get(e.nodeId);
      if (entry && entry.def.mechId) {
        const p = this._getBlockSurfaceWorld(e.nodeId);
        if (p) actor.group.position.copy(p);
        const rt = this.mechRuntimes.get(entry.def.mechId);
        if (rt && rt.def.type === 'rotate' && (rt.def.axis || 'y') === 'y') {
          const deltaAngle = rt.currentVal - rt.snappedVal * (Math.PI / 2);
          actor.targetYaw = dirKeyToYaw(e.facing) + deltaAngle;
          actor.facingYaw = actor.targetYaw;
          actor.body.rotation.y = actor.facingYaw;
        }
      }
    }
  }

  _syncOilAndFire() {
    for (const [nid, slick] of this.oilMeshes.entries()) {
      slick.mesh.visible = this.state.oilNodes.has(nid);
    }
    for (const [nid, barrel] of this.barrelMeshes.entries()) {
      barrel.group.visible = !this.state.spentBarrels.has(nid);
    }
    // Remove expired fire columns
    for (const [nid, fc] of Array.from(this.fireCols.entries())) {
      if (!(this.state.burning[nid] > 0)) {
        this.worldRoot.remove(fc.group);
        fc.dispose();
        this.fireCols.delete(nid);
      }
    }
    // Add newly burning fire columns
    for (const nid of Object.keys(this.state.burning)) {
      if (this.state.burning[nid] <= 0 || this.fireCols.has(nid)) continue;
      const fc = buildFireColumn(this.mats);
      const p = this._getBlockSurfaceWorld(nid);
      if (p) fc.group.position.copy(p);
      this.worldRoot.add(fc.group);
      this.fireCols.set(nid, fc);
    }
  }

  _updateWinchStates() {
    const pNode = this.graph.nodes.get(this.state.playerNodeId);
    const opts = {
      freeMechanisms: this.state.freeMechanisms,
      finaleGateReady: this.state.finaleGateReady,
      switches: this.state.switches,
    };
    for (const rt of this.mechRuntimes.values()) {
      const unlocked = isWinchUnlocked(rt.def, pNode, opts);
      rt.handle?.setLocked?.(!unlocked);
    }
    for (const [wid, pad] of this.winchPads.entries()) {
      pad.setEngaged(wid === this.state.playerNodeId && !this.state.freeMechanisms);
    }
    for (const c of this.chains) {
      c.chain.setEngaged(c.winchNodeId === this.state.playerNodeId && !this.state.freeMechanisms);
      c.chain.setDragging(Boolean(this.dragMech && this.dragMech.def.id === c.mechId && c.winchNodeId === this.state.playerNodeId));
    }
  }

  _updateChainsGeometry(t, dt) {
    if (this.state.freeMechanisms) return;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    for (const c of this.chains) {
      if (c.chain.shattered) continue;
      const wEntry = this.blockById.get(c.winchNodeId);
      const rt = this.mechRuntimes.get(c.mechId);
      const pad = this.winchPads.get(c.winchNodeId);
      if (!wEntry || !rt || !pad || !wEntry.active) continue;
      a.copy(pad.anchorLocal);
      wEntry.holder.updateMatrixWorld(true);
      wEntry.holder.localToWorld(a);
      this.worldRoot.worldToLocal(a);

      if (rt.anchorObj) {
        if (rt.def.type === 'rotate' && (rt.def.axis || 'y') === 'y') {
          // Anchor on the camera-facing front-top rim of the rotary wheel / axle so the chain stays clearly legible!
          b.set(0.32, 0.92, 0.32);
        } else if (rt.def.type === 'rotate') {
          b.set(0.18, 0.22, 0.28);
        } else {
          b.set(0.15, 0.15, 0.15);
        }
        rt.anchorObj.updateMatrixWorld(true);
        rt.anchorObj.localToWorld(b);
        this.worldRoot.worldToLocal(b);
      } else {
        b.set(...(rt.def.pivot || [0, 0, 0]));
      }
      c.chain.update(a, b, t, dt);
    }
  }

  _clearTelegraphs() {
    while (this.telegraphGroup.children.length > 0) {
      this.telegraphGroup.remove(this.telegraphGroup.children[0]);
    }
    for (const d of this.telegraphDisposables) d?.dispose?.();
    this.telegraphDisposables = [];
  }

  _rebuildTelegraphs() {
    this._clearTelegraphs();
    if (!this.state || !this.chapter || this.state.completed) return;

    const addQuad = (pos, color, opacity, size = 0.88, yOff = 0.032) => {
      const geo = new THREE.PlaneGeometry(size, size);
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
      const m = new THREE.Mesh(geo, mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(pos[0], pos[1] + yOff, pos[2]);
      m.raycast = () => {};
      this.telegraphGroup.add(m);
      this.telegraphDisposables.push(geo, mat);
      return m;
    };

    const addRing = (pos, color, opacity, rIn = 0.34, rOut = 0.44, yOff = 0.04, segs = 4) => {
      const geo = new THREE.RingGeometry(rIn, rOut, segs);
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
      const m = new THREE.Mesh(geo, mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(pos[0], pos[1] + yOff, pos[2]);
      m.raycast = () => {};
      this.telegraphGroup.add(m);
      this.telegraphDisposables.push(geo, mat);
      return m;
    };

    // 1. Enemy strike & crossbow beams
    for (const e of this.state.enemies) {
      if (!e.alive || e.stunned > 0) continue;
      if (e.strikeNodeId) {
        const p = this._getBlockSurfaceWorld(e.strikeNodeId);
        if (p) {
          addQuad([p.x, p.y, p.z], e.kind === 'shield' ? 0xd9261c : 0xc4281e, 0.36, 0.88);
          addRing([p.x, p.y, p.z], 0xff4c3b, 0.85, 0.36, 0.44, 0.042, 4);
        }
      }
      if (e.kind === 'crossbow') {
        const originP = this._getBlockSurfaceWorld(e.nodeId);
        const cells = e.aiming ? e.aimLine : e.sightLine;
        if (originP && cells && cells.length > 0) {
          const last = cells[cells.length - 1];
          const start = new THREE.Vector3(originP.x, originP.y + 0.62, originP.z);
          const end = new THREE.Vector3(last.x, last.y + 1.12, last.z);
          const dist = start.distanceTo(end);
          const geo = new THREE.CylinderGeometry(e.aiming ? 0.048 : 0.018, e.aiming ? 0.048 : 0.018, dist, 6);
          const mat = new THREE.MeshBasicMaterial({
            color: e.aiming ? 0xff2b1c : 0xc95a38,
            transparent: true,
            opacity: e.aiming ? 0.86 : 0.28,
            depthWrite: false,
          });
          const beam = new THREE.Mesh(geo, mat);
          beam.position.copy(start).add(end).multiplyScalar(0.5);
          beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3().subVectors(end, start).normalize());
          beam.raycast = () => {};
          this.telegraphGroup.add(beam);
          this.telegraphDisposables.push(geo, mat);

          if (e.aiming) {
            for (const c of cells) {
              if (c.nodeId) {
                const cp = this._getBlockSurfaceWorld(c.nodeId);
                if (cp) addQuad([cp.x, cp.y, cp.z], 0xff2b1c, 0.28, 0.82, 0.036);
              }
            }
          }
        }
      }
    }

    // 2. Crimson / Pebble valid target rings
    if (this.crimsonArmed) {
      for (const t of getCrimsonTargets(this.chapter, this.state)) {
        const p = this._getBlockSurfaceWorld(t.enemy.nodeId);
        if (p) {
          addQuad([p.x, p.y, p.z], 0xff2818, 0.34, 0.94, 0.044);
          addRing([p.x, p.y, p.z], 0xff8060, 0.95, 0.4, 0.49, 0.05, 4);
        }
      }
    } else if (this.pebbleArmed) {
      for (const e of this.state.enemies) {
        if (!e.alive) continue;
        const p = this._getBlockSurfaceWorld(e.nodeId);
        if (p) addRing([p.x, p.y, p.z], 0xaed4ff, 0.9, 0.38, 0.47, 0.05, 8);
      }
    }

    // 3. Guardian vow passive: peek to foresee enemies' next 2 moves!
    if (this.vow === 'guardian' && Math.abs(this.peekYaw) > 0.2 && hasLivingEnemies(this.state)) {
      const preds = predictEnemyPositions(this.chapter, this.state, 2);
      for (const list of Object.values(preds)) {
        list.forEach((step, idx) => {
          const p = this._getBlockSurfaceWorld(step.nodeId);
          if (p) {
            addRing([p.x, p.y, p.z], 0xf3f1d8, idx === 0 ? 0.65 : 0.36, 0.22 + idx * 0.05, 0.29 + idx * 0.05, 0.055, 4);
          }
        });
      }
    }
  }

  _spawnClickRipple(pos, reachable = true, customColor = null) {
    const color = customColor ?? (reachable ? 0xf6e6be : 0xb85848);
    const geo = new THREE.RingGeometry(0.18, 0.25, 4);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos[0], pos[1] + 0.03, pos[2]);
    mesh.raycast = () => {};
    this.worldRoot.add(mesh);
    this.effects.push({
      age: 0,
      life: 0.52,
      update(u) {
        const ease = 1 - Math.pow(1 - u, 3);
        mesh.scale.setScalar(0.55 + ease * 1.45);
        mat.opacity = (1 - u) * (reachable ? 0.88 : 0.65);
      },
      destroy: () => {
        this.worldRoot.remove(mesh);
        geo.dispose();
        mat.dispose();
      },
    });
  }

  _spawnArrowBolt(from, to) {
    if (!from || !to) return;
    const a = new THREE.Vector3(from[0], from[1] + 1.12, from[2]);
    const b = new THREE.Vector3(to[0], to[1] + 1.12, to[2]);
    const geo = new THREE.ConeGeometry(0.05, 0.42, 4);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd2a0 });
    const bolt = new THREE.Mesh(geo, mat);
    bolt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3().subVectors(b, a).normalize());
    bolt.position.copy(a);
    bolt.raycast = () => {};
    this.worldRoot.add(bolt);
    this.effects.push({
      age: 0,
      life: 0.16,
      update(u) {
        bolt.position.lerpVectors(a, b, u);
      },
      destroy: () => {
        this.worldRoot.remove(bolt);
        geo.dispose();
        mat.dispose();
      },
    });
  }

  _spawnSeamGlint(pos) {
    const tex = getInkTextures();
    const mat = new THREE.SpriteMaterial({ map: tex.glow, color: 0xfff0c4, transparent: true, opacity: 1.0, blending: THREE.AdditiveBlending, depthWrite: false });
    const sp = new THREE.Sprite(mat);
    sp.position.set(pos[0], pos[1] + 0.12, pos[2]);
    sp.scale.set(0.4, 0.4, 1);
    sp.raycast = () => {};
    this.worldRoot.add(sp);
    this.effects.push({
      age: 0,
      life: 0.85,
      update(u) {
        const peak = Math.sin(u * Math.PI);
        sp.scale.setScalar(0.6 + peak * 2.1);
        mat.opacity = peak * 0.95;
      },
      destroy: () => {
        this.worldRoot.remove(sp);
        mat.dispose();
      },
    });
  }

  _triggerChainShatter() {
    this.audio.playChainShatter();
    this.atmosphere.triggerTinnitusFlash();
    this.atmosphere.setStoryState({ heartscape: 1.0 });
    this.shakeAmt = 0.34;
    this.hitstopTimer = 0.1;
    for (const c of this.chains) {
      c.chain.shatter(this.worldRoot, this.effects);
    }
    for (const pad of this.winchPads.values()) pad.hide();
    for (const sh of this.memoryShadows) sh.setVisible(true);
    this._rebuildGraph(true);
    this._updateWinchStates();
    this.callbacks.onChainsShatter?.(this.chapter);
  }

  _processEvents(events) {
    let anyEnemyMoved = false;
    let shouldStopWalk = false;

    for (const ev of events) {
      switch (ev.type) {
        case 'switch_activated': {
          shouldStopWalk = true;
          this.switchControllers.get(ev.switchId)?.setActivated(true);
          this.audio.playSwitchSeal();
          this.atmosphere.pulseBloom(0.55);
          this.shakeAmt = Math.max(this.shakeAmt, 0.12);
          this._syncBlockVisibility(false);
          this._rebuildGraph(true);
          this.callbacks.onSwitchActivated?.(ev.switchId);
          break;
        }
        case 'relic_collected': {
          shouldStopWalk = true;
          this.inspectMarkers.get(ev.nodeId)?.setCollected(true);
          if (ev.relicId === 'lamp') {
            this.audio.playLampIgnite();
            this.atmosphere.setStoryState({ lampBoost: 1.0 });
          } else {
            this.audio.playRelicGrant(ev.relicId);
          }
          this.atmosphere.pulseBloom(0.42);
          this.callbacks.onRelicCollected?.(ev.relicId);
          break;
        }
        case 'chains_shatter': {
          shouldStopWalk = true;
          this._triggerChainShatter();
          break;
        }
        case 'story_trigger': {
          shouldStopWalk = true;
          this.callbacks.onStoryTrigger?.(ev.triggerId);
          break;
        }
        case 'mural_notch': {
          this.atmosphere.setStoryState({ muralShift: ev.notch - 1 });
          this.atmosphere.pulseBloom(0.28);
          this.callbacks.onWhisper?.(ev.text, '残壁血痕', 4600);
          break;
        }
        case 'fire_ignite': {
          this.audio.playFireIgnite();
          this.atmosphere.pulseBloom(0.95);
          this.shakeAmt = Math.max(this.shakeAmt, 0.2);
          for (const t of ev.tiles) {
            const entry = this.blockById.get(t.nodeId);
            if (entry) this.decals.push(spawnBattleDecal(entry.holder, 'fire'));
          }
          break;
        }
        case 'enemy_kill': {
          shouldStopWalk = true;
          const actor = this.enemyActors.get(ev.enemyId);
          if (actor) actor.triggerDeath(ev.cause);
          if (ev.cause === 'stealth' || ev.cause === 'crimson') {
            this.traveler?.triggerLunge();
            this.audio.playSlashKill();
            this.hitstopTimer = 0.095;
            this.atmosphere.triggerWoodblockFlash(ev.cause === 'crimson' ? 1.25 : 0.95, ev.cause === 'crimson');
            this.shakeAmt = Math.max(this.shakeAmt, ev.cause === 'crimson' ? 0.28 : 0.18);
          } else if (ev.cause === 'crush') {
            this.audio.playCrushKill();
            this.hitstopTimer = 0.1;
            this.atmosphere.triggerWoodblockFlash(1.1, false);
            this.shakeAmt = Math.max(this.shakeAmt, 0.3);
          } else if (ev.cause === 'fall') {
            this.audio.playFallKill();
            this.atmosphere.triggerWoodblockFlash(0.65, false);
            this.shakeAmt = Math.max(this.shakeAmt, 0.14);
          } else if (ev.cause === 'fire') {
            this.atmosphere.triggerWoodblockFlash(0.9, true);
          } else if (ev.cause === 'friendly_fire') {
            this.audio.playSlashKill();
            this.hitstopTimer = 0.095;
            this.atmosphere.triggerWoodblockFlash(1.1, true);
            this.shakeAmt = Math.max(this.shakeAmt, 0.24);
          }
          if (ev.cause !== 'fall') {
            const entry = this.blockById.get(ev.nodeId);
            if (entry) this.decals.push(spawnBattleDecal(entry.holder, ev.cause));
          }
          if (ev.cause === 'crimson') {
            this.callbacks.onRageDelta?.(1);
          }
          this.callbacks.onEnemyKilled?.(ev);
          break;
        }
        case 'crossbow_lock': {
          shouldStopWalk = true;
          const actor = this.enemyActors.get(ev.enemyId);
          if (actor) actor.aiming = true;
          this.audio.playBowDraw();
          break;
        }
        case 'crossbow_fire': {
          shouldStopWalk = true;
          const actor = this.enemyActors.get(ev.enemyId);
          if (actor) actor.aiming = false;
          this.audio.playBowFire();
          this._spawnArrowBolt(ev.from, ev.to);
          break;
        }
        case 'enemy_strike': {
          shouldStopWalk = true;
          this.enemyActors.get(ev.enemyId)?.triggerLunge();
          break;
        }
        case 'ally_counter': {
          shouldStopWalk = true;
          this.allyActor?.setHp(ev.allyHp);
          this.allyActor?.triggerSlam();
          const ea = this.enemyActors.get(ev.enemyId);
          if (ea) ea.stunned = true;
          this.audio.playAllyCounter();
          this.shakeAmt = Math.max(this.shakeAmt, 0.24);
          this.hitstopTimer = 0.08;
          this.atmosphere.triggerWoodblockFlash(0.8, false);
          this.callbacks.onWhisper?.('“快！师兄撑不住第二下了！”', '陈仲', 4200, 'crimson');
          break;
        }
        case 'enemy_move': {
          anyEnemyMoved = true;
          shouldStopWalk = true;
          const actor = this.enemyActors.get(ev.enemyId);
          const toP = this._getBlockSurfaceWorld(ev.to);
          if (actor && toP) {
            actor.moveAnim = { from: actor.group.position.clone(), to: toP, t: 0 };
            actor.setFacing(ev.facing);
          }
          break;
        }
        case 'enemy_turn':
        case 'enemy_rotated': {
          const actor = this.enemyActors.get(ev.enemyId);
          if (actor) actor.setFacing(ev.facing);
          break;
        }
        case 'pebble_toss': {
          this.audio.playPebbleToss();
          const actor = this.enemyActors.get(ev.enemyId);
          if (actor) {
            actor.setFacing(ev.facing);
            actor.aiming = false;
          }
          const p = this._getBlockSurfaceWorld(ev.nodeId);
          if (p) this._spawnClickRipple([p.x, p.y, p.z], true, 0xaed4ff);
          break;
        }
        case 'player_die':
        case 'ally_die': {
          shouldStopWalk = true;
          this.audio.playPlayerDie();
          this.atmosphere.triggerWoodblockFlash(1.3, true);
          this.shakeAmt = 0.36;
          this.hitstopTimer = 0.12;
          if (ev.type === 'player_die') this.traveler?.triggerDie();
          if (ev.type === 'ally_die') this.allyActor?.setHp(0);
          setTimeout(() => {
            if (this.state && (this.state.playerDead || this.state.allyDead)) {
              this.callbacks.onDeathState?.(this.state.deathReason);
            }
          }, 260);
          break;
        }
        case 'finale_gate_ready': {
          shouldStopWalk = true;
          this._syncBlockVisibility(true);
          this.atmosphere.setStoryState({ siegeIntensity: 1.35 });
          this.audio.playWarHorn();
          this.callbacks.onFinaleGateReady?.(this.chapter);
          break;
        }
        case 'chapter_complete': {
          shouldStopWalk = true;
          this.traveler.isWalking = false;
          this.traveler.isBowing = true;
          this.traveler.faceDirection(1, 1);
          this.hoverRing.visible = false;
          if (this.goalController) this.goalController.triggerBloom();
          if (this.chapter.id === 'courtyard') {
            this.atmosphere.setStoryState({ smokeLevel: 1.0 });
            this.audio.playWarHorn();
          } else {
            this.audio.playAltarBloom();
          }
          this.atmosphere.pulseBloom(1.0);
          setTimeout(() => this.callbacks.onChapterComplete?.(this.chapter), 1650);
          break;
        }
        default:
          break;
      }
    }

    if (anyEnemyMoved) {
      this.audio.playArmorStep();
      this.actionLockTimer = Math.max(this.actionLockTimer, 0.18);
    }

    // Sync enemy flags (stunned/aiming)
    for (const e of this.state.enemies) {
      const actor = this.enemyActors.get(e.id);
      if (!actor || !e.alive) continue;
      actor.stunned = e.stunned > 0;
      actor.aiming = e.aiming;
    }

    if (shouldStopWalk) this.walkQueue = [];

    this._syncOilAndFire();
    this._rebuildGraph(false);
    this._updateWinchStates();
    this._rebuildTelegraphs();
    this._emitState();
  }

  _isAnyMechanismMoving() {
    if (this.dragMech) return true;
    for (const rt of this.mechRuntimes.values()) {
      if (Math.abs(rt.currentVal - rt.targetVal) > 0.015) return true;
    }
    return false;
  }

  _updateCamera(dt) {
    const qHeld = this.keysHeld.has('KeyQ');
    const eHeld = this.keysHeld.has('KeyE');
    if (qHeld && !eHeld) {
      this.targetPeekYaw = -0.78;
      this.isPeeking = true;
    } else if (eHeld && !qHeld) {
      this.targetPeekYaw = 0.78;
      this.isPeeking = true;
    } else if (!this.peekDragActive) {
      this.targetPeekYaw = 0;
      this.targetPeekPitch = 0;
      if (this.isPeeking && Math.abs(this.peekYaw) < 0.01 && Math.abs(this.peekPitch) < 0.01) {
        this.isPeeking = false;
        this.callbacks.onPeekChange?.(false);
      }
    }

    const spring = this.peekDragActive || qHeld || eHeld ? 14 : 7.5;
    const k = dt > 0 ? Math.min(1, dt * spring) : 1;
    this.peekYaw += (this.targetPeekYaw - this.peekYaw) * k;
    this.peekPitch += (this.targetPeekPitch - this.peekPitch) * k;
    if (!this.peekDragActive && !qHeld && !eHeld && Math.abs(this.peekYaw) < 0.002 && Math.abs(this.peekPitch) < 0.002) {
      this.peekYaw = 0;
      this.peekPitch = 0;
    }

    // Reveal peek blood inscriptions & refresh Guardian vow prediction overlay!
    const peekMag = Math.abs(this.peekYaw);
    const runeOp = Math.max(0, Math.min(0.95, (peekMag - 0.18) / 0.35));
    for (const item of this.peekRunes) {
      item.rune.setOpacity(runeOp);
      if (runeOp > 0.7 && item.whisper && !this.seenPeekRunes.has(item.id)) {
        this.seenPeekRunes.add(item.id);
        this.callbacks.onWhisper?.(item.whisper, '观象 · 碑阴', 4200, 'crimson');
      }
    }
    const peekActiveNow = peekMag > 0.2;
    if (peekActiveNow !== this._wasPeekActiveForTelegraph) {
      this._wasPeekActiveForTelegraph = peekActiveNow;
      if (this.vow === 'guardian') this._rebuildTelegraphs();
    }

    const prevZoom = this.zoom;
    this.zoom += (this.targetZoom - this.zoom) * (dt > 0 ? Math.min(1, dt * 10) : 1);
    if (Math.abs(this.zoom - prevZoom) > 0.0004) this._applyFrustum();

    this.shakeAmt = Math.max(0, this.shakeAmt - dt * 0.42);
    const sx = this.shakeAmt > 0 ? Math.sin(this.time * 48) * this.shakeAmt : 0;
    const sy = this.shakeAmt > 0 ? Math.cos(this.time * 57) * this.shakeAmt : 0;

    const yaw = CANONICAL_YAW + this.peekYaw;
    const pitch = Math.max(0.18, Math.min(1.12, CANONICAL_PITCH + this.peekPitch));
    const cx = this.cameraTarget.x + sx;
    const cy = this.cameraTarget.y + sy;
    const cz = this.cameraTarget.z;
    const horiz = Math.cos(pitch) * CAM_DIST;
    this.camera.position.set(cx + Math.sin(yaw) * horiz, cy + Math.sin(pitch) * CAM_DIST, cz + Math.cos(yaw) * horiz);
    this.camera.lookAt(cx, cy, cz);

    this.atmosphere.setParallax(-this.peekYaw * 1.4 - this.pointerNdc.x * 0.22, this.peekPitch * 1.2 + this.pointerNdc.y * 0.12);
  }

  _applyFrustum() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const aspect = w / h;
    const minAspect = 1.42;
    const aspectPad = aspect < minAspect ? minAspect / aspect : 1.0;
    const halfH = (this.baseViewHeight * aspectPad) / (2 * this.zoom);
    const halfW = halfH * aspect;
    this.camera.left = -halfW;
    this.camera.right = halfW;
    this.camera.top = halfH;
    this.camera.bottom = -halfH;
    this.camera.updateProjectionMatrix();
  }

  resize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.renderer.setSize(w, h, false);
    this._applyFrustum();
    this.atmosphere.resize(w, h);
  }

  start() {
    this._lastTs = performance.now();
    const tick = (ts) => {
      this._raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (ts - this._lastTs) / 1000));
      this._lastTs = ts;
      this._update(dt);
    };
    this._raf = requestAnimationFrame(tick);
  }

  _update(dt) {
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.atmosphere.updateAndRender(dt);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    this.time += dt;
    if (this.risingLockTimer > 0) this.risingLockTimer = Math.max(0, this.risingLockTimer - dt);
    if (this.actionLockTimer > 0) this.actionLockTimer = Math.max(0, this.actionLockTimer - dt);

    // 1. Rising blocks
    for (const entry of this.blockEntries) {
      if (entry.active && entry.riseProgress < 1) {
        if (entry.riseDelay > 0) {
          entry.riseDelay -= dt;
        } else {
          entry.riseProgress = Math.min(1, entry.riseProgress + dt * 1.15);
          const ease = 1 - Math.pow(1 - entry.riseProgress, 3);
          entry.holder.position.y = entry.baseLocalY - (1 - ease) * 12;
        }
      }
    }

    // 2. Smoothly interpolate snapping mechanisms
    for (const rt of this.mechRuntimes.values()) {
      if (this.dragMech && this.dragMech.def.id === rt.def.id) {
        this._applyMechTransform(rt);
        continue;
      }
      const diff = rt.targetVal - rt.currentVal;
      if (Math.abs(diff) > 0.0015) {
        rt.currentVal += diff * Math.min(1, dt * 14.5);
        this._applyMechTransform(rt);
      } else if (rt.isSnapping) {
        rt.currentVal = rt.targetVal;
        rt.isSnapping = false;
        this._applyMechTransform(rt);
        const rawStep = rt.def.type === 'rotate' ? Math.round(rt.targetVal / (Math.PI / 2)) : Math.round(rt.targetVal);
        const newSnap = clampMechStep(rt.def, rawStep);
        if (newSnap !== rt.snappedVal) {
          const oldSnap = rt.snappedVal;
          this._pushUndo();
          const res = applyMechanismMove(this.chapter, this.state, rt.def.id, newSnap);
          if (!res.ok) {
            this.undoStack.pop();
            rt.targetVal = rt.def.type === 'rotate' ? oldSnap * (Math.PI / 2) : oldSnap;
            rt.isSnapping = true;
            this.audio.playBlocked();
          } else {
            rt.snappedVal = newSnap;
            if (rt.def.requiresFinaleGate) {
              if (newSnap === rt.def.min) {
                this.audio.playGateSlam();
                this.shakeAmt = 0.42;
                this.atmosphere.setStoryState({ gateClose: 1.0 });
                this.callbacks.onFinaleGateProgress?.(1);
                this.callbacks.onFinaleGateSlammed?.(this.chapter);
              } else {
                const p = (rt.def.max - newSnap) / Math.max(1, rt.def.max - rt.def.min);
                this.callbacks.onFinaleGateProgress?.(p);
                this.atmosphere.setStoryState({ gateClose: p * 0.72 });
              }
            } else {
              this._rebuildGraph(true);
              this._processEvents(res.events);
            }
          }
        }
      }
    }

    // 3. Traveler & riding actors
    this._updateTraveler(dt);
    this.traveler?.update(this.time, dt);
    this._syncRidingEnemies();
    for (const actor of this.enemyActors.values()) actor.update(this.time, dt);
    this.allyActor?.update(this.time, dt);
    for (const fc of this.fireCols.values()) fc.update(this.time);
    this._updateChainsGeometry(this.time, dt);

    // 4. Prop animators & effects
    for (const fn of this.animators) fn(this.time, dt);
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.age += dt;
      const u = Math.min(1, fx.age / fx.life);
      fx.update(u, dt);
      if (u >= 1) {
        fx.destroy();
        this.effects.splice(i, 1);
      }
    }

    // 5. Camera & hover diamond
    this._updateCamera(dt);
    if (this.hoverRing.visible) {
      const s = 0.96 + Math.sin(this.time * 4.5) * 0.05;
      this.hoverRing.scale.setScalar(s);
    }

    this.atmosphere.updateAndRender(dt);
    this.renderer.render(this.scene, this.camera);
  }

  _updateTraveler(dt) {
    if (!this.traveler || !this.chapter || !this.state) return;

    if (
      !this.activeStep &&
      this.walkQueue.length > 0 &&
      !this._isAnyMechanismMoving() &&
      this.actionLockTimer <= 0 &&
      !this.state.playerDead &&
      !this.state.allyDead
    ) {
      const next = this.walkQueue.shift();
      this._pushUndo();
      this.activeStep = next;
      this.walkT = 0;
      this.stepSoundPlayed = false;
      this.traveler.isWalking = true;
    }

    if (this.activeStep) {
      const { from, to, edge, isCrimson } = this.activeStep;
      const fromNode = this.graph.nodes.get(from);
      const toNode = this.graph.nodes.get(to);
      if (!fromNode || !toNode) {
        this.activeStep = null;
        this.walkQueue = [];
        this.traveler.isWalking = false;
        return;
      }

      this.walkT += dt * (isCrimson ? WALK_SPEED * 2.1 : WALK_SPEED);
      if (!this.stepSoundPlayed && this.walkT > 0.35) {
        this.stepSoundPlayed = true;
        this.audio.playStep(this.palette.audioProfile);
      }

      const t = Math.min(1, this.walkT);
      let x, y, z, dx, dz;
      if (t < 0.5 && edge) {
        const u = t * 2;
        const a = fromNode.surfaceCenter;
        const b = edge.fromPortal;
        x = a[0] + (b[0] - a[0]) * u;
        y = a[1] + (b[1] - a[1]) * u;
        z = a[2] + (b[2] - a[2]) * u;
        dx = b[0] - a[0];
        dz = b[2] - a[2];
      } else if (edge) {
        const u = (t - 0.5) * 2;
        const a = edge.toPortal;
        const b = toNode.surfaceCenter;
        x = a[0] + (b[0] - a[0]) * u;
        y = a[1] + (b[1] - a[1]) * u;
        z = a[2] + (b[2] - a[2]) * u;
        dx = b[0] - a[0];
        dz = b[2] - a[2];
      } else {
        const a = fromNode.surfaceCenter;
        const b = toNode.surfaceCenter;
        x = a[0] + (b[0] - a[0]) * t;
        y = a[1] + (b[1] - a[1]) * t;
        z = a[2] + (b[2] - a[2]) * t;
        dx = b[0] - a[0];
        dz = b[2] - a[2];
      }

      this.traveler.group.position.set(x, y, z);
      this.traveler.faceDirection(dx, dz);

      if (edge && edge.isIllusion) {
        const seamDist = Math.abs(t - 0.5) / 0.2;
        this.traveler.setShadowFade(Math.min(1, 0.15 + seamDist * 0.85));
      } else {
        this.traveler.setShadowFade(1);
      }

      if (this.walkT >= 1) {
        this.activeStep = null;
        this.traveler.setShadowFade(1);
        const wasOnWinch = this.winchPads.has(this.state.playerNodeId);
        const res = applyPlayerStep(this.chapter, this.state, to, { isCrimson: Boolean(isCrimson) });
        if (!res.ok) {
          this.undoStack.pop();
          this.walkQueue = [];
          this._syncTravelerToCurrentNode();
          this.traveler.isWalking = false;
          return;
        }
        if (this.winchPads.has(to) && !wasOnWinch && !this.state.freeMechanisms) {
          this.walkQueue = []; // stop cleanly on winch so player can immediately crank!
          this.audio.playWinchEngage();
          const mech = this.chapter.mechanisms.find((m) => m.winchNodeIds && m.winchNodeIds.includes(to));
          if (mech) this.callbacks.onHoverHint?.(`${mech.label}已衔链 · 拖拽或轻点手柄`);
        }
        if (this.walkQueue.length === 0) this.traveler.isWalking = false;
        this._processEvents(res.events);
      }
    } else {
      this._syncTravelerToCurrentNode();
    }
  }

  // =================== POINTER & KEYBOARD INPUT ===================

  _setPointerNdc(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  _projectToScreen(vec3) {
    const p = vec3.clone().project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: rect.left + (p.x * 0.5 + 0.5) * rect.width,
      y: rect.top + (-p.y * 0.5 + 0.5) * rect.height,
    };
  }

  _pickHandle() {
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.handlePickMeshes, false);
    for (const h of hits) {
      const id = h.object.userData.mechId;
      const rt = this.mechRuntimes.get(id);
      if (rt && rt.def.requiresFinaleGate && !this.state.finaleGateReady) continue;
      if (this.state.finaleGateReady && rt && !rt.def.requiresFinaleGate) continue;
      return id;
    }
    return null;
  }

  _pickEnemy() {
    if (!hasLivingEnemies(this.state)) return null;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.enemyPickMeshes, false);
    for (const h of hits) {
      if (!h.object.visible) continue;
      const eid = h.object.userData.enemyId;
      const e = this.state.enemies.find((x) => x.id === eid && x.alive);
      if (e) return e;
    }
    return null;
  }

  _pickWalkNode() {
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.walkPickMeshes, false);
    for (const h of hits) {
      const nodeId = h.object.userData.nodeId;
      if (!nodeId || !this.graph.nodes.has(nodeId)) continue;
      const entry = this.blockById.get(nodeId);
      if (entry && (!entry.active || entry.riseProgress < 0.85)) continue;
      return this.graph.nodes.get(nodeId);
    }
    return null;
  }

  _clearEnemyHover() {
    if (this.hoveredEnemyId) {
      this.enemyActors.get(this.hoveredEnemyId)?.setHighlight(0);
      this.hoveredEnemyId = null;
    }
  }

  _updateHover() {
    if (!this.active || !this.state || this.state.completed || this.state.playerDead || this.state.allyDead || this.dragMech || this.peekDragActive) {
      this.hoverRing.visible = false;
      this._clearEnemyHover();
      return;
    }

    // 1. Mechanism handle hover
    const mechId = this._pickHandle();
    if (mechId !== this.hoveredMechId) {
      if (this.hoveredMechId) this.mechRuntimes.get(this.hoveredMechId)?.handle?.setHover(0);
      this.hoveredMechId = mechId;
      if (mechId) this.mechRuntimes.get(mechId)?.handle?.setHover(1);
    }
    if (mechId) {
      this._clearEnemyHover();
      this.hoverRing.visible = false;
      const rt = this.mechRuntimes.get(mechId);
      const pNode = this.graph.nodes.get(this.state.playerNodeId);
      const chk = canMoveMechanism(rt.def, pNode, {
        freeMechanisms: this.state.freeMechanisms,
        finaleGateReady: this.state.finaleGateReady,
        switches: this.state.switches,
      });
      if (rt.def.requiresFinaleGate) {
        this.canvas.style.cursor = 'ns-resize';
        this.callbacks.onHoverHint?.('千斤铁闸 · 按住向下拖拽落闸');
      } else if (chk.allowed) {
        this.canvas.style.cursor = 'grab';
        const combatTag = hasLivingEnemies(this.state) ? ' · 每次 1 格 (耗 1 动)' : ' · 拖拽或轻点移动';
        this.callbacks.onHoverHint?.(`${rt.def.label}${combatTag}`);
      } else {
        this.canvas.style.cursor = 'not-allowed';
        this.callbacks.onHoverHint?.(
          chk.reason === 'winch' ? `${rt.def.label} · 需先踏上铁链所系绞盘` : `${rt.def.label} · 此刻不可扳动`
        );
      }
      return;
    }

    if (this._isAnyMechanismMoving() || Math.abs(this.peekYaw) > 0.04 || this.state.finaleGateReady) {
      this.hoverRing.visible = false;
      this._clearEnemyHover();
      this.canvas.style.cursor = 'default';
      return;
    }

    // 2. Enemy hover
    const enemy = this._pickEnemy();
    if (enemy) {
      if (this.hoveredEnemyId !== enemy.id) {
        this._clearEnemyHover();
        this.hoveredEnemyId = enemy.id;
      }
      const p = this._getBlockSurfaceWorld(enemy.nodeId);
      if (this.pebbleArmed) {
        this.enemyActors.get(enemy.id)?.setHighlight(0.9);
        if (p) {
          this.hoverRing.visible = true;
          this.hoverRing.position.set(p.x, p.y + 0.04, p.z);
          this.hoverRingMat.color.setHex(0xaed4ff);
          this.hoverRingMat.opacity = 0.95;
        }
        this.canvas.style.cursor = 'pointer';
        this.callbacks.onHoverHint?.('掷石引声 · 诱其转身并打断瞄准');
        return;
      }
      if (this.crimsonArmed) {
        const valid = getCrimsonTargets(this.chapter, this.state).some((t) => t.enemy.id === enemy.id);
        this.enemyActors.get(enemy.id)?.setHighlight(valid ? 1.0 : 0.15);
        if (p) {
          this.hoverRing.visible = true;
          this.hoverRing.position.set(p.x, p.y + 0.04, p.z);
          this.hoverRingMat.color.setHex(valid ? 0xff3b28 : 0x6e6a64);
          this.hoverRingMat.opacity = valid ? 0.95 : 0.35;
        }
        this.canvas.style.cursor = valid ? 'pointer' : 'not-allowed';
        this.callbacks.onHoverHint?.(valid ? '赤髓破甲 · 点击突进斩杀 (杀意 +1)' : '超出赤髓突进射程 (需 2 格内)');
        return;
      }
      const canKill = canStealthKill(this.graph, this.state, enemy);
      this.enemyActors.get(enemy.id)?.setHighlight(canKill ? 1.0 : 0.2);
      if (p) {
        this.hoverRing.visible = true;
        this.hoverRing.position.set(p.x, p.y + 0.04, p.z);
        this.hoverRingMat.color.setHex(canKill ? 0xff4836 : 0x9e5048);
        this.hoverRingMat.opacity = canKill ? 0.95 : 0.5;
      }
      this.canvas.style.cursor = canKill ? 'pointer' : 'not-allowed';
      const kindName = enemy.kind === 'shield' ? '铁盾重卒' : enemy.kind === 'crossbow' ? '强弩手' : '玄甲矛兵';
      this.callbacks.onHoverHint?.(
        canKill
          ? `${kindName} · 点击暗杀割喉 (1 动)`
          : enemy.kind === 'shield'
          ? `${kindName} · 免疫近战，需用机关/火油或赤髓煞`
          : `${kindName} · 需绕至侧背或借机关击杀`
      );
      return;
    }
    this._clearEnemyHover();

    // 3. Walk tile hover
    const node = this._pickWalkNode();
    if (node) {
      if (this.state.ally?.alive && node.id === this.state.ally.nodeId) {
        this.hoverRing.visible = false;
        this.canvas.style.cursor = 'default';
        this.callbacks.onHoverHint?.(`陈仲 · 铁链锁柱 (余力 ${this.state.ally.hp}/${this.state.ally.maxHp})`);
        return;
      }
      if (isBurning(this.state, node.id)) {
        this.hoverRing.visible = true;
        this.hoverRing.position.set(node.surfaceCenter[0], node.surfaceCenter[1] + 0.03, node.surfaceCenter[2]);
        this.hoverRingMat.color.setHex(0xff6b28);
        this.hoverRingMat.opacity = 0.55;
        this.canvas.style.cursor = 'not-allowed';
        this.callbacks.onHoverHint?.(`猛火焚路 · 尚余 ${this.state.burning[node.id]} 回合`);
        return;
      }
      const blocked = new Set();
      for (const e of this.state.enemies) if (e.alive) blocked.add(e.nodeId);
      if (this.state.ally?.alive) blocked.add(this.state.ally.nodeId);
      for (const nid of Object.keys(this.state.burning)) if (this.state.burning[nid] > 0) blocked.add(nid);

      const reachable = node.id === this.state.playerNodeId || Boolean(findPath(this.graph.adj, this.state.playerNodeId, node.id, { blockedSet: blocked }));
      this.hoverRing.visible = true;
      this.hoverRing.position.set(node.surfaceCenter[0], node.surfaceCenter[1] + 0.025 + (node.type === 'stair' ? 0.22 : 0), node.surfaceCenter[2]);
      this.hoverRingMat.color.setHex(reachable ? 0xf6e6be : 0x8f8a80);
      this.hoverRingMat.opacity = reachable ? 0.85 : 0.25;
      this.hoverDotMat.opacity = reachable ? 0.9 : 0.2;
      this.canvas.style.cursor = reachable ? 'pointer' : 'default';

      if (this.winchPads.has(node.id) && !this.state.freeMechanisms) {
        const mech = this.chapter.mechanisms.find((m) => m.winchNodeIds && m.winchNodeIds.includes(node.id));
        this.callbacks.onHoverHint?.(
          node.id === this.state.playerNodeId
            ? `${mech?.label || '机关'}绞盘 · 拖拽或轻点青铜手柄`
            : `绞盘 · 踏上即可扳动${mech?.label || '机关'}`
        );
      } else {
        this.callbacks.onHoverHint?.('');
      }
    } else {
      this.hoverRing.visible = false;
      this.canvas.style.cursor = 'default';
      this.callbacks.onHoverHint?.('');
    }
  }

  _onPointerDown = (e) => {
    if (!this.active || !this.chapter || !this.state) return;
    this._setPointerNdc(e.clientX, e.clientY);

    if (e.button === 2 || e.button === 1) {
      this.peekDragActive = true;
      this.peekLastClient = { x: e.clientX, y: e.clientY };
      this.isPeeking = true;
      this.canvas.style.cursor = 'move';
      this.callbacks.onPeekChange?.(true);
      return;
    }

    if (e.button !== 0 || this.state.completed || this.state.playerDead || this.state.allyDead) return;

    // 1. Mechanism handle
    const mechId = this._pickHandle();
    if (mechId) {
      if (this.activeStep || this.walkQueue.length > 0 || this.actionLockTimer > 0) {
        this.audio.playBlocked();
        return;
      }
      const rt = this.mechRuntimes.get(mechId);
      const pNode = this.graph.nodes.get(this.state.playerNodeId);
      const chk = canMoveMechanism(rt.def, pNode, {
        freeMechanisms: this.state.freeMechanisms,
        finaleGateReady: this.state.finaleGateReady,
        switches: this.state.switches,
      });
      if (!chk.allowed) {
        this.audio.playWinchLocked();
        if (chk.reason === 'winch') {
          for (const wid of rt.def.winchNodeIds || []) this.winchPads.get(wid)?.pulsePrompt();
          for (const c of this.chains) if (c.mechId === mechId) c.chain.pulsePrompt();
          this.callbacks.onToast?.(`需先踏上铁链所系绞盘，方可扳动「${rt.def.label}」`);
        } else if (chk.reason === 'tilt') {
          this.callbacks.onToast?.('不可在自己脚下掀翻暗板');
        }
        return;
      }
      this.crimsonArmed = false;
      this.pebbleArmed = false;
      this.traveler?.setCrimsonArmed(false);
      this.dragMech = rt;
      this.dragStartSnap = rt.snappedVal;
      this.dragStartRawStep = rt.def.type === 'rotate' ? Math.round(rt.currentVal / (Math.PI / 2)) : Math.round(rt.currentVal);
      this.dragStartClient = { x: e.clientX, y: e.clientY };
      this.dragLastClient = { x: e.clientX, y: e.clientY };
      this.dragMoved = false;
      rt.isSnapping = false;
      this._updateWinchStates();
      this.canvas.style.cursor = rt.def.requiresFinaleGate ? 'ns-resize' : 'grabbing';
      this.canvas.setPointerCapture?.(e.pointerId);
      return;
    }

    if (this._isAnyMechanismMoving() || Math.abs(this.peekYaw) > 0.04 || this.actionLockTimer > 0 || this.state.finaleGateReady) {
      return;
    }

    // 2. Enemy click (pebble / crimson / stealth kill)
    const enemy = this._pickEnemy();
    if (enemy && !this.activeStep) {
      if (this.pebbleArmed) {
        this._pushUndo();
        this.pebbleArmed = false;
        const res = applyPebbleToss(this.chapter, this.state, enemy.id);
        if (res.ok) this._processEvents(res.events);
        else this.undoStack.pop();
        return;
      }
      if (this.crimsonArmed) {
        const target = getCrimsonTargets(this.chapter, this.state).find((t) => t.enemy.id === enemy.id);
        if (target) {
          this.crimsonArmed = false;
          this.traveler?.setCrimsonArmed(false);
          this.walkQueue = [{ from: this.state.playerNodeId, to: enemy.nodeId, edge: target.path.length === 1 ? target.path[0].edge : null, isCrimson: true }];
          this._rebuildTelegraphs();
          this._emitState();
        } else {
          this.audio.playBlocked();
        }
        return;
      }
      if (canStealthKill(this.graph, this.state, enemy)) {
        const edge = (this.graph.adj.get(this.state.playerNodeId) || []).find((ed) => !ed.isIllusion && ed.to === enemy.nodeId);
        if (edge) {
          this.walkQueue = [{ from: this.state.playerNodeId, to: enemy.nodeId, edge }];
          return;
        }
      } else {
        this.audio.playBlocked();
        this.callbacks.onToast?.(enemy.kind === 'shield' ? '铁盾重卒免疫近战，需用机关/火油或赤髓煞' : '正面不可刺杀，请绕至侧背或转动机关');
        return;
      }
    }

    // Cancel ability modes when clicking empty ground
    if (this.crimsonArmed || this.pebbleArmed) {
      this.crimsonArmed = false;
      this.pebbleArmed = false;
      this.traveler?.setCrimsonArmed(false);
      this._rebuildTelegraphs();
      this._emitState();
    }

    // 3. Walk click
    const node = this._pickWalkNode();
    if (!node) return;
    if (node.id === this.state.playerNodeId) {
      this._spawnClickRipple(node.surfaceCenter, true);
      return;
    }
    if (this.state.ally?.alive && node.id === this.state.ally.nodeId) return;
    if (isBurning(this.state, node.id)) {
      this.audio.playBlocked();
      return;
    }
    // Check if clicking the tile directly underneath an enemy
    const occEnemy = getEnemyAt(this.state, node.id);
    if (occEnemy && canStealthKill(this.graph, this.state, occEnemy)) {
      const edge = (this.graph.adj.get(this.state.playerNodeId) || []).find((ed) => !ed.isIllusion && ed.to === node.id);
      if (edge) {
        this.walkQueue = [{ from: this.state.playerNodeId, to: node.id, edge }];
        return;
      }
    }

    const blocked = new Set();
    for (const en of this.state.enemies) if (en.alive) blocked.add(en.nodeId);
    if (this.state.ally?.alive) blocked.add(this.state.ally.nodeId);
    for (const nid of Object.keys(this.state.burning)) if (this.state.burning[nid] > 0) blocked.add(nid);

    const fromId = this.activeStep ? this.activeStep.to : this.state.playerNodeId;
    const path = findPath(this.graph.adj, fromId, node.id, { blockedSet: blocked });
    if (path && path.length > 0) {
      this.walkQueue = path;
      this._spawnClickRipple(node.surfaceCenter, true);
      this.audio.playUi('soft');
    } else {
      this._spawnClickRipple(node.surfaceCenter, false);
      const cur = this.graph.nodes.get(this.state.playerNodeId);
      if (cur && this.traveler) {
        this.traveler.faceDirection(node.pos[0] - cur.pos[0], node.pos[2] - cur.pos[2]);
      }
    }
  };

  _onPointerMove = (e) => {
    this._setPointerNdc(e.clientX, e.clientY);

    if (this.peekDragActive) {
      const dx = e.clientX - this.peekLastClient.x;
      const dy = e.clientY - this.peekLastClient.y;
      this.peekLastClient = { x: e.clientX, y: e.clientY };
      this.targetPeekYaw = Math.max(-1.1, Math.min(1.1, this.targetPeekYaw - dx * 0.0068));
      this.targetPeekPitch = Math.max(-0.34, Math.min(0.42, this.targetPeekPitch + dy * 0.005));
      return;
    }

    if (this.dragMech) {
      const dx = e.clientX - this.dragLastClient.x;
      const dy = e.clientY - this.dragLastClient.y;
      this.dragLastClient = { x: e.clientX, y: e.clientY };
      if (Math.hypot(e.clientX - this.dragStartClient.x, e.clientY - this.dragStartClient.y) > 6) {
        this.dragMoved = true;
      }
      const rt = this.dragMech;
      const inCombat = hasLivingEnemies(this.state);

      if (rt.def.requiresFinaleGate) {
        const totalDy = e.clientY - this.dragStartClient.y;
        const p = Math.max(0, Math.min(1, totalDy / 220));
        this.setFinaleGateNormalized(p, false);
        return;
      }

      if (rt.def.type === 'rotate') {
        const ax = rt.def.axis || 'y';
        let dAngle;
        if (ax === 'y') {
          const pivotWorld = new THREE.Vector3(...rt.def.pivot);
          if (rt.def.handleOffset) pivotWorld.add(new THREE.Vector3(...rt.def.handleOffset));
          const center = this._projectToScreen(pivotWorld);
          const rx = e.clientX - center.x;
          const ry = e.clientY - center.y;
          const r2 = rx * rx + ry * ry;
          dAngle = r2 > 900 ? (-(rx * dy - ry * dx) / r2) * 1.15 : dx * 0.015;
        } else {
          dAngle = (dy + dx * 0.6) * 0.016;
        }
        dAngle = Math.max(-0.32, Math.min(0.32, dAngle));
        let nextVal = rt.currentVal + dAngle;
        if (rt.def.min !== undefined && rt.def.max !== undefined) {
          nextVal = Math.max(rt.def.min * (Math.PI / 2), Math.min(rt.def.max * (Math.PI / 2), nextVal));
        }
        if (inCombat) {
          const baseRad = this.dragStartRawStep * (Math.PI / 2);
          const maxDelta = Math.PI / 2 * 1.12;
          nextVal = Math.max(baseRad - maxDelta, Math.min(baseRad + maxDelta, nextVal));
        }
        rt.currentVal = nextVal;
        rt.targetVal = nextVal;
        const step = Math.round(rt.currentVal / (Math.PI / 2));
        if (step !== rt.lastTickStep) {
          rt.lastTickStep = step;
          if (this.state.freeMechanisms) this.audio.playMechanismTick(step);
          else this.audio.playWinchRatchet(step);
        }
      } else if (rt.def.type === 'slide') {
        const ax = rt.def.axis || 'y';
        const s0 = this._projectToScreen(new THREE.Vector3(0, 0, 0));
        const s1 = this._projectToScreen(new THREE.Vector3(ax === 'x' ? 1 : 0, ax === 'y' ? 1 : 0, ax === 'z' ? 1 : 0));
        const vx = s1.x - s0.x;
        const vy = s1.y - s0.y;
        const len2 = Math.max(100, vx * vx + vy * vy);
        const dVal = (dx * vx + dy * vy) / len2;
        let nextVal = Math.max(rt.def.min, Math.min(rt.def.max, rt.currentVal + dVal));
        if (inCombat) {
          nextVal = Math.max(this.dragStartRawStep - 1.12, Math.min(this.dragStartRawStep + 1.12, nextVal));
        }
        rt.currentVal = nextVal;
        rt.targetVal = nextVal;
        const step = Math.round(rt.currentVal);
        if (step !== rt.lastTickStep) {
          rt.lastTickStep = step;
          if (this.state.freeMechanisms) this.audio.playMechanismTick(step);
          else this.audio.playWinchRatchet(step);
        }
      }
      return;
    }

    this._updateHover();
  };

  _onPointerUp = (e) => {
    if (this.peekDragActive) {
      this.peekDragActive = false;
      this.canvas.style.cursor = 'default';
      return;
    }

    if (this.dragMech) {
      const rt = this.dragMech;
      this.dragMech = null;
      this.canvas.releasePointerCapture?.(e.pointerId);
      this._updateWinchStates();

      if (rt.def.requiresFinaleGate) {
        const totalDy = e.clientY - this.dragStartClient.y;
        const p = !this.dragMoved ? 0.35 : Math.max(0, Math.min(1, totalDy / 220));
        if (!this.dragMoved) {
          this.callbacks.onToast?.('请按住千斤铁闸向下拖拽到底');
          this.setFinaleGateNormalized(0, false);
        } else {
          this.setFinaleGateNormalized(p, true);
        }
        this.canvas.style.cursor = 'ns-resize';
        return;
      }

      const inCombat = hasLivingEnemies(this.state);
      let targetStep;
      if (!this.dragMoved) {
        if (rt.def.type === 'rotate') {
          const cur = Math.round(rt.currentVal / (Math.PI / 2));
          if (rt.def.min !== undefined && rt.def.max !== undefined) {
            targetStep = cur >= rt.def.max ? cur - 1 : cur + 1;
          } else {
            targetStep = cur + (rt.def.preferCCW === false ? -1 : 1);
          }
        } else {
          const cur = Math.round(rt.currentVal);
          if (rt.def.preferDown) {
            targetStep = cur <= rt.def.min ? cur + 1 : cur - 1;
          } else {
            targetStep = cur >= rt.def.max ? cur - 1 : cur + 1;
          }
        }
      } else {
        targetStep = rt.def.type === 'rotate' ? Math.round(rt.currentVal / (Math.PI / 2)) : Math.round(rt.currentVal);
        if (rt.def.type === 'slide' || (rt.def.min !== undefined && rt.def.max !== undefined)) {
          targetStep = Math.max(rt.def.min, Math.min(rt.def.max, targetStep));
        }
        if (inCombat) {
          const delta = Math.max(-1, Math.min(1, targetStep - this.dragStartRawStep));
          targetStep = this.dragStartRawStep + delta;
        }
      }

      rt.targetVal = rt.def.type === 'rotate' ? targetStep * (Math.PI / 2) : targetStep;
      rt.lastTickStep = targetStep;
      rt.isSnapping = true;
      this.audio.playMechanismSnap(targetStep);
      this.canvas.style.cursor = 'grab';
      this._updateHover();
    }
  };

  _onWheel = (e) => {
    if (!this.active) return;
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.92 : 1.08;
    this.targetZoom = Math.max(0.76, Math.min(1.42, this.targetZoom * factor));
  };

  _onContextMenu = (e) => e.preventDefault();

  _onKeyDown = (e) => {
    if (!this.active) return;
    this.keysHeld.add(e.code);
    if (e.code === 'KeyQ' || e.code === 'KeyE') {
      this.callbacks.onPeekChange?.(true);
    }
  };

  _onKeyUp = (e) => {
    this.keysHeld.delete(e.code);
  };

  _bindEvents() {
    window.addEventListener('resize', () => this.resize());
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    this.canvas.addEventListener('wheel', this._onWheel, { passive: false });
    this.canvas.addEventListener('contextmenu', this._onContextMenu);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  }
}
