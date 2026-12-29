/* ============================================================
 * 02-geo.js — 几何构建辅助：放样（loft）、截面扫掠（sweep）、圆角条带
 * ============================================================ */

// 沿 X 轴放样：sections = [{x, y, ry, rz, e?}]，e 为超椭圆指数（1=椭圆，>1 越方）
function loftX(sections, radial = 20, capStart = true, capEnd = true, subdiv = 1) {
  // 对 sections 做 Catmull-Rom 插值，得到更顺滑的轮廓
  const xs = sections.map((s, i) => i);
  const key = ['x', 'y', 'ry', 'rz', 'e'];
  const fine = [];
  const n = sections.length;
  const cr = (p0, p1, p2, p3, t) => {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  };
  for (let i = 0; i < n - 1; i++) {
    const s0 = sections[Math.max(0, i - 1)], s1 = sections[i], s2 = sections[i + 1], s3 = sections[Math.min(n - 1, i + 2)];
    const steps = Math.max(1, Math.round(subdiv * 6));
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const o = {};
      for (const K of key) {
        if (K === 'e' && s1.e === undefined && s2.e === undefined) continue;
        const v0 = s0[K] ?? 1, v1 = s1[K] ?? 1, v2 = s2[K] ?? 1, v3 = s3[K] ?? 1;
        o[K] = Math.max(K === 'e' ? 0.6 : 0.0005, cr(v0, v1, v2, v3, t));
      }
      fine.push(o);
    }
  }
  fine.push({ ...sections[n - 1] });

  const rows = fine.length;
  const pos = [], uv = [], idx = [];
  const sp = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
  for (let r = 0; r < rows; r++) {
    const s = fine[r];
    const e = s.e ?? 1;
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * TAU;
      const cy = Math.cos(a), sz = Math.sin(a);
      pos.push(s.x, (s.y || 0) + s.ry * sp(cy, e), s.rz * sp(sz, e));
      uv.push(j / radial, r / (rows - 1));
    }
  }
  const W = radial + 1;
  for (let r = 0; r < rows - 1; r++) {
    for (let j = 0; j < radial; j++) {
      const a = r * W + j, b = a + W, c = a + 1, d = b + 1;
      idx.push(a, c, b, c, d, b);
    }
  }
  // 封口
  const cap = (row, flip) => {
    const s = fine[row];
    const ci = pos.length / 3;
    pos.push(s.x, s.y || 0, 0); uv.push(0.5, row / (rows - 1));
    for (let j = 0; j < radial; j++) {
      const a = row * W + j, b = a + 1;
      if (flip) idx.push(ci, b, a); else idx.push(ci, a, b);
    }
  };
  const closedStart = fine[0].x === fine[rows - 1].x;
  if (capStart && fine[0].ry > 0.002 && !closedStart) cap(0, false);
  if (capEnd && fine[rows - 1].ry > 0.002 && !closedStart) cap(rows - 1, true);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// 沿曲线扫掠任意截面：sectionFn(t, a) 返回 [n, b]（法线/副法线方向偏移，单位：米）
