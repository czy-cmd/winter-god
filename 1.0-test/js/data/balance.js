/* =========================================================
   冬夜 · 造神计划 — 数值唯一来源
   所有公式、阈值、概率都从这里取；文档与实现同值
   ========================================================= */
(function () {
  'use strict';
  window.DY = window.DY || {};
  DY.Data = DY.Data || {};

  var clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };

  var BAL = {
    /* ---------------- β ---------------- */
    beta: {
      cap: 100,
      phases: [
        { min: 0, max: 25, key: 'learn', name: '学习经营', note: '火炉、客人、第一口热汤' },
        { min: 25, max: 50, key: 'raid', name: '夜袭与研发', note: '寒尸有了编号，系统开始改任务' },
        { min: 50, max: 75, key: 'crack', name: '真相裂缝', note: '每一夜都要守店' },
        { min: 75, max: 100, key: 'final', name: '最终章', note: '火炉烧到极限，谁来关掉冬天' }
      ],
      perFurnaceLevel: 5,
      daily: function (lv) { return 1.5 + 0.5 * (lv - 1); },
      guestSatisfied: 0.8,
      guestAngry: 0.3,
      task: 2,
      battleWin: 2,
      waveClear: 1,
      furniture: 0.1,
      decor: 0.01,
      gacha: 0.5,
      poisonReward: 1.5,
      phaseOf: function (b) {
        for (var i = 0; i < this.phases.length; i++) {
          if (b < this.phases[i].max || i === this.phases.length - 1) return i;
        }
        return 0;
      },
      phaseName: function (b) { return this.phases[this.phaseOf(b)].name; }
    },

    /* ---------------- 初始资源 ---------------- */
    start: {
      coin: 120,
      energy: 0,
      rare: 0,
      fuel: 8,
      paper: 3,
      medicine: 0,
      temp: 10,
      happiness: 60,
      trust: 50
    },

    /* ---------------- 火炉 ---------------- */
    furnace: {
      maxLv: 8,
      costCoin: function (lv) { return Math.round(40 * Math.pow(lv, 1.5) + 40); },
      costEnergy: function (lv) { return 10 * (lv - 1); },
      tempBase: function (lv) { return 10 + 2 * lv; },
      fuelFactor: function (lv) { return Math.max(0.45, 1 - 0.07 * lv); },
      betaGain: 5,
      combatFireMul: function (lv) { return 1 + 0.18 * (lv - 1); },
      routes: {
        efficiency: {
          key: 'efficiency', name: '效率路线',
          desc: '火更旺：温度更高、β 转化更快，但炉心暴露，夜袭时更容易被砸。',
          tempBonus: 4, betaMul: 1.25, fuelSave: 0.2, coreArmor: 0
        },
        safety: {
          key: 'safety', name: '安全路线',
          desc: '火更稳：炉心加护、战斗火圈更宽，代价是 β 增长略慢。',
          tempBonus: 0, betaMul: 0.9, fuelSave: 0.05, coreArmor: 0.5
        }
      },
      routeUnlockBeta: 25
    },

    /* ---------------- 温度 / 柴火 ---------------- */
    temp: {
      phaseCost: { morning: 1, open: 2, dusk: 1, night: 2 },
      comfort: 14,
      coldLeave: 6,
      min: 0,
      max: 28,
      litTemp: function (lv, route) {
        var r = route && BAL.furnace.routes[route];
        return Math.min(BAL.temp.max, BAL.furnace.tempBase(lv) + (r ? r.tempBonus : 0));
      },
      fuelCost: function (phase, lv, route) {
        var base = BAL.temp.phaseCost[phase] || 2;
        var r = route && BAL.furnace.routes[route];
        var save = BAL.furnace.fuelFactor(lv) - (r ? r.fuelSave * 0.2 : 0);
        return Math.max(0.3, Math.round(base * save * 10) / 10);
      },
      label: function (t) {
        if (t >= 20) return '暖';
        if (t >= 14) return '舒适';
        if (t >= 8) return '偏冷';
        if (t >= 4) return '寒冷';
        return '刺骨';
      }
    },

    /* ---------------- 售价 / 消费 ---------------- */
    prices: {
      soup: 15,
      grill: 28,
      stew: 45,
      potion: 60,
      repairBase: 10,
      repairPerHp: 0.8,
      soothe: 35,
      compensate: 18,
      detectPaper: 1,
      detectCoin: 2,
      forestEntry: 2
    },

    /* ---------------- 寒毒 ---------------- */
    poison: {
      baseChance: 0.18,
      perPhase: 0.04,
      rageBase: 0.35,
      rageBeta: 0.004,
      revealTester: true,
      serumResist: 0.5
    },

    /* ---------------- 战斗 ---------------- */
    combat: {
      player: {
        hp: 100,
        speed: 238,
        radius: 15,
        atk: 12,
        range: 112,
        interval: 0.55,
        critChance: 0.1,
        critMul: 1.7,
        rollCd: 1.1,
        rollTime: 0.22,
        rollInvuln: 0.16,
        rollSpeed: 620,
        autoAimRange: 320,
        skills: [
          { id: 'furnace', name: '火炉灼烧', key: 'I', cd: 14, radius: 150, nearFurnace: 190, dmg: 45, burn: 3 },
          { id: 'potion', name: '寒毒药剂', key: 'O', cd: 10, radius: 110, dmg: 22, slow: 2 },
          { id: 'overload', name: '炉心过载', key: 'P', cd: 30, radius: 240, dmg: 90, knock: 160 }
        ]
      },
      enemies: {
        walker: { key: 'walker', name: '寒尸', hp: 45, speed: 66, dmg: 8, radius: 17, coin: [3, 7], rare: 0.02, color: '#9fb7bd' },
        swift: { key: 'swift', name: '疾尸', hp: 30, speed: 108, dmg: 6, radius: 14, coin: [2, 5], rare: 0.02, color: '#c3d8e0' },
        brute: { key: 'brute', name: '厚甲寒尸', hp: 92, speed: 50, dmg: 13, radius: 22, coin: [6, 11], rare: 0.05, color: '#7f929c' },
        splitter: { key: 'splitter', name: '裂尸', hp: 60, speed: 62, dmg: 9, radius: 19, coin: [4, 8], rare: 0.04, color: '#9a8fae' },
        bomber: { key: 'bomber', name: '自爆寒尸', hp: 38, speed: 82, dmg: 22, radius: 16, coin: [5, 9], rare: 0.05, color: '#b9877f' },
        elite: { key: 'elite', name: '编号精英', hp: 180, speed: 58, dmg: 16, radius: 26, coin: [14, 24], rare: 0.18, color: '#d8b48a' }
      },
      affixApply: {
        armored: { hpMul: 1.15, armor: 0.4, knockResist: 0.7 },
        swift: { speedMul: 1.3 },
        poison: { poisonSlow: 0.3, poisonTime: 2.2 },
        split: { splitCount: 2, splitHp: 0.4 },
        bomber: { explodeAt: 0.0, explodeRadius: 92, explodeDmg: 24 }
      },
      upgradesPerRun: 3
    },

    /* ---------------- 难度曲线 ---------------- */
    diff: {
      hpMul: function (b) { return 1 + 0.028 * b; },
      speedMul: function (b) { return 1 + Math.min(0.4, 0.0012 * b); },
      dmgMul: function (b) { return 1 + 0.012 * b; },
      waveCount: function (b) { return clamp(2 + Math.floor(b / 12), 2, 8); },
      enemiesPerWave: function (w) { return 4 + w * 2; },
      affixCount: function (b) {
        if (b < 15) return 0;
        if (b < 30) return 1;
        if (b < 50) return 2;
        if (b < 70) return 3;
        return 4;
      },
      respite: function (b) { return Math.max(2, 6 - 0.03 * b); },
      dropTier: function (b) { return 1 + Math.floor(b / 20); },
      firstRaidBeta: 15,
      raidEveryNightBeta: 60,
      raidChance: function (b) { return b < 15 ? 0 : clamp(0.25 + (b - 15) * 0.02, 0, 0.95); }
    },

    /* ---------------- 局内三选一 ---------------- */
    runUpgrades: [
      { id: 'range', name: '更长的弧光', desc: '攻击范围 +18%', max: 3, icon: '⌒' },
      { id: 'speed', name: '手更快', desc: '攻击间隔 -15%', max: 3, icon: '⟳' },
      { id: 'roll', name: '雪地翻滚', desc: '翻滚冷却 -18%', max: 3, icon: '↯' },
      { id: 'fire', name: '炉火附魔', desc: '火炉伤害 +25%', max: 3, icon: '♨' },
      { id: 'resist', name: '寒毒抗体', desc: '寒毒抗性 +30%', max: 3, icon: '❄' },
      { id: 'luck', name: '拾荒者', desc: '掉落品质 +1', max: 2, icon: '◇' },
      { id: 'move', name: '轻装', desc: '移速 +8%', max: 3, icon: '➤' },
      { id: 'crit', name: '冷刃', desc: '暴击率 +8%', max: 3, icon: '✧' },
      { id: 'skill', name: '余烬循环', desc: '技能冷却 -15%', max: 3, icon: '✷' },
      { id: 'vital', name: '多一口气', desc: '生命上限 +25', max: 3, icon: '❤' }
    ],

    /* ---------------- 抽卡 ---------------- */
    gacha: {
      single: 100,
      ten: 900,
      rates: [
        { key: 'common', name: '普通', p: 0.62, color: '#8b98a6' },
        { key: 'rare', name: '稀有', p: 0.26, color: '#7fb7d6' },
        { key: 'epic', name: '史诗', p: 0.09, color: '#c9a6ea' },
        { key: 'legend', name: '传说', p: 0.025, color: '#e8c185' },
        { key: 'anomaly', name: '异常', p: 0.005, color: '#b3352c' }
      ],
      tenPityMinRare: true,
      legendaryPity: 60,
      duplicateCoin: { common: 8, rare: 25, epic: 70, legend: 180, anomaly: 60 }
    },

    /* ---------------- 充值（纯模拟） ---------------- */
    recharge: {
      tiers: [
        { id: 'c6', price: 6, coin: 50, label: '一小把柴', tag: '入门' },
        { id: 'c30', price: 30, coin: 300, label: '一捆好柴', tag: '常用' },
        { id: 'c68', price: 68, coin: 800, label: '整炉过冬', tag: '划算' }
      ],
      firstBonus: 2,
      weekly: { id: 'week', price: 12, coinPerDay: 30, days: 7, label: '周卡 · 每天一把火' },
      anomalyBeta: 50,
      anomalyTier: { id: 'anomaly', price: 0, coin: 0, label: '￥！#￥！@#', tag: '异常' },
      simulateMs: 3000,
      qrPayload: 'SIMULATED_PAYMENT_ONLY'
    },

    /* ---------------- 系统 7 分栏 ---------------- */
    tabs: [
      { id: 'tasks', name: '任务', beta: 0, icon: '≡', desc: '主线、日常、隐藏' },
      { id: 'shop', name: '商店', beta: 5, icon: '¤', desc: '系统物资与配方' },
      { id: 'scene', name: '场景', beta: 5, icon: '⌖', desc: '店铺 / 森林' },
      { id: 'codex', name: '图鉴', beta: 15, icon: '▤', desc: '客人、寒尸、食材' },
      { id: 'lab', name: '实验室', beta: 25, icon: '⚗', desc: '研究树' },
      { id: 'logs', name: '日志', beta: 40, icon: '✎', desc: '系统与真相' },
      { id: 'settings', name: '设置', beta: 0, icon: '⚙', desc: '存档、操作、关于系统' }
    ],

    /* ---------------- 序章 ---------------- */
    prologue: [
      { id: 'dust', name: '清理灰尘', desc: '把积了三年的雪灰从柜台上抹掉。', tip: '点击浮尘，清干净' },
      { id: 'move', name: '搬开旧桌', desc: '给火炉腾出位置。', tip: '点选家具，再点空格放置' },
      { id: 'window', name: '修好窗户', desc: '风雪正从裂缝里往里灌。', tip: '在绿区按下空格' },
      { id: 'wire', name: '接入火炉', desc: '把系统接到这座老炉子上。', tip: '按顺序敲下显示的键' }
    ],

    /* ---------------- 无尽模式 ---------------- */
    endless: {
      days: 10,
      betaStep: 6,
      guestPerDay: [2, 4],
      rewardHint: '余烬理解',
      startCoin: 100
    },

    /* ---------------- 杂项 ---------------- */
    meta: {
      saveKey: 'dy:save:v1',
      tabUnlockToast: '系统分栏已解锁',
      truthStep: 0.25
    }
  };

  DY.Data.balance = BAL;
})();
