import * as THREE from 'three';
import { createBuildingTexture, createRoadTexture, createBillboardTexture } from './textures.js';

export const CITY_HALF = 210;
export const BLOCK_SIZE = 70; // 道路中心间距
export const ROAD_WIDTH = 18;

export function buildCyberCity(scene) {
  const buildings = []; // { minX, maxX, minZ, maxZ, height }
  const ramps = [];     // { x, z, dirX, dirZ, width, length, height, mesh }
  const sprayZones = []; // { x, z, radius, ringMesh }
  const shards = [];    // { x, y, z, collected, mesh }
  const props = [];     // 可破坏路障/能量桶 { mesh, vx, vy, vz, broken, radius }
  const flyingCars = [];

  // 1. 地面与道路网格
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x070a14,
    roughness: 0.45,
    metalness: 0.35
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(CITY_HALF * 2.4, CITY_HALF * 2.4), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const roadTex = createRoadTexture();
  roadTex.repeat.set(1, 22);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.25,
    metalness: 0.4
  });

  const roadCoords = [-140, -70, 0, 70, 140];
  for (const coord of roadCoords) {
    // 纵向大道
    const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, CITY_HALF * 2.1), roadMat);
    roadNS.rotation.x = -Math.PI / 2;
    roadNS.position.set(coord, 0.03, 0);
    scene.add(roadNS);

    // 横向大道
    const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, CITY_HALF * 2.1), roadMat);
    roadEW.rotation.x = -Math.PI / 2;
    roadEW.rotation.z = Math.PI / 2;
    roadEW.position.set(0, 0.04, coord);
    scene.add(roadEW);
  }

  // 2. 街区摩天大楼与霓虹装饰
  const accentColors = ['#00f3ff', '#ff00aa', '#ffe600', '#00ff88', '#9d4edd'];
  const texCache = accentColors.map((c) => createBuildingTexture(c));

  const billboardSpecs = [
    ['NEON BEAK', 'CYBER DRIFT 2099', '#00f3ff', '#ff00aa'],
    ['PELICA CORP', 'HYPER-WING TECH', '#ff00aa', '#ffe600'],
    ['NITRO FUEL', 'OVERDRIVE +200%', '#00ff88', '#00f3ff'],
    ['NEO-PELICA', 'SECTOR 07 OPEN', '#ffe600', '#ff00aa']
  ];
  const billboardTexs = billboardSpecs.map((s) => createBillboardTexture(...s));

  const blockCenters = [-175, -105, -35, 35, 105, 175];
  let bIdx = 0;

  for (const bx of blockCenters) {
    for (const bz of blockCenters) {
      // 中央广场留作特技公园与出生点周边开阔区
      if (Math.abs(bx) === 35 && Math.abs(bz) === 35 && bx > 0 && bz > 0) {
        continue;
      }

      // 每个街区生成 1~2 栋摩天楼
      const isDowntown = Math.abs(bx) < 110 && Math.abs(bz) < 110;
      const w = 22 + (bIdx * 7) % 16;
      const d = 22 + (bIdx * 11) % 16;
      const h = isDowntown ? 34 + (bIdx * 17) % 52 : 18 + (bIdx * 13) % 34;

      const colorIdx = bIdx % accentColors.length;
      const bMat = new THREE.MeshStandardMaterial({
        map: texCache[colorIdx],
        roughness: 0.35,
        metalness: 0.55
      });

      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bMat);
      mesh.position.set(bx, h / 2, bz);
      scene.add(mesh);

      // 屋顶霓虹边框
      const roofNeonMat = new THREE.MeshStandardMaterial({
        color: accentColors[colorIdx],
        emissive: accentColors[colorIdx],
        emissiveIntensity: 2.2
      });
      const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.7, d + 0.5), roofNeonMat);
      roofTrim.position.set(bx, h + 0.35, bz);
      scene.add(roofTrim);

      // 部分高楼加全息广告牌
      if (bIdx % 3 === 0) {
        const bbMat = new THREE.MeshBasicMaterial({
          map: billboardTexs[bIdx % billboardTexs.length],
          side: THREE.DoubleSide
        });
        const bb = new THREE.Mesh(new THREE.PlaneGeometry(16, 8), bbMat);
        bb.position.set(bx, Math.min(h * 0.65, 24), bz + d / 2 + 0.35);
        scene.add(bb);
      }

      buildings.push({
        minX: bx - w / 2 - 0.8,
        maxX: bx + w / 2 + 0.8,
        minZ: bz - d / 2 - 0.8,
        maxZ: bz + d / 2 + 0.8,
        height: h
      });

      bIdx++;
    }
  }

  // 3. 霓虹路灯（沿主干道）
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1b2338, metalness: 0.8, roughness: 0.3 });
  const lampMatCyan = new THREE.MeshStandardMaterial({
    color: 0x00f3ff,
    emissive: 0x00f3ff,
    emissiveIntensity: 2.8
  });
  const lampMatMag = new THREE.MeshStandardMaterial({
    color: 0xff00aa,
    emissive: 0xff00aa,
    emissiveIntensity: 2.8
  });

  for (const coord of [-70, 0, 70]) {
    for (let z = -160; z <= 160; z += 40) {
      if (Math.abs(z % 70) < 12) continue;
      const side = (z / 40) % 2 === 0 ? 1 : -1;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 9, 6), poleMat);
      pole.position.set(coord + side * 11, 4.5, z);
      scene.add(pole);

      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 0.28, 0.45),
        side > 0 ? lampMatCyan : lampMatMag
      );
      lamp.position.set(coord + side * 10.2, 9.0, z);
      scene.add(lamp);
    }
  }

  // 4. 特技跳台（Stunt Ramps）
  const rampCoords = [
    { x: 0, z: 32, rotY: 0 },
    { x: 35, z: 35, rotY: Math.PI / 4 },
    { x: 70, z: -32, rotY: Math.PI },
    { x: -70, z: 32, rotY: 0 },
    { x: 0, z: -105, rotY: Math.PI },
    { x: -140, z: 0, rotY: Math.PI / 2 }
  ];

  const rampMat = new THREE.MeshStandardMaterial({
    color: 0x151b30,
    roughness: 0.3,
    metalness: 0.7
  });
  const rampStripMat = new THREE.MeshStandardMaterial({
    color: 0xffe600,
    emissive: 0xffe600,
    emissiveIntensity: 2.4
  });

  for (const rc of rampCoords) {
    const rGroup = new THREE.Group();
    rGroup.position.set(rc.x, 0, rc.z);
    rGroup.rotation.y = rc.rotY;

    const slope = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.4, 14), rampMat);
    slope.position.set(0, 1.8, 0);
    slope.rotation.x = -0.26;
    rGroup.add(slope);

    const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.45, 14), rampStripMat);
    stripL.position.set(-3.55, 1.85, 0);
    stripL.rotation.x = -0.26;
    rGroup.add(stripL);

    const stripR = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.45, 14), rampStripMat);
    stripR.position.set(3.55, 1.85, 0);
    stripR.rotation.x = -0.26;
    rGroup.add(stripR);

    scene.add(rGroup);
    ramps.push({
      x: rc.x,
      z: rc.z,
      radius: 7.5,
      boostY: 16.5,
      mesh: rGroup
    });
  }

  // 5. 涂装消星站（Spray & Clear）
  const sprayCoords = [
    { x: 35, z: 35 },
    { x: -70, z: -70 },
    { x: 140, z: -70 }
  ];
  const sprayMat = new THREE.MeshBasicMaterial({
    color: 0x00ff88,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide
  });

  for (const sc of sprayCoords) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 4.5, 24, 1, true), sprayMat);
    ring.position.set(sc.x, 2.25, sc.z);
    scene.add(ring);

    const floorDisc = new THREE.Mesh(
      new THREE.RingGeometry(4.6, 5.6, 24),
      new THREE.MeshBasicMaterial({ color: 0x00ff88, side: THREE.DoubleSide })
    );
    floorDisc.rotation.x = -Math.PI / 2;
    floorDisc.position.set(sc.x, 0.08, sc.z);
    scene.add(floorDisc);

    sprayZones.push({ x: sc.x, z: sc.z, radius: 6.0, ringMesh: ring });
  }

  // 6. 24 个发光数据核心（Data Shards）
  const shardGeo = new THREE.OctahedronGeometry(0.85, 0);
  const shardMat = new THREE.MeshStandardMaterial({
    color: 0x00f3ff,
    emissive: 0x00f3ff,
    emissiveIntensity: 2.8,
    roughness: 0.1
  });

  for (let i = 0; i < 24; i++) {
    const onNS = i % 2 === 0;
    const lane = roadCoords[i % roadCoords.length];
    const along = -150 + ((i * 29) % 300);
    const x = onNS ? lane + (i % 3 - 1) * 4 : along;
    const z = onNS ? along : lane + (i % 3 - 1) * 4;
    const mesh = new THREE.Mesh(shardGeo, shardMat);
    mesh.position.set(x, 1.8, z);
    scene.add(mesh);
    shards.push({ x, y: 1.8, z, collected: false, mesh });
  }

  // 7. 街头可破坏能量桶与霓虹路障
  const barrelGeo = new THREE.CylinderGeometry(0.55, 0.55, 1.4, 10);
  const barrelMat = new THREE.MeshStandardMaterial({
    color: 0xff2a55,
    emissive: 0xff2a55,
    emissiveIntensity: 1.8,
    roughness: 0.3
  });

  for (let i = 0; i < 36; i++) {
    const lane = roadCoords[i % roadCoords.length];
    const offset = (i % 2 === 0 ? 1 : -1) * 7.8;
    const posAlong = -160 + (i * 19) % 320;
    const isNS = i % 3 !== 0;
    const x = isNS ? lane + offset : posAlong;
    const z = isNS ? posAlong : lane + offset;

    const mesh = new THREE.Mesh(barrelGeo, barrelMat);
    mesh.position.set(x, 0.7, z);
    scene.add(mesh);
    props.push({ mesh, vx: 0, vy: 0, vz: 0, broken: false, radius: 1.0 });
  }

  // 8. 高空赛博飞车流（Flying Traffic）
  const flyGeo = new THREE.BoxGeometry(1.6, 0.5, 4.2);
  for (let i = 0; i < 26; i++) {
    const isCyan = i % 2 === 0;
    const mat = new THREE.MeshBasicMaterial({ color: isCyan ? 0x00f3ff : 0xff00aa });
    const mesh = new THREE.Mesh(flyGeo, mat);
    const axis = i % 2 === 0 ? 'z' : 'x';
    const dir = i % 4 < 2 ? 1 : -1;
    const y = 34 + (i % 6) * 10;
    const x = axis === 'z' ? roadCoords[i % roadCoords.length] + dir * 6 : (Math.random() - 0.5) * 380;
    const z = axis === 'x' ? roadCoords[i % roadCoords.length] + dir * 6 : (Math.random() - 0.5) * 380;
    mesh.position.set(x, y, z);
    if (axis === 'x') mesh.rotation.y = Math.PI / 2;
    scene.add(mesh);
    flyingCars.push({ mesh, axis, dir, speed: 32 + (i % 5) * 10 });
  }

  return {
    buildings,
    ramps,
    sprayZones,
    shards,
    props,
    flyingCars,
    roadCoords
  };
}

// 检测点是否撞到建筑物，返回推离后的位置
export function resolveBuildingCollision(x, z, radius, buildings) {
  let nx = x;
  let nz = z;
  let hit = false;

  for (const b of buildings) {
    if (nx + radius > b.minX && nx - radius < b.maxX && nz + radius > b.minZ && nz - radius < b.maxZ) {
      hit = true;
      const dl = Math.abs((nx + radius) - b.minX);
      const dr = Math.abs(b.maxX - (nx - radius));
      const dt = Math.abs((nz + radius) - b.minZ);
      const db = Math.abs(b.maxZ - (nz - radius));
      const m = Math.min(dl, dr, dt, db);
      if (m === dl) nx = b.minX - radius;
      else if (m === dr) nx = b.maxX + radius;
      else if (m === dt) nz = b.minZ - radius;
      else nz = b.maxZ + radius;
    }
  }

  // 城市边界限制
  const limit = CITY_HALF - 4;
  if (nx < -limit) { nx = -limit; hit = true; }
  if (nx > limit) { nx = limit; hit = true; }
  if (nz < -limit) { nz = -limit; hit = true; }
  if (nz > limit) { nz = limit; hit = true; }

  return { x: nx, z: nz, hit };
}
