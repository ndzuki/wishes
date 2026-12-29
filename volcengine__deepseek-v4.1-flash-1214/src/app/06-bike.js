/* ============================================================
 * 06-bike.js — 描金珐琅自行车：车架、轮组、挡泥板、传动、鞍座、车把、车灯
 * 自行车面向 +X，车底 y = 0；传动系统在 +Z 一侧（默认镜头可见）。
 * ============================================================ */

const BIKE = {
  R: 1.12,
  REAR: V3(-1.72, 1.12, 0),
  FRONT: V3(1.72, 1.12, 0),
  BB: V3(-0.22, 1.02, 0),
  CRANK_LEN: 0.3,
  CRANK_Z: 0.24,
  RING_R: 0.33,
  RING_Z: 0.175,
  SPROCKET_R: 0.15,
  GEAR: 2.2,
  GRIP_R: V3(0.80, 2.93, 0.60),
  GRIP_L: V3(0.80, 2.93, -0.60),
  SADDLE_TOP: V3(-0.86, 2.84, 0),
  SC: V3(-0.66, 2.24, 0),
};

function addMesh(parent, geo, mat, opts = {}) {
  const m = new THREE.Mesh(geo, mat);
  if (opts.pos) m.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
  if (opts.rot) m.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
  if (opts.scale) m.scale.set(opts.scale[0], opts.scale[1], opts.scale[2]);
  if (opts.name) m.name = opts.name;
  m.castShadow = opts.cast !== false;
  m.receiveShadow = opts.recv !== false;
  parent.add(m);
  return m;
}

// 沿任意方向放置一个圆柱（从 a 到 b）
function rod(parent, a, b, radius, mat, radial = 14) {
  const A = a.isVector3 ? a : V3(...a), B = b.isVector3 ? b : V3(...b);
  const d = new THREE.Vector3().subVectors(B, A);
  const len = d.length();
  const g = new THREE.CylinderGeometry(radius, radius, len, radial, 1);
  const m = new THREE.Mesh(g, mat);
  m.position.copy(A).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize());
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}

// 沿曲线的金环（套在管件上的装饰箍）
function ringOnCurve(parent, curve, t, radius, tube, mat, radial = 8) {
  const P = curve.getPointAt(t), T = curve.getTangentAt(t);
  const g = new THREE.TorusGeometry(radius, tube, radial, 28);
  const m = new THREE.Mesh(g, mat);
  m.position.copy(P);
  m.quaternion.setFromUnitVectors(V3(0, 0, 1), T);
  m.castShadow = true;
  parent.add(m);
  return m;
}

// ---------- 轮组 ----------
function makeWheel(M) {
  const g = new THREE.Group();
  const R = BIKE.R;
  const tireR = 0.085, rimR = R - tireR;
  // 轮胎（暗色珐琅胎纹）
  addMesh(g, new THREE.TorusGeometry(rimR, tireR, 20, 128), M.tire);
  // 胎侧两道金线
  for (const z of [-0.058, 0.058]) {
    const t = addMesh(g, new THREE.TorusGeometry(rimR + 0.064, 0.011, 8, 128), M.goldPolished, { pos: [0, 0, z] });
    t.scale.z = 0.8;
  }
  // 金轮圈
  const rim = addMesh(g, new THREE.TorusGeometry(R - 0.19, 0.038, 14, 128), M.goldPolished);
  rim.scale.z = 1.55;
  // 内细金环
  addMesh(g, new THREE.TorusGeometry(R - 0.235, 0.016, 8, 128), M.goldSatin, { pos: [0, 0, 0] });
  // 镂空描金盘（alpha 镂空）
  const disc = addMesh(g, new THREE.CircleGeometry(R - 0.255, 96), M.wheelDisc, { cast: false, recv: false });
  disc.renderOrder = 1;
  // 花鼓
  addMesh(g, new THREE.CylinderGeometry(0.105, 0.105, 0.3, 20), M.goldPolished, { rot: [Math.PI / 2, 0, 0] });
  for (const z of [0.16, -0.16]) {
    addMesh(g, new THREE.SphereGeometry(0.07, 16, 12), M.rubyCrystal, { pos: [0, 0, z], scale: [1, 1, 0.7] });
    addMesh(g, new THREE.TorusGeometry(0.085, 0.018, 8, 24), M.goldPolished, { pos: [0, 0, z - Math.sign(z) * 0.015] });
  }
  return g;
}

