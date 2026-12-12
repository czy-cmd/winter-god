/* =========================================================
   冬夜 · 造神计划 — P 键补给站
   四页：雪币 / 柴火 / 食物 / 抽卡
   模拟支付：二维码 SIMULATED_PAYMENT_ONLY，3 秒到账，只结算一次
   ========================================================= */
(function () {
  'use strict';
  window.DY = window.DY || {};
  var DY = window.DY;
  var U = DY.U;

  var state = { tab: 'coin', paying: false, to: null, done: false };

  var COIN_ITEMS = [
    { id: 'c6', name: '一小把柴', price: 6, coin: 50, tag: '入门' },
    { id: 'c30', name: '一捆好柴', price: 30, coin: 300, tag: '常用' },
    { id: 'c68', name: '整炉过冬', price: 68, coin: 800, tag: '划算' }
  ];
  var FUEL_ITEMS = [
    { id: 'f8', name: '一捆干柴', cost: 60, qty: 8, desc: '柴火 +8。火炉的日常口粮。' },
    { id: 'f24', name: '整垛柴火', cost: 160, qty: 24, desc: '柴火 +24。够烧两三天。' },
    { id: 'stone', name: '火炉强化石', cost: 120, desc: '下一次火炉升级费用 -20%。', effect: { discount: 0.2 } },
    { id: 'long', name: '耐烧柴火（3 天）', price: 6, desc: '燃烧 3 天，火炉 β 转化 +15%。', effect: { emberDays: 3, boost: 0.15 } },
    { id: 'core', name: '火炉核心碎片', price: 30, desc: '完美结局关键；关闭系统后炉心仍可运转。', effect: { coreShard: true } }
  ];
  var FOOD_ITEMS = [
    { id: 'meat', name: '应急口粮', cost: 80, desc: '兽肉 ×2，未检测，寒毒风险自理。', effect: { meat: 2 } },
    { id: 'paper', name: '检测试纸 ×5', cost: 40, desc: '把风险挡在下锅之前。', effect: { paper: 5 } },
    { id: 'med', name: '安神药剂', cost: 60, desc: '药剂 +1；暴起时能压住客人。', effect: { medicine: 1 } },
    { id: 'gift', name: '暖炉礼盒', cost: 90, desc: '送客人的小礼物：满意度 +4。', effect: { happiness: 4 } },
    { id: 'herb', name: '药剂师原料包', price: 12, desc: '药剂原料 ×2；血清研究前置。', effect: { medicine: 2, rare: 1 } }
  ];

  function run() { return DY.Save.run(); }
  function res() { return run().resources; }
  function save() { DY.Save.save(); }
  function toast(msg, type) { try { DY.UI.toast(msg, type || '', 2400); } catch (e) {} }
  function sfx(n) { try { DY.Audio.sfx(n); } catch (e) {} }
  function close() { try { DY.UI.closeOverlay('recharge'); } catch (e) {} }
  function isOpen() { try { return DY.UI.hasOverlay('recharge'); } catch (e) { return false; } }

  /* ---------------- 效果 ---------------- */
  function grant(e) {
    e = e || {};
    if (e.fuel) DY.Economy.addFuel(e.fuel);
    if (e.qty) DY.Economy.addFuel(e.qty);
    if (e.discount) run().flags.furnaceDiscount = e.discount;
    if (e.emberDays) {
      run().furnace.emberDays = (run().furnace.emberDays || 0) + e.emberDays;
      run().furnace.boost = (run().furnace.boost || 0) + (e.boost || 0);
    }
    if (e.coreShard) run().flags.coreShard = true;
    if (e.meat) DY.Economy.makeMeat(e.meat, 'shop');
    if (e.paper) DY.Economy.addPaper(e.paper);
    if (e.medicine) DY.Economy.addMedicine(e.medicine);
    if (e.rare) DY.Economy.addRare(e.rare);
    if (e.happiness) run().happiness = Math.min(100, run().happiness + e.happiness);
    save();
    DY.Bus.emit('resource:change', res());
  }

  /* ---------------- 购买（雪币直购） ---------------- */
  function buyWithCoin(item) {
    if (!DY.Economy.spend({ coin: item.cost })) { toast('雪币不够。', 'blood'); sfx('deny'); return; }
    grant(item.effect || { fuel: item.qty || 0 });
    save();
    toast('已购买：' + item.name, 'gold');
    sfx('buy');
    render();
  }

  /* ---------------- 伪二维码 ---------------- */
  function drawQR(canvas, seed) {
    if (!canvas) return;
    var n = 25, size = 250;
    canvas.width = size;
    canvas.height = size;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#efe6d2';
    ctx.fillRect(0, 0, size, size);
    var cell = size / n;
    var s = 0;
    for (var i = 0; i < seed.length; i++) s = (s * 131 + seed.charCodeAt(i)) >>> 0;
    function rnd() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }
    ctx.fillStyle = '#101820';
    for (var y = 0; y < n; y++) {
      for (var x = 0; x < n; x++) {
        if ((x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9)) continue;
        if (rnd() > 0.52) ctx.fillRect(x * cell, y * cell, cell, cell);
      }
    }
    function finder(cx, cy) {
      ctx.fillStyle = '#101820';
      ctx.fillRect(cx, cy, 7 * cell, 7 * cell);
      ctx.fillStyle = '#efe6d2';
      ctx.fillRect(cx + cell, cy + cell, 5 * cell, 5 * cell);
      ctx.fillStyle = '#101820';
      ctx.fillRect(cx + 2 * cell, cy + 2 * cell, 3 * cell, 3 * cell);
    }
    finder(0, 0);
    finder((n - 7) * cell, 0);
    finder(0, (n - 7) * cell);
  }

  /* ---------------- 支付演出 ---------------- */
  function startPay(order, onPaid) {
    if (state.paying) return;
    state.paying = true;
    state.done = false;
    var panel = U.el('div', 'panel sup-pay');
    panel.style.width = 'min(92vw,430px)';
    panel.innerHTML =
      '<div class="panel-head"><div><h2 class="panel-title" style="font-size:20px">扫码支付（模拟）</h2>' +
      '<div class="panel-sub">' + order.name + ' · ¥' + order.price + '</div></div></div>' +
      '<div class="panel-body sup-pay-body">' +
      '  <div class="sup-qr">' +
      '    <canvas data-qr></canvas>' +
      '    <div class="sup-scan"></div>' +
      '  </div>' +
      '  <div class="sup-payload mono">SIMULATED_PAYMENT_ONLY</div>' +
      '  <div class="sup-pay-status" data-status>等待支付确认… <b data-count>3</b></div>' +
      '  <div class="sup-pay-note">游戏内模拟支付演示，不会产生真实扣费；二维码仅作演出。</div>' +
      '</div>' +
      '<div class="panel-foot"><button class="btn ghost" data-cancel>取消</button>' +
      '<button class="btn primary" data-finish disabled>完成</button></div>';
    var canvas = panel.querySelector('[data-qr]');
    drawQR(canvas, 'SIMULATED_PAYMENT_ONLY:' + order.id + ':' + order.price);
    var statusEl = panel.querySelector('[data-status]');
    var countEl = panel.querySelector('[data-count]');
    var finishBtn = panel.querySelector('[data-finish]');
    var left = 3;
    var cleanup = function () {
      if (state.to) { clearTimeout(state.to); state.to = null; }
      state.paying = false;
    };
    var closePay = function () {
      cleanup();
      try { DY.UI.closeOverlay('supPay'); } catch (e) {}
    };
    panel.querySelector('[data-cancel]').onclick = function () { sfx('deny'); closePay(); };
    finishBtn.onclick = function () { sfx('ui'); closePay(); if (onPaid) onPaid(true); };
    state.to = setTimeout(function tick() {
      left--;
      if (countEl) countEl.textContent = Math.max(0, left);
      if (left > 0 && !state.done) {
        state.to = setTimeout(tick, 1000);
        return;
      }
      if (state.done) return;
      state.done = true;
      state.paying = false;
      try {
        DY.Economy.addCoin(0, true);
      } catch (e) {}
      if (statusEl) statusEl.innerHTML = '<span class="ok">支付成功</span> · 已到账（模拟）';
      finishBtn.disabled = false;
      finishBtn.textContent = '完成';
      sfx('pay');
      try { if (onPaid) onPaid(false); } catch (e) { console.error(e); }
    }, 1000);
    DY.UI.openOverlay('supPay', panel, {
      locked: true,
      onClose: function () {
        cleanup();
        if (!state.done) { /* 取消，不入账 */ }
      }
    });
  }

  /* ---------------- 页签内容 ---------------- */
  function walletHTML() {
    var r = res();
    return '<span class="sup-wallet coin">雪币 <b>' + U.fmt(r.coin) + '</b></span>' +
      '<span class="sup-wallet fuel">柴火 <b>' + r.fuel + '</b></span>' +
      '<span class="sup-wallet rare">稀有 <b>' + U.fmt(r.rare) + '</b></span>';
  }

  function coinTab() {
    var first = !run().flags.firstChargeUsed;
    var h = '<div class="sup-grid">';
    COIN_ITEMS.forEach(function (t) {
      var amount = t.coin * (first ? 2 : 1);
      h += '<button class="sup-item" data-buy-coin="' + t.id + '">' +
        '<span class="sup-item-tag">' + t.tag + '</span>' +
        '<span class="sup-item-name">' + t.name + '</span>' +
        '<span class="sup-item-amount">雪币 <b>' + U.fmt(amount) + '</b>' + (first ? '<i>首充双倍</i>' : '') + '</span>' +
        '<span class="sup-item-desc">立即到账 · 模拟支付</span>' +
        '<span class="sup-price">¥' + t.price + '</span>' +
        '<span class="sup-item-btn">扫码支付</span>' +
        '</button>';
    });
    h += '<button class="sup-item weekly" data-buy-week>' +
      '<span class="sup-item-tag">周卡</span>' +
      '<span class="sup-item-name">每天一把火</span>' +
      '<span class="sup-item-amount">雪币 <b>30 × 7 天</b></span>' +
      '<span class="sup-item-desc">立即 +30，之后每天结算 30（至第 ' + (run().day + 7) + ' 天）</span>' +
      '<span class="sup-price">¥12</span>' +
      '<span class="sup-item-btn">扫码支付</span>' +
      '</button>';
    h += '</div>';
    h += '<div class="sup-note">首次充值任意档位获得双倍雪币；订单只写本地记录，不会发起任何网络请求。</div>';
    var orders = DY.Save.orders ? DY.Save.orders() : [];
    if (orders.length) {
      h += '<div class="sup-sec-title">最近订单</div><div class="sup-orders">';
      orders.slice(0, 5).forEach(function (o) {
        h += '<div class="sup-order"><span>' + (o.name || o.tierId || '补给') + '</span><span>¥' + o.price + '</span><span class="mono">' + (o.at || '') + '</span></div>';
      });
      h += '</div>';
    }
    return h;
  }

  function fuelTab() {
    var h = '<div class="sup-grid">';
    FUEL_ITEMS.forEach(function (it) {
      h += '<button class="sup-item" data-buy-fuel="' + it.id + '">' +
        '<span class="sup-item-tag">' + (it.price ? '模拟支付' : '雪币直购') + '</span>' +
        '<span class="sup-item-name">' + it.name + '</span>' +
        '<span class="sup-item-amount">' + (it.qty ? '柴火 <b>+' + it.qty + '</b>' : it.desc) + '</span>' +
        '<span class="sup-item-desc">' + (it.qty ? it.desc : '火炉相关') + '</span>' +
        '<span class="sup-price">' + (it.price ? '¥' + it.price : it.cost + ' 雪币') + '</span>' +
        '<span class="sup-item-btn">' + (it.price ? '扫码支付' : '立刻购买') + '</span>' +
        '</button>';
    });
    h += '</div><div class="sup-note">火炉实体已拆成左侧参数：这里买的每一根柴，都会立刻写进「柴火」。</div>';
    return h;
  }

  function foodTab() {
    var h = '<div class="sup-grid">';
    FOOD_ITEMS.forEach(function (it) {
      h += '<button class="sup-item" data-buy-food="' + it.id + '">' +
        '<span class="sup-item-tag">' + (it.price ? '模拟支付' : '雪币直购') + '</span>' +
        '<span class="sup-item-name">' + it.name + '</span>' +
        '<span class="sup-item-desc">' + it.desc + '</span>' +
        '<span class="sup-price">' + (it.price ? '¥' + it.price : it.cost + ' 雪币') + '</span>' +
        '<span class="sup-item-btn">' + (it.price ? '扫码支付' : '立刻购买') + '</span>' +
        '</button>';
    });
    h += '</div><div class="sup-note">食物不会直接变成 β。它只会让客人更愿意坐下，或者让检测台少一次冒险。</div>';
    return h;
  }

  function gachaTab() {
    var g = run().gacha || {};
    var pity = g.legendaryPity || 0;
    var h = '<div class="sup-gacha">' +
      '<div class="sup-gacha-head"><div><div class="sup-sec-title">暖冬补给池</div>' +
      '<div class="sup-note" style="margin:4px 0 0">单抽 100 雪币 · 十连 900 · 十连保底稀有 · 60 抽传说保底</div></div>' +
      '<div class="sup-pity">传说保底 <b>' + pity + ' / 60</b></div></div>' +
      '<div class="sup-pity-bar"><i style="width:' + Math.min(100, pity / 60 * 100) + '%"></i></div>' +
      '<div class="sup-gacha-actions">' +
      '<button class="btn primary" data-gacha="1">单抽 · 100</button>' +
      '<button class="btn gold" data-gacha="10">十连 · 900</button>' +
      '<button class="btn ghost" data-gacha-rates>概率公示</button>' +
      '</div>' +
      '<div class="sup-note">抽卡是雪币的主要出口，不直接买 β；传说里的「火炉核心碎片」是完美结局的前置。</div>' +
      '</div>';
    return h;
  }

  function render() {
    if (!isOpen()) return;
    var body = document.querySelector('#rechargeBody');
    if (!body) return;
    var html = state.tab === 'coin' ? coinTab() : state.tab === 'fuel' ? fuelTab() : state.tab === 'food' ? foodTab() : gachaTab();
    body.innerHTML = html;
    U.qsa('[data-tab]', document.getElementById('rechargePanel')).forEach(function (b) {
      b.classList.toggle('on', b.dataset.tab === state.tab);
    });
    bindBody(body);
  }

  function bindBody(body) {
    U.qsa('[data-buy-coin]', body).forEach(function (b) {
      b.onclick = function () {
        var t = COIN_ITEMS.filter(function (x) { return x.id === b.dataset.buyCoin; })[0];
        if (!t) return;
        startPay({ id: t.id + '_' + Date.now(), name: t.name, price: t.price }, function (done) {
          if (!done) {
            var first = !run().flags.firstChargeUsed;
            var amount = t.coin * (first ? 2 : 1);
            DY.Economy.addCoin(amount, true);
            run().flags.firstChargeUsed = true;
            if (DY.Save.addOrder) DY.Save.addOrder({ id: 'order_' + Date.now(), tierId: t.id, name: t.name, price: t.price, coin: amount, status: 'paid', at: U.today() });
            save();
            toast('支付成功：雪币 +' + amount, 'gold');
            render();
          }
        });
      };
    });
    var wk = body.querySelector('[data-buy-week]');
    if (wk) wk.onclick = function () {
      startPay({ id: 'week_' + Date.now(), name: '周卡 · 每天一把火', price: 12 }, function (done) {
        if (done) return;
        DY.Economy.addCoin(30, true);
        run().flags.weekCard = true;
        run().flags.weeklyUntil = run().day + 7;
        if (DY.Save.addOrder) DY.Save.addOrder({ id: 'order_' + Date.now(), tierId: 'week', name: '周卡', price: 12, coin: 30, status: 'paid', at: U.today() });
        save();
        toast('周卡已开通：立即 +30 雪币。', 'gold');
        render();
      });
    };
    U.qsa('[data-buy-fuel]', body).forEach(function (b) {
      b.onclick = function () {
        var it = FUEL_ITEMS.filter(function (x) { return x.id === b.dataset.buyFuel; })[0];
        if (!it) return;
        if (!it.price) { buyWithCoin({ name: it.name, cost: it.cost, effect: it.effect || { qty: it.qty } }); return; }
        startPay({ id: it.id + '_' + Date.now(), name: it.name, price: it.price }, function (done) {
          if (done) return;
          grant(it.effect || {});
          if (DY.Save.addOrder) DY.Save.addOrder({ id: 'order_' + Date.now(), tierId: it.id, name: it.name, price: it.price, coin: 0, status: 'paid', at: U.today() });
          toast('支付成功：' + it.name, 'gold');
          render();
        });
      };
    });
    U.qsa('[data-buy-food]', body).forEach(function (b) {
      b.onclick = function () {
        var it = FOOD_ITEMS.filter(function (x) { return x.id === b.dataset.buyFood; })[0];
        if (!it) return;
        if (!it.price) { buyWithCoin({ name: it.name, cost: it.cost, effect: it.effect }); return; }
        startPay({ id: it.id + '_' + Date.now(), name: it.name, price: it.price }, function (done) {
          if (done) return;
          grant(it.effect || {});
          if (DY.Save.addOrder) DY.Save.addOrder({ id: 'order_' + Date.now(), tierId: it.id, name: it.name, price: it.price, coin: 0, status: 'paid', at: U.today() });
          toast('支付成功：' + it.name, 'gold');
          render();
        });
      };
    });
    U.qsa('[data-gacha]', body).forEach(function (b) {
      b.onclick = function () {
        close();
        if (DY.Gacha) setTimeout(function () { DY.Gacha.open(); }, 120);
        else toast('抽卡接口未接入。', 'blood');
      };
    });
    var rates = body.querySelector('[data-gacha-rates]');
    if (rates) rates.onclick = function () {
      var p = U.el('div', 'panel');
      p.style.width = 'min(92vw,460px)';
      p.innerHTML = '<div class="panel-head"><div><h2 class="panel-title" style="font-size:20px">概率公示</h2>' +
        '<div class="panel-sub">暖冬补给池</div></div></div><div class="panel-body">' +
        '<div class="f-row"><span>普通</span><b>62%</b></div>' +
        '<div class="f-row"><span>稀有</span><b>26%</b></div>' +
        '<div class="f-row"><span>史诗</span><b>9%</b></div>' +
        '<div class="f-row"><span>传说</span><b>2.5%</b></div>' +
        '<div class="f-row"><span>异常</span><b>0.5%</b></div>' +
        '<div class="sup-note">十连第 10 抽保底稀有或更高；60 抽内必出传说；重复物品自动分解为雪币。</div>' +
        '</div><div class="panel-foot"><button class="btn" data-x>关闭</button></div>';
      p.querySelector('[data-x]').onclick = function () { DY.UI.closeOverlay('supRates'); };
      DY.UI.openOverlay('supRates', p, {});
    };
  }

  /* ---------------- 打开 ---------------- */
  function open(tab) {
    if (isOpen()) { close(); return; }
    if (tab) state.tab = tab;
    var panel = U.el('div', 'panel sup-panel');
    panel.id = 'rechargePanel';
    panel.style.width = 'min(96vw,980px)';
    panel.innerHTML =
      '<div class="panel-head sup-head">' +
      '  <div><h2 class="panel-title">暖冬补给站</h2>' +
      '    <div class="panel-sub">模拟支付 · 不会产生真实扣费 · 二维码仅作演出</div></div>' +
      '  <div class="sup-head-right"><div class="sup-wallet-row" data-wallet>' + walletHTML() + '</div>' +
      '    <button class="btn ghost sm" data-close>关闭</button></div>' +
      '</div>' +
      '<div class="sup-tabs">' +
      '  <button class="sup-tab on" data-tab="coin">雪币</button>' +
      '  <button class="sup-tab" data-tab="fuel">柴火</button>' +
      '  <button class="sup-tab" data-tab="food">食物</button>' +
      '  <button class="sup-tab" data-tab="gacha">抽卡</button>' +
      '</div>' +
      '<div class="panel-body sup-body" id="rechargeBody"></div>' +
      '<div class="panel-foot sup-foot">' +
      '  <span class="sup-foot-note">游戏内模拟支付演示，不会产生真实扣费；二维码仅作演出。</span>' +
      '</div>';
    panel.querySelector('[data-close]').onclick = close;
    U.qsa('[data-tab]', panel).forEach(function (b) {
      b.onclick = function () {
        state.tab = b.dataset.tab;
        sfx('page');
        var w = panel.querySelector('[data-wallet]');
        if (w) w.innerHTML = walletHTML();
        render();
      };
    });
    DY.UI.openOverlay('recharge', panel, {});
    render();
  }

  DY.Recharge = {
    open: open,
    close: close,
    isOpen: isOpen,
    _state: state
  };
})();
