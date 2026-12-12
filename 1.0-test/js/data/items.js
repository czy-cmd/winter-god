/* =========================================================
   冬夜 · 造神计划 — 物品 / 商店 / 抽卡池 / 敌人词条 / 掉落
   ========================================================= */
(function () {
  'use strict';
  window.DY = window.DY || {};
  DY.Data = DY.Data || {};

  var BAL = DY.Data.balance;

  /* ---------------- 菜品 ---------------- */
  var dishes = {
    soup: { id: 'soup', name: '雪夜热汤', price: 15, meat: false, desc: '不用肉，只用雪水、盐和一点姜。周婆喜欢。', heal: 0 },
    grill: { id: 'grill', name: '炭火烤肉', price: 28, meat: true, desc: '最普通的做法。肉里有寒毒，就最容易被尝出来。', heal: 0 },
    stew: { id: 'stew', name: '炉边炖肉', price: 45, meat: true, desc: '慢炖。检测员和旅商愿意为它多坐一会儿。', heal: 0 },
    potion: { id: 'potion', name: '安神药剂', price: 60, meat: false, desc: '医生教你的方子。安抚暴起的客人，或压住自己的手抖。', heal: 12 }
  };

  /* ---------------- 系统商店 ---------------- */
  var shop = [
    { id: 'fuel_small', name: '一捆干柴', desc: '柴火 +5。火炉的饭。', cost: { coin: 30 }, effect: { fuel: 5 } },
    { id: 'paper_x3', name: '检测试纸 ×3', desc: '用来检测肉的寒毒。', cost: { coin: 15 }, effect: { paper: 3 } },
    { id: 'medicine', name: '安神药剂', desc: '药剂 +1，可安抚暴起客人。', cost: { coin: 60 }, effect: { medicine: 1 } },
    { id: 'energy_cell', name: '系统电池', desc: '系统能量 +30。', cost: { rare: 2 }, effect: { energy: 30 } },
    { id: 'rare_trade', name: '稀有物质兑换', desc: '雪币 240，换 1 份稀有物质。', cost: { coin: 240 }, effect: { rare: 1 } },
    { id: 'furniture_part', name: '家具零件', desc: '修复一件家具，并让它更结实。', cost: { coin: 80 }, effect: { furniturePart: 1 } },
    { id: 'warm_charm', name: '暖炉挂饰', desc: '装饰：β +0.01，火炉更安神。', cost: { coin: 120, rare: 1 }, effect: { decor: 'charm' } },
    { id: 'log_fragment', name: '加密日志残片', desc: '系统日志 +1，真相旗标进度 +1。', cost: { rare: 3 }, effect: { logTruth: 1 } }
  ];

  /* ---------------- 局内三选一 ---------------- */
  var runUpgrades = BAL.runUpgrades;

  /* ---------------- 敌人词条 ---------------- */
  var affixes = [
    {
      id: 'armored', name: '厚甲', unlockBeta: 15, color: '#c9b58c',
      desc: '护甲 40%，击退抗性 70%。',
      counter: '用 I / O / P 技能破甲；普通攻击会被减伤。'
    },
    {
      id: 'swift', name: '快速', unlockBeta: 25, color: '#9fd6e8',
      desc: '移动速度 +30%，更难绕开。',
      counter: '翻滚穿身，别直线后退。'
    },
    {
      id: 'poison', name: '寒毒', unlockBeta: 35, color: '#7ce0c8',
      desc: '命中附加寒毒减速，可叠 3 层。',
      counter: '局内寒毒抗性、拉开距离。'
    },
    {
      id: 'split', name: '分裂', unlockBeta: 50, color: '#c9a6ea',
      desc: '死亡时分裂为 2 只 40% 血量的幼体。',
      counter: '留技能清分裂，别在墙角打。'
    },
    {
      id: 'bomber', name: '自爆', unlockBeta: 65, color: '#b9877f',
      desc: '死亡或贴身时引爆，半径 92，伤害 24。',
      counter: '击杀后立刻翻滚离开。'
    }
  ];

  /* ---------------- 局外掉落 ---------------- */
  var drops = [
    { id: 'coin', name: '雪币', chance: 1.0, min: 20, max: 45, kind: 'coin' },
    { id: 'fuel', name: '柴火', chance: 0.55, min: 1, max: 3, kind: 'fuel' },
    { id: 'meat', name: '兽肉', chance: 0.6, min: 1, max: 2, kind: 'meat' },
    { id: 'paper', name: '检测试纸', chance: 0.3, min: 1, max: 1, kind: 'paper' },
    { id: 'rare', name: '稀有物质', chance: 0.16, min: 1, max: 2, kind: 'rare' },
    { id: 'medicine', name: '药剂原料', chance: 0.2, min: 1, max: 1, kind: 'medicine' }
  ];

  /* ---------------- 抽卡池（暖冬补给池） ---------------- */
  var gachaPool = [
    /* 普通 */
    { id: 'g_fuel', name: '普通柴火', rarity: 'common', type: '柴火', desc: '燃烧 1 天。火炉不挑食。', effect: { fuel: 2 } },
    { id: 'g_paper', name: '检测试纸', rarity: 'common', type: '耗材', desc: '检测 1 块肉的寒毒。', effect: { paper: 1 } },
    { id: 'g_meat', name: '基础食材', rarity: 'common', type: '食材', desc: '一块来历不明的肉，带寒毒概率。', effect: { meat: 1 } },
    { id: 'g_coin', name: '雪币小袋', rarity: 'common', type: '货币', desc: '雪币 +30。', effect: { coin: 30 } },
    /* 稀有 */
    { id: 'g_longfuel', name: '耐烧柴火', rarity: 'rare', type: '柴火', desc: '燃烧 3~5 天，火炉 β 转化 +10%~30%。', effect: { emberDays: 4, furnaceBoost: 0.15 } },
    { id: 'g_stone', name: '火炉强化石', rarity: 'rare', type: '强化', desc: '下一次火炉升级费用 -20%。', effect: { furnaceDiscount: 0.2 } },
    { id: 'g_herb', name: '药剂原料', rarity: 'rare', type: '材料', desc: '药剂 +1，血清研究必需品。', effect: { medicine: 1 } },
    { id: 'g_part', name: '家具零件', rarity: 'rare', type: '材料', desc: '修复家具并加固。', effect: { furniturePart: 1 } },
    /* 史诗 */
    { id: 'g_efficient', name: '高效耐烧柴火', rarity: 'epic', type: '柴火', desc: '燃烧 7 天，火炉技能范围与伤害提升。', effect: { emberDays: 7, furnaceBoost: 0.3, fireSkill: 0.2 } },
    { id: 'g_purify', name: '寒毒净化剂', rarity: 'epic', type: '药剂', desc: '把一块毒肉净化成安全肉；或压一次暴起。', effect: { purify: 1 } },
    { id: 'g_rare3', name: '稀有物质 ×3', rarity: 'epic', type: '货币', desc: '硬通货，研发与终局升级用。', effect: { rare: 3 } },
    { id: 'g_gift', name: '客人礼物', rarity: 'epic', type: '礼物', desc: '下一位客人满意度大幅提升。', effect: { gift: 1 } },
    /* 传说 */
    { id: 'g_eternal', name: '永燃柴火', rarity: 'legend', type: '柴火', desc: '永久增益：火炉不再消耗柴火，温度上限 +2。', effect: { eternalFuel: 1 } },
    { id: 'g_core', name: '火炉核心碎片', rarity: 'legend', type: '核心', desc: '完美结局关键：火炉核心可在关闭系统后继续运转。', effect: { coreShard: 1 } },
    { id: 'g_beta', name: 'β 微加成', rarity: 'legend', type: '系统', desc: 'β +0.5。系统说这是奖励。', effect: { beta: BAL.beta.gacha } },
    { id: 'g_decor', name: '特殊装饰「旧怀表」', rarity: 'legend', type: '装饰', desc: 'β +0.01；关于系统的乱码会多解出一段。', effect: { decor: 'watch', truthHint: 1 } },
    /* 异常 */
    { id: 'g_glitch', name: '￥！#￥！@# 碎片', rarity: 'anomaly', type: '异常', desc: '来源不明。拼起来像一句话，也像一段编号。', effect: { glitch: 1 } }
  ];

  /* ---------------- 图鉴条目 ---------------- */
  var codex = {
    enemies: [
      { id: 'walker', name: '寒尸', desc: '行动缓慢，成群出现。皮肤下能看见编号刺青。', weak: '火' },
      { id: 'swift', name: '疾尸', desc: '瘦，快，会绕开家具。', weak: '重击' },
      { id: 'brute', name: '厚甲寒尸', desc: '外面结了一层冰甲。自动攻击几乎打不动。', weak: '蓄力破甲' },
      { id: 'splitter', name: '裂尸', desc: '死后裂成两只小东西。', weak: '范围技能' },
      { id: 'bomber', name: '自爆寒尸', desc: '体内憋着一团冷火。', weak: '击杀后翻滚' },
      { id: 'elite', name: '编号精英', desc: '胸口有实验室编号。它看你的眼神像认识你。', weak: '火炉灼烧' }
    ],
    food: [
      { id: 'meat_raw', name: '生兽肉', desc: '森林里带回来的。检测前不要下锅。' },
      { id: 'meat_clean', name: '安全肉', desc: '检测通过。可以放心做菜。' },
      { id: 'meat_poison', name: '寒毒肉', desc: '肉里有一层青绿色的纹路。卖出去，会有人暴起。' },
      { id: 'soup', name: '雪夜热汤', desc: '没有肉，所以最安全。' }
    ],
    potions: [
      { id: 'medicine', name: '安神药剂', desc: '压住寒毒引起的抽搐，也能安抚暴起的客人。' },
      { id: 'purify', name: '寒毒净化剂', desc: '把毒从肉里洗掉。实验室产物。' },
      { id: 'serum', name: '抗寒毒血清', desc: '未完成。需要医生、药剂师和一份寒尸样本。' },
      { id: 'jammer', name: '火炉干扰器', desc: '未完成。能让系统看不见火炉。' }
    ],
    affixes: affixes,
    events: [
      { id: 'first_guest', name: '第一位客人', desc: '雪夜里的第一碗热汤，换来了第一条去森林的路。' },
      { id: 'raid_15', name: '第一次夜袭', desc: 'β 15。寒尸撞开店门，身上带着实验室编号。' },
      { id: 'rage', name: '客人暴起', desc: '毒肉下锅。红眼、寒毒雾，还有客人最后的体面。' }
    ]
  };

  DY.Data.items = {
    dishes: dishes,
    shop: shop,
    runUpgrades: runUpgrades,
    affixes: affixes,
    drops: drops,
    gachaPool: gachaPool,
    codex: codex
  };
})();
