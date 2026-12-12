/* =========================================================
   冬夜 · 造神计划 — M 系统面板
   暖冬系统 / 7 页签 / 任务 / 商店 / 场景 / 图鉴 / 实验室 / 日志 / 设置
   纯 DOM + CSS，挂载 DY.UI.openOverlay('system', …)
   ========================================================= */
(function () {
  'use strict';
  window.DY = window.DY || {};
  var DY = window.DY;

  /* ---------------- 常量 ---------------- */
  var GARBLE_TARGET = '「暖冬计划 · 员工手册」：你的编号是 07。火炉是唯一的资产。客人是燃料。请不要在冬天结束前离开。';
  var GARBLE_BASE = '￥！#￥！@#';
  var GLITCH_CHARS = ['￥', '#', '！', '@', '%', '&', '※', '▓', '▒', '░', '▚', '▞', '✕', '¥'];
  var REWARD_META = [
    ['coin', '雪币'], ['energy', '能量'], ['rare', '稀有'],
    ['fuel', '柴火'], ['paper', '试纸'], ['medicine', '药剂'], ['beta', 'β']
  ];
  var QUALITY_OPTS = [
    { id: 'auto', label: '自动' }, { id: 'high', label: '高' },
    { id: 'mid', label: '中' }, { id: 'low', label: '低' }
  ];
  var TEXT_OPTS = [
    { v: 0.9, label: '小' }, { v: 1, label: '标准' },
    { v: 1.1, label: '大' }, { v: 1.2, label: '特大' }
  ];
  var CODEX_GROUPS = [
    { id: 'guests', name: '客人' }, { id: 'enemies', name: '寒尸' },
    { id: 'food', name: '食材' }, { id: 'potions', name: '药剂' },
    { id: 'affixes', name: '词条' }, { id: 'events', name: '事件' }
  ];

  var S = {
    tab: 'tasks',
    codexGroup: 'guests',
    panel: null,
    wrap: null,
    body: null,
    tabBar: null,
    wallet: null,
    _portraitSeq: 0,
    _busBound: false
  };

  /* =======================================================
     微工具
     ======================================================= */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function num(n) {
    n = Math.round(Number(n) || 0);
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function bal() { return DY.Data.balance; }
  function save() {
    try { return DY.Save.get(); } catch (e) { return { run: {}, unlock: { tabs: [] } }; }
  }
  function run() {
    try {
      if (DY.Economy && DY.Economy.getRun) return DY.Economy.getRun();
      return save().run || {};
    } catch (e) { return (save().run || {}); }
  }
  function res() { return run().resources || {}; }
  function flags() { return run().flags || {}; }
  function settings() {
    try {
      if (DY.Settings && DY.Settings.get) return DY.Settings.get();
    } catch (e) {}
    return { sfx: true, quality: 'auto', shake: true, reducedMotion: false, textScale: 1 };
  }
  function setSetting(k, v) {
    try {
      if (DY.Settings && DY.Settings.set) { DY.Settings.set(k, v); return true; }
    } catch (e) {}
    return false;
  }
  function sfx(name) { try { if (DY.Audio && DY.Audio.sfx) DY.Audio.sfx(name); } catch (e) {} }
  function toast(msg, type, dur) {
    try { if (DY.UI && DY.UI.toast) DY.UI.toast(msg, type, dur); } catch (e) {}
  }
  function ensureUI() {
    try {
      if (DY.UI && !DY.UI.overlayRoot && typeof DY.UI.init === 'function') DY.UI.init();
    } catch (e) {}
  }
  function hasOverlay(id) {
    try { return !!(DY.UI && DY.UI.hasOverlay && DY.UI.hasOverlay(id)); } catch (e) { return false; }
  }
  function closeOverlay(id) {
    try { if (DY.UI && DY.UI.closeOverlay) DY.UI.closeOverlay(id); } catch (e) {}
  }
  function icon(name, size) {
    try {
      if (DY.Sprites && DY.Sprites.icon) {
        var svg = DY.Sprites.icon(name, size || 13);
        if (typeof svg === 'string' && svg) return '<span class="sys-ico">' + svg + '</span>';
      }
    } catch (e) {}
    return '';
  }
  function portraitHTML(kit, name, cls) {
    try {
      if (DY.Sprites && DY.Sprites.portrait && kit) {
        S._portraitSeq++;
        var svg = DY.Sprites.portrait(kit, { uid: 'sysp' + S._portraitSeq });
        if (typeof svg === 'string' && svg.indexOf('<svg') === 0) {
          return '<span class="sys-portrait ' + (cls || '') + '">' + svg + '</span>';
        }
      }
    } catch (e) {}
    var ch = String(name || '客').slice(0, 1);
    var color = (kit && (kit.coat || kit.accent)) || '#3a4a56';
    return '<span class="sys-portrait sys-portrait-fb ' + (cls || '') + '">' +
      '<b style="background:' + esc(color) + '">' + esc(ch) + '</b></span>';
  }

  /* =======================================================
     确认框（补偿 core.confirm 的 onClose 先 resolve(false) 缺陷）
     ======================================================= */
  function uiConfirm(opts) {
    return new Promise(function (resolve) {
      if (!DY.UI || typeof DY.UI.confirm !== 'function') { resolve(false); return; }
      var pickedYes = false;
      function onCap(e) {
        var t = e.target;
        var btn = t && t.closest ? t.closest('[data-yes],[data-no]') : null;
        if (!btn) return;
        if (btn.hasAttribute('data-yes')) pickedYes = true;
      }
      document.addEventListener('click', onCap, true);
      var p;
      try { p = DY.UI.confirm(opts || {}); }
      catch (e) {
        document.removeEventListener('click', onCap, true);
        resolve(false);
        return;
      }
      Promise.resolve(p).then(function (v) {
        document.removeEventListener('click', onCap, true);
        resolve(v === true || pickedYes);
      }, function () {
        document.removeEventListener('click', onCap, true);
        resolve(false);
      });
    });
  }

  /* =======================================================
     页签解锁
     ======================================================= */
  function tabsData() {
    try { if (bal() && bal().tabs) return bal().tabs; } catch (e) {}
    return [];
  }
  function tabUnlocked(id) {
    var t = null;
    tabsData().forEach(function (x) { if (x.id === id) t = x; });
    if (!t) return false;
    var beta = Number(run().beta) || 0;
    if (beta >= (Number(t.beta) || 0)) return true;
    var ut = (save().unlock && save().unlock.tabs) || [];
    if (ut.indexOf(id) >= 0) return true;
    try {
      if (DY.Economy && DY.Economy.tabUnlocked) return !!DY.Economy.tabUnlocked(id);
    } catch (e) {}
    return false;
  }

  /* =======================================================
     渲染：头部
     ======================================================= */
  function walletHTML() {
    var r = res();
    return '' +
      '<span class="sys-wallet-chip coin">' + icon('coin') + '雪币<b>' + num(r.coin) + '</b></span>' +
      '<span class="sys-wallet-chip energy">' + icon('energy') + '能量<b>' + num(r.energy) + '</b></span>' +
      '<span class="sys-wallet-chip rare">' + icon('rare') + '稀有<b>' + num(r.rare) + '</b></span>';
  }
  function renderWallet() {
    if (S.wallet) S.wallet.innerHTML = walletHTML();
  }

  function shellHTML() {
    var tabsHtml = tabsData().map(function (t) {
      var on = S.tab === t.id;
      var lock = !tabUnlocked(t.id);
      var need = lock ? ('β ' + t.beta + ' 解锁') : (t.desc || '');
      return '<button class="tab sys-tab' + (on ? ' on' : '') + (lock ? ' locked' : '') + '"' +
        ' data-act="tab" data-tab="' + esc(t.id) + '" data-locked="' + (lock ? '1' : '0') + '"' +
        ' title="' + esc(need) + '">' +
        '<span class="sys-tab-ico">' + esc(t.icon || '') + '</span>' + esc(t.name) +
        (lock ? '<span class="sys-tab-beta">β' + t.beta + '</span>' : '') +
        '</button>';
    }).join('');

    var rm = !!settings().reducedMotion;

    return '' +
      '<div class="panel-head sys-head">' +
      '  <div class="sys-head-title">' +
      '    <h2 class="panel-title sys-title">暖冬系统</h2>' +
      '    <div class="panel-sub sys-sub">Winter System · <span class="mono">' + esc(DY.VERSION || 'v0.0.1 - snapshot 1') + '</span><span class="sys-sub-sep">/</span>员工 07</div>' +
      '  </div>' +
      '  <div class="sys-head-right">' +
      '    <div class="sys-wallet" data-wallet></div>' +
      '    <button class="btn ghost sm sys-close" data-act="close">关闭</button>' +
      '  </div>' +
      '</div>' +
      '<div class="tabs sys-tabs" data-tabs>' + tabsHtml + '</div>' +
      '<div class="panel-body sys-body" data-body></div>' +
      '<div class="sys-foot">' +
      '  <span class="sys-foot-hint">ESC 关闭 · 点击页签切换 · 面板打开时暂停世界</span>' +
      '  <span class="mono sys-foot-ver">' + esc(DY.VERSION || 'v0.0.1 - snapshot 1') + '</span>' +
      '</div>' +
      '<div class="sys-reduced-mark' + (rm ? ' on' : '') + '" aria-hidden="true"></div>';
  }

  /* =======================================================
     渲染：任务
     ======================================================= */
  function rewardChips(reward) {
    reward = reward || {};
    var out = REWARD_META.map(function (m) {
      var v = reward[m[0]];
      if (!v) return '';
      return '<span class="sys-reward sys-reward-' + m[0] + '">' + m[1] + ' +' + num(v) + '</span>';
    }).join('');
    return out || '<span class="sys-reward muted">无奖励</span>';
  }

  function taskStatus(t) {
    try {
      if (DY.Economy && DY.Economy.taskState) return DY.Economy.taskState(t.id);
    } catch (e) {}
    var r = run();
    var key = t.id + (t.type === 'daily' ? '_d' + (r.day || 1) : '');
    if (r.claimed && r.claimed[key]) return 'claimed';
    try { return t.cond(r) ? 'done' : 'active'; } catch (e) { return 'active'; }
  }

  var PROGRESS_FN = {
    m_open: function (r) { return '序章 ' + (r.prologue || 0) + ' / 4'; },
    m_first_guest: function (r) { return '遇见老岳：' + (flags().met_laoyue ? '是' : '否'); },
    m_beta5: function (r) { return 'β ' + Math.round(Number(r.beta) || 0) + ' / 5'; },
    m_hunt: function (r) {
      var meat = ((r.meat || []).length) + (Number(flags().meatHunted) || 0);
      return '狩猎 ' + ((r.stats && r.stats.hunts) || 0) + ' / 1 · 肉 ' + meat + ' / 2';
    },
    m_detect: function (r) { return '检测肉 ' + ((r.stats && r.stats.tested) || 0) + ' / 1'; },
    m_serve: function (r) { return '客人满意 ' + ((r.stats && r.stats.served) || 0) + ' / 3'; },
    m_raid15: function (r) { return '守住夜袭：' + (flags().raid_survived ? '是' : '否'); },
    m_truth: function (r) { return '真相旗标 ' + ((r.truth || []).length) + ' / 2'; },
    d_serve3: function (r) { return '今日满意 ' + (((r._dayStats || {}).served) || 0) + ' / 3'; },
    d_test1: function (r) { return '今日检测 ' + (((r._dayStats || {}).tested) || 0) + ' / 1'; },
    d_no_poison: function (r) { return '今日卖出毒肉 ' + (((r._dayStats || {}).poisonsSold) || 0) + ' / 0'; },
    h_zhoupo: function () { return '周婆的干净热汤：' + (flags().zhoupo_clean ? '是' : '否'); },
    h_xiaoman: function () { return '小满的画：' + (flags().xiaoman_drawing ? '是' : '否'); },
    h_furnace_night: function () { return '连续燃烧 ' + (Number(flags().furnaceNights) || 0) + ' / 3 夜'; }
  };

  function taskCard(t) {
    if (t.id === 'urgent_fuel' || t.urgent) {
      return '' +
        '<div class="sys-task urgent">' +
        '  <div class="sys-task-main">' +
        '    <div class="sys-task-name">增加柴火<span class="sys-chapter">系统任务</span></div>' +
        '    <div class="sys-task-desc">' + esc(t.desc || '火炉快没柴了。') + '</div>' +
        '    <div class="sys-task-progress mono">' + esc(t.hint || '') + '</div>' +
        '  </div>' +
        '  <div class="sys-task-side">' +
        '    <button class="btn primary sm" data-act="buyfuel">增加柴火 +5</button>' +
        '  </div>' +
        '</div>';
    }
    var st = taskStatus(t);
    var prog = PROGRESS_FN[t.id] ? PROGRESS_FN[t.id](run()) : (t.hint || '条件未公开');
    var cls = '';
    var stateHtml = '<span class="sys-task-state">' + (st === 'done' ? '即将结算' : '进行中') + '</span>';
    return '' +
      '<div class="sys-task' + cls + '">' +
      '  <div class="sys-task-main">' +
      '    <div class="sys-task-name">' + esc(t.name) + (t.chapter ? '<span class="sys-chapter">第 ' + t.chapter + ' 章</span>' : '') + '</div>' +
      '    <div class="sys-task-desc">' + esc(t.desc || '') + '</div>' +
      '    <div class="sys-task-progress mono">' + esc(prog) + '</div>' +
      '  </div>' +
      '  <div class="sys-task-side">' +
      '    <div class="sys-task-reward">' + rewardChips(t.reward) + '</div>' +
      taskStateHtml(stateHtml) +
      '  </div>' +
      '</div>';
  }
  function taskStateHtml(s) { return '<div class="sys-task-statewrap">' + s + '</div>'; }

  function taskGroup(title, sub, list) {
    if (!list || !list.length) return '';
    var done = list.filter(function (t) { return taskStatus(t) === 'done'; }).length;
    return '' +
      '<section class="sys-sec sys-task-group">' +
      '  <div class="sys-sec-head"><h3 class="sys-sec-title">' + esc(title) + '</h3>' +
      '    <span class="sys-sec-sub">' + esc(sub) + ' · 可领 ' + done + ' / ' + list.length + '</span></div>' +
      '  <div class="sys-task-list">' + list.map(taskCard).join('') + '</div>' +
      '</section>';
  }

  function renderTasks() {
    var T = (DY.Data.tasks) || {};
    var beta = Number(run().beta) || 0;
    var html = '';
    var list = [];
    try {
      if (DY.Economy && DY.Economy.tickTasks) DY.Economy.tickTasks(true);
      if (DY.Economy && DY.Economy.activeTasks) list = DY.Economy.activeTasks() || [];
    } catch (e) { list = []; }
    html += '<section class="sys-sec sys-task-group">' +
      '  <div class="sys-sec-head"><h3 class="sys-sec-title">当前任务</h3>' +
      '    <span class="sys-sec-sub">同时只挂 1~2 个 · 完成后自动结算并下发新任务</span></div>' +
      '  <div class="sys-task-list">' + (list.length ? list.map(taskCard).join('') : '<div class="sys-empty">系统暂时没有新任务。去烧火、接待客人，或等下一个天亮。</div>') + '</div>' +
      '</section>';
    html += '<div class="sys-task-note">任务的奖励会在完成时自动发放；你不需要回来点「领取」。系统不喜欢人停在原地。</div>';
    if (beta >= 15) {
      html += '' +
        '<section class="sys-final" data-final-card>' +
        '  <div class="sys-final-mark">最终任务</div>' +
        '  <div class="sys-final-main">' +
        '    <h3 class="sys-final-title">暖冬计划</h3>' +
        '    <p class="sys-final-desc">系统把它标成了一条主线任务：<b>启动暖冬计划</b>。火炉会烧到最亮，之后这间店、这些客人、以及你，都会被记进「暖冬」。</p>' +
        '    <div class="sys-final-warn">不可逆 · 本局立即结束</div>' +
        '  </div>' +
        '  <button class="btn danger sys-final-btn" data-act="plan">启动暖冬计划</button>' +
        '</section>';
    }
    return html;
  }

  /* =======================================================
     渲染：商店
     ======================================================= */
  function canPay(cost) {
    cost = cost || {};
    try {
      if (DY.Economy && DY.Economy.canPay) return !!DY.Economy.canPay(cost);
    } catch (e) {}
    var r = res();
    return ['coin', 'energy', 'rare', 'fuel', 'paper', 'medicine'].every(function (k) {
      return cost[k] == null || (Number(r[k]) || 0) >= cost[k];
    });
  }
  function costChips(cost) {
    cost = cost || {};
    var map = { coin: '雪币', energy: '能量', rare: '稀有', fuel: '柴火', paper: '试纸', medicine: '药剂' };
    return Object.keys(cost).filter(function (k) { return cost[k]; }).map(function (k) {
      return '<span class="sys-cost-item ' + k + '">' + (map[k] || k) + ' <b>' + num(cost[k]) + '</b></span>';
    }).join('');
  }
  function renderShop() {
    var list = (DY.Data.items && DY.Data.items.shop) || [];
    var cards = list.map(function (it) {
      var okPay = canPay(it.cost);
      return '' +
        '<article class="sys-shop-card' + (okPay ? '' : ' disabled') + '">' +
        '  <div class="sys-shop-top">' +
        '    <h4 class="sys-shop-name">' + esc(it.name) + '</h4>' +
        '    <span class="sys-shop-cost">' + costChips(it.cost) + '</span>' +
        '  </div>' +
        '  <p class="sys-shop-desc">' + esc(it.desc || '') + '</p>' +
        '  <div class="sys-shop-foot">' +
        '    <span class="sys-shop-effect">' + esc(effectText(it.effect)) + '</span>' +
        '    <button class="btn sm ' + (okPay ? 'primary' : 'ghost') + ' sys-buy" data-act="buy" data-id="' + esc(it.id) + '"' +
        (okPay ? '' : ' aria-disabled="true"') + '>购买</button>' +
        '  </div>' +
        '</article>';
    }).join('');
    return '' +
      '<section class="sys-sec">' +
      '  <div class="sys-sec-head"><h3 class="sys-sec-title">系统物资</h3>' +
      '    <span class="sys-sec-sub">' + esc((bal().meta && bal().meta.tabUnlockToast) || '用雪币与稀有物质换一口热气') + '</span></div>' +
      '  <div class="sys-shop-grid">' + (cards || '<div class="sys-empty">货架是空的。</div>') + '</div>' +
      '  <div class="sys-shop-extra">' +
      '    <button class="btn gold sm" data-act="open-gacha">雪币抽卡 · 暖冬补给池</button>' +
      '    <button class="btn ghost sm" data-act="open-recharge">模拟充值</button>' +
      '  </div>' +
      '</section>';
  }
  function effectText(effect) {
    if (!effect) return '';
    var map = {
      fuel: '柴火', paper: '试纸', medicine: '药剂', energy: '能量', rare: '稀有',
      decor: '装饰', logTruth: '日志残片', furniturePart: '家具零件'
    };
    return Object.keys(effect).map(function (k) {
      var v = effect[k];
      if (v === false || v == null || v === '') return '';
      if (map[k]) return map[k] + (typeof v === 'number' ? ' +' + v : '');
      return k + '：' + String(v);
    }).filter(Boolean).join(' · ');
  }

  /* =======================================================
     渲染：场景 / 火炉
     ======================================================= */
  function sceneInfo() {
    try {
      if (DY.Store && DY.Store.getSceneInfo) {
        var s = DY.Store.getSceneInfo();
        if (s && typeof s === 'object') return s;
      }
    } catch (e) {}
    return null;
  }
  function riskOf(info) {
    if (info && info.risk) return String(info.risk);
    var b = Number(run().beta) || 0;
    return b >= 50 ? '危险' : (b >= 25 ? '警戒' : '安全');
  }
  function riskClass(risk) {
    if (risk === '危险') return 'danger';
    if (risk === '警戒') return 'warn';
    return 'safe';
  }
  function cooldownText(info) {
    var cd = 0;
    if (info) {
      cd = info.cooldownLeft || info.cooldown ||
        (info.forest && (info.forest.cooldownLeft || info.forest.cooldown)) || 0;
    }
    cd = Number(cd) || 0;
    if (cd <= 0) return '无冷却';
    if (cd >= 3600) return Math.ceil(cd / 60) + ' 分钟';
    return Math.round(cd) + ' 秒';
  }
  function furnaceInfo() {
    try {
      if (DY.Economy && DY.Economy.furnaceInfo) {
        var i = DY.Economy.furnaceInfo();
        if (i && typeof i === 'object') return i;
      }
    } catch (e) {}
    var r = run(), f = r.furnace || { lv: 1 };
    var F = bal().furnace;
    return {
      level: f.lv || 1, lit: !!f.lit, temp: Math.round(Number(r.temp) || 0),
      costCoin: F.costCoin(f.lv || 1), costEnergy: F.costEnergy(f.lv || 1),
      dailyBeta: bal().beta.daily(f.lv || 1), route: f.route || null
    };
  }
  function renderScene() {
    var r = run();
    var beta = Number(r.beta) || 0;
    var info = sceneInfo() || {};
    var risk = riskOf(info);
    var locked = info.forestLocked != null ? !!info.forestLocked : beta < 5;
    var lockReason = info.forestLockReason || ('β 5 解锁森林');
    var raid = info.raid != null ? !!info.raid : beta >= 15;
    var chance = 0;
    try { chance = bal().diff.raidChance(beta); } catch (e) {}
    var riskPct = Math.round((Number(chance) || 0) * 100);
    var f = furnaceInfo();
    var maxLv = bal().furnace.maxLv;
    var nextBeta = Number(bal().beta.perFurnaceLevel) || 5;

    return '' +
      '<section class="sys-sec">' +
      '  <div class="sys-sec-head"><h3 class="sys-sec-title">场景</h3>' +
      '    <span class="sys-sec-sub">β ' + Math.round(beta) + ' · 第 ' + (r.day || 1) + ' 天 · ' +
      DY.Game.phaseLabel(r.phase || 'morning') + '</span></div>' +
      '  <div class="sys-scene-grid">' +
      '    <article class="sys-scene-card">' +
      '      <div class="sys-scene-head"><h4>小店</h4><span class="sys-risk safe">安全</span></div>' +
      '      <p class="sys-scene-desc">炉火、柜台、窗户。客人会自己推门进来。</p>' +
      '      <div class="sys-scene-meta"><span>寒尸预警</span><b class="ok">门是关着的</b></div>' +
      '      <div class="sys-scene-meta"><span>返回冷却</span><b>—</b></div>' +
      '      <div class="sys-scene-actions"><button class="btn primary sm" data-act="scene-store">回到小店</button></div>' +
      '    </article>' +
      '    <article class="sys-scene-card">' +
      '      <div class="sys-scene-head"><h4>森林</h4><span class="sys-risk ' + riskClass(risk) + '">' + esc(risk) + '</span></div>' +
      '      <p class="sys-scene-desc">雪下面有活的。带两块肉回来，别在夜里去。</p>' +
      '      <div class="sys-scene-meta"><span>寒尸预警</span><b class="' + (raid ? 'blood' : 'muted') + '">' +
      (raid ? '今夜可能夜袭' : 'β 15 后开始') + ' · ' + riskPct + '%</b></div>' +
      '      <div class="sys-scene-meta"><span>返回冷却</span><b>' + esc(cooldownText(info)) + '</b></div>' +
      '      <div class="sys-scene-actions">' +
      (locked
        ? '<button class="btn sm ghost" data-act="scene-locked" data-reason="' + esc(lockReason) + '">锁定 · ' + esc(lockReason) + '</button>'
        : '<button class="btn primary sm" data-act="scene-forest">前往森林</button>') +
      '      </div>' +
      '    </article>' +
      '  </div>' +
      '</section>' +
      '<section class="sys-sec">' +
      '  <div class="sys-sec-head"><h3 class="sys-sec-title">火炉状态</h3>' +
      '    <span class="sys-sec-sub">' + (f.lit ? '燃烧中' : '冷着') + '</span></div>' +
      '  <div class="sys-furnace">' +
      '    <div class="sys-furnace-stats">' +
      '      <div class="sys-stat"><span>等级</span><b>Lv.' + (f.level || 1) + ' / ' + maxLv + '</b></div>' +
      '      <div class="sys-stat"><span>温度</span><b>' + Math.round(Number(f.temp) || 0) + '°C</b></div>' +
      '      <div class="sys-stat"><span>柴火</span><b>' + num(res().fuel) + '</b></div>' +
      '      <div class="sys-stat"><span>下次 β</span><b>升级 +' + nextBeta + '</b></div>' +
      '      <div class="sys-stat"><span>β 转化</span><b>+' + (Number(f.dailyBeta) || 0).toFixed(1) + ' / 日</b></div>' +
      '    </div>' +
      '    <div class="sys-furnace-actions">' +
      '      <button class="btn ' + ((f.level || 1) >= maxLv ? 'ghost' : 'primary') + ' sm" data-act="furnace-up"' +
      (((f.level || 1) >= maxLv) ? ' aria-disabled="true"' : '') + '>' +
      ((f.level || 1) >= maxLv ? '已满级' : '升级火炉') + '</button>' +
      (DY.Economy && typeof DY.Economy.lightFurnace === 'function'
        ? '<button class="btn ghost sm" data-act="furnace-light">' + (f.lit ? '添柴' : '点火') + '</button>' : '') +
      '      <span class="sys-cost-line">升级消耗：' + num(f.costCoin) + ' 雪币 · ' + num(f.costEnergy) + ' 能量</span>' +
      '    </div>' +
      '  </div>' +
      '</section>';
  }

  /* =======================================================
     渲染：图鉴
     ======================================================= */
  function codexList(group) {
    if (group === 'guests') {
      return ((DY.Data.guests && DY.Data.guests.roster) || []).map(function (g) {
        return { id: g.id, name: g.name, sub: g.title, data: g, seen: !!((run().guests || {})[g.id]) };
      });
    }
    var c = (DY.Data.items && DY.Data.items.codex) || {};
    var list = c[group] || [];
    return list.map(function (it) {
      return { id: it.id, name: it.name, sub: (it.branch || it.tier ? ('T' + (it.tier || 1) + (it.branch ? ' · ' + it.branch : '')) : ''), data: it, seen: true };
    });
  }
  function renderCodex() {
    var group = S.codexGroup;
    var list = codexList(group);
    var chips = CODEX_GROUPS.map(function (g) {
      return '<button class="sys-chip' + (group === g.id ? ' on' : '') + '" data-act="codex-group" data-group="' + g.id + '">' +
        g.name + '<span class="sys-chip-n">' + codexList(g.id).length + '</span></button>';
    }).join('');
    var cards = list.map(function (item) {
      var locked = !item.seen;
      if (locked) {
        return '' +
          '<button class="sys-codex-item locked" data-act="codex-locked" data-id="' + esc(item.id) + '">' +
          '  <span class="sys-codex-thumb">？</span>' +
          '  <span class="sys-codex-name">？？？</span>' +
          '  <span class="sys-codex-sub">尚未相遇</span>' +
          '</button>';
      }
      var thumb = item.data && item.data.kit
        ? portraitHTML(item.data.kit, item.name, 'sm')
        : '<span class="sys-codex-glyph">' + esc(group === 'enemies' ? '尸' : group === 'affixes' ? '词' : group === 'events' ? '事' : '物') + '</span>';
      return '' +
        '<button class="sys-codex-item" data-act="codex" data-group="' + esc(group) + '" data-id="' + esc(item.id) + '">' +
        '  <span class="sys-codex-thumb">' + thumb + '</span>' +
        '  <span class="sys-codex-name">' + esc(item.name) + '</span>' +
        '  <span class="sys-codex-sub">' + esc(item.sub || '') + '</span>' +
        '</button>';
    }).join('');
    return '' +
      '<section class="sys-sec">' +
      '  <div class="sys-sec-head"><h3 class="sys-sec-title">图鉴</h3>' +
      '    <span class="sys-sec-sub">已记录 ' + list.filter(function (x) { return x.seen; }).length + ' / ' + list.length + '</span></div>' +
      '  <div class="sys-codex-tabs">' + chips + '</div>' +
      '  <div class="sys-codex-grid">' + (cards || '<div class="sys-empty">这一类还没有记录。</div>') + '</div>' +
      '</section>';
  }

  function findCodex(group, id) {
    if (group === 'guests') {
      var roster = (DY.Data.guests && DY.Data.guests.roster) || [];
      for (var i = 0; i < roster.length; i++) if (roster[i].id === id) return roster[i];
      return null;
    }
    var c = (DY.Data.items && DY.Data.items.codex) || {};
    var list = c[group] || [];
    for (var j = 0; j < list.length; j++) if (list[j].id === id) return list[j];
    return null;
  }

  function openCodexDetail(group, id) {
    var data = findCodex(group, id);
    if (!data) { toast('这条记录不存在。', 'blood'); return; }
    var panel = document.createElement('div');
    panel.className = 'panel sys-detail-panel';
    panel.style.width = 'min(92vw,430px)';
    var head = portraitHTML(data.kit, data.name, 'lg');
    var tags = [];
    if (data.title) tags.push(data.title);
    if (data.chapter) tags.push('第 ' + data.chapter + ' 章');
    if (data.betaMin != null) tags.push('β ' + data.betaMin);
    if (data.type) tags.push(data.type);
    if (data.weak) tags.push('弱点：' + data.weak);
    if (data.branch) tags.push(data.branch);
    var extra = '';
    if (data.counter) extra += '<div class="sys-detail-extra"><span>反制</span><p>' + esc(data.counter) + '</p></div>';
    if (data.truthFlag) extra += '<div class="sys-detail-extra"><span>真相旗标</span><p>' + esc(data.truthFlag) + '</p></div>';
    if (data.lines && data.lines.truth) extra += '<div class="sys-detail-extra"><span>记录</span><p>' + esc(data.lines.truth[0] || '') + '</p></div>';
    panel.innerHTML = '' +
      '<div class="panel-head sys-detail-head">' +
      '  <div class="sys-detail-id">' + head +
      '    <div><h2 class="panel-title sys-detail-title">' + esc(data.name) + '</h2>' +
      '    <div class="panel-sub">' + tags.map(esc).join(' · ') + '</div></div>' +
      '  </div>' +
      '  <button class="btn ghost sm" data-act="close-detail">关闭</button>' +
      '</div>' +
      '<div class="panel-body">' +
      '  <p class="sys-detail-desc">' + esc(data.desc || '') + '</p>' + extra +
      '</div>';
    panel.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-act]') : null;
      if (t && t.getAttribute('data-act') === 'close-detail') closeOverlay('sysCodexDetail');
    });
    ensureUI();
    if (!hasOverlay('sysCodexDetail')) DY.UI.openOverlay('sysCodexDetail', panel, {});
  }

  /* =======================================================
     渲染：实验室
     ======================================================= */
  function renderLab() {
    var R = (DY.Data.research) || {};
    var nodes = R.nodes || [];
    var branches = R.branches || [];
    var groups = branches.map(function (branch) {
      var list = nodes.filter(function (n) { return n.branch === branch; });
      return '' +
        '<section class="sys-lab-branch">' +
        '  <div class="sys-lab-branch-head"><h4>' + esc(branch) + '</h4><span class="tag lock">只读</span></div>' +
        '  <div class="sys-lab-nodes">' + list.map(function (n) {
          return '' +
            '<article class="sys-node locked">' +
            '  <div class="sys-node-head"><b>T' + (n.tier || 1) + ' · ' + esc(n.name) + '</b><span class="sys-node-cost">' + costChips(n.cost) + '</span></div>' +
            '  <p class="sys-node-desc">' + esc(n.desc) + '</p>' +
            '  <div class="sys-node-effect">' + esc(n.effect || '') + '</div>' +
            '  <div class="sys-node-req mono">前置：' + esc(reqText(n.req)) + '</div>' +
            '</article>';
        }).join('') + '</div>' +
        '</section>';
    }).join('');
    return '' +
      '<section class="sys-sec">' +
      '  <div class="sys-lab-banner">' +
      '    <span class="sys-lab-lock">锁</span>' +
      '    <div><b>研究树将在第 2 章开放</b><p>现在只能阅读节点：不会消耗能量，也不能研究。β 25 后系统会让你看见它。</p></div>' +
      '  </div>' +
      '  <div class="sys-lab-groups">' + (groups || '<div class="sys-empty">研究数据未加载。</div>') + '</div>' +
      '</section>';
  }
  function reqText(req) {
    if (!req) return '无';
    var map = { beta: 'β ≥', flag: '旗标', truth: '真相 ≥' };
    return Object.keys(req).map(function (k) {
      return (map[k] || k + ' ') + (k === 'flag' ? ' ' : '') + req[k];
    }).join(' · ');
  }

  /* =======================================================
     渲染：日志（部分解码）
     ======================================================= */
  function hashStr(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function garbled(target, ratio, seed) {
    ratio = Math.max(0, Math.min(1, Number(ratio) || 0));
    if (ratio <= 0) return GARBLE_BASE;
    var chars = String(target).split('');
    var order = chars.map(function (_, i) { return i; });
    order.sort(function (a, b) {
      return (hashStr('r' + (seed || '') + a) - hashStr('r' + (seed || '') + b)) || (a - b);
    });
    var reveal = Math.floor(chars.length * ratio);
    var rank = {};
    order.forEach(function (i, k) { rank[i] = k; });
    var out = chars.slice();
    for (var i = 0; i < out.length; i++) {
      if (rank[i] < reveal) continue;
      if (out[i] === ' ' || out[i] === '\n') continue;
      out[i] = GLITCH_CHARS[hashStr('g' + (seed || '') + i) % GLITCH_CHARS.length];
    }
    return out.join('');
  }
  function decodeRatio() {
    try {
      if (DY.Data.endings && DY.Data.endings.decodeProgress) {
        return Math.max(0, Math.min(1, Number(DY.Data.endings.decodeProgress(run())) || 0));
      }
    } catch (e) {}
    return Math.min(1, ((run().truth || []).length) / 8);
  }
  function renderLogs() {
    var r = run();
    var ratio = decodeRatio();
    var pct = Math.round(ratio * 100);
    var logs = (r.logs || []).slice(-20).reverse();
    var rows = logs.map(function (l) {
      var kind = l.kind || 'system';
      return '' +
        '<article class="sys-log-item">' +
        '  <div class="sys-log-meta mono">DAY ' + esc(l.day) + ' · β ' + esc(l.beta) + ' · ' + esc(kind) + '</div>' +
        '  <div class="sys-log-text">' + esc(garbled(l.text || '', ratio, 'log' + (l.day || 0))) + '</div>' +
        '</article>';
    }).join('');
    if (!rows) {
      rows = '<div class="sys-log-item"><div class="sys-log-meta mono">LOG · ENCRYPTED</div>' +
        '<div class="sys-log-text">' + esc(garbled(GARBLE_TARGET, ratio, 'empty')) + '</div></div>';
    }
    return '' +
      '<section class="sys-sec">' +
      '  <div class="sys-sec-head"><h3 class="sys-sec-title">加密日志残片</h3>' +
      '    <span class="sys-sec-sub">已解码 ' + pct + '%</span></div>' +
      '  <div class="sys-decode-bar"><i style="width:' + pct + '%"></i></div>' +
      '  <div class="sys-log-list">' + rows + '</div>' +
      '  <div class="sys-log-note">真相旗标越多，残片越像人话。实验室的「日志解密」也许能帮上忙。</div>' +
      '</section>';
  }

  /* =======================================================
     渲染：设置
     ======================================================= */
  function toggleBtn(key, on) {
    return '<button class="sys-switch' + (on ? ' on' : '') + '" data-act="toggle" data-key="' + key + '" role="switch" aria-checked="' + (on ? 'true' : 'false') + '"><i></i><span>' + (on ? '开' : '关') + '</span></button>';
  }
  function segmented(opts, cur, act) {
    return '<div class="sys-seg">' + opts.map(function (o) {
      var v = o.v != null ? o.v : o.id;
      var on = String(cur) === String(v);
      return '<button class="sys-seg-btn' + (on ? ' on' : '') + '" data-act="' + act + '" data-value="' + esc(v) + '">' + esc(o.label) + '</button>';
    }).join('') + '</div>';
  }
  function endingOptions() {
    try {
      if (DY.Economy && DY.Economy.endingOptions) {
        var list = DY.Economy.endingOptions();
        if (list && list.length) return list;
      }
    } catch (e) {}
    var choices = (DY.Data.endings && DY.Data.endings.choices) || [];
    return choices.map(function (c) {
      var st = { enabled: false, progress: '', reason: '' };
      try { st = DY.Data.endings.optionState(c.id, run()) || st; } catch (e) {}
      return {
        id: c.id, title: c.title, sub: c.sub, desc: c.desc, warn: c.warn,
        enabled: !!st.enabled, progress: st.progress || '', reason: st.reason || ''
      };
    });
  }
  function endingHTML() {
    var list = endingOptions();
    var order = ['close', 'disable', 'uninstall'];
    list.sort(function (a, b) { return order.indexOf(a.id) - order.indexOf(b.id); });
    var cards = list.map(function (o) {
      return '' +
        '<article class="sys-ending-card' + (o.enabled ? ' on' : ' off') + '" data-choice="' + esc(o.id) + '" data-enabled="' + (o.enabled ? '1' : '0') + '">' +
        '  <div class="sys-ending-top">' +
        '    <h4 class="sys-ending-name">' + esc(o.title) + '</h4>' +
        '    <span class="tag ' + (o.enabled ? 'blood' : 'lock') + '">' + (o.enabled ? '可以执行' : '条件不足') + '</span>' +
        '  </div>' +
        '  <div class="sys-ending-sub">' + esc(o.sub || '') + '</div>' +
        '  <p class="sys-ending-desc">' + esc(o.desc || '') + '</p>' +
        '  <div class="sys-ending-progress mono">' + esc(o.progress || '暂无进度') + '</div>' +
        (o.enabled ? '' : '<div class="sys-ending-reason">' + esc(o.reason || '条件不足。') + '</div>') +
        '  <div class="sys-ending-foot">' +
        '    <button class="btn sm ' + (o.enabled ? 'danger' : 'ghost') + '" data-act="ending" data-choice="' + esc(o.id) + '"' +
        (o.enabled ? '' : ' aria-disabled="true"') + '>' + (o.enabled ? '执行' : '未解锁') + '</button>' +
        '  </div>' +
        '</article>';
    }).join('');
    return '' +
      '<section class="sys-sec sys-endings">' +
      '  <div class="sys-sec-head"><h3 class="sys-sec-title">系统选项</h3>' +
      '    <span class="sys-sec-sub sys-danger-text">不可逆 · 执行后本局立即结束</span></div>' +
      '  <div class="sys-ending-list">' + (cards || '<div class="sys-empty">结局数据未加载。</div>') + '</div>' +
      '</section>';
  }

  function renderSettings() {
    var st = settings();
    var ratio = decodeRatio();
    var pct = Math.round(ratio * 100);
    var garble = garbled(GARBLE_TARGET, ratio, 'about');
    return '' +
      '<section class="sys-sec">' +
      '  <div class="sys-sec-head"><h3 class="sys-sec-title">常规设置</h3><span class="sys-sec-sub">即时生效</span></div>' +
      '  <div class="sys-set-list">' +
      '    <div class="sys-set-row"><div class="sys-set-label"><b>音效</b><span>合成音，无外部资源</span></div>' + toggleBtn('sfx', st.sfx !== false) + '</div>' +
      '    <div class="sys-set-row"><div class="sys-set-label"><b>画质</b><span>自动会按设备降级</span></div>' + segmented(QUALITY_OPTS, st.quality || 'auto', 'quality') + '</div>' +
      '    <div class="sys-set-row"><div class="sys-set-label"><b>自动索敌</b><span>攻击时优先转向最近敌人；关闭后按鼠标方向</span></div>' + toggleBtn('autoAim', st.autoAim !== false) + '</div>' +
      '    <div class="sys-set-row"><div class="sys-set-label"><b>屏幕震动</b><span>战斗与暴起时的抖动</span></div>' + toggleBtn('shake', st.shake !== false) + '</div>' +
      '    <div class="sys-set-row"><div class="sys-set-label"><b>减少动态</b><span>关闭闪烁、扫描线与环境动画</span></div>' + toggleBtn('reducedMotion', !!st.reducedMotion) + '</div>' +
      '    <div class="sys-set-row"><div class="sys-set-label"><b>字号</b><span>系统面板内即时预览</span></div>' + segmented(TEXT_OPTS, Number(st.textScale) || 1, 'textsize') + '</div>' +
      '  </div>' +
      '</section>' +
      '<section class="sys-sec">' +
      '  <div class="sys-sec-head"><h3 class="sys-sec-title">存档</h3><span class="sys-sec-sub">本地 localStorage</span></div>' +
      '  <div class="sys-save-row">' +
      '    <div><b>清空存档</b><p>删除进度、订单与抽卡记录，回到第 1 天。此操作无法撤销。</p></div>' +
      '    <button class="btn danger sm" data-act="reset-save">清空存档</button>' +
      '  </div>' +
      '</section>' +
      '<section class="sys-sec">' +
      '  <div class="sys-sec-head"><h3 class="sys-sec-title">操作说明</h3></div>' +
      '  <div class="sys-keys">' +
      '    <div><kbd>点击</kbd> 推进对话 / 补全文字</div>' +
      '    <div><kbd>空格</kbd> 对话推进</div>' +
      '    <div><kbd>ESC</kbd> 关闭最上层面板</div>' +
      '    <div><kbd>M</kbd> 打开系统 · <kbd>P</kbd> 模拟充值</div>' +
      '    <div><kbd>WASD</kbd> 店内移动 · <kbd>F</kbd> 交互</div>' +
      '  </div>' +
      '</section>' +
      '<section class="sys-sec">' +
      '  <div class="sys-sec-head"><h3 class="sys-sec-title">关于系统</h3>' +
      '    <span class="sys-sec-sub">员工手册残页 · 已解码 ' + pct + '%</span></div>' +
      '  <div class="sys-garble' + (st.reducedMotion ? ' static' : '') + '" data-garble>' +
      '    <span class="sys-garble-text">' + esc(garble) + '</span>' +
      '    <span class="sys-garble-scan" aria-hidden="true"></span>' +
      '  </div>' +
      '  <div class="sys-decode-bar"><i style="width:' + pct + '%"></i></div>' +
      '  <div class="sys-about-note">基础乱码：<span class="mono">￥！#￥！@#</span> · 真相旗标越多，解码越多。乱码层不拦截点击。</div>' +
      '  <div class="sys-about-meta mono">' + esc(DY.TITLE || '冬夜 · 造神计划') + ' · ' + esc(DY.VERSION || 'v0.0.1 - snapshot 1') + '</div>' +
      '</section>' +
      endingHTML();
  }

  /* =======================================================
     渲染调度
     ======================================================= */
  function renderTabs() {
    if (!S.panel) return;
    var tabs = S.panel.querySelectorAll('.sys-tab');
    Array.prototype.forEach.call(tabs, function (el) {
      var id = el.getAttribute('data-tab');
      el.classList.toggle('on', id === S.tab);
    });
  }
  function render() {
    if (!S.panel || !S.body) return;
    renderWallet();
    renderTabs();
    var st = settings();
    S.panel.classList.toggle('sys-reduced', !!st.reducedMotion);
    S.panel.style.setProperty('--sys-fs', String(Number(st.textScale) || 1));
    try {
      switch (S.tab) {
        case 'shop': S.body.innerHTML = renderShop(); break;
        case 'scene': S.body.innerHTML = renderScene(); break;
        case 'codex': S.body.innerHTML = renderCodex(); break;
        case 'lab': S.body.innerHTML = renderLab(); break;
        case 'logs': S.body.innerHTML = renderLogs(); break;
        case 'settings': S.body.innerHTML = renderSettings(); break;
        default: S.body.innerHTML = renderTasks(); break;
      }
    } catch (e) {
      console.error('[System] render', e);
      S.body.innerHTML = '<div class="sys-empty">这一页加载失败了。系统说：' + esc(String(e && e.message || e)) + '</div>';
    }
  }

  /* =======================================================
     动作
     ======================================================= */
  function selectTab(id) {
    var list = tabsData();
    var tab = null;
    list.forEach(function (t) { if (t.id === id) tab = t; });
    if (!tab) return;
    if (!tabUnlocked(id)) {
      sfx('deny');
      toast('「' + tab.name + '」未解锁：需要 β ' + tab.beta + '（当前 β ' + Math.round(Number(run().beta) || 0) + '）', 'blood', 2600);
      return;
    }
    S.tab = id;
    render();
    sfx('ui');
  }

  function doClaim(id) {
    var fn = DY.Economy && DY.Economy.claimTask;
    if (!fn) { toast('任务接口未接入。', 'blood'); return; }
    var r;
    try { r = fn.call(DY.Economy, id); } catch (e) { toast('领取失败。', 'blood'); return; }
    if (r && r.ok) { toast(r.msg || '已领取', 'gold'); sfx('coin'); }
    else { toast((r && r.msg) || '领取失败。', 'blood'); sfx('deny'); }
    render();
  }

  function doBuy(id) {
    var fn = DY.Economy && (DY.Economy.shopBuy || DY.Economy.buyShopItem);
    if (!fn) { toast('商店接口未接入。', 'blood'); return; }
    var r;
    try { r = fn.call(DY.Economy, id); } catch (e) { toast('购买失败。', 'blood'); return; }
    if (r && r.ok) { toast(r.msg || '已购买', 'gold'); sfx('buy'); }
    else { toast((r && r.msg) || '买不了。', 'blood'); sfx('deny'); }
    render();
  }

  function closePanel() {
    if (hasOverlay('sysCodexDetail')) closeOverlay('sysCodexDetail');
    if (hasOverlay('system')) closeOverlay('system');
  }

  function doSceneStore() {
    closePanel();
    setTimeout(function () {
      try {
        if (!DY.Store) { toast('场景接口未接入。'); return; }
        if (DY.Store.enter) DY.Store.enter();
        else if (DY.Store.enterStore) DY.Store.enterStore();
      } catch (e) { toast('回到小店失败。', 'blood'); }
    }, 40);
  }
  function doSceneForest() {
    closePanel();
    setTimeout(function () {
      try {
        if (!DY.Store || !DY.Store.goForest) { toast('森林接口未接入。'); return; }
        if (DY.Game && DY.Game.state !== 'store' && DY.Store.enter) DY.Store.enter();
        setTimeout(function () {
          try { DY.Store.goForest(); } catch (e) { toast('森林入口出错。', 'blood'); }
        }, 60);
      } catch (e) { toast('森林入口出错。', 'blood'); }
    }, 40);
  }

  function doUpgrade() {
    var fn = DY.Economy && DY.Economy.upgradeFurnace;
    if (!fn) { toast('火炉接口未接入。', 'blood'); return; }
    var r;
    try { r = fn.call(DY.Economy); } catch (e) { toast('升级失败。', 'blood'); return; }
    toast((r && r.msg) || '升级失败。', r && r.ok ? 'gold' : 'blood');
    sfx(r && r.ok ? 'skill' : 'deny');
    render();
  }
  function doLight() {
    var fn = DY.Economy && DY.Economy.lightFurnace;
    if (typeof fn !== 'function') return;
    var r;
    try { r = fn.call(DY.Economy); } catch (e) { toast('点火失败。', 'blood'); return; }
    toast((r && r.msg) || '点火失败。', r && r.ok ? 'ember' : 'blood');
    sfx(r && r.ok ? 'fire' : 'deny');
    render();
  }

  function doPlan() {
    uiConfirm({
      title: '启动暖冬计划',
      sub: '最终任务 · 系统会记住你的选择',
      body: '按下之后，火炉会烧到最亮。整间店、所有客人、以及员工 07 的记忆，都会被记入「暖冬计划」。',
      warn: '不可逆：本局立即结束，无法返回小店，也无法撤销。',
      yesText: '启动暖冬计划',
      noText: '再想想',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      closePanel();
      try {
        if (DY.Economy && DY.Economy.chooseEnding) DY.Economy.chooseEnding('plan');
        else toast('结局接口未接入。', 'blood');
      } catch (e) { toast('结局执行失败。', 'blood'); }
    });
  }

  function doEnding(choice) {
    var opt = null;
    endingOptions().forEach(function (o) { if (o.id === choice) opt = o; });
    if (!opt) { toast('未知的系统选项。', 'blood'); return; }
    if (!opt.enabled) {
      sfx('deny');
      toast(opt.reason || '条件不足，无法执行。', 'blood', 3000);
      return;
    }
    uiConfirm({
      title: opt.title,
      sub: opt.sub || '',
      body: (opt.desc || '') + '<div class="sys-warn-inline">' + (opt.warn || '') + '</div>',
      warn: '不可逆：执行后本局立即结束，无法恢复。',
      yesText: '确认' + opt.title,
      noText: '取消',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      closePanel();
      try {
        if (DY.Economy && DY.Economy.chooseEnding) DY.Economy.chooseEnding(choice);
        else toast('结局接口未接入。', 'blood');
      } catch (e) { toast('结局执行失败。', 'blood'); }
    });
  }

  function doResetSave() {
    uiConfirm({
      title: '清空存档',
      sub: '进度、订单、抽卡记录都会消失',
      body: '这会把这间小店退回第 1 天：资源、β、客人、任务、抽卡保底与充值订单全部清除。',
      warn: '不可逆。确认清空后无法找回当前进度。',
      yesText: '清空存档',
      noText: '保留进度',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      try {
        if (!DY.Save || !DY.Save.reset) { toast('存档接口未接入。', 'blood'); return; }
        DY.Save.reset();
        try { if (DY.Settings) DY.Settings.load(); } catch (e) {}
        try { if (DY.Economy && DY.Economy.unlockTabs) DY.Economy.unlockTabs(); } catch (e) {}
        try { if (DY.Economy && DY.Economy.refreshTasks) DY.Economy.refreshTasks(); } catch (e) {}
        S.tab = 'tasks';
        S.codexGroup = 'guests';
        toast('存档已清空。系统重新开始了第 1 天。', 'gold', 3000);
        sfx('deny');
        render();
      } catch (e) {
        toast('清空存档失败。', 'blood');
      }
    });
  }

  function onAction(act, el) {
    switch (act) {
      case 'close': closePanel(); break;
      case 'tab': selectTab(el.getAttribute('data-tab')); break;
      case 'claim': doClaim(el.getAttribute('data-id')); break;
      case 'buy': doBuy(el.getAttribute('data-id')); break;
      case 'open-gacha':
        if (DY.Gacha && DY.Gacha.open) DY.Gacha.open();
        else toast('抽卡接口未接入。');
        break;
      case 'open-recharge':
        if (DY.Recharge && DY.Recharge.open) DY.Recharge.open();
        else toast('充值接口未接入。');
        break;
      case 'scene-store': doSceneStore(); break;
      case 'scene-forest': doSceneForest(); break;
      case 'scene-locked': sfx('deny'); toast(el.getAttribute('data-reason') || '森林还没解锁。', 'blood'); break;
      case 'furnace-up': doUpgrade(); break;
      case 'furnace-light': doLight(); break;
      case 'codex-group': S.codexGroup = el.getAttribute('data-group') || 'guests'; render(); sfx('page'); break;
      case 'codex': openCodexDetail(el.getAttribute('data-group'), el.getAttribute('data-id')); break;
      case 'codex-locked': sfx('deny'); toast('尚未相遇。等雪小一点。'); break;
      case 'buyfuel':
        var fr = DY.Economy && DY.Economy.buyFuel ? DY.Economy.buyFuel(5, 30) : { ok: false, msg: '柴火接口未接入。' };
        toast(fr.msg, fr.ok ? 'ember' : 'blood');
        if (fr.ok) render();
        break;
      case 'plan': doPlan(); break;
      case 'ending': doEnding(el.getAttribute('data-choice')); break;
      case 'reset-save': doResetSave(); break;
      case 'toggle': {
        var key = el.getAttribute('data-key');
        var cur = settings();
        var v = !cur[key];
        setSetting(key, v);
        if (key === 'reducedMotion' && v) setSetting('quality', 'low');
        sfx('ui');
        render();
        break;
      }
      case 'quality': setSetting('quality', el.getAttribute('data-value')); sfx('ui'); render(); break;
      case 'textsize': setSetting('textScale', Number(el.getAttribute('data-value')) || 1); sfx('ui'); render(); break;
    }
  }

  /* =======================================================
     打开 / 关闭
     ======================================================= */
  function bindBus() {
    if (S._busBound || !DY.Bus) return;
    S._busBound = true;
    DY.Bus.on('overlay:close', function () {
      if (S.panel && hasOverlay('system')) render();
    });
    DY.Bus.on('resource:change', function () {
      if (S.panel && hasOverlay('system')) renderWallet();
    });
    DY.Bus.on('save:reset', function () {
      if (S.panel && hasOverlay('system')) render();
    });
  }

  function open(tab) {
    ensureUI();
    if (hasOverlay('system')) {
      if (tab) selectTab(tab);
      return;
    }
    S.panel = document.createElement('div');
    S.panel.className = 'panel sys-panel';
    S.panel.style.width = 'min(96vw,1080px)';
    S.panel.style.maxHeight = 'min(92vh,900px)';
    S.panel.innerHTML = shellHTML();
    S.body = S.panel.querySelector('[data-body]');
    S.tabBar = S.panel.querySelector('[data-tabs]');
    S.wallet = S.panel.querySelector('[data-wallet]');

    S.panel.addEventListener('click', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
      if (!el || !S.panel || !S.panel.contains(el)) return;
      onAction(el.getAttribute('data-act'), el);
    });

    if (tab && tabUnlocked(tab)) S.tab = tab;
    else if (S.tab && !tabUnlocked(S.tab)) S.tab = 'tasks';

    S.wrap = DY.UI.openOverlay('system', S.panel, {
      onClose: function () {
        S.panel = null;
        S.wrap = null;
        S.body = null;
        S.wallet = null;
        S.tabBar = null;
      }
    });
    bindBus();
    render();
  }

  function close() {
    closePanel();
  }
  function refresh() {
    if (S.panel && hasOverlay('system')) render();
  }
  function isOpen() { return hasOverlay('system'); }

  DY.System = {
    open: open,
    close: close,
    refresh: refresh,
    isOpen: isOpen
  };
})();
