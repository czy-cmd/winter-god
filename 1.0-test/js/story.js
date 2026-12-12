/* =========================================================
   冬夜 · 造神计划 — 开场剧情
   纯文字、无立绘；每次存档只播一次，可跳过
   ========================================================= */
(function () {
  'use strict';
  window.DY = window.DY || {};
  var DY = window.DY;
  var U = DY.U;

  var SLIDES = [
    {
      kicker: '第 1,204 天 · 永冬',
      text: '雪从十月下到第二年三月。广播说，这是最后一次寒潮。后来广播也停了。',
      cls: ''
    },
    {
      kicker: '城郊 · 最后一间小店',
      text: '你在这里值最后一班。货架空着，火炉冷着，门外的世界正在结冰。',
      cls: ''
    },
    {
      kicker: '库存',
      text: '你数了数剩下的柴：三根。客人：零。体温：还在。',
      cls: ''
    },
    {
      kicker: '【暖冬系统】',
      text: '检测到未登记热源。员工编号 07，是否接入火炉？',
      cls: 'story-sys'
    },
    {
      kicker: '接入',
      text: '你按下「是」。炉膛里窜起一小簇火，像有人在黑暗里划了根火柴。',
      cls: ''
    },
    {
      kicker: '【暖冬系统】',
      text: '欢迎回来。从今天起，你烧的每一度火，都算作知名度。',
      cls: 'story-sys'
    },
    {
      kicker: '门外',
      text: '敲门声。第一位客人，闻到了热汤的味道。',
      cls: ''
    }
  ];

  var Story = {
    idx: 0,
    root: null,
    onDone: null,
    _bound: null,

    show: function (done) {
      this.onDone = done;
      this.idx = 0;
      var host = document.getElementById('screenRoot');
      if (!host) { if (done) done(); return; }
      this.root = U.el('div', 'story');
      this.root.innerHTML =
        '<div class="story-card">' +
        '  <div class="story-kicker" data-kicker></div>' +
        '  <div class="story-body" data-body></div>' +
        '  <div class="story-foot">' +
        '    <span class="story-step" data-step>1 / ' + SLIDES.length + '</span>' +
        '    <button class="btn primary story-next" data-next>下一句</button>' +
        '  </div>' +
        '</div>' +
        '<button class="story-skip" data-skip>跳过剧情</button>';
      host.innerHTML = '';
      host.appendChild(this.root);

      var self = this;
      this.root.querySelector('[data-next]').addEventListener('click', function () { self.next(); });
      this.root.querySelector('[data-skip]').addEventListener('click', function () { self.finish(); });
      this._bound = function (e) {
        if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
          e.preventDefault();
          self.next();
        } else if (e.key === 'Escape') {
          self.finish();
        }
      };
      window.addEventListener('keydown', this._bound);
      this.render();
    },

    render: function () {
      var s = SLIDES[this.idx];
      if (!s || !this.root) return;
      var k = this.root.querySelector('[data-kicker]');
      var b = this.root.querySelector('[data-body]');
      var st = this.root.querySelector('[data-step]');
      var next = this.root.querySelector('[data-next]');
      k.textContent = s.kicker;
      k.className = 'story-kicker' + (s.cls === 'story-sys' ? ' sys' : '');
      b.textContent = s.text;
      b.className = 'story-body' + (s.cls === 'story-sys' ? ' sys' : '');
      st.textContent = (this.idx + 1) + ' / ' + SLIDES.length;
      next.textContent = this.idx === SLIDES.length - 1 ? '把火点上' : '下一句';
      // 重放淡入
      b.style.animation = 'none';
      void b.offsetWidth;
      b.style.animation = '';
    },

    next: function () {
      if (this.idx >= SLIDES.length - 1) { this.finish(); return; }
      this.idx++;
      DY.Audio.sfx('page');
      this.render();
    },

    finish: function () {
      var cb = this.onDone;
      this.onDone = null;
      if (this._bound) { window.removeEventListener('keydown', this._bound); this._bound = null; }
      var run = DY.Save.run();
      run.flags.storySeen = true;
      DY.Save.addLog('序章：员工 07 接入火炉。第一位客人正在路上。', 'system');
      DY.Save.save(true);
      if (this.root && this.root.parentNode) this.root.parentNode.removeChild(this.root);
      this.root = null;
      if (cb) cb();
    }
  };

  DY.Story = Story;
})();
