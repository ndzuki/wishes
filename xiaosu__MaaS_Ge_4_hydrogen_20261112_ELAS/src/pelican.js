import * as THREE from 'three';

/**
 * 构建风格化高精度鹈鹕骑手（Pelican Cyclist）
 * 角色特征：
 * - 温润象牙白与浅沙灰羽色，翅膀边缘有深海灰初级飞羽层次
 * - 标志性长直宽大上喙 + 丰满暖橙粉喉囊（带呼吸微动与鸣铃张嘴）
 * - 佩戴复古黄铜飞行员护目镜与海风条纹针织围巾（随风飘动）
 * - 双腿与踏板做精确 2-Bone IK 联动，双翅可稳定握把，也可单翅振翅致意
 */
export function createPelicanRider() {
  const root = new THREE.Group();
  root.name = 'PelicanRider';

  // 材质库
  const matPlumage = new THREE.MeshStandardMaterial({
    color: 0xf7f2e7,
    roughness: 0.72,
    metalness: 0.02,
  });

  const matWingTip = new THREE.MeshStandardMaterial({
    color: 0x3b4856,
    roughness: 0.78,
    metalness: 0.04,
  });

  const matBeakUpper = new THREE.MeshStandardMaterial({
    color: 0xf3a73f,
    roughness: 0.42,
    metalness: 0.06,
  });

  const matPouch = new THREE.MeshStandardMaterial({
    color: 0xe66d4a,
    roughness: 0.52,
    metalness: 0.02,
  });

  const matLeg = new THREE.MeshStandardMaterial({
    color: 0xd98026,
    roughness: 0.55,
    metalness: 0.03,
  });

  const matGoggleFrame = new THREE.MeshStandardMaterial({
    color: 0xc58d34,
    roughness: 0.25,
    metalness: 0.85,
  });

  const matGoggleStrap = new THREE.MeshStandardMaterial({
    color: 0x4f301b,
    roughness: 0.7,
    metalness: 0.05,
  });

  const matGoggleLens = new THREE.MeshPhysicalMaterial({
    color: 0x8ad4e6,
    roughness: 0.08,
    metalness: 0.15,
    transmission: 0.45,
    transparent: true,
    opacity: 0.88,
    clearcoat: 1.0,
  });

  const matEye = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    roughness: 0.15,
    metalness: 0.2,
  });

  // 骨盆/躯干根节点（骑坐在车座上方）
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.94, -0.25);
  root.add(pelvis);

  // 1. 丰满流线型躯干（略微前倾的骑行姿态）
  const torso = new THREE.Group();
  torso.rotation.x = 0.24;
  pelvis.add(torso);

  const bellyGeo = new THREE.SphereGeometry(0.20, 28, 22);
  const belly = new THREE.Mesh(bellyGeo, matPlumage);
  belly.scale.set(0.88, 1.24, 1.05);
  belly.position.set(0, 0.17, 0.03);
  belly.castShadow = true;
  belly.receiveShadow = true;
  torso.add(belly);

  // 胸部蓬松绒毛层次
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.15, 22, 18), matPlumage);
  chest.scale.set(0.92, 1.05, 0.96);
  chest.position.set(0, 0.29, 0.10);
  chest.castShadow = true;
  torso.add(chest);

  // 翘起的小尾羽（三层扇形羽毛）
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.06, -0.19);
  tailGroup.rotation.x = 0.35;
  for (let i = -1; i <= 1; i++) {
    const feather = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 10), i === 0 ? matPlumage : matWingTip);
    feather.rotation.x = -Math.PI * 0.55;
    feather.rotation.z = i * 0.26;
    feather.scale.set(1.1, 1, 0.35);
    feather.position.set(i * 0.04, 0.02, -0.04);
    feather.castShadow = true;
    tailGroup.add(feather);
  }
  torso.add(tailGroup);

  // 2. 优雅 S 形脖颈与头部
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.38, 0.09);
  torso.add(neckGroup);

  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.02, -0.02),
    new THREE.Vector3(0, 0.10, -0.05),
    new THREE.Vector3(0, 0.23, 0.01),
    new THREE.Vector3(0, 0.32, 0.07),
  ]);
  const neckMesh = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 18, 0.078, 16, false), matPlumage);
  neckMesh.castShadow = true;
  neckGroup.add(neckMesh);

  // 随风飘动的红白条纹针织围巾
  const scarfCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.095, 0.032, 12, 24),
    new THREE.MeshStandardMaterial({ color: 0xc94238, roughness: 0.85 })
  );
  scarfCollar.rotation.x = Math.PI * 0.45;
  scarfCollar.position.set(0, 0.03, 0.01);
  scarfCollar.castShadow = true;
  neckGroup.add(scarfCollar);

  // 围巾飘带节段（动画中做正弦波浪飘动，自然向后下方垂落）
  const scarfTails = [];
  const scarfColors = [0xc94238, 0xf6ebd9, 0xc94238, 0xf6ebd9, 0xc94238];
  let scarfParent = neckGroup;
  for (let i = 0; i < 5; i++) {
    const segPivot = new THREE.Group();
    if (i === 0) {
      segPivot.position.set(0.068, 0.015, -0.055);
      segPivot.rotation.x = -0.32;
      segPivot.rotation.y = 0.14;
    } else {
      segPivot.position.set(0, 0, -0.088);
    }
    const segMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.062 - i * 0.005, 0.018, 0.10),
      new THREE.MeshStandardMaterial({ color: scarfColors[i], roughness: 0.85 })
    );
    segMesh.position.set(0, 0, -0.045);
    segMesh.castShadow = true;
    segPivot.add(segMesh);
    scarfParent.add(segPivot);
    scarfTails.push(segPivot);
    scarfParent = segPivot;
  }

  // 头部根节点
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.34, 0.08);
  headGroup.rotation.x = -0.18; // 抵消躯干前倾，目视前方
  neckGroup.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.115, 24, 18), matPlumage);
  cranium.scale.set(0.92, 0.96, 1.12);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // 头顶翘起的可爱呆毛羽冠
  for (let i = 0; i < 3; i++) {
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.09 - i * 0.015, 8), matPlumage);
    crest.position.set(0, 0.115 - i * 0.012, -0.03 - i * 0.028);
    crest.rotation.x = -0.55 - i * 0.18;
    headGroup.add(crest);
  }

  // 飞行员护目镜（Goggles）
  const goggleStrap = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.014, 8, 28), matGoggleStrap);
  goggleStrap.rotation.x = Math.PI * 0.5;
  goggleStrap.position.set(0, 0.025, -0.005);
  headGroup.add(goggleStrap);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 14, 12), matEye);
    eye.position.set(side * 0.078, 0.032, 0.068);
    headGroup.add(eye);

    const eyeSpec = new THREE.Mesh(
      new THREE.SphereGeometry(0.006, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    eyeSpec.position.set(side * 0.084, 0.039, 0.081);
    headGroup.add(eyeSpec);

    const goggleRing = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.007, 10, 20), matGoggleFrame);
    goggleRing.position.set(side * 0.076, 0.032, 0.082);
    goggleRing.rotation.y = side * 0.36;
    headGroup.add(goggleRing);

    const goggleGlass = new THREE.Mesh(new THREE.SphereGeometry(0.028, 14, 12), matGoggleLens);
    goggleGlass.scale.set(1, 1, 0.35);
    goggleGlass.position.set(side * 0.077, 0.032, 0.085);
    goggleGlass.rotation.y = side * 0.36;
    headGroup.add(goggleGlass);
  }

  // 标志性长喙 + 丰满喉囊（Upper Beak + Lower Jaw/Pouch）
  const beakPivot = new THREE.Group();
  beakPivot.position.set(0, 0.0, 0.09);
  headGroup.add(beakPivot);

  // 上喙：优雅宽扁长喙（用拉长球体+末端小弯钩，贴合大嘴鸟比例）
  const upperBeak = new THREE.Mesh(new THREE.SphereGeometry(0.068, 22, 16), matBeakUpper);
  upperBeak.scale.set(0.86, 0.36, 2.75);
  upperBeak.position.set(0, 0.014, 0.16);
  upperBeak.castShadow = true;
  beakPivot.add(upperBeak);

  // 上喙末端小弯钩（紧贴喙尖）
  const beakHook = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.036, 10), matPouch);
  beakHook.position.set(0, 0.0, 0.342);
  beakHook.rotation.x = Math.PI * 0.85;
  beakPivot.add(beakHook);

  // 下喙与橙红喉囊（贴合上喙底部，形成饱满的鹈鹕大嘴轮廓）
  const lowerJawPivot = new THREE.Group();
  lowerJawPivot.position.set(0, -0.002, 0.02);
  beakPivot.add(lowerJawPivot);

  const pouch = new THREE.Mesh(new THREE.SphereGeometry(0.072, 22, 16), matPouch);
  pouch.scale.set(0.76, 0.84, 2.25);
  pouch.position.set(0, -0.042, 0.145);
  pouch.castShadow = true;
  lowerJawPivot.add(pouch);

  // 3. 左右翅膀（三段结构：肩部上臂 + 前臂 + 初级飞羽翼尖）
  function buildWing(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.16, 0.29, 0.04);
    torso.add(shoulder);

    const upperWing = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.18, 8, 12), matPlumage);
    upperWing.position.set(side * 0.03, -0.09, 0.06);
    upperWing.rotation.x = -0.55;
    upperWing.rotation.z = side * 0.22;
    upperWing.castShadow = true;
    shoulder.add(upperWing);

    const elbow = new THREE.Group();
    elbow.position.set(side * 0.06, -0.17, 0.13);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.19, 8, 12), matPlumage);
    forearm.position.set(side * 0.02, -0.06, 0.10);
    forearm.rotation.x = -1.05;
    forearm.castShadow = true;
    elbow.add(forearm);

    // 深灰翼尖飞羽（向后方收拢或张开）
    const tipGroup = new THREE.Group();
    tipGroup.position.set(side * 0.03, -0.11, 0.18);
    for (let i = 0; i < 3; i++) {
      const feather = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.15 - i * 0.02, 8), matWingTip);
      feather.rotation.x = -Math.PI * 0.56 - i * 0.08;
      feather.rotation.z = side * (0.12 + i * 0.08);
      feather.scale.set(1.2, 1, 0.3);
      feather.position.set(side * i * 0.008, -0.01 * i, -0.05);
      tipGroup.add(feather);
    }
    elbow.add(tipGroup);

    return { shoulder, elbow, tipGroup };
  }

  const leftWing = buildWing(-1);
  const rightWing = buildWing(1);

  // 4. 左右双腿与橙色蹼足（2-Bone IK 目标控制）
  function buildLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.095, -0.02, 0.02);
    pelvis.add(hip);

    const thighLen = 0.27;
    const shinLen = 0.28;

    const thighGeo = new THREE.CapsuleGeometry(0.038, thighLen - 0.04, 8, 12);
    thighGeo.translate(0, -thighLen * 0.5, 0);
    const thigh = new THREE.Mesh(thighGeo, matPlumage);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -thighLen, 0);
    hip.add(knee);

    const shinGeo = new THREE.CapsuleGeometry(0.022, shinLen - 0.03, 8, 12);
    shinGeo.translate(0, -shinLen * 0.5, 0);
    const shin = new THREE.Mesh(shinGeo, matLeg);
    shin.castShadow = true;
    knee.add(shin);

    const ankle = new THREE.Group();
    ankle.position.set(0, -shinLen, 0);
    knee.add(ankle);

    // 橙色鸭蹼脚掌（踩在踏板上）
    const footMesh = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.13, 6), matLeg);
    footMesh.rotation.x = -Math.PI * 0.5;
    footMesh.scale.set(1.1, 1.0, 0.24);
    footMesh.position.set(0, -0.008, 0.035);
    footMesh.castShadow = true;
    ankle.add(footMesh);

    return { hip, knee, ankle, thighLen, shinLen };
  }

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  /**
   * 使用解析 2-Bone IK 将腿部关节对齐到脚踏目标点（以 root 局部坐标传入）
   */
  const _hipWorld = new THREE.Vector3();
  const _targetLocal = new THREE.Vector3();

  function solveLegIK(leg, targetPosInRoot) {
    root.updateMatrixWorld(true);
    leg.hip.getWorldPosition(_hipWorld);
    // 转到 pelvis 局部
    _targetLocal.copy(targetPosInRoot);
    root.localToWorld(_targetLocal);
    const toTarget = _targetLocal.sub(_hipWorld);
    pelvis.worldToLocal(toTarget.add(_hipWorld));
    // 实际上只需算出 hip 到 target 在 pelvis 空间下的向量
    const hipPos = leg.hip.position;
    const dx = toTarget.x - hipPos.x;
    const dy = toTarget.y - hipPos.y;
    const dz = toTarget.z - hipPos.z;

    const L1 = leg.thighLen;
    const L2 = leg.shinLen;
    const dist = Math.min(L1 + L2 - 0.015, Math.max(0.08, Math.hypot(dy, dz)));

    // 余弦定理求膝盖前屈角度（在 YZ 平面内，+Z 为前，-Y 为下）
    const baseAngle = Math.atan2(dz, -dy);
    const cosA = THREE.MathUtils.clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
    const angleA = Math.acos(cosA);

    const cosB = THREE.MathUtils.clamp((L1 * L1 + L2 * L2 - dist * dist) / (2 * L1 * L2), -1, 1);
    const angleB = Math.acos(cosB);

    // 膝盖向前弯曲：大腿向前抬（绕 X 轴负向旋转）
    leg.hip.rotation.x = -(baseAngle + angleA);
    leg.hip.rotation.z = Math.atan2(dx, -dy) * 0.45;
    leg.knee.rotation.x = Math.PI - angleB;
    leg.ankle.rotation.x = -(leg.hip.rotation.x + leg.knee.rotation.x);
  }

  return {
    root,
    pelvis,
    torso,
    neckGroup,
    headGroup,
    lowerJawPivot,
    pouch,
    scarfTails,
    leftWing,
    rightWing,
    leftLeg,
    rightLeg,
    solveLegIK,
  };
}
