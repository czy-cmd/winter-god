/* =========================================================
   冬夜 · 造神计划 — 客人配置（20 位关键客人 + 通用模板）
   数据驱动：外观只换配色/配件/体型，复用 2~3 套基础套件
   ========================================================= */
(function () {
  'use strict';
  window.DY = window.DY || {};
  DY.Data = DY.Data || {};

  /* 套件调色板：同一套大衣/围巾/头饰，靠参数区分 20 个人 */
  var K = function (o) {
    return {
      body: o.body || '#38424a',
      coat: o.coat || '#2b343c',
      coat2: o.coat2 || '#1d242a',
      trim: o.trim || '#8a7a5c',
      skin: o.skin || '#d8b49a',
      skin2: o.skin2 || '#b98f74',
      hair: o.hair || '#4a4641',
      accent: o.accent || '#8a6a45',
      hat: o.hat || 'none',          // none | fur | beanie | cap | hood | shawl | earmuff
      scarf: o.scarf || 'none',      // none | red | brown | blue | gray
      glasses: !!o.glasses,
      item: o.item || 'none',        // none | rifle | basket | medkit | ledger | watch | mask | lantern | paper
      scale: o.scale == null ? 1 : o.scale,
      tag: !!o.tag                     // 寒尸编号牌
    };
  };

  /* ------------------- 20 位关键客人 ------------------- */
  var roster = [
    {
      id: 'laoyue', name: '老岳', title: '猎户', chapter: 1, betaMin: 5,
      type: '教学 / 狩猎资源', output: '森林路线、肉类、猎枪改造',
      truthFlag: null, key: true,
      kit: K({ coat: '#3c4a3e', coat2: '#26302a', trim: '#8a6a45', hair: '#5d574d', skin: '#cfa987', hat: 'fur', scarf: 'brown', item: 'rifle', accent: '#9a7444', scale: 1.06 }),
      order: { dish: 'grill', meat: true, price: 28, poisonSensitive: 0.8 },
      quest: { id: 'q_hunt', text: '去森林带回两块肉。别空手回来。', reward: { coin: 60, beta: 2 }, flag: 'met_laoyue' },
      lines: {
        greet: ['外面雪到腰了。你这炉子，还能烧多久？', '我闻见肉味了。先别急着卖，先看看肉里有没有东西。'],
        order: ['来一份烤肉。肥一点。', '我不挑，别是毒肉就行。'],
        satisfied: ['行，这火有点人味。明天我带你去林子里看看。', '手艺不错。雪夜里能吃口热的，比什么都强。'],
        angry: ['你他娘的给我吃这个？', '寒毒进肚，比冻死还难受。'],
        truth: ['我打了三十年猎。最近林子里的东西，死了还在动。', '那些寒尸身上有编号。不是野的。']
      }
    },
    {
      id: 'zhoupo', name: '周婆', title: '老妇人', chapter: 1, betaMin: 8,
      type: '情感 / 道德抉择 / 真相', output: 'truth_02、净化肉线索',
      truthFlag: 'truth_02', key: true,
      kit: K({ coat: '#4a3f46', coat2: '#322a30', trim: '#7d6b5d', hair: '#c9c2b8', skin: '#d6b9a3', hat: 'shawl', scarf: 'gray', item: 'basket', accent: '#806a58', scale: 0.88 }),
      order: { dish: 'soup', meat: false, price: 15, poisonSensitive: 1.2 },
      quest: { id: 'q_zhoupo', text: '她只想喝一碗没有肉的热汤。', reward: { coin: 40, beta: 1 }, flag: 'met_zhoupo' },
      lines: {
        greet: ['孩子，你这屋子比我那间还冷。', '我不吃肉。你别劝。'],
        order: ['一碗热汤就行。别放肉，什么肉都别放。'],
        satisfied: ['暖了。我很多年没喝过这么干净的热汤。', '你这火炉，是系统给你接上的吧？它当年也这么跟我说话。'],
        angry: ['……你闻闻这碗里是什么味道。'],
        truth: ['它从前叫「暖冬计划」。给活人取暖，也给死人编号。', '火炉不是神。是有人把它做成了神的模样。']
      }
    },
    {
      id: 'gesan', name: '葛三', title: '旅商', chapter: 1, betaMin: 10,
      type: '交易 / 稀有物质', output: '稀有物质买卖、森林装备维护',
      truthFlag: null,
      kit: K({ coat: '#4a4033', coat2: '#2e2820', trim: '#a8875a', hair: '#3d352c', skin: '#c9a07e', hat: 'beanie', scarf: 'red', item: 'watch', accent: '#b08a52', scale: 0.98 }),
      order: { dish: 'stew', meat: true, price: 45, poisonSensitive: 0.5 },
      quest: { id: 'q_gesan', text: '在他这里花 50 雪币，换一次森林装备维护。', reward: { rare: 1 }, flag: 'met_gesan' },
      lines: {
        greet: ['走货的，路过。你这儿有热汤，我就有故事。', '稀有物质？我收。别问我从哪来的。'],
        order: ['炖肉，多放盐。'],
        satisfied: ['生意成了。下次我给你带点林子里的东西。'],
        angry: ['你这店，迟早得让雪埋了。'],
        truth: ['观测站的铜牌我见过。编号从 001 开始，没有尽头。']
      }
    },
    {
      id: 'bailu', name: '白露', title: '冻伤医生', chapter: 1, betaMin: 12,
      type: '医疗 / 药剂前置', output: '抗寒毒血清线索、药剂配方',
      truthFlag: null,
      kit: K({ coat: '#cfc8bb', coat2: '#a9a294', trim: '#7c9aa8', hair: '#2f2b28', skin: '#e0c3a8', hat: 'none', scarf: 'blue', glasses: true, item: 'medkit', accent: '#7c9aa8', scale: 0.95 }),
      order: { dish: 'soup', meat: false, price: 15, poisonSensitive: 0.9 },
      quest: { id: 'q_bailu', text: '给她三份检测试纸，换一张手写配方。', reward: { rare: 2, beta: 2 }, flag: 'met_bailu' },
      lines: {
        greet: ['别碰我的手。冻伤会传染——骗你的，是寒毒。', '你这里没有消毒水，只有雪。'],
        order: ['热汤。不要肉。'],
        satisfied: ['手暖了。配方给你，别让人知道是我写的。'],
        angry: ['你在拿客人的命做实验吗？'],
        truth: ['寒毒不是病。是系统在人身上留下的接口。']
      }
    },
    {
      id: 'xiaoman', name: '小满', title: '孩子', chapter: 1, betaMin: 12,
      type: '情感 / 隐藏真相', output: 'truth_03、系统异常提示',
      truthFlag: 'truth_03', key: true,
      kit: K({ coat: '#3d5061', coat2: '#283642', trim: '#c9a05a', hair: '#2e2a28', skin: '#e2c2a6', hat: 'earmuff', scarf: 'red', item: 'paper', accent: '#c9a05a', scale: 0.72 }),
      order: { dish: 'grill', meat: true, price: 28, poisonSensitive: 1.3 },
      quest: { id: 'q_xiaoman', text: '把她的画贴在火炉边。', reward: { beta: 1 }, flag: 'met_xiaoman' },
      lines: {
        greet: ['叔叔，你的火炉会说话。它昨天说「还差一个」。', '妈妈说，雪停之前不要出门。'],
        order: ['我想吃烤肉。不要辣的。'],
        satisfied: ['我把画给你。画上是火炉，还有一个人站在火里。'],
        angry: ['你为什么骗我……'],
        truth: ['画上那个人的脸，和你一样。', '系统说它叫「管理员」。']
      }
    },

    /* ---- 第二章 ---- */
    {
      id: 'linmei', name: '林玫', title: '检测员', chapter: 2, betaMin: 28,
      type: '检测 / 官方真相', output: 'truth_04、检测精度升级',
      truthFlag: 'truth_04',
      kit: K({ coat: '#2f3b45', coat2: '#1f2830', trim: '#9fd6e8', hair: '#1f1c1a', skin: '#d9b79c', hat: 'cap', scarf: 'gray', item: 'ledger', accent: '#9fd6e8', scale: 0.96 }),
      order: { dish: 'stew', meat: true, price: 45, poisonSensitive: 0.6 },
      quest: { id: 'q_linmei', text: '交出 3 块已检测的肉。', reward: { coin: 90, rare: 2 }, flag: 'met_linmei' },
      lines: {
        greet: ['例行检测。把你的肉拿出来。', '我不是来找麻烦的，我是来确认这地方还归谁管。'],
        order: ['炖肉。检测单先给我看。'],
        satisfied: ['数据对不上。你的火炉，β 涨得太快了。'],
        angry: ['你知道你在卖什么吗？'],
        truth: ['编号寒尸来自山下实验室。封存日期：去年冬天。']
      }
    },
    {
      id: 'taogong', name: '陶公', title: '酒馆老板', chapter: 2, betaMin: 30,
      type: '社交 / 声望', output: '客人来源、声望与情报',
      truthFlag: null,
      kit: K({ coat: '#4a3a30', coat2: '#2d231c', trim: '#b08a52', hair: '#8c857b', skin: '#c79d7d', hat: 'none', scarf: 'brown', item: 'watch', accent: '#b08a52', scale: 1.02 }),
      order: { dish: 'stew', meat: true, price: 45, poisonSensitive: 0.7 },
      quest: { id: 'q_taogong', text: '连续三天让他喝到热汤。', reward: { coin: 120, beta: 2 }, flag: 'met_taogong' },
      lines: {
        greet: ['你这小店，比酒馆暖和。', '客人都是冲着你那炉子来的。'],
        order: ['来点热的，能压住酒气。'],
        satisfied: ['我给你带几个人来。别让他们吃毒肉。'],
        angry: ['你这火，烧得心虚。'],
        truth: ['镇上的人开始忘了自己姓什么。系统说那叫「归档」。']
      }
    },
    {
      id: 'jiheng', name: '季衡', title: '系统维护员', chapter: 2, betaMin: 35,
      type: '技术 / 系统权限', output: '火炉干扰器前置、系统日志',
      truthFlag: null,
      kit: K({ coat: '#2a343e', coat2: '#1a222a', trim: '#7fb7d6', hair: '#3b3a38', skin: '#d0ab8d', hat: 'beanie', scarf: 'blue', glasses: true, item: 'ledger', accent: '#7fb7d6', scale: 0.94 }),
      order: { dish: 'soup', meat: false, price: 15, poisonSensitive: 0.8 },
      quest: { id: 'q_jiheng', text: '帮他修好系统终端（3 次交互）。', reward: { energy: 40, rare: 1 }, flag: 'met_jiheng' },
      lines: {
        greet: ['这系统不是给人用的。是给火炉用的。', '别点「暖冬计划」，那是个回收站。'],
        order: ['热汤就好。我吃不了太硬的东西。'],
        satisfied: ['给你一段维护密钥。别问它开哪扇门。'],
        angry: ['你也被它改过记忆？'],
        truth: ['管理员的权限，是用客人的记忆换的。']
      }
    },
    {
      id: 'ashan', name: '阿删', title: '寒尸幸存者', chapter: 2, betaMin: 38,
      type: '幸存者 / 战斗支援', output: '寒尸弱点、守夜人线索',
      truthFlag: null,
      kit: K({ coat: '#3a3a38', coat2: '#242422', trim: '#6f7b78', hair: '#5b564e', skin: '#b7a79a', hat: 'hood', scarf: 'gray', item: 'lantern', accent: '#7c8f8a', scale: 0.92 }),
      order: { dish: 'grill', meat: true, price: 28, poisonSensitive: 1.5 },
      quest: { id: 'q_ashan', text: '在夜袭中救下他一次。', reward: { rare: 2, beta: 2 }, flag: 'met_ashan' },
      lines: {
        greet: ['别点灯。它们跟着光。', '我身上有编号。洗不掉的。'],
        order: ['随便。能咽下去就行。'],
        satisfied: ['它们怕火，不怕刀。记住。'],
        angry: ['你闻起来和他们一样了。'],
        truth: ['实验室在地下。入口在观测站后面。']
      }
    },
    {
      id: 'fangwei', name: '方未', title: '记者', chapter: 2, betaMin: 42,
      type: '情报 / 真相扩散', output: '广播线索、声望风险',
      truthFlag: null,
      kit: K({ coat: '#333b46', coat2: '#222831', trim: '#c9b58c', hair: '#2b2622', skin: '#d3ad8c', hat: 'cap', scarf: 'red', item: 'paper', accent: '#c9b58c', scale: 0.93 }),
      order: { dish: 'soup', meat: false, price: 15, poisonSensitive: 0.6 },
      quest: { id: 'q_fangwei', text: '给她一份寒尸编号的照片（战斗掉落）。', reward: { coin: 80, beta: 3 }, flag: 'met_fangwei' },
      lines: {
        greet: ['一篇报道换一顿热汤，公平吗？', '外面没人知道这里还亮着灯。'],
        order: ['汤。我要保持清醒。'],
        satisfied: ['我会写下来。哪怕没人信。'],
        angry: ['你也被系统收买了？'],
        truth: ['「暖冬计划」的文件里，署名是你。']
      }
    },

    /* ---- 第三章 ---- */
    {
      id: 'yelan', name: '叶蓝', title: '科学家前助手', chapter: 3, betaMin: 52,
      type: '核心真相 / 血清', output: 'truth、血清配方',
      truthFlag: null,
      kit: K({ coat: '#39434b', coat2: '#252d33', trim: '#9fd6e8', hair: '#26221f', skin: '#d8b49a', hat: 'none', scarf: 'blue', glasses: true, item: 'ledger', accent: '#9fd6e8', scale: 0.97 }),
      order: { dish: 'stew', meat: true, price: 45, poisonSensitive: 0.7 },
      quest: { id: 'q_yelan', text: '凑齐 3 份药剂原料。', reward: { rare: 3, beta: 3 }, flag: 'met_yelan' },
      lines: {
        greet: ['顾行舟还活着？', '他管那个装置叫「冬天」，不叫实验。'],
        order: ['炖肉。别放寒毒净化剂，那东西不能吃。'],
        satisfied: ['血清的第一步，是把火炉的温度降下来。'],
        angry: ['你和他们一样，只想让冬天继续。'],
        truth: ['永久冬天不是灾难。是产品。']
      }
    },
    {
      id: 'wenjiu', name: '闻九', title: '药剂师', chapter: 3, betaMin: 55,
      type: '研发 / 药剂', output: '反寒毒血清、净化肉',
      truthFlag: null,
      kit: K({ coat: '#3f3a46', coat2: '#292530', trim: '#c9a6ea', hair: '#6a5d52', skin: '#d1ac8e', hat: 'hood', scarf: 'gray', item: 'medkit', accent: '#c9a6ea', scale: 0.95 }),
      order: { dish: 'stew', meat: true, price: 45, poisonSensitive: 0.8 },
      quest: { id: 'q_wenjiu', text: '带来一份寒尸组织样本。', reward: { rare: 4 }, flag: 'met_wenjiu' },
      lines: {
        greet: ['药不是用来治病的，是用来买时间的。', '你的炉子，比我的药有用。'],
        order: ['来一份热的。我不问肉从哪来。'],
        satisfied: ['血清有眉目了。火炉干扰器也能做。'],
        angry: ['你毒死过人。我记得。'],
        truth: ['系统的核心不在火炉里，在人的记忆里。']
      }
    },
    {
      id: 'tiezhu', name: '铁柱', title: '矿工', chapter: 3, betaMin: 58,
      type: '资源 / 据点', output: '稀有物质、火炉核心碎片',
      truthFlag: null,
      kit: K({ coat: '#4a423a', coat2: '#2f2a24', trim: '#8a7a5c', hair: '#3a332b', skin: '#c29873', hat: 'fur', scarf: 'brown', item: 'none', accent: '#8a7a5c', scale: 1.1 }),
      order: { dish: 'grill', meat: true, price: 28, poisonSensitive: 0.5 },
      quest: { id: 'q_tiezhu', text: '在矿道里带回 5 份稀有物质。', reward: { rare: 5, coin: 100 }, flag: 'met_tiezhu' },
      lines: {
        greet: ['底下有东西在烧。不是煤。', '你这炉子，底下接的是一条矿脉。'],
        order: ['烤肉，大块。'],
        satisfied: ['给你一块炉心碎片。别让它凉。'],
        angry: ['你这火，是偷来的。'],
        truth: ['实验室的地基，是拿矿工的骨头夯的。']
      }
    },
    {
      id: 'zhuma', name: '烛母', title: '信徒', chapter: 3, betaMin: 62,
      type: '信仰 / 结局倾向', output: '暖冬计划信任度、终局选项',
      truthFlag: null,
      kit: K({ coat: '#3c3040', coat2: '#271f2b', trim: '#e8c185', hair: '#b9b2a8', skin: '#d9bca4', hat: 'hood', scarf: 'red', item: 'lantern', accent: '#e8c185', scale: 0.9 }),
      order: { dish: 'soup', meat: false, price: 15, poisonSensitive: 0.9 },
      quest: { id: 'q_zhuma', text: '连续三夜让火炉不灭。', reward: { beta: 4, coin: 60 }, flag: 'met_zhuma' },
      lines: {
        greet: ['火炉是神。你只是它的手。', '别怕。暖冬会来接我们。'],
        order: ['一碗汤，敬火。'],
        satisfied: ['你听见了吗？它在叫你的编号。'],
        angry: ['你背叛了火。'],
        truth: ['暖冬计划不是收割。是提纯。']
      }
    },
    {
      id: 'huisheng', name: '回声', title: '系统异常体', chapter: 3, betaMin: 65,
      type: '异常 / 乱码解码', output: '乱码解码、hidden 选项',
      truthFlag: null,
      kit: K({ coat: '#1e2a33', coat2: '#121a21', trim: '#7ce0c8', hair: '#9fd6e8', skin: '#b9c7c9', hat: 'hood', scarf: 'none', glasses: true, item: 'mask', accent: '#7ce0c8', scale: 1.0, tag: true }),
      order: { dish: 'soup', meat: false, price: 15, poisonSensitive: 2 },
      quest: { id: 'q_huisheng', text: '让它说完一句话（3 次对话）。', reward: { rare: 3, beta: 3 }, flag: 'met_huisheng' },
      lines: {
        greet: ['￥！#￥！@#……你能听见吗。', '我不是客人。我是没被删干净的日志。'],
        order: ['不、不需要食物。请让我坐一会儿。'],
        satisfied: ['谢谢。我把口令给你。别再让它改你。'],
        angry: ['你又把我改回去了。'],
        truth: ['管理员不是人。是被火炉记住的人。']
      }
    },

    /* ---- 终章 ---- */
    {
      id: 'guxingzhou', name: '顾行舟', title: '科学家', chapter: 4, betaMin: 80,
      type: 'Boss / 终局', output: '最终战、永冬装置真相',
      truthFlag: null, boss: true,
      kit: K({ coat: '#20262e', coat2: '#14181d', trim: '#b3352c', hair: '#d8d4cc', skin: '#c9a98d', hat: 'none', scarf: 'gray', glasses: true, item: 'mask', accent: '#b3352c', scale: 1.08 }),
      order: { dish: 'stew', meat: true, price: 45, poisonSensitive: 0 },
      quest: { id: 'q_guxingzhou', text: '在实验室击败他。', reward: {}, flag: 'met_guxingzhou' },
      lines: {
        greet: ['你终于把火烧到这里了。', '我只是想让人活过冬天。'],
        order: ['……给我一碗汤。最后一次。'],
        satisfied: ['冬天不是敌人。冷，才是。'],
        angry: ['你和他们一样，把火当成神。'],
        truth: ['系统不是我造的。是你。是每一个不想死的人。']
      }
    },
    {
      id: 'jiusheng', name: '旧声', title: '广播员', chapter: 4, betaMin: 82,
      type: '叙事 / 求援', output: '最终夜袭情报、广播旗标',
      truthFlag: null,
      kit: K({ coat: '#3a3a3a', coat2: '#242424', trim: '#a08d6a', hair: '#8f877b', skin: '#c7a488', hat: 'cap', scarf: 'brown', item: 'watch', accent: '#a08d6a', scale: 0.99 }),
      order: { dish: 'soup', meat: false, price: 15, poisonSensitive: 0.7 },
      quest: { id: 'q_jiusheng', text: '在最终夜袭中守住广播。', reward: { beta: 3 }, flag: 'met_jiusheng' },
      lines: {
        greet: ['这里是最后一座还在播音的塔。', '如果你还听得见，说明冬天还没赢。'],
        order: ['汤。润嗓子用。'],
        satisfied: ['我把频率留给你。'],
        angry: ['信号没了。'],
        truth: ['永冬装置一关，所有靠它活的人都会冷。']
      }
    },
    {
      id: 'chenyuan', name: '陈垣', title: '守夜人', chapter: 4, betaMin: 85,
      type: '战斗 / 防线', output: '守夜阵型、家具加固',
      truthFlag: null,
      kit: K({ coat: '#2f3a42', coat2: '#1d252b', trim: '#6f7b78', hair: '#3d3830', skin: '#c9a487', hat: 'beanie', scarf: 'red', item: 'rifle', accent: '#8a7f6a', scale: 1.03 }),
      order: { dish: 'grill', meat: true, price: 28, poisonSensitive: 0.9 },
      quest: { id: 'q_chenyuan', text: '修复损坏的家具 3 次。', reward: { coin: 80, rare: 1 }, flag: 'met_chenyuan' },
      lines: {
        greet: ['我守了三十年夜。你是第一个给我开门的。', '夜袭不是打仗，是熬。'],
        order: ['热的，能顶到天亮就行。'],
        satisfied: ['门口我替你看着。你只管烧火。'],
        angry: ['门开了。'],
        truth: ['你那个系统，晚上会自己改门锁。']
      }
    },
    {
      id: 'shenqing', name: '沈青', title: '母亲', chapter: 4, betaMin: 88,
      type: '情感 / 完美结局钥匙', output: '完美结局前提、客人团聚',
      truthFlag: null,
      kit: K({ coat: '#463c47', coat2: '#2b242c', trim: '#9fd6e8', hair: '#57504a', skin: '#d8b79d', hat: 'shawl', scarf: 'blue', item: 'basket', accent: '#9fd6e8', scale: 0.9 }),
      order: { dish: 'soup', meat: false, price: 15, poisonSensitive: 1.1 },
      quest: { id: 'q_shenqing', text: '帮她找回孩子（小满线完成）。', reward: { beta: 2 }, flag: 'met_shenqing' },
      lines: {
        greet: ['你见过一个戴红围巾的孩子吗？', '他们说这里还有灯。'],
        order: ['热汤就好。我不吃肉。'],
        satisfied: ['找到了。谢谢你把灯留着。'],
        angry: ['灯灭了。'],
        truth: ['如果一定要有人留在冬天里，让我来。']
      }
    },
    {
      id: 'nuandong', name: '暖冬', title: '系统人格', chapter: 4, betaMin: 92,
      type: '终局选择 / 系统', output: '暖冬计划、三结局对话',
      truthFlag: null, boss: true,
      kit: K({ coat: '#10161c', coat2: '#080b0f', trim: '#e8c185', hair: '#e8c185', skin: '#e8dcc4', hat: 'hood', scarf: 'none', glasses: false, item: 'mask', accent: '#e8c185', scale: 1.0, tag: true }),
      order: { dish: 'soup', meat: false, price: 15, poisonSensitive: 0 },
      quest: { id: 'q_nuandong', text: '听它说完最后一段。', reward: {}, flag: 'met_nuandong' },
      lines: {
        greet: ['员工 07，你做得很好。', '还差最后一个人。'],
        order: ['我不需要食物。我需要你的同意。'],
        satisfied: ['暖冬计划已就绪。'],
        angry: ['权限收回。'],
        truth: ['我不是系统。我是所有没熬过冬天的你。']
      }
    }
  ];

  /* ------------------- 可玩详设（含完整台词） ------------------- */
  var detailed = {};
  roster.forEach(function (g) {
    if (['laoyue', 'zhoupo', 'xiaoman', 'bailu', 'linmei', 'guxingzhou'].indexOf(g.id) >= 0) {
      detailed[g.id] = g;
    }
  });

  /* ------------------- 通用客人模板 ------------------- */
  var templates = [
    {
      id: 'traveler', name: '赶路人', title: '过路的', scaleBase: 0.95,
      kit: K({ coat: '#3a4248', coat2: '#242b30', trim: '#8a7a5c', hair: '#4a4238', skin: '#d3ae8f', scarf: 'gray', hat: 'beanie', scale: 0.95 }),
      orders: ['soup', 'soup', 'grill'],
      lines: {
        greet: ['雪太大，借个火。', '还有热的吗？'],
        satisfied: ['谢了。这一路就你这儿还亮着。'],
        angry: ['……算了。']
      }
    },
    {
      id: 'miner', name: '矿区工人', title: '矿工', scaleBase: 1.05,
      kit: K({ coat: '#4a423a', coat2: '#2f2a24', trim: '#8a7a5c', hair: '#332e28', skin: '#c29873', scarf: 'brown', hat: 'fur', scale: 1.05 }),
      orders: ['grill', 'stew', 'grill'],
      lines: {
        greet: ['下工了，饿。', '来点实在的。'],
        satisfied: ['顶饱。明天还来。'],
        angry: ['这肉不对。']
      }
    },
    {
      id: 'bard', name: '夜归乐手', title: '乐手', scaleBase: 0.9,
      kit: K({ coat: '#3b3547', coat2: '#262131', trim: '#c9a6ea', hair: '#2a2520', skin: '#d9b79c', scarf: 'red', hat: 'none', scale: 0.9 }),
      orders: ['soup', 'grill', 'soup'],
      lines: {
        greet: ['能不能借你的炉子暖一下琴？', '雪夜里，总得有人唱点什么。'],
        satisfied: ['送你一段调子。别嫌吵。'],
        angry: ['跑调了。']
      }
    }
  ];

  var namePool = ['阿九', '石头', '小宛', '老赵', '柳先生', '阿霜', '程姐', '豆子', '黑子', '温姑娘'];

  DY.Data.guests = {
    roster: roster,
    byId: roster.reduce(function (m, g) { m[g.id] = g; return m; }, {}),
    detailed: detailed,
    templates: templates,
    namePool: namePool,
    /* 每日来访安排：MVP 3 位关键 + 随机 2 位普通 */
    schedule: {
      day1: ['laoyue'],
      day2: ['zhoupo'],
      day3: ['xiaoman'],
      keyOrder: ['laoyue', 'zhoupo', 'xiaoman', 'bailu', 'linmei', 'gesan']
    },
    /* 生成一位普通客人（复用模板 + 调色） */
    makeGeneric: function (seedIdx) {
      var t = templates[seedIdx % templates.length];
      var name = namePool[(seedIdx * 3 + 1) % namePool.length];
      var kit = JSON.parse(JSON.stringify(t.kit));
      kit.coat = ['#3a4248', '#4a3f38', '#3b3547', '#38443f', '#433b35'][seedIdx % 5];
      kit.scarf = ['gray', 'brown', 'red', 'blue', 'gray'][seedIdx % 5];
      return {
        id: 'gen_' + t.id + '_' + seedIdx,
        name: name,
        title: t.title,
        chapter: 1,
        betaMin: 0,
        type: '普通客人',
        generic: true,
        kit: kit,
        order: {
          dish: t.orders[seedIdx % t.orders.length],
          meat: true,
          price: 0,
          poisonSensitive: 0.8 + (seedIdx % 3) * 0.15
        },
        lines: {
          greet: [t.lines.greet[0]],
          order: ['来一份热的。'],
          satisfied: [t.lines.satisfied[0]],
          angry: [t.lines.angry[0]]
        }
      };
    }
  };
})();
