import * as THREE from 'three';
import {
  TAU,
  vec,
  mesh,
  tubeMesh,
  straightTube,
  spiralPoints,
  petalPoints,
  createCurve,
  smoothstep,
} from './utils.js';

export const BIKE = {
  wheelRadius: 0.74,
  rearAxle: vec(-0.95, 0.76, 0),
  frontAxle: vec(0.98, 0.76, 0),
  bb: vec(-0.12, 0.7, 0),
  seatCluster: vec(-0.38, 1.575, 0),
  headTop: vec(0.62, 1.57, 0),
  headBottom: vec(0.7, 1.28, 0),
  saddle: vec(-0.44, 1.88, 0),
  crankRadius: 0.29,
  pedalZ: 0.29,
  chainringZ: 0.118,
};

function cylinderZ(radius, length, material, radialSegments = 24) {
  const geo = new THREE.CylinderGeometry(radius, radius, length, radialSegments, 1, false);
  geo.rotateX(Math.PI / 2);
  return mesh(geo, material);
}

function sphere(radius, material, position, scale = null) {
  const item = mesh(new THREE.SphereGeometry(radius, 24, 16), material);
  item.position.copy(position);
  if (scale) item.scale.copy(scale);
  return item;
}

function ringOnAxis(point, axis, major, tube, material, cast = false) {
  const ring = mesh(new THREE.TorusGeometry(major, tube, 8, 44), material, { cast, receive: false });
  ring.position.copy(point);
  ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis.clone().normalize());
  return ring;
}

function gripBetween(a, b, radius, material, cast = true) {
  const start = a.clone();
  const end = b.clone();
  const dir = end.clone().sub(start);
  const length = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, length, 20, 1, false);
  const item = mesh(geo, material, { cast });
  item.position.copy(start).addScaledVector(dir, 0.5);
  item.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  return item;
}

function buildWheel(isRear, materials) {
  const axle = isRear ? BIKE.rearAxle : BIKE.frontAxle;
  const group = new THREE.Group();
  group.position.copy(axle);

  // 轮胎、金轮圈与细滚边。
  const tire = mesh(new THREE.TorusGeometry(0.66, 0.078, 24, 144), materials.rubber);
  group.add(tire);

  const rim = mesh(new THREE.TorusGeometry(0.592, 0.025, 16, 144), materials.gold, {
    cast: false,
  });
  group.add(rim);

  const rimInner = mesh(new THREE.TorusGeometry(0.56, 0.012, 10, 144), materials.goldSatin, {
    cast: false,
  });
  group.add(rimInner);

  const pinstripe = mesh(new THREE.TorusGeometry(0.721, 0.006, 6, 144), materials.goldBright, {
    cast: false,
    receive: false,
  });
  group.add(pinstripe);

  // 交错的两组弯曲轮辐。
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * TAU;
    const spoke = tubeMesh(
      [
        [Math.cos(a + 0.22) * 0.07, Math.sin(a + 0.22) * 0.07, 0],
        [Math.cos(a + 0.08) * 0.34, Math.sin(a + 0.08) * 0.34, 0.012],
        [Math.cos(a) * 0.588, Math.sin(a) * 0.588, 0],
      ],
      0.0095,
      materials.goldSatin,
      { tubularSegments: 22, radialSegments: 6, cast: false },
    );
    group.add(spoke);

    const b = a + TAU / 32;
    const secondary = tubeMesh(
      [
        [Math.cos(b + 0.16) * 0.12, Math.sin(b + 0.16) * 0.12, -0.01],
        [Math.cos(b + 0.04) * 0.35, Math.sin(b + 0.04) * 0.35, -0.016],
        [Math.cos(b) * 0.57, Math.sin(b) * 0.57, 0],
      ],
      0.0062,
      materials.gold,
      { tubularSegments: 20, radialSegments: 5, cast: false },
    );
    group.add(secondary);
  }

  // 内圈的花式小环与珠饰。
  const innerRing = mesh(new THREE.TorusGeometry(0.32, 0.011, 8, 120), materials.goldSatin, {
    cast: false,
  });
  group.add(innerRing);
  const ornamentRing = mesh(new THREE.TorusGeometry(0.355, 0.007, 6, 120), materials.goldBright, {
    cast: false,
  });
  group.add(ornamentRing);
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * TAU + Math.PI / 16;
    const bead = mesh(
      new THREE.SphereGeometry(i % 2 === 0 ? 0.026 : 0.018, 12, 8),
      i % 2 === 0 ? materials.pearl : materials.goldBright,
      { cast: false, receive: false },
    );
    bead.position.set(Math.cos(a) * 0.355, Math.sin(a) * 0.355, 0.018);
    group.add(bead);
  }

  // 中心花鼓。
  const hub = cylinderZ(0.082, 0.22, materials.gold, 28);
  group.add(hub);
  for (const z of [-0.095, 0.095]) {
    const flange = cylinderZ(0.108, 0.024, materials.goldSatin, 28);
    flange.position.z = z;
    group.add(flange);
  }
  const hubCap = cylinderZ(0.05, 0.05, materials.goldBright, 20);
  hubCap.position.z = 0.13;
  group.add(hubCap);

  // 后轮飞轮：与车轮一起转动。
  if (isRear) {
    const cog = mesh(new THREE.TorusGeometry(0.1, 0.019, 10, 48), materials.bronze, {
      cast: false,
    });
    cog.position.z = 0.132;
    group.add(cog);
    const cogDisc = cylinderZ(0.07, 0.035, materials.goldDark, 24);
    cogDisc.position.z = 0.13;
    group.add(cogDisc);
    for (let i = 0; i < 18; i += 1) {
      const a = (i / 18) * TAU;
      const tooth = mesh(new THREE.BoxGeometry(0.024, 0.022, 0.022), materials.bronze, {
        cast: false,
      });
      tooth.position.set(Math.cos(a) * 0.118, Math.sin(a) * 0.118, 0.132);
      tooth.rotation.z = a;
      group.add(tooth);
    }
  }

  return group;
}

