// 环境：天空、海面、岛屿地形、护栏、路旁布景。
// 地形高度用「赛道最近点」做约束，保证路肩与路面严丝合缝。
import * as THREE from 'three';
import { clamp, mulberry32, smoothstep, TAU } from './util.js';
import { checkeredTexture, concreteTexture, dirtTexture, seaTexture, signTexture } from './textures.js';

const UP = new THREE.Vector3(0, 1, 0);

export function buildWorld(scene, track) {
  const rnd = mulberry32(880123);

  // ---------- 雾与背景 ----------
  const horizon = new THREE.Color(0xd8a86c);
  const zenith = new THREE.Color(0x2f6d9e);
  scene.fog = new THREE.Fog(0xd9b98e, 180, 720);
  scene.background = horizon.clone().lerp(new THREE.Color(0x87a7bd), 0.35);

  // ---------- 天空球 ----------
  const skyGeo = new THREE.SphereGeometry(2400, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x20466e) },
      midColor: { value: new THREE.Color(0x7fa9c9) },
      lowColor: { value: new THREE.Color(0xf0c489) },
      sunDir: { value: new THREE.Vector3(-0.55, 0.22, 0.8).normalize() },
      sunColor: { value: new THREE.Color(0xffe4b0) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 lowColor;
      uniform vec3 sunDir;
      uniform vec3 sunColor;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(lowColor, midColor, smoothstep(0.44, 0.62, h));
        col = mix(col, topColor, smoothstep(0.6, 0.98, h));
        float sun = pow(max(dot(normalize(vDir), normalize(sunDir)), 0.0), 220.0);
        float halo = pow(max(dot(normalize(vDir), normalize(sunDir)), 0.0), 8.0);
        col += sunColor * sun * 2.2;
        col += sunColor * halo * 0.28;
        // 地平线下方稍暗，避免穿帮
        col *= mix(0.72, 1.0, smoothstep(-0.15, 0.08, vDir.y));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.frustumCulled = false;
  scene.add(sky);

  // ---------- 光照 ----------
  const sun = new THREE.DirectionalLight(0xffd9a0, 2.5);
  sun.position.set(-260, 180, 320);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 420;
  const S = 90;
  sun.shadow.camera.left = -S;
  sun.shadow.camera.right = S;
  sun.shadow.camera.top = S;
  sun.shadow.camera.bottom = -S;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  scene.add(sun.target);

  const hemi = new THREE.HemisphereLight(0xbfd9f0, 0x7a6a4c, 1.0);
  scene.add(hemi);

  const fill = new THREE.DirectionalLight(0x9fc6ff, 0.5);
  fill.position.set(180, 90, -220);
  scene.add(fill);

  // ---------- 海 ----------
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(6000, 6000, 1, 1),
    new THREE.MeshStandardMaterial({
      map: seaTexture(),
      color: 0x6ea3b4,
      roughness: 0.24,
      metalness: 0.35,
      transparent: false,
    }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -2.2;
  sea.receiveShadow = false;
  scene.add(sea);

  const seaRim = new THREE.Mesh(
    new THREE.RingGeometry(0, 1, 4),
    new THREE.MeshBasicMaterial({ color: 0x9fd6e2, transparent: true, opacity: 0.35, side: THREE.DoubleSide }),
  );
  seaRim.visible = false; // 备用（不额外画，靠海面本身表现浪花）
  scene.add(seaRim);

  // ---------- 地形 ----------
  const terrain = buildTerrain(track, rnd);
  scene.add(terrain);

  // ---------- 护栏与路肩桩 ----------
  const railGroup = buildGuardRails(track);
  scene.add(railGroup);

  // ---------- 路旁布景 ----------
  const props = buildRoadsideProps(track, rnd);
  scene.add(props.group);

  // ---------- 起终点门架 ----------
  const startGate = buildStartGate(track);
  scene.add(startGate);

  // ---------- 云 ----------
  const clouds = buildClouds(rnd);
  scene.add(clouds.group);

  const tmpSunTarget = new THREE.Vector3();

  return {
    sun,
    hemi,
    sky,
    sea,
    terrain,
    props: props.group,
    clouds,
    update(dt, camera, focusPoint) {
      sky.position.copy(camera.position);
      clouds.group.position.set(camera.position.x, 0, camera.position.z);
      // 阴影相机跟随焦点，保证近处阴影清晰
      tmpSunTarget.copy(focusPoint);
      sun.position.copy(focusPoint).add(new THREE.Vector3(-120, 170, 150));
      sun.target.position.copy(focusPoint);
      // target 无父级：直接刷新自身局部矩阵即可，避免每帧遍历祖先链
      sun.target.updateMatrix();
      // 海面纹理缓慢滚动，制造水流感
      const tex = sea.material.map;
      tex.offset.x += dt * 0.004;
      tex.offset.y += dt * 0.0025;
      props.update?.(dt, camera);
    },
  };
}

/** 构建岛屿地形：网格高度 = 山丘噪声，靠近赛道处压平到路面高度 */
function buildTerrain(track, rnd) {
  const SIZE = 1500;
  const SEG = 170;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);

  // 空间哈希：把中心线样本分桶，便于 O(1) 找最近样本
  const cell = 24;
  const buckets = new Map();
  const keyOf = (x, z) => `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
  for (const sm of track.samples) {
    const k = keyOf(sm.pos.x, sm.pos.z);
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(sm);
  }

  const nearestSample = (x, z) => {
    const cx = Math.floor(x / cell);
    const cz = Math.floor(z / cell);
    let best = null;
    let bestD = Infinity;
    for (let r = 0; r <= 3; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const arr = buckets.get(`${cx + dx},${cz + dz}`);
          if (!arr) continue;
          for (const sm of arr) {
            const ddx = x - sm.pos.x;
            const ddz = z - sm.pos.z;
            const d2 = ddx * ddx + ddz * ddz;
            if (d2 < bestD) {
              bestD = d2;
              best = sm;
            }
          }
        }
      }
      if (best && bestD < (r * cell) * (r * cell)) break;
    }
    return best ? { sm: best, dist: Math.sqrt(bestD) } : null;
  };

  const hills = (x, z) =>
    8.5 * Math.sin(x * 0.0062 + 1.2) * Math.cos(z * 0.0051 - 0.7) +
    4.2 * Math.sin(x * 0.0141 - 2.1) * Math.sin(z * 0.0117 + 1.6) +
    1.6 * Math.cos(x * 0.031 - z * 0.027);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x * 0.94, z);
    // 海岛轮廓：半径 470 以外沉入海面
    const island = smoothstep(500, 410, r);
    const baseHill = hills(x, z) + 3.4;
    let h = baseHill;
    const near = nearestSample(x, z);
    if (near) {
      const roadY = near.sm.pos.y;
      const flatR = near.sm.halfWidth + 3.2;
      const blendR = flatR + 34;
      const w = smoothstep(flatR, blendR, near.dist);
      // 路面附近压到略低于路肩，避免穿出台面
      const flattened = roadY - 0.62 + Math.min(near.dist * 0.06, 1.1);
      h = flattened + (baseHill - flattened) * w;
    }
    // 海岸过渡
    h = h * island + (-3.2) * (1 - island);
    // 边界外再压低，彻底沉入海面
    pos.setY(i, h);
  }
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: dirtTexture(),
    vertexColors: false,
    roughness: 0.98,
    metalness: 0.0,
    flatShading: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';

  // 给地形顶点着一点色彩（草地/沙地的层次），用顶点色比贴图便宜
  const colors = new Float32Array(pos.count * 3);
  const cGrass = new THREE.Color(0x6f7d46);
  const cDry = new THREE.Color(0x9c8b5c);
  const cSand = new THREE.Color(0xd8c79a);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x * 0.94, z);
    const sand = smoothstep(300, 470, r);
    tmp.copy(cDry).lerp(cGrass, clamp((y - 2) / 12, 0, 1) * 0.75 + 0.12);
    tmp.lerp(cSand, sand * 0.9 + smoothstep(1.5, -1.2, y) * 0.4);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  mat.vertexColors = true;

  // 地面细节：低矮草丛点阵（InstancedMesh，只有近处才可见）
  return mesh;
}

/** 护栏：沿赛道外缘（两侧）布设立柱 + 横梁 */
function buildGuardRails(track) {
  const group = new THREE.Group();
  group.name = 'guardrails';
  const samples = track.samples;
  const step = 4; // 每 4 个样本一段
  const segCount = Math.floor(samples.length / step) * 2;

  const postGeo = new THREE.BoxGeometry(0.16, 1.0, 0.16);
  const railGeo = new THREE.BoxGeometry(0.12, 0.3, 1);
  const posts = new THREE.InstancedMesh(postGeo, new THREE.MeshStandardMaterial({ color: 0x8d8f92, metalness: 0.7, roughness: 0.45 }), segCount);
  const rails = new THREE.InstancedMesh(railGeo, new THREE.MeshStandardMaterial({ color: 0xc3c6c9, metalness: 0.8, roughness: 0.32 }), segCount);
  posts.castShadow = true;
  rails.castShadow = true;
  posts.receiveShadow = true;

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const scale = new THREE.Vector3(1, 1, 1);
  const posV = new THREE.Vector3();
  let idx = 0;
  for (const side of [-1, 1]) {
    for (let i = 0; i < samples.length - 1; i += step) {
      const a = samples[i];
      const b = samples[(i + step) % samples.length];
      const halfA = a.halfWidth + 4.6;
      const halfB = b.halfWidth + 4.6;
      const pa = new THREE.Vector3().copy(a.pos).addScaledVector(a.right, side * halfA);
      const pb = new THREE.Vector3().copy(b.pos).addScaledVector(b.right, side * halfB);
      const mid = new THREE.Vector3().addVectors(pa, pb).multiplyScalar(0.5);
      const dir = new THREE.Vector3().subVectors(pb, pa);
      const len = dir.length();
      const yaw = Math.atan2(dir.x, dir.z);
      q.setFromAxisAngle(UP, yaw);

      // 立柱
      posV.set(pa.x, pa.y + 0.28, pa.z);
      m.compose(posV, q, scale);
      posts.setMatrixAt(idx, m);

      // 横梁
      posV.set(mid.x, mid.y + 0.5, mid.z);
      m.compose(posV, q, new THREE.Vector3(1, 1, len + 0.2));
      rails.setMatrixAt(idx, m);
      idx++;
    }
  }
  posts.count = idx;
  rails.count = idx;
  posts.instanceMatrix.needsUpdate = true;
  rails.instanceMatrix.needsUpdate = true;
  group.add(posts, rails);

  // 弯道处的红白警示桩
  const coneGeo = new THREE.ConeGeometry(0.24, 0.7, 8);
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xd94b2b, roughness: 0.8 });
  const cones = new THREE.InstancedMesh(coneGeo, coneMat, 200);
  let ci = 0;
  for (let i = 0; i < samples.length && ci < 200; i += 7) {
    const sm = samples[i];
    if (Math.abs(sm.curvature) < 0.006) continue;
    for (const side of [-1, 1]) {
      if (ci >= 200) break;
      const p = new THREE.Vector3().copy(sm.pos).addScaledVector(sm.right, side * (sm.halfWidth + 5.6));
      m.compose(new THREE.Vector3(p.x, p.y + 0.35, p.z), q.identity(), scale);
      cones.setMatrixAt(ci++, m);
    }
  }
  cones.count = ci;
  cones.instanceMatrix.needsUpdate = true;
  cones.castShadow = true;
  group.add(cones);

  return group;
}

/** 路旁布景：棕榈、广告牌、路牌、报废车、岩石、路灯 */
function buildRoadsideProps(track, rnd) {
  const group = new THREE.Group();
  group.name = 'roadside';

  const palmTrunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 7.2, 7);
  const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5c3a, roughness: 0.9, flatShading: true });
  const frondGeo = new THREE.ConeGeometry(0.55, 3.4, 4, 1, true);
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x3f6b34, roughness: 0.8, side: THREE.DoubleSide, flatShading: true });

  const PALMS = 150;
  const trunks = new THREE.InstancedMesh(palmTrunkGeo, palmTrunkMat, PALMS);
  const fronds = new THREE.InstancedMesh(frondGeo, frondMat, PALMS * 7);
  trunks.castShadow = true;
  fronds.castShadow = true;
  trunks.receiveShadow = true;

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  let ti = 0;
  let fi = 0;

  const putPalm = (x, y, z, scale) => {
    if (ti >= PALMS) return;
    e.set(0, rnd() * TAU, (rnd() - 0.5) * 0.16);
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(x, y + 3.6 * scale, z), q, new THREE.Vector3(scale, scale, scale));
    trunks.setMatrixAt(ti++, m);
    // 每棵 7 片叶子
    const baseY = y + 7.1 * scale;
    for (let k = 0; k < 7; k++) {
      if (fi >= PALMS * 7) break;
      const yaw = (k / 7) * TAU + rnd() * 0.4;
      e.set(1.15 + rnd() * 0.32, yaw, 0);
      q.setFromEuler(e);
      m.compose(
        new THREE.Vector3(x - Math.cos(yaw) * 1.1 * scale, baseY, z - Math.sin(yaw) * 1.1 * scale),
        q,
        new THREE.Vector3(scale * 1.15, scale, scale * 1.15),
      );
      fronds.setMatrixAt(fi++, m);
    }
  };

  const samples = track.samples;
  for (let i = 0; i < samples.length; i += 5) {
    const sm = samples[i];
    for (const side of [-1, 1]) {
      if (rnd() > 0.55) continue;
      const off = sm.halfWidth + 14 + rnd() * 46;
      const x = sm.pos.x + sm.right.x * side * off;
      const z = sm.pos.z + sm.right.z * side * off;
      putPalm(x, sm.pos.y - 0.6, z, 0.75 + rnd() * 0.85);
    }
  }
  trunks.count = ti;
  fronds.count = fi;
  trunks.instanceMatrix.needsUpdate = true;
  fronds.instanceMatrix.needsUpdate = true;
  group.add(trunks, fronds);

  // 岩石
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8b8378, roughness: 0.95, flatShading: true });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 120);
  let ri = 0;
  for (let i = 0; i < samples.length && ri < 120; i += 9) {
    const sm = samples[i];
    const side = rnd() > 0.5 ? 1 : -1;
    const off = sm.halfWidth + 9 + rnd() * 30;
    const s = 0.7 + rnd() * 2.4;
    e.set(rnd() * TAU, rnd() * TAU, rnd() * TAU);
    q.setFromEuler(e);
    m.compose(
      new THREE.Vector3(sm.pos.x + sm.right.x * side * off, sm.pos.y - 0.7 + s * 0.35, sm.pos.z + sm.right.z * side * off),
      q,
      new THREE.Vector3(s * 1.3, s * 0.85, s),
    );
    rocks.setMatrixAt(ri++, m);
  }
  rocks.count = ri;
  rocks.instanceMatrix.needsUpdate = true;
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  group.add(rocks);

  // 广告牌（弯道处，视觉地标）
  const billboardTexts = [
    ['PELICAN GAS', 'FISH-FUEL · 24H'],
    ['SALT & SPEED', 'DIVE BAR · BEACH 300m'],
    ['NO RULES', 'ROAD FURY GP'],
    ['FISHFRY', 'EAT · FIGHT · RIDE'],
  ];
  let bi = 0;
  for (let i = 40; i < samples.length; i += Math.floor(samples.length / 4)) {
    const sm = samples[i % samples.length];
    const side = bi % 2 === 0 ? 1 : -1;
    const p = new THREE.Vector3().copy(sm.pos).addScaledVector(sm.right, side * (sm.halfWidth + 11));
    const board = new THREE.Group();
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(9, 4.5),
      new THREE.MeshStandardMaterial({ map: signTexture(...billboardTexts[bi % billboardTexts.length]), roughness: 0.7, emissive: 0x1a1206, emissiveIntensity: 0.4 }),
    );
    panel.position.y = 6.2;
    panel.castShadow = true;
    // 广告牌面向赛道中心方向
    panel.rotation.y = Math.atan2(-sm.right.x * side, -sm.right.z * side);
    board.add(panel);
    for (const dx of [-3.6, 3.6]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 6.4, 6), new THREE.MeshStandardMaterial({ color: 0x5c5a55, metalness: 0.6, roughness: 0.6 }));
      leg.position.set(dx, 3.2, 0.1);
      leg.castShadow = true;
      board.add(leg);
    }
    board.position.copy(p);
    group.add(board);
    bi++;
  }

  // 路灯（只在前半圈，营造拉力赛氛围）
  const poleGeo = new THREE.CylinderGeometry(0.13, 0.19, 9, 6);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x6b6c70, metalness: 0.6, roughness: 0.55 });
  const lampGeo = new THREE.SphereGeometry(0.42, 8, 6);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffd88a, emissiveIntensity: 1.6 });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, 90);
  const lamps = new THREE.InstancedMesh(lampGeo, lampMat, 90);
  let pi = 0;
  for (let i = 0; i < samples.length && pi < 90; i += 11) {
    const sm = samples[i];
    const side = pi % 2 === 0 ? 1 : -1;
    const p = new THREE.Vector3().copy(sm.pos).addScaledVector(sm.right, side * (sm.halfWidth + 7.4));
    m.compose(new THREE.Vector3(p.x, p.y + 4.5, p.z), q.identity(), new THREE.Vector3(1, 1, 1));
    poles.setMatrixAt(pi, m);
    m.compose(new THREE.Vector3(p.x, p.y + 9.1, p.z), q.identity(), new THREE.Vector3(1, 1, 1));
    lamps.setMatrixAt(pi, m);
    pi++;
  }
  poles.count = pi;
  lamps.count = pi;
  poles.instanceMatrix.needsUpdate = true;
  lamps.instanceMatrix.needsUpdate = true;
  poles.castShadow = true;
  group.add(poles, lamps);

  // 报废汽车：装饰，可制造窄路段压迫感
  const wreckMat = new THREE.MeshStandardMaterial({ color: 0x7d6f5f, roughness: 0.9, metalness: 0.2, flatShading: true });
  for (let i = 0; i < 6; i++) {
    const sm = samples[Math.floor((i + 0.35) * (samples.length / 6)) % samples.length];
    const side = i % 2 === 0 ? -1 : 1;
    const p = new THREE.Vector3().copy(sm.pos).addScaledVector(sm.right, side * (sm.halfWidth + 8.5));
    const car = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.8, 4.2), wreckMat);
    body.position.y = 0.62;
    body.rotation.z = 0.05;
    body.castShadow = true;
    car.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.72, 1.9), wreckMat);
    cabin.position.set(0.05, 1.24, 0.2);
    cabin.castShadow = true;
    car.add(cabin);
    car.position.copy(p);
    car.rotation.y = rnd() * TAU;
    group.add(car);
  }

  return { group };
}

/** 起终点门架 + 计时牌 */
function buildStartGate(track) {
  const g = new THREE.Group();
  const sm = track.samples[0];
  const yaw = Math.atan2(sm.tangent.x, sm.tangent.z);

  const gate = new THREE.Group();
  gate.position.copy(sm.pos);
  gate.rotation.y = yaw;
  g.add(gate);

  const metal = new THREE.MeshStandardMaterial({ color: 0x3a3d44, metalness: 0.7, roughness: 0.4 });
  const span = sm.halfWidth * 2 + 3.2;
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 9, 0.7), metal);
    pillar.position.set(side * (span / 2), 4.5, 0);
    pillar.castShadow = true;
    gate.add(pillar);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(span + 0.7, 1.1, 0.9), metal);
  beam.position.y = 9;
  beam.castShadow = true;
  gate.add(beam);

  // 格子旗横幅
  const bannerMat = new THREE.MeshStandardMaterial({
    map: checkeredTexture(),
    roughness: 0.65,
    emissive: 0x171717,
    emissiveIntensity: 0.5,
    side: THREE.DoubleSide,
  });
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(span, 1.9), bannerMat);
  banner.position.set(0, 7.6, 0);
  gate.add(banner);

  // 地面起跑线
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(span, 2.6),
    new THREE.MeshStandardMaterial({ map: checkeredTexture(), roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }),
  );
  line.rotation.x = -Math.PI / 2;
  line.position.set(0, 0.06, 0);
  gate.add(line);

  // 计时牌
  const timing = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 2.2),
    new THREE.MeshStandardMaterial({ color: 0x101318, emissive: 0x0b2a3a, emissiveIntensity: 1.4, roughness: 0.4 }),
  );
  timing.position.set(0, 10.6, 0);
  gate.add(timing);

  // 远端的弯道指示牌
  return g;
}

/** 天空里的云：几层半透明平面，缓慢移动 */
function buildClouds(rnd) {
  const group = new THREE.Group();
  const tex = makeCloudTexture();
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
  const layers = [];
  for (let i = 0; i < 16; i++) {
    const w = 260 + rnd() * 420;
    const h = w * (0.32 + rnd() * 0.2);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    const ang = rnd() * TAU;
    const rad = 700 + rnd() * 900;
    mesh.position.set(Math.cos(ang) * rad, 150 + rnd() * 260, Math.sin(ang) * rad);
    mesh.rotation.y = -ang + Math.PI / 2;
    group.add(mesh);
    layers.push({ mesh, speed: 0.7 + rnd() * 1.6, baseX: mesh.position.x });
  }
  return {
    group,
    update(dt) {
      for (const l of layers) {
        l.mesh.position.x += dt * l.speed;
        if (l.mesh.position.x > 1700) l.mesh.position.x = -1700;
      }
    },
  };
}

function makeCloudTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const rnd = mulberry32(4242);
  ctx.clearRect(0, 0, 256, 128);
  for (let i = 0; i < 60; i++) {
    const x = 30 + rnd() * 196;
    const y = 44 + rnd() * 52;
    const r = 12 + rnd() * 42;
    const grd = ctx['create' + 'RadialGradient'](x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(255,252,244,0.32)');
    grd.addColorStop(1, 'rgba(255,250,238,0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
