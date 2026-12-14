/**
 * 《残唐烬 · 孤刹天光》世界观、三张互联地图（经实图逐像素标定）与神像低语剧本
 * 所有水平位置采用归一化 u (0..1)，垂直位置采用归一化 v (0..1)
 */

export const RELICS = {
  plaque: {
    id: 'plaque',
    name: '无名坞残牌',
    category: 'relic',
    subtitle: '旧物 · 师门遗存',
    rarity: '故人遗念',
    starting: true,
    iconPath: './public/assets/art/item_plaque.jpg',
    lore: '乌木所琢的无名坞莲纹腰牌，边角尚留着雪夜玄甲破坞时的焦黑炭痕，系着一缕褪色的暗红丝绦。',
    quote: '“阿幺，别信这世上任何一面军旗……活下去，记住人不是牲口。”\n—— 沈玄度绝笔',
    detail: '木牌背面以钝刀刻着极小的「守人」二字。十五年来，它随沈玄度隐于淮南深山，最终在寒江坠崖前被塞入你怀中。',
  },
  scroll: {
    id: 'scroll',
    name: '雁门血档残卷',
    category: 'scroll',
    subtitle: '残卷 · 十五年前旧案',
    rarity: '尘封秘辛',
    starting: false,
    iconPath: './public/assets/art/item_scroll.jpg',
    lore: '泛黄焦边的晚唐军中密档，封泥早已碎裂，隐约辨得出「天祐四义」「雁门」「密信」等朱砂旧印。',
    quote: '“通胡密信墨迹未干，而雪夜血已先冷。究竟是谁，借义兄弟的刀，杀尽了拦路之人？”',
    detail: '残卷中夹着半片早已干枯的塞北雪松针。当年雁门古寨那场误杀，背后似乎一直有一双端坐棋盘之上的冷眼。',
  },
  lamp: {
    id: 'lamp',
    name: '长明青铜盏',
    category: 'vessel',
    subtitle: '圣器 · 孤刹微火',
    rarity: '古刹供器',
    starting: false,
    iconPath: './public/assets/art/item_lamp.jpg',
    lore: '晚唐鎏金青铜莲瓣长明盏，虽历兵燹而灯芯未绝。燃起时微光如豆，照见梁间浮尘如金。',
    quote: '“长夜无尽，燃灯者并非为了照亮天下，只为叫过路的人知道，此间尚存一点人间烟火。”',
    detail: '供奉于残香古祠中轴的旧灯。倾注残油续火之后，微弱的暖金光晕常伴身侧，在幽暗处散出清寂微芒。',
  },
  tally: {
    id: 'tally',
    name: '玄铁半符',
    category: 'relic',
    subtitle: '秘器 · 晚唐神策旧符',
    rarity: '镇世遗物',
    starting: false,
    iconPath: './public/assets/art/item_tally.jpg',
    lore: '沉重如冰的半块兽首玄铁兵符，断口参差如锯，暗金错银的云雷纹路在天光下流转着肃穆冷芒。',
    quote: '“得此符者，可启晚唐六镇秘库——亦将背负这吃人乱世全部的血债与杀机。”',
    detail: '传闻本藏于「断唐剑」空心剑脊之内。如今剑折人亡，唯余这半枚冷铁，在祭坛裂石前发出低沉如古钟的共鸣。',
  },
};

export const VOW_RECORDS = {
  guardian: {
    id: 'guardian',
    title: '心境 · 守心微光',
    subtitle: '“明知必败，仍守最后一点为人之界”',
    description: '你在天光巨像前立下守心之誓。不信神佛，却愿替这乱世里的活人留一盏不灭的残灯。祭坛天光由此转为清澄温润的银金月华。',
    tintLabel: '银金月华',
  },
  ember: {
    id: 'ember',
    title: '心境 · 焚世孤烬',
    subtitle: '“这吃人的旧世烂到根里，不如焚尽重来”',
    description: '你在天光巨像前凝望胸中赤髓暗火。若仁义只能换来尸横遍野，便以最冷的刃斩断虚妄。祭坛天光由此染上一缕庄严孤绝的琥珀残金。',
    tintLabel: '琥珀残金',
  },
  godless: {
    id: 'godless',
    title: '心境 · 无神独行',
    subtitle: '“世无救世之神，唯有手中三尺寒铁”',
    description: '你不向泥胎石像低头，只以沉默回应苍穹裂隙。大唐已死，神明早寂，前路风雪皆由己身独行。祭坛天光由此化作澄澈孤冷的苍穹霜白。',
    tintLabel: '苍穹霜白',
  },
};

