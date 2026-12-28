import * as THREE from 'three';
import { WeaponKind } from './types';

export interface PelicanRigOptions {
  featherColor: number;
  jacketColor: number;
  beakColor: number;
  bikeColor: number;
  trimColor?: number;
  isCop?: boolean;
  isPlayer?: boolean;
}

export interface PelicanBikeRig {
  root: THREE.Group;
  leanGroup: THREE.Group;
  frontWheel: THREE.Object3D;
  rearWheel: THREE.Object3D;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  throatPouch: THREE.Mesh;
  leftWingPivot: THREE.Group;
  rightWingPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftWeaponMount: THREE.Group;
  rightWeaponMount: THREE.Group;
  exhaustFlames: THREE.Mesh[];
  sirenLights?: { red: THREE.Mesh; blue: THREE.Mesh };
  setWeaponVisual: (kind: WeaponKind, activeSide: -1 | 1) => void;
  updateAnimation: (
    dt: number,
    speed: number,
    leanAngle: number,
    nitroRatio: number,
    nitroActive: boolean,
    swingSide: -1 | 0 | 1,
    swingProgress: number,
    kickSide: -1 | 0 | 1,
    kickProgress: number,
    crashSpin: number
  ) => void;
}

export function createPelicanBikeRig(opts: PelicanRigOptions): PelicanBikeRig {
  const root = new THREE.Group();
  const leanGroup = new THREE.Group();
  root.add(leanGroup);

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd8e0e8,
    metalness: 0.85,
    roughness: 0.2,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x181a1f,
    roughness: 0.85,
  });
  const paintMat = new THREE.MeshStandardMaterial({
    color: opts.bikeColor,
    metalness: 0.45,
    roughness: 0.32,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: opts.trimColor ?? 0xf0c25b,
    metalness: 0.6,
    roughness: 0.28,
  });

  // --- 1. 美式重机车轮与车架（车头朝 -Z） ---
  const makeWheel = (radius: number, tube: number) => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 10, 18), tireMat);
    tire.rotation.y = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.55, radius * 0.55, tube * 1.3, 10), chromeMat);
    hub.rotation.z = Math.PI / 2;
    const spokeA = new THREE.Mesh(new THREE.BoxGeometry(tube * 1.4, radius * 1.7, 0.07), trimMat);
    const spokeB = spokeA.clone();
    spokeB.rotation.x = Math.PI / 2;
    wg.add(tire, hub, spokeA, spokeB);
    return wg;
  };

  const rearWheel = makeWheel(0.44, 0.16);
  rearWheel.position.set(0, 0.44, 0.92);

  const frontWheel = makeWheel(0.46, 0.13);
  frontWheel.position.set(0, 0.46, -1.08);

  leanGroup.add(rearWheel, frontWheel);

  // 引擎缸体 V-Twin + 水滴油箱 + 鞍座
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.46, 0.72), chromeMat);
  engineBlock.position.set(0, 0.62, 0.08);

  const fuelTank = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.62, 6, 12), paintMat);
  fuelTank.rotation.x = Math.PI / 2 - 0.26;
  fuelTank.position.set(0, 1.03, -0.22);

  const seatMat = new THREE.MeshStandardMaterial({ color: 0x261d19, roughness: 0.75 });
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.18, 0.68), seatMat);
  saddle.position.set(0, 0.88, 0.42);

  // 长前叉 + 高猿猴车把
  const forkL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.35, 8), chromeMat);
  forkL.position.set(-0.16, 0.94, -0.78);
  forkL.rotation.x = 0.48;
  const forkR = forkL.clone();
  forkR.position.x = 0.16;

  const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.98, 8), chromeMat);
  handleBar.rotation.z = Math.PI / 2;
  handleBar.position.set(0, 1.42, -0.46);

  const headlight = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.12, 0.18, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff3b8 })
  );
  headlight.rotation.x = Math.PI / 2;
  headlight.position.set(0, 1.18, -0.82);

  // 双边镀铬排气管 + 氮气尾焰
  const exhaustFlames: THREE.Mesh[] = [];
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x29eaff,
    transparent: true,
    opacity: 0.88,
  });

  for (const s of [-1, 1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.42, 8), chromeMat);
    pipe.rotation.x = Math.PI / 2 + 0.12;
    pipe.position.set(s * 0.3, 0.52, 0.62);
    leanGroup.add(pipe);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.78, 7), flameMat);
    flame.rotation.x = Math.PI / 2;
    flame.position.set(s * 0.3, 0.58, 1.58);
    flame.visible = false;
    leanGroup.add(flame);
    exhaustFlames.push(flame);
  }

  leanGroup.add(engineBlock, fuelTank, saddle, forkL, forkR, handleBar, headlight);

  // 巡警红蓝爆闪警灯
  let sirenLights: PelicanBikeRig['sirenLights'];
  if (opts.isCop) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 6), chromeMat);
    pole.position.set(0, 1.25, 1.05);
    const redMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e });
    const blueMat = new THREE.MeshBasicMaterial({ color: 0x1e6dff });
    const red = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), redMat);
    red.position.set(-0.2, 1.52, 1.05);
    const blue = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), blueMat);
    blue.position.set(0.2, 1.52, 1.05);
    leanGroup.add(pole, red, blue);
    sirenLights = { red, blue };
  }

  // --- 2. 暴走鹈鹕骑手模型 ---
  const featherMat = new THREE.MeshStandardMaterial({ color: opts.featherColor, roughness: 0.72 });
  const jacketMat = new THREE.MeshStandardMaterial({
    color: opts.jacketColor,
    roughness: 0.55,
    metalness: 0.15,
  });
  const beakMat = new THREE.MeshStandardMaterial({ color: opts.beakColor, roughness: 0.42 });
  const pouchMat = new THREE.MeshStandardMaterial({
    color: 0xff7b47,
    roughness: 0.6,
  });

  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 1.02, 0.36);
  leanGroup.add(torsoPivot);

  // 肥硕鸟躯 + 铆钉皮背心
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.37, 12, 10), featherMat);
  belly.scale.set(0.95, 1.18, 0.98);
  belly.position.set(0, 0.36, 0);

  const leatherVest = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.39, 0.58, 12), jacketMat);
  leatherVest.position.set(0, 0.4, 0.01);

  // 背心金属铆钉肩章
  for (const s of [-1, 1]) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 6), chromeMat);
    spike.position.set(s * 0.34, 0.7, -0.04);
    spike.rotation.z = -s * 0.35;
    torsoPivot.add(spike);
  }

  // 翘尾羽
  const tailFeathers = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.46, 6), featherMat);
  tailFeathers.rotation.x = Math.PI / 2 + 0.45;
  tailFeathers.position.set(0, 0.18, 0.38);

  torsoPivot.add(belly, leatherVest, tailFeathers);

  // 修长S形脖颈 + 鹈鹕头 + 标志性巨型长喙与弹性大喉囊
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.44, 9), featherMat);
  neck.position.set(0, 0.82, -0.1);
  neck.rotation.x = 0.25;
  torsoPivot.add(neck);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.06, -0.18);
  torsoPivot.add(headPivot);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), featherMat);
  headPivot.add(skull);

  // 暴走头盔或朋克头巾 + 墨镜
  const helmetMat = new THREE.MeshStandardMaterial({
    color: opts.isCop ? 0x111722 : opts.isPlayer ? 0xd9381e : opts.jacketColor,
    metalness: 0.5,
    roughness: 0.35,
  });
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.225, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
    helmetMat
  );
  helmet.position.y = 0.02;
  headPivot.add(helmet);

  // 酷炫机车风镜 / 墨镜
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.1, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x111317, metalness: 0.9, roughness: 0.12 })
  );
  visor.position.set(0, 0.04, -0.15);
  headPivot.add(visor);

  // 巨型上喙（朝前 -Z 伸出）
  const upperBeak = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.09, 0.72), beakMat);
  upperBeak.position.set(0, -0.02, -0.48);
  const beakHook = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 6), new THREE.MeshStandardMaterial({ color: 0xe33b1e }));
  beakHook.rotation.x = Math.PI;
  beakHook.position.set(0, -0.09, -0.81);

  // 弹性大喉囊（随氮气储量鼓胀！）
  const throatPouch = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), pouchMat);
  throatPouch.scale.set(0.75, 0.72, 1.45);
  throatPouch.position.set(0, -0.16, -0.44);

  headPivot.add(upperBeak, beakHook, throatPouch);

  // --- 3. 双翼（握把 + 左右挥舞近战武器） ---
  const makeWing = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.34, 0.62, -0.05);

    const upperWing = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.38, 5, 8), featherMat);
    upperWing.rotation.x = Math.PI / 2 - 0.3;
    upperWing.position.set(side * 0.06, -0.04, -0.22);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 8), jacketMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(side * 0.06, -0.02, -0.12);

    const weaponMount = new THREE.Group();
    weaponMount.position.set(side * 0.1, -0.05, -0.44);

    pivot.add(upperWing, cuff, weaponMount);
    torsoPivot.add(pivot);
    return { pivot, weaponMount };
  };

  const leftW = makeWing(-1);
  const rightW = makeWing(1);

  // --- 4. 橘色大蹼脚（平时踩脚踏，侧踹时猛踢出去！） ---
  const makeWebbedLeg = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.25, 0.08, 0.05);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.38, 7), beakMat);
    shin.position.set(0, -0.18, -0.08);
    shin.rotation.x = -0.3;

    const webbedFoot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.3), beakMat);
    webbedFoot.position.set(side * 0.03, -0.36, -0.2);

    pivot.add(shin, webbedFoot);
    torsoPivot.add(pivot);
    return pivot;
  };

  const leftLegPivot = makeWebbedLeg(-1);
  const rightLegPivot = makeWebbedLeg(1);

  // --- 5. 近战武器 3D 模型生成 ---
  const buildWeaponMesh = (kind: WeaponKind): THREE.Object3D | null => {
    if (kind === 'wing') return null;
    const g = new THREE.Group();

    if (kind === 'marlin') {
      // 冰冻大旗鱼：握着鱼尾，尖长鱼吻朝外砸人
      const fishMat = new THREE.MeshStandardMaterial({ color: 0x3ea8f2, metalness: 0.25, roughness: 0.35 });
      const bellyWhite = new THREE.MeshStandardMaterial({ color: 0xdff2ff, roughness: 0.4 });
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.95, 8), fishMat);
      body.position.y = 0.48;
      const spear = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.55, 6), bellyWhite);
      spear.position.y = 1.15;
      const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.04), fishMat);
      tailFin.position.y = 0.02;
      g.add(body, spear, tailFin);
    } else if (kind === 'wrench') {
      // 红色重型管钳
      const redSteel = new THREE.MeshStandardMaterial({ color: 0xd93826, metalness: 0.6, roughness: 0.35 });
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.92, 8), redSteel);
      handle.position.y = 0.46;
      const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.12), chromeMat);
      jaw.position.set(0.05, 0.95, 0);
      g.add(handle, jaw);
    } else if (kind === 'chain') {
      // 船锚铁链
      for (let i = 0; i < 6; i++) {
        const link = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.026, 6, 10), chromeMat);
        link.position.y = 0.14 + i * 0.14;
        link.rotation.y = (i % 2) * (Math.PI / 2);
        g.add(link);
      }
      const hookBall = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), chromeMat);
      hookBall.position.y = 1.05;
      g.add(hookBall);
    } else if (kind === 'baton') {
      // 巡警高压电击警棍
      const blackRod = new THREE.MeshStandardMaterial({ color: 0x1a1e26, roughness: 0.4 });
      const glowTip = new THREE.MeshBasicMaterial({ color: 0x35e8ff });
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.88, 8), blackRod);
      shaft.position.y = 0.44;
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.06), blackRod);
      guard.position.set(0.08, 0.22, 0);
      const sparkHead = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), glowTip);
      sparkHead.position.y = 0.92;
      g.add(shaft, guard, sparkHead);
    }

    return g;
  };

  let currentWeapon: WeaponKind = 'wing';
  let mountedSide: -1 | 1 = 1;

  const setWeaponVisual = (kind: WeaponKind, activeSide: -1 | 1) => {
    if (kind === currentWeapon && activeSide === mountedSide) return;
    currentWeapon = kind;
    mountedSide = activeSide;
    leftW.weaponMount.clear();
    rightW.weaponMount.clear();
    const mesh = buildWeaponMesh(kind);
    if (mesh) {
      const target = activeSide === -1 ? leftW.weaponMount : rightW.weaponMount;
      mesh.rotation.z = -activeSide * 0.35;
      target.add(mesh);
    }
  };

  let wheelAngle = 0;
  let clock = 0;

  const updateAnimation: PelicanBikeRig['updateAnimation'] = (
    dt,
    speed,
    leanAngle,
    nitroRatio,
    nitroActive,
    swingSide,
    swingProgress,
    kickSide,
    kickProgress,
    crashSpin
  ) => {
    clock += dt;
    wheelAngle -= (speed * dt) / 0.45;
    frontWheel.rotation.x = wheelAngle;
    rearWheel.rotation.x = wheelAngle;

    // 压弯车身倾斜 + 摔车旋转翻滚
    leanGroup.rotation.z = leanAngle;
    if (crashSpin > 0) {
      leanGroup.rotation.y = crashSpin * Math.PI * 3.5;
      leanGroup.rotation.x = Math.sin(crashSpin * Math.PI) * 0.7;
    } else {
      leanGroup.rotation.y = 0;
      leanGroup.rotation.x = 0;
    }

    // 引擎震动与高速俯冲姿态
    const rumble = Math.sin(clock * (22 + speed * 0.5)) * 0.012;
    torsoPivot.position.y = 1.02 + rumble;
    torsoPivot.rotation.x = -0.18 - Math.min(0.24, speed * 0.0024);

    // 鹈鹕大喉囊随氮气储量鼓起 + 呼吸颤动
    const pouchInflate = 0.65 + nitroRatio * 0.95 + Math.sin(clock * 9) * 0.05;
    throatPouch.scale.set(0.75 * pouchInflate, 0.75 * pouchInflate, 1.42);
    headPivot.rotation.z = -leanAngle * 0.45;

    // 氮气蓝色尾焰
    for (const fl of exhaustFlames) {
      fl.visible = nitroActive;
      if (nitroActive) {
        fl.scale.set(1, 0.8 + Math.random() * 0.65, 1);
      }
    }

    // 巡警警灯交替爆闪
    if (sirenLights) {
      const blink = Math.floor(clock * 8) % 2 === 0;
      sirenLights.red.scale.setScalar(blink ? 1.3 : 0.75);
      sirenLights.blue.scale.setScalar(blink ? 0.75 : 1.3);
    }

    // 默认握把动作 vs 左右挥舞兵器重击动画
    const animateWing = (pivot: THREE.Group, side: -1 | 1) => {
      if (swingSide === side && swingProgress > 0) {
        // 先高举蓄力 (0~0.35)，再横向猛劈出去 (0.35~1.0)
        if (swingProgress < 0.35) {
          const t = swingProgress / 0.35;
          pivot.rotation.set(0.9 * t, -side * 0.4 * t, -side * 1.35 * t);
        } else {
          const t = (swingProgress - 0.35) / 0.65;
          const arc = Math.sin(t * Math.PI);
          pivot.rotation.set(0.2 - 0.6 * arc, side * 1.15 * arc, -side * 1.55 * arc);
        }
      } else {
        // 正常俯身扶握车把 + 风中羽翼微颤
        pivot.rotation.set(0.22, -side * 0.14, -side * (0.1 + Math.sin(clock * 14) * 0.03));
      }
    };

    animateWing(leftW.pivot, -1);
    animateWing(rightW.pivot, 1);

    // 橘色大蹼脚侧踹动画（暴力摩托精髓！）
    const animateLeg = (pivot: THREE.Group, side: -1 | 1) => {
      if (kickSide === side && kickProgress > 0) {
        const thrust = Math.sin(kickProgress * Math.PI);
        pivot.rotation.z = side * 1.48 * thrust;
        pivot.rotation.x = -0.35 * thrust;
      } else {
        pivot.rotation.set(0, 0, 0);
      }
    };

    animateLeg(leftLegPivot, -1);
    animateLeg(rightLegPivot, 1);
  };

  return {
    root,
    leanGroup,
    frontWheel,
    rearWheel,
    torsoPivot,
    headPivot,
    throatPouch,
    leftWingPivot: leftW.pivot,
    rightWingPivot: rightW.pivot,
    leftLegPivot,
    rightLegPivot,
    leftWeaponMount: leftW.weaponMount,
    rightWeaponMount: rightW.weaponMount,
    exhaustFlames,
    sirenLights,
    setWeaponVisual,
    updateAnimation,
  };
}

