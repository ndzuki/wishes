import * as THREE from 'three';

/**
 * 构建带纹理感的海滨复古城市巡航自行车（Cruiser / Randonneur 风格）
 * 坐标系约定：
 * - +Z 为自行车前进方向
 * - +Y 为向上
 * - 地面接触点在 Y = 0
 * - 后轮轴心 (0, R, -0.56)，前轮轴心 (0, R, +0.58)，轮半径 R = 0.36
 */
export function buildCruiserBike() {
  const root = new THREE.Group();
  root.name = 'VintageCoastalBicycle';

  const wheelRadius = 0.36;
  const rearAxlePos = new THREE.Vector3(0, wheelRadius, -0.56);
  const frontAxlePos = new THREE.Vector3(0, wheelRadius, 0.58);
  const bbPos = new THREE.Vector3(0, 0.30, -0.06); // 五通（中轴）
  const seatClusterPos = new THREE.Vector3(0, 0.78, -0.24);
  const headTopPos = new THREE.Vector3(0, 0.80, 0.42);
  const headBottomPos = new THREE.Vector3(0, 0.63, 0.48);

  // 材质库
  const matFrame = new THREE.MeshPhysicalMaterial({
    color: 0x266d68, // 深海青绿漆面
    roughness: 0.24,
    metalness: 0.35,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });

  const matChrome = new THREE.MeshStandardMaterial({
    color: 0xe6ecf0,
    roughness: 0.16,
    metalness: 0.94,
  });

  const matBrass = new THREE.MeshStandardMaterial({
    color: 0xd9a441,
    roughness: 0.26,
    metalness: 0.88,
  });

  const matLeather = new THREE.MeshStandardMaterial({
    color: 0x7c3f1d,
    roughness: 0.58,
    metalness: 0.05,
  });

  const matRubber = new THREE.MeshStandardMaterial({
    color: 0x232528,
    roughness: 0.88,
    metalness: 0.04,
  });

  const matCreamWall = new THREE.MeshStandardMaterial({
    color: 0xe9dec8,
    roughness: 0.72,
    metalness: 0.02,
  });

  const matWicker = new THREE.MeshStandardMaterial({
    color: 0xc2955d,
    roughness: 0.86,
    metalness: 0.02,
  });

  // 辅助函数：两点之间生成圆柱管
  function makeTube(p1, p2, r1, r2, mat, radialSegments = 16) {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    const geo = new THREE.CylinderGeometry(r2 ?? r1, r1, len, radialSegments);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(p1).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  // 辅助函数：生成带奶油侧壁的辐条车轮
  function buildWheel(isRear) {
    const wheel = new THREE.Group();

    // 黑色外胎
    const tireGeo = new THREE.TorusGeometry(wheelRadius - 0.028, 0.028, 18, 56);
    tireGeo.rotateY(Math.PI / 2);
    const tire = new THREE.Mesh(tireGeo, matRubber);
    tire.castShadow = true;
    tire.receiveShadow = true;
    wheel.add(tire);

    // 奶油复古胎侧环
    const wallGeo = new THREE.TorusGeometry(wheelRadius - 0.044, 0.014, 12, 56);
    wallGeo.rotateY(Math.PI / 2);
    const wall = new THREE.Mesh(wallGeo, matCreamWall);
    wheel.add(wall);

    // 抛光铝圈
    const rimGeo = new THREE.TorusGeometry(wheelRadius - 0.062, 0.012, 14, 56);
    rimGeo.rotateY(Math.PI / 2);
    const rim = new THREE.Mesh(rimGeo, matChrome);
    rim.castShadow = true;
    wheel.add(rim);

    // 花鼓
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.11, 18).rotateZ(Math.PI / 2),
      matChrome
    );
    hub.castShadow = true;
    wheel.add(hub);

    // 法兰盘
    for (const side of [-0.032, 0.032]) {
      const flange = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.036, 0.008, 20).rotateZ(Math.PI / 2),
        matChrome
      );
      flange.position.x = side;
      wheel.add(flange);
    }

    // 20 根交叉金属辐条
    const spokeCount = 20;
    const spokeGeo = new THREE.CylinderGeometry(0.0018, 0.0018, wheelRadius - 0.065, 6);
    for (let i = 0; i < spokeCount; i++) {
      const angle = (i / spokeCount) * Math.PI * 2;
      const side = i % 2 === 0 ? 1 : -1;
      const spoke = new THREE.Mesh(spokeGeo, matChrome);
      const rMid = (wheelRadius - 0.065) * 0.5;
      const tilt = side * 0.095;
      spoke.position.set(
        side * 0.016,
        Math.cos(angle) * rMid,
        Math.sin(angle) * rMid
      );
      spoke.rotation.x = angle;
      spoke.rotation.z = -tilt;
      wheel.add(spoke);
    }

    // 后飞轮
    if (isRear) {
      const cog = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.016, 18).rotateZ(Math.PI / 2),
        matChrome
      );
      cog.position.x = 0.048;
      wheel.add(cog);
    }

    return wheel;
  }

  // 1. 车架主三角 + 后叉
  const frameGroup = new THREE.Group();
  root.add(frameGroup);

  // 头管
  frameGroup.add(makeTube(headBottomPos, headTopPos, 0.021, 0.021, matFrame));
  // 铜质车头徽章
  const headBadge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.036, 16),
    matBrass
  );
  headBadge.position.copy(headBottomPos).lerp(headTopPos, 0.52);
  headBadge.quaternion.copy(
    new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3().subVectors(headTopPos, headBottomPos).normalize()
    )
  );
  headBadge.position.z += 0.004;
  frameGroup.add(headBadge);

  // 立管（延伸至坐管束上方）
  const seatTubeBottom = bbPos;
  frameGroup.add(makeTube(seatTubeBottom, seatClusterPos, 0.018, 0.018, matFrame));

  // 优雅微弯的复古双上管 / 下管
  const downCurve = new THREE.CatmullRomCurve3([
    headBottomPos.clone().add(new THREE.Vector3(0, 0.02, -0.01)),
    new THREE.Vector3(0, 0.45, 0.22),
    bbPos,
  ]);
  const downTube = new THREE.Mesh(new THREE.TubeGeometry(downCurve, 20, 0.019, 14, false), matFrame);
  downTube.castShadow = true;
  frameGroup.add(downTube);

  const topCurve = new THREE.CatmullRomCurve3([
    headTopPos.clone().add(new THREE.Vector3(0, -0.02, -0.01)),
    new THREE.Vector3(0, 0.77, 0.12),
    seatClusterPos,
  ]);
  const topTube = new THREE.Mesh(new THREE.TubeGeometry(topCurve, 20, 0.016, 14, false), matFrame);
  topTube.castShadow = true;
  frameGroup.add(topTube);

  // 后下叉与后上叉（左右对称）
  for (const side of [-1, 1]) {
    const axleEnd = rearAxlePos.clone().add(new THREE.Vector3(side * 0.056, 0, 0));
    const bbSide = bbPos.clone().add(new THREE.Vector3(side * 0.032, 0, 0));
    const seatSide = seatClusterPos.clone().add(new THREE.Vector3(side * 0.016, -0.03, 0));
    frameGroup.add(makeTube(bbSide, axleEnd, 0.012, 0.009, matFrame, 10));
    frameGroup.add(makeTube(seatSide, axleEnd, 0.010, 0.008, matFrame, 10));
  }

  // 五通壳体
  const bbShell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 0.076, 18).rotateZ(Math.PI / 2),
    matFrame
  );
  bbShell.position.copy(bbPos);
  frameGroup.add(bbShell);

  // 后挡泥板
  const rearFenderGeo = new THREE.TorusGeometry(wheelRadius + 0.024, 0.022, 10, 32, Math.PI * 0.92);
  rearFenderGeo.rotateY(Math.PI / 2);
  const rearFender = new THREE.Mesh(rearFenderGeo, matFrame);
  rearFender.position.copy(rearAxlePos);
  rearFender.rotation.x = Math.PI * 0.56;
  rearFender.scale.set(1.5, 1, 1);
  rearFender.castShadow = true;
  frameGroup.add(rearFender);

  // 后货架（细金属管）
  const rackTopRear = new THREE.Vector3(0, 0.77, -0.66);
  const rackTopFront = new THREE.Vector3(0, 0.77, -0.34);
  for (const side of [-0.068, 0.068]) {
    const p1 = rackTopRear.clone().setX(side);
    const p2 = rackTopFront.clone().setX(side);
    frameGroup.add(makeTube(p1, p2, 0.006, 0.006, matChrome, 8));
    frameGroup.add(
      makeTube(p1, rearAxlePos.clone().add(new THREE.Vector3(side * 0.85, 0.01, 0)), 0.006, 0.006, matChrome, 8)
    );
  }
  frameGroup.add(makeTube(rackTopRear.clone().setX(-0.068), rackTopRear.clone().setX(0.068), 0.006, 0.006, matChrome, 8));
  frameGroup.add(makeTube(rackTopFront.clone().setX(-0.068), rackTopFront.clone().setX(0.068), 0.006, 0.006, matChrome, 8));

  // 复古尾灯
  const tailLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 14, 12),
    new THREE.MeshStandardMaterial({
      color: 0xd93829,
      emissive: 0xb51f14,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    })
  );
  tailLight.position.set(0, 0.75, -0.68);
  frameGroup.add(tailLight);

  // 2. 坐管与宽大弹簧真皮车座
  const saddleTopPos = new THREE.Vector3(0, 0.89, -0.27);
  frameGroup.add(makeTube(seatClusterPos, saddleTopPos, 0.013, 0.013, matChrome));

  const saddleGroup = new THREE.Group();
  saddleGroup.position.copy(saddleTopPos);
  const saddleBase = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), matLeather);
  saddleBase.scale.set(0.95, 0.32, 1.32);
  saddleBase.castShadow = true;
  saddleGroup.add(saddleBase);

  const saddleNose = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 14), matLeather);
  saddleNose.rotation.x = Math.PI / 2;
  saddleNose.scale.set(1, 1, 0.48);
  saddleNose.position.set(0, 0.004, 0.11);
  saddleGroup.add(saddleNose);

  // 车座后侧双铜弹簧
  for (const sx of [-0.045, 0.045]) {
    const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.045, 12), matBrass);
    spring.position.set(sx, -0.028, -0.07);
    saddleGroup.add(spring);
  }
  frameGroup.add(saddleGroup);

  // 3. 前叉 + 车把总成（可微幅转向）
  const steerGroup = new THREE.Group();
  steerGroup.position.copy(headTopPos);
  root.add(steerGroup);

  const localHeadBottom = headBottomPos.clone().sub(headTopPos);
  const localFrontAxle = frontAxlePos.clone().sub(headTopPos);

  // 前叉腿
  for (const side of [-1, 1]) {
    const crownSide = localHeadBottom.clone().add(new THREE.Vector3(side * 0.032, -0.02, 0));
    const axleSide = localFrontAxle.clone().add(new THREE.Vector3(side * 0.054, 0, 0));
    const forkCurve = new THREE.CatmullRomCurve3([
      crownSide,
      crownSide.clone().lerp(axleSide, 0.55).add(new THREE.Vector3(0, 0, -0.01)),
      axleSide,
    ]);
    const forkLeg = new THREE.Mesh(new THREE.TubeGeometry(forkCurve, 14, 0.012, 10, false), matFrame);
    forkLeg.castShadow = true;
    steerGroup.add(forkLeg);
  }

  // 前挡泥板
  const frontFenderGeo = new THREE.TorusGeometry(wheelRadius + 0.024, 0.022, 10, 32, Math.PI * 0.85);
  frontFenderGeo.rotateY(Math.PI / 2);
  const frontFender = new THREE.Mesh(frontFenderGeo, matFrame);
  frontFender.position.copy(localFrontAxle);
  frontFender.rotation.x = Math.PI * 0.62;
  frontFender.scale.set(1.5, 1, 1);
  frontFender.castShadow = true;
  steerGroup.add(frontFender);

  // 前轮
  const frontWheel = buildWheel(false);
  frontWheel.position.copy(localFrontAxle);
  steerGroup.add(frontWheel);

  // 把立与优雅后掠式燕把（North Road 弯把）
  const stemTop = new THREE.Vector3(0, 0.14, -0.02);
  steerGroup.add(makeTube(new THREE.Vector3(0, 0, 0), stemTop, 0.012, 0.012, matChrome));
  const stemForward = new THREE.Vector3(0, 0.15, 0.05);
  steerGroup.add(makeTube(stemTop, stemForward, 0.012, 0.012, matChrome));

  const barCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.27, 0.13, -0.14),
    new THREE.Vector3(-0.20, 0.16, 0.02),
    stemForward,
    new THREE.Vector3(0.20, 0.16, 0.02),
    new THREE.Vector3(0.27, 0.13, -0.14),
  ]);
  const handlebar = new THREE.Mesh(new THREE.TubeGeometry(barCurve, 32, 0.011, 12, false), matChrome);
  handlebar.castShadow = true;
  steerGroup.add(handlebar);

  // 真皮把套
  for (const side of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.015, 0.11, 14), matLeather);
    grip.position.set(side * 0.245, 0.138, -0.09);
    grip.rotation.x = Math.PI * 0.42;
    grip.rotation.z = side * 0.35;
    steerGroup.add(grip);
  }

  // 右把黄铜车铃
  const bellGroup = new THREE.Group();
  bellGroup.position.set(0.16, 0.185, 0.01);
  const bellDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.024, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    matBrass
  );
  bellGroup.add(bellDome);
  const bellStriker = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.008, 0.024), matBrass);
  bellStriker.position.set(0.018, 0.004, -0.014);
  bellGroup.add(bellStriker);
  steerGroup.add(bellGroup);

  // 复古大灯
  const lampGroup = new THREE.Group();
  lampGroup.position.set(0, -0.08, 0.09);
  const lampHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.028, 0.07, 18).rotateX(Math.PI / 2), matChrome);
  lampGroup.add(lampHousing);
  const lampLensMat = new THREE.MeshStandardMaterial({
    color: 0xfff3cf,
    emissive: 0xffd27d,
    emissiveIntensity: 1.4,
    roughness: 0.1,
  });
  const lampLens = new THREE.Mesh(new THREE.CircleGeometry(0.035, 18), lampLensMat);
  lampLens.position.z = 0.036;
  lampGroup.add(lampLens);
  steerGroup.add(lampGroup);

  // 前车篮（藤编质感 + 里面露出的小法棍与海边野花）
  const basketGroup = new THREE.Group();
  basketGroup.position.set(0, 0.01, 0.21);
  const basketBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.17, 0.16), matWicker);
  basketBody.castShadow = true;
  basketGroup.add(basketBody);

  const basketRim = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.024, 0.18), matLeather);
  basketRim.position.y = 0.085;
  basketGroup.add(basketRim);

  // 车篮里的一根法棍与两条小银鱼/野花点缀
  const baguette = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.024, 0.14, 6, 12),
    new THREE.MeshStandardMaterial({ color: 0xd99b4e, roughness: 0.78 })
  );
  baguette.position.set(-0.05, 0.11, 0.0);
  baguette.rotation.set(0.2, 0.1, 0.35);
  basketGroup.add(baguette);

  // 几朵明黄色小海菊花
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffcf4a, roughness: 0.6 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x4c7c46, roughness: 0.7 });
  for (let i = 0; i < 3; i++) {
    const fStem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.11, 6), stemMat);
    fStem.position.set(0.04 + i * 0.022, 0.11, (i - 1) * 0.02);
    fStem.rotation.z = -0.18 + i * 0.08;
    basketGroup.add(fStem);
    const bloom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.018, 0), flowerMat);
    bloom.position.set(0.05 + i * 0.024, 0.16, (i - 1) * 0.022);
    basketGroup.add(bloom);
  }
  steerGroup.add(basketGroup);

  // 4. 后轮
  const rearWheel = buildWheel(true);
  rearWheel.position.copy(rearAxlePos);
  root.add(rearWheel);

  // 5. 牙盘与曲柄踏板组（独立旋转节点，便于同步鹈鹕双脚踩踏）
  const crankGroup = new THREE.Group();
  crankGroup.position.copy(bbPos);
  root.add(crankGroup);

  const chainring = new THREE.Mesh(
    new THREE.CylinderGeometry(0.092, 0.092, 0.008, 28).rotateZ(Math.PI / 2),
    matChrome
  );
  chainring.position.x = 0.044;
  chainring.castShadow = true;
  crankGroup.add(chainring);

  // 曲柄臂与可保持水平的踏板锚点
  const crankLength = 0.145;
  const rightArm = makeTube(
    new THREE.Vector3(0.052, 0, 0),
    new THREE.Vector3(0.052, -crankLength, 0),
    0.009,
    0.008,
    matChrome,
    10
  );
  crankGroup.add(rightArm);

  const leftArm = makeTube(
    new THREE.Vector3(-0.052, 0, 0),
    new THREE.Vector3(-0.052, crankLength, 0),
    0.009,
    0.008,
    matChrome,
    10
  );
  crankGroup.add(leftArm);

  function createPedal(sideX, offsetY) {
    const pivot = new THREE.Group();
    pivot.position.set(sideX, offsetY, 0);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.022, 0.068), matRubber);
    body.position.x = Math.sign(sideX) * 0.042;
    body.castShadow = true;
    pivot.add(body);
    const pin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.09, 8).rotateZ(Math.PI / 2),
      matChrome
    );
    pin.position.x = Math.sign(sideX) * 0.036;
    pivot.add(pin);
    return pivot;
  }

  const rightPedalPivot = createPedal(0.056, -crankLength);
  const leftPedalPivot = createPedal(-0.056, crankLength);
  crankGroup.add(rightPedalPivot);
  crankGroup.add(leftPedalPivot);

  // 链条上下段视觉线
  const chainTop = makeTube(
    new THREE.Vector3(0.046, 0.088, -0.06),
    new THREE.Vector3(0.048, wheelRadius + 0.042, -0.56),
    0.0045,
    0.0045,
    matRubber,
    8
  );
  const chainBottom = makeTube(
    new THREE.Vector3(0.046, -0.088 + 0.30, -0.06),
    new THREE.Vector3(0.048, wheelRadius - 0.042, -0.56),
    0.0045,
    0.0045,
    matRubber,
    8
  );
  root.add(chainTop);
  root.add(chainBottom);

  // 左右把套世界位置参考点（局部于 steerGroup）
  const leftGripAnchor = new THREE.Object3D();
  leftGripAnchor.position.set(-0.24, 0.145, -0.09);
  steerGroup.add(leftGripAnchor);

  const rightGripAnchor = new THREE.Object3D();
  rightGripAnchor.position.set(0.24, 0.145, -0.09);
  steerGroup.add(rightGripAnchor);

  return {
    root,
    wheelRadius,
    frontWheel,
    rearWheel,
    steerGroup,
    crankGroup,
    leftPedalPivot,
    rightPedalPivot,
    bellDome,
    bellStriker,
    lampLensMat,
    leftGripAnchor,
    rightGripAnchor,
    saddleTopPos,
  };
}