export const MAPS = {
  courtyard: {
    id: 'courtyard',
    name: '苍柏残径',
    subtitle: '晚唐古刹 · 外院山道',
    chapterTag: '壹 · 山门暮色',
    bgPath: './public/assets/art/scene_courtyard.jpg',
    groundYRatio: 0.772,
    minU: 0.055,
    maxU: 0.945,
    spawnU: 0.135,
    ambientProfile: 'courtyard',
    windStrength: 1.15,
    palette: {
      skyTop: '#0b1015',
      skyMid: '#18242b',
      skyHorizon: '#35484c',
      godRayColor: [246, 228, 182],
      godRayAlpha: 0.20,
      ambientLight: [236, 220, 184],
    },
    landmarks: {
      statueHeart: { u: 0.276, v: 0.52 },
    },
    // Calibrated directly to sunlight piercing from top-left through cypresses
    lightZones: [
      { u: 0.275, halfWidth: 0.115, angle: -0.44, intensity: 0.96 },
      { u: 0.455, halfWidth: 0.095, angle: -0.46, intensity: 0.74 },
      { u: 0.675, halfWidth: 0.12, angle: -0.42, intensity: 0.62 },
    ],
    pointLights: [
      { u: 0.184, v: 0.608, radiusU: 0.085, color: [248, 212, 142], intensity: 0.56, flicker: 0.10 },
      { u: 0.276, v: 0.505, radiusU: 0.095, color: [245, 232, 192], intensity: 0.48, flicker: 0.05 },
      { u: 0.719, v: 0.568, radiusU: 0.11, color: [255, 202, 114], intensity: 1.0, flicker: 0.16 },
    ],
    interactables: [
      {
        id: 'stele_outer',
        type: 'inspect',
        u: 0.184,
        radiusU: 0.052,
        markerYOffset: 158,
        label: '检视石灯残铭',
        subLabel: '山门古灯座',
        icon: 'rune',
        dialogueId: 'dlg_outer_stele',
      },
      {
        id: 'statue_bodhisattva',
        type: 'deity',
        u: 0.278,
        radiusU: 0.068,
        markerYOffset: 245,
        label: '聆听残佛低语',
        subLabel: '青苔护法石像',
        icon: 'deity',
        dialogueId: 'dlg_outer_statue',
      },
      {
        id: 'door_to_hall',
        type: 'door',
        u: 0.680,
        radiusU: 0.064,
        markerYOffset: 195,
        label: '推开古祠木门',
        subLabel: '进入 · 残香古祠',
        icon: 'door',
        targetMap: 'hall',
        targetU: 0.172,
        targetFacing: 1,
        doorSound: 'wood',
      },
    ],
  },

  hall: {
    id: 'hall',
    name: '残香古祠',
    subtitle: '晚唐古刹 · 佛堂内殿',
    chapterTag: '贰 · 破瓦天光',
    bgPath: './public/assets/art/scene_hall.jpg',
    groundYRatio: 0.860,
    minU: 0.085,
    maxU: 0.915,
    spawnU: 0.172,
    ambientProfile: 'hall',
    windStrength: 0.35,
    palette: {
      skyTop: '#07080b',
      skyMid: '#121318',
      skyHorizon: '#23201d',
      godRayColor: [255, 226, 166],
      godRayAlpha: 0.28,
      ambientLight: [250, 220, 164],
    },
    landmarks: {
      lampFlame: { u: 0.453, v: 0.635 },
    },
    // Skylight beam angling from top-right break (~0.59) down-left onto altar (~0.48)
    lightZones: [
      { u: 0.170, halfWidth: 0.075, angle: -0.18, intensity: 0.44 },
      { u: 0.485, halfWidth: 0.135, angle: 0.28, intensity: 1.0 },
      { u: 0.835, halfWidth: 0.085, angle: 0.08, intensity: 0.56 },
    ],
    pointLights: [
      { u: 0.168, v: 0.575, radiusU: 0.11, color: [176, 206, 224], intensity: 0.55, flicker: 0.04 },
      {
        u: 0.453,
        v: 0.635,
        radiusU: 0.165,
        color: [255, 206, 122],
        intensity: 1.05,
        baseIntensity: 0.56,
        requiresFlag: 'lampLit',
        flicker: 0.18,
      },
      { u: 0.836, v: 0.665, radiusU: 0.125, color: [238, 220, 174], intensity: 0.72, flicker: 0.08 },
    ],
    interactables: [
      {
        id: 'door_to_courtyard',
        type: 'door',
        u: 0.168,
        radiusU: 0.060,
        markerYOffset: 225,
        label: '推门返回外院',
        subLabel: '前往 · 苍柏残径',
        icon: 'door',
        targetMap: 'courtyard',
        targetU: 0.680,
        targetFacing: -1,
        doorSound: 'wood',
      },
      {
        id: 'mural_tang',
        type: 'inspect',
        u: 0.372,
        radiusU: 0.056,
        markerYOffset: 190,
        label: '检视褪色壁画',
        subLabel: '天祐旧部残档',
        icon: 'scroll',
        dialogueId: 'dlg_hall_mural',
      },
      {
        id: 'altar_lamp',
        type: 'shrine',
        u: 0.495,
        radiusU: 0.068,
        markerYOffset: 205,
        label: '续燃长明青铜盏',
        labelAfterFlag: 'lampLit',
        labelDone: '凝望长明微火',
        subLabel: '古祠中轴供案',
        icon: 'lamp',
        dialogueId: 'dlg_hall_lamp',
      },
      {
        id: 'door_to_altar',
        type: 'door',
        u: 0.836,
        radiusU: 0.064,
        markerYOffset: 235,
        label: '穿入莲纹青铜门',
        subLabel: '进入 · 断唐祭坛',
        icon: 'door',
        targetMap: 'altar',
        targetU: 0.214,
        targetFacing: 1,
        doorSound: 'stone',
      },
    ],
  },

  altar: {
    id: 'altar',
    name: '断唐祭坛',
    subtitle: '残刹深处 · 天光秘龛',
    chapterTag: '叁 · 苍穹问心',
    bgPath: './public/assets/art/scene_altar.jpg',
    groundYRatio: 0.832,
    minU: 0.08,
    maxU: 0.92,
    spawnU: 0.214,
    ambientProfile: 'altar',
    windStrength: 0.92,
    palette: {
      skyTop: '#070b11',
      skyMid: '#15202d',
      skyHorizon: '#314252',
      godRayColor: [250, 236, 198],
      godRayAlpha: 0.28,
      ambientLight: [242, 230, 202],
    },
    landmarks: {
      swordPedestal: { u: 0.525, v: 0.695 },
      colossusHeart: { u: 0.674, v: 0.415 },
    },
    // Monumental god rays descending from sky rift (~0.56) down-right onto colossal statue (~0.68)
    lightZones: [
      { u: 0.535, halfWidth: 0.11, angle: -0.22, intensity: 0.82 },
      { u: 0.675, halfWidth: 0.155, angle: -0.24, intensity: 1.0 },
      { u: 0.805, halfWidth: 0.095, angle: -0.20, intensity: 0.66 },
    ],
    pointLights: [
      { u: 0.212, v: 0.665, radiusU: 0.095, color: [215, 226, 238], intensity: 0.44, flicker: 0.06 },
      { u: 0.525, v: 0.695, radiusU: 0.115, color: [252, 230, 178], intensity: 0.82, flicker: 0.09, useVowTint: true },
      { u: 0.674, v: 0.425, radiusU: 0.21, color: [255, 238, 194], intensity: 0.96, flicker: 0.07, useVowTint: true },
    ],
    interactables: [
      {
        id: 'door_to_hall_from_altar',
        type: 'door',
        u: 0.212,
        radiusU: 0.062,
        markerYOffset: 220,
        label: '穿回古祠门楼',
        subLabel: '返回 · 残香古祠',
        icon: 'door',
        targetMap: 'hall',
        targetU: 0.836,
        targetFacing: -1,
        doorSound: 'stone',
      },
      {
        id: 'sword_pedestal',
        type: 'inspect',
        u: 0.525,
        radiusU: 0.062,
        markerYOffset: 175,
        label: '触碰裂石断剑',
        subLabel: '残唐兵符石龛',
        icon: 'sword',
        dialogueId: 'dlg_altar_sword',
      },
      {
        id: 'colossus_deity',
        type: 'deity',
        u: 0.678,
        radiusU: 0.095,
        markerYOffset: 280,
        label: '仰望巨像 · 聆听天光低语',
        subLabel: '晚唐镇世古尊',
        icon: 'deity',
        dialogueId: 'dlg_altar_colossus',
      },
    ],
  },
};