function buildFender({ center, radius, start, length, width, materials }) {
  const group = new THREE.Group();
  group.position.copy(center);
  const outer = radius + width / 2;
  const inner = radius - width / 2;
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outer, start, start + length, false);
  shape.absarc(0, 0, inner, start + length, start, true);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.055,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 3,
    curveSegments: 48,
  });
  geo.translate(0, 0, -0.0275);
  const fender = mesh(geo, materials.cream);
  group.add(fender);

  const trim = (r, sign) => {
    const pts = [];
    for (let i = 0; i <= 40; i += 1) {
      const a = start + (i / 40) * length;
      pts.push([Math.cos(a) * r, Math.sin(a) * r, sign * 0.036]);
    }
    return tubeMesh(pts, 0.012, materials.gold, {
      tubularSegments: 64,
      radialSegments: 8,
      cast: false,
    });
  };
  group.add(trim(outer + 0.004, 1), trim(outer + 0.004, -1));

  const innerTrim = tubeMesh(
    Array.from({ length: 41 }, (_, i) => {
      const a = start + (i / 40) * length;
      return [Math.cos(a) * (inner - 0.004), Math.sin(a) * (inner - 0.004), 0.036];
    }),
    0.007,
    materials.goldSatin,
    { tubularSegments: 56, radialSegments: 6, cast: false },
  );
  group.add(innerTrim);

  for (let i = 0; i < 5; i += 1) {
    const a = start + length * (0.14 + i * 0.18);
    const stud = sphere(
      i === 2 ? 0.032 : 0.022,
      i === 2 ? materials.ruby : materials.pearl,
      vec(Math.cos(a) * radius, Math.sin(a) * radius, 0.042),
    );
    stud.castShadow = false;
    group.add(stud);
    const halo = mesh(new THREE.TorusGeometry(i === 2 ? 0.046 : 0.033, 0.007, 6, 24), materials.gold, {
      cast: false,
      receive: false,
    });
    halo.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0.044);
    halo.rotation.z = a;
    group.add(halo);
  }
  return group;
}