// ---------- 挡泥板 ----------
function makeFender(M, cx, cy, r, a0, a1, width = 0.24) {
  const g = new THREE.Group();
  const curve = arcCurve(cx, cy, r, a0, a1, 0, 56);
  // 主罩板
  const band = planarBand(curve, { width, thick: 0.04, segs: 72, bev: 0.012 });
  uvMeters(band, 0.55, 1.0);
  addMesh(g, band, M.peacockVine);
  // 两侧描金滚边
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40; const a = lerp(a0, a1, t);
      const rr = r + 0.012;
      pts.push(V3(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, s * (width / 2 + 0.004)));
    }
    const c2 = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const edge = taperedTube(c2, 96, 8, (t) => 0.022 * (0.6 + 0.4 * Math.sin(Math.PI * t)) + 0.008);
    addMesh(g, edge, M.goldPolished);
  }
  // 中脊金线 + 每一段的小金珠
  const spine = [];
  for (let i = 0; i <= 40; i++) { const a = lerp(a0, a1, i / 40); spine.push(V3(cx + Math.cos(a) * (r + 0.032), cy + Math.sin(a) * (r + 0.032), 0)); }
  const sc = new THREE.CatmullRomCurve3(spine, false, 'centripetal');
  addMesh(g, taperedTube(sc, 96, 8, 0.014), M.goldPolished);
  for (let i = 1; i < 10; i++) {
    const a = lerp(a0, a1, i / 10);
    addMesh(g, new THREE.SphereGeometry(0.03, 12, 10), M.goldPolished, { pos: [cx + Math.cos(a) * (r + 0.034), cy + Math.sin(a) * (r + 0.034), 0] });
  }
  // 前后两端的金苞头
  for (const a of [a0, a1]) {
    addMesh(g, new THREE.SphereGeometry(0.05, 14, 10), M.goldPolished, { pos: [cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0], scale: [1, 1, 2.0] });
  }
  return g;
}

// ---------- 链轮（牙盘） ----------
function makeChainring(M) {
  const g = new THREE.Group();
  const R = BIKE.RING_R;
  // 外圈：带齿感的粗环
  const tor = addMesh(g, new THREE.TorusGeometry(R - 0.03, 0.032, 12, 72), M.goldPolished);
  // 齿（36 个小块）
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU;
    addMesh(g, new THREE.BoxGeometry(0.035, 0.03, 0.022), M.goldPolished, { pos: [Math.cos(a) * (R + 0.01), Math.sin(a) * (R + 0.01), 0], rot: [0, 0, a] });
  }
  // 内圈 + 五辐
  addMesh(g, new THREE.TorusGeometry(R * 0.56, 0.022, 10, 48), M.goldSatin);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    const pts = [V3(Math.cos(a) * 0.055, Math.sin(a) * 0.055, 0)];
    for (let k = 1; k <= 4; k++) { const t = k / 4; const ang = a + Math.sin(t * Math.PI) * 0.25; pts.push(V3(Math.cos(ang) * lerp(0.06, R * 0.55, t), Math.sin(ang) * lerp(0.06, R * 0.55, t), 0)); }
    addMesh(g, taperedTube(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 16, 8, (t) => 0.03 - 0.008 * Math.sin(t * Math.PI)), M.goldSatin);
  }
  // 辐条间的小宝石
  for (let i = 0; i < 5; i++) {
    const a = ((i + 0.5) / 5) * TAU + 0.3;
    addMesh(g, new THREE.OctahedronGeometry(0.045, 0), M.rubyCrystal, { pos: [Math.cos(a) * R * 0.72, Math.sin(a) * R * 0.72, 0], rot: [0.6, 0.4, a] });
  }
  // 花鼓筒
  addMesh(g, new THREE.CylinderGeometry(0.075, 0.075, 0.1, 18), M.goldPolished, { rot: [Math.PI / 2, 0, 0] });
  addMesh(g, new THREE.CylinderGeometry(0.04, 0.04, 0.34, 14), M.goldSatin, { rot: [Math.PI / 2, 0, 0] });
  return g;
}

// ---------- 链条路径 ----------
function makeChainCurve() {
  const { BB, REAR, RING_R: r1, SPROCKET_R: r2, RING_Z: z } = BIKE;
  const dir = new THREE.Vector2(REAR.x - BB.x, REAR.y - BB.y);
  const d = dir.length(); dir.normalize();
  const alpha = Math.asin((r1 - r2) / d);
  const rot = (v, a) => new THREE.Vector2(v.x * Math.cos(a) - v.y * Math.sin(a), v.x * Math.sin(a) + v.y * Math.cos(a));
  const nUp = rot(dir, -alpha), nLow = rot(dir, alpha);
  const aUp1 = Math.atan2(nUp.y, nUp.x), aLow1 = Math.atan2(nLow.y, nLow.x);
  // 链轮（前）接触点
  const P1u = new THREE.Vector2(BB.x + nUp.x * r1, BB.y + nUp.y * r1);
  const P1l = new THREE.Vector2(BB.x + nLow.x * r1, BB.y + nLow.y * r1);
  const P2u = new THREE.Vector2(REAR.x + nUp.x * r2, REAR.y + nUp.y * r2);
  const P2l = new THREE.Vector2(REAR.x + nLow.x * r2, REAR.y + nLow.y * r2);
  const pts = [];
  const push = (x, y) => pts.push(V3(x, y, z));
  // 从前链轮下切点，顺时针（经过前侧）绕到上切点：角度从 aLow1 增大到 aUp1 + 2π
  const aU = aUp1 < 0 ? aUp1 + TAU : aUp1; let aL = aLow1 < 0 ? aLow1 + TAU : aLow1;
  // 走前侧：角度递增
  const end1 = aU; // 上切点角度（在 0..2π）
  const start1 = aL;
  // 保证递增方向绕过前面（角度 0 在 +X）
  const span1 = ((end1 - start1) % TAU + TAU) % TAU;
  for (let i = 0; i <= 28; i++) { const a = start1 + (span1 * i) / 28; push(BB.x + Math.cos(a) * r1, BB.y + Math.sin(a) * r1); }
  // 上直线 → 后链轮上切点 → 绕后侧到下切点
  const aU2 = aU; let aL2 = aL;
  // 后链轮：从上切点到下切点，走外侧（角度递增）
  const span2 = ((aL2 - aU2) % TAU + TAU) % TAU;
  for (let i = 2; i <= 20; i++) { const a = aU2 + (span2 * i) / 20; push(REAR.x + Math.cos(a) * r2, REAR.y + Math.sin(a) * r2); }
  // 下直线回到起点（闭合曲线自动闭合）
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  return curve;
}

