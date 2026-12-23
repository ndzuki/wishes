// 2.5D 伪 3D 分段式公路生成与透视投影工具

import {
  CANVAS_W,
  CANVAS_H,
  ROAD_WIDTH,
  SEGMENT_LENGTH,
  RUMBLE_LENGTH,
  CAMERA_DEPTH,
} from './config.js';

function easeIn(a, b, pct) {
  return a + (b - a) * pct * pct;
}

function easeInOut(a, b, pct) {
  return a + (b - a) * (-Math.cos(pct * Math.PI) / 2 + 0.5);
}

export function projectPoint(p, camX, camY, camZ) {
  p.camera.x = (p.world.x || 0) - camX;
  p.camera.y = (p.world.y || 0) - camY;
  p.camera.z = (p.world.z || 0) - camZ;
  const z = Math.max(1, p.camera.z);
  p.screen.scale = CAMERA_DEPTH / z;
  p.screen.x = Math.round(CANVAS_W / 2 + p.screen.scale * p.camera.x * (CANVAS_W / 2));
  p.screen.y = Math.round(CANVAS_H / 2 - p.screen.scale * p.camera.y * (CANVAS_H / 2));
  p.screen.w = Math.round(p.screen.scale * ROAD_WIDTH * (CANVAS_W / 2));
}

export function buildRoad(track) {
  const segments = [];
  const total = track.segments;
  const pal = track.palette;

  const addSegment = (curve, y) => {
    const n = segments.length;
    const prevY = n > 0 ? segments[n - 1].p2.world.y : 0;
    const isLight = Math.floor(n / RUMBLE_LENGTH) % 2 === 0;
    segments.push({
      index: n,
      p1: {
        world: { x: 0, y: prevY, z: n * SEGMENT_LENGTH },
        camera: {},
        screen: {},
      },
      p2: {
        world: { x: 0, y, z: (n + 1) * SEGMENT_LENGTH },
        camera: {},
        screen: {},
      },
      curve,
      color: {
        road: isLight ? pal.roadLight : pal.roadDark,
        grass: isLight ? pal.grassLight : pal.grassDark,
        rumble: isLight ? pal.rumbleLight : pal.rumbleDark,
        lane: isLight ? pal.lane : null,
      },
      props: [],
      feature: null, // 'nitro' | 'oil' | 'crate'
      featureX: 0,
      featureUsed: false,
    });
  };

  const addRoadSection = (enter, hold, leave, curve, hillHeight) => {
    const startY = segments.length > 0 ? segments[segments.length - 1].p2.world.y : 0;
    const endY = startY + hillHeight * SEGMENT_LENGTH;
    const sectionTotal = enter + hold + leave;
    for (let n = 0; n < enter; n++) {
      addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / sectionTotal));
    }
    for (let n = 0; n < hold; n++) {
      addSegment(curve, easeInOut(startY, endY, (enter + n) / sectionTotal));
    }
    for (let n = 0; n < leave; n++) {
      addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / sectionTotal));
    }
  };

  // 起跑直道
  addRoadSection(15, 25, 15, 0, 0);

  // 根据赛道风格程序化拼接弯道与起伏坡度
  let seed = track.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 31, 1337);
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  while (segments.length < total - 90) {
    const enter = 18 + Math.floor(rand() * 18);
    const hold = 25 + Math.floor(rand() * 40);
    const leave = 18 + Math.floor(rand() * 18);

    const curveRoll = rand();
    let curve = 0;
    if (curveRoll < 0.35) curve = -(2.2 + rand() * 3.6);
    else if (curveRoll < 0.7) curve = 2.2 + rand() * 3.6;
    else curve = 0;

    if (track.id === 'red-rock') curve *= 1.18;
    if (track.id === 'midnight-neon') curve *= 1.1;

    const hillRoll = rand();
    let hill = 0;
    if (hillRoll < 0.33) hill = 18 + rand() * 26;
    else if (hillRoll < 0.66) hill = -(18 + rand() * 26);

    if (track.id === 'red-rock') hill *= 1.35;

    addRoadSection(enter, hold, leave, curve, hill);
  }

  // 终点冲刺直道
  while (segments.length < total) {
    addSegment(0, segments[segments.length - 1].p2.world.y * 0.96);
  }

  // 布置路边景物与路面互动元素
  const propStyle = pal.propStyle;
  for (let i = 10; i < segments.length - 10; i++) {
    const seg = segments[i];

    // 路边周期性景物
    if (i % 7 === 0) {
      const side = (i % 14 === 0) ? -1 : 1;
      const offset = side * (1.28 + rand() * 0.65);
      let kind = 'palm';
      if (propStyle === 'canyon') kind = rand() < 0.6 ? 'cactus' : 'rock';
      else if (propStyle === 'neon') kind = rand() < 0.72 ? 'neonpost' : 'billboard';
      else kind = rand() < 0.75 ? 'palm' : 'billboard';

      seg.props.push({ kind, offset, scale: 0.85 + rand() * 0.45 });
    }

    // 另一侧偶发路牌或灯柱
    if (i % 19 === 0) {
      const side = rand() < 0.5 ? -1 : 1;
      seg.props.push({
        kind: propStyle === 'neon' ? 'neonpost' : 'sign',
        offset: side * 1.22,
        scale: 1,
      });
    }

    // 路面功能区：氮气加速带、油污、武器补给箱
    if (i > 60 && i < segments.length - 80 && i % 55 === 0) {
      const r = rand();
      if (r < 0.38) {
        seg.feature = 'nitro';
        seg.featureX = (rand() - 0.5) * 1.25;
      } else if (r < 0.72) {
        seg.feature = 'crate';
        seg.featureX = (rand() - 0.5) * 1.3;
      } else {
        seg.feature = 'oil';
        seg.featureX = (rand() - 0.5) * 1.2;
      }
    }
  }

  return {
    segments,
    trackLength: segments.length * SEGMENT_LENGTH,
  };
}