function buildFrame(materials) {
  const group = new THREE.Group();
  const { bb, seatCluster, headTop, headBottom, rearAxle, frontAxle, saddle } = BIKE;

  // 主三角：青绿珐琅管，配金色接头。
  const topTube = tubeMesh(
    [
      [seatCluster.x, seatCluster.y, 0],
      [0.1, 1.625, 0],
      [headTop.x, headTop.y, 0],
    ],
    0.042,
    materials.enamel,
    { tubularSegments: 48, radialSegments: 18 },
  );
  const downTube = tubeMesh(
    [
      [bb.x, bb.y, 0],
      [0.27, 0.95, 0],
      [headBottom.x, headBottom.y, 0],
    ],
    0.05,
    materials.enamel,
    { tubularSegments: 48, radialSegments: 18 },
  );
  const seatTube = tubeMesh(
    [
      [bb.x, bb.y, 0],
      [-0.25, 1.14, 0],
      [seatCluster.x, seatCluster.y, 0],
    ],
    0.042,
    materials.enamel,
    { tubularSegments: 40, radialSegments: 18 },
  );
  group.add(topTube, downTube, seatTube);

  // 头管与徽章。
  const headTube = straightTube(headBottom, headTop, 0.064, materials.enamelDark, 24);
  group.add(headTube);

  for (const [p, a, r] of [
    [vec(0.67, 1.46, 0), vec(0.08, 0.29, 0), 0.085],
  ]) {
    const band = ringOnAxis(p, a, r, 0.022, materials.gold, false);
    group.add(band);
  }

  const badgePos = vec((headTop.x + headBottom.x) / 2 + 0.071, (headTop.y + headBottom.y) / 2, 0);
  const badge = new THREE.Group();
  badge.position.copy(badgePos);
  badge.rotation.y = 0.02;
  const badgeRing = mesh(new THREE.TorusGeometry(0.068, 0.012, 8, 40), materials.gold, {
    cast: false,
    receive: false,
  });
  badge.add(badgeRing);
  for (let k = 0; k < 8; k += 1) {
    const a = (k / 8) * TAU;
    const petal = sphere(0.016, materials.goldBright, vec(Math.cos(a) * 0.095, Math.sin(a) * 0.095, 0.002));
    petal.scale.set(1.6, 0.8, 0.5);
    petal.castShadow = false;
    badge.add(petal);
  }
  const jewel = mesh(new THREE.SphereGeometry(0.036, 20, 14), materials.ruby, {
    cast: false,
    receive: false,
  });
  jewel.position.z = 0.014;
  jewel.scale.z = 0.65;
  badge.add(jewel);
  // 头管朝向略向后倾斜，徽章贴合其正面。
  badge.rotation.x = -0.14;
  group.add(badge);

  // 接头：鎏金球与束环。
  const lugData = [
    [seatCluster, 0.082, materials.gold],
    [headTop, 0.076, materials.gold],
    [headBottom, 0.092, materials.gold],
    [bb, 0.104, materials.gold],
  ];
  for (const [p, r, mat] of lugData) {
    group.add(sphere(r, mat, p));
  }
  const collarDefs = [
    [vec(-0.34, 1.58, 0), vec(1, 0.12, 0), 0.052, 0.014],
    [vec(0.56, 1.585, 0), vec(1, 0.16, 0), 0.052, 0.014],
    [vec(-0.10, 0.73, 0), vec(0.45, 0.72, 0), 0.06, 0.014],
    [vec(0.62, 1.31, 0), vec(0.35, 0.85, 0), 0.062, 0.014],
    [vec(-0.35, 1.49, 0), vec(-0.18, 1, 0), 0.052, 0.013],
  ];
  for (const [p, a, r, t] of collarDefs) {
    group.add(ringOnAxis(p, a, r, t, materials.goldBright, false));
  }

  // 后三角与金色前叉。
  for (const s of [-1, 1]) {
    group.add(
      tubeMesh(
        [
          [bb.x, bb.y, s * 0.065],
          [-0.56, 0.72, s * 0.07],
          [rearAxle.x, rearAxle.y, s * 0.062],
        ],
        0.024,
        materials.goldSatin,
        { tubularSegments: 32, radialSegments: 12 },
      ),
    );
    group.add(
      tubeMesh(
        [
          [seatCluster.x + 0.01, seatCluster.y - 0.05, s * 0.045],
          [-0.67, 1.2, s * 0.06],
          [rearAxle.x, rearAxle.y, s * 0.058],
        ],
        0.02,
        materials.goldSatin,
        { tubularSegments: 32, radialSegments: 12 },
      ),
    );
    group.add(
      tubeMesh(
        [
          [headBottom.x - 0.015, headBottom.y - 0.03, s * 0.06],
          [0.8, 1.0, s * 0.075],
          [0.92, 0.84, s * 0.072],
          [frontAxle.x, frontAxle.y, s * 0.07],
        ],
        0.032,
        materials.goldSatin,
        { tubularSegments: 36, radialSegments: 14 },
      ),
    );
    // 前后花鼓两端的金色端帽。
    group.add(sphere(0.05, materials.gold, vec(frontAxle.x, frontAxle.y, s * 0.14)));
    group.add(sphere(0.055, materials.gold, vec(rearAxle.x, rearAxle.y, s * 0.14)));
  }

  // 座管。
  group.add(straightTube(seatCluster.clone().setZ(0), vec(-0.43, 1.86, 0), 0.03, materials.goldSatin, 16));
  group.add(ringOnAxis(vec(-0.41, 1.68, 0), vec(-0.17, 0.98, 0), 0.045, 0.013, materials.gold, false));

  // 车架三角内的卷草描金。
  const zFill = 0.062;
  const scrollDefs = [
    { cx: -0.02, cy: 1.25, rStart: 0.03, rEnd: 0.205, turns: 1.5, phase: 2.1, dir: 1, z: zFill },
    { cx: -0.6, cy: 1.13, rStart: 0.022, rEnd: 0.105, turns: 1.35, phase: 0.9, dir: -1, z: zFill },
    { cx: 0.38, cy: 1.34, rStart: 0.018, rEnd: 0.12, turns: 1.2, phase: 4.3, dir: -1, z: zFill },
    { cx: -0.3, cy: 0.94, rStart: 0.014, rEnd: 0.075, turns: 1.1, phase: 1.2, dir: 1, z: 0.068 },
  ];
  for (const def of scrollDefs) {
    const pts = spiralPoints(def).map(([x, y]) => vec(x, y, def.z));
    group.add(
      tubeMesh(pts, 0.0105, materials.goldBright, {
        tubularSegments: 64,
        radialSegments: 6,
        cast: false,
      }),
    );
  }
  // 卷草旁的几片金叶和小珠。
  for (const [cx, cy, angle, radius] of [
    [0.1, 1.1, -0.5, 0.13],
    [-0.2, 1.4, 2.3, 0.1],
    [-0.7, 1.25, -2.4, 0.08],
  ]) {
    const pts = petalPoints({ cx, cy, angle, radius, width: 0.6 }).map(([x, y]) => vec(x, y, zFill));
    group.add(
      tubeMesh(pts, 0.008, materials.goldBright, {
        closed: true,
        tubularSegments: 36,
        radialSegments: 6,
        cast: false,
      }),
    );
  }
  for (const p of [vec(-0.02, 1.25, 0.07), vec(-0.6, 1.13, 0.07), vec(0.38, 1.34, 0.07)]) {
    group.add(sphere(0.02, materials.ruby, p));
  }

  return group;
}

