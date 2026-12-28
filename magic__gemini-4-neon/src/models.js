import * as THREE from 'three';

// 创建精致的 3D 赛博鹈鹕模型（支持骑行姿态与步行/滑翔动画）
export function createPelicanModel() {
  const group = new THREE.Group();

  const featherMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7ff,
    roughness: 0.35,
    metalness: 0.1
  });
  const jacketMat = new THREE.MeshStandardMaterial({
    color: 0x161c30,
    roughness: 0.4,
    metalness: 0.65
  });
  const neonCyanMat = new THREE.MeshStandardMaterial({
    color: 0x00f3ff,
    emissive: 0x00f3ff,
    emissiveIntensity: 2.2,
    roughness: 0.2
  });
  const neonMagentaMat = new THREE.MeshStandardMaterial({
    color: 0xff00aa,
    emissive: 0xff00aa,
    emissiveIntensity: 2.0,
    roughness: 0.2
  });
  const beakMat = new THREE.MeshStandardMaterial({
    color: 0xff9f1c,
    roughness: 0.3,
    metalness: 0.2
  });
  const pouchMat = new THREE.MeshStandardMaterial({
    color: 0xffb703,
    emissive: 0xff6600,
    emissiveIntensity: 0.45,
    roughness: 0.35
  });

  // 躯干
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 14), featherMat);
  body.scale.set(0.95, 1.15, 1.35);
  body.position.set(0, 0.78, 0);
  body.castShadow = true;
  group.add(body);

  // 赛博朋克机甲夹克/背甲
  const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.62, 12), jacketMat);
  jacket.position.set(0, 0.82, -0.02);
  jacket.rotation.x = 0.22;
  group.add(jacket);

  // 夹克霓虹领口与背条
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 20), neonMagentaMat);
  collar.position.set(0, 1.12, 0.06);
  collar.rotation.x = Math.PI / 2 + 0.2;
  group.add(collar);

  const spineNeon = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.08), neonCyanMat);
  spineNeon.position.set(0, 0.88, -0.44);
  spineNeon.rotation.x = 0.22;
  group.add(spineNeon);

  // 颈部与头部容器
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.24, 0.22);
  group.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.36, 12), featherMat);
  neck.position.set(0, 0.05, 0);
  neck.rotation.x = 0.2;
  headGroup.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), featherMat);
  head.position.set(0, 0.28, 0.08);
  headGroup.add(head);

  // 赛博头冠羽毛
  const crest = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 6), neonCyanMat);
  crest.position.set(0, 0.48, -0.04);
  crest.rotation.x = -0.65;
  headGroup.add(crest);

  // 标志性长上喙
  const upperBeak = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.68), beakMat);
  upperBeak.position.set(0, 0.26, 0.48);
  headGroup.add(upperBeak);

  // 喙尖霓虹能量环
  const beakTip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.08), neonCyanMat);
  beakTip.position.set(0, 0.26, 0.78);
  headGroup.add(beakTip);

  // 标志性大喉囊（下喙囊袋）
  const pouch = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), pouchMat);
  pouch.scale.set(0.62, 0.82, 1.45);
  pouch.position.set(0, 0.12, 0.44);
  headGroup.add(pouch);

  // 赛博发光护目镜（Visor）
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.22), neonCyanMat);
  visor.position.set(0, 0.31, 0.2);
  headGroup.add(visor);

  // 左翼 & 右翼（可展开滑翔与拍打）
  const leftWing = new THREE.Group();
  leftWing.position.set(-0.38, 0.94, 0.02);
  const wingGeo = new THREE.BoxGeometry(0.95, 0.08, 0.42);
  const leftWingMesh = new THREE.Mesh(wingGeo, featherMat);
  leftWingMesh.position.set(-0.42, 0, -0.05);
  leftWing.add(leftWingMesh);
  const leftWingTrim = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.09, 0.06), neonCyanMat);
  leftWingTrim.position.set(-0.42, 0, 0.16);
  leftWing.add(leftWingTrim);
  group.add(leftWing);

  const rightWing = new THREE.Group();
  rightWing.position.set(0.38, 0.94, 0.02);
  const rightWingMesh = new THREE.Mesh(wingGeo, featherMat);
  rightWingMesh.position.set(0.42, 0, -0.05);
  rightWing.add(rightWingMesh);
  const rightWingTrim = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.09, 0.06), neonMagentaMat);
  rightWingTrim.position.set(0.42, 0, 0.16);
  rightWing.add(rightWingTrim);
  group.add(rightWing);

  // 双脚（橙色蹼足）
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.24), beakMat);
  leftLeg.position.set(-0.2, 0.22, 0.05);
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.24), beakMat);
  rightLeg.position.set(0.2, 0.22, 0.05);
  group.add(rightLeg);

  // 尾羽
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 5), featherMat);
  tail.position.set(0, 0.65, -0.62);
  tail.rotation.x = -1.2;
  group.add(tail);

  group.userData = {
    headGroup,
    leftWing,
    rightWing,
    leftLeg,
    rightLeg
  };

  return group;
}

