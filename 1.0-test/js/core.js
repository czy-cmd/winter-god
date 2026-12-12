/* =========================================================
   冬夜 · 造神计划 — 核心
   工具 / 事件总线 / 全局状态 / 存档 / 设置 / 音频 / 画质 / UI
   纯前端、无网络、文件直开（classic script）
   ========================================================= */
(function () {
  'use strict';

  window.DY = window.DY || {};
  var DY = window.DY;

  DY.TITLE = '冬夜 · 造神计划';
  DY.VERSION = 'v0.0.1 - snapshot 1';
  DY.SAVE_VERSION = 1;

  /* =======================================================
     工具
     ======================================================= */
  var U = {
    clamp: function (v, a, b) { return v < a ? a : (v > b ? b : v); },
    lerp: function (a, b, t) { return a + (b - a) * t; },
    rand: function (a, b) { return a + Math.random() * (b - a); },
    randi: function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); },
    chance: function (p) { return Math.random() < p; },
    pick: function (arr) { return arr[Math.floor(Math.random() * arr.length)]; },
    shuffle: function (arr) {
      var a = arr.slice();
      for (var i = a.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = a[i]; a[i] = a[j]; a[j] = t;
      }
      return a;
    },
    sample: function (arr, n) { return U.shuffle(arr).slice(0, n); },
    dist: function (x1, y1, x2, y2) { return Math.hypot(x2 - x1, y2 - y1); },
    norm: function (x, y) { var d = Math.hypot(x, y) || 1; return { x: x / d, y: y / d }; },
    pad2: function (n) { return n < 10 ? '0' + n : '' + n; },
    fmt: function (n) {
      n = Math.round(Number(n) || 0);
      return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    },
    uid: function (p) {
      return (p || 'u') + '_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 1e6).toString(36);
    },
    el: function (tag, cls, html) {
      var e = document.createElement(tag);
      if (cls) e.className = cls;
      if (html != null) e.innerHTML = html;
      return e;
    },
    qs: function (s, root) { return (root || document).querySelector(s); },
    qsa: function (s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); },
    wait: function (ms) { return new Promise(function (res) { setTimeout(res, ms); }); },
    deepMerge: function (base, patch) {
      if (Array.isArray(base)) return Array.isArray(patch) ? patch.slice() : base.slice();
      if (base && typeof base === 'object') {
        var out = {};
        var k;
        for (k in base) if (Object.prototype.hasOwnProperty.call(base, k)) out[k] = base[k];
        if (patch && typeof patch === 'object') {
          for (k in patch) {
            if (!Object.prototype.hasOwnProperty.call(patch, k)) continue;
            if (out[k] && typeof out[k] === 'object' && !Array.isArray(out[k]) &&
                patch[k] && typeof patch[k] === 'object' && !Array.isArray(patch[k])) {
              out[k] = U.deepMerge(out[k], patch[k]);
            } else {
              out[k] = patch[k];
            }
          }
        }
        return out;
      }
      return patch === undefined ? base : patch;
    },
    today: function () {
      var d = new Date();
      return d.getFullYear() + '-' + U.pad2(d.getMonth() + 1) + '-' + U.pad2(d.getDate()) +
        ' ' + U.pad2(d.getHours()) + ':' + U.pad2(d.getMinutes());
    },
    store: {
      get: function (k, fb) {
        try { var v = localStorage.getItem(k); return v == null ? fb : JSON.parse(v); }
        catch (e) { return fb; }
      },
      set: function (k, v) {
        try { localStorage.setItem(k, JSON.stringify(v)); return true; }
        catch (e) { return false; }
      },
      del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
    }
  };
  DY.U = U;

  /* =======================================================
     事件总线
     ======================================================= */
  var Bus = {
    _map: {},
    on: function (name, fn) {
      (this._map[name] || (this._map[name] = [])).push(fn);
      var self = this;
      return function () { self.off(name, fn); };
    },
    once: function (name, fn) {
      var off = this.on(name, function (p) { off(); fn(p); });
      return off;
    },
    off: function (name, fn) {
      var list = this._map[name];
      if (!list) return;
      var i = list.indexOf(fn);
      if (i >= 0) list.splice(i, 1);
    },
    emit: function (name, payload) {
      var list = this._map[name];
      if (!list || !list.length) return;
      list = list.slice();
      for (var i = 0; i < list.length; i++) {
        try { list[i](payload); }
        catch (e) { console.error('[Bus] ' + name, e); }
      }
    },
    clear: function (name) { if (name) delete this._map[name]; else this._map = {}; }
  };
  DY.Bus = Bus;

  /* =======================================================
     全局状态
     ======================================================= */
  var Game = {
    state: 'boot',          // boot | store | combat | forest | ending
    paused: false,
    forcePause: false,
    mode: 'story',          // story | endless | demo
    pollutions: 0,
    booted: false,
    lastScreen: null,
    setState: function (next, data) {
      if (next === this.state) return;
      var prev = this.state;
      this.lastScreen = prev;
      this.state = next;
      Bus.emit('screen:change', { from: prev, to: next, data: data || null });
    },
    syncPause: function () {
      var p = this.forcePause || (DY.UI && DY.UI.overlays && DY.UI.overlays.length > 0);
      if (p !== this.paused) {
        this.paused = p;
        Bus.emit('pause:change', p);
      }
    },
    pause: function (on) {
      this.forcePause = on !== false;
      this.syncPause();
    },
    isPaused: function () { return this.paused || document.hidden; },
    phaseLabel: function (ph) {
      return ({ morning: '清晨', open: '营业中', dusk: '黄昏', night: '夜' })[ph] || ph;
    },
    canFight: function () { return this.state === 'combat' || this.state === 'forest'; }
  };
  DY.Game = Game;

  /* =======================================================
     存档
     ======================================================= */
  var SAVE_KEY = 'dy:save:v1';
  var ORDERS_KEY = 'dy:orders:v1';
  var ENDLESS_KEY = 'dy:endless:v1';

  function defaultSave() {
    return {
      v: DY.SAVE_VERSION,
      meta: {
        bootSeen: 0,
        createdAt: Date.now(),
        lastPlayed: 0,
        playTime: 0,
        runs: 0,
        version: DY.VERSION
      },
      run: {
        day: 1,
        chapter: 0,
        phase: 'morning',
        beta: 0,
        temp: 10,
        happiness: 60,
        trust: 50,
        poisonIncidents: 0,
        prologue: 0,                 // 序章步骤 0~4
        resources: { coin: 120, energy: 0, rare: 0, fuel: 8, paper: 3, medicine: 0 },
        furnace: { lv: 1, route: null, lit: false, boost: 0, emberDays: 0 },
        meat: [],
        guests: {},                  // id: { visits, satisfied, angry, done, lastDay }
        tasks: {},                   // id: 'active' | 'done'
        claimed: {},                 // 任务领奖
        flags: {},                   // 剧情旗标
        truth: [],                   // 真理旗标 id
        furniture: {},               // id: { placed, hp }
        decor: {},
        logs: [],
        stats: { served: 0, poisonsSold: 0, battles: 0, wins: 0, rescues: 0, hunts: 0, coinEarned: 0 },
        ending: null,
        raidTonight: false,
        lastMeatId: 0
      },
      unlock: { tabs: ['tasks', 'settings'] },
      codex: { seen: {} },
      endings: [],
      gacha: { pity: 0, legendaryPity: 0, total: 0, history: [] },
      settings: null
    };
  }

  var Save = {
    data: null,
    _timer: null,
    _quotaWarned: false,
    defaults: defaultSave,
    load: function () {
      var raw = U.store.get(SAVE_KEY, null);
      var base = defaultSave();
      if (!raw || typeof raw !== 'object') {
        this.data = base;
      } else {
        try {
          if (raw.v !== DY.SAVE_VERSION) {
            raw = this._migrate(raw);
          }
          this.data = U.deepMerge(base, raw);
          this.data.v = DY.SAVE_VERSION;
          if (!this.data.run) this.data.run = base.run;
          if (!Array.isArray(this.data.run.truth)) this.data.run.truth = [];
          if (!Array.isArray(this.data.run.meat)) this.data.run.meat = [];
          if (!Array.isArray(this.data.run.logs)) this.data.run.logs = [];
          if (!Array.isArray(this.data.endings)) this.data.endings = [];
          if (!Array.isArray(this.data.unlock.tabs)) this.data.unlock.tabs = ['tasks', 'settings'];
        } catch (e) {
          console.warn('[Save] 存档损坏，已重建', e);
          this.data = base;
        }
      }
      var s = U.store.get('dy:settings:v1', null);
      if (s && typeof s === 'object') this.data.settings = s;
      this.data.meta.lastPlayed = Date.now();
      Bus.emit('save:load', this.data);
      return this.data;
    },
    _migrate: function (raw) {
      // 预留给未来 schema：v0 无版本号 → 就地补默认
      if (!raw.v) raw.v = DY.SAVE_VERSION;
      return raw;
    },
    get: function () {
      if (!this.data) this.load();
      return this.data;
    },
    run: function () { return this.get().run; },
    save: function (immediate) {
      if (!this.data) return;
      this.data.meta.lastPlayed = Date.now();
      var self = this;
      if (immediate) {
        this.flush();
        return;
      }
      if (this._timer) clearTimeout(this._timer);
      this._timer = setTimeout(function () { self.flush(); }, 300);
    },
    flush: function () {
      if (this._timer) { clearTimeout(this._timer); this._timer = null; }
      if (!this.data) return;
      var ok = U.store.set(SAVE_KEY, this.data);
      if (this.data.settings) U.store.set('dy:settings:v1', this.data.settings);
      if (!ok && !this._quotaWarned) {
        this._quotaWarned = true;
        if (DY.UI) DY.UI.toast('本地存档写入失败（空间不足或隐私模式），本局仍在内存中继续。', 'blood', 4200);
      }
    },
    patch: function (fn) {
      if (!this.data) this.load();
      fn(this.data);
      this.save();
      return this.data;
    },
    addLog: function (text, kind) {
      var run = this.run();
      run.logs.push({
        day: run.day,
        beta: run.beta,
        kind: kind || 'system',
        text: text,
        at: U.today()
      });
      if (run.logs.length > 120) run.logs.shift();
      this.save();
      Bus.emit('log:add', text);
    },
    reset: function () {
      U.store.del(SAVE_KEY);
      U.store.del(ORDERS_KEY);
      U.store.del(ENDLESS_KEY);
      this.data = defaultSave();
      this.flush();
      Bus.emit('save:reset');
      return this.data;
    },
    orders: function () { return U.store.get(ORDERS_KEY, []); },
    addOrder: function (order) {
      var list = this.orders();
      list.unshift(order);
      if (list.length > 60) list.length = 60;
      U.store.set(ORDERS_KEY, list);
      return list;
    },
    hasOrder: function (id) {
      return this.orders().some(function (o) { return o.id === id && o.status === 'paid'; });
    },
    endless: function () { return U.store.get(ENDLESS_KEY, null); },
    setEndless: function (v) { U.store.set(ENDLESS_KEY, v); },
    clearEndless: function () { U.store.del(ENDLESS_KEY); }
  };
  DY.Save = Save;

  /* =======================================================
     设置
     ======================================================= */
  var DEFAULT_SETTINGS = {
    sfx: true,
    quality: 'auto',      // auto | high | mid | low
    shake: true,
    reducedMotion: false,
    textScale: 1,
    autoAim: true
  };
  var Settings = {
    data: null,
    load: function () {
      var s = U.store.get('dy:settings:v1', null);
      this.data = U.deepMerge(DEFAULT_SETTINGS, s || {});
      if (!Save.data) Save.load();
      Save.data.settings = this.data;
      return this.data;
    },
    get: function () {
      if (!this.data) this.load();
      return this.data;
    },
    set: function (k, v) {
      if (!this.data) this.load();
      this.data[k] = v;
      Save.data.settings = this.data;
      U.store.set('dy:settings:v1', this.data);
      Bus.emit('settings:change', this.data);
      if (k === 'quality') Quality.apply();
      return this.data;
    },
    toggle: function (k) {
      this.set(k, !this.get()[k]);
      return this.get()[k];
    }
  };
  DY.Settings = Settings;

  /* =======================================================
     音频（WebAudio 合成，无外部资源）
     ======================================================= */
  var Audio = {
    ctx: null,
    master: null,
    enabled: true,
    _noiseBuf: null,
    init: function () {
      if (this.ctx) return this.ctx;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.55;
        this.master.connect(this.ctx.destination);
      } catch (e) { this.ctx = null; }
      return this.ctx;
    },
    unlock: function () {
      var c = this.init();
      if (c && c.state === 'suspended') c.resume().catch(function () {});
      this.enabled = Settings.get().sfx !== false;
      return c;
    },
    _ok: function () {
      return this.ctx && this.enabled && Settings.get().sfx;
    },
    tone: function (freq, dur, type, vol, slide, delay) {
      if (!this._ok()) return;
      var c = this.ctx, t = c.currentTime + (delay || 0);
      var o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol == null ? 0.06 : vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + dur + 0.02);
    },
    noise: function (dur, vol, freq, q, delay) {
      if (!this._ok()) return;
      var c = this.ctx, t = c.currentTime + (delay || 0);
      if (!this._noiseBuf) {
        var len = Math.floor(c.sampleRate * 1.2);
        var buf = c.createBuffer(1, len, c.sampleRate);
        var d = buf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this._noiseBuf = buf;
      }
      var src = c.createBufferSource();
      src.buffer = this._noiseBuf;
      src.loop = true;
      var f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = freq || 800;
      f.Q.value = q || 0.8;
      var g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.05, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f); f.connect(g); g.connect(this.master);
      src.start(t); src.stop(t + dur + 0.05);
    },
    sfx: function (name) {
      if (!this._ok()) return;
      var t = this;
      switch (name) {
        case 'ui': t.tone(620, 0.05, 'sine', 0.03, 120); break;
        case 'page': t.tone(420, 0.06, 'sine', 0.025, 80); break;
        case 'buy': t.tone(660, 0.07, 'triangle', 0.05, 100); t.tone(990, 0.1, 'triangle', 0.04, 80, 0.07); break;
        case 'coin': t.tone(1180, 0.05, 'sine', 0.03, 180); t.tone(1560, 0.08, 'sine', 0.02, 60, 0.05); break;
        case 'deny': t.tone(180, 0.14, 'square', 0.035, -60); break;
        case 'error': t.tone(140, 0.2, 'sawtooth', 0.04, -40); break;
        case 'door': t.tone(300, 0.12, 'triangle', 0.03, 220); t.noise(0.18, 0.02, 1200, 1.2); break;
        case 'hit': t.tone(190, 0.055, 'square', 0.035, -90); t.noise(0.05, 0.03, 2400, 1.4); break;
        case 'crit': t.tone(520, 0.07, 'square', 0.04, -280); t.noise(0.07, 0.035, 3200, 1.2); break;
        case 'hurt': t.tone(120, 0.16, 'sawtooth', 0.05, -50); break;
        case 'dodge': t.tone(440, 0.08, 'sine', 0.028, 260); t.noise(0.06, 0.015, 1800, 1); break;
        case 'charge': t.tone(160, 0.5, 'sawtooth', 0.02, 260); break;
        case 'skill': t.tone(300, 0.24, 'triangle', 0.05, 420); t.noise(0.3, 0.04, 700, 0.8); break;
        case 'fire': t.noise(0.35, 0.05, 480, 0.6); t.tone(90, 0.3, 'sawtooth', 0.025, -20); break;
        case 'rage': t.tone(80, 0.5, 'sawtooth', 0.055, 60); t.noise(0.4, 0.04, 300, 0.6); break;
        case 'heal': t.tone(520, 0.12, 'sine', 0.03, 120); t.tone(780, 0.16, 'sine', 0.025, 80, 0.08); break;
        case 'win': [523, 659, 784, 1046].forEach(function (f, i) { t.tone(f, 0.22, 'triangle', 0.045, 60, i * 0.11); }); break;
        case 'lose': [330, 262, 196].forEach(function (f, i) { t.tone(f, 0.32, 'sawtooth', 0.04, -30, i * 0.16); }); break;
        case 'pay': t.tone(880, 0.1, 'sine', 0.04, 120); t.tone(1320, 0.18, 'sine', 0.03, 60, 0.1); break;
        case 'gacha': t.tone(520, 0.08, 'triangle', 0.03, 180); break;
        case 'legendary': [660, 880, 1100, 1320, 1760].forEach(function (f, i) { t.tone(f, 0.24, 'triangle', 0.05, 40, i * 0.08); }); break;
        default: t.tone(500, 0.05, 'sine', 0.02, 60);
      }
    },
    // 环境风雪（低频噪声，循环一次性播放）
    wind: function (on) {
      if (!this._ok()) return;
      if (on === false) return;
      this.noise(1.0, 0.012, 260, 0.4);
    }
  };
  DY.Audio = Audio;

  /* =======================================================
     画质
     ======================================================= */
  var Quality = {
    tier: 'high',
    detect: function () {
      if (Settings.get().reducedMotion) return 'low';
      var dm = navigator.deviceMemory || 8;
      var hc = navigator.hardwareConcurrency || 4;
      if (dm <= 2 || hc <= 2) return 'low';
      if (dm <= 4 || hc <= 4) return 'mid';
      if (window.innerWidth < 620) return 'mid';
      return 'high';
    },
    apply: function () {
      var q = Settings.get().quality;
      this.tier = q === 'auto' ? this.detect() : q;
      document.body.dataset.quality = this.tier;
      if (DY.Particles && DY.Particles.setQuality) {
        try { DY.Particles.setQuality(this.tier); } catch (e) {}
      }
      Bus.emit('quality:change', this.tier);
      return this.tier;
    },
    count: function () {
      return this.tier === 'low' ? 180 : (this.tier === 'mid' ? 360 : 600);
    }
  };
  DY.Quality = Quality;

  /* =======================================================
     UI：toast / overlay 栈 / 确认框
     ======================================================= */
  var UI = {
    hudRoot: null,
    overlayRoot: null,
    screenRoot: null,
    toastRoot: null,
    overlays: [],
    _toasts: 0,
    init: function () {
      this.hudRoot = document.getElementById('hudRoot');
      this.overlayRoot = document.getElementById('overlayRoot');
      this.screenRoot = document.getElementById('screenRoot');
      this.toastRoot = document.getElementById('toastRoot');
      // 全局 ESC：关闭最上层（未锁定的）弹层
      var self = this;
      window.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
          var top = self.overlays[self.overlays.length - 1];
          if (top && !top.locked) {
            e.preventDefault();
            self.closeOverlay(top.id);
          }
        }
      }, true);
    },
    toast: function (msg, type, dur) {
      if (!this.toastRoot) this.toastRoot = document.getElementById('toastRoot');
      if (!this.toastRoot) return;
      // 只保留最新一条，避免顶部叠成一堵墙
      U.qsa('.toast', this.toastRoot).forEach(function (old) { old.remove(); });
      this._toasts = 0;
      var el = U.el('div', 'toast' + (type ? ' ' + type : ''), msg);
      el.style.top = 'calc(max(96px,11vh))';
      this.toastRoot.appendChild(el);
      this._toasts++;
      var self = this;
      requestAnimationFrame(function () { el.classList.add('show'); });
      setTimeout(function () {
        el.classList.remove('show');
        self._toasts = Math.max(0, self._toasts - 1);
        setTimeout(function () { el.remove(); }, 260);
      }, dur || 2200);
    },
    openOverlay: function (id, el, opts) {
      opts = opts || {};
      var existed = this.overlays.filter(function (o) { return o.id === id; })[0];
      if (existed) this.closeOverlay(id);
      var wrap = U.el('div', 'overlay' + (opts.clear ? ' clear' : ''));
      wrap.dataset.overlay = id;
      wrap.appendChild(el);
      if (opts.clickClose) {
        wrap.addEventListener('mousedown', function (e) { if (e.target === wrap) UI.closeOverlay(id); });
      }
      this.overlayRoot.appendChild(wrap);
      var entry = { id: id, wrap: wrap, onClose: opts.onClose || null, locked: !!opts.locked };
      this.overlays.push(entry);
      Game.syncPause();
      Bus.emit('overlay:open', id);
      Audio.sfx('page');
      return wrap;
    },
    closeOverlay: function (id) {
      var idx = -1;
      this.overlays.forEach(function (o, i) { if (o.id === id) idx = i; });
      if (idx < 0) return false;
      var entry = this.overlays.splice(idx, 1)[0];
      try { if (entry.onClose) entry.onClose(); } catch (e) { console.error('[overlay close]', e); }
      entry.wrap.remove();
      Game.syncPause();
      Bus.emit('overlay:close', id);
      return true;
    },
    closeTopOverlay: function () {
      var top = this.overlays[this.overlays.length - 1];
      if (!top) return false;
      return this.closeOverlay(top.id);
    },
    clearToasts: function () {
      if (this.toastRoot) this.toastRoot.innerHTML = '';
      this._toasts = 0;
    },
    hasOverlay: function (id) {
      return this.overlays.some(function (o) { return o.id === id; });
    },
    clearOverlays: function () {
      while (this.overlays.length) {
        var o = this.overlays[this.overlays.length - 1];
        this.closeOverlay(o.id);
      }
    },
    confirm: function (opts) {
      opts = opts || {};
      return new Promise(function (resolve) {
        var panel = U.el('div', 'panel');
        panel.style.width = 'min(92vw,460px)';
        panel.innerHTML =
          '<div class="panel-head"><div><h2 class="panel-title" style="font-size:20px">' +
          (opts.title || '确认') + '</h2>' +
          (opts.sub ? '<div class="panel-sub">' + opts.sub + '</div>' : '') +
          '</div></div>' +
          '<div class="panel-body" style="padding-top:6px">' +
          '<div style="font-size:13.5px;color:var(--ink2);line-height:1.9">' + (opts.body || '') + '</div>' +
          (opts.warn ? '<div style="margin-top:14px;padding:10px 12px;border-left:2px solid var(--blood);background:rgba(179,53,44,.08);color:#eaa39c;font-size:12px;line-height:1.8">' + opts.warn + '</div>' : '') +
          '</div>' +
          '<div class="panel-foot">' +
          '<button class="btn ghost" data-no>' + (opts.noText || '取消') + '</button>' +
          '<button class="btn ' + (opts.danger ? 'danger' : 'primary') + '" data-yes>' + (opts.yesText || '确定') + '</button>' +
          '</div>';
        var settled = false;
        var done = function (v) {
          if (settled) return;
          settled = true;
          resolve(v);
          UI.closeOverlay('confirm');
        };
        panel.querySelector('[data-no]').addEventListener('click', function () { Audio.sfx('ui'); done(false); });
        panel.querySelector('[data-yes]').addEventListener('click', function () { Audio.sfx('ui'); done(true); });
        UI.openOverlay('confirm', panel, {
          onClose: function () {
            if (settled) return;
            settled = true;
            resolve(false);
          }
        });
      });
    },
    setScreen: function (el) {
      if (!this.screenRoot) this.screenRoot = document.getElementById('screenRoot');
      this.screenRoot.innerHTML = '';
      if (el) this.screenRoot.appendChild(el);
    }
  };
  DY.UI = UI;

  /* =======================================================
     便捷：暂停与音频统一入口
     ======================================================= */
  DY.act = {
    openSystem: function () { if (DY.System) DY.System.open(); },
    openPay: function () { if (DY.Recharge) DY.Recharge.open(); },
    save: function () { Save.save(true); }
  };

  // 页面可见性：切后台自动暂停模拟
  document.addEventListener('visibilitychange', function () {
    Bus.emit('visibility:change', document.hidden);
    Game.syncPause();
  });

  // 首次用户手势解锁音频
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
    window.addEventListener(ev, function once() {
      Audio.unlock();
      window.removeEventListener(ev, once);
    }, { passive: true });
  });

  // 全局错误兜底（便于冒烟测试读取）
  window.addEventListener('error', function (e) { console.__dyErrors = (console.__dyErrors || []).concat(String(e.message)); });
  window.addEventListener('unhandledrejection', function (e) { console.__dyErrors = (console.__dyErrors || []).concat(String(e.reason)); });
})();