function buildSaddle(materials) {
  const group = new THREE.Group();
  group.position.copy(BIKE.saddle);

  const geo = new THREE.SphereGeometry(1, 72, 48);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const nose = smoothstep(0.0, 1.0, v.x);
    v.z *= 1 - 0.48 * nose;
    v.y *= 1 - 0.22 * nose;
    v.y += 0.08 * (1 - v.x * v.x) * 0.4;
    const len = 0.3;
    const height = 0.078;
    const width = 0.18;
    pos.setXYZ(i, v.x * len, v.y * height, v.z * width);
  }
  geo.computeVertexNormals();
  const seat = mesh(geo, materials.leather);
  group.add(seat);

  // 皮革边缘的鎏金滚边。
  const rimPts = [];
  for (let i = 0; i < 64; i += 1) {
    const a = (i / 64) * TAU;
    const x = Math.cos(a) * 0.3;
    const z = Math.sin(a) * 0.18 * (1 - 0.48 * Math.max(0, Math.cos(a)));
    rimPts.push(vec(x, -0.014, z));
  }
  group.add(
    tubeMesh(rimPts, 0.011, materials.gold, {
      closed: true,
      tubularSegments: 80,
      radialSegments: 8,
      cast: false,
    }),
  );

  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * TAU;
    const stud = sphere(0.012, materials.goldBright, vec(Math.cos(a) * 0.288, 0.036, Math.sin(a) * 0.168 * (1 - 0.48 * Math.max(0, Math.cos(a)))));
    stud.castShadow = false;
    group.add(stud);
  }

  // 坐垫下方的弹簧，增加机械摆件的可信度。
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 40; i += 1) {
      const t = i / 40;
      const a = t * TAU * 3.2;
      pts.push(vec(-0.12 + Math.cos(a) * 0.038, -0.235 + t * 0.125, s * 0.085 + Math.sin(a) * 0.038));
    }
    group.add(
      tubeMesh(pts, 0.0105, materials.goldSatin, {
        tubularSegments: 48,
        radialSegments: 6,
        cast: false,
      }),
    );
  }
  return group;
}

