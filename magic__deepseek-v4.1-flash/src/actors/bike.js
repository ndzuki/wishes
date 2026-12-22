// 原创赛博摩托：真空胎 + 霓虹轮辋 + 磁悬浮轮毂 + 喷口尾焰 + 底盘光。
// 约定：root 原点=地面接触点，车头朝 -Z；座垫高度约 0.92m（配合鹈鹕坐姿）。
import * as THREE from 'three';
import { C } from '../config.js';

const M = {
  paint: () => new THREE.MeshStandardMaterial({
    color: 0x1b2334, roughness: 0.22, metalness: 0.98, envMapIntensity: 1.7,
    emissive: 0x0a1622, emissiveIntensity: 0.65,
  }),
  paintLight: () => new THREE.MeshStandardMaterial({
    color: 0x39466a, roughness: 0.16, metalness: 1.0, envMapIntensity: 1.9,
  }),
  carbon: () => new THREE.MeshStandardMaterial({ color: 0x14151c, roughness: 0.55, metalness: 0.5 }),
  rubber: () => new THREE.MeshStandardMaterial({ color: 0x0b0b0f, roughness: 0.92, metalness: 0.06 }),
  rim: () => new THREE.MeshStandardMaterial({ color: 0x3a4560, roughness: 0.18, metalness: 1.0, envMapIntensity: 1.8 }),
  glass: () => new THREE.MeshStandardMaterial({
    color: 0x16394f, roughness: 0.05, metalness: 0.95, transparent: true, opacity: 0.5,
    emissive: 0x14506e, emissiveIntensity: 0.85, side: THREE.DoubleSide,
  }),
  seat: () => new THREE.MeshStandardMaterial({ color: 0x100d16, roughness: 0.88, metalness: 0.12 }),
  neonC: () => new THREE.MeshBasicMaterial({ color: C.cyan, toneMapped: false }),
  neonM: () => new THREE.MeshBasicMaterial({ color: C.magenta, toneMapped: false }),
  neonA: () => new THREE.MeshBasicMaterial({ color: C.amber, toneMapped: false }),
  head: () => new THREE.MeshBasicMaterial({ color: 0xf2ffff, toneMapped: false }),
  tail: () => new THREE.MeshBasicMaterial({ color: 0xff2f4a, toneMapped: false }),
};

function addMesh(parent, geo, mat, pos, rot) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  m.castShadow = true;
  parent.add(m);
  return m;
}

export class CyberBike {
  constructor(quality) {
    this.quality = quality;
    this.root = new THREE.Group();
    this.root.name = 'bike';
    this.bodyPivot = new THREE.Group();
    this.root.add(this.bodyPivot);

    this._buildFrame();
    this._buildWheels();
    this._buildLights();
    this._buildExhaust();
    this._buildDetails();

    this.t = 0;
    this.wheelSpin = 0;
    this.lean = 0;
    this.pitch = 0;
    this.boostFlash = 0;
  }