export const DIALOGUES = {
  dlg_outer_stele: {
    speaker: '山门石灯残铭',
    role: '天祐四年立 · 字迹半蚀',
    tone: 'solemn',
    nodes: [
      {
        text: '石灯底座已遭刀斧劈缺，唯余半行晚唐楷书在寒雾里泛着冷灰：「大唐天祐之末，藩镇裂土，饥民易子。过此门者，毋问前朝兴废，但存寸心不泯。」',
      },
      {
        text: '灯龛中积满松针与干涸的烛泪。风穿过苍柏古道，远山之外似有烽烟与马蹄余响，却在踏入这片淡金天光之前戛然而止。',
      },
    ],
  },

  dlg_outer_statue: {
    speaker: '青苔护法残像',
    role: '风化古尊 · 低语如钟',
    tone: 'sacred',
    bellOnStart: true,
    nodes: [
      {
        text: '「……风雪已停了三百场，香火早已断绝。世人只顾着在山外互相啃噬，怎的今日，倒有一位浑身带着血灰气的少年踏上台阶？」',
      },
      {
        text: '石像垂落的双目满覆青苔，天光斜洒其上，竟在裂隙深处漾开一缕极轻、极克制的鎏金微芒。那声音不似发自石唇，倒像在你心湖深处荡开的一圈涟漪。',
      },
      {
        text: '「这世上原无能救苦难的神明。泥胎石骨，不过是旧人留给后来者的一面镜子——往前去吧，推开那扇古祠木门，你的师门旧影，尚在殿中微火里候着。」',
      },
    ],
  },

  dlg_hall_mural: {
    speaker: '褪色唐壁残画',
    role: '神策旧事 · 遗落密卷',
    tone: 'solemn',
    rewardRelic: 'scroll',
    nodes: [
      {
        text: '斑驳高墙之上，晚唐飞天与金箔朱砂已剥落大半。画壁角落隐约藏着四枚并刻的军镇徽记——那是二十年前在长安废墟前结义的「天祐四义」，如今已有两枚被利刃狠狠刮去。',
      },
      {
        text: '你在壁脚砖缝间触到一卷微焦的旧纸——封泥虽裂，仍能辨出「雁门」「密信」字样。纸页冰凉，像藏着十五年前未曾化开的雪。',
        grantText: '已收录遗物【雁门血档残卷】至行囊',
      },
    ],
  },

  dlg_hall_lamp: {
    speaker: '长明青铜盏',
    role: '古祠中轴 · 残香微火',
    tone: 'sacred',
    bellOnStart: true,
    setFlag: 'lampLit',
    rewardRelic: 'lamp',
    nodes: [
      {
        text: '破瓦天窗倾泻而下的淡金光柱正好落在青铜莲盏之上。灯芯只余豆大一点将熄未熄的微火，映出供案上细密的灰尘与旧剑鞘的压痕。',
      },
      {
        text: '你缓缓倾入残油，拨亮灯芯。刹那间，清寂温润的暖金光芒漫过整座幽暗佛堂，连梁间积尘都化作缓缓流转的鎏金星屑。',
        grantText: '古祠长明灯已续燃 · 收录圣器【长明青铜盏】',
      },
      {
        text: '微火轻摇，恍惚间听见师父沈玄度低沉的叹息在殿宇深处回响：「黑夜越长，这一豆微光便越不能灭。去推开右侧那道莲纹青铜门吧。」',
      },
    ],
  },

  dlg_altar_sword: {
    speaker: '裂石断剑台',
    role: '断唐残锋 · 玄铁共鸣',
    tone: 'sacred',
    bellOnStart: true,
    rewardRelic: 'tally',
    nodes: [
      {
        text: '一截崩裂的晚唐长剑斜插在石台中央，剑脊中空之处竟隐隐透出幽暗的鎏金微芒。苍穹天光垂直倾落，将台前水雾映照得宛如破碎的银镜。',
      },
      {
        text: '指尖触及冰冷剑柄的一瞬，空心剑脊内一枚沉重的玄铁兽首半符悄然滑入掌心——断口云雷纹路严丝合缝，恰与当年师父临终所托的残印遥相呼应。',
        grantText: '已收录镇世遗物【玄铁半符】至行囊',
      },
      {
        text: '「剑已断，朝已亡。唯有未冷的执念，仍在这座无人问津的祭坛上等待执刃之人。」',
      },
    ],
  },

  dlg_altar_colossus: {
    speaker: '镇世残尊 · 天光低语',
    role: '无神之世的最后回响',
    tone: 'divine',
    bellOnStart: true,
    nodes: [
      {
        text: '苍穹云隙骤开，磅礴银金色天光轰然垂落，将巨型石佛胸口与莲座上百年的裂纹一寸寸镀上圣洁的金辉。整座祭坛万籁俱寂，唯有古老的梵钟余韵在雪峰间缓慢回荡。',
      },
      {
        text: '「执残符者，你既穿过苍柏暮色，续燃孤祠残灯，站到这无神祭坛之前——告诉我：当吃人成了天经地义的乱世秩序，你拔剑究竟欲往何处？」',
        choices: [
          {
            label: '「执守人剑 —— 明知必败，也要替活人守住最后一点为人之界。」',
            vow: 'guardian',
            response: [
              '天光骤然澄澈，化作温润如月华的银金色光瀑倾泻而下，漫天光尘如细雪缓缓升腾。',
              '「何等愚勇，又何等庄严。大唐虽倾，人间未绝——去吧，带着这一缕微光，莫叫黑夜吞没你的眼睛。」',
            ],
          },
          {
            label: '「燃赤髓烬 —— 这吃人的旧世既已烂到根里，不如焚尽重来。」',
            vow: 'ember',
            response: [
              '云隙间骤然涌出一抹孤绝而神圣的琥珀残金，巨像裂隙间的金纹如熔炭般明灭呼吸，钟声低沉悲壮。',
              '「烈火能烧尽豺狼，亦会灼伤执火之手。既选此道，便莫要回头——去看看那座王城之上，谁配坐于焦土之间。」',
            ],
          },
          {
            label: '「无神可祷 —— 世间既无救世神明，我唯信手中三尺寒铁。」',
            vow: 'godless',
            response: [
              '苍穹寒雾刹那澄明，银霜般的冷冽天光照亮石台微尘，风雪无声，却自有一种孤高肃杀的清明。',
              '「善。石像本该崩塌，神龛本该空悬。待你转身离开此间，便再无须向天穹发问——你的脚步，便是此世唯一的答卷。」',
            ],
          },
        ],
      },
    ],
  },
};
