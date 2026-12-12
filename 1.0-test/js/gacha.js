/* =========================================================
   冬夜 · 造神计划 — 雪币抽卡
   暖冬补给池 / 单抽 / 十连 / 十连稀有保底 / 60 抽传说软保底
   奖池与概率全部来自 DY.Data
   ========================================================= */
(function () {
  'use strict';
  window.DY = window.DY || {};
  var DY = window.DY;

  var G = { panel: null, body: null, busy: false };
  var _busBound = false;
  var RARITY_LABEL = { common: '普通', rare: '稀有', epic: '史诗', legend: '传说', anomaly: '异常' };

  /* ---------------- 微工具 ---------------- */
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
  function gachaCfg() {
    try { return bal().gacha || {}; } catch (e) { return {}; }
  }
  function pool() {
    try { return (DY.Data.items && DY.Data.items.gachaPool) || []; } catch (e) { return []; }
  }
  function run() {
    try {
      if (DY.Economy && DY.Economy.getRun) return DY.Economy.getRun();
      return DY.Save.get().run;
    } catch (e) { return (DY.Save.get().run || {}); }
  }
  function res() { return run().resources || {}; }
  function settings() {
    try {
      if (DY.Settings && DY.Settings.get) return DY.Settings.get();
    } catch (e) {}
    return { reducedMotion: false };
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
        if (typeof svg === 'string' && svg) return '<span class="gacha-ico">' + svg + '</span>';
      }
    } catch (e) {}
    return '';
  }
  function gachaSave() {
    try {
      var s = DY.Save.get();
      s.gacha = s.gacha || { pity: 0, legendaryPity: 0, total: 0, history: [] };
      if (s.gacha.legendaryPity == null) s.gacha.legendaryPity = 0;
      if (s.gacha.total == null) s.gacha.total = 0;
      return s.gacha;
    } catch (e) { return { pity: 0, legendaryPity: 0, total: 0, history: [] }; }
  }
  function persist() {
    try { if (DY.Save && DY.Save.save) DY.Save.save(); } catch (e) {}
  }
  function pityMax() { return Number(gachaCfg().legendaryPity) || 60; }
  function singleCost() { return Number(gachaCfg().single) || 100; }
  function tenCost() { return Number(gachaCfg().ten) || 900; }
  function coin() { return Number(res().coin) || 0; }

  function canPay(cost) {
    try {
      if (DY.Economy && DY.Economy.canPay) return !!DY.Economy.canPay({ coin: cost });
    } catch (e) {}
    return coin() >= cost;
  }
  function spendCoin(cost) {
    try {
      if (DY.Economy && DY.Economy.spend) return !!DY.Economy.spend({ coin: cost });
    } catch (e) {}
    if (coin() < cost) return false;
    try {
      DY.Save.patch(function (s) { s.run.resources.coin = (Number(s.run.resources.coin) || 0) - cost; });
      return true;
    } catch (e) { return false; }
  }

  /* ---------------- 概率与抽取 ---------------- */
  function rates() { return gachaCfg().rates || []; }
  function ratesMap() {
    var m = {};
    rates().forEach(function (r) { m[r.key] = r; });
    return m;
  }
  function weightedAll() {
    var list = rates(), total = 0, i;
    for (i = 0; i < list.length; i++) total += Number(list[i].p) || 0;
    var r = Math.random() * (total || 1), acc = 0;
    for (i = 0; i < list.length; i++) {
      acc += Number(list[i].p) || 0;
      if (r <= acc) return list[i].key;
    }
    return list.length ? list[list.length - 1].key : 'common';
  }
  function weightedMinRare() {
    var list = rates().filter(function (r) { return r.key === 'rare' || r.key === 'epic' || r.key === 'legend'; });
    if (!list.length) return 'rare';
    var total = 0, i;
    for (i = 0; i < list.length; i++) total += Number(list[i].p) || 0;
    var r = Math.random() * (total || 1), acc = 0;
    for (i = 0; i < list.length; i++) {
      acc += Number(list[i].p) || 0;
      if (r <= acc) return list[i].key;
    }
    return 'rare';
  }
  function isRarePlus(rarity) {
    return rarity === 'rare' || rarity === 'epic' || rarity === 'legend' || rarity === 'anomaly';
  }
  function pickItem(rarity) {
    var list = pool().filter(function (it) { return it.rarity === rarity; });
    if (!list.length) list = pool();
    if (!list.length) return null;
    return list[Math.floor(Math.random() * list.length)];
  }
  function rollOne(g, forceMinRare) {
    if ((Number(g.legendaryPity) || 0) >= pityMax()) return 'legend';
    if (forceMinRare) return weightedMinRare();
    return weightedAll();
  }

  /* ---------------- 发奖 ---------------- */
  function grant(item) {
    if (!item) return { ok: false, text: '空奖池', duplicate: false, pending: true };
    try {
      if (DY.Economy && DY.Economy.grantGacha) {
        var r = DY.Economy.grantGacha(item);
        if (r && typeof r === 'object') {
          return { ok: !!r.ok, text: r.text || item.name, duplicate: !!r.duplicate, pending: false };
        }
      }
    } catch (e) {}
    return { ok: false, text: '发奖接口未接入，已记录：' + item.name, duplicate: false, pending: true };
  }

  function rarityMeta(key) {
    var m = ratesMap()[key];
    return m || { key: key, name: RARITY_LABEL[key] || key, color: '#8b98a6' };
  }

  /* ---------------- 面板 ---------------- */
  function walletHTML() {
    var r = res();
    return '' +
      '<span class="gacha-wallet-chip coin">' + icon('coin') + '雪币<b>' + num(r.coin) + '</b></span>' +
      '<span class="gacha-wallet-chip energy">' + icon('energy') + '能量<b>' + num(r.energy) + '</b></span>' +
      '<span class="gacha-wallet-chip rare">' + icon('rare') + '稀有<b>' + num(r.rare) + '</b></span>';
  }
  function renderWallet() {
    if (!G.panel) return;
    var w = G.panel.querySelector('[data-wallet]');
    if (w) w.innerHTML = walletHTML();
  }
  function pityHTML() {
    var g = gachaSave();
    var max = pityMax();
    var p = Math.min(max, Number(g.legendaryPity) || 0);
    var pct = Math.max(0, Math.min(100, (p / max) * 100));
    var left = Math.max(0, max - p);
    return '' +
      '<div class="gacha-pity">' +
      '  <div class="gacha-pity-head"><span>传说保底</span><b class="mono">' + p + ' / ' + max + '</b></div>' +
      '  <div class="gacha-pity-bar"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
      '  <div class="gacha-pity-note">' +
      '    <span>' + (left > 0 ? '再抽 ' + left + ' 次必出传说' : '下一抽必出传说') + '</span>' +
      '    <span>十连保底：前 9 抽无稀有，第 10 抽必出稀有及以上</span>' +
      '  </div>' +
      '</div>';
  }
  function poolStats() {
    var out = [];
    var counts = {};
    pool().forEach(function (it) { counts[it.rarity] = (counts[it.rarity] || 0) + 1; });
    ['common', 'rare', 'epic', 'legend', 'anomaly'].forEach(function (k) {
      if (counts[k]) out.push('<span class="gacha-pool-chip r-' + k + '">' + (rarityMeta(k).name) + ' ×' + counts[k] + '</span>');
    });
    return out.join('');
  }
  function renderBody() {
    if (!G.body) return;
    renderWallet();
    var g = gachaSave();
    var single = singleCost(), ten = tenCost();
    var okSingle = coin() >= single, okTen = coin() >= ten;
    G.body.innerHTML = '' +
      '<div class="gacha-top">' +
      '  <div class="gacha-top-left">' + pityHTML() + '</div>' +
      '  <div class="gacha-top-right">' +
      '    <div class="gacha-total"><span>累计抽取</span><b class="mono">' + num(g.total) + '</b></div>' +
      '    <div class="gacha-btns">' +
      '      <button class="btn ' + (okSingle ? 'primary' : 'ghost') + ' gacha-draw-btn" data-act="draw" data-count="1"' +
      (okSingle ? '' : ' aria-disabled="true"') + '>' +
      '        <span class="gacha-btn-name">单抽</span><span class="gacha-btn-cost">雪币 ' + single + '</span></button>' +
      '      <button class="btn gold gacha-draw-btn" data-act="draw" data-count="10"' +
      (okTen ? '' : ' aria-disabled="true"') + '>' +
      '        <span class="gacha-btn-name">十连</span><span class="gacha-btn-cost">雪币 ' + ten + '</span></button>' +
      '    </div>' +
      '  </div>' +
      '</div>' +
      '<div class="gacha-rules">' +
      '  <button class="btn ghost sm" data-act="rates">概率公示</button>' +
      '  <button class="btn ghost sm" data-act="pool">奖池一览</button>' +
      '  <span class="gacha-pool-mini">' + poolStats() + '</span>' +
      '</div>' +
      '<div class="gacha-note">重复物品会按稀有度分解成雪币返还；异常物品会自己闪烁，点不点它都一样。</div>';
  }

  /* ---------------- 抽卡 ---------------- */
  function draw(count) {
    if (G.busy) return;
    count = count === 10 ? 10 : 1;
    var cost = count === 10 ? tenCost() : singleCost();
    if (!canPay(cost)) {
      sfx('deny');
      toast('雪币不足：需要 ' + cost + '，当前 ' + num(coin()) + '。', 'blood', 2600);
      return;
    }
    G.busy = true;
    if (!spendCoin(cost)) {
      G.busy = false;
      sfx('deny');
      toast('雪币不足。', 'blood');
      return;
    }
    var g = gachaSave();
    var rolls = [];
    var hadRare = false;
    var i;
    for (i = 0; i < count; i++) {
      var forceMin = (count === 10 && i === 9 && !hadRare);
      var rarity = rollOne(g, forceMin);
      if (rarity === 'legend') g.legendaryPity = 0;
      else g.legendaryPity = (Number(g.legendaryPity) || 0) + 1;
      if (isRarePlus(rarity)) hadRare = true;
      rolls.push({ rarity: rarity, item: pickItem(rarity) });
    }
    g.total = (Number(g.total) || 0) + count;
    g.pity = g.legendaryPity;
    var results = rolls.map(function (r) {
      var resv = grant(r.item);
      return {
        rarity: r.rarity,
        item: r.item || { name: '空奖池', type: '异常', desc: '奖池是空的。系统说这不是它的错。', rarity: r.rarity },
        text: resv.text,
        duplicate: resv.duplicate,
        pending: resv.pending
      };
    });
    persist();
    sfx('gacha');
    renderBody();
    showResults(results, count);
    G.busy = false;
  }

  /* ---------------- 结果层 ---------------- */
  function resultCard(r, i) {
    var meta = rarityMeta(r.rarity);
    var dupCoin = (gachaCfg().duplicateCoin || {})[r.rarity] || 8;
    var cls = 'gacha-card r-' + r.rarity + (r.rarity === 'anomaly' ? ' glitch' : '');
    return '' +
      '<article class="' + cls + '" style="animation-delay:' + (i * 70) + 'ms">' +
      '  <div class="gacha-card-top">' +
      '    <span class="gacha-rarity">' + esc(meta.name) + '</span>' +
      '    <span class="gacha-type">' + esc((r.item && r.item.type) || '') + '</span>' +
      '  </div>' +
      '  <h4 class="gacha-card-name">' + esc((r.item && r.item.name) || '未知物品') + '</h4>' +
      '  <p class="gacha-card-desc">' + esc((r.item && r.item.desc) || '') + '</p>' +
      '  <div class="gacha-card-foot">' +
      (r.duplicate
        ? '<span class="gacha-dup">重复 · 分解 +' + dupCoin + ' 雪币</span>'
        : '<span class="gacha-gain">' + esc(r.text || '已获得') + '</span>') +
      (r.pending ? '<span class="gacha-pending">待接入</span>' : '') +
      '  </div>' +
      '</article>';
  }

  function showResults(results, count) {
    ensureUI();
    var panel = document.createElement('div');
    panel.className = 'panel gacha-result-panel';
    panel.style.width = 'min(96vw,960px)';
    if (settings().reducedMotion) panel.classList.add('gacha-reduced');
    var legend = results.some(function (r) { return r.rarity === 'legend' || r.rarity === 'anomaly'; });
    var hasRare = results.some(function (r) { return isRarePlus(r.rarity); });
    panel.innerHTML = '' +
      '<div class="panel-head gacha-result-head">' +
      '  <div>' +
      '    <h2 class="panel-title gacha-result-title">' + (count === 10 ? '十连补给' : '单次补给') + '</h2>' +
      '    <div class="panel-sub">' + (count === 10 ? (hasRare ? '稀有+' + (legend ? ' · 传说气息' : '已出现') : '稀有+ 保底未触发') : '补给池回应了你') + '</div>' +
      '  </div>' +
      '  <span class="gacha-result-mark">暖冬补给池</span>' +
      '</div>' +
      '<div class="panel-body gacha-result-body">' +
      '  <div class="gacha-result-grid' + (count === 10 ? ' ten' : ' one') + '">' +
      results.map(resultCard).join('') +
      '  </div>' +
      '</div>' +
      '<div class="panel-foot gacha-result-foot">' +
      '  <button class="btn ghost" data-act="close-result">完成</button>' +
      '  <button class="btn primary" data-act="again" data-count="' + count + '">再来' + (count === 10 ? '十连' : '一次') + '（' + (count === 10 ? tenCost() : singleCost()) + ' 雪币）</button>' +
      '</div>';
    panel.addEventListener('click', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
      if (!el) return;
      var act = el.getAttribute('data-act');
      if (act === 'close-result') closeOverlay('gachaResult');
      else if (act === 'again') {
        var c = Number(el.getAttribute('data-count')) || 1;
        closeOverlay('gachaResult');
        setTimeout(function () { draw(c); }, 80);
      }
    });
    if (hasOverlay('gachaResult')) closeOverlay('gachaResult');
    DY.UI.openOverlay('gachaResult', panel, {
      onClose: function () { G.busy = false; }
    });
    if (legend) sfx('legendary');
  }

  /* ---------------- 概率公示 / 奖池 ---------------- */
  function openRates() {
    ensureUI();
    var rows = rates().map(function (r) {
      return '<div class="gacha-rate-row"><span class="gacha-rate-dot r-' + r.key + '"></span>' +
        '<span class="gacha-rate-name">' + esc(r.name || RARITY_LABEL[r.key] || r.key) + '</span>' +
        '<b class="mono">' + ((Number(r.p) || 0) * 100).toFixed(1).replace(/\.0$/, '') + '%</b></div>';
    }).join('');
    var dup = gachaCfg().duplicateCoin || {};
    var dupRows = ['common', 'rare', 'epic', 'legend', 'anomaly'].map(function (k) {
      return '<span class="gacha-dup-line">' + (rarityMeta(k).name) + ' +' + (dup[k] || 0) + '</span>';
    }).join('');
    var panel = document.createElement('div');
    panel.className = 'panel gacha-info-panel';
    panel.style.width = 'min(92vw,480px)';
    panel.innerHTML = '' +
      '<div class="panel-head"><div><h2 class="panel-title" style="font-size:20px">概率公示</h2>' +
      '<div class="panel-sub">暖冬补给池 · 单抽 / 十连同池同概率</div></div>' +
      '<button class="btn ghost sm" data-act="close-info">关闭</button></div>' +
      '<div class="panel-body">' +
      '  <div class="gacha-rate-table">' + rows + '</div>' +
      '  <div class="gacha-info-note">' +
      '    <p><b>十连保底：</b>十连的前 9 抽若没有稀有或更高，第 10 抽强制稀有或更高。</p>' +
      '    <p><b>传说软保底：</b>连续 ' + pityMax() + ' 抽未出传说时，下一抽强制传说；出传说后计数清零。</p>' +
      '    <p><b>重复分解：</b>已获得的物品再次抽到会分解为雪币：' + dupRows + '。</p>' +
      '    <p><b>说明：</b>所有概率均为本地随机，没有服务器，也没有真实支付。</p>' +
      '  </div>' +
      '</div>';
    panel.addEventListener('click', function (e) {
      var el = e.target.closest ? e.target.closest('[data-act]') : null;
      if (el && el.getAttribute('data-act') === 'close-info') closeOverlay('gachaRates');
    });
    if (hasOverlay('gachaRates')) closeOverlay('gachaRates');
    DY.UI.openOverlay('gachaRates', panel, {});
  }

  function openPool() {
    ensureUI();
    var groups = ['common', 'rare', 'epic', 'legend', 'anomaly'].map(function (k) {
      var list = pool().filter(function (it) { return it.rarity === k; });
      if (!list.length) return '';
      return '' +
        '<section class="gacha-pool-group r-' + k + '">' +
        '  <h4>' + rarityMeta(k).name + '</h4>' +
        '  <div class="gacha-pool-list">' + list.map(function (it) {
          return '<div class="gacha-pool-item"><b>' + esc(it.name) + '</b><span>' + esc(it.type || '') + '</span><p>' + esc(it.desc || '') + '</p></div>';
        }).join('') + '</div>' +
        '</section>';
    }).join('');
    var panel = document.createElement('div');
    panel.className = 'panel gacha-info-panel gacha-pool-panel';
    panel.style.width = 'min(94vw,720px)';
    panel.innerHTML = '' +
      '<div class="panel-head"><div><h2 class="panel-title" style="font-size:20px">奖池一览</h2>' +
      '<div class="panel-sub">共 ' + pool().length + ' 件 · 全部来自 DY.Data.items.gachaPool</div></div>' +
      '<button class="btn ghost sm" data-act="close-pool">关闭</button></div>' +
      '<div class="panel-body">' + (groups || '<div class="gacha-empty">奖池为空。</div>') + '</div>';
    panel.addEventListener('click', function (e) {
      var el = e.target.closest ? e.target.closest('[data-act]') : null;
      if (el && el.getAttribute('data-act') === 'close-pool') closeOverlay('gachaPool');
    });
    if (hasOverlay('gachaPool')) closeOverlay('gachaPool');
    DY.UI.openOverlay('gachaPool', panel, {});
  }

  /* ---------------- 打开 / 关闭 ---------------- */
  function bindBus() {
    if (_busBound || !DY.Bus) return;
    _busBound = true;
    DY.Bus.on('resource:change', function () {
      if (G.panel && hasOverlay('gacha')) renderWallet();
    });
    DY.Bus.on('overlay:close', function (id) {
      if (id === 'gachaResult' && G.panel && hasOverlay('gacha')) renderBody();
    });
  }

  function open() {
    ensureUI();
    if (hasOverlay('gacha')) return;
    G.panel = document.createElement('div');
    G.panel.className = 'panel gacha-panel';
    G.panel.style.width = 'min(96vw,900px)';
    G.panel.style.maxHeight = 'min(92vh,900px)';
    if (settings().reducedMotion) G.panel.classList.add('gacha-reduced');
    G.panel.innerHTML = '' +
      '<div class="panel-head gacha-head">' +
      '  <div><h2 class="panel-title gacha-title">暖冬补给池</h2>' +
      '    <div class="panel-sub">Winter Supply · 雪币抽取 / 重复分解 / 本地随机</div></div>' +
      '  <div class="gacha-head-right">' +
      '    <div class="gacha-wallet" data-wallet></div>' +
      '    <button class="btn ghost sm" data-act="close">关闭</button>' +
      '  </div>' +
      '</div>' +
      '<div class="panel-body gacha-body" data-body></div>';
    G.body = G.panel.querySelector('[data-body]');
    G.panel.addEventListener('click', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
      if (!el || !G.panel || !G.panel.contains(el)) return;
      var act = el.getAttribute('data-act');
      if (act === 'close') close();
      else if (act === 'draw') draw(Number(el.getAttribute('data-count')) || 1);
      else if (act === 'rates') openRates();
      else if (act === 'pool') openPool();
    });
    DY.UI.openOverlay('gacha', G.panel, {
      onClose: function () {
        G.panel = null;
        G.body = null;
        G.busy = false;
      }
    });
    bindBus();
    renderBody();
  }

  function close() {
    if (hasOverlay('gachaPool')) closeOverlay('gachaPool');
    if (hasOverlay('gachaRates')) closeOverlay('gachaRates');
    if (hasOverlay('gachaResult')) closeOverlay('gachaResult');
    if (hasOverlay('gacha')) closeOverlay('gacha');
  }
  function isOpen() { return hasOverlay('gacha'); }

  DY.Gacha = {
    open: open,
    close: close,
    isOpen: isOpen,
    _rollRarity: function (forceMinRare) { return rollOne(gachaSave(), !!forceMinRare); },
    _pityMax: pityMax
  };
})();
