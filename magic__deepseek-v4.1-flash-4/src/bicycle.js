import * as THREE from 'three';
import { makeSegmentCylinder, segmentBetween, curveTube, ellipsoid, mat, setSegment } from './utils3d.js';
import { makeWickerTexture } from './textures.js';

/** 自行车关键尺寸（鹈鹕的爪子与翅膀会用到这些坐标） */
export const BIKE = {
  rearAxle: new THREE.Vector3(-0.95, 0.62, 0),
  frontAxle: new THREE.Vector3(0.95, 0.62, 0),
  bottomBracket: new THREE.Vector3(-0.10, 0.54, 0),
  seatTop: new THREE.Vector3(-0.40, 1.34, 0),
  saddle: new THREE.Vector3(-0.44, 1.50, 0),
  headTop: new THREE.Vector3(0.62, 1.42, 0),
  headBottom: new THREE.Vector3(0.70, 1.08, 0),
  stemTop: new THREE.Vector3(0.58, 1.64, 0),
  crankRadius: 0.20,
  pedalZ: 0.31,
  wheelRadius: 0.62,
  grip: new THREE.Vector3(0.44, 1.675, 0.34),
  bell: new THREE.Vector3(0.55, 1.71, 0.20),
};

export function createBicycle({ anisotropy = 4 } = {}) {
  const group = new THREE.Group();
  group.name = 'bicycle';

  const teal = mat('#17777d', { roughness: 0.34, metalness: 0.45 });
  const tealDark = mat('#0e5b61', { roughness: 0.42, metalness: 0.4 });
  const cream = mat('#f3e8d2', { roughness: 0.6, metalness: 0.05 });
  const chrome = mat('#cfd6d8', { roughness: 0.24, metalness: 0.92 });
  const darkMetal = mat('#3a3430', { roughness: 0.48, metalness: 0.72 });
  const tireMat = mat('#2b2522', { roughness: 0.86, metalness: 0.02 });
  const leather = mat('#7a4a28', { roughness: 0.66, metalness: 0.05 });
  const gold = mat('#e6ad3c', { roughness: 0.28, metalness: 0.82 });
  const red = mat('#c93a2e', { roughness: 0.4, metalness: 0.2, emissive: '#5a0f0a', emissiveIntensity: 0.5 });

  // ---------------------------------------------------------------- 车轮
  function buildWheel() {
    const wheel = new THREE.Group();

    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.555, 0.062, 12, 44), tireMat);
    tire.castShadow = true;
    tire.receiveShadow = true;
    wheel.add(tire);

    // 米色胎壁，让轮子更像复古巡航车
    const wall = new THREE.Mesh(new THREE.TorusGeometry(0.535, 0.03, 8, 44), cream);
    wall.position.z = 0.045;
    wheel.add(wall);
    const wall2 = wall.clone();
    wall2.position.z = -0.045;
    wheel.add(wall2);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.022, 8, 40), chrome);
    rim.castShadow = true;
    wheel.add(rim);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.16, 14), chrome);
    hub.rotation.x = Math.PI / 2;
    hub.castShadow = true;
    wheel.add(hub);

    // 轮辐
    const spokeCount = 16;
    for (let i = 0; i < spokeCount; i++) {
      const a = (i / spokeCount) * Math.PI * 2;
      const zOff = i % 2 === 0 ? 0.04 : -0.04;
      const inner = new THREE.Vector3(Math.cos(a) * 0.05, Math.sin(a) * 0.05, zOff);
      const outer = new THREE.Vector3(Math.cos(a + 0.08) * 0.465, Math.sin(a + 0.08) * 0.465, 0);
      const spoke = segmentBetween(inner, outer, 0.007, chrome, 5);
      spoke.castShadow = false;
      wheel.add(spoke);
    }

    // 轮辐上的琥珀色反光片，让旋转一眼可见
    for (const a of [0.5, 2.6, 4.7]) {
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), gold);
      bead.position.set(Math.cos(a) * 0.30, Math.sin(a) * 0.30, 0.035);
      bead.castShadow = true;
      wheel.add(bead);
    }
    // 气门嘴
    const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 6), darkMetal);
    valve.position.set(0, 0.485, 0);
    wheel.add(valve);

    return wheel;
  }

  const rearWheel = buildWheel();
  rearWheel.position.copy(BIKE.rearAxle);
  group.add(rearWheel);

  const frontWheel = buildWheel();
  frontWheel.position.copy(BIKE.frontAxle);
  group.add(frontWheel);

  // ---------------------------------------------------------------- 挡泥板
  function buildFender(radius, arc, rot) {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.032, 8, 40, arc), teal);
    mesh.rotation.z = rot;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
  const rearFender = buildFender(0.675, Math.PI * 1.12, 0.05);
  rearFender.position.copy(BIKE.rearAxle);
  group.add(rearFender);

  const frontFender = buildFender(0.675, Math.PI * 1.02, -0.12);
  frontFender.position.copy(BIKE.frontAxle);
  group.add(frontFender);

  // 尾灯（红色反光片）
  const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.09), red);
  tailLight.position.set(-1.60, 0.74, 0);
  tailLight.rotation.z = 0.35;
  tailLight.castShadow = true;
  group.add(tailLight);

  // 挡泥板支撑杆
  for (const side of [-1, 1]) {
    const r1 = segmentBetween(
      new THREE.Vector3(-0.95, 0.62, side * 0.09),
      new THREE.Vector3(-1.40, 0.95, side * 0.025),
      0.012,
      chrome,
      6,
    );
    group.add(r1);
    const f1 = segmentBetween(
      new THREE.Vector3(0.95, 0.62, side * 0.09),
      new THREE.Vector3(1.38, 0.97, side * 0.025),
      0.012,
      chrome,
      6,
    );
    group.add(f1);
  }

  // ---------------------------------------------------------------- 车架
  const R = BIKE.rearAxle;
  const F = BIKE.frontAxle;
  const B = BIKE.bottomBracket;
  const S = BIKE.seatTop;
  const H1 = BIKE.headTop;
  const H2 = BIKE.headBottom;

  const frameTubes = [
    [R, B, 0.036],
    [R, S, 0.032],
    [B, S, 0.042],
    [B, H2, 0.045],
    [S, H1, 0.04],
    [H2, H1, 0.052],
  ];
  for (const [a, b, r] of frameTubes) {
    group.add(segmentBetween(a, b, r, teal, 12));
  }

  // 后下叉末端的小勾爪
  for (const side of [-1, 1]) {
    const dropout = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.045, 12), tealDark);
    dropout.rotation.x = Math.PI / 2;
    dropout.position.set(R.x, R.y, side * 0.075);
    dropout.castShadow = true;
    group.add(dropout);
  }

  // 前叉：从车头管下端弯向前轮轴
  const forkCurve = [
    H2.clone(),
    new THREE.Vector3(0.77, 0.90, 0),
    new THREE.Vector3(0.86, 0.74, 0),
    F.clone(),
  ];
  group.add(curveTube(forkCurve, 0.038, teal, 22, 10));
  for (const side of [-1, 1]) {
    const blade = curveTube(
      [
        new THREE.Vector3(0.73, 1.02, side * 0.06),
        new THREE.Vector3(0.80, 0.85, side * 0.08),
        new THREE.Vector3(0.94, 0.63, side * 0.085),
      ],
      0.024,
      tealDark,
      14,
      8,
    );
    group.add(blade);
  }

  // 座管与坐垫
  group.add(
    segmentBetween(
      new THREE.Vector3(-0.40, 1.34, 0),
      new THREE.Vector3(-0.44, 1.46, 0),
      0.028,
      chrome,
      10,
    ),
  );
  const saddle = new THREE.Group();
  saddle.position.set(-0.44, 1.49, 0);
  const saddleBody = ellipsoid(0.23, 0.055, 0.165, leather, 22, 12);
  saddle.add(saddleBody);
  const saddleNose = ellipsoid(0.15, 0.045, 0.075, leather, 18, 10);
  saddleNose.position.set(0.17, -0.005, 0);
  saddle.add(saddleNose);
  // 坐垫铆钉
  for (const side of [-1, 1]) {
    for (const dz of [0.10, -0.06]) {
      const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), gold);
      rivet.position.set(0.02 + dz, 0.005, side * 0.155);
      saddle.add(rivet);
    }
  }
  group.add(saddle);

  // 车把立管
  group.add(segmentBetween(H1, BIKE.stemTop, 0.032, chrome, 10));

  // 复古燕把
  const barPoints = [
    new THREE.Vector3(0.40, 1.67, -0.36),
    new THREE.Vector3(0.48, 1.69, -0.29),
    new THREE.Vector3(0.56, 1.67, -0.14),
    new THREE.Vector3(0.58, 1.64, 0),
    new THREE.Vector3(0.56, 1.67, 0.14),
    new THREE.Vector3(0.48, 1.69, 0.29),
    new THREE.Vector3(0.40, 1.67, 0.36),
  ];
  group.add(curveTube(barPoints, 0.028, chrome, 40, 10));

  // 把套
  for (const side of [-1, 1]) {
    const grip = segmentBetween(
      new THREE.Vector3(0.475, 1.69, side * 0.29),
      new THREE.Vector3(0.365, 1.665, side * 0.39),
      0.042,
      leather,
      12,
    );
    group.add(grip);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 8), gold);
    cap.position.set(0.358, 1.664, side * 0.397);
    group.add(cap);
  }

  // ---------------------------------------------------------------- 传动系统
  // 下管上的水壶架与水壶
  const bottle = new THREE.Group();
  const bottleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.20, 14), mat('#e8d7b4', { roughness: 0.5 }));
  bottleBody.castShadow = true;
  bottle.add(bottleBody);
  const bottleCap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.045, 12), tealDark);
  bottleCap.position.y = 0.12;
  bottle.add(bottleCap);
  bottle.position.set(0.33, 0.82, 0);
  bottle.rotation.z = -0.78;
  group.add(bottle);

  // 牙盘 + 曲柄
  const crankGroup = new THREE.Group();
  crankGroup.position.copy(B);
  group.add(crankGroup);

  const chainring = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.024, 10, 28), darkMetal);
  chainring.position.z = 0.14;
  chainring.castShadow = true;
  crankGroup.add(chainring);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spider = segmentBetween(
      new THREE.Vector3(0, 0, 0.14),
      new THREE.Vector3(Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.14),
      0.012,
      chrome,
      6,
    );
    spider.castShadow = false;
    crankGroup.add(spider);
  }
  // 牙盘齿
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.02), darkMetal);
    tooth.position.set(Math.cos(a) * 0.185, Math.sin(a) * 0.185, 0.14);
    tooth.rotation.z = a;
    crankGroup.add(tooth);
  }

  // 曲柄臂 + 踏板（两侧共用 crankGroup 的旋转）
  function buildCrank(side) {
    const arm = new THREE.Group();
    const dir = side;
    const armMesh = new THREE.Mesh(new THREE.BoxGeometry(BIKE.crankRadius + 0.03, 0.045, 0.028), chrome);
    armMesh.position.set((dir * BIKE.crankRadius) / 2, 0, side * 0.155);
    armMesh.castShadow = true;
    arm.add(armMesh);

    const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 8), darkMetal);
    spindle.rotation.x = Math.PI / 2;
    spindle.position.set(dir * BIKE.crankRadius, 0, side * 0.235);
    arm.add(spindle);

    const pedalGroup = new THREE.Group();
    pedalGroup.position.set(dir * BIKE.crankRadius, 0, side * BIKE.pedalZ);
    const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.035, 0.15), darkMetal);
    pedal.castShadow = true;
    pedalGroup.add(pedal);
    const reflector = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.018, 0.03), mat('#f0c258', {
      roughness: 0.4,
      metalness: 0.2,
      emissive: '#6b430d',
      emissiveIntensity: 0.4,
    }));
    reflector.position.set(0, 0.026, 0.085);
    pedalGroup.add(reflector);
    const reflector2 = reflector.clone();
    reflector2.position.z = -0.085;
    pedalGroup.add(reflector2);
    arm.add(pedalGroup);

    arm.userData.pedalGroup = pedalGroup;
    arm.userData.side = side;
    return arm;
  }
  const crankPos = buildCrank(1);
  const crankNeg = buildCrank(-1);
  crankGroup.add(crankPos, crankNeg);

  // 链条
  const cogTop = new THREE.Vector3(R.x, R.y + 0.065, 0.14);
  const cogBottom = new THREE.Vector3(R.x, R.y - 0.065, 0.14);
  const ringTop = new THREE.Vector3(B.x, B.y + 0.168, 0.14);
  const ringBottom = new THREE.Vector3(B.x, B.y - 0.168, 0.14);
  for (const [a, b] of [
    [ringTop, cogTop],
    [ringBottom, cogBottom],
  ]) {
    const link = segmentBetween(a, b, 0.012, darkMetal, 6);
    link.castShadow = false;
    group.add(link);
  }
  // 后飞轮
  const cog = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 8, 20), darkMetal);
  cog.position.set(R.x, R.y, 0.14);
  cog.castShadow = true;
  group.add(cog);

  // 链条罩装饰（一点点复古味）
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.012, 6, 24, Math.PI * 0.82), cream);
  guard.position.set(B.x, B.y, 0.175);
  guard.rotation.z = 0.25;
  group.add(guard);

  // 脚踏
  const pedalPos = new THREE.Vector3();
  const pedalNeg = new THREE.Vector3();
  function getPedalPositions(crankAngle, outPos = pedalPos, outNeg = pedalNeg) {
    const c = Math.cos(crankAngle);
    const s = Math.sin(crankAngle);
    outPos.set(B.x + c * BIKE.crankRadius, B.y + s * BIKE.crankRadius, BIKE.pedalZ);
    outNeg.set(B.x - c * BIKE.crankRadius, B.y - s * BIKE.crankRadius, -BIKE.pedalZ);
    return { pos: outPos, neg: outNeg };
  }

  // ---------------------------------------------------------------- 车头藤篮 + 小鱼
  const basket = new THREE.Group();
  basket.position.set(0.92, 1.39, 0);

  const wickerTex = makeWickerTexture(anisotropy);
  wickerTex.repeat.set(2.2, 1.2);
  const wickerMat = mat('#c69a63', {
    map: wickerTex,
    roughness: 0.78,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const wickerEdge = mat('#8a5a2d', { roughness: 0.75 });

  const bw = 0.40;
  const bh = 0.30;
  const bd = 0.52;
  const t = 0.025;
  const panels = [
    [new THREE.BoxGeometry(t, bh, bd), new THREE.Vector3(-bw / 2, 0, 0)],
    [new THREE.BoxGeometry(t, bh, bd), new THREE.Vector3(bw / 2, 0, 0)],
    [new THREE.BoxGeometry(bw, bh, t), new THREE.Vector3(0, 0, -bd / 2)],
    [new THREE.BoxGeometry(bw, bh, t), new THREE.Vector3(0, 0, bd / 2)],
    [new THREE.BoxGeometry(bw, t, bd), new THREE.Vector3(0, -bh / 2, 0)],
  ];
  for (const [geo, pos] of panels) {
    const mesh = new THREE.Mesh(geo, wickerMat);
    mesh.position.copy(pos);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    basket.add(mesh);
  }
  // 篮口包边
  const rimParts = [
    [new THREE.BoxGeometry(bw + 0.04, 0.035, 0.035), new THREE.Vector3(0, bh / 2, -bd / 2)],
    [new THREE.BoxGeometry(bw + 0.04, 0.035, 0.035), new THREE.Vector3(0, bh / 2, bd / 2)],
    [new THREE.BoxGeometry(0.035, 0.035, bd + 0.04), new THREE.Vector3(-bw / 2, bh / 2, 0)],
    [new THREE.BoxGeometry(0.035, 0.035, bd + 0.04), new THREE.Vector3(bw / 2, bh / 2, 0)],
  ];
  for (const [geo, pos] of rimParts) {
    const rim = new THREE.Mesh(geo, wickerEdge);
    rim.position.copy(pos);
    rim.castShadow = true;
    basket.add(rim);
  }

  // 小鱼 1：尾巴翘出篮口
  const fish1 = new THREE.Group();
  fish1.position.set(0.02, 0.17, 0.10);
  fish1.rotation.z = 0.5;
  const fishMat = mat('#7fb5cc', { roughness: 0.32, metalness: 0.55 });
  const fishBelly = mat('#e8f1f2', { roughness: 0.5, metalness: 0.15 });
  const fishBody = ellipsoid(0.075, 0.16, 0.05, fishMat, 16, 12);
  fish1.add(fishBody);
  const fishBellyMesh = ellipsoid(0.06, 0.115, 0.04, fishBelly, 14, 10);
  fishBellyMesh.position.set(0.012, -0.015, 0.014);
  fish1.add(fishBellyMesh);
  // 尾巴
  const tail = new THREE.Group();
  tail.position.set(0, 0.15, 0);
  const tailFinGeo = new THREE.ConeGeometry(0.075, 0.15, 4, 1);
  tailFinGeo.scale(0.55, 1, 1);
  const tailFin = new THREE.Mesh(tailFinGeo, fishMat);
  tailFin.position.y = 0.065;
  tailFin.rotation.y = Math.PI / 4;
  tailFin.castShadow = true;
  tail.add(tailFin);
  fish1.add(tail);
  // 眼睛
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), mat('#1c222a', { roughness: 0.2 }));
    eye.position.set(-0.02, -0.07, side * 0.048);
    fish1.add(eye);
  }
  // 侧鳍
  const fin = ellipsoid(0.03, 0.055, 0.012, fishMat, 10, 8);
  fin.position.set(0.065, -0.02, 0);
  fin.rotation.z = -0.5;
  fish1.add(fin);
  basket.add(fish1);

  // 小鱼 2：只露出一个小脑袋
  const fish2 = new THREE.Group();
  fish2.position.set(-0.08, 0.125, -0.14);
  fish2.rotation.set(0.3, 0.4, -0.25);
  const head2 = ellipsoid(0.055, 0.07, 0.05, mat('#e58f52', { roughness: 0.4, metalness: 0.3 }), 12, 10);
  fish2.add(head2);
  const eye2 = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), mat('#1c222a'));
  eye2.position.set(-0.025, 0.015, 0.045);
  fish2.add(eye2);
  basket.add(fish2);

  group.add(basket);

  // 篮子支架
  for (const side of [-1, 1]) {
    group.add(
      segmentBetween(
        new THREE.Vector3(0.60, 1.60, side * 0.10),
        new THREE.Vector3(0.74, 1.52, side * 0.18),
        0.014,
        darkMetal,
        6,
      ),
    );
    group.add(
      segmentBetween(
        new THREE.Vector3(0.84, 0.86, side * 0.075),
        new THREE.Vector3(0.76, 1.24, side * 0.20),
        0.014,
        darkMetal,
        6,
      ),
    );
  }

  // ---------------------------------------------------------------- 车铃与车灯
  const bell = new THREE.Group();
  bell.position.copy(BIKE.bell);
  const bellDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.062, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    gold,
  );
  bellDome.castShadow = true;
  bell.add(bellDome);
  const bellTop = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), gold);
  bellTop.position.y = 0.052;
  bell.add(bellTop);
  const bellLever = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.018, 0.018), chrome);
  bellLever.position.set(-0.04, 0.02, 0.03);
  bellLever.rotation.y = 0.5;
  bell.add(bellLever);
  group.add(bell);

  const lamp = new THREE.Group();
  lamp.position.set(0.80, 1.12, 0);
  const lampBody = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.14, 16), chrome);
  lampBody.rotation.z = Math.PI / 2;
  lampBody.castShadow = true;
  lamp.add(lampBody);
  const lampLens = new THREE.Mesh(
    new THREE.CircleGeometry(0.072, 20),
    new THREE.MeshStandardMaterial({
      color: '#ffe6ae',
      emissive: '#ffbd66',
      emissiveIntensity: 2.2,
      roughness: 0.3,
    }),
  );
  lampLens.position.set(0.072, 0, 0);
  lampLens.rotation.y = Math.PI / 2;
  lamp.add(lampLens);
  const lampRing = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.012, 8, 20), gold);
  lampRing.position.set(0.074, 0, 0);
  lampRing.rotation.y = Math.PI / 2;
  lamp.add(lampRing);
  group.add(lamp);
  group.add(segmentBetween(new THREE.Vector3(0.72, 1.18, 0), new THREE.Vector3(0.78, 1.16, 0), 0.018, darkMetal, 6));

  // ---------------------------------------------------------------- 动画
  const state = {
    bellShake: 0,
    fishWiggle: 0,
  };

  function update({ dt, crankAngle, t = 0 }) {
    // 曲柄旋转
    crankGroup.rotation.z = crankAngle;
    crankPos.userData.pedalGroup.rotation.z = -crankAngle + Math.sin(crankAngle * 2) * 0.06;
    crankNeg.userData.pedalGroup.rotation.z = -crankAngle + Math.sin(crankAngle * 2 + Math.PI) * 0.06;

    // 车铃被敲响时的抖动
    if (state.bellShake > 0) {
      state.bellShake = Math.max(0, state.bellShake - dt);
      const k = state.bellShake;
      bell.rotation.z = Math.sin(k * 70) * 0.22 * k;
      bell.rotation.x = Math.sin(k * 55) * 0.16 * k;
      bell.position.y = BIKE.bell.y + Math.abs(Math.sin(k * 45)) * 0.02 * k;
    } else {
      bell.rotation.set(0, 0, 0);
      bell.position.y = BIKE.bell.y;
    }

    // 小鱼偶尔扑腾
    tail.rotation.z = Math.sin(t * 4.5) * 0.22 + Math.sin(t * 1.2) * 0.18;
    fish1.rotation.z = 0.5 + Math.sin(t * 2.0) * 0.04;
    fish2.rotation.z = -0.25 + Math.sin(t * 2.7 + 1.4) * 0.06;
  }

  return {
    group,
    update,
    rearWheel,
    frontWheel,
    bell,
    getPedalPositions,
    ringBell() {
      state.bellShake = 0.55;
    },
  };
}