// curve: THREE.Curve；segs 沿曲线分段；radial 截面一圈分段；closed 截面是否闭合
function sweepSection(curve, segs, radial, sectionFn, opts = {}) {
  const frames = curve.computeFrenetFrames(segs, !!opts.closed);
  const pos = [], uv = [], idx = [];
  const P = new THREE.Vector3();
  const rings = opts.rings || 1; // 多环截面（例如带厚度的罩板）：sectionFn 返回数组
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, P);
    const N = frames.normals[i], B = frames.binormals[i];
    const loop = radial + (opts.closed ? 0 : 0);
    const count = radial + (opts.closed ? 1 : 0);
    for (let j = 0; j < count; j++) {
      const a = j / radial;
      let n, b;
      const res = sectionFn(t, a);
      if (Array.isArray(res) && Array.isArray(res[0])) {
        // 多个环：取平均 —— 这里仅支持单环，多环请用 sweepBand
        [n, b] = res[0];
      } else {
        [n, b] = res;
      }
      pos.push(P.x + N.x * n + B.x * b, P.y + N.y * n + B.y * b, P.z + N.z * n + B.z * b);
      uv.push(a, t);
    }
  }
  const W = radial + (opts.closed ? 1 : 0);
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * W + j, b2 = a + W, c = a + 1, d = b2 + 1;
      idx.push(a, c, b2, c, d, b2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// 带厚度的弧形罩板（挡泥板）：沿曲线，截面是半圆弧带厚度的“壳”
// 返回 {outer, inner} 两个几何的数组便于双面
function sweepShell(curve, segs, opts) {
  // section: 以曲线为中心（曲线位于罩板中面），截面参数：halfSpan(弧度), radius, thick
  const { halfSpan = 1.1, radius = 0.12, thick = 0.02, radial = 12, closed = false, turn = null } = opts;
  const frames = curve.computeFrenetFrames(segs, !!closed);
  const pos = [], uv = [], idx = [];
  // 截面：外表面一圈 + 内表面一圈 + 两侧边
  // 先构造截面二维点列表（n 方向为“向上/外”，b 为侧向）—— 让罩板覆盖车轮上方：用 b 做弧方向、n 做厚度方向
  // 简化：截面是 (b, n) 平面内的弧带：b = R sin φ, n = R cos φ - R
  const section = [];
  const arc = (r, from, to, steps) => {
    const pts = [];
    for (let k = 0; k <= steps; k++) {
      const phi = lerp(from, to, k / steps);
      pts.push([r * Math.cos(phi) - radius, r * Math.sin(phi)]);
    }
    return pts;
  };
  // 外弧（从 -halfSpan 到 +halfSpan），内弧反向
  const outer = arc(radius, -halfSpan, halfSpan, radial);
  const inner = arc(radius - thick, halfSpan, -halfSpan, radial);
  const loop = outer.concat(inner);
  const L = loop.length;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const P = curve.getPointAt(t);
    const N = frames.normals[i], B = frames.binormals[i];
    for (let j = 0; j < L; j++) {
      const [n, b] = loop[j];
      pos.push(P.x + N.x * n + B.x * b, P.y + N.y * n + B.y * b, P.z + N.z * n + B.z * b);
      uv.push(j < outer.length ? j / radial * 1.0 : (L - j) / radial, t);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < L; j++) {
      const j2 = (j + 1) % L;
      const a = i * L + j, b2 = a + L, c = i * L + j2, d = b2 + (j2 - j);
      idx.push(a, c, b2, c, d, b2);
    }
  }
  if (!closed) {
    // 两端封口
    for (const end of [0, segs]) {
      const ci = pos.length / 3;
      const P = curve.getPointAt(end / segs);
      pos.push(P.x, P.y, P.z); uv.push(0.5, end / segs);
      for (let j = 0; j < L; j++) {
        const a = end * L + j, b2 = end * L + ((j + 1) % L);
        if (end === 0) idx.push(ci, b2, a); else idx.push(ci, a, b2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// 平面内圆角矩形轮廓，用于挤出成“饰框/牌匾”
function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// 鹈鹕剪影形状（侧视，面向 +X），用于金牌与尾标；原点在中心
function pelicanSilhouetteShape(s = 1) {
  const p = new THREE.Shape();
  // 简化的鹈鹕侧影：大嘴 + 喉囊 + 鼓腹 + 尾
  const X = (v) => v * s, Y = (v) => v * s;
  p.moveTo(X(0.62), Y(0.52));                    // 嘴尖
  p.quadraticCurveTo(X(0.3), Y(0.42), X(0.06), Y(0.36)); // 上喙背线
  p.quadraticCurveTo(X(-0.02), Y(0.5), X(-0.16), Y(0.46)); // 头顶
  p.quadraticCurveTo(X(-0.3), Y(0.4), X(-0.36), Y(0.16)); // 后颈
  p.quadraticCurveTo(X(-0.56), Y(0.12), X(-0.7), Y(0.22)); // 尾
  p.quadraticCurveTo(X(-0.52), Y(0.0), X(-0.36), Y(-0.08)); // 尾下
  p.quadraticCurveTo(X(-0.3), Y(-0.36), X(0.0), Y(-0.36)); // 腹
  p.quadraticCurveTo(X(0.26), Y(-0.34), X(0.3), Y(-0.12)); // 胸口
  p.quadraticCurveTo(X(0.26), Y(0.1), X(0.06), Y(0.2));  // 颈前
  p.quadraticCurveTo(X(0.32), Y(0.2), X(0.62), Y(0.2)); // 喉囊底
  p.quadraticCurveTo(X(0.56), Y(0.4), X(0.62), Y(0.52)); // 回到嘴尖
  return p;
}

// 变半径管：沿曲线扫掠，半径随 t 变化（radiusFn(t) → r），可椭圆化
function taperedTube(curve, segs, radial, radiusFn, opts = {}) {
  const frames = curve.computeFrenetFrames(segs, false);
  const pos = [], uv = [], idx = [];
  const P = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, P);
    const N = frames.normals[i], B = frames.binormals[i];
    const r = typeof radiusFn === 'function' ? radiusFn(t) : radiusFn;
    const rn = opts.flat ? r : r, rb = opts.flat ? r * opts.flat : r;
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * TAU;
      const cn = Math.cos(a) * rn, sb = Math.sin(a) * rb;
      pos.push(P.x + N.x * cn + B.x * sb, P.y + N.y * cn + B.y * sb, P.z + N.z * cn + B.z * sb);
      uv.push(j / radial, t);
    }
  }
  const W = radial + 1;
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) {
    const a = i * W + j, b = a + W, c = a + 1, d = b + 1;
    idx.push(a, c, b, c, d, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// 带状扫掠（挡泥板 / 丝带 / 支架）：截面为圆角矩形，侧向向量固定为 side（默认 Z 轴）
// curve 必须位于与 side 垂直的平面内（如 XY 平面）。
// opts: { width, thick, segs, side: Vector3, taperFn(t)->0..1, edge: 倒角圆角分段 }
function planarBand(curve, opts) {
  const { width = 0.08, thick = 0.012, segs = 48, bev = 0.003 } = opts;
  const side = (opts.side || V3(0, 0, 1)).clone().normalize();
  // 圆角矩形截面（局部坐标：u 沿 side，v 沿“厚度法向”）
  const hw = width / 2, ht = thick / 2;
  const b = Math.min(bev, ht * 0.9, hw * 0.5);
  const sec = [];
  const corner = (cu, cv, a0) => { for (let k = 0; k <= 2; k++) { const a = a0 + (k / 2) * Math.PI / 2; sec.push([cu + Math.cos(a) * b, cv + Math.sin(a) * b]); } };
  // 逆时针（u 右，v 上）
  corner(hw - b, -ht + b, -Math.PI / 2); // 右下角起
  corner(hw - b, ht - b, 0);
  corner(-hw + b, ht - b, Math.PI / 2);
  corner(-hw + b, -ht + b, Math.PI);
  const L = sec.length;
  const pos = [], uv = [], idx = [];
  const P = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, P);
    curve.getTangentAt(t, T);
    N.crossVectors(side, T).normalize(); // 厚度方向（垂直于带面）
    const sc = opts.taperFn ? opts.taperFn(t) : 1;
    for (let j = 0; j < L; j++) {
      const [u, v] = sec[j];
      const uu = u, vv = v * sc;
      pos.push(P.x + side.x * vv + N.x * uu, P.y + side.y * vv + N.y * uu, P.z + side.z * vv + N.z * uu);
      uv.push(t, j / L);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < L; j++) {
    const j2 = (j + 1) % L;
    const a = i * L + j, b2 = a + L, c = i * L + j2, d = b2 + (j2 - j);
    idx.push(a, c, b2, c, d, b2);
  }
  // 端面
  for (const end of [0, segs]) {
    const ci = pos.length / 3;
    const P0 = curve.getPointAt(end / segs);
    pos.push(P0.x, P0.y, P0.z); uv.push(end / segs, 0.5);
    for (let j = 0; j < L; j++) {
      const a = end * L + j, b2 = end * L + ((j + 1) % L);
      if (end === 0) idx.push(ci, b2, a); else idx.push(ci, a, b2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// 圆盘弧线（XY 平面）：中心 (cx,cy)，半径 r，从 a0 到 a1（弧度，逆时针为正）
function arcCurve(cx, cy, r, a0, a1, z = 0, n = 48) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = lerp(a0, a1, i / n);
    pts.push(V3(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z));
  }
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  return c;
}

// 一片羽毛：2D 叶形（原点在羽根，沿 +X 方向伸出，长 len，宽 wid），返回 Shape
function featherShape(len, wid, curl = 0.0) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(len * 0.25, wid * 0.75 + curl, len * 0.7, wid * 0.62 + curl * 1.4, len, curl * 1.2);
  s.bezierCurveTo(len * 0.72, -wid * 0.42 + curl * 1.2, len * 0.28, -wid * 0.55 + curl * 0.4, 0, 0);
  return s;
}

// 挤出 2D 形状为带圆角的薄片（厚度 thick，居中于 z=0 平面），再摆到 pos/rot
function extrudeFlat(shape, thick = 0.012, bevel = 0.004, curveSegments = 10) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: thick, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments,
  });
  g.translate(0, 0, -thick / 2);
  return g;
}

// UV 按世界尺度缩放：把 0..1 的 uv 乘成“贴图周期数”
function uvMeters(geo, uSpan, vSpan) {
  const uv = geo.attributes.uv;
  if (!uv) return geo;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uSpan, uv.getY(i) * vSpan);
  uv.needsUpdate = true;
  return geo;
}
// 把几何体在 z 方向镜像一份并合并（左右对称件）
function mirrorZ(geo) {
  const g = geo.clone();
  g.applyMatrix4(new THREE.Matrix4().makeScale(1, 1, -1));
  // 镜像后绕序翻转，修正索引
  const idx = g.index;
  if (idx) { for (let i = 0; i < idx.count; i += 3) { const t = idx.getX(i + 1); idx.setX(i + 1, idx.getX(i + 2)); idx.setX(i + 2, t); } idx.needsUpdate = true; }
  g.computeVertexNormals();
  return g;
}
// 沿折线扫掠的变半径管（圆滑）
function tubeAlong(pts, radius, opts = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : V3(p[0], p[1], p[2]))), false, 'centripetal', opts.tension ?? 0.5);
  const segs = opts.segs || Math.max(16, Math.round(curve.getLength() * 24));
  const radial = opts.radial || 16;
  const g = taperedTube(curve, segs, radial, radius, { flat: opts.flat });
  const len = curve.getLength();
  const rmax = typeof radius === 'function' ? Math.max(radius(0), radius(0.5), radius(1)) : radius;
  uvMeters(g, len / (opts.tile || 1.1), (TAU * rmax) / (opts.tile || 1.1));
  g.userData = { curve, length: len };
  return g;
}
