// 原创赛博鹈鹕：程序化建模 + 骨骼式动画（无外部模型/贴图）。
// 坐标约定：root 原点=座垫接触点（骑姿）或脚底（站姿，由调用方处理），模型朝向 -Z。
// 身高（坐姿头顶）约 1.35m，喙长 0.72m，喉囊明显下垂 —— 保证鹈鹕的辨识度。
import * as THREE from 'three';
import { C } from '../config.js';

// 材质工厂：每次新建，避免多实例共享导致的状态问题
const MAT = {
  feather: () => new THREE.MeshStandardMaterial({
    color: 0xf4f7ff, roughness: 0.66, metalness: 0.04, envMapIntensity: 0.35,
    emissive: 0x36405c, emissiveIntensity: 0.3,
  }),
  featherShade: () => new THREE.MeshStandardMaterial({
    color: 0xc3cee6, roughness: 0.7, metalness: 0.04, envMapIntensity: 0.3,
    emissive: 0x232e4a, emissiveIntensity: 0.28,
  }),
  featherDark: () => new THREE.MeshStandardMaterial({
    color: 0x5f6b86, roughness: 0.72, metalness: 0.05,
    emissive: 0x121a2e, emissiveIntensity: 0.2,
  }),
  beak: () => new THREE.MeshStandardMaterial({
    color: 0xffab35, roughness: 0.32, metalness: 0.3,
    emissive: 0x4a1f00, emissiveIntensity: 0.55,
  }),
  pouch: () => new THREE.MeshStandardMaterial({
    color: 0xff8f42, roughness: 0.4, metalness: 0.22,
    emissive: 0x521a06, emissiveIntensity: 0.7,
  }),
  cyber: () => new THREE.MeshStandardMaterial({ color: 0x191c27, roughness: 0.3, metalness: 0.9 }),
  jacket: () => new THREE.MeshStandardMaterial({
    color: 0x3a1350, roughness: 0.42, metalness: 0.55,
    emissive: 0x20082e, emissiveIntensity: 0.5,
  }),
  jacketTrim: () => new THREE.MeshStandardMaterial({
    color: 0x120a1c, roughness: 0.4, metalness: 0.7,
    emissive: 0x2a0a3a, emissiveIntensity: 0.45,
  }),
  neonCyan: () => new THREE.MeshBasicMaterial({ color: C.cyan, toneMapped: false }),
  neonMagenta: () => new THREE.MeshBasicMaterial({ color: C.magenta, toneMapped: false }),
  neonAmber: () => new THREE.MeshBasicMaterial({ color: C.amber, toneMapped: false }),
  visor: () => new THREE.MeshStandardMaterial({
    color: 0x0a1c2a, roughness: 0.06, metalness: 0.96,
    emissive: 0x0e6a8c, emissiveIntensity: 1.1, side: THREE.DoubleSide,
  }),
  eyeWhite: () => new THREE.MeshStandardMaterial({ color: 0x0c1018, roughness: 0.15, metalness: 0.3 }),
  eyeGlow: () => new THREE.MeshBasicMaterial({ color: 0x9ff4ff, toneMapped: false }),
  strap: () => new THREE.MeshStandardMaterial({ color: 0x14121c, roughness: 0.6, metalness: 0.5 }),
  pack: () => new THREE.MeshStandardMaterial({
    color: 0x172434, roughness: 0.48, metalness: 0.6,
    emissive: 0x08131e, emissiveIntensity: 0.6,
  }),
};

function addMesh(parent, geo, mat, pos, rot, scale) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  if (scale) m.scale.set(scale[0], scale[1], scale[2]);
  m.castShadow = true;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

export class Pelican {
  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'pelican';

    // 全身枢轴：便于整体前倾/侧倾
    this.body = new THREE.Group();
    this.body.position.y = 0.0;
    this.root.add(this.body);

    this._buildTorso();
    this._buildHead();
    this._buildWings();
    this._buildLegs();
    this._buildGear();

