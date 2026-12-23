(function () {
  'use strict';

  const eras = [
    {
      id: 'dawn',
      no: '01',
      chapter: '第一章',
      name: '文明初曙',
      subtitle: '满天星斗，礼起于玉',
      period: '约公元前3000—前2070年',
      short: '初曙',
      desc: '良渚的玉琮、仰韶的彩陶、龙山的黑陶，如星斗散落大河上下。稻作、城址与礼器，让散落的聚落开始共享同一片精神天空。',
      change: '从逐水而居到筑城琢玉，文明的第一缕晨光，照见了天人之间的秩序。',
      tags: ['良渚古城', '彩陶', '稻作'],
      basket: '玉琮',
      basketType: 'cong',
      scene: 'dawn',
      particle: 'pollen',
      stars: false,
      palette: {
        sky: ['#cdbfa6', '#edd8b4', '#f9e8c4'],
        sun: '#c94b36',
        sunGlow: 'rgba(201,75,54,.28)',
        far: '#a7ad98',
        mid: '#7f927d',
        near: '#526a5a',
        ground: '#c9b58c',
        road: '#ad9165',
        roadLine: 'rgba(247,236,208,.45)',
        ink: '#26342d',
        accent: '#a33b2b',
        accent2: '#3e6d61',
        mist: 'rgba(248,235,208,.38)'
      },
      annotations: [
        { x: 56, y: 55, side: 'right', title: '玉琮', note: '良渚 · 天圆地方的礼器' },
        { x: 76, y: 57, side: 'right', title: '彩陶', note: '仰韶 · 鱼与花的纹样' }
      ]
    },
    {
      id: 'bronze',
      no: '02',
      chapter: '第二章',
      name: '青铜礼乐',
      subtitle: '钟鼎铸国，文字问天',
      period: '约公元前2070—前221年',
      short: '青铜',
      desc: '二里头的宫城、殷墟的甲骨、周代的编钟。青铜铸出礼器，文字刻下问天，礼乐成为早期中国共同的语法。',
      change: '从部落联盟到王朝秩序，文字与礼制把“我们”写进同一个文明。',
      tags: ['甲骨文', '青铜鼎', '编钟'],
      basket: '小鼎',
      basketType: 'ding',
      scene: 'bronze',
      particle: 'embers',
      stars: true,
      palette: {
        sky: ['#142e30', '#31504b', '#aa8a5c'],
        sun: '#e3b45e',
        sunGlow: 'rgba(227,180,94,.24)',
        far: '#375450',
        mid: '#29443f',
        near: '#1a302d',
        ground: '#7f623a',
        road: '#61492a',
        roadLine: 'rgba(236,198,123,.32)',
        ink: '#101c1b',
        accent: '#c98a3a',
        accent2: '#b33c2b',
        mist: 'rgba(216,180,115,.18)'
      },
      annotations: [
        { x: 54, y: 40, side: 'left', title: '甲骨文', note: '殷墟 · 刻在龟甲上的问天' },
        { x: 79, y: 50, side: 'left', title: '青铜鼎', note: '礼器 · 钟鸣鼎食的秩序' }
      ]
    },
    {
      id: 'han',
      no: '03',
      chapter: '第三章',
      name: '秦汉子民',
      subtitle: '车同轨，书同文',
      period: '公元前221—公元220年',
      short: '秦汉',
      desc: '秦并六国，书同文、车同轨；汉开丝路，造纸术让知识有了轻便的载体。长城与大漠之间，一个多民族国家的骨架逐渐成形。',
      change: '从列国分封到统一国家，道路、文字与制度把辽阔土地连成一体。',
      tags: ['长城', '兵马俑', '丝绸之路'],
      basket: '竹简',
      basketType: 'scroll',
      scene: 'han',
      particle: 'sand',
      stars: false,
      palette: {
        sky: ['#2a3858', '#7d6554', '#d9ad74'],
        sun: '#efc474',
        sunGlow: 'rgba(239,196,116,.28)',
        far: '#78685b',
        mid: '#5b473e',
        near: '#3d2e29',
        ground: '#c3975f',
        road: '#a27745',
        roadLine: 'rgba(247,225,177,.38)',
        ink: '#241b18',
        accent: '#b3482f',
        accent2: '#c49a4a',
        mist: 'rgba(235,200,145,.22)'
      },
      annotations: [
        { x: 66, y: 45, side: 'left', title: '长城', note: '烽燧相连，山河为屏' },
        { x: 68, y: 64, side: 'right', title: '丝路驼铃', note: '从长安出发，向西而行' }
      ]
    },
    {
      id: 'wei',
      no: '04',
      chapter: '第四章',
      name: '魏晋风流',
      subtitle: '乱世里的精神突围',
      period: '220—589年',
      short: '魏晋',
      desc: '王朝更迭，士人寄情山水。王羲之写下兰亭，顾恺之点染人物，石窟造像沿丝路铺开。个体的觉醒，让中华美学多了一层自由与深情。',
      change: '从礼法秩序到个体自觉，山水、书法与佛教艺术打开新的精神空间。',
      tags: ['兰亭集序', '石窟造像', '山水诗'],
      basket: '毛笔',
      basketType: 'brush',
      scene: 'wei',
      particle: 'leaves',
      stars: false,
      palette: {
        sky: ['#7d8d88', '#b4c1b5', '#e4e1ca'],
        sun: '#d7c592',
        sunGlow: 'rgba(215,197,146,.3)',
        far: '#8da094',
        mid: '#647d6d',
        near: '#3d574b',
        ground: '#a8ad91',
        road: '#7f876b',
        roadLine: 'rgba(244,239,214,.45)',
        ink: '#22322b',
        accent: '#5e4b70',
        accent2: '#8a4e3a',
        mist: 'rgba(232,235,218,.42)'
      },
      annotations: [
        { x: 78, y: 35, side: 'left', title: '石窟造像', note: '丝路东来，山崖开窟' },
        { x: 52, y: 62, side: 'right', title: '兰亭墨迹', note: '一笔行书，写尽风流' }
      ]
    },
    {
      id: 'tang',
      no: '05',
      chapter: '第五章',
      name: '盛唐气象',
      subtitle: '长安月下，万国衣冠',
      period: '618—907年',
      short: '盛唐',
      desc: '长安城坊如棋盘，胡商、乐舞、诗酒在此交汇。李白举杯，杜甫忧民，丝绸与驼铃向西延伸。自信、开放，成为盛唐最鲜明的底色。',
      change: '从区域王朝到世界性都会，开放交流把文明推向自信而灿烂的高峰。',
      tags: ['长安城', '唐诗', '丝绸之路'],
      basket: '酒壶',
      basketType: 'wine',
      scene: 'tang',
      particle: 'petals',
      stars: false,
      palette: {
        sky: ['#6f2a30', '#bb5a42', '#efbf6d'],
        sun: '#ffe1a0',
        sunGlow: 'rgba(255,225,160,.3)',
        far: '#7c4037',
        mid: '#5c2b28',
        near: '#3d1c1d',
        ground: '#cf9a4c',
        road: '#b47a37',
        roadLine: 'rgba(255,234,178,.4)',
        ink: '#2a1414',
        accent: '#e0a13a',
        accent2: '#2e7a7d',
        mist: 'rgba(255,210,145,.22)'
      },
      annotations: [
        { x: 71.5, y: 36, side: 'left', title: '大雁塔', note: '长安 · 玄奘译经之地' },
        { x: 53, y: 43, side: 'right', title: '长安灯火', note: '诗酒、胡旋与万国衣冠' }
      ]
    },
    {
      id: 'song',
      no: '06',
      chapter: '第六章',
      name: '宋元风华',
      subtitle: '市井烟火，山河入画',
      period: '960—1368年',
      short: '宋元',
      desc: '汴京的虹桥、临安的瓦舍，勾栏灯火映着《清明上河图》。活字印刷、指南针与青花瓷，让知识、航路和日常之美流动起来。',
      change: '从贵族门第到市井烟火，商业、科技与市民文化重塑了日常生活。',
      tags: ['清明上河图', '活字印刷', '青花瓷'],
      basket: '青瓷瓶',
      basketType: 'vase',
      scene: 'song',
      particle: 'leaves',
      stars: false,
      palette: {
        sky: ['#a8c5bc', '#d8e0cf', '#f4e9d0'],
        sun: '#d36b4e',
        sunGlow: 'rgba(211,107,78,.22)',
        far: '#92ab9e',
        mid: '#6f8d81',
        near: '#4b655c',
        ground: '#c8be9b',
        road: '#9c8f6e',
        roadLine: 'rgba(250,242,218,.48)',
        ink: '#22312d',
        accent: '#3f7f83',
        accent2: '#b65b3e',
        mist: 'rgba(238,241,226,.38)'
      },
      annotations: [
        { x: 69, y: 52, side: 'left', title: '虹桥', note: '汴京 · 舟车往来的市井' },
        { x: 56, y: 63, side: 'right', title: '活字与青瓷', note: '知识流动，器物生光' }
      ]
    },
    {
      id: 'ming',
      no: '07',
      chapter: '第七章',
      name: '明清宫阙',
      subtitle: '红墙金瓦，云帆远航',
      period: '1368—1911年',
      short: '明清',
      desc: '紫禁城的红墙金瓦下，典籍浩繁；郑和宝船从东海驶向远洋。青花、昆曲、园林与市镇，把传统文明推向精工与繁盛，也在闭关与变局中迎来挑战。',
      change: '从传统帝国的巅峰到近代前夜的困局，盛与变同时到来。',
      tags: ['紫禁城', '郑和宝船', '青花瓷'],
      basket: '青花瓷',
      basketType: 'vase',
      scene: 'ming',
      particle: 'snow',
      stars: true,
      palette: {
        sky: ['#1f3554', '#65454d', '#dc9a5d'],
        sun: '#f4c778',
        sunGlow: 'rgba(244,199,120,.25)',
        far: '#3f4e63',
        mid: '#573a40',
        near: '#3a282d',
        ground: '#8d3b31',
        road: '#6c2c26',
        roadLine: 'rgba(245,213,149,.35)',
        ink: '#19151e',
        accent: '#dfb04b',
        accent2: '#2f6b79',
        mist: 'rgba(236,196,143,.18)'
      },
      annotations: [
        { x: 75, y: 40, side: 'left', title: '紫禁城', note: '红墙金瓦，宫阙巍峨' },
        { x: 50, y: 46, side: 'left', title: '郑和宝船', note: '七下西洋，云帆万里' }
      ]
    },
    {
      id: 'modern',
      no: '08',
      chapter: '第八章',
      name: '近代求索',
      subtitle: '山河重整，向死而生',
      period: '1840—1949年',
      short: '求索',
      desc: '鸦片战争后，古老帝国被卷入世界变局。洋务、维新、辛亥、五四，一代代人追问救亡与启蒙。1949年，新中国在废墟与希望中诞生。',
      change: '从被动挨打到民族觉醒，无数人的求索为独立与复兴铺路。',
      tags: ['工业救国', '五四运动', '民族独立'],
      basket: '齿轮',
      basketType: 'gear',
      scene: 'modern',
      particle: 'rain',
      stars: false,
      palette: {
        sky: ['#313c44', '#6d6760', '#bd955f'],
        sun: '#d4854b',
        sunGlow: 'rgba(212,133,75,.2)',
        far: '#4d5b61',
        mid: '#39474d',
        near: '#29343a',
        ground: '#6a5b4b',
        road: '#493f37',
        roadLine: 'rgba(234,214,174,.28)',
        ink: '#12181c',
        accent: '#c74a2e',
        accent2: '#9c8b6b',
        mist: 'rgba(190,175,150,.16)'
      },
      annotations: [
        { x: 60, y: 59, side: 'right', title: '蒸汽机车', note: '工业文明撞开古老国门' },
        { x: 74, y: 47, side: 'left', title: '工业图强', note: '机器、工厂与救亡的求索' }
      ]
    },
    {
      id: 'newchina',
      no: '09',
      chapter: '第九章',
      name: '人民中国',
      subtitle: '一穷二白，自力更生',
      period: '1949—1978年',
      short: '新生',
      desc: '新中国在一穷二白中起步：土地改革、工业化、两弹一星、治理淮河。自行车、拖拉机与广播喇叭，构成几代人共同的集体记忆。',
      change: '从半殖民地半封建社会到人民当家作主，国家工业化体系初步建立。',
      tags: ['两弹一星', '工业化', '自行车王国'],
      basket: '收音机',
      basketType: 'radio',
      scene: 'newchina',
      particle: 'sparks',
      stars: false,
      palette: {
        sky: ['#942b26', '#c95f40', '#f0c476'],
        sun: '#ffe1a0',
        sunGlow: 'rgba(255,225,160,.3)',
        far: '#7f3b30',
        mid: '#65291f',
        near: '#431b17',
        ground: '#b6884a',
        road: '#8d6936',
        roadLine: 'rgba(255,232,178,.4)',
        ink: '#291210',
        accent: '#efbf58',
        accent2: '#2f6e69',
        mist: 'rgba(255,213,150,.2)'
      },
      annotations: [
        { x: 27, y: 18, side: 'right', title: '两弹一星', note: '自力更生，仰望星空' },
        { x: 72, y: 41, side: 'left', title: '天安门', note: '1949 · 新中国从这里走来' }
      ]
    },
    {
      id: 'reform',
      no: '10',
      chapter: '第十章',
      name: '改革开放',
      subtitle: '春天的故事，奔涌的浪潮',
      period: '1978—2012年',
      short: '改革',
      desc: '小岗村按下红手印，深圳拔地而起。粮票退出生活，绿皮车驶向远方，加入世贸、互联网与城镇化，让中国与世界深度相连。',
      change: '从计划经济到社会主义市场经济，发展活力空前释放，人民生活迅速改善。',
      tags: ['深圳速度', '加入WTO', '互联网'],
      basket: '磁带',
      basketType: 'tape',
      scene: 'reform',
      particle: 'bokeh',
      stars: true,
      palette: {
        sky: ['#151b36', '#4d3363', '#cf7064'],
        sun: '#ffd27a',
        sunGlow: 'rgba(255,210,122,.24)',
        far: '#343a5e',
        mid: '#2a2e4d',
        near: '#1d2038',
        ground: '#4a4856',
        road: '#333242',
        roadLine: 'rgba(248,228,181,.32)',
        ink: '#0c0f20',
        accent: '#ffb347',
        accent2: '#57d6e0',
        mist: 'rgba(180,150,210,.14)'
      },
      annotations: [
        { x: 72, y: 33, side: 'left', title: '深圳速度', note: '一夜城，春天的故事' },
        { x: 64, y: 60, side: 'left', title: '绿皮车', note: '慢火车载着远行与乡愁' }
      ]
    },
    {
      id: 'today',
      no: '11',
      chapter: '第十一章',
      name: '今日中国',
      subtitle: '向新而行，向绿而生',
      period: '2012—今天',
      short: '今天',
      desc: '高铁穿过山河，空间站巡游天际，新能源汽车驶向世界，数字生活进入寻常巷陌。绿水青山成为发展底色，中国在开放与创新中继续前行。',
      change: '从高速增长到高质量发展，创新、绿色、开放正在重写这片土地的日常。',
      tags: ['高铁', '天宫空间站', '新能源汽车'],
      basket: '小卫星',
      basketType: 'satellite',
      scene: 'today',
      particle: 'stars',
      stars: true,
      palette: {
        sky: ['#05172b', '#0d354d', '#d18d50'],
        sun: '#ffd68a',
        sunGlow: 'rgba(255,214,138,.24)',
        far: '#16425b',
        mid: '#0d2e44',
        near: '#081f2f',
        ground: '#12303e',
        road: '#0a2030',
        roadLine: 'rgba(155,231,220,.35)',
        ink: '#04111c',
        accent: '#62e0cf',
        accent2: '#ffc65c',
        mist: 'rgba(110,200,210,.12)'
      },
      annotations: [
        { x: 24, y: 20, side: 'right', title: '天宫空间站', note: '2022 · 中国空间站全面建成' },
        { x: 69, y: 56, side: 'left', title: '复兴号', note: '高铁营业里程 4.8 万公里' }
      ],
      stats: [
        { value: '4.8', unit: '万公里', label: '高铁营业里程', note: '截至 2024 年底' },
        { value: '1200', unit: '万+', label: '新能源汽车年产销', note: '2024 年' },
        { value: '近 1', unit: '亿人', label: '农村贫困人口脱贫', note: '2012—2020 年' },
        { value: '425', unit: '万+', label: '5G 基站', note: '截至 2024 年底' }
      ],
      shifts: [
        { from: '绿皮火车', to: '复兴号高铁', detail: '时速 350 公里' },
        { from: '自行车王国', to: '新能源汽车', detail: '年产销超 1200 万辆' },
        { from: '仰望星空', to: '天宫空间站', detail: '2022 年全面建成' }
      ]
    }
  ];

  window.LongScroll = {
    eras,
    intro: {
      kicker: '一只鹈鹕 · 一辆单车 · 上下五千年',
      title: '骑行五千年',
      subtitle: '从良渚的晨雾，到天宫之上的星光。',
      copy: '一只鹈鹕蹬着单车，沿着中华文明的长河一路向前。十一段路程，五千年春秋——每一脚，都踩在历史的脉搏上。',
      note: '约 60 秒 · 可随时停下细看'
    },
    about: {
      title: '关于这部长卷',
      paragraphs: [
        '这是一件以中华文明“上下五千年”为线索的互动长卷：鹈鹕骑着单车，从约公元前 3000 年的文明曙光，一路骑到今天。',
        '十一个章节各选取具有代表性的历史意象，时间分段为叙事服务，并非严格按年代比例尺。史实与数据均为公开资料的概括性表述；今日中国的数据统计截至 2024 年底，均为约数。',
        '画面中的山川、建筑、器物与角色均由 Canvas 程序化绘制，没有使用外部图片、模型或字体文件；整件作品可离线运行。'
      ],
      footer: '程序化绘制 · 原生 Canvas 2D · 无外部依赖'
    }
  };
})();