function buildChain(materials) {
  const group = new THREE.Group();
  const { bb, rearAxle, chainringZ } = BIKE;
  const r1 = 0.286;
  const r2 = 0.105;
  const z = 0.134;
  const pts = [];
  const addLine = (ax, ay, bx, by, n) => {
    for (let i = 0; i < n; i += 1) {
      const t = i / n;
      pts.push(vec(ax + (bx - ax) * t, ay + (by - ay) * t, z));
    }
  };
  const addArc = (cx, cy, r, a0, a1, n) => {
    for (let i = 0; i < n; i += 1) {
      const a = a0 + ((a1 - a0) * i) / n;
      pts.push(vec(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z));
    }
  };

  addLine(bb.x, bb.y + r1, rearAxle.x, rearAxle.y + r2, 16);
  addArc(rearAxle.x, rearAxle.y, r2, Math.PI / 2, Math.PI * 1.5, 30);
  addLine(rearAxle.x, rearAxle.y - r2, bb.x, bb.y - r1, 16);
  addArc(bb.x, bb.y, r1, -Math.PI / 2, Math.PI / 2, 36);

  const curve = createCurve(pts, true, 0.22);
  const chain = mesh(new THREE.TubeGeometry(curve, 260, 0.014, 7, true), materials.bronze, {
    cast: false,
  });
  group.add(chain);

  // 链节处的一粒粒金点。
  const count = 80;
  const dots = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.02, 8, 6),
    materials.goldSatin,
    count,
  );
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i += 1) {
    const p = curve.getPointAt(i / count);
    dummy.position.copy(p);
    dummy.rotation.set(0, 0, 0);
    const s = i % 2 === 0 ? 1 : 0.72;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    dots.setMatrixAt(i, dummy.matrix);
  }
  dots.castShadow = false;
  group.add(dots);
  return group;
}

function buildCrank(materials) {
  const group = new THREE.Group();
  group.position.copy(BIKE.bb);

  const hub = cylinderZ(0.1, 0.36, materials.gold, 28);
  group.add(hub);
  const hubCap = cylinderZ(0.055, 0.04, materials.goldBright, 20);
  hubCap.position.z = 0.19;
  group.add(hubCap);

  // 牙盘：外齿、镂空金环与五瓣花辐。
  const ringGroup = new THREE.Group();
  ringGroup.position.z = BIKE.chainringZ;
  group.add(ringGroup);

  ringGroup.add(
    mesh(new THREE.TorusGeometry(0.282, 0.024, 12, 96), materials.gold, { cast: false }),
  );
  ringGroup.add(
    mesh(new THREE.TorusGeometry(0.248, 0.008, 8, 96), materials.goldBright, { cast: false }),
  );
  ringGroup.add(
    mesh(new THREE.TorusGeometry(0.19, 0.012, 8, 80), materials.goldSatin, { cast: false }),
  );

  for (let i = 0; i < 36; i += 1) {
    const a = (i / 36) * TAU;
    const tooth = mesh(new THREE.BoxGeometry(0.034, 0.022, 0.026), materials.goldBright, {
      cast: false,
    });
    tooth.position.set(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0);
    tooth.rotation.z = a;
    ringGroup.add(tooth);
  }

  for (let k = 0; k < 5; k += 1) {
    const angle = (k / 5) * TAU + 0.2;
    const pts = [];
    for (let i = 0; i < 28; i += 1) {
      const t = i / 27;
      const r = 0.05 + 0.135 * Math.sin(Math.PI * t) ** 0.8;
      const a = angle + 0.42 * Math.sin(TAU * t);
      pts.push(vec(Math.cos(a) * r, Math.sin(a) * r, 0.002));
    }
    ringGroup.add(
      tubeMesh(pts, 0.0105, materials.goldBright, {
        closed: true,
        tubularSegments: 40,
        radialSegments: 6,
        cast: false,
      }),
    );
    const bead = sphere(0.02, materials.ruby, vec(Math.cos(angle) * 0.185, Math.sin(angle) * 0.185, 0.018));
    bead.castShadow = false;
    ringGroup.add(bead);
  }
  const ringCenter = sphere(0.055, materials.gold, vec(0, 0, 0.022));
  ringGroup.add(ringCenter);

  // 左右曲柄与始终水平的踏板。
  const arms = [];
  for (const side of [1, -1]) {
    const root = new THREE.Group();
    root.rotation.z = side > 0 ? 0 : Math.PI;
    group.add(root);

    const zArm = side * 0.17;
    root.add(straightTube(vec(0, 0, zArm), vec(BIKE.crankRadius, 0, zArm), 0.026, materials.gold, 14));
    root.add(sphere(0.042, materials.gold, vec(0, 0, zArm)));
    root.add(sphere(0.038, materials.goldBright, vec(BIKE.crankRadius, 0, zArm)));

    const level = new THREE.Group();
    root.add(level);

    const pedal = new THREE.Group();
    pedal.position.set(BIKE.crankRadius, 0, side * 0.29);
    level.add(pedal);

    const spindle = cylinderZ(0.018, 0.16, materials.goldSatin, 12);
    spindle.position.z = -side * 0.07;
    pedal.add(spindle);

    const platform = mesh(new THREE.BoxGeometry(0.19, 0.03, 0.13), materials.goldSatin);
    platform.position.y = -0.012;
    pedal.add(platform);

    for (let i = 0; i < 5; i += 1) {
      const ridge = mesh(new THREE.BoxGeometry(0.014, 0.018, 0.116), materials.goldBright, {
        cast: false,
      });
      ridge.position.set(-0.064 + i * 0.032, 0.011, 0);
      pedal.add(ridge);
    }

    arms.push({ root, level, pedal, side, base: side > 0 ? 0 : Math.PI });
  }

  return { group, ringGroup, arms };
}

