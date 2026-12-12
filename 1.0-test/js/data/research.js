/* =========================================================
   冬夜 · 造神计划 — 研究树（β25 解锁；MVP 只读占位，数据完整）
   ========================================================= */
(function () {
  'use strict';
  window.DY = window.DY || {};
  DY.Data = DY.Data || {};

  var nodes = [
    {
      id: 'purify_meat', name: '净化肉', branch: '寒毒', tier: 1,
      desc: '用火炉余温把寒毒从肉里逼出来。净化后的肉可以安全售卖。',
      cost: { rare: 2, energy: 20 }, req: { beta: 25 },
      effect: '解锁「净化」：把 1 块毒肉变安全，耗时一阶段。',
      flag: 'research_purify'
    },
    {
      id: 'detect_up', name: '检测精度 II', branch: '寒毒', tier: 1,
      desc: '不用试纸也能看出肉里的青纹。检测费用减半。',
      cost: { coin: 160, energy: 15 }, req: { beta: 25 },
      effect: '检测消耗 -50%，检测结果附带来源标记。',
      flag: 'research_detect'
    },
    {
      id: 'serum', name: '抗寒毒血清', branch: '寒毒', tier: 2,
      desc: '白露的方子加上寒尸组织。能把人从寒毒里拉回来。',
      cost: { rare: 5, energy: 60, medicine: 2 }, req: { beta: 40, flag: 'met_bailu' },
      effect: '暴起客人可被治愈，不留下红眼；真实结局前置。',
      flag: 'serum_done'
    },
    {
      id: 'furnace_boost', name: '火炉增效', branch: '火炉', tier: 1,
      desc: '重新砌炉膛，让同一把柴烧出更高的 β 与温度。',
      cost: { rare: 3, energy: 30 }, req: { beta: 30 },
      effect: '火炉 β 转化 +15%，战斗火炉技能范围 +20%。',
      flag: 'research_furnace'
    },
    {
      id: 'jammer', name: '火炉干扰器', branch: '火炉', tier: 2,
      desc: '季衡的密钥。让系统看不见这座炉子，也看不见你。',
      cost: { rare: 4, energy: 50 }, req: { beta: 45, flag: 'met_jiheng' },
      effect: '夜袭时系统增援失效；真实结局前置。',
      flag: 'jammer_done'
    },
    {
      id: 'log_decode', name: '日志解密', branch: '真相', tier: 2,
      desc: '把系统日志里的乱码还原成一句句人话。',
      cost: { rare: 3, energy: 40 }, req: { beta: 40, truth: 2 },
      effect: '解锁日志页的「删除线文本」；真相旗标 +1。',
      flag: 'logs_decoded'
    }
  ];

  DY.Data.research = {
    nodes: nodes,
    byId: nodes.reduce(function (m, n) { m[n.id] = n; return m; }, {}),
    branches: ['寒毒', '火炉', '真相'],
    /* MVP：实验室未开放，仅渲染锁定态 */
    mvpLocked: true
  };
})();