// ---------- 车架管件 ----------
function buildFrame(M, root) {
  const { BB, REAR, FRONT, SC, R } = BIKE;
  const TILE = 1.15;
  const tube = (pts, r, mat, opts = {}) => {
    const geo = tubeAlong(pts, r, { tile: opts.tile || TILE, segs: opts.segs, radial: opts.radial || 20 });
    const m = addMesh(root, geo, mat);
    return { mesh: m, curve: geo.userData.curve };
  };
  // 车架主色：绛红大马士革
  const FR = M.crimsonDamask;
  // 座管（BB → 座管簇）
  const seat = tube([[BB.x + 0.02, BB.y + 0.12, 0], [-0.38, 1.48, 0], [-0.56, 1.96, 0], [SC.x, SC.y + 0.02, 0]], (t) => lerp(0.062, 0.052, t), FR);
  // 上管（微弧）
  const top = tube([[SC.x + 0.03, SC.y + 0.02, 0], [-0.3, 2.385, 0], [0.18, 2.39, 0], [0.62, 2.33, 0], [0.965, 2.325, 0]], (t) => lerp(0.058, 0.052, t), FR);
  // 下管（粗壮弧线）
  const down = tube([[BB.x + 0.06, BB.y + 0.04, 0], [0.16, 1.385, 0], [0.56, 1.7, 0], [0.93, 1.865, 0], [1.115, 1.88, 0]], (t) => lerp(0.075, 0.062, t), FR);
  // 后上叉 / 后下叉（左右）
  for (const s of [-1, 1]) {
    tube([[SC.x - 0.01, SC.y - 0.02, s * 0.055], [-1.02, 1.84, s * 0.105], [-1.42, 1.46, s * 0.12], [REAR.x, REAR.y - 0.01, s * 0.135]], (t) => lerp(0.036, 0.026, t), FR, { segs: 30 });
    tube([[BB.x - 0.02, BB.y - 0.02, s * 0.09], [-0.72, 0.985, s * 0.145], [-1.26, 1.02, s * 0.15], [REAR.x, REAR.y - 0.01, s * 0.135]], (t) => lerp(0.04, 0.028, t), FR, { segs: 30 });
  }
  // 头管（沿转向轴）
  const htDir = V3(-0.32, 0.947, 0).normalize();
  const htBot = V3(1.16, 1.84, 0), htTop = V3(0.955, 2.45, 0);
  const htLen = htBot.distanceTo(htTop);
  const ht = addMesh(root, new THREE.CylinderGeometry(0.082, 0.09, htLen, 24), FR);
  ht.position.copy(htBot).add(htTop).multiplyScalar(0.5);
  ht.quaternion.setFromUnitVectors(V3(0, 1, 0), htDir);
  // 头管的金色箍环
  for (const t of [0.02, 0.2, 0.8, 0.98]) {
    const p = htBot.clone().lerp(htTop, t);
    const ring = addMesh(root, new THREE.TorusGeometry(0.096, 0.024, 10, 32), M.goldPolished, { pos: [p.x, p.y, p.z] });
    ring.quaternion.setFromUnitVectors(V3(0, 0, 1), htDir);
  }
  // 头管中段：徽章（金质鹈鹕浮雕 + 红宝石）
  const badgeP = htBot.clone().lerp(htTop, 0.52);
  const badge = new THREE.Group();
  badge.position.set(badgeP.x + 0.085, badgeP.y, 0);
  badge.quaternion.setFromUnitVectors(V3(0, 1, 0), htDir);
  root.add(badge);
  addMesh(badge, new THREE.CylinderGeometry(0.115, 0.115, 0.03, 28), M.goldPolished, { rot: [Math.PI / 2, 0, 0] });
  addMesh(badge, new THREE.TorusGeometry(0.115, 0.022, 10, 32), M.goldPolished);
  addMesh(badge, new THREE.TorusGeometry(0.082, 0.012, 8, 32), M.goldSatin, { pos: [0, 0, 0.018] });
  const sil = extrudeFlat(pelicanSilhouetteShape(0.155), 0.014, 0.006, 14);
  addMesh(badge, sil, M.goldSatin, { pos: [0.01, 0.0, 0.022] });
  addMesh(badge, new THREE.SphereGeometry(0.026, 12, 10), M.rubyCrystal, { pos: [-0.06, -0.015, 0.04] });

  // 五通（BB 壳）+ 金饰
  addMesh(root, new THREE.CylinderGeometry(0.105, 0.105, 0.32, 24), M.goldPolished, { pos: [BB.x, BB.y, 0], rot: [Math.PI / 2, 0, 0] });
  for (const z of [-0.13, 0.13]) addMesh(root, new THREE.TorusGeometry(0.108, 0.022, 10, 28), M.goldPolished, { pos: [BB.x, BB.y, z] });
  for (const z of [-0.165, 0.165]) addMesh(root, new THREE.SphereGeometry(0.035, 12, 10), M.emeraldCrystal, { pos: [BB.x, BB.y, z] });
  // 座管簇（接头金套 + 宝石）
  addMesh(root, new THREE.SphereGeometry(0.1, 20, 14), M.goldPolished, { pos: [SC.x + 0.02, SC.y + 0.02, 0], scale: [1.15, 1.0, 0.95] });
  addMesh(root, new THREE.TorusGeometry(0.058, 0.02, 10, 28), M.goldPolished, { pos: [SC.x + 0.005, SC.y + 0.105, 0], rot: [0, 0, 0.36] });
  addMesh(root, new THREE.OctahedronGeometry(0.05, 0), M.rubyCrystal, { pos: [SC.x + 0.095, SC.y + 0.045, 0], rot: [0, 0, 0.5] });
  // 车架各管上的金环（装饰）
  for (const [tb, ts] of [[seat, [0.3, 0.62, 0.93]], [top, [0.16, 0.5, 0.84]], [down, [0.14, 0.48, 0.84]]]) {
    for (const t of ts) ringOnCurve(root, tb.curve, t, 0.068 + (tb === down ? 0.008 : 0), 0.016, M.goldPolished);
  }
  // 下管上的小金牌（刻字）
  // 后勾爪
  for (const s of [-1, 1]) {
    const hook = addMesh(root, new THREE.CylinderGeometry(0.06, 0.06, 0.03, 16), M.goldPolished, { pos: [REAR.x, REAR.y, s * 0.14], rot: [Math.PI / 2, 0, 0] });
  }
}