function buildHandlebars(materials, textures) {
  const group = new THREE.Group();
  const { headTop } = BIKE;

  // 竖管。
  group.add(straightTube(vec(headTop.x, headTop.y, 0), vec(0.6, 1.92, 0), 0.035, materials.gold, 18));
  group.add(sphere(0.058, materials.gold, vec(0.6, 1.94, 0)));
  group.add(ringOnAxis(vec(0.613, 1.7, 0), vec(-0.02, 1, 0), 0.058, 0.016, materials.goldBright, false));
  // 车把立管顶部的莲花状装饰。
  for (let k = 0; k < 6; k += 1) {
    const a = (k / 6) * TAU;
    const petal = sphere(
      0.026,
      materials.goldBright,
      vec(0.6 + Math.cos(a) * 0.062, 1.99, Math.sin(a) * 0.048),
    );
    petal.scale.set(0.9, 1.7, 0.6);
    petal.rotation.z = -0.2;
    petal.castShadow = false;
    group.add(petal);
  }

  for (const s of [1, -1]) {
    const bar = tubeMesh(
      [
        [0.6, 1.92, 0],
        [0.6, 1.99, s * 0.08],
        [0.56, 2.035, s * 0.25],
        [0.44, 2.03, s * 0.355],
        [0.3, 2.0, s * 0.4],
        [0.2, 1.95, s * 0.41],
      ],
      0.031,
      materials.gold,
      { tubularSegments: 48, radialSegments: 14, tension: 0.42 },
    );
    group.add(bar);

    const gripStart = vec(0.41, 2.02, s * 0.36);
    const gripEnd = vec(0.255, 1.985, s * 0.405);
    group.add(gripBetween(gripStart, gripEnd, 0.049, materials.leatherLight));
    const gripAxis = gripEnd.clone().sub(gripStart).normalize();
    for (const t of [0.03, 0.96]) {
      const p = gripStart.clone().lerp(gripEnd, t);
      group.add(ringOnAxis(p, gripAxis, 0.054, 0.011, materials.goldBright, false));
    }
    group.add(sphere(0.042, materials.gold, vec(0.2, 1.95, s * 0.41)));

    // 把端的卷曲鸢尾花收尾。
    const spiral = spiralPoints({
      cx: 0.165,
      cy: 1.905,
      rStart: 0.015,
      rEnd: 0.06,
      turns: 1.15,
      phase: 0.2,
      direction: s,
    }).map(([x, y]) => vec(x, y, s * 0.413));
    group.add(
      tubeMesh(spiral, 0.014, materials.goldBright, {
        tubularSegments: 40,
        radialSegments: 8,
        cast: false,
      }),
    );
  }

  // 车铃。
  const bell = new THREE.Group();
  bell.position.set(0.525, 2.06, 0.17);
  const bellBase = cylinderZ(0.074, 0.022, materials.goldSatin, 28);
  bellBase.rotation.x = Math.PI / 2;
  bellBase.rotation.z = Math.PI / 2;
  bellBase.rotation.set(0, 0, 0);
  bellBase.position.set(0, 0.01, 0);
  // 让铃座贴在把横上。
  bellBase.rotation.x = Math.PI / 2;
  bell.add(bellBase);

  const dome = mesh(
    new THREE.SphereGeometry(0.074, 28, 18, 0, TAU, 0, Math.PI / 2),
    materials.goldBright,
  );
  dome.position.y = 0.026;
  bell.add(dome);
  const knob = sphere(0.02, materials.pearl, vec(0, 0.108, 0));
  knob.castShadow = false;
  bell.add(knob);
  const bellRing = mesh(new THREE.TorusGeometry(0.074, 0.009, 6, 36), materials.gold, {
    cast: false,
  });
  bellRing.rotation.x = Math.PI / 2;
  bellRing.position.y = 0.028;
  bell.add(bellRing);
  const leverPts = [
    vec(0.055, 0.03, 0.02),
    vec(0.12, 0.05, 0.04),
    vec(0.155, 0.085, 0.055),
  ];
  bell.add(
    tubeMesh(leverPts, 0.011, materials.gold, {
      tubularSegments: 20,
      radialSegments: 8,
      cast: false,
    }),
  );
  const lever = sphere(0.02, materials.ruby, vec(0.165, 0.092, 0.06));
  lever.castShadow = false;
  bell.add(lever);
  group.add(bell);

  // 前挂灯笼：鎏金笼骨、琥珀玻璃与暖光。
  const hookPts = [
    vec(0.55, 2.025, 0.3),
    vec(0.7, 2.08, 0.37),
    vec(0.86, 2.06, 0.4),
    vec(0.94, 1.96, 0.42),
    vec(0.9, 1.87, 0.42),
    vec(0.86, 1.82, 0.42),
  ];
  group.add(
    tubeMesh(hookPts, 0.015, materials.gold, {
      tubularSegments: 48,
      radialSegments: 8,
      tension: 0.45,
    }),
  );

  // 吊环与灯笼。
  const chainStartY = 1.82;
  for (let i = 0; i < 3; i += 1) {
    const link = mesh(new THREE.TorusGeometry(0.026, 0.007, 6, 18), materials.gold, {
      cast: false,
    });
    link.position.set(0.86, chainStartY - 0.03 - i * 0.038, 0.42);
    link.rotation.y = i % 2 === 0 ? 0 : Math.PI / 2;
    link.rotation.x = 0.35;
    group.add(link);
  }

  const lantern = new THREE.Group();
  lantern.position.set(0.86, 1.62, 0.42);
  group.add(lantern);

  const glass = mesh(new THREE.SphereGeometry(0.1, 28, 20), materials.lanternGlass, { cast: false });
  glass.scale.set(1, 1.25, 1);
  lantern.add(glass);

  const core = mesh(
    new THREE.SphereGeometry(0.04, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xffe4b0, toneMapped: false, fog: false }),
    { cast: false, receive: false },
  );
  core.position.y = 0.012;
  lantern.add(core);

  for (let k = 0; k < 4; k += 1) {
    const a = (k / 4) * TAU + Math.PI / 4;
    const ribPts = [
      vec(Math.cos(a) * 0.07, 0.13, Math.sin(a) * 0.07),
      vec(Math.cos(a) * 0.112, 0.055, Math.sin(a) * 0.112),
      vec(Math.cos(a) * 0.112, -0.055, Math.sin(a) * 0.112),
      vec(Math.cos(a) * 0.07, -0.13, Math.sin(a) * 0.07),
    ];
    lantern.add(
      tubeMesh(ribPts, 0.011, materials.gold, {
        tubularSegments: 24,
        radialSegments: 8,
        cast: false,
      }),
    );
  }
  const capTop = mesh(new THREE.ConeGeometry(0.108, 0.075, 28, 1, true), materials.gold, {
    cast: false,
  });
  capTop.position.y = 0.155;
  lantern.add(capTop);
  const capTopBand = mesh(new THREE.TorusGeometry(0.108, 0.011, 8, 40), materials.goldBright, {
    cast: false,
  });
  capTopBand.rotation.x = Math.PI / 2;
  capTopBand.position.y = 0.118;
  lantern.add(capTopBand);
  const capBottom = mesh(new THREE.ConeGeometry(0.108, 0.07, 28, 1, true), materials.goldSatin, {
    cast: false,
  });
  capBottom.rotation.x = Math.PI;
  capBottom.position.y = -0.155;
  lantern.add(capBottom);
  const finial = sphere(0.032, materials.goldBright, vec(0, 0.208, 0));
  finial.castShadow = false;
  lantern.add(finial);
  const dropFinial = sphere(0.034, materials.ruby, vec(0, -0.208, 0));
  dropFinial.castShadow = false;
  lantern.add(dropFinial);
  const topRing = mesh(new THREE.TorusGeometry(0.038, 0.009, 8, 28), materials.gold, {
    cast: false,
  });
  topRing.position.set(0, 0.255, 0);
  lantern.add(topRing);

  const light = new THREE.PointLight(0xffa94f, 2.0, 3.6, 2);
  light.position.set(0, 0, 0.02);
  lantern.add(light);

  const glowSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glow,
      color: 0xffad55,
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  glowSprite.scale.set(0.9, 0.9, 1);
  glowSprite.position.set(0, 0, 0.04);
  lantern.add(glowSprite);

  return { group, bell, lantern, light, glowSprite };
}