/**
 * 生成公路民用车辆（运鱼皮卡 / 厢式冷藏货车）与路面可吞食飞鱼补给
 */
export function createTrafficVehicle(isTruck: boolean, paintColor: number, oncoming: boolean): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: paintColor, roughness: 0.45, metalness: 0.25 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1d2b3a, roughness: 0.15, metalness: 0.8 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x17191e, roughness: 0.9 });

  if (isTruck) {
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.35, 2.35, 5.2), new THREE.MeshStandardMaterial({ color: 0xdce2e8, roughness: 0.6 }));
    cargo.position.set(0, 1.62, 0.7);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.75, 1.85), bodyMat);
    cab.position.set(0, 1.32, -2.65);
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.72, 0.15), glassMat);
    wind.position.set(0, 1.65, -3.55);
    g.add(cargo, cab, wind);
  } else {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.78, 4.1), bodyMat);
    chassis.position.set(0, 0.76, 0);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.72, 1.95), bodyMat);
    cabin.position.set(0, 1.44, -0.15);
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.54, 2.02), glassMat);
    wind.position.set(0, 1.44, -0.15);
    g.add(chassis, cabin, wind);
  }

  for (const sx of [-0.95, 0.95]) {
    for (const sz of [-1.45, 1.55]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.32, 10), wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(sx, 0.42, sz);
      g.add(w);
    }
  }

  // 头灯 / 尾灯
  const frontLightMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
  const rearLightMat = new THREE.MeshBasicMaterial({ color: 0xff2a1f });
  const zFront = isTruck ? -3.6 : -2.06;
  const zRear = isTruck ? 3.31 : 2.06;

  for (const sx of [-0.68, 0.68]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), frontLightMat);
    hl.position.set(sx, 0.78, zFront);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), rearLightMat);
    tl.position.set(sx, 0.78, zRear);
    g.add(hl, tl);
  }

  // 逆向来车旋转 180 度面向玩家
  if (oncoming) {
    g.rotation.y = Math.PI;
  }

  return g;
}

export function createFishPickupMesh(): THREE.Group {
  const g = new THREE.Group();
  const silverBlue = new THREE.MeshStandardMaterial({
    color: 0x2ce6ff,
    emissive: 0x0b5269,
    metalness: 0.6,
    roughness: 0.2,
  });
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.05, 8), silverBlue);
  body.rotation.z = Math.PI / 2;
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.36, 4), silverBlue);
  tail.rotation.z = -Math.PI / 2;
  tail.position.x = 0.56;

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.72, 0.05, 6, 18),
    new THREE.MeshBasicMaterial({ color: 0xffd23f })
  );
  g.add(body, tail, ring);
  return g;
}
