import * as THREE from 'three';
import { BIKE } from './bicycle.js';
import {
  TAU,
  vec,
  mesh,
  tubeMesh,
  taperedTube,
  taperedTubeGeometry,
  createCurve,
  spiralPoints,
  petalPoints,
  createFeather,
  clamp01,
} from './utils.js';

const DEG = Math.PI / 180;

function placeFeather(parent, materials, def) {
  const feather = createFeather({
    length: def.length,
    width: def.width,
    materials,
    ridge: def.ridge !== false,
    cast: def.cast !== false,
  });
  feather.position.set(def.x, def.y, def.z ?? 0);
  feather.rotation.set((def.rx ?? 0) * DEG, (def.ry ?? 0) * DEG, (def.angle ?? 0) * DEG);
  parent.add(feather);
  return feather;
}

// ---------- 躯体与表面描金 ----------

const BODY = {
  a: 0.64,
  b: 0.705,
  c: 0.5,
  center: vec(-0.22, 2.38, 0),
  tilt: -0.16,
};

function pearFactor(v) {
  return 1 - 0.1 * v - 0.04 * v * v;
}

function bodyPoint(u, v, side, offset = 0.018) {
  const pear = pearFactor(v);
  const w = Math.sqrt(Math.max(0, 1 - u * u - v * v));
  return vec(
    u * BODY.a * pear,
    v * BODY.b,
    side * (BODY.c * pear * w + offset),
  );
}

function buildBody(materials) {
  const group = new THREE.Group();
  group.position.copy(BODY.center);
  group.rotation.z = BODY.tilt;

  const geometry = new THREE.SphereGeometry(1, 96, 72);
  const pos = geometry.attributes.position;
  const tmp = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    tmp.fromBufferAttribute(pos, i);
    const pear = pearFactor(tmp.y);
    pos.setXYZ(i, tmp.x * BODY.a * pear, tmp.y * BODY.b, tmp.z * BODY.c * pear);
  }
  geometry.computeVertexNormals();
  const body = mesh(geometry, materials.porcelain);
  group.add(body);

  // 贴近胸腹的微小起伏，让轮廓不像一个完美的鸡蛋。
  const surfaceTube = (parent, uv, side, { closed = false, radius = 0.0105, offset = 0.018, material = materials.goldBright } = {}) => {
    const pts = uv.map(([u, v]) => bodyPoint(u, v, side, offset));
    const curve = createCurve(pts, closed, 0.5);
    const tube = mesh(
      new THREE.TubeGeometry(curve, Math.max(24, uv.length * 2), radius, 7, closed),
      material,
      { cast: false, receive: false },
    );
    parent.add(tube);
    return tube;
  };

  const buildSide = (side) => {
    const g = new THREE.Group();

    // 六瓣团花。
    const fu = -0.07;
    const fv = 0.03;
    const petalR = 0.255;
    for (let k = 0; k < 6; k += 1) {
      const baseAngle = (k / 6) * TAU + Math.PI / 6;
      const uv = [];
      for (let i = 0; i <= 30; i += 1) {
        const t = i / 30;
        const r = petalR * Math.pow(Math.sin(Math.PI * t), 0.82);
        const a = baseAngle + 0.5 * Math.sin(TAU * t);
        uv.push([fu + Math.cos(a) * r, fv + Math.sin(a) * r]);
      }
      surfaceTube(g, uv, side, { radius: 0.011, offset: 0.02 });
      const tip = bodyPoint(fu + Math.cos(baseAngle) * petalR, fv + Math.sin(baseAngle) * petalR, side, 0.03);
      const pearl = mesh(new THREE.SphereGeometry(0.018, 12, 8), materials.pearl, { cast: false, receive: false });
      pearl.position.copy(tip);
      g.add(pearl);
    }

    // 花心红宝石。
    const heart = mesh(new THREE.SphereGeometry(0.05, 24, 16), materials.gold, { cast: false });
    heart.position.copy(bodyPoint(fu, fv, side, 0.025));
    g.add(heart);
    const centerJewel = mesh(new THREE.SphereGeometry(0.032, 18, 12), materials.ruby, { cast: false });
    centerJewel.position.copy(bodyPoint(fu, fv, side, 0.065));
    centerJewel.scale.z = 0.6;
    g.add(centerJewel);

    // 攀在身侧的卷草。
    const scrolls = [
      { cx: -0.5, cy: -0.23, rStart: 0.025, rEnd: 0.22, turns: 1.65, phase: 0.6, dir: 1 },
      { cx: 0.43, cy: 0.25, rStart: 0.02, rEnd: 0.15, turns: 1.5, phase: 2.0, dir: -1 },
      { cx: 0.35, cy: -0.42, rStart: 0.016, rEnd: 0.105, turns: 1.25, phase: 1.1, dir: 1 },
    ];
    for (const s of scrolls) {
      surfaceTube(g, spiralPoints({ ...s, segments: 60 }), side, { radius: 0.0105, offset: 0.02 });
    }

    // 枝蔓与叶片。
    const stems = [
      [[-0.2, 0.1], [-0.3, -0.02], [-0.39, -0.13]],
      [[0.08, 0.15], [0.2, 0.19], [0.32, 0.22]],
      [[0.02, -0.11], [0.13, -0.27], [0.26, -0.37]],
      [[-0.44, -0.41], [-0.4, -0.5], [-0.28, -0.52]],
    ];
    for (const stem of stems) {
      surfaceTube(g, stem, side, { radius: 0.009, offset: 0.018 });
    }
    const leaves = [
      [-0.27, 0.11, 2.35, 0.085],
      [-0.15, -0.2, -2.2, 0.075],
      [0.23, 0.05, 0.3, 0.075],
      [0.21, -0.33, -0.8, 0.07],
      [-0.48, -0.43, 1.5, 0.065],
    ];
    for (const [cx, cy, angle, radius] of leaves) {
      const uv = petalPoints({ cx, cy, angle, radius, width: 0.62, segments: 26 }).map(
        ([u, v]) => [u, v],
      );
      surfaceTube(g, uv, side, { closed: true, radius: 0.0085, offset: 0.022, material: materials.goldSatin });
    }

    // 两滴垂在腹部的小金珠。
    for (const [u, v] of [[-0.32, -0.5], [0.07, -0.55]]) {
      const drop = mesh(new THREE.SphereGeometry(0.022, 14, 10), materials.goldBright, { cast: false });
      drop.position.copy(bodyPoint(u, v, side, 0.035));
      g.add(drop);
    }

    return g;
  };

  group.add(buildSide(1), buildSide(-1));
  return group;
}

