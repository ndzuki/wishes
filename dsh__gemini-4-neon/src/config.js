// 核心游戏常量、赛道主题、武器库与帮派对手定义

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

export const ROAD_WIDTH = 2200;
export const SEGMENT_LENGTH = 200;
export const RUMBLE_LENGTH = 3;
export const CAMERA_HEIGHT = 1050;
export const CAMERA_DEPTH = 0.84;
export const DRAW_DISTANCE = 175;
export const LANES = 4;

export const MAX_SPEED = 14800; // 单位/秒 (~265 km/h)
export const NITRO_MAX_SPEED = 18600; // (~335 km/h)
export const ACCEL = 5200;
export const BREAKING = -12500;
export const DECEL = -2400;
export const OFF_ROAD_DECEL = -7000;
export const OFF_ROAD_LIMIT = 5200;
export const CENTRIFUGAL = 0.34;

export const WEAPONS = [
  {
    id: 'chain',
    name: 'IRON CHAIN',
    damage: 34,
    reach: 0.44,
    knockback: 0.85,
    cooldown: 0.36,
    color: '#d9e3f0',
    bountyBonus: 120,
  },
  {
    id: 'crowbar',
    name: 'RED CROWBAR',
    damage: 44,
    reach: 0.40,
    knockback: 1.05,
    cooldown: 0.42,
    color: '#ff3b5c',
    bountyBonus: 160,
  },
  {
    id: 'fish',
    name: 'FROZEN TUNA',
    damage: 28,
    reach: 0.50,
    knockback: 1.35,
    cooldown: 0.32,
    color: '#5be7ff',
    bountyBonus: 200,
  },
  {
    id: 'beak',
    name: 'BEAK SLAM',
    damage: 38,
    reach: 0.36,
    knockback: 0.95,
    cooldown: 0.28,
    color: '#ffc43d',
    bountyBonus: 140,
  },
];

export const RIVAL_TYPES = [
  {
    id: 'gull',
    name: 'RAZOR GULL',
    hp: 70,
    speedFactor: 0.82,
    aggression: 0.45,
    jacketColor: '#2d9cdb',
    bikeColor: '#e63946',
    accentColor: '#f1faee',
    bounty: 250,
  },
  {
    id: 'boar',
    name: 'IRON BOAR',
    hp: 120,
    speedFactor: 0.78,
    aggression: 0.65,
    jacketColor: '#7f4f24',
    bikeColor: '#ff9f1c',
    accentColor: '#ffd166',
    bounty: 380,
  },
  {
    id: 'croco',
    name: 'VIPER CROCO',
    hp: 95,
    speedFactor: 0.88,
    aggression: 0.82,
    jacketColor: '#2a9d8f',
    bikeColor: '#7209b7',
    accentColor: '#80ed99',
    bounty: 450,
  },
];

export const TRACKS = [
  {
    id: 'sunset-coast',
    tag: 'STAGE 01 • MEDIUM CHAOS',
    name: 'SUNSET COAST HIGHWAY',
    desc: 'Palm-lined coastal blacktop, sweeping ocean curves, and furious gull gangs.',
    lengthKm: 6.0,
    segments: 1200,
    trafficCount: 28,
    rivalCount: 11,
    palette: {
      skyTop: '#1c1236',
      skyMid: '#9b2c52',
      skyBottom: '#ff8a3d',
      sun: '#ffe066',
      mountainFar: '#3d1d4f',
      mountainNear: '#271338',
      roadLight: '#4b4958',
      roadDark: '#413f4d',
      grassLight: '#c97b3e',
      grassDark: '#b26832',
      rumbleLight: '#ff4d4d',
      rumbleDark: '#f4f1de',
      lane: '#ffd166',
      propStyle: 'coast',
    },
  },
  {
    id: 'red-rock',
    tag: 'STAGE 02 • HIGH CHAOS',
    name: 'RED ROCK CANYON',
    desc: 'Steep desert crests, blind S-curves, oil slicks, and armored Iron Boars.',
    lengthKm: 7.2,
    segments: 1440,
    trafficCount: 36,
    rivalCount: 11,
    palette: {
      skyTop: '#291528',
      skyMid: '#b53f2a',
      skyBottom: '#f4a261',
      sun: '#fff1a8',
      mountainFar: '#6d2e2a',
      mountainNear: '#4a1d1f',
      roadLight: '#524949',
      roadDark: '#473e3e',
      grassLight: '#c85a32',
      grassDark: '#ab4726',
      rumbleLight: '#ffd166',
      rumbleDark: '#1d1a1f',
      lane: '#fff3b0',
      propStyle: 'canyon',
    },
  },
  {
    id: 'midnight-neon',
    tag: 'STAGE 03 • MAXIMUM FURY',
    name: 'MIDNIGHT NEON STRIP',
    desc: 'High-speed night expressway, dense traffic, and Officer Hound on full alert.',
    lengthKm: 8.4,
    segments: 1680,
    trafficCount: 46,
    rivalCount: 11,
    palette: {
      skyTop: '#060714',
      skyMid: '#151238',
      skyBottom: '#3c1361',
      sun: '#ff2e93',
      mountainFar: '#160d30',
      mountainNear: '#0d0721',
      roadLight: '#282738',
      roadDark: '#212030',
      grassLight: '#141326',
      grassDark: '#0f0e1e',
      rumbleLight: '#2de2e6',
      rumbleDark: '#ff2e93',
      lane: '#2de2e6',
      propStyle: 'neon',
    },
  },
];
