import * as THREE from 'three';

export const ROAD_WIDTH = 18;
const CURB_WIDTH = 1.6;
const SAMPLE_COUNT = 360;

/**
 * 构建 3D 海滨阳光环岛赛道（马里奥赛车风格）
 */
export function buildTrack(scene) {
  // 闭合赛道控制点：包含海滨大直道、上坡拱桥、S弯、大回环弯道
  const controlPoints = [
    new THREE.Vector3(0, 0.2, 0),
    new THREE.Vector3(0, 0.2, 65),
    new THREE.Vector3(38, 1.5, 118),
    new THREE.Vector3(105, 6.5, 130),
    new THREE.Vector3(165, 9.5, 92),   // 海景高坡观景弯
    new THREE.Vector3(182, 5.0, 22),
    new THREE.Vector3(142, 1.0, -35),
    new THREE.Vector3(158, 0.5, -102), // S弯切角
    new THREE.Vector3(106, 2.2, -155),
    new THREE.Vector3(36, 4.0, -142),
    new THREE.Vector3(-24, 1.2, -108),
    new THREE.Vector3(-42, 0.2, -52),
  ];

  const curve = new THREE.CatmullRomCurve3(controlPoints, true, 'catmullrom', 0.5);
  const totalLength = curve.getLength();

  // 预采样赛道骨架，便于快速碰撞查询与贴地计算
  const samples = [];
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const t = i / SAMPLE_COUNT;
    const pos = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const up = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    samples.push({ t, pos, tangent, right });
  }

  // ==================== 1. 路面 + 红白路肩几何体 ====================
  const roadPositions = [];
  const roadColors = [];
  const roadIndices = [];
  const halfRoad = ROAD_WIDTH / 2;
  const halfTotal = halfRoad + CURB_WIDTH;

  const colAsphalt = new THREE.Color(0x334155);
  const colAsphaltLight = new THREE.Color(0x3f4f66);
  const colRed = new THREE.Color(0xef4444);
  const colWhite = new THREE.Color(0xf8fafc);

  // 横截面 4 个顶点：左外沿(-halfTotal), 左路沿(-halfRoad), 右路沿(+halfRoad), 右外沿(+halfTotal)
  const offsets = [-halfTotal, -halfRoad, halfRoad, halfTotal];
  for (let i = 0; i <= SAMPLE_COUNT; i++) {
    const s = samples[i % SAMPLE_COUNT];
    const stripe = Math.floor(i / 2) % 2 === 0;
    const curbCol = stripe ? colRed : colWhite;
    const asphaltCol = i % 2 === 0 ? colAsphalt : colAsphaltLight;

    // 0: 左外, 1: 左内, 2: 右内, 3: 右外
    for (let k = 0; k < 4; k++) {
      const x = s.pos.x + s.right.x * offsets[k];
      const y = s.pos.y + (k === 0 || k === 3 ? 0.08 : 0);
      const z = s.pos.z + s.right.z * offsets[k];
      roadPositions.push(x, y, z);
      const c = k === 0 || k === 3 ? curbCol : asphaltCol;
      roadColors.push(c.r, c.g, c.b);
    }

    if (i < SAMPLE_COUNT) {
      const base = i * 4;
      const next = (i + 1) * 4;
      // 3 条带：左路肩(0-1)、主路面(1-2)、右路肩(2-3)
      for (let strip = 0; strip < 3; strip++) {
        const a = base + strip;
        const b = base + strip + 1;
        const c = next + strip;
        const d = next + strip + 1;
        // 逆时针朝上绕序，确保法线朝 +Y
        roadIndices.push(a, b, c);
        roadIndices.push(b, d, c);
      }
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
  roadGeo.setAttribute('color', new THREE.Float32BufferAttribute(roadColors, 3));
  roadGeo.setIndex(roadIndices);
  roadGeo.computeVertexNormals();

  const roadMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  // 赛道下方支撑墩（高架坡道视觉支撑）
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });
  for (let i = 0; i < SAMPLE_COUNT; i += 14) {
    const s = samples[i];
    if (s.pos.y > 1.8) {
      const h = s.pos.y + 4;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, h, 10), pillarMat);
      pillar.position.set(s.pos.x, s.pos.y - h / 2 - 0.1, s.pos.z);
      scene.add(pillar);
    }
  }

  // 路面中线虚线
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  for (let i = 0; i < SAMPLE_COUNT; i += 4) {
    const s = samples[i];
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 2.2), dashMat);
    dash.position.set(s.pos.x, s.pos.y + 0.04, s.pos.z);
    dash.rotation.x = -Math.PI / 2;
    dash.rotation.z = -Math.atan2(s.tangent.x, s.tangent.z);
    scene.add(dash);
  }

  // ==================== 2. 起终点拱门 + 格子线 ====================
  const startSample = samples[0];
  const startYaw = Math.atan2(startSample.tangent.x, startSample.tangent.z);
  const archGroup = new THREE.Group();
  archGroup.position.copy(startSample.pos);
  archGroup.rotation.y = startYaw;
  scene.add(archGroup);

  const postMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 });
  const bannerMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 });
  [-halfRoad - 1.2, halfRoad + 1.2].forEach((x) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 11, 12), postMat);
    post.position.set(x, 5.5, 0);
    post.castShadow = true;
    archGroup.add(post);
  });

  const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 4, 2.2, 1.4), bannerMat);
  crossBeam.position.set(0, 10.6, 0);
  crossBeam.castShadow = true;
  archGroup.add(crossBeam);

  // 黑白格子起跑线
  const cols = 12;
  const tileW = ROAD_WIDTH / cols;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < cols; c++) {
      const isBlack = (r + c) % 2 === 0;
      const tile = new THREE.Mesh(
        new THREE.PlaneGeometry(tileW, 1.3),
        new THREE.MeshBasicMaterial({ color: isBlack ? 0x0f172a : 0xffffff })
      );
      tile.rotation.x = -Math.PI / 2;
      tile.position.set(-halfRoad + tileW * (c + 0.5), 0.05, (r - 0.5) * 1.3);
      archGroup.add(tile);
    }
  }

  // ==================== 3. 彩虹加速板（Boost Pads） ====================
  const boostTs = [0.09, 0.24, 0.42, 0.58, 0.76, 0.91];
  const boostPads = [];
  const boostMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide });
  boostTs.forEach((t, idx) => {
    const s = samples[Math.floor(t * SAMPLE_COUNT) % SAMPLE_COUNT];
    const lateral = idx % 2 === 0 ? -2.8 : 2.8;
    const pos = s.pos.clone().addScaledVector(s.right, lateral);
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 6.2), boostMat);
    pad.position.set(pos.x, pos.y + 0.07, pos.z);
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = -Math.atan2(s.tangent.x, s.tangent.z);
    scene.add(pad);
    boostPads.push({ pos, radius: 3.2, mesh: pad });
  });

  // ==================== 4. 问号道具箱（Item Boxes） ====================
  const itemBoxTs = [0.14, 0.34, 0.52, 0.71, 0.86];
  const itemBoxes = [];
  const boxGeo = new THREE.BoxGeometry(1.75, 1.75, 1.75);
  const boxMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.45,
    roughness: 0.2,
    metalness: 0.3,
    transparent: true,
    opacity: 0.9,
  });

  itemBoxTs.forEach((t) => {
    const s = samples[Math.floor(t * SAMPLE_COUNT) % SAMPLE_COUNT];
    [-4.5, 0, 4.5].forEach((lat) => {
      const pos = s.pos.clone().addScaledVector(s.right, lat);
      pos.y += 1.5;
      const mesh = new THREE.Mesh(boxGeo, boxMat.clone());
      mesh.position.copy(pos);
      mesh.castShadow = true;
      scene.add(mesh);
      itemBoxes.push({
        pos,
        mesh,
        active: true,
        respawnTimer: 0,
      });
    });
  });

  // ==================== 5. 赛道金币（Coins） ====================
  const coins = [];
  const coinGeo = new THREE.CylinderGeometry(0.7, 0.7, 0.18, 16);
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
    roughness: 0.2,
    metalness: 0.7,
  });
  for (let i = 0; i < 24; i++) {
    const t = (i / 24 + 0.04) % 1;
    const s = samples[Math.floor(t * SAMPLE_COUNT) % SAMPLE_COUNT];
    const lat = Math.sin(i * 1.3) * 4.5;
    const pos = s.pos.clone().addScaledVector(s.right, lat);
    pos.y += 1.05;
    const mesh = new THREE.Mesh(coinGeo, coinMat);
    mesh.rotation.z = Math.PI / 2;
    mesh.position.copy(pos);
    scene.add(mesh);
    coins.push({ pos, mesh, active: true, respawnTimer: 0 });
  }

  // ==================== 6. 海滨岛屿景观装饰 ====================
  // 碧蓝大海
  const ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(1600, 1600),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.25, metalness: 0.15 })
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(60, -2.5, -20);
  scene.add(ocean);

  // 金色沙滩岛屿基底
  const island = new THREE.Mesh(
    new THREE.CylinderGeometry(185, 205, 3.2, 48),
    new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.95 })
  );
  island.position.set(65, -2.2, -15);
  island.receiveShadow = true;
  scene.add(island);

  // 中央绿地草坪（顶面在 y = -0.35，绝不遮挡路面）
  const grass = new THREE.Mesh(
    new THREE.CylinderGeometry(118, 130, 1.2, 36),
    new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.9 })
  );
  grass.position.set(65, -0.95, -15);
  grass.receiveShadow = true;
  scene.add(grass);

  // 椰子树装饰（沿赛道外侧分布）
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 });
  for (let i = 0; i < SAMPLE_COUNT; i += 16) {
    const s = samples[i];
    const side = i % 32 === 0 ? 1 : -1;
    const dist = halfTotal + 7 + (i % 5);
    const treePos = s.pos.clone().addScaledVector(s.right, side * dist);
    if (treePos.y > 4) continue;

    const tree = new THREE.Group();
    tree.position.set(treePos.x, -0.2, treePos.z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.5, 6.2, 8), trunkMat);
    trunk.position.y = 3.1;
    trunk.rotation.z = side * 0.12;
    trunk.castShadow = true;
    tree.add(trunk);

    for (let l = 0; l < 5; l++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.8, 6), leafMat);
      leaf.position.set(side * 0.4, 6.1, 0);
      leaf.rotation.z = Math.PI / 2 - 0.35;
      leaf.rotation.y = (l / 5) * Math.PI * 2;
      tree.add(leaf);
    }
    scene.add(tree);
  }

  // 空中漂浮热气球
  const balloonColors = [0xef4444, 0xfacc15, 0xa855f7, 0x22c55e];
  const balloons = [];
  balloonColors.forEach((col, i) => {
    const bGroup = new THREE.Group();
    const angle = (i / balloonColors.length) * Math.PI * 2;
    bGroup.position.set(65 + Math.cos(angle) * 95, 36 + i * 5, -15 + Math.sin(angle) * 95);
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(6.5, 16, 14),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 })
    );
    bGroup.add(sphere);
    const basket = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.8, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x92400e })
    );
    basket.position.y = -8.5;
    bGroup.add(basket);
    scene.add(bGroup);
    balloons.push({ group: bGroup, baseY: bGroup.position.y, phase: i * 1.5 });
  });

  // 蓬松卡通白云
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (let i = 0; i < 14; i++) {
    const cloud = new THREE.Group();
    const ang = (i / 14) * Math.PI * 2;
    const rad = 140 + (i % 3) * 55;
    cloud.position.set(65 + Math.cos(ang) * rad, 55 + (i % 4) * 6, -15 + Math.sin(ang) * rad);
    for (let p = 0; p < 3; p++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(5 + (p === 1 ? 2.5 : 0), 10, 10), cloudMat);
      puff.position.set((p - 1) * 5.2, p === 1 ? 1.5 : 0, 0);
      cloud.add(puff);
    }
    scene.add(cloud);
  }

  /**
   * 查找距离 (x, z) 最近的赛道采样点（支持传入上次索引加速）
   */
  function findClosest(x, z, hintIdx = -1) {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    const searchRange = hintIdx >= 0 ? 28 : SAMPLE_COUNT;
    const startIdx = hintIdx >= 0 ? hintIdx - searchRange : 0;
    const endIdx = hintIdx >= 0 ? hintIdx + searchRange : SAMPLE_COUNT - 1;

    for (let raw = startIdx; raw <= endIdx; raw++) {
      const i = ((raw % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT;
      const p = samples[i].pos;
      const dx = x - p.x;
      const dz = z - p.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }

    const s = samples[bestIdx];
    const dx = x - s.pos.x;
    const dz = z - s.pos.z;
    const lateral = dx * s.right.x + dz * s.right.z;

    return {
      index: bestIdx,
      t: s.t,
      sample: s,
      lateral,
      dist: Math.sqrt(bestDistSq),
    };
  }

  function updateDecorations(dt, elapsed) {
    // 道具箱旋转与刷新
    for (const box of itemBoxes) {
      if (box.active) {
        box.mesh.rotation.y += dt * 1.9;
        box.mesh.rotation.x += dt * 1.1;
        box.mesh.position.y = box.pos.y + Math.sin(elapsed * 3.2 + box.pos.x) * 0.25;
      } else {
        box.respawnTimer -= dt;
        if (box.respawnTimer <= 0) {
          box.active = true;
          box.mesh.visible = true;
        }
      }
    }
    // 金币旋转与刷新
    for (const c of coins) {
      if (c.active) {
        c.mesh.rotation.y += dt * 2.8;
      } else {
        c.respawnTimer -= dt;
        if (c.respawnTimer <= 0) {
          c.active = true;
          c.mesh.visible = true;
        }
      }
    }
    // 热气球上下浮动
    for (const b of balloons) {
      b.group.position.y = b.baseY + Math.sin(elapsed * 0.9 + b.phase) * 2.2;
    }
    // 加速板脉冲发光色
    const hue = (elapsed * 0.45) % 1;
    boostMat.color.setHSL(hue, 0.95, 0.58);
  }

  return {
    curve,
    samples,
    totalLength,
    boostPads,
    itemBoxes,
    coins,
    findClosest,
    updateDecorations,
  };
}
