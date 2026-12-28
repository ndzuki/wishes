import * as THREE from 'three';

/**
 * 3D 鹈鹕骑单车角色组装体：
 * - 单车：复古斜梁钢架、前后充气轮胎与金属辐条、链盘曲柄、脚踏、车把、铃铛、车尾反光灯、火箭涡轮尾焰
 * - 鹈鹕：胖润洁白躯干、深炭色羽翼尖、可展翅的双翼、标志性超大橘黄喉囊（含鱼尾探头彩蛋）、飞行员护目镜与红围巾、双蹼脚随曲柄做真实圆周踩踏
 */
export class PelicanRiderRig {
  public readonly root = new THREE.Group();
  private readonly bikePivot = new THREE.Group();
  private readonly frontWheel = new THREE.Group();
  private readonly rearWheel = new THREE.Group();
  private readonly crankPivot = new THREE.Group();
  private readonly leftPedal = new THREE.Group();
  private readonly rightPedal = new THREE.Group();
  private readonly pelicanBody = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly leftWing = new THREE.Group();
  private readonly rightWing = new THREE.Group();
  private readonly scarfTail = new THREE.Group();
  private readonly leftLegPivot = new THREE.Group();
  private readonly rightLegPivot = new THREE.Group();
  private readonly shieldBubble: THREE.Mesh;
  private readonly boostFlame: THREE.Group;

  private wheelAngle = 0;
  private flapPhase = 0;