function buildTail(materials) {
  const group = new THREE.Group();
  const angles = [199, 205, 211, 216, 222, 228, 234];
  const lengths = [0.58, 0.66, 0.73, 0.78, 0.74, 0.66, 0.56];
  const widths = [0.145, 0.165, 0.18, 0.19, 0.18, 0.165, 0.145];
  for (let i = 0; i < 7; i += 1) {
    const offset = i - 3;
    placeFeather(group, materials, {
      x: -0.62 - Math.abs(offset) * 0.02,
      y: 2.35 - Math.abs(offset) * 0.022,
      z: offset * 0.048,
      angle: angles[i],
      ry: -offset * 10,
      rx: offset * 4,
      length: lengths[i],
      width: widths[i],
    });
  }
  return group;
}

function buildNeck(materials) {
  const group = new THREE.Group();
  const points = [
    [0.07, 2.72, 0],
    [0.025, 2.95, 0.012],
    [-0.005, 3.17, 0.018],
    [0.065, 3.36, 0.015],
    [0.245, 3.5, 0.008],
    [0.46, 3.565, 0],
  ];
  const neck = taperedTube(
    points,
    (t) => 0.25 - 0.13 * t + 0.016 * Math.sin(Math.PI * t),
    (t) => 0.24 - 0.125 * t + 0.014 * Math.sin(Math.PI * t),
    materials.porcelain,
    { tubularSegments: 64, radialSegments: 28 },
  );
  group.add(neck);

  // 颈根的羽领，让脖子与躯干自然衔接。
  const ruff = [
    { x: 0.09, y: 2.86, z: 0.25, angle: 276, len: 0.27, w: 0.14 },
    { x: 0.03, y: 2.82, z: 0.3, angle: 255, len: 0.33, w: 0.16 },
    { x: -0.05, y: 2.84, z: 0.22, angle: 238, len: 0.3, w: 0.15 },
    { x: 0.12, y: 2.83, z: 0.16, angle: 292, len: 0.24, w: 0.13 },
    { x: -0.1, y: 2.86, z: 0.05, angle: 222, len: 0.28, w: 0.14 },
  ];
  for (const f of ruff) {
    placeFeather(group, materials, {
      x: f.x,
      y: f.y,
      z: f.z,
      angle: f.angle,
      length: f.len,
      width: f.w,
      ry: 12,
    });
  }

  // 颈间的鎏金项圈与胸针。
  for (const [y, radius, tube, material, x] of [
    [3.055, 0.232, 0.022, materials.gold, 0.005],
    [3.095, 0.218, 0.008, materials.goldBright, 0.0],
  ]) {
    const ring = mesh(new THREE.TorusGeometry(radius, tube, 12, 80), material, { cast: false });
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, y, 0.015);
    group.add(ring);
  }
  const brooch = new THREE.Group();
  brooch.position.set(0.008, 3.0, 0.248);
  brooch.rotation.y = 0.03;
  brooch.add(mesh(new THREE.TorusGeometry(0.06, 0.014, 10, 36), materials.gold, { cast: false }));
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU + Math.PI / 6;
    const petal = mesh(new THREE.SphereGeometry(0.018, 12, 8), materials.goldBright, { cast: false });
    petal.position.set(Math.cos(a) * 0.074, Math.sin(a) * 0.074, 0);
    petal.scale.set(1.6, 0.75, 0.5);
    petal.rotation.z = a;
    brooch.add(petal);
  }
  const broochJewel = mesh(new THREE.SphereGeometry(0.035, 20, 14), materials.ruby, { cast: false });
  broochJewel.position.z = 0.018;
  broochJewel.scale.z = 0.65;
  brooch.add(broochJewel);
  group.add(brooch);

  return { group, brooch };
}

