/**
 * 《残唐烬 · 折塔问心》叙事数据：六件遗物、三道心境、动态对白与终幕判词
 * 沿用暗黑现实主义五代十国冷峻基调（无神迹、无廉价宽恕）。
 */

export const RELIC_ORDER = ['plaque', 'lamp', 'scroll', 'tally', 'medicine', 'blade'];

export const RELICS = {
  plaque: {
    id: 'plaque',
    name: '无名坞残牌',
    subtitle: '旧物 · 师门遗存',
    rarity: '故人遗念',
    starting: true,
    svg: `<svg viewBox="0 0 64 64" fill="none"><rect x="19" y="8" width="26" height="44" stroke="#E9D6A9" stroke-width="1.6"/><rect x="23" y="12" width="18" height="36" stroke="#CBB07A" stroke-width="0.9" stroke-opacity="0.55"/><path d="M32 20L37 30L32 40L27 30L32 20Z" stroke="#F3E4BE" stroke-width="1.2"/><path d="M32 52V60M28 56H36" stroke="#B34B3C" stroke-width="1.6"/></svg>`,
    lore: '乌木所琢的无名坞莲纹腰牌，边角尚留着雪夜玄甲破坞时的焦黑炭痕，系着一缕褪色的暗红丝绦。',
    quote: '“阿幺，别信这世上任何一面军旗……活下去，记住人不是牲口。”\n—— 沈玄度绝笔',
    detail: '木牌背面以钝刀刻着极小的「守人」二字。十五年来，它随沈玄度隐于淮南深山，最终在寒江坠崖前被塞入你怀中。',
  },
  lamp: {
    id: 'lamp',
    name: '长明青铜盏',
    subtitle: '供器 · 古祠微火',
    rarity: '孤刹残烟',
    starting: false,
    svg: `<svg viewBox="0 0 64 64" fill="none"><path d="M14 34H50L44 44H20L14 34Z" stroke="#E9D6A9" stroke-width="1.6"/><path d="M26 44L22 54H42L38 44" stroke="#CBB07A" stroke-width="1.2"/><path d="M32 14C36 21 38 25 32 31C26 25 28 21 32 14Z" fill="#FFBE66" fill-opacity="0.85" stroke="#FFF0C8" stroke-width="1"/></svg>`,
    lore: '晚唐鎏金青铜莲瓣长明盏，虽历兵燹而灯芯未绝。燃起时微光如豆，照见梁间浮尘，也照见墙角啃剩的枯骨。',
    quote: '“长夜无尽，燃灯者并非为了照亮天下，只为叫过路的人知道，此间尚存一点人间烟火。”',
    detail: '供奉于残香古祠中轴的旧灯。倾注残油续火之后，微弱的暖金光晕常伴身侧。',
  },
  scroll: {
    id: 'scroll',
    name: '雁门血档残卷',
    subtitle: '残卷 · 十五年前旧案',
    rarity: '尘封秘辛',
    starting: false,
    svg: `<svg viewBox="0 0 64 64" fill="none"><rect x="14" y="14" width="36" height="36" stroke="#E9D6A9" stroke-width="1.5"/><line x1="10" y1="14" x2="10" y2="50" stroke="#CBB07A" stroke-width="3"/><line x1="54" y1="14" x2="54" y2="50" stroke="#CBB07A" stroke-width="3"/><path d="M24 22V42M32 22V38M40 22V44" stroke="#B34B3C" stroke-width="1.4" stroke-dasharray="3 2"/></svg>`,
    lore: '泛黄焦边的晚唐军中密档，封泥早已碎裂，隐约辨得出「天祐四义」「雁门」「密信」等朱砂旧印。',
    quote: '“通胡密信墨迹未干，而雪夜血已先冷。究竟是谁，借义兄弟的刀，杀尽了拦路之人？”',
    detail: '残卷中夹着半片早已干枯的塞北雪松针。当年雁门古寨那场误杀，背后似乎一直有一双端坐棋盘之上的冷眼。',
  },
  tally: {
    id: 'tally',
    name: '玄铁半符',
    subtitle: '秘器 · 晚唐神策旧符',
    rarity: '镇世遗物',
    starting: false,
    svg: `<svg viewBox="0 0 64 64" fill="none"><path d="M22 10H38L34 26L40 34L32 54H20L16 32L22 10Z" stroke="#E9D6A9" stroke-width="1.6"/><path d="M38 10L34 26L40 34L32 54" stroke="#B34B3C" stroke-width="1.4"/><circle cx="27" cy="24" r="3" stroke="#F3E4BE" stroke-width="1.2"/></svg>`,
    lore: '沉重如冰的半块兽首玄铁兵符，断口参差如锯，暗金错银的云雷纹路在天光下流转着肃穆冷芒。',
    quote: '“得此符者，可启晚唐六镇秘库——亦将背负这吃人乱世全部的血债与杀机。”',
    detail: '传闻本藏于「断唐剑」空心剑脊之内。指尖触及的瞬间，胸口沉寂的赤髓煞毒随之沸腾。',
  },
  medicine: {
    id: 'medicine',
    name: '赤髓残药囊',
    subtitle: '禁药 · 大梁死士营',
    rarity: '乱世恶毒',
    starting: false,
    svg: `<svg viewBox="0 0 64 64" fill="none"><path d="M24 14H40L36 22C44 26 48 34 46 44C44 50 38 54 32 54C26 54 20 50 18 44C16 34 20 26 28 22L24 14Z" stroke="#E9D6A9" stroke-width="1.5"/><path d="M26 36L32 29L38 36L32 45L26 36Z" fill="#B82520" fill-opacity="0.72" stroke="#FF7060" stroke-width="1"/></svg>`,
    lore: '从倾覆的大梁军粮车中扯下的暗褐油布囊，里头残留着发黑的暗红药末，闻之令胸口旧伤刺痛发狂。',
    quote: '“人血、腐骨、水银与曼陀罗。大梁喂给死士的不是粮，是叫他们忘了自己是人的毒。”',
    detail: '吞服者痛觉尽失、力能扛鼎；代价是血管发黑、神智溃烂，最终退化为只凭本能撕咬血肉的行尸战鬼。',
  },
  blade: {
    id: 'blade',
    name: '陈仲的卷刃朴刀',
    subtitle: '残兵 · 三师兄遗刃',
    rarity: '未冷肝胆',
    starting: false,
    svg: `<svg viewBox="0 0 64 64" fill="none"><path d="M16 50L26 40M23 37L48 12L51 15L47 21L49 23L31 41L23 37Z" stroke="#E9D6A9" stroke-width="1.6"/><path d="M12 54L18 48" stroke="#B34B3C" stroke-width="2.4"/></svg>`,
    lore: '斜插在铁链丈外泥地里的重背朴刀，刀刃崩出七道锯齿状的深口，刀柄缠着早已发黑发硬的麻布。',
    quote: '“刻意插在自己够不着的地方——他怕毒发失智，提着它冲进逃难的百姓堆里。”',
    detail: '刀背靠近护手处刻着歪歪扭扭的「三狗」二字。无名坞破门那夜，三师兄就是靠这把刀硬生生杀出重围。',
  },
};

