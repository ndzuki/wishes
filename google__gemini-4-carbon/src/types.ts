export type WeaponKind = 'wing' | 'marlin' | 'wrench' | 'chain' | 'baton';

export interface WeaponSpec {
  id: WeaponKind;
  name: string;
  icon: string;
  damage: number;
  knockback: number;
  reach: number;
  maxUses: number; // -1 表示无限耐久
  cooldown: number;
  color: number;
}

export const WEAPONS: Record<WeaponKind, WeaponSpec> = {
  wing: {
    id: 'wing',
    name: '铁翼掌击',
    icon: '🪽',
    damage: 18,
    knockback: 4.5,
    reach: 2.35,
    maxUses: -1,
    cooldown: 0.36,
    color: 0xf4eee1,
  },
  marlin: {
    id: 'marlin',
    name: '冰冻旗鱼',
    icon: '🐟',
    damage: 34,
    knockback: 7.2,
    reach: 2.85,
    maxUses: 8,
    cooldown: 0.42,
    color: 0x3fa9f5,
  },
  wrench: {
    id: 'wrench',
    name: '重型管钳',
    icon: '🔧',
    damage: 44,
    knockback: 8.5,
    reach: 2.65,
    maxUses: 7,
    cooldown: 0.48,
    color: 0xd9412b,
  },
  chain: {
    id: 'chain',
    name: '船锚铁链',
    icon: '⛓️',
    damage: 38,
    knockback: 6.4,
    reach: 3.3,
    maxUses: 9,
    cooldown: 0.4,
    color: 0xb7c2cf,
  },
  baton: {
    id: 'baton',
    name: '高压电警棍',
    icon: '⚡',
    damage: 48,
    knockback: 9.2,
    reach: 2.75,
    maxUses: 6,
    cooldown: 0.4,
    color: 0x37d8ff,
  },
};

export interface BikeSpec {
  id: string;
  name: string;
  desc: string;
  price: number;
  topSpeed: number; // m/s 内部基准（显示 * 3.8 = km/h）
  accel: number;
  handling: number;
  armor: number;
  paintHex: number;
  trimHex: number;
}

export const BIKES: BikeSpec[] = [
  {
    id: 'rust-anchor',
    name: '锈锚 250',
    desc: '渔港改装二冲程街车，轻巧耐撞，新手街头斗殴首选。',
    price: 0,
    topSpeed: 64,
    accel: 30,
    handling: 26,
    armor: 100,
    paintHex: 0xd94e1f,
    trimHex: 0xe6c17a,
  },
  {
    id: 'chrome-gull',
    name: '镀铬暴鸥 600',
    desc: '长前叉美式巡航重机，车身稳如礁石，侧踹冲击力加成 25%。',
    price: 650,
    topSpeed: 74,
    accel: 35,
    handling: 28,
    armor: 135,
    paintHex: 0x246bce,
    trimHex: 0xeef3f8,
  },
  {
    id: 'hell-beak',
    name: '赤潮断喙 1000',
    desc: '双涡轮增压直线狂魔，喉囊氮气喷射推力狂暴。',
    price: 1400,
    topSpeed: 86,
    accel: 43,
    handling: 32,
    armor: 165,
    paintHex: 0xbd1928,
    trimHex: 0xffbf2e,
  },
];

export type BiomeTheme = 'coast' | 'canyon' | 'refinery';

export interface StageSpec {
  id: string;
  name: string;
  subtitle: string;
  theme: BiomeTheme;
  length: number; // 赛道总长（米）
  basePrize: number;
  trafficDensity: number;
  copAggro: number;
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  groundColor: number;
  roadColor: number;
  curveAmp: number;
  hillAmp: number;
}