  // ---------------------------------------------------------------- 车架
  _buildFrame() {
    const g = this.bodyPivot;

    // 主车架：用侧面轮廓挤出，低趴、前倾，像摩托也像悬浮艇
    const shape = new THREE.Shape();
    shape.moveTo(-0.86, 0.42);   // 尾部上沿
    shape.lineTo(-0.5, 0.66);
    shape.lineTo(0.1, 0.7);
    shape.lineTo(0.52, 0.6);
    shape.lineTo(0.72, 0.44);
    shape.lineTo(0.62, 0.3);
    shape.lineTo(-0.2, 0.26);
    shape.lineTo(-0.82, 0.3);
    shape.closePath();
    const bodyGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.34, bevelEnabled: true, bevelSize: 0.055, bevelThickness: 0.055, bevelSegments: 2, steps: 1,
    });
    bodyGeo.center();
    // 挤出方向是 +Z，先转到 X 轴再让长边沿 Z
    bodyGeo.rotateY(Math.PI / 2);
    bodyGeo.translate(0, 0.66, 0.04);
    addMesh(g, bodyGeo, M.paint());

    // 车架下腹（深色碳纤维，收窄）
    const bellyGeo = new THREE.SphereGeometry(1, 18, 12);
    bellyGeo.scale(0.16, 0.16, 0.66);
    addMesh(g, bellyGeo, M.carbon(), [0, 0.46, 0.06]);

    // 油箱/上盖
    const tankGeo = new THREE.SphereGeometry(1, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5);
    tankGeo.scale(0.2, 0.2, 0.46);
    tankGeo.rotateX(Math.PI);
    addMesh(g, tankGeo, M.paintLight(), [0, 0.72, -0.14]);

    // 两侧整流罩（发光描边）
    for (const s of [-1, 1]) {
      const fairGeo = new THREE.BoxGeometry(0.03, 0.24, 0.7);
      const fair = addMesh(g, fairGeo, M.paint(), [s * 0.175, 0.6, -0.02]);
      fair.rotation.z = s * 0.08;
      // 霓虹条
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.035, 0.62), M.neonC());
      strip.position.set(s * 0.19, 0.56, -0.02);
      g.add(strip);
      const strip2 = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.016, 0.42), M.neonM());
      strip2.position.set(s * 0.19, 0.7, -0.16);
      g.add(strip2);
    }

    // 座垫：低矮、向后延伸
    const seatGeo = new THREE.BoxGeometry(0.26, 0.09, 0.52);
    const seat = addMesh(g, seatGeo, M.seat(), [0, 0.85, 0.26]);
    seat.rotation.x = -0.06;
    // 座垫后靠背
    const backGeo = new THREE.BoxGeometry(0.24, 0.16, 0.08);
    const back = addMesh(g, backGeo, M.paint(), [0, 0.94, 0.5]);
    back.rotation.x = -0.35;
    // 座垫霓虹缝线
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.006, 0.48), M.neonA());
    seam.position.set(0, 0.9, 0.26);
    g.add(seam);

    // 车头整流罩（尖喙造型，与鹈鹕的喙呼应）
    const cowlShape = new THREE.Shape();
    cowlShape.moveTo(-0.3, 0.02);
    cowlShape.lineTo(-0.1, 0.26);
    cowlShape.lineTo(0.34, 0.2);
    cowlShape.lineTo(0.44, 0.02);
    cowlShape.lineTo(0.2, -0.1);
    cowlShape.lineTo(-0.22, -0.08);
    cowlShape.closePath();
    const cowlGeo = new THREE.ExtrudeGeometry(cowlShape, { depth: 0.3, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
    cowlGeo.center();
    cowlGeo.rotateY(Math.PI / 2);
    const cowl = addMesh(g, cowlGeo, M.paintLight(), [0, 0.66, -0.72]);
    cowl.rotation.x = 0.1;

    // 风挡
    const screenGeo = new THREE.PlaneGeometry(0.34, 0.3, 1, 1);
    screenGeo.rotateX(-0.85);
    addMesh(g, screenGeo, M.glass(), [0, 0.86, -0.86]);

    // 车把
    const barGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.62, 10);
    barGeo.rotateZ(Math.PI / 2);
    addMesh(g, barGeo, M.carbon(), [0, 0.86, -0.5]);
    for (const s of [-1, 1]) {
      const gripGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.1, 10);
      gripGeo.rotateZ(Math.PI / 2);
      addMesh(g, gripGeo, M.carbon(), [s * 0.27, 0.86, -0.5]);
      // 后视镜
      const stemGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.14, 5);
      const stem = addMesh(g, stemGeo, M.carbon(), [s * 0.3, 0.93, -0.53]);
      stem.rotation.z = s * 0.55;
      const mirror = new THREE.Mesh(new THREE.CircleGeometry(0.042, 12), M.glass());
      mirror.position.set(s * 0.345, 0.99, -0.52);
      mirror.rotation.y = s * 0.6;
      g.add(mirror);
    }

    // 全息仪表（车头前的浮动屏）
    const dash = new THREE.Mesh(
      new THREE.PlaneGeometry(0.22, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x53ffb0, transparent: true, opacity: 0.85, toneMapped: false })
    );
    dash.position.set(0, 0.94, -0.66);
    dash.rotation.x = -1.05;
    g.add(dash);
    this.dashMat = dash.material;

    // 脚踏
    for (const s of [-1, 1]) {
      const pegGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.1, 6);
      pegGeo.rotateZ(Math.PI / 2);
      addMesh(g, pegGeo, M.carbon(), [s * 0.2, 0.36, 0.08]);
    }
  }

  // ---------------------------------------------------------------- 车轮
  _buildWheels() {
    this.wheels = [];
    // 前轮略小、后轮更宽（摩托特征）
    const defs = [
      { z: -0.86, r: 0.4, w: 0.14, front: true },
      { z: 0.82, r: 0.43, w: 0.19, front: false },
    ];
    for (const d of defs) {
      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(0, d.r, d.z);
      this.bodyPivot.add(wheelGroup);

      // 轮胎：环面压扁（真空胎造型）
      const tireGeo = new THREE.TorusGeometry(d.r - d.w * 0.55, d.w * 0.62, 12, 30);
      const tire = new THREE.Mesh(tireGeo, M.rubber());
      tire.castShadow = true;
      wheelGroup.add(tire);
      // 胎面纹路
      const treadGeo = new THREE.TorusGeometry(d.r - d.w * 0.18, 0.012, 5, 36);
      const tread = new THREE.Mesh(treadGeo, M.carbon());
      tread.rotation.y = Math.PI / 2;
      wheelGroup.add(tread);

      // 轮辋（亮金属 + 霓虹环）
      const rimGeo = new THREE.TorusGeometry(d.r * 0.66, d.w * 0.34, 8, 26);
      wheelGroup.add(new THREE.Mesh(rimGeo, M.rim()));
      const neonRing = new THREE.Mesh(new THREE.TorusGeometry(d.r * 0.7, 0.014, 5, 30), d.front ? M.neonC() : M.neonM());
      neonRing.rotation.y = Math.PI / 2;
      wheelGroup.add(neonRing);

      // 辐条（旋转的部分）
      const spokes = new THREE.Group();
      for (let k = 0; k < 5; k++) {
        const sGeo = new THREE.BoxGeometry(d.w * 0.42, d.r * 1.2, 0.028);
        const spoke = new THREE.Mesh(sGeo, M.rim());
        spoke.rotation.z = (k / 5) * Math.PI;
        spokes.add(spoke);
      }
      wheelGroup.add(spokes);

      // 磁悬浮轮毂（发光核心）
      const hubGeo = new THREE.CylinderGeometry(d.w * 0.5, d.w * 0.5, d.w * 0.75, 14);
      hubGeo.rotateZ(Math.PI / 2);
      wheelGroup.add(new THREE.Mesh(hubGeo, M.carbon()));
      for (const s of [-1, 1]) {
        const cap = new THREE.Mesh(new THREE.CircleGeometry(0.075, 12), d.front ? M.neonC() : M.neonM());
        cap.position.set(s * (d.w * 0.42), 0, 0);
        cap.rotation.y = s * Math.PI / 2;
        wheelGroup.add(cap);
      }

      // 轮毂全息环（不随轮转，营造悬浮感）
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(d.r * 0.42, 0.008, 4, 22),
        new THREE.MeshBasicMaterial({ color: d.front ? 0x9fefff : 0xff9be0, transparent: true, opacity: 0.75, toneMapped: false })
      );
      halo.rotation.y = Math.PI / 2;
      wheelGroup.add(halo);

      this.wheels.push({ group: wheelGroup, spokes, r: d.r, front: d.front });
    }

    // 前叉 / 摇臂（把车轮与车架连起来）
    for (const w of this.wheels) {
      const armMat = M.carbon();
      const armGeo = new THREE.BoxGeometry(0.07, 0.1, w.front ? 0.52 : 0.46);
      for (const s of [-1, 1]) {
        const arm = new THREE.Mesh(armGeo, armMat);
        arm.position.set(s * 0.11, w.group.position.y + (w.front ? 0.16 : 0.06), w.z + (w.front ? 0.26 : -0.2));
        arm.rotation.x = w.front ? -0.32 : 0.14;
        this.bodyPivot.add(arm);
      }
    }
  }

  // ---------------------------------------------------------------- 灯光
  _buildLights() {
    const g = this.bodyPivot;
    // 前灯：两道细长光刃
    const housingGeo = new THREE.BoxGeometry(0.26, 0.06, 0.05);
    addMesh(g, housingGeo, M.carbon(), [0, 0.72, -0.9]);
    for (const s of [-1, 1]) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.022, 0.02), M.head());
      blade.position.set(s * 0.065, 0.72, -0.925);
      blade.rotation.z = s * 0.1;
      g.add(blade);
    }
    this.headlight = new THREE.SpotLight(0xbfefff, 0.9, 24, Math.PI / 6.5, 0.8, 2.4);
    this.headlight.position.set(0, 0.74, -0.86);
    const target = new THREE.Object3D();
    target.position.set(0, 0.1, -30);
    g.add(target);
    this.headlight.target = target;
    g.add(this.headlight);

    // 前照灯在地面上的光斑（比体积光锥更自然，也不会在镜头里形成怪影）
    const poolGeo = new THREE.PlaneGeometry(4.2, 11);
    poolGeo.rotateX(-Math.PI / 2);
    poolGeo.translate(0, 0, -6.0);
    this.poolMat = new THREE.MeshBasicMaterial({
      map: null, color: 0xbfefff, transparent: true, opacity: 0.035,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.pool = new THREE.Mesh(poolGeo, this.poolMat);
    this.pool.position.set(0, 0.05, 0);
    this.pool.visible = false;
    g.add(this.pool);

    // 尾灯
    this.tailMat = M.tail();
    addMesh(g, new THREE.BoxGeometry(0.2, 0.032, 0.03), this.tailMat, [0, 0.76, 0.62]);

    // 底盘光（贴地加色片）
    this.underglowMat = new THREE.MeshBasicMaterial({
      color: 0x5ee7ff, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const glowGeo = new THREE.PlaneGeometry(1.25, 2.3);
    glowGeo.rotateX(-Math.PI / 2);
    this.underglow = new THREE.Mesh(glowGeo, this.underglowMat);
    this.underglow.position.set(0, 0.06, 0.02);
    this.bodyPivot.add(this.underglow);
  }

  // ---------------------------------------------------------------- 喷口
  _buildExhaust() {
    const g = this.bodyPivot;
    this.exhausts = [];
    for (const s of [-1, 1]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.075, 0.24, 12), M.carbon());
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(s * 0.15, 0.5, 0.7);
      g.add(pipe);
      // 喷口发光内圈
      const inner = new THREE.Mesh(new THREE.CircleGeometry(0.052, 12), M.neonM());
      inner.position.set(s * 0.15, 0.5, 0.825);
      inner.rotation.y = Math.PI;
      g.add(inner);
      // 尾焰
      const flameGeo = new THREE.ConeGeometry(0.06, 0.6, 9, 1, true);
      flameGeo.rotateX(-Math.PI / 2);
      const flameMat = new THREE.MeshBasicMaterial({
        color: 0xff5ec8, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(s * 0.15, 0.5, 1.14);
      flame.scale.set(1, 1, 0.12);
      g.add(flame);
      this.exhausts.push({ flame, flameMat, inner });
    }
  }

  // ---------------------------------------------------------------- 细节
  _buildDetails() {
    const g = this.bodyPivot;
    // 车牌
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.06), M.head());
    plate.position.set(0, 0.85, 0.56);
    plate.rotation.y = Math.PI;
    g.add(plate);

    // 侧箱（外卖装备）
    for (const s of [-1, 1]) {
      const box = addMesh(g, new THREE.BoxGeometry(0.13, 0.22, 0.34), M.paint(), [s * 0.24, 0.5, 0.5]);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.014, 0.36), M.neonM());
      stripe.position.set(s * 0.24, 0.58, 0.5);
      g.add(stripe);
    }

    // 车头前的全息圆环（品牌图腾）
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.12, 0.006, 5, 22),
      new THREE.MeshBasicMaterial({ color: 0x5ee7ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, toneMapped: false })
    );
    ring.position.set(0, 1.02, -1.0);
    ring.rotation.x = -0.35;
    g.add(ring);
    this.hudRing = ring;

    // 地面阴影替身（避免实时阴影漏光时角色漂浮）
    const blob = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 2.6),
      new THREE.MeshBasicMaterial({
        map: null, color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false,
        blending: THREE.NormalBlending,
      })
    );
    blob.material.map = null;
    blob.rotation.x = -Math.PI / 2;
    blob.position.set(0, 0.02, 0.02);
    blob.visible = false; // 有实时阴影时不需要
    this.bodyPivot.add(blob);
  }

  setNitro(active) {
    this.boostFlash = active ? 1 : 0;
    for (const e of this.exhausts) {
      e.flame.scale.z = active ? 2.4 : 0.12;
      e.flame.scale.x = e.flame.scale.y = active ? 1.3 : 1;
      e.flameMat.opacity = active ? 0.95 : 0.8;
      e.inner.material.color.setHex(active ? 0x9fefff : 0xff2fb3);
    }
    this.underglowMat.opacity = active ? 0.7 : 0.3;
    this.underglowMat.color.setHex(active ? 0x9fefff : 0x5ee7ff);
  }

  update(dt, elapsed, state = {}) {
    this.t = elapsed;
    const speed = state.speed || 0;
    const steer = state.steer || 0;
    // 车轮滚动
    this.wheelSpin += (speed * dt) / 0.42;
    for (const w of this.wheels) {
      w.group.rotation.x = -this.wheelSpin;
      w.spokes.rotation.x = 0; // 辐条随 group 一起转
    }
    // 侧倾
    const leanTarget = -steer * Math.min(1, Math.abs(speed) / 22) * 0.46;
    this.lean = THREE.MathUtils.damp(this.lean, leanTarget, 6, dt);
    this.bodyPivot.rotation.z = this.lean;
    // 俯仰
    const pitchTarget = -(state.accel || 0) * 0.006;
    this.pitch = THREE.MathUtils.damp(this.pitch, pitchTarget, 5, dt);
    this.bodyPivot.rotation.x = this.pitch;
    // 路噪悬挂
    if (state.active) {
      const n = Math.sin(elapsed * 17) * 0.005 + Math.sin(elapsed * 29.3) * 0.003;
      this.bodyPivot.position.y = n * Math.min(1, Math.abs(speed) / 18);
    }
    // 尾灯
    this.tailMat.color.setHex(state.brake ? 0xff6b7a : 0xff2f4a);
    // 仪表
    this.dashMat.opacity = 0.7 + Math.sin(elapsed * 11) * 0.12;
    // 光斑（由贴图工厂在外部注入纹理后启用）
    if (this.pool.visible) this.poolMat.opacity = 0.028 + Math.min(0.02, Math.abs(speed) / 1200);
    // HUD 环
    this.hudRing.rotation.z += dt * 0.7;
    this.hudRing.position.y = 1.02 + Math.sin(elapsed * 1.8) * 0.02;
    this.setNitro(!!state.nitro);
  }
}
