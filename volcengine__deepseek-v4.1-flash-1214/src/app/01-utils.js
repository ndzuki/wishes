/* ============================================================
 * 01-utils.js — 数学小工具、程序化纹样、程序化贴图
 * 全部挂在全局 GOLD 命名空间下，构建时按文件名顺序拼接为一个 IIFE。
 * ============================================================ */

// ---------- 数学 ----------
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// 确定性随机数（mulberry32）：保证每次打开页面星尘、花朵、飘带位置一致
function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 沿 y 轴旋转的变换矩阵
function rotY(angle) {
  return new THREE.Matrix4().makeRotationY(angle);
}
function mat(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  return new THREE.Matrix4().compose(
    V3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    V3(sx, sy, sz)
  );
}

// 合并若干 BufferGeometry（快速工具，避免依赖 examples 里的 BufferGeometryUtils）
function mergeGeos(geos) {
  const list = geos.filter(Boolean).map((g) => (g.index ? g.toNonIndexed() : g));
  let total = 0;
  for (const g of list) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const hasUv = list.every((g) => g.attributes.uv);
  const uv = hasUv ? new Float32Array(total * 2) : null;
  let o = 0;
  for (const g of list) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array.subarray(0, n * 3), o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array.subarray(0, n * 3), o * 3);
    if (hasUv) uv.set(g.attributes.uv.array.subarray(0, n * 2), o * 2);
    o += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (hasUv) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}

// 对几何体做矩阵变换后返回（不修改原几何）
function geoAt(geo, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const g = geo.clone();
  g.applyMatrix4(mat(x, y, z, rx, ry, rz, sx, sy, sz));
  return g;
}
// 直接对几何体应用 (position, rotation, scale) 及可选父矩阵
function place(geo, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], parent = null) {
  const m = mat(pos[0], pos[1], pos[2], rot[0], rot[1], rot[2], scale[0], scale[1], scale[2]);
  if (parent) m.premultiply(parent);
  geo.applyMatrix4(m);
  return geo;
}

// ---------- 程序化纹样（无 SVG，全用 Canvas 2D 绘制） ----------

// 在二维仿射变换 (a,b,c,d,e,f) 下把绘制函数画到 main + 镜像副本上，得到完全对称的描花
function symDraw(ctx, W, H, fn, mode = 'x') {
  const passes = [];
  if (mode === 'x') passes.push([-1, 0, 0, 1, W, 0]);           // 左右镜像
  else if (mode === 'y') passes.push([1, 0, 0, -1, 0, H]);     // 上下镜像
  else if (mode === 'xy') passes.push([-1, 0, 0, 1, W, 0], [1, 0, 0, -1, 0, H], [-1, 0, 0, -1, W, H]); // 四向
  const run = () => fn(ctx);
  run();
  for (const p of passes) {
    ctx.save();
    ctx.transform(p[0], p[1], p[2], p[3], p[4], p[5]);
    run();
    ctx.restore();
  }
}

