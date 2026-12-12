/* =========================================================
   冬夜 · 造神计划 — 森林侧视狩猎（DY.Forest）
   短局 90~150s：边走边打，猎物逃跑、寒尸伏击
   与战斗共用内核（DY.Combat._shared）：移动 / 弧光 / 翻滚 / 蓄力 / 技能
   ========================================================= */
(function () {
  'use strict';
  window.DY = window.DY || {};
  var DY = window.DY;

  var SH = (DY.Combat && DY.Combat._shared) || null;
  if (!SH) {
    // combat.js 尚未加载时给出明确兜底（index.html 顺序保证不会走到）
    console.error('[Forest] 需要先加载 js/combat.js');
    DY.Forest = {
      start: function () { return false; },
      frame: function () {},
      isActive: function () { return false; },
      stop: function () {},
      forceEnd: function () {},
      input: function () {},
      getState: function () { return { active: false, mode: 'hunt', hp: 0, wave: 0, waveTotal: 0, enemies: 0, particles: 0, upgrades: [] }; }
    };
    return;
  }

  var clamp = SH.clamp, lerp = SH.lerp, rand = SH.rand, randi = SH.randi;
  var dist = SH.dist, num = SH.num, fmtTime = SH.fmtTime;
  var ellipse = SH.ellipse, polyPath = SH.polyPath, drawMiniBar = SH.drawBar;

  var PREY = {
    chicken: { hp: 12, speed: 92, r: 10, meat: 1, name: '雪鸡' },
    pig: { hp: 28, speed: 72, r: 15, meat: 2, name: '冻猪' },
    cow: { hp: 55, speed: 54, r: 22, meat: 3, name: '雪牛' }
  };

  function pine(ctx, x, baseY, h, color, snowColor, alpha) {
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.fillStyle = '#0e1a1f';
    ctx.fillRect(x - h * 0.035, baseY - h * 0.22, h * 0.07, h * 0.22);
    for (var i = 0; i < 3; i++) {
      var t = i / 3;
      var w = h * (0.34 - t * 0.09);
      var y0 = baseY - h * (0.16 + t * 0.26);
      var y1 = y0 - h * 0.34;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, y1);
      ctx.lineTo(x + w, y0);
      ctx.lineTo(x - w, y0);
      ctx.closePath();
      ctx.fill();
      if (snowColor) {
        ctx.fillStyle = snowColor;
        ctx.globalAlpha = (alpha == null ? 1 : alpha) * 0.5;
        ctx.beginPath();
        ctx.moveTo(x, y1);
        ctx.lineTo(x + w * 0.55, y1 + h * 0.15);
        ctx.lineTo(x - w * 0.55, y1 + h * 0.15);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = alpha == null ? 1 : alpha;
      }
    }
    ctx.globalAlpha = 1;
  }

  var HUNT = {
    mode: 'hunt',

    build: function (b) {
      var D = {
        worldW: 2600,
        groundY: Math.max(320, (b.view.h || 720) * 0.7),
        camX: 0, camInit: false, preyInit: false, meatCap: 3,
        shakeX: 0, shakeY: 0,
        timeLeft: 0, timeTotal: 0,
        preyT: 1.5, hostileT: 6, markerT: 16,
        ambientT: 0, lanternT: 0,
        far: [], mid: [], near: [], props: []
      };
      b.worldData = D;
      D.timeTotal = 90 + Math.floor(b.rng() * 61); // 90~150s
      D.timeLeft = D.timeTotal;
      var i;
      for (i = 0; i < 54; i++) D.far.push({ x: rand(0, D.worldW * 1.05), h: rand(90, 180), s: rand(0.55, 0.85) });
      for (i = 0; i < 34; i++) D.mid.push({ x: rand(0, D.worldW * 1.02), h: rand(150, 270), s: rand(0.75, 1.05) });
      for (i = 0; i < 20; i++) D.near.push({ x: rand(0, D.worldW), h: rand(250, 410), s: 1 });
      for (i = 0; i < 26; i++) {
        D.props.push({
          x: rand(40, D.worldW - 40),
          depth: rand(-1, 1),
          kind: i % 3 === 0 ? 'stump' : (i % 3 === 1 ? 'rock' : 'drift'),
          s: rand(0.8, 1.35)
        });
      }
      D.waveTotal = 0;
      return D;
    },

    resize: function (b) {
      var D = b.worldData;
      if (!D) return;
      D.groundY = clamp(b.view.h * 0.7, 240, b.view.h - 90);
      if (b.player) b.player.y = D.groundY + (b.player.depth || 0) * 46;
      if (b.player && !D.camInit) {
        D.camInit = true;
        // 开局镜头对准玩家
        D.camX = clamp(b.player.x - b.view.w * 0.5, 0, Math.max(0, D.worldW - b.view.w));
      }
      D.camX = clamp(D.camX, 0, Math.max(0, D.worldW - b.view.w));
      if (b.player && !D.preyInit) {
        D.preyInit = true;
        // 一次只出现 1~2 只；整局总共 3~4 块肉
        D.meatCap = b.rng() < 0.5 ? 3 : 4;
        this.addPrey(b, 'pig', D.camX + b.view.w * 0.30, -0.15);
        this.addPrey(b, 'chicken', D.camX + b.view.w * 0.66, 0.35);
      }
    },

    spawnPlayer: function (b) {
      var D = b.worldData;
      // 放在镜头可居中的位置（约屏幕中央）
      b.player.x = clamp(Math.max(460, (b.view.w || 1280) * 0.5), 460, D.worldW - 260);
      b.player.depth = 0;
      b.player.y = D.groundY;
    },

    toScreen: function (b, x, y) {
      var D = b.worldData;
      return { x: x - D.camX + D.shakeX, y: y + D.shakeY };
    },
    fromScreen: function (b, sx, sy) {
      var D = b.worldData;
      return { x: sx + D.camX, y: sy };
    },
    particleCamera: function (b) {
      var D = b.worldData;
      return { x: D.camX - D.shakeX, y: -D.shakeY, scale: 1 };
    },
    setShake: function (b, x, y) { if (b.worldData) { b.worldData.shakeX = x; b.worldData.shakeY = y; } },
    screenScale: function () { return 1; },
    actorScale: function (b, e) {
      var d = (e && e.depth != null) ? e.depth : ((b.player && b.player.depth) || 0);
      var s = 1 + d * 0.1;
      if (!e) return s * 1.25;            // 主角固定放大，保证明显可见
      return e.prey ? s * 1.45 : s * 1.02;
    },
    speedScale: function () { return 1; },

    moveActor: function (b, a, dx, dy) {
      var D = b.worldData;
      a.x = clamp(a.x + dx, 70, D.worldW - 70);
      if (dy) {
        a.depth = clamp((a.depth || 0) + dy * 0.42 / 46, -1, 1);
      }
      a.y = D.groundY + (a.depth || 0) * 46;
    },

    spawnPos: function (b) {
      var D = b.worldData;
      var side = b.rng() < 0.5 ? -1 : 1;
      return {
        x: clamp(D.camX + (side < 0 ? -60 : b.view.w + 60), 70, D.worldW - 70),
        y: D.groundY
      };
    },

    /* ---------------- 猎物 / 敌人 ---------------- */
    addPrey: function (b, key, x, depth) {
      var st = PREY[key] || PREY.chicken;
      var e = {
        id: 'p' + (++b._eid), key: key, prey: true, hostile: false,
        name: st.name, x: clamp(x, 80, b.worldData.worldW - 80), y: 0,
        depth: depth == null ? rand(-0.9, 0.9) : depth,
        r: st.r, size: 1, hp: st.hp, maxHp: st.hp, speed: st.speed,
        dmg: 0, coin: [0, 0], rare: 0, color: '#e8e2d2',
        affixes: {}, elite: false, attackCd: 1, hurt: 0, dead: false,
        walk: 0, face: 1, meat: st.meat, aiT: rand(0.4, 1.6), vxDir: b.rng() < 0.5 ? -1 : 1
      };
      e.y = b.worldData.groundY + e.depth * 46;
      b.enemies.push(e);
      return e;
    },

    updatePrey: function (b, e, dt) {
      var D = b.worldData, p = b.player;
      var pd = Math.abs(p.x - e.x);
      var near = pd < 180 && Math.abs((p.depth || 0) - (e.depth || 0)) < 0.9;
      if (near) {
        e.face = p.x > e.x ? -1 : 1;
        e.x = clamp(e.x + e.face * e.speed * dt, 70, D.worldW - 70);
        e.walk += dt * 9;
        e.aiT = 0.8;
      } else {
        e.aiT -= dt;
        if (e.aiT <= 0) {
          e.aiT = rand(1.2, 3.2);
          e.vxDir = b.rng() < 0.4 ? 0 : (b.rng() < 0.5 ? -1 : 1);
          e.depth = clamp((e.depth || 0) + rand(-0.25, 0.25), -1, 1);
        }
        if (e.vxDir) {
          e.x = clamp(e.x + e.vxDir * e.speed * 0.22 * dt, 70, D.worldW - 70);
          e.face = e.vxDir;
          e.walk += dt * 4;
        }
      }
      e.y = D.groundY + (e.depth || 0) * 46;
    },

    enemyTarget: function (b, e) {
      var p = b.player;
      return { x: p.x, y: p.y, r: p.r, kind: 'player', ref: p };
    },
    enemyAttack: function (b, e, tg) {
      var p = b.player;
      if (dist(e.x, e.y, p.x, p.y) > e.r + p.r + 12) return;
      b.hurtPlayer(e.dmg, 'melee');
      if (e.affixes && e.affixes.poison) b.applyPoison();
    },
    stepEnemy: function (b, e, dir, speed, dt) {
      this.moveActor(b, e, dir.x * speed * dt, dir.y * speed * dt);
    },
    explosion: function () {},

    onKill: function (b, e) {
      if (e.prey) {
        var cap = b.worldData.meatCap || 4;
        var meat = Math.max(0, Math.min(e.meat || 1, cap - b.stats.meat));
        b.stats.meat += meat;
        if (meat > 0) b.addText(e.x, e.y - 40, '+' + meat + ' 肉', '#d9a6a0');
        else b.addText(e.x, e.y - 40, '肉已经够了', '#8b98a6');
        b.emit('heal', e.x, e.y - 20, { count: 6 });
        b.sfx('buy');
        return;
      }
      b.stats.coin += randi(e.coin[0], e.coin[1]);
      if (b.rng() < e.rare) b.pickups.push({ type: 'rare', x: e.x, y: e.y, r: 12, t: 0, seed: b.rng() * 10 });
      b.stats.meat += (b.rng() < 0.5 ? 1 : 0);
    },

    /* ---------------- 营救标记（雪堆） ---------------- */
    spawnMarker: function (b) {
      var D = b.worldData;
      var active = 0;
      for (var i = 0; i < b.markers.length; i++) if (!b.markers[i].done) active++;
      if (active > 0) return;
      var kind = b.rng() < 0.55 ? 'guest' : 'crate';
      var gdata = (DY.Data && DY.Data.guests) || {};
      var roster = (gdata.roster || []).filter(function (g) { return g && g.id; });
      var taken = b.rescuedGuests.concat(b.markers.map(function (m) { return m.id; }));
      var cand = roster.filter(function (g) { return taken.indexOf(g.id) < 0; });
      var g = cand.length ? cand[Math.floor(b.rng() * cand.length)] : null;
      var x = clamp(D.camX + rand(b.view.w * 0.2, b.view.w * 0.85), 90, D.worldW - 90);
      var depth = rand(-0.7, 0.7);
      b.markers.push({
        id: g ? g.id : ('crate_hunt_' + b.stats.kills),
        kind: kind,
        name: g ? g.name : '雪堆物资',
        x: x, y: D.groundY + depth * 46,
        progress: 0, done: false
      });
      b.banner(kind === 'guest' ? '雪堆里有人在发抖' : '雪堆下埋着物资', '靠近按住 E 1.2 秒');
    },

    /* ---------------- 每帧 ---------------- */
    update: function (b, dt) {
      var D = b.worldData, p = b.player, i;
      D.timeLeft -= dt;
      if (D.timeLeft <= 0) {
        D.timeLeft = 0;
        b.banner('天彻底黑了', '你带着猎物往回走');
        b.finish(true);
        return;
      }
      // 相机（主角居中；世界两端 clamp）
      var targetCam = clamp(p.x - b.view.w * 0.5, 0, Math.max(0, D.worldW - b.view.w));
      D.camX = lerp(D.camX, targetCam, Math.min(1, dt * 6));
      // 环境
      D.ambientT -= dt;
      if (D.ambientT <= 0) {
        D.ambientT = 0.1;
        b.emit('snow', D.camX + rand(-80, b.view.w + 80), rand(-40, D.groundY * 0.9), {});
        if (b.rng() < 0.22) b.emit('mist', D.camX + rand(0, b.view.w), D.groundY + rand(-10, 60), { size: rand(60, 140) });
      }
      // 提灯火星（暖光）
      D.lanternT -= dt;
      if (D.lanternT <= 0) {
        D.lanternT = 0.12;
        var ls = this.actorScale(b);
        b.emit('ember', p.x + rand(-10, 10) * ls, p.y - 34 * ls, { count: 1 });
      }
      // 刷猎物
      D.preyT -= dt;
      if (D.preyT <= 0) {
        D.preyT = rand(8, 12);
        if (!D.meatCap) D.meatCap = rand(3, 4);
        var preyAlive = 0;
        for (i = 0; i < b.enemies.length; i++) if (b.enemies[i].prey && !b.enemies[i].dead) preyAlive++;
        if (b.stats.meat < D.meatCap && preyAlive < 2) {
          var roll = b.rng();
          var key = roll < 0.45 ? 'chicken' : (roll < 0.8 ? 'pig' : 'cow');
          var side = b.rng() < 0.5 ? -1 : 1;
          var x = clamp(D.camX + (side < 0 ? -70 : b.view.w + 70), 80, D.worldW - 80);
          this.addPrey(b, key, x);
        }
      }
      // 刷寒尸
      D.hostileT -= dt;
      if (D.hostileT <= 0) {
        D.hostileT = rand(12, 18);
        var hostiles = 0;
        for (i = 0; i < b.enemies.length; i++) if (!b.enemies[i].prey && !b.enemies[i].dead) hostiles++;
        if (hostiles < 3) {
          var keys = ['walker'];
          if (b.beta >= 8) keys.push('swift');
          if (b.beta >= 15) keys.push('brute');
          var k = keys[Math.floor(b.rng() * keys.length)];
          var side2 = b.rng() < 0.5 ? -1 : 1;
          var hx = clamp(D.camX + (side2 < 0 ? -70 : b.view.w + 70), 80, D.worldW - 80);
          var spawned = b.spawnEnemy({ key: k, x: hx, y: D.groundY });
          if (spawned) {
            spawned.depth = rand(-0.75, 0.75);
            spawned.y = D.groundY + spawned.depth * 46;
          }
          b.emit('mist', hx, D.groundY - 20, { count: 3 });
        }
      }
      // 营救标记
      D.markerT -= dt;
      if (D.markerT <= 0) {
        D.markerT = rand(22, 34);
        this.spawnMarker(b);
      }
      // 猎物越界回收
      for (i = 0; i < b.enemies.length; i++) {
        var e = b.enemies[i];
        if (!e.prey) continue;
        if (e.x < D.camX - 600 || e.x > D.camX + b.view.w + 600) e.dead = true;
      }
    },

    checkEnd: function (b) {
      if (b.player.hp <= 0 && !b.ended) b.finish(false);
    },

    hudInfo: function (b) {
      var D = b.worldData;
      var hostiles = 0, i;
      for (i = 0; i < b.enemies.length; i++) if (!b.enemies[i].prey && !b.enemies[i].dead) hostiles++;
      return {
        title: '森林狩猎 · 短途',
        sub: '剩余 ' + fmtTime(D.timeLeft),
        progress: D.timeTotal > 0 ? D.timeLeft / D.timeTotal : 0,
        chipA: '肉 ×' + b.stats.meat,
        chipB: '寒尸 ' + hostiles
      };
    },

    screenshot: function () {},

    /* ---------------- 绘制 ---------------- */
    drawBack: function (b, ctx) {
      var D = b.worldData, w = b.view.w, h = b.view.h, i;
      var g = ctx.createLinearGradient(0, 0, 0, D.groundY);
      g.addColorStop(0, '#050a12');
      g.addColorStop(0.5, '#081420');
      g.addColorStop(1, '#10202c');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // 星
      ctx.fillStyle = '#cfe9f5';
      for (i = 0; i < 40; i++) {
        var sx = (i * 197.3) % w;
        var sy = (i * 71.7) % (D.groundY * 0.55);
        ctx.globalAlpha = 0.15 + ((i * 7) % 5) * 0.06 + Math.sin(b.t * 0.7 + i) * 0.04;
        ctx.fillRect(sx, sy, 1.4, 1.4);
      }
      ctx.globalAlpha = 1;
      // 月亮
      var mx = w * 0.76, my = h * 0.17;
      var mg = ctx.createRadialGradient(mx, my, 6, mx, my, 90);
      mg.addColorStop(0, 'rgba(236,230,216,.55)');
      mg.addColorStop(0.35, 'rgba(207,233,245,.12)');
      mg.addColorStop(1, 'rgba(207,233,245,0)');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(mx, my, 90, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e9e4d5';
      ctx.beginPath(); ctx.arc(mx, my, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(16,26,34,.22)';
      ctx.beginPath(); ctx.arc(mx - 8, my - 5, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(mx + 7, my + 8, 3.4, 0, Math.PI * 2); ctx.fill();
      // 远松（第 1 层：不透明剪影）
      for (i = 0; i < D.far.length; i++) {
        var t = D.far[i];
        var fx = t.x - D.camX * 0.25;
        if (fx < -180 || fx > w + 180) continue;
        pine(ctx, fx, D.groundY * 0.93, t.h, '#0c2029', '#26414f', 1);
      }
      // 中松（第 2 层）
      for (i = 0; i < D.mid.length; i++) {
        var m2 = D.mid[i];
        var mx2 = m2.x - D.camX * 0.55;
        if (mx2 < -240 || mx2 > w + 240) continue;
        pine(ctx, mx2, D.groundY * 0.99, m2.h, '#091821', '#1d3644', 1);
      }
      // 冷雾带
      var fg = ctx.createLinearGradient(0, D.groundY - 90, 0, D.groundY + 30);
      fg.addColorStop(0, 'rgba(159,214,232,0)');
      fg.addColorStop(0.6, 'rgba(159,214,232,.07)');
      fg.addColorStop(1, 'rgba(159,214,232,0)');
      ctx.fillStyle = fg;
      ctx.fillRect(0, D.groundY - 90, w, 120);
    },

    drawGround: function (b, ctx) {
      var D = b.worldData, w = b.view.w, h = b.view.h, i;
      // 雪地（比夜色更亮，一眼是雪原）
      var g = ctx.createLinearGradient(0, D.groundY - 30, 0, h);
      g.addColorStop(0, '#3a5564');
      g.addColorStop(0.3, '#263d4a');
      g.addColorStop(0.7, '#17262f');
      g.addColorStop(1, '#0c161d');
      ctx.fillStyle = g;
      ctx.fillRect(0, D.groundY - 30, w, h - D.groundY + 30);
      // 地平线雪脊
      ctx.beginPath();
      ctx.moveTo(0, D.groundY - 8);
      for (var x = 0; x <= w; x += 40) {
        var wx = x + D.camX;
        ctx.lineTo(x, D.groundY - 8 + Math.sin(wx * 0.006) * 7 + Math.sin(wx * 0.017) * 3);
      }
      ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
      var sg = ctx.createLinearGradient(0, D.groundY - 20, 0, h);
      sg.addColorStop(0, 'rgba(214,238,247,.42)');
      sg.addColorStop(0.25, 'rgba(150,190,208,.14)');
      sg.addColorStop(1, 'rgba(10,18,24,0)');
      ctx.fillStyle = sg;
      ctx.fill();
      // 可行走纵深带
      var bandY = D.groundY;
      var bg = ctx.createLinearGradient(0, bandY - 52, 0, bandY + 54);
      bg.addColorStop(0, 'rgba(159,214,232,0)');
      bg.addColorStop(0.5, 'rgba(159,214,232,.06)');
      bg.addColorStop(1, 'rgba(159,214,232,0)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, bandY - 52, w, 106);
      // 雪丘（受光面 + 背光面）
      for (i = 0; i < 12; i++) {
        var mx = ((i * 241.7 - D.camX * 0.85) % (w + 260) + w + 260) % (w + 260) - 130;
        var my = D.groundY + 16 + ((i * 53) % 96);
        var mw = 46 + (i % 4) * 22;
        ctx.fillStyle = 'rgba(190,220,232,.10)';
        ellipse(ctx, mx, my + 5, mw, mw * 0.24); ctx.fill();
        ctx.fillStyle = 'rgba(214,238,247,.18)';
        ellipse(ctx, mx - mw * 0.18, my, mw * 0.62, mw * 0.15); ctx.fill();
      }
      // 雪脚印（沿纵深带随机，两行交替）
      for (i = 0; i < 34; i++) {
        var px = ((i * 197.3 - D.camX * 0.9) % (w + 200) + w + 200) % (w + 200) - 100;
        var py = D.groundY + 6 + ((i * 37) % 92);
        ctx.fillStyle = 'rgba(9,18,24,.32)';
        ellipse(ctx, px + (i % 2 ? 5 : -5), py, 4.4, 2.4); ctx.fill();
        ctx.fillStyle = 'rgba(230,247,255,.22)';
        ellipse(ctx, px + (i % 2 ? 5 : -5), py - 1.6, 3.2, 1.4); ctx.fill();
      }
      // 远处小径
      ctx.strokeStyle = 'rgba(236,230,216,.09)';
      ctx.lineWidth = 28;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (var xx = 0; xx <= w; xx += 60) {
        ctx.lineTo(xx, D.groundY + 26 + Math.sin((xx + D.camX) * 0.004) * 12);
      }
      ctx.stroke();
    },

    collectProps: function (b, list) {
      var D = b.worldData, i, p = b.player;
      // 近松（第 3 层：不透明前景剪影；挡在主角正前方时让开，保证可见）
      var psx = p ? (p.x - D.camX) : -9999;
      for (i = 0; i < D.near.length; i++) {
        (function (t) {
          var sx = t.x - D.camX;
          if (sx < -300 || sx > b.view.w + 300) return;
          if (Math.abs(sx - psx) < 150) return;
          var sy = D.groundY + 40;
          list.push({
            y: sy, fn: function (ctx) {
              pine(ctx, sx, sy, t.h, '#050d13', '#122833', 1);
              ctx.fillStyle = 'rgba(214,238,247,.22)';
              ellipse(ctx, sx, sy + 2, t.h * 0.16, 6); ctx.fill();
            }
          });
        })(D.near[i]);
      }
      // 雪原道具：树桩 / 岩石 / 雪堆
      for (i = 0; i < D.props.length; i++) {
        (function (pr) {
          var sc = b.world.toScreen(b, pr.x, D.groundY + pr.depth * 46);
          if (sc.x < -120 || sc.x > b.view.w + 120) return;
          var s = pr.s * (1 + pr.depth * 0.08);
          list.push({
            y: sc.y, fn: function (ctx) {
              ctx.save();
              ctx.fillStyle = 'rgba(4,9,13,.35)';
              ellipse(ctx, sc.x, sc.y + 3, 16 * s, 4.5 * s); ctx.fill();
              if (pr.kind === 'stump') {
                ctx.fillStyle = '#2b2119';
                ctx.fillRect(sc.x - 8 * s, sc.y - 16 * s, 16 * s, 16 * s);
                ctx.fillStyle = '#5b4630';
                ellipse(ctx, sc.x, sc.y - 16 * s, 8 * s, 3.4 * s); ctx.fill();
                ctx.fillStyle = 'rgba(214,238,247,.5)';
                ellipse(ctx, sc.x - 1 * s, sc.y - 17 * s, 5.5 * s, 2 * s); ctx.fill();
              } else if (pr.kind === 'rock') {
                ctx.fillStyle = '#33454f';
                ellipse(ctx, sc.x, sc.y - 7 * s, 13 * s, 8 * s); ctx.fill();
                ctx.fillStyle = 'rgba(214,238,247,.42)';
                ellipse(ctx, sc.x - 3 * s, sc.y - 11 * s, 8 * s, 3.4 * s); ctx.fill();
              } else {
                ctx.fillStyle = 'rgba(214,238,247,.20)';
                ellipse(ctx, sc.x, sc.y - 2 * s, 22 * s, 7 * s); ctx.fill();
                ctx.fillStyle = 'rgba(230,247,255,.30)';
                ellipse(ctx, sc.x - 5 * s, sc.y - 5 * s, 12 * s, 4 * s); ctx.fill();
              }
              ctx.restore();
            }
          });
        })(D.props[i]);
      }
      // 营救雪堆
      for (i = 0; i < b.markers.length; i++) {
        if (b.markers[i].done) continue;
        (function (mk) {
          var sc = b.world.toScreen(b, mk.x, mk.y);
          list.push({
            y: sc.y, fn: function (ctx) {
              ctx.fillStyle = 'rgba(207,233,245,.22)';
              ellipse(ctx, sc.x, sc.y + 4, 32, 10); ctx.fill();
              ctx.fillStyle = 'rgba(230,247,255,.34)';
              ellipse(ctx, sc.x - 8, sc.y + 1, 15, 6); ctx.fill();
            }
          });
        })(b.markers[i]);
      }
      // 提灯暖光（画在主角之前，y 略小）
      if (p) {
        var ps = b.world.toScreen(b, p.x, p.y);
        var ls = this.actorScale(b);
        list.push({
          y: ps.y - 0.5, fn: function (ctx) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            var lg = ctx.createRadialGradient(ps.x + 12 * ls, ps.y - 26 * ls, 2, ps.x + 12 * ls, ps.y - 26 * ls, 120 * ls);
            var fl = 0.30 + Math.sin(b.t * 7.3) * 0.05;
            lg.addColorStop(0, 'rgba(255,214,150,' + fl.toFixed(3) + ')');
            lg.addColorStop(0.35, 'rgba(240,163,94,.10)');
            lg.addColorStop(1, 'rgba(240,163,94,0)');
            ctx.fillStyle = lg;
            ctx.beginPath(); ctx.arc(ps.x + 12 * ls, ps.y - 26 * ls, 120 * ls, 0, Math.PI * 2); ctx.fill();
            // 地面暖斑
            ctx.translate(ps.x, ps.y);
            ctx.scale(1, 0.42);
            var fg = ctx.createRadialGradient(0, 0, 2, 0, 0, 70 * ls);
            fg.addColorStop(0, 'rgba(255,200,130,.16)');
            fg.addColorStop(1, 'rgba(240,163,94,0)');
            ctx.fillStyle = fg;
            ctx.beginPath(); ctx.arc(0, 0, 70 * ls, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
          }
        });
      }
    },

    drawFront: function (b, ctx) {
      var D = b.worldData, w = b.view.w, h = b.view.h;
      // 底部冷雾
      var g = ctx.createLinearGradient(0, h * 0.72, 0, h);
      g.addColorStop(0, 'rgba(8,16,24,0)');
      g.addColorStop(1, 'rgba(4,9,14,.7)');
      ctx.fillStyle = g;
      ctx.fillRect(0, h * 0.72, w, h * 0.28);
      // 暗角
      var v = ctx.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.34, w / 2, h * 0.5, Math.max(w, h) * 0.74);
      v.addColorStop(0, 'rgba(0,0,0,0)');
      v.addColorStop(1, 'rgba(2,4,8,.7)');
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, w, h);
      // 近景雪雾
      ctx.fillStyle = 'rgba(159,214,232,.05)';
      for (var i = 0; i < 3; i++) {
        var fx = (i * 420 + b.t * 14) % (w + 300) - 150;
        ellipse(ctx, fx, h - 40, 180, 26);
        ctx.fill();
      }
      // 低血红边
      if (b.player.hp / b.player.maxHp < 0.3) {
        var rg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.36, w / 2, h / 2, Math.max(w, h) * 0.62);
        rg.addColorStop(0, 'rgba(179,53,44,0)');
        rg.addColorStop(1, 'rgba(179,53,44,.3)');
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, w, h);
      }
      // 时间将尽提示
      if (D.timeLeft < 15) {
        ctx.save();
        ctx.globalAlpha = 0.5 + Math.sin(b.t * 5) * 0.18;
        ctx.fillStyle = '#e8c185';
        if (ctx.fillText) {
          ctx.font = '13px "PingFang SC","Microsoft YaHei",sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('天要黑了 · 往回走', w / 2, h * 0.9);
          ctx.textAlign = 'left';
        }
        ctx.restore();
      }
    }
  };

  /* ---------------- 对外 API ---------------- */
  DY.Forest = {
    _b: null,
    _shared: SH,
    HUNT: HUNT,
    start: function (opts) {
      opts = opts || {};
      try {
        if (this._b) { try { this._b.hardStop(); } catch (e) {} this._b = null; }
        if (DY.Combat && DY.Combat.isActive && DY.Combat.isActive()) { try { DY.Combat.stop(); } catch (e) {} }
        var b = SH.create(HUNT, opts);
        if (!b) { this._b = null; return false; }
        this._b = b;
        return true;
      } catch (e) {
        console.error('[Forest] start 失败', e);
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
        active: false, mode: 'hunt', hp: 0, wave: 0, waveTotal: 0, enemies: 0,
        particles: (DY.Particles && DY.Particles.metrics) ? DY.Particles.metrics().alive : 0,
        upgrades: []
      };
    }
  };
  try {
    Object.defineProperty(DY.Forest, 'active', {
      get: function () { return !!(this._b && this._b.active); }
    });
  } catch (e) {
    DY.Forest.active = false;
  }
})();
