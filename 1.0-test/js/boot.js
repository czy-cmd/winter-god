/* =========================================================
   冬夜 · 造神计划 — 启动页
   标题 / 版本 / 0→100% 细进度条 / 四段阶段文字 / 进入小店
   每次启动都显示（localStorage 只记录，不跳过）
   ========================================================= */
(function () {
  'use strict';
  window.DY = window.DY || {};
  var DY = window.DY;
  var U = DY.U;

  var STAGES = [
    { at: 0, text: '正在点燃火炉…' },
    { at: 22, text: '正在唤醒系统…' },
    { at: 48, text: '正在生成风雪…' },
    { at: 76, text: '正在校准时序…' }
  ];
  var DURATION = 3000;

  var Boot = {
    root: null,
    barEl: null,
    pctEl: null,
    stageEl: null,
    enterEl: null,
    canvas: null,
    raf: 0,
    _done: false,
    _onEnter: null,
    flakes: [],
    tick: 0,
    lastT: 0,

    show: function (onEnter) {
      this._onEnter = onEnter;
      this._done = false;
      var host = document.getElementById('screenRoot');
      if (!host) { if (onEnter) onEnter(); return; }
      this.root = U.el('div', 'boot');
      this.root.innerHTML =
        '<canvas id="bootFx"></canvas>' +
        '<div class="boot-seal">造</div>' +
        '<div class="boot-inner">' +
        '  <div class="boot-mark"><i></i><span>WINTER · GODMAKING</span><i></i></div>' +
        '  <h1 class="boot-title">冬夜<span class="dot"> · </span>造神计划</h1>' +
        '  <div class="boot-ver">v0.0.1 - snapshot 1</div>' +
        '  <div class="boot-rule"></div>' +
        '  <div class="boot-barwrap">' +
        '    <div class="boot-bar active" id="bootBar"></div>' +
        '    <div class="boot-pct" id="bootPct">0%</div>' +
        '  </div>' +
        '  <div class="boot-stage" id="bootStage">正在点燃火炉…</div>' +
        '  <button class="btn primary boot-enter" id="bootEnter">进入小店</button>' +
        '</div>' +
        '<div class="boot-tip">游戏内模拟支付演示 · 不产生真实扣费 · 无网络请求</div>';
      host.innerHTML = '';
      host.appendChild(this.root);

      this.barEl = this.root.querySelector('#bootBar');
      this.pctEl = this.root.querySelector('#bootPct');
      this.stageEl = this.root.querySelector('#bootStage');
      this.enterEl = this.root.querySelector('#bootEnter');
      this.canvas = this.root.querySelector('#bootFx');

      var self = this;
      this.enterEl.addEventListener('click', function () { self.enter(); });

      this._initSnow();
      this._startProgress();
      this._loop(performance.now());

      // 记录已看过（不用于跳过，只做统计/后续彩蛋）
      try {
        var s = DY.Save.get();
        if (!s.meta.bootSeen) {
          s.meta.bootSeen = 1;
          DY.Save.save();
        }
      } catch (e) {}
    },

    _startProgress: function () {
      var self = this;
      var t0 = performance.now();
      var lastStage = -1;
      function step(now) {
        if (self._done) return;
        var k = Math.min(1, (now - t0) / DURATION);
        var pct = Math.round(k * 100);
        self.barEl.style.width = (k * 100).toFixed(2) + '%';
        self.pctEl.textContent = pct + '%';
        var idx = 0;
        for (var i = 0; i < STAGES.length; i++) if (pct >= STAGES[i].at) idx = i;
        if (idx !== lastStage) {
          lastStage = idx;
          self.stageEl.textContent = STAGES[idx].text;
          self.stageEl.style.opacity = '0';
          requestAnimationFrame(function () { self.stageEl.style.opacity = '1'; });
        }
        if (k < 1) {
          requestAnimationFrame(step);
        } else {
          self.barEl.classList.remove('active');
          self._ready();
        }
      }
      requestAnimationFrame(step);
      // 防御：页面被节流时强制进入可点击
      setTimeout(function () {
        if (!self._done && self.barEl) {
          self.barEl.style.width = '100%';
          if (self.pctEl) self.pctEl.textContent = '100%';
          self._ready();
        }
      }, DURATION + 900);
    },

    _ready: function () {
      if (this._done) return;
      this._done = true;
      this.stageEl.textContent = '火炉已点燃，可以进店了。';
      this.enterEl.classList.add('show');
      try { DY.Audio.sfx('ui'); } catch (e) {}
    },

    enter: function () {
      if (!this._done) return;
      try { DY.Audio.unlock(); } catch (e) {}
      var self = this;
      this.root.style.transition = 'opacity .45s ease, transform .45s ease';
      this.root.style.opacity = '0';
      this.root.style.transform = 'scale(1.015)';
      cancelAnimationFrame(this.raf);
      setTimeout(function () {
        if (self.root && self.root.parentNode) self.root.parentNode.removeChild(self.root);
        self.root = null;
        if (self._onEnter) self._onEnter();
      }, 450);
    },

    /* ---------------- 雪与火星 ---------------- */
    _initSnow: function () {
      var c = this.canvas;
      if (!c) return;
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      var w = this.root.clientWidth || window.innerWidth;
      var h = this.root.clientHeight || window.innerHeight;
      c.width = Math.floor(w * dpr);
      c.height = Math.floor(h * dpr);
      c.style.width = w + 'px';
      c.style.height = h + 'px';
      this._dpr = dpr;
      this._w = w; this._h = h;
      this.flakes = [];
      var n = window.innerWidth < 700 ? 42 : 76;
      for (var i = 0; i < n; i++) {
        this.flakes.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: U.rand(0.6, 2.1),
          vx: U.rand(-9, 5),
          vy: U.rand(9, 34),
          a: U.rand(0.15, 0.6),
          ph: Math.random() * Math.PI * 2
        });
      }
    },

    _loop: function (t) {
      if (!this.canvas || !this.root) return;
      var dt = Math.min(0.05, (t - (this.lastT || t)) / 1000);
      this.lastT = t;
      var c = this.canvas, ctx = c.getContext('2d');
      var dpr = this._dpr || 1, w = this._w, h = this._h;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // 雪
      for (var i = 0; i < this.flakes.length; i++) {
        var f = this.flakes[i];
        f.x += (f.vx + Math.sin(t / 1600 + f.ph) * 7) * dt;
        f.y += f.vy * dt;
        if (f.y > h + 6) { f.y = -6; f.x = Math.random() * w; }
        if (f.x < -8) f.x = w + 8;
        if (f.x > w + 8) f.x = -8;
        ctx.globalAlpha = f.a;
        ctx.fillStyle = '#cfe9f5';
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 底部炉火余烬
      var self = this;
      if (!this._embers) {
        this._embers = [];
        for (var k = 0; k < 18; k++) {
          this._embers.push({ x: w * 0.5 + U.rand(-180, 180), y: h * 0.86 + U.rand(0, 40), vy: U.rand(8, 24), r: U.rand(0.7, 2), a: U.rand(0.1, 0.4), ph: Math.random() * 6 });
        }
      }
      for (var e = 0; e < this._embers.length; e++) {
        var p = this._embers[e];
        p.y -= p.vy * dt;
        p.x += Math.sin(t / 700 + p.ph) * 5 * dt;
        if (p.y < h * 0.62) { p.y = h * 0.88; p.x = w * 0.5 + U.rand(-200, 200); }
        ctx.globalAlpha = p.a;
        ctx.fillStyle = '#f0a35e';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      this.raf = requestAnimationFrame(function (tt) { self._loop(tt); });
    }
  };

  DY.Boot = Boot;
})();