// 卷草纹（莨苕叶卷）：从 (x,y) 沿 dir 方向生长，scale 控制大小，flip 控制卷曲方向
function drawScroll(ctx, x, y, s, dir, flip = 1, curl = 0.78, px = null) {
  const d = dir * flip;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(d * s, s * flip);
  // px：期望的贴图像素线宽。按当前变换矩阵换算成用户单位，避免 lineWidth 被 scale 放大成一片金
  if (px !== null) { const m = ctx.getTransform(); ctx.lineWidth = px / Math.max(1e-6, Math.hypot(m.a, m.b)); }
  // 主茎：一段渐紧的螺旋
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(0.5, -0.06, 0.95, -0.42, 0.9, -0.82);
  ctx.bezierCurveTo(0.86, -1.12, 0.5, -1.2, 0.42, -0.95);
  ctx.bezierCurveTo(0.36, -0.74, 0.58, -0.68, 0.64, -0.82);
  ctx.stroke();
  // 二级小卷
  ctx.beginPath();
  ctx.moveTo(0.52, -0.62);
  ctx.bezierCurveTo(0.9, -0.58, 1.12, -0.3, 1.02, -0.06);
  ctx.bezierCurveTo(0.96, 0.06, 0.8, 0.04, 0.84, -0.1);
  ctx.stroke();
  // 叶尖
  ctx.beginPath();
  ctx.moveTo(0.1, -0.04);
  ctx.quadraticCurveTo(0.3, -0.5 * curl, 0.02 - 0.2, -0.78);
  ctx.quadraticCurveTo(0.14, -0.36, -0.02, -0.02);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// 鸢尾花饰（fleur-de-lis 变体）
function drawFleur(ctx, x, y, s, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  // 中央花瓣
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-0.42, -0.5, -0.3, -1.25, 0, -1.7);
  ctx.bezierCurveTo(0.3, -1.25, 0.42, -0.5, 0, 0);
  ctx.fill();
  // 侧瓣
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, -0.05);
    ctx.bezierCurveTo(sx * 0.2, -0.55, sx * 0.95, -0.8, sx * 1.05, -0.35);
    ctx.bezierCurveTo(sx * 1.1, -0.05, sx * 0.78, 0.12, sx * 0.7, -0.14);
    ctx.bezierCurveTo(sx * 0.66, -0.32, sx * 0.48, -0.3, sx * 0.36, -0.1);
    ctx.closePath();
    ctx.fill();
  }
  // 束带
  ctx.fillRect(-0.52, 0.06, 1.04, 0.16);
  ctx.beginPath();
  ctx.moveTo(-0.16, 0.22);
  ctx.bezierCurveTo(-0.3, 0.6, -0.12, 0.85, 0, 1.05);
  ctx.bezierCurveTo(0.12, 0.85, 0.3, 0.6, 0.16, 0.22);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// 小花：n 瓣
function drawRosette(ctx, x, y, r, n = 8, fill = true) {
  ctx.save();
  ctx.translate(x, y);
  for (let i = 0; i < n; i++) {
    ctx.save();
    ctx.rotate((i / n) * TAU);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-r * 0.36, -r * 0.35, -r * 0.3, -r, 0, -r);
    ctx.bezierCurveTo(r * 0.3, -r, r * 0.36, -r * 0.35, 0, 0);
    if (fill) ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

// 菱形（风筝形）宝石框线
function drawLozenge(ctx, x, y, w, h) {
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x - w, y);
  ctx.closePath();
  ctx.stroke();
}

// 转角卷草组合：画在 (0,0) 为角的 n×n 区域内（向右下展开）
function cornerMotif(ctx, x, y, s, mirrorX, mirrorY) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(mirrorX ? -1 : 1, mirrorY ? -1 : 1);
  drawScroll(ctx, 0.02 * s, 0.86 * s, 0.5 * s, 1, 1);
  drawScroll(ctx, 0.86 * s, 0.02 * s, 0.5 * s, 1, 1);
  ctx.restore();
}

// 生成 Canvas 贴图并设置各向异性
function canvasTexture(w, h, draw, opts = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.encoding = opts.linear ? THREE.LinearEncoding : THREE.sRGBEncoding;
  t.anisotropy = opts.aniso || 8;
  if (opts.repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  t.needsUpdate = true;
  return t;
}

// 在深色底上用“打光 + 压黑”的方式生成法线贴图（bump → normal）
function heightToNormal(srcCanvas, strength = 2.0) {
  const w = srcCanvas.width, h = srcCanvas.height;
  const sctx = srcCanvas.getContext('2d');
  const src = sctx.getImageData(0, 0, w, h).data;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const out = ctx.createImageData(w, h);
  const H = (x, y) => {
    x = (x + w) % w; y = (y + h) % h;
    return (src[(y * w + x) * 4] / 255) * 0.299 + (src[(y * w + x) * 4 + 1] / 255) * 0.587 + (src[(y * w + x) * 4 + 2] / 255) * 0.114;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (H(x - 1, y) - H(x + 1, y)) * strength;
      const dy = (H(x, y - 1) - H(x, y + 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      out.data[i] = ((dx / len) * 0.5 + 0.5) * 255;
      out.data[i + 1] = ((dy / len) * 0.5 + 0.5) * 255;
      out.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      out.data[i + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

// 颜色线性空间插值用
function srgb(hex) { return new THREE.Color(hex); }

function tick(n) { if (typeof window.__markTick === 'function') window.__markTick(n); }