export const VOW_PASSIVES = {
  guardian: {
    ability: '心眼预判',
    desc: '按住观象时，额外显露敌兵未来 2 步的移动虚影',
  },
  ember: {
    ability: '煞火增燃',
    desc: '每境「赤髓煞」可用次数 +1（更易积攒杀意）',
  },
  godless: {
    ability: '掷石引声 [G]',
    desc: '每境可掷石 1 次，诱使 1 名敌兵转身并打断瞄准',
  },
};

export const DIALOGUES = {
  ch3_shatter: {
    lines: [
      { speaker: '断唐残锋', text: '指尖碰到玄铁半符的一瞬，胸口那枚旧毒骤然烧穿了肺腑。' },
      { speaker: '裴烬雪 · 残响', text: '“你和沈玄度一样——闭着眼睛，才敢说这世道还有路。”' },
      { speaker: '心象既启', text: '铁链已断。此刻无需绞盘，可随意旋折整座残塔，借一线天光跨过深渊。' },
    ],
  },

  ch5_reunion(vow, totalRage) {
    const reactLine =
      vow === 'ember' || totalRage >= 2
        ? { speaker: '陈仲', text: '……你动那毒了？老幺，看看你披风下摆。别变成跟我一样的怪物。', action: 'ally_recoil' }
        : vow === 'godless'
        ? { speaker: '陈仲', text: '师父总信公道，我不信。你能自己活着爬到这里，就够了。' }
        : { speaker: '陈仲', text: '还行……一路杀过来，眼里还没长出畜生光。师父没白捡你。' };

    return {
      lines: [
        { speaker: '陈仲', text: '站住！老幺，别再往前了——我闻着你身上的血味儿了。', action: 'ally_recoil' },
        reactLine,
        {
          speaker: '陈仲',
          text: '左肩早就黑透了，我把自己锁在柱子上，免得发疯啃了过路的难民。你……怕不怕？',
          choices: [
            {
              label: '再近一步',
              effect: 'step_closer',
              reply: '“蠢货！说了别过来——咳……等我死了，记得替我把这身破铁链砸了。”',
            },
            {
              label: '按刀停步',
              effect: 'hold_blade',
              reply: '“呵……算你学聪明了。在这五代十国，活得久的都不是软心肠。”',
            },
          ],
        },
        { speaker: '远处号角', text: '——呜——！！破墙外火光骤起，大梁玄甲斥候合围而来！' },
        { speaker: '陈仲', text: '糟了！冲我来的！老幺，铁链就这么长，师兄顶多帮你砸退一个——别硬拼，用机关和火油！' },
      ],
    };
  },

  ch5_pre_gate: {
    lines: [
      { speaker: '陈仲', text: '呼……全放倒了。干得漂亮，小崽子，比在无名坞那会儿狠多了。' },
      { speaker: '破庙外', text: '（大地微微震颤，百骑马蹄与连片火把正从山脚合拢。）' },
      { speaker: '陈仲', text: '大队人马上来了。我被锁着走不了，你钻后殿暗道——把那道千斤铁闸拉下来。' },
      { speaker: '陈仲', text: '别磨蹭！老幺，明早天亮……带块干粮来换我。' },
    ],
  },
};