  constructor() {
    this.root.add(this.bikePivot);

    // 材质定义
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0xe63946,
      roughness: 0.28,
      metalness: 0.62,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.2,
      metalness: 0.85,
    });
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.85,
      metalness: 0.08,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.35,
      metalness: 0.7,
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x5c3a21,
      roughness: 0.72,
    });

    // 构建前轮 (z = -0.82) 与后轮 (z = +0.76)，车头朝 -Z
    const wheelRadius = 0.44;
    this.buildWheel(this.frontWheel, wheelRadius, tireMat, rimMat, chromeMat);
    this.frontWheel.position.set(0, wheelRadius, -0.82);
    this.bikePivot.add(this.frontWheel);

    this.buildWheel(this.rearWheel, wheelRadius, tireMat, rimMat, chromeMat);
    this.rearWheel.position.set(0, wheelRadius, 0.76);
    this.bikePivot.add(this.rearWheel);

    // 车架管件 helper
    const addTube = (
      parent: THREE.Object3D,
      a: [number, number, number],
      b: [number, number, number],
      radius: number,
      mat: THREE.Material,
    ) => {
      const start = new THREE.Vector3(...a);
      const end = new THREE.Vector3(...b);
      const dir = new THREE.Vector3().subVectors(end, start);
      const len = dir.length();
      const geom = new THREE.CylinderGeometry(radius, radius, len, 10);
      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.copy(start).addScaledVector(dir, 0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      mesh.castShadow = true;
      parent.add(mesh);
    };

    const bb: [number, number, number] = [0, 0.45, 0.12]; // 中轴
    const seatCluster: [number, number, number] = [0, 1.06, 0.35];
    const headTop: [number, number, number] = [0, 1.12, -0.56];
    const headBot: [number, number, number] = [0, 0.88, -0.64];
    const rearHubL: [number, number, number] = [-0.11, 0.44, 0.76];
    const rearHubR: [number, number, number] = [0.11, 0.44, 0.76];
    const frontHubL: [number, number, number] = [-0.1, 0.44, -0.82];
    const frontHubR: [number, number, number] = [0.1, 0.44, -0.82];

    // 主三角车架
    addTube(this.bikePivot, bb, seatCluster, 0.036, frameMat);
    addTube(this.bikePivot, bb, headBot, 0.038, frameMat);
    addTube(this.bikePivot, seatCluster, headTop, 0.034, frameMat);
    addTube(this.bikePivot, headBot, headTop, 0.042, frameMat);
    // 后叉
    addTube(this.bikePivot, seatCluster, rearHubL, 0.022, frameMat);
    addTube(this.bikePivot, seatCluster, rearHubR, 0.022, frameMat);
    addTube(this.bikePivot, bb, rearHubL, 0.024, frameMat);
    addTube(this.bikePivot, bb, rearHubR, 0.024, frameMat);
    // 前叉与把立
    addTube(this.bikePivot, headBot, frontHubL, 0.025, chromeMat);
    addTube(this.bikePivot, headBot, frontHubR, 0.025, chromeMat);
    addTube(this.bikePivot, headTop, [0, 1.32, -0.52], 0.026, chromeMat);

    // 弯曲车把 + 把套
    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.92, 10), chromeMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 1.32, -0.52);
    this.bikePivot.add(handlebar);

    for (const side of [-1, 1]) {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.2, 10), leatherMat);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(side * 0.42, 1.32, -0.52);
      this.bikePivot.add(grip);
    }

    // 车头复古前灯
    const lampHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.14, 12), chromeMat);
    lampHousing.rotation.x = Math.PI / 2;
    lampHousing.position.set(0, 1.06, -0.7);
    this.bikePivot.add(lampHousing);
    const lampLens = new THREE.Mesh(
      new THREE.CircleGeometry(0.07, 12),
      new THREE.MeshStandardMaterial({
        color: 0xfef9c3,
        emissive: 0xfde047,
        emissiveIntensity: 1.4,
      }),
    );
    lampLens.rotation.y = Math.PI;
    lampLens.position.set(0, 1.06, -0.775);
    this.bikePivot.add(lampLens);

    // 坐垫与后挡泥板 + 尾灯
    addTube(this.bikePivot, seatCluster, [0, 1.18, 0.39], 0.024, chromeMat);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.34), leatherMat);
    saddle.position.set(0, 1.2, 0.41);
    saddle.castShadow = true;
    this.bikePivot.add(saddle);

    const rearFender = new THREE.Mesh(
      new THREE.TorusGeometry(0.49, 0.032, 8, 18, Math.PI * 0.62),
      frameMat,
    );
    rearFender.rotation.y = Math.PI / 2;
    rearFender.rotation.z = Math.PI * 0.12;
    rearFender.position.set(0, 0.44, 0.76);
    this.bikePivot.add(rearFender);

    const tailLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.07, 0.07),
      new THREE.MeshStandardMaterial({
        color: 0xff2a55,
        emissive: 0xff1e42,
        emissiveIntensity: 1.6,
      }),
    );
    tailLight.position.set(0, 0.9, 1.16);
    this.bikePivot.add(tailLight);

    // 中轴曲柄与脚踏
    this.crankPivot.position.set(...bb);
    this.bikePivot.add(this.crankPivot);
    const chainRing = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 16), chromeMat);
    chainRing.rotation.z = Math.PI / 2;
    chainRing.position.x = 0.08;
    this.crankPivot.add(chainRing);

    const crankArmLen = 0.2;
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.03, crankArmLen, 0.045), chromeMat);
    armL.position.set(-0.12, crankArmLen / 2, 0);
    this.crankPivot.add(armL);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.03, crankArmLen, 0.045), chromeMat);
    armR.position.set(0.12, -crankArmLen / 2, 0);
    this.crankPivot.add(armR);

    this.leftPedal.position.set(-0.2, crankArmLen, 0);
    this.rightPedal.position.set(0.2, -crankArmLen, 0);
    const pedalGeom = new THREE.BoxGeometry(0.14, 0.035, 0.1);
    this.leftPedal.add(new THREE.Mesh(pedalGeom, tireMat));
    this.rightPedal.add(new THREE.Mesh(pedalGeom, tireMat));
    this.crankPivot.add(this.leftPedal, this.rightPedal);

    // 组装骑车鹈鹕主体
    this.pelicanBody.position.set(0, 1.24, 0.34);
    this.bikePivot.add(this.pelicanBody);
    this.buildPelican();

    // 涡轮冲刺尾焰（默认隐藏）
    this.boostFlame = new THREE.Group();
    this.boostFlame.position.set(0, 0.72, 1.25);
    const outerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 1.15, 12),
      new THREE.MeshBasicMaterial({ color: 0xff6b00, transparent: true, opacity: 0.85 }),
    );
    outerFlame.rotation.x = Math.PI / 2;
    outerFlame.position.z = 0.55;
    const innerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.13, 0.85, 10),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.95 }),
    );
    innerFlame.rotation.x = Math.PI / 2;
    innerFlame.position.z = 0.42;
    this.boostFlame.add(outerFlame, innerFlame);
    this.boostFlame.visible = false;
    this.bikePivot.add(this.boostFlame);

    // 护盾球（无敌/冲刺/额外护盾视觉提示）
    this.shieldBubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.42, 22, 16),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.5,
        transparent: true,
        opacity: 0.22,
        roughness: 0.1,
        metalness: 0.1,
        wireframe: false,
      }),
    );
    this.shieldBubble.position.set(0, 1.25, 0.0);
    this.shieldBubble.visible = false;
    this.root.add(this.shieldBubble);
  }

  private buildWheel(
    group: THREE.Group,
    radius: number,
    tireMat: THREE.Material,
    rimMat: THREE.Material,
    chromeMat: THREE.Material,
  ): void {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.068, 12, 26), tireMat);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    group.add(tire);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.055, 0.024, 8, 24), rimMat);
    rim.rotation.y = Math.PI / 2;
    group.add(rim);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.16, 10), chromeMat);
    hub.rotation.z = Math.PI / 2;
    group.add(hub);

    // 6 根辐条，让旋转极度明显
    for (let i = 0; i < 6; i++) {
      const spoke = new THREE.Mesh(
        new THREE.CylinderGeometry(0.01, 0.01, (radius - 0.06) * 2, 6),
        chromeMat,
      );
      spoke.rotation.x = (i * Math.PI) / 6;
      group.add(spoke);
    }
  }

  private buildPelican(): void {
    const featherMat = new THREE.MeshStandardMaterial({
      color: 0xfefce8,
      roughness: 0.55,
      metalness: 0.02,
    });
    const wingTipMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.6,
    });
    const beakTopMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.38,
    });
    const pouchMat = new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      roughness: 0.48,
    });
    const feetMat = new THREE.MeshStandardMaterial({
      color: 0xea580c,
      roughness: 0.5,
    });
    const scarfMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      roughness: 0.65,
    });
    const goggleRimMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.3,
      metalness: 0.65,
    });
    const goggleGlassMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      roughness: 0.12,
      metalness: 0.7,
    });

    // 胖润的躯干（略前倾符合骑车姿势）
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 16), featherMat);
    torso.scale.set(0.92, 1.02, 1.24);
    torso.position.set(0, 0.34, 0.0);
    torso.rotation.x = 0.25;
    torso.castShadow = true;
    this.pelicanBody.add(torso);

    // 俏皮尾羽
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 8), featherMat);
    tail.rotation.x = -Math.PI * 0.38;
    tail.position.set(0, 0.36, 0.54);
    this.pelicanBody.add(tail);

    // 优雅弧形脖颈
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.21, 0.56, 12), featherMat);
    neck.position.set(0, 0.78, -0.26);
    neck.rotation.x = 0.26;
    neck.castShadow = true;
    this.pelicanBody.add(neck);

    // 红围巾领环 + 飘扬尾带
    const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.055, 8, 16), scarfMat);
    scarfRing.rotation.x = Math.PI / 2 + 0.2;
    scarfRing.position.set(0, 0.66, -0.2);
    this.pelicanBody.add(scarfRing);

    this.scarfTail.position.set(0.08, 0.64, -0.05);
    const scarfRibbon1 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.52), scarfMat);
    scarfRibbon1.position.set(0, 0, 0.26);
    const scarfRibbon2 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.035, 0.38), scarfMat);
    scarfRibbon2.position.set(-0.08, -0.04, 0.22);
    scarfRibbon2.rotation.y = -0.22;
    this.scarfTail.add(scarfRibbon1, scarfRibbon2);
    this.pelicanBody.add(this.scarfTail);

    // 头部组（含护目镜、呆毛与标志性巨大喉囊）
    this.headGroup.position.set(0, 1.04, -0.34);
    this.pelicanBody.add(this.headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 14), featherMat);
    head.scale.set(0.95, 0.96, 1.12);
    head.castShadow = true;
    this.headGroup.add(head);

    // 头顶翘起羽毛呆毛
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 6), featherMat);
    tuft.position.set(0, 0.25, 0.05);
    tuft.rotation.x = -0.45;
    this.headGroup.add(tuft);

    // 飞行员护目镜（左右各一 + 头带）
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.025, 8, 18), goggleRimMat);
    strap.rotation.x = Math.PI / 2;
    strap.position.set(0, 0.04, 0.01);
    this.headGroup.add(strap);

    for (const side of [-1, 1]) {
      const frame = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.018, 8, 14), goggleRimMat);
      frame.position.set(side * 0.1, 0.05, -0.2);
      frame.rotation.y = side * 0.28;
      this.headGroup.add(frame);

      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.064, 12), goggleGlassMat);
      lens.position.set(side * 0.1, 0.05, -0.215);
      lens.rotation.y = Math.PI + side * 0.28;
      this.headGroup.add(lens);
    }

    // 上喙（长直带小钩）
    const upperBeak = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.075, 0.62), beakTopMat);
    upperBeak.position.set(0, 0.0, -0.48);
    upperBeak.castShadow = true;
    this.headGroup.add(upperBeak);

    const beakTip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 8), feetMat);
    beakTip.rotation.x = -Math.PI * 0.72;
    beakTip.position.set(0, -0.04, -0.8);
    this.headGroup.add(beakTip);

    // 标志性饱满橘黄大喉囊（侧面探出一截小银鱼尾彩蛋）
    const pouch = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), pouchMat);
    pouch.scale.set(0.74, 0.92, 1.55);
    pouch.position.set(0, -0.14, -0.44);
    pouch.castShadow = true;
    this.headGroup.add(pouch);

    const fishTail = new THREE.Mesh(
      new THREE.ConeGeometry(0.065, 0.16, 4),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.55 }),
    );
    fishTail.position.set(0.15, -0.05, -0.52);
    fishTail.rotation.z = -Math.PI * 0.35;
    fishTail.rotation.x = 0.2;
    this.headGroup.add(fishTail);

    // 左右翼（前伸扶把 + 跳跃时可张开拍翅）
    for (const side of [-1, 1]) {
      const wingGroup = side < 0 ? this.leftWing : this.rightWing;
      wingGroup.position.set(side * 0.36, 0.44, -0.08);
      const upperWing = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.68), featherMat);
      upperWing.position.set(side * 0.05, -0.1, -0.34);
      upperWing.rotation.x = 0.25;
      upperWing.rotation.y = -side * 0.14;
      upperWing.castShadow = true;

      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.3), wingTipMat);
      tip.position.set(side * 0.08, -0.16, -0.68);
      tip.rotation.x = 0.12;
      wingGroup.add(upperWing, tip);
      this.pelicanBody.add(wingGroup);
    }

    // 双腿与橘色蹼脚（在 update 中追踪左右脚踏位置）
    for (const side of [-1, 1]) {
      const legPivot = side < 0 ? this.leftLegPivot : this.rightLegPivot;
      legPivot.position.set(side * 0.2, 0.02, 0.02);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.03, 0.66, 8), feetMat);
      shin.position.set(0, -0.33, 0);
      const webbedFoot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.045, 0.22), feetMat);
      webbedFoot.position.set(0, -0.66, -0.05);
      legPivot.add(shin, webbedFoot);
      this.pelicanBody.add(legPivot);
    }
  }

  /**
   * 每帧更新骑行姿势、轮组转动、踩踏、侧倾、跳起展翅、下蹲低趴与特效显示
   */
  public update(params: {
    dt: number;
    speed: number;
    laneTilt: number;
    isAirborne: boolean;
    vy: number;
    isDucking: boolean;
    isBoosting: boolean;
    hasShieldGlow: boolean;
    invincibleFlash: boolean;
    elapsed: number;
  }): void {
    const {
      dt,
      speed,
      laneTilt,
      isAirborne,
      vy,
      isDucking,
      isBoosting,
      hasShieldGlow,
      invincibleFlash,
      elapsed,
    } = params;

    // 车轮与曲柄旋转
    const wheelOmega = (speed / 0.44) * dt;
    this.wheelAngle -= wheelOmega;
    this.frontWheel.rotation.x = this.wheelAngle;
    this.rearWheel.rotation.x = this.wheelAngle;
    this.crankPivot.rotation.x = this.wheelAngle * 0.72;
    this.leftPedal.rotation.x = -this.crankPivot.rotation.x;
    this.rightPedal.rotation.x = -this.crankPivot.rotation.x;

    // 腿部随曲柄做上下踩踏摆动
    const crankA = this.crankPivot.rotation.x;
    this.leftLegPivot.rotation.x = -0.32 + Math.sin(crankA) * 0.36;
    this.rightLegPivot.rotation.x = -0.32 - Math.sin(crankA) * 0.36;
    this.leftLegPivot.position.y = 0.02 + Math.cos(crankA) * 0.14;
    this.rightLegPivot.position.y = 0.02 - Math.cos(crankA) * 0.14;

    // 变道压弯侧倾 + 跃起仰头
    const targetRoll = THREE.MathUtils.clamp(-laneTilt * 0.32, -0.42, 0.42);
    const targetPitch = isAirborne ? THREE.MathUtils.clamp(vy * 0.026, -0.22, 0.35) : isDucking ? -0.12 : 0;
    this.bikePivot.rotation.z = THREE.MathUtils.lerp(this.bikePivot.rotation.z, targetRoll, Math.min(1, dt * 14));
    this.bikePivot.rotation.x = THREE.MathUtils.lerp(this.bikePivot.rotation.x, targetPitch, Math.min(1, dt * 12));

    // 下蹲滑行时整体俯身压低，方便钻过空中横梁与龙门
    const targetScaleY = isDucking ? 0.56 : 1.0;
    this.bikePivot.scale.y = THREE.MathUtils.lerp(this.bikePivot.scale.y, targetScaleY, Math.min(1, dt * 18));

    // 鹈鹕躯干呼吸与踩踏微晃
    const bob = isAirborne ? 0 : Math.abs(Math.sin(crankA)) * 0.045;
    this.pelicanBody.position.y = 1.24 + bob;
    this.pelicanBody.rotation.x = isDucking ? 0.55 : isBoosting ? 0.25 : 0.04;
    this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, -laneTilt * 0.24, Math.min(1, dt * 10));

    // 空中展翅拍打，地面稳扶车把
    this.flapPhase += dt * (isAirborne ? 18 : 6);
    const targetWingZ = isAirborne ? 0.85 + Math.sin(this.flapPhase) * 0.38 : 0.08;
    this.leftWing.rotation.z = THREE.MathUtils.lerp(this.leftWing.rotation.z, -targetWingZ, Math.min(1, dt * 14));
    this.rightWing.rotation.z = THREE.MathUtils.lerp(this.rightWing.rotation.z, targetWingZ, Math.min(1, dt * 14));

    // 红围巾随风高速飘动
    this.scarfTail.rotation.x = 0.14 + Math.sin(elapsed * 18) * 0.16;
    this.scarfTail.rotation.y = Math.cos(elapsed * 13) * 0.22 - laneTilt * 0.35;

    // 冲刺火焰动画
    this.boostFlame.visible = isBoosting;
    if (isBoosting) {
      const pulse = 0.88 + Math.sin(elapsed * 45) * 0.22;
      this.boostFlame.scale.set(pulse, pulse, 1.0 + Math.cos(elapsed * 38) * 0.3);
    }

    // 护盾球体显示（仅在无敌期 / 涡轮冲刺 / 刚刚获得护盾时展示，平时保持角色轮廓清晰锐利）
    this.shieldBubble.visible = hasShieldGlow || isBoosting || invincibleFlash;
    if (this.shieldBubble.visible) {
      this.shieldBubble.rotation.y += dt * 1.6;
      const mat = this.shieldBubble.material as THREE.MeshStandardMaterial;
      if (invincibleFlash) {
        mat.color.setHex(0xfb7185);
        mat.emissive.setHex(0xe11d48);
        mat.opacity = 0.14 + Math.abs(Math.sin(elapsed * 22)) * 0.2;
      } else if (isBoosting) {
        mat.color.setHex(0xf59e0b);
        mat.emissive.setHex(0xf97316);
        mat.opacity = 0.2 + Math.sin(elapsed * 12) * 0.06;
      } else {
        mat.color.setHex(0x38bdf8);
        mat.emissive.setHex(0x0284c7);
        mat.opacity = 0.16 + Math.sin(elapsed * 7) * 0.05;
      }
    }

    // 永远保持骑手可见，避免无敌期闪隐导致画面中丢失主角
    this.bikePivot.visible = true;
  }
}
