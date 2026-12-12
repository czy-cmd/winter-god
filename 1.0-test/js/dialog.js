/* =========================================================
   冬夜 · 造神计划 — 数据驱动对话
   DY.UI.Dialog.play({...}) -> Promise<value|null>
   底部对话框 / 打字机 / 选项 / ESC 清理
   ========================================================= */
(function () {
  'use strict';
  window.DY = window.DY || {};
  var DY = window.DY;
  DY.UI = DY.UI || {};

  var D = { active: null, wrap: null, playing: false };
  var _seq = 0;

  /* ---------------- 微工具 ---------------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function settings() {
    try {
      if (DY.Settings && DY.Settings.get) return DY.Settings.get();
    } catch (e) {}
    return { reducedMotion: false, textScale: 1 };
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
  function isSystemSpeaker(name) {
    if (!name) return false;
    return name.indexOf('系统') >= 0 || name === '暖冬系统';
  }
  function speakerDefault(opts, kind) {
    return opts.who || (kind === 'system' ? '暖冬系统' : (kind === 'player' ? '你' : (opts.title || '？？？')));
  }

  function portraitHTML(kind, kit, name) {
    if (kind === 'system') {
      return '<span class="dlg-portrait dlg-portrait-sys" aria-hidden="true">◈</span>';
    }
    var useKit = kit;
    if (kind === 'player') {
      try { if (DY.Sprites && DY.Sprites.playerKit) useKit = DY.Sprites.playerKit; } catch (e) {}
    }
    try {
      if (DY.Sprites && DY.Sprites.portrait && useKit) {
        var svg = DY.Sprites.portrait(useKit, { uid: 'dlgp' + (++_seq) });
        if (typeof svg === 'string' && svg.indexOf('<svg') === 0) {
          return '<span class="dlg-portrait dlg-portrait-svg">' + svg + '</span>';
        }
      }
    } catch (e) {}
    var ch = String(name || (kind === 'player' ? '你' : '客')).slice(0, 1);
    var color = (useKit && (useKit.coat || useKit.accent)) || (kind === 'player' ? '#7d5a3c' : '#3a4a56');
    return '<span class="dlg-portrait dlg-portrait-fb"><b style="background:' + esc(color) + '">' + esc(ch) + '</b></span>';
  }

  /* ---------------- 核心 ---------------- */
  function cleanup(d) {
    if (!d) return;
    if (d.timer) { clearTimeout(d.timer); d.timer = null; }
    if (d.keyHandler) {
      try { window.removeEventListener('keydown', d.keyHandler, true); } catch (e) {}
      d.keyHandler = null;
    }
    d.typing = false;
    d.choicesShown = false;
    if (D.active === d) { D.active = null; D.playing = false; }
    D.wrap = null;
  }

  function finalize(d, value, fromClose) {
    if (!d || d.settled) return;
    d.settled = true;
    var fn = d.resolve;
    d.resolve = null;
    cleanup(d);
    if (!fromClose) {
      closeOverlay('dialog');      // 触发 onClose，但 settled 已保护
    }
    if (fn) fn(value === undefined ? null : value);
  }

  function setHint(d, text) {
    if (d.hintEl) d.hintEl.textContent = text;
  }

  function finishTyping(d) {
    if (!d || !d.typing) return;
    d.typing = false;
    if (d.timer) { clearTimeout(d.timer); d.timer = null; }
    if (d.textEl) d.textEl.textContent = d.full;
    if (d.textEl) d.textEl.classList.add('done');
    showChoices(d);
    if (!d.choicesShown) setHint(d, '点击 / 空格继续');
  }

  function tick(d) {
    if (!d || d.settled || !d.typing) return;
    d.pos += 1;
    if (d.textEl) d.textEl.textContent = d.full.slice(0, d.pos);
    if (d.pos >= d.full.length) { finishTyping(d); return; }
    var ch = d.full.charAt(d.pos - 1);
    var delay = 18 + (d.full.length % 7);       // 18~24ms
    if (ch === '。' || ch === '！' || ch === '？' || ch === '…' || ch === '—') delay += 80;
    if (ch === '\n') delay += 60;
    d.timer = setTimeout(function () { tick(d); }, delay);
  }

  function showChoices(d) {
    var line = d.lines[d.idx] || {};
    var choices = line.choices || [];
    if (!choices.length || !d.choicesEl) return;
    d.choicesEl.innerHTML = choices.map(function (c, i) {
      var cls = c && c.cls ? ' ' + c.cls : '';
      var text = c && c.text != null ? c.text : '';
      return '<button class="btn dlg-choice' + cls + '" data-choice="' + i + '">' +
        '<span class="dlg-choice-num mono">' + (i + 1) + '</span><span>' + esc(text) + '</span></button>';
    }).join('');
    d.choicesShown = true;
    setHint(d, '选择一项 · 或按数字键 1-' + Math.min(9, choices.length));
    Array.prototype.forEach.call(d.choicesEl.querySelectorAll('[data-choice]'), function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var idx = Number(btn.getAttribute('data-choice')) || 0;
        var c = choices[idx];
        if (!c) return;
        try { if (DY.Audio && DY.Audio.sfx) DY.Audio.sfx('ui'); } catch (err) {}
        finalize(d, c.value === undefined ? c.text : c.value, false);
      });
    });
  }

  function renderLine(d) {
    var line = d.lines[d.idx];
    if (!line) { finalize(d, null, false); return; }
    var kind = line.portrait || d.opts.portrait || 'guest';
    var speaker = line.speaker || speakerDefault(d.opts, kind);
    if (isSystemSpeaker(speaker)) kind = 'system';
    var kit = line.kit || d.opts.kit || null;

    d.typing = false;
    if (d.timer) { clearTimeout(d.timer); d.timer = null; }
    d.choicesShown = false;
    d.full = String(line.text == null ? '' : line.text);
    d.pos = 0;

    if (d.nameEl) d.nameEl.textContent = speaker;
    if (d.titleEl) d.titleEl.textContent = kind === 'system' ? 'Winter System' : (d.opts.title || '');
    if (d.portraitEl) d.portraitEl.innerHTML = portraitHTML(kind, kit, speaker);
    if (d.textEl) {
      d.textEl.className = 'dlg-text' + (kind === 'system' ? ' dlg-line-system' : '') + ' dlg-enter';
      d.textEl.textContent = '';
    }
    if (d.choicesEl) d.choicesEl.innerHTML = '';
    if (d.panel) d.panel.classList.toggle('dlg-system-panel', kind === 'system');

    if (!d.full.length) {
      d.typing = false;
      showChoices(d);
      if (!d.choicesShown) setHint(d, '点击继续');
      return;
    }
    d.typing = true;
    setHint(d, '点击 / 空格补全');
    d.timer = setTimeout(function () { tick(d); }, 30);
  }

  function nextLine(d) {
    d.idx += 1;
    if (d.idx >= d.lines.length) { finalize(d, null, false); return; }
    renderLine(d);
  }

  function advance(d) {
    if (!d || d.settled) return;
    if (d.typing) { finishTyping(d); return; }
    if (d.choicesShown) return;
    nextLine(d);
  }

  function start(opts, lines, resolve) {
    ensureUI();
    var st = settings();
    var d = {
      opts: opts,
      lines: lines,
      idx: 0,
      pos: 0,
      full: '',
      typing: false,
      choicesShown: false,
      timer: null,
      settled: false,
      resolve: resolve,
      panel: null,
      keyHandler: null,
      nameEl: null,
      titleEl: null,
      textEl: null,
      choicesEl: null,
      portraitEl: null,
      hintEl: null
    };
    D.active = d;
    D.playing = true;

    var panel = document.createElement('div');
    panel.className = 'panel dlg-panel' + (opts.portrait === 'system' ? ' dlg-system-panel' : '');
    panel.style.width = 'min(96vw,920px)';
    panel.style.setProperty('--dlg-fs', String(Number(st.textScale) || 1));
    if (st.reducedMotion) panel.classList.add('dlg-reduced');
    panel.innerHTML = '' +
      '<div class="dlg-layout">' +
      '  <div class="dlg-portrait-wrap" data-portrait></div>' +
      '  <div class="dlg-main">' +
      '    <div class="dlg-nameplate">' +
      '      <span class="dlg-name" data-name>？？？</span>' +
      '      <span class="dlg-title" data-title></span>' +
      '    </div>' +
      '    <div class="dlg-text" data-text></div>' +
      '    <div class="dlg-choices" data-choices></div>' +
      '    <div class="dlg-hintbar"><span class="dlg-hint" data-hint>点击 / 空格继续</span>' +
      '      <span class="dlg-hint-esc mono">ESC 关闭</span></div>' +
      '  </div>' +
      '</div>';
    d.panel = panel;
    d.portraitEl = panel.querySelector('[data-portrait]');
    d.nameEl = panel.querySelector('[data-name]');
    d.titleEl = panel.querySelector('[data-title]');
    d.textEl = panel.querySelector('[data-text]');
    d.choicesEl = panel.querySelector('[data-choices]');
    d.hintEl = panel.querySelector('[data-hint]');

    panel.addEventListener('click', function (e) {
      var t = e.target;
      if (t && t.closest && (t.closest('button') || t.closest('.dlg-choices'))) return;
      advance(d);
    });

    d.keyHandler = function (e) {
      if (!D.active || D.active !== d || d.settled) return;
      var key = e.key;
      if (key === 'Escape') return;                  // 交给 core 关闭
      if (key === ' ' || key === 'Spacebar' || key === 'Enter') {
        var ae = document.activeElement;
        if (ae && ae.tagName === 'BUTTON') return;   // 让按钮自己响应
        e.preventDefault();
        advance(d);
        return;
      }
      if (d.choicesShown && /^[1-9]$/.test(key)) {
        var idx = Number(key) - 1;
        var line = d.lines[d.idx] || {};
        var c = (line.choices || [])[idx];
        if (c) {
          e.preventDefault();
          try { if (DY.Audio && DY.Audio.sfx) DY.Audio.sfx('ui'); } catch (err) {}
          finalize(d, c.value === undefined ? c.text : c.value, false);
        }
      }
    };
    window.addEventListener('keydown', d.keyHandler, true);

    D.wrap = DY.UI.openOverlay('dialog', panel, {
      clear: true,
      onClose: function () {
        if (!d.settled) finalize(d, null, true);
        else cleanup(d);
      }
    });
    if (D.wrap && D.wrap.classList) D.wrap.classList.add('dlg-overlay');
    renderLine(d);
  }

  /* ---------------- 对外 API ---------------- */
  function play(opts) {
    opts = opts || {};
    var raw = Array.isArray(opts.lines) ? opts.lines : [];
    var lines = raw.map(function (l) {
      if (typeof l === 'string') return { text: l };
      return l || { text: '' };
    });
    lines = lines.filter(function (l) {
      return l && (l.text != null || (l.choices && l.choices.length));
    });
    if (!lines.length) {
      try { if (DY.UI.toast) DY.UI.toast('这段对话没有内容。'); } catch (e) {}
      return Promise.resolve(null);
    }
    if (D.active) {
      try { closeOverlay('dialog'); } catch (e) {}
    }
    return new Promise(function (resolve) {
      start(opts, lines, resolve);
    });
  }

  function close() {
    if (hasOverlay('dialog')) closeOverlay('dialog');
  }
  function isPlaying() { return !!D.active; }

  DY.UI.Dialog = {
    play: play,
    close: close,
    isPlaying: isPlaying
  };
})();
