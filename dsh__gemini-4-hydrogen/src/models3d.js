import * as THREE from 'three';

let cachedGradient = null;

// 4 阶卡通色阶贴图（Cel-Shading）
export function getToonGradient() {
  if (cachedGradient) return cachedGradient;
  const data = new Uint8Array([
    70, 70, 70, 255,
    140, 140, 140, 255,
    210, 210, 210, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  cachedGradient = tex;
  return tex;
}

export function toonMat(color, opts = {}) {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: getToonGradient(),
    ...opts,
  });
}

// 创建 3D 卡通骑士与重型机车
export function createRider3D(kind = 'pelican') {
  const root = new THREE.Group();

  const bikeColors = {
    pelican: 0xf97316,
    seagull: 0xdc2626,
    crow: 0x7c3aed,
    police: 0x1d4ed8,
  };
  const bikeColor = bikeColors[kind] || 0xf97316;

  // 1. 摩托车底盘与车轮
  const tireMat = toonMat(0x111827);
  const rimMat = toonMat(0x94a3b8);

  const makeWheel = (zPos) => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.26, 16), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    wg.add(tire);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.28, 12), rimMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(rim);

    wg.position.set(0, 0.42, zPos);
    return wg;
  };

  const rearWheel = makeWheel(0.95);
  const frontWheel = makeWheel(-0.95);
  root.add(rearWheel, frontWheel);

  // 引擎缸体
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.45, 0.75), toonMat(0x475569));
  engine.position.set(0, 0.52, 0.05);
  engine.castShadow = true;
  root.add(engine);

  // 车身外壳与油箱
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 1.35), toonMat(bikeColor));
  body.position.set(0, 0.82, 0.05);
  body.castShadow = true;
  root.add(body);

  // 前叉与车头
  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.85, 8), rimMat);
  fork.position.set(0, 0.85, -0.78);
  fork.rotation.x = 0.32;
  root.add(fork);

  const headlight = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  headlight.position.set(0, 1.05, -0.92);
  root.add(headlight);

  // 尾灯
  const taillight = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.1, 0.08),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  taillight.position.set(0, 0.88, 0.76);
  root.add(taillight);

  // 车把
  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.95, 8), rimMat);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 1.22, -0.58);
  root.add(handlebar);

  // 双排气管
  const pipeMat = toonMat(0x64748b);
  [-0.26, 0.26].forEach((px) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.85, 8), pipeMat);
    pipe.rotation.x = Math.PI / 2 - 0.15;
    pipe.position.set(px, 0.45, 0.75);
    root.add(pipe);
  });

  // 氮气蓝色火焰（默认隐藏）
  const flameGroup = new THREE.Group();
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 });
  [-0.26, 0.26].forEach((px) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.85, 8), flameMat);
    cone.rotation.x = Math.PI / 2;
    cone.position.set(px, 0.48, 1.55);
    flameGroup.add(cone);
  });
  flameGroup.visible = false;
  root.add(flameGroup);

  // 警用摩托闪烁警灯
  let policeLights = null;
  if (kind === 'police') {
    policeLights = new THREE.Group();
    const redL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    redL.position.set(-0.14, 1.32, 0.65);
    const blueL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
    blueL.position.set(0.14, 1.32, 0.65);
    policeLights.add(redL, blueL);
    root.add(policeLights);
  }

  // 2. 骑士身体（皮夹克 + 鸟头 + 护目镜 + 大嘴）
  const riderGroup = new THREE.Group();
  riderGroup.position.set(0, 1.0, 0.1);
  root.add(riderGroup);

  const jacketColor = kind === 'crow' ? 0x1e1b4b : kind === 'police' ? 0x1e3a8a : 0x1f2937;
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.68, 10), toonMat(jacketColor));
  torso.position.set(0, 0.34, 0);
  torso.rotation.x = 0.25;
  torso.castShadow = true;
  riderGroup.add(torso);

  // 头部
  const headColor = kind === 'crow' ? 0x111827 : 0xf8fafc;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 14), toonMat(headColor));
  head.position.set(0, 0.82, -0.08);
  head.castShadow = true;
  riderGroup.add(head);

  // 护目镜
  const goggle = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.13, 0.18),
    toonMat(0x0ea5e9, { emissive: 0x0369a1, emissiveIntensity: 0.35 })
  );
  goggle.position.set(0, 0.86, -0.22);
  riderGroup.add(goggle);

  // 嘴巴（鹈鹕标志性大喉囊 vs 敌对鸟类尖喙）
  let beakPouch = null;
  if (kind === 'pelican' || kind === 'police') {
    const upperBeak = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.42, 8), toonMat(0xf59e0b));
    upperBeak.rotation.x = -Math.PI / 2;
    upperBeak.position.set(0, 0.78, -0.44);
    riderGroup.add(upperBeak);

    beakPouch = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), toonMat(0xfbbf24));
    beakPouch.scale.set(0.85, 0.9, 1.5);
    beakPouch.position.set(0, 0.68, -0.38);
    riderGroup.add(beakPouch);
  } else {
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 6), toonMat(0xf97316));
    beak.rotation.x = -Math.PI / 2;
    beak.position.set(0, 0.76, -0.36);
    riderGroup.add(beak);
  }

  // 左右手臂（用于挥拳/挥武器）
  const makeArm = (side) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.28, 0.56, -0.05);

    const armMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.55, 8), toonMat(jacketColor));
    armMesh.rotation.z = side * 0.45;
    armMesh.rotation.x = -0.7;
    armMesh.position.set(side * 0.12, -0.1, -0.18);
    armPivot.add(armMesh);

    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), toonMat(0xfacc15));
    fist.position.set(side * 0.22, -0.22, -0.38);
    armPivot.add(fist);

    // 咸鱼棒武器（默认隐藏）
    const fishBat = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.75, 8), toonMat(0xfb923c));
    fishBat.rotation.x = -Math.PI / 2;
    fishBat.position.set(side * 0.26, -0.22, -0.72);
    fishBat.visible = false;
    armPivot.add(fishBat);

    // 重铁链武器（默认隐藏）
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), toonMat(0x94a3b8));
    chain.rotation.x = -Math.PI / 2;
    chain.position.set(side * 0.28, -0.22, -0.78);
    chain.visible = false;
    armPivot.add(chain);

    return { armPivot, fishBat, chain };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  riderGroup.add(leftArm.armPivot, rightArm.armPivot);

  return {
    root,
    rearWheel,
    frontWheel,
    flameGroup,
    policeLights,
    beakPouch,
    leftArm,
    rightArm,
  };
}

