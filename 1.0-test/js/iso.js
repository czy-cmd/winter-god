/* =========================================================
   冬夜 · 造神计划 — 等距投影
   2:1 菱形地砖；坐标原点在房间包围盒左上角
   ========================================================= */
(function () {
  'use strict';
  window.DY = window.DY || {};

  var TW = 112, TH = 56;

  function project(gx, gy) {
    return { x: (gx - gy) * (TW / 2), y: (gx + gy) * (TH / 2) };
  }

  function roomPoint(gx, gy, cols, rows) {
    var left = (cols || 6) * (TW / 2);
    var p = project(gx, gy);
    return { x: left + p.x, y: p.y };
  }

  function center(gx, gy, cols, rows) {
    return roomPoint((gx || 0) + 0.5, (gy || 0) + 0.5, cols, rows);
  }

  function bbox(gx, gy, w, h, cols, rows) {
    w = w || 1; h = h || 1;
    var a = roomPoint(gx, gy, cols, rows);
    var b = roomPoint(gx + w, gy, cols, rows);
    var c = roomPoint(gx + w, gy + h, cols, rows);
    var d = roomPoint(gx, gy + h, cols, rows);
    var minX = Math.min(a.x, b.x, c.x, d.x);
    var maxX = Math.max(a.x, b.x, c.x, d.x);
    var minY = Math.min(a.y, b.y, c.y, d.y);
    var maxY = Math.max(a.y, b.y, c.y, d.y);
    return {
      x: minX, y: minY, w: maxX - minX, h: maxY - minY,
      cx: (minX + maxX) / 2, cy: (minY + maxY) / 2
    };
  }

  function roomSize(cols, rows) {
    cols = cols || 6; rows = rows || 6;
    return { w: (cols + rows) * (TW / 2), h: (cols + rows) * (TH / 2), tw: TW, th: TH, cols: cols, rows: rows };
  }

  function depth(gx, gy, w, h) {
    return (gx || 0) + (gy || 0) + (w || 1) + (h || 1);
  }

  /* 适配屏幕：整间店完整可见 */
  function fitScale(vw, vh) {
    var s = Math.min((vw - 24) / 660, (vh - 170) / 600);
    return Math.max(0.42, Math.min(1.08, s));
  }

  window.DY.Iso = {
    TW: TW, TH: TH,
    project: project,
    roomPoint: roomPoint,
    center: center,
    bbox: bbox,
    roomSize: roomSize,
    depth: depth,
    fitScale: fitScale
  };
})();
