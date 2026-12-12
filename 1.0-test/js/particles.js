/* =========================================================
   冬夜 · 造神计划 — 粒子发射器（战斗 / 森林共用）
   对象池：初始化时按画质预分配，运行期绝不 new
   ========================================================= */
(function () {
  'use strict';
  window.DY = window.DY || {};
  var DY = window.DY;

  var CAP = { low: 180, mid: 360, high: 600 };
  var HARD_CAP = 600;

  /* 各类型默认参数：life/size/alpha 均为区间 */
  var TYPES = {
    snow: {
      life: [3.5, 7.5], size: [1.1, 2.4], vx: [-14, 6], vy: [18, 42],
      drag: 0.2, grav: 0, add: false, color: '#cfe9f5', alpha: [0.25, 0.62], kind: 1
    },
    ember: {
      life: [0.7, 1.6], size: [0.8, 2.2], vx: [-16, 16], vy: [-58, -26],
      drag: 0.6, grav: -8, add: true, color: '#f0a35e', alpha: [0.5, 1], kind: 2
    },
    poison: {
      life: [0.9, 1.9], size: [1.6, 3.6], vx: [-22, 22], vy: [-34, -14],
      drag: 0.35, grav: 6, add: true, color: '#7ce0c8', alpha: [0.4, 0.9], kind: 2
    },
    spark: {
      life: [0.22, 0.5], size: [1, 2.2], vx: [-1, 1], vy: [-1, 1],
      speed: [90, 260], drag: 1.6, grav: 300, add: true, color: '#ffd9a8', alpha: [0.7, 1], kind: 3
    },
    hit: {
      life: [0.14, 0.26], size: [8, 18], vx: [0, 0], vy: [0, 0],
      drag: 0, grav: 0, grow: 60, add: true, color: '#fff3dc', alpha: [0.9, 1], kind: 4
    },
    charge: {
      life: [0.35, 0.75], size: [1.2, 2.8], vx: [0, 0], vy: [0, 0],
      drag: 0.1, grav: 0, add: true, color: '#9fd6e8', alpha: [0.5, 1], kind: 2
    },
    afterimage: {
      life: [0.22, 0.4], size: [16, 20], vx: [0, 0], vy: [0, 0],
      drag: 0, grav: 0, add: false, color: '#8fb4c4', alpha: [0.18, 0.3], kind: 5
    },
    mist: {
      life: [4, 8], size: [70, 150], vx: [-10, 10], vy: [-2, 2],
      drag: 0.05, grav: 0, add: false, color: '#9fd6e8', alpha: [0.045, 0.11], kind: 6
    },
    explosion: {
      life: [0.35, 0.6], size: [12, 26], vx: [0, 0], vy: [0, 0],
      drag: 0.2, grav: 0, grow: 220, add: true, color: '#f0a35e', alpha: [0.7, 1], kind: 7
    },
    heal: {
      life: [0.6, 1.1], size: [3, 5], vx: [-14, 14], vy: [-50, -24],
      drag: 0.4, grav: 0, add: true, color: '#8fd6a8', alpha: [0.5, 0.95], kind: 8
    }
  };

  var P = {
    canvas: null,
    tier: 'high',
    cap: 600,
    pool: [],
    alive: 0,
    cursor: 0,
    _bound: false,
    _mist: null,
    _nextId: 0
  };

  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  function slot() {
    return {
      on: false, type: '', kind: 1,
      x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0,
      life: 0, max: 1, size: 1, grow: 0,
      color: '#fff', a0: 1, add: false, drag: 0,
      rot: 0, rv: 0, seed: 0
    };
  }

  function allocate(n) {
    while (P.pool.length < n) P.pool.push(slot());
  }

  function trim(n) {
    while (P.pool.length > n) {
      var s = P.pool.pop();
      if (s && s.on) { s.on = false; P.alive = Math.max(0, P.alive - 1); }
    }
  }

  function take() {
    var n = P.pool.length;
    for (var i = 0; i < n; i++) {
      var idx = (P.cursor + i) % n;
      var s = P.pool[idx];
      if (!s.on) {
        P.cursor = (idx + 1) % n;
        s.on = true;
        P.alive++;
        return s;
      }
    }
    return null;
  }

  function release(s) {
    if (!s.on) return;
    s.on = false;
    P.alive = Math.max(0, P.alive - 1);
  }

  function applyCap(q) {
    var t = CAP[q] ? q : 'high';
    P.tier = t;
    P.cap = Math.min(HARD_CAP, CAP[t] || HARD_CAP);
    if (P.pool.length > P.cap) trim(P.cap);
    else if (P.pool.length < P.cap) allocate(P.cap);
    if (P.cursor >= P.pool.length) P.cursor = 0;
  }

  function mistSprite() {
    if (P._mist) return P._mist;
    try {
      var c = document.createElement('canvas');
      c.width = 64; c.height = 64;
      var x = c.getContext('2d');
      if (x) {
        var g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
        g.addColorStop(0, 'rgba(207,233,245,.55)');
        g.addColorStop(0.55, 'rgba(159,214,232,.22)');
        g.addColorStop(1, 'rgba(159,214,232,0)');
        x.fillStyle = g;
        x.fillRect(0, 0, 64, 64);
      }
      P._mist = c;
    } catch (e) { P._mist = null; }
    return P._mist;
  }

  var Particles = {
    /* 初始化：绑定画布、按 DY.Quality.count() 预分配对象池 */
    init: function (canvas) {
      if (canvas) P.canvas = canvas;
      var q = (DY.Quality && DY.Quality.tier) || P.tier || 'high';
      applyCap(q);
      if (!P._bound && DY.Bus && DY.Bus.on) {
        P._bound = true;
        DY.Bus.on('quality:change', function (t) { Particles.setQuality(t); });
      }
      return P.cap;
    },

    /* 发射：type + 世界坐标 + 可选项 */
    emit: function (type, x, y, opts) {
      var cfg = TYPES[type] || TYPES.snow;
      opts = opts || {};
      var count = Math.max(1, Math.min(48, opts.count || 1));
      for (var i = 0; i < count; i++) {
        if (P.alive >= P.cap) break;
        var s = take();
        if (!s) break;
        var life = opts.life != null ? opts.life : rand(cfg.life[0], cfg.life[1]);
        var size = opts.size != null ? opts.size : rand(cfg.size[0], cfg.size[1]);
        var alpha = opts.alpha != null ? opts.alpha : rand(cfg.alpha[0], cfg.alpha[1]);
        var vx = 0, vy = 0;
        if (opts.dir != null) {
          var spread = opts.spread != null ? opts.spread : 0.6;
          var ang = opts.dir + rand(-spread, spread) * 0.5;
          var sp = opts.speed != null ? opts.speed : rand(80, 160);
          if (opts.speedMin != null || opts.speedMax != null) {
            sp = rand(opts.speedMin != null ? opts.speedMin : 60, opts.speedMax != null ? opts.speedMax : 180);
          }
          vx = Math.cos(ang) * sp;
          vy = Math.sin(ang) * sp;
        } else if (cfg.speed) {
          var a2 = rand(0, Math.PI * 2);
          var sp2 = rand(cfg.speed[0], cfg.speed[1]);
          vx = Math.cos(a2) * sp2;
          vy = Math.sin(a2) * sp2;
        } else {
          vx = opts.vx != null ? opts.vx : rand(cfg.vx[0], cfg.vx[1]);
          vy = opts.vy != null ? opts.vy : rand(cfg.vy[0], cfg.vy[1]);
        }
        if (opts.vx != null) vx = opts.vx;
        if (opts.vy != null) vy = opts.vy;

        s.type = type;
        s.kind = cfg.kind;
        s.x = x + (opts.ox ? rand(-opts.ox, opts.ox) : 0);
        s.y = y + (opts.oy ? rand(-opts.oy, opts.oy) : 0);
        s.vx = vx; s.vy = vy;
        s.ax = 0;
        s.ay = opts.gravity != null ? opts.gravity : (cfg.grav || 0);
        s.life = life; s.max = life;
        s.size = size;
        s.grow = opts.grow != null ? opts.grow : (cfg.grow || 0);
        s.color = opts.color || cfg.color;
        s.a0 = alpha;
        s.add = opts.add != null ? !!opts.add : !!cfg.add;
        s.drag = opts.drag != null ? opts.drag : (cfg.drag || 0);
        s.rot = rand(0, Math.PI * 2);
        s.rv = rand(-3, 3);
        s.seed = (P._nextId = (P._nextId + 1) % 100000) + Math.random();
      }
      return count;
    },

    update: function (dt) {
      if (!(dt > 0)) return;
      if (dt > 0.05) dt = 0.05;
      var pool = P.pool;
      for (var i = 0; i < pool.length; i++) {
        var s = pool[i];
        if (!s.on) continue;
        s.life -= dt;
        if (s.life <= 0) { release(s); continue; }
        if (s.drag) {
          var f = 1 / (1 + s.drag * dt);
          s.vx *= f; s.vy *= f;
        }
        s.vy += s.ay * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += s.rv * dt;
        if (s.grow) s.size += s.grow * dt;
      }
    },

    /* camera: {x,y,scale} —— 屏幕坐标 = (粒子世界坐标 - camera) * scale */
    render: function (ctx, camera) {
      if (!ctx || !P.alive) return;
      var cam = camera || { x: 0, y: 0, scale: 1 };
      var cx = cam.x || 0, cy = cam.y || 0, sc = cam.scale == null ? 1 : cam.scale;
      var pool = P.pool, i, s, sx, sy;

      // 普通混合
      ctx.save();
      for (i = 0; i < pool.length; i++) {
        s = pool[i];
        if (!s.on || s.add) continue;
        sx = (s.x - cx) * sc;
        sy = (s.y - cy) * sc;
        drawOne(ctx, s, sx, sy, sc);
      }
      ctx.restore();

      // 加法混合
      ctx.save();
      if (ctx.globalCompositeOperation !== undefined) ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < pool.length; i++) {
        s = pool[i];
        if (!s.on || !s.add) continue;
        sx = (s.x - cx) * sc;
        sy = (s.y - cy) * sc;
        drawOne(ctx, s, sx, sy, sc);
      }
      ctx.restore();
      if (ctx.globalAlpha !== undefined) ctx.globalAlpha = 1;
    },

    setQuality: function (q) { applyCap(q); },
    count: function () { return P.alive; },
    metrics: function () { return { alive: P.alive, cap: P.cap, tier: P.tier }; },
    pool: P.pool,

    /* 战斗重置：清空所有活粒子（不清池） */
    clear: function () {
      for (var i = 0; i < P.pool.length; i++) P.pool[i].on = false;
      P.alive = 0;
      P.cursor = 0;
    }
  };

  function drawOne(ctx, s, x, y, sc) {
    var t = s.life / s.max;
    var a = s.a0 * (t > 0.72 ? Math.min(1, (1 - t) / 0.28 + 0.35) : Math.min(1, t / 0.55));
    if (a <= 0.004) return;
    var size = Math.max(0.4, s.size * sc);
    ctx.globalAlpha = a;
    ctx.fillStyle = s.color;
    ctx.strokeStyle = s.color;

    switch (s.kind) {
      case 1: // 圆点（雪 / 蓄力）
        ctx.beginPath();
        ctx.arc(x, y, size * 0.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 2: // 发光点（余烬 / 寒毒 / 蓄力）
        ctx.globalAlpha = a * 0.32;
        ctx.beginPath(); ctx.arc(x, y, size * 1.5, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = a;
        ctx.beginPath(); ctx.arc(x, y, size * 0.55, 0, Math.PI * 2); ctx.fill();
        break;
      case 3: // 火星碎片
        ctx.lineWidth = Math.max(0.6, size * 0.6);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - s.vx * 0.018 * sc, y - s.vy * 0.018 * sc);
        ctx.stroke();
        break;
      case 4: // 命中闪光环
        ctx.lineWidth = Math.max(1, 2.2 * sc);
        ctx.beginPath(); ctx.arc(x, y, size, 0, Math.PI * 2); ctx.stroke();
        break;
      case 5: // 翻滚残影
        ctx.beginPath();
        ctx.ellipse(x, y - size * 0.55, size * 0.42, size * 0.78, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 6: { // 冷雾（用预生成柔光贴图，避免每帧建渐变）
        var sp = mistSprite();
        if (sp && ctx.drawImage) {
          ctx.globalAlpha = a;
          ctx.drawImage(sp, x - size, y - size * 0.5, size * 2, size);
        } else {
          ctx.globalAlpha = a * 0.5;
          ctx.beginPath(); ctx.arc(x, y, size * 0.5, 0, Math.PI * 2); ctx.fill();
        }
        break;
      }
      case 7: // 爆炸环
        ctx.lineWidth = Math.max(1.2, 3 * sc);
        ctx.beginPath(); ctx.arc(x, y, size, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = a * 0.4;
        ctx.beginPath(); ctx.arc(x, y, size * 0.45, 0, Math.PI * 2); ctx.fill();
        break;
      case 8: // 治疗十字
        ctx.fillRect(x - size * 0.14, y - size * 0.5, size * 0.28, size);
        ctx.fillRect(x - size * 0.5, y - size * 0.14, size, size * 0.28);
        break;
      default:
        ctx.beginPath();
        ctx.arc(x, y, size * 0.5, 0, Math.PI * 2);
        ctx.fill();
    }
  }

  // 初始化池（脚本加载后画布已存在则顺手预分配；失败不影响后续 init）
  try {
    if (document.getElementById && document.getElementById('gameCanvas')) Particles.init();
  } catch (e) {}

  DY.Particles = Particles;
})();