function buildPouchSurface(mouthCurve, { depth, width, sSeg = 46, vSeg = 40 }) {
  const swell = (s) => Math.pow(Math.sin(Math.PI * clamp01(s)), 0.76);

  const pointAt = (s, phi) => {
    const P = mouthCurve.getPointAt(clamp01(s));
    const k = swell(s);
    let d = depth * k;
    let w = width * Math.pow(swell(s), 0.92);
    const wrinkle = 1 + 0.035 * Math.sin(phi * 3 + s * 11) * Math.sin(Math.PI * s);
    w *= wrinkle;
    d *= 1 + 0.016 * Math.sin(phi * 4 - s * 8) * Math.sin(Math.PI * s);
    return vec(
      P.x + 0.012 * Math.sin(phi) * w * Math.sin(Math.PI * s),
      P.y - (d * (1 - Math.cos(phi))) / 2,
      w * Math.sin(phi),
    );
  };

  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= sSeg; i += 1) {
    const s = i / sSeg;
    for (let j = 0; j <= vSeg; j += 1) {
      const phi = (j / vSeg) * TAU;
      const p = pointAt(s, phi);
      positions.push(p.x, p.y, p.z);
      uvs.push(s, j / vSeg);
    }
  }
  for (let i = 0; i < sSeg; i += 1) {
    for (let j = 0; j < vSeg; j += 1) {
      const a = i * (vSeg + 1) + j;
      const b = (i + 1) * (vSeg + 1) + j;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return { geometry, pointAt };
}

function buildCrown(materials) {
  const group = new THREE.Group();
  group.position.set(0, 0.198, -0.004);
  group.rotation.z = 0.1;
  group.rotation.x = -0.04;

  const bandMat = materials.gold;
  const band = mesh(new THREE.CylinderGeometry(0.172, 0.155, 0.082, 44, 1, true), bandMat, {
    cast: false,
  });
  group.add(band);

  for (const [y, radius, tube, material] of [
    [-0.042, 0.158, 0.018, materials.gold],
    [0.042, 0.175, 0.02, materials.goldBright],
    [0.005, 0.166, 0.007, materials.goldSatin],
  ]) {
    const ring = mesh(new THREE.TorusGeometry(radius, tube, 10, 56), material, {
      cast: false,
      receive: false,
    });
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    group.add(ring);
  }

  // 王冠的六枚叶形尖饰与珠顶。
  const spikeShape = new THREE.Shape();
  spikeShape.moveTo(0, 0);
  spikeShape.bezierCurveTo(0.05, 0.04, 0.066, 0.115, 0, 0.19);
  spikeShape.bezierCurveTo(-0.066, 0.115, -0.05, 0.04, 0, 0);
  const spikeGeo = new THREE.ExtrudeGeometry(spikeShape, {
    depth: 0.022,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.009,
    bevelSize: 0.01,
    bevelSegments: 2,
    curveSegments: 10,
  });
  spikeGeo.translate(0, 0, -0.011);
  for (let k = 0; k < 6; k += 1) {
    const a = (k / 6) * TAU + Math.PI / 6;
    const holder = new THREE.Group();
    holder.position.set(Math.cos(a) * 0.146, 0.032, Math.sin(a) * 0.146);
    holder.rotation.y = Math.PI / 2 - a;
    const leaf = mesh(spikeGeo, k % 2 === 0 ? materials.goldBright : materials.gold, {
      cast: false,
      receive: false,
    });
    leaf.scale.set(1.15, 1 + (k % 2) * 0.14, 1);
    holder.add(leaf);
    // 叶面上的金线叶脉。
    const vein = mesh(new THREE.TorusGeometry(0.026, 0.006, 6, 18, Math.PI * 1.45), materials.goldSatin, {
      cast: false,
      receive: false,
    });
    vein.position.set(0, 0.095, 0.026);
    vein.rotation.z = Math.PI * 0.78;
    holder.add(vein);
    group.add(holder);

    const pearl = mesh(new THREE.SphereGeometry(0.027, 16, 12), materials.pearl, {
      cast: false,
      receive: false,
    });
    pearl.position.set(
      Math.cos(a) * 0.146,
      0.226 + (k % 2) * 0.028,
      Math.sin(a) * 0.146,
    );
    group.add(pearl);
  }

  // 正面的鸢尾花饰与红宝石。
  for (const [offset, height, radius, tube, material] of [
    [0, 0.2, 0.1, 0.02, materials.gold],
    [-0.08, 0.15, 0.085, 0.016, materials.goldBright],
    [0.08, 0.15, 0.085, 0.016, materials.goldBright],
  ]) {
    const pts = [];
    for (let i = 0; i <= 24; i += 1) {
      const t = i / 24;
      const r = radius * Math.sin(Math.PI * t);
      const a = Math.PI / 2 + offset * 2.6 + 0.35 * Math.sin(TAU * t);
      pts.push(vec(Math.cos(a) * r, 0.06 + Math.sin(a) * r + height * 0.15, 0.158));
    }
    group.add(
      tubeMesh(pts, tube, material, {
        closed: false,
        tubularSegments: 32,
        radialSegments: 8,
        cast: false,
      }),
    );
  }
  const jewel = mesh(new THREE.SphereGeometry(0.036, 20, 14), materials.ruby, { cast: false });
  jewel.position.set(0, 0.012, 0.172);
  jewel.scale.z = 0.6;
  group.add(jewel);

  return group;
}

function buildHead(materials) {
  const head = new THREE.Group();
  head.position.set(0.6, 3.58, 0);
  head.rotation.y = 0.075;

  const skull = mesh(new THREE.SphereGeometry(1, 72, 52), materials.porcelain);
  skull.scale.set(0.258, 0.245, 0.225);
  head.add(skull);

  // 脸颊靠近喙根的一小片暖色羽毛。
  for (const sign of [1, -1]) {
    const cheek = mesh(new THREE.SphereGeometry(0.11, 24, 16), materials.feather, { cast: false });
    cheek.position.set(0.115, -0.035, sign * 0.15);
    cheek.scale.set(1.15, 0.8, 0.36);
    cheek.rotation.y = sign * 0.32;
    head.add(cheek);
  }

  // 眼睛：金环、黑曜石眼珠、一点高光与上眼睑。
  for (const sign of [1, -1]) {
    const z = sign;
    const orbital = mesh(new THREE.TorusGeometry(0.069, 0.017, 12, 44), materials.gold, {
      cast: false,
      receive: false,
    });
    orbital.position.set(0.078, 0.04, z * 0.207);
    head.add(orbital);

    const eyeball = mesh(new THREE.SphereGeometry(0.056, 28, 20), materials.eye, {
      cast: false,
      receive: false,
    });
    eyeball.position.set(0.078, 0.04, z * 0.222);
    eyeball.scale.z = 0.58;
    head.add(eyeball);

    const glint = mesh(new THREE.SphereGeometry(0.014, 14, 10), materials.eyeGlint, {
      cast: false,
      receive: false,
    });
    glint.position.set(0.095, 0.06, z * 0.258);
    head.add(glint);

    const catchlight = mesh(new THREE.SphereGeometry(0.006, 10, 8), materials.eyeGlint, {
      cast: false,
      receive: false,
    });
    catchlight.position.set(0.064, 0.019, z * 0.256);
    head.add(catchlight);

    const browPts = [
      vec(-0.004, 0.088, z * 0.208),
      vec(0.07, 0.118, z * 0.228),
      vec(0.15, 0.088, z * 0.196),
    ];
    head.add(
      tubeMesh(browPts, 0.0115, materials.goldSatin, {
        tubularSegments: 24,
        radialSegments: 8,
        cast: false,
      }),
    );

    // 眼下的笑纹。
    const smilePts = [
      vec(0.028, 0.0, z * 0.214),
      vec(0.078, -0.028, z * 0.222),
      vec(0.128, -0.008, z * 0.198),
    ];
    head.add(
      tubeMesh(smilePts, 0.006, materials.goldBright, {
        tubularSegments: 18,
        radialSegments: 6,
        cast: false,
      }),
    );
  }

  // 后脑的三根冠羽。
  for (const [i, def] of [
    { x: -0.14, y: 0.11, z: 0.075, angle: 163, length: 0.28, width: 0.085 },
    { x: -0.17, y: 0.07, z: -0.005, angle: 171, length: 0.34, width: 0.095 },
    { x: -0.16, y: 0.02, z: -0.08, angle: 179, length: 0.29, width: 0.085 },
  ].entries()) {
    placeFeather(head, materials, {
      ...def,
      ry: -10 + i * 9,
    });
  }

  head.add(buildCrown(materials));

  // ---- 喙 ----
  const bill = new THREE.Group();
  head.add(bill);

  const upperCurve = createCurve([
    [0.155, 0.075, 0],
    [0.35, 0.058, 0],
    [0.61, -0.024, 0],
    [0.87, -0.158, 0],
    [1.05, -0.272, 0],
    [1.125, -0.365, 0],
  ]);
  const upperN = (t) => 0.02 + 0.14 * Math.pow(1 - t, 1.25);
  const upperB = (t) => 0.02 + 0.17 * Math.pow(1 - t, 1.45);
  const upper = mesh(taperedTubeGeometry(upperCurve, upperN, upperB, 64, 24), materials.beak);
  bill.add(upper);

  // 上喙的鎏金脊线与鼻孔。
  const ridgePts = [];
  for (let i = 0; i <= 28; i += 1) {
    const t = 0.08 + Math.min(0.82, i / 28 * 0.82);
    const P = upperCurve.getPointAt(t);
    ridgePts.push(vec(P.x, P.y + upperN(t) * 0.9 + 0.008, 0.006));
  }
  bill.add(
    tubeMesh(ridgePts, 0.0105, materials.goldBright, {
      tubularSegments: 48,
      radialSegments: 8,
      cast: false,
    }),
  );
  for (const sign of [1, -1]) {
    const nostril = mesh(new THREE.SphereGeometry(0.017, 14, 10), materials.goldDark, {
      cast: false,
      receive: false,
    });
    nostril.position.set(0.38, 0.088, sign * 0.078);
    nostril.scale.set(1.7, 0.6, 0.45);
    bill.add(nostril);
  }
  // 喙尖的一抹深色勾边。
  const hook = mesh(new THREE.SphereGeometry(0.032, 16, 12), materials.goldDark, {
    cast: false,
    receive: false,
  });
  hook.position.set(1.13, -0.365, 0);
  hook.scale.set(0.75, 1.25, 0.85);
  bill.add(hook);

  // 下喙。
  const lowerCurve = createCurve([
    [0.17, -0.068, 0],
    [0.4, -0.088, 0],
    [0.68, -0.163, 0],
    [0.92, -0.262, 0],
    [1.085, -0.35, 0],
    [1.12, -0.365, 0],
  ]);
  const lower = mesh(
    taperedTubeGeometry(
      lowerCurve,
      (t) => 0.018 + 0.045 * Math.pow(1 - t, 1.15),
      (t) => 0.02 + 0.075 * Math.pow(1 - t, 1.3),
      48,
      16,
    ),
    materials.beakDeep,
  );
  bill.add(lower);

  // 标志性的喉囊。
  const mouthCurve = createCurve([
    [0.18, -0.075, 0],
    [0.36, -0.078, 0],
    [0.58, -0.128, 0],
    [0.82, -0.228, 0],
    [1.0, -0.31, 0],
    [1.09, -0.355, 0],
  ]);
  const pouch = buildPouchSurface(mouthCurve, { depth: 0.45, width: 0.275 });
  const pouchMesh = mesh(pouch.geometry, materials.pouch);
  bill.add(pouchMesh);

  // 喉囊上的金色叶脉。
  for (const phi of [1.08, 1.42, 1.78, 2.2]) {
    const pts = [];
    for (let i = 0; i <= 34; i += 1) {
      const s = 0.11 + (i / 34) * 0.78;
      const p = pouch.pointAt(s, phi);
      pts.push(vec(p.x, p.y - 0.003, p.z + Math.sign(p.z) * 0.007));
    }
    bill.add(
      tubeMesh(pts, phi === 1.42 ? 0.011 : 0.008, materials.goldBright, {
        tubularSegments: 44,
        radialSegments: 6,
        cast: false,
      }),
    );
  }
  // 紧贴上下喙的金色缝线。
  const seamPts = [];
  for (let i = 0; i <= 32; i += 1) {
    const s = 0.03 + (i / 32) * 0.93;
    const P = mouthCurve.getPointAt(s);
    seamPts.push(vec(P.x, P.y + 0.004, 0));
  }
  bill.add(
    tubeMesh(seamPts, 0.017, materials.gold, {
      tubularSegments: 44,
      radialSegments: 8,
      cast: false,
    }),
  );

  return head;
}

// ---------- 羽翼 ----------

function buildNearWing(materials) {
  const group = new THREE.Group();

  const arm = taperedTube(
    [
      [-0.08, 2.72, 0.43],
      [0.12, 2.62, 0.51],
      [0.35, 2.42, 0.49],
      [0.52, 2.21, 0.43],
      [0.5, 2.075, 0.39],
      [0.37, 2.02, 0.375],
    ],
    (t) => 0.07 + 0.095 * Math.pow(1 - t, 1.15),
    (t) => 0.07 + 0.105 * Math.pow(1 - t, 1.15),
    materials.feather,
    { tubularSegments: 48, radialSegments: 22 },
  );
  group.add(arm);

  // 翼臂上缘的短羽，顺着臂膀指向车把，打破光滑管状轮廓。
  const topScales = [
    { x: 0.01, y: 2.685, z: 0.595, angle: -39, ry: -4, length: 0.2, width: 0.095 },
    { x: 0.14, y: 2.6, z: 0.61, angle: -38, ry: 0, length: 0.22, width: 0.1 },
    { x: 0.27, y: 2.5, z: 0.605, angle: -40, ry: 4, length: 0.22, width: 0.1 },
    { x: 0.39, y: 2.37, z: 0.575, angle: -44, ry: 8, length: 0.2, width: 0.095 },
    { x: 0.48, y: 2.23, z: 0.52, angle: -52, ry: 10, length: 0.17, width: 0.085 },
  ];
  for (const f of topScales) placeFeather(group, materials, f);

  // 长飞羽，自前臂向后下方铺开。
  const primaries = [
    { x: 0.39, y: 2.33, z: 0.41, angle: 186, ry: -8, length: 0.62, width: 0.17 },
    { x: 0.44, y: 2.26, z: 0.395, angle: 195, ry: -5, length: 0.68, width: 0.185 },
    { x: 0.48, y: 2.19, z: 0.38, angle: 204, ry: -2, length: 0.71, width: 0.195 },
    { x: 0.5, y: 2.12, z: 0.36, angle: 213, ry: 2, length: 0.66, width: 0.185 },
    { x: 0.49, y: 2.06, z: 0.35, angle: 222, ry: 6, length: 0.58, width: 0.17 },
  ];
  for (const f of primaries) placeFeather(group, materials, f);

  // 覆羽，叠在翼臂外侧，形成第二层光泽。
  const coverts = [
    { x: 0.015, y: 2.66, z: 0.545, angle: 197, ry: -12, length: 0.34, width: 0.135 },
    { x: 0.11, y: 2.58, z: 0.565, angle: 200, ry: -8, length: 0.39, width: 0.145 },
    { x: 0.22, y: 2.48, z: 0.55, angle: 203, ry: -4, length: 0.41, width: 0.15 },
    { x: 0.33, y: 2.37, z: 0.515, angle: 207, ry: 0, length: 0.39, width: 0.145 },
    { x: 0.43, y: 2.26, z: 0.475, angle: 212, ry: 4, length: 0.33, width: 0.135 },
  ];
  for (const f of coverts) placeFeather(group, materials, f);

  // 握住车把的尖羽。
  for (const f of [
    { x: 0.47, y: 2.08, z: 0.42, angle: 236, ry: 10, length: 0.32, width: 0.12 },
    { x: 0.41, y: 2.04, z: 0.405, angle: 252, ry: 14, length: 0.27, width: 0.105 },
  ]) {
    placeFeather(group, materials, f);
  }

  // 肩头的一枚金色花扣。
  const brooch = new THREE.Group();
  brooch.position.set(-0.035, 2.66, 0.625);
  brooch.rotation.x = 0.18;
  brooch.add(mesh(new THREE.TorusGeometry(0.085, 0.017, 10, 36), materials.gold, { cast: false }));
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU + Math.PI / 6;
    const petal = mesh(new THREE.SphereGeometry(0.026, 12, 8), materials.goldBright, { cast: false });
    petal.position.set(Math.cos(a) * 0.108, Math.sin(a) * 0.108, 0);
    petal.scale.set(1.5, 0.75, 0.5);
    petal.rotation.z = a;
    brooch.add(petal);
  }
  const jewel = mesh(new THREE.SphereGeometry(0.04, 20, 14), materials.ruby, { cast: false });
  jewel.position.z = 0.018;
  jewel.scale.z = 0.65;
  brooch.add(jewel);
  group.add(brooch);

  return group;
}

