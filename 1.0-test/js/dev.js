/* =========================================================
   冬夜 · 造神计划 — 调试接口（?debug=1）
   用于自动化冒烟、跳章、结局条件与性能观测
   ========================================================= */
(function () {
  'use strict';
  window.DY = window.DY || {};
  var DY = window.DY;
  if (!/[?&]debug=1/.test(location.search)) return;

  var fps = 60, frames = 0, acc = 0, last = performance.now();
  function loop(t) {
    var dt = t - last; last = t;
    if (dt > 0) { frames++; acc += dt; }
    if (acc >= 1000) { fps = Math.round(frames * 1000 / acc); frames = 0; acc = 0; }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  var dev = {
    get state() { return DY.Game.state; },
    get paused() { return DY.Game.paused; },
    get mode() { return DY.Game.mode; },
    run: function () { return DY.Save.run(); },
    metrics: function () {
      var p = DY.Particles && DY.Particles.metrics ? DY.Particles.metrics() : { alive: 0, cap: 0, tier: '-' };
      var c = DY.Combat && DY.Combat.getState ? DY.Combat.getState() : null;
      var f = DY.Forest && DY.Forest.getState ? DY.Forest.getState() : null;
      return {
        state: DY.Game.state, mode: DY.Game.mode, paused: DY.Game.paused, fps: fps,
        day: DY.Save.run().day, beta: DY.Save.run().beta, phase: DY.Save.run().phase,
        particles: p, combat: c, forest: f,
        overlays: (DY.UI.overlays || []).map(function (o) { return o.id; }),
        errors: (console.__dyErrors || []).slice(0, 5)
      };
    },
    save: function () { DY.Save.save(true); return DY.Save.get(); },
    addCoin: function (n) { DY.Economy.addCoin(n || 1000); return DY.Save.run().resources; },
    addBeta: function (n) { DY.Economy.addBeta(n == null ? 5 : n, 'debug'); return DY.Save.run().beta; },
    setBeta: function (n) {
      var r = DY.Save.run();
      r.beta = Math.max(0, Math.min(100, +n || 0));
      DY.Economy.unlockTabs();
      DY.Save.save(true);
      DY.Bus.emit('beta:change', { value: r.beta, delta: 0, src: 'debug' });
      return r.beta;
    },
    addResources: function () {
      DY.Economy.addCoin(2000, true);
      DY.Economy.addEnergy(200);
      DY.Economy.addRare(30);
      DY.Economy.addPaper(20);
      DY.Economy.addFuel(30);
      DY.Economy.addMedicine(5);
      return DY.Save.run().resources;
    },
    skipPrologue: function () {
      var r = DY.Save.run();
      r.prologue = 4;
      r.flags.opened = true;
      r.phase = 'open';
      r.furnace.lit = true;
      r.temp = DY.Data.balance.temp.litTemp(r.furnace.lv, r.furnace.route);
      DY.Save.save(true);
      if (DY.Store.state === 'store') { DY.Store.startDay(); DY.Store.advancePhase ? null : null; }
      DY.Store.enter();
      return r;
    },
    day: function () { return DY.Save.run().day; },
    nextDay: function () { DY.Store.nextDay(); return DY.Save.run().day; },
    openSystem: function () { DY.System && DY.System.open(); },
    openPay: function () { DY.Recharge && DY.Recharge.open(); },
    openGacha: function () { DY.Gacha && DY.Gacha.open(); },
    closeAll: function () { DY.UI.clearOverlays(); },
    startBattle: function (beta) {
      if (!DY.Main) return false;
      DY.Main.startDefense({ beta: beta == null ? 20 : beta, after: 'debug' });
      return true;
    },
    startHunt: function () { if (DY.Main) DY.Main.startHunt(); },
    forceEndBattle: function (win) {
      if (DY.Combat && DY.Combat.forceEnd) DY.Combat.forceEnd(win !== false);
      if (DY.Forest && DY.Forest.forceEnd) DY.Forest.forceEnd(win !== false);
    },
    unlockTruth: function (n) {
      var flags = DY.Data.endings.truthFlags;
      var count = n == null ? flags.length : n;
      for (var i = 0; i < Math.min(count, flags.length); i++) {
        DY.Economy.addTruth(flags[i].id, 'debug');
      }
      return DY.Save.run().truth.length;
    },
    unlockTabs: function () { return DY.Economy.unlockTabs(); },
    perfectSetup: function () {
      var r = DY.Save.run();
      r.happiness = 90;
      r.poisonIncidents = 0;
      ['laoyue', 'zhoupo', 'xiaoman'].forEach(function (id) {
        r.guests[id] = { visits: 3, satisfied: 3, angry: 0, done: true, lastDay: r.day };
      });
      r.furnace.route = 'safety';
      r.flags.coreShard = true;
      DY.Save.save(true);
      return r;
    },
    chooseEnding: function (choice) {
      if (DY.Economy) return DY.Economy.chooseEnding(choice);
    },
    startEndless: function () { DY.Game.startEndless && DY.Game.startEndless(); },
    giveGacha: function (n) {
      var pool = DY.Data.items.gachaPool;
      for (var i = 0; i < (n || 10); i++) DY.Economy.grantGacha(pool[i % pool.length]);
      return true;
    },
    hardReset: function () { DY.Save.reset(); location.reload(); }
  };

  DY.dev = dev;
  window.__DY_DEV__ = dev;
})();
