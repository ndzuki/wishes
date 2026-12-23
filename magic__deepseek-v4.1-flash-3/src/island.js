import * as THREE from 'three';
import {
  TAU,
  createGlowTexture,
  createGrassTexture,
  createRng,
  createRoadTexture,
  createSignTexture,
  cylinderBetween,
  ellipsoid,
  markShadows,
  tubeFromPoints,
} from './utils.js';

const ROAD_INNER = 5.35;
const ROAD_OUTER = 8.72;
const ISLAND_RADIUS = 10.42;

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function createRingStrip(inner, outer, y, uRepeat, segments = 256) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= segments; i += 1) {
    const angle = (i / segments) * TAU;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    positions.push(cos * inner, y, sin * inner);
    positions.push(cos * outer, y, sin * outer);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push((i / segments) * uRepeat, 0, (i / segments) * uRepeat, 1);
    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

export function createIsland({ anisotropy = 4 } = {}) {
  const island = new THREE.Group();
  island.name = 'lighthouse-island';
  const rng = createRng(20261223);

  const materials = {
    road: new THREE.MeshStandardMaterial({
      map: createRoadTexture(anisotropy),
      roughness: 0.84,
      metalness: 0.04,
      side: THREE.DoubleSide,
    }),
    grass: new THREE.MeshStandardMaterial({
      map: createGrassTexture(anisotropy),
      roughness: 0.96,
    }),
    curb: new THREE.MeshStandardMaterial({ color: 0xf1e2c1, roughness: 0.7 }),
    cliff: new THREE.MeshStandardMaterial({ color: 0x92715d, roughness: 0.98 }),
    cliffDark: new THREE.MeshStandardMaterial({ color: 0x59504b, roughness: 1 }),
    rock: new THREE.MeshStandardMaterial({ color: 0x716c66, roughness: 0.95 }),
    rockLight: new THREE.MeshStandardMaterial({ color: 0x928a7d, roughness: 0.94 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf7edda, roughness: 0.72 }),
    creamStone: new THREE.MeshStandardMaterial({ color: 0xe9d9b8, roughness: 0.86 }),
    red: new THREE.MeshStandardMaterial({ color: 0xd45443, roughness: 0.74 }),
    teal: new THREE.MeshStandardMaterial({ color: 0x25474f, roughness: 0.58, metalness: 0.18 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x3f474d, roughness: 0.42, metalness: 0.7 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x85572f, roughness: 0.86 }),
    woodDark: new THREE.MeshStandardMaterial({ color: 0x5e3b24, roughness: 0.9 }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x775136, roughness: 0.92 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x2e6d4d, roughness: 0.92 }),
    leafLight: new THREE.MeshStandardMaterial({ color: 0x43835b, roughness: 0.92 }),
    leafPalm: new THREE.MeshStandardMaterial({ color: 0x3b7f55, roughness: 0.9, side: THREE.DoubleSide }),
    lanternGlass: new THREE.MeshStandardMaterial({
      color: 0xffe5ac,
      emissive: 0xffb54a,
      emissiveIntensity: 1.2,
      roughness: 0.22,
      metalness: 0.08,
      transparent: true,
      opacity: 0.92,
    }),
    windowGlass: new THREE.MeshStandardMaterial({
      color: 0xffe7b5,
      emissive: 0xffb34c,
      emissiveIntensity: 0.4,
      roughness: 0.25,
    }),
    lampBulb: new THREE.MeshStandardMaterial({
      color: 0xffe8b7,
      emissive: 0xffb24a,
      emissiveIntensity: 0.8,
      roughness: 0.3,
    }),
    sign: new THREE.MeshStandardMaterial({
      map: createSignTexture(anisotropy),
      roughness: 0.8,
      side: THREE.DoubleSide,
    }),
  };

  // ------------------------------------------------------------------ 道路与草地

  const road = new THREE.Mesh(createRingStrip(ROAD_INNER, ROAD_OUTER, 0.03, 24, 320), materials.road);
  road.receiveShadow = true;
  island.add(road);

  for (const radius of [ROAD_INNER, ROAD_OUTER]) {
    const curb = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.075, 8, 200), materials.curb);
    curb.rotation.x = Math.PI / 2;
    curb.position.y = 0.03;
    curb.receiveShadow = true;
    island.add(curb);
  }

  // 路中央的反光小钉
  const reflectorMaterial = new THREE.MeshStandardMaterial({
    color: 0xf6e3b6,
    emissive: 0xffc36b,
    emissiveIntensity: 0.15,
    roughness: 0.35,
  });
  for (let i = 0; i < 24; i += 1) {
    const angle = (i / 24) * TAU;
    const stud = ellipsoid(0.055, 0.025, 0.095, reflectorMaterial, 12, 8);
    stud.position.set(Math.cos(angle) * 7.0, 0.055, Math.sin(angle) * 7.0);
    stud.rotation.y = -angle;
    island.add(stud);
  }

  const innerGrass = new THREE.Mesh(new THREE.CircleGeometry(ROAD_INNER - 0.06, 96), materials.grass);
  innerGrass.rotation.x = -Math.PI / 2;
  innerGrass.position.y = 0.0;
  innerGrass.receiveShadow = true;
  island.add(innerGrass);

  const outerGrass = new THREE.Mesh(
    new THREE.RingGeometry(ROAD_OUTER + 0.06, ISLAND_RADIUS, 128),
    materials.grass,
  );
  outerGrass.rotation.x = -Math.PI / 2;
  outerGrass.position.y = 0.0;
  outerGrass.receiveShadow = true;
  island.add(outerGrass);

  // 岛体悬崖
  const cliff = new THREE.Mesh(
    new THREE.CylinderGeometry(ISLAND_RADIUS, ISLAND_RADIUS + 0.35, 1.8, 96, 1, true),
    materials.cliff,
  );
  cliff.position.y = -0.9;
  cliff.receiveShadow = true;
  island.add(cliff);

  const cliffBase = new THREE.Mesh(
    new THREE.CylinderGeometry(ISLAND_RADIUS + 0.25, 7.4, 2.4, 64, 1, true),
    materials.cliffDark,
  );
  cliffBase.position.y = -3.0;
  island.add(cliffBase);

  const bottomCap = new THREE.Mesh(new THREE.CircleGeometry(7.4, 48), materials.cliffDark);
  bottomCap.rotation.x = Math.PI / 2;
  bottomCap.position.y = -4.2;
  island.add(bottomCap);

  // 悬崖边散落的岩石
  const rockGeometry = new THREE.DodecahedronGeometry(1, 0);
  for (let i = 0; i < 26; i += 1) {
    const angle = (i / 26) * TAU + (rng() - 0.5) * 0.16;
    const radius = ISLAND_RADIUS - 0.25 + rng() * 0.7;
    const rock = new THREE.Mesh(rockGeometry, i % 3 === 0 ? materials.rockLight : materials.rock);
    const scale = 0.28 + rng() * 0.38;
    rock.position.set(
      Math.cos(angle) * radius,
      -0.62 + rng() * 0.32,
      Math.sin(angle) * radius,
    );
    rock.scale.set(scale * (0.8 + rng() * 0.4), scale * (0.7 + rng() * 0.6), scale);
    rock.rotation.set(rng() * 1.2, rng() * TAU, rng() * 0.8);
    island.add(rock);
  }

  // ------------------------------------------------------------------ 灯塔

  const lighthouse = new THREE.Group();
  island.add(lighthouse);

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.25, 0.35, 48), materials.creamStone);
  plinth.position.y = 0.175;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  lighthouse.add(plinth);

  const towerBands = [
    { bottom: 1.45, top: 1.2, height: 2.7, y: 1.7, material: materials.white },
    { bottom: 1.2, top: 1.08, height: 1.1, y: 3.6, material: materials.red },
    { bottom: 1.08, top: 0.95, height: 1.2, y: 4.75, material: materials.white },
    { bottom: 0.95, top: 0.85, height: 0.95, y: 5.825, material: materials.red },
    { bottom: 0.85, top: 0.78, height: 0.75, y: 6.675, material: materials.white },
  ];
  for (const band of towerBands) {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(band.top, band.bottom, band.height, 40),
      band.material,
    );
    mesh.position.y = band.y;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    lighthouse.add(mesh);
  }

  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.16, 0.18, 40), materials.teal);
  gallery.position.y = 7.14;
  gallery.castShadow = true;
  lighthouse.add(gallery);

  const railTop = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.032, 8, 64), materials.metal);
  railTop.rotation.x = Math.PI / 2;
  railTop.position.y = 7.63;
  lighthouse.add(railTop);
  for (let i = 0; i < 14; i += 1) {
    const angle = (i / 14) * TAU;
    lighthouse.add(
      cylinderBetween(
        V(Math.cos(angle) * 1.08, 7.22, Math.sin(angle) * 1.08),
        V(Math.cos(angle) * 1.08, 7.63, Math.sin(angle) * 1.08),
        0.024,
        materials.metal,
        6,
      ),
    );
  }

  const lanternRoom = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.68, 0.86, 28),
    materials.lanternGlass,
  );
  lanternRoom.position.y = 7.66;
  lighthouse.add(lanternRoom);

  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * TAU;
    lighthouse.add(
      cylinderBetween(
        V(Math.cos(angle) * 0.7, 7.22, Math.sin(angle) * 0.7),
        V(Math.cos(angle) * 0.7, 8.1, Math.sin(angle) * 0.7),
        0.026,
        materials.metal,
        6,
      ),
    );
  }
  const lanternTop = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.045, 8, 40), materials.metal);
  lanternTop.rotation.x = Math.PI / 2;
  lanternTop.position.y = 8.1;
  lighthouse.add(lanternTop);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.02, 0.86, 28), materials.red);
  roof.position.y = 8.53;
  roof.castShadow = true;
  lighthouse.add(roof);
  const finialRod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.35, 8), materials.metal);
  finialRod.position.y = 9.1;
  lighthouse.add(finialRod);
  const finial = ellipsoid(0.1, 0.1, 0.1, materials.lampBulb, 14, 10);
  finial.position.y = 9.3;
  lighthouse.add(finial);

  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.08, 0.08), materials.creamStone);
  doorFrame.position.set(0, 0.98, 1.36);
  lighthouse.add(doorFrame);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.92, 0.09), materials.woodDark);
  door.position.set(0, 0.95, 1.41);
  lighthouse.add(door);
  const doorKnob = ellipsoid(0.045, 0.045, 0.045, materials.lampBulb, 12, 8);
  doorKnob.position.set(0.16, 0.95, 1.47);
  lighthouse.add(doorKnob);
  const doorLamp = ellipsoid(0.075, 0.1, 0.075, materials.lampBulb, 14, 10);
  doorLamp.position.set(0, 1.72, 1.4);
  lighthouse.add(doorLamp);

  function addWindow(angle, y, radius, width = 0.32, height = 0.52) {
    const group = new THREE.Group();
    group.rotation.y = angle;
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.1, height + 0.1, 0.06),
      materials.creamStone,
    );
    frame.position.set(0, y, radius);
    group.add(frame);
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, 0.07),
      materials.windowGlass,
    );
    glass.position.set(0, y, radius + 0.025);
    group.add(glass);
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.025, height, 0.08), materials.creamStone);
    mullionV.position.set(0, y, radius + 0.04);
    group.add(mullionV);
    const mullionH = new THREE.Mesh(new THREE.BoxGeometry(width, 0.025, 0.08), materials.creamStone);
    mullionH.position.set(0, y, radius + 0.04);
    group.add(mullionH);
    lighthouse.add(group);
  }
  for (const angle of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    addWindow(angle, 2.25, 1.37);
    addWindow(angle, 4.5, 1.06);
    addWindow(angle, 5.8, 0.94, 0.26, 0.42);
  }

  // 灯塔光束
  const beamMaterial = new THREE.MeshBasicMaterial({
    color: 0xffe2a0,
    transparent: true,
    opacity: 0,
    side: THREE.FrontSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const beamGeometry = new THREE.ConeGeometry(1.6, 22, 28, 1, true);
  beamGeometry.translate(0, -11, 0);
  beamGeometry.rotateZ(Math.PI / 2);
  const beamGroup = new THREE.Group();
  beamGroup.position.y = 7.66;
  const beamA = new THREE.Mesh(beamGeometry, beamMaterial);
  const beamB = new THREE.Mesh(beamGeometry, beamMaterial);
  beamB.rotation.y = Math.PI;
  beamGroup.add(beamA, beamB);
  lighthouse.add(beamGroup);

  const glowTexture = createGlowTexture();
  const lighthouseGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture,
      color: 0xffd68c,
      transparent: true,
      opacity: 0.15,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  lighthouseGlow.position.y = 7.66;
  lighthouseGlow.scale.setScalar(3.8);
  lighthouse.add(lighthouseGlow);

  const lanternLight = new THREE.PointLight(0xffc46a, 0, 30, 2);
  lanternLight.position.set(0, 7.7, 0);
  lighthouse.add(lanternLight);

  // ------------------------------------------------------------------ 守塔人小屋

  const hut = new THREE.Group();
  hut.position.set(3.05, 0, 1.9);
  hut.rotation.y = -0.45;
  island.add(hut);
  const hutWalls = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.4, 1.5), materials.white);
  hutWalls.position.y = 0.7;
  hutWalls.castShadow = true;
  hutWalls.receiveShadow = true;
  hut.add(hutWalls);
  const hutRoof = new THREE.Mesh(new THREE.ConeGeometry(1.48, 0.95, 4), materials.red);
  hutRoof.rotation.y = Math.PI / 4;
  hutRoof.position.y = 1.88;
  hutRoof.castShadow = true;
  hut.add(hutRoof);
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.62, 0.25), materials.creamStone);
  chimney.position.set(0.42, 2.12, -0.24);
  chimney.castShadow = true;
  hut.add(chimney);
  const hutDoor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.86, 0.07), materials.woodDark);
  hutDoor.position.set(-0.28, 0.45, 0.77);
  hut.add(hutDoor);
  const hutDoorKnob = ellipsoid(0.035, 0.035, 0.035, materials.lampBulb, 10, 8);
  hutDoorKnob.position.set(-0.13, 0.46, 0.82);
  hut.add(hutDoorKnob);
  const hutWindowFrame = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.06), materials.creamStone);
  hutWindowFrame.position.set(0.38, 0.86, 0.77);
  hut.add(hutWindowFrame);
  const hutWindow = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.075), materials.windowGlass);
  hutWindow.position.set(0.38, 0.86, 0.8);
  hut.add(hutWindow);
  const hutStep = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.38), materials.creamStone);
  hutStep.position.set(-0.28, 0.06, 0.98);
  hut.add(hutStep);

  // 小屋门前通往公路的踏脚石
  for (let i = 0; i < 4; i += 1) {
    const t = i / 3;
    const angle = 0.55 + t * 0.5;
    const radius = 3.2 + t * 1.8;
    const stone = ellipsoid(0.3, 0.035, 0.22, materials.creamStone, 14, 8);
    stone.position.set(Math.cos(angle) * radius, 0.03, Math.sin(angle) * radius);
    stone.rotation.y = angle + 0.4;
    island.add(stone);
  }

  // ------------------------------------------------------------------ 树木与灌木

  function createCypress(scale = 1, variant = 0) {
    const group = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.95, 10), materials.trunk);
    trunk.position.y = 0.475;
    trunk.castShadow = true;
    group.add(trunk);
    const layers = [
      { radius: 0.66, height: 1.35, y: 1.25 },
      { radius: 0.52, height: 1.08, y: 1.92 },
      { radius: 0.37, height: 0.85, y: 2.52 },
    ];
    layers.forEach((layer, index) => {
      const leaf = new THREE.Mesh(
        new THREE.ConeGeometry(layer.radius, layer.height, 9),
        (index + variant) % 2 === 0 ? materials.leaf : materials.leafLight,
      );
      leaf.position.y = layer.y;
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      group.add(leaf);
    });
    group.scale.setScalar(scale);
    return group;
  }

  const treeLayout = [
    { angle: 1.15, radius: 4.45, scale: 1.12, variant: 0 },
    { angle: 1.8, radius: 4.7, scale: 0.94, variant: 1 },
    { angle: 2.55, radius: 4.35, scale: 1.06, variant: 0 },
    { angle: 3.3, radius: 4.6, scale: 0.9, variant: 1 },
    { angle: 4.2, radius: 4.55, scale: 1.08, variant: 0 },
    { angle: 5.15, radius: 4.55, scale: 0.98, variant: 1 },
    { angle: 5.9, radius: 4.2, scale: 0.86, variant: 0 },
  ];
  for (const tree of treeLayout) {
    const mesh = createCypress(tree.scale, tree.variant);
    mesh.position.set(Math.cos(tree.angle) * tree.radius, 0, Math.sin(tree.angle) * tree.radius);
    mesh.rotation.y = tree.angle * 2.3;
    island.add(mesh);
  }

  function createPalm(height = 3.1) {
    const group = new THREE.Group();
    const segments = 5;
    let previous = V(0, 0, 0);
    for (let i = 1; i <= segments; i += 1) {
      const t = i / segments;
      const point = V(0.3 * t * t, height * t, 0.06 * Math.sin(t * 4));
      group.add(cylinderBetween(previous, point, 0.11 - t * 0.035, materials.trunk, 10));
      previous = point;
    }
    const top = previous.clone();
    const frondCount = 8;
    for (let i = 0; i < frondCount; i += 1) {
      const angle = (i / frondCount) * TAU + 0.2;
      const droop = i % 2 === 0 ? -0.34 : -0.2;
      const leaf = ellipsoid(0.82, 0.055, 0.16, materials.leafPalm, 18, 8);
      leaf.position.set(
        top.x + Math.cos(angle) * 0.72,
        top.y - 0.1,
        top.z + Math.sin(angle) * 0.72,
      );
      leaf.rotation.y = -angle;
      leaf.rotation.z = droop;
      leaf.castShadow = true;
      group.add(leaf);
    }
    const crown = ellipsoid(0.25, 0.2, 0.25, materials.leaf, 14, 10);
    crown.position.copy(top);
    group.add(crown);
    return group;
  }

  const palmLayout = [
    { angle: 2.15, radius: 4.35, height: 3.25, rotation: 0.4 },
    { angle: 4.72, radius: 4.3, height: 2.9, rotation: 2.1 },
  ];
  for (const palm of palmLayout) {
    const mesh = createPalm(palm.height);
    mesh.position.set(Math.cos(palm.angle) * palm.radius, 0, Math.sin(palm.angle) * palm.radius);
    mesh.rotation.y = palm.rotation;
    island.add(mesh);
  }

  const bushGeometry = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 12; i += 1) {
    const inner = i % 2 === 0;
    const angle = rng() * TAU;
    const radius = inner ? 3.0 + rng() * 2.0 : 9.0 + rng() * 0.9;
    const bush = new THREE.Mesh(bushGeometry, i % 3 === 0 ? materials.leafLight : materials.leaf);
    const scale = 0.28 + rng() * 0.28;
    bush.position.set(Math.cos(angle) * radius, scale * 0.55, Math.sin(angle) * radius);
    bush.scale.set(scale * 1.2, scale * 0.75, scale);
    bush.rotation.y = rng() * TAU;
    bush.castShadow = true;
    bush.receiveShadow = true;
    island.add(bush);
  }

  // ------------------------------------------------------------------ 路灯

  const lampPositions = [];
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * TAU + Math.PI / 6;
    const group = new THREE.Group();
    group.position.set(Math.cos(angle) * 5.02, 0, Math.sin(angle) * 5.02);
    group.rotation.y = -angle;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 2.55, 10), materials.teal);
    pole.position.y = 1.275;
    pole.castShadow = true;
    group.add(pole);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.18, 12), materials.teal);
    base.position.y = 0.09;
    group.add(base);
    group.add(cylinderBetween(V(0, 2.5, 0), V(0.18, 2.72, 0), 0.035, materials.metal, 8));
    group.add(cylinderBetween(V(0.18, 2.72, 0), V(0.52, 2.7, 0), 0.032, materials.metal, 8));
    group.add(cylinderBetween(V(0.52, 2.7, 0), V(0.52, 2.5, 0), 0.018, materials.metal, 6));
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.14, 10), materials.teal);
    cap.position.set(0.52, 2.42, 0);
    group.add(cap);
    const frame = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.24, 10, 1, true), materials.metal);
    frame.position.set(0.52, 2.26, 0);
    group.add(frame);
    const bulb = ellipsoid(0.095, 0.13, 0.095, materials.lampBulb, 14, 10);
    bulb.position.set(0.52, 2.26, 0);
    group.add(bulb);
    const bottom = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.12, 10), materials.teal);
    bottom.rotation.x = Math.PI;
    bottom.position.set(0.52, 2.1, 0);
    group.add(bottom);
    island.add(group);
    lampPositions.push(group);
  }

  // ------------------------------------------------------------------ 围栏

  const fencePostGeometry = new THREE.BoxGeometry(0.07, 0.58, 0.07);
  const fencePosts = new THREE.InstancedMesh(fencePostGeometry, materials.curb, 42);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 42; i += 1) {
    const angle = (i / 42) * TAU;
    dummy.position.set(Math.cos(angle) * 9.92, 0.29, Math.sin(angle) * 9.92);
    dummy.rotation.y = -angle;
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    fencePosts.setMatrixAt(i, dummy.matrix);
  }
  fencePosts.castShadow = true;
  fencePosts.receiveShadow = true;
  island.add(fencePosts);
  for (const y of [0.22, 0.45]) {
    const rail = new THREE.Mesh(new THREE.TorusGeometry(9.92, 0.025, 6, 180), materials.curb);
    rail.rotation.x = Math.PI / 2;
    rail.position.y = y;
    rail.castShadow = true;
    island.add(rail);
  }

  // ------------------------------------------------------------------ 草丛与野花

  const tuftGeometry = new THREE.ConeGeometry(0.045, 0.3, 4);
  const tufts = new THREE.InstancedMesh(tuftGeometry, materials.leafLight, 260);
  for (let i = 0; i < 260; i += 1) {
    const inner = rng() > 0.42;
    const angle = rng() * TAU;
    const radius = inner ? 0.7 + rng() * 4.35 : 8.95 + rng() * 1.25;
    const scale = 0.65 + rng() * 0.8;
    dummy.position.set(Math.cos(angle) * radius, 0.14 * scale, Math.sin(angle) * radius);
    dummy.rotation.set((rng() - 0.5) * 0.25, rng() * TAU, (rng() - 0.5) * 0.25);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    tufts.setMatrixAt(i, dummy.matrix);
  }
  tufts.castShadow = false;
  island.add(tufts);

  const flowerColors = [0xf47d8c, 0xf7d36f, 0xfff2da, 0xc9a7e8, 0xf38b61, 0xf6b6c4];
  const flowerGeometry = new THREE.SphereGeometry(0.065, 8, 6);
  const flowerMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  const flowers = new THREE.InstancedMesh(flowerGeometry, flowerMaterial, 110);
  const color = new THREE.Color();
  for (let i = 0; i < 110; i += 1) {
    const inner = rng() > 0.4;
    const angle = rng() * TAU;
    const radius = inner ? 0.9 + rng() * 4.15 : 8.95 + rng() * 1.2;
    const scale = 0.7 + rng() * 0.75;
    dummy.position.set(Math.cos(angle) * radius, 0.14 + rng() * 0.1, Math.sin(angle) * radius);
    dummy.rotation.set(0, rng() * TAU, 0);
    dummy.scale.set(scale, scale * 0.8, scale);
    dummy.updateMatrix();
    flowers.setMatrixAt(i, dummy.matrix);
    color.setHex(flowerColors[Math.floor(rng() * flowerColors.length)]);
    flowers.setColorAt(i, color);
  }
  flowers.instanceColor.needsUpdate = true;
  flowers.castShadow = false;
  island.add(flowers);

  // ------------------------------------------------------------------ 路牌与长椅

  const sign = new THREE.Group();
  const signAngle = Math.PI * 1.12;
  sign.position.set(Math.cos(signAngle) * 4.85, 0, Math.sin(signAngle) * 4.85);
  sign.rotation.y = Math.PI / 2 - signAngle;
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 1.65, 10), materials.woodDark);
  signPost.position.y = 0.825;
  signPost.castShadow = true;
  sign.add(signPost);
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.56, 0.07), materials.sign);
  signBoard.position.y = 1.48;
  signBoard.castShadow = true;
  sign.add(signBoard);
  island.add(sign);

  const bench = new THREE.Group();
  const benchAngle = Math.PI * 0.72;
  bench.position.set(Math.cos(benchAngle) * 4.05, 0, Math.sin(benchAngle) * 4.05);
  bench.rotation.y = Math.PI / 2 - benchAngle;
  const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.09, 0.42), materials.wood);
  benchSeat.position.y = 0.48;
  benchSeat.castShadow = true;
  bench.add(benchSeat);
  const benchBack = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.42, 0.07), materials.wood);
  benchBack.position.set(0, 0.78, -0.2);
  benchBack.rotation.x = -0.1;
  benchBack.castShadow = true;
  bench.add(benchBack);
  for (const x of [-0.5, 0.5]) {
    for (const z of [-0.14, 0.14]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.08), materials.woodDark);
      leg.position.set(x, 0.24, z);
      leg.castShadow = true;
      bench.add(leg);
    }
  }
  island.add(bench);

  // 小石头路标（防止画面右下角过于空）
  for (let i = 0; i < 3; i += 1) {
    const angle = 0.35 + i * 0.12;
    const radius = 9.05 + i * 0.08;
    const stone = ellipsoid(0.2 - i * 0.03, 0.12, 0.15, materials.rockLight, 12, 8);
    stone.position.set(Math.cos(angle) * radius, 0.12, Math.sin(angle) * radius);
    stone.rotation.y = angle;
    island.add(stone);
  }

  markShadows(island);
  for (const child of [cliff, cliffBase, bottomCap, innerGrass, outerGrass, tufts, flowers]) {
    child.castShadow = false;
  }
  beamA.castShadow = false;
  beamA.receiveShadow = false;
  beamB.castShadow = false;
  beamB.receiveShadow = false;
  lighthouseGlow.castShadow = false;

  function update({ time = 0, night = 0 } = {}) {
    beamGroup.rotation.y = time * 0.38;
    beamMaterial.opacity = Math.max(0, night - 0.45) * 0.16;
    materials.lanternGlass.emissiveIntensity = 0.7 + night * 3.4;
    materials.windowGlass.emissiveIntensity = 0.12 + night * 2.6;
    materials.lampBulb.emissiveIntensity = 0.35 + night * 3.4;
    lighthouseGlow.material.opacity = 0.1 + night * 0.8;
    lighthouseGlow.scale.setScalar(3.6 + Math.sin(time * 1.6) * 0.18);
    lanternLight.intensity = night * 42;
  }

  return {
    group: island,
    update,
    materials,
    beamMaterial,
    lighthouseGlow,
    lampPositions,
  };
}