// ---------- 前叉、把立、车把、握把、车铃 ----------
function buildFrontEnd(M, root) {
  const { FRONT, R } = BIKE;
  // 转向轴（贯穿头管）
  const htDir = V3(-0.32, 0.947, 0).normalize();
  const steerTop = V3(0.93, 2.5, 0), steerBot = V3(1.165, 1.805, 0);
  rod(root, steerBot, steerTop, 0.042, M.goldPolished);
  // 碗组金环
  for (const p of [steerTop.clone().addScaledVector(htDir, -0.03), steerBot.clone().addScaledVector(htDir, 0.06)]) {
    const r = addMesh(root, new THREE.TorusGeometry(0.06, 0.022, 10, 28), M.goldPolished, { pos: [p.x, p.y, p.z] });
    r.quaternion.setFromUnitVectors(V3(0, 0, 1), htDir);
  }
  // 前叉肩盖
  const crown = new THREE.Group();
  crown.position.set(1.19, 1.80, 0); crown.rotation.z = 0.33;
  root.add(crown);
  addMesh(crown, new THREE.BoxGeometry(0.13, 0.09, 0.42), M.goldPolished);
  addMesh(crown, new THREE.CylinderGeometry(0.06, 0.06, 0.46, 16), M.goldPolished, { rot: [Math.PI / 2, 0, 0], pos: [0, 0.03, 0] });
  for (const s of [-1, 1]) addMesh(crown, new THREE.SphereGeometry(0.05, 14, 10), M.goldPolished, { pos: [0, 0, s * 0.21] });
  // 前叉腿（微弧，描金尾端）
  for (const s of [-1, 1]) {
    const pts = [[1.195, 1.775, s * 0.165], [1.33, 1.55, s * 0.165], [1.52, 1.31, s * 0.165], [1.68, 1.165, s * 0.165], [FRONT.x, FRONT.y, s * 0.165]];
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => V3(...p)), false, 'centripetal');
    const geo = taperedTube(curve, 40, 18, (t) => lerp(0.048, 0.034, t));
    uvMeters(geo, 0.9, 0.5);
    addMesh(root, geo, M.crimsonDamask);
    // 叉脚金套
    addMesh(root, new THREE.SphereGeometry(0.055, 14, 10), M.goldPolished, { pos: [FRONT.x, FRONT.y, s * 0.165], scale: [1.2, 1.1, 0.8] });
    // 叉肩下的金环
    const ring = addMesh(root, new THREE.TorusGeometry(0.055, 0.018, 8, 24), M.goldPolished, { pos: [1.26, 1.65, s * 0.165] });
    ring.quaternion.setFromUnitVectors(V3(0, 0, 1), curve.getTangentAt(0.18));
    // 前挡泥板支杆
    const stay = tubeAlong([V3(FRONT.x, FRONT.y, s * 0.185), V3(1.45, 1.55, s * 0.185), V3(1.28, 2.03, s * 0.16)], 0.014, { segs: 16, radial: 8 });
    addMesh(root, stay, M.goldPolished);
  }
  // 把立：竖管 + 前伸 + 夹座
  const stemCurve = new THREE.CatmullRomCurve3([V3(0.925, 2.52, 0), V3(0.885, 2.74, 0), V3(0.9, 2.9, 0), V3(1.0, 2.985, 0), V3(1.06, 2.985, 0)], false, 'centripetal');
  addMesh(root, taperedTube(stemCurve, 40, 16, (t) => lerp(0.045, 0.04, t)), M.goldPolished);
  addMesh(root, new THREE.TorusGeometry(0.05, 0.02, 10, 24), M.goldPolished, { pos: [0.9, 2.8, 0], rot: [Math.PI / 2, 0, 0] });
  addMesh(root, new THREE.CylinderGeometry(0.058, 0.058, 0.17, 18), M.goldPolished, { pos: [1.065, 2.985, 0], rot: [Math.PI / 2, 0, 0] });
  addMesh(root, new THREE.SphereGeometry(0.06, 14, 10), M.rubyCrystal, { pos: [1.125, 2.985, 0] });

  // 车把：从夹座向两侧展开并向后掠（cruiser 燕把）
  const barCurve = (s) => new THREE.CatmullRomCurve3([
    V3(1.06, 2.985, 0), V3(1.05, 2.99, s * 0.16), V3(1.0, 2.975, s * 0.34), V3(0.92, 2.945, s * 0.48),
    V3(0.84, 2.93, s * 0.575), V3(0.78, 2.93, s * 0.625), V3(0.72, 2.93, s * 0.645),
  ], false, 'centripetal');
  for (const s of [-1, 1]) {
    const c = barCurve(s);
    const geo = taperedTube(c, 56, 16, (t) => lerp(0.045, 0.036, t));
    addMesh(root, geo, M.goldPolished);
    // 握把（墨黑祥云珐琅 + 金端帽）
    const gc = new THREE.CatmullRomCurve3([V3(0.86, 2.93, s * 0.565), V3(0.80, 2.93, s * 0.608), V3(0.75, 2.93, s * 0.635), V3(0.70, 2.93, s * 0.648)], false, 'centripetal');
    const gg = taperedTube(gc, 30, 20, (t) => 0.066 - 0.008 * Math.sin(t * Math.PI) - 0.0 * t);
    uvMeters(gg, 1.4, 1.0);
    addMesh(root, gg, M.obsidianCloud);
    // 握把金环
    for (const t of [0.06, 0.5, 0.94]) ringOnCurve(root, gc, t, 0.07, 0.013, M.goldPolished);
    // 握把末端的红宝石
    addMesh(root, new THREE.SphereGeometry(0.05, 16, 12), M.rubyCrystal, { pos: [0.688, 2.93, s * 0.652] });
    // 把上的小铃铛（只在 +Z 侧）
    if (s > 0) {
      const bell = new THREE.Group(); bell.position.set(1.0, 3.03, 0.36); root.add(bell);
      const dome = addMesh(bell, new THREE.SphereGeometry(0.085, 24, 16, 0, TAU, 0, Math.PI / 2), M.goldPolished, { pos: [0, 0.015, 0] });
      addMesh(bell, new THREE.CylinderGeometry(0.088, 0.088, 0.022, 24), M.goldSatin, { pos: [0, 0.012, 0] });
      addMesh(bell, new THREE.SphereGeometry(0.022, 10, 8), M.goldPolished, { pos: [0, 0.1, 0] });
      addMesh(bell, new THREE.CylinderGeometry(0.012, 0.012, 0.08, 8), M.goldPolished, { pos: [0.075, 0.03, 0.03], rot: [0, 0, -0.9] });
    }
  }
  // 车把中段的描金卷纹套环
  addMesh(root, new THREE.TorusGeometry(0.05, 0.016, 10, 24), M.goldSatin, { pos: [1.045, 2.985, 0.1], rot: [0, 0, 0] });
}

