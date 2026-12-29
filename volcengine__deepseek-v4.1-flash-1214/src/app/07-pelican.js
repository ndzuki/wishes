/* ============================================================
 * 07-pelican.js — 描金珐琅鹈鹕：象牙白身躯、祖母绿鱼鳞翼、橙金喉囊、长腿踩踏
 * 全部用引擎基础体 + 放样 + 样条管搭建；花纹来自 05-mats.js。
 * ============================================================ */

// 一根羽毛（沿 +X 伸出）的几何：叶形挤出 + 可选金色羽轴
function makeFeather(M, len, wid, mat, opts = {}) {
  const g = new THREE.Group();
  const shape = featherShape(len, wid, opts.curl || 0);
  const thick = opts.thick || 0.03;
  const geo = extrudeFlat(shape, thick, thick * 0.35, 10);
  const m = addMesh(g, geo, mat);
  if (opts.edge) {
    // 金色描边：沿轮廓再挤出一圈略大的金片垫底
    const edgeShape = featherShape(len * 1.04 + 0.03, wid * 1.12 + 0.02, (opts.curl || 0) * 1.05);
    const eg = extrudeFlat(edgeShape, thick * 0.72, thick * 0.3, 10);
    const em = addMesh(g, eg, M.goldPolished, { pos: [0.0, 0, 0] });
  }
  if (opts.shaft !== false) {
    const c = new THREE.CatmullRomCurve3([V3(-0.02, 0, 0.001), V3(len * 0.5, (opts.curl || 0) * 0.62, 0.001), V3(len * 0.93, (opts.curl || 0) * 1.05, 0.001)]);
    addMesh(g, taperedTube(c, 10, 6, (t) => lerp(thick * 0.5 + 0.012, 0.006, t)), M.goldPolished);
  }
  g.userData.len = len;
  return g;
}

// 两节 IK：给定 H（根）、A（末端）、两段长度，返回关节 J（膝盖朝 forward 方向）
function solveIK(H, A, l1, l2, forward, outJ, outA) {
  const dir = new THREE.Vector3().subVectors(A, H);
  let d = dir.length();
  const dmax = (l1 + l2) * 0.992, dmin = Math.abs(l1 - l2) + 0.02;
  const A2 = outA.copy(A);
  if (d > dmax) { dir.multiplyScalar(dmax / d); A2.copy(H).add(dir); d = dmax; }
  if (d < dmin) { dir.normalize().multiplyScalar(dmin); A2.copy(H).add(dir); d = dmin; }
  dir.normalize();
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  // 垂直于 dir 且朝 forward 的向量
  const perp = new THREE.Vector3().copy(forward).addScaledVector(dir, -forward.dot(dir));
  if (perp.lengthSq() < 1e-6) perp.set(1, 0, 0);
  perp.normalize();
  outJ.copy(H).addScaledVector(dir, a).addScaledVector(perp, h);
  return outJ;
}

