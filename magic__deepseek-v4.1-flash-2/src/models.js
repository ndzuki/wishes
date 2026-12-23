// 程序化角色与载具模型：鹈鹕骑士 + 摩托。
// 全部用基础几何体拼装，不加载外部模型文件。
import * as THREE from 'three';
import { glowTexture, numberTexture } from './textures.js';

const shared = {};

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.12, ...opts });
}

function tube(points, radius, material, segments = 12) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, segments, radius, 8, false);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  return mesh;
}

/** 鹈鹕的喙：上喙细长带钩，下喙是鼓起的喉囊 */
function buildBeak(pouchColor) {
  const group = new THREE.Group();

  const upper = new THREE.Mesh(
    new THREE.ConeGeometry(0.115, 0.92, 10, 1, false),
    mat(0xf2b23c, { roughness: 0.45 }),
  );
  upper.rotation.x = -Math.PI / 2;
  upper.position.set(0, 0.03, -0.5);
  upper.castShadow = true;
  group.add(upper);

  // 喙尖的小钩
  const hook = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), mat(0xd98f2a, { roughness: 0.5 }));
  hook.position.set(0, -0.005, -0.95);
  group.add(hook);

  // 喉囊（鹈鹕的标志）
  const pouch = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.72),
    mat(pouchColor, { roughness: 0.72 }),
  );
  pouch.scale.set(0.82, 0.72, 1.55);
  pouch.rotation.x = Math.PI / 2;
  pouch.position.set(0, -0.11, -0.46);
  pouch.castShadow = true;
  group.add(pouch);

  return group;
}

/** 鹈鹕头 + 喙 + 护目镜 */
function buildHead(pouchColor, helmetColor) {
  const group = new THREE.Group();

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), mat(0xf6f1e4, { roughness: 0.55 }));
  skull.scale.set(1, 1.06, 1.1);
  skull.castShadow = true;
  group.add(skull);

  // 头顶一撮冠羽
  const crest = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 6), mat(0xefe6d2));
  crest.position.set(0, 0.22, 0.06);
  crest.rotation.x = 0.5;
  group.add(crest);

  // 护目镜
  const goggleMat = new THREE.MeshStandardMaterial({
    color: helmetColor,
    metalness: 0.85,
    roughness: 0.22,
    emissive: new THREE.Color(helmetColor).multiplyScalar(0.12),
  });
  for (const dx of [-0.1, 0.1]) {
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.085, 14), goggleMat);
    lens.position.set(dx, 0.04, -0.22);
    lens.rotation.y = Math.PI;
    group.add(lens);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.018, 6, 14), mat(0x3a3a3f, { metalness: 0.8, roughness: 0.35 }));
    rim.position.copy(lens.position);
    group.add(rim);
  }
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.026, 6, 16, Math.PI * 1.15), mat(0x2b2b30));
  strap.rotation.set(Math.PI / 2, 0, 0.35);
  strap.position.set(0, 0.04, 0.02);
  group.add(strap);

  const beak = buildBeak(pouchColor);
  beak.position.set(0, -0.02, -0.16);
  group.add(group.userData.beak = beak);

  return group;
}

/**
 * 创建一名鹈鹕骑士（摩托 + 车手）的视觉模型。
 * 返回带零件的组，供 Racer 每帧驱动姿态。
 */
