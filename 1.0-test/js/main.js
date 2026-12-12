/* =========================================================
   冬夜 · 造神计划 — 装配层
   启动流程 / HUD / 场景切换 / 战斗结算 / 结局 / 无尽
   ========================================================= */
(function () {
  'use strict';
  window.DY = window.DY || {};
  var DY = window.DY;
  var U = DY.U;

  var hudEl = null, hudParts = {};
  var hudTimer = 0;
  var endless = null;

  /* =======================================================
     HUD
     ======================================================= */
  function buildHUD() {
    var root = document.getElementById('hudRoot');
    if (!root) return;
    hudEl = U.el('div', 'hud');
    hudEl.style.pointerEvents = 'none';
    hudEl.innerHTML =
      '<div class="hud-tl">' +
      '  <div class="day-chip"><span class="dnum" data-k="day">第 1 天</span><span class="phase" data-k="phase">清晨</span></div>' +
      '  <div class="env-row">' +
      '    <span class="env cold" data-k="temp-wrap">温度 <b data-k="temp">10°C</b></span>' +
      '    <span class="env warm" data-k="fuel-wrap">柴火 <b data-k="fuel">8</b></span>' +
      '    <span class="env" data-k="stage-wrap">阶段 <b data-k="stage">学习经营</b></span>' +
      '  </div>' +
      '</div>' +
      '<div class="hud-tr">' +
      '  <div class="beta" data-stage="0" data-k="beta">' +
      '    <div class="beta-ring" style="--p:0"></div>' +
      '    <div class="beta-core"><span class="beta-label">知名度</span><b class="beta-num">0</b></div>' +
      '    <div class="beta-stage">学习经营</div>' +
      '  </div>' +
      '  <div class="hud-actions">' +
      '    <button class="hbtn" data-hud="sys"><b>M</b>系统</button>' +
      '    <button class="hbtn pay" data-hud="pay"><b>P</b>充值</button>' +
      '  </div>' +
      '</div>' +
      '<div class="hud-bl">' +
      '  <span class="res coin" data-k="coin"><i>' + DY.Sprites.icon('coin', 14) + '</i>雪币 <b>120</b></span>' +
      '  <span class="res energy" data-k="energy"><i>' + DY.Sprites.icon('energy', 14) + '</i>能量 <b>0</b></span>' +
      '  <span class="res rare" data-k="rare"><i>' + DY.Sprites.icon('rare', 14) + '</i>稀有 <b>0</b></span>' +
      '  <span class="res meat" data-k="meat"><i>' + DY.Sprites.icon('meat', 14) + '</i>肉 <b>0</b></span>' +
      '  <span class="res" data-k="paper"><i>' + DY.Sprites.icon('paper', 14) + '</i>试纸 <b>3</b></span>' +
      '</div>' +
      '<div class="hud-tasks" id="hudTasks"></div>' +
      '<div class="hud-br"><div class="hintbar">' +
      '点击客人 / 家具交互 · <kbd>M</kbd> 系统 · <kbd>P</kbd> 充值' +
      '</div></div>' +
      '<div class="hud-event" data-k="event"></div>';
    root.appendChild(hudEl);
    hudParts = {
      day: hudEl.querySelector('[data-k="day"]'),
      phase: hudEl.querySelector('[data-k="phase"]'),
      temp: hudEl.querySelector('[data-k="temp"]'),
      tempWrap: hudEl.querySelector('[data-k="temp-wrap"]'),
      fuel: hudEl.querySelector('[data-k="fuel"]'),
      fuelWrap: hudEl.querySelector('[data-k="fuel-wrap"]'),
      stage: hudEl.querySelector('[data-k="stage"]'),
      beta: hudEl.querySelector('[data-k="beta"]'),
      betaNum: hudEl.querySelector('.beta-num'),
      betaRing: hudEl.querySelector('.beta-ring'),
      betaStage: hudEl.querySelector('.beta-stage'),
      coin: hudEl.querySelector('[data-k="coin"] b'),
      energy: hudEl.querySelector('[data-k="energy"] b'),
      rare: hudEl.querySelector('[data-k="rare"] b'),
      meat: hudEl.querySelector('[data-k="meat"] b'),
      paper: hudEl.querySelector('[data-k="paper"] b'),
      event: hudEl.querySelector('[data-k="event"]'),
      tasks: hudEl.querySelector('#hudTasks')
    };
    hudEl.querySelector('[data-hud="sys"]').addEventListener('click', function () {
      if (DY.System) DY.System.open();
    });
    hudEl.querySelector('[data-hud="pay"]').addEventListener('click', function () {
      if (DY.Recharge) DY.Recharge.open();
    });
    updateHUD();
    hudTimer = setInterval(updateHUD, 500);
  }

  function setHud(on) {
    if (!hudEl) return;
    hudEl.classList.toggle('on', !!on);
  }

  function updateHUD() {
    if (!hudEl || !DY.Save.data) return;
    var r = DY.Save.run();
    var BAL = DY.Data.balance;
    var stage = BAL.beta.phaseOf(r.beta);
    if (hudParts.day) hudParts.day.textContent = '第 ' + r.day + ' 天';
    if (hudParts.phase) hudParts.phase.textContent = DY.Game.phaseLabel(r.phase);
    if (hudParts.temp) hudParts.temp.textContent = Math.round(r.temp) + '°C';
    if (hudParts.tempWrap) {
      hudParts.tempWrap.classList.toggle('cold', r.temp < BAL.temp.comfort);
      hudParts.tempWrap.classList.toggle('warm', r.temp >= BAL.temp.comfort);
      hudParts.tempWrap.classList.toggle('low', r.temp < BAL.temp.coldLeave);
    }
    if (hudParts.fuel) hudParts.fuel.textContent = r.resources.fuel;
    if (hudParts.fuelWrap) hudParts.fuelWrap.classList.toggle('low', r.resources.fuel < 2);
    if (hudParts.stage) hudParts.stage.textContent = BAL.beta.phases[stage].name;
    if (hudParts.betaNum) hudParts.betaNum.textContent = Math.round(r.beta);
    if (hudParts.betaRing) hudParts.betaRing.style.setProperty('--p', Math.round(r.beta));
    if (hudParts.beta) hudParts.beta.dataset.stage = String(stage);
    if (hudParts.betaStage) hudParts.betaStage.textContent = BAL.beta.phases[stage].name;
    if (hudParts.coin) hudParts.coin.textContent = U.fmt(r.resources.coin);
    if (hudParts.energy) hudParts.energy.textContent = U.fmt(r.resources.energy);
    if (hudParts.rare) hudParts.rare.textContent = U.fmt(r.resources.rare);
    if (hudParts.meat) hudParts.meat.textContent = r.meat.length;
    if (hudParts.paper) hudParts.paper.textContent = U.fmt(r.resources.paper);
    renderTaskPanel();
  }

  function renderTaskPanel() {
    var host = hudParts.tasks || document.getElementById('hudTasks');
    if (!host || !DY.Economy || !DY.Economy.activeTasks) return;
    var list = [];
    try { list = DY.Economy.activeTasks() || []; } catch (e) { list = []; }
    if (!list.length) { host.innerHTML = ''; return; }
    host.innerHTML = list.slice(0, 3).map(function (t) {
      var urgent = !!t.urgent;
      var progress = t.hint || '';
      return '<div class="hud-task' + (urgent ? ' urgent' : '') + '" data-task="' + t.id + '">' +
        '<div class="ht-top"><b>' + t.name + '</b>' + (urgent ? '<span class="ht-tag">系统催办</span>' : '') + '</div>' +
        '<div class="ht-desc">' + (t.desc || '') + '</div>' +
        (progress ? '<div class="ht-progress">' + progress + '</div>' : '') +
        (urgent ? '<button class="ht-btn" data-fuel>增加柴火 <i>+5 / 30币</i></button>' : '') +
        '</div>';
    }).join('');
    host.querySelectorAll('[data-fuel]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var r = DY.Economy.buyFuel(5, 30);
        DY.UI.toast(r.msg, r.ok ? 'ember' : 'blood');
        updateHUD();
      });
    });
    host.querySelectorAll('.hud-task').forEach(function (el) {
      el.addEventListener('click', function () {
        if (DY.System) DY.System.open('tasks');
      });
    });
  }

  function eventBanner(text, type, dur) {
    if (!hudParts.event) return;
    hudParts.event.textContent = text;
    hudParts.event.className = 'hud-event show' + (type ? ' ' + type : '');
    clearTimeout(hudParts.event._t);
    hudParts.event._t = setTimeout(function () {
      hudParts.event.className = 'hud-event' + (type ? ' ' + type : '');
    }, dur || 2600);
  }

  /* =======================================================
     场景切换
     ======================================================= */
  function removeForestBack() {
    var b = document.getElementById('forestBack');
    if (b && b.parentNode) b.parentNode.removeChild(b);
  }

  function addForestBack() {
    removeForestBack();
    var root = document.getElementById('hudRoot');
    if (!root) return;
    var b = document.createElement('button');
    b.id = 'forestBack';
    b.className = 'btn sm ghost forest-back';
    b.textContent = '回去';
    b.addEventListener('click', function () {
      if (DY.Forest && DY.Forest.isActive()) DY.Forest.forceEnd(true);
    });
    root.appendChild(b);
  }

  function hideForBattle() {
    DY.UI.clearOverlays();
    DY.Store.hide();
    document.body.classList.add('in-combat');
    setHud(false);
  }

  function backToStore() {
    removeForestBack();
    document.body.classList.remove('in-combat');
    var cv = document.getElementById('gameCanvas');
    if (cv) {
      var ctx = cv.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, cv.width, cv.height);
    }
    if (DY.Game.mode === 'endless') return; // 无尽由无尽流程接管
    DY.Game.state = 'store';
    DY.Store.enter();
    setHud(true);
    updateHUD();
  }

  function startDefense(opts) {
    opts = opts || {};
    if (DY.Game.state === 'combat' || !DY.Combat) return;
    var r = DY.Save.run();
    hideForBattle();
    DY.Game.state = 'combat';
    var beta = opts.beta == null ? r.beta : opts.beta;
    DY.Combat.start({
      mode: 'defense',
      beta: beta,
      rage: !!opts.rage,
      onEnd: function (result) {
        onBattleEnd(result, 'defense', opts);
      }
    });
  }

  function startRage(guest) {
    startDefense({ beta: Math.max(8, DY.Save.run().beta), rage: true, guest: guest, after: 'open' });
  }

  function startHunt() {
    if (DY.Game.state === 'forest' || !DY.Forest) return;
    var r = DY.Save.run();
    hideForBattle();
    DY.Game.state = 'forest';
    addForestBack();
    DY.Forest.start({
      mode: 'hunt',
      beta: r.beta,
      onEnd: function (result) {
        onBattleEnd(result, 'hunt', { after: 'store' });
      }
    });
  }

  function onBattleEnd(result, mode, opts) {
    opts = opts || {};
    result = result || { win: false };
    if (DY.Game.mode === 'endless') {
      onEndlessBattle(result);
      return;
    }
    DY.Economy.applyBattleRewards(result, mode);
    DY.Store.applyBattleResult(result);
    var after = function () {
      if (mode === 'defense' && opts.after !== 'open') {
        DY.Store.nextDay();
      }
      if (DY.Game.state !== 'store') {
        DY.Game.state = 'store';
        DY.Store.enter();
        setHud(true);
      }
    };
    // 先回店，再弹结算（结算里的“继续”负责进入下一天）
    backToStore();
    showBattleSummary(result, mode, after);
  }

  function showBattleSummary(result, mode, after) {
    var panel = U.el('div', 'panel');
    panel.style.width = 'min(92vw,520px)';
    var lines = [];
    if (result.coins) lines.push('<div class="f-row"><span>雪币</span><b>+' + result.coins + '</b></div>');
    if (result.rare) lines.push('<div class="f-row"><span>稀有物质</span><b>+' + result.rare + '</b></div>');
    if (result.fuel) lines.push('<div class="f-row"><span>柴火</span><b>+' + result.fuel + '</b></div>');
    if (result.meat) lines.push('<div class="f-row"><span>兽肉</span><b>+' + result.meat + '</b></div>');
    var betaGain = Math.min(mode === 'hunt' ? 2 : 3, Math.max(0, result.beta || 0)) + (result.win ? DY.Data.balance.beta.battleWin : 0);
    if (betaGain) lines.push('<div class="f-row"><span>β</span><b>+' + betaGain + '</b></div>');
    if (result.rescues) lines.push('<div class="f-row"><span>营救</span><b>' + result.rescues + ' 人</b></div>');
    if (result.kills) lines.push('<div class="f-row"><span>击杀</span><b>' + result.kills + '</b></div>');
    panel.innerHTML =
      '<div class="panel-head"><div><h2 class="panel-title" style="font-size:22px">' +
      (mode === 'hunt' ? '狩猎归来' : (result.win ? '守住了' : '没守住')) + '</h2>' +
      '<div class="panel-sub">' + (mode === 'hunt' ? '雪地上多了一串脚印。' : (result.win ? '火炉还亮着。' : '店门被撞开，寒气灌了进来。')) + '</div></div></div>' +
      '<div class="panel-body">' + (lines.join('') || '<div class="serve-empty">什么也没带回来。</div>') + '</div>' +
      '<div class="panel-foot"><button class="btn primary" data-ok>继续</button></div>';
    var done = false;
    var close = function () {
      if (done) return;
      done = true;
      DY.UI.closeOverlay('battleResult');
      if (after) after();
    };
    panel.querySelector('[data-ok]').onclick = function () { DY.Audio.sfx('ui'); close(); };
    DY.UI.openOverlay('battleResult', panel, { locked: true, onClose: function () {} });
    // 保险：若被外部关闭，继续流程
    setTimeout(function () {
      if (!DY.UI.hasOverlay('battleResult') && !done) { done = true; if (after) after(); }
    }, 60);
  }

  /* =======================================================
     结局
     ======================================================= */
  function showEnding(ending) {
    if (!ending) return;
    DY.UI.clearOverlays();
    DY.UI.clearToasts();
    DY.Store.hide();
    document.body.classList.remove('in-combat');
    setHud(false);
    DY.Game.state = 'ending';
    var r = DY.Save.run();
    var seen = DY.Save.get().endings;
    if (seen.indexOf(ending.id) < 0) { seen.push(ending.id); DY.Save.save(); }
    var kindClass = ending.kind === 'true' ? 'true' : (ending.kind === 'perfect' ? 'perfect' : 'fake');
    var el = U.el('div', 'ending');
    el.innerHTML =
      '<div class="ending-card">' +
      '<div class="ending-kicker">' + ending.kicker + ' · 冬夜 造神计划</div>' +
      '<h1 class="ending-title ' + kindClass + '">' + ending.name + '</h1>' +
      '<div class="ending-tag">' + ending.tag + '</div>' +
      '<div class="ending-rule"></div>' +
      '<div class="ending-body">' + ending.paragraphs.map(function (p) { return '<p>' + p + '</p>'; }).join('') + '</div>' +
      '<div class="ending-rule"></div>' +
      '<div class="ending-stats">' +
      '<div>店开了<b>' + r.day + ' 天</b></div>' +
      '<div>β<b>' + Math.round(r.beta) + '</b></div>' +
      '<div>真相<b>' + r.truth.length + ' / 8</b></div>' +
      '<div>客人满意<b>' + (r.stats.served || 0) + ' 位</b></div>' +
      '</div>' +
      '<div class="ending-actions">' +
      '<button class="btn primary" data-back>回到小店</button>' +
      '<button class="btn" data-endless>无尽模式 · 十夜</button>' +
      '<button class="btn ghost" data-reset>清空存档</button>' +
      '</div>' +
      '<div class="ending-screen-note">v0.0.1 - snapshot 1 · 本结局为本版本的演示分支，完整条件见 GDD 第 6 章</div>' +
      '</div>';
    DY.UI.setScreen(el);
    DY.Audio.sfx(ending.kind === 'fake' ? 'lose' : 'win');
    el.querySelector('[data-back]').onclick = function () {
      DY.UI.setScreen(null);
      DY.Game.state = 'store';
      DY.Game.mode = 'story';
      DY.Store.enter();
      setHud(true);
      updateHUD();
      DY.Save.run().ending = null;
      DY.Save.save();
    };
    el.querySelector('[data-endless]').onclick = function () {
      DY.UI.setScreen(null);
      startEndless();
    };
    el.querySelector('[data-reset]').onclick = function () {
      DY.UI.confirm({
        title: '清空存档',
        body: '这会删掉这间小店的全部记忆：β、客人、结局与抽卡记录。',
        warn: '不可逆。',
        danger: true, yesText: '清空并重新开始'
      }).then(function (ok) {
        if (!ok) return;
        DY.Save.reset();
        location.reload();
      });
    };
  }

  /* =======================================================
     无尽模式：十夜生存（简化版，不影响正史）
     ======================================================= */
  function startEndless() {
    if (!DY.Combat) { DY.UI.toast('战斗模块未就绪。', 'blood'); return; }
    DY.UI.clearOverlays();
    DY.Store.hide();
    setHud(false);
    DY.Game.mode = 'endless';
    endless = { night: 1, max: DY.Data.balance.endless.days, wins: 0, startedAt: Date.now() };
    nextEndlessNight();
  }

  function nextEndlessNight() {
    if (!endless) return;
    if (endless.night > endless.max) { finishEndless(); return; }
    document.body.classList.add('in-combat');
    DY.Game.state = 'combat';
    var beta = Math.min(100, 8 + endless.night * 9);
    DY.Combat.start({
      mode: 'defense',
      beta: beta,
      endless: true,
      onEnd: function (result) { onEndlessBattle(result); }
    });
  }

  function onEndlessBattle(result) {
    result = result || { win: false };
    if (result.win) endless.wins++;
    var panel = U.el('div', 'panel');
    panel.style.width = 'min(92vw,500px)';
    panel.innerHTML =
      '<div class="panel-head"><div><h2 class="panel-title" style="font-size:22px">第 ' + endless.night + ' / ' + endless.max + ' 夜</h2>' +
      '<div class="panel-sub">' + (result.win ? '火还亮着。' : '这一夜没守住。') + '</div></div></div>' +
      '<div class="panel-body">' +
      '<div class="f-row"><span>击杀</span><b>' + (result.kills || 0) + '</b></div>' +
      '<div class="f-row"><span>守夜成功</span><b>' + endless.wins + ' 夜</b></div>' +
      '<div class="f-route">无尽模式不写入正史存档，只记录最远夜晚。' +
      (endless.night < endless.max ? '下一夜，寒尸会更多。' : '最后了。') + '</div>' +
      '</div>' +
      '<div class="panel-foot"><button class="btn primary" data-next>' + (endless.night >= endless.max ? '查看结果' : '下一夜') + '</button></div>';
    panel.querySelector('[data-next]').onclick = function () {
      DY.UI.closeOverlay('endlessNight');
      endless.night++;
      nextEndlessNight();
    };
    DY.UI.openOverlay('endlessNight', panel, { locked: true });
  }

  function finishEndless() {
    var prev = DY.Save.endless() || { best: 0 };
    var best = Math.max(prev.best || 0, endless.wins);
    DY.Save.setEndless({ best: best, last: endless.wins, at: Date.now() });
    var panel = U.el('div', 'panel');
    panel.style.width = 'min(92vw,520px)';
    panel.innerHTML =
      '<div class="panel-head"><div><h2 class="panel-title" style="font-size:22px">十夜之后</h2>' +
      '<div class="panel-sub">没有结局。只有你还在不在。</div></div></div>' +
      '<div class="panel-body">' +
      '<div class="f-row"><span>守夜成功</span><b>' + endless.wins + ' / ' + endless.max + '</b></div>' +
      '<div class="f-row"><span>历史最佳</span><b>' + best + ' 夜</b></div>' +
      '<div class="f-route">你回到小店。正史存档没有被改写。炉子还是昨天那个炉子。</div>' +
      '</div>' +
      '<div class="panel-foot"><button class="btn primary" data-back>回到小店</button></div>';
    panel.querySelector('[data-back]').onclick = function () {
      DY.UI.closeOverlay('endlessEnd');
      DY.Game.mode = 'story';
      document.body.classList.remove('in-combat');
      DY.Game.state = 'store';
      DY.Store.enter();
      setHud(true);
      updateHUD();
      endless = null;
    };
    DY.UI.openOverlay('endlessEnd', panel, { locked: true });
  }

  /* =======================================================
     启动
     ======================================================= */
  function enterGame() {
    DY.Game.booted = true;
    DY.Game.mode = 'story';
    DY.UI.setScreen(null);
    var run = DY.Save.run();
    var startStore = function () {
      DY.Game.state = 'store';
      DY.Store.enter();
      setHud(true);
      updateHUD();
      setTimeout(function () { DY.Audio.sfx('door'); }, 250);
      if (!run.prologue) {
        eventBanner('v0.0.1 - snapshot 1 · 序章', '', 3000);
      }
    };
    if (!run.flags.storySeen && DY.Story) {
      DY.Game.state = 'story';
      setHud(false);
      DY.Story.show(startStore);
    } else {
      startStore();
    }
  }

  function bindGlobal() {
    document.addEventListener('keydown', function (e) {
      if (e.repeat) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var k = (e.key || '').toLowerCase();
      if (DY.Game.state === 'boot' || DY.Game.state === 'ending' || DY.Game.state === 'story') return;
      if (k === 'm') {
        e.preventDefault();
        if (DY.UI.hasOverlay('system')) DY.UI.closeOverlay('system');
        else if (DY.System) DY.System.open();
      } else if (k === 'p') {
        e.preventDefault();
        if (DY.UI.hasOverlay('recharge')) DY.UI.closeOverlay('recharge');
        else if (DY.Recharge) DY.Recharge.open();
      }
    });
    DY.Bus.on('beta:change', updateHUD);
    DY.Bus.on('resource:change', updateHUD);
    DY.Bus.on('day:change', function (d) { updateHUD(); eventBanner('第 ' + d + ' 天', 'gold'); });
    DY.Bus.on('phase:change', function (p) {
      updateHUD();
      eventBanner(DY.Game.phaseLabel(p) + (p === 'night' ? ' · 把门关好' : ''), p === 'night' ? 'blood' : '');
    });
    DY.Bus.on('truth:unlock', function () { updateHUD(); });
    DY.Bus.on('tasks:refresh', function () { renderTaskPanel(); });
    DY.Bus.on('guest:rage', function () { eventBanner('客人暴起', 'blood'); });
    window.addEventListener('resize', function () { if (hudEl) updateHUD(); });
  }

  function frame(t) {
    if (!frame._last) frame._last = t;
    var dt = (t - frame._last) / 1000;
    frame._last = t;
    if (!isFinite(dt) || dt < 0) dt = 0;
    dt = Math.min(0.05, dt);
    if (DY.Game.state === 'combat' && DY.Combat && DY.Combat.isActive && DY.Combat.isActive()) {
      try { DY.Combat.frame(dt); } catch (e) { reportErr(e); }
    } else if (DY.Game.state === 'forest' && DY.Forest && DY.Forest.isActive && DY.Forest.isActive()) {
      try { DY.Forest.frame(dt); } catch (e) { reportErr(e); }
    }
    requestAnimationFrame(frame);
  }

  function reportErr(e) {
    if (!window.__dyFrameErr) {
      window.__dyFrameErr = true;
      console.error('[frame]', e);
    }
  }

  function bootMain() {
    DY.UI.init();
    DY.Settings.load();
    DY.Save.load();
    DY.Quality.apply();
    DY.Store.init();
    DY.Store.hooks.onRaid = function (info) { startDefense({ beta: (info && info.beta) || DY.Save.run().beta, after: 'raid' }); };
    DY.Store.hooks.onRage = function (guest) { startRage(guest); };
    DY.Game.gotoForest = startHunt;
    DY.Game.showEnding = showEnding;
    DY.Game.startEndless = startEndless;
    buildHUD();
    bindGlobal();
    setInterval(function () {
      if (DY.Economy && DY.Game.state === 'store' && !DY.Game.paused) DY.Economy.refreshTasks();
    }, 1500);
    DY.Boot.show(enterGame);
    DY.Game.state = 'boot';
    requestAnimationFrame(frame);

    // 方便调试与冒烟
    window.__DY_READY__ = true;
  }

  DY.Main = {
    buildHUD: buildHUD,
    updateHUD: updateHUD,
    setHud: setHud,
    startDefense: startDefense,
    startHunt: startHunt,
    startRage: startRage,
    startEndless: startEndless,
    showEnding: showEnding,
    eventBanner: eventBanner
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootMain);
  } else {
    bootMain();
  }
})();