// ---------- 灯：前金灯 + 后红灯笼 ----------
function buildLights(M, root) {
  // 前灯（挂在叉肩前方）
  const lamp = new THREE.Group(); lamp.position.set(1.33, 1.97, 0); lamp.rotation.z = -0.18; lamp.scale.setScalar(0.78); root.add(lamp);
  addMesh(lamp, new THREE.CylinderGeometry(0.15, 0.085, 0.24, 24), M.goldPolished, { rot: [0, 0, Math.PI / 2], pos: [0.0, 0, 0] });
  addMesh(lamp, new THREE.TorusGeometry(0.155, 0.026, 12, 32), M.goldSatin, { pos: [0.12, 0, 0], rot: [0, Math.PI / 2, 0] });
  addMesh(lamp, new THREE.TorusGeometry(0.1, 0.02, 10, 28), M.goldPolished, { pos: [-0.12, 0, 0], rot: [0, Math.PI / 2, 0] });
  const lens = addMesh(lamp, new THREE.SphereGeometry(0.15, 24, 18), M.amberCrystal, { pos: [0.135, 0, 0], scale: [0.55, 1, 1], rot: [0.4, 0.3, 0] });
  addMesh(lamp, new THREE.SphereGeometry(0.035, 10, 8), M.goldPolished, { pos: [0, 0.17, 0] });
  // 灯座支架
  rod(root, V3(1.25, 1.9, 0), V3(1.31, 1.97, 0), 0.025, M.goldPolished);
  // 后灯（尾灯，红宝石）
  const tail = new THREE.Group(); tail.position.set(-2.9, 1.5, 0); tail.rotation.z = -0.5; root.add(tail);
  addMesh(tail, new THREE.CylinderGeometry(0.075, 0.05, 0.16, 20), M.goldPolished, { rot: [0, 0, Math.PI / 2] });
  addMesh(tail, new THREE.SphereGeometry(0.07, 18, 14), M.rubyCrystal, { pos: [-0.09, 0, 0], scale: [0.8, 1, 1] });
  addMesh(tail, new THREE.TorusGeometry(0.078, 0.018, 10, 24), M.goldSatin, { pos: [-0.03, 0, 0], rot: [0, Math.PI / 2, 0] });
  return { lens, tailLamp: tail };
}