export function createRiderVisual({ paint = 0x2e6fd8, trim = 0xf0c033, number = 7, jacket = 0x2a2f3a, pouch = 0xf0a8a0, helmet = 0x66e0ff } = {}) {
  const root = new THREE.Group();
  root.name = 'rider';

  const bike = new THREE.Group();
  root.add(bike);

  // ---------- 摩托 ----------
  const frameMat = mat(0x24262b, { metalness: 0.75, roughness: 0.35 });
  const paintMat = mat(paint, { metalness: 0.45, roughness: 0.28 });
  const trimMat = mat(trim, { metalness: 0.55, roughness: 0.3 });
  const chromeMat = mat(0xd8dde3, { metalness: 0.95, roughness: 0.15 });

  // 油箱/车身
  const tank = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 12), paintMat);
  tank.scale.set(0.78, 0.62, 1.5);
  tank.position.set(0, 0.86, -0.1);
  tank.castShadow = true;
  bike.add(tank);

  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.78), frameMat);
  engine.position.set(0, 0.58, -0.02);
  engine.castShadow = true;
  bike.add(engine);

  // 侧板 + 号码牌
  for (const side of [-1, 1]) {
    const plateMat = new THREE.MeshStandardMaterial({ map: numberTexture(number, `#${new THREE.Color(paint).getHexString()}`), roughness: 0.6 });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), plateMat);
    plate.position.set(side * 0.33, 0.82, 0.18);
    plate.rotation.y = side * Math.PI * 0.5;
    bike.add(plate);

    const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.7), paintMat);
    fairing.position.set(side * 0.3, 0.72, 0.06);
    fairing.rotation.z = side * 0.12;
    bike.add(fairing);
  }

  // 前叉与前挡泥板
  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 1.05, 8), chromeMat);
  fork.position.set(0, 0.72, -0.88);
  fork.rotation.x = 0.36;
  fork.castShadow = true;
  bike.add(fork);

  const fender = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 12, 1, true, 0, Math.PI), paintMat);
  fender.rotation.z = Math.PI / 2;
  fender.rotation.y = Math.PI / 2;
  fender.position.set(0, 0.62, -1.02);
  bike.add(fender);

  // 车把
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.86, 8), chromeMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 1.02, -0.72);
  bike.add(bar);
  for (const side of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.16, 8), mat(0x14151a));
    grip.rotation.z = Math.PI / 2;
    grip.position.set(side * 0.4, 1.02, -0.72);
    bike.add(grip);
  }

  // 座椅与尾部
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.62), mat(0x191a1f, { roughness: 0.85 }));
  seat.position.set(0, 1.0, 0.36);
  seat.castShadow = true;
  bike.add(seat);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.72, 10), paintMat);
  tail.rotation.x = Math.PI / 2;
  tail.position.set(0, 1.0, 0.86);
  bike.add(tail);

  // 尾灯
  const tailLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xff2a2a, emissive: 0xff1f1f, emissiveIntensity: 2.2 }),
  );
  tailLight.position.set(0, 1.02, 1.2);
  bike.add(tailLight);

  // 排气管
  for (const side of [-1, 1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.9, 10), chromeMat);
    pipe.rotation.x = Math.PI / 2 - 0.09;
    pipe.position.set(side * 0.24, 0.48, 0.62);
    pipe.castShadow = true;
    bike.add(pipe);
  }

  // 车头灯
  const headLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xfff4cf, emissive: 0xffe9a8, emissiveIntensity: 2.4 }),
  );
  headLight.position.set(0, 0.94, -1.02);
  bike.add(headLight);

  // 轮子
  const wheelGeo = new THREE.TorusGeometry(0.4, 0.135, 10, 20);
  const rimGeo = new THREE.TorusGeometry(0.24, 0.045, 6, 16);
  const spokeGeo = new THREE.BoxGeometry(0.04, 0.62, 0.04);
  const tireMat = mat(0x15161a, { roughness: 0.95, metalness: 0.02 });
  const rimMat = mat(0xc9d1d9, { metalness: 0.9, roughness: 0.2 });

  const makeWheel = (z) => {
    const wheel = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.castShadow = true;
    wheel.add(tire);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    wheel.add(rim);
    for (let i = 0; i < 4; i++) {
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.rotation.z = (i / 4) * Math.PI;
      wheel.add(spoke);
    }
    wheel.position.set(0, 0.4, z);
    wheel.rotation.y = Math.PI / 2;
    bike.add(wheel);
    return wheel;
  };
  const wheelFront = makeWheel(-1.12);
  const wheelRear = makeWheel(0.92);

  // ---------- 车手 ----------
  const rider = new THREE.Group();
  rider.position.set(0, 0.98, 0.28);
  root.add(rider);

  const jacketMat = mat(jacket, { roughness: 0.55 });
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), jacketMat);
  torso.scale.set(0.95, 1.15, 0.86);
  torso.position.set(0, 0.42, 0.04);
  torso.castShadow = true;
  rider.add(torso);

  // 皮夹克上的翻领与铆钉
  for (const side of [-1, 1]) {
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.05), mat(trim, { metalness: 0.4, roughness: 0.4 }));
    lapel.position.set(side * 0.15, 0.55, -0.29);
    lapel.rotation.z = side * 0.24;
    rider.add(lapel);
  }

  // 翅膀手：上臂 + 前臂 + 翼尖
  const buildArm = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.37, 0.52, 0.02);
    rider.add(pivot);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.3, 6, 10), jacketMat);
    upperArm.position.set(side * 0.03, -0.14, 0);
    upperArm.rotation.z = side * 0.2;
    upperArm.castShadow = true;
    pivot.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(side * 0.06, -0.32, 0);
    pivot.add(elbow);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.3, 6, 10), jacketMat);
    forearm.position.set(0, -0.16, 0);
    forearm.castShadow = true;
    elbow.add(forearm);

    // 翼尖羽毛（黑色）
    for (let i = 0; i < 3; i++) {
      const feather = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.26, 5), mat(0x1b1c22));
      feather.position.set((i - 1) * 0.055, -0.35, 0.03);
      feather.rotation.z = (i - 1) * 0.24;
      feather.rotation.x = 0.12;
      elbow.add(feather);
    }

    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), mat(0xe0c9a6, { roughness: 0.7 }));
    fist.position.set(0, -0.36, 0);
    elbow.add(fist);

    return { pivot, elbow, fist };
  };
  const armR = buildArm(1);
  const armL = buildArm(-1);

  // 腿：骑行姿势，膝盖外撇
  const buildLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.24, 0.2, 0.12);
    rider.add(hip);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.34, 6, 10), mat(0x23262d, { roughness: 0.75 }));
    thigh.rotation.x = -1.1;
    thigh.position.set(side * 0.05, -0.12, -0.22);
    hip.add(thigh);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.34), mat(0x131418, { roughness: 0.9 }));
    boot.position.set(side * 0.05, -0.2, -0.44);
    hip.add(boot);
    const knee = new THREE.Group();
    knee.position.set(side * 0.05, -0.2, -0.44);
    hip.add(knee);
    return { hip, knee };
  };
  const legR = buildLeg(1);
  const legL = buildLeg(-1);

  // 脖子与头
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.26, 10), mat(0xf6f1e4));
  neck.position.set(0, 0.72, -0.02);
  neck.rotation.x = 0.22;
  rider.add(neck);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.96, -0.06);
  rider.add(headPivot);
  const head = buildHead(pouch, helmet);
  headPivot.add(head);

  // 皮质护领
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.05, 8, 14), mat(0x1a1b20));
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.74, -0.02);
  rider.add(collar);

  // 车头灯光锥（只在夜里/霸体时点亮）
  const headGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTexture('255,238,190'), color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  headGlow.scale.set(2.4, 2.4, 1);
  headGlow.position.set(0, 0.94, -1.15);
  bike.add(headGlow);

  root.userData = {
    bike,
    rider,
    wheelFront,
    wheelRear,
    headPivot,
    armL,
    armR,
    legL,
    legR,
    headGlow,
    tailLight,
    torso,
    materials: { jacketMat, paintMat },
  };

  return root;
}