function buildFarWing(materials) {
  const group = new THREE.Group();

  const arm = taperedTube(
    [
      [-0.04, 2.74, -0.34],
      [-0.3, 2.95, -0.42],
      [-0.6, 3.12, -0.47],
      [-0.88, 3.24, -0.5],
      [-1.14, 3.3, -0.53],
    ],
    (t) => 0.07 + 0.11 * Math.pow(1 - t, 1.1),
    (t) => 0.07 + 0.1 * Math.pow(1 - t, 1.1),
    materials.feather,
    { tubularSegments: 48, radialSegments: 22 },
  );
  group.add(arm);

  // 大飞羽，像披风一样向左上方张开。
  const primaries = [
    { x: -0.6, y: 3.14, z: -0.49, angle: 156, ry: -13, length: 0.92, width: 0.2 },
    { x: -0.69, y: 3.17, z: -0.5, angle: 166, ry: -10, length: 1.04, width: 0.225 },
    { x: -0.78, y: 3.21, z: -0.52, angle: 177, ry: -7, length: 1.09, width: 0.24 },
    { x: -0.86, y: 3.24, z: -0.54, angle: 189, ry: -3, length: 1.08, width: 0.245 },
    { x: -0.94, y: 3.27, z: -0.56, angle: 201, ry: 1, length: 1.01, width: 0.235 },
    { x: -1.02, y: 3.29, z: -0.58, angle: 213, ry: 5, length: 0.93, width: 0.225 },
    { x: -1.09, y: 3.3, z: -0.6, angle: 225, ry: 9, length: 0.83, width: 0.21 },
  ];
  for (const f of primaries) placeFeather(group, materials, f);

  const coverts = [
    { x: -0.2, y: 2.92, z: -0.4, angle: 184, ry: -8, length: 0.58, width: 0.2 },
    { x: -0.32, y: 2.99, z: -0.41, angle: 191, ry: -5, length: 0.62, width: 0.205 },
    { x: -0.45, y: 3.06, z: -0.42, angle: 197, ry: -2, length: 0.64, width: 0.21 },
    { x: -0.58, y: 3.11, z: -0.43, angle: 203, ry: 2, length: 0.63, width: 0.205 },
    { x: -0.71, y: 3.16, z: -0.44, angle: 210, ry: 5, length: 0.58, width: 0.195 },
  ];
  for (const f of coverts) placeFeather(group, materials, f);

  // 三级覆羽，靠近肩部形成叠压的鳞片感。
  for (const f of [
    { x: -0.15, y: 2.84, z: -0.3, angle: 174, ry: -10, length: 0.38, width: 0.17 },
    { x: -0.28, y: 2.9, z: -0.34, angle: 183, ry: -5, length: 0.43, width: 0.18 },
    { x: -0.42, y: 2.97, z: -0.36, angle: 190, ry: 0, length: 0.43, width: 0.175 },
    { x: -0.55, y: 3.03, z: -0.37, angle: 196, ry: 3, length: 0.4, width: 0.165 },
  ]) {
    placeFeather(group, materials, f);
  }

  return group;
}

