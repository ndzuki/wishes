import * as THREE from 'three';

export function createPelicanRider(isPlayer = false, colorVariant = 0) {
  const group = new THREE.Group();

  // 1. 摩托车车架 (Motorcycle Body)
  const bikeBodyMat = new THREE.MeshStandardMaterial({
    color: isPlayer ? 0xd63031 : (colorVariant === 1 ? 0x0984e3 : 0x6c5ce7),
    roughness: 0.3,
    metalness: 0.7
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x636e72,
    roughness: 0.2,
    metalness: 0.8
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x1e272e,
    roughness: 0.9,
    metalness: 0.1
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xdfe6e9,
    roughness: 0.3,
    metalness: 0.9
  });
  const exhaustMat = new THREE.MeshStandardMaterial({
    color: 0xb2bec3,
    metalness: 0.85,
    roughness: 0.15
  });

  // 车架主体
  const chassisGeo = new THREE.BoxGeometry(0.5, 0.45, 1.6);
  const chassis = new THREE.Mesh(chassisGeo, bikeBodyMat);
  chassis.position.y = 0.55;
  group.add(chassis);

  // 油箱
  const tankGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.9, 12);
  tankGeo.rotateX(Math.PI / 2);
  const tank = new THREE.Mesh(tankGeo, bikeBodyMat);
  tank.position.set(0, 0.8, -0.1);
  group.add(tank);

  // 前后车轮组
  function makeWheel() {
    const wGroup = new THREE.Group();
    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.26, 20),
      tireMat
    );
    tire.rotation.z = Math.PI / 2;
    wGroup.add(tire);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.25, 0.28, 12),
      rimMat
    );
    rim.rotation.z = Math.PI / 2;
    wGroup.add(rim);
    return wGroup;
  }

  const frontWheel = makeWheel();
  frontWheel.position.set(0, 0.42, 1.05);
  group.add(frontWheel);

  const rearWheel = makeWheel();
  rearWheel.position.set(0, 0.42, -0.95);
  group.add(rearWheel);

  // 前叉与车把
  const forkGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.9, 8);
  const leftFork = new THREE.Mesh(forkGeo, metalMat);
  leftFork.position.set(-0.16, 0.72, 0.85);
  leftFork.rotation.x = -0.3;
  group.add(leftFork);

  const rightFork = leftFork.clone();
  rightFork.position.x = 0.16;
  group.add(rightFork);

  // 车把手
  const handleBarGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.0, 8);
  handleBarGeo.rotateZ(Math.PI / 2);
  const handleBar = new THREE.Mesh(handleBarGeo, metalMat);
  handleBar.position.set(0, 1.05, 0.72);
  group.add(handleBar);

  // 排气管
  const exhaustGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.9, 8);
  exhaustGeo.rotateX(Math.PI / 2);
  const exhaustL = new THREE.Mesh(exhaustGeo, exhaustMat);
  exhaustL.position.set(-0.28, 0.38, -0.7);
  group.add(exhaustL);

  const exhaustR = exhaustL.clone();
  exhaustR.position.x = 0.28;
  group.add(exhaustR);

  // 车头大灯
  const lightGeo = new THREE.SphereGeometry(0.12, 12, 12);
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfffa65 });
  const headlight = new THREE.Mesh(lightGeo, lightMat);
  headlight.position.set(0, 0.92, 1.12);
  group.add(headlight);

  // 2. 暴走族机车鸟 (Pelican Character)
  const pelicanGroup = new THREE.Group();
  pelicanGroup.position.set(0, 0.75, 0);

  // 材质
  const featherWhite = new THREE.MeshStandardMaterial({
    color: 0xf5f6fa,
    roughness: 0.7
  });
  const pouchYellow = new THREE.MeshStandardMaterial({
    color: 0xf39c12, // 标志性喉囊与大嘴橙黄
    roughness: 0.5
  });
  const leatherVest = new THREE.MeshStandardMaterial({
    color: 0x2d3436, // 机车皮马甲
    roughness: 0.6
  });
  const redBandana = new THREE.MeshStandardMaterial({
    color: 0xe84118 // 暴走族头巾
  });
  const shadesMat = new THREE.MeshBasicMaterial({ color: 0x111111 }); // 墨镜

  // 身体 (鹈鹕圆滚滚的身躯)
  const bodyGeo = new THREE.SphereGeometry(0.42, 14, 14);
  bodyGeo.scale(0.85, 1.1, 1.0);
  const body = new THREE.Mesh(bodyGeo, featherWhite);
  body.position.set(0, 0.35, -0.05);
  pelicanGroup.add(body);

  // 暴走族小皮背心
  const vestGeo = new THREE.CylinderGeometry(0.43, 0.44, 0.42, 14, 1, true);
  const vest = new THREE.Mesh(vestGeo, leatherVest);
  vest.position.set(0, 0.36, -0.05);
  pelicanGroup.add(vest);

  // 脖子与头部
  const neckGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.45, 10);
  const neck = new THREE.Mesh(neckGeo, featherWhite);
  neck.position.set(0, 0.72, 0.18);
  neck.rotation.x = 0.35;
  pelicanGroup.add(neck);

  const headGeo = new THREE.SphereGeometry(0.28, 12, 12);
  const head = new THREE.Mesh(headGeo, featherWhite);
  head.position.set(0, 0.98, 0.3);
  pelicanGroup.add(head);

  // 鹈鹕大嘴和喉囊 (巨大的下颌和大嘴是精髓)
  // 上喙
  const upperBeakGeo = new THREE.ConeGeometry(0.16, 0.7, 8);
  upperBeakGeo.rotateX(Math.PI / 2);
  upperBeakGeo.scale(0.9, 0.35, 1.0);
  const upperBeak = new THREE.Mesh(upperBeakGeo, pouchYellow);
  upperBeak.position.set(0, 1.0, 0.72);
  pelicanGroup.add(upperBeak);

  // 硕大的喉囊 (Pouch)
  const pouchGeo = new THREE.SphereGeometry(0.26, 12, 12);
  pouchGeo.scale(0.8, 1.1, 1.4);
  const pouch = new THREE.Mesh(pouchGeo, pouchYellow);
  pouch.position.set(0, 0.82, 0.62);
  pelicanGroup.add(pouch);

  // 墨镜 (Cool Pelican Aviator Sunglasses)
  const glassesBar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.06), shadesMat);
  glassesBar.position.set(0, 1.05, 0.48);
  pelicanGroup.add(glassesBar);

  const glassL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 8), shadesMat);
  glassL.rotation.x = Math.PI / 2;
  glassL.position.set(-0.13, 1.03, 0.51);
  pelicanGroup.add(glassL);
  const glassR = glassL.clone();
  glassR.position.x = 0.13;
  pelicanGroup.add(glassR);

  // 暴走族红色头巾 (Bandana)
  const bandanaGeo = new THREE.TorusGeometry(0.24, 0.05, 8, 16);
  bandanaGeo.rotateX(Math.PI / 2);
  const bandana = new THREE.Mesh(bandanaGeo, redBandana);
  bandana.position.set(0, 1.12, 0.28);
  pelicanGroup.add(bandana);

  // 飘扬的头巾绑带
  const knotGeo = new THREE.ConeGeometry(0.06, 0.35, 6);
  knotGeo.rotateZ(0.6);
  const knotL = new THREE.Mesh(knotGeo, redBandana);
  knotL.position.set(-0.25, 1.08, 0.08);
  pelicanGroup.add(knotL);

  // 手臂/翅膀结构：握把手
  const armMat = featherWhite;
  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.65, 8), armMat);
  armL.position.set(-0.35, 0.62, 0.35);
  armL.rotation.set(-0.6, 0.3, -0.4);
  pelicanGroup.add(armL);

  // 右臂 (攻击时挥舞的武器手臂)
  const armRGroup = new THREE.Group();
  armRGroup.position.set(0.35, 0.68, 0.15);

  const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.65, 8), armMat);
  armR.position.set(0, -0.15, 0.2);
  armR.rotation.set(-0.6, -0.3, 0.4);
  armRGroup.add(armR);

  // 挥击武器：一条大咸鱼 (Big Salted Fish Club)
  const fishWeapon = new THREE.Group();
  const fishBodyMat = new THREE.MeshStandardMaterial({
    color: 0x48dbfb,
    roughness: 0.3,
    metalness: 0.3
  });
  const fishFinMat = new THREE.MeshStandardMaterial({ color: 0x0abde3 });

  const fishBody = new THREE.Mesh(
    new THREE.ConeGeometry(0.12, 0.75, 8),
    fishBodyMat
  );
  fishBody.rotation.x = Math.PI / 2;
  fishWeapon.add(fishBody);

  const fishTail = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.04, 0.2),
    fishFinMat
  );
  fishTail.position.set(0, 0, -0.4);
  fishWeapon.add(fishTail);

  fishWeapon.position.set(0.15, -0.35, 0.45);
  fishWeapon.rotation.set(0.4, 0, -0.2);
  armRGroup.add(fishWeapon);

  pelicanGroup.add(armRGroup);
  group.add(pelicanGroup);

  return {
    group,
    frontWheel,
    rearWheel,
    armRGroup,
    fishWeapon,
    knotL,
    pelicanGroup,
    leanAngle: 0,
    animateWheels(speed) {
      frontWheel.rotation.x += speed * 0.2;
      rearWheel.rotation.x += speed * 0.2;
    },
    setLean(angle) {
      this.leanAngle = THREE.MathUtils.lerp(this.leanAngle, angle, 0.15);
      group.rotation.z = -this.leanAngle;
    },
    playAttackAnim(progress) {
      // progress 从 0 到 1
      if (progress <= 0 || progress >= 1) {
        armRGroup.rotation.set(0, 0, 0);
      } else {
        // 挥击弧线
        const swing = Math.sin(progress * Math.PI);
        armRGroup.rotation.x = -swing * 1.5;
        armRGroup.rotation.y = swing * 1.8;
      }
    }
  };
}