export function buildBicycle(materials, textures) {
  const group = new THREE.Group();

  // 台面上的柔软接触阴影。
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1, 48),
    new THREE.MeshBasicMaterial({
      map: textures.shadow,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.78, 0.62, 1);
  shadow.position.set(0.04, 0.014, 0.02);
  shadow.renderOrder = 1;
  group.add(shadow);

  const rearWheel = buildWheel(true, materials);
  const frontWheel = buildWheel(false, materials);
  group.add(rearWheel, frontWheel);

  group.add(
    buildFender({
      center: BIKE.rearAxle,
      radius: 0.8,
      start: THREE.MathUtils.degToRad(60),
      length: THREE.MathUtils.degToRad(150),
      width: 0.1,
      materials,
    }),
  );
  group.add(
    buildFender({
      center: BIKE.frontAxle,
      radius: 0.8,
      start: THREE.MathUtils.degToRad(16),
      length: THREE.MathUtils.degToRad(128),
      width: 0.1,
      materials,
    }),
  );

  group.add(buildFrame(materials));
  group.add(buildSaddle(materials));
  group.add(buildChain(materials));
  const crank = buildCrank(materials);
  group.add(crank.group);
  const bars = buildHandlebars(materials, textures);
  group.add(bars.group);

  let bellPulse = 0;
  let bellTime = 0;
  let timeNow = 0;

  const ringBell = () => {
    bellPulse = 1;
    bellTime = 0;
  };

  /** 牙盘与曲柄同步转动；踏板绕自身轴反转，始终保持水平。 */
  const setCrank = (angle) => {
    crank.group.rotation.z = angle;
    for (const arm of crank.arms) {
      arm.level.rotation.z = -arm.base - angle;
    }
  };

  const update = ({ time, dt }) => {
    timeNow = time;
    bellTime += dt;
    bellPulse *= Math.exp(-dt * 3.2);
    if (bellPulse < 0.002) bellPulse = 0;

    const strike = bellPulse * Math.sin(bellTime * 42) * 0.22;
    bars.bell.rotation.z = strike;
    bars.bell.rotation.x = bellPulse * Math.sin(bellTime * 37 + 1.2) * 0.12;

    const flicker =
      1.8 +
      0.2 * Math.sin(time * 7.1) +
      0.15 * Math.sin(time * 12.7 + 1.4) +
      0.1 * Math.sin(time * 3.3 + 0.7);
    bars.light.intensity = flicker;
    bars.glowSprite.material.opacity = 0.27 + 0.035 * Math.sin(time * 6.3) + 0.02 * Math.sin(time * 11.1);
    materials.lanternGlass.emissiveIntensity = 0.95 + 0.1 * Math.sin(time * 6.7) + 0.06 * Math.sin(time * 10.9);
  };

  return {
    group,
    rearWheel,
    frontWheel,
    crank,
    bars,
    shadow,
    ringBell,
    setCrank,
    update,
    get bellPulse() {
      return bellPulse;
    },
  };
}
