/* =========================================================
   冬夜 · 造神计划 — 任务（主线 / 日常 / 隐藏）
   cond(run) 返回是否达成；达成后玩家在系统·任务页领奖
   ========================================================= */
(function () {
  'use strict';
  window.DY = window.DY || {};
  DY.Data = DY.Data || {};

  var main = [
    {
      id: 'm_open', chapter: 0, type: 'main', name: '重新开张',
      desc: '把积了三年的灰扫出去，把火点着。',
      hint: '完成序章四步：清灰、搬桌、修窗、接火炉。',
      cond: function (r) { return r.prologue >= 4; },
      reward: { coin: 60, beta: 1 }
    },
    {
      id: 'm_first_guest', chapter: 0, type: 'main', name: '第一位客人',
      desc: '雪夜里有人敲门。让他进来，给他点热的。',
      hint: '接待猎户老岳，并让他满意。',
      cond: function (r) { return !!(r.flags && r.flags.met_laoyue); },
      reward: { coin: 40, paper: 1 }
    },
    {
      id: 'm_beta5', chapter: 0, type: 'main', name: 'β 5：系统醒了',
      desc: '火炉开始被系统算进「知名度」。森林的门也开了。',
      hint: '把 β 提到 5（升级火炉最快）。',
      cond: function (r) { return r.beta >= 5; },
      reward: { paper: 2, energy: 10, beta: 1 }
    },
    {
      id: 'm_hunt', chapter: 1, type: 'main', name: '进林子',
      desc: '老岳说，雪下面有活的。带两块肉回来。',
      hint: '完成一次森林狩猎，带回至少 2 块肉。',
      cond: function (r) { return (r.flags && r.flags.met_laoyue) && (r.stats.hunts >= 1) && r.meat.length + (r.flags.meatHunted || 0) >= 2; },
      reward: { coin: 50, fuel: 2 }
    },
    {
      id: 'm_detect', chapter: 1, type: 'main', name: '先检测，再下锅',
      desc: 'β 5 之后，系统才允许你看见肉里的东西。',
      hint: '在检测台检测 1 块肉。',
      cond: function (r) { return (r.stats.tested || 0) >= 1; },
      reward: { paper: 1, energy: 5, beta: 1 }
    },
    {
      id: 'm_serve', chapter: 1, type: 'main', name: '热汤生意',
      desc: '把三份热菜端上桌。客人满意，β 才会自己涨。',
      hint: '累计让 3 位客人满意。',
      cond: function (r) { return (r.stats.served || 0) >= 3; },
      reward: { coin: 80, beta: 1 }
    },
    {
      id: 'm_raid15', chapter: 1, type: 'main', name: '第一次夜袭',
      desc: 'β 15。寒尸会自己找上门，身上带着编号。',
      hint: '在夜袭战中活下来。',
      cond: function (r) { return !!(r.flags && r.flags.raid_survived); },
      reward: { coin: 120, rare: 2, beta: 2 }
    },
    {
      id: 'm_truth', chapter: 1, type: 'main', name: '裂缝',
      desc: '系统开始改任务。你得自己记。',
      hint: '收集 2 条真相旗标。',
      cond: function (r) { return r.truth.length >= 2; },
      reward: { energy: 30, rare: 1, beta: 2 }
    }
  ];

  var daily = [
    {
      id: 'd_serve3', type: 'daily', name: '今天的三碗热汤',
      desc: '今天让 3 位客人满意。',
      cond: function (r) { return (r._dayStats && r._dayStats.served || 0) >= 3; },
      reward: { coin: 40 }
    },
    {
      id: 'd_test1', type: 'daily', name: '今天的一块肉',
      desc: '今天检测 1 块肉。',
      cond: function (r) { return (r._dayStats && r._dayStats.tested || 0) >= 1; },
      reward: { paper: 1 }
    },
    {
      id: 'd_no_poison', type: 'daily', name: '不卖毒肉',
      desc: '今天没有卖出任何含毒肉。',
      cond: function (r) { return (r._dayStats && r._dayStats.poisonsSold || 0) === 0; },
      reward: { coin: 30, paper: 1 }
    }
  ];

  var hidden = [
    {
      id: 'h_zhoupo', type: 'hidden', name: '一碗干净的汤',
      desc: '周婆不吃肉。照样让她满意。',
      cond: function (r) { return !!(r.flags && r.flags.zhoupo_clean); },
      reward: { energy: 15, beta: 1 }
    },
    {
      id: 'h_xiaoman', type: 'hidden', name: '贴在火炉边的画',
      desc: '小满的画，画的是火炉和一个人。',
      cond: function (r) { return !!(r.flags && r.flags.xiaoman_drawing); },
      reward: { beta: 1, coin: 20 }
    },
    {
      id: 'h_furnace_night', type: 'hidden', name: '整夜不灭',
      desc: '让火炉连续亮三个夜晚。',
      cond: function (r) { return (r.flags && r.flags.furnaceNights || 0) >= 3; },
      reward: { rare: 1, energy: 20 }
    }
  ];

  var quests = {
    q_hunt: { id: 'q_hunt', name: '老岳的订单', guest: 'laoyue', desc: '带回 2 块肉', target: 2 },
    q_zhoupo: { id: 'q_zhoupo', name: '周婆的汤', guest: 'zhoupo', desc: '一碗不放肉的汤', target: 1 },
    q_xiaoman: { id: 'q_xiaoman', name: '小满的画', guest: 'xiaoman', desc: '把画贴在火炉边', target: 1 },
    q_bailu: { id: 'q_bailu', name: '白露的配方', guest: 'bailu', desc: '交给她 3 份检测试纸', target: 3 },
    q_linmei: { id: 'q_linmei', name: '林玫的检测单', guest: 'linmei', desc: '3 块已检测的肉', target: 3 },
    q_gesan: { id: 'q_gesan', name: '葛三的维护', guest: 'gesan', desc: '消费 50 雪币', target: 50 }
  };

  /* 每日重组：新的一天清掉日常进度（靠 run._dayStats 重置） */
  function ensureDaily(run) {
    if (!run._dayStats) {
      run._dayStats = { served: 0, tested: 0, poisonsSold: 0, coinEarned: 0 };
    }
  }

  DY.Data.tasks = {
    main: main,
    daily: daily,
    hidden: hidden,
    quests: quests,
    all: main.concat(daily, hidden),
    byId: main.concat(daily, hidden).reduce(function (m, t) { m[t.id] = t; return m; }, {}),
    ensureDaily: ensureDaily
  };
})();