    this.t = 0;
    this.pedalPhase = 0;
    this.walkPhase = 0;
    this.blinkTimer = 2 + Math.random() * 3;
    this.blink = 0;
    this.speedNorm = 0;
    this.mode = 'ride';
    this.celebrate = 0;
    this._rideBaseY = 0.06;
    this._footBaseY = 0;
  }

  // ---------------------------------------------------------------- 躯干
  _buildTorso() {
    const g = this.body;

    // 躯干：鹈鹕身体是圆润的水滴形，前胸饱满、尾部收窄
    const torsoGeo = new THREE.SphereGeometry(1, 24, 18);
    torsoGeo.scale(0.3, 0.36, 0.44);
    this.torso = addMesh(g, torsoGeo, MAT.feather(), [0, 0.34, 0.06], [-0.24, 0, 0]);

    // 胸部白色更亮（鹈鹕胸羽）
    const chestGeo = new THREE.SphereGeometry(1, 20, 14);
    chestGeo.scale(0.24, 0.26, 0.2);
    addMesh(g, chestGeo, MAT.feather(), [0, 0.29, -0.19], [-0.1, 0, 0]);

    // 背部深色羽
    const backGeo = new THREE.SphereGeometry(1, 18, 12);
    backGeo.scale(0.26, 0.27, 0.3);
    addMesh(g, backGeo, MAT.featherShade(), [0, 0.42, 0.24], [0.18, 0, 0]);

    // 尾羽（短，向后翘）
    const tailGeo = new THREE.ConeGeometry(0.17, 0.42, 7);
    tailGeo.rotateX(-Math.PI * 0.5);
    tailGeo.scale(1.5, 1, 0.5);
    addMesh(g, tailGeo, MAT.featherShade(), [0, 0.3, 0.44], [0.34, 0, 0]);

    // 赛博夹克背心：包裹背部两侧的深色装甲
    const vestGeo = new THREE.SphereGeometry(1, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62);
    vestGeo.scale(0.32, 0.34, 0.42);
    const vest = addMesh(g, vestGeo, MAT.jacket(), [0, 0.35, 0.1], [0.06, 0, 0]);
    vest.material.side = THREE.DoubleSide;
    // 夹克霓虹拉链（前胸竖线）
    const zip = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.36, 0.02), MAT.neonCyan());
    zip.position.set(0, 0.32, -0.235);
    zip.rotation.x = -0.24;
    g.add(zip);
    // 夹克下摆霓虹条
    for (const s of [-1, 1]) {
      const hem = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.016, 0.3), MAT.neonMagenta());
      hem.position.set(s * 0.19, 0.2, 0.14);
      hem.rotation.y = s * 0.35;
      g.add(hem);
    }

    // 颈部：S 形曲线管道，从胸口向上前方延伸
    this.neckGroup = new THREE.Group();
    this.neckGroup.position.set(0, 0.6, -0.16);
    g.add(this.neckGroup);
    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.06, 0.06),
      new THREE.Vector3(0, 0.1, -0.02),
      new THREE.Vector3(0, 0.24, -0.1),
      new THREE.Vector3(0, 0.36, -0.1),
    ]);
    const neckGeo = new THREE.TubeGeometry(neckCurve, 18, 0.115, 12, false);
    addMesh(this.neckGroup, neckGeo, MAT.feather(), [0, 0, 0]);
    // 颈部鳞片感：三道细环
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.TorusGeometry(0.105 - i * 0.006, 0.008, 5, 16);
      ring.rotateX(Math.PI / 2);
      const m = new THREE.Mesh(ring, MAT.featherShade());
      m.position.set(0, 0.03 + i * 0.09, -0.03 - i * 0.015);
      m.rotation.x = -0.2;
      this.neckGroup.add(m);
    }
    // 霓虹项圈
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.022, 8, 22), MAT.neonCyan());
    collar.rotation.x = Math.PI / 2 - 0.2;
    collar.position.set(0, 0.04, 0.0);
    this.neckGroup.add(collar);
    // 项圈吊牌（赛博鹈鹕身份铭牌）
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.05, 0.012), MAT.neonAmber());
    plate.position.set(0, -0.02, -0.13);
    this.neckGroup.add(plate);
    this.charm = plate;
  }

  // ---------------------------------------------------------------- 头部
  _buildHead() {
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.4, -0.1);
    this.neckGroup.add(this.headGroup);

    // 头颅：鹈鹕头偏大且圆润
    const skullGeo = new THREE.SphereGeometry(0.185, 24, 18);
    skullGeo.scale(1.0, 0.94, 1.16);
    addMesh(this.headGroup, skullGeo, MAT.feather(), [0, 0.06, 0]);

    // 头顶羽冠：向后翘起的三根长羽（鹈鹕特征）
    for (let i = 0; i < 3; i++) {
      const cGeo = new THREE.ConeGeometry(0.032, 0.24 - i * 0.03, 6);
      cGeo.rotateX(1.25);
      const c = new THREE.Mesh(cGeo, MAT.featherShade());
      c.position.set((i - 1) * 0.035, 0.2, 0.11 + i * 0.015);
      c.rotation.z = (i - 1) * 0.22;
      c.rotation.x = -0.2;
      this.headGroup.add(c);
    }

    // ---------- 上喙：长、扁、末端下钩
    const upper = new THREE.Group();
    upper.position.set(0, 0.03, -0.14);
    this.headGroup.add(upper);
    this.upperBeak = upper;

    // 喙主体：用锥形圆柱压扁，前窄后宽
    const ubGeo = new THREE.CylinderGeometry(0.062, 0.088, 0.6, 10, 1, false);
    ubGeo.rotateX(Math.PI / 2);
    ubGeo.scale(1.35, 1, 0.5);
    addMesh(upper, ubGeo, MAT.beak(), [0, 0, -0.3]);
    // 喙脊（上表面高光线）
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.012, 0.5), MAT.neonCyan());
    ridge.position.set(0, 0.034, -0.32);
    upper.add(ridge);
    // 喙尖下钩
    const hookGeo = new THREE.ConeGeometry(0.042, 0.11, 8);
    hookGeo.rotateX(Math.PI * 0.92);
    hookGeo.scale(1.4, 1, 0.8);
    addMesh(upper, hookGeo, MAT.beak(), [0, -0.014, -0.605], [0.3, 0, 0]);
    // 鼻孔/传感灯
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), MAT.neonCyan());
    nostril.position.set(0, 0.032, -0.13);
    upper.add(nostril);
    // 喙上的赛博感应槽（两条道）
    for (const s of [-1, 1]) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.006, 0.36), MAT.neonMagenta());
      slot.position.set(s * 0.055, 0.028, -0.36);
      upper.add(slot);
    }

    // ---------- 下喙 + 喉囊（鹈鹕最标志性的器官）
    this.pouchGroup = new THREE.Group();
    this.pouchGroup.position.set(0, -0.002, -0.14);
    this.headGroup.add(this.pouchGroup);
    // 下喙骨
    const lbGeo = new THREE.CylinderGeometry(0.04, 0.06, 0.55, 8, 1, false);
    lbGeo.rotateX(Math.PI / 2);
    lbGeo.scale(1.35, 1, 0.42);
    addMesh(this.pouchGroup, lbGeo, MAT.beak(), [0, -0.03, -0.28]);
    // 喉囊：大而明显的下垂袋状（球体拉伸 + 前端收窄）
    const pouchGeo = new THREE.SphereGeometry(0.155, 22, 16);
    pouchGeo.scale(0.82, 0.72, 2.2);
    this.pouch = addMesh(this.pouchGroup, pouchGeo, MAT.pouch(), [0, -0.115, -0.33], [0.06, 0, 0]);
    this.pouchBaseScale = this.pouch.scale.clone();
    // 喉囊上的霓虹纹路（两条弧线）
    for (const s of [-1, 1]) {
      const vein = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.3), MAT.neonAmber());
      vein.position.set(s * 0.065, -0.14, -0.3);
      vein.rotation.x = 0.05;
      this.pouchGroup.add(vein);
    }

    // ---------- 眼睛：白色眼球 + 深色虹膜 + 高光点（鹈鹕的眼睛靠近喙基、略微外凸）
    this.eyes = [];
    for (const s of [-1, 1]) {
      const eye = new THREE.Group();
      eye.position.set(s * 0.105, 0.072, -0.105);
      eye.rotation.y = s * -0.62;
      this.headGroup.add(eye);
      // 眼球（白色，略凸出头部表面）
      const white = new THREE.SphereGeometry(0.052, 18, 14);
      addMesh(eye, white, new THREE.MeshStandardMaterial({
        color: 0xfbfdff, roughness: 0.18, metalness: 0.0,
        emissive: 0x6a7a92, emissiveIntensity: 0.5,
      }));
      // 虹膜：深蓝黑色圆盘，略微凸出
      const iris = new THREE.Mesh(
        new THREE.SphereGeometry(0.03, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        new THREE.MeshStandardMaterial({ color: 0x060a14, roughness: 0.12, metalness: 0.35, emissive: 0x05222e, emissiveIntensity: 0.7 })
      );
      iris.position.set(0, 0.004, -0.034);
      iris.rotation.x = Math.PI / 2;
      eye.add(iris);
      // 高光点（保证在夜里有“眼神”）
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), MAT.eyeGlow());
      pupil.position.set(0.012, 0.008, -0.042);
      eye.add(pupil);
      // 眼睑（眨眼时从上往下压）
      const lidGeo = new THREE.SphereGeometry(0.055, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2);
      const lid = new THREE.Mesh(lidGeo, MAT.feather());
      lid.position.set(0, 0.002, 0);
      lid.rotation.x = Math.PI / 2;
      lid.scale.set(1.0, 1.0, 1.0);
      eye.add(lid);
      // 眼周深色描边（让眼睛在浅色羽毛上有对比）
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.05, 0.007, 5, 20),
        new THREE.MeshStandardMaterial({ color: 0x2a3348, roughness: 0.5, metalness: 0.2 })
      );
      rim.position.set(0, 0, -0.038);
      eye.add(rim);
      this.eyes.push({ lid, pupil, iris, rim });
    }

    // ---------- 赛博护目镜：平时掀起在额头上
    this.goggles = new THREE.Group();
    this.goggles.position.set(0, 0.155, -0.075);
    this.goggles.rotation.x = -0.85;
    this.headGroup.add(this.goggles);
    const visorGeo = new THREE.CylinderGeometry(0.115, 0.115, 0.1, 18, 1, true, -1.0, 2.0);
    visorGeo.rotateZ(Math.PI / 2);
    visorGeo.rotateY(Math.PI / 2);
    const visor = new THREE.Mesh(visorGeo, MAT.visor());
    visor.position.set(0, 0.012, 0);
    this.goggles.add(visor);
    this.gogglesVisor = visor;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.011, 6, 22, Math.PI * 1.15), MAT.neonCyan());
    rim.rotation.z = Math.PI * 0.42;
    rim.rotation.y = Math.PI / 2;
    rim.position.set(0, 0.012, 0);
    this.goggles.add(rim);
    // 护目镜侧翼
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.09), MAT.cyber());
      wing.position.set(s * 0.108, 0.01, 0.02);
      this.goggles.add(wing);
    }

    // ---------- 耳机
    for (const s of [-1, 1]) {
      const cupGeo = new THREE.CylinderGeometry(0.062, 0.068, 0.045, 14);
      cupGeo.rotateZ(Math.PI / 2);
      addMesh(this.headGroup, cupGeo, MAT.cyber(), [s * 0.172, 0.045, 0.135]);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.009, 6, 18), MAT.neonMagenta());
      ring.rotation.y = Math.PI / 2;
      ring.position.set(s * 0.195, 0.045, 0.135);
      this.headGroup.add(ring);
    }
    // 头梁
    const band = new THREE.TorusGeometry(0.19, 0.016, 6, 18, Math.PI);
    const bandMesh = new THREE.Mesh(band, MAT.cyber());
    bandMesh.rotation.y = Math.PI / 2;
    bandMesh.position.set(0, 0.06, 0.135);
    this.headGroup.add(bandMesh);

    // ---------- 天线
    const antGeo = new THREE.CylinderGeometry(0.006, 0.01, 0.3, 5);
    const ant = new THREE.Mesh(antGeo, MAT.cyber());
    ant.position.set(0.09, 0.28, 0.09);
    ant.rotation.z = 0.26;
    this.headGroup.add(ant);
    this.antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 5), MAT.neonMagenta());
    this.antennaTip.position.set(0.128, 0.42, 0.09);
    this.headGroup.add(this.antennaTip);
  }

  // ---------------------------------------------------------------- 翅膀
  _buildWings() {
    this.wings = {};
    for (const s of [-1, 1]) {
      // 肩膀枢轴
      const shoulder = new THREE.Group();
      shoulder.position.set(s * 0.27, 0.48, -0.06);
      this.body.add(shoulder);

      // 肩甲
      const padGeo = new THREE.SphereGeometry(0.115, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
      padGeo.scale(1.15, 0.85, 1.25);
      addMesh(shoulder, padGeo, MAT.jacket(), [0, 0.03, -0.01]);
      const padTrim = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.01, 5, 18, Math.PI), MAT.neonMagenta());
      padTrim.rotation.y = Math.PI / 2;
      padTrim.rotation.z = Math.PI * 0.5;
      padTrim.position.set(0, 0.03, -0.01);
      shoulder.add(padTrim);

      // 上臂（翅膀前段，覆羽）
      const upperGeo = new THREE.CapsuleGeometry(0.068, 0.26, 6, 10);
      upperGeo.rotateX(Math.PI / 2);
      addMesh(shoulder, upperGeo, MAT.feather(), [0, -0.01, -0.16]);
      // 夹克袖口
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.07, 10), MAT.jacketTrim());
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, -0.01, -0.28);
      shoulder.add(cuff);

      // 前臂
      const fore = new THREE.Group();
      fore.position.set(0, -0.01, -0.32);
      shoulder.add(fore);
      const foreGeo = new THREE.CapsuleGeometry(0.055, 0.24, 6, 10);
      foreGeo.rotateX(Math.PI / 2);
      addMesh(fore, foreGeo, MAT.feather(), [0, 0, -0.14]);

      // 掌部 + 三根初级飞羽（手指）
      const hand = new THREE.Group();
      hand.position.set(0, 0, -0.28);
      fore.add(hand);
      const fingers = [];
      for (let i = 0; i < 3; i++) {
        const fGeo = new THREE.CapsuleGeometry(0.021, 0.12 - i * 0.018, 4, 6);
        fGeo.rotateX(Math.PI / 2);
        const f = addMesh(hand, fGeo, MAT.featherShade(),
          [(i - 1) * 0.042, -0.004, -0.035 - i * 0.008],
          [(i - 1) * 0.06, (i - 1) * -0.16, 0]);
        fingers.push(f);
      }

      // 收拢的飞羽：贴在翅膀后侧（骑行时向后飘）
      const feathers = [];
      for (let i = 0; i < 4; i++) {
        const fGeo = new THREE.ConeGeometry(0.03, 0.3 - i * 0.02, 5);
        fGeo.rotateX(Math.PI * 0.52);
        const f = new THREE.Mesh(fGeo, MAT.featherShade());
        f.position.set(s * (0.045 + i * 0.012), -0.03 - i * 0.008, 0.02 + i * 0.07);
        f.rotation.z = s * 0.14;
        f.rotation.x = 0.1;
        shoulder.add(f);
        feathers.push(f);
      }

      this.wings[s] = { shoulder, fore, hand, fingers, feathers };
    }
  }

  // ---------------------------------------------------------------- 腿
  _buildLegs() {
    this.legs = {};
    for (const s of [-1, 1]) {
      // 髋
      const hip = new THREE.Group();
      hip.position.set(s * 0.135, 0.14, 0.06);
      this.body.add(hip);
      // 大腿（羽毛覆盖）
      const thighGeo = new THREE.CapsuleGeometry(0.082, 0.2, 6, 10);
      thighGeo.rotateX(Math.PI / 2);
      addMesh(hip, thighGeo, MAT.feather(), [0, 0, -0.1]);
      // 膝
      const knee = new THREE.Group();
      knee.position.set(0, 0, -0.2);
      hip.add(knee);
      // 小腿（赛博义肢）
      const shinGeo = new THREE.CapsuleGeometry(0.042, 0.22, 6, 8);
      shinGeo.rotateX(Math.PI / 2);
      addMesh(knee, shinGeo, MAT.cyber(), [0, 0, -0.12]);
      const shinNeon = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.2), MAT.neonCyan());
      shinNeon.position.set(0, 0.042, -0.12);
      knee.add(shinNeon);
      // 膝关节环
      const joint = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), MAT.cyber());
      knee.add(joint);
      // 踝 + 蹼足
      const ankle = new THREE.Group();
      ankle.position.set(0, 0, -0.24);
      knee.add(ankle);
      const footGeo = new THREE.ConeGeometry(0.13, 0.26, 3);
      footGeo.rotateX(-Math.PI / 2);
      footGeo.scale(1, 0.24, 1);
      addMesh(ankle, footGeo, MAT.beak(), [0, -0.005, -0.1]);
      // 蹼分叉线
      for (let i = 0; i < 2; i++) {
        const web = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.18), MAT.pouch());
        web.position.set((i - 0.5) * 0.07, 0.024, -0.12);
        web.rotation.y = (i - 0.5) * 0.14;
        ankle.add(web);
      }
      this.legs[s] = { hip, knee, ankle };
    }
  }

  // ---------------------------------------------------------------- 装备
  _buildGear() {
    // 背包：赛博外卖/快递箱（鹈鹕的招牌）
    const packGroup = new THREE.Group();
    packGroup.position.set(0, 0.46, 0.42);
    packGroup.rotation.x = 0.14;
    this.body.add(packGroup);
    const boxGeo = new THREE.BoxGeometry(0.36, 0.34, 0.22);
    addMesh(packGroup, boxGeo, MAT.pack());
    // 霓虹描边
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(boxGeo),
      new THREE.LineBasicMaterial({ color: C.cyan, transparent: true, opacity: 0.95 })
    );
    packGroup.add(edges);
    // 品牌灯
    const logo = new THREE.Mesh(new THREE.CircleGeometry(0.062, 14), MAT.neonMagenta());
    logo.position.set(0, 0.02, 0.113);
    packGroup.add(logo);
    // 背带
    for (const s of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.3, 0.03), MAT.strap());
      strap.position.set(s * 0.17, 0.02, -0.16);
      strap.rotation.x = -0.26;
      strap.rotation.z = s * 0.1;
      this.body.add(strap);
    }

    // 手持道具（送餐箱/鱼），默认隐藏
    const prop = new THREE.Group();
    const pBox = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.2), new THREE.MeshStandardMaterial({
      color: 0xffb45a, roughness: 0.55, metalness: 0.2, emissive: 0x6a2c00, emissiveIntensity: 0.7,
    }));
    prop.add(pBox);
    const pGlow = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.012, 0.21), MAT.neonAmber());
    pGlow.position.y = 0.058;
    prop.add(pGlow);
    prop.position.set(0, 0.3, -0.5);
    prop.visible = false;
    this.body.add(prop);
    this.carryProp = prop;
  }

  // ---------------------------------------------------------------- 对外接口
  setMode(mode) { this.mode = mode; }
  setCarrying(on) { this.carryProp.visible = !!on; }
  celebrate() { this.celebrate = 1.2; }

  update(dt, state = {}) {
    this.t += dt;
    const speedNorm = state.speedNorm || 0;
    this.speedNorm = speedNorm;

    if (this.mode === 'ride') this._animateRide(dt, state);
    else this._animateWalk(dt, state);

    // 眨眼
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) { this.blink = 1; this.blinkTimer = 2.4 + Math.random() * 4; }
    if (this.blink > 0) {
      this.blink = Math.max(0, this.blink - dt * 5.5);
      const k = Math.sin(this.blink * Math.PI);
      this.eyes.forEach((e) => {
        e.lid.visible = true;
        e.lid.scale.y = 0.55 + k * 1.9;
        e.lid.scale.x = 1 + k * 0.05;
      });
    } else {
      this.eyes.forEach((e) => { e.lid.visible = false; });
    }

    // 喉囊呼吸（鹈鹕招牌动作：喉囊一鼓一鼓）
    const breathe = 1 + Math.sin(this.t * 2.1) * 0.05 + speedNorm * 0.16;
    this.pouch.scale.set(
      this.pouchBaseScale.x,
      this.pouchBaseScale.y * breathe,
      this.pouchBaseScale.z * (1 + Math.sin(this.t * 1.6) * 0.02)
    );
    this.pouch.rotation.z = Math.sin(this.t * 3.0) * 0.025 * (1 + speedNorm * 3);

    // 脖子随速度前伸
    this.neckGroup.rotation.x = -0.04 + speedNorm * 0.2 + Math.sin(this.t * 5.4) * 0.008 * speedNorm;

    // 护目镜：速度越高越往下压（戴上）
    const goggleDown = THREE.MathUtils.clamp(speedNorm * 1.6 - 0.1, 0, 1);
    this.goggles.rotation.x = -0.85 + goggleDown * 0.62;
    this.goggles.position.y = 0.155 - goggleDown * 0.03;
    this.goggles.position.z = -0.075 - goggleDown * 0.03;

    // 庆祝
    if (this.celebrate > 0) {
      this.celebrate -= dt;
      const c = Math.sin(this.celebrate * 13) * 0.5 + 0.5;
      for (const s of [-1, 1]) {
        const w = this.wings[s];
        w.shoulder.rotation.z = s * (0.5 + c * 1.1);
        w.shoulder.rotation.x = -0.7 - c * 0.5;
      }
      this.headGroup.rotation.x = -0.18 - c * 0.16;
      if (this.celebrate <= 0) this.headGroup.rotation.x = 0;
    }

    // 吊牌摆动
    this.charm.rotation.z = Math.sin(this.t * 3.4 + this.pedalPhase) * 0.18;
    // 天线灯闪烁
    this.antennaTip.visible = Math.sin(this.t * 4) > -0.35;
  }

  _animateRide(dt, s) {
    const speed = s.speedNorm || 0;
    // 蹬踏循环
    this.pedalPhase += dt * (1.7 + speed * 11.5);
    const p = this.pedalPhase;

    // 腿：交替蹬踏（膝盖向前抬起、脚踝跟随）
    for (const key of Object.keys(this.legs)) {
      const side = Number(key);
      const leg = this.legs[key];
      const phase = p + (side > 0 ? 0 : Math.PI);
      leg.hip.rotation.x = -0.62 + Math.sin(phase) * 0.4 - speed * 0.1;
      leg.hip.rotation.z = side * 0.12;
      leg.knee.rotation.x = 0.85 + Math.max(0, Math.cos(phase)) * 0.72 + speed * 0.12;
      leg.ankle.rotation.x = 0.25 + Math.sin(phase + 0.5) * 0.3;
    }

    // 身体起伏 + 转弯侧倾
    const bob = Math.sin(p * 2) * 0.014 * (0.5 + speed);
    this.body.position.y = this._rideBaseY + bob;
    this.body.rotation.z = Math.sin(p) * 0.03 * (0.3 + speed) - (s.steer || 0) * 0.16;
    this.body.rotation.x = -0.06 + speed * 0.13 + (s.brake ? -0.1 : 0);

    // 翅膀：握把（前伸下压），速度高时略收
    for (const key of Object.keys(this.wings)) {
      const side = Number(key);
      const wing = this.wings[key];
      wing.shoulder.rotation.x = -0.95 + speed * 0.24;
      wing.shoulder.rotation.y = side * (0.2 + speed * 0.08);
      wing.shoulder.rotation.z = side * (0.22 + Math.sin(p + side) * 0.02);
      wing.fore.rotation.x = -0.32 + speed * 0.2;
      wing.fore.rotation.z = -side * 0.12;
      // 飞羽随风抖动
      wing.feathers.forEach((f, i) => {
        f.rotation.z = side * (0.14 + Math.sin(this.t * 8.5 + i + side) * 0.07 * (0.4 + speed));
        f.rotation.x = 0.1 + Math.sin(this.t * 6.5 + i * 0.7) * 0.05 * speed;
      });
    }

    // 头部：迎风，转弯时侧看
    this.headGroup.rotation.y = Math.sin(this.t * 0.55) * 0.09 * (0.4 + speed) - (s.steer || 0) * 0.24;
    this.headGroup.rotation.x = Math.sin(this.t * 0.8) * 0.025 - speed * 0.04;
  }

  _animateWalk(dt, s) {
    const speed = s.walkSpeed || 0;
    const moving = speed > 0.2;
    this.walkPhase += dt * (moving ? 3.2 + speed * 1.1 : 0);
    const p = this.walkPhase;
    const amp = moving ? Math.min(1, 0.4 + speed * 0.12) : 0;

    for (const key of Object.keys(this.legs)) {
      const side = Number(key);
      const leg = this.legs[key];
      const phase = p + (side > 0 ? 0 : Math.PI);
      leg.hip.rotation.x = -0.1 + Math.sin(phase) * 0.55 * amp;
      leg.hip.rotation.z = side * 0.06;
      leg.knee.rotation.x = 0.35 + Math.max(0, -Math.sin(phase + 0.5)) * 0.7 * amp;
      leg.ankle.rotation.x = 0.15 + Math.sin(phase + 1.0) * 0.25 * amp;
    }

    this.body.position.y = this._footBaseY + Math.abs(Math.sin(p)) * 0.05 * amp + (s.air ? 0.04 : 0);
    this.body.rotation.z = Math.sin(p) * 0.04 * amp;
    this.body.rotation.x = 0.02 + Math.min(speed, 11) * 0.03;

    for (const key of Object.keys(this.wings)) {
      const side = Number(key);
      const wing = this.wings[key];
      if (s.air) {
        // 滑翔：翅膀张开
        wing.shoulder.rotation.x = -0.2;
        wing.shoulder.rotation.z = side * (1.0 + Math.sin(this.t * 10) * 0.08);
        wing.fore.rotation.x = -0.3;
      } else {
        wing.shoulder.rotation.x = 0.12 + Math.sin(p + (side > 0 ? 0 : Math.PI)) * 0.3 * amp;
        wing.shoulder.rotation.z = side * (0.16 + 0.1 * amp);
        wing.fore.rotation.x = -0.7 - Math.sin(p) * 0.12 * amp;
      }
      wing.feathers.forEach((f, i) => {
        f.rotation.z = side * (0.14 + Math.sin(this.t * 4.5 + i) * 0.03);
      });
    }

    this.headGroup.rotation.y = Math.sin(this.t * 0.45) * 0.2;
    this.headGroup.rotation.x = 0.04 + Math.sin(this.t * 0.7) * 0.035;
  }

  getWorldPosition(out = new THREE.Vector3()) {
    return this.root.getWorldPosition(out);
  }
}
