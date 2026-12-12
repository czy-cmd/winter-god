/* =========================================================
   冬夜 · 造神计划 — 角色套件（SVG 参数化 + Canvas 程序化）
   只做 3 套基础形状：主角 / 客人 / 寒尸；靠配色、配件、体型复用
   ========================================================= */
(function () {
  'use strict';
  window.DY = window.DY || {};
  var DY = window.DY;

  var DEFAULT_KIT = {
    body: '#38424a', coat: '#2b343c', coat2: '#1d242a', trim: '#8a7a5c',
    skin: '#d8b49a', skin2: '#b98f74', hair: '#4a4641', accent: '#8a6a45',
    hat: 'none', scarf: 'none', glasses: false, item: 'none', scale: 1, tag: false
  };

  function K(kit) {
    var out = {};
    for (var k in DEFAULT_KIT) out[k] = DEFAULT_KIT[k];
    if (kit) for (var j in kit) if (kit[j] !== undefined) out[j] = kit[j];
    return out;
  }

  var PLAYER_KIT = {
    body: '#2a333c', coat: '#24303a', coat2: '#151d24', trim: '#b3352c',
    skin: '#e0c0a2', skin2: '#c19a7a', hair: '#2b2622', accent: '#f0a35e',
    hat: 'beanie', scarf: 'red', glasses: false, item: 'lantern', scale: 1.04, tag: false
  };

  /* ---------------- 配件 ---------------- */
  function hatSvg(type, k) {
    switch (type) {
      case 'fur': return '<path d="M34 52 Q60 24 86 52 L84 60 Q60 40 36 60 Z" fill="#6a5a48"/><path d="M32 55 Q60 34 88 55" stroke="#8f7b5f" stroke-width="3" fill="none"/>';
      case 'beanie': return '<path d="M38 50 Q60 22 82 50 L80 58 Q60 42 40 58 Z" fill="' + k.accent + '"/><rect x="38" y="52" width="44" height="7" rx="3.5" fill="' + k.trim + '"/>';
      case 'cap': return '<path d="M38 52 Q60 28 82 52 L82 56 Q60 44 38 56 Z" fill="' + k.coat2 + '"/><path d="M78 54 L96 54 L94 59 L76 58 Z" fill="' + k.trim + '"/>';
      case 'hood': return '<path d="M30 76 Q34 34 60 30 Q86 34 90 76 L80 82 Q60 58 40 82 Z" fill="' + k.coat2 + '"/>';
      case 'shawl': return '<path d="M34 58 Q60 30 86 58 L92 82 Q60 66 28 82 Z" fill="' + k.trim + '" opacity=".9"/>';
      case 'earmuff': return '<path d="M36 52 Q60 26 84 52" stroke="' + k.accent + '" stroke-width="5" fill="none"/><circle cx="35" cy="55" r="8" fill="' + k.accent + '"/><circle cx="85" cy="55" r="8" fill="' + k.accent + '"/>';
      default: return '';
    }
  }

  function scarfSvg(type) {
    var c = { red: '#a83f35', brown: '#7d5a42', blue: '#486b82', gray: '#6d757a' }[type];
    if (!c) return '';
    return '<path d="M40 82 Q60 94 80 82 L82 90 Q60 102 38 90 Z" fill="' + c + '"/>' +
      '<path d="M70 90 L76 122 L68 124 L64 92 Z" fill="' + c + '" opacity=".92"/>';
  }

  function glassesSvg() {
    return '<g stroke="#c9d4d8" stroke-width="1.6" fill="rgba(160,210,230,.12)">' +
      '<circle cx="51" cy="62" r="7"/><circle cx="69" cy="62" r="7"/><path d="M58 62 L62 62" fill="none"/>' +
      '</g>';
  }

  function itemSvg(type) {
    switch (type) {
      case 'rifle': return '<g><path d="M82 116 L108 86" stroke="#6b5a44" stroke-width="4"/><path d="M100 90 L112 82" stroke="#3d3a35" stroke-width="6"/></g>';
      case 'basket': return '<g><path d="M20 120 Q18 142 30 146 L44 146 Q54 140 52 120 Z" fill="#7d5f3f"/><path d="M24 120 Q36 108 48 120" stroke="#a8875a" stroke-width="3" fill="none"/></g>';
      case 'medkit': return '<g><rect x="18" y="116" width="26" height="20" rx="3" fill="#c9d4d8"/><path d="M31 120 L31 132 M25 126 L37 126" stroke="#b3352c" stroke-width="3"/></g>';
      case 'ledger': return '<g><rect x="18" y="114" width="22" height="26" rx="2" fill="#4a4033" transform="rotate(-8 29 127)"/><path d="M22 122 L36 120 M22 127 L36 125" stroke="#c9b58c" stroke-width="1.2"/></g>';
      case 'watch': return '<g><circle cx="88" cy="128" r="7" fill="none" stroke="#e8c185" stroke-width="2"/><path d="M88 124 L88 128 L91 130" stroke="#e8c185" stroke-width="1.4" fill="none"/></g>';
      case 'lantern': return '<g><line x1="86" y1="104" x2="86" y2="116" stroke="#8a7a5c" stroke-width="2"/><path d="M78 116 L94 116 L90 132 L82 132 Z" fill="#3a3228" stroke="#e8c185" stroke-width="1.5"/><circle cx="86" cy="124" r="4" fill="#f0a35e"/></g>';
      case 'paper': return '<g><rect x="16" y="112" width="24" height="30" fill="#d9d2c2" transform="rotate(-6 28 127)"/><path d="M20 120 L36 118 M20 126 L36 124 M20 132 L32 130" stroke="#8a867c" stroke-width="1"/></g>';
      case 'mask': return '<g><ellipse cx="60" cy="66" rx="18" ry="12" fill="#171b20"/><circle cx="53" cy="64" r="2" fill="#7ce0c8"/><circle cx="67" cy="64" r="2" fill="#7ce0c8"/></g>';
      default: return '';
    }
  }

  /* ---------------- 完整立绘（店内 / 对话） ---------------- */
  function actorSvg(kit, opts) {
    var k = K(kit);
    opts = opts || {};
    var pose = opts.pose || 'stand';
    var sc = k.scale == null ? 1 : k.scale;
    var inner = '';
    // 地面影
    inner += '<ellipse cx="60" cy="178" rx="25" ry="6" fill="rgba(0,0,0,.45)"/>';
    // 腿
    inner += '<path d="M50 138 L47 170" stroke="#232a30" stroke-width="9" stroke-linecap="round"/>';
    inner += '<path d="M69 138 L72 170" stroke="#232a30" stroke-width="9" stroke-linecap="round"/>';
    inner += '<path d="M43 170 L53 170 M67 170 L77 170" stroke="#141a1f" stroke-width="6" stroke-linecap="round"/>';
    // 大衣
    inner += '<path d="M37 84 Q60 72 83 84 L90 150 Q60 162 30 150 Z" fill="' + k.coat + '"/>';
    inner += '<path d="M60 82 L60 158" stroke="' + k.coat2 + '" stroke-width="2" opacity=".8"/>';
    inner += '<path d="M40 88 L34 132" stroke="' + k.coat2 + '" stroke-width="3" opacity=".55"/>';
    inner += '<path d="M80 88 L86 132" stroke="' + k.coat2 + '" stroke-width="3" opacity=".55"/>';
    // 领口 / 内衬
    inner += '<path d="M51 84 L60 98 L69 84" stroke="' + k.trim + '" stroke-width="4" fill="none" stroke-linejoin="round"/>';
    // 手臂
    inner += '<path d="M37 92 L24 126" stroke="' + k.coat + '" stroke-width="10" stroke-linecap="round"/>';
    inner += '<path d="M83 92 L96 126" stroke="' + k.coat + '" stroke-width="10" stroke-linecap="round"/>';
    inner += '<circle cx="23" cy="129" r="5" fill="' + k.skin + '"/><circle cx="97" cy="129" r="5" fill="' + k.skin + '"/>';
    // 头
    inner += '<circle cx="60" cy="62" r="21" fill="' + k.skin + '"/>';
    inner += '<path d="M40 58 Q60 32 80 58 Q60 48 40 58 Z" fill="' + k.hair + '"/>';
    inner += '<path d="M42 50 Q60 34 78 50" stroke="' + k.hair + '" stroke-width="4" fill="none" opacity=".9"/>';
    // 眼睛
    var eye = opts.rage ? '#c0392b' : '#2a2520';
    inner += '<circle cx="52" cy="64" r="2.1" fill="' + eye + '"/><circle cx="68" cy="64" r="2.1" fill="' + eye + '"/>';
    if (opts.rage) inner += '<circle cx="52" cy="64" r="5" fill="rgba(179,53,44,.35)"/><circle cx="68" cy="64" r="5" fill="rgba(179,53,44,.35)"/>';
    // 胡须（年长者）
    if (opts.beard) inner += '<path d="M48 76 Q60 88 72 76" stroke="#b9b2a6" stroke-width="2" fill="none" opacity=".8"/>';
    inner += scarfSvg(k.scarf);
    inner += hatSvg(k.hat, k);
    if (k.glasses) inner += glassesSvg();
    if (k.tag) {
      inner += '<rect x="40" y="112" width="17" height="9" rx="1.5" fill="#d9d2c2"/>' +
        '<text x="48.5" y="119" font-size="5" text-anchor="middle" fill="#3a2a24" font-family="monospace">0' + (opts.tagNum || '7') + '</text>';
    }
    if (k.item !== 'none') inner += itemSvg(k.item);
    return '<svg class="char-svg" viewBox="0 0 120 190" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<g transform="translate(60 172) scale(' + sc + ') translate(-60 -172)">' + inner + '</g></svg>';
  }

  function portrait(kit, opts) {
    var k = K(kit);
    opts = opts || {};
    var inner = '';
    inner += '<defs><radialGradient id="pg' + (opts.uid || 'x') + '" cx="50%" cy="38%" r="65%">' +
      '<stop offset="0%" stop-color="' + (k.accent || '#8a6a45') + '" stop-opacity=".38"/>' +
      '<stop offset="100%" stop-color="#0b1218" stop-opacity="0"/></radialGradient></defs>';
    inner += '<rect width="120" height="120" fill="#0d151d"/>';
    inner += '<rect width="120" height="120" fill="url(#pg' + (opts.uid || 'x') + ')"/>';
    inner += '<path d="M16 120 Q24 86 60 84 Q96 86 104 120 Z" fill="' + k.coat + '"/>';
    inner += '<path d="M40 92 Q60 108 80 92 L82 100 Q60 114 38 100 Z" fill="' + (k.scarf === 'red' ? '#a83f35' : (k.scarf === 'brown' ? '#7d5a42' : (k.scarf === 'blue' ? '#486b82' : '#4e565c'))) + '"/>';
    inner += '<circle cx="60" cy="54" r="30" fill="' + k.skin + '"/>';
    inner += '<path d="M30 50 Q60 14 90 50 Q60 34 30 50 Z" fill="' + k.hair + '"/>';
    inner += '<circle cx="49" cy="57" r="2.6" fill="#2a2520"/><circle cx="71" cy="57" r="2.6" fill="#2a2520"/>';
    inner += '<path d="M54 68 Q60 73 66 68" stroke="#8a5a4a" stroke-width="2" fill="none" opacity=".7"/>';
    inner += hatSvg(k.hat, k).replace(/y="5[0-9]"/g, 'y="48"');
    if (k.glasses) inner += '<g stroke="#c9d4d8" stroke-width="1.8" fill="rgba(160,210,230,.12)"><circle cx="49" cy="57" r="9"/><circle cx="71" cy="57" r="9"/><path d="M58 57 L62 57" fill="none"/></g>';
    if (k.tag) inner += '<rect x="44" y="104" width="32" height="10" rx="2" fill="#d9d2c2"/><text x="60" y="112" font-size="6" text-anchor="middle" fill="#3a2a24" font-family="monospace">No.0' + (opts.tagNum || '7') + '</text>';
    return '<svg class="portrait-svg" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + inner + '</svg>';
  }

  /* ---------------- Canvas 元件（战斗 / 森林） ---------------- */
  function drawActor(ctx, o) {
    var k = K(o.kit);
    var s = (o.scale == null ? 1 : o.scale) * (k.scale == null ? 1 : k.scale);
    var x = o.x, y = o.y, facing = o.facing || 1, walk = o.walk || 0;
    var rage = !!o.rage;
    ctx.save();
    ctx.translate(x, y);
    // 影
    ctx.fillStyle = 'rgba(0,0,0,.38)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 15 * s, 5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // 暖光（提灯）
    if (o.lantern) {
      var g = ctx.createRadialGradient(0, -22 * s, 2, 0, -22 * s, 95 * s);
      g.addColorStop(0, 'rgba(240,163,94,.20)');
      g.addColorStop(1, 'rgba(240,163,94,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, -22 * s, 95 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.scale(s * facing, s);
    // 腿
    var sw = Math.sin(walk * 10) * 4;
    ctx.strokeStyle = '#1d242a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-5, -18); ctx.lineTo(-6 + sw, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(5, -18); ctx.lineTo(6 - sw, 0); ctx.stroke();
    // 大衣
    var grad = ctx.createLinearGradient(0, -52, 0, -12);
    grad.addColorStop(0, k.coat);
    grad.addColorStop(1, k.coat2);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-11, -48);
    ctx.quadraticCurveTo(0, -53, 11, -48);
    ctx.lineTo(14, -16);
    ctx.quadraticCurveTo(0, -11, -14, -16);
    ctx.closePath();
    ctx.fill();
    // 手臂
    ctx.strokeStyle = k.coat;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-10, -44); ctx.lineTo(-14 + (o.charging ? 2 : 0), -26); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, -44); ctx.lineTo(14, -26); ctx.stroke();
    // 头
    ctx.fillStyle = k.skin;
    ctx.beginPath(); ctx.arc(0, -58, 10, 0, Math.PI * 2); ctx.fill();
    // 头发
    ctx.fillStyle = k.hair;
    ctx.beginPath();
    ctx.arc(0, -60, 10, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fill();
    // 帽
    if (k.hat === 'fur' || k.hat === 'beanie') {
      ctx.fillStyle = k.hat === 'fur' ? '#6a5a48' : k.accent;
      ctx.beginPath(); ctx.ellipse(0, -66, 10, 5, 0, Math.PI, Math.PI * 2); ctx.fill();
    }
    // 眼
    ctx.fillStyle = rage ? '#e04a3a' : '#241f1b';
    ctx.fillRect(-4, -59, 2, 2);
    ctx.fillRect(2, -59, 2, 2);
    if (rage) {
      ctx.fillStyle = 'rgba(179,53,44,.30)';
      ctx.beginPath(); ctx.arc(-3, -58, 4, 0, Math.PI * 2); ctx.arc(3, -58, 4, 0, Math.PI * 2); ctx.fill();
    }
    // 围巾
    if (k.scarf !== 'none') {
      ctx.strokeStyle = { red: '#a83f35', brown: '#7d5a42', blue: '#486b82', gray: '#6d757a' }[k.scarf] || '#6d757a';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-9, -48); ctx.quadraticCurveTo(0, -43, 9, -48); ctx.stroke();
    }
    // 配件
    if (k.item === 'rifle') {
      ctx.strokeStyle = '#6b5a44'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(8, -38); ctx.lineTo(24, -46); ctx.stroke();
    } else if (k.item === 'medkit') {
      ctx.fillStyle = '#cfd6d8'; ctx.fillRect(-19, -32, 8, 7);
    } else if (k.item === 'ledger') {
      ctx.fillStyle = '#4a4033'; ctx.fillRect(12, -34, 7, 9);
    } else if (k.item === 'lantern') {
      ctx.strokeStyle = '#8a7a5c'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(13, -34); ctx.lineTo(15, -26); ctx.stroke();
      ctx.fillStyle = 'rgba(240,163,94,.9)';
      ctx.beginPath(); ctx.arc(15, -23, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    // 编号牌
    if (k.tag) {
      ctx.fillStyle = '#d9d2c2';
      ctx.fillRect(-7, -40, 14, 6);
      ctx.fillStyle = '#3a2a24';
      ctx.font = '5px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('No.07', 0, -35.5);
    }
    ctx.restore();
  }

  /* ---------------- 图标 ---------------- */
  var ICONS = {
    coin: '<circle cx="12" cy="12" r="8.5" fill="none" stroke="#e8c185" stroke-width="1.6"/><circle cx="12" cy="12" r="5" fill="none" stroke="#e8c185" stroke-width="1.2" opacity=".7"/><path d="M12 8.5 L12 15.5 M10 10.5 L14 10.5" stroke="#e8c185" stroke-width="1.1"/>',
    energy: '<path d="M13 3 L6 13 L11 13 L10 21 L18 10 L13 10 Z" fill="none" stroke="#9fd6e8" stroke-width="1.6" stroke-linejoin="round"/>',
    rare: '<path d="M12 3 L20 8 L20 16 L12 21 L4 16 L4 8 Z" fill="none" stroke="#7ce0c8" stroke-width="1.6"/><path d="M12 8 L12 16 M8 10 L16 14" stroke="#7ce0c8" stroke-width="1" opacity=".6"/>',
    fuel: '<path d="M12 3 C15 8 18 10 18 14 A6 6 0 0 1 6 14 C6 11 9 9 10 5 C11 8 12 9 12 3 Z" fill="none" stroke="#f0a35e" stroke-width="1.6" stroke-linejoin="round"/>',
    meat: '<path d="M6 16 C3 13 4 8 8 6 C12 4 17 6 18 10 C19 14 15 17 12 17 C10 17 8 17 6 16 Z" fill="none" stroke="#d9a6a0" stroke-width="1.5"/><path d="M7 17 L4 20" stroke="#d9a6a0" stroke-width="2.4"/>',
    paper: '<rect x="5" y="4" width="14" height="17" rx="1.5" fill="none" stroke="#cfc9bc" stroke-width="1.4"/><path d="M8 8 L16 8 M8 12 L16 12 M8 16 L13 16" stroke="#cfc9bc" stroke-width="1"/>',
    medicine: '<path d="M9 3 L15 3 L15 8 L17 10 L17 20 L7 20 L7 10 L9 8 Z" fill="none" stroke="#8fd6a8" stroke-width="1.5"/><path d="M9 13 L15 13" stroke="#8fd6a8" stroke-width="1.2"/>',
    beta: '<circle cx="12" cy="12" r="8.5" fill="none" stroke="#e8c185" stroke-width="1.4"/><text x="12" y="16" font-size="10" text-anchor="middle" fill="#e8c185" font-family="serif">β</text>',
    fire: '<path d="M12 3 C15 8 18 10 18 14 A6 6 0 0 1 6 14 C6 11 9 9 10 5 C11 8 12 9 12 3 Z" fill="none" stroke="#f0a35e" stroke-width="1.6"/>',
    cold: '<path d="M12 3 L12 21 M4 7 L20 17 M20 7 L4 17" stroke="#9fd6e8" stroke-width="1.3"/>',
    lock: '<rect x="5" y="10" width="14" height="10" rx="2" fill="none" stroke="#8b98a6" stroke-width="1.6"/><path d="M8 10 L8 7 A4 4 0 0 1 16 7 L16 10" fill="none" stroke="#8b98a6" stroke-width="1.6"/>'
  };
  function icon(name, size) {
    var s = size || 24;
    return '<svg class="dy-ico" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + (ICONS[name] || ICONS.coin) + '</svg>';
  }

  DY.Sprites = {
    kits: { player: PLAYER_KIT },
    playerKit: PLAYER_KIT,
    actorSvg: actorSvg,
    playerSvg: function (opts) { return actorSvg(PLAYER_KIT, opts); },
    guestSvg: function (kit, opts) { return actorSvg(kit, opts); },
    portrait: portrait,
    drawActor: drawActor,
    icon: icon,
    normalizeKit: K
  };
})();
