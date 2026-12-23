import * as THREE from 'three';
import { BIKE } from './bicycle.js';
import { curveTube, ellipsoid, mat, solveTwoBoneIK, aimSegment } from './utils3d.js';

/** 喉囊的旋转体轮廓：上端收窄、中段饱满、末端收尖 */
function makePouchGeometry() {
  const profile = [];
  const steps = 28;
  const length = 0.64;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const envelope = Math.pow(Math.sin(Math.PI * t), 0.68);
    const bulge = 0.56 + 0.44 * Math.sin(Math.PI * Math.min(1, t * 1.12));
    const r = Math.max(0.001, 0.40 * envelope * bulge);
    profile.push(new THREE.Vector2(r, t * length));
  }
  const geo = new THREE.LatheGeometry(profile, 26);
  geo.rotateZ(-Math.PI / 2); // 轴向 +Y → +X
  geo.scale(1, 0.72, 0.55);
  return geo;
}

/** 蹼足轮廓 */
function makeFootGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.14, -0.12, 0.21, -0.125);
  shape.lineTo(0.27, -0.065);
  shape.quadraticCurveTo(0.25, -0.025, 0.31, 0);
  shape.quadraticCurveTo(0.25, 0.025, 0.27, 0.065);
  shape.lineTo(0.21, 0.125);
  shape.quadraticCurveTo(0.14, 0.12, 0, 0);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0.016, 0);
  return geo;
}

