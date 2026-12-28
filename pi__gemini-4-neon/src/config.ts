/**
 * 核心玩法类型、难度档位与 5 大独立风景关卡配置。
 * 每个关卡拥有完全独立的天空渐变、雾效、轨道材质、地景元素、装饰类型与列车涂装。
 */

export type DifficultyId = 'breeze' | 'rush' | 'turbo' | 'apex';

export interface DifficultyProfile {
  id: DifficultyId;
  name: string;
  enTag: string;
  summary: string;
  /** 基础前进速度（米/秒） */
  baseSpeed: number;
  /** 随进程增长的最大速度上限（米/秒） */
  maxSpeed: number;
  /** 每100米提升的速度 */
  speedRampPer100m: number;
  /** 障碍段落之间的最小纵向间距 */
  minPatternGap: number;
  /** 障碍段落之间的最大纵向间距 */
  maxPatternGap: number;
  /** 移动列车出现概率 (0~1) */
  movingTrainChance: number;
  /** 初始护盾/生命数 */
  hearts: number;
  /** 得分倍率 */
  scoreMultiplier: number;
  /** 关卡目标距离倍率 */
  goalScale: number;
  /** 难度卡片强调色 */
  accentHex: string;
}

export type BiomeKind =
  | 'coral-coast'
  | 'bamboo-valley'
  | 'desert-canyon'
  | 'aurora-glacier'
  | 'cyber-harbor';

export interface StageDefinition {
  index: number;
  id: BiomeKind;
  code: string;
  name: string;
  enName: string;
  subtitle: string;
  /** 目标冲线里程（米，会乘以难度的 goalScale） */
  baseGoalMeters: number;
  /** 相对基础速度的关卡速度微调 */
  speedOffset: number;
  /** 卡片预览渐变 */
  cardGradient: string;
  /** 天空顶部、地平线、太阳/月亮颜色 */
  skyTop: number;
  skyHorizon: number;
  skyBottom: number;
  celestialColor: number;
  celestialGlow: number;
  celestialY: number;
  celestialX: number;
  /** 雾效配置 */
  fogColor: number;
  fogNear: number;
  fogFar: number;
  /** 光照配置 */
  ambientColor: number;
  ambientIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sunColor: number;
  sunIntensity: number;
  /** 轨道与周边地形色调 */
  trackDeckColor: number;
  railColor: number;
  sleeperColor: number;
  trimColor: number;
  groundColor: number;
  groundSecondary: number;
  /** 列车/障碍主题配色 */
  trainBodyColor: number;
  trainStripeColor: number;
  trainRoofColor: number;
  barrierColor: number;
  accentLightColor: number;
  /** 粒子氛围类型 */
  weatherKind: 'spray' | 'petals' | 'dust' | 'snow' | 'sparks';
  weatherColor: number;
  /** 是否夜景模式（影响列车车灯与霓虹发光强度） */
  isNight: boolean;
}

export const LANE_WIDTH = 3.2;
export const LANE_X = [-LANE_WIDTH, 0, LANE_WIDTH] as const;

export const DIFFICULTIES: DifficultyProfile[] = [
  {
    id: 'breeze',
    name: '海风漫游',
    enTag: 'EASY · 休闲观景',
    summary: '3 格护盾 · 宽松节奏 · 适合欣赏五境风光',
    baseSpeed: 24,
    maxSpeed: 36,
    speedRampPer100m: 0.9,
    minPatternGap: 25,
    maxPatternGap: 33,
    movingTrainChance: 0.14,
    hearts: 3,
    scoreMultiplier: 1.0,
    goalScale: 0.85,
    accentHex: '#2dd4bf',
  },
  {
    id: 'rush',
    name: '地铁早高峰',
    enTag: 'NORMAL · 标准竞速',
    summary: '2 格护盾 · 经典地铁跑酷手感与平衡密度',
    baseSpeed: 30,
    maxSpeed: 46,
    speedRampPer100m: 1.25,
    minPatternGap: 20,
    maxPatternGap: 27,
    movingTrainChance: 0.28,
    hearts: 2,
    scoreMultiplier: 1.4,
    goalScale: 1.0,
    accentHex: '#fbbf24',
  },
  {
    id: 'turbo',
    name: '涡轮疾驰',
    enTag: 'HARD · 高压穿梭',
    summary: '2 格护盾 · 列车迎面飞驰 · 更长冲刺赛段',
    baseSpeed: 36,
    maxSpeed: 55,
    speedRampPer100m: 1.55,
    minPatternGap: 16.5,
    maxPatternGap: 23,
    movingTrainChance: 0.44,
    hearts: 2,
    scoreMultiplier: 2.0,
    goalScale: 1.2,
    accentHex: '#fb7185',
  },
  {
    id: 'apex',
    name: '羽翼极限',
    enTag: 'EXPERT · 零容错大师',
    summary: '1 格护盾 · 极速盲切 · 3.0x 得分倍率',
    baseSpeed: 42,
    maxSpeed: 64,
    speedRampPer100m: 1.85,
    minPatternGap: 14.5,
    maxPatternGap: 20,
    movingTrainChance: 0.56,
    hearts: 1,
    scoreMultiplier: 3.0,
    goalScale: 1.35,
    accentHex: '#c084fc',
  },
];

