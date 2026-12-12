/* =========================================================
   冬夜 · 造神计划 — 战斗共用框架
   6×6 店内保卫战（defense）与森林狩猎（hunt）共用同一内核：
   移动 / 自动弧光 / 翻滚 / 蓄力重击 / 技能能量 / 波次 / 词条 / 结算
   纯 Canvas 2D，classic script，无外部资源
   ========================================================= */
(function () {
  'use strict';
  window.DY = window.DY || {};
  var DY = window.DY;

  /* =======================================================
     1. 小工具
     ======================================================= */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function randi(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); }
  function dist(x1, y1, x2, y2) { var dx = x2 - x1, dy = y2 - y1; return Math.sqrt(dx * dx + dy * dy); }
  function norm(x, y) { var d = Math.sqrt(x * x + y * y) || 1; return { x: x / d, y: y / d }; }
  function num(v, d) { return (typeof v === 'number' && isFinite(v)) ? v : d; }
  function now() { return (window.performance && window.performance.now) ? window.performance.now() : Date.now(); }
  function normAngle(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
  function fmtTime(sec) {
    sec = Math.max(0, Math.ceil(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? '0' + m : m) + ':' + (s < 10 ? '0' + s : s);
  }
  function el(tag, cls, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (parent) parent.appendChild(e);
    return e;
  }

  function makeRng(seed) {
    var s = (seed === undefined || seed === null) ? 0x9e3779b9 : (seed | 0);
    if (!s) s = 0x9e3779b9;
    function imul(a, b) { return Math.imul ? Math.imul(a, b) : ((a * b) | 0); }
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = imul(s ^ (s >>> 15), 1 | s);
      t = (t + imul(t ^ (t >>> 7), 61 | t)) | 0;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffleRng(arr, rng) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function readBeta() {
    try {
      if (DY.Save && DY.Save.get) {
        var run = DY.Save.get().run;
        if (run && typeof run.beta === 'number') return run.beta;
      }
    } catch (e) {}
    return 0;
  }
  function settings() {
    try { if (DY.Settings && DY.Settings.get) return DY.Settings.get() || {}; } catch (e) {}
    return {};
  }
  function sfx(name) {
    try { if (DY.Audio && DY.Audio.sfx) DY.Audio.sfx(name); } catch (e) {}
  }

  /* =======================================================
     2. 数值（唯一来源 DY.Data.balance；缺失时同值兜底）
     ======================================================= */
  var DEF_PLAYER = {
    hp: 100, speed: 238, radius: 15, atk: 12, range: 112, interval: 0.55,
    critChance: 0.1, critMul: 1.7, rollCd: 1.1, rollTime: 0.22, rollInvuln: 0.16,
    rollSpeed: 620, autoAimRange: 320,
    skills: [
      { id: 'furnace', name: '火炉灼烧', key: 'I', cd: 14, radius: 150, nearFurnace: 190, dmg: 45, burn: 3 },
      { id: 'potion', name: '寒毒药剂', key: 'O', cd: 10, radius: 110, dmg: 22, slow: 2 },
      { id: 'overload', name: '炉心过载', key: 'P', cd: 30, radius: 240, dmg: 90, knock: 160 }
    ]
  };
  var DEF_ENEMIES = {
    walker: { key: 'walker', name: '寒尸', hp: 45, speed: 66, dmg: 8, radius: 17, coin: [3, 7], rare: 0.02, color: '#9fb7bd' },
    swift: { key: 'swift', name: '疾尸', hp: 30, speed: 108, dmg: 6, radius: 14, coin: [2, 5], rare: 0.02, color: '#c3d8e0' },
    brute: { key: 'brute', name: '厚甲寒尸', hp: 92, speed: 50, dmg: 13, radius: 22, coin: [6, 11], rare: 0.05, color: '#7f929c' },
    splitter: { key: 'splitter', name: '裂尸', hp: 60, speed: 62, dmg: 9, radius: 19, coin: [4, 8], rare: 0.04, color: '#9a8fae' },
    bomber: { key: 'bomber', name: '自爆寒尸', hp: 38, speed: 82, dmg: 22, radius: 16, coin: [5, 9], rare: 0.05, color: '#b9877f' },
    elite: { key: 'elite', name: '编号精英', hp: 180, speed: 58, dmg: 16, radius: 26, coin: [14, 24], rare: 0.18, color: '#d8b48a' }
  };
  var DEF_AFFIX_APPLY = {
    armored: { hpMul: 1.15, armor: 0.4, knockResist: 0.7 },
    swift: { speedMul: 1.3 },
    poison: { poisonSlow: 0.3, poisonTime: 2.2 },
    split: { splitCount: 2, splitHp: 0.4 },
    bomber: { explodeAt: 0.0, explodeRadius: 92, explodeDmg: 24 }
  };
  var DEF_UPGRADES = [
    { id: 'range', name: '更长的弧光', desc: '攻击范围 +18%', max: 3, icon: '⌒' },
    { id: 'speed', name: '手更快', desc: '攻击间隔 -15%', max: 3, icon: '⟳' },
    { id: 'roll', name: '雪地翻滚', desc: '翻滚冷却 -18%', max: 3, icon: '↯' },
    { id: 'fire', name: '炉火附魔', desc: '火炉伤害 +25%', max: 3, icon: '♨' },
    { id: 'resist', name: '寒毒抗体', desc: '寒毒抗性 +30%', max: 3, icon: '❄' },
    { id: 'luck', name: '拾荒者', desc: '掉落品质 +1', max: 2, icon: '◇' },
    { id: 'move', name: '轻装', desc: '移速 +8%', max: 3, icon: '➤' },
    { id: 'crit', name: '冷刃', desc: '暴击率 +8%', max: 3, icon: '✧' },
    { id: 'skill', name: '余烬循环', desc: '技能冷却 -15%', max: 3, icon: '✷' },
    { id: 'vital', name: '多一口气', desc: '生命上限 +25', max: 3, icon: '❤' }
  ];
  var DEF_AFFIXES = [
    { id: 'armored', name: '厚甲', unlockBeta: 15, color: '#c9b58c' },
    { id: 'swift', name: '快速', unlockBeta: 25, color: '#9fd6e8' },
    { id: 'poison', name: '寒毒', unlockBeta: 35, color: '#7ce0c8' },
    { id: 'split', name: '分裂', unlockBeta: 50, color: '#c9a6ea' },
    { id: 'bomber', name: '自爆', unlockBeta: 65, color: '#b9877f' }
  ];
  var DEF_DROPS = [
    { id: 'coin', name: '雪币', chance: 1.0, min: 20, max: 45, kind: 'coin' },
    { id: 'fuel', name: '柴火', chance: 0.55, min: 1, max: 3, kind: 'fuel' },
    { id: 'meat', name: '兽肉', chance: 0.6, min: 1, max: 2, kind: 'meat' },
    { id: 'paper', name: '检测试纸', chance: 0.3, min: 1, max: 1, kind: 'paper' },
    { id: 'rare', name: '稀有物质', chance: 0.16, min: 1, max: 2, kind: 'rare' },
    { id: 'medicine', name: '药剂原料', chance: 0.2, min: 1, max: 1, kind: 'medicine' }
  ];

  function loadCfg() {
    var B = (DY.Data && DY.Data.balance) || {};
    var C = B.combat || {};
    var pb = C.player || {};
    var p = {};
    for (var k in DEF_PLAYER) {
      if (!Object.prototype.hasOwnProperty.call(DEF_PLAYER, k)) continue;
      if (k === 'skills') p[k] = Array.isArray(pb[k]) && pb[k].length ? pb[k] : DEF_PLAYER[k];
      else p[k] = num(pb[k], DEF_PLAYER[k]);
    }
    var IT = (DY.Data && DY.Data.items) || {};
    return {
      p: p,
      enemies: C.enemies || DEF_ENEMIES,
      affixApply: C.affixApply || DEF_AFFIX_APPLY,
      diff: B.diff || {},
      upgrades: IT.runUpgrades || B.runUpgrades || DEF_UPGRADES,
      drops: IT.drops || DEF_DROPS,
      affixes: IT.affixes || DEF_AFFIXES,
      prices: B.prices || {}
    };
  }

  var FURNACE_HP = 260;
  var BODY_H = { furnace: 78, counter: 50, detect: 46, research: 46, table: 40, shelf: 86, bed: 34, door: 96, crate: 40, barrel: 44 };
  var FALLBACK_FURNITURE = [
    { id: 'counter', name: '柜台', kind: 'counter', gx: 4, gy: 0, w: 2, h: 1, hp: 100, maxHp: 100 },
    { id: 'detect', name: '检测台', kind: 'detect', gx: 0, gy: 2, w: 1, h: 1, hp: 100, maxHp: 100 },
    { id: 'research', name: '研究台', kind: 'research', gx: 5, gy: 1, w: 1, h: 1, hp: 100, maxHp: 100 },
    { id: 'table_a', name: '靠窗桌', kind: 'table', gx: 1, gy: 4, w: 1, h: 1, hp: 100, maxHp: 100 },
    { id: 'table_b', name: '火炉桌', kind: 'table', gx: 3, gy: 3, w: 1, h: 1, hp: 100, maxHp: 100 },
    { id: 'shelf', name: '货架', kind: 'shelf', gx: 5, gy: 4, w: 1, h: 1, hp: 100, maxHp: 100 },
    { id: 'bed', name: '窄床', kind: 'bed', gx: 0, gy: 5, w: 1, h: 1, hp: 100, maxHp: 100 },
    { id: 'door', name: '店门', kind: 'door', gx: 4, gy: 5, w: 1, h: 1, hp: 100, maxHp: 100 }
  ];

  /* =======================================================
     3. Canvas 小画具
     ======================================================= */
  function ellipse(ctx, x, y, rx, ry, rot) {
    ctx.beginPath();
    if (ctx.ellipse) ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, Math.PI * 2);
    else ctx.arc(x, y, Math.max(rx, ry), 0, Math.PI * 2);
    ctx.closePath();
  }
  function polyPath(ctx, pts, close) {
    if (!pts || !pts.length) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    if (close !== false) ctx.closePath();
  }
  function ptInPoly(x, y, pts) {
    var inside = false;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var xi = pts[i].x, yi = pts[i].y, xj = pts[j].x, yj = pts[j].y;
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / ((yj - yi) || 0.00001) + xi)) inside = !inside;
    }
    return inside;
  }
  function closestOnSeg(px, py, ax, ay, bx, by) {
    var abx = bx - ax, aby = by - ay;
    var t = ((px - ax) * abx + (py - ay) * aby) / ((abx * abx + aby * aby) || 1);
    t = clamp(t, 0, 1);
    return { x: ax + abx * t, y: ay + aby * t };
  }
  function closestOnPoly(px, py, pts) {
    var best = { x: pts[0].x, y: pts[0].y, d: 1e9 };
    for (var i = 0; i < pts.length; i++) {
      var a = pts[i], b = pts[(i + 1) % pts.length];
      var q = closestOnSeg(px, py, a.x, a.y, b.x, b.y);
      var d = dist(px, py, q.x, q.y);
      if (d < best.d) best = { x: q.x, y: q.y, d: d };
    }
    best.inside = ptInPoly(px, py, pts);
    return best;
  }

  function drawMiniBar(ctx, x, y, w, h, pct, color, bg) {
    pct = clamp(pct, 0, 1);
    ctx.globalAlpha = 1;
    ctx.fillStyle = bg || 'rgba(4,8,12,.78)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color || '#eaa39c';
    if (pct > 0) ctx.fillRect(x + 1, y + 1, Math.max(0.5, (w - 2) * pct), Math.max(0.5, h - 2));
    ctx.strokeStyle = 'rgba(0,0,0,.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }

  /* =======================================================
     4. 角色绘制
     ======================================================= */
  function drawPlayerActor(ctx, b, sx, sy, scale) {
    var p = b.player;
    var sp = (DY.Sprites && DY.Sprites.drawActor) ? DY.Sprites : null;
    var o = {
      x: sx, y: sy, scale: scale, facing: p.facing || 1,
      walk: p.walk || 0, lantern: true,
      kit: sp ? (sp.playerKit || undefined) : null
    };
    if (sp) sp.drawActor(ctx, o);
    else drawPlayerFallback(ctx, o);
    // 受击闪白
    if (p.hurt > 0) {
      ctx.save();
      ctx.globalAlpha = clamp(p.hurt * 5, 0, 0.75);
      ctx.fillStyle = '#fff';
      ellipse(ctx, sx, sy - 34 * scale, 13 * scale, 26 * scale);
      ctx.fill();
      ctx.restore();
    }
    // 翻滚无敌微光
    if (b.roll.invuln > 0) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = '#9fd6e8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx, sy - 20 * scale, 26 * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPlayerFallback(ctx, o) {
    var s = o.scale || 1;
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.scale((o.facing || 1) * s, s);
    ctx.fillStyle = 'rgba(0,0,0,.38)';
    ellipse(ctx, 0, 2, 15, 5); ctx.fill();
    ctx.strokeStyle = '#1d242a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    var sw = Math.sin((o.walk || 0) * 10) * 4;
    ctx.beginPath(); ctx.moveTo(-5, -18); ctx.lineTo(-6 + sw, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(5, -18); ctx.lineTo(6 - sw, 0); ctx.stroke();
    var g = ctx.createLinearGradient(0, -52, 0, -12);
    g.addColorStop(0, '#2b343c'); g.addColorStop(1, '#1d242a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-11, -48); ctx.quadraticCurveTo(0, -53, 11, -48);
    ctx.lineTo(14, -16); ctx.quadraticCurveTo(0, -11, -14, -16);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d8b49a';
    ctx.beginPath(); ctx.arc(0, -58, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a4641';
    ctx.beginPath(); ctx.arc(0, -60, 10, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
    ctx.strokeStyle = '#a83f35'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-9, -48); ctx.quadraticCurveTo(0, -43, 9, -48); ctx.stroke();
    ctx.fillStyle = 'rgba(240,163,94,.9)';
    ctx.beginPath(); ctx.arc(15, -23, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawEnemyActor(ctx, b, e, sx, sy, scale) {
    var s = scale * (e.size || 1);
    var flash = e.hurt > 0;
    var col = flash ? '#ffffff' : (e.color || '#9fb7bd');
    var dark = flash ? '#e9f2f5' : '#5b6a72';
    ctx.save();
    // 接触阴影
    ctx.fillStyle = 'rgba(0,0,0,.4)';
    ellipse(ctx, sx, sy + 2, 13 * s, 4.6 * s); ctx.fill();

    // 佝偻的腿
    ctx.strokeStyle = dark;
    ctx.lineWidth = Math.max(2, 4.5 * s);
    ctx.lineCap = 'round';
    var swing = Math.sin((e.walk || 0) * 9) * 4 * s;
    ctx.beginPath(); ctx.moveTo(sx - 4 * s, sy - 16 * s); ctx.lineTo(sx - 7 * s + swing, sy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx + 4 * s, sy - 16 * s); ctx.lineTo(sx + 7 * s - swing, sy); ctx.stroke();

    // 躯干（前倾）
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(sx - 10 * s, sy - 16 * s);
    ctx.quadraticCurveTo(sx - 16 * s, sy - 36 * s, sx - 2 * s, sy - 42 * s);
    ctx.quadraticCurveTo(sx + 14 * s, sy - 40 * s, sx + 11 * s, sy - 18 * s);
    ctx.quadraticCurveTo(sx, sy - 12 * s, sx - 10 * s, sy - 16 * s);
    ctx.closePath(); ctx.fill();

    // 手臂（下垂）
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(2, 3.6 * s);
    ctx.beginPath(); ctx.moveTo(sx - 9 * s, sy - 36 * s); ctx.lineTo(sx - 15 * s, sy - 20 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx + 10 * s, sy - 36 * s); ctx.lineTo(sx + 16 * s, sy - 19 * s); ctx.stroke();

    // 头
    ctx.fillStyle = flash ? '#fff' : '#c8d6da';
    ellipse(ctx, sx + 1 * s, sy - 48 * s, 8 * s, 9.5 * s, -0.25); ctx.fill();
    // 空眼眶
    if (!flash) {
      ctx.fillStyle = 'rgba(124,224,200,.85)';
      ctx.beginPath(); ctx.arc(sx - 2 * s, sy - 50 * s, 1.6 * s, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(sx + 4 * s, sy - 50 * s, 1.6 * s, 0, Math.PI * 2); ctx.fill();
    }
    // 编号牌
    var plate = e.elite ? '#d8b48a' : '#d9d2c2';
    ctx.fillStyle = plate;
    ctx.fillRect(sx - 7 * s, sy - 31 * s, 14 * s, 6 * s);
    ctx.fillStyle = '#3a2a24';
    if (ctx.fillText) {
      ctx.font = Math.max(4, 5 * s) + 'px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('No.' + (e.num || 7), sx, sy - 26.5 * s);
      ctx.textAlign = 'left';
    }
    // 精英金色轮廓 + 寒毒标记
    if (e.elite) {
      ctx.strokeStyle = 'rgba(232,193,133,.75)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(sx, sy - 28 * s, 20 * s, 0, Math.PI * 2); ctx.stroke();
    }
    // 血条
    if (e.hp < e.maxHp) {
      drawMiniBar(ctx, sx - 14 * s, sy - 62 * s, 28 * s, 3.2 * s, e.hp / e.maxHp,
        e.elite ? '#e8c185' : '#b3352c');
    }
    // 词条小点
    var ai = 0;
    for (var id in e.affixes) {
      if (!e.affixes[id]) continue;
      var colr = '#9fb7bd';
      for (var i = 0; i < b.cfg.affixes.length; i++) if (b.cfg.affixes[i].id === id) colr = b.cfg.affixes[i].color || colr;
      ctx.fillStyle = colr;
      ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.arc(sx - 9 * s + ai * 5 * s, sy - 66 * s, 1.7 * s, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ai++;
    }
    ctx.restore();
  }

  var PREY_STYLE = {
    chicken: { r: 10, color: '#f2ecdc', accent: '#c05a3c', meat: 1, name: '雪鸡' },
    pig: { r: 15, color: '#d3a99a', accent: '#9c6a5c', meat: 2, name: '冻猪' },
    cow: { r: 22, color: '#d8ddda', accent: '#7f8a86', meat: 3, name: '雪牛' }
  };
  function drawPreyActor(ctx, b, e, sx, sy, scale) {
    var st = PREY_STYLE[e.key] || PREY_STYLE.chicken;
    var s = scale * (e.size || 1);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.34)';
    ellipse(ctx, sx, sy + 2, st.r * 1.25 * s, 4 * s); ctx.fill();
    ctx.fillStyle = e.hurt > 0 ? '#fff' : st.color;
    ellipse(ctx, sx, sy - st.r * 0.8 * s, st.r * 1.25 * s, st.r * 0.82 * s); ctx.fill();
    // 头
    var hx = sx + st.r * 0.95 * s * (e.face || 1);
    var hy = sy - st.r * 1.05 * s;
    ctx.beginPath();
    ctx.arc(hx, hy, st.r * 0.55 * s, 0, Math.PI * 2);
    ctx.fill();
    // 口鼻 / 眼睛（让猎物一眼能认出来）
    ctx.fillStyle = st.accent;
    ellipse(ctx, hx + st.r * 0.3 * s * (e.face || 1), hy + st.r * 0.12 * s, st.r * 0.3 * s, st.r * 0.2 * s); ctx.fill();
    ctx.fillStyle = '#1b1410';
    ctx.beginPath(); ctx.arc(hx + st.r * 0.1 * s * (e.face || 1), hy - st.r * 0.15 * s, Math.max(0.8, st.r * 0.09 * s), 0, Math.PI * 2); ctx.fill();
    // 尾巴
    ctx.strokeStyle = st.accent;
    ctx.lineWidth = Math.max(1.2, 1.9 * s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx - st.r * 1.15 * s * (e.face || 1), sy - st.r * 0.95 * s);
    ctx.lineTo(sx - st.r * 1.45 * s * (e.face || 1), sy - st.r * 1.28 * s);
    ctx.stroke();
    // 腿
    ctx.strokeStyle = st.accent;
    ctx.lineWidth = Math.max(1.4, 2.2 * s);
    var sw = Math.sin((e.walk || 0) * 12) * st.r * 0.25 * s;
    ctx.beginPath(); ctx.moveTo(sx - st.r * 0.5 * s, sy - st.r * 0.25 * s); ctx.lineTo(sx - st.r * 0.5 * s + sw, sy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx + st.r * 0.5 * s, sy - st.r * 0.25 * s); ctx.lineTo(sx + st.r * 0.5 * s - sw, sy); ctx.stroke();
    // 耳/角
    ctx.fillStyle = st.accent;
    if (e.key === 'chicken') {
      ctx.beginPath(); ctx.arc(sx + st.r * 0.95 * s * (e.face || 1), sy - st.r * 1.5 * s, st.r * 0.2 * s, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(sx + st.r * 0.55 * s, sy - st.r * 1.35 * s); ctx.lineTo(sx + st.r * 0.8 * s, sy - st.r * 1.8 * s); ctx.lineTo(sx + st.r * 1.0 * s, sy - st.r * 1.35 * s); ctx.fill();
    }
    if (e.hp < e.maxHp) drawMiniBar(ctx, sx - 12 * s, sy - st.r * 2.3 * s, 24 * s, 3 * s, e.hp / e.maxHp, '#d9a6a0');
    ctx.restore();
  }

  function drawGuestActor(ctx, b, g, sx, sy, scale) {
    var sp = (DY.Sprites && DY.Sprites.drawActor) ? DY.Sprites : null;
    if (sp && g.kit) {
      sp.drawActor(ctx, { x: sx, y: sy, scale: scale * 0.92, facing: -1, walk: 0, kit: g.kit });
    } else {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ellipse(ctx, sx, sy + 2, 12 * scale, 4 * scale); ctx.fill();
      ctx.fillStyle = g.downed ? '#4a4a46' : '#3a4248';
      ellipse(ctx, sx, sy - 18 * scale, 9 * scale, 14 * scale); ctx.fill();
      ctx.fillStyle = '#d8b49a';
      ctx.beginPath(); ctx.arc(sx, sy - 36 * scale, 7 * scale, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (g.hurt > 0) {
      ctx.save();
      ctx.globalAlpha = clamp(g.hurt * 3, 0, 0.6);
      ctx.fillStyle = '#fff';
      ellipse(ctx, sx, sy - 30 * scale, 12 * scale, 24 * scale); ctx.fill();
      ctx.restore();
    }
    if (g.satisfaction < 100 && !g.downed) {
      drawMiniBar(ctx, sx - 13 * scale, sy - 54 * scale, 26 * scale, 3 * scale, g.satisfaction / 100, '#eaa39c');
    }
    if (g.downed) {
      ctx.save();
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = '#eaa39c';
      if (ctx.fillText) {
        ctx.font = Math.round(12 * scale) + 'px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('离席', sx, sy - 52 * scale);
        ctx.textAlign = 'left';
      }
      ctx.restore();
    }
  }

  function drawPickup(ctx, b, pk) {
    var sc = b.world.toScreen(b, pk.x, pk.y);
    var s = b.world.actorScale(b) * (pk.type === 'supply' ? 1.15 : 1);
    var bob = Math.sin(b.t * 3 + (pk.seed || 0)) * 3 * s;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ellipse(ctx, sc.x, sc.y + 2, 12 * s, 4 * s); ctx.fill();
    ctx.translate(sc.x, sc.y + bob);
    if (pk.type === 'rare') {
      ctx.fillStyle = '#7ce0c8';
      ctx.beginPath();
      ctx.moveTo(0, -26 * s); ctx.lineTo(9 * s, -13 * s); ctx.lineTo(0, 0); ctx.lineTo(-9 * s, -13 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.beginPath();
      ctx.moveTo(0, -26 * s); ctx.lineTo(4 * s, -13 * s); ctx.lineTo(0, -7 * s); ctx.lineTo(-4 * s, -13 * s);
      ctx.closePath(); ctx.fill();
    } else if (pk.type === 'supply') {
      ctx.fillStyle = '#5a4632';
      ctx.fillRect(-14 * s, -28 * s, 28 * s, 26 * s);
      ctx.fillStyle = '#7a6144';
      ctx.fillRect(-14 * s, -28 * s, 28 * s, 7 * s);
      ctx.strokeStyle = 'rgba(240,163,94,.85)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-14 * s, -28 * s, 28 * s, 26 * s);
      ctx.fillStyle = '#e8c185';
      ctx.fillRect(-3 * s, -24 * s, 6 * s, 18 * s);
    } else if (pk.type === 'coin') {
      ctx.fillStyle = '#e8c185';
      ctx.beginPath(); ctx.arc(0, -12 * s, 8 * s, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, -12 * s, 5 * s, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.fillStyle = '#a8504a';
      ellipse(ctx, 0, -12 * s, 10 * s, 7 * s); ctx.fill();
      ctx.fillStyle = '#e8d9cf';
      ctx.fillRect(-2 * s, -18 * s, 3 * s, 10 * s);
    }
    ctx.restore();
  }

  function drawMarker(ctx, b, mk) {
    var sc = b.world.toScreen(b, mk.x, mk.y);
    var s = b.world.actorScale(b);
    var pulse = 1 + Math.sin(b.t * 5) * 0.08;
    ctx.save();
    ctx.translate(sc.x, sc.y);
    // 地面圈
    ctx.strokeStyle = mk.kind === 'guest' ? 'rgba(232,193,133,.65)' : 'rgba(159,214,232,.6)';
    ctx.lineWidth = 2;
    ellipse(ctx, 0, 0, 26 * s * pulse, 11 * s * pulse);
    ctx.stroke();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = mk.kind === 'guest' ? '#e8c185' : '#9fd6e8';
    ctx.fill();
    ctx.globalAlpha = 1;
    if (mk.kind === 'guest') {
      // 蜷坐的人影
      ctx.fillStyle = 'rgba(30,40,48,.92)';
      ellipse(ctx, 0, -16 * s, 9 * s, 12 * s); ctx.fill();
      ctx.fillStyle = '#c9b49a';
      ctx.beginPath(); ctx.arc(0, -30 * s, 6.5 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a83f35';
      ctx.fillRect(-8 * s, -22 * s, 16 * s, 3 * s);
    } else {
      ctx.fillStyle = 'rgba(40,52,60,.95)';
      ctx.fillRect(-12 * s, -26 * s, 24 * s, 22 * s);
      ctx.strokeStyle = 'rgba(159,214,232,.6)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-12 * s, -26 * s, 24 * s, 22 * s);
      ctx.fillStyle = '#9fd6e8';
      ctx.fillRect(-2 * s, -22 * s, 4 * s, 14 * s);
      ctx.fillRect(-8 * s, -17 * s, 16 * s, 4 * s);
    }
    // 营救进度
    if (mk.progress > 0) {
      ctx.strokeStyle = '#f0a35e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -12 * s, 22 * s, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(mk.progress / 1.2, 0, 1));
      ctx.stroke();
    }
    ctx.restore();
  }

  /* =======================================================
     5. 战斗主体
     ======================================================= */
  function Battle(world, opts) {
    opts = opts || {};
    this.world = world;
    this.mode = world.mode;
    this.onEnd = typeof opts.onEnd === 'function' ? opts.onEnd : null;
    this.seed = (opts.seed === undefined || opts.seed === null) ? ((Math.random() * 1e9) | 0) : opts.seed;
    this.rng = makeRng(this.seed);
    this.beta = num(opts.beta, readBeta());
    this.cfg = loadCfg();

    this.player = null;
    this.enemies = [];
    this.pickups = [];
    this.markers = [];
    this.buffs = {};
    this.texts = [];
    this.slashes = [];
    this.rings = [];
    this.projectiles = [];
    this.rescuedGuests = [];

    this.upLevels = {};
    this.upgradeLog = [];
    this.upgradeOpen = false;
    this.upgradeChosen = false;
    this.upgradeCallback = null;
    this.picks = null;

    this.stats = { kills: 0, attacks: 0, heavies: 0, rescues: 0, guestDamage: 0, coin: 0, rare: 0, meat: 0 };
    this.keys = { up: false, down: false, left: false, right: false, interact: false };
    this.aim = { x: 0, y: 0, active: false, movedAt: -1e9 };
    this.attackHeld = false;
    this.attackCd = 0;
    this.roll = { t: 0, cd: 0, invuln: 0, dx: 0, dy: 0 };
    this.atkRecover = 0;
    this.moving = false;
    this.afterimageTimer = 0;
    this.skills = [];
    this.poison = { stacks: 0, t: 0 };
    this.fireRingTick = 0;
    this.hitstop = 0;
    this.shakeAmp = 0;
    this.shakeT = 0;
    this.shakeDur = 0.18;
    this.t = 0;
    this.wallStart = now();
    this.ended = false;
    this.active = false;
    this.listeners = [];
    this.hud = null;
    this.canvas = null;
    this.ctx = null;
    this.dpr = 1;
    this.view = { w: 1280, h: 720 };
    this.worldData = null;

    this.wave = 0;
    this.waveTotal = 0;
    this.waveState = 'intro';
    this.introT = 1.2;
    this.respiteT = 0;
    this.spawnQueue = [];
    this.spawnGap = 0.2;
    this.bannerT = 0;
    this.nearMarker = null;
    this._eid = 0;
  }

  Battle.prototype.begin = function () {
    var cv = document.getElementById('gameCanvas');
    if (!cv) { console.warn('[Combat] 缺少 #gameCanvas，战斗无法开始'); return false; }
    this.canvas = cv;
    this.ctx = cv.getContext('2d');
    if (!this.ctx) { console.warn('[Combat] Canvas 2D 不可用'); return false; }
    this.fit();
    try { if (document.body) document.body.classList.add('in-combat'); } catch (e) {}
    if (DY.Particles && DY.Particles.init) DY.Particles.init(cv);
    if (DY.Particles && DY.Particles.clear) DY.Particles.clear();
    this.world.build(this);
    this.buildPlayer();
    this.world.spawnPlayer(this);
    this.world.resize(this);
    this.bindEvents();
    this.hud = new Hud(this);
    this.hud.create();
    this.active = true;
    this.introT = this.mode === 'defense' ? 1.1 : 0.8;
    var D = this.worldData || {};
    this.waveTotal = this.mode === 'defense' ? (D.waveTotal || this.waveCount()) : 0;
    this.banner(this.mode === 'defense' ? '第 1 波 · 它们闻到了火' : '进林子 · 别空手回来');
    return true;
  };

  Battle.prototype.buildPlayer = function () {
    var p = this.cfg.p;
    this.player = {
      x: 0, y: 0, r: p.radius, hp: p.hp, maxHp: p.hp,
      facing: 1, walk: 0, hurt: 0,
      speed: p.speed, range: p.range, interval: p.interval, atk: p.atk,
      critChance: p.critChance, critMul: p.critMul,
      rollTime: p.rollTime, rollInvuln: p.rollInvuln, rollSpeed: p.rollSpeed,
      rollCdMax: p.rollCd,
      skillCdScale: 1,
      resist: 0
    };
    this.skills = (p.skills || []).map(function (cfg) {
      return { id: cfg.id, name: cfg.name, key: cfg.key, cfg: cfg, cd: 0 };
    });
    this.attackCd = 0;
    this.refreshDerived();
  };

  Battle.prototype.refreshDerived = function () {
    var p = this.player, base = this.cfg.p, up = this.upLevels;
    // 旧存档的「重劈」层数折算为暴击，避免旧升级找不到
    if (up.charge && !up.crit) up.crit = up.charge;
    if (up.charge) delete up.charge;
    var vital = up.vital || 0;
    var newMax = base.hp + vital * 25;
    var dh = newMax - p.maxHp;
    p.maxHp = newMax;
    if (dh > 0) p.hp = Math.min(newMax, p.hp + dh);
    else p.hp = Math.min(p.hp, newMax);
    var bSpd = this.buffs.speed ? this.buffs.speed.mul : 1;
    var bRange = this.buffs.range ? this.buffs.range.mul : 1;
    var bAtk = this.buffs.atk ? this.buffs.atk.mul : 1;
    p.speed = base.speed * Math.pow(1.08, up.move || 0) * bSpd;
    p.range = base.range * Math.pow(1.18, up.range || 0) * bRange;
    p.interval = base.interval * Math.pow(0.85, up.speed || 0) * bAtk;
    p.rollCdMax = base.rollCd * Math.pow(0.82, up.roll || 0);
    p.critChance = base.critChance + 0.08 * (up.crit || 0);
    p.skillCdScale = Math.pow(0.85, up.skill || 0);
    p.resist = Math.min(0.9, (up.resist || 0) * 0.3);
  };

  /* ---------- 视口 ---------- */
  Battle.prototype.fit = function () {
    var cv = this.canvas;
    var w = window.innerWidth || 1280, h = window.innerHeight || 720;
    try {
      var rect = cv.getBoundingClientRect ? cv.getBoundingClientRect() : null;
      if (rect && rect.width > 0) { w = rect.width; h = rect.height; }
    } catch (e) {}
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    this.view.w = w; this.view.h = h; this.dpr = dpr;
    cv.width = Math.max(320, Math.round(w * dpr));
    cv.height = Math.max(240, Math.round(h * dpr));
    if (this.ctx && this.ctx.setTransform) this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.world.resize(this);
  };

  /* ---------- 事件 ---------- */
  Battle.prototype.listen = function (target, type, fn, opts) {
    if (!target || !target.addEventListener) return;
    target.addEventListener(type, fn, opts || false);
    this.listeners.push({ t: target, type: type, fn: fn, opts: opts || false });
  };
  Battle.prototype.bindEvents = function () {
    var self = this;
    var kd = function (e) { self.onKeyDown(e); };
    var ku = function (e) { self.onKeyUp(e); };
    var mm = function (e) { self.onMouseMove(e); };
    var md = function (e) { self.onMouseDown(e); };
    var mu = function (e) { self.onMouseUp(e); };
    var rz = function () { self.fit(); };
    var bl = function () { self.clearInput(); };
    this.listen(window, 'keydown', kd);
    this.listen(window, 'keyup', ku);
    this.listen(window, 'mousemove', mm);
    this.listen(window, 'mouseup', mu);
    this.listen(window, 'resize', rz);
    this.listen(window, 'blur', bl);
    this.listen(this.canvas, 'mousedown', md);
  };
  Battle.prototype.unbindEvents = function () {
    for (var i = 0; i < this.listeners.length; i++) {
      var l = this.listeners[i];
      try { l.t.removeEventListener(l.type, l.fn, l.opts); } catch (e) {}
    }
    this.listeners = [];
  };

  var CODE_MAP = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
    Space: 'roll', ShiftLeft: 'roll', ShiftRight: 'roll',
    KeyJ: 'attack', KeyI: 'skill0', KeyO: 'skill1', KeyP: 'skill2',
    KeyQ: 'skill0', KeyR: 'skill2', KeyE: 'interact'
  };
  var KEY_MAP = {
    w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down',
    a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right',
    ' ': 'roll', spacebar: 'roll', shift: 'roll',
    j: 'attack', i: 'skill0', o: 'skill1', p: 'skill2', q: 'skill0', r: 'skill2', e: 'interact'
  };
  function keyAction(e) {
    if (e.code && CODE_MAP[e.code]) return CODE_MAP[e.code];
    var k = (e.key || '').toLowerCase();
    return KEY_MAP[k] || null;
  }

  Battle.prototype.onKeyDown = function (e) {
    if (!this.active || this.ended) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var code = e.code || '';
    if (code === 'F5' || code === 'F12' || /^F\d+$/.test(code)) return;
    if (this.upgradeOpen) {
      var idx = -1;
      var k = e.key || '';
      if (k === '1' || code === 'Digit1' || code === 'Numpad1') idx = 0;
      else if (k === '2' || code === 'Digit2' || code === 'Numpad2') idx = 1;
      else if (k === '3' || code === 'Digit3' || code === 'Numpad3') idx = 2;
      if (idx >= 0) {
        if (e.preventDefault) e.preventDefault();
        this.pickUpgrade(idx);
      }
      return;
    }
    var act = keyAction(e);
    if (!act) return;
    if (e.repeat) return;
    if (e.preventDefault) e.preventDefault();
    this.input(act, true);
  };
  Battle.prototype.onKeyUp = function (e) {
    if (!this.active) return;
    var act = keyAction(e);
    if (!act) return;
    if (act === 'up' || act === 'down' || act === 'left' || act === 'right' ||
        act === 'attack' || act === 'interact') {
      this.input(act, false);
    }
  };
  Battle.prototype.setAim = function (x, y) {
    this.aim.x = x != null ? x : 0;
    this.aim.y = y != null ? y : 0;
    this.aim.active = true;
    this.aim.movedAt = now();
  };
  Battle.prototype.onMouseMove = function (e) {
    if (!this.active) return;
    this.setAim(e.clientX, e.clientY);
  };
  Battle.prototype.onMouseDown = function (e) {
    if (!this.active || this.ended) return;
    if (e.button != null && e.button !== 0) return;
    if (e.target && e.target !== this.canvas) return;
    this.setAim(e.clientX, e.clientY);
    if (e.preventDefault) e.preventDefault();
    this.input('attack', true);
  };
  Battle.prototype.onMouseUp = function (e) {
    if (!this.active) return;
    if (e && e.button != null && e.button !== 0) return;
    this.input('attack', false);
  };
  Battle.prototype.clearInput = function () {
    this.keys.up = this.keys.down = this.keys.left = this.keys.right = false;
    this.keys.interact = false;
    this.attackHeld = false;
  };

  Battle.prototype.input = function (action, down) {
    if (!this.active || this.ended) return;
    if (this.upgradeOpen) return;
    down = !!down;
    switch (action) {
      case 'up': case 'down': case 'left': case 'right':
        this.keys[action] = down;
        break;
      case 'attack':
        this.attackHeld = down;
        if (down) this.tryAttack();
        break;
      case 'roll': if (down) this.tryRoll(); break;
      case 'skill0': if (down) this.castSkill(0); break;
      case 'skill1': if (down) this.castSkill(1); break;
      case 'skill2': if (down) this.castSkill(2); break;
      case 'skill': if (down) this.castSkill(0); break;
      case 'charge': // 旧接口兼容：映射为普通攻击
        this.attackHeld = down;
        if (down) this.tryAttack();
        break;
      case 'interact': this.keys.interact = down; break;
      default: break;
    }
  };
  Battle.prototype.moveVector = function () {
    return {
      x: (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0),
      y: (this.keys.down ? 1 : 0) - (this.keys.up ? 1 : 0)
    };
  };

  /* ---------- 翻滚 ---------- */
  Battle.prototype.tryRoll = function (dir) {
    if (this.roll.t > 0 || this.roll.cd > 0 || this.ended) return false;
    var p = this.player, d;
    if (dir === 'up') d = { x: 0, y: -1 };
    else if (dir === 'down') d = { x: 0, y: 1 };
    else if (dir === 'left') d = { x: -1, y: 0 };
    else if (dir === 'right') d = { x: 1, y: 0 };
    else {
      var mv = this.moveVector();
      d = (mv.x || mv.y) ? norm(mv.x, mv.y) : { x: p.facing || 1, y: 0 };
    }
    this.roll.t = p.rollTime;
    this.roll.invuln = p.rollInvuln;
    this.roll.cd = p.rollCdMax;
    this.roll.dx = d.x; this.roll.dy = d.y;
    this.atkRecover = 0;
    this.afterimageTimer = 0;
    sfx('dodge');
    return true;
  };
  Battle.prototype.updateRoll = function (dt) {
    if (this.roll.cd > 0) this.roll.cd = Math.max(0, this.roll.cd - dt);
    if (this.roll.invuln > 0) {
      this.roll.invuln = Math.max(0, this.roll.invuln - dt);
      if (this.roll.t <= 0) this.roll.invuln = 0;
    }
    if (this.roll.t <= 0) return;
    var step = Math.min(dt, this.roll.t) * this.player.rollSpeed * this.world.speedScale(this);
    this.roll.t = Math.max(0, this.roll.t - dt);
    this.world.moveActor(this, this.player, this.roll.dx * step, this.roll.dy * step);
    this.player.walk += dt * 8;
    this.afterimageTimer -= dt;
    var sc = this.world.actorScale(this);
    if (this.afterimageTimer <= 0) {
      this.afterimageTimer = 0.045;
      this.emit('afterimage', this.player.x, this.player.y, { size: 34 * sc });
    }
    if (this.roll.t <= 0) this.roll.invuln = 0;
  };

  /* ---------- 攻击 / 瞄准 ---------- */
  Battle.prototype.autoAimOn = function () {
    try { return DY.Settings.get().autoAim !== false; } catch (e) { return true; }
  };
  Battle.prototype.aimAngle = function () {
    var p = this.player;
    var t = this.autoAimOn() ? this.findTarget(p.autoAimRange || 320) : null;
    if (t) {
      p.facing = t.x >= p.x ? 1 : -1;
      return Math.atan2(t.y - p.y, t.x - p.x);
    }
    if (this.aim.active) {
      var w = this.world.fromScreen(this, this.aim.x, this.aim.y);
      if (w && isFinite(w.x) && isFinite(w.y)) {
        var dd = dist(p.x, p.y, w.x, w.y);
        if (dd > 6) {
          p.facing = w.x >= p.x ? 1 : -1;
          return Math.atan2(w.y - p.y, w.x - p.x);
        }
      }
    }
    return p.facing >= 0 ? 0 : Math.PI;
  };
  Battle.prototype.tryAttack = function () {
    if (this.ended || !this.active) return false;
    if (this.roll.t > 0 || this.atkRecover > 0 || this.attackCd > 0) return false;
    var p = this.player;
    var ang = this.aimAngle();
    this.attackCd = p.interval;
    this.stats.attacks++;
    this.performAttack({ angle: ang, range: p.range, half: this.mode === 'hunt' ? 0.95 : 0.7, mul: 1, heavy: false });
    return true;
  };
  Battle.prototype.updateAttack = function (dt) {
    if (this.attackCd > 0) this.attackCd = Math.max(0, this.attackCd - dt);
    if (this.atkRecover > 0) this.atkRecover = Math.max(0, this.atkRecover - dt);
    if (this.attackHeld && this.attackCd <= 0 && this.roll.t <= 0) this.tryAttack();
  };

  /* ---------- 三技能（冷却制） ---------- */
  Battle.prototype.updateSkills = function (dt) {
    for (var i = 0; i < this.skills.length; i++) {
      if (this.skills[i].cd > 0) this.skills[i].cd = Math.max(0, this.skills[i].cd - dt);
    }
  };
  Battle.prototype.skillPoint = function () {
    var p = this.player;
    var e = this.findTarget(320);
    if (e) return { x: e.x, y: e.y };
    if (this.aim.active) {
      var w = this.world.fromScreen(this, this.aim.x, this.aim.y);
      if (w && isFinite(w.x) && isFinite(w.y)) {
        var dx = w.x - p.x, dy = w.y - p.y, d = Math.hypot(dx, dy) || 1;
        var k = Math.min(1, 300 / d);
        return { x: p.x + dx * k, y: p.y + dy * k };
      }
    }
    return { x: p.x + (p.facing || 1) * 180, y: p.y };
  };
  Battle.prototype.hitArea = function (cx, cy, radius, dmg, opt) {
    opt = opt || {};
    var hits = 0;
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.dead) continue;
      if (dist(cx, cy, e.x, e.y) > radius + (e.r || 0)) continue;
      var ang = Math.atan2(e.y - cy, e.x - cx);
      this.damageEnemy(e, dmg, { breakArmor: true, angle: ang, knock: opt.knock || 0, crit: false });
      if (!e.dead) {
        if (opt.burn) e.burn = { t: opt.burn, tick: 0.5, dps: dmg * 0.4 };
        if (opt.slow) e.slowTime = Math.max(e.slowTime || 0, opt.slow);
      }
      hits++;
    }
    return hits;
  };
  Battle.prototype.castSkill = function (slot) {
    if (this.ended || !this.active) return false;
    var s = this.skills[slot];
    if (!s) return false;
    if (s.cd > 0) { sfx('deny'); return false; }
    var p = this.player, cfg = s.cfg, up = this.upLevels;
    var dmg = cfg.dmg * (1 + 0.25 * (up.fire || 0));
    s.cd = cfg.cd * (p.skillCdScale || 1);
    if (s.id === 'furnace') {
      var radius = cfg.radius;
      var near = false;
      var D = this.worldData;
      if (D && D.furnace && D.furnace.cx != null) {
        near = dist(p.x, p.y, D.furnace.cx, D.furnace.cy) < 200;
        if (near) radius = cfg.nearFurnace || 190;
      }
      this.addRing(p.x, p.y, radius, near ? '#f0a35e' : '#ffd9a8', 0.6);
      this.emit('ember', p.x, p.y - 8, { count: 26, speedMin: 90, speedMax: 240, spread: 6.28 });
      this.emit('explosion', p.x, p.y - 8, { count: 2, size: radius * 0.35, color: '#f0a35e' });
      var hits = this.hitArea(p.x, p.y, radius, dmg, { burn: cfg.burn || 3 });
      this.addShake(near ? 5 : 4);
      if (hits) this.hitstop = Math.max(this.hitstop, 0.04);
      this.banner('火炉灼烧', '半径 ' + Math.round(radius) + ' · 命中 ' + hits + ' · 灼烧 3s');
    } else if (s.id === 'potion') {
      var pt = this.skillPoint();
      this.addRing(pt.x, pt.y, cfg.radius, '#7ce0c8', 0.5);
      this.emit('poison', pt.x, pt.y - 10, { count: 18 });
      this.emit('explosion', pt.x, pt.y - 10, { count: 1, size: cfg.radius * 0.4, color: '#7ce0c8' });
      var ph = this.hitArea(pt.x, pt.y, cfg.radius, dmg, { slow: cfg.slow || 2 });
      this.addShake(3);
      this.banner('寒毒药剂', '落点半径 ' + cfg.radius + ' · 减速 2s · 命中 ' + ph);
    } else if (s.id === 'overload') {
      this.addRing(p.x, p.y, cfg.radius, '#f0a35e', 0.8);
      this.addRing(p.x, p.y, cfg.radius * 0.6, '#ffe1b0', 0.55);
      this.emit('explosion', p.x, p.y - 10, { count: 3, size: cfg.radius * 0.5, color: '#f0a35e' });
      this.emit('ember', p.x, p.y - 10, { count: 40, speedMin: 120, speedMax: 360, spread: 6.28 });
      var oh = this.hitArea(p.x, p.y, cfg.radius, dmg, { knock: cfg.knock || 160, burn: 2 });
      this.addShake(9);
      this.hitstop = Math.max(this.hitstop, 0.06);
      this.banner('炉心过载', '半径 ' + cfg.radius + ' · 击退 · 命中 ' + oh);
    }
    sfx('skill');
    this.addText(p.x, p.y - 62, s.name, '#f0c98d', 15);
    return true;
  };

  /* ---------- 攻击 ---------- */
  Battle.prototype.findTarget = function (range) {
    var p = this.player, best = null, bd = 1e9;
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.dead) continue;
      var d = dist(p.x, p.y, e.x, e.y) - (e.r || 0) * 0.5;
      if (d > range) continue;
      if (d < bd - 0.001) { bd = d; best = e; }
      else if (Math.abs(d - bd) <= 0.001 && best && e.hp < best.hp) { best = e; }
    }
    return best;
  };

  Battle.prototype.performAttack = function (o) {
    var p = this.player, hits = 0, i, e;
    var range = o.range, half = o.half, ang = o.angle;
    for (i = 0; i < this.enemies.length; i++) {
      e = this.enemies[i];
      if (e.dead) continue;
      if (dist(p.x, p.y, e.x, e.y) > range + (e.r || 0)) continue;
      if (this.mode === 'hunt') {
        var fdir = p.facing >= 0 ? 1 : -1;
        if ((e.x - p.x) * fdir < -24) continue;
        if (Math.abs(e.y - p.y) > 84) continue;
      } else {
        var ea = Math.atan2(e.y - p.y, e.x - p.x);
        if (Math.abs(normAngle(ea - ang)) > half) continue;
      }
      var dmg = p.atk * (o.mul || 1);
      var crit = this.rng() < p.critChance;
      if (crit) dmg *= p.critMul;
      this.damageEnemy(e, dmg, {
        crit: crit, breakArmor: !!o.breakArmor,
        knock: o.heavy ? 90 : 0, angle: ang, heavy: !!o.heavy
      });
      hits++;
    }
    this.slashes.push({
      x: p.x, y: p.y, ang: ang, t: 0,
      life: o.heavy ? 0.3 : 0.2, range: range, half: half, heavy: !!o.heavy
    });
    if (this.slashes.length > 20) this.slashes.shift();
    if (hits > 0) {
      this.hitstop = Math.max(this.hitstop, o.heavy ? 0.06 : 0.04);
      this.addShake(o.heavy ? 5 : 2.5);
      sfx(o.heavy ? 'crit' : 'hit');
    } else {
      sfx('dodge');
    }
  };

  Battle.prototype.damageEnemy = function (e, dmg, o) {
    if (!e || e.dead) return;
    o = o || {};
    if (e.affixes && e.affixes.armored && !o.breakArmor) {
      dmg *= (1 - num((this.cfg.affixApply.armored || {}).armor, 0.4));
    }
    dmg = Math.max(1, Math.round(dmg));
    e.hp -= dmg;
    e.hurt = 0.09;
    var sc = this.world.actorScale(this, e);
    if (!o.silent) {
      this.addText(e.x, e.y - 52 * sc, dmg, o.crit ? '#ffe1b0' : '#f2ebdc', o.crit);
      this.emit('spark', e.x, e.y - 26 * sc, { count: o.heavy ? 6 : 4, dir: o.angle == null ? 0 : o.angle, spread: 2.4, color: '#ffd9a8' });
      this.emit('hit', e.x, e.y - 26 * sc, { size: 10 * sc });
    }
    if (o.knock > 0) {
      var kr = 0;
      if (e.affixes && e.affixes.armored) kr = num((this.cfg.affixApply.armored || {}).knockResist, 0.7);
      var kd = o.knock * (1 - kr) * this.world.speedScale(this);
      this.world.moveActor(this, e, Math.cos(o.angle || 0) * kd, Math.sin(o.angle || 0) * kd);
    }
    if (e.hp <= 0) this.killEnemy(e);
  };

  Battle.prototype.killEnemy = function (e) {
    if (!e || e.dead) return;
    e.dead = true;
    e.hp = 0;
    this.stats.kills++;
    var sc = this.world.actorScale(this, e);
    this.emit('explosion', e.x, e.y - 22 * sc, {
      count: 1, size: (e.r || 16) * 1.3,
      color: e.elite ? '#e8c185' : '#7f929c'
    });
    this.emit('spark', e.x, e.y - 22 * sc, { count: 8, color: '#cfe9f5' });
    this.world.onKill(this, e);
    var ap = this.cfg.affixApply;
    if ((e.affixes && e.affixes.bomber) || e.key === 'bomber') this.explodeBomber(e);
    if (e.affixes && e.affixes.split && !e.noSplit) this.splitEnemy(e);
  };

  Battle.prototype.explodeBomber = function (e) {
    var ap = this.cfg.affixApply.bomber || { explodeRadius: 92, explodeDmg: 24 };
    var r = num(ap.explodeRadius, 92);
    var dmg = num(ap.explodeDmg, 24) * this.dmgMul();
    this.emit('explosion', e.x, e.y - 20, { count: 2, size: r * 0.38, color: '#b9877f' });
    this.emit('spark', e.x, e.y - 20, { count: 16, speedMin: 120, speedMax: 320, color: '#e8a35e' });
    var p = this.player;
    if (dist(p.x, p.y, e.x, e.y) < r + p.r) this.hurtPlayer(dmg, 'bomb');
    if (this.world.explosion) this.world.explosion(this, e, r, dmg);
    this.addShake(6);
  };

  Battle.prototype.splitEnemy = function (e) {
    var ap = this.cfg.affixApply.split || { splitCount: 2, splitHp: 0.4 };
    var n = num(ap.splitCount, 2);
    var hpPct = num(ap.splitHp, 0.4);
    for (var i = 0; i < n; i++) {
      var a = rand(0, Math.PI * 2);
      var off = (e.r || 16) * 0.9;
      this.spawnEnemy({
        key: e.key === 'splitter' ? 'swift' : e.key,
        x: e.x + Math.cos(a) * off,
        y: e.y + Math.sin(a) * off,
        hp: Math.max(6, e.maxHp * hpPct),
        size: 0.68,
        r: (e.r || 16) * 0.66,
        noSplit: true,
        elite: false,
        affixes: []
      });
    }
    this.emit('poison', e.x, e.y - 16, { count: 10, color: '#c9a6ea' });
  };

  /* ---------- 玩家伤害 ---------- */
  Battle.prototype.hurtPlayer = function (dmg, source) {
    if (this.ended) return;
    if (this.roll.invuln > 0) return;
    dmg = Math.max(1, Math.round(dmg));
    this.player.hp -= dmg;
    this.player.hurt = 0.18;
    this.addShake(4);
    var sc = this.world.actorScale(this);
    this.emit('hit', this.player.x, this.player.y - 30 * sc, { count: 2, size: 12 * sc });
    this.emit('spark', this.player.x, this.player.y - 26 * sc, { count: 5, color: '#eaa39c' });
    this.addText(this.player.x, this.player.y - 58 * sc, '-' + dmg, '#eaa39c');
    sfx('hurt');
    if (this.player.hp <= 0) {
      this.player.hp = 0;
      this.banner(this.mode === 'defense' ? '售货员 07 倒下了' : '雪地里太冷了');
      this.finish(false);
    }
  };
  Battle.prototype.applyPoison = function () {
    var ap = this.cfg.affixApply.poison || { poisonTime: 2.2 };
    if (this.poison.t <= 0) this.poison.stacks = 0;
    this.poison.stacks = Math.min(3, this.poison.stacks + 1);
    this.poison.t = num(ap.poisonTime, 2.2);
    this.emit('poison', this.player.x, this.player.y - 30, { count: 6 });
  };

  /* ---------- 敌人 ---------- */
  Battle.prototype.dmgMul = function () {
    var f = this.cfg.diff.dmgMul;
    return typeof f === 'function' ? num(f(this.beta), 1) : 1;
  };
  Battle.prototype.hpMul = function () {
    var f = this.cfg.diff.hpMul;
    return typeof f === 'function' ? num(f(this.beta), 1) : 1;
  };
  Battle.prototype.speedMul = function () {
    var f = this.cfg.diff.speedMul;
    return typeof f === 'function' ? num(f(this.beta), 1) : 1;
  };
  Battle.prototype.waveCount = function () {
    var f = this.cfg.diff.waveCount;
    return typeof f === 'function' ? clamp(num(f(this.beta), 3), 2, 8) : clamp(2 + Math.floor(this.beta / 12), 2, 8);
  };
  Battle.prototype.enemiesPerWave = function (w) {
    var f = this.cfg.diff.enemiesPerWave;
    return typeof f === 'function' ? num(f(w), 4 + w * 2) : 4 + w * 2;
  };
  Battle.prototype.affixCount = function () {
    var f = this.cfg.diff.affixCount;
    if (typeof f === 'function') return num(f(this.beta), 0);
    if (this.beta < 15) return 0;
    if (this.beta < 30) return 1;
    if (this.beta < 50) return 2;
    if (this.beta < 70) return 3;
    return 4;
  };
  Battle.prototype.respite = function () {
    var f = this.cfg.diff.respite;
    return typeof f === 'function' ? num(f(this.beta), 4) : Math.max(2, 6 - 0.03 * this.beta);
  };
  Battle.prototype.dropTier = function (beta) {
    var f = this.cfg.diff.dropTier;
    return typeof f === 'function' ? num(f(beta), 1) : 1 + Math.floor(beta / 20);
  };

  Battle.prototype.pickAffixes = function (count) {
    if (count <= 0) return [];
    var self = this;
    var pool = (this.cfg.affixes || []).filter(function (a) {
      return !a.unlockBeta || num(a.unlockBeta, 0) <= self.beta;
    });
    var out = [];
    for (var i = 0; i < count && pool.length; i++) {
      var idx = Math.floor(this.rng() * pool.length);
      out.push(pool[idx].id);
      pool.splice(idx, 1);
    }
    return out;
  };

  Battle.prototype.spawnEnemy = function (opt) {
    opt = opt || {};
    var base = this.cfg.enemies[opt.key] || this.cfg.enemies.walker || DEF_ENEMIES.walker;
    var id = 'e' + (++this._eid);
    var pos = (opt.x == null || opt.y == null) ? this.world.spawnPos(this) : { x: opt.x, y: opt.y };
    var affixIds = opt.affixes || [];
    var affixes = {};
    for (var i = 0; i < affixIds.length; i++) affixes[affixIds[i]] = true;
    if (opt.key === 'splitter') affixes.split = true;
    if (opt.key === 'bomber') affixes.bomber = true;
    var elite = !!opt.elite;
    var hp = num(opt.hp, num(base.hp, 45) * this.hpMul());
    if (affixes.armored) hp *= num((this.cfg.affixApply.armored || {}).hpMul, 1.15);
    var speed = num(base.speed, 66) * this.speedMul() * (affixes.swift ? num((this.cfg.affixApply.swift || {}).speedMul, 1.3) : 1);
    var r = num(opt.r, num(base.radius, 16));
    if (elite) { hp *= 2.2; r *= 1.35; }
    var size = num(opt.size, 1) * (elite ? 1.35 : 1);
    var coin = base.coin || [3, 7];
    var e = {
      id: id, key: opt.key || 'walker', name: base.name || '寒尸',
      x: pos.x, y: pos.y, r: r, size: size,
      hp: hp, maxHp: hp, speed: speed,
      dmg: num(base.dmg, 8) * this.dmgMul(),
      coin: [num(coin[0], 3) * (elite ? 2 : 1), num(coin[1], 7) * (elite ? 2 : 1)],
      rare: num(base.rare, 0.02) * (elite ? 2 : 1),
      color: base.color || '#9fb7bd',
      elite: elite, affixes: affixes, noSplit: !!opt.noSplit,
      attackCd: rand(0.25, 1.1), hurt: 0, dead: false, walk: 0,
      num: elite ? (10 + Math.floor(this.rng() * 89)) : (100 + Math.floor(this.rng() * 800)),
      burn: null, slowTime: 0, prey: false, hostile: true, face: -1
    };
    this.enemies.push(e);
    return e;
  };

  Battle.prototype.updateEnemies = function (dt) {
    var i, e, p = this.player;
    for (i = 0; i < this.enemies.length; i++) {
      e = this.enemies[i];
      if (e.dead) continue;
      if (e.hurt > 0) e.hurt = Math.max(0, e.hurt - dt);
      if (e.slowTime > 0) e.slowTime = Math.max(0, e.slowTime - dt);
      if (e.burn) {
        e.burn.t -= dt;
        e.burn.tick -= dt;
        if (e.burn.tick <= 0) {
          e.burn.tick = 0.5;
          this.damageEnemy(e, e.burn.dps * 0.5, { silent: true });
          if (e.dead) continue;
        }
        if (e.burn.t <= 0) e.burn = null;
      }
      if (e.prey) { this.world.updatePrey(this, e, dt); continue; }
      var tg = this.world.enemyTarget(this, e);
      if (!tg) continue;
      var d = dist(e.x, e.y, tg.x, tg.y);
      var reach = e.r + (tg.r || 16) * 0.6 + 6;
      if (d <= reach) {
        e.attackCd -= dt;
        if (e.attackCd <= 0) {
          e.attackCd = num(e.atkInterval, 1.0);
          this.world.enemyAttack(this, e, tg);
        }
        continue;
      }
      var dir = norm(tg.x - e.x, tg.y - e.y);
      var sp = e.speed * (e.slowTime > 0 ? 0.7 : 1);
      this.world.stepEnemy(this, e, dir, sp, dt);
      e.walk = (e.walk || 0) + dt * 3;
      e.face = dir.x >= 0 ? 1 : -1;
    }
    var alive = [];
    for (i = 0; i < this.enemies.length; i++) if (!this.enemies[i].dead) alive.push(this.enemies[i]);
    this.enemies = alive;
  };

  /* ---------- 拾取 / 交互 ---------- */
  Battle.prototype.updatePickups = function (dt) {
    var p = this.player, i, pk;
    for (i = this.pickups.length - 1; i >= 0; i--) {
      pk = this.pickups[i];
      pk.t = (pk.t || 0) + dt;
      if (dist(p.x, p.y, pk.x, pk.y) > p.r + 18 + (this.world.actorScale(this) * 6)) continue;
      if (pk.type === 'rare') {
        this.stats.rare += 1;
        this.addText(p.x, p.y - 40, '+1 稀有物质', '#7ce0c8');
        this.emit('heal', p.x, p.y - 26, { count: 6 });
      } else if (pk.type === 'coin') {
        this.stats.coin += randi(5, 12);
        this.addText(p.x, p.y - 40, '+雪币', '#e8c185');
      } else if (pk.type === 'supply') {
        this.applySupply();
      }
      this.pickups.splice(i, 1);
    }
  };
  Battle.prototype.applySupply = function () {
    var roll = this.rng();
    var p = this.player;
    if (roll < 0.34) {
      var heal = Math.round(p.maxHp * 0.3);
      p.hp = Math.min(p.maxHp, p.hp + heal);
      this.addText(p.x, p.y - 46, '+' + heal, '#8fd6a8');
      this.emit('heal', p.x, p.y - 24, { count: 12 });
      this.banner('补给箱', '热汤下肚，生命 +' + heal);
    } else if (roll < 0.67) {
      this.buffs.atk = { t: 20, mul: 0.8 };
      this.refreshDerived();
      this.banner('补给箱', '磨快了刀 · 攻速 +20%（20s）');
      this.emit('charge', p.x, p.y - 24, { count: 10 });
    } else {
      this.buffs.range = { t: 20, mul: 1.18 };
      this.refreshDerived();
      this.banner('补给箱', '炉火更亮 · 范围 +18%（20s）');
      this.emit('ember', p.x, p.y - 24, { count: 10 });
    }
    sfx('pay');
  };
  Battle.prototype.updateMarkers = function (dt) {
    var p = this.player, nearest = null, nd = 1e9, i, mk;
    for (i = 0; i < this.markers.length; i++) {
      mk = this.markers[i];
      if (mk.done) continue;
      var d = dist(p.x, p.y, mk.x, mk.y);
      if (d < nd) { nd = d; nearest = mk; }
    }
    this.nearMarker = (nearest && nd < 70 * (this.world.actorScale(this) || 1)) ? nearest : null;
    for (i = 0; i < this.markers.length; i++) {
      mk = this.markers[i];
      if (mk.done) continue;
      var inRange = mk === this.nearMarker;
      if (inRange && this.keys.interact) {
        mk.progress += dt;
        if (Math.random() < dt * 8) this.emit('ember', mk.x + rand(-10, 10), mk.y - 10, { count: 1 });
        if (mk.progress >= 1.2) this.completeMarker(mk);
      } else {
        mk.progress = Math.max(0, mk.progress - dt * 1.6);
      }
    }
  };
  Battle.prototype.completeMarker = function (mk) {
    mk.done = true;
    mk.progress = 1.2;
    this.stats.rescues++;
    var p = this.player;
    if (mk.kind === 'guest') {
      this.rescuedGuests.push(mk.id);
      if (this.rng() < 0.5) {
        this.buffs.fireRing = { t: 20, radius: 92, dps: 14 };
        this.banner('救出 ' + (mk.name || '客人'), '他画出火圈护着你（20s）');
        this.emit('ember', p.x, p.y - 20, { count: 18 });
      } else {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 25);
        this.banner('救出 ' + (mk.name || '客人'), '他替你包扎 +25 生命');
        this.emit('heal', p.x, p.y - 24, { count: 12 });
      }
      sfx('heal');
    } else {
      this.stats.rare += 1 + Math.floor(this.rng() * 2);
      this.stats.coin += randi(10, 25);
      this.banner('撬开物资箱', '稀有物质 +' + (1 + Math.floor(this.rng() * 2)) + ' · 雪币到手');
      this.emit('heal', mk.x, mk.y - 14, { count: 10 });
      sfx('buy');
    }
  };

  /* ---------- BUFF ---------- */
  Battle.prototype.updateBuffs = function (dt) {
    var dirty = false, k;
    for (k in this.buffs) {
      if (!Object.prototype.hasOwnProperty.call(this.buffs, k)) continue;
      var bf = this.buffs[k];
      bf.t -= dt;
      if (bf.t <= 0) { delete this.buffs[k]; dirty = true; }
    }
    if (dirty) this.refreshDerived();
    if (this.buffs.fireRing) {
      this.fireRingTick -= dt;
      if (this.fireRingTick <= 0) {
        this.fireRingTick = 0.5;
        var fr = this.buffs.fireRing;
        var p = this.player;
        for (var i = 0; i < this.enemies.length; i++) {
          var e = this.enemies[i];
          if (e.dead) continue;
          if (dist(p.x, p.y, e.x, e.y) <= fr.radius + e.r) {
            this.damageEnemy(e, fr.dps * 0.5, { silent: false, breakArmor: false });
          }
        }
      }
    }
  };

  /* ---------- 特效更新 ---------- */
  Battle.prototype.updateFx = function (dt) {
    var i;
    for (i = this.texts.length - 1; i >= 0; i--) {
      var tx = this.texts[i];
      tx.t += dt;
      if (tx.t >= tx.life) this.texts.splice(i, 1);
    }
    for (i = this.slashes.length - 1; i >= 0; i--) {
      var sl = this.slashes[i];
      sl.t += dt;
      if (sl.t >= sl.life) this.slashes.splice(i, 1);
    }
    for (i = this.rings.length - 1; i >= 0; i--) {
      var r = this.rings[i];
      r.t += dt;
      if (r.t >= r.life) this.rings.splice(i, 1);
    }
    for (i = this.projectiles.length - 1; i >= 0; i--) {
      var pr = this.projectiles[i];
      pr.t += dt;
      if (pr.t >= pr.dur) {
        this.landProjectile(pr);
        this.projectiles.splice(i, 1);
      }
    }
  };
  Battle.prototype.addText = function (x, y, txt, color, crit) {
    this.texts.push({ x: x, y: y, txt: String(txt), color: color || '#f2ebdc', t: 0, life: crit ? 0.95 : 0.7, crit: !!crit });
    if (this.texts.length > 28) this.texts.shift();
  };
  Battle.prototype.addRing = function (x, y, radius, color, life) {
    this.rings.push({ x: x, y: y, r: radius, color: color || '#f0a35e', t: 0, life: life || 0.5 });
  };
  Battle.prototype.landProjectile = function (pr) {
    var self = this;
    this.emit('explosion', pr.x1, pr.y1, { count: 2, size: pr.radius * 0.4, color: pr.color });
    this.emit('poison', pr.x1, pr.y1, { count: 18, speedMin: 40, speedMax: 160 });
    this.addRing(pr.x1, pr.y1, pr.radius, pr.color, 0.55);
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.dead) continue;
      if (dist(pr.x1, pr.y1, e.x, e.y) <= pr.radius + e.r) {
        this.damageEnemy(e, pr.dmg, { silent: false });
        if (!e.dead) e.burn = { t: 3, tick: 0.5, dps: pr.dmg * 0.5 };
      }
    }
    if (this.world.projectileLand) this.world.projectileLand(this, pr);
    this.addShake(3);
    sfx('fire');
  };
  /* ---------- 主循环 ---------- */
  Battle.prototype.frame = function (dt) {
    if (!this.active) return;
    dt = clamp(num(dt, 0), 0, 0.05);
    var paused = false;
    try {
      paused = !!(DY.Game && DY.Game.paused) || (typeof document !== 'undefined' && document.hidden);
    } catch (e) {}
    if (paused) { this.render(); return; }
    this.t += dt;
    if (DY.Particles && DY.Particles.update) DY.Particles.update(dt);
    if (this.shakeT > 0) {
      this.shakeT = Math.max(0, this.shakeT - dt);
      if (this.shakeT <= 0) this.shakeAmp = 0;
    }
    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt);
    } else {
      this.sim(dt);
    }
    this.render();
    if (this.hud) this.hud.tick(dt);
  };

  Battle.prototype.sim = function (dt) {
    if (this.ended) return;
    this.updateBuffs(dt);
    this.updateSkills(dt);
    this.updateRoll(dt);
    this.updatePlayer(dt);
    this.updateAttack(dt);
    if (this.ended) return;
    this.updateEnemies(dt);
    if (this.ended) return;
    this.updatePickups(dt);
    this.updateMarkers(dt);
    this.updateFx(dt);
    this.world.update(this, dt);
    if (this.ended) return;
    if (this.player.hp <= 0) this.finish(false);
  };

  Battle.prototype.updatePlayer = function (dt) {
    var p = this.player;
    if (p.hurt > 0) p.hurt = Math.max(0, p.hurt - dt);
    if (this.poison.t > 0) {
      this.poison.t -= dt;
      if (this.poison.t <= 0) this.poison.stacks = 0;
    }
    if (this.roll.t > 0) { this.moving = true; return; }
    var mv = this.moveVector();
    var len = Math.sqrt(mv.x * mv.x + mv.y * mv.y);
    if (len > 0) {
      var slow = 1;
      if (this.poison.stacks > 0) slow *= (1 - 0.1 * this.poison.stacks * (1 - p.resist));
      var sp = p.speed * slow * this.world.speedScale(this);
      var step = sp * dt;
      var bx = p.x, by = p.y;
      this.world.moveActor(this, p, (mv.x / len) * step, (mv.y / len) * step);
      var moved = dist(bx, by, p.x, p.y);
      if (mv.x) p.facing = mv.x > 0 ? 1 : -1;
      p.walk += dt * 6;
      this.moving = moved > 0.0005;
    } else {
      this.moving = false;
      p.walk += dt * 1.2;
    }
  };

  /* ---------- 渲染 ---------- */
  Battle.prototype.applyShake = function () {
    var amp = this.shakeT > 0 ? this.shakeAmp * (this.shakeT / this.shakeDur) : 0;
    var sx = 0, sy = 0;
    if (amp > 0.05) {
      sx = (this.rng() - 0.5) * 2 * amp;
      sy = (this.rng() - 0.5) * 2 * amp;
    }
    this.world.setShake(this, sx, sy);
  };
  Battle.prototype.addShake = function (amp) {
    var st = settings();
    if (!st.shake) return;
    if (st.reducedMotion) amp *= 0.35;
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeT = 0.18;
    this.shakeDur = 0.18;
  };

  Battle.prototype.render = function () {
    var ctx = this.ctx;
    if (!ctx || !this.worldData) return;
    this.applyShake();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalAlpha = 1;
    if (ctx.globalCompositeOperation !== undefined) ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, this.view.w, this.view.h);
    this.world.drawBack(this, ctx);
    this.world.drawGround(this, ctx);
    this.renderActors(ctx);
    this.drawSlashes(ctx);
    this.drawRings(ctx);
    this.drawProjectiles(ctx);
    this.drawTexts(ctx);
    if (DY.Particles && DY.Particles.render) DY.Particles.render(ctx, this.world.particleCamera(this));
    this.world.drawFront(this, ctx);
    ctx.globalAlpha = 1;
  };

  Battle.prototype.renderActors = function (ctx) {
    var b = this, list = [];
    if (this.world.collectProps) this.world.collectProps(this, list);
    this.pickups.forEach(function (pk) {
      var sc = b.world.toScreen(b, pk.x, pk.y);
      list.push({ y: sc.y, fn: function (c) { drawPickup(c, b, pk); } });
    });
    this.markers.forEach(function (mk) {
      if (mk.done) return;
      var sc = b.world.toScreen(b, mk.x, mk.y);
      list.push({ y: sc.y, fn: function (c) { drawMarker(c, b, mk); } });
    });
    this.enemies.forEach(function (e) {
      if (e.dead) return;
      var sc = b.world.toScreen(b, e.x, e.y);
      var isPrey = !!e.prey;
      list.push({
        y: sc.y, fn: function (c) {
          if (isPrey) drawPreyActor(c, b, e, sc.x, sc.y, b.world.actorScale(b, e));
          else drawEnemyActor(c, b, e, sc.x, sc.y, b.world.actorScale(b, e));
        }
      });
    });
    var psc = this.world.toScreen(this, this.player.x, this.player.y);
    list.push({ y: psc.y, fn: function (c) { drawPlayerActor(c, b, psc.x, psc.y, b.world.actorScale(b)); } });
    list.sort(function (a, c) { return a.y - c.y; });
    for (var i = 0; i < list.length; i++) list[i].fn(ctx);
  };

  Battle.prototype.drawSlashes = function (ctx) {
    for (var i = 0; i < this.slashes.length; i++) {
      var sl = this.slashes[i];
      var k = sl.t / sl.life;
      var a = (1 - k) * (sl.heavy ? 0.9 : 0.7);
      var sc = this.world.actorScale(this);
      var c = this.world.toScreen(this, sl.x, sl.y - 20 * sc);
      var rad = sl.range * (this.world.screenScale ? this.world.screenScale(this) : 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = sl.heavy ? '#ffd9a8' : '#dfeef5';
      ctx.lineWidth = (sl.heavy ? 7 : 4.5) * sc;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(c.x, c.y, Math.max(8, rad), sl.ang - sl.half, sl.ang + sl.half);
      ctx.stroke();
      if (sl.heavy) {
        ctx.globalAlpha = a * 0.5;
        ctx.strokeStyle = '#f0a35e';
        ctx.lineWidth = 12 * sc;
        ctx.beginPath();
        ctx.arc(c.x, c.y, Math.max(8, rad * 1.04), sl.ang - sl.half, sl.ang + sl.half);
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  Battle.prototype.drawRings = function (ctx) {
    for (var i = 0; i < this.rings.length; i++) {
      var r = this.rings[i];
      var k = r.t / r.life;
      var sc = this.world.actorScale(this);
      var c = this.world.toScreen(this, r.x, r.y - 12 * sc);
      ctx.save();
      ctx.globalAlpha = (1 - k) * 0.7;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2.5 * sc;
      ctx.beginPath();
      ctx.arc(c.x, c.y, Math.max(4, r.r * (0.55 + k * 0.6) * (this.world.screenScale ? this.world.screenScale(this) : 1)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  };

  Battle.prototype.drawProjectiles = function (ctx) {
    for (var i = 0; i < this.projectiles.length; i++) {
      var pr = this.projectiles[i];
      var k = clamp(pr.t / pr.dur, 0, 1);
      var x = lerp(pr.x0, pr.x1, k);
      var y = lerp(pr.y0, pr.y1, k) - Math.sin(k * Math.PI) * 90;
      var sc = this.world.toScreen(this, x, y);
      var s = this.world.actorScale(this);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = pr.color;
      ctx.beginPath(); ctx.arc(sc.x, sc.y, 5.5 * s, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.35;
      ctx.beginPath(); ctx.arc(sc.x, sc.y, 11 * s, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  };

  Battle.prototype.drawTexts = function (ctx) {
    if (!ctx.fillText) return;
    for (var i = 0; i < this.texts.length; i++) {
      var t = this.texts[i];
      var k = t.t / t.life;
      var sc = this.world.actorScale(this);
      var c = this.world.toScreen(this, t.x, t.y + t.t * (t.crit ? -62 : -46));
      ctx.save();
      ctx.globalAlpha = 1 - k * k;
      ctx.font = (t.crit ? 16 : 13) * Math.max(0.8, Math.min(1.5, sc)) + 'px "PingFang SC","Microsoft YaHei",sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(3,6,10,.85)';
      ctx.strokeText(t.txt, c.x, c.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.txt, c.x, c.y);
      ctx.restore();
    }
  };

  /* ---------- 波次 ---------- */
  Battle.prototype.startWave = function (w) {
    this.wave = w;
    this.waveState = 'wave';
    this.spawnQueue = [];
    this.spawnGap = 0.16;
    var n = Math.max(1, Math.round(this.enemiesPerWave(w)));
    var eliteWave = (this.beta >= 15 && w % 3 === 0);
    for (var i = 0; i < n; i++) {
      this.spawnQueue.push(this.makeEnemySpec(w, i, eliteWave));
    }
    this.banner('第 ' + w + ' / ' + this.waveTotal + ' 波', '来袭 ' + n + ' 只');
    sfx('rage');
    if (w >= 2 && this.world.spawnMarker) this.world.spawnMarker(this, w);
  };

  Battle.prototype.makeEnemySpec = function (w, idx, eliteWave) {
    var pool = ['walker'];
    if (this.beta >= 8 || w >= 2) pool.push('swift');
    if (this.beta >= 15 || w >= 3) pool.push('brute');
    if (this.beta >= 25) pool.push('splitter');
    if (this.beta >= 35) pool.push('bomber');
    var weights = { walker: 45, swift: 25, brute: 15, splitter: 10, bomber: 5 };
    var total = 0, i;
    for (i = 0; i < pool.length; i++) total += weights[pool[i]] || 5;
    var roll = this.rng() * total, chosen = pool[0];
    for (i = 0; i < pool.length; i++) {
      roll -= weights[pool[i]] || 5;
      if (roll <= 0) { chosen = pool[i]; break; }
    }
    var elite = eliteWave && idx === 0;
    var count = w >= 2 ? this.affixCount() : 0;
    if (elite) count += 1;
    return {
      key: elite ? 'elite' : chosen,
      elite: elite,
      affixes: this.pickAffixes(count),
      num: 100 + Math.floor(this.rng() * 800)
    };
  };

  Battle.prototype.waveCleared = function () {
    this.sfx('win');
    if (this.wave >= this.waveTotal) {
      this.banner('最后一波 · 火还在烧');
      this.finish(true);
      return;
    }
    this.waveState = 'respite';
    var self = this;
    this.openUpgrade(function () {
      self.respiteT = self.respite();
      self.banner('第 ' + self.wave + ' 波清除', '休整 ' + Math.ceil(self.respiteT) + 's · 补给箱已落下');
      self.world.spawnSupply(self);
    });
  };

  Battle.prototype.openUpgrade = function (cb) {
    var self = this;
    this.upgradeCallback = cb;
    this.upgradeChosen = false;
    this.upgradeOpen = true;
    this.picks = this.rollUpgrades();
    if (!DY.UI || !DY.UI.openOverlay || !document.getElementById('overlayRoot')) {
      this.pickUpgrade(0);
      return;
    }
    if (!DY.UI.overlayRoot || !DY.UI.overlayRoot.appendChild) {
      try { DY.UI.init(); } catch (e) {}
    }
    var panel = document.createElement('div');
    panel.className = 'panel cbt-upgrade-panel';
    var head = el('div', 'panel-head', panel);
    var hd = el('div', null, head);
    var title = el('h2', 'panel-title', hd); title.textContent = '局内升级';
    var sub = el('div', 'panel-sub', hd);
    sub.textContent = '第 ' + this.wave + ' 波清除 · 仅本场战斗生效';
    var tag = el('span', 'tag gold', head); tag.textContent = '3 选 1';
    var body = el('div', 'panel-body', panel);
    var grid = el('div', 'cbt-upgrades', body);
    var cards = [];
    for (var i = 0; i < this.picks.length; i++) {
      (function (idx) {
        var up = self.picks[idx];
        var card = document.createElement('button');
        card.className = 'cbt-card';
        card.setAttribute('data-i', String(idx));
        var k = el('span', 'cbt-k', card); k.textContent = String(idx + 1);
        var ic = el('span', 'cbt-ic', card); ic.textContent = up.icon || '✦';
        var nm = el('b', 'cbt-nm', card); nm.textContent = up.name || up.id;
        var ds = el('span', 'cbt-ds', card); ds.textContent = up.desc || '';
        var lv = el('span', 'cbt-lv', card);
        var have = self.upLevels[up.id] || 0;
        var mx = up.max || 3;
        lv.textContent = up.id === 'heal' ? '立即生效' : ('已叠 ' + have + ' / ' + mx);
        card.addEventListener('click', function () { self.pickUpgrade(idx); });
        grid.appendChild(card);
        cards.push(card);
      })(i);
    }
    var foot = el('div', 'panel-foot', panel);
    var tip = el('span', 'cbt-up-tip', foot); tip.textContent = '点击卡片，或按 1 / 2 / 3';
    try {
      DY.UI.openOverlay('runUpgrade', panel, {
        locked: true,
        onClose: function () { self.onUpgradeClosed(); }
      });
    } catch (e) {
      console.error('[Combat] 打开升级面板失败', e);
      this.pickUpgrade(0);
    }
  };

  Battle.prototype.rollUpgrades = function () {
    var self = this;
    var pool = this.cfg.upgrades || [];
    var avail = pool.filter(function (u) {
      return (self.upLevels[u.id] || 0) < num(u.max, 3);
    });
    var picks = shuffleRng(avail, this.rng).slice(0, 3);
    while (picks.length < 3) {
      picks.push({ id: 'heal', name: '炉灰热汤', desc: '立即回复 35% 生命', max: 99, icon: '✚' });
    }
    return picks;
  };

  Battle.prototype.pickUpgrade = function (idx) {
    if (this.upgradeChosen || !this.active) return;
    var up = this.picks && this.picks[idx] ? this.picks[idx] : null;
    this.upgradeChosen = true;
    this.upgradeOpen = false;
    if (up) this.applyUpgrade(up);
    if (DY.UI && DY.UI.overlays && DY.UI.overlays.length) {
      try { DY.UI.closeOverlay('runUpgrade'); } catch (e) {}
    }
    var cb = this.upgradeCallback;
    this.upgradeCallback = null;
    this.picks = null;
    if (typeof cb === 'function') { try { cb(); } catch (e) { console.error('[Combat] upgrade cb', e); } }
  };
  Battle.prototype.onUpgradeClosed = function () {
    if (!this.upgradeChosen && this.active) this.pickUpgrade(0);
  };
  Battle.prototype.applyUpgrade = function (up) {
    if (up.id === 'heal') {
      var heal = Math.round(this.player.maxHp * 0.35);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      this.addText(this.player.x, this.player.y - 50, '+' + heal, '#8fd6a8');
      this.emit('heal', this.player.x, this.player.y - 24, { count: 14 });
      return;
    }
    this.upLevels[up.id] = (this.upLevels[up.id] || 0) + 1;
    this.upgradeLog.push(up.id);
    this.refreshDerived();
    this.banner('获得升级 · ' + up.name, up.desc || '');
    this.emit('heal', this.player.x, this.player.y - 24, { count: 8 });
    sfx('buy');
  };

  /* ---------- 结算 ---------- */
  Battle.prototype.makeResult = function (win) {
    var tier = clamp(this.dropTier(this.beta) + (this.upLevels.luck || 0), 1, 9);
    var coins = randi(20, 45) + (tier - 1) * 8 + this.stats.coin;
    var rare = this.stats.rare;
    var fuel = 0;
    var meat = this.stats.meat;
    var drops = this.cfg.drops || [];
    for (var i = 0; i < drops.length; i++) {
      var d = drops[i];
      if (!d || d.kind === 'coin') continue;
      var chance = clamp(num(d.chance, 0) * (1 + 0.06 * (tier - 1)), 0, 1);
      if (this.rng() > chance) continue;
      var mn = num(d.min, 1);
      var mx = num(d.max, mn) + (tier - 1);
      var n = randi(mn, Math.max(mn, mx));
      if (d.kind === 'rare') rare += n;
      else if (d.kind === 'fuel') fuel += n;
      else if (d.kind === 'meat') meat += n;
    }
    if (!win) {
      coins = Math.floor(coins * 0.5);
      rare = Math.floor(rare * 0.5);
      fuel = Math.floor(fuel * 0.5);
      meat = Math.floor(meat * 0.5);
    }
    var storeDamage = [];
    if (this.mode === 'defense' && this.world.storeDamage) storeDamage = this.world.storeDamage(this);
    // β 奖励增量（0~3）：难度 β 只在本局内部使用，不再回传给装配层
    var betaGain = 0;
    if (win) {
      betaGain = 2;
      if (this.mode === 'defense') {
        if (this.wave >= this.waveTotal) betaGain = 3;
      } else if (this.stats.kills >= 5 || this.stats.meat >= 3) {
        betaGain = 3;
      }
    } else {
      betaGain = this.stats.kills >= 3 ? 1 : 0;
    }
    betaGain = clamp(betaGain, 0, 3);
    return {
      win: !!win,
      mode: this.mode,
      coins: Math.max(0, Math.round(coins)),
      rare: Math.max(0, Math.round(rare)),
      fuel: Math.max(0, Math.round(fuel)),
      meat: Math.max(0, Math.round(meat)),
      beta: betaGain,
      kills: this.stats.kills,
      wave: this.mode === 'defense' ? this.wave : 0,
      rescues: this.stats.rescues,
      damage: this.stats.guestDamage,
      storeDamage: storeDamage,
      rescuedGuests: this.rescuedGuests.slice(),
      duration: Math.max(1, Math.round((now() - this.wallStart) / 1000))
    };
  };

  Battle.prototype.finish = function (win) {
    if (this.ended || !this.active) return;
    this.ended = true;
    var res;
    try { res = this.makeResult(!!win); }
    catch (e) {
      console.error('[Combat] 结算失败', e);
      res = { win: !!win, mode: this.mode, coins: 0, rare: 0, fuel: 0, meat: 0, beta: 0, kills: 0, wave: 0, rescues: 0, damage: 0, storeDamage: [], rescuedGuests: [], duration: 1 };
    }
    sfx(win ? 'win' : 'lose');
    var cb = this.onEnd;
    this.hardStop();
    if (cb) {
      try { cb(res); } catch (e) { console.error('[Combat] onEnd 回调异常', e); }
    }
  };
  Battle.prototype.hardStop = function () {
    if (!this.active && !this.canvas) return;
    this.active = false;
    this.ended = true;
    this.unbindEvents();
    if (this.hud) { this.hud.destroy(); this.hud = null; }
    this.closeUpgradeSilent();
    if (this.ctx && this.canvas) {
      try {
        this.ctx.setTransform(1, 0, 0, 1, 0, 0);
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      } catch (e) {}
    }
    try { if (document.body) document.body.classList.remove('in-combat'); } catch (e) {}
    if (DY.Particles && DY.Particles.clear) DY.Particles.clear();
    if (SHARED.owner === this) SHARED.owner = null;
  };
  Battle.prototype.closeUpgradeSilent = function () {
    this.upgradeOpen = false;
    this.upgradeCallback = null;
    this.picks = null;
    try {
      if (DY.UI && DY.UI.overlays && DY.UI.overlays.length) {
        var has = false;
        for (var i = 0; i < DY.UI.overlays.length; i++) if (DY.UI.overlays[i] && DY.UI.overlays[i].id === 'runUpgrade') has = true;
        if (has) DY.UI.closeOverlay('runUpgrade');
      }
    } catch (e) {}
  };
  Battle.prototype.forceEnd = function (win) {
    if (this.active) this.finish(win === true);
  };
  Battle.prototype.getState = function () {
    var pc = (DY.Particles && DY.Particles.metrics) ? DY.Particles.metrics().alive : 0;
    // 已结束/未开始：只暴露“无战斗”的干净状态，不带出上一场的历史
    if (!this.active) {
      return {
        active: false, mode: this.mode, hp: 0, wave: 0, waveTotal: 0,
        enemies: 0, particles: pc, upgrades: []
      };
    }
    var alive = 0;
    for (var i = 0; i < this.enemies.length; i++) if (!this.enemies[i].dead) alive++;
    return {
      active: true,
      mode: this.mode,
      hp: Math.max(0, Math.round(this.player ? this.player.hp : 0)),
      wave: this.wave,
      waveTotal: this.waveTotal,
      enemies: alive,
      particles: pc,
      upgrades: this.upgradeLog.slice()
    };
  };

  Battle.prototype.banner = function (text, sub) {
    if (this.hud) this.hud.showBanner(text, sub);
  };
  Battle.prototype.emit = function (type, x, y, opts) {
    if (DY.Particles && DY.Particles.emit) DY.Particles.emit(type, x, y, opts);
  };
  Battle.prototype.sfx = function (name) { sfx(name); };

  /* =======================================================
     6. HUD（DOM）
     ======================================================= */
  function Hud(b) {
    this.b = b;
    this.root = null;
    this.t = 0;
    this.bannerT = 0;
    this.refs = {};
  }
  Hud.prototype.create = function () {
    var host = document.getElementById('hudRoot');
    if (!host) return;
    var old = document.getElementById('combatHud');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var root = el('div', 'cbt-hud', host);
    root.id = 'combatHud';
    this.root = root;
    var b = this.b;

    var top = el('div', 'cbt-top', root);
    var wave = el('div', 'cbt-wave', top);
    var head = el('div', 'cbt-wave-head', wave);
    this.refs.waveName = el('span', 'cbt-wave-name', head);
    this.refs.waveNum = el('span', 'cbt-wave-num', head);
    var track = el('div', 'cbt-wave-track', wave);
    this.refs.waveFill = el('i', null, track);
    var chips = el('div', 'cbt-chips', top);
    this.refs.chipA = el('span', 'cbt-chip', chips);
    this.refs.chipB = el('span', 'cbt-chip', chips);

    this.refs.banner = el('div', 'cbt-banner', root);

    var left = el('div', 'cbt-left', root);
    var hpRow = el('div', 'cbt-hp-row', left);
    this.refs.hpNum = el('span', 'cbt-hp-num', hpRow);
    var hpBar = el('div', 'cbt-bar cbt-bar-hp', hpRow);
    this.refs.hpFill = el('i', null, hpBar);
    this.refs.hpGhost = el('b', null, hpBar);
    this.refs.status = el('div', 'cbt-status', left);

    var controls = el('div', 'cbt-controls', root);
    var attack = el('button', 'cbt-attack', controls);
    attack.type = 'button';
    attack.setAttribute('data-atk', '');
    var atkMain = el('b', 'cbt-atk-main', attack); atkMain.textContent = '攻击';
    var atkKey = el('em', 'cbt-atk-key', attack); atkKey.textContent = '左键 · J';
    this.refs.atkBtn = attack;
    var self = this;
    var holdAtk = function (e) {
      if (e.preventDefault) e.preventDefault();
      b.input('attack', true);
    };
    var releaseAtk = function () { b.input('attack', false); };
    attack.addEventListener('pointerdown', holdAtk);
    attack.addEventListener('pointerup', releaseAtk);
    attack.addEventListener('pointercancel', releaseAtk);
    attack.addEventListener('pointerleave', releaseAtk);

    var skillWrap = el('div', 'cbt-skills', controls);
    this.refs.skillSlots = [];
    for (var i = 0; i < (b.skills || []).length; i++) {
      (function (idx) {
        var sk = b.skills[idx];
        var card = el('button', 'cbt-skill', skillWrap);
        card.type = 'button';
        card.setAttribute('data-skill', String(idx));
        var kk = el('span', 'cbt-skill-k', card); kk.textContent = (sk.cfg && sk.cfg.key) || ('I');
        var nn = el('span', 'cbt-skill-n', card); nn.textContent = sk.name;
        var cc = el('span', 'cbt-skill-cd', card); cc.textContent = '就绪';
        var ring = el('i', 'cbt-skill-ring', card);
        card.addEventListener('click', function (e) {
          if (e.preventDefault) e.preventDefault();
          b.castSkill(idx);
        });
        self.refs.skillSlots.push({ card: card, cd: cc, ring: ring, name: nn });
      })(i);
    }

    var roll = el('button', 'cbt-dodge', controls);
    roll.type = 'button';
    roll.setAttribute('data-roll', '');
    var rk = el('b', null, roll); rk.textContent = '翻滚';
    var rn = el('em', null, roll); rn.textContent = 'Shift · 空格';
    this.refs.rollBtn = roll;
    this.refs.rollN = el('span', 'cbt-dodge-cd', roll);
    roll.addEventListener('click', function (e) {
      if (e.preventDefault) e.preventDefault();
      b.input('roll', true);
    });

    var prompt = el('div', 'cbt-prompt', root);
    var pk = el('b', null, prompt); pk.textContent = 'E';
    this.refs.promptTxt = el('span', 'cbt-prompt-txt', prompt);
    var ptrack = el('div', 'cbt-prompt-track', prompt);
    this.refs.promptFill = el('i', null, ptrack);

    var buffs = el('div', 'cbt-buffs', root);
    this.refs.buffs = buffs;
    this.refs.tips = el('div', 'cbt-tips', root);
    this.refs.tips.textContent = b.mode === 'defense'
      ? '左键 / J 攻击（按住连击） · Shift / 空格 翻滚 · I / O / P 技能 · E 营救'
      : '左键 / J 攻击（按住连击） · A/D 移动 · Shift 翻滚 · I / O / P 技能 · E 搜救';
    this.refresh(true);
  };
  Hud.prototype.refresh = function (force) {
    var b = this.b, r = this.refs;
    if (!this.root || !r.hpFill) return;
    var p = b.player;
    var hpPct = clamp(p.hp / Math.max(1, p.maxHp), 0, 1);
    r.hpFill.style.width = (hpPct * 100).toFixed(1) + '%';
    if (r.hpGhost) r.hpGhost.style.width = (hpPct * 100).toFixed(1) + '%';
    r.hpNum.textContent = Math.max(0, Math.ceil(p.hp)) + ' / ' + Math.round(p.maxHp);
    // 三个技能槽
    for (var i = 0; i < (r.skillSlots || []).length; i++) {
      var slot = r.skillSlots[i], sk = b.skills[i];
      if (!sk) continue;
      var max = Math.max(0.01, sk.cfg.cd * (p.skillCdScale || 1));
      var pct = sk.cd <= 0 ? 1 : clamp(1 - sk.cd / max, 0, 1);
      if (slot.card.style.setProperty) slot.card.style.setProperty('--p', String(Math.round(pct * 100)));
      else slot.card.style['--p'] = String(Math.round(pct * 100));
      slot.card.classList.toggle('ready', sk.cd <= 0.02);
      slot.cd.textContent = sk.cd > 0.05 ? Math.ceil(sk.cd) + 's' : '就绪';
    }
    if (r.rollBtn) {
      r.rollBtn.classList.toggle('ready', b.roll.cd <= 0.02);
      var rp = b.roll.cd <= 0 ? 100 : clamp(1 - b.roll.cd / Math.max(0.01, p.rollCdMax), 0, 1) * 100;
      if (r.rollBtn.style.setProperty) r.rollBtn.style.setProperty('--p', String(Math.round(rp)));
      if (r.rollN) r.rollN.textContent = b.roll.cd > 0.05 ? b.roll.cd.toFixed(1) + 's' : '';
    }
    if (r.atkBtn) {
      var ap = b.attackCd <= 0 ? 100 : clamp(1 - b.attackCd / Math.max(0.01, p.interval), 0, 1) * 100;
      if (r.atkBtn.style.setProperty) r.atkBtn.style.setProperty('--p', String(Math.round(ap)));
      r.atkBtn.classList.toggle('ready', b.attackCd <= 0);
    }
    var st = [];
    if (b.poison.stacks > 0) st.push('寒毒 ×' + b.poison.stacks);
    if (b.roll.t > 0) st.push('翻滚');
    if (b.autoAimOn()) st.push('自动索敌');
    r.status.textContent = st.join(' · ');
    var info = b.world.hudInfo(b);
    r.waveName.textContent = info.title;
    r.waveNum.textContent = info.sub;
    r.waveFill.style.width = (clamp(info.progress, 0, 1) * 100).toFixed(1) + '%';
    r.chipA.textContent = info.chipA || '';
    r.chipB.textContent = info.chipB || '';
    r.chipA.style.display = info.chipA ? '' : 'none';
    r.chipB.style.display = info.chipB ? '' : 'none';
    this.root.classList.toggle('low', hpPct < 0.3);
    var mk = b.nearMarker;
    if (mk) {
      r.promptTxt.textContent = mk.kind === 'guest' ? '按住营救客人' : '按住撬开物资箱';
      r.promptFill.style.width = (clamp(mk.progress / 1.2, 0, 1) * 100).toFixed(1) + '%';
      this.root.classList.add('prompt-on');
    } else {
      this.root.classList.remove('prompt-on');
    }
    var buffKeys = Object.keys(b.buffs);
    if (buffKeys.length) {
      var html = [];
      for (var j = 0; j < buffKeys.length; j++) {
        var k = buffKeys[j], bf = b.buffs[k];
        var label = k === 'atk' ? '攻速↑' : (k === 'range' ? '范围↑' : (k === 'fireRing' ? '火圈' : (k === 'speed' ? '移速↑' : k)));
        html.push('<span class="cbt-buff">' + label + ' ' + Math.ceil(bf.t) + 's</span>');
      }
      r.buffs.innerHTML = html.join('');
    } else if (r.buffs.innerHTML) {
      r.buffs.innerHTML = '';
    }
  };
  Hud.prototype.tick = function (dt) {
    if (!this.root) return;
    this.t += dt;
    if (this.bannerT > 0) {
      this.bannerT -= dt;
      if (this.bannerT <= 0 && this.refs.banner) this.refs.banner.classList.remove('show');
    }
    if (this.t >= 0.08) { this.t = 0; this.refresh(); }
  };
  Hud.prototype.showBanner = function (text, sub) {
    var r = this.refs.banner;
    if (!r) return;
    r.innerHTML = '';
    var t = el('b', null, r); t.textContent = text || '';
    if (sub) { var s = el('em', null, r); s.textContent = sub; }
    r.classList.add('show');
    this.bannerT = 2.0;
  };
  Hud.prototype.destroy = function () {
    if (this.root && this.root.parentNode) this.root.parentNode.removeChild(this.root);
    this.root = null;
    this.refs = {};
  };
  Hud.prototype.sfx = function () {};

  /* =======================================================
     7. defense 世界：等距 6×6 小店
     ======================================================= */
  function projPoly(D, gx, gy, w, h) {
    return [
      { x: D.left + (gx - gy) * 56, y: (gx + gy) * 28 },
      { x: D.left + (gx + w - gy) * 56, y: (gx + w + gy) * 28 },
      { x: D.left + (gx + w - gy - h) * 56, y: (gx + w + gy + h) * 28 },
      { x: D.left + (gx - gy - h) * 56, y: (gx + gy + h) * 28 }
    ];
  }
  function unproj(D, x, y) {
    var ax = (x - D.left) / 56;
    var ay = y / 28;
    return { gx: (ax + ay) / 2, gy: (ay - ax) / 2 };
  }

  var DEFENSE = {
    mode: 'defense',

    build: function (b) {
      var raw = null;
      try { if (DY.Store && DY.Store.getCombatContext) raw = DY.Store.getCombatContext(); } catch (e) { raw = null; }
      var room = (raw && raw.room) || {};
      var cols = clamp(Math.round(num(room.cols, 6)), 4, 9);
      var rows = clamp(Math.round(num(room.rows, 6)), 4, 9);
      var D = {
        cols: cols, rows: rows, left: cols * 56,
        obstacles: [], furnace: null, guests: [],
        zoom: 1, offX: 0, offY: 0, shakeX: 0, shakeY: 0,
        ambientT: 0, emberT: 0, mistake: 0, waveTotal: b.waveCount()
      };
      b.worldData = D;
      D.roomW = (cols + rows) * 56;
      D.roomH = (cols + rows) * 28;

      var list = (raw && (raw.obstacles || raw.furniture || raw.items || raw.layout)) || null;
      var i, o;
      if (list && list.length) {
        for (i = 0; i < list.length; i++) {
          o = list[i];
          if (!o) continue;
          var kind = o.kind || o.type || 'crate';
          if (kind === 'furnace' || o.id === 'furnace') continue;
          var gx = num(o.gx, num(o.x, 0));
          var gy = num(o.gy, num(o.y, 0));
          var w = Math.max(0.6, num(o.w, 1));
          var h = Math.max(0.6, num(o.h, 1));
          gx = clamp(gx, 0, Math.max(0, cols - w));
          gy = clamp(gy, 0, Math.max(0, rows - h));
          var maxHp = num(o.maxHp, num(o.hp, 100));
          D.obstacles.push({
            id: o.id || ('f' + i), name: o.name || '家具', kind: kind,
            gx: gx, gy: gy, w: w, h: h,
            hp: clamp(num(o.hp, maxHp), 0, maxHp), maxHp: maxHp,
            bodyH: num(o.bodyH, BODY_H[kind] || 44), hurt: 0, broken: false
          });
        }
      }
      if (!D.obstacles.length) {
        for (i = 0; i < FALLBACK_FURNITURE.length; i++) {
          o = FALLBACK_FURNITURE[i];
          D.obstacles.push({
            id: o.id, name: o.name, kind: o.kind, gx: o.gx, gy: o.gy, w: o.w, h: o.h,
            hp: o.hp, maxHp: o.maxHp, bodyH: BODY_H[o.kind] || 44, hurt: 0, broken: false
          });
        }
      }
      // 火炉
      var protect = (raw && raw.protect) || [];
      var fgx = 1, fgy = 1, fw = 2, fh = 2;
      if (protect.length && protect[0]) {
        fgx = num(protect[0].gx, 1); fgy = num(protect[0].gy, 1);
        fw = num(protect[0].w, 2); fh = num(protect[0].h, 2);
      } else {
        var found = false;
        var arr = (raw && (raw.obstacles || raw.furniture)) || [];
        for (i = 0; i < arr.length; i++) {
          if (arr[i] && (arr[i].kind === 'furnace' || arr[i].id === 'furnace')) {
            fgx = num(arr[i].gx, 1); fgy = num(arr[i].gy, 1);
            fw = num(arr[i].w, 2); fh = num(arr[i].h, 2);
            found = true;
          }
        }
        if (!found) { fgx = 1; fgy = 1; }
      }
      fw = clamp(fw, 1, 3); fh = clamp(fh, 1, 3);
      fgx = clamp(fgx, 0, Math.max(0, cols - fw));
      fgy = clamp(fgy, 0, Math.max(0, rows - fh));
      var coreArmor = 0;
      try {
        var run = (DY.Save && DY.Save.get) ? DY.Save.get().run : null;
        if (run && run.furnace && run.furnace.route === 'safety') coreArmor = 0.5;
      } catch (e) {}
      var f = {
        id: 'furnace', gx: fgx, gy: fgy, w: fw, h: fh,
        hp: FURNACE_HP, maxHp: FURNACE_HP, hurt: 0, armor: coreArmor,
        x: 0, y: 0, cx: 0, cy: 0
      };
      var c = projPoly(D, f.gx, f.gy, f.w, f.h);
      f.cx = (c[0].x + c[2].x) / 2;
      f.cy = (c[0].y + c[2].y) / 2;
      f.poly = c;
      D.furnace = f;

      // 家具多边形
      for (i = 0; i < D.obstacles.length; i++) {
        var ob = D.obstacles[i];
        ob.poly = projPoly(D, ob.gx, ob.gy, ob.w, ob.h);
        ob.depth = ob.gx + ob.gy + ob.w + ob.h;
      }

      // 客人
      var gdata = (DY.Data && DY.Data.guests) || {};
      var defaultSeats = [
        { id: 'laoyue', gx: cols * 0.36, gy: rows * 0.8 },
        { id: 'zhoupo', gx: cols * 0.74, gy: rows * 0.6 },
        { id: 'xiaoman', gx: cols * 0.84, gy: rows * 0.3 }
      ];
      var seats = (raw && raw.guests && raw.guests.length) ? raw.guests : null;
      for (i = 0; i < 3; i++) {
        var seat = seats ? seats[i] : defaultSeats[i];
        if (!seat) break;
        var gid = seat.id || (defaultSeats[i] ? defaultSeats[i].id : 'guest' + i);
        var info = gdata.byId ? gdata.byId[gid] : null;
        var gx2 = num(seat.gx, defaultSeats[i] ? defaultSeats[i].gx : 3);
        var gy2 = num(seat.gy, defaultSeats[i] ? defaultSeats[i].gy : 4);
        var pp = { x: D.left + (gx2 - gy2) * 56, y: (gx2 + gy2) * 28 };
        D.guests.push({
          id: gid, name: (info && info.name) || '客人',
          kit: info ? info.kit : null,
          x: pp.x, y: pp.y, satisfaction: 100, downed: false, hurt: 0
        });
      }

      return D;
    },

    resize: function (b) {
      var D = b.worldData;
      if (!D) return;
      var w = b.view.w, h = b.view.h;
      var roomW = D.roomW, roomH = D.roomH;
      var contentH = roomH + 150;
      var zoom = Math.min((w - 56) / (roomW + 30), (h - 120) / contentH);
      zoom = clamp(zoom, 0.42, 1.5);
      D.zoom = zoom;
      D.offX = (w - roomW * zoom) / 2;
      D.offY = 84 + 130 * zoom;
      if (D.offY + roomH * zoom > h - 10) D.offY = Math.max(60, h - 10 - roomH * zoom);
    },

    spawnPlayer: function (b) {
      var D = b.worldData, cols = D.cols, rows = D.rows;
      var spots = [
        [cols * 0.5, rows - 1.1],
        [cols * 0.5 + 1.3, rows - 1.5],
        [cols - 1.2, rows * 0.55],
        [1.1, rows - 1.4]
      ];
      var pick = null;
      for (var i = 0; i < spots.length; i++) {
        if (!this.blocked(D, spots[i][0], spots[i][1], 0.45)) { pick = spots[i]; break; }
      }
      if (!pick) pick = [cols * 0.5, rows * 0.5];
      b.player.x = D.left + (pick[0] - pick[1]) * 56;
      b.player.y = (pick[0] + pick[1]) * 28;
    },

    blocked: function (D, gx, gy, pad) {
      pad = pad || 0;
      for (var i = 0; i < D.obstacles.length; i++) {
        var o = D.obstacles[i];
        if (o.broken) continue;
        if (gx > o.gx - pad && gx < o.gx + o.w + pad && gy > o.gy - pad && gy < o.gy + o.h + pad) return true;
      }
      var f = D.furnace;
      if (gx > f.gx - pad && gx < f.gx + f.w + pad && gy > f.gy - pad && gy < f.gy + f.h + pad) return true;
      return false;
    },

    toScreen: function (b, x, y) {
      var D = b.worldData;
      return { x: D.offX + D.shakeX + x * D.zoom, y: D.offY + D.shakeY + y * D.zoom };
    },
    fromScreen: function (b, sx, sy) {
      var D = b.worldData;
      return { x: (sx - D.offX) / D.zoom, y: (sy - D.offY) / D.zoom };
    },
    screenScale: function (b) { return b.worldData ? b.worldData.zoom : 1; },
    actorScale: function (b) { return b.worldData ? b.worldData.zoom : 1; },
    speedScale: function (b) { return 1 / Math.max(0.4, b.worldData ? b.worldData.zoom : 1); },
    setShake: function (b, x, y) { if (b.worldData) { b.worldData.shakeX = x; b.worldData.shakeY = y; } },
    particleCamera: function (b) {
      var D = b.worldData;
      return { x: -(D.offX + D.shakeX) / D.zoom, y: -(D.offY + D.shakeY) / D.zoom, scale: D.zoom };
    },

    moveActor: function (b, a, dx, dy) {
      var D = b.worldData, i, ob, q, nx, ny;
      a.x += dx; a.y += dy;
      for (i = 0; i < D.obstacles.length; i++) {
        ob = D.obstacles[i];
        if (ob.broken) continue;
        q = closestOnPoly(a.x, a.y, ob.poly);
        if (q.inside) {
          var cx = 0, cy = 0;
          for (var j = 0; j < ob.poly.length; j++) { cx += ob.poly[j].x; cy += ob.poly[j].y; }
          cx /= ob.poly.length; cy /= ob.poly.length;
          var on = norm(q.x - cx, q.y - cy);
          a.x = q.x + on.x * a.r;
          a.y = q.y + on.y * a.r;
          continue;
        }
        if (q.d < a.r) {
          nx = q.d > 0.0001 ? (a.x - q.x) / q.d : 0;
          ny = q.d > 0.0001 ? (a.y - q.y) / q.d : 1;
          a.x = q.x + nx * a.r;
          a.y = q.y + ny * a.r;
        }
      }
      if (a === b.player) {
        var g = unproj(D, a.x, a.y);
        var gx = clamp(g.gx, 0.3, D.cols - 0.3);
        var gy = clamp(g.gy, 0.3, D.rows - 0.3);
        if (gx !== g.gx || gy !== g.gy) {
          a.x = D.left + (gx - gy) * 56;
          a.y = (gx + gy) * 28;
        }
      }
    },

    spawnPos: function (b) {
      var D = b.worldData, w = b.view.w, h = b.view.h;
      var side = Math.floor(b.rng() * 4);
      var sx, sy;
      // 内收出生点：角色约 70*zoom 高，保证生成时全身都在画布内
      if (side === 0) { sx = rand(90, w - 90); sy = 104; }
      else if (side === 1) { sx = w - 70; sy = rand(140, Math.max(160, h - 96)); }
      else if (side === 2) { sx = rand(90, w - 90); sy = h - 52; }
      else { sx = 70; sy = rand(140, Math.max(160, h - 96)); }
      return { x: (sx - D.offX) / D.zoom, y: (sy - D.offY) / D.zoom };
    },

    enemyTarget: function (b, e) {
      var D = b.worldData, p = b.player, i;
      var best = { x: D.furnace.cx, y: D.furnace.cy, r: 30, kind: 'furnace', ref: D.furnace };
      var bd = dist(e.x, e.y, best.x, best.y);
      var pd = dist(e.x, e.y, p.x, p.y);
      if (pd < bd && pd < 130) { best = { x: p.x, y: p.y, r: p.r, kind: 'player', ref: p }; bd = pd; }
      for (i = 0; i < D.guests.length; i++) {
        var g = D.guests[i];
        if (g.downed) continue;
        var gd = dist(e.x, e.y, g.x, g.y);
        if (gd < bd && gd < 46) { best = { x: g.x, y: g.y, r: 14, kind: 'guest', ref: g }; bd = gd; }
      }
      return best;
    },

    enemyAttack: function (b, e, tg) {
      if (tg.kind === 'player') {
        b.hurtPlayer(e.dmg, 'melee');
        if (e.affixes && e.affixes.poison) b.applyPoison();
      } else if (tg.kind === 'guest') {
        this.damageGuest(b, tg.ref, e.dmg);
      } else if (tg.kind === 'furnace') {
        this.damageFurnace(b, e.dmg);
      }
    },

    stepEnemy: function (b, e, dir, speed, dt) {
      var before = { x: e.x, y: e.y };
      this.moveActor(b, e, dir.x * speed * dt, dir.y * speed * dt);
      var moved = dist(before.x, before.y, e.x, e.y);
      if (moved < speed * dt * 0.35) {
        if (e.attackCd <= 0) {
          var ob = this.nearestObstacle(b, e);
          if (ob) {
            this.damageObstacle(b, ob, Math.max(3, e.dmg * 0.7));
            e.attackCd = 1.1;
          }
        }
      }
    },

    nearestObstacle: function (b, e) {
      var D = b.worldData, best = null, bd = 1e9;
      for (var i = 0; i < D.obstacles.length; i++) {
        var ob = D.obstacles[i];
        if (ob.broken) continue;
        var q = closestOnPoly(e.x, e.y, ob.poly);
        if (q.d < bd) { bd = q.d; best = ob; }
      }
      return bd < 46 ? best : null;
    },

    damageObstacle: function (b, ob, dmg) {
      if (!ob || ob.broken) return;
      ob.hp = Math.max(0, ob.hp - dmg);
      ob.hurt = 0.12;
      var pcx = (ob.poly[0].x + ob.poly[2].x) / 2;
      var pcy = (ob.poly[0].y + ob.poly[2].y) / 2;
      b.emit('spark', pcx, pcy - ob.bodyH * 0.6, { count: 4, color: '#c9b58c' });
      if (ob.hp <= 0) {
        ob.broken = true;
        b.emit('explosion', pcx, pcy - ob.bodyH * 0.4, { count: 2, size: 18, color: '#c9b58c' });
        b.emit('spark', pcx, pcy - 10, { count: 10, color: '#7f6a4a' });
        b.addText(pcx, pcy - 20, '碎裂', '#eaa39c');
        b.addShake(3);
        b.sfx('hit');
      }
    },

    damageFurnace: function (b, dmg) {
      var D = b.worldData, f = D.furnace;
      dmg = Math.max(1, Math.round(dmg * (1 - (f.armor || 0))));
      f.hp = Math.max(0, f.hp - dmg);
      f.hurt = 0.16;
      b.emit('ember', f.cx + rand(-10, 10), f.cy - 50, { count: 4 });
      b.addText(f.cx, f.cy - 64, '-' + dmg, '#f0a35e');
      b.addShake(2);
      if (f.hp <= 0) {
        b.emit('explosion', f.cx, f.cy - 40, { count: 3, size: 40, color: '#f0a35e' });
        b.banner('火炉被砸灭了', '店没守住');
        b.finish(false);
      }
    },

    damageGuest: function (b, g, dmg) {
      if (!g || g.downed) return;
      g.satisfaction = Math.max(0, g.satisfaction - 12);
      g.hurt = 0.3;
      b.stats.guestDamage++;
      var s = b.world.toScreen(b, g.x, g.y - 40);
      b.addText(g.x, g.y - 50, '满意度 -12', '#eaa39c');
      b.emit('hit', g.x, g.y - 26, { count: 1, size: 10 });
      if (g.satisfaction <= 0 && !g.downed) {
        g.downed = true;
        b.banner('客人被吓跑了', g.name + ' 离开了小店');
      }
    },

    explosion: function (b, e, radius, dmg) {
      var D = b.worldData, i;
      for (i = 0; i < D.obstacles.length; i++) {
        var ob = D.obstacles[i];
        if (ob.broken) continue;
        if (closestOnPoly(e.x, e.y, ob.poly).d < radius) this.damageObstacle(b, ob, dmg * 0.6);
      }
      for (i = 0; i < D.guests.length; i++) {
        var g = D.guests[i];
        if (!g.downed && dist(e.x, e.y, g.x, g.y) < radius) this.damageGuest(b, g, dmg);
      }
      var f = D.furnace;
      if (dist(e.x, e.y, f.cx, f.cy) < radius) this.damageFurnace(b, dmg * 0.5);
    },

    onKill: function (b, e) {
      b.stats.coin += randi(e.coin[0], e.coin[1]);
      if (b.rng() < e.rare) {
        b.pickups.push({ type: 'rare', x: e.x, y: e.y, r: 12, t: 0, seed: b.rng() * 10 });
      }
      if (e.elite) {
        b.pickups.push({ type: 'rare', x: e.x + 14, y: e.y, r: 12, t: 0, seed: b.rng() * 10 });
        b.stats.coin += randi(10, 20);
        b.banner('编号精英倒下', 'No.' + e.num + ' 的编号牌被你收进围裙');
      }
    },

    spawnSupply: function (b) {
      var D = b.worldData;
      for (var i = 0; i < 24; i++) {
        var gx = rand(0.5, D.cols - 0.5);
        var gy = rand(0.5, D.rows - 0.5);
        if (this.blocked(D, gx, gy, 0.15)) continue;
        b.pickups.push({
          type: 'supply', x: D.left + (gx - gy) * 56, y: (gx + gy) * 28,
          r: 16, t: 0, seed: b.rng() * 10
        });
        return;
      }
      b.pickups.push({ type: 'supply', x: D.left, y: 0, r: 16, t: 0, seed: 1 });
    },

    spawnMarker: function (b, wave) {
      var D = b.worldData;
      var active = 0;
      for (var i = 0; i < b.markers.length; i++) if (!b.markers[i].done) active++;
      if (active > 0) return;
      var kind = b.rng() < 0.6 ? 'guest' : 'crate';
      var gdata = (DY.Data && DY.Data.guests) || {};
      var roster = (gdata.roster || []).filter(function (g) { return g && g.id; });
      var taken = b.rescuedGuests.concat(b.markers.map(function (m) { return m.id; }));
      var candidates = roster.filter(function (g) { return taken.indexOf(g.id) < 0; });
      var g = candidates.length ? candidates[Math.floor(b.rng() * candidates.length)] : null;
      var gx, gy, tries = 0;
      do {
        gx = rand(0.7, D.cols - 0.7);
        gy = rand(0.7, D.rows - 0.7);
        tries++;
      } while (this.blocked(D, gx, gy, 0.35) && tries < 30);
      b.markers.push({
        id: g ? g.id : ('crate_' + wave),
        kind: kind,
        name: g ? g.name : '物资箱',
        x: D.left + (gx - gy) * 56, y: (gx + gy) * 28,
        progress: 0, done: false
      });
      b.banner(kind === 'guest' ? '有客人被困在货架旁' : '雪堆里露出一个物资箱', '靠近按住 E 1.2 秒');
    },

    update: function (b, dt) {
      var D = b.worldData, i;
      // 环境粒子
      D.ambientT -= dt;
      if (D.ambientT <= 0) {
        D.ambientT = 0.16;
        b.emit('snow', rand(-60, D.roomW + 60), rand(-40, D.roomH * 0.6), {});
        if (b.rng() < 0.3) b.emit('mist', rand(0, D.roomW), rand(D.roomH * 0.5, D.roomH), { size: rand(50, 110) });
      }
      D.emberT -= dt;
      if (D.emberT <= 0) {
        D.emberT = 0.11;
        b.emit('ember', D.furnace.cx + rand(-16, 16), D.furnace.cy - 56, { count: 1 });
      }
      // 家具受击闪白衰减
      for (i = 0; i < D.obstacles.length; i++) if (D.obstacles[i].hurt > 0) D.obstacles[i].hurt = Math.max(0, D.obstacles[i].hurt - dt);
      if (D.furnace.hurt > 0) D.furnace.hurt = Math.max(0, D.furnace.hurt - dt);
      // 波次状态机
      if (b.waveState === 'intro') {
        b.introT -= dt;
        if (b.introT <= 0) b.startWave(1);
        return;
      }
      if (b.waveState === 'wave') {
        if (b.spawnQueue.length) {
          b.spawnGap -= dt;
          if (b.spawnGap <= 0) {
            b.spawnGap = 0.22;
            var spec = b.spawnQueue.shift();
            if (spec) b.spawnEnemy(spec);
          }
        }
        if (!b.spawnQueue.length && b.enemies.length === 0) b.waveCleared();
        return;
      }
      if (b.waveState === 'respite') {
        b.respiteT -= dt;
        if (b.respiteT <= 0) b.startWave(b.wave + 1);
      }
    },

    checkEnd: function (b) {
      var D = b.worldData;
      if (D.furnace.hp <= 0 && !b.ended) b.finish(false);
    },

    hudInfo: function (b) {
      var D = b.worldData;
      var alive = b.enemies.length;
      var cur = b.waveState === 'wave' ? 1 : 0;
      var progress = b.waveTotal > 0 ? (b.wave - 1 + (b.waveState === 'wave' ? 1 - clamp(alive / Math.max(1, b.enemiesPerWave(Math.max(1, b.wave))), 0, 1) : 0)) / b.waveTotal : 0;
      var sub;
      if (b.waveState === 'respite') sub = '休整 ' + Math.ceil(b.respiteT) + 's · 剩余 ' + alive;
      else if (b.waveState === 'intro') sub = '准备中…';
      else sub = '剩余 ' + alive;
      return {
        title: '第 ' + Math.max(1, b.wave) + ' / ' + b.waveTotal + ' 波',
        sub: sub,
        progress: clamp(progress, 0, 1),
        chipA: '杀敌 ' + b.stats.kills,
        chipB: '营救 ' + b.stats.rescues
      };
    },

    storeDamage: function (b) {
      var D = b.worldData, out = [];
      for (var i = 0; i < D.obstacles.length; i++) {
        var ob = D.obstacles[i];
        if (ob.hp < ob.maxHp) out.push({ id: ob.id, hp: Math.round(ob.hp) });
      }
      var f = D.furnace;
      if (f.hp < f.maxHp) out.push({ id: 'furnace', hp: Math.round(clamp(f.hp / f.maxHp, 0, 1) * 100) });
      return out;
    },

    /* ---------------- 绘制 ---------------- */
    drawBack: function (b, ctx) {
      var D = b.worldData, w = b.view.w, h = b.view.h;
      var g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#070d14');
      g.addColorStop(0.55, '#0a1219');
      g.addColorStop(1, '#050a10');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // 窗外冷光
      var cold = ctx.createRadialGradient(w * 0.18, h * 0.22, 10, w * 0.18, h * 0.22, w * 0.5);
      cold.addColorStop(0, 'rgba(95,151,173,.14)');
      cold.addColorStop(1, 'rgba(95,151,173,0)');
      ctx.fillStyle = cold;
      ctx.fillRect(0, 0, w, h);
      // 落雪背景
      for (var i = 0; i < 26; i++) {
        var sxx = (i * 137.5 + b.t * 9) % w;
        var syy = (i * 83.1 + b.t * (16 + (i % 5) * 5)) % h;
        ctx.globalAlpha = 0.06 + (i % 4) * 0.02;
        ctx.fillStyle = '#cfe9f5';
        ctx.beginPath(); ctx.arc(sxx, syy, 1 + (i % 3) * 0.6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // 炉火暖光（在房间之上，制造“屋里偏暖”）
      var fs = this.toScreen(b, D.furnace.cx, D.furnace.cy - 40);
      var flick = 0.30 + Math.sin(b.t * 6.3) * 0.05 + Math.sin(b.t * 2.1) * 0.03;
      var warm = ctx.createRadialGradient(fs.x, fs.y, 8, fs.x, fs.y, 360 * D.zoom);
      warm.addColorStop(0, 'rgba(255,196,120,' + flick.toFixed(3) + ')');
      warm.addColorStop(0.28, 'rgba(240,163,94,' + (flick * 0.45).toFixed(3) + ')');
      warm.addColorStop(0.62, 'rgba(240,163,94,.06)');
      warm.addColorStop(1, 'rgba(240,163,94,0)');
      ctx.fillStyle = warm;
      ctx.fillRect(0, 0, w, h);
      // 地面暖斑（贴地椭圆，让火炉像真实光源）
      var gp = this.toScreen(b, D.furnace.cx, D.furnace.cy + 10);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(gp.x, gp.y);
      ctx.scale(1, 0.5);
      var fg = ctx.createRadialGradient(0, 0, 4, 0, 0, 170 * D.zoom);
      fg.addColorStop(0, 'rgba(255,190,110,.30)');
      fg.addColorStop(0.55, 'rgba(240,163,94,.10)');
      fg.addColorStop(1, 'rgba(240,163,94,0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.arc(0, 0, 170 * D.zoom, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    },

    tileScreen: function (b, gx, gy) {
      return [
        b.world.toScreen(b, b.worldData.left + (gx - gy) * 56, (gx + gy) * 28),
        b.world.toScreen(b, b.worldData.left + (gx + 1 - gy) * 56, (gx + 1 + gy) * 28),
        b.world.toScreen(b, b.worldData.left + (gx + 1 - gy - 1) * 56, (gx + 1 + gy + 1) * 28),
        b.world.toScreen(b, b.worldData.left + (gx - gy - 1) * 56, (gx + gy + 1) * 28)
      ];
    },

    drawGround: function (b, ctx) {
      var D = b.worldData, gx, gy, i;
      // 地板
      for (gx = 0; gx < D.cols; gx++) {
        for (gy = 0; gy < D.rows; gy++) {
          var pts = this.tileScreen(b, gx, gy);
          var cx = (gx + 0.5 - (gy + 0.5)) * 56;
          var cy = (gx + 0.5 + gy + 0.5) * 28;
          var warmT = clamp(1 - dist(cx, cy, D.furnace.cx, D.furnace.cy) / 340, 0, 1) * 0.8;
          var base = ((gx + gy) % 2 === 0) ? [13, 25, 35] : [17, 30, 41];
          var r = Math.round(lerp(base[0], 96, warmT));
          var gg = Math.round(lerp(base[1], 64, warmT));
          var bb = Math.round(lerp(base[2], 34, warmT));
          ctx.fillStyle = 'rgb(' + r + ',' + gg + ',' + bb + ')';
          polyPath(ctx, pts); ctx.fill();
          ctx.strokeStyle = 'rgba(6,11,16,.55)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
      // 房间外框
      var corners = [
        b.world.toScreen(b, D.left, 0),
        b.world.toScreen(b, D.left + D.cols * 56, D.cols * 28),
        b.world.toScreen(b, D.left + (D.cols - D.rows) * 56, (D.cols + D.rows) * 28),
        b.world.toScreen(b, D.left - D.rows * 56, D.rows * 28)
      ];
      ctx.strokeStyle = 'rgba(159,214,232,.14)';
      ctx.lineWidth = 2;
      polyPath(ctx, corners); ctx.stroke();

      this.drawWalls(b, ctx);

      // 家具接触阴影
      for (i = 0; i < D.obstacles.length; i++) {
        var ob = D.obstacles[i];
        var poly = ob.poly.map(function (p) { return b.world.toScreen(b, p.x, p.y); });
        ctx.globalAlpha = ob.broken ? 0.12 : 0.32;
        ctx.fillStyle = '#02050a';
        polyPath(ctx, poly); ctx.fill();
        ctx.globalAlpha = 1;
      }
      // 火炉底座阴影
      var fp = D.furnace.poly.map(function (p) { return b.world.toScreen(b, p.x, p.y); });
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = '#02050a';
      polyPath(ctx, fp); ctx.fill();
      ctx.globalAlpha = 1;
    },

    drawWalls: function (b, ctx) {
      var D = b.worldData;
      var wallH = 132;
      var T = b.world.toScreen(b, D.left, 0);
      var L = b.world.toScreen(b, D.left - D.rows * 56, D.rows * 28);
      var R = b.world.toScreen(b, D.left + D.cols * 56, D.cols * 28);
      var up = wallH * D.zoom;
      // 左后墙
      var polyL = [{ x: L.x, y: L.y }, { x: T.x, y: T.y }, { x: T.x, y: T.y - up }, { x: L.x, y: L.y - up }];
      var gL = ctx.createLinearGradient(L.x, L.y - up, L.x, L.y);
      gL.addColorStop(0, '#0d1a24');
      gL.addColorStop(1, '#16242e');
      ctx.fillStyle = gL;
      polyPath(ctx, polyL); ctx.fill();
      ctx.strokeStyle = 'rgba(159,214,232,.14)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // 右后墙
      var polyR = [{ x: T.x, y: T.y }, { x: R.x, y: R.y }, { x: R.x, y: R.y - up }, { x: T.x, y: T.y - up }];
      var gR = ctx.createLinearGradient(T.x, T.y - up, T.x, T.y);
      gR.addColorStop(0, '#0a1620');
      gR.addColorStop(1, '#121f28');
      ctx.fillStyle = gR;
      polyPath(ctx, polyR); ctx.fill();
      ctx.strokeStyle = 'rgba(159,214,232,.1)';
      ctx.stroke();
      // 窗（冷光）
      this.drawWindow(b, ctx, L, T, 0.28, 0.62);
      this.drawWindow(b, ctx, T, R, 0.3, 0.66);
      // 横梁线
      ctx.strokeStyle = 'rgba(232,193,133,.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(L.x, L.y - up * 0.72); ctx.lineTo(T.x, T.y - up * 0.72); ctx.lineTo(R.x, R.y - up * 0.72);
      ctx.stroke();
    },

    drawWindow: function (b, ctx, A, B, t0, t1) {
      var up = 132 * b.worldData.zoom * 0.62;
      var ax = lerp(A.x, B.x, t0), ay = lerp(A.y, B.y, t0);
      var bx = lerp(A.x, B.x, t1), by = lerp(A.y, B.y, t1);
      var pts = [{ x: ax, y: ay - up * 0.9 }, { x: bx, y: by - up * 0.9 }, { x: bx, y: by - up * 0.2 }, { x: ax, y: ay - up * 0.2 }];
      var g = ctx.createLinearGradient(ax, ay - up, bx, by);
      g.addColorStop(0, 'rgba(159,214,232,.34)');
      g.addColorStop(1, 'rgba(95,151,173,.16)');
      ctx.fillStyle = g;
      polyPath(ctx, pts); ctx.fill();
      ctx.strokeStyle = 'rgba(159,214,232,.4)';
      ctx.lineWidth = 1.4;
      polyPath(ctx, pts); ctx.stroke();
      // 窗棂
      ctx.strokeStyle = 'rgba(8,14,20,.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo((ax + bx) / 2, ay - up * 0.9); ctx.lineTo((ax + bx) / 2, (ay + by) / 2 - up * 0.2);
      ctx.moveTo(ax, (ay + by) / 2 - up * 0.55); ctx.lineTo(bx, (ay + by) / 2 - up * 0.55);
      ctx.stroke();
      // 窗外雪
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#cfe9f5';
      for (var i = 0; i < 6; i++) {
        var k = (i + 1) / 7;
        ctx.beginPath();
        ctx.arc(lerp(ax, bx, k), lerp(ay, by, k) - up * (0.35 + (i % 3) * 0.18) + Math.sin(b.t + i) * 2, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },

    collectProps: function (b, list) {
      var D = b.worldData, self = this;
      for (var i = 0; i < D.obstacles.length; i++) {
        (function (ob) {
          var base = ob.poly[2];
          var sc = b.world.toScreen(b, base.x, base.y);
          list.push({ y: sc.y, fn: function (ctx) { self.drawFurniture(b, ctx, ob); } });
        })(D.obstacles[i]);
      }
      (function (f) {
        var sc = b.world.toScreen(b, f.poly[2].x, f.poly[2].y);
        list.push({ y: sc.y, fn: function (ctx) { self.drawFurnace(b, ctx, f); } });
      })(D.furnace);
      for (var j = 0; j < D.guests.length; j++) {
        (function (g) {
          var sc = b.world.toScreen(b, g.x, g.y);
          list.push({ y: sc.y, fn: function (ctx) { drawGuestActor(ctx, b, g, sc.x, sc.y, b.world.actorScale(b)); } });
        })(D.guests[j]);
      }
    },

    drawFurniture: function (b, ctx, ob) {
      var D = b.worldData;
      var top = [];
      var poly = ob.poly;
      for (var i = 0; i < 4; i++) top.push(b.world.toScreen(b, poly[i].x, poly[i].y - ob.bodyH));
      var base = poly.map(function (p) { return b.world.toScreen(b, p.x, p.y); });
      // 颜色
      var style = FURN_STYLE[ob.kind] || FURN_STYLE.crate;
      if (ob.broken) {
        ctx.fillStyle = 'rgba(40,34,28,.9)';
        polyPath(ctx, base); ctx.fill();
        ctx.fillStyle = 'rgba(90,74,54,.6)';
        for (var k = 0; k < 4; k++) {
          ctx.beginPath();
          ctx.moveTo(base[0].x + k * 7 * D.zoom, base[0].y - 2 * D.zoom);
          ctx.lineTo(base[0].x + k * 7 * D.zoom + 5 * D.zoom, base[0].y - 8 * D.zoom);
          ctx.lineTo(base[0].x + k * 7 * D.zoom + 8 * D.zoom, base[0].y - 1 * D.zoom);
          ctx.fill();
        }
        return;
      }
      var side = style.side, side2 = style.side2, topC = style.top;
      if (ob.hurt > 0) { side = '#f2f4f0'; side2 = '#dfe4e0'; topC = '#ffffff'; }
      // 左侧面 [base0, base3, top3, top0]
      var leftFace = [base[0], base[3], top[3], top[0]];
      ctx.fillStyle = side2;
      polyPath(ctx, leftFace); ctx.fill();
      ctx.strokeStyle = 'rgba(2,5,9,.45)';
      ctx.lineWidth = 1;
      polyPath(ctx, leftFace); ctx.stroke();
      // 右侧面 [base3, base2, top2, top3]
      var rightFace = [base[3], base[2], top[2], top[3]];
      ctx.fillStyle = side;
      polyPath(ctx, rightFace); ctx.fill();
      ctx.strokeStyle = 'rgba(2,5,9,.45)';
      polyPath(ctx, rightFace); ctx.stroke();
      // 顶面（比侧面更亮一档，避免“纸盒感”）
      ctx.fillStyle = topC;
      polyPath(ctx, top); ctx.fill();
      ctx.strokeStyle = 'rgba(4,8,12,.55)';
      ctx.lineWidth = 1;
      polyPath(ctx, top); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,214,.18)';
      polyPath(ctx, top); ctx.stroke();
      // 细节
      ctx.strokeStyle = 'rgba(0,0,0,.22)';
      ctx.lineWidth = 1;
      if (ob.kind === 'shelf') {
        for (var s = 1; s <= 3; s++) {
          var f = s / 4;
          var y1 = lerp(base[0].y, top[0].y, f), y2 = lerp(base[3].y, top[3].y, f);
          ctx.beginPath(); ctx.moveTo(base[0].x + (top[0].x - base[0].x) * f, y1); ctx.lineTo(base[3].x + (top[3].x - base[3].x) * f, y2); ctx.stroke();
        }
      } else if (ob.kind === 'table' || ob.kind === 'counter' || ob.kind === 'bed') {
        var midL = { x: (base[3].x + top[3].x) / 2, y: (base[3].y + top[3].y) / 2 };
        var midR = { x: (base[2].x + top[2].x) / 2, y: (base[2].y + top[2].y) / 2 };
        ctx.beginPath(); ctx.moveTo(midL.x, midL.y); ctx.lineTo(midR.x, midR.y); ctx.stroke();
      } else if (ob.kind === 'door') {
        ctx.strokeStyle = 'rgba(232,193,133,.25)';
        ctx.lineWidth = 1.4;
        var dc = { x: (base[3].x + top[3].x) / 2, y: (base[3].y + top[3].y) / 2 };
        ctx.beginPath(); ctx.arc(dc.x, dc.y, 3 * D.zoom, 0, Math.PI * 2); ctx.stroke();
      } else if (ob.kind === 'detect' || ob.kind === 'research') {
        ctx.fillStyle = '#7ce0c8';
        ctx.globalAlpha = 0.55 + Math.sin(b.t * 4 + ob.gx) * 0.2;
        var cc = { x: (top[0].x + top[2].x) / 2, y: (top[0].y + top[2].y) / 2 };
        ctx.beginPath(); ctx.arc(cc.x, cc.y - 4 * D.zoom, 2.4 * D.zoom, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
      // 受损裂纹
      if (ob.hp < ob.maxHp * 0.55) {
        ctx.strokeStyle = 'rgba(10,6,4,.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(top[0].x, top[0].y);
        ctx.lineTo((top[0].x + top[2].x) / 2, (top[0].y + top[2].y) / 2);
        ctx.lineTo(top[2].x, top[2].y);
        ctx.stroke();
      }
      // 血条
      if (ob.hp < ob.maxHp) {
        var c0 = top[0], c2 = top[2];
        drawMiniBar(ctx, (c0.x + c2.x) / 2 - 14 * D.zoom, Math.min(c0.y, c2.y) - 8 * D.zoom,
          28 * D.zoom, 3 * D.zoom, ob.hp / ob.maxHp, '#c9b58c');
      }
    },

    drawFurnace: function (b, ctx, f) {
      var D = b.worldData;
      var poly = f.poly;
      var bodyH = 82;
      var top = [], base = [];
      for (var i = 0; i < 4; i++) {
        top.push(b.world.toScreen(b, poly[i].x, poly[i].y - bodyH));
        base.push(b.world.toScreen(b, poly[i].x, poly[i].y));
      }
      var leftFace = [base[0], base[3], top[3], top[0]];
      var rightFace = [base[3], base[2], top[2], top[3]];
      var stoneTop = f.hurt > 0 ? '#6b6f72' : '#5a5550';
      var stoneL = f.hurt > 0 ? '#8a8d8d' : '#4f4a44';
      var stoneR = f.hurt > 0 ? '#6f7272' : '#34302c';
      ctx.fillStyle = stoneR; polyPath(ctx, rightFace); ctx.fill();
      ctx.fillStyle = stoneL; polyPath(ctx, leftFace); ctx.fill();
      // 火光把炉体下半部烤暖（明显暖色光源）
      var wg = ctx.createLinearGradient(base[3].x, base[3].y, top[3].x, top[3].y);
      wg.addColorStop(0, 'rgba(240,163,94,.34)');
      wg.addColorStop(0.55, 'rgba(240,163,94,.12)');
      wg.addColorStop(1, 'rgba(240,163,94,0)');
      ctx.fillStyle = wg;
      polyPath(ctx, leftFace); ctx.fill();
      var wg2 = ctx.createLinearGradient(base[2].x, base[2].y, top[2].x, top[2].y);
      wg2.addColorStop(0, 'rgba(240,163,94,.22)');
      wg2.addColorStop(1, 'rgba(240,163,94,0)');
      ctx.fillStyle = wg2;
      polyPath(ctx, rightFace); ctx.fill();
      ctx.fillStyle = stoneTop; polyPath(ctx, top); ctx.fill();
      ctx.strokeStyle = 'rgba(4,8,12,.6)';
      ctx.lineWidth = 1.2;
      polyPath(ctx, top); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,214,160,.10)';
      polyPath(ctx, top); ctx.stroke();
      ctx.strokeStyle = 'rgba(2,5,9,.4)';
      polyPath(ctx, leftFace); ctx.stroke();
      polyPath(ctx, rightFace); ctx.stroke();
      // 砖缝
      ctx.strokeStyle = 'rgba(8,12,16,.35)';
      ctx.lineWidth = 1;
      for (var r = 1; r <= 3; r++) {
        var fr = r / 4;
        ctx.beginPath();
        ctx.moveTo(lerp(base[0].x, top[0].x, fr), lerp(base[0].y, top[0].y, fr));
        ctx.lineTo(lerp(base[3].x, top[3].x, fr), lerp(base[3].y, top[3].y, fr));
        ctx.stroke();
      }
      // 炉口火光
      var mouth = {
        x: (leftFace[0].x + leftFace[1].x + leftFace[2].x + leftFace[3].x) / 4,
        y: (leftFace[0].y + leftFace[1].y + leftFace[2].y + leftFace[3].y) / 4
      };
      var flick = 0.72 + Math.sin(b.t * 8.4) * 0.18 + Math.sin(b.t * 3.1) * 0.08;
      var rg = ctx.createRadialGradient(mouth.x, mouth.y, 1, mouth.x, mouth.y, 24 * D.zoom);
      rg.addColorStop(0, 'rgba(255,226,170,' + (0.95 * flick).toFixed(3) + ')');
      rg.addColorStop(0.45, 'rgba(240,163,94,' + (0.6 * flick).toFixed(3) + ')');
      rg.addColorStop(1, 'rgba(240,163,94,0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(mouth.x, mouth.y, 26 * D.zoom, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,238,208,' + (0.85 * flick).toFixed(3) + ')';
      ellipse(ctx, mouth.x, mouth.y + 2 * D.zoom, 7 * D.zoom, 9 * D.zoom * flick); ctx.fill();
      // 炉口火舌：让火炉一眼是暖色光源
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var fl = 0; fl < 3; fl++) {
        var fxx = mouth.x + (fl - 1) * 6 * D.zoom;
        var fh = (12 + Math.sin(b.t * 9.2 + fl * 2.1) * 5 + (fl === 1 ? 5 : 0)) * D.zoom;
        var fw = 5 * D.zoom;
        var grd = ctx.createLinearGradient(fxx, mouth.y + 4 * D.zoom, fxx, mouth.y - fh);
        grd.addColorStop(0, 'rgba(255,232,180,.95)');
        grd.addColorStop(0.55, 'rgba(240,163,94,.8)');
        grd.addColorStop(1, 'rgba(240,120,60,0)');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.moveTo(fxx - fw, mouth.y + 4 * D.zoom);
        ctx.quadraticCurveTo(fxx - fw * 0.4, mouth.y - fh * 0.55, fxx, mouth.y - fh);
        ctx.quadraticCurveTo(fxx + fw * 0.4, mouth.y - fh * 0.55, fxx + fw, mouth.y + 4 * D.zoom);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      // 顶部火星
      ctx.globalCompositeOperation = 'lighter';
      for (var k = 0; k < 4; k++) {
        var a = (b.t * (0.7 + k * 0.2) + k) % 1;
        ctx.globalAlpha = (1 - a) * 0.7;
        ctx.fillStyle = '#f0a35e';
        ctx.beginPath();
        ctx.arc(mouth.x + Math.sin(b.t * 3 + k) * 8 * D.zoom, mouth.y - a * 40 * D.zoom, (1.6 - a) * D.zoom, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      // 编号牌
      if (ctx.fillText) {
        ctx.fillStyle = 'rgba(232,193,133,.8)';
        ctx.font = Math.round(9 * D.zoom) + 'px "Songti SC",serif';
        ctx.textAlign = 'center';
        ctx.fillText('暖冬 01', mouth.x, mouth.y - 46 * D.zoom);
        ctx.textAlign = 'left';
      }
      if (f.hp < f.maxHp) {
        drawMiniBar(ctx, mouth.x - 24 * D.zoom, mouth.y - 58 * D.zoom, 48 * D.zoom, 4 * D.zoom, f.hp / f.maxHp, '#f0a35e');
      }
    },

    drawFront: function (b, ctx) {
      var w = b.view.w, h = b.view.h;
      // 冷雾压边
      var g = ctx.createLinearGradient(0, h * 0.62, 0, h);
      g.addColorStop(0, 'rgba(8,16,24,0)');
      g.addColorStop(1, 'rgba(4,9,14,.72)');
      ctx.fillStyle = g;
      ctx.fillRect(0, h * 0.62, w, h * 0.38);
      // 暗角
      var v = ctx.createRadialGradient(w / 2, h * 0.52, Math.min(w, h) * 0.32, w / 2, h * 0.52, Math.max(w, h) * 0.72);
      v.addColorStop(0, 'rgba(0,0,0,0)');
      v.addColorStop(1, 'rgba(2,4,8,.72)');
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, w, h);
      // 低血提示（Canvas 侧红边，CSS 侧还有一层）
      if (b.player.hp / b.player.maxHp < 0.3) {
        var rg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.36, w / 2, h / 2, Math.max(w, h) * 0.62);
        rg.addColorStop(0, 'rgba(179,53,44,0)');
        rg.addColorStop(1, 'rgba(179,53,44,.28)');
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, w, h);
      }
    }
  };

  var FURN_STYLE = {
    counter: { top: '#6d573b', side: '#483827', side2: '#2b2118' },
    table: { top: '#604e36', side: '#403224', side2: '#271f17' },
    shelf: { top: '#5b4a34', side: '#3b2f22', side2: '#241c14' },
    bed: { top: '#65594a', side: '#443b31', side2: '#2c261f' },
    door: { top: '#4b535b', side: '#343b43', side2: '#232930' },
    detect: { top: '#3f4d58', side: '#2d373f', side2: '#1e262c' },
    research: { top: '#414d5b', side: '#2e3842', side2: '#1f262e' },
    crate: { top: '#68563d', side: '#473928', side2: '#2b2218' },
    barrel: { top: '#5d4b34', side: '#403223', side2: '#282017' }
  };

  /* =======================================================
     8. 对外
     ======================================================= */
  var SHARED = {
    owner: null,
    DEFENSE: DEFENSE,
    makeRng: makeRng,
    shuffle: shuffleRng,
    clamp: clamp, lerp: lerp, rand: rand, randi: randi, dist: dist, norm: norm, num: num,
    normAngle: normAngle,
    drawPlayer: drawPlayerActor,
    drawEnemy: drawEnemyActor,
    drawPrey: drawPreyActor,
    drawGuest: drawGuestActor,
    drawPickup: drawPickup,
    drawMarker: drawMarker,
    drawBar: drawMiniBar,
    ellipse: ellipse,
    polyPath: polyPath,
    readBeta: readBeta,
    fmtTime: fmtTime,
    create: function (world, opts) {
      var b = new Battle(world, opts);
      if (!b.begin()) return null;
      return b;
    }
  };

  DY.Combat = {
    _b: null,
    _shared: SHARED,
    start: function (opts) {
      opts = opts || {};
      try {
        if (this._b) { try { this._b.hardStop(); } catch (e) {} this._b = null; }
        var b = SHARED.create(SHARED.DEFENSE, opts);
        if (!b) { this._b = null; return false; }
        this._b = b;
        return true;
      } catch (e) {
        console.error('[Combat] start 失败', e);
        this._b = null;
        return false;
      }
    },
    frame: function (dt) { if (this._b) this._b.frame(dt); },
    isActive: function () { return !!(this._b && this._b.active); },
    stop: function () {
      if (this._b) { try { this._b.hardStop(); } catch (e) {} this._b = null; }
    },
    forceEnd: function (win) { if (this._b && this._b.active) this._b.forceEnd(win); },
    input: function (a, d) { if (this._b) this._b.input(a, d); },
    getState: function () {
      if (this._b) return this._b.getState();
      return {
        active: false, mode: 'defense', hp: 0, wave: 0, waveTotal: 0, enemies: 0,
        particles: (DY.Particles && DY.Particles.metrics) ? DY.Particles.metrics().alive : 0,
        upgrades: []
      };
    }
  };
  try {
    Object.defineProperty(DY.Combat, 'active', {
      get: function () { return !!(this._b && this._b.active); }
    });
  } catch (e) {
    DY.Combat.active = false;
  }
})();