/** 飘动的围巾尾巴 */
function makeScarfRibbon(length, width, color, phase) {
  const geo = new THREE.PlaneGeometry(length, width, 30, 2);
  geo.translate(-length / 2, 0, 0);
  const base = geo.attributes.position.array.slice();
  const material = mat(color, { roughness: 0.72, metalness: 0.02, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  mesh.userData.phase = phase;
  mesh.userData.length = length;
  mesh.userData.base = base;
  return mesh;
}

function updateRibbon(mesh, t) {
  const geo = mesh.geometry;
  const pos = geo.attributes.position;
  const base = mesh.userData.base;
  const length = mesh.userData.length;
  const phase = mesh.userData.phase;
  for (let i = 0; i < pos.count; i++) {
    const bx = base[i * 3];
    const by = base[i * 3 + 1];
    const bz = base[i * 3 + 2];
    const u = THREE.MathUtils.clamp(-bx / length, 0, 1);
    const wave = Math.sin(u * 5.5 - t * 9.0 + phase) * 0.16 * Math.pow(u, 0.8);
    const wave2 = Math.sin(u * 2.8 - t * 5.0 + phase * 0.7) * 0.11 * u;
    pos.setXYZ(
      i,
      bx - u * u * 0.05,
      by + wave2 - u * u * 0.08,
      bz + wave + 0.02,
    );
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

export function createPelican() {
  const group = new THREE.Group();
  group.name = 'pelican';

  const white = mat('#fff9ee', { roughness: 0.84, metalness: 0.0 });
  const whiteWarm = mat('#f8ecda', { roughness: 0.86, metalness: 0.0 });
  const whiteCool = mat('#fffdf7', { roughness: 0.8, metalness: 0.0 });
  const featherGrey = mat('#e4dac6', { roughness: 0.84 });
  const featherTip = mat('#a29a8f', { roughness: 0.8 });
  const beakMat = mat('#ff9f2e', { roughness: 0.4, metalness: 0.05 });
  const beakDeep = mat('#e8781a', { roughness: 0.42, metalness: 0.05 });
  const pouchMat = mat('#ffb259', { roughness: 0.55, metalness: 0.02 });
  const pouchShade = mat('#ef953c', { roughness: 0.6 });
  const legMat = mat('#f08626', { roughness: 0.54, metalness: 0.04 });
  const legJoint = mat('#d66f18', { roughness: 0.56 });
  const eyeWhite = mat('#fbe9a8', { roughness: 0.3, metalness: 0.0 });
  const eyeDark = mat('#17191f', { roughness: 0.12, metalness: 0.15 });
  const browMat = mat('#2a2420', { roughness: 0.8 });
  const scarfMat = mat('#f23f30', { roughness: 0.68 });

  // 所有躯干部件挂在这个组上，便于做蹬车时的起伏
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  // ---------------------------------------------------------------- 躯干
  const torso = ellipsoid(0.56, 0.48, 0.43, white, 32, 24);
  torso.position.set(-0.26, 2.02, 0);
  torso.rotation.z = -0.14;
  bodyGroup.add(torso);

  const chest = ellipsoid(0.31, 0.34, 0.32, white, 26, 20);
  chest.position.set(0.055, 2.16, 0);
  bodyGroup.add(chest);

  const belly = ellipsoid(0.42, 0.27, 0.36, whiteWarm, 26, 18);
  belly.position.set(-0.20, 1.86, 0);
  bodyGroup.add(belly);

  const rump = ellipsoid(0.32, 0.28, 0.34, whiteWarm, 22, 16);
  rump.position.set(-0.58, 1.92, 0);
  bodyGroup.add(rump);

  // ---------------------------------------------------------------- 脖子
  bodyGroup.add(
    curveTube(
      [
        new THREE.Vector3(0.02, 2.22, 0),
        new THREE.Vector3(0.14, 2.36, 0),
        new THREE.Vector3(0.27, 2.48, 0),
        new THREE.Vector3(0.35, 2.64, 0),
      ],
      0.165,
      white,
      26,
      14,
    ),
  );
  bodyGroup.add(
    curveTube(
      [
        new THREE.Vector3(0.28, 2.48, 0),
        new THREE.Vector3(0.37, 2.62, 0),
        new THREE.Vector3(0.40, 2.78, 0),
        new THREE.Vector3(0.41, 2.88, 0),
      ],
      0.132,
      white,
      22,
      14,
    ),
  );
  // 脖子前侧的一点暖色羽毛，增加体积感
  const neckFront = ellipsoid(0.11, 0.34, 0.12, whiteWarm, 16, 14);
  neckFront.position.set(0.335, 2.60, 0.02);
  neckFront.rotation.z = -0.35;
  bodyGroup.add(neckFront);

  // ---------------------------------------------------------------- 头
  const headPivot = new THREE.Vector3(0.40, 2.86, 0);
  const headGroup = new THREE.Group();
  headGroup.position.copy(headPivot);
  bodyGroup.add(headGroup);

  const head = ellipsoid(0.225, 0.205, 0.19, whiteCool, 26, 20);
  head.position.set(0.04, 0.10, 0);
  headGroup.add(head);

  // 头顶翘起的三撮冠羽
  const crestConfigs = [
    [0.025, 0.13, 2.38, 0.13],
    [-0.035, 0.14, 2.55, 0.15],
    [0.02, 0.19, 2.25, 0.11],
  ];
  for (const [cz, cy, rot, len] of crestConfigs) {
    const crest = ellipsoid(len, 0.028, 0.05, whiteWarm, 14, 8);
    crest.position.set(-0.08, cy, cz);
    crest.rotation.z = rot;
    crest.rotation.x = cz * 3;
    headGroup.add(crest);
  }

  // 眼睛
  const eyes = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(0.13, 0.125, side * 0.155);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 14), eyeWhite);
    iris.scale.set(1, 1, 0.82);
    iris.castShadow = true;
    eye.add(iris);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.04, 14, 12), eyeDark);
    pupil.position.set(0.034, 0.004, side * 0.032);
    eye.add(pupil);
    const glint = new THREE.Mesh(
      new THREE.SphereGeometry(0.014, 8, 6),
      new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    );
    glint.position.set(0.058, 0.03, side * 0.045);
    eye.add(glint);
    headGroup.add(eye);
    eyes.push(eye);

    // 眉羽：压低的眉毛让鹈鹕显得很专注
    const brow = ellipsoid(0.085, 0.024, 0.036, browMat, 12, 8);
    brow.position.set(0.15, 0.215, side * 0.148);
    brow.rotation.z = -0.42;
    brow.rotation.y = side * 0.35;
    headGroup.add(brow);
  }

  // ---------------------------------------------------------------- 喙与喉囊
  const beakBase = new THREE.Vector3(0.20, 0.07, 0); // 头局部坐标
  const beakTip = new THREE.Vector3(0.91, -0.17, 0);
  const beakDir = new THREE.Vector3().subVectors(beakTip, beakBase);
  const beakLen = beakDir.length();
  const beakAngle = Math.atan2(beakDir.y, beakDir.x);

  // 上喙：前端收尖、侧面压扁
  const upperBeakGeo = new THREE.CylinderGeometry(0.022, 0.135, beakLen, 10, 1, false);
  const upperBeak = new THREE.Mesh(upperBeakGeo, beakMat);
  upperBeak.scale.z = 0.68;
  upperBeak.position.copy(beakBase).addScaledVector(beakDir, 0.5);
  upperBeak.rotation.z = beakAngle - Math.PI / 2;
  upperBeak.castShadow = true;
  upperBeak.receiveShadow = true;
  headGroup.add(upperBeak);

  // 上喙表面的脊
  const beakRidge = ellipsoid(beakLen * 0.36, 0.035, 0.035, beakDeep, 16, 10);
  beakRidge.position.copy(beakBase).addScaledVector(beakDir, 0.38);
  beakRidge.position.y += 0.075;
  beakRidge.rotation.z = beakAngle;
  headGroup.add(beakRidge);

  // 喙尖的小钩
  const hook = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.13, 10), beakDeep);
  hook.position.copy(beakTip);
  hook.position.x += 0.01;
  hook.position.y -= 0.045;
  hook.rotation.z = -2.55;
  hook.castShadow = true;
  headGroup.add(hook);

  // 下喙
  const lowerBeakGeo = new THREE.CylinderGeometry(0.024, 0.05, beakLen * 0.86, 8);
  const lowerBeak = new THREE.Mesh(lowerBeakGeo, beakDeep);
  lowerBeak.scale.z = 2.0;
  lowerBeak.position
    .copy(beakBase)
    .addScaledVector(beakDir, 0.44)
    .add(new THREE.Vector3(0, -0.055, 0));
  lowerBeak.rotation.z = beakAngle - Math.PI / 2;
  lowerBeak.castShadow = true;
  headGroup.add(lowerBeak);

  // 喉囊：标志性的大口袋
  const pouchGroup = new THREE.Group();
  pouchGroup.position.set(0.19, 0.015, 0);
  pouchGroup.rotation.z = beakAngle;
  const pouch = new THREE.Mesh(makePouchGeometry(), pouchMat);
  pouch.position.y = -0.17;
  pouch.castShadow = true;
  pouch.receiveShadow = true;
  pouchGroup.add(pouch);
  // 喉囊下缘的深色褶层，增加立体感
  const pouchFold = new THREE.Mesh(makePouchGeometry(), pouchShade);
  pouchFold.scale.set(0.86, 0.44, 0.88);
  pouchFold.position.set(0.03, -0.235, 0);
  pouchFold.castShadow = true;
  pouchGroup.add(pouchFold);
  headGroup.add(pouchGroup);

  // 脸颊一点淡淡的粉色
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(
      new THREE.CircleGeometry(0.045, 14),
      new THREE.MeshBasicMaterial({ color: '#f7c5b3', transparent: true, opacity: 0.55 }),
    );
    cheek.position.set(0.075, 0.055, side * 0.183);
    cheek.rotation.y = side * (Math.PI / 2 - 0.35);
    headGroup.add(cheek);
  }

  // ---------------------------------------------------------------- 翅膀（握着车把）
  for (const side of [-1, 1]) {
    const gz = side * 0.345;
    const armPoints = [
      new THREE.Vector3(0.02, 2.16, side * 0.34),
      new THREE.Vector3(0.09, 2.02, side * 0.48),
      new THREE.Vector3(0.22, 1.87, side * 0.48),
      new THREE.Vector3(0.35, 1.75, side * 0.41),
      new THREE.Vector3(0.43, 1.69, gz),
    ];
    const arm = curveTube(armPoints, 0.078, white, 26, 12);
    bodyGroup.add(arm);

    // 肩羽
    const shoulder = ellipsoid(0.15, 0.125, 0.09, whiteWarm, 18, 12);
    shoulder.position.set(0.04, 2.10, side * 0.38);
    shoulder.rotation.z = -0.3;
    shoulder.rotation.y = side * -0.25;
    bodyGroup.add(shoulder);

    // 沿小臂的几片飞羽
    const fringe = [
      [0.15, 1.93, side * 0.52, -0.55],
      [0.24, 1.84, side * 0.50, -0.2],
      [0.33, 1.76, side * 0.44, 0.15],
    ];
    for (const [fx, fy, fz, rot] of fringe) {
      const feather = ellipsoid(0.14, 0.035, 0.06, featherGrey, 14, 8);
      feather.position.set(fx, fy, fz);
      feather.rotation.z = rot + 2.55;
      feather.rotation.y = side * 0.4;
      bodyGroup.add(feather);
    }

    // 握住车把的"手掌"
    const palm = ellipsoid(0.105, 0.085, 0.085, whiteWarm, 16, 10);
    palm.position.set(0.445, 1.69, gz);
    palm.rotation.z = 0.4;
    bodyGroup.add(palm);
    for (let i = 0; i < 3; i++) {
      const finger = ellipsoid(0.055, 0.052, 0.032, whiteWarm, 10, 8);
      finger.position.set(0.48 - i * 0.03, 1.655 + i * 0.035, gz + side * 0.03);
      finger.rotation.x = side * 0.5;
      bodyGroup.add(finger);
    }
  }

  // ---------------------------------------------------------------- 收拢的背羽
  for (const side of [-1, 1]) {
    const folded = ellipsoid(0.44, 0.25, 0.11, whiteCool, 22, 14);
    folded.position.set(-0.34, 2.02, side * 0.385);
    folded.rotation.z = 0.14;
    folded.rotation.y = side * -0.12;
    bodyGroup.add(folded);

    const layer = ellipsoid(0.34, 0.10, 0.07, whiteWarm, 18, 10);
    layer.position.set(-0.52, 1.90, side * 0.44);
    layer.rotation.z = 0.28;
    layer.rotation.y = side * -0.14;
    bodyGroup.add(layer);
  }

  // ---------------------------------------------------------------- 尾羽
  const tailGroup = new THREE.Group();
  tailGroup.position.set(-0.78, 1.95, 0);
  bodyGroup.add(tailGroup);
  for (let i = 0; i < 5; i++) {
    const f = i - 2;
    const angleY = f * 0.17;
    const feather = ellipsoid(0.30, 0.045, 0.068, f === 0 ? whiteCool : whiteWarm, 16, 10);
    feather.position.set(-0.22, 0.02 - Math.abs(f) * 0.012, f * 0.055);
    feather.rotation.z = -0.28;
    feather.rotation.y = angleY;
    tailGroup.add(feather);
    const tip = ellipsoid(0.10, 0.04, 0.055, featherTip, 12, 8);
    tip.position.set(-0.45, 0.088 - Math.abs(f) * 0.012, f * 0.074);
    tip.rotation.z = -0.28;
    tip.rotation.y = angleY;
    tailGroup.add(tip);
  }

  // ---------------------------------------------------------------- 红围巾
  const scarfBand = new THREE.Group();
  scarfBand.position.set(0.175, 2.385, 0);
  scarfBand.rotation.z = -0.68;
  const bandMesh = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.058, 12, 28), scarfMat);
  bandMesh.rotation.x = Math.PI / 2;
  bandMesh.castShadow = true;
  scarfBand.add(bandMesh);
  bodyGroup.add(scarfBand);

  const knot = ellipsoid(0.085, 0.07, 0.08, scarfMat, 14, 10);
  knot.position.set(0.035, 2.375, 0.155);
  bodyGroup.add(knot);

  const ribbon1 = makeScarfRibbon(1.18, 0.15, '#f54636', 0.0);
  ribbon1.position.set(0.02, 2.385, 0.165);
  ribbon1.rotation.y = 0.64;
  ribbon1.rotation.z = 0.07;
  bodyGroup.add(ribbon1);
  const ribbon2 = makeScarfRibbon(0.88, 0.12, '#dd3a2d', 1.5);
  ribbon2.position.set(0.02, 2.34, 0.11);
  ribbon2.rotation.y = 0.26;
  ribbon2.rotation.z = -0.04;
  bodyGroup.add(ribbon2);

  // ---------------------------------------------------------------- 腿和蹼足（IK 跟随踏板）
  const upperLen = 0.62;
  const lowerLen = 0.66;
  const legs = [];

  for (const side of [-1, 1]) {
    const upperGeo = new THREE.CylinderGeometry(0.052, 0.064, 1, 10);
    const lowerGeo = new THREE.CylinderGeometry(0.036, 0.045, 1, 10);
    const upper = new THREE.Mesh(upperGeo, legMat);
    const lower = new THREE.Mesh(lowerGeo, legMat);
    upper.castShadow = true;
    lower.castShadow = true;
    upper.receiveShadow = true;
    lower.receiveShadow = true;
    group.add(upper, lower);

    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 10), legJoint);
    knee.castShadow = true;
    group.add(knee);

    const ankle = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 8), legJoint);
    ankle.castShadow = true;
    group.add(ankle);

    const foot = new THREE.Group();
    const footMesh = new THREE.Mesh(makeFootGeometry(), legMat);
    footMesh.castShadow = true;
    footMesh.receiveShadow = true;
    foot.add(footMesh);
    // 脚踝到脚掌的小连接
    const footKnob = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 8), legMat);
    footKnob.position.set(0.0, 0.02, 0);
    foot.add(footKnob);
    group.add(foot);

    // 盖住大腿根部的蓬松羽毛
    const trouser = ellipsoid(0.15, 0.16, 0.13, whiteWarm, 16, 12);
    trouser.position.set(-0.08, 1.60, side * 0.245);
    bodyGroup.add(trouser);

    legs.push({
      side,
      upper,
      lower,
      knee,
      ankle,
      foot,
      hipBase: new THREE.Vector3(-0.08, 1.58, side * 0.25),
    });
  }

  // ---------------------------------------------------------------- 动画状态
  const state = {
    t: 0,
    blinkTimer: 1.8,
    blinkT: 0,
    crankAngle: 0,
  };

  const tmpHip = new THREE.Vector3();
  const tmpAnkle = new THREE.Vector3();
  const tmpFoot = new THREE.Vector3();
  const tmpKnee = new THREE.Vector3();
  const bendHint = new THREE.Vector3(1, 0.22, 0);

  function update({ dt, crankAngle, pedalPos }) {
    state.t += dt;
    const t = state.t;
    state.crankAngle = crankAngle;

    // 蹬车起伏
    const bob = Math.sin(crankAngle * 2) * 0.022;
    bodyGroup.position.y = bob;
    bodyGroup.rotation.z = -0.015 + Math.sin(crankAngle) * 0.022;
    bodyGroup.rotation.x = Math.sin(crankAngle) * 0.02;

    // 头与喙的轻微动作
    headGroup.rotation.z = Math.sin(t * 0.9) * 0.03 + Math.sin(crankAngle * 2 + 0.6) * 0.018;
    headGroup.rotation.y = Math.sin(t * 0.37) * 0.075;
    headGroup.rotation.x = Math.sin(t * 0.7 + 1.1) * 0.02;
    pouchGroup.scale.y = 1 + Math.sin(t * 2.2) * 0.035 + Math.sin(crankAngle * 2 + 0.3) * 0.03;
    pouchGroup.scale.z = 1 + Math.sin(t * 2.2 + 0.6) * 0.03;
    pouchGroup.rotation.z = beakAngle + Math.sin(t * 2.5) * 0.022;
    tailGroup.rotation.y = Math.sin(t * 1.6) * 0.06;
    tailGroup.rotation.z = Math.sin(crankAngle * 2) * 0.035;

    // 眨眼
    state.blinkTimer -= dt;
    if (state.blinkTimer <= 0) {
      state.blinkTimer = 2.2 + Math.random() * 3.2;
      state.blinkT = 0.14;
    }
    if (state.blinkT > 0) {
      state.blinkT -= dt;
      const k = Math.max(0, state.blinkT) / 0.14;
      const sy = 0.14 + 0.86 * (1 - Math.sin(k * Math.PI));
      for (const eye of eyes) eye.scale.y = sy;
    } else {
      for (const eye of eyes) eye.scale.y = 1;
    }

    // 围巾飘动
    updateRibbon(ribbon1, t);
    updateRibbon(ribbon2, t + 0.7);

    // 腿：两骨骼 IK 跟随踏板
    for (const leg of legs) {
      const side = leg.side;
      const pedal = side === 1 ? pedalPos.pos : pedalPos.neg;
      tmpHip.copy(leg.hipBase);
      tmpHip.y += bob;

      // 脚掌落在踏板顶部
      tmpFoot.set(pedal.x, pedal.y + 0.035 + Math.sin(crankAngle * 2 + (side === 1 ? 0 : Math.PI)) * 0.008, pedal.z);
      tmpAnkle.set(tmpFoot.x - 0.035, tmpFoot.y + 0.105, tmpFoot.z);

      tmpKnee.copy(solveTwoBoneIK(tmpHip, tmpAnkle, upperLen, lowerLen, bendHint));

      aimSegment(leg.upper, tmpHip, tmpKnee, 1);
      aimSegment(leg.lower, tmpKnee, tmpAnkle, 1);
      leg.knee.position.copy(tmpKnee);
      leg.ankle.position.copy(tmpAnkle);

      leg.foot.position.copy(tmpFoot);
      leg.foot.rotation.z = Math.sin(crankAngle * 2 + (side === 1 ? 0 : Math.PI)) * 0.16;
      leg.foot.rotation.y = side * -0.06;
    }
  }

  return { group, update };
}
