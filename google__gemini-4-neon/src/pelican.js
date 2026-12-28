import * as THREE from 'three';

/**
 * 构建 3D 骑车鹈鹕赛车模型（马里奥赛车卡通风格）
 * 返回 mesh 根组及可动画化的子部件引用
 */
export function createPelicanBike(config = {}) {
  const {
    frameColor = 0xef4444,
    helmetColor = 0xef4444,
    accentColor = 0xfacc15,
    featherColor = 0xffffff,
  } = config;

  const root = new THREE.Group();
  // 车身倾侧容器（用于转弯/漂移压弯、跳跃抬头、受击打转）
  const tiltGroup = new THREE.Group();
  root.add(tiltGroup);

  const frameMat = new THREE.MeshStandardMaterial({
    color: frameColor,
    roughness: 0.3,
    metalness: 0.35,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.35,
    metalness: 0.2,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.75,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.2,
    metalness: 0.85,
  });

  // ==================== 1. 改装卡通竞速自行车 ====================
  function makeWheel(radius, width) {
    const wGroup = new THREE.Group();
    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, width, 18),
      darkMat
    );
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    wGroup.add(tire);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width + 0.04, 14),
      accentMat
    );
    rim.rotation.z = Math.PI / 2;
    wGroup.add(rim);

    // 辐条（用于清晰看出车轮高速转动）
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.06, radius * 1.1, 0.07),
      chromeMat
    );
    wGroup.add(spoke);
    return wGroup;
  }

  // 前轮与转向叉
  const frontSteerGroup = new THREE.Group();
  frontSteerGroup.position.set(0, 0.52, 1.12);
  tiltGroup.add(frontSteerGroup);

  const frontWheel = makeWheel(0.52, 0.28);
  frontSteerGroup.add(frontWheel);

  // 前叉
  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 10), chromeMat);
  fork.position.set(0, 0.48, -0.1);
  fork.rotation.x = -0.25;
  frontSteerGroup.add(fork);

  // 车把
  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.15, 10), chromeMat);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 0.92, -0.2);
  frontSteerGroup.add(handlebar);

  // 车把防滑握把
  [-0.52, 0.52].forEach((x) => {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.24, 10), frameMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(x, 0.92, -0.2);
    frontSteerGroup.add(grip);
  });

  // 车头灯
  const headlight = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.6 })
  );
  headlight.position.set(0, 0.85, 0.02);
  frontSteerGroup.add(headlight);

  // 后双宽胎（卡通卡丁车+自行车混搭，视觉更稳更萌）
  const rearWheelL = makeWheel(0.56, 0.34);
  rearWheelL.position.set(-0.52, 0.56, -0.95);
  tiltGroup.add(rearWheelL);

  const rearWheelR = makeWheel(0.56, 0.34);
  rearWheelR.position.set(0.52, 0.56, -0.95);
  tiltGroup.add(rearWheelR);

  // 后轴
  const rearAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.15, 10), chromeMat);
  rearAxle.rotation.z = Math.PI / 2;
  rearAxle.position.set(0, 0.56, -0.95);
  tiltGroup.add(rearAxle);

  // 自行车主车架
  const mainTube = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.9, 12), frameMat);
  mainTube.rotation.x = Math.PI / 2 - 0.12;
  mainTube.position.set(0, 0.84, 0.05);
  mainTube.castShadow = true;
  tiltGroup.add(mainTube);

  const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 1.35, 10), frameMat);
  downTube.rotation.x = Math.PI / 2 + 0.4;
  downTube.position.set(0, 0.68, 0.42);
  tiltGroup.add(downTube);

  // 脚踏曲柄组（骑行动画）
  const pedalGroup = new THREE.Group();
  pedalGroup.position.set(0, 0.52, 0.05);
  tiltGroup.add(pedalGroup);

  const crankShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.85, 10), chromeMat);
  crankShaft.rotation.z = Math.PI / 2;
  pedalGroup.add(crankShaft);

  const pedalL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.18), accentMat);
  pedalL.position.set(-0.46, 0.22, 0);
  pedalGroup.add(pedalL);

  const pedalR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.18), accentMat);
  pedalR.position.set(0.46, -0.22, 0);
  pedalGroup.add(pedalR);

  // 车尾双排气管 + 喷射火焰
  const flames = [];
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 });
  [-0.3, 0.3].forEach((x) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.65, 10), chromeMat);
    pipe.rotation.x = Math.PI / 2 + 0.25;
    pipe.position.set(x, 0.92, -1.25);
    tiltGroup.add(pipe);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.9, 10), flameMat);
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(x, 0.98, -1.78);
    flame.visible = false;
    tiltGroup.add(flame);
    flames.push(flame);
  });

  // 漂移火花球（左右后轮外侧）
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.95 });
  const sparks = [];
  [-0.72, 0.72].forEach((x) => {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), sparkMat);
    s.position.set(x, 0.25, -1.15);
    s.visible = false;
    tiltGroup.add(s);
    sparks.push(s);
  });

  // ==================== 2. 骑车胖鹈鹕角色 ====================
  const pelican = new THREE.Group();
  pelican.position.set(0, 1.18, -0.18);
  tiltGroup.add(pelican);

  const featherMat = new THREE.MeshStandardMaterial({
    color: featherColor,
    roughness: 0.55,
  });
  const beakMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.35,
  });
  const pouchMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.4,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: helmetColor,
    roughness: 0.25,
    metalness: 0.15,
  });

  // 圆滚滚的身体
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.56, 18, 16), featherMat);
  body.scale.set(0.95, 1.08, 1.15);
  body.castShadow = true;
  pelican.add(body);

  // 竞速围巾/领巾
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.08, 10, 18), accentMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.set(0, 0.46, 0.16);
  pelican.add(scarf);

  // 头部
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.84, 0.28);
  pelican.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 16), featherMat);
  head.castShadow = true;
  headGroup.add(head);

  // 鹈鹕大长嘴（上喙）
  const upperBeak = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.92), beakMat);
  upperBeak.position.set(0, 0.02, 0.62);
  upperBeak.castShadow = true;
  headGroup.add(upperBeak);

  // 标志性大喉囊（加速时鼓起来！）
  const pouch = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), pouchMat);
  pouch.scale.set(0.68, 0.82, 1.75);
  pouch.position.set(0, -0.12, 0.56);
  headGroup.add(pouch);

  // 竞速头盔
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.39, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    helmetMat
  );
  helmet.position.set(0, 0.05, -0.02);
  headGroup.add(helmet);

  // 护目镜
  const goggleMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.15,
    metalness: 0.6,
  });
  [-0.14, 0.14].forEach((x) => {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 14), goggleMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(x, 0.12, 0.34);
    headGroup.add(lens);
  });

  // 左右翅膀（握住车把，加速时微张拍打）
  const wingL = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), featherMat);
  wingL.scale.set(0.45, 0.85, 1.9);
  wingL.position.set(-0.5, 0.18, 0.42);
  wingL.rotation.y = 0.25;
  pelican.add(wingL);

  const wingR = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), featherMat);
  wingR.scale.set(0.45, 0.85, 1.9);
  wingR.position.set(0.5, 0.18, 0.42);
  wingR.rotation.y = -0.25;
  pelican.add(wingR);

  // 尾羽
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 8), featherMat);
  tail.rotation.x = -Math.PI / 2 + 0.35;
  tail.position.set(0, 0.18, -0.68);
  pelican.add(tail);

  return {
    root,
    tiltGroup,
    frontSteerGroup,
    frontWheel,
    rearWheelL,
    rearWheelR,
    pedalGroup,
    headGroup,
    pouch,
    wingL,
    wingR,
    flames,
    flameMat,
    sparks,
    sparkMat,
    bodyMat: featherMat,
    baseFeatherColor: featherColor,
  };
}