// 创建赛博霓虹重机车（Cyber-Bike MK.IV）
export function createCyberBikeModel() {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x101524,
    roughness: 0.22,
    metalness: 0.85
  });
  const cyanNeon = new THREE.MeshStandardMaterial({
    color: 0x00f3ff,
    emissive: 0x00f3ff,
    emissiveIntensity: 2.6,
    roughness: 0.15
  });
  const magentaNeon = new THREE.MeshStandardMaterial({
    color: 0xff00aa,
    emissive: 0xff00aa,
    emissiveIntensity: 2.4,
    roughness: 0.15
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x0a0a0f,
    roughness: 0.7,
    metalness: 0.2
  });

  // 车身主体流线车架
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.48, 2.35), bodyMat);
  chassis.position.set(0, 0.72, 0);
  chassis.castShadow = true;
  group.add(chassis);

  // 前挡风流线整流罩
  const fairing = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.1, 4), bodyMat);
  fairing.rotation.x = Math.PI / 2 - 0.35;
  fairing.rotation.y = Math.PI / 4;
  fairing.position.set(0, 0.98, 0.96);
  group.add(fairing);

  // 车身两侧霓虹灯条
  const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 1.9), cyanNeon);
  stripL.position.set(-0.36, 0.74, 0.05);
  group.add(stripL);

  const stripR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 1.9), cyanNeon);
  stripR.position.set(0.36, 0.74, 0.05);
  group.add(stripR);

  // 发光前大灯
  const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.12), cyanNeon);
  headlight.position.set(0, 0.92, 1.32);
  group.add(headlight);

  // 尾部双氮气喷口
  const exhaustL = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.4, 10), magentaNeon);
  exhaustL.rotation.x = Math.PI / 2;
  exhaustL.position.set(-0.22, 0.68, -1.25);
  group.add(exhaustL);

  const exhaustR = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.4, 10), magentaNeon);
  exhaustR.rotation.x = Math.PI / 2;
  exhaustR.position.set(0.22, 0.68, -1.25);
  group.add(exhaustR);

  // 可转向车把
  const handlebar = new THREE.Group();
  handlebar.position.set(0, 1.12, 0.72);
  const barMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.96, 8), bodyMat);
  barMesh.rotation.z = Math.PI / 2;
  handlebar.add(barMesh);
  const gripL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 8), magentaNeon);
  gripL.rotation.z = Math.PI / 2;
  gripL.position.x = -0.46;
  handlebar.add(gripL);
  const gripR = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 8), magentaNeon);
  gripR.rotation.z = Math.PI / 2;
  gripR.position.x = 0.46;
  handlebar.add(gripR);
  group.add(handlebar);

  // 前后发光光轮（Tron 风格）
  const makeWheel = (zPos, neonMat) => {
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(0, 0.46, zPos);

    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.13, 10, 24), tireMat);
    tire.rotation.y = Math.PI / 2;
    wheelGroup.add(tire);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 8, 24), neonMat);
    rim.rotation.y = Math.PI / 2;
    wheelGroup.add(rim);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.28, 12), neonMat);
    hub.rotation.z = Math.PI / 2;
    wheelGroup.add(hub);

    return wheelGroup;
  };

  const frontWheel = makeWheel(1.06, cyanNeon);
  const rearWheel = makeWheel(-1.02, magentaNeon);
  group.add(frontWheel, rearWheel);

  // 骑手座椅挂点
  const seatAnchor = new THREE.Group();
  seatAnchor.position.set(0, 0.72, -0.15);
  group.add(seatAnchor);

  group.userData = {
    type: 'CYBER-BIKE MK.IV',
    maxSpeed: 64,
    accel: 46,
    turnSpeed: 2.5,
    frontWheel,
    rearWheel,
    handlebar,
    seatAnchor
  };

  return group;
}

