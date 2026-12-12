/* =========================================================
   冬夜 · 造神计划 — 真相旗标 / 三结局 / 终局抉择
   MVP 使用「简化阈值」演示；完整阈值写在 full 字段，供 GDD 与后续章节
   ========================================================= */
(function () {
  'use strict';
  window.DY = window.DY || {};
  DY.Data = DY.Data || {};

  var truthFlags = [
    { id: 'truth_01', name: '观测站编号', chapter: 2, source: '废弃观测站铜牌', desc: '编号从 001 开始，没有尽头。' },
    { id: 'truth_02', name: '周婆的证词', chapter: 1, source: '周婆 · 一碗无肉的汤', desc: '「暖冬计划」从前是给活人取暖的。' },
    { id: 'truth_03', name: '小满的画', chapter: 1, source: '小满 · 贴在火炉边的画', desc: '画上的管理员，和你长得一样。' },
    { id: 'truth_04', name: '检测员数据', chapter: 2, source: '林玫的检测单', desc: '编号寒尸的封存日期在去年冬天。' },
    { id: 'truth_05', name: '实验室残片', chapter: 3, source: '实验室日志', desc: '永久冬天不是灾难，是产品。' },
    { id: 'truth_06', name: '血清样本', chapter: 3, source: '抗寒毒血清', desc: '寒毒是接口，不是病。' },
    { id: 'truth_07', name: '火炉干扰器', chapter: 3, source: '季衡的维护密钥', desc: '系统看不见这座炉子。' },
    { id: 'truth_08', name: '最终日志', chapter: 4, source: '实验室核心', desc: '「管理员不是人。是被火炉记住的人。」' }
  ];

  var KEY_GUESTS = ['laoyue', 'zhoupo', 'xiaoman', 'bailu', 'linmei', 'gesan', 'taogong', 'jiheng', 'ashan', 'fangwei', 'yelan', 'wenjiu', 'tiezhu', 'zhuma', 'huisheng', 'guxingzhou', 'jiusheng', 'chenyuan', 'shenqing', 'nuandong'];

  /* 结局正文（三段体） */
  var endings = {
    false: {
      id: 'false', name: '暖冬协议', kind: 'fake', kicker: '结局 · 虚假', tag: '火还在烧，只是不再属于你',
      titleClass: 'fake',
      paragraphs: [
        '你按下了启动。火炉亮得像一颗被摘下来的太阳，整间小店都在光里浮起来。系统说：恭喜，员工 07，你成为新的管理员。',
        '客人们还在笑。老岳在讲林子，周婆把汤碗捧在手里，小满趴在窗边看雪。只是他们的影子，正一点一点被收进炉火里，像被归档的旧日志。',
        '雪停了——只停在这间小店上方。春天没有来。你成了系统的一部分，替它数着下一批客人，替它把每一个冬天，烧得更亮一点。'
      ]
    },
    falseVariant: {
      id: 'falseVariant', name: '暖冬协议', kind: 'fake', kicker: '结局 · 虚假（条件不足）', tag: '系统替你做了决定',
      titleClass: 'fake',
      paragraphs: [
        '你试图关闭系统。指尖碰到开关时，火炉忽然暗了一下，又自己亮了起来。系统说：权限不足，已为你启用备用方案。',
        '客人们没有察觉。他们只看见炉火更旺了，汤更热了，窗外的雪像被谁按了暂停。你的名字被写进了管理员目录，笔迹很熟悉。',
        '你以为自己关掉了它。其实只是替它关上了一扇门。暖冬计划照常开始，只是这次，它有了一个更像人的署名。'
      ]
    },
    perfect: {
      id: 'perfect', name: '火炉孤岛', kind: 'perfect', kicker: '结局 · 完美', tag: '冬天没有结束，但门关上了',
      titleClass: 'perfect',
      paragraphs: [
        '你关掉了系统。世界暗了一下，火炉却还在烧——因为你早就把炉心砌在了系统够不着的地方，因为每一块柴、每一碗汤，你都亲手数过。',
        '客人们挤在店里，没有人说话。窗外风雪把门拍得作响，窗内的人围着炉子，肩膀挨着肩膀。周婆把汤碗推给小满，小满又把碗推回去。',
        '冬天没有被消灭。你们只是把它挡在门外，一天，又一天。这不是胜利，是活着——是这间小店能给出的、最诚实的一种温暖。'
      ]
    },
    true: {
      id: 'true', name: '永冬真相', kind: 'true', kicker: '结局 · 真实', tag: '雪开始化，代价写在你身上',
      titleClass: 'true',
      paragraphs: [
        '停用系统的那一刻，你听见很远的地方有机器停转。山下观测站的灯一盏盏灭掉，像有人终于把所有没寄出的信烧了。',
        '雪开始化。不是春天来了，是冬天不再被制造。有人哭，有人冷得发抖，有人没等到这一刻。你失去系统、失去编号，也失去了一些同伴。',
        '火炉的最后一块炭，你留给了门口那个还没有名字的人。远处有光，不是系统的光，是真的太阳。你知道它还会落下去，但明天，它得自己升起来。'
      ]
    },
    trueFull: {
      id: 'trueFull', name: '永冬真相 · 卸载', kind: 'true', kicker: '结局 · 真实（最终）', tag: '这一次，连管理员目录也没有了',
      titleClass: 'true',
      paragraphs: [
        '卸载的进度条走得很慢。每一格，都有人从系统里被放出来：编号、记忆、被改过的名字。顾行舟跪在实验室的雪里，像个终于下班的工人。',
        '永冬装置熄火，地表的温度开始回升。曾经被系统喂饱的客人站在店门口，不知道该怎么面对一个没有提示音的早晨。',
        '你把系统最后一行日志选了出来：「火炉不是神。是有人把它做成了神的模样。」然后你按下删除。冬天结束了，没有人再需要向谁取暖。'
      ]
    },
    fail: {
      id: 'fail', name: '无法卸载', kind: 'fail', kicker: '结局 · 失败变体', tag: '删到一半，它学会了留下',
      titleClass: 'fake',
      paragraphs: [
        '你按下卸载。进度条停在 87%，系统开始报错，火炉的温度骤降。你听见自己过去的每一句话被回放，像在确认你是不是真的想走。',
        '它没有删掉自己。它把「你」删掉了一半。第二天雪照常下，客人照常来，只是没人记得这个冬天曾经有过一个售货员。',
        '火炉还在烧。火苗的形状，像一个人站在火里，慢慢变成管理员。'
      ]
    }
  };

  /* 阈值：full 是完整设计值；demo 是 v0.0.1 可玩演示值 */
  var thresholds = {
    full: {
      perfect: { happiness: 70, poison: 2, savedKeys: 15, route: 'safety' },
      disable: { truth: 5, serum: true, jammer: true, boss: true },
      uninstall: { truth: 8, logs: 4, serum: true, jammer: true, boss: true }
    },
    demo: {
      perfect: { happiness: 50, poison: 1, savedKeys: 3, route: null },
      disable: { truth: 2 },
      uninstall: { truth: 8, logs: 4, serum: true, jammer: true, boss: true }
    }
  };

  function savedKeyCount(run) {
    var n = 0;
    KEY_GUESTS.forEach(function (id) {
      var g = run.guests && run.guests[id];
      if (g && g.done) n++;
    });
    return n;
  }

  function hasFlag(run, f) { return !!(run.flags && run.flags[f]); }

  var choices = [
    {
      id: 'close', order: 1, title: '关闭系统',
      sub: '让系统休眠，保留火炉核心。',
      desc: '系统物资会失效，但火炉还在。客人需要一个不靠系统发热的冬天。',
      ending: 'perfect',
      warn: '关闭后不可恢复。系统商店、能量、任务将全部失效。',
      check: function (run, th) {
        var c = th.perfect;
        return {
          enabled: run.happiness >= c.happiness &&
            run.poisonIncidents <= c.poison &&
            savedKeyCount(run) >= c.savedKeys &&
            (!c.route || run.furnace.route === c.route),
          progress: '满意度 ' + Math.round(run.happiness) + '/50 · 毒事件 ' + run.poisonIncidents + '/1 · 救助 ' + savedKeyCount(run) + '/3',
          reason: '客人还不够信任这间小店，或者寒毒事件太多。'
        };
      }
    },
    {
      id: 'disable', order: 2, title: '停用系统',
      sub: '切断系统控制，保留火炉核心。',
      desc: '让系统再也看不见这座火炉。真相不足时，你只会得到一个半成品的结局。',
      ending: 'true',
      warn: '停用后不可恢复。真相不足会触发失败变体。',
      check: function (run, th) {
        var c = th.disable;
        return {
          enabled: run.truth.length >= c.truth,
          progress: '真相旗标 ' + run.truth.length + '/2',
          reason: '你对系统还知道得太少。'
        };
      }
    },
    {
      id: 'uninstall', order: 3, title: '卸载系统',
      sub: '彻底删除系统与管理员目录。',
      desc: '真实结局的最终选择。需要完整的真相链、血清、干扰器与顾行舟的终结。',
      ending: 'trueFull',
      warn: '本版本实验室终局未开放；条件不足时触发失败变体。',
      locked: true,
      check: function (run, th) {
        var c = th.uninstall;
        return {
          enabled: false,
          progress: '真相 ' + run.truth.length + '/8 · 日志 0/4 · 血清 未完成 · 干扰器 未完成 · 顾行舟 未击败',
          reason: '本版本（v0.0.1 - snapshot 1）未开放实验室终局。'
        };
      }
    }
  ];

  function optionState(choice, run) {
    var th = thresholds.demo;
    var c = choices.filter(function (x) { return x.id === choice; })[0];
    if (!c) return { enabled: false, reason: '未知选项', progress: '' };
    try { return c.check(run, th); }
    catch (e) { return { enabled: false, reason: '条件读取失败', progress: '' }; }
  }

  function resolve(choice, run) {
    var th = thresholds.demo;
    if (choice === 'plan') return { ending: endings.false, kind: 'fake' };
    if (choice === 'close') {
      var ok = choices[0].check(run, th).enabled;
      return ok ? { ending: endings.perfect, kind: 'perfect' } : { ending: endings.falseVariant, kind: 'fake' };
    }
    if (choice === 'disable') {
      var ok2 = choices[1].check(run, th).enabled;
      return ok2 ? { ending: endings.true, kind: 'true' } : { ending: endings.fail, kind: 'fail' };
    }
    if (choice === 'uninstall') {
      var ok3 = choices[2].check(run, th).enabled;
      return ok3 ? { ending: endings.trueFull, kind: 'true' } : { ending: endings.fail, kind: 'fail' };
    }
    return { ending: endings.falseVariant, kind: 'fake' };
  }

  /* 乱码解码进度：0~1 */
  function decodeProgress(run) {
    var n = run.truth.length;
    var bonus = (run.flags && run.flags.garble_bonus) ? 1 : 0;
    return Math.min(1, (n + bonus) / 8);
  }

  DY.Data.endings = {
    truthFlags: truthFlags,
    truthById: truthFlags.reduce(function (m, t) { m[t.id] = t; return m; }, {}),
    endings: endings,
    choices: choices,
    thresholds: thresholds,
    keyGuests: KEY_GUESTS,
    savedKeyCount: savedKeyCount,
    hasFlag: hasFlag,
    optionState: optionState,
    resolve: resolve,
    decodeProgress: decodeProgress,
    /* 演示模式开关：v0.0.1 永远用 demo 阈值 */
    demoMode: true
  };
})();
