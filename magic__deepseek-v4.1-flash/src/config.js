// 全局配置与调色板：所有可调参数集中在此，方便统一修改手感与美术基调。
export const CFG = {
  // 世界尺寸（米）。世界是以原点为中心的正方形，路网按 BLOCK 网格铺开。
  world: {
    size: 960,          // 世界边长
    block: 120,         // 一个街区周期（道路中心到下一道路中心）
    roadWidth: 26,      // 车行道宽度
    sidewalk: 6,        // 人行道宽度
    lane: 6.4,          // 车道中心偏移
    maxBuildings: 260,  // 建筑数量上限（性能）
  },
  // 载具物理
  bike: {
    maxSpeed: 46,       // m/s（约 165 km/h）
    boostSpeed: 40,     // 氮气极速（配合降低风阻）
    accel: 24,          // m/s^2
    brake: 42,
    reverseMax: 12,
    drag: 0.6,
    grip: 7.5,          // 侧向抓地
    steerRate: 2.6,     // 基础转向角速度（rad/s）
    boostDrain: 0.42,   // 氮气每秒消耗
    boostRegen: 0.075,  // 氮气每秒回充
    wheelBase: 1.65,
    radius: 1.1,        // 碰撞半径
  },
  // 步行角色
  onFoot: {
    walkSpeed: 6.4,
    runSpeed: 11,
    jump: 7.2,
    radius: 0.8,
  },
  camera: {
    fov: 60,
    distance: 5.2,
    height: 2.25,
    lookAhead: 8,
    driftDistance: 12,
    shakeDecay: 5,
  },
  police: {
    maxWanted: 5,
    loseSightTime: 14,  // 脱离视线后多久降星
    patrolCount: 14,
    droneCount: 6,
  },
  economy: {
    startCash: 750,
    deliverBase: 320,
    raceBase: 500,
    escapeBase: 400,
    collectible: 150,
  },
};

// 赛博朋克主色板（WebGL 需要线性值的地方会走 THREE.Color 自动转换）
export const C = {
  cyan: 0x5ee7ff,
  cyanDim: 0x1d7d92,
  magenta: 0xff2fb3,
  purple: 0xa86bff,
  violet: 0x7b3cff,
  amber: 0xffcf6b,
  orange: 0xff7a3d,
  red: 0xff3b5c,
  green: 0x53ffb0,
  blue: 0x3d7bff,
  ink: 0x07060f,
  asphalt: 0x14131c,
  concrete: 0x211f2b,
  white: 0xe8f6ff,
};

export const PALETTE_HEX = {
  cyan: '#5ee7ff',
  magenta: '#ff2fb3',
  purple: '#a86bff',
  amber: '#ffcf6b',
  orange: '#ff7a3d',
  red: '#ff3b5c',
  green: '#53ffb0',
  blue: '#3d7bff',
  white: '#e8f6ff',
};

// 画质档位：决定后处理强度、阴影、粒子数量
export const QUALITY = {
  low: {
    id: 'low', label: '流畅',
    shadows: false, shadowSize: 1024, pixelRatioMax: 1.0,
    bloom: 0.75, rain: 2600, particles: 0.5, fogDensity: 0.0052,
    reflectionProbe: false, traffic: 18, pedestrians: 26, cityLights: 0.6,
  },
  medium: {
    id: 'medium', label: '均衡',
    shadows: true, shadowSize: 1536, pixelRatioMax: 1.35,
    bloom: 1.05, rain: 5200, particles: 0.8, fogDensity: 0.0042,
    reflectionProbe: false, traffic: 26, pedestrians: 40, cityLights: 0.85,
  },
  high: {
    id: 'high', label: '绚丽',
    shadows: true, shadowSize: 2048, pixelRatioMax: 1.75,
    bloom: 1.25, rain: 8000, particles: 1.0, fogDensity: 0.0034,
    reflectionProbe: true, traffic: 34, pedestrians: 52, cityLights: 1.0,
  },
};

// 电台（与 audio.js 中 RADIO_STATIONS 对应，UI 端也会用到颜色与名字）
export const RADIO_UI = [
  { name: 'NEON DRIFT 98.6', genre: 'SYNTHWAVE', color: '#5ee7ff' },
  { name: 'VOID SIGNAL 103.1', genre: 'DARKWAVE', color: '#ff2fb3' },
  { name: 'CHIPROOM 66.6', genre: 'CHIPTUNE', color: '#53ffb0' },
  { name: 'ACID TIDE 121.4', genre: 'ACID TECHNO', color: '#ffcf6b' },
];