function buildPelican(M) {
  const root = new THREE.Group();
  root.name = 'pelican';
  const B = BIKE;
  const R = B.R;

  // 会随踩踏上下微动的“上身”组
  const body = new THREE.Group();
  body.position.set(-0.62, 3.5, 0);
  root.add(body);

  // ---------- 躯干（象牙白，放样：尾根 → 胸） ----------
  // 局部坐标：x 向前，身体中心为原点
  const bodySecs = [
    { x: -1.02, y: 0.1, ry: 0.05, rz: 0.06 },
    { x: -0.92, y: 0.1, ry: 0.2, rz: 0.2 },
    { x: -0.72, y: 0.07, ry: 0.4, rz: 0.38 },
    { x: -0.42, y: 0.02, ry: 0.55, rz: 0.52 },
    { x: -0.08, y: -0.02, ry: 0.62, rz: 0.57 },
    { x: 0.24, y: -0.02, ry: 0.6, rz: 0.55 },
    { x: 0.5, y: 0.04, ry: 0.5, rz: 0.47 },
    { x: 0.68, y: 0.16, ry: 0.37, rz: 0.36 },
    { x: 0.8, y: 0.32, ry: 0.24, rz: 0.25 },
    { x: 0.86, y: 0.46, ry: 0.1, rz: 0.11 },
  ];
  const bodyGeo = loftX(bodySecs, 32, true, true, 1.3);
  addMesh(body, bodyGeo, M.ivory);
  // 胸前的祖母绿鱼鳞“胸兜”（一块贴合的披羽）：略小的放样，覆盖前胸
  const bibSecs = [
    { x: 0.3, y: -0.05, ry: 0.5, rz: 0.52 },
    { x: 0.5, y: 0.02, ry: 0.47, rz: 0.455 },
    { x: 0.69, y: 0.14, ry: 0.36, rz: 0.36 },
    { x: 0.83, y: 0.3, ry: 0.24, rz: 0.25 },
    { x: 0.88, y: 0.44, ry: 0.1, rz: 0.11 },
  ];
  const bibGeo = uvMeters(loftX(bibSecs, 32, false, true, 1.2), 1.1, 1.0);
  addMesh(body, bibGeo, M.emeraldScale);
  // 胸兜下缘的金色滚边（在 x=0.3 切面处一圈）
  const bibRing = addMesh(body, new THREE.TorusGeometry(0.5, 0.026, 10, 40), M.goldPolished, { pos: [0.3, -0.05, 0], rot: [0, Math.PI / 2, 0], scale: [1, 1, 0.96] });
  // 背部披羽（金红鱼鳞，像披肩一样盖在上背，半埋入躯干）
  const capeSecs = [
    { x: -0.78, y: 0.14, ry: 0.035, rz: 0.04 },
    { x: -0.68, y: 0.19, ry: 0.16, rz: 0.19 },
    { x: -0.5, y: 0.25, ry: 0.27, rz: 0.33 },
    { x: -0.28, y: 0.29, ry: 0.32, rz: 0.4 },
    { x: -0.04, y: 0.31, ry: 0.33, rz: 0.42 },
    { x: 0.2, y: 0.29, ry: 0.3, rz: 0.39 },
    { x: 0.4, y: 0.24, ry: 0.22, rz: 0.31 },
    { x: 0.52, y: 0.2, ry: 0.12, rz: 0.17 },
    { x: 0.56, y: 0.19, ry: 0.035, rz: 0.045 },
  ];
  const capeGeo = uvMeters(loftX(capeSecs, 28, true, true, 1.2), 0.9, 1.0);
  addMesh(body, capeGeo, M.flameScale);
  // 披肩滚边：一条金色弧线沿披肩下沿
  for (const s of [-1, 1]) {
    const edge = new THREE.CatmullRomCurve3([V3(-0.6, 0.27, s * 0.12), V3(-0.36, 0.2, s * 0.35), V3(-0.06, 0.14, s * 0.44), V3(0.22, 0.15, s * 0.42), V3(0.43, 0.2, s * 0.3)], false, 'centripetal');
    addMesh(body, taperedTube(edge, 40, 8, 0.022), M.goldPolished);
  }

  // ---------- 尾巴：扇形长羽 ----------
  const tail = new THREE.Group();
  tail.position.set(-1.52, 3.68, 0); // 相对 root（不在 body 上，也跟随 bob：挂到 body 下）
  body.add(tail);
  tail.position.set(-0.7, 0.13, 0);
  tail.rotation.z = 0.08; // 整体微微上翘
  for (let i = 0; i < 7; i++) {
    const k = (i - 3) / 3; // -1..1
    const grad = Math.abs(k) < 0.4 ? M.emeraldScale : (Math.abs(k) < 0.75 ? M.flameScale : M.amethystTrellis);
    const f = makeFeather(M, 0.92 - Math.abs(k) * 0.16, 0.22, grad, { edge: true, thick: 0.03, curl: -0.16 + 0.03 * Math.abs(k) });
    f.position.set(0, 0, k * 0.11);
    // 指向 -X 并向上扇开：中间的羽近乎水平向后，两侧的翘得更高
    f.rotation.z = Math.PI - 0.3 + k * 0.24;
    f.rotation.x = k * 0.42;
    tail.add(f);
  }

  // ---------- 颈部 ----------
  const neckCurve = new THREE.CatmullRomCurve3([V3(0.6, 0.42, 0), V3(0.64, 0.72, 0), V3(0.72, 1.0, 0), V3(0.82, 1.22, 0), V3(0.88, 1.38, 0)], false, 'centripetal');
  const neckGeo = taperedTube(neckCurve, 36, 24, (t) => lerp(0.27, 0.185, smoothstep(0, 0.7, t) * 0.7 + t * 0.3));
  addMesh(body, neckGeo, M.ivory);
  // 颈根金项圈 + 吊坠（红宝石）
  const collarP = neckCurve.getPointAt(0.2), collarT = neckCurve.getTangentAt(0.2);
  const collar = addMesh(body, new THREE.TorusGeometry(0.262, 0.03, 12, 36), M.goldPolished, { pos: [collarP.x, collarP.y, collarP.z] });
  collar.quaternion.setFromUnitVectors(V3(0, 0, 1), collarT);
  addMesh(body, new THREE.OctahedronGeometry(0.075, 0), M.rubyCrystal, { pos: [collarP.x + 0.27, collarP.y - 0.06, 0], rot: [0, 0, 0.3], scale: [1, 1.25, 1] });
  addMesh(body, new THREE.TorusGeometry(0.045, 0.014, 8, 20), M.goldPolished, { pos: [collarP.x + 0.262, collarP.y - 0.005, 0], rot: [Math.PI / 2, 0.35, 0] });

  // ---------- 头（可点头） ----------
  const head = new THREE.Group();
  head.position.set(0.86, 1.42, 0); // 相对 body：世界约 (0.24, 4.92)
  body.add(head);
  // 头骨
  addMesh(head, new THREE.SphereGeometry(0.3, 32, 24), M.ivory, { scale: [1.08, 0.98, 0.94], pos: [0.02, 0.02, 0] });
  // 后脑勺的一撮翎毛（三根小羽毛，金色边缘）
  for (let i = 0; i < 3; i++) {
    const f = makeFeather(M, 0.46 - i * 0.06, 0.11, i === 1 ? M.flameScale : M.emeraldScale, { edge: true, thick: 0.02, curl: 0.14 });
    f.position.set(-0.2, 0.2 - i * 0.02, (i - 1) * 0.07);
    f.rotation.z = Math.PI - 0.42 + i * 0.2;
    f.rotation.x = (i - 1) * 0.25;
    head.add(f);
  }
  // 眼睛（左右各一）：金眼圈 + 墨黑眼珠 + 高光 + 眉羽
  for (const s of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(0.12, 0.075, s * 0.235);
    eye.rotation.y = s * 0.35;
    head.add(eye);
    addMesh(eye, new THREE.SphereGeometry(0.095, 20, 16), M.goldPolished, { pos: [0, 0, s * 0.02], scale: [1, 1, 0.5] });
    addMesh(eye, new THREE.SphereGeometry(0.074, 20, 16), M.eyeBlack || M.obsidianCloud, { pos: [0.005, 0.0, s * 0.05], scale: [1, 1, 0.6] });
    addMesh(eye, new THREE.SphereGeometry(0.022, 10, 8), M.diamond, { pos: [0.035, 0.03, s * 0.085], cast: false });
    addMesh(eye, new THREE.SphereGeometry(0.011, 8, 6), M.diamond, { pos: [-0.025, -0.025, s * 0.09], cast: false });
    // 眉：一小段金色弧羽，显得神气
    const brow = new THREE.CatmullRomCurve3([V3(-0.1, 0.115, s * 0.0), V3(0.02, 0.15, s * 0.01), V3(0.14, 0.125, s * 0.0)]);
    addMesh(eye, taperedTube(brow, 12, 8, (t) => 0.028 * Math.sin(Math.PI * (0.15 + 0.85 * t)) + 0.006), M.goldPolished, { pos: [0, 0.0, s * 0.095] });
  }

  // ---------- 喙：上喙 + 下喙 + 喉囊 ----------
  const beak = new THREE.Group();
  beak.position.set(0.2, 0.0, 0); // 相对 head
  head.add(beak);
  const BEAK = 1.3; // 喙的水平长度（世界单位），相应收窄各截面宽度
  // 上喙（珊瑚金珐琅，向前略微下弯）
  const upperSecs = [
    { x: 0.0, y: 0.03, ry: 0.1, rz: 0.19, e: 1.3 },
    { x: 0.2 * BEAK, y: 0.03, ry: 0.09, rz: 0.165, e: 1.4 },
    { x: 0.5 * BEAK, y: 0.0, ry: 0.072, rz: 0.125, e: 1.5 },
    { x: 0.78 * BEAK, y: -0.045, ry: 0.058, rz: 0.092, e: 1.4 },
    { x: 0.96 * BEAK, y: -0.105, ry: 0.047, rz: 0.06, e: 1.3 },
    { x: 1.06 * BEAK, y: -0.185, ry: 0.036, rz: 0.034, e: 1.1 },
    { x: 1.085 * BEAK, y: -0.26, ry: 0.014, rz: 0.015, e: 1.0 },
  ];
  const upperGeo = uvMeters(loftX(upperSecs, 24, true, true, 1.2), 1.1, 1.0);
  addMesh(beak, upperGeo, M.beakCoral);
  // 上喙脊线金条 + 金色箍环
  const ridge = new THREE.CatmullRomCurve3([V3(0.02, 0.145, 0), V3(0.5 * BEAK, 0.085, 0), V3(0.78 * BEAK, 0.02, 0), V3(0.96 * BEAK, -0.05, 0), V3(1.06 * BEAK, -0.15, 0), V3(1.1 * BEAK, -0.25, 0)]);
  addMesh(beak, taperedTube(ridge, 56, 8, (t) => lerp(0.03, 0.014, t)), M.goldPolished);
  for (const t of [0.3, 0.62, 0.88]) {
    const p = ridge.getPointAt(t);
    const ring = addMesh(beak, new THREE.TorusGeometry(0.03, 0.013, 8, 22), M.goldPolished, { pos: [p.x, p.y - 0.055, 0] });
    ring.scale.set(1.35, 0.9, 2.4 + t * 1.4);
  }
  // 喙尖钩：墨黑珐琅
  addMesh(beak, new THREE.SphereGeometry(0.055, 14, 12), M.beakTip, { pos: [1.085 * BEAK, -0.245, 0], scale: [0.8, 1.3, 0.72] });
  addMesh(beak, new THREE.SphereGeometry(0.028, 10, 8), M.goldPolished, { pos: [0.22, 0.12, 0.125], scale: [1, 0.6, 1] });
  addMesh(beak, new THREE.SphereGeometry(0.028, 10, 8), M.goldPolished, { pos: [0.22, 0.12, -0.125], scale: [1, 0.6, 1] });

  // 下喙（两根细长的金色弧条，托住喉囊）
  for (const s of [-1, 1]) {
    const lower = new THREE.CatmullRomCurve3([V3(0.02, -0.07, s * 0.145), V3(0.45 * BEAK, -0.15, s * 0.118), V3(0.8 * BEAK, -0.175, s * 0.08), V3(1.0 * BEAK, -0.2, s * 0.045), V3(1.07 * BEAK, -0.24, s * 0.008)]);
    addMesh(beak, taperedTube(lower, 48, 12, (t) => lerp(0.045, 0.02, t)), M.goldPolished);
  }
  // 喉囊：橙金鱼鳞“兜”，悬挂在下喙之下，宽约为上喙的 1.6 倍
  const sacSecs = [
    { x: 0.02, y: -0.16, ry: 0.11, rz: 0.15, e: 1.0 },
    { x: 0.22 * BEAK, y: -0.3, ry: 0.22, rz: 0.215, e: 1.0 },
    { x: 0.46 * BEAK, y: -0.385, ry: 0.29, rz: 0.235, e: 1.0 },
    { x: 0.7 * BEAK, y: -0.365, ry: 0.27, rz: 0.2, e: 1.0 },
    { x: 0.9 * BEAK, y: -0.285, ry: 0.19, rz: 0.135, e: 1.0 },
    { x: 1.03 * BEAK, y: -0.225, ry: 0.08, rz: 0.065, e: 1.0 },
    { x: 1.075 * BEAK, y: -0.215, ry: 0.025, rz: 0.025, e: 1.0 },
  ];
  const sacGeo = uvMeters(loftX(sacSecs, 28, true, true, 1.3), 1.5, 1.1);
  addMesh(beak, sacGeo, M.sackOrange);
  // 喉囊底部两条贴着表面的金线褶（左右各一）
  for (const s of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([V3(0.12, -0.22, s * 0.17), V3(0.3 * BEAK, -0.37, s * 0.225), V3(0.5 * BEAK, -0.45, s * 0.21), V3(0.72 * BEAK, -0.42, s * 0.175), V3(0.92 * BEAK, -0.32, s * 0.115), V3(1.05 * BEAK, -0.24, s * 0.05)]);
    addMesh(beak, taperedTube(c, 48, 8, (t) => 0.016 * Math.sin(Math.PI * t) + 0.004), M.goldPolished);
  }
  // 喉囊前缘一圈金边（从嘴角绕到喙尖下方）
  {
    const pts = [];
    for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI; pts.push(V3(0.06 + 0.02 * Math.sin(a), -0.1 - 0.04 * Math.sin(a), Math.cos(a) * 0.155)); }
    addMesh(beak, taperedTube(new THREE.CatmullRomCurve3(pts, false), 28, 8, 0.02), M.goldPolished);
  }

  // ---------- 翅膀（左右）：肩 → 肘 → 腕（握把）+ 覆羽 ----------
  const wings = [];
  for (const s of [-1, 1]) {
    const wing = new THREE.Group();
    body.add(wing);
    // 世界坐标关键点 → 转到 body 局部
    const toLocal = (wx, wy, wz) => V3(wx - body.position.x, wy - body.position.y, wz - body.position.z);
    const S = toLocal(-0.34, 3.82, s * 0.5);      // 肩
    const E = toLocal(0.16, 3.36, s * 0.9);       // 肘（外张下沉）
    const Wp = toLocal(0.82, 2.985, s * 0.615);   // 腕 / 握把
    // 上臂（祖母绿鱼鳞）
    const upC = new THREE.CatmullRomCurve3([S, S.clone().lerp(E, 0.5).add(V3(-0.04, 0.08, s * 0.03)), E], false, 'centripetal');
    const upG = uvMeters(taperedTube(upC, 24, 20, (t) => lerp(0.26, 0.2, t)), 1.0, 1.0);
    addMesh(wing, upG, M.emeraldScale);
    // 前臂（祖母绿鱼鳞，向腕收细）
    const foC = new THREE.CatmullRomCurve3([E, E.clone().lerp(Wp, 0.4).add(V3(0.02, -0.07, s * 0.02)), E.clone().lerp(Wp, 0.75).add(V3(0, -0.02, 0)), Wp], false, 'centripetal');
    const foG = uvMeters(taperedTube(foC, 32, 20, (t) => lerp(0.2, 0.13, t)), 1.1, 1.0);
    addMesh(wing, foG, M.emeraldScale);
    // 肘部金护 + 红宝石
    addMesh(wing, new THREE.SphereGeometry(0.225, 22, 16), M.goldPolished, { pos: [E.x, E.y, E.z] });
    addMesh(wing, new THREE.TorusGeometry(0.23, 0.03, 10, 32), M.goldSatin, { pos: [E.x, E.y, E.z], rot: [0.4, 0.5 * s, 0] });
    addMesh(wing, new THREE.OctahedronGeometry(0.07, 0), M.rubyCrystal, { pos: [E.x + 0.03, E.y + 0.03, E.z + s * 0.21], rot: [0.3, 0.2, 0.5] });
    // 肩部披肩：金色大护肩（半球金鳞）+ 饰边
    const sh = addMesh(wing, new THREE.SphereGeometry(0.31, 24, 18), M.goldSatin, { pos: [S.x, S.y + 0.02, S.z + s * 0.02], scale: [1.05, 0.95, 0.8] });
    const shRing = addMesh(wing, new THREE.TorusGeometry(0.28, 0.036, 12, 32), M.goldPolished, { pos: [S.x - 0.02, S.y - 0.08, S.z + s * 0.05] });
    shRing.rotation.set(0.9, 0.3 * s, 0.5);
    addMesh(wing, new THREE.SphereGeometry(0.06, 12, 10), M.emeraldCrystal, { pos: [S.x - 0.12, S.y + 0.2, S.z + s * 0.1] });
    // 前臂下缘的一排飞羽（紫晶格纹 + 金边，向后下方垂，逐渐变长）
    for (let i = 0; i < 5; i++) {
      const t = 0.2 + i * 0.15;
      const P = foC.getPointAt(t);
      const f = makeFeather(M, 0.5 + i * 0.06, 0.17, i < 2 ? M.flameScale : M.amethystTrellis, { edge: true, thick: 0.026, curl: -0.08 });
      f.position.set(P.x - 0.04, P.y - 0.09, P.z + s * 0.07);
      f.rotation.z = Math.PI + 0.52 + i * 0.04;
      f.rotation.y = s * (0.1 + i * 0.03);
      wing.add(f);
    }
    // 抓握把的“手”：三根初级飞羽绕住握把
    for (let i = 0; i < 4; i++) {
      const a = -0.55 + i * 0.42; // 以腕为中心绕握把轴
      const f = makeFeather(M, 0.42, 0.13, i % 2 === 0 ? M.emeraldScale : M.amethystTrellis, { edge: true, thick: 0.022, curl: -0.1 });
      f.position.set(Wp.x + 0.02, Wp.y - 0.02, Wp.z + s * 0.03);
      // 羽毛沿握把方向（-X 略向下）包下去
      f.rotation.z = Math.PI + 0.62 + a * 0.3;
      f.rotation.x = -s * (0.55 + i * 0.22);
      wing.add(f);
    }
    // 腕部金环
    const cuff = addMesh(wing, new THREE.TorusGeometry(0.135, 0.03, 10, 24), M.goldPolished, { pos: [Wp.x - 0.12, Wp.y + 0.02, Wp.z - s * 0.04] });
    cuff.rotation.set(0.5, 0.3 * s, 1.1);
    wings.push(wing);
  }

  // ---------- 腿与脚（IK 跟随踏板） ----------
  // 两条腿各由：大腿（可伸缩的胶囊）、膝盖球、小腿、踝球、蹼足 组成
  const LEG = { L1: 1.0, L2: 1.06, HIP: V3(-0.64, -0.5, 0.27) }; // HIP 相对 body
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = { s };
    // 大腿（橙金鱼鳞，像一层“灯笼裤”羽管）
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 1, 8, 16), M.sackOrange);
    thigh.castShadow = true; root.add(thigh); leg.thigh = thigh;
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 1, 8, 14), M.beakCoral);
    shin.castShadow = true; root.add(shin); leg.shin = shin;
    // 大腿根羽簇（象牙白小羽毛围一圈）—— 挂在 body 上固定
    for (let i = 0; i < 5; i++) {
      const f = makeFeather(M, 0.34, 0.11, i % 2 ? M.ivory : M.emeraldScale, { edge: true, thick: 0.02 });
      const a = (i / 5) * TAU;
      f.position.set(LEG.HIP.x + 0.02, LEG.HIP.y + 0.1, s * LEG.HIP.z + 0.02 * Math.sin(a));
      f.rotation.z = -Math.PI / 2 + 0.35 + Math.cos(a) * 0.35;
      f.rotation.x = Math.sin(a) * 0.7;
      body.add(f);
    }
    leg.knee = new THREE.Mesh(new THREE.SphereGeometry(0.108, 18, 14), M.goldPolished); leg.knee.castShadow = true; root.add(leg.knee);
    leg.ankle = new THREE.Mesh(new THREE.SphereGeometry(0.078, 16, 12), M.goldPolished); leg.ankle.castShadow = true; root.add(leg.ankle);
    // 蹼足：三趾扇形（俯视 XZ 平面）
    const foot = new THREE.Group(); root.add(foot); leg.foot = foot;
    const fs = new THREE.Shape();
    fs.moveTo(-0.09, 0);
    fs.lineTo(0.06, 0.1);
    fs.quadraticCurveTo(0.3, 0.2, 0.5, 0.24);
    fs.quadraticCurveTo(0.4, 0.14, 0.4, 0.1);   // 趾间蹼的凹弧
    fs.quadraticCurveTo(0.5, 0.06, 0.58, 0.0);
    fs.quadraticCurveTo(0.5, -0.06, 0.4, -0.1);
    fs.quadraticCurveTo(0.4, -0.14, 0.5, -0.24);
    fs.quadraticCurveTo(0.3, -0.2, 0.06, -0.1);
    fs.lineTo(-0.09, 0);
    const footGeo = extrudeFlat(fs, 0.05, 0.022, 12);
    uvMeters(footGeo, 0.6, 0.6);
    // 把 XY 平面旋到 XZ 平面（+Y 向上）
    footGeo.rotateX(-Math.PI / 2);
    addMesh(foot, footGeo, M.sackOrange);
    // 趾骨金线（三根）
    for (const a of [-0.42, 0, 0.42]) {
      const c = new THREE.CatmullRomCurve3([V3(-0.04, 0.03, 0), V3(0.24, 0.035, Math.tan(a) * 0.2 * Math.cos(a)), V3(0.47 - Math.abs(a) * 0.08, 0.03, Math.tan(a) * 0.46 * Math.cos(a))]);
      addMesh(foot, taperedTube(c, 12, 8, (t) => lerp(0.032, 0.018, t)), M.goldPolished);
    }
    legs.push(leg);
  }

  // 世界坐标占用向量（避免每帧分配）
  const _H = V3(), _K = V3(), _A = V3(), _A2 = V3(), _D = V3();
  const fwd = V3(1, 0.25, 0);
  const Y = V3(0, 1, 0);
  const placeLimb = (mesh, a, b) => {
    _D.subVectors(b, a);
    const len = _D.length();
    mesh.position.copy(a).addScaledVector(_D, 0.5);
    mesh.quaternion.setFromUnitVectors(Y, _D.normalize());
    mesh.scale.set(1, len, 1);
  };

  const state = { phase: 0 };
  function update(dt, s) {
    // 踏频相位来自自行车曲柄角
    const th = s.crankAngle;
    // 上身：两次踩踏一次的轻微起伏 + 轻微左右摆动
    body.position.y = 3.5 + Math.sin(th * 2) * 0.022;
    body.rotation.z = Math.sin(th * 2 + 0.6) * 0.012;
    body.rotation.x = Math.sin(th) * 0.018;
    // 头：随节奏轻点
    head.rotation.z = Math.sin(th * 2 + 1.0) * 0.045 - 0.03;
    head.rotation.y = Math.sin(th) * 0.03;
    // 喉囊呼吸感：整体 scale 轻微变化
    beak.scale.set(1, 1 + Math.sin(th * 2 + 2.0) * 0.025, 1);
    tail.rotation.z = 0.08 + Math.sin(th * 2 + 0.4) * 0.04;
    body.updateMatrixWorld(true);

    for (const leg of legs) {
      const sSign = leg.s; // -1 左（-Z），+1 右（+Z）
      // 踏板主轴位置（世界坐标，root 局部）
      const ang = sSign > 0 ? th : th + Math.PI;
      const pPedal = V3(B.BB.x + Math.cos(ang) * B.CRANK_LEN, B.BB.y - Math.sin(ang) * B.CRANK_LEN, sSign * B.CRANK_Z);
      // 髋关节：body 局部 → 世界（root 局部）
      const Hw = body.localToWorld(V3(LEG.HIP.x, LEG.HIP.y, sSign * LEG.HIP.z));
      // 踝目标：踏板上方一点（脚掌踩在踏板上）
      _A.set(pPedal.x - 0.06, pPedal.y + 0.135, pPedal.z + sSign * 0.05);
      solveIK(Hw, _A, LEG.L1, LEG.L2, fwd, _K, _A2);
      placeLimb(leg.thigh, Hw, _K);
      placeLimb(leg.shin, _K, _A2);
      leg.knee.position.copy(_K);
      leg.ankle.position.copy(_A2);
      // 脚：跟随踏板角度 + 踝动
      const footTilt = 0.12 + Math.sin(ang) * 0.26; // 踩下去脚尖略下压
      leg.foot.position.set(pPedal.x - 0.02, pPedal.y + 0.075, pPedal.z + sSign * 0.03);
      leg.foot.rotation.set(0, 0, footTilt);
    }
  }

  return { group: root, body, head, beak, update };
}
