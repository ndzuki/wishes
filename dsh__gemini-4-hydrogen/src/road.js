// 赛道定义与伪 3D 路段生成
export const TRACK_THEMES = [
  {
    id: 0,
    name: '落日海岸',
    skyTop: '#1b1b4b',
    skyMid: '#9d3b63',
    skyBottom: '#ff9a52',
    sunColor: '#ffe066',
    grassLight: '#c8a96e',
    grassDark: '#b89658',
    roadLight: '#4b4e5a',
    roadDark: '#434652',
    rumbleLight: '#ef4444',
    rumbleDark: '#f8fafc',
    laneColor: '#facc15',
    propType: 'palm',
    lengthSegments: 620,
    enemyCount: 11,
    difficulty: 1.0,
  },
  {
    id: 1,
    name: '狂沙峡谷',
    skyTop: '#2b120e',
    skyMid: '#8a2c17',
    skyBottom: '#e76f2b',
    sunColor: '#ffd166',
    grassLight: '#d97736',
    grassDark: '#c46326',
    roadLight: '#524743',
    roadDark: '#473d39',
    rumbleLight: '#f59e0b',
    rumbleDark: '#1e293b',
    laneColor: '#fde047',
    propType: 'cactus',
    lengthSegments: 760,
    enemyCount: 13,
    difficulty: 1.25,
  },
  {
    id: 2,
    name: '霓虹高速',
    skyTop: '#050514',
    skyMid: '#180d36',
    skyBottom: '#4c1d95',
    sunColor: '#22d3ee',
    grassLight: '#111827',
    grassDark: '#0b0f19',
    roadLight: '#282c3d',
    roadDark: '#202433',
    rumbleLight: '#ec4899',
    rumbleDark: '#22d3ee',
    laneColor: '#38bdf8',
    propType: 'neon',
    lengthSegments: 880,
    enemyCount: 15,
    difficulty: 1.45,
  },
];

export const SEGMENT_LENGTH = 200;
export const ROAD_WIDTH = 2000;

export function buildTrack(themeIndex) {
  const theme = TRACK_THEMES[themeIndex] || TRACK_THEMES[0];
  const segments = [];
  const total = theme.lengthSegments;

  for (let i = 0; i < total; i++) {
    let curve = 0;
    let y = 0;

    // 弯道设计
    if (i > 40 && i < 110) curve = 1.8;
    else if (i > 140 && i < 210) curve = -2.4;
    else if (i > 250 && i < 320) curve = 2.8 * theme.difficulty;
    else if (i > 360 && i < 440) curve = -2.2 * theme.difficulty;
    else if (i > 480 && i < 560) curve = 2.1;
    else if (i > 600 && i < total - 50) curve = Math.sin(i * 0.045) * 2.5;

    // 起伏坡道
    if (i > 80 && i < 240) {
      y = Math.sin((i - 80) * 0.04) * 1400;
    } else if (i > 300 && i < 520) {
      y = Math.sin((i - 300) * 0.03) * 1800 * theme.difficulty;
    } else if (i > 560) {
      y = Math.cos((i - 560) * 0.035) * 1200;
    }

    const props = [];
    // 路边景物
    if (i % 5 === 0) {
      props.push({ type: theme.propType, offset: -1.35 - (i % 3) * 0.25 });
      props.push({ type: theme.propType, offset: 1.35 + ((i + 1) % 3) * 0.25 });
    }

    // 赛道内道具与障碍
    if (i > 35 && i < total - 30) {
      if (i % 45 === 0) {
        // 鱼干补给（回血 + 氮气）
        const lane = ((i * 17) % 140) / 100 - 0.7;
        props.push({ type: 'fish', offset: lane, collectible: true, collected: false });
      } else if (i % 78 === 0) {
        // 武器箱（咸鱼棒 / 铁链）
        const lane = ((i * 23) % 120) / 100 - 0.6;
        const weaponKind = i % 156 === 0 ? 'chain' : 'fishbat';
        props.push({ type: 'weapon', weaponKind, offset: lane, collectible: true, collected: false });
      } else if (i % 52 === 0 && themeIndex >= 1) {
        // 路障油桶
        const lane = ((i * 31) % 140) / 100 - 0.7;
        props.push({ type: 'barrel', offset: lane, hazard: true, hit: false });
      }
    }

    segments.push({
      index: i,
      p1: { world: { x: 0, y: i === 0 ? 0 : segments[i - 1].p2.world.y, z: i * SEGMENT_LENGTH }, screen: {} },
      p2: { world: { x: 0, y, z: (i + 1) * SEGMENT_LENGTH }, screen: {} },
      curve,
      props,
      dark: Math.floor(i / 3) % 2 === 1,
    });
  }

  return {
    theme,
    segments,
    totalLength: total * SEGMENT_LENGTH,
  };
}