// ---------- 丝巾 ----------

function buildScarf(materials) {
  const segments = 40;
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices = [];
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    for (let j = 0; j < 2; j += 1) {
      const idx = i * 2 + j;
      uvs[idx * 2] = t * 2.3;
      uvs[idx * 2 + 1] = j;
    }
    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
    }
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);

  const ribbon = mesh(geometry, materials.scarf, { cast: false, receive: false });
  ribbon.frustumCulled = false;

  const update = (time, speed) => {
    const wind = 0.55 + speed * 0.45;
    const pos = geometry.attributes.position.array;
    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments;
      const x = -0.01 - t * 1.42;
      const y =
        3.075 +
        t * 0.02 +
        Math.sin(t * 6.0 - time * 2.8 * wind + 0.4) * 0.12 * t +
        Math.sin(t * 2.6 - time * 1.35 * wind + 1.2) * 0.07 * t;
      const z =
        -0.19 -
        t * 0.24 +
        Math.sin(t * 4.6 - time * 2.2 * wind + 1.1) * 0.24 * t +
        Math.sin(t * 9.0 - time * 3.4 * wind) * 0.035 * t;
      const roll = 0.28 + Math.sin(t * 3.4 - time * 1.85 * wind + 0.7) * 0.6 * t + 0.28 * t;
      const width = (0.085 + 0.125 * t) * (1 - 0.12 * Math.pow(t, 8));
      const dy = Math.cos(roll) * width * 0.5;
      const dz = Math.sin(roll) * width * 0.5;
      const base = i * 6;
      pos[base] = x;
      pos[base + 1] = y + dy;
      pos[base + 2] = z + dz;
      pos[base + 3] = x;
      pos[base + 4] = y - dy;
      pos[base + 5] = z - dz;
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();
  };
  update(0, 1);

  const group = new THREE.Group();
  group.add(ribbon);

  // 颈后的丝巾结。
  const knot = mesh(new THREE.TorusGeometry(0.048, 0.022, 10, 28), materials.scarf, { cast: false });
  knot.position.set(-0.015, 3.075, -0.2);
  knot.rotation.y = 0.4;
  group.add(knot);
  const knotBead = mesh(new THREE.SphereGeometry(0.03, 16, 12), materials.gold, { cast: false });
  knotBead.position.set(-0.015, 3.075, -0.18);
  group.add(knotBead);

  return { group, update };
}