// ---------- 鞍座 ----------
function buildSaddle(M, root) {
  const g = new THREE.Group();
  g.position.set(-0.82, 2.80, 0); g.rotation.z = 0.05;
  root.add(g);
  // 座管
  rod(root, V3(BIKE.SC.x - 0.04, BIKE.SC.y + 0.04, 0), V3(-0.84, 2.68, 0), 0.045, M.goldPolished);
  // 鞍座主体：放样（宽后座 → 细鼻）
  const secs = [
    { x: -0.34, y: 0.0, ry: 0.03, rz: 0.035 },
    { x: -0.30, y: 0.01, ry: 0.085, rz: 0.2 },
    { x: -0.2, y: 0.02, ry: 0.105, rz: 0.235 },
    { x: -0.05, y: 0.015, ry: 0.1, rz: 0.21 },
    { x: 0.1, y: 0.0, ry: 0.085, rz: 0.155 },
    { x: 0.24, y: -0.02, ry: 0.068, rz: 0.085 },
    { x: 0.33, y: -0.035, ry: 0.055, rz: 0.06 },
    { x: 0.37, y: -0.045, ry: 0.03, rz: 0.03 },
  ];
  const geo = loftX(secs, 28, true, true, 1.2);
  uvMeters(geo, 1.3, 1.9);
  addMesh(g, geo, M.obsidianCloud);
  // 鞍座下沿描金边（沿外缘一圈）
  const edgePts = [];
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * TAU;
    edgePts.push(V3(-0.3 + 0.03 * Math.cos(a), 0.01 - 0.02 * Math.cos(a) - 0.02, Math.sin(a) * 0.2));
  }
  // 后围一圈金珠 + 铆钉
  for (let i = 0; i < 7; i++) {
    const a = -1.05 + (i / 6) * 2.1;
    addMesh(g, new THREE.SphereGeometry(0.024, 10, 8), M.goldPolished, { pos: [-0.295, -0.025, Math.sin(a) * 0.2], scale: [1, 1, 1] });
  }
  // 后座弹簧（两只螺旋金弹簧）
  for (const s of [-1, 1]) {
    const pts = [];
    const n = 60, turns = 4.5, rr = 0.048;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU * turns;
      pts.push(V3(-0.25 + Math.cos(a) * rr, -0.08 - (i / n) * 0.17, s * 0.15 + Math.sin(a) * rr));
    }
    addMesh(g, taperedTube(new THREE.CatmullRomCurve3(pts, false), 120, 8, 0.016), M.goldPolished);
    addMesh(g, new THREE.SphereGeometry(0.04, 12, 10), M.goldPolished, { pos: [-0.25, -0.07, s * 0.15] });
    addMesh(g, new THREE.SphereGeometry(0.04, 12, 10), M.goldPolished, { pos: [-0.25, -0.26, s * 0.15] });
    // 弹簧下座连到座弓
    rod(g, V3(-0.25, -0.26, s * 0.15), V3(-0.05, -0.3, s * 0.06), 0.02, M.goldSatin);
  }
  // 座弓
  rod(g, V3(-0.24, -0.27, 0.15), V3(0.2, -0.16, 0.05), 0.022, M.goldPolished);
  rod(g, V3(-0.24, -0.27, -0.15), V3(0.2, -0.16, -0.05), 0.022, M.goldPolished);
  // 座管夹
  addMesh(g, new THREE.CylinderGeometry(0.07, 0.07, 0.08, 16), M.goldPolished, { pos: [-0.1, -0.3, 0] });
  return g;
}

