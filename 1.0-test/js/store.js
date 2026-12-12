/* =========================================================
   冬夜 · 造神计划 — 店铺
   6×6 等距店铺：移动 / 客人 / 火炉 / 检测 / 上菜 / 日流程 / 序章
   ========================================================= */
(function () {
  'use strict';
  window.DY = window.DY || {};
  var DY = window.DY;
  var U = DY.U, Iso = DY.Iso, Sprites = DY.Sprites;
  var COLS = 6, ROWS = 6, FLOOR_TOP = 150;

  /* 家具布局（gx/gy 为格子坐标，w/h 为占地） */
  var FURNITURE = [
    { id: 'research', name: '研究台', kind: 'research', gx: 0, gy: 0, w: 1, h: 1, bodyH: 46, interact: 'research' },
    { id: 'counter', name: '柜台', kind: 'counter', gx: 3, gy: 0, w: 2, h: 1, bodyH: 50, interact: 'counter' },
    { id: 'detect', name: '检测台', kind: 'detect', gx: 0, gy: 3, w: 1, h: 1, bodyH: 46, interact: 'detect' }
  ];

  var SEATS = [
    { id: 's1', gx: 1, gy: 5 },
    { id: 's2', gx: 0, gy: 4 },
    { id: 's3', gx: 2, gy: 3 },
    { id: 's4', gx: 4, gy: 3 }
  ];

  var Store = {
    root: null,
    scene: null,
    room: null,
    tileEls: {},
    propEls: {},
    player: { gx: 3, gy: 2, el: null, path: [], busy: false },
    guests: [],
    near: null,
    _keyLock: false,
    _seatUsed: {},
    hooks: {},
    _proStep: 0,
    _proState: null,
    _anim: {},

    /* ---------------- 初始化 ---------------- */
    init: function () {
      this.root = document.getElementById('storeRoot');
      if (!this.root) return;
      this.build();
      this.bindInput();
      window.addEventListener('resize', this._onResize.bind(this));
      this._onResize();
      this.root.addEventListener('mousedown', function (e) {
        // 点击空白处：清除 near
      });
    },

    build: function () {
      var self = this;
      this.root.innerHTML = '';
      this.scene = U.el('div', 'store-scene');
      var weather = U.el('div', 'store-weather');
      var stage = U.el('div', 'room-stage');
      var room = U.el('div', 'room');
      room.innerHTML =
        '<div class="wall wall-left"></div>' +
        '<div class="wall wall-right"></div>' +
        '<div class="floor"><div class="floor-glow"></div><div class="cold-edge"></div></div>' +
        '<div class="store-cold-overlay"></div>';

      this.room = room;
      this.stage = stage;
      this.floorEl = room.querySelector('.floor');

      /* 地砖 */
      for (var gy = 0; gy < ROWS; gy++) {
        for (var gx = 0; gx < COLS; gx++) {
          var c = Iso.center(gx, gy, COLS, ROWS);
          var t = U.el('div', 'tile walk' + ((gx + gy) % 2 ? ' alt' : ''));
          t.style.left = (c.x - Iso.TW / 2) + 'px';
          t.style.top = (c.y - Iso.TH / 2) + 'px';
          t.dataset.gx = gx; t.dataset.gy = gy;
          this.floorEl.appendChild(t);
          this.tileEls[gx + ',' + gy] = t;
        }
      }

      /* 家具 */
      FURNITURE.forEach(function (f) { self.buildProp(f); });

      /* 玩家与客人层 */
      this.actorLayer = U.el('div', 'actor-layer');
      this.actorLayer.style.cssText = 'position:absolute;inset:0;z-index:30;pointer-events:none';
      room.appendChild(this.actorLayer);

      stage.appendChild(room);
      var tip = U.el('div', 'store-tip');
      tip.id = 'storeTip';
      this.tipEl = tip;
      var actions = U.el('div', 'store-actions');
      actions.id = 'storeActions';
      this.actionsEl = actions;

      /* 火炉参数卡（不再有火炉实体） */
      var fc = U.el('div', 'furnace-side');
      fc.innerHTML =
        '<div class="fs-head"><span>火炉</span><b data-fs-lv>Lv.1</b></div>' +
        '<div class="fs-row"><span>温度</span><b data-fs-temp>12°C</b></div>' +
        '<div class="fs-row"><span>柴火</span><b data-fs-fuel>8</b></div>' +
        '<div class="fs-actions">' +
        '  <button class="fs-btn fuel" data-fs-fuelbtn>增加柴火 <i>30 币 / +5</i></button>' +
        '  <button class="fs-btn ghost" data-fs-open>火炉详情</button>' +
        '</div>';
      this.furnaceCard = fc;
      this.scene.appendChild(fc);
      var self = this;
      fc.querySelector('[data-fs-fuelbtn]').addEventListener('click', function (e) {
        e.stopPropagation();
        var r = DY.Economy.buyFuel(5, 30);
        DY.UI.toast(r.msg, r.ok ? 'ember' : 'blood');
        if (r.ok) self.refresh();
      });
      fc.querySelector('[data-fs-open]').addEventListener('click', function (e) {
        e.stopPropagation();
        self.openFurnace();
      });

      this.scene.appendChild(weather);
      this.scene.appendChild(stage);
      this.scene.appendChild(tip);
      this.scene.appendChild(actions);
      this.root.appendChild(this.scene);

      this.refresh();
    },

    buildProp: function (f) {
      var bb = Iso.bbox(f.gx, f.gy, f.w, f.h, COLS, ROWS);
      var el = U.el('div', 'prop ' + f.kind);
      el.dataset.id = f.id;
      el.style.left = bb.x + 'px';
      el.style.top = (FLOOR_TOP + bb.y) + 'px';
      el.style.width = bb.w + 'px';
      el.style.height = (bb.h * 0.5 + f.bodyH) + 'px';
      el.style.zIndex = String(Iso.depth(f.gx, f.gy, f.w, f.h) * 10);
      var html = '<div class="p-shadow"></div><div class="p-top"></div>' +
        '<div class="p-body" style="top:' + (bb.h * 0.5) + 'px;height:' + f.bodyH + 'px"></div><div class="p-label">' + f.name + '</div>';
      if (f.kind === 'furnace') html += '<div class="p-glow"></div><div class="p-fire"></div><div class="p-chimney"></div>';
      if (f.kind === 'detect' || f.kind === 'research') html += '<div class="p-fx"></div>';
      el.innerHTML = html;
      this.room.appendChild(el);
      f.el = el;
      f.bb = bb;
      var self = this;
      el.addEventListener('click', function (e) {
        e.stopPropagation();
        self.interactProp(f);
      });
    },

    buildPlayer: function () {
      var el = U.el('div', 'actor player');
      el.innerHTML = '<div class="sprite">' + Sprites.playerSvg({}) + '</div>' +
        '<div class="nameplate">你 · 编号 07</div><div class="player-mark">07</div>';
      this.actorLayer.appendChild(el);
      this.player.el = el;
      this.placePlayer(false);
    },

    _onResize: function () {
      if (!this.stage) return;
      var z = Iso.fitScale(window.innerWidth, window.innerHeight);
      document.documentElement.style.setProperty('--store-scale', z);
      this.stage.style.setProperty('--z', z);
      this.positionFurnaceCard();
    },

    /* 让火炉参数卡始终落在左侧资源条下方，避免压住“试纸” */
    positionFurnaceCard: function () {
      if (!this.furnaceCard) return;
      if (window.innerWidth <= 820) {
        this.furnaceCard.style.top = '';
        return;
      }
      var rail = document.querySelector('.hud-bl');
      var top = 344;
      if (rail) {
        var r = rail.getBoundingClientRect();
        if (r && r.height > 0 && r.bottom > 0) top = Math.ceil(r.bottom + 14);
      }
      this.furnaceCard.style.top = top + 'px';
    },

    /* ---------------- 玩家移动 ---------------- */
    placePlayer: function (animate) {
      var c = Iso.center(this.player.gx, this.player.gy, COLS, ROWS);
      var el = this.player.el;
      if (!el) return;
      el.style.left = c.x + 'px';
      el.style.top = (FLOOR_TOP + c.y + 8) + 'px';
      el.style.zIndex = String((this.player.gx + this.player.gy) * 10 + 50);
    },

    setPlayer: function (gx, gy) {
      this.player.gx = gx;
      this.player.gy = gy;
      this.placePlayer(true);
      this.updateNear();
    },

    blocked: function (gx, gy) {
      if (gx < 0 || gy < 0 || gx >= COLS || gy >= ROWS) return true;
      for (var i = 0; i < FURNITURE.length; i++) {
        var f = FURNITURE[i];
        if (gx >= f.gx && gx < f.gx + f.w && gy >= f.gy && gy < f.gy + f.h) return true;
      }
      return false;
    },

    canWalk: function (gx, gy) {
      return !this.blocked(gx, gy) && !(gx === this.player.gx && gy === this.player.gy);
    },

    findPath: function (sx, sy, tx, ty) {
      if (this.blocked(tx, ty)) return null;
      var key = function (x, y) { return x + ',' + y; };
      var q = [{ x: sx, y: sy }];
      var seen = {}; seen[key(sx, sy)] = true;
      var prev = {};
      var dirs = [[-1, -1], [1, 1], [-1, 1], [1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
      while (q.length) {
        var cur = q.shift();
        if (cur.x === tx && cur.y === ty) {
          var path = [], k = key(tx, ty);
          path.push({ x: tx, y: ty });
          while (prev[k]) { k = prev[k]; var p = k.split(','); path.push({ x: +p[0], y: +p[1] }); }
          path.pop();
          return path.reverse();
        }
        for (var d = 0; d < dirs.length; d++) {
          var nx = cur.x + dirs[d][0], ny = cur.y + dirs[d][1];
          var nk = key(nx, ny);
          if (seen[nk] || this.blocked(nx, ny)) continue;
          seen[nk] = true;
          prev[nk] = key(cur.x, cur.y);
          q.push({ x: nx, y: ny });
        }
      }
      return null;
    },

    walkTo: function (gx, gy, cb) {
      if (DY.Game.paused) return;
      var self = this;
      if (this.blocked(gx, gy)) {
        // 点到家具：走近最近的可站格
        var near = this.nearestFree(gx, gy);
        if (!near) return;
        gx = near.gx; gy = near.gy;
      }
      var path = this.findPath(this.player.gx, this.player.gy, gx, gy);
      if (!path || !path.length) { if (cb) cb(); return; }
      this.player.path = path;
      this._walkCb = cb || null;
      if (this.player.busy) return;
      this._walkStep();
    },

    _walkStep: function () {
      var self = this;
      if (!this.player.path.length) {
        this.player.busy = false;
        var cb = this._walkCb; this._walkCb = null;
        if (cb) cb();
        return;
      }
      var next = this.player.path.shift();
      this.player.busy = true;
      this.setPlayer(next.x, next.y);
      setTimeout(function () { self._walkStep(); }, 145);
    },

    nearestFree: function (gx, gy) {
      var best = null, bd = 999;
      for (var y = 0; y < ROWS; y++) {
        for (var x = 0; x < COLS; x++) {
          if (this.blocked(x, y)) continue;
          var d = Math.abs(x - gx) + Math.abs(y - gy);
          if (d < bd) { bd = d; best = { gx: x, gy: y, d: d }; }
        }
      }
      return best;
    },

    tryGoProp: function (f) {
      if (DY.Game.paused) return;
      this.interactProp(f);
    },

    nearFreeOfFootprint: function (f) {
      var best = null, bd = 999;
      for (var y = 0; y < ROWS; y++) {
        for (var x = 0; x < COLS; x++) {
          if (this.blocked(x, y)) continue;
          var dx = Math.max(f.gx - x, 0, x - (f.gx + f.w - 1));
          var dy = Math.max(f.gy - y, 0, y - (f.gy + f.h - 1));
          var d = dx + dy;
          if (d < bd) { bd = d; best = { gx: x, gy: y }; }
        }
      }
      return best;
    },

    /* ---------------- 输入 ---------------- */
    bindInput: function () {
      // 点击式交互：不使用 WASD / E；保留空实现以兼容旧调用
    },

    /* ---------------- 交互邻近 ---------------- */
    updateNear: function () {
      if (this.tipEl) {
        this.tipEl.innerHTML = '点击客人 / 家具进行交互 · <kbd>M</kbd> 打开系统';
        this.tipEl.classList.add('show');
      }
    },

    interactNear: function () {
      DY.UI.toast('点击客人或家具即可交互。');
    },

    interactProp: function (f) {
      DY.Audio.sfx('ui');
      switch (f.interact) {
        case 'furnace': this.openFurnace(); break;
        case 'detect': this.openDetect(); break;
        case 'counter': this.openCounter(); break;
        case 'research':
          if (DY.Economy.getRun().beta < 25) DY.UI.toast('实验室还未解锁：β 25 后系统会开放研究台。');
          else DY.UI.toast('研究台：第 2 章开放。');
          break;
        case 'table':
          var g = this.guests.filter(function (x) { return x.stage !== 'leaving'; })[0];
          if (g) this.talkTo(g); else DY.UI.toast('桌子擦得很干净。等客人来坐。');
          break;
        case 'shelf': DY.UI.toast('货架：柴火 ' + DY.Economy.getRun().resources.fuel + ' · 检测试纸 ' + DY.Economy.getRun().resources.paper); break;
        case 'bed':
          DY.Save.save(true);
          DY.UI.toast('你靠着床沿坐了一会儿。进度已保存。', 'gold');
          break;
        case 'door': DY.UI.toast('门外风雪很大。今晚的客人还没来。'); break;
      }
    },

    isNearSeat: function () { return true; },

    /* ---------------- 火炉 ---------------- */
    openFurnace: function () {
      var self = this;
      var run = DY.Economy.getRun();
      var f = run.furnace, BAL = DY.Data.balance;
      var info = DY.Economy.furnaceInfo();
      var panel = U.el('div', 'panel furnace-panel');
      panel.style.width = 'min(92vw,520px)';
      var nextCost = BAL.furnace.costCoin(f.lv);
      panel.innerHTML =
        '<div class="panel-head"><div><h2 class="panel-title" style="font-size:22px">火炉</h2>' +
        '<div class="panel-sub">这座老炉子，是整间店唯一的心脏。</div></div>' +
        '<button class="btn ghost sm" data-close>关闭</button></div>' +
        '<div class="panel-body">' +
        '<div class="f-row"><span>等级</span><b>Lv.' + f.lv + ' / ' + BAL.furnace.maxLv + '</b></div>' +
        '<div class="f-row"><span>状态</span><b style="font-size:14px">' + (f.lit ? '燃烧中' : '冷着') + '</b></div>' +
        '<div class="f-row"><span>温度</span><b>' + Math.round(run.temp) + '°C</b></div>' +
        '<div class="f-row"><span>柴火</span><b>' + run.resources.fuel + '</b></div>' +
        '<div class="f-row"><span>β 转化</span><b>+' + (BAL.beta.daily(f.lv) * info.betaMul).toFixed(1) + ' / 日</b></div>' +
        '<div class="f-row"><span>升级消耗</span><b style="font-size:13px">' + nextCost + ' 雪币 · ' + BAL.furnace.costEnergy(f.lv) + ' 能量</b></div>' +
        (f.emberDays ? '<div class="f-row"><span>耐烧柴火</span><b style="font-size:13px">剩余 ' + f.emberDays + ' 天</b></div>' : '') +
        (f.route ? '<div class="f-route">火炉路线：' + BAL.furnace.routes[f.route].name + ' —— ' + BAL.furnace.routes[f.route].desc + '</div>' : '') +
        '<div class="f-actions">' +
        '<button class="btn primary" data-upgrade>升级火炉</button>' +
        '<button class="btn" data-light>' + (f.lit ? '添柴' : '点火') + '</button>' +
        '<button class="btn ghost" data-repair>修复家具</button>' +
        '</div>' +
        (f.lv < BAL.furnace.maxLv ? '<div class="f-route">每次升级 β +' + BAL.beta.perFurnaceLevel + '。桌椅与装饰只有 0.1 / 0.01 的微加成——β 不该靠摆家具涨。</div>' : '') +
        (f.lv >= BAL.furnace.maxLv ? '<div class="f-route">火炉已到本版本上限。再往上，要等第 2 章的炉心改造。</div>' : '') +
        '</div>';
      var close = function () { DY.UI.closeOverlay('furnace'); };
      panel.querySelector('[data-close]').onclick = close;
      panel.querySelector('[data-upgrade]').onclick = function () {
        var r = DY.Economy.upgradeFurnace();
        DY.UI.toast(r.msg, r.ok ? 'gold' : 'blood');
        if (r.ok) { close(); self.refresh(); self.openFurnace(); }
      };
      panel.querySelector('[data-light]').onclick = function () {
        var r = DY.Economy.lightFurnace();
        DY.UI.toast(r.msg, r.ok ? 'ember' : '');
        if (r.ok) { close(); self.refresh(); self.openFurnace(); }
      };
      panel.querySelector('[data-repair]').onclick = function () {
        var r = DY.Economy.repairAll();
        DY.UI.toast(r.msg, r.ok ? 'gold' : '');
        if (r.ok) { self.refresh(); close(); }
      };
      DY.UI.openOverlay('furnace', panel, {});
    },

    /* ---------------- 检测 ---------------- */
    openDetect: function () {
      var self = this;
      var run = DY.Economy.getRun();
      var BAL = DY.Data.balance;
      var panel = U.el('div', 'panel');
      panel.style.width = 'min(92vw,560px)';
      var build = function () {
        var rows = run.meat.length ? run.meat.map(function (m, i) {
          var state = m.tested ? (m.poison ? '<span class="poison">含寒毒</span>' : '<span class="ok" style="color:var(--ok)">安全</span>') : '<span class="muted">未检测</span>';
          return '<div class="f-row"><span>肉 #' + (i + 1) + ' · ' + (m.weight || 1) + ' 份</span>' +
            '<span style="display:flex;gap:8px;align-items:center">' + state +
            (m.tested ? '' : '<button class="btn sm ghost" data-test="' + i + '">检测</button>') +
            '</span></div>';
        }).join('') : '<div class="serve-empty">没有肉。去森林里打一点回来。</div>';
        panel.innerHTML =
          '<div class="panel-head"><div><h2 class="panel-title" style="font-size:22px">检测台</h2>' +
          '<div class="panel-sub">每块肉都可能是干净的，也可能不是。</div></div>' +
          '<button class="btn ghost sm" data-close>关闭</button></div>' +
          '<div class="panel-body">' +
          '<div class="row between" style="margin-bottom:10px"><span class="tag">试纸 ' + run.resources.paper + '</span>' +
          '<span class="tag gold">雪币 ' + run.resources.coin + '</span></div>' +
          rows +
          '<div class="f-route">检测消耗：优先消耗 1 张试纸，没有试纸时消耗 ' + BAL.prices.detectCoin + ' 雪币。检测后的肉会标出寒毒。</div>' +
          '</div>';
        var closeBtn = panel.querySelector('[data-close]');
        if (closeBtn) closeBtn.onclick = function () { DY.UI.closeOverlay('detect'); };
        U.qsa('[data-test]', panel).forEach(function (b) {
          b.onclick = function () {
            var r = DY.Economy.testMeat(+b.dataset.test);
            DY.UI.toast(r.msg, r.ok ? (r.poison ? 'poison' : 'gold') : 'blood');
            if (r.ok) { build(); self.refresh(); }
          };
        });
      };
      build();
      DY.UI.openOverlay('detect', panel, {});
    },

    /* ---------------- 柜台 ---------------- */
    openCounter: function () {
      var run = DY.Economy.getRun();
      DY.UI.toast('柜台：今日第 ' + run.day + ' 天 · 客人 ' + this.guests.length + ' 位 · 打烊前记得把火添上。', 'gold');
    },

    /* ---------------- 客人 ---------------- */
    planGuests: function () {
      var run = DY.Economy.getRun();
      var list = [];
      var G = DY.Data.guests;
      var day = run.day;
      var keyId = null;
      if (day === 1 && !run.flags.met_laoyue) keyId = 'laoyue';
      else if (day === 2 && !run.flags.met_zhoupo) keyId = 'zhoupo';
      else if (day === 3 && !run.flags.met_xiaoman) keyId = 'xiaoman';
      else if (!run.flags.met_laoyue) keyId = 'laoyue';
      if (keyId) list.push(G.byId[keyId]);
      var n = 1 + (day % 2);
      for (var i = 0; i < n; i++) {
        list.push(G.makeGeneric(day * 5 + i + (run.stats.served || 0)));
      }
      return list;
    },

    spawnGuest: function (data) {
      var self = this;
      var seat = SEATS.filter(function (s) { return !self._seatUsed[s.id]; })[0];
      if (!seat) return;
      this._seatUsed[seat.id] = true;
      var c = Iso.center(seat.gx, seat.gy, COLS, ROWS);
      var el = U.el('div', 'actor guest');
      el.innerHTML = '<div class="sprite">' + Sprites.guestSvg(data.kit, { beard: data.id === 'zhoupo' }) + '</div>' +
        '<div class="nameplate">' + data.name + ' · ' + data.title + '</div>' +
        '<div class="bubble">' + (data.generic ? '等热的' : '等你开口') + '</div>' +
        '<div class="status-dot"></div>';
      // 从门的位置走过来
      var doorC = Iso.center(4, 5, COLS, ROWS);
      el.style.left = doorC.x + 'px';
      el.style.top = (FLOOR_TOP + doorC.y + 8) + 'px';
      el.style.zIndex = String((seat.gx + seat.gy) * 10 + 45);
      this.actorLayer.appendChild(el);
      var g = { data: data, seat: seat, el: el, stage: 'arriving', rage: false };
      this.guests.push(g);
      el.addEventListener('click', function (e) {
        e.stopPropagation();
        self.talkTo(g);
      });
      setTimeout(function () {
        if (!el.parentNode) return;
        el.style.left = c.x + 'px';
        el.style.top = (FLOOR_TOP + c.y + 8) + 'px';
      }, 60);
      setTimeout(function () {
        g.stage = 'waiting';
        el.classList.remove('hidden');
        el.querySelector('.bubble').textContent = data.generic ? '想吃点热的' : '按 E 交谈';
        self.updateNear();
      }, 620);
      DY.Audio.sfx('door');
      DY.Bus.emit('guest:arrive', data);
      this.refreshActionBar();
      this.refresh();
    },

    talkTo: function (g) {
      if (!g || g.stage === 'leaving' || g.busy) return;
      if (g.stage === 'eating') { DY.UI.toast('客人正在吃。别催。'); return; }
      var self = this;
      var d = g.data;
      var lines = (d.lines && d.lines.greet) || ['……'];
      var script = {
        who: d.name, title: d.title, kit: d.kit, portrait: 'guest',
        lines: [
          { text: U.pick(lines) },
          { text: U.pick((d.lines && d.lines.order) || ['来点热的。']) }
        ]
      };
      var choices = [{ text: '上菜', value: 'serve' }];
      if (d.lines && d.lines.truth && !(DY.Economy.getRun().flags['truth_' + d.id])) {
        choices.push({ text: '先聊聊', value: 'talk' });
      }
      choices.push({ text: '请他离开', value: 'leave' });
      script.lines[1].choices = choices;
      if (!DY.UI.Dialog || !DY.UI.Dialog.play) {
        this.openServe(g);
        return;
      }
      DY.UI.Dialog.play(script).then(function (v) {
        if (v === 'talk') {
          self.truthTalk(g);
        } else if (v === 'leave') {
          self.leaveGuest(g, false);
        } else {
          self.openServe(g);
        }
      });
    },

    truthTalk: function (g) {
      var self = this;
      var d = g.data;
      var truthLine = U.pick(d.lines.truth || ['……']);
      var script = {
        who: d.name, title: d.title, kit: d.kit, portrait: 'guest',
        lines: [{ text: truthLine }]
      };
      if (DY.UI.Dialog) {
        DY.UI.Dialog.play(script).then(function () {
          DY.Economy.addFlag('truth_' + d.id, true);
          if (d.truthFlag) DY.Economy.addTruth(d.truthFlag, d.name);
          self.openServe(g);
        });
      } else {
        DY.Economy.addTruth(d.truthFlag, d.name);
        this.openServe(g);
      }
    },

    openServe: function (g) {
      var self = this;
      var run = DY.Economy.getRun();
      var dish = DY.Data.items.dishes[g.data.order.dish] || DY.Data.items.dishes.grill;
      var panel = U.el('div', 'panel');
      panel.style.width = 'min(92vw,540px)';
      var build = function () {
        var options = '', note = '';
        if (!dish.meat) {
          options = '<button class="serve-item" data-dish="' + dish.id + '">' +
            '<span class="si-name">' + dish.name + '</span><span class="si-meta">' + dish.price + ' 雪币 · 不用肉</span></button>';
          note = '客人点的是这道，直接上。';
        } else if (!run.meat.length) {
          options = '<button class="serve-item" data-soup="1">' +
            '<span class="si-name">雪夜热汤</span><span class="si-meta">15 雪币 · 不用肉</span></button>';
          note = '没有肉，只能先上一碗热汤。客人可能会失望，但总比空着锅强。';
        } else {
          options = run.meat.map(function (m, i) {
            var meta = m.tested ? (m.poison ? '已检测 · 含寒毒' : '已检测 · 安全') : '未检测 · 有风险';
            return '<button class="serve-item' + (m.tested && m.poison ? ' poison' : '') + '" data-meat="' + i + '">' +
              '<span class="si-name">' + dish.name + ' · 肉 #' + (i + 1) + '</span>' +
              '<span class="si-meta">' + meta + ' · ' + dish.price + ' 雪币</span></button>';
          }).join('');
          note = '未检测的肉直接下锅，客人吃出寒毒会当场暴起。检测台的试纸不多了。';
        }
        panel.innerHTML =
          '<div class="panel-head"><div><h2 class="panel-title" style="font-size:21px">上菜</h2>' +
          '<div class="panel-sub">' + g.data.name + ' 点了：' + dish.name + '</div></div>' +
          '<button class="btn ghost sm" data-close>再想想</button></div>' +
          '<div class="panel-body serve-body">' +
          '  <div class="serve-label">可上的菜</div>' +
          '  <div class="serve-list">' + options + '</div>' +
          '  <div class="serve-note">' + note + '</div>' +
          '</div>';
        panel.querySelector('[data-close]').onclick = function () { DY.UI.closeOverlay('serve'); };
        U.qsa('[data-meat]', panel).forEach(function (b) {
          b.onclick = function () { self.finishServe(g, dish.id, +b.dataset.meat); };
        });
        var soupBtn = panel.querySelector('[data-soup]');
        if (soupBtn) soupBtn.onclick = function () { self.finishServe(g, 'soup', -1); };
        var dishBtn = panel.querySelector('[data-dish]');
        if (dishBtn) dishBtn.onclick = function () { self.finishServe(g, dish.id, -1); };
      };
      build();
      DY.UI.openOverlay('serve', panel, {});
    },

    finishServe: function (g, dishId, meatIdx) {
      var self = this;
      var r = DY.Economy.serveGuest(g, dishId, meatIdx);
      DY.UI.closeOverlay('serve');
      if (!r.ok) { DY.UI.toast(r.msg, 'blood'); return; }
      g.stage = 'eating';
      if (g.el) g.el.querySelector('.bubble').textContent = '吃着';
      this.refresh();
      DY.Audio.sfx('buy');
      setTimeout(function () {
        if (r.rage) {
          self.openRage(g);
        } else {
          self.leaveGuest(g, r.satisfied);
          DY.UI.toast(r.msg, r.satisfied ? 'gold' : '');
          DY.Bus.emit('guest:served', { guest: g.data, result: r });
        }
      }, 1000);
    },

    openRage: function (g) {
      var self = this;
      var panel = U.el('div', 'panel');
      panel.style.width = 'min(92vw,500px)';
      panel.innerHTML =
        '<div class="panel-head"><div><h2 class="panel-title" style="font-size:21px;color:#eaa39c">客人暴起了</h2>' +
        '<div class="panel-sub">寒毒发作。红眼、抽搐、冷雾从嘴角冒出来。</div></div></div>' +
        '<div class="panel-body"><div class="f-route" style="border-color:var(--blood);color:#eaa39c">' +
        '客人的影子在炉光里拉长。你可以试着按住他，也可以让这间店再流一次血。</div>' +
        '<div class="col" style="margin-top:16px">' +
        '<button class="btn" data-act="soothe">安抚 · 用安神药剂压住寒毒</button>' +
        '<button class="btn ghost" data-act="compensate">赔偿 · 花钱把事按下来</button>' +
        '<button class="btn danger" data-act="fight">镇压 · 在店里打一场</button>' +
        '</div></div>';
      var close = function () { DY.UI.closeOverlay('rage'); };
      U.qsa('[data-act]', panel).forEach(function (b) {
        b.onclick = function () {
          var act = b.dataset.act;
          if (act === 'fight') {
            close();
            g.rage = true;
            if (self.hooks.onRage) self.hooks.onRage(g);
            else DY.UI.toast('战斗模块尚未就绪。', 'blood');
            return;
          }
          var r = DY.Economy.resolveRage(g, act);
          DY.UI.toast(r.msg, r.ok ? 'gold' : 'blood');
          if (r.ok) {
            close();
            self.leaveGuest(g, false);
            DY.Bus.emit('guest:rage', { guest: g.data, resolved: act });
          }
        };
      });
      DY.UI.openOverlay('rage', panel, { locked: true });
      DY.Audio.sfx('rage');
    },

    leaveGuest: function (g, satisfied) {
      if (!g || g.stage === 'leaving') return;
      g.stage = 'leaving';
      this._seatUsed[g.seat.id] = false;
      if (g.el) g.el.classList.add('leaving');
      var self = this;
      setTimeout(function () {
        if (g.el && g.el.parentNode) g.el.parentNode.removeChild(g.el);
        self.guests = self.guests.filter(function (x) { return x !== g; });
        self.updateNear();
        self.refreshActionBar();
      }, 650);
    },

    /* ---------------- 日流程 ---------------- */
    enter: function () {
      if (this.root) this.root.classList.remove('hidden');
      document.body.classList.remove('in-combat');
      DY.Game.state = 'store';
      this.refresh();
      this.startDayIfNeeded();
    },

    startDayIfNeeded: function () {
      var run = DY.Economy.getRun();
      if (run.prologue < 4) {
        this.refreshActionBar();
        // 只弹一次序章
        if (!this._proStarted) {
          this._proStarted = true;
          var self = this;
          setTimeout(function () { self.startPrologue(); }, 500);
        }
        return;
      }
      if (!this._dayStarted) {
        this._dayStarted = true;
        this.startDay();
      }
    },

    startDay: function () {
      this._dayStarted = true;
      this._seatUsed = {};
      // 清理残留客人
      this.guests.forEach(function (g) { if (g.el && g.el.parentNode) g.el.parentNode.removeChild(g.el); });
      this.guests = [];
      var run = DY.Economy.getRun();
      DY.Economy.startDay();
      this.refresh();
      DY.UI.toast('第 ' + run.day + ' 天 · ' + DY.Game.phaseLabel(run.phase), 'gold');
      DY.Bus.emit('day:change', run.day);
    },

    advancePhase: function () {
      var run = DY.Economy.getRun();
      if (run.prologue < 4) { this.startPrologue(); return; }
      var self = this;
      if (run.phase === 'morning') {
        run.phase = 'open';
        DY.Economy.phaseBegin('open');
        DY.Save.save();
        var queue = this.planGuests();
        queue.forEach(function (g, i) { setTimeout(function () { self.spawnGuest(g); }, 350 + i * 800); });
        DY.Audio.sfx('door');
        DY.UI.toast('开门。风雪和客人一起进来。', 'gold');
        this.refresh();
      } else if (run.phase === 'open') {
        run.phase = 'dusk';
        this.guests.forEach(function (g) { if (g.stage !== 'leaving') self.leaveGuest(g, false); });
        DY.Economy.phaseBegin('dusk');
        DY.Save.save();
        DY.UI.toast('打烊。屋里的热气还没散。', 'ice');
        this.refresh();
      } else if (run.phase === 'dusk') {
        run.phase = 'night';
        DY.Economy.phaseBegin('night');
        DY.Save.save();
        this.refresh();
        if (DY.Economy.shouldRaid()) {
          DY.UI.toast('寒尸来了。它们闻到了火。', 'blood');
          if (this.hooks.onRaid) this.hooks.onRaid({ beta: run.beta, reason: run.beta >= 60 ? 'nightly' : 'first' });
          else this.nextDay();
        } else {
          this.nextDay();
        }
      } else if (run.phase === 'night') {
        this.nextDay();
      }
    },

    nextDay: function () {
      this._dayStarted = false;
      DY.Economy.nextDay();
      this.startDay();
    },

    /* ---------------- 场景信息 ---------------- */
    getSceneInfo: function () {
      var run = DY.Economy.getRun();
      var risk = run.beta >= 50 ? '危险' : (run.beta >= 25 ? '警戒' : '安全');
      return {
        beta: run.beta, temp: Math.round(run.temp), phase: run.phase,
        risk: risk, raid: run.beta >= 15, day: run.day,
        forestLocked: run.beta < 5, forestLockReason: 'β 5 解锁森林'
      };
    },

    goForest: function () {
      DY.UI.clearOverlays();
      if (DY.Game.state !== 'store') return;
      if (DY.Game.paused) DY.Game.syncPause();
      var run = DY.Economy.getRun();
      if (run.beta < 5) { DY.UI.toast('森林还没解锁：β 5 之后系统才允许你离开店铺。', 'blood'); return; }
      if (run.phase === 'night') { DY.UI.toast('夜里不能去森林。', 'blood'); return; }
      if (DY.Game.gotoForest) DY.Game.gotoForest();
      else DY.UI.toast('森林模块尚未就绪。');
    },

    hide: function () {
      if (this.root) this.root.classList.add('hidden');
    },

    /* ---------------- 战斗上下文 / 损伤 ---------------- */
    getCombatContext: function () {
      var run = DY.Economy.getRun();
      return {
        room: { cols: COLS, rows: ROWS },
        obstacles: FURNITURE.map(function (f) {
          var st = (run.furniture[f.id] || {});
          return {
            id: f.id, name: f.name, gx: f.gx, gy: f.gy, w: f.w, h: f.h,
            hp: st.hp == null ? 100 : st.hp, maxHp: 100, kind: f.kind
          };
        }),
        protect: [{ id: 'furnace', gx: 2, gy: 2, w: 2, h: 2, kind: 'furnace' }],
        scale: this.stage ? this.stage.style.getPropertyValue('--z') : 0.8
      };
    },

    applyBattleResult: function (result) {
      if (!result) return;
      var run = DY.Economy.getRun();
      (result.storeDamage || []).forEach(function (d) {
        if (!d) return;
        run.furniture[d.id] = run.furniture[d.id] || { hp: 100 };
        run.furniture[d.id].hp = Math.max(0, d.hp);
        var f = FURNITURE.filter(function (x) { return x.id === d.id; })[0];
        if (f && f.el) f.el.classList.toggle('broken', run.furniture[d.id].hp <= 0);
      });
      if (result.damage) {
        run.happiness = Math.max(0, run.happiness - Math.min(10, result.damage));
      }
      DY.Save.save();
      this.refresh();
    },

    repairVisuals: function () {
      var run = DY.Economy.getRun();
      FURNITURE.forEach(function (f) {
        if (f.el) f.el.classList.toggle('broken', (run.furniture[f.id] || {}).hp <= 0);
      });
    },

    /* ---------------- 序章 ---------------- */
    startPrologue: function () {
      var run = DY.Economy.getRun();
      if (run.prologue >= 4) return;
      this._proStep = run.prologue || 0;
      this.showPrologueStep();
    },

    showPrologueStep: function () {
      var self = this;
      var step = DY.Data.balance.prologue[this._proStep];
      if (!step) { this.finishPrologue(); return; }
      var panel = U.el('div', 'panel pro-panel');
      panel.style.width = 'min(94vw,560px)';
      panel.innerHTML =
        '<div class="panel-head"><div><h2 class="panel-title">序章 · ' + step.name + '</h2>' +
        '<div class="panel-sub">' + step.desc + '</div></div>' +
        '<span class="tag gold">' + (this._proStep + 1) + ' / 4</span></div>' +
        '<div class="panel-body">' +
        '<div class="pro-step">' + [0, 1, 2, 3].map(function (i) { return '<i class="' + (i <= self._proStep ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
        '<div class="pro-desc">' + step.tip + '</div>' +
        '<div class="pro-stage" data-stage></div>' +
        '</div>';
      DY.UI.openOverlay('prologue', panel, { locked: true });
      var stage = panel.querySelector('[data-stage]');
      if (this._proStep === 0) this.proDust(stage);
      else if (this._proStep === 1) this.proMove(stage);
      else if (this._proStep === 2) this.proWindow(stage);
      else this.proWire(stage);
    },

    proComplete: function () {
      var run = DY.Economy.getRun();
      run.prologue = Math.min(4, (run.prologue || 0) + 1);
      DY.Save.save();
      DY.Audio.sfx('win');
      DY.UI.closeOverlay('prologue');
      if (run.prologue >= 4) this.finishPrologue();
      else {
        var self = this;
        this._proStep = run.prologue;
        setTimeout(function () { self.showPrologueStep(); }, 420);
      }
    },

    finishPrologue: function () {
      var run = DY.Economy.getRun();
      run.prologue = 4;
      run.flags.opened = true;
      run.furnace.lit = true;
      run.temp = DY.Data.balance.temp.litTemp(run.furnace.lv, run.furnace.route);
      run.phase = 'open';
      DY.Economy.addBeta(1, '开张');
      DY.Save.addLog('第 0 天 · 火炉接入完成。系统把「员工 07」写进了权限列表。', 'system');
      DY.Save.save(true);
      DY.UI.toast('小店开张了。第一位客人正在路上。', 'gold', 3600);
      this.startDay();
      var self = this;
      setTimeout(function () {
        var laoyue = DY.Data.guests.byId.laoyue;
        self.spawnGuest(laoyue);
        self.refresh();
      }, 1200);
    },

    proDust: function (stage) {
      var self = this;
      stage.innerHTML = '';
      var total = 9, done = 0;
      for (var i = 0; i < total; i++) {
        var d = U.el('div', 'pro-dust');
        d.style.left = U.rand(6, 78) + '%';
        d.style.top = U.rand(8, 72) + '%';
        d.style.transform = 'scale(' + U.rand(0.8, 1.5) + ')';
        d.addEventListener('click', function () {
          if (this.classList.contains('clean')) return;
          this.classList.add('clean');
          DY.Audio.sfx('hit');
          done++;
          if (done >= total) setTimeout(function () { self.proComplete(); }, 320);
        });
        stage.appendChild(d);
      }
    },

    proMove: function (stage) {
      var self = this;
      stage.innerHTML =
        '<div class="pro-move">' +
        '<div class="pm-slot" data-slot="a">旧柜子<br>（不挡路）</div>' +
        '<div class="pm-slot on" data-slot="b"><div><div class="pm-furn"></div><div style="margin-top:6px">火炉前 · 推荐</div></div></div>' +
        '<div class="pm-slot" data-slot="c">门边<br>（挡路）</div>' +
        '</div>';
      U.qsa('[data-slot]', stage).forEach(function (s) {
        s.addEventListener('click', function () {
          if (s.dataset.slot !== 'b') { DY.UI.toast('这里会挡住客人。再想想。', ''); return; }
          s.classList.add('placed');
          s.innerHTML = '旧桌挪开了<br><span style="color:var(--ok)">火炉前空出来了</span>';
          DY.Audio.sfx('ui');
          setTimeout(function () { self.proComplete(); }, 520);
        });
      });
    },

    proWindow: function (stage) {
      var self = this;
      stage.innerHTML =
        '<div class="pro-window">' +
        '<div class="pro-timing"><div class="zone"></div><div class="marker"></div><div class="label">空格 / 点击 · 在绿区钉上木板</div></div>' +
        '<div class="pro-hits"><i></i><i></i><i></i></div>' +
        '<div class="pro-key-hint">风雪从裂缝里灌进来。稳一点。</div>' +
        '</div>';
      var timing = stage.querySelector('.pro-timing');
      var zone = stage.querySelector('.zone');
      var marker = stage.querySelector('.marker');
      var hits = U.qsa('.pro-hits i');
      var zones = U.qsa('.pro-hits i');
      var pos = 0, dir = 1, hitsDone = 0, running = true, started = false;
      var zoneStart = 0.38, zoneW = 0.18;
      zone.style.left = (zoneStart * 100) + '%';
      zone.style.width = (zoneW * 100) + '%';
      var speed = 0.75;
      var raf = 0;
      var last = performance.now();
      function loop(t) {
        if (!running) return;
        var dt = Math.min(0.05, (t - last) / 1000); last = t;
        pos += dt * speed * dir;
        if (pos > 1) { pos = 1; dir = -1; }
        if (pos < 0) { pos = 0; dir = 1; }
        marker.style.left = (pos * 100) + '%';
        raf = requestAnimationFrame(loop);
      }
      raf = requestAnimationFrame(loop);
      var strike = function () {
        if (!running || !started) return;
        if (pos >= zoneStart && pos <= zoneStart + zoneW) {
          zones[hitsDone].classList.add('on');
          hitsDone++;
          DY.Audio.sfx('hit');
          zoneStart = 0.16 + Math.random() * 0.6;
          zone.style.left = (zoneStart * 100) + '%';
          speed += 0.15;
          if (hitsDone >= 3) {
            running = false;
            cancelAnimationFrame(raf);
            DY.Audio.sfx('win');
            setTimeout(function () { self.proComplete(); }, 420);
          }
        } else {
          DY.Audio.sfx('deny');
          DY.UI.toast('钉歪了。再来。', '');
        }
      };
      timing.addEventListener('click', strike);
      var keyHandler = function (e) {
        if (e.code === 'Space') { e.preventDefault(); strike(); }
      };
      window.addEventListener('keydown', keyHandler);
      var off = DY.UI.overlays[DY.UI.overlays.length - 1];
      if (off) {
        var oldClose = off.onClose;
        off.onClose = function () {
          running = false;
          cancelAnimationFrame(raf);
          window.removeEventListener('keydown', keyHandler);
          if (oldClose) oldClose();
        };
      }
      setTimeout(function () { started = true; }, 200);
    },

    proWire: function (stage) {
      var self = this;
      var seq = ['w', 'a', 's', 'd'];
      var idx = 0;
      stage.innerHTML =
        '<div class="pro-wire">' +
        '<div class="seq">' + seq.map(function (k) { return '<b>' + k.toUpperCase() + '</b>'; }).join('') + '</div>' +
        '<div class="status">按顺序敲下四个键，把系统接进炉心</div>' +
        '<div class="tries">错一次会从头开始</div>' +
        '</div>';
      var keys = U.qsa('.seq b', stage);
      keys[0].classList.add('next');
      var handler = function (e) {
        if (!DY.UI.hasOverlay('prologue')) { window.removeEventListener('keydown', handler); return; }
        var k = (e.key || '').toLowerCase();
        if (seq.indexOf(k) < 0) return;
        e.preventDefault();
        if (k === seq[idx]) {
          keys[idx].classList.remove('next');
          keys[idx].classList.add('done');
          idx++;
          DY.Audio.sfx('ui');
          if (idx >= seq.length) {
            window.removeEventListener('keydown', handler);
            DY.Audio.sfx('skill');
            setTimeout(function () { self.proComplete(); }, 380);
          } else {
            keys[idx].classList.add('next');
          }
        } else {
          idx = 0;
          keys.forEach(function (b) { b.classList.remove('done', 'next'); });
          keys[0].classList.add('next');
          DY.Audio.sfx('deny');
        }
      };
      window.addEventListener('keydown', handler);
      var off = DY.UI.overlays[DY.UI.overlays.length - 1];
      if (off) {
        var oldClose = off.onClose;
        off.onClose = function () { window.removeEventListener('keydown', handler); if (oldClose) oldClose(); };
      }
    },

    /* ---------------- 刷新 ---------------- */
    refresh: function () {
      if (!this.root) return;
      var run = DY.Economy.getRun();
      var lit = !!run.furnace.lit;
      this.root.classList.toggle('cold', run.temp < DY.Data.balance.temp.comfort);
      var room = this.room;
      if (room) {
        room.classList.toggle('warmth-cold', run.temp < 8);
        room.classList.toggle('warmth-low', run.temp < 14 && run.temp >= 8);
        var glow = room.querySelector('.floor-glow');
        if (glow) {
          var fc = Iso.center(1, 1, COLS, ROWS);
          glow.style.setProperty('--fx', (fc.x - 10) + 'px');
          glow.style.setProperty('--fy', (FLOOR_TOP + fc.y - 20) + 'px');
        }
      }
      if (this.furnaceCard) {
        var self0 = this.furnaceCard;
        var lv = self0.querySelector('[data-fs-lv]');
        var temp = self0.querySelector('[data-fs-temp]');
        var fuel = self0.querySelector('[data-fs-fuel]');
        if (lv) lv.textContent = 'Lv.' + run.furnace.lv;
        if (temp) temp.textContent = Math.round(run.temp) + '°C';
        if (fuel) fuel.textContent = run.resources.fuel;
        self0.classList.toggle('cold', run.temp < DY.Data.balance.temp.comfort);
        self0.classList.toggle('low', run.resources.fuel < 3);
      }
      this.repairVisuals();
      this.refreshActionBar();
      this.positionFurnaceCard();
    },

    refreshActionBar: function () {
      if (!this.actionsEl) return;
      var self = this;
      var run = DY.Economy.getRun();
      var btns = [];
      if (run.prologue < 4) {
        btns.push('<span class="act-note">先把店收拾出来。</span>');
      } else if (run.phase === 'morning') {
        btns.push('<button class="act-btn primary" data-sact="open">开门营业</button>');
      } else if (run.phase === 'open') {
        btns.push('<button class="act-btn dusk" data-sact="close">打烊</button>');
      } else if (run.phase === 'dusk') {
        btns.push('<button class="act-btn night" data-sact="night">入夜</button>');
        btns.push('<span class="act-note">去森林请按 M → 场景</span>');
      } else if (run.phase === 'night') {
        btns.push('<button class="act-btn night" data-sact="sleep">过夜</button>');
      }
      this.actionsEl.innerHTML = btns.join('');
      U.qsa('[data-sact]', this.actionsEl).forEach(function (b) {
        b.onclick = function () {
          var a = b.dataset.sact;
          self.advancePhase();
        };
      });
    }
  };

  DY.Store = Store;
})();
