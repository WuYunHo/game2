/**
 * 《残唐烬 · 折塔问心》五境关卡定义
 * 实景关（壹/贰/肆/伍）：物理相连 + 绞盘铁链绑定 + 同步回合智斗
 * 心象关（叁 · 后半）：触剑毒发 → 铁链寸寸崩断 → 开启视错觉跨层通道与上帝手自由拖拽
 */

export const CHAPTERS = [
  // =========================================================================
  // 第壹境 · 苍柏残径（实景 · 极静 · 零敌兵）
  // =========================================================================
  {
    id: 'courtyard',
    index: 0,
    roman: '壹',
    name: '苍柏残径',
    shortName: '苍柏残径',
    subtitle: '晚唐古刹 · 山门暮色',
    chapterTag: '第壹境 · 暮色青绿',
    realm: 'courtyard',
    initialAllowIllusions: false,
    initialFreeMechanisms: false,
    crimsonUnlocked: false,
    vowPassiveUnlocked: false,
    quote: '“大唐死了二十年，山门外的血还没干透。”',
    hint: '踏上铁链所系的绞盘格（或桥心枢），先将山门转桥旋向北面检视石灯，再旋向东侧登亭。按住右键或 Q/E 观象，可窥石碑背面刻痕。',
    entryWhisper: { speaker: '沈玄度 · 绝笔', text: '“阿幺，别信这世上任何一面军旗……活下去。”' },
    clearQuote: '远处天际升起两道狼烟，低沉铜号撕开暮色。追兵比想象中快。',
    cameraCenter: [-0.8, 1.3, -1.5],
    viewHeight: 13.4,
    mechanisms: [
      {
        id: 'rotA',
        type: 'rotate',
        axis: 'y',
        pivot: [-1, 0, -1],
        initial: 0, // arm along -X: [-2,0,-1], [-3,0,-1]
        handleOffset: [0, -1.42, 0],
        winchNodeIds: ['w_rotA', 'rotA_p'],
        chainWinchIds: ['w_rotA'],
        label: '山门转桥',
      },
    ],
    blocks: [
      // Start terrace
      { id: 'start', pos: [-4, 0, 1], type: 'start', pillar: 7 },
      { pos: [-4, 0, 0], type: 'tile' },
      { id: 'w_rotA', pos: [-4, 0, -1], type: 'tile', carved: true, pillar: 7 },
      { pos: [-3, 0, 1], type: 'solid', prop: { kind: 'stone_lantern' }, pillar: 6 },
      { pos: [-5, 0, -1], type: 'solid', prop: { kind: 'cypress', scale: 1.05, seed: 2 }, pillar: 8 },
      {
        id: 'stele_ch1',
        pos: [-4, 0, -2],
        type: 'solid',
        prop: { kind: 'stele', tilt: 0.06 },
        pillar: 6,
        peekInscription: { text: '无粮易子', face: '-z', whisper: '正面刻着“护国安民”。背面是指甲抠出的四个字：无粮，易子。' },
      },

      // Physical rotating bridge (pivot + 2-tile arm along -X at step 0)
      { id: 'rotA_p', pos: [-1, 0, -1], type: 'tile', mechId: 'rotA', carved: true },
      { pos: [-2, 0, -1], type: 'tile', mechId: 'rotA' },
      { pos: [-3, 0, -1], type: 'tile', mechId: 'rotA' },
      { pos: [-1, -2, -1], type: 'solid', pillar: 6, width: 0.36, style: 'wood', passThrough: true },

      // North stone lantern switch island (step 3 -> arm at -Z: [-1,0,-2], [-1,0,-3])
      { id: 'sw1', pos: [-1, 0, -4], type: 'switch', switchId: 'sw1', carved: true, pillar: 8, triggerId: 'ch1_lantern' },
      { pos: [-2, 0, -4], type: 'solid', prop: { kind: 'stone_lantern' }, pillar: 7 },
      { pos: [-1, 0, -5], type: 'solid', prop: { kind: 'cypress', scale: 0.9, seed: 7 }, pillar: 8 },

      // East mountain gate terrace (physically reached at step 2 -> arm at +X: [0,0,-1], [1,0,-1] -> [2,0,-1])
      { id: 'east_0', pos: [2, 0, -1], type: 'tile', carved: true, pillar: 8 },
      { pos: [2, 1, -2], type: 'stair', dir: '-z', requiresSwitch: 'sw1' },
      { pos: [2, 0, -2], type: 'solid', requiresSwitch: 'sw1', pillar: 8 },
      { pos: [2, 2, -3], type: 'stair', dir: '-z', requiresSwitch: 'sw1' },
      { pos: [2, 1, -3], type: 'solid', requiresSwitch: 'sw1' },
      { pos: [2, 0, -3], type: 'solid', requiresSwitch: 'sw1', pillar: 8 },
      { pos: [2, 2, -4], type: 'tile', requiresSwitch: 'sw1', carved: true, prop: { kind: 'arch', axis: 'x' }, passThrough: false },
      { pos: [2, 1, -4], type: 'solid', requiresSwitch: 'sw1', pillar: 9 },
      {
        id: 'goal',
        pos: [1, 2, -4],
        type: 'goal',
        carved: true,
        pillar: 10,
        prop: { kind: 'pavilion', width: 1.35, depth: 1.35, height: 1.95, withLantern: true, openFront: true },
      },
      { pos: [1, 2, -5], type: 'solid', prop: { kind: 'cypress', scale: 1.0, seed: 11 }, pillar: 9 },
    ],
    enemies: [],
  },

  // =========================================================================
  // 第贰境 · 残香古祠（实景 · 首杀见血 · 2 名玄甲矛兵）
  // =========================================================================
  {
    id: 'hall',
    index: 1,
    roman: '贰',
    name: '残香古祠',
    shortName: '残香古祠',
    subtitle: '暗木残壁 · 破瓦天光',
    chapterTag: '第贰境 · 暗木残壁',
    realm: 'hall',
    initialAllowIllusions: false,
    initialFreeMechanisms: false,
    crimsonUnlocked: false,
    vowPassiveUnlocked: false,
    quote: '“灯点亮了，只照见满地啃剩的骨头。”',
    hint: '站上西侧绞盘，将中央转桥连人带砖旋 2 格（180°）使矛兵背对你后点击割喉；再旋桥向北燃长明盏、取残卷；最后赴东廊踏绞盘，将悬空镇柱压下砸碎第二名矛兵，再升起登台。',
    entryWhisper: { speaker: '阿幺', text: '大梁的搜山斥候已经摸进古祠了。别撞进他们的红格里。' },
    clearQuote: '血墨渗进百年青砖。转桥三档扫过残壁，十五年前雁门雪夜的裂缝第一次露了出来。',
    cameraCenter: [-0.6, 1.0, 0.0],
    viewHeight: 14.8,
    mechanisms: [
      {
        id: 'rotB',
        type: 'rotate',
        axis: 'y',
        pivot: [-1, 0, 2],
        initial: 0, // 3-tile straight bridge along X: [-2,0,2], [-1,0,2], [0,0,2]
        handleOffset: [0, -1.42, 0],
        winchNodeIds: ['w_rotB', 'rotB_p', 'mid_e', 'lamp_tile'],
        chainWinchIds: ['w_rotB', 'mid_e'],
        label: '古祠转桥',
        muralNotches: {
          1: '“十五年前雁门雪夜，通胡密信墨迹未干。”',
          2: '“她横身挡在徒弟前，吃的是义兄弟的刀。”',
          3: '“唯有老二站在光外，袖口没沾一滴血。”',
        },
      },
      {
        id: 'crushB',
        type: 'slide',
        axis: 'y',
        min: 0,
        max: 2,
        initial: 2, // starts hanging at [3, 3, -1], slams down to [3, 1, -1] to crush spearman on [3, 0, -1]!
        preferDown: true,
        studBlockId: 'crush_blk',
        rail: { from: [3, 1, -1], to: [3, 3, -1] },
        winchNodeIds: ['w_crush', 'post_crush'],
        chainWinchIds: ['w_crush'],
        label: '鎏金镇柱',
      },
    ],
    blocks: [
      // West entrance
      { id: 'start', pos: [-5, 0, 2], type: 'start', style: 'plaster', pillar: 7 },
      { pos: [-4, 0, 2], type: 'tile', style: 'plaster' },
      { id: 'w_rotB', pos: [-3, 0, 2], type: 'tile', style: 'plaster', carved: true, pillar: 7 },
      { pos: [-5, 0, 1], type: 'solid', style: 'plaster', prop: { kind: 'brazier', scale: 0.88 }, pillar: 6 },

      // Central 3-tile rotating bridge (holds Spearman A on rotB_p!)
      { id: 'rotB_w', pos: [-2, 0, 2], type: 'tile', mechId: 'rotB', style: 'wood' },
      { id: 'rotB_p', pos: [-1, 0, 2], type: 'tile', mechId: 'rotB', carved: true },
      { id: 'rotB_e', pos: [0, 0, 2], type: 'tile', mechId: 'rotB', style: 'wood' },
      { pos: [-1, -2, 2], type: 'solid', pillar: 6, width: 0.36, style: 'wood', passThrough: true },

      // North shrine alcove (reached when rotB = 1 or 3 -> N-S: [-1,0,1] touches [-1,0,0])
      { id: 'lamp_tile', pos: [-1, 0, 0], type: 'inspect', style: 'plaster', carved: true, pillar: 8, relicId: 'lamp', markerColor: '#ffc86b', triggerId: 'ch2_lamp' },
      { id: 'sw1', pos: [-1, 0, -1], type: 'switch', switchId: 'sw1', style: 'plaster', carved: true, pillar: 8, relicId: 'scroll', triggerId: 'ch2_mural' },
      {
        pos: [-2, 0, -1],
        type: 'solid',
        style: 'plaster',
        prop: { kind: 'stele', tilt: -0.04 },
        pillar: 7,
        peekInscription: { text: '温公偏信', face: '-z', whisper: '残壁缝里一行小字：祭酒温怀远曾言，杀此孤女以绝后患。' },
      },
      { pos: [-1, 0, -2], type: 'solid', style: 'plaster', prop: { kind: 'stone_lantern' }, pillar: 7 },

      // East corridor leading to hanging crusher & Spearman B
      { id: 'mid_e', pos: [1, 0, 2], type: 'tile', style: 'plaster', carved: true, pillar: 8 },
      { pos: [2, 0, 2], type: 'tile', style: 'plaster' },
      { pos: [3, 0, 2], type: 'tile', style: 'plaster', pillar: 8 },
      { id: 'w_crush', pos: [3, 0, 1], type: 'tile', style: 'plaster', carved: true },
      { id: 'pre_crush', pos: [3, 0, 0], type: 'tile', style: 'plaster', prop: { kind: 'arch', axis: 'z' } },
      { id: 'eb_tile', pos: [3, 0, -1], type: 'tile', style: 'plaster', carved: true, pillar: 8 },
      { id: 'post_crush', pos: [3, 0, -2], type: 'tile', style: 'plaster', carved: true },

      // Heavy hanging crusher block (pos [3, 1, -1], initial slide y = 2 -> hangs at [3, 3, -1])
      { id: 'crush_blk', pos: [3, 1, -1], type: 'solid', mechId: 'crushB', carved: true, style: 'stone', height: 0.72 },

      // Goal sanctuary (unlocked by sw1)
      { pos: [3, 1, -3], type: 'stair', dir: '-z', requiresSwitch: 'sw1' },
      { pos: [3, 0, -3], type: 'solid', requiresSwitch: 'sw1', style: 'plaster', pillar: 8 },
      {
        id: 'goal',
        pos: [3, 1, -4],
        type: 'goal',
        carved: true,
        style: 'plaster',
        pillar: 10,
        prop: { kind: 'pavilion', width: 1.4, depth: 1.4, height: 1.95, withLantern: true, openFront: true, broken: true },
      },
      { pos: [2, 1, -4], type: 'solid', style: 'plaster', prop: { kind: 'brazier', scale: 0.9 }, pillar: 9 },
      { pos: [4, 1, -4], type: 'solid', style: 'plaster', prop: { kind: 'stele', tilt: 0.05 }, pillar: 9 },
    ],
    enemies: [
      { id: 'e_a', kind: 'spearman', nodeId: 'rotB_p', facing: '-x', behavior: 'sentry' },
      { id: 'e_b', kind: 'spearman', nodeId: 'eb_tile', facing: '+z', behavior: 'sentry' },
    ],
  },

  // =========================================================================
  // 第叁境 · 断唐祭坛（前半实景 → 毒发断链 → 心象视错觉 + 问心立誓！）
  // =========================================================================
  {
    id: 'altar',
    index: 2,
    roman: '叁',
    name: '断唐祭坛',
    shortName: '断唐祭坛',
    subtitle: '阴云霜蓝 · 断链问心',
    chapterTag: '第叁境 · 阴云霜蓝',
    realm: 'altar',
    initialAllowIllusions: false,
    initialFreeMechanisms: false,
    crimsonUnlocked: false,
    vowPassiveUnlocked: false,
    hasVowChoice: true,
    quote: '“神明早死在长安大火里。裂纹之间，只有你自己。”',
    hint: '先借西枢铁链旋向西侧（左上方）触碰裂石断剑；毒发断链后无需绞盘，随意旋枢——先向北（右上）借视错觉踏亮师父残影印，再向东跨往东侧转枢，开东印升起残佛天阶。',
    entryWhisper: { speaker: '阿幺', text: '那截断剑插在西坛……胸口的老毒突然开始发烫了。' },
    clearQuote: '心象如碎瓷坍缩。你跪倒在湿冷的泥地里，咳出一口黑血。前方是真正的江淮乱世。',
    cameraCenter: [0.0, 2.1, 0.2],
    viewHeight: 16.4,
    mechanisms: [
      {
        id: 'rotL',
        type: 'rotate',
        axis: 'y',
        pivot: [-2, 0, 2],
        initial: 0, // arm at +Z: [-2, 0, 3]
        handleOffset: [0, -1.42, 0],
        winchNodeIds: ['start', 'rotL_p', 'sw1'],
        chainWinchIds: ['start'],
        label: '西侧转枢',
      },
      {
        id: 'rotR',
        type: 'rotate',
        axis: 'y',
        pivot: [4, 2, 4],
        initial: 0, // arm at -X: [3, 2, 4]
        handleOffset: [0, -1.42, 0],
        winchNodeIds: ['rotR_p', 'opt_mid'],
        chainWinchIds: ['opt_mid'],
        label: '东侧转枢',
      },
    ],
    blocks: [
      // Start terrace (y = 0)
      { id: 'start', pos: [-2, 0, 4], type: 'start', carved: true, pillar: 8 },
      { pos: [-3, 0, 4], type: 'solid', prop: { kind: 'stone_lantern' }, pillar: 7 },

      // Left turntable rotL at [-2, 0, 2], 1-tile arm starting at +Z ([-2, 0, 3])
      { id: 'rotL_p', pos: [-2, 0, 2], type: 'tile', mechId: 'rotL', carved: true },
      { pos: [-2, 0, 3], type: 'tile', mechId: 'rotL' },
      { pos: [-2, -2, 2], type: 'solid', pillar: 6, width: 0.36, style: 'wood', passThrough: true },

      // West sword altar (physically reached at rotL = 3 -> -X: [-3, 0, 2] touches [-4, 0, 2])
      {
        id: 'sw1',
        pos: [-4, 0, 2],
        type: 'switch',
        switchId: 'sw1',
        carved: true,
        pillar: 8,
        relicId: 'tally',
        shatterChains: true,
        triggerId: 'ch3_shatter',
      },
      { pos: [-5, 0, 2], type: 'solid', prop: { kind: 'sword', withRibbon: true }, pillar: 7 },

      // Optical Bridge 1: Far sunken Shen Xuandu echo island (y = -2)
      // Joined optically (k = +2) when rotL = 2 (-Z: [-2, 0, 1])!
      { pos: [-4, -2, -2], type: 'tile', requiresSwitch: 'sw1', carved: true, pillar: 6 },
      { id: 'sw_echo', pos: [-4, -2, -3], type: 'switch', switchId: 'sw_echo', requiresSwitch: 'sw1', carved: true, pillar: 6, triggerId: 'ch3_echo_master' },
      { pos: [-5, -2, -3], type: 'solid', requiresSwitch: 'sw1', prop: { kind: 'shadow_master' }, pillar: 6 },
      { pos: [-4, -2, -4], type: 'solid', requiresSwitch: 'sw1', prop: { kind: 'stele', tilt: 0.04 }, pillar: 6 },

      // Optical Bridge 2: Central tile [2, 2, 4] joined optically (k = +2) from rotL = 1 (+X: [-1, 0, 2])!
      { id: 'opt_mid', pos: [2, 2, 4], type: 'tile', requiresSwitch: 'sw_echo', carved: true, pillar: 9 },

      // Right turntable rotR at [4, 2, 4], 1-tile arm starting at -X ([3, 2, 4])
      { id: 'rotR_p', pos: [4, 2, 4], type: 'tile', mechId: 'rotR', carved: true },
      { pos: [3, 2, 4], type: 'tile', mechId: 'rotR' },
      { pos: [4, 0, 4], type: 'solid', pillar: 7, width: 0.36, style: 'wood', passThrough: true },

      // East switch island (Pei Jinxue echo, rotR = 2 -> +X: [5, 2, 4] touches [6, 2, 4])
      { id: 'sw2', pos: [6, 2, 4], type: 'switch', switchId: 'sw2', carved: true, pillar: 9, triggerId: 'ch3_echo_pei' },
      { pos: [7, 2, 4], type: 'solid', prop: { kind: 'shadow_pei' }, pillar: 8 },

      // Grand ascending Buddha staircase (unlocked by sw2, rotR = 3 -> -Z: [4, 2, 3] touches [4, 2, 2])
      { pos: [4, 2, 2], type: 'tile', requiresSwitch: 'sw2', carved: true, pillar: 9 },
      { pos: [4, 3, 1], type: 'stair', dir: '-z', requiresSwitch: 'sw2' },
      { pos: [4, 2, 1], type: 'solid', requiresSwitch: 'sw2', pillar: 9 },
      { pos: [4, 4, 0], type: 'stair', dir: '-z', requiresSwitch: 'sw2' },
      { pos: [4, 3, 0], type: 'solid', requiresSwitch: 'sw2' },
      { pos: [4, 2, 0], type: 'solid', requiresSwitch: 'sw2', pillar: 9 },
      { pos: [4, 5, -1], type: 'stair', dir: '-z', requiresSwitch: 'sw2' },
      { pos: [4, 4, -1], type: 'solid', requiresSwitch: 'sw2' },
      { pos: [4, 3, -1], type: 'solid', requiresSwitch: 'sw2', pillar: 9 },
      { pos: [4, 5, -2], type: 'tile', requiresSwitch: 'sw2', carved: true, prop: { kind: 'arch', axis: 'x' } },
      { pos: [4, 4, -2], type: 'solid', requiresSwitch: 'sw2', pillar: 10 },
      { pos: [3, 5, -2], type: 'tile', requiresSwitch: 'sw2', carved: true },
      { id: 'goal', pos: [2, 5, -2], type: 'goal', carved: true, pillar: 11 },
      { pos: [1, 5, -2], type: 'solid', carved: true, pillar: 10, prop: { kind: 'buddha', headless: false, scale: 1.25 } },
      { pos: [2, 5, -3], type: 'solid', carved: true, pillar: 10, prop: { kind: 'brazier', scale: 1.0 } },
      { pos: [3, 5, -3], type: 'solid', carved: true, pillar: 9, prop: { kind: 'stele', tilt: -0.05 } },
    ],
    enemies: [],
  },

  // =========================================================================
  // 第肆境 · 枯苇乱冢（实景 · 荒野猎杀 · 2 矛兵 + 1 强弩手）
  // =========================================================================
  {
    id: 'burial_mound',
    index: 3,
    roman: '肆',
    name: '枯苇乱冢',
    shortName: '枯苇乱冢',
    subtitle: '铅灰荒原 · 借刀杀局',
    chapterTag: '第肆境 · 铅灰荒原',
    realm: 'burial_mound',
    initialAllowIllusions: false,
    initialFreeMechanisms: false,
    crimsonUnlocked: true,
    crimsonCharges: 1,
    vowPassiveUnlocked: true,
    quote: '“好人的骨头埋进泥里，明天还要长出喂马的草。”',
    hint: '踏上十字转盘西端（绞盘格）诱使东侧强弩手画红线瞄准，再立即旋盘 1 格即可借弩箭射穿矛兵！北廊处等第二名矛兵踩上翻板暗桥后一拉甩落；踏亮枯柳残碑后，还可推送猛火油桶至火盆烧死强弩手。',
    entryWhisper: { speaker: '阿幺', text: '回到泥地里了。按 F 可催发赤髓煞强杀——代价自己担。' },
    clearQuote: '血痕延伸向荒原尽头。风雪里，那座破庙门洞正透出一星摇曳的炭火光。',
    cameraCenter: [0.0, 0.7, -0.3],
    viewHeight: 15.8,
    mechanisms: [
      {
        id: 'rotD',
        type: 'rotate',
        axis: 'y',
        pivot: [-1, 0, 2],
        initial: 0,
        preferCCW: false, // 1 click rotates CW (step 3): player [-2,0,2]->[-1,0,1] (north!), spearman [-1,0,1]->[0,0,2] (crossbow line!)
        handleOffset: [0, -1.42, 0],
        winchNodeIds: ['d_w', 'd_p', 'w_rotD'],
        chainWinchIds: ['w_rotD', 'd_w'],
        label: '荒冢十字盘',
      },
      {
        id: 'trapD',
        type: 'rotate',
        axis: 'x',
        pivot: [1, 0, -1],
        min: 0,
        max: 1,
        initial: 0,
        handleOffset: [0, 0.38, 0.88],
        winchNodeIds: ['w_trap', 'post_trap'],
        chainWinchIds: ['w_trap'],
        label: '翻板暗桥',
      },
      {
        id: 'oilSlideD',
        type: 'slide',
        axis: 'x',
        min: 0,
        max: 1,
        initial: 0, // [3,0,0] -> [4,0,0] (adjacent to brazier [5,0,0] -> ignites [4,0,1],[4,0,2]!)
        studBlockId: 'oil_d_barrel',
        rail: { from: [3, 0, 0], to: [4, 0, 0] },
        winchNodeIds: ['sw_mark'],
        chainWinchIds: ['sw_mark'],
        label: '猛火油推车',
      },
    ],
    blocks: [
      // West entry
      { id: 'start', pos: [-5, 0, 2], type: 'start', pillar: 8 },
      { pos: [-4, 0, 2], type: 'tile' },
      { id: 'cart_tile', pos: [-4, 0, 1], type: 'inspect', carved: true, pillar: 7, relicId: 'medicine', markerColor: '#e85d4a', triggerId: 'ch4_cart' },
      { pos: [-5, 0, 1], type: 'solid', prop: { kind: 'dead_tree', scale: 1.05, seed: 3 }, pillar: 7 },
      { id: 'w_rotD', pos: [-3, 0, 2], type: 'tile', carved: true, pillar: 7 }, // dist 7 from crossbow [4,0,2] -> safe!

      // Central '+' cross turntable rotD (pivot [-1, 0, 2])
      { id: 'd_p', pos: [-1, 0, 2], type: 'tile', mechId: 'rotD', carved: true },
      { id: 'd_w', pos: [-2, 0, 2], type: 'tile', mechId: 'rotD', style: 'wood' }, // dist 6 from [4,0,2] -> bait tile & winch!
      { id: 'd_e', pos: [0, 0, 2], type: 'tile', mechId: 'rotD', style: 'wood' },
      { id: 'd_n', pos: [-1, 0, 1], type: 'tile', mechId: 'rotD', style: 'wood' }, // holds Spearman 1!
      { id: 'd_s', pos: [-1, 0, 3], type: 'tile', mechId: 'rotD', style: 'wood' },
      { pos: [-1, -2, 2], type: 'solid', pillar: 6, width: 0.36, style: 'wood', passThrough: true },

      // North bridge with flip trapdoor
      { id: 'n0', pos: [-1, 0, 0], type: 'tile', pillar: 7 },
      { id: 'n1', pos: [-1, 0, -1], type: 'tile', prop: { kind: 'arch', axis: 'x' }, pillar: 7 },
      { id: 'w_trap', pos: [0, 0, -1], type: 'tile', carved: true, pillar: 7 },
      { id: 'trap_tile', pos: [1, 0, -1], type: 'tile', mechId: 'trapD', style: 'wood', height: 0.42 }, // NO pillar underneath!
      { id: 'post_trap', pos: [2, 0, -1], type: 'tile', carved: true, pillar: 7 },
      { id: 'sw_mark', pos: [3, 0, -1], type: 'switch', switchId: 'sw_mark', carved: true, pillar: 8, triggerId: 'ch4_mark' },
      {
        pos: [2, 0, -2],
        type: 'solid',
        prop: { kind: 'stele', tilt: 0.1 },
        pillar: 7,
        peekInscription: { text: '三道斜痕', face: '-z', whisper: '碑阴刻着无名坞暗号——三道斜痕，槽里血迹未干。' },
      },
      { pos: [1, 0, -2], type: 'solid', prop: { kind: 'dead_tree', scale: 0.9, seed: 9 }, pillar: 6 },

      // Crossbowman ledge + sliding oil barrel kill!
      { id: 'oil_d_barrel', pos: [3, 0, 0], type: 'solid', mechId: 'oilSlideD', oilBarrel: true, style: 'wood' },
      { pos: [5, 0, 0], type: 'solid', prop: { kind: 'brazier', scale: 0.95 }, pillar: 8 },
      { id: 'xb_oil_0', pos: [4, 0, 1], type: 'tile', oil: true, pillar: 8 },
      { id: 'xb_tile', pos: [4, 0, 2], type: 'tile', oil: true, carved: true, pillar: 8 },

      // Final amber-lit ruined shrine (unlocked by sw_mark)
      { pos: [3, 1, -2], type: 'stair', dir: '-z', requiresSwitch: 'sw_mark' },
      { pos: [3, 0, -2], type: 'solid', requiresSwitch: 'sw_mark', pillar: 8 },
      { pos: [3, 2, -3], type: 'stair', dir: '-z', requiresSwitch: 'sw_mark' },
      { pos: [3, 1, -3], type: 'solid', requiresSwitch: 'sw_mark' },
      { pos: [3, 0, -3], type: 'solid', requiresSwitch: 'sw_mark', pillar: 8 },
      {
        id: 'goal',
        pos: [3, 2, -4],
        type: 'goal',
        carved: true,
        pillar: 10,
        prop: { kind: 'pavilion', width: 1.35, depth: 1.35, height: 1.9, withLantern: true, openFront: true, broken: true },
      },
      { pos: [4, 2, -4], type: 'solid', prop: { kind: 'brazier', scale: 0.9 }, pillar: 9 },
    ],
    enemies: [
      { id: 'e_s1', kind: 'spearman', nodeId: 'd_n', facing: '+z', behavior: 'sentry' },
      { id: 'e_s2', kind: 'spearman', nodeId: 'post_trap', facing: '-x', behavior: 'patrol', patrol: ['post_trap', 'trap_tile'] },
      { id: 'e_xb', kind: 'crossbow', nodeId: 'xb_tile', facing: '-x', behavior: 'sentry', range: 6 },
    ],
  },

  // =========================================================================
  // 第伍境 · 锁骨破庙（实景 · 黄金终章 · 护陈仲 + 4 敌兵 + 亲手落闸）
  // =========================================================================
  {
    id: 'ruined_temple',
    index: 4,
    roman: '伍',
    name: '锁骨破庙',
    shortName: '锁骨破庙',
    subtitle: '深靛月夜 · 寒铁护兄',
    chapterTag: '第伍境 · 深靛月夜',
    realm: 'ruined_temple',
    initialAllowIllusions: false,
    initialFreeMechanisms: false,
    crimsonUnlocked: true,
    crimsonCharges: 1,
    vowPassiveUnlocked: true,
    requireFinaleGate: true,
    quote: '“寒月照无首古佛，铁链锁未冷肝胆。”',
    hint: '先拾起丈外朴刀并步入石柱前与陈仲重逢。合围开始后：踏东侧绞盘推猛火油桶引燃东桥烧杀铁盾重卒；踏西侧绞盘拉翻板甩落西路矛兵；绕背割喉南路矛兵与强弩手（陈仲可砸退首个贴身之敌）。肃清后向下拖拽千斤铁闸。',
    entryWhisper: { speaker: '阿幺', text: '那把卷刃朴刀插在铁链够不着的地方……是三师兄。' },
    cameraCenter: [0.0, 0.85, 0.8],
    viewHeight: 17.6,
    mechanisms: [
      {
        id: 'trapW',
        type: 'rotate',
        axis: 'x',
        pivot: [-2, 0, 1],
        min: 0,
        max: 1,
        initial: 0,
        handleOffset: [-0.22, 0.42, 0.92],
        winchNodeIds: ['m_w', 'n_w', 's_w'],
        chainWinchIds: ['m_w'],
        label: '西廊翻板',
      },
      {
        id: 'oilSlideE',
        type: 'slide',
        axis: 'x',
        min: 0,
        max: 1,
        initial: 0, // [2,0,0] -> [3,0,0] (adjacent to brazier [4,0,0] -> ignites entire east oil bridge [2..4,0,1]!)
        studBlockId: 'oil_e_barrel',
        rail: { from: [2, 0, 0], to: [3, 0, 0] },
        winchNodeIds: ['m_e', 'n_e', 's_e'],
        chainWinchIds: ['m_e'],
        label: '猛火油闸',
      },
      {
        id: 'finalGate',
        type: 'slide',
        axis: 'y',
        min: 0,
        max: 2,
        initial: 2,
        preferDown: true,
        hideRail: true,
        requiresFinaleGate: true,
        free: true,
        label: '千斤铁闸',
      },
    ],
    blocks: [
      // South entry leading into temple hall
      { id: 'start', pos: [-2, 0, 4], type: 'start', carved: true, pillar: 8 },
      { id: 'blade_tile', pos: [-1, 0, 4], type: 'inspect', carved: true, pillar: 8, relicId: 'blade', markerColor: '#f3d9a4', triggerId: 'ch5_blade' },
      { pos: [-2, 0, 3], type: 'solid', prop: { kind: 'sword', withRibbon: true }, pillar: 7 },
      { id: 's_5', pos: [0, 0, 5], type: 'tile', pillar: 8 },
      { id: 's_4', pos: [0, 0, 4], type: 'tile', pillar: 8 },
      { id: 's_3', pos: [0, 0, 3], type: 'tile', prop: { kind: 'arch', axis: 'z' }, pillar: 8 },

      // Central 3x3 ruined temple floor around Chen Zhong (cz_node [0, 0, 1])
      { id: 's_w', pos: [-1, 0, 2], type: 'tile', style: 'plaster', carved: true, pillar: 8 },
      { id: 's_c', pos: [0, 0, 2], type: 'tile', style: 'plaster', carved: true, triggerId: 'ch5_reunion' },
      { id: 's_e', pos: [1, 0, 2], type: 'tile', style: 'plaster', carved: true, pillar: 8 },
      { id: 'm_w', pos: [-1, 0, 1], type: 'tile', style: 'plaster', carved: true, pillar: 8 },
      { id: 'cz_node', pos: [0, 0, 1], type: 'tile', style: 'plaster', carved: true, pillar: 9 },
      { id: 'm_e', pos: [1, 0, 1], type: 'tile', style: 'plaster', carved: true, pillar: 8 },
      { id: 'n_w', pos: [-1, 0, 0], type: 'tile', style: 'plaster', carved: true, pillar: 8 },
      { id: 'n_c', pos: [0, 0, 0], type: 'tile', style: 'plaster', carved: true, pillar: 8 },
      { id: 'n_e', pos: [1, 0, 0], type: 'tile', style: 'plaster', carved: true, pillar: 8 },

      // West bridge with trapdoor (Spearman 1)
      { id: 'w_2', pos: [-2, 0, 1], type: 'tile', mechId: 'trapW', style: 'wood', height: 0.42 },
      { id: 'w_3', pos: [-3, 0, 1], type: 'tile', pillar: 8 },
      { id: 'w_4', pos: [-4, 0, 1], type: 'tile', pillar: 8 },
      { id: 'w_5', pos: [-5, 0, 1], type: 'tile', pillar: 8 },
      { pos: [-4, 0, 0], type: 'solid', prop: { kind: 'chained_pillar', height: 2.0 }, pillar: 7 },

      // East oil bridge (Iron Shield Heavy!)
      { id: 'e_2', pos: [2, 0, 1], type: 'tile', oil: true, pillar: 8 },
      { id: 'e_3', pos: [3, 0, 1], type: 'tile', oil: true, pillar: 8 },
      { id: 'e_4', pos: [4, 0, 1], type: 'tile', oil: true, pillar: 8 },
      { id: 'e_5', pos: [5, 0, 1], type: 'tile', oil: true, pillar: 8 },
      { id: 'oil_e_barrel', pos: [2, 0, 0], type: 'solid', mechId: 'oilSlideE', oilBarrel: true, style: 'wood' },
      { pos: [3, 0, -1], type: 'solid', prop: { kind: 'brazier', scale: 1.0 }, pillar: 8 },
      { pos: [4, 0, -1], type: 'solid', prop: { kind: 'chained_pillar', height: 2.1 }, pillar: 8 },

      // South-east crossbow ledge (accessible via north side [3,0,2] to flank-stab!)
      { id: 'se_link', pos: [3, 0, 2], type: 'tile', pillar: 8 },
      { id: 'se_xb', pos: [3, 0, 3], type: 'tile', carved: true, pillar: 8 },
      { id: 'se_1', pos: [2, 0, 2], type: 'tile', pillar: 8 },

      // Decorative headless Buddha sanctuary backdrop + final iron gate (appears when siege cleared!)
      { pos: [-2, 0, -1], type: 'solid', prop: { kind: 'brazier', scale: 0.95 }, pillar: 8 },
      { pos: [0, 0, -1], type: 'solid', style: 'plaster', pillar: 9 },
      { pos: [-1, 0, -1], type: 'solid', style: 'plaster', pillar: 9 },
      { pos: [1, 0, -1], type: 'solid', style: 'plaster', pillar: 9 },
      { pos: [0, 0, -2], type: 'solid', style: 'plaster', pillar: 10, prop: { kind: 'buddha', headless: true, scale: 1.38 } },
      {
        id: 'final_gate_blk',
        pos: [0, 0.5, 0.0],
        type: 'solid',
        mechId: 'finalGate',
        isIronGate: true,
        passThrough: true,
        requiresFinaleGate: true,
      },
    ],
    ally: { id: 'chenzhong', nodeId: 'cz_node', hp: 2 },
    enemies: [
      { id: 'e_w', kind: 'spearman', nodeId: 'w_5', facing: '+x', behavior: 'hunt_ally', spawnOnSiege: true },
      { id: 'e_e', kind: 'shield', nodeId: 'e_5', facing: '-x', behavior: 'hunt_ally', spawnOnSiege: true, slowEvery: 1 },
      { id: 'e_s', kind: 'spearman', nodeId: 's_5', facing: '-z', behavior: 'hunt_ally', spawnOnSiege: true },
      { id: 'e_xb5', kind: 'crossbow', nodeId: 'se_xb', facing: '-x', behavior: 'sentry', range: 5, spawnOnSiege: true },
    ],
  },
];