// 创建 3D 路边景物与道具
export function createProp3D(prop) {
  const g = new THREE.Group();

  if (prop.type === 'palm') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 5.2, 8), toonMat(0x78350f));
    trunk.position.y = 2.6;
    trunk.castShadow = true;
    g.add(trunk);

    const leafMat = toonMat(0x16a34a);
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI * 2) / 6;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.6, 5), leafMat);
      leaf.position.set(Math.cos(ang) * 1.1, 5.1, Math.sin(ang) * 1.1);
      leaf.rotation.z = -Math.PI / 2.4;
      leaf.rotation.y = -ang;
      g.add(leaf);
    }
  } else if (prop.type === 'cactus') {
    const cMat = toonMat(0x15803d);
    const main = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 4.0, 8), cMat);
    main.position.y = 2.0;
    main.castShadow = true;
    g.add(main);

    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.4, 8), cMat);
    armL.position.set(-0.65, 2.4, 0);
    g.add(armL);

    const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.2, 8), cMat);
    armR.position.set(0.65, 2.0, 0);
    g.add(armR);
  } else if (prop.type === 'neon') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 5.5, 8), toonMat(0x334155));
    pole.position.y = 2.75;
    g.add(pole);

    const lamp = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.22, 0.35),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee })
    );
    lamp.position.set(0, 5.4, 0);
    g.add(lamp);
  } else if (prop.type === 'fish') {
    const fish = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 10), toonMat(0xfacc15));
    fish.scale.set(0.6, 0.6, 1.5);
    fish.position.y = 1.0;
    g.add(fish);
  } else if (prop.type === 'weapon') {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.85, 0.85),
      toonMat(prop.weaponKind === 'chain' ? 0x38bdf8 : 0xfb923c)
    );
    box.position.y = 0.9;
    box.castShadow = true;
    g.add(box);
  } else if (prop.type === 'barrel') {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.15, 12), toonMat(0xdc2626));
    barrel.position.y = 0.58;
    barrel.castShadow = true;
    g.add(barrel);

    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.22, 12), toonMat(0xfacc15));
    stripe.position.y = 0.65;
    g.add(stripe);
  }

  return g;
}