// 创建可驾驶/AI 巡航的赛博跑车或赛博警车
export function createCyberCarModel(variant = 'sport', accentHex = 0x00f3ff) {
  const group = new THREE.Group();

  const isPolice = variant === 'police';
  const bodyColor = isPolice ? 0x0d1326 : 0x161426;
  const neonColor = isPolice ? 0x00aaff : accentHex;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.25,
    metalness: 0.8
  });
  const cabinMat = new THREE.MeshStandardMaterial({
    color: 0x070b14,
    roughness: 0.1,
    metalness: 0.95
  });
  const neonMat = new THREE.MeshStandardMaterial({
    color: neonColor,
    emissive: neonColor,
    emissiveIntensity: 2.2
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff1e56,
    emissive: 0xff1e56,
    emissiveIntensity: 2.4
  });

  // 车身底盘
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.62, 4.4), bodyMat);
  base.position.set(0, 0.65, 0);
  base.castShadow = true;
  group.add(base);

  // 流线驾驶舱
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.56, 2.1), cabinMat);
  cabin.position.set(0, 1.18, -0.15);
  group.add(cabin);

  // 前后霓虹灯带
  const frontLight = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.12, 0.1), neonMat);
  frontLight.position.set(0, 0.72, 2.22);
  group.add(frontLight);

  const rearLight = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.14, 0.1), tailMat);
  rearLight.position.set(0, 0.74, -2.22);
  group.add(rearLight);

  // 侧裙霓虹条
  const skirtL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 3.6), neonMat);
  skirtL.position.set(-1.07, 0.42, 0);
  group.add(skirtL);

  const skirtR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 3.6), neonMat);
  skirtR.position.set(1.07, 0.42, 0);
  group.add(skirtR);

  // 四轮
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 14);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0b0b10, roughness: 0.7 });
  const wheelCoords = [
    [-1.02, 0.38, 1.32],
    [1.02, 0.38, 1.32],
    [-1.02, 0.38, -1.32],
    [1.02, 0.38, -1.32]
  ];
  const wheels = [];
  for (const [x, y, z] of wheelCoords) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, y, z);
    group.add(w);
    wheels.push(w);
  }

  // 警车顶灯
  let sirenL = null;
  let sirenR = null;
  if (isPolice) {
    sirenL = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.16, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xff0044, emissive: 0xff0044, emissiveIntensity: 3.0 })
    );
    sirenL.position.set(-0.34, 1.54, 0.1);
    sirenR = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.16, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x0088ff, emissive: 0x0088ff, emissiveIntensity: 3.0 })
    );
    sirenR.position.set(0.34, 1.54, 0.1);
    group.add(sirenL, sirenR);
  }

  const seatAnchor = new THREE.Group();
  seatAnchor.position.set(0, 0.85, 0.0);
  group.add(seatAnchor);

  group.userData = {
    type: isPolice ? 'NCPD INTERCEPTOR' : 'NEON GT-99',
    maxSpeed: isPolice ? 62 : 58,
    accel: isPolice ? 42 : 40,
    turnSpeed: 2.1,
    wheels,
    sirenL,
    sirenR,
    seatAnchor
  };

  return group;
}

// 创建赛博警用追捕无人机
export function createPoliceDroneModel() {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x151b2d,
    roughness: 0.3,
    metalness: 0.8
  });
  const redMat = new THREE.MeshStandardMaterial({
    color: 0xff1144,
    emissive: 0xff1144,
    emissiveIntensity: 3.0
  });
  const blueMat = new THREE.MeshStandardMaterial({
    color: 0x0099ff,
    emissive: 0x0099ff,
    emissiveIntensity: 3.0
  });

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 1), hullMat);
  core.scale.set(1.2, 0.65, 1.4);
  group.add(core);

  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), redMat);
  eye.position.set(0, -0.05, 0.72);
  group.add(eye);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.06, 8, 24), blueMat);
  ring.rotation.x = Math.PI / 2;
  group.add(ring);

  group.userData = { ring, eye };
  return group;
}