export const STAGES: StageDefinition[] = [
  {
    index: 0,
    id: 'coral-coast',
    code: 'STAGE 01',
    name: '碧海珊瑚栈桥',
    enName: 'Coral Pier Express',
    subtitle: '晴空白云下的跨海木栈高架，椰树、灯塔与白帆随浪轻晃',
    baseGoalMeters: 680,
    speedOffset: 0,
    cardGradient: 'linear-gradient(135deg, #0284c7 0%, #06b6d4 52%, #f59e0b 100%)',
    skyTop: 0x1685e5,
    skyHorizon: 0x99ecff,
    skyBottom: 0x0ea5c6,
    celestialColor: 0xfff5bd,
    celestialGlow: 0xffd166,
    celestialY: 36,
    celestialX: -28,
    fogColor: 0x8be2f7,
    fogNear: 55,
    fogFar: 215,
    ambientColor: 0xdcf7ff,
    ambientIntensity: 0.9,
    hemiSky: 0x7dd3fc,
    hemiGround: 0x0f766e,
    hemiIntensity: 0.8,
    sunColor: 0xfff4d6,
    sunIntensity: 1.45,
    trackDeckColor: 0xc29563,
    railColor: 0xdbeafe,
    sleeperColor: 0x7c4a24,
    trimColor: 0xf8fafc,
    groundColor: 0x0c88a8,
    groundSecondary: 0xf6d38b,
    trainBodyColor: 0x0ea5e9,
    trainStripeColor: 0xfef08a,
    trainRoofColor: 0xf1f5f9,
    barrierColor: 0xf97316,
    accentLightColor: 0x38bdf8,
    weatherKind: 'spray',
    weatherColor: 0xe0faff,
    isNight: false,
  },
  {
    index: 1,
    id: 'bamboo-valley',
    code: 'STAGE 02',
    name: '樱雾竹林山谷',
    enName: 'Sakura Bamboo Valley',
    subtitle: '晨雾缭绕的青石高架，千竿翠竹、绯红鸟居与飘落樱瓣交织',
    baseGoalMeters: 760,
    speedOffset: 2.0,
    cardGradient: 'linear-gradient(135deg, #065f46 0%, #10b981 48%, #f472b6 100%)',
    skyTop: 0x5f9ea0,
    skyHorizon: 0xfde2e4,
    skyBottom: 0xa7f3d0,
    celestialColor: 0xfff1f2,
    celestialGlow: 0xf9a8d4,
    celestialY: 28,
    celestialX: 24,
    fogColor: 0xdfeee6,
    fogNear: 48,
    fogFar: 195,
    ambientColor: 0xf1fcf6,
    ambientIntensity: 0.85,
    hemiSky: 0xfbcfe8,
    hemiGround: 0x166534,
    hemiIntensity: 0.85,
    sunColor: 0xffe8d6,
    sunIntensity: 1.25,
    trackDeckColor: 0x6b7280,
    railColor: 0xd1d5db,
    sleeperColor: 0x4b5563,
    trimColor: 0xdc2626,
    groundColor: 0x2d6a4f,
    groundSecondary: 0x52b788,
    trainBodyColor: 0x15803d,
    trainStripeColor: 0xf9a8d4,
    trainRoofColor: 0xe5e7eb,
    barrierColor: 0xe11d48,
    accentLightColor: 0xf472b6,
    weatherKind: 'petals',
    weatherColor: 0xffb7d5,
    isNight: false,
  },
  {
    index: 2,
    id: 'desert-canyon',
    code: 'STAGE 03',
    name: '赤霞峡谷铁路',
    enName: 'Crimson Canyon Rail',
    subtitle: '落日熔金的红岩大峡谷，仙人掌、风车水塔与石拱桥贯穿荒原',
    baseGoalMeters: 840,
    speedOffset: 4.0,
    cardGradient: 'linear-gradient(135deg, #9a3412 0%, #ea580c 52%, #facc15 100%)',
    skyTop: 0x5c1d3d,
    skyHorizon: 0xff944d,
    skyBottom: 0xd96b27,
    celestialColor: 0xffd166,
    celestialGlow: 0xff6b35,
    celestialY: 18,
    celestialX: 0,
    fogColor: 0xe98a50,
    fogNear: 50,
    fogFar: 205,
    ambientColor: 0xffd8be,
    ambientIntensity: 0.8,
    hemiSky: 0xfdba74,
    hemiGround: 0x7c2d12,
    hemiIntensity: 0.78,
    sunColor: 0xffa64d,
    sunIntensity: 1.65,
    trackDeckColor: 0x8b5a3c,
    railColor: 0xd6c7b2,
    sleeperColor: 0x4a2511,
    trimColor: 0xf59e0b,
    groundColor: 0xb8522a,
    groundSecondary: 0xd97736,
    trainBodyColor: 0x991b1b,
    trainStripeColor: 0xfbbf24,
    trainRoofColor: 0x451a03,
    barrierColor: 0xfacc15,
    accentLightColor: 0xfb923c,
    weatherKind: 'dust',
    weatherColor: 0xfed7aa,
    isNight: false,
  },
  {
    index: 3,
    id: 'aurora-glacier',
    code: 'STAGE 04',
    name: '极光冰川秘境',
    enName: 'Aurora Glacier Line',
    subtitle: '极夜星穹下的冰晶悬浮轨道，翡翠极光带、冰晶尖塔与雪松林闪耀',
    baseGoalMeters: 920,
    speedOffset: 6.0,
    cardGradient: 'linear-gradient(135deg, #0f172a 0%, #0284c7 48%, #34d399 100%)',
    skyTop: 0x050b1f,
    skyHorizon: 0x164e63,
    skyBottom: 0x0c4a6e,
    celestialColor: 0xe0f2fe,
    celestialGlow: 0x34d399,
    celestialY: 34,
    celestialX: 26,
    fogColor: 0x11364c,
    fogNear: 46,
    fogFar: 200,
    ambientColor: 0xa5f3fc,
    ambientIntensity: 0.68,
    hemiSky: 0x34d399,
    hemiGround: 0x1e3a8a,
    hemiIntensity: 0.75,
    sunColor: 0xbae6fd,
    sunIntensity: 1.15,
    trackDeckColor: 0x93c5fd,
    railColor: 0xe0f2fe,
    sleeperColor: 0x38bdf8,
    trimColor: 0x5eead4,
    groundColor: 0xdbeafe,
    groundSecondary: 0x7dd3fc,
    trainBodyColor: 0x1d4ed8,
    trainStripeColor: 0x67e8f9,
    trainRoofColor: 0xe0f2fe,
    barrierColor: 0x22d3ee,
    accentLightColor: 0x34d399,
    weatherKind: 'snow',
    weatherColor: 0xf0f9ff,
    isNight: true,
  },
  {
    index: 4,
    id: 'cyber-harbor',
    code: 'STAGE 05',
    name: '霓虹赛博港湾',
    enName: 'Neon Cyber Harbor',
    subtitle: '午夜摩天楼群之间的磁悬浮地铁线，全息灯牌、霓虹拱环与激光塔林',
    baseGoalMeters: 1020,
    speedOffset: 8.0,
    cardGradient: 'linear-gradient(135deg, #1e1b4b 0%, #7c3aed 48%, #ec4899 100%)',
    skyTop: 0x10082a,
    skyHorizon: 0x6d1b8a,
    skyBottom: 0x241452,
    celestialColor: 0xff7ad9,
    celestialGlow: 0x38bdf8,
    celestialY: 24,
    celestialX: -16,
    fogColor: 0x2a1454,
    fogNear: 52,
    fogFar: 220,
    ambientColor: 0xd8b4fe,
    ambientIntensity: 0.92,
    hemiSky: 0xf0abfc,
    hemiGround: 0x1e293b,
    hemiIntensity: 0.95,
    sunColor: 0x67e8f9,
    sunIntensity: 1.45,
    trackDeckColor: 0x28314d,
    railColor: 0x22d3ee,
    sleeperColor: 0x4f46e5,
    trimColor: 0xf43f5e,
    groundColor: 0x13193a,
    groundSecondary: 0x2e1065,
    trainBodyColor: 0x1e293b,
    trainStripeColor: 0xf472b6,
    trainRoofColor: 0x4338ca,
    barrierColor: 0xec4899,
    accentLightColor: 0x22d3ee,
    weatherKind: 'sparks',
    weatherColor: 0x67e8f9,
    isNight: true,
  },
];

export type PowerupKind = 'magnet' | 'boost' | 'shield';

export interface ActivePowerups {
  magnet: number;
  boost: number;
}

export interface RunStats {
  score: number;
  distance: number;
  stageDistance: number;
  stageGoal: number;
  coins: number;
  combo: number;
  maxCombo: number;
  hearts: number;
  maxHearts: number;
  stageIndex: number;
  speed: number;
  endless: boolean;
  powerups: ActivePowerups;
}