export function buildFinaleVerdict({ vow, totalRage, stats, relicCount }) {
  const vowName =
    vow === 'guardian' ? '守心微光' : vow === 'ember' ? '焚世孤烬' : vow === 'godless' ? '无神独行' : '未立心誓';

  let title = '孤刃残灰';
  let line = '大雪盖住破庙前的血泥。你手里攥着半块玄铁兵符，走进这吃人的五代长夜。';

  if (totalRage >= 2 || (vow === 'ember' && totalRage >= 1)) {
    title = '半身入煞';
    line = '你借赤髓之毒撕开了死局，披风下摆已再洗不净。陈仲最后看你的那一眼，比铁闸更冷。';
  } else if (vow === 'guardian' && totalRage === 0) {
    title = '守灯余烬';
    line = '你没借半分恶毒，凭一双凡手与铁链守住了师兄。世道不会因此天亮，但至少今夜，你还是人。';
  } else if (stats.killsMech >= 4) {
    title = '残局执棋';
    line = '以吊桥为刀，以猛火为阵。重伤孤儿凭半寸心智，将四名全副武装的玄甲死士尽数葬在破庙之前。';
  } else if (vow === 'godless') {
    title = '无神独行';
    line = '你不信残佛，不信军旗，亦不求天怜。唯有身后落下的千斤铁闸，替你记住那句未兑的约定。';
  }

  return {
    title,
    vowName,
    line,
    relicCount,
    totalRelics: RELIC_ORDER.length,
  };
}