export const STAGES: StageSpec[] = [
  {
    id: 'pelican-pier',
    name: '咸水栈道 101',
    subtitle: '阳光海岸公路 · 棕榈礁石与运鱼皮卡',
    theme: 'coast',
    length: 4200,
    basePrize: 500,
    trafficDensity: 0.75,
    copAggro: 0.5,
    skyTop: 0x1e64b8,
    skyHorizon: 0xffb66b,
    fogColor: 0xf4b67d,
    groundColor: 0xd9b37c,
    roadColor: 0x2a2d34,
    curveAmp: 34,
    hillAmp: 9,
  },
  {
    id: 'cactus-gulch',
    name: '红岩恶棍峡谷',
    subtitle: '66 号荒漠戈壁 · 仙人掌巨岩与起伏盲坡',
    theme: 'canyon',
    length: 5200,
    basePrize: 900,
    trafficDensity: 1.0,
    copAggro: 0.85,
    skyTop: 0x5c1f3a,
    skyHorizon: 0xff7033,
    fogColor: 0xe37644,
    groundColor: 0xb8522e,
    roadColor: 0x252326,
    curveAmp: 48,
    hillAmp: 15,
  },
  {
    id: 'rust-refinery',
    name: '黑油炼厂夜袭',
    subtitle: '午夜工业高架 · 炼油火炬、重卡洪流与狂暴铁警',
    theme: 'refinery',
    length: 6200,
    basePrize: 1500,
    trafficDensity: 1.3,
    copAggro: 1.2,
    skyTop: 0x0b1020,
    skyHorizon: 0x4b211a,
    fogColor: 0x281818,
    groundColor: 0x23262d,
    roadColor: 0x1c1f26,
    curveAmp: 58,
    hillAmp: 12,
  },
];

export interface RivalProfile {
  name: string;
  species: 'pelican' | 'albatross' | 'cormorant' | 'gull' | 'cop';
  jacketColor: number;
  beakColor: number;
  featherColor: number;
  bikeColor: number;
  weapon: WeaponKind;
  aggression: number;
  skill: number; // 速度系数 0.82 ~ 1.05
}

export const RIVAL_ROSTER: RivalProfile[] = [
  {
    name: '刀疤阿宽',
    species: 'pelican',
    jacketColor: 0x8c1d18,
    beakColor: 0xff9f1c,
    featherColor: 0xf0ece1,
    bikeColor: 0xb52b21,
    weapon: 'wrench',
    aggression: 0.88,
    skill: 0.99,
  },
  {
    name: '烂鳍老黑',
    species: 'cormorant',
    jacketColor: 0x1f242d,
    beakColor: 0xd98a2b,
    featherColor: 0x2d333d,
    bikeColor: 0x3b4454,
    weapon: 'chain',
    aggression: 0.92,
    skill: 0.96,
  },
  {
    name: '咸鱼疯婆罗莎',
    species: 'pelican',
    jacketColor: 0x9e2a7c,
    beakColor: 0xffae34,
    featherColor: 0xfaf5eb,
    bikeColor: 0xd43b9e,
    weapon: 'marlin',
    aggression: 0.8,
    skill: 0.94,
  },
  {
    name: '断锚信天翁杰克',
    species: 'albatross',
    jacketColor: 0x235789,
    beakColor: 0xf2bb29,
    featherColor: 0xe6ecf2,
    bikeColor: 0x1e78bd,
    weapon: 'chain',
    aggression: 0.72,
    skill: 1.01,
  },
  {
    name: '铁桶肥鸥比利',
    species: 'gull',
    jacketColor: 0x4f6d2a,
    beakColor: 0xf5a623,
    featherColor: 0xdde3ea,
    bikeColor: 0x628c2b,
    weapon: 'marlin',
    aggression: 0.65,
    skill: 0.89,
  },
  {
    name: '锈链阿飞',
    species: 'cormorant',
    jacketColor: 0x6e3b1e,
    beakColor: 0xe08f24,
    featherColor: 0x383533,
    bikeColor: 0xc96a24,
    weapon: 'wrench',
    aggression: 0.76,
    skill: 0.91,
  },
  {
    name: '狂风大嘴胡安',
    species: 'pelican',
    jacketColor: 0x2b6e5f,
    beakColor: 0xff8811,
    featherColor: 0xf7efe2,
    bikeColor: 0x239e85,
    weapon: 'wing',
    aggression: 0.6,
    skill: 0.86,
  },
];

export const COP_PROFILE: RivalProfile = {
  name: '铁喙巡警霍克',
  species: 'cop',
  jacketColor: 0x111622,
  beakColor: 0xffaa1d,
  featherColor: 0xf5f7fa,
  bikeColor: 0x151922,
  weapon: 'baton',
  aggression: 1.0,
  skill: 1.05,
};
