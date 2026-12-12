/* =========================================================
   冬夜 · 造神计划 — 经济 / β / 火炉 / 寒毒 / 任务 / 结局入口
   所有状态写进 DY.Save.run()，通过 Bus 广播
   ========================================================= */
(function () {
  'use strict';
  window.DY = window.DY || {};
  var DY = window.DY;
  var BAL = DY.Data.balance;

  function run() { return DY.Save.run(); }
  function res() { return run().resources; }

  var Eco = {
    getRun: function () { return run(); },
    res: res,

    /* ---------------- 货币 ---------------- */
    addCoin: function (n, silent) {
      n = Math.round(n || 0);
      if (!n) return;
      res().coin = Math.max(0, res().coin + n);
      if (n > 0) run().stats.coinEarned = (run().stats.coinEarned || 0) + n;
      this._changed('coin', silent);
    },
    addEnergy: function (n) { res().energy = Math.max(0, res().energy + Math.round(n || 0)); this._changed('energy'); },
    addRare: function (n) { res().rare = Math.max(0, res().rare + Math.round(n || 0)); this._changed('rare'); },
    addPaper: function (n) { res().paper = Math.max(0, res().paper + Math.round(n || 0)); this._changed('paper'); },
    addFuel: function (n) { res().fuel = Math.max(0, +(res().fuel + (n || 0)).toFixed(1)); this._changed('fuel'); },
    addMedicine: function (n) { res().medicine = Math.max(0, res().medicine + Math.round(n || 0)); this._changed('medicine'); },

    canPay: function (cost) {
      cost = cost || {};
      var r = res();
      return (cost.coin == null || r.coin >= cost.coin) &&
        (cost.energy == null || r.energy >= cost.energy) &&
        (cost.rare == null || r.rare >= cost.rare) &&
        (cost.fuel == null || r.fuel >= cost.fuel) &&
        (cost.paper == null || r.paper >= cost.paper) &&
        (cost.medicine == null || r.medicine >= cost.medicine);
    },

    spend: function (cost) {
      cost = cost || {};
      if (!this.canPay(cost)) return false;
      var r = res();
      if (cost.coin) r.coin -= cost.coin;
      if (cost.energy) r.energy -= cost.energy;
      if (cost.rare) r.rare -= cost.rare;
      if (cost.fuel) r.fuel = +(r.fuel - cost.fuel).toFixed(1);
      if (cost.paper) r.paper -= cost.paper;
      if (cost.medicine) r.medicine -= cost.medicine;
      this._changed('spend');
      return true;
    },

    _changed: function (kind, silent) {
      DY.Save.save();
      DY.Bus.emit('resource:change', res());
      if (!silent) DY.Bus.emit('hud:flash', kind);
    },

    /* ---------------- β ---------------- */
    addBeta: function (n, src) {
      n = Number(n) || 0;
      if (!n) return;
      var r = run();
      var before = r.beta;
      r.beta = Math.max(0, Math.min(BAL.beta.cap, +(r.beta + n).toFixed(2)));
      var stageBefore = BAL.beta.phaseOf(before);
      var stageAfter = BAL.beta.phaseOf(r.beta);
      if (Math.abs(r.beta - before) >= 0.001) {
        DY.Bus.emit('beta:change', { value: r.beta, delta: n, src: src || '' });
      }
      if (stageAfter > stageBefore) {
        var ph = BAL.beta.phases[stageAfter];
        DY.Save.addLog('β 进入第 ' + (stageAfter + 1) + ' 阶段：' + ph.name + '。' + ph.note, 'beta');
        DY.UI.toast('β ' + Math.round(r.beta) + ' · ' + ph.name, 'gold', 3000);
        DY.Audio.sfx('legendary');
      }
      this.unlockTabs();
      DY.Save.save();
      DY.Bus.emit('hud:refresh');
      this.refreshTasks();
    },

    unlockTabs: function () {
      var r = run();
      var save = DY.Save.get();
      if (!save.unlock) save.unlock = { tabs: [] };
      if (!Array.isArray(save.unlock.tabs)) save.unlock.tabs = ['tasks', 'settings'];
      var added = [];
      BAL.tabs.forEach(function (t) {
        if (r.beta >= t.beta && save.unlock.tabs.indexOf(t.id) < 0) {
          save.unlock.tabs.push(t.id);
          added.push(t.name);
        }
      });
      if (added.length) {
        DY.Save.save();
        DY.UI.toast('系统分栏解锁：' + added.join(' / '), 'gold', 3000);
        DY.Save.addLog('系统分栏解锁：' + added.join(' / '), 'system');
        DY.Bus.emit('system:unlock', added);
      }
      return added;
    },

    tabUnlocked: function (id) {
      var save = DY.Save.get();
      return !!(save.unlock && save.unlock.tabs && save.unlock.tabs.indexOf(id) >= 0);
    },

    /* ---------------- 火炉 ---------------- */
    furnaceInfo: function () {
      var r = run(), f = r.furnace;
      var route = f.route && BAL.furnace.routes[f.route];
      var boost = f.boost || 0;
      var betaMul = (route ? route.betaMul : 1) + boost;
      var coin = BAL.furnace.costCoin(f.lv);
      var discount = r.flags && r.flags.furnaceDiscount ? r.flags.furnaceDiscount : 0;
      coin = Math.round(coin * (1 - discount));
      return {
        level: f.lv,
        route: f.route,
        lit: f.lit,
        temp: r.temp,
        tempMax: BAL.temp.litTemp(f.lv, f.route),
        betaMul: betaMul,
        dailyBeta: BAL.beta.daily(f.lv) * betaMul,
        fuelPerPhase: BAL.temp.fuelCost(r.phase, f.lv, f.route),
        costCoin: coin,
        costEnergy: BAL.furnace.costEnergy(f.lv),
        discount: discount,
        nextTemp: BAL.furnace.tempBase(f.lv + 1),
        emberDays: f.emberDays || 0
      };
    },

    upgradeFurnace: function () {
      var r = run(), f = r.furnace;
      if (f.lv >= BAL.furnace.maxLv) return { ok: false, msg: '火炉已到本版本上限。' };
      var info = this.furnaceInfo();
      var cost = { coin: info.costCoin, energy: info.costEnergy };
      if (!this.canPay(cost)) return { ok: false, msg: '雪币或系统能量不够。' };
      this.spend(cost);
      if (r.flags.furnaceDiscount) delete r.flags.furnaceDiscount;
      f.lv++;
      this.addBeta(BAL.beta.perFurnaceLevel, '火炉升级');
      r.temp = Math.max(r.temp, BAL.furnace.tempBase(f.lv));
      f.lit = true;
      DY.Save.addLog('火炉升到 Lv.' + f.lv + '。β +' + BAL.beta.perFurnaceLevel + '，温度上限 ' + BAL.temp.litTemp(f.lv, f.route) + '°C。', 'furnace');
      this.unlockTabs();
      DY.Save.save();
      DY.Bus.emit('furnace:change', f);
      DY.Audio.sfx('skill');
      return { ok: true, msg: '火炉 Lv.' + f.lv + '。β +' + BAL.beta.perFurnaceLevel + '。' };
    },

    chooseFurnaceRoute: function (routeKey) {
      var r = run(), f = r.furnace;
      if (r.beta < BAL.furnace.routeUnlockBeta) return { ok: false, msg: 'β ' + BAL.furnace.routeUnlockBeta + ' 后才可选路线。' };
      if (f.route) return { ok: false, msg: '路线已经定了。' };
      if (!BAL.furnace.routes[routeKey]) return { ok: false, msg: '未知路线。' };
      f.route = routeKey;
      DY.Save.addLog('火炉路线确定：' + BAL.furnace.routes[routeKey].name + '。', 'furnace');
      DY.Save.save();
      return { ok: true, msg: '火炉路线：' + BAL.furnace.routes[routeKey].name };
    },

    buyFuel: function (n, cost) {
      n = n || 5;
      cost = cost == null ? 30 : cost;
      if (res().coin < cost) return { ok: false, msg: '雪币不够。' };
      this.addCoin(-cost, true);
      this.addFuel(n);
      var run0 = run();
      if (!run0.furnace.lit) {
        run0.furnace.lit = true;
        run0.temp = BAL.temp.litTemp(run0.furnace.lv, run0.furnace.route);
      }
      DY.Save.addLog('添柴：+' + n + ' 柴火，-' + cost + ' 雪币。', 'furnace');
      DY.Save.save();
      DY.Bus.emit('furnace:change', run0.furnace);
      this.refreshTasks();
      return { ok: true, msg: '添了 ' + n + ' 根柴。' };
    },

    lightFurnace: function () {
      var r = run(), f = r.furnace;
      if (res().fuel < 1 && !r.flags.eternalFuel) return { ok: false, msg: '没有柴火了。' };
      if (!r.flags.eternalFuel) this.addFuel(-1);
      f.lit = true;
      r.temp = BAL.temp.litTemp(f.lv, f.route);
      DY.Save.addLog('火炉点着了。屋里回到 ' + Math.round(r.temp) + '°C。', 'furnace');
      DY.Audio.sfx('fire');
      DY.Save.save();
      DY.Bus.emit('furnace:change', f);
      return { ok: true, msg: '火炉点着了。温度 ' + Math.round(r.temp) + '°C。' };
    },

    phaseBegin: function (phase) {
      var r = run(), f = r.furnace;
      var info = this.furnaceInfo();
      var cost = r.flags.eternalFuel ? 0 : BAL.temp.fuelCost(phase, f.lv, f.route);
      if (f.lit && !r.flags.eternalFuel) {
        if (res().fuel >= cost) this.addFuel(-cost);
        else {
          res().fuel = 0;
          f.lit = false;
          r.temp = Math.max(0, r.temp - 4);
          DY.UI.toast('柴火不够，火炉灭了。屋里的温度在往下掉。', 'blood');
        }
      }
      if (f.lit) {
        r.temp = BAL.temp.litTemp(f.lv, f.route);
      } else {
        r.temp = Math.max(0, r.temp - 2);
      }
      // 周卡：每天 30 雪币
      if (r.flags.weekCard && r.flags.weeklyUntil && r.day <= r.flags.weeklyUntil) {
        var key = 'weekly_' + r.day;
        if (!r.flags[key]) {
          r.flags[key] = true;
          this.addCoin(30, true);
          DY.UI.toast('周卡发放：雪币 +30。', 'gold');
        }
      }
      if (r.temp < BAL.temp.comfort) {
        r.happiness = Math.max(0, r.happiness - 1);
      }
      f.lit = r.temp >= 6 && f.lit;
      DY.Save.addLog('进入 ' + DY.Game.phaseLabel(phase) + '：温度 ' + Math.round(r.temp) + '°C，柴火 ' + res().fuel + '。', 'day');
      DY.Save.save();
      DY.Bus.emit('phase:change', phase);
      DY.Bus.emit('hud:refresh');
    },

    shouldRaid: function () {
      var r = run();
      if (r.flags.raidDoneToday) return false;
      return r.beta >= BAL.diff.firstRaidBeta;
    },

    nextDay: function () {
      var r = run();
      if (r.furnace.lit) {
        var info = this.furnaceInfo();
        this.addBeta(info.dailyBeta, '火炉一夜');
        r.flags.furnaceNights = (r.flags.furnaceNights || 0) + 1;
      }
      r.day++;
      r.phase = 'morning';
      r.flags.raidDoneToday = false;
      r.flags.meatHunted = r.flags.meatHunted || 0;
      r._dayStats = { served: 0, tested: 0, poisonsSold: 0, coinEarned: 0 };
      if (r.furnace.emberDays > 0) r.furnace.emberDays--;
      DY.Save.addLog('第 ' + r.day + ' 天。' + (r.beta >= 60 ? '系统把「暖冬计划」标成了每日任务。' : '窗外的雪没有停。'), 'day');
      DY.Save.save();
      DY.Bus.emit('day:change', r.day);
      this.refreshTasks();
      return r.day;
    },

    startDay: function () {
      var r = run();
      r._dayStats = r._dayStats || { served: 0, tested: 0, poisonsSold: 0, coinEarned: 0 };
      this.refreshTasks();
      DY.Save.save();
    },

    /* ---------------- 寒毒 / 肉 ---------------- */
    makeMeat: function (n, source) {
      var r = run();
      var phase = BAL.beta.phaseOf(r.beta);
      var chance = BAL.poison.baseChance + phase * BAL.poison.perPhase;
      var out = [];
      for (var i = 0; i < (n || 1); i++) {
        r.lastMeatId = (r.lastMeatId || 0) + 1;
        var m = {
          id: r.lastMeatId,
          weight: 1,
          poison: Math.random() < chance,
          tested: false,
          source: source || 'forest'
        };
        r.meat.push(m);
        out.push(m);
      }
      r.flags.meatHunted = (r.flags.meatHunted || 0) + (n || 1);
      r.stats.hunts = r.stats.hunts || 0;
      DY.Save.save();
      DY.Bus.emit('meat:change', r.meat);
      return out;
    },

    testMeat: function (idx) {
      var r = run();
      var m = r.meat[idx];
      if (!m) return { ok: false, msg: '没有这块肉。' };
      if (m.tested) return { ok: false, msg: '已经检测过了。' };
      if (res().paper >= 1) {
        this.addPaper(-1);
      } else if (res().coin >= BAL.prices.detectCoin) {
        this.addCoin(-BAL.prices.detectCoin);
      } else {
        return { ok: false, msg: '没有试纸，也没有足够的雪币。' };
      }
      m.tested = true;
      r.stats.tested = (r.stats.tested || 0) + 1;
      r._dayStats.tested = (r._dayStats.tested || 0) + 1;
      DY.Save.addLog('检测肉 #' + m.id + '：' + (m.poison ? '寒毒阳性。' : '安全。'), 'cold');
      DY.Save.save();
      DY.Bus.emit('meat:tested', m);
      this.refreshTasks();
      return { ok: true, poison: m.poison, msg: m.poison ? '试纸变成青绿色。这块肉不能卖。' : '试纸没有变色。安全。' };
    },

    /* ---------------- 上菜 / 暴起 ---------------- */
    serveGuest: function (g, dishId, meatIdx) {
      var r = run();
      var guest = g.data;
      var dishes = DY.Data.items.dishes;
      var dish = dishes[dishId] || dishes.soup;
      var meat = null;
      if (meatIdx >= 0 && r.meat[meatIdx]) meat = r.meat[meatIdx];
      var downgraded = false;
      if (dish.meat && !meat) {
        dish = dishes.soup;
        downgraded = true;
      }
      if (meat) r.meat.splice(meatIdx, 1);
      var poisoned = !!(meat && meat.poison);
      var sens = (guest.order && guest.order.poisonSensitive) || 1;
      var rageChance = poisoned
        ? Math.min(0.96, BAL.poison.rageBase + r.beta * BAL.poison.rageBeta + (sens - 1) * 0.28)
        : 0;
      var pay = dish.price + (downgraded ? 0 : Math.round(r.happiness / 25));
      if (guest.generic) pay = Math.round(pay * 0.9);

      var rage = poisoned && Math.random() < rageChance;
      if (rage) {
        r.happiness = Math.max(0, r.happiness - 8);
        r.poisonIncidents = (r.poisonIncidents || 0) + 1;
        r._dayStats.poisonsSold = (r._dayStats.poisonsSold || 0) + 1;
        r.stats.poisonsSold = (r.stats.poisonsSold || 0) + 1;
        this.addBeta(BAL.beta.poisonReward, '客人暴起');
        DY.Save.addLog('客人 ' + guest.name + ' 吃下含毒肉，当场暴起。系统把这记为一次「有效互动」。', 'cold');
        DY.Save.save();
        DY.Audio.sfx('rage');
        return {
          ok: true, rage: true, poisoned: true, satisfied: false, pay: 0,
          msg: '寒毒发作了。' + guest.name + ' 的眼睛开始发红。'
        };
      }

      // 满意结算
      var satisfied = !downgraded || guest.id === 'zhoupo';
      var tip = satisfied ? Math.max(0, Math.round(r.happiness / 30)) : 0;
      var total = pay + tip;
      this.addCoin(total, true);
      r.stats.served = (r.stats.served || 0) + 1;
      r._dayStats.served = (r._dayStats.served || 0) + 1;
      r.happiness = Math.min(100, r.happiness + (satisfied ? 3 : -2));
      this.addBeta(satisfied ? BAL.beta.guestSatisfied : BAL.beta.guestAngry, '客人');
      var rec = r.guests[guest.id] = r.guests[guest.id] || { visits: 0, satisfied: 0, angry: 0, done: false };
      rec.visits++;
      rec.lastDay = r.day;
      if (satisfied) { rec.satisfied++; rec.done = true; } else rec.angry++;
      r.flags['met_' + guest.id] = true;
      if (guest.id === 'laoyue' && satisfied) r.flags.met_laoyue = true;
      if (guest.id === 'zhoupo' && (dish.id === 'soup' || !dish.meat)) {
        r.flags.zhoupo_clean = true;
        this.addTruth('truth_02', '周婆');
      }
      if (guest.id === 'xiaoman' && satisfied) {
        r.flags.met_xiaoman = true;
        r.flags.xiaoman_drawing = true;
        this.addTruth('truth_03', '小满');
      }
      if (poisoned) {
        r._dayStats.poisonsSold = (r._dayStats.poisonsSold || 0) + 1;
        r.stats.poisonsSold = (r.stats.poisonsSold || 0) + 1;
        r.happiness = Math.max(0, r.happiness - 3);
        DY.Save.addLog(guest.name + ' 吃下了含毒肉，但寒毒没有发作。他走了。', 'cold');
      }
      if (guest.truthFlag && !r.truth) this.addTruth(guest.truthFlag, guest.name);
      DY.Save.addLog(guest.name + ' 满意离开。+' + total + ' 雪币，β +' + BAL.beta.guestSatisfied + '。', 'guest');
      this.refreshTasks();
      DY.Save.save();
      DY.Audio.sfx('coin');
      return {
        ok: true, rage: false, poisoned: poisoned, satisfied: satisfied, pay: total,
        msg: (satisfied ? guest.name + ' 满意了。' : guest.name + ' 没说什么。') + ' +' + total + ' 雪币' +
          (downgraded ? '（没肉，只能做汤）' : '')
      };
    },

    resolveRage: function (g, action) {
      var r = run();
      var guest = g.data;
      if (action === 'soothe') {
        if (res().medicine >= 1) this.addMedicine(-1);
        else if (res().coin >= BAL.prices.soothe) this.addCoin(-BAL.prices.soothe);
        else return { ok: false, msg: '没有药剂，也没有 35 雪币。' };
        r.happiness = Math.min(100, r.happiness + 4);
        r.flags['rage_soothed_' + guest.id] = true;
        DY.Save.addLog('你按住了 ' + guest.name + '，把药剂灌进去。寒毒退了。', 'cold');
        DY.Save.save();
        return { ok: true, msg: '寒毒退了下去。' + guest.name + ' 在你店里坐到天亮。' };
      }
      if (action === 'compensate') {
        if (res().coin < BAL.prices.compensate) return { ok: false, msg: '雪币不够赔偿。' };
        this.addCoin(-BAL.prices.compensate);
        r.happiness = Math.max(0, r.happiness - 3);
        r.flags['rage_paid_' + guest.id] = true;
        DY.Save.addLog('你赔了钱，把 ' + guest.name + ' 送出店门。', 'cold');
        DY.Save.save();
        return { ok: true, msg: '钱赔了。人走了。店里的味道还没散。' };
      }
      return { ok: false, msg: '未知处理方式。' };
    },

    addTruth: function (id, source) {
      if (!id) return;
      var r = run();
      if (r.truth.indexOf(id) >= 0) return;
      if (!DY.Data.endings.truthById[id]) return;
      r.truth.push(id);
      var t = DY.Data.endings.truthById[id];
      DY.Save.addLog('真相旗标解锁：' + t.name + '（' + (source || t.source) + '）——' + t.desc, 'truth');
      DY.UI.toast('真相旗标：' + t.name, 'poison', 3400);
      DY.Audio.sfx('legendary');
      DY.Save.save();
      DY.Bus.emit('truth:unlock', id);
      this.refreshTasks();
    },

    addFlag: function (k, v) {
      run().flags[k] = v;
      DY.Save.save();
      this.refreshTasks();
    },

    /* ---------------- 任务 / 商店 ---------------- */
    /* ---------------- 任务队列：同时只挂 1~2 个，完成后自动下发 ---------------- */
    ensureTaskQueue: function () {
      var r = run();
      if (!r.tasks || typeof r.tasks !== 'object' || Array.isArray(r.tasks)) r.tasks = {};
      if (!Array.isArray(r.tasks.active)) r.tasks.active = [];
      if (!r.tasks.issued) r.tasks.issued = {};
      if (!r.tasks.completed) r.tasks.completed = {};
      var T = DY.Data.tasks;
      var pool = (T.main || []).concat(T.hidden || [], T.daily || []);
      while (r.tasks.active.length < 2) {
        var pick = null;
        for (var i = 0; i < pool.length; i++) {
          var t = pool[i];
          if (!t) continue;
          if (!r.tasks.issued[t.id] && !r.tasks.completed[t.id]) { pick = t; break; }
        }
        if (!pick) break;
        r.tasks.active.push(pick.id);
        r.tasks.issued[pick.id] = true;
      }
      return r.tasks.active.slice();
    },

    activeTasks: function () {
      this.ensureTaskQueue();
      var r = run();
      var by = DY.Data.tasks.byId || {};
      var list = r.tasks.active.map(function (id) { return by[id]; }).filter(Boolean);
      if (r.resources.fuel < 3 || (!r.furnace.lit && r.resources.fuel < 5)) {
        list.unshift({
          id: 'urgent_fuel', name: '增加柴火', type: 'urgent', urgent: true,
          desc: '火炉快没柴了。系统把这条硬塞进了任务清单。',
          hint: '剩余柴火 ' + r.resources.fuel + ' / 3',
          reward: null, cond: function () { return false; }
        });
      }
      return list;
    },

    tickTasks: function (silent) {
      if (this._ticking) return;
      this._ticking = true;
      try {
        this.ensureTaskQueue();
        var r = run();
        var by = DY.Data.tasks.byId || {};
        var changed = false;
        var self = this;
        r.tasks.active.slice().forEach(function (id) {
          var t = by[id];
          if (!t) return;
          var done = false;
          try { done = !!t.cond(r); } catch (e) { done = false; }
          if (!done) return;
          r.tasks.completed[id] = true;
          r.tasks.active = r.tasks.active.filter(function (x) { return x !== id; });
          self.grant(t.reward || {});
          DY.Save.addLog('任务完成：' + t.name + '。奖励已自动发放，新任务下发中。', 'task');
          if (!silent) DY.UI.toast('任务完成：' + t.name + ' · 奖励已发放', 'gold', 3000);
          changed = true;
        });
        if (changed) {
          this.ensureTaskQueue();
          DY.Save.save();
          DY.Bus.emit('tasks:refresh');
        }
      } finally {
        this._ticking = false;
      }
    },

    taskState: function (id) {
      var r = run();
      if (!r.tasks) this.ensureTaskQueue();
      if (r.tasks.completed && r.tasks.completed[id]) return 'claimed';
      if (r.tasks.active && r.tasks.active.indexOf(id) >= 0) {
        var t = DY.Data.tasks.byId[id];
        try { return (t && t.cond(r)) ? 'done' : 'active'; } catch (e) { return 'active'; }
      }
      return 'active';
    },

    claimTask: function (id) {
      var t = DY.Data.tasks.byId[id];
      if (!t) return { ok: false, msg: '任务不存在。' };
      return { ok: false, msg: '任务完成后会自动发放奖励并下发新任务。' };
    },

    grant: function (reward) {
      reward = reward || {};
      if (reward.coin) this.addCoin(reward.coin, true);
      if (reward.energy) this.addEnergy(reward.energy);
      if (reward.rare) this.addRare(reward.rare);
      if (reward.fuel) this.addFuel(reward.fuel);
      if (reward.paper) this.addPaper(reward.paper);
      if (reward.medicine) this.addMedicine(reward.medicine);
      if (reward.beta) this.addBeta(reward.beta, '奖励');
    },

    refreshTasks: function () {
      DY.Data.tasks.ensureDaily(run());
      this.tickTasks(true);
      DY.Bus.emit('tasks:refresh');
    },

    buyShopItem: function (id) {
      var item = DY.Data.items.shop.filter(function (s) { return s.id === id; })[0];
      if (!item) return { ok: false, msg: '没有这件货。' };
      if (!this.spend(item.cost)) return { ok: false, msg: '余额不够。' };
      var e = item.effect || {};
      if (e.fuel) this.addFuel(e.fuel);
      if (e.paper) this.addPaper(e.paper);
      if (e.medicine) this.addMedicine(e.medicine);
      if (e.energy) this.addEnergy(e.energy);
      if (e.rare) this.addRare(e.rare);
      if (e.furniturePart) {
        var r = run();
        r.flags.furnitureParts = (r.flags.furnitureParts || 0) + 1;
        r.furniture = r.furniture || {};
      }
      if (e.decor) {
        run().decor[e.decor] = true;
        this.addBeta(BAL.beta.decor, '装饰');
      }
      if (e.logTruth) {
        var r2 = run();
        r2.flags.garble_bonus = Math.min(3, (r2.flags.garble_bonus || 0) + 1);
        this.addTruth('truth_01', '日志残片');
      }
      DY.Save.addLog('购买系统物资：' + item.name, 'shop');
      DY.Save.save();
      DY.Bus.emit('resource:change', res());
      return { ok: true, msg: '已购买：' + item.name };
    },

    /* ---------------- 修复 ---------------- */
    repairCost: function () {
      var r = run();
      var broken = 0, damaged = 0;
      Object.keys(r.furniture).forEach(function (k) {
        var hp = r.furniture[k].hp;
        if (hp <= 0) broken++;
        else if (hp < 100) damaged++;
      });
      return { broken: broken, damaged: damaged, cost: broken * 40 + damaged * 15 };
    },

    repairAll: function () {
      var r = run();
      var c = this.repairCost();
      if (!c.broken && !c.damaged) return { ok: false, msg: '家具都还好好的。' };
      if (!this.spend({ coin: c.cost })) return { ok: false, msg: '修复需要 ' + c.cost + ' 雪币。' };
      Object.keys(r.furniture).forEach(function (k) { r.furniture[k].hp = 100; });
      DY.Save.addLog('修复家具 ' + (c.broken + c.damaged) + ' 件，花费 ' + c.cost + ' 雪币。', 'day');
      DY.Save.save();
      if (DY.Store) DY.Store.repairVisuals();
      return { ok: true, msg: '家具修好了。花费 ' + c.cost + ' 雪币。' };
    },

    /* ---------------- 战斗结算 ---------------- */
    applyBattleRewards: function (result, mode) {
      if (!result) return;
      var r = run();
      r.stats.battles = (r.stats.battles || 0) + 1;
      var win = !!result.win;
      if (win) r.stats.wins = (r.stats.wins || 0) + 1;
      var mul = win ? 1 : 0.5;
      if (result.coins) this.addCoin(Math.round(result.coins * mul), true);
      if (result.rare) this.addRare(Math.round(result.rare * mul));
      if (result.fuel) this.addFuel(Math.round(result.fuel * mul));
      if (result.meat) this.makeMeat(Math.round(result.meat * mul), mode === 'hunt' ? 'forest' : 'battle');
      // 战斗模块的 beta 字段可能回传的是本局难度 β（历史值）；奖励只取小额度
      if (result.beta) this.addBeta(Math.min(mode === 'hunt' ? 2 : 3, Math.max(0, result.beta)), mode === 'hunt' ? '狩猎' : '夜袭');
      if (win) {
        r.flags.raidDoneToday = true;
        r.flags.raid_survived = true;
        this.addBeta(BAL.beta.battleWin, '战斗胜利');
      } else {
        r.happiness = Math.max(0, r.happiness - 4);
      }
      r.stats.rescues = (r.stats.rescues || 0) + (result.rescues || 0);
      if (result.rescues) r.flags.rescued = (r.flags.rescued || 0) + result.rescues;
      if (result.damage) r.happiness = Math.max(0, r.happiness - Math.min(8, result.damage));
      DY.Save.addLog((mode === 'hunt' ? '森林狩猎' : '夜袭') + '：' + (win ? '守住了。' : '没守住。') +
        ' 击杀 ' + (result.kills || 0) + '，救助 ' + (result.rescues || 0) + '。', 'battle');
      DY.Save.save();
      DY.Bus.emit('battle:end', result);
      this.refreshTasks();
      return { win: win, coins: result.coins || 0 };
    },

    /* ---------------- 抽卡发奖 ---------------- */
    grantGacha: function (item) {
      if (!item) return { ok: false, text: '空奖池' };
      var effect = item.effect || {};
      var r = run();
      r.gacha = r.gacha || { pity: 0, legendaryPity: 0, total: 0, history: [] };
      var dup = !!(r.flags['got_' + item.id]);
      var text = item.name;
      if (dup) {
        var back = BAL.gacha.duplicateCoin[item.rarity] || 8;
        this.addCoin(back, true);
        text = item.name + '（重复，分解为 ' + back + ' 雪币）';
      } else {
        r.flags['got_' + item.id] = true;
        text = item.name;
      }
      if (!dup) {
        if (effect.coin) this.addCoin(effect.coin, true);
        if (effect.fuel) this.addFuel(effect.fuel);
        if (effect.paper) this.addPaper(effect.paper);
        if (effect.rare) this.addRare(effect.rare);
        if (effect.meat) this.makeMeat(effect.meat, 'gacha');
        if (effect.medicine) this.addMedicine(effect.medicine);
        if (effect.energy) this.addEnergy(effect.energy);
        if (effect.emberDays) {
          r.furnace.emberDays = (r.furnace.emberDays || 0) + effect.emberDays;
          r.furnace.boost = (r.furnace.boost || 0) + (effect.furnaceBoost || 0);
        }
        if (effect.furnaceDiscount) r.flags.furnaceDiscount = effect.furnaceDiscount;
        if (effect.furniturePart) r.flags.furnitureParts = (r.flags.furnitureParts || 0) + 1;
        if (effect.purify) r.flags.purifyCount = (r.flags.purifyCount || 0) + 1;
        if (effect.gift) r.flags.giftCount = (r.flags.giftCount || 0) + 1;
        if (effect.eternalFuel) r.flags.eternalFuel = true;
        if (effect.coreShard) r.flags.coreShard = true;
        if (effect.beta) this.addBeta(effect.beta, '抽卡');
        if (effect.decor) {
          r.decor[effect.decor] = true;
          this.addBeta(BAL.beta.decor, '装饰');
        }
        if (effect.truthHint) r.flags.garble_bonus = Math.min(3, (r.flags.garble_bonus || 0) + 1);
        if (effect.glitch) {
          r.flags.glitch = (r.flags.glitch || 0) + 1;
          r.flags.garble_bonus = Math.min(3, (r.flags.garble_bonus || 0) + 0.5);
        }
      }
      r.gacha.history.unshift({ id: item.id, name: item.name, rarity: item.rarity, at: Date.now() });
      if (r.gacha.history.length > 40) r.gacha.history.length = 40;
      DY.Save.save();
      return { ok: true, text: text, duplicate: dup };
    },

    /* ---------------- 结局 ---------------- */
    endingOptions: function () {
      var r = run();
      return DY.Data.endings.choices.map(function (c) {
        var st = DY.Data.endings.optionState(c.id, r);
        return { id: c.id, title: c.title, sub: c.sub, desc: c.desc, warn: c.warn, enabled: st.enabled, progress: st.progress, reason: st.reason };
      });
    },

    chooseEnding: function (choice) {
      var r = run();
      var resv = DY.Data.endings.resolve(choice, r);
      r.ending = resv.ending.id;
      DY.Save.addLog('最终抉择：' + (choice === 'plan' ? '启动暖冬计划' : (choice === 'close' ? '关闭系统' : (choice === 'disable' ? '停用系统' : '卸载系统'))) + '。结局：' + resv.ending.name, 'ending');
      DY.Save.save(true);
      DY.UI.clearOverlays();
      DY.Audio.sfx(choice === 'plan' ? 'lose' : (resv.kind === 'perfect' ? 'legendary' : 'win'));
      if (DY.Game && DY.Game.showEnding) DY.Game.showEnding(resv.ending);
      return resv;
    }
  };

  DY.Economy = Eco;
})();
