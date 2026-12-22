/* 鹈鹕飙车 —— 游戏数据：赛段、车辆、升级、对手、主题配色、文案 */
(function () {
  'use strict';
  const PP = window.PP;

  // ------------------------------------------------------------------ 车辆
  // top: 极速（世界单位/秒）  accel: 加速度  grip: 抓地（越大越不容易被弯道甩出去）
  // tough: 耐撞  offroad: 离开路面后的保速比例
  PP.BIKES = [
    {
      id: 'used', name: '二手单车', price: 0,
      desc: '车架吱呀响，链条常掉油。但它能跑。',
      top: 8600, accel: 5200, grip: 1.0, tough: 1.0, offroad: 0.45, color: '#d1495b',
    },
    {
      id: 'road', name: '公路车', price: 260,
      desc: '又轻又快，适合刷街。',
      top: 10100, accel: 6400, grip: 1.15, tough: 0.9, offroad: 0.4, color: '#2a9d8f',
    },
    {
      id: 'beach', name: '沙滩车', price: 380,
      desc: '粗胎耐造，冲进沙地也不怎么掉速。',
      top: 9500, accel: 5600, grip: 0.95, tough: 1.5, offroad: 0.82, color: '#f4a261',
    },
    {
      id: 'race', name: '竞速车', price: 720,
      desc: '碳纤维。脆是脆，快是真快。',
      top: 11600, accel: 7800, grip: 1.25, tough: 0.7, offroad: 0.35, color: '#3a86ff',
    },
  ];

  // ------------------------------------------------------------------ 升级
  PP.UPGRADES = [
    {
      id: 'tire', name: '轮胎', icon: '胎',
      levels: [
        { name: '原厂胎', price: 0, grip: 0 },
        { name: '防滑胎', price: 120, grip: 0.22 },
        { name: '竞速胎', price: 280, grip: 0.45 },
      ],
    },
    {
      id: 'gear', name: '传动', icon: '链',
      levels: [
        { name: '生锈链条', price: 0, accel: 0 },
        { name: '润滑链条', price: 110, accel: 0.18 },
        { name: '精密齿盘', price: 260, accel: 0.36 },
      ],
    },
    {
      id: 'armor', name: '护具', icon: '盔',
      levels: [
        { name: '光着头', price: 0, guard: 0 },
        { name: '泡沫头盔', price: 100, guard: 0.18 },
        { name: '全套护具', price: 240, guard: 0.36 },
      ],
    },
  ];

  // ------------------------------------------------------------------ 对手
  // speed: 相对赛段基准速度  aggro: 好斗程度  skill: 躲车水平  hp: 体力
  PP.RIVALS = {
    gull: {
      name: '阿鸥', species: 'gull', bike: 'scooter',
      speed: 1.0, aggro: 0.3, skill: 0.55, hp: 70,
      taunt: ['嘎！让开！', '别挡道！', '我先走了嘎！'],
      hurt: ['哎哟！', '我的羽毛！', '嘎？！'],
    },
    duck: {
      name: '鸭大嘴', species: 'duck', bike: 'moped',
      speed: 0.965, aggro: 0.45, skill: 0.6, hp: 85,
      taunt: ['呱！看我的！', '让一让让一让！'],
      hurt: ['呱啊！', '你等着！', '扁我？！'],
    },
    parrot: {
      name: '翠翠', species: 'parrot', bike: 'dirt',
      speed: 1.01, aggro: 0.5, skill: 0.45, hp: 75, erratic: 0.5,
      taunt: ['嘿！看这边！', '追不上我吧！'],
      hurt: ['吵死了！', '我的发型！'],
    },
    penguin: {
      name: '老企', species: 'penguin', bike: 'cruiser',
      speed: 0.94, aggro: 0.7, skill: 0.55, hp: 130, dmg: 1.35,
      taunt: ['让开，肥鸟。', '企鹅不是鹅。'],
      hurt: ['……', '有点疼。', '哼。'],
    },
    flamingo: {
      name: '粉红姐', species: 'flamingo', bike: 'sport',
      speed: 1.035, aggro: 0.55, skill: 0.75, hp: 80,
      taunt: ['别蹭掉我的粉！', '土鸟。'],
      hurt: ['啊！我的粉底！', '你死定了！'],
    },
    ostrich: {
      name: '鸵哥', species: 'ostrich', bike: 'chopper',
      speed: 0.985, aggro: 0.8, skill: 0.6, hp: 110, dmg: 1.25, kicker: true,
      taunt: ['尝尝大长腿！', '让路！'],
      hurt: ['哎！我的腿！', '有种再来！'],
    },
    owl: {
      name: '夜博士', species: 'owl', bike: 'cruiser',
      speed: 0.995, aggro: 0.6, skill: 0.85, hp: 100,
      taunt: ['根据计算，你该让路。', '咕。'],
      hurt: ['计算失误……', '咕呜！'],
    },
    crow: {
      name: '黑羽', species: 'crow', bike: 'sport',
      speed: 1.06, aggro: 0.9, skill: 0.92, hp: 125, dmg: 1.2, boss: true,
      taunt: ['海岸是我的。', '滚回你的池塘。', '就凭一辆自行车？'],
      hurt: ['……有点意思。', '你敢！', '嘎啊！'],
    },
  };

  // ------------------------------------------------------------------ 主题配色
  PP.THEMES = {
    day: {
      sky: ['#2f8fe8', '#8fd0ff', '#d9f3ff'], sun: { x: 1010, y: 120, r: 46, c: '#fff6c2', glow: '#fff3a0' },
      sand: ['#f4e0ae', '#ecd49a'], road: ['#6d717c', '#666a75'], rumble: ['#e63946', '#fbfbfb'],
      lane: '#ffd23f', edge: '#f4f4f4', fog: '#cfeaf7', water: ['#2bb3c0', '#25a6b4'],
      far: ['#8fc3d8', '#6fb39a'], cloud: 'rgba(255,255,255,0.92)', night: false,
    },
    noon: {
      sky: ['#1f8fff', '#7cc8ff', '#e6f7ff'], sun: { x: 640, y: 70, r: 40, c: '#ffffff', glow: '#fffbe0' },
      sand: ['#fbe9b8', '#f3dea2'], road: ['#747882', '#6c707a'], rumble: ['#f08a24', '#fbfbfb'],
      lane: '#ffe14d', edge: '#f4f4f4', fog: '#dcf2fb', water: ['#33c1d6', '#2bb3cb'],
      far: ['#9ccbe0', '#7dbf9f'], cloud: 'rgba(255,255,255,0.95)', night: false,
    },
    afternoon: {
      sky: ['#3d8fd6', '#a9d4ef', '#ffe9b8'], sun: { x: 240, y: 170, r: 44, c: '#fff0b0', glow: '#ffd98a' },
      sand: ['#f1d79c', '#e8cb8c'], road: ['#6a6c78', '#636571'], rumble: ['#d7263d', '#fbfbfb'],
      lane: '#ffcf40', edge: '#f1f1f1', fog: '#f3e2bd', water: ['#2aa7b8', '#2399ab'],
      far: ['#a8c4c0', '#86b08c'], cloud: 'rgba(255,250,235,0.9)', night: false,
    },
    sunset: {
      sky: ['#2d2463', '#b8477a', '#ff9a5c', '#ffd98a'], sun: { x: 820, y: 262, r: 74, c: '#ffe08a', glow: '#ff9a4a' },
      sand: ['#e9b78a', '#dea97a'], road: ['#5e586d', '#575165'], rumble: ['#ff7b54', '#ffe9d6'],
      lane: '#ffd166', edge: '#f2dccb', fog: '#ffb07a', water: ['#d0607f', '#c0526f'],
      far: ['#8b4a7e', '#5e3566'], cloud: 'rgba(255,190,150,0.75)', night: false,
    },
    night: {
      sky: ['#070a24', '#131a4a', '#2a2f73'], sun: { x: 1010, y: 110, r: 38, c: '#f4f1de', glow: '#9aa7ff', moon: true },
      sand: ['#2b3558', '#263050'], road: ['#343850', '#2f3349'], rumble: ['#48507a', '#c9cde6'],
      lane: '#f5e663', edge: '#aeb6d9', fog: '#1a2150', water: ['#16204d', '#121b43'],
      far: ['#1b2452', '#141b40'], cloud: 'rgba(120,130,200,0.25)', night: true,
    },
  };

  // ------------------------------------------------------------------ 赛段
  // 路段写法：[入弯段数, 保持段数, 出弯段数, 弯曲度, 高度变化, 景物]
  const S = (len, scn, hill) => [0, len, 0, 0, hill || 0, scn];
  const C = (len, curve, scn, hill) => [
    Math.round(len * 0.25), Math.round(len * 0.5), Math.round(len * 0.25), curve, hill || 0, scn,
  ];

  PP.STAGES = [
    {
      id: 'seaside', name: '海滨大道', blurb: '晴朗的早晨，热身正好。',
      theme: 'day', par: 7400, traffic: 0.6, copEvery: 0, qualify: 3, prizeMul: 1,
      rivals: ['gull', 'duck', 'parrot', 'penguin', 'flamingo', 'ostrich', 'owl'],
      sections: [
        S(140, 'beach'),
        C(200, 2.0, 'beach'),
        S(60, 'beach'),
        S(160, 'beach', 2600),
        C(220, -2.6, 'beach'),
        S(80, 'beach'),
        C(160, 3.0, 'beach'),
        C(160, -3.0, 'beach'),
        S(200, 'beach', -2600),
        S(160, 'village'),
        C(240, -2.2, 'village'),
        S(100, 'village'),
        C(200, 3.4, 'village'),
        S(140, 'village', 1800),
        C(180, -3.2, 'village'),
        S(240, 'beach'),
        S(160, 'beach', -1800),
        C(220, 2.4, 'beach'),
        S(220, 'beach'),
      ],
    },
    {
      id: 'village', name: '渔村小路', blurb: '晒鱼干的路，车多鸟多。',
      theme: 'noon', par: 8700, traffic: 0.8, copEvery: 2700, qualify: 3, prizeMul: 1.25,
      rivals: ['duck', 'gull', 'parrot', 'ostrich', 'penguin', 'flamingo', 'owl'],
      sections: [
        S(120, 'village'),
        C(160, -3.0, 'village'),
        S(80, 'village'),
        C(180, 3.6, 'village'),
        S(120, 'village', 1500),
        C(140, -4.0, 'village'),
        C(140, 4.0, 'village'),
        S(200, 'village'),
        S(180, 'beach', -2200),
        C(240, 2.8, 'beach'),
        S(120, 'beach'),
        C(200, -3.4, 'beach'),
        S(160, 'beach', 2400),
        S(140, 'village'),
        C(160, 4.4, 'village'),
        S(180, 'village'),
        C(220, -3.0, 'village'),
        S(200, 'village', -1700),
        C(180, 3.2, 'beach'),
        S(240, 'beach'),
      ],
    },
    {
      id: 'grove', name: '椰林公路', blurb: '弯多，别被椰子砸到。',
      theme: 'afternoon', par: 9500, traffic: 0.7, copEvery: 2300, qualify: 3, prizeMul: 1.5,
      rivals: ['parrot', 'gull', 'flamingo', 'ostrich', 'penguin', 'owl', 'crow'],
      sections: [
        S(120, 'grove'),
        C(200, 4.2, 'grove'),
        C(180, -4.6, 'grove'),
        S(100, 'grove'),
        C(160, 5.2, 'grove'),
        S(120, 'grove', 2000),
        C(220, -3.6, 'grove'),
        C(220, 3.6, 'grove'),
        S(180, 'grove', -2000),
        S(140, 'beach'),
        C(240, -4.8, 'beach'),
        S(100, 'beach'),
        C(200, 5.0, 'grove'),
        C(160, -5.4, 'grove'),
        S(160, 'grove'),
        C(220, 4.0, 'grove'),
        S(160, 'grove', 2600),
        C(260, -3.8, 'grove'),
        S(160, 'grove', -2600),
        C(200, 4.6, 'grove'),
        S(220, 'grove'),
      ],
    },
    {
      id: 'cliff', name: '落日悬崖', blurb: '左手是海，右手是崖。',
      theme: 'sunset', par: 10200, traffic: 0.8, copEvery: 2000, qualify: 3, prizeMul: 1.9,
      rivals: ['flamingo', 'ostrich', 'parrot', 'penguin', 'owl', 'gull', 'crow'],
      sections: [
        S(120, 'cliff'),
        S(180, 'cliff', 3200),
        C(220, 4.6, 'cliff'),
        S(160, 'cliff', -3200),
        C(200, -5.0, 'cliff'),
        S(120, 'cliff', 3600),
        C(240, 5.4, 'cliff'),
        C(160, -4.2, 'cliff'),
        S(200, 'cliff', -3600),
        S(160, 'beach'),
        C(260, -3.6, 'beach'),
        S(140, 'beach', 2200),
        C(220, 4.8, 'beach'),
        S(180, 'beach', -2200),
        C(180, -5.6, 'cliff'),
        S(140, 'cliff'),
        C(240, 5.2, 'cliff'),
        S(200, 'cliff', 3000),
        C(220, -4.4, 'cliff'),
        S(180, 'cliff', -3000),
        S(240, 'cliff'),
      ],
    },
    {
      id: 'night', name: '环岛夜战', blurb: '灯红酒绿，交警加班。决赛只认冠军。',
      theme: 'night', par: 10900, traffic: 0.9, copEvery: 1500, qualify: 1, prizeMul: 2.5, final: true,
      rivals: ['owl', 'flamingo', 'ostrich', 'penguin', 'parrot', 'gull', 'crow'],
      sections: [
        S(120, 'town'),
        C(200, -4.4, 'town'),
        S(120, 'town'),
        C(220, 5.0, 'town'),
        S(160, 'town', 2400),
        C(180, -5.6, 'town'),
        C(180, 5.6, 'town'),
        S(200, 'town', -2400),
        S(160, 'beach'),
        C(260, 4.2, 'beach'),
        S(140, 'beach'),
        C(240, -4.8, 'beach'),
        S(180, 'beach', 2800),
        C(200, 5.2, 'town'),
        S(160, 'town'),
        C(220, -5.8, 'town'),
        C(200, 5.0, 'town'),
        S(220, 'town', -2800),
        C(240, -4.6, 'beach'),
        S(160, 'beach'),
        C(220, 5.6, 'town'),
        S(160, 'town', 2000),
        C(240, -5.2, 'town'),
        S(200, 'town', -2000),
        S(260, 'town'),
      ],
    },
  ];

  // 名次奖金（乘以赛段倍率）
  PP.PRIZES = [200, 140, 100, 60, 30, 15, 5, 0];

  // ------------------------------------------------------------------ 文案
  PP.TXT = {
    title: '鹈鹕飙车',
    subtitle: '海岸公路 · 啄踢乱斗',
    hit: ['啄到了！', '吃我一嘴！', '嘎？', '正中！'],
    kickHit: ['大脚命中！', '走你！', '一记飞踹！'],
    bumped: '别挤！',
    nearMiss: '擦肩而过',
    fish: '鲜鱼',
    copWarn: '前方鹭鸶交警巡逻 · 限速 60',
    copChase: '超速！交警追来了！',
    copBust: '被拦下！',
    copDown: '交警翻车了！',
    copSafe: '安全通过',
    gull: '海鸥撞脸！按车铃驱赶',
    bell: '叮铃铃——',
    lastKm: '最后一公里！',
    finish: '冲线！',
    wrecked: '车散架了',
    qualifyFail: '没进前三，奖金减半',
  };
})();