// ---------- 双腿与蹼足 ----------

function createFootGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.055);
  shape.quadraticCurveTo(0.045, -0.095, 0.14, -0.145);
  shape.lineTo(0.29, -0.155);
  shape.lineTo(0.36, -0.115);
  shape.lineTo(0.292, -0.055);
  shape.lineTo(0.375, 0);
  shape.lineTo(0.292, 0.055);
  shape.lineTo(0.36, 0.115);
  shape.lineTo(0.29, 0.155);
  shape.lineTo(0.14, 0.145);
  shape.quadraticCurveTo(0.045, 0.095, 0, 0.055);
  shape.lineTo(0, -0.055);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.028,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.011,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, -0.012, 0);
  return geometry;
}

function buildLegs(materials) {
  const group = new THREE.Group();
  const footGeometry = createFootGeometry();
  const thighGeometry = new THREE.CylinderGeometry(0.06, 0.125, 1, 20, 1, false);
  const shinGeometry = new THREE.CylinderGeometry(0.032, 0.048, 1, 16, 1, false);

  const legs = [];
  for (const side of [1, -1]) {
    const hip = vec(-0.16, 1.82, side * 0.27);
    const z = side * 0.29;

    const thigh = mesh(thighGeometry, materials.feather);
    const shin = mesh(shinGeometry, materials.beak);
    group.add(thigh, shin);

    const knee = mesh(new THREE.SphereGeometry(0.064, 24, 16), materials.goldSatin);
    group.add(knee);

    const kneeCuff = mesh(new THREE.TorusGeometry(0.055, 0.014, 8, 28), materials.gold, {
      cast: false,
    });
    group.add(kneeCuff);

    const ankle = mesh(new THREE.SphereGeometry(0.048, 20, 14), materials.goldSatin);
    group.add(ankle);

    const foot = new THREE.Group();
    const footMesh = mesh(footGeometry, materials.pouch);
    foot.add(footMesh);
    for (const [zz, tipX] of [[-0.115, 0.355], [0, 0.37], [0.115, 0.355]]) {
      const pts = [
        vec(0.02, 0.035, zz * 0.2),
        vec(0.16, 0.034, zz * 0.75),
        vec(tipX, 0.02, zz),
      ];
      foot.add(
        tubeMesh(pts, 0.0075, materials.goldBright, {
          tubularSegments: 16,
          radialSegments: 6,
          cast: false,
        }),
      );
    }
    // 踝部的金环。
    const cuff = mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 28), materials.gold, {
      cast: false,
    });
    cuff.position.set(0.01, 0.035, 0);
    cuff.rotation.x = Math.PI / 2;
    foot.add(cuff);
    foot.scale.setScalar(1.07);
    group.add(foot);

    legs.push({ side, hip, z, thigh, shin, knee, kneeCuff, ankle, foot, length1: 0.5, length2: 0.94 });
  }

  const up = new THREE.Vector3(0, 1, 0);
  const orient = (segment, from, to) => {
    const dir = to.clone().sub(from);
    const len = dir.length();
    segment.position.copy(from).addScaledVector(dir, 0.5);
    segment.quaternion.setFromUnitVectors(up, dir.normalize());
    segment.scale.set(1, len, 1);
  };

  const update = (crankAngle) => {
    for (const leg of legs) {
      const angle = crankAngle + (leg.side > 0 ? 0 : Math.PI);
      const target = vec(
        BIKE.bb.x + Math.cos(angle) * BIKE.crankRadius,
        BIKE.bb.y + Math.sin(angle) * BIKE.crankRadius + 0.038,
        leg.z,
      );
      const dx = target.x - leg.hip.x;
      const dy = target.y - leg.hip.y;
      let d = Math.hypot(dx, dy);
      const minD = Math.abs(leg.length1 - leg.length2) + 0.002;
      const maxD = leg.length1 + leg.length2 - 0.002;
      d = Math.min(maxD, Math.max(minD, d));
      const ux = dx / Math.hypot(dx, dy);
      const uy = dy / Math.hypot(dx, dy);
      const a = (leg.length1 * leg.length1 - leg.length2 * leg.length2 + d * d) / (2 * d);
      const h = Math.sqrt(Math.max(0, leg.length1 * leg.length1 - a * a));
      const kneePos = vec(
        leg.hip.x + ux * a - uy * h,
        leg.hip.y + uy * a + ux * h,
        leg.z + 0.015,
      );
      // 如果目标超出可及范围，末端沿实际腿长方向收拢。
      const dirKnee = kneePos.clone().sub(leg.hip);
      const reach = Math.min(leg.length1, dirKnee.length());
      dirKnee.normalize();
      const kneeFixed = leg.hip.clone().addScaledVector(dirKnee, reach);
      const anklePos = kneeFixed.clone().addScaledVector(
        target.clone().sub(kneeFixed).normalize(),
        leg.length2,
      );

      orient(leg.thigh, leg.hip, kneeFixed);
      orient(leg.shin, kneeFixed, anklePos);

      leg.knee.position.copy(kneeFixed);
      leg.kneeCuff.position.copy(kneeFixed);
      leg.kneeCuff.lookAt(anklePos);
      leg.ankle.position.copy(anklePos);
      leg.foot.position.set(anklePos.x - 0.055, anklePos.y + 0.012, leg.z);
      leg.foot.rotation.z = 0.06 * Math.sin(angle + 0.5);
    }
  };

  return { group, update };
}