// ---------- 主装配 ----------
function buildBike(M) {
  const root = new THREE.Group();
  root.name = 'bike';
  const { BB, REAR, FRONT, R } = BIKE;

  buildFrame(M, root);
  buildFrontEnd(M, root);
  const lights = buildLights(M, root);
  const saddle = buildSaddle(M, root);

  // 轮组
  const rearWheel = makeWheel(M); rearWheel.position.copy(REAR); root.add(rearWheel);
  const frontWheel = makeWheel(M); frontWheel.position.copy(FRONT); root.add(frontWheel);

  // 挡泥板
  const rearFender = makeFender(M, REAR.x, REAR.y, R + 0.085, 0.86, 3.58, 0.25);
  root.add(rearFender);
  const frontFender = makeFender(M, FRONT.x, FRONT.y, R + 0.085, 0.27, 2.3, 0.25);
  root.add(frontFender);
  // 挡泥板支杆（后）
  for (const s of [-1, 1]) {
    addMesh(root, taperedTube(new THREE.CatmullRomCurve3([V3(REAR.x, REAR.y, s * 0.2), V3(-2.35, 0.62, s * 0.19), V3(-2.82, 0.66, s * 0.14)], false, 'centripetal'), 20, 8, 0.014), M.goldPolished);
    addMesh(root, taperedTube(new THREE.CatmullRomCurve3([V3(REAR.x, REAR.y, s * 0.2), V3(-1.0, 1.62, s * 0.19), V3(-0.66, 2.08, s * 0.14)], false, 'centripetal'), 20, 8, 0.014), M.goldPolished);
  }

  // 传动：牙盘 + 曲柄 + 踏板 + 飞轮 + 链条
  const chainring = makeChainring(M);
  chainring.position.set(BB.x, BB.y, BIKE.RING_Z);
  root.add(chainring);
  // 飞轮
  const sprocket = new THREE.Group(); sprocket.position.set(REAR.x, REAR.y, BIKE.RING_Z); root.add(sprocket);
  addMesh(sprocket, new THREE.TorusGeometry(BIKE.SPROCKET_R - 0.02, 0.026, 10, 40), M.goldPolished);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; addMesh(sprocket, new THREE.BoxGeometry(0.03, 0.024, 0.02), M.goldPolished, { pos: [Math.cos(a) * (BIKE.SPROCKET_R + 0.008), Math.sin(a) * (BIKE.SPROCKET_R + 0.008), 0], rot: [0, 0, a] }); }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; addMesh(sprocket, new THREE.BoxGeometry(BIKE.SPROCKET_R * 0.8, 0.035, 0.02), M.goldSatin, { pos: [Math.cos(a) * BIKE.SPROCKET_R * 0.45, Math.sin(a) * BIKE.SPROCKET_R * 0.45, 0], rot: [0, 0, a] }); }

  // 曲柄组（绕 BB 旋转）
  const crank = new THREE.Group(); crank.position.set(BB.x, BB.y, 0); root.add(crank);
  const makeArm = (z) => {
    const arm = new THREE.Group(); arm.position.z = z; crank.add(arm);
    const cap = addMesh(arm, new THREE.CapsuleGeometry(0.04, BIKE.CRANK_LEN - 0.02, 6, 12), M.goldPolished, { pos: [BIKE.CRANK_LEN / 2, 0, 0], rot: [0, 0, Math.PI / 2] });
    cap.scale.set(1, 1, 0.72);
    // 曲柄上的小雕花环
    addMesh(arm, new THREE.TorusGeometry(0.044, 0.014, 8, 20), M.goldSatin, { pos: [BIKE.CRANK_LEN * 0.55, 0, 0], rot: [0, Math.PI / 2, 0] });
    return arm;
  };
  const armR = makeArm(BIKE.CRANK_Z);
  const armL = makeArm(-BIKE.CRANK_Z); armL.rotation.z = Math.PI;
  // 踏板（各自独立组，保持水平 + 轻微踩踏角）
  const makePedal = (parent) => {
    const p = new THREE.Group(); p.position.set(BIKE.CRANK_LEN, 0, 0); parent.add(p);
    const body = addMesh(p, new THREE.BoxGeometry(0.13, 0.055, 0.26), M.obsidianCloud);
    uvMeters(body.geometry, 0.9, 1.4);
    for (const z of [-0.135, 0.135]) {
      addMesh(p, new THREE.BoxGeometry(0.15, 0.035, 0.022), M.goldPolished, { pos: [0, 0, z] });
      addMesh(p, new THREE.SphereGeometry(0.026, 10, 8), M.emeraldCrystal, { pos: [0.085, 0, z] });
      addMesh(p, new THREE.SphereGeometry(0.026, 10, 8), M.emeraldCrystal, { pos: [-0.085, 0, z] });
    }
    addMesh(p, new THREE.CylinderGeometry(0.024, 0.024, 0.32, 10), M.goldPolished, { rot: [Math.PI / 2, 0, 0] });
    for (const x of [-0.045, 0.045]) addMesh(p, new THREE.BoxGeometry(0.016, 0.062, 0.265), M.goldSatin, { pos: [x, 0, 0] });
    return p;
  };
  const pedalR = makePedal(armR), pedalL = makePedal(armL);

  // 链条（实例化链节，沿闭合曲线滚动）
  const chainCurve = makeChainCurve();
  const chainLen = chainCurve.getLength();
  const linkCount = Math.round(chainLen / 0.075);
  const linkGeo = new THREE.BoxGeometry(0.07, 0.03, 0.03);
  const links = new THREE.InstancedMesh(linkGeo, M.goldPolished, linkCount);
  links.castShadow = false; links.receiveShadow = false;
  links.frustumCulled = false;
  root.add(links);
  const chain = { curve: chainCurve, links, count: linkCount, len: chainLen, phase: 0 };

  // 半月亮牙链罩（孔雀青藤蔓 + 金边）
  const guardPts = [];
  for (let i = 0; i <= 14; i++) { const a = lerp(2.95, -0.25, i / 14); guardPts.push(V3(BB.x + Math.cos(a) * 0.405, BB.y + Math.sin(a) * 0.405, 0)); }
  guardPts.push(V3(-0.9, 1.2, 0), V3(-1.42, 1.2, 0), V3(-1.86, 1.22, 0));
  const guardCurve = new THREE.CatmullRomCurve3(guardPts, false, 'centripetal');
  const guardGeo = planarBand(guardCurve, { width: 0.12, thick: 0.035, segs: 90, bev: 0.012 });
  uvMeters(guardGeo, 0.62, 1.0);
  const guard = addMesh(root, guardGeo, M.peacockVine, { pos: [0, 0, BIKE.RING_Z + 0.055] });
  // 链罩金边（上下各一条）
  for (const dz of [-0.066, 0.066]) {
    const pts = [];
    for (let i = 0; i <= 60; i++) { const p = guardCurve.getPointAt(i / 60); pts.push(V3(p.x, p.y, BIKE.RING_Z + 0.055 + dz)); }
    addMesh(root, taperedTube(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 110, 8, 0.017), M.goldPolished);
  }
  // 链罩末端金花 + 宝石
  addMesh(root, new THREE.SphereGeometry(0.06, 14, 12), M.goldPolished, { pos: [-1.88, 1.22, BIKE.RING_Z + 0.055], scale: [1, 1, 0.7] });
  addMesh(root, new THREE.SphereGeometry(0.034, 12, 10), M.rubyCrystal, { pos: [-1.88, 1.22, BIKE.RING_Z + 0.1] });
  // 链罩支撑杆
  rod(root, V3(-1.25, 1.07, 0.15), V3(-1.25, 1.2, BIKE.RING_Z + 0.05), 0.016, M.goldSatin);

  return {
    group: root, rearWheel, frontWheel, crank, pedalR, pedalL, chain, sprocket, chainring,
    lights, saddle,
    update(dt, s) {
      // s.speed：踩踏角速度（rad/s）
      const crankAngle = s.crankAngle;
      crank.rotation.z = -crankAngle;
      // 踏板保持水平 + 轻微踝动
      pedalR.rotation.z = crankAngle + Math.sin(crankAngle) * 0.22;
      pedalL.rotation.z = crankAngle + Math.PI + Math.sin(crankAngle + Math.PI) * 0.22 - Math.PI;
      const wheelAngle = crankAngle * BIKE.GEAR;
      rearWheel.rotation.z = -wheelAngle;
      frontWheel.rotation.z = -wheelAngle;
      sprocket.rotation.z = -wheelAngle;
      chainring.rotation.z = -crankAngle;
      // 链条滚动
      chain.phase += dt * s.speed * BIKE.RING_R / 0.075;
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), tan = new THREE.Vector3(), up = V3(0, 1, 0), scl = V3(1, 1, 1);
      const zAxis = V3(0, 0, 1);
      for (let i = 0; i < chain.count; i++) {
        const u = (i / chain.count + chain.phase / chain.count) % 1;
        const uu = u < 0 ? u + 1 : u;
        chain.curve.getPointAt(uu, pos);
        chain.curve.getTangentAt(uu, tan);
        // 链节平面保持 XY，仅绕 Z 旋转对齐切线
        const ang = Math.atan2(tan.y, tan.x);
        q.setFromAxisAngle(zAxis, ang);
        m4.compose(pos, q, scl);
        chain.links.setMatrixAt(i, m4);
      }
      chain.links.instanceMatrix.needsUpdate = true;
    },
  };
}