/** 拆解后的碎片（摔车/击飞时用）：一批小方块 */
export function createDebrisPool(count = 26) {
  const group = new THREE.Group();
  const items = [];
  const colors = [0xe0c9a6, 0x1b1c22, 0xd8dde3, 0xf0a8a0, 0xf6f1e4];
  const geo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mat(colors[i % colors.length], { roughness: 0.6 }));
    m.visible = false;
    m.castShadow = true;
    group.add(m);
    items.push({
      mesh: m,
      vel: new THREE.Vector3(),
      spin: new THREE.Vector3(),
      life: 0,
    });
  }
  return { group, items };
}

/** 头盔（被打掉时会滚落） */
export function createHelmet(color = 0x66e0ff) {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(0.19, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    new THREE.MeshStandardMaterial({ color, metalness: 0.6, roughness: 0.28 }),
  );
  shell.castShadow = true;
  g.add(shell);
  const visor = new THREE.Mesh(
    new THREE.CircleGeometry(0.12, 12, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x101318, metalness: 0.9, roughness: 0.1 }),
  );
  visor.position.set(0, 0.02, 0.1);
  visor.rotation.x = -0.4;
  g.add(visor);
  return g;
}

/** 手持铁管（挥击时拉出轨迹） */
export function createPipe() {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.85, 10), mat(0xb9c0c7, { metalness: 0.92, roughness: 0.22 }));
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = -0.4;
  shaft.castShadow = true;
  g.add(shaft);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 8), mat(0x14151a, { roughness: 0.95 }));
  grip.rotation.x = Math.PI / 2;
  grip.position.z = -0.06;
  g.add(grip);
  return g;
}

export function sharedGlow() {
  if (!shared.glow) shared.glow = glowTexture('255,220,150');
  return shared.glow;
}