export function buildPelican(materials, textures) {
  const group = new THREE.Group();

  const body = buildBody(materials);
  group.add(body);

  const tail = buildTail(materials);
  group.add(tail);

  const neck = buildNeck(materials);
  group.add(neck.group);

  const head = buildHead(materials);
  group.add(head);

  const nearWing = buildNearWing(materials);
  const farWing = buildFarWing(materials);
  group.add(farWing, nearWing);

  const scarf = buildScarf(materials);
  group.add(scarf.group);

  const legs = buildLegs(materials);
  group.add(legs.group);

  const baseHeadPos = head.position.clone();
  const baseFarWingY = farWing.position.y;
  const baseNearWingY = nearWing.position.y;
  const baseTailY = tail.position.y;

  const update = ({ time, crankAngle, speed, riding }) => {
    // 呼吸与心跳般的微小起伏始终保留，车停着时角色仍然“活着”。
    body.position.y = BODY.center.y + Math.sin(time * 1.35) * 0.008;
    body.rotation.z = BODY.tilt + Math.sin(time * 0.9 + 0.4) * 0.008;

    head.position.y = baseHeadPos.y + Math.sin(time * 1.35 + 0.6) * 0.008;
    head.position.x = baseHeadPos.x + Math.sin(time * 0.75) * 0.012;
    head.rotation.z = Math.sin(time * 1.1 + 0.2) * 0.014;
    head.rotation.y = 0.075 + Math.sin(time * 0.6) * 0.038;

    // 羽翼轻轻迎风。
    farWing.position.y = baseFarWingY + Math.sin(time * 1.25 + 0.4) * 0.014;
    nearWing.position.y = baseNearWingY + Math.sin(time * 1.35 + 1.8) * 0.006;
    tail.position.y = baseTailY + Math.sin(time * 1.1) * 0.01;
    tail.rotation.z = Math.sin(time * 0.8) * 0.018;

    neck.brooch.rotation.z = Math.sin(time * 1.2) * 0.03;
    scarf.update(time, speed);
    legs.update(crankAngle);
  };

  return { group, head, nearWing, farWing, tail, scarf, legs, body, update };
}
