// =============================================================================
// 程序化贴图工厂 —— 赛博朋克鹈鹕骑车（Cyber Pelican Rider）
//
// 设计要点：
//   1. 所有贴图都由 Canvas 2D 现场绘制，不加载任何外部图片 / 字体 / 网络资源；
//   2. 所有随机绘制都走 seed 化的 mulberry32，同一份参数每次生成结果完全一致；
//   3. 需要平铺的贴图（路面 / 人行道 / 屋顶 / 噪点 / 网格）在绘制时做环绕处理，
//      保证左右、上下边缘像素可以无缝对接；
//   4. 贴图统一由 TextureFactory 创建并缓存，colorSpace / wrap / anisotropy 在
//      创建时一次性配置好，调用方只需要拿 THREE.Texture 即可。
//
// 导出 API：
//   - class TextureFactory        贴图工厂（内部 cache，同一 key 只生成一次）
//   - createTextureFactory(r)     便捷创建函数
//   - mulberry32(seed)            确定性伪随机数生成器
// =============================================================================

import * as THREE from 'three';

const TAU = Math.PI * 2;
// 只使用系统通用字体，避免依赖任何外部字体文件（也就没有网络请求）
const FONT_STACK = 'Impact, "Arial Black", "Helvetica Neue", system-ui, sans-serif';
const MONO_STACK = 'ui-monospace, "SFMono-Regular", Consolas, "DejaVu Sans Mono", monospace';

// 赛博朋克主色板（与 config.js 中的 PALETTE_HEX 对齐）
const NEON = {
  cyan: '#5ee7ff',
  magenta: '#ff2fb3',
  purple: '#a86bff',
  amber: '#ffcf6b',
  orange: '#ff7a3d',
  red: '#ff3b5c',
  green: '#53ffb0',
  blue: '#3d7bff',
  white: '#e8f6ff',
  ink: '#07060f',
};

// -----------------------------------------------------------------------------
// 一、确定性随机与数值工具
// -----------------------------------------------------------------------------

/** mulberry32：确定性 32 位 PRNG。同 seed 序列完全一致，保证程序化贴图可复现。 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a 字符串哈希：把参数拼成稳定的 uint32 seed。 */
function hashString(str) {
  const s = String(str);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * 带常用辅助方法的随机源（内部仍是 mulberry32）。
 * 返回的函数本身可直接调用 rng()，同时挂着 range/int/pick/chance 等便捷方法。
 */
function makeRng(seed) {
  const next = mulberry32(seed >>> 0);
  const rng = () => next();
  rng.next = next;
  rng.range = (a, b) => a + (b - a) * next();
  rng.int = (a, b) => a + Math.floor(next() * (b - a + 1));
  rng.pick = (arr) => arr[Math.floor(next() * arr.length)];
  rng.chance = (p) => next() < p;
  return rng;
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

/** 解析 #rgb / #rrggbb / rgb() 颜色，异常时回退白色。 */
function hexToRgb(hex) {
  const s = String(hex == null ? '' : hex).trim();
  let m = /^#([0-9a-f]{3})$/i.exec(s);
  if (m) {
    const v = m[1];
    return {
      r: parseInt(v[0] + v[0], 16),
      g: parseInt(v[1] + v[1], 16),
      b: parseInt(v[2] + v[2], 16),
    };
  }
  m = /^#([0-9a-f]{6})$/i.exec(s);
  if (m) {
    const v = parseInt(m[1], 16);
    return { r: (v >> 16) & 255, g: (v >> 8) & 255, b: v & 255 };
  }
  m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(s);
  if (m) return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]) };
  return { r: 255, g: 255, b: 255 };
}

/** 生成 rgba() 字符串（alpha 会被裁剪到 0..1）。 */
function rgba(hex, alpha) {
  const c = hexToRgb(hex);
  const a = clamp(Number(alpha), 0, 1);
  return `rgba(${c.r},${c.g},${c.b},${a})`;
}

/** 提亮 / 压暗一个颜色。t > 0 提亮，t < 0 压暗（范围 -1..1）。 */
function shade(hex, t) {
  const c = hexToRgb(hex);
  const f = (v) => clamp255(Math.round(t < 0 ? v * (1 + t) : v + (255 - v) * t));
  return `rgb(${f(c.r)},${f(c.g)},${f(c.b)})`;
}

/** 两个颜色线性混合，返回 rgb() 字符串。 */
function mixRgb(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const k = clamp(Number(t), 0, 1);
  const f = (x, y) => Math.round(x + (y - x) * k);
  return `rgb(${f(ca.r, cb.r)},${f(ca.g, cb.g)},${f(ca.b, cb.b)})`;
}

// -----------------------------------------------------------------------------
// 二、Canvas 与噪声 / 平铺绘制工具
// -----------------------------------------------------------------------------

/** 创建画布：浏览器用 document，Worker 环境回退 OffscreenCanvas。 */
function createCanvas(w, h) {
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  throw new Error('[textures] 当前环境缺少 Canvas 2D（需要 document 或 OffscreenCanvas）');
}

/**
 * 可平铺的周期性 value noise。
 * 返回 f(x, y, octaves, base)：x/y 取 [0,1) 的归一化坐标，晶格索引自动环绕，
 * 因此生成的大/中/小尺度噪声天然左右上下无缝。
 */
function makePeriodicNoise(seed) {
  const rand = mulberry32(seed >>> 0);
  const cache = new Map();
  const lattice = (n) => {
    let arr = cache.get(n);
    if (!arr) {
      arr = new Float32Array(n * n);
      for (let i = 0; i < arr.length; i++) arr[i] = rand();
      cache.set(n, arr);
    }
    return arr;
  };
  const value = (arr, n, x, y) => {
    const fx = x * n;
    const fy = y * n;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const tx = fx - ix;
    const ty = fy - iy;
    const x0 = ((ix % n) + n) % n;
    const y0 = ((iy % n) + n) % n;
    const x1 = (x0 + 1) % n;
    const y1 = (y0 + 1) % n;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const v00 = arr[y0 * n + x0];
    const v10 = arr[y0 * n + x1];
    const v01 = arr[y1 * n + x0];
    const v11 = arr[y1 * n + x1];
    return (v00 * (1 - sx) + v10 * sx) * (1 - sy) + (v01 * (1 - sx) + v11 * sx) * sy;
  };
  return (x, y, octaves = 4, base = 4) => {
    let amp = 1;
    let sum = 0;
    let norm = 0;
    let n = base;
    for (let o = 0; o < octaves; o++) {
      sum += value(lattice(n), n, x, y) * amp;
      norm += amp;
      amp *= 0.5;
      n *= 2;
    }
    return sum / norm;
  };
}

/** 逐像素填充：fn 返回 [r,g,b] 或 [r,g,b,a]。 */
function fillPixels(ctx, w, h, fn) {
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const c = fn(x, y);
      d[i] = c[0];
      d[i + 1] = c[1];
      d[i + 2] = c[2];
      d[i + 3] = c.length > 3 ? c[3] : 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/** 叠加细颗粒噪点（会消耗 rng，注意调用顺序以保证确定性）。 */
function addGrain(ctx, w, h, rng, strength = 10) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rng() - 0.5) * strength;
    d[i] = clamp255(d[i] + n);
    d[i + 1] = clamp255(d[i + 1] + n);
    d[i + 2] = clamp255(d[i + 2] + n);
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * 平铺绘制：把同一段矢量绘制做 3x3 次偏移复制。
 * 跨越画布边缘的元素会在对侧补出副本，拼接后自然无缝。
 * 注意：draw 内部不要再消耗 rng，随机值应提前算好并闭包传入。
 */
function tileDraw(ctx, w, h, draw) {
  for (let ox = -1; ox <= 1; ox++) {
    for (let oy = -1; oy <= 1; oy++) {
      ctx.save();
      ctx.translate(ox * w, oy * h);
      draw(ctx);
      ctx.restore();
    }
  }
}

/** 只在水平方向做平铺复制（远景天际线等横向循环贴图用）。 */
function tileX(ctx, w, draw) {
  for (let ox = -1; ox <= 1; ox++) {
    ctx.save();
    ctx.translate(ox * w, 0);
    draw(ctx);
    ctx.restore();
  }
}

/** 圆角矩形路径（自己实现，避免依赖 ctx.roundRect 的兼容性）。 */
function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** 按最大宽度自适应字号；返回最终字号。 */
function fitFontSize(ctx, text, maxWidth, startSize, { weight = 'bold', family = FONT_STACK, min = 10 } = {}) {
  let size = startSize;
  for (let i = 0; i < 48 && size > min; i++) {
    ctx.font = `${weight} ${Math.round(size)}px ${family}`;
    if (ctx.measureText(String(text)).width <= maxWidth) break;
    size *= 0.94;
  }
  return Math.max(min, size);
}

/** 横向扫描线（CRT 质感），直接乘暗底色。 */
function drawScanlines(ctx, w, h, { gap = 4, alpha = 0.1 } = {}) {
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = `rgba(0,0,0,${alpha})`;
  for (let y = 0; y < h; y += gap) ctx.fillRect(0, y, w, 1.4);
  ctx.restore();
}

/** 简易条码装饰。 */
function drawBarcode(ctx, x, y, w, h, rng, color = '#cfe9ff') {
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(x, y, w, h);
  let cx = x + 5;
  while (cx < x + w - 5) {
    const bw = 1 + Math.floor(rng() * 4);
    ctx.fillStyle = rgba(color, 0.45 + rng() * 0.5);
    ctx.fillRect(cx, y + 4, bw, h - 8);
    cx += bw + 1 + Math.floor(rng() * 3);
  }
}

/** 霓虹胶囊标签（左侧带高亮色条）。 */
function drawPill(ctx, text, x, y, { color = NEON.cyan, color2 = NEON.magenta, size = 22, align = 'left' } = {}) {
  ctx.save();
  ctx.font = `600 ${Math.round(size)}px ${MONO_STACK}`;
  const tw = ctx.measureText(String(text)).width;
  const padX = size * 0.62;
  const h = size * 1.75;
  const x0 = align === 'center' ? x - tw / 2 - padX : x;
  ctx.fillStyle = rgba(color, 0.16);
  ctx.fillRect(x0, y - h / 2, tw + padX * 2, h);
  ctx.strokeStyle = rgba(color, 0.7);
  ctx.lineWidth = 2;
  ctx.strokeRect(x0 + 1, y - h / 2 + 1, tw + padX * 2 - 2, h - 2);
  ctx.fillStyle = color2;
  ctx.fillRect(x0, y - h / 2, Math.max(3, size * 0.16), h);
  ctx.fillStyle = shade(color, 0.25);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(text), x0 + padX, y + 1);
  ctx.restore();
}

/** 黄黑警示斜纹（自动裁剪到指定矩形，磨损位置由传入的 rng 决定）。 */
function drawHazardStripes(ctx, x, y, w, h, rng, { color = NEON.amber, dark = '#0d0a06', bar = 26 } = {}) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = dark;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  for (let i = -h - w; i < w + h; i += bar * 2) {
    ctx.beginPath();
    ctx.moveTo(x + i, y + h);
    ctx.lineTo(x + i + bar, y + h);
    ctx.lineTo(x + i + bar + h, y);
    ctx.lineTo(x + i + h, y);
    ctx.closePath();
    ctx.fill();
  }
  // 表面磨损
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  const n = Math.floor((w * h) / 260);
  for (let i = 0; i < n; i++) ctx.fillRect(x + rng() * w, y + rng() * h, 2, 1);
  ctx.restore();
}

// -----------------------------------------------------------------------------
// 三、楼宇立面（颜色贴图 + 自发光贴图，成对生成以保证窗格完全对齐）
// -----------------------------------------------------------------------------

// 6 个明显不同的立面变体：窗格密度、冷暖比例、亮灯率、竖向霓虹条都不同
const FACADE_VARIANTS = [
  { cols: 6, rows: 8, winW: 0.62, winH: 0.58, lit: 0.46, warm: 0.16, mag: 0.10, pur: 0.10, green: 0.05, wallA: '#0b0a12', wallB: '#1a1624', strip: 1, blinds: 0.55 },
  { cols: 5, rows: 7, winW: 0.68, winH: 0.52, lit: 0.32, warm: 0.42, mag: 0.08, pur: 0.08, green: 0.02, wallA: '#0d0a10', wallB: '#20161a', strip: 0, blinds: 0.72 },
  { cols: 8, rows: 10, winW: 0.58, winH: 0.62, lit: 0.55, warm: 0.10, mag: 0.16, pur: 0.14, green: 0.06, wallA: '#080a14', wallB: '#161c2e', strip: 1, blinds: 0.34 },
  { cols: 4, rows: 6, winW: 0.74, winH: 0.62, lit: 0.24, warm: 0.50, mag: 0.06, pur: 0.12, green: 0.06, wallA: '#0e0b10', wallB: '#231b22', strip: 0, blinds: 0.8 },
  { cols: 6, rows: 9, winW: 0.60, winH: 0.50, lit: 0.38, warm: 0.20, mag: 0.10, pur: 0.10, green: 0.10, wallA: '#091009', wallB: '#13201a', strip: 1, blinds: 0.5 },
  { cols: 7, rows: 9, winW: 0.64, winH: 0.56, lit: 0.50, warm: 0.12, mag: 0.12, pur: 0.12, green: 0.04, wallA: '#090b12', wallB: '#121b2b', strip: 1, blinds: 0.45 },
];

/** 按变体权重挑一个窗户灯光颜色（tint 作为建筑主题色参与混色）。 */
function pickWindowColor(rng, spec, tint) {
  if (rng() < 0.16) return tint;
  const q = rng();
  let acc = spec.warm;
  if (q < acc) return rng() < 0.5 ? '#ffcf6b' : '#ffb347';
  acc += spec.mag;
  if (q < acc) return rng() < 0.5 ? '#ff2fb3' : '#ff77c8';
  acc += spec.pur;
  if (q < acc) return rng() < 0.5 ? '#a86bff' : '#c9a6ff';
  acc += spec.green;
  if (q < acc) return '#53ffb0';
  return rng() < 0.5 ? '#bff2ff' : '#8fd9ff';
}

/** 亮窗（颜色贴图）：玻璃渐变 + 室内光核 + 百叶 / 窗帘 / 家具剪影。 */
function paintLitWindowA(ctx, p) {
  const { x, y, w, h, color } = p;
  // 窗洞凹槽
  ctx.fillStyle = '#05050a';
  roundRect(ctx, x - 4, y - 4, w + 8, h + 8, 2.5);
  ctx.fill();
  // 玻璃底色：顶部偏暗、中部最亮、底部压暗，模拟室内顶灯照明
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, shade(color, -0.5));
  g.addColorStop(0.16, shade(color, -0.12));
  g.addColorStop(0.55, color);
  g.addColorStop(1, shade(color, -0.62));
  ctx.fillStyle = g;
  roundRect(ctx, x, y, w, h, 1.5);
  ctx.fill();
  // 室内光核（让窗户有“亮起来”的层次）
  const cx = x + w * p.coreX;
  const cy = y + h * p.coreY;
  const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.9);
  rg.addColorStop(0, `rgba(255,255,255,${0.14 + p.core * 0.22})`);
  rg.addColorStop(0.4, rgba(color, 0.3));
  rg.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = rg;
  ctx.fillRect(x, y, w, h);
  // 顶部灯管
  if (p.fixture) {
    const fh = Math.max(1.2, h * 0.028);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(x + w * 0.1, y + Math.max(1, h * 0.03), w * 0.8, fh);
    ctx.fillStyle = rgba(color, 0.35);
    ctx.fillRect(x + w * 0.06, y + Math.max(1, h * 0.03) + fh, w * 0.88, Math.max(1, h * 0.02));
  }
  // 家具 / 人影剪影
  if (p.furniture) {
    ctx.fillStyle = 'rgba(7,5,12,0.55)';
    ctx.fillRect(x + w * 0.06, y + h * 0.72, w * (0.5 + p.furn * 0.4), h * 0.12);
    const fx = x + w * (0.2 + p.furn * 0.5);
    ctx.beginPath();
    ctx.arc(fx, y + h * 0.66, Math.max(1.2, w * 0.055), 0, TAU);
    ctx.fill();
    ctx.fillRect(fx - w * 0.05, y + h * 0.7, w * 0.1, h * 0.16);
  }
  // 百叶窗（半闭状态由 blindClosed 控制）
  if (p.blinds) {
    const step = h / (p.blindCount + 1);
    const lineH = Math.max(1, step * 0.32);
    for (let i = 1; i <= p.blindCount; i++) {
      const ly = y + step * i;
      ctx.fillStyle = `rgba(4,3,8,${0.26 + p.blindClosed * 0.42})`;
      ctx.fillRect(x, ly, w, lineH);
      ctx.fillStyle = `rgba(255,255,255,${0.05 + p.blindClosed * 0.04})`;
      ctx.fillRect(x, ly + lineH, w, 1);
    }
  }
  // 窗帘
  if (p.curtain) {
    const cw = w * (0.22 + p.curtainAmt * 0.3);
    const cx0 = p.curtainSide > 0 ? x + w - cw : x;
    const cg = ctx.createLinearGradient(cx0, 0, cx0 + cw, 0);
    cg.addColorStop(0, rgba(color, 0.1));
    cg.addColorStop(0.5, 'rgba(8,6,14,0.62)');
    cg.addColorStop(1, 'rgba(8,6,14,0.35)');
    ctx.fillStyle = cg;
    ctx.fillRect(cx0, y, cw, h);
  }
  // 玻璃反光（斜向淡色多边形）
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = 'rgba(190,230,255,0.045)';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.05, y + h);
  ctx.lineTo(x + w * 0.5, y);
  ctx.lineTo(x + w * 0.72, y);
  ctx.lineTo(x + w * 0.27, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  // 窗框高光
  ctx.strokeStyle = rgba(p.frameColor, 0.55);
  ctx.lineWidth = 1.5;
  roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 1);
  ctx.stroke();
}

/** 亮窗（自发光贴图）：只保留窗格本身的亮部，楼体保持全黑。 */
function paintLitWindowE(ctx, p) {
  const { x, y, w, h, color } = p;
  const near = mixRgb(color, '#ffffff', 0.4);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, shade(color, -0.1));
  g.addColorStop(0.35, near);
  g.addColorStop(1, shade(color, -0.5));
  ctx.fillStyle = g;
  roundRect(ctx, x, y, w, h, 1.5);
  ctx.fill();
  // 室内光核
  const cx = x + w * p.coreX;
  const cy = y + h * p.coreY;
  const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.85);
  rg.addColorStop(0, 'rgba(255,255,255,0.62)');
  rg.addColorStop(0.4, 'rgba(255,255,255,0.22)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(x, y, w, h);
  // 灯管
  if (p.fixture) {
    ctx.fillStyle = 'rgba(255,255,255,0.98)';
    ctx.fillRect(x + w * 0.1, y + Math.max(1, h * 0.03), w * 0.8, Math.max(1.4, h * 0.032));
  }
  // 百叶窗在自发光图上表现为暗条纹
  if (p.blinds) {
    const step = h / (p.blindCount + 1);
    const lineH = Math.max(1, step * 0.32);
    for (let i = 1; i <= p.blindCount; i++) {
      ctx.fillStyle = `rgba(0,0,0,${0.3 + p.blindClosed * 0.4})`;
      ctx.fillRect(x, y + step * i, w, lineH);
    }
  }
  if (p.curtain) {
    const cw = w * (0.22 + p.curtainAmt * 0.3);
    const cx0 = p.curtainSide > 0 ? x + w - cw : x;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(cx0, y, cw, h);
  }
  if (p.furniture) {
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.fillRect(x + w * 0.06, y + h * 0.72, w * (0.5 + p.furn * 0.4), h * 0.12);
    const fx = x + w * (0.2 + p.furn * 0.5);
    ctx.beginPath();
    ctx.arc(fx, y + h * 0.66, Math.max(1.2, w * 0.055), 0, TAU);
    ctx.fill();
    ctx.fillRect(fx - w * 0.05, y + h * 0.7, w * 0.1, h * 0.16);
  }
}

/** 暗窗（只有颜色贴图）：玻璃反光、窗棂、贴纸、偶尔透一点室内弱光。 */
function paintDarkWindowA(ctx, p) {
  const { x, y, w, h } = p;
  const g = ctx.createLinearGradient(x, y, x + w * 0.5, y + h);
  g.addColorStop(0, '#0a1119');
  g.addColorStop(0.5, '#070a10');
  g.addColorStop(1, '#04050a');
  ctx.fillStyle = g;
  roundRect(ctx, x, y, w, h, 1.5);
  ctx.fill();
  // 微弱室内光
  if (p.faintGlow) {
    const cx = x + w * p.coreX;
    const cy = y + h * p.coreY;
    const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.8);
    rg.addColorStop(0, rgba(p.faintColor, 0.2));
    rg.addColorStop(1, rgba(p.faintColor, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(x, y, w, h);
  }
  // 玻璃反光
  ctx.fillStyle = rgba('#9fd8ff', 0.04 + p.reflect * 0.09);
  ctx.beginPath();
  ctx.moveTo(x + w * 0.06, y + h);
  ctx.lineTo(x + w * 0.62, y);
  ctx.lineTo(x + w * 0.9, y);
  ctx.lineTo(x + w * 0.34, y + h);
  ctx.closePath();
  ctx.fill();
  // 窗棂
  if (p.mullion) {
    ctx.fillStyle = 'rgba(4,5,10,0.85)';
    ctx.fillRect(x + w / 2 - 1, y, 2, h);
  }
  // 贴纸 / 涂鸦碎片
  if (p.sticker) {
    ctx.fillStyle = rgba(p.stickerColor, 0.55);
    ctx.fillRect(x + w * 0.3, y + h * 0.55, w * 0.26, h * 0.14);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(x + w * 0.33, y + h * 0.58, w * 0.2, 2);
  }
  // 窗框
  ctx.strokeStyle = 'rgba(42,50,68,0.85)';
  ctx.lineWidth = 1.4;
  roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 1);
  ctx.stroke();
}

/** 绘制一整张楼宇立面：颜色贴图 ctx 与自发光贴图 ec 同步生成。 */
function drawFacade(ctx, ec, W, H, variant, tint) {
  const spec = FACADE_VARIANTS[variant];
  const rng = makeRng(hashString(`facade|${variant}|${tint}`));
  const cols = spec.cols;
  const rows = spec.rows;
  const cw = W / cols;
  const ch = H / rows;

  // ---- 1. 楼体底材：金属 / 沥青微噪点 ----
  const base = ctx.createLinearGradient(0, 0, W * 0.3, H);
  base.addColorStop(0, spec.wallA);
  base.addColorStop(0.45, spec.wallB);
  base.addColorStop(1, shade(spec.wallA, -0.3));
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  // 大尺度斑驳（雨渍 / 锈迹 / 反光）
  for (let i = 0; i < 36; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const r = 30 + rng() * 170;
    const dark = rng() < 0.55;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, dark ? 'rgba(0,0,0,0.2)' : rgba(tint, 0.05));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  addGrain(ctx, W, H, rng, 14);

  // 竖向雨痕
  ctx.save();
  for (let i = 0; i < 26; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const len = 60 + rng() * 320;
    const lg = ctx.createLinearGradient(0, y, 0, y + len);
    lg.addColorStop(0, 'rgba(0,0,0,0)');
    lg.addColorStop(0.4, `rgba(0,0,0,${0.05 + rng() * 0.08})`);
    lg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(x, y, 1 + rng() * 2, len);
  }
  ctx.restore();

  // ---- 2. 窗间墙 / 楼板分隔 ----
  for (let c = 0; c <= cols; c++) {
    const x = Math.round(c * cw);
    ctx.fillStyle = 'rgba(2,2,6,0.55)';
    ctx.fillRect(x - 2, 0, 4, H);
    ctx.fillStyle = rgba(tint, 0.1);
    ctx.fillRect(x + 2, 0, 1, H);
  }
  for (let r = 0; r <= rows; r++) {
    const y = Math.round(r * ch);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, y - 3, W, 6);
    ctx.fillStyle = rgba(tint, 0.07);
    ctx.fillRect(0, y - 3, W, 1);
    if (rng() < 0.5) {
      const sx = rng() * W;
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(sx, y, 30 + rng() * 90, 2);
    }
  }

  // ---- 3. 竖向霓虹灯条（部分变体）----
  if (spec.strip) {
    const count = 1 + Math.floor(rng() * 2);
    for (let i = 0; i < count; i++) {
      const c = 1 + Math.floor(rng() * Math.max(1, cols - 1));
      const x = Math.round(c * cw) - 3;
      const col = i % 2 === 0 ? tint : rng() < 0.5 ? NEON.magenta : NEON.purple;
      const cg = ctx.createLinearGradient(0, 0, 0, H);
      cg.addColorStop(0, rgba(col, 0.08));
      cg.addColorStop(0.5, rgba(col, 0.62));
      cg.addColorStop(1, rgba(col, 0.12));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = cg;
      ctx.shadowColor = rgba(col, 0.9);
      ctx.shadowBlur = 16;
      ctx.fillRect(x, 0, 6, H);
      ctx.restore();
      ec.save();
      ec.globalCompositeOperation = 'lighter';
      ec.fillStyle = cg;
      ec.fillRect(x, 0, 6, H);
      ec.restore();
    }
  }

  // ---- 4. 逐窗生成（一次性算好所有随机属性，再分别绘制两张图）----
  const rowBoost = [];
  const rowAll = [];
  for (let r = 0; r < rows; r++) {
    rowBoost[r] = 0.5 + rng();
    rowAll[r] = rng() < 0.15;
  }
  const litWindows = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw + (cw * (1 - spec.winW)) / 2;
      const y = r * ch + (ch * (1 - spec.winH)) / 2;
      const w = cw * spec.winW;
      const h = ch * spec.winH;
      const litChance = rowAll[r] ? 0.92 : spec.lit * rowBoost[r];
      const lit = rng() < litChance;
      const p = { x, y, w, h, lit, frameColor: tint };
      p.color = lit ? pickWindowColor(rng, spec, tint) : null;
      p.coreX = 0.25 + rng() * 0.5;
      p.coreY = 0.12 + rng() * 0.3;
      p.core = rng();
      p.fixture = lit && rng() < 0.42;
      p.blinds = lit && rng() < spec.blinds;
      p.blindCount = 5 + Math.floor(rng() * 10);
      p.blindClosed = rng();
      p.curtain = lit && rng() < 0.22;
      p.curtainSide = rng() < 0.5 ? -1 : 1;
      p.curtainAmt = rng();
      p.furniture = lit && rng() < 0.26;
      p.furn = rng();
      p.reflect = rng();
      p.faintGlow = !lit && rng() < 0.16;
      p.faintColor = p.faintGlow ? pickWindowColor(rng, spec, tint) : null;
      p.sticker = !lit && rng() < 0.09;
      p.stickerColor = p.sticker ? (rng() < 0.5 ? NEON.magenta : NEON.amber) : null;
      p.mullion = !lit && rng() < 0.2;
      if (lit) {
        paintLitWindowA(ctx, p);
        paintLitWindowE(ec, p);
        litWindows.push(p);
      } else {
        paintDarkWindowA(ctx, p);
      }
    }
  }

  // ---- 5. 颜色贴图：亮窗外的轻微 bloom，增强自发光观感 ----
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of litWindows) {
    if (p.core < 0.55) continue;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const rad = Math.max(p.w, p.h) * 0.95;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, rgba(p.color, 0.1));
    g.addColorStop(0.5, rgba(p.color, 0.04));
    g.addColorStop(1, rgba(p.color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }
  ctx.restore();

  // ---- 6. 自发光贴图：亮窗外的光晕（emissiveMap 的“发光感”）----
  ec.save();
  ec.globalCompositeOperation = 'lighter';
  for (const p of litWindows) {
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const rad = Math.max(p.w, p.h) * 0.9;
    const col = mixRgb(p.color, '#ffffff', 0.35);
    const g = ec.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, rgba(col, 0.26));
    g.addColorStop(0.55, rgba(col, 0.08));
    g.addColorStop(1, rgba(col, 0));
    ec.fillStyle = g;
    ec.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }
  ec.restore();

  // ---- 7. 立面底部 / 顶部的冷暖过渡，避免整张图扁平 ----
  const topGlow = ctx.createLinearGradient(0, 0, 0, H * 0.2);
  topGlow.addColorStop(0, rgba(tint, 0.1));
  topGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, W, H * 0.2);
}

// -----------------------------------------------------------------------------
// 四、屋顶设备间
// -----------------------------------------------------------------------------

/** 256x256 屋顶：沥青防水层 + 管线 + 通风口 + 空调外机 + 警示条纹。可平铺。 */
function drawRoofDetails(ctx, W, H) {
  const rng = makeRng(hashString('roof|0'));
  const noise = makePeriodicNoise(0x11a2);
  // 底面：旧沥青防水卷材
  fillPixels(ctx, W, H, (x, y) => {
    const u = x / W;
    const v = y / H;
    const n = noise(u, v, 4, 4);
    const streak = noise(u * 0.2, v * 2.4, 2, 2);
    const base = 34 + n * 30 - streak * 12;
    return [base * 0.95, base * 0.95, base * 1.05];
  });
  // 卷材接缝（网格状，接缝对齐画布边界）
  ctx.strokeStyle = 'rgba(8,8,12,0.5)';
  for (let i = 0; i <= 4; i++) {
    const p = (i * W) / 4;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, H);
    ctx.moveTo(0, p);
    ctx.lineTo(W, p);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(120,124,140,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(p + 2, 0);
    ctx.lineTo(p + 2, H);
    ctx.moveTo(0, p + 2);
    ctx.lineTo(W, p + 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(8,8,12,0.5)';
  }
  // 检修走道：盘管、通风管、电缆桥架
  tileDraw(ctx, W, H, (octx) => {
    octx.strokeStyle = '#2a2c36';
    octx.lineWidth = 16;
    octx.lineCap = 'round';
    octx.beginPath();
    octx.moveTo(40, 96);
    octx.lineTo(216, 64);
    octx.stroke();
    octx.strokeStyle = '#434757';
    octx.lineWidth = 8;
    octx.beginPath();
    octx.moveTo(40, 90);
    octx.lineTo(216, 58);
    octx.stroke();
    octx.strokeStyle = '#1b1d26';
    octx.lineWidth = 3;
    octx.beginPath();
    octx.moveTo(40, 96);
    octx.lineTo(216, 64);
    octx.stroke();
  });
  // 通风管口（画两个，保证 3x3 平铺后仍能覆盖画面）
  tileDraw(ctx, W, H, (octx) => {
    octx.save();
    octx.translate(168, 186);
    octx.fillStyle = '#3b3f4e';
    octx.beginPath();
    octx.arc(0, 0, 22, 0, TAU);
    octx.fill();
    octx.strokeStyle = '#14151d';
    octx.lineWidth = 3;
    octx.stroke();
    for (let i = 0; i < 9; i++) {
      octx.fillStyle = `rgba(10,10,14,${0.45 + (i % 2) * 0.25})`;
      octx.beginPath();
      octx.moveTo(Math.cos((i / 9) * TAU) * 4, Math.sin((i / 9) * TAU) * 4);
      octx.lineTo(Math.cos((i / 9) * TAU + 0.24) * 19, Math.sin((i / 9) * TAU + 0.24) * 19);
      octx.lineTo(Math.cos((i / 9) * TAU - 0.16) * 19, Math.sin((i / 9) * TAU - 0.16) * 19);
      octx.closePath();
      octx.fill();
    }
    octx.fillStyle = '#5a6072';
    octx.fillRect(-6, -6, 12, 12);
    octx.restore();
  });
  // 空调外机（画两个，避免平铺后空创）
  const acPos = [
    [62, 200],
    [214, 148],
  ];
  for (const [ax, ay] of acPos) {
    tileDraw(ctx, W, H, (octx) => {
      octx.save();
      octx.translate(ax, ay);
      octx.fillStyle = 'rgba(0,0,0,0.4)';
      octx.fillRect(-26, -20, 60, 52);
      octx.fillStyle = '#3a3d49';
      roundRect(octx, -26, -24, 52, 48, 4);
      octx.fill();
      octx.strokeStyle = '#0c0c12';
      octx.lineWidth = 2;
      octx.stroke();
      octx.strokeStyle = '#22242e';
      octx.lineWidth = 2;
      for (let i = -18; i < 18; i += 5) {
        octx.beginPath();
        octx.moveTo(i, -20);
        octx.lineTo(i, 20);
        octx.stroke();
      }
      octx.strokeStyle = '#5ee7ff';
      octx.globalAlpha = 0.55;
      octx.lineWidth = 1.5;
      roundRect(octx, -22, -20, 44, 40, 3);
      octx.stroke();
      octx.globalAlpha = 1;
      // 风扇
      octx.fillStyle = '#0d0e14';
      octx.beginPath();
      octx.arc(0, 0, 14, 0, TAU);
      octx.fill();
      octx.fillStyle = '#585e70';
      for (let i = 0; i < 4; i++) {
        octx.save();
        octx.rotate((i / 4) * TAU + 0.4);
        octx.beginPath();
        octx.ellipse(6, 0, 6, 2.6, 0, 0, TAU);
        octx.fill();
        octx.restore();
      }
      octx.restore();
    });
  }
  // 警示条纹区块（压在设备下方作为地贴标识）
  drawHazardStripes(ctx, 96, 8, 128, 12, rng, { bar: 12 });
  drawHazardStripes(ctx, 0, 240, 96, 12, rng, { bar: 12 });
  // 少量积水反光
  const puddles = [
    [40, 40, 26],
    [230, 40, 18],
    [124, 128, 22],
  ];
  for (const [px, py, pr] of puddles) {
    const g = ctx.createRadialGradient(px, py, 0, px, py, pr);
    g.addColorStop(0, 'rgba(150,210,255,0.16)');
    g.addColorStop(0.6, 'rgba(90,150,210,0.08)');
    g.addColorStop(1, 'rgba(40,80,130,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(px, py, pr, pr * 0.7, 0.3, 0, TAU);
    ctx.fill();
  }
  addGrain(ctx, W, H, rng, 12);
}

// -----------------------------------------------------------------------------
// 五、湿润沥青路面（可平铺）
// -----------------------------------------------------------------------------

/** 512x512 湿滑沥青：积水、裂缝、油渍、反光斑、井盖、路边排水。无缝平铺。 */
function drawAsphalt(ctx, W, H) {
  const rng = makeRng(hashString('asphalt|0'));
  const noise = makePeriodicNoise(0xa59);
  // 颗粒底噪：中频 + 高频叠加，加轻微冷色偏
  fillPixels(ctx, W, H, (x, y) => {
    const u = x / W;
    const v = y / H;
    const n = noise(u, v, 5, 6);
    const speck = (rng() - 0.5) * 46;
    const g = 26 + n * 34 + speck;
    return [g * 0.96 + 2, g * 0.97 + 2, g * 1.08 + 6];
  });
  // 大块斑驳（旧补丁、色差）
  const blobs = [];
  for (let i = 0; i < 26; i++) {
    blobs.push([rng() * W, rng() * H, 20 + rng() * 120, rng() < 0.55, rng()]);
  }
  for (const [x, y, r, dark, a] of blobs) {
    // 用 3x3 环绕方式绘制，保证边界处不出现断层
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const cx = x + ox * W;
        const cy = y + oy * H;
        if (cx < -r || cx > W + r || cy < -r || cy > H + r) continue;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, dark ? `rgba(6,6,10,${0.16 + a * 0.16})` : `rgba(88,96,116,${0.06 + a * 0.1})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
    }
  }
  // 裂缝：折线 + 分叉，两端做环绕点，跨边界自然延续
  const crackCount = 9;
  for (let i = 0; i < crackCount; i++) {
    let x = rng() * W;
    let y = rng() * H;
    let ang = rng() * TAU;
    const segs = 8 + Math.floor(rng() * 16);
    const pts = [[x, y]];
    for (let s = 0; s < segs; s++) {
      ang += (rng() - 0.5) * 1.1;
      const len = 8 + rng() * 26;
      x += Math.cos(ang) * len;
      y += Math.sin(ang) * len;
      pts.push([x, y]);
    }
    // 对每个偏移副本裁剪绘制
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const offX = ox * W;
        const offY = oy * H;
        if (Math.min(...pts.map((p) => p[0])) + offX > W || Math.max(...pts.map((p) => p[0])) + offX < 0) continue;
        if (Math.min(...pts.map((p) => p[1])) + offY > H || Math.max(...pts.map((p) => p[1])) + offY < 0) continue;
        ctx.save();
        ctx.translate(offX, offY);
        // 主裂缝
        ctx.strokeStyle = 'rgba(3,3,7,0.85)';
        ctx.lineWidth = 1.6 + rng() * 1.4;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
        ctx.stroke();
        // 裂缝边缘的浅色翻浆
        ctx.strokeStyle = 'rgba(120,124,140,0.12)';
        ctx.lineWidth = 4.5;
        ctx.stroke();
        ctx.restore();
      }
    }
  }
  // 修补痕迹（沥青补丁）
  for (let i = 0; i < 5; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const w = 50 + rng() * 120;
    const h = 30 + rng() * 90;
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        ctx.save();
        ctx.translate(ox * W, oy * H);
        ctx.fillStyle = `rgba(10,10,16,${0.20 + rng() * 0.12})`;
        roundRect(ctx, x, y, w, h, 6);
        ctx.fill();
        ctx.strokeStyle = 'rgba(140,146,160,0.08)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }
    }
  }
  // 油渍 / 彩虹色反光油膜
  for (let i = 0; i < 7; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const r = 14 + rng() * 34;
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const g = ctx.createRadialGradient(x + ox * W, y + oy * H, 0, x + ox * W, y + oy * H, r);
        g.addColorStop(0, 'rgba(20,10,30,0.35)');
        g.addColorStop(0.55, 'rgba(60,30,90,0.18)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x + ox * W - r, y + oy * H - r, r * 2, r * 2);
      }
    }
  }
  // 湿滑反光斑（雨水表面：亮纹 + 竖直拉长的霓虹反光）
  const wet = [];
  for (let i = 0; i < 16; i++) wet.push({ x: rng() * W, y: rng() * H, rx: 24 + rng() * 100, ry: 8 + rng() * 34 });
  for (const p of wet) {
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const cx = p.x + ox * W;
        const cy = p.y + oy * H;
        if (cx < -p.rx || cx > W + p.rx || cy < -p.rx || cy > H + p.rx) continue;
        ctx.save();
        ctx.translate(cx, cy);
        // 渐变在当前（已平移缩放的）坐标系里创建，圆心才是贴图中心
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, p.rx);
        g.addColorStop(0, 'rgba(110,180,230,0.20)');
        g.addColorStop(0.45, 'rgba(70,130,200,0.10)');
        g.addColorStop(1, 'rgba(20,40,90,0)');
        ctx.scale(1, p.ry / p.rx);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, p.rx, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }
  }
  // 霓虹竖向反射（路面湿滑感的关键）
  for (let i = 0; i < 22; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const len = 40 + rng() * 150;
    const col = rng() < 0.5 ? 'rgba(94,231,255,0.10)' : 'rgba(255,47,179,0.09)';
    for (let ox = -1; ox <= 1; ox++) {
      const g = ctx.createLinearGradient(0, y, 0, y + len);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.5, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x + ox * W, y, 2 + rng() * 3, len);
    }
  }
  // 井盖（放在画面边缘之间，走出来也不重叠）
  const manhole = { x: W * 0.68, y: H * 0.3, r: 30 };
  for (let ox = -1; ox <= 1; ox++) {
    for (let oy = -1; oy <= 1; oy++) {
      const cx = manhole.x + ox * W;
      const cy = manhole.y + oy * H;
      ctx.save();
      ctx.translate(cx, cy);
      const g = ctx.createRadialGradient(-6, -6, 2, 0, 0, manhole.r);
      g.addColorStop(0, '#3a3d47');
      g.addColorStop(0.7, '#23252d');
      g.addColorStop(1, '#101117');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, manhole.r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(160,168,184,0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, manhole.r - 6, 0, TAU);
      ctx.stroke();
      // 井盖花纹
      ctx.strokeStyle = 'rgba(120,128,144,0.22)';
      ctx.lineWidth = 2;
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.moveTo(-manhole.r + 7, k * 8);
        ctx.lineTo(manhole.r - 7, k * 8);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }
  // 排水篦子（路边排水）
  const grate = { x: W * 0.14, y: H * 0.78, w: 44, h: 26 };
  for (let ox = -1; ox <= 1; ox++) {
    for (let oy = -1; oy <= 1; oy++) {
      ctx.save();
      ctx.translate(grate.x + ox * W, grate.y + oy * H);
      ctx.fillStyle = '#0a0b10';
      roundRect(ctx, -grate.w / 2, -grate.h / 2, grate.w, grate.h, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(150,158,176,0.3)';
      ctx.lineWidth = 2;
      ctx.stroke();
      for (let i = -4; i <= 4; i++) {
        ctx.strokeStyle = 'rgba(90,96,112,0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(i * 4.5, -grate.h / 2 + 4);
        ctx.lineTo(i * 4.5, grate.h / 2 - 4);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  addGrain(ctx, W, H, rng, 9);
}

// -----------------------------------------------------------------------------
// 六、路面标线（透明背景，可平铺）
// -----------------------------------------------------------------------------

/** 绘制单条标线的通用参数：斑驳（磨损）+ 辉光。 */
function paintWornLine(ctx, pathFn, { width = 14, color = '#f2fbff', alpha = 0.94, rng }) {
  // 底层辉光，让标线在夜里微微发亮
  ctx.save();
  ctx.strokeStyle = rgba(color, 0.18 * alpha);
  ctx.lineWidth = width * 1.9;
  ctx.lineCap = 'butt';
  pathFn();
  ctx.stroke();
  ctx.strokeStyle = rgba(color, alpha);
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = Math.max(1, width * 0.18);
  ctx.stroke();
  ctx.restore();
  // 磨损缺口：用 destination-out 抠掉小块，模拟轮胎碾压
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 90; i++) {
    const x = rng() * ctx.canvas.width;
    const y = rng() * ctx.canvas.height;
    ctx.fillStyle = `rgba(0,0,0,${0.4 + rng() * 0.6})`;
    ctx.fillRect(x, y, 1 + rng() * 6, 1 + rng() * 4);
  }
  ctx.restore();
}

/** 512x512 道路标线：dash / solid / cross / arrow / edge 五种。 */
function drawRoadLines(ctx, W, H, type) {
  const rng = makeRng(hashString('lines|' + type));
  ctx.clearRect(0, 0, W, H);
  const white = '#e9f7ff';
  const yellow = '#ffcc5a';

  if (type === 'dash') {
    // 白色虚线：沿 v 方向，周期 128px，虚线占 55%
    const postW = 22;
    const period = 128;
    const dashLen = period * 0.55;
    for (let x = 0; x <= W; x += 128) {
      for (let y = 0; y < H; y += period) {
        paintWornLine(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(x, y + 2);
            ctx.lineTo(x, y + dashLen - 2);
          },
          { width: postW, color: white, rng }
        );
      }
    }
  } else if (type === 'solid') {
    const x = W / 2;
    paintWornLine(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(x, -2);
        ctx.lineTo(x, H + 2);
      },
      { width: 24, color: white, rng }
    );
  } else if (type === 'cross') {
    // 斑马线：条带宽 56 + 间隙 72 = 周期 128，恰好整除 512。
    // 关键：让「间隙」骑在画布上下边界上（边界处从间隙向两侧对称展开），
    // 平铺后上下相接处仍是间隙，不会出现半条白线。
    const bar = 56;
    const gap = 72;
    const period = bar + gap;
    const start = gap / 2;
    for (let y = start; y < H; y += period) {
      paintWornLine(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-2, y + bar / 2);
          ctx.lineTo(W + 2, y + bar / 2);
        },
        { width: bar, color: white, alpha: 0.9, rng }
      );
    }
  } else if (type === 'arrow') {
    // 直行箭头：箭头整体落在画布内，四周留空可平铺
    const cx = W / 2;
    const top = 80;
    const bottom = H - 70;
    const shaft = 40;
    const headW = 150;
    const headH = 120;
    ctx.save();
    // 辉光底
    ctx.strokeStyle = 'rgba(233,247,255,0.22)';
    ctx.fillStyle = 'rgba(233,247,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(cx, top - 6);
    ctx.lineTo(cx + headW / 2 + 8, top + headH);
    ctx.lineTo(cx + shaft / 2 + 6, top + headH);
    ctx.lineTo(cx + shaft / 2 + 6, bottom);
    ctx.lineTo(cx - shaft / 2 - 6, bottom);
    ctx.lineTo(cx - shaft / 2 - 6, top + headH);
    ctx.lineTo(cx - headW / 2 - 8, top + headH);
    ctx.closePath();
    ctx.fill();
    // 主箭头
    ctx.fillStyle = rgba(white, 0.95);
    ctx.beginPath();
    ctx.moveTo(cx, top);
    ctx.lineTo(cx + headW / 2, top + headH);
    ctx.lineTo(cx + shaft / 2, top + headH);
    ctx.lineTo(cx + shaft / 2, bottom);
    ctx.lineTo(cx - shaft / 2, bottom);
    ctx.lineTo(cx - shaft / 2, top + headH);
    ctx.lineTo(cx - headW / 2, top + headH);
    ctx.closePath();
    ctx.fill();
    // 磨损
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = `rgba(0,0,0,${0.3 + rng() * 0.7})`;
      ctx.fillRect(rng() * W, rng() * H, 1 + rng() * 7, 1 + rng() * 4);
    }
    ctx.restore();
  } else {
    // edge：双黄边线（贴画布两侧各一条，平铺后变成成对边线）
    for (const x of [26, W - 26]) {
      paintWornLine(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(x, -2);
          ctx.lineTo(x, H + 2);
        },
        { width: 14, color: yellow, alpha: 0.95, rng }
      );
    }
    // 中间加一条细白反光条，便于识别
    paintWornLine(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(W / 2, -2);
        ctx.lineTo(W / 2, H + 2);
      },
      { width: 3, color: white, alpha: 0.35, rng }
    );
  }
}

// -----------------------------------------------------------------------------
// 七、人行道砖（可平铺）
// -----------------------------------------------------------------------------

/** 256x256 人行道：错缝砖 + 缝内积水 + 井盖 + 涂鸦贴纸 + 霓虹导视灯条。 */
function drawSidewalk(ctx, W, H) {
  const rng = makeRng(hashString('sidewalk|0'));
  const noise = makePeriodicNoise(0x51de);
  // 底层水泥
  fillPixels(ctx, W, H, (x, y) => {
    const n = noise(x / W, y / H, 4, 5);
    const g = 40 + n * 26;
    return [g * 1.02, g, g * 1.08];
  });
  const brickW = 64;
  const brickH = 32;
  // 砖面：4 行错缝（每行偏移半块），颜色微差
  for (let row = 0; row < H / brickH; row++) {
    const offset = (row % 2) * (brickW / 2);
    for (let col = -1; col < W / brickW + 1; col++) {
      const x = col * brickW + offset;
      const y = row * brickH;
      const shadeVal = rng();
      const base = 44 + shadeVal * 18;
      ctx.fillStyle = `rgb(${Math.round(base * 1.02)},${Math.round(base)},${Math.round(base * 1.1)})`;
      ctx.fillRect(x + 2, y + 2, brickW - 4, brickH - 4);
      // 高光边
      ctx.fillStyle = 'rgba(180,200,230,0.07)';
      ctx.fillRect(x + 2, y + 2, brickW - 4, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(x + 2, y + brickH - 4, brickW - 4, 2);
      // 砖面麻点
      for (let s = 0; s < 4; s++) {
        ctx.fillStyle = `rgba(0,0,0,${0.05 + rng() * 0.08})`;
        ctx.fillRect(x + 5 + rng() * (brickW - 10), y + 5 + rng() * (brickH - 10), 2, 2);
      }
      // 裂缝
      if (rng() < 0.12) {
        ctx.strokeStyle = 'rgba(0,0,0,0.4)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        const sx = x + 8 + rng() * (brickW - 20);
        const sy = y + 6;
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + (rng() - 0.5) * 10, sy + brickH * 0.5);
        ctx.lineTo(sx + (rng() - 0.5) * 16, sy + brickH - 8);
        ctx.stroke();
      }
    }
  }
  // 砖缝：深色，同时保证跨边界连续
  ctx.strokeStyle = 'rgba(6,6,10,0.55)';
  ctx.lineWidth = 2;
  for (let row = 0; row <= H / brickH; row++) {
    const y = row * brickH;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  for (let row = 0; row < H / brickH; row++) {
    const offset = (row % 2) * (brickW / 2);
    for (let col = -1; col < W / brickW + 1; col++) {
      const x = col * brickW + offset;
      ctx.beginPath();
      ctx.moveTo(x, row * brickH);
      ctx.lineTo(x, (row + 1) * brickH);
      ctx.stroke();
    }
  }
  // 湿痕（雨后被水浸润的深色区域）
  for (let i = 0; i < 5; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const r = 20 + rng() * 50;
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const g = ctx.createRadialGradient(x + ox * W, y + oy * H, 0, x + ox * W, y + oy * H, r);
        g.addColorStop(0, 'rgba(6,10,18,0.3)');
        g.addColorStop(1, 'rgba(6,10,18,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x + ox * W - r, y + oy * H - r, r * 2, r * 2);
      }
    }
  }
  // 霓虹导视灯条：上下边缘各压一条（跨接缝成一条），中间再一条
  ctx.save();
  ctx.shadowColor = 'rgba(94,231,255,0.9)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = 'rgba(94,231,255,0.55)';
  ctx.fillRect(0, 0, W, 2);
  ctx.fillRect(0, H - 2, W, 2);
  ctx.fillRect(0, H / 2, W, 2);
  ctx.restore();
  // 排水井盖
  for (let ox = -1; ox <= 1; ox++) {
    for (let oy = -1; oy <= 1; oy++) {
      const cx = W * 0.7 + ox * W;
      const cy = H * 0.28 + oy * H;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = '#2c2f3a';
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(150,160,180,0.25)';
      for (let k = 0; k < 6; k++) {
        ctx.beginPath();
        ctx.arc(0, 0, 15 - k * 2, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  addGrain(ctx, W, H, rng, 10);
}

// -----------------------------------------------------------------------------
// 八、霓虹招牌
// -----------------------------------------------------------------------------

/**
 * 霓虹灯招牌：深色底 + 管道字描边 + 外发光 + 像素级 flicker 抖动。
 * 横向 512x256，竖向 256x512。
 */
function drawNeonSign(ctx, W, H, label, opt) {
  const { color, color2, vertical, glow, font } = opt;
  const text = String(label == null ? 'NEON' : label);
  const rng = makeRng(hashString(`sign|${text}|${color}|${color2}|${vertical}|${font}`));

  // ---- 1. 底板：深色金属 + 边框 + 支架阴影 ----
  const bg = ctx.createLinearGradient(0, 0, W * 0.4, H);
  bg.addColorStop(0, '#0a0912');
  bg.addColorStop(0.5, '#100d1c');
  bg.addColorStop(1, '#06050c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // 金属拉丝
  for (let i = 0; i < 70; i++) {
    const y = rng() * H;
    ctx.fillStyle = `rgba(120,140,190,${0.015 + rng() * 0.03})`;
    ctx.fillRect(0, y, W, 1);
  }
  // 内发光边框
  ctx.save();
  ctx.shadowColor = rgba(color, 0.9);
  ctx.shadowBlur = glow;
  ctx.strokeStyle = rgba(color, 0.85);
  ctx.lineWidth = 5;
  roundRect(ctx, 8, 8, W - 16, H - 16, 8);
  ctx.stroke();
  ctx.strokeStyle = rgba(color2, 0.65);
  ctx.lineWidth = 2;
  roundRect(ctx, 18, 18, W - 36, H - 36, 6);
  ctx.stroke();
  ctx.restore();
  // 四角小装饰
  for (const [cx, cy] of [[18, 18], [W - 18, 18], [18, H - 18], [W - 18, H - 18]]) {
    ctx.fillStyle = rgba(color2, 0.9);
    ctx.beginPath();
    ctx.arc(cx, cy, 3.4, 0, TAU);
    ctx.fill();
  }

  // ---- 2. 竖排：逐字符；横排：整体自适应 ----
  const verticalText = vertical;
  const chars = verticalText ? Array.from(text) : null;
  const margin = verticalText ? 54 : 34;

  // 文字排版参数
  const fontSize = verticalText
    ? Math.min(150, (H - margin * 2) / Math.max(1, chars.length) * 0.88, W - 60)
    : fitFontSize(ctx, text, W - margin * 2, 132, { weight: font.includes('italic') ? 'bold italic' : 'bold' });
  const heavy = verticalText ? font || 'bold' : font || 'bold';

  // ---- 3. 逐字绘制：管道字（描边+内实心）+ 外发光 ----
  const drawGlyph = (ch, cx, cy, size) => {
    ctx.save();
    ctx.font = `${heavy.includes('italic') ? 'italic ' : ''}${Math.round(size)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // 外发光（多层叠加，模拟氖气管辉光）
    ctx.shadowColor = color;
    ctx.shadowBlur = glow;
    ctx.fillStyle = rgba(color, 0.22);
    ctx.fillText(ch, cx, cy);
    ctx.shadowBlur = glow * 1.8;
    ctx.fillStyle = rgba(color, 0.3);
    ctx.fillText(ch, cx, cy);
    // 描边管
    ctx.shadowBlur = glow * 0.6;
    ctx.lineWidth = Math.max(3, size * 0.045);
    ctx.strokeStyle = color;
    ctx.strokeText(ch, cx, cy);
    ctx.lineWidth = Math.max(1.5, size * 0.018);
    ctx.strokeStyle = mixRgb(color, '#ffffff', 0.75);
    ctx.strokeText(ch, cx, cy);
    // 内芯：白色高光 + 主题色
    ctx.shadowBlur = glow;
    ctx.fillStyle = mixRgb(color, '#ffffff', 0.82);
    ctx.fillText(ch, cx, cy);
    ctx.fillStyle = rgba(color, 0.55);
    ctx.fillText(ch, cx, cy);
    ctx.restore();
  };

  if (verticalText) {
    const step = (H - margin * 2) / chars.length;
    chars.forEach((ch, i) => {
      const cy = margin + step * (i + 0.5);
      const jitter = (rng() - 0.5) * 0.5;
      drawGlyph(ch, W / 2 + jitter, cy, fontSize);
    });
  } else {
    // 横向：文字居中；若过长则自动缩字号（fitFontSize 已处理）
    ctx.save();
    ctx.font = `${heavy.includes('italic') ? 'italic ' : ''}bold ${Math.round(fontSize)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const cy = H / 2 + fontSize * 0.02;
    ctx.shadowColor = color;
    ctx.shadowBlur = glow;
    ctx.fillStyle = rgba(color, 0.22);
    ctx.fillText(text, W / 2, cy);
    ctx.shadowBlur = glow * 1.8;
    ctx.fillStyle = rgba(color, 0.3);
    ctx.fillText(text, W / 2, cy);
    ctx.shadowBlur = glow * 0.6;
    ctx.lineWidth = Math.max(3, fontSize * 0.045);
    ctx.strokeStyle = color;
    ctx.strokeText(text, W / 2, cy);
    ctx.lineWidth = Math.max(1.5, fontSize * 0.018);
    ctx.strokeStyle = mixRgb(color, '#ffffff', 0.75);
    ctx.strokeText(text, W / 2, cy);
    ctx.shadowBlur = glow;
    ctx.fillStyle = mixRgb(color, '#ffffff', 0.82);
    ctx.fillText(text, W / 2, cy);
    ctx.fillStyle = rgba(color, 0.5);
    ctx.fillText(text, W / 2, cy);
    ctx.restore();
  }

  // ---- 4. 副色装饰线 ----
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const lineGrad = verticalText
    ? ctx.createLinearGradient(0, 0, 0, H)
    : ctx.createLinearGradient(0, 0, W, 0);
  lineGrad.addColorStop(0, rgba(color2, 0));
  lineGrad.addColorStop(0.5, rgba(color2, 0.75));
  lineGrad.addColorStop(1, rgba(color2, 0));
  if (verticalText) {
    ctx.fillStyle = lineGrad;
    ctx.fillRect(34, margin * 0.6, 3, H - margin * 1.2);
    ctx.fillRect(W - 37, margin * 0.6, 3, H - margin * 1.2);
  } else {
    ctx.fillStyle = lineGrad;
    ctx.fillRect(margin * 0.6, H - 46, W - margin * 1.2, 3);
  }
  ctx.restore();

  // ---- 5. 像素级 flicker：随机行压暗 + 偶发整段变暗 ----
  // 用确定性 rng 保证同一招牌每次一致（不是运行时闪烁，运行时的闪烁由材质 opacity 完成）
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  const flickerBands = 4 + Math.floor(rng() * 6);
  for (let i = 0; i < flickerBands; i++) {
    const y = rng() * H;
    const h = 2 + rng() * 10;
    ctx.fillStyle = `rgba(40,40,60,${0.35 + rng() * 0.5})`;
    ctx.fillRect(0, y, W, h);
  }
  // 掉电条纹：黑线 + 色偏
  for (let i = 0; i < 26; i++) {
    const y = rng() * H;
    ctx.fillStyle = `rgba(0,0,0,${0.18 + rng() * 0.35})`;
    ctx.fillRect(0, y, W, 1);
  }
  ctx.restore();
  // 色差漂移：把亮部往副色推
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = color2;
  for (let i = 0; i < 40; i++) {
    ctx.fillRect(0, rng() * H, W, 1 + rng() * 2);
  }
  ctx.restore();

  // ---- 6. 招牌底部污渍与螺钉 ----
  for (let i = 0; i < 3; i++) {
    const x = 26 + rng() * (W - 52);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.beginPath();
    ctx.arc(x, H - 20, 2.6, 0, TAU);
    ctx.fill();
  }
}

// -----------------------------------------------------------------------------
// 九、全息广告牌（1024x512）
// -----------------------------------------------------------------------------

/** 全息底：深空渐变 + 网点 + 噪点。 */
function paintHoloBackdrop(ctx, W, H, color, color2, rng) {
  const bg = ctx.createLinearGradient(0, 0, W * 0.7, H);
  bg.addColorStop(0, '#05040c');
  bg.addColorStop(0.45, '#0a0820');
  bg.addColorStop(1, '#05030e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // 巨大光晕
  const gg = ctx.createRadialGradient(W * 0.72, H * 0.3, 0, W * 0.72, H * 0.3, H * 0.9);
  gg.addColorStop(0, rgba(color, 0.22));
  gg.addColorStop(0.5, rgba(color2, 0.1));
  gg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gg;
  ctx.fillRect(0, 0, W, H);
  // 全息网点
  ctx.fillStyle = rgba(color, 0.08);
  for (let y = 0; y < H; y += 8) {
    for (let x = (y / 8) % 2 === 0 ? 0 : 4; x < W; x += 8) ctx.fillRect(x, y, 1.6, 1.6);
  }
  // 横向干扰纹
  for (let i = 0; i < 20; i++) {
    ctx.fillStyle = rgba(color, 0.03 + rng() * 0.05);
    ctx.fillRect(0, rng() * H, W, 1 + rng() * 2);
  }
}

/** 扫描线 + 故障色差 + 边框 + 角落标记（所有广告牌共用）。 */
function paintBillboardOverlay(ctx, W, H, color, color2, rng, style) {
  // 扫描线
  drawScanlines(ctx, W, H, { gap: 4, alpha: 0.18 });
  // 水平故障切片（RGB 错位）
  const slices = style === 'glitch' ? 22 : 9;
  for (let i = 0; i < slices; i++) {
    const y = rng() * H;
    const h = 2 + rng() * (style === 'glitch' ? 26 : 12);
    const dx = (rng() - 0.5) * (style === 'glitch' ? 34 : 10);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba(color2, 0.07 + rng() * 0.1);
    ctx.fillRect(dx, y, W, h);
    ctx.fillStyle = rgba(color, 0.05 + rng() * 0.07);
    ctx.fillRect(-dx, y + 1, W, h * 0.6);
    ctx.restore();
  }
  // 边框：双层霓虹框
  ctx.save();
  ctx.shadowColor = rgba(color, 0.9);
  ctx.shadowBlur = 22;
  ctx.strokeStyle = rgba(color, 0.85);
  ctx.lineWidth = 5;
  ctx.strokeRect(14, 14, W - 28, H - 28);
  ctx.restore();
  ctx.strokeStyle = rgba(color2, 0.6);
  ctx.lineWidth = 2;
  ctx.strokeRect(25, 25, W - 50, H - 50);
  // 四角 L 形标记
  ctx.strokeStyle = rgba(color, 0.95);
  ctx.lineWidth = 6;
  const L = 46;
  for (const [x, y, sx, sy] of [[14, 14, 1, 1], [W - 14, 14, -1, 1], [14, H - 14, 1, -1], [W - 14, H - 14, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(x + sx * L, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * L);
    ctx.stroke();
  }
  // 顶部状态条
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(25, 25, W - 50, 34);
  ctx.fillStyle = rgba(color, 0.85);
  ctx.font = `600 17px ${MONO_STACK}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('◉ LIVE  //  NEO-KOWLOON AD-NET', 44, 43);
  ctx.textAlign = 'right';
  ctx.fillStyle = rgba(color2, 0.8);
  ctx.fillText('CH-07  ' + (style || 'holo').toUpperCase(), W - 44, 43);
  // 底部时间戳与信号
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(180,210,255,0.4)';
  ctx.font = `500 14px ${MONO_STACK}`;
  ctx.fillText('SIGNAL 98.4%  ·  UPLINK NOMINAL', 44, H - 38);
  // 右下角条码
  drawBarcode(ctx, W - 200, H - 62, 158, 30, rng, color);
}

/** 广告主体：标题 + 副标题 + 若干行文字，统一排版。 */
function paintAdCopy(ctx, W, H, ad, color, color2, rng, { fontFamily = FONT_STACK } = {}) {
  const title = String(ad.title == null ? 'PELLY' : ad.title).toUpperCase();
  const subtitle = String(ad.subtitle == null ? '' : ad.subtitle).toUpperCase();
  const lines = Array.isArray(ad.lines) ? ad.lines.map((s) => String(s).toUpperCase()) : [];
  let y = 96;
  // 标题
  const tSize = fitFontSize(ctx, title, W * 0.9, 118, { family: fontFamily });
  ctx.save();
  ctx.font = `bold ${Math.round(tSize)}px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = rgba(color, 0.95);
  ctx.shadowBlur = 28;
  ctx.fillStyle = rgba(color, 0.9);
  ctx.fillText(title, W / 2, y);
  ctx.shadowBlur = 12;
  ctx.fillStyle = mixRgb(color, '#ffffff', 0.72);
  ctx.fillText(title, W / 2, y);
  ctx.restore();
  y += tSize * 0.62;
  // 副标题
  if (subtitle) {
    ctx.save();
    const sSize = fitFontSize(ctx, subtitle, W * 0.8, 34, { weight: '600', family: MONO_STACK });
    ctx.font = `600 ${Math.round(sSize)}px ${MONO_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = rgba(color2, 0.95);
    ctx.fillText(subtitle, W / 2, y);
    ctx.restore();
    y += sSize * 1.6;
  }
  // 装饰分隔线
  ctx.strokeStyle = rgba(color2, 0.55);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W * 0.22, y);
  ctx.lineTo(W * 0.78, y);
  ctx.stroke();
  ctx.fillStyle = rgba(color, 0.8);
  ctx.beginPath();
  ctx.arc(W / 2, y, 5, 0, TAU);
  ctx.fill();
  y += 38;
  // 多行文案
  const avail = H - y - 76;
  const lineSize = lines.length ? Math.min(28, Math.max(16, avail / lines.length * 0.62)) : 24;
  ctx.font = `600 ${Math.round(lineSize)}px ${MONO_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((line, i) => {
    const ly = y + i * (lineSize * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(W / 2 - line.length * lineSize * 0.31 - 12, ly - lineSize * 0.9, line.length * lineSize * 0.62 + 24, lineSize * 1.8);
    ctx.fillStyle = i % 2 === 0 ? rgba(color, 0.95) : rgba(NEON.white, 0.9);
    ctx.fillText(line, W / 2, ly);
    // 左侧菱形
    ctx.fillStyle = rgba(color2, 0.85);
    ctx.beginPath();
    const dx = W / 2 - line.length * lineSize * 0.31 - 26;
    ctx.moveTo(dx, ly);
    ctx.lineTo(dx + 7, ly - 7);
    ctx.lineTo(dx + 14, ly);
    ctx.lineTo(dx + 7, ly + 7);
    ctx.closePath();
    ctx.fill();
  });
  return y;
}

/**
 * 赛博鹈鹕平面 logo：面向右的鹈鹕头 / 颈部剪影。
 *
 * 造型要点（基准坐标系 100 单位，x∈[-32,104]，y∈[-36,54]）：
 *   - 头颈：小圆顶头 + 粗短颈，占比约 1，避免把 logo 画成“大头鸟”；
 *   - 长喙：从头前部向右平伸，长度约等于头颈高度的 1.6 倍，喙尖带下钩；
 *   - 喉囊：挂在喙底、明显下垂的大囊袋，袋底比喙低约 28 单位，
 *     从喙尖一直兜到喉部，是鹈鹕最核心的辨识特征；
 *   - 配件：斜置发光护目镜 + 头戴耳机 + 颈侧霓虹灯珠 + 头顶短羽冠。
 */
function drawPelicanLogo(ctx, cx, cy, size, color, color2, rng, { invert = false } = {}) {
  const s = size / 100; // 以 100 为基准坐标系缩放
  const body = invert ? '#06040c' : '#0a0714';
  const edge = color;
  const X0 = -32;
  const X1 = 104;
  const Y0 = -36;
  const Y1 = 54;
  ctx.save();
  // 先把图形包围盒中心挪到原点，再缩放到目标尺寸
  ctx.translate(cx - ((X0 + X1) / 2) * s, cy - ((Y0 + Y1) / 2) * s);
  ctx.scale(s, s);

  // 喙根 / 喙尖的关键坐标（多处复用，保证各部件严丝合缝）
  const BILL_BASE_TOP = [21, -26];
  const BILL_TIP = [98, -28];
  const BILL_TIP_BOTTOM = [90, -12];
  const BILL_BASE_BOTTOM = [24, -13];
  const POUCH_BOTTOM = [24, 17];

  // ---- 1. 整体剪影：颈后 → 头顶 → 上喙 → 喙尖钩 → 喉囊下缘 → 颈前 ----
  const silhouette = () => {
    ctx.beginPath();
    // 颈后缘根部
    ctx.moveTo(-30, 54);
    // 颈部后缘向上收进后脑
    ctx.bezierCurveTo(-34, 26, -30, 0, -20, -14);
    // 后脑到头顶（圆顶）
    ctx.bezierCurveTo(-14, -28, -4, -36, 7, -34);
    // 前额过渡到喙根
    ctx.bezierCurveTo(14, -33, 18, -30, BILL_BASE_TOP[0], BILL_BASE_TOP[1]);
    // 上喙上沿：平直右伸
    ctx.lineTo(BILL_TIP[0], BILL_TIP[1]);
    // 喙尖：向下勾出小钩
    ctx.bezierCurveTo(106, -29, 107, -12, BILL_TIP_BOTTOM[0], BILL_TIP_BOTTOM[1]);
    // 喉囊下缘：从喙尖兜出一个圆润的大囊袋
    ctx.bezierCurveTo(88, 10, 56, 22, POUCH_BOTTOM[0], POUCH_BOTTOM[1]);
    // 喉部 → 颈前缘根部
    ctx.bezierCurveTo(14, 16, 10, 34, 6, 54);
    ctx.closePath();
  };

  // 上喙（喙根 → 喙尖 → 喙底，回到喙根）
  const billPath = () => {
    ctx.beginPath();
    ctx.moveTo(BILL_BASE_TOP[0], BILL_BASE_TOP[1]);
    ctx.lineTo(BILL_TIP[0], BILL_TIP[1]);
    ctx.bezierCurveTo(105, -28.5, 106, -12.5, BILL_TIP_BOTTOM[0], BILL_TIP_BOTTOM[1]);
    ctx.lineTo(BILL_BASE_BOTTOM[0], BILL_BASE_BOTTOM[1]);
    ctx.closePath();
  };

  // 喉囊（喙底 → 囊袋下缘 → 喉部 → 回到喙根）
  const pouchPath = () => {
    ctx.beginPath();
    ctx.moveTo(BILL_BASE_BOTTOM[0], BILL_BASE_BOTTOM[1]);
    ctx.lineTo(BILL_TIP_BOTTOM[0], BILL_TIP_BOTTOM[1]);
    ctx.bezierCurveTo(88, 10, 56, 22, POUCH_BOTTOM[0], POUCH_BOTTOM[1]);
    ctx.bezierCurveTo(14, 16, 18, 0, BILL_BASE_BOTTOM[0], BILL_BASE_BOTTOM[1]);
    ctx.closePath();
  };

  // ---- 2. 外发光轮廓 ----
  ctx.save();
  ctx.shadowColor = rgba(edge, 0.95);
  ctx.shadowBlur = 28;
  ctx.fillStyle = body;
  silhouette();
  ctx.fill();
  ctx.restore();

  // ---- 3. 主体填色（深紫 → 近黑，保证平面 logo 干净）----
  silhouette();
  const bg = ctx.createLinearGradient(-30, -34, 50, 54);
  bg.addColorStop(0, invert ? '#150c2c' : '#22143f');
  bg.addColorStop(0.45, body);
  bg.addColorStop(1, '#030208');
  ctx.fillStyle = bg;
  ctx.fill();

  // ---- 4. 霓虹描边 ----
  ctx.save();
  ctx.shadowColor = rgba(edge, 1);
  ctx.shadowBlur = 20;
  ctx.strokeStyle = edge;
  ctx.lineWidth = 2.8;
  ctx.lineJoin = 'round';
  silhouette();
  ctx.stroke();
  ctx.restore();

  // ---- 5. 上喙：喙根厚、向喙尖略收的楔形 ----
  ctx.save();
  billPath();
  const beakG = ctx.createLinearGradient(0, -28, 0, -12);
  beakG.addColorStop(0, rgba(color, 0.72));
  beakG.addColorStop(0.5, rgba(color, 0.3));
  beakG.addColorStop(1, rgba(color, 0.16));
  ctx.fillStyle = beakG;
  ctx.fill();
  ctx.strokeStyle = rgba(color, 0.85);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // 喙脊高光
  ctx.strokeStyle = mixRgb(color, '#ffffff', 0.75);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(26, -23.5);
  ctx.lineTo(94, -25.5);
  ctx.stroke();
  // 喙尖的“指甲”高亮
  ctx.fillStyle = mixRgb(color, '#ffffff', 0.4);
  ctx.beginPath();
  ctx.moveTo(96, -27.5);
  ctx.bezierCurveTo(104, -28, 105, -13, 96, -12.5);
  ctx.lineTo(92, -13);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // ---- 6. 喉囊：挂在喙底的下垂大囊袋 ----
  ctx.save();
  pouchPath();
  // 上暗下亮：袋底一圈品红反光照出体积
  const pouch = ctx.createLinearGradient(0, -13, 0, 22);
  pouch.addColorStop(0, 'rgba(18,8,34,0.98)');
  pouch.addColorStop(0.42, rgba(color2, 0.3));
  pouch.addColorStop(1, rgba(color2, 0.8));
  ctx.fillStyle = pouch;
  ctx.fill();
  // 袋底亮弧
  ctx.save();
  ctx.shadowColor = rgba(color2, 0.95);
  ctx.shadowBlur = 14;
  ctx.strokeStyle = rgba(color2, 0.92);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(BILL_TIP_BOTTOM[0], BILL_TIP_BOTTOM[1]);
  ctx.bezierCurveTo(88, 10, 56, 22, POUCH_BOTTOM[0], POUCH_BOTTOM[1]);
  ctx.stroke();
  ctx.restore();
  // 囊袋上的三条褶皱暗线
  ctx.strokeStyle = 'rgba(10,4,20,0.6)';
  ctx.lineWidth = 1.6;
  for (let i = 1; i <= 3; i++) {
    const t = i / 4;
    ctx.beginPath();
    ctx.moveTo(88 - t * 54, -12 + t * 0.8);
    ctx.bezierCurveTo(84 - t * 44, 6 + t * 2.5, 54 - t * 24, 17 + t * 1.6, 26 + t * 1, 16 + t * 0.4);
    ctx.stroke();
  }
  // 囊袋上沿与喙底的分界线
  ctx.strokeStyle = rgba(color2, 0.55);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(BILL_BASE_BOTTOM[0], BILL_BASE_BOTTOM[1]);
  ctx.lineTo(BILL_TIP_BOTTOM[0], BILL_TIP_BOTTOM[1]);
  ctx.stroke();
  ctx.restore();

  // ---- 7. 上下喙分界线（发光嘴角）----
  ctx.save();
  ctx.shadowColor = rgba(color, 0.9);
  ctx.shadowBlur = 14;
  ctx.strokeStyle = mixRgb(color, '#ffffff', 0.7);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(BILL_BASE_BOTTOM[0], BILL_BASE_BOTTOM[1]);
  ctx.lineTo(BILL_TIP_BOTTOM[0], BILL_TIP_BOTTOM[1]);
  ctx.stroke();
  ctx.restore();

  // ---- 8. 护目镜（镜带 + 斜置椭圆镜片 + 发光内芯）----
  ctx.save();
  ctx.shadowColor = rgba(color, 1);
  ctx.shadowBlur = 18;
  // 镜带绕到后脑
  ctx.strokeStyle = rgba(color, 0.5);
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(2, -33);
  ctx.bezierCurveTo(-12, -37, -22, -31, -25, -19);
  ctx.stroke();
  // 镜片
  ctx.translate(2, -22);
  ctx.rotate(-0.15);
  ctx.fillStyle = '#05040b';
  ctx.beginPath();
  ctx.ellipse(0, 0, 15, 7.8, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba(color, 0.95);
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // 镜片内发光带
  ctx.fillStyle = rgba(color, 0.92);
  ctx.beginPath();
  ctx.ellipse(1.5, 0, 9.8, 2.5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(2.6, -0.5, 3.8, 1.2, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  // ---- 9. 头戴耳机（头梁 + 耳罩 + 状态灯）----
  ctx.save();
  ctx.strokeStyle = rgba(color2, 0.92);
  ctx.lineWidth = 2.8;
  ctx.shadowColor = rgba(color2, 0.9);
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(-6, -21, 19, Math.PI * 1.0, Math.PI * 1.88);
  ctx.stroke();
  ctx.fillStyle = rgba(color2, 0.95);
  roundRect(ctx, -31, -24, 9, 20, 4);
  ctx.fill();
  ctx.fillStyle = rgba(color, 1);
  ctx.beginPath();
  ctx.arc(-26.5, -20, 2.2, 0, TAU);
  ctx.fill();
  ctx.restore();

  // ---- 10. 头顶短羽冠（三根，增加剪影辨识度）----
  ctx.save();
  ctx.strokeStyle = rgba(edge, 0.85);
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const bx = -9 + i * 6;
    const by = -33 - i * 0.4;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx - 5 - i * 2, by - 9 - i * 2, bx - 11 - i * 3, by - 12 - i * 2);
    ctx.stroke();
  }
  ctx.restore();

  // ---- 11. 颈部霓虹纹路 + 颈侧灯珠 ----
  ctx.save();
  ctx.strokeStyle = rgba(edge, 0.55);
  ctx.lineWidth = 1.3;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-26 + i * 5, 52 - i * 7);
    ctx.bezierCurveTo(-28 + i * 4, 30 - i * 5, -20 + i * 4, 6 - i * 4, -12 + i * 3, -10);
    ctx.stroke();
  }
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i === 1 ? rgba(color2, 0.95) : rgba(edge, 0.8);
    ctx.beginPath();
    ctx.arc(-18 + i * 4.5, 0 + i * 12, 1.9, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // ---- 12. 品牌装饰弧（外圈两段断弧）----
  ctx.save();
  ctx.shadowColor = rgba(color2, 0.9);
  ctx.shadowBlur = 12;
  ctx.strokeStyle = rgba(color2, 0.42);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(34, 8, 62, -0.85, 0.35);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(34, 8, 62, 0.88, 1.85);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/** 1024x512 全息广告牌：五种风格分支。 */
function drawBillboard(ctx, W, H, ad) {
  const style = ['holo', 'glitch', 'brand', 'warning', 'pelican'].includes(ad.style) ? ad.style : 'holo';
  const color = ad.color || NEON.cyan;
  const color2 = ad.color2 || NEON.magenta;
  const rng = makeRng(hashString(`billboard|${ad.title}|${ad.subtitle}|${style}|${color}|${color2}`));
  paintHoloBackdrop(ctx, W, H, color, color2, rng);

  // 每个风格各自的主体
  if (style === 'pelican') {
    // 品牌主视觉：左侧大 logo，右侧文案
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(W * 0.3, H * 0.52, 0, W * 0.3, H * 0.52, 320);
    g.addColorStop(0, rgba(color, 0.3));
    g.addColorStop(1, rgba(color, 0.0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    const logoSize = 300;
    drawPelicanLogo(ctx, W * 0.3, H * 0.52, logoSize, color, color2, rng);
    // 右侧文案
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const title = String(ad.title || 'PELICAN').toUpperCase();
    const tSize = fitFontSize(ctx, title, W * 0.42, 96, {});
    ctx.font = `bold ${Math.round(tSize)}px ${FONT_STACK}`;
    ctx.shadowColor = rgba(color, 0.9);
    ctx.shadowBlur = 26;
    ctx.fillStyle = rgba(color, 0.95);
    ctx.fillText(title, W * 0.53, H * 0.34);
    ctx.shadowBlur = 10;
    ctx.fillStyle = mixRgb(color, '#ffffff', 0.75);
    ctx.fillText(title, W * 0.53, H * 0.34);
    ctx.restore();
    const subtitle = String(ad.subtitle || '').toUpperCase();
    if (subtitle) {
      const sSize = fitFontSize(ctx, subtitle, W * 0.42, 32, { weight: '600', family: MONO_STACK });
      ctx.font = `600 ${Math.round(sSize)}px ${MONO_STACK}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = rgba(color2, 0.95);
      ctx.fillText(subtitle, W * 0.53, H * 0.34 + 66);
    }
    const lines = Array.isArray(ad.lines) ? ad.lines.map((s) => String(s).toUpperCase()) : [];
    lines.forEach((line, i) => {
      const ly = H * 0.62 + i * 44;
      ctx.font = `600 24px ${MONO_STACK}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = rgba(NEON.white, 0.85);
      ctx.fillText(line, W * 0.53, ly);
      ctx.fillStyle = rgba(color2, 0.9);
      ctx.fillRect(W * 0.53 - 18, ly - 2, 10, 3);
    });
    // 品牌口号
    ctx.font = `italic 700 26px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = rgba(color, 0.65);
    ctx.fillText('RIDE THE NIGHT', W * 0.53, H * 0.82);
  } else if (style === 'warning') {
    // 警示牌：黄黑斜纹边 + 巨大 WARNING + 禁令图形
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(25, 59, W - 50, H - 120);
    drawHazardStripes(ctx, 25, 60, W - 50, 46, rng, { color: NEON.amber, bar: 34 });
    drawHazardStripes(ctx, 25, H - 106, W - 50, 46, rng, { color: NEON.amber, bar: 34 });
    // 三角警示标
    ctx.save();
    ctx.translate(W * 0.18, H * 0.55);
    ctx.shadowColor = rgba(NEON.amber, 0.9);
    ctx.shadowBlur = 26;
    ctx.beginPath();
    ctx.moveTo(0, -86);
    ctx.lineTo(92, 70);
    ctx.lineTo(-92, 70);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,204,90,0.92)';
    ctx.fill();
    ctx.strokeStyle = '#120b03';
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.font = `bold 92px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0d0803';
    ctx.fillText('!', 0, 24);
    ctx.restore();
    // 文案
    const title = String(ad.title || 'WARNING').toUpperCase();
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${Math.round(fitFontSize(ctx, title, W * 0.56, 96, {}))}px ${FONT_STACK}`;
    ctx.fillStyle = NEON.amber;
    ctx.shadowColor = rgba(NEON.amber, 0.9);
    ctx.shadowBlur = 20;
    ctx.fillText(title, W * 0.36, H * 0.42);
    ctx.restore();
    const subtitle = String(ad.subtitle || '').toUpperCase();
    if (subtitle) {
      ctx.font = `600 30px ${MONO_STACK}`;
      ctx.fillStyle = NEON.red;
      ctx.fillText(subtitle, W * 0.36, H * 0.42 + 74);
    }
    const lines = Array.isArray(ad.lines) ? ad.lines.map((s) => String(s).toUpperCase()) : [];
    lines.forEach((line, i) => {
      ctx.font = `600 24px ${MONO_STACK}`;
      ctx.fillStyle = rgba(NEON.white, 0.9);
      ctx.fillText('▸ ' + line, W * 0.36, H * 0.62 + i * 40);
    });
  } else if (style === 'brand') {
    // 品牌广告：大色块 + 斜切 + 大字
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, H * 0.58);
    ctx.lineTo(W * 0.66, H * 0.24);
    ctx.lineTo(W, H * 0.24);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    const sg = ctx.createLinearGradient(0, H * 0.24, W * 0.6, H);
    sg.addColorStop(0, rgba(color, 0.35));
    sg.addColorStop(1, rgba(color2, 0.18));
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.restore();
    // 大圆环装饰
    ctx.save();
    ctx.strokeStyle = rgba(color, 0.5);
    ctx.shadowColor = rgba(color, 0.9);
    ctx.shadowBlur = 30;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(W * 0.79, H * 0.5, 142, 0, TAU);
    ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(color2, 0.8);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(W * 0.79, H * 0.5, 158, 0.4, 2.6);
    ctx.stroke();
    ctx.restore();
    // 文案靠左
    const title = String(ad.title || 'BRAND').toUpperCase();
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const tSize = fitFontSize(ctx, title, W * 0.6, 106, {});
    ctx.font = `bold ${Math.round(tSize)}px ${FONT_STACK}`;
    ctx.shadowColor = rgba(color, 0.9);
    ctx.shadowBlur = 24;
    ctx.fillStyle = rgba(color, 0.96);
    ctx.fillText(title, 70, 118);
    ctx.shadowBlur = 8;
    ctx.fillStyle = mixRgb(color, '#ffffff', 0.8);
    ctx.fillText(title, 70, 118);
    ctx.restore();
    const subtitle = String(ad.subtitle || '').toUpperCase();
    if (subtitle) {
      ctx.font = `600 32px ${MONO_STACK}`;
      ctx.fillStyle = rgba(color2, 0.95);
      ctx.textAlign = 'left';
      ctx.fillText(subtitle, 74, 196);
    }
    const lines = Array.isArray(ad.lines) ? ad.lines.map((s) => String(s).toUpperCase()) : [];
    lines.forEach((line, i) => {
      ctx.save();
      const size = 30;
      ctx.font = `600 ${size}px ${MONO_STACK}`;
      const tw = ctx.measureText(line).width;
      const y = H * 0.5 + i * 58;
      ctx.fillStyle = rgba(color, 0.9);
      ctx.fillRect(74, y - size * 0.7, tw + 44, size * 1.5);
      ctx.fillStyle = '#05040c';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(line, 92, y + 1);
      ctx.restore();
    });
    // 条形码 + 小字
    drawBarcode(ctx, W - 250, H - 92, 200, 46, rng, color);
  } else {
    // holo / glitch：中心排版
    paintAdCopy(ctx, W, H, ad, color, color2, rng);
    if (style === 'holo') {
      // 全息圆环 + 光栅
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(W / 2, H * 0.52);
      for (let i = 0; i < 6; i++) {
        ctx.strokeStyle = rgba(i % 2 ? color2 : color, 0.12 + i * 0.02);
        ctx.lineWidth = 2 + i;
        ctx.beginPath();
        ctx.ellipse(0, 0, 360 + i * 26, 168 + i * 12, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    } else {
      // 故障：抽取水平切片错位重绘（低透明度叠加，避免把标题糊成一片白）
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.35;
      for (let i = 0; i < 7; i++) {
        const sy = rng() * H;
        const sh = 4 + rng() * 18;
        const dx = (rng() - 0.5) * 48;
        ctx.drawImage(ctx.canvas, 0, sy, W, sh, dx, sy, W, sh);
      }
      ctx.restore();
      // 掉帧黑条
      for (let i = 0; i < 16; i++) {
        ctx.fillStyle = `rgba(0,0,0,${0.25 + rng() * 0.45})`;
        ctx.fillRect(rng() * W * 0.7, rng() * H, W * (0.1 + rng() * 0.3), 1 + rng() * 3);
      }
    }
  }

  paintBillboardOverlay(ctx, W, H, color, color2, rng, style);
}

// -----------------------------------------------------------------------------
// 十、鹈鹕车贴徽标（透明背景）
// -----------------------------------------------------------------------------

/** 256x256 透明底鹈鹕头徽标：外发光圆环 + 赛博鹈鹕头 + 底部品牌字。 */
function drawPelicanDecal(ctx, W, H) {
  const rng = makeRng(hashString('pelican-decal'));
  ctx.clearRect(0, 0, W, H);
  const cx = W / 2;
  const cy = H * 0.46;

  // 外圈双环（霓虹徽章）
  ctx.save();
  ctx.shadowColor = 'rgba(94,231,255,0.95)';
  ctx.shadowBlur = 22;
  ctx.strokeStyle = 'rgba(94,231,255,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 104, 0, TAU);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,47,179,0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, 96, 0, TAU);
  ctx.stroke();
  // 环上刻度
  ctx.strokeStyle = 'rgba(255,47,179,0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    const r0 = 96;
    const r1 = i % 6 === 0 ? 88 : 92;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }
  // 环上的两段高亮弧
  ctx.save();
  ctx.shadowColor = 'rgba(94,231,255,1)';
  ctx.shadowBlur = 16;
  ctx.strokeStyle = 'rgba(94,231,255,0.95)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 104, -1.15, -0.35);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 104, 1.95, 2.75);
  ctx.stroke();
  ctx.restore();

  // 鹈鹕本体
  drawPelicanLogo(ctx, cx - 2, cy - 4, 168, '#5ee7ff', '#ff2fb3', rng);

  // 底部品牌字
  ctx.save();
  ctx.font = `bold 26px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(255,47,179,0.9)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = 'rgba(255,47,179,0.95)';
  ctx.fillText('PELICAN RIDER', cx, H - 18);
  ctx.restore();

  // 左右小星点
  for (const [x, y, r] of [[cx - 108, H - 26, 2.4], [cx + 108, H - 26, 2.4]]) {
    ctx.fillStyle = 'rgba(94,231,255,0.9)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
}

// -----------------------------------------------------------------------------
// 十一、噪声 / 光晕 / 烟雾
// -----------------------------------------------------------------------------

/** 256x256 可平铺 RGBA 噪点：低频斑驳 + 高频颗粒，alpha 与亮度相关。 */
function drawNoise(ctx, W, H) {
  const rng = makeRng(hashString('noise|0'));
  const noise = makePeriodicNoise(0x7e57);
  fillPixels(ctx, W, H, (x, y) => {
    const u = x / W;
    const v = y / H;
    const low = noise(u, v, 3, 4);
    const mid = noise(u, v, 4, 16);
    const grain = rng();
    // 混合成偏蓝的胶片颗粒
    const l = clamp(8 + low * 120 + mid * 70 + grain * 86, 0, 255);
    const a = clamp(60 + l * 0.72, 0, 255);
    return [l * 0.88, l * 0.96, l, a];
  });
  // 横向细条纹（扫描 / 雨幕拉丝）
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.02 + rng() * 0.05})`;
    ctx.fillRect(0, rng() * H, W, 1);
  }
}

/** 128x128 径向发光 sprite：中心近白 → 主色 → 透明。 */
function drawGlowSprite(ctx, W, H, color) {
  const rng = makeRng(hashString('glow|' + color));
  ctx.clearRect(0, 0, W, H);
  const cx = W / 2;
  const cy = H / 2;
  const R = W / 2;
  // 主光晕
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.12, mixRgb(color, '#ffffff', 0.75).replace('rgb', 'rgba').replace(')', ',0.98)'));
  g.addColorStop(0.32, rgba(color, 0.72));
  g.addColorStop(0.62, rgba(color, 0.2));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // 十字星芒（细长，增强霓虹感）
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const spike = ctx.createLinearGradient(0, cy, W, cy);
  spike.addColorStop(0, rgba(color, 0));
  spike.addColorStop(0.5, rgba(color, 0.55));
  spike.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = spike;
  ctx.fillRect(0, cy - 1.5, W, 3);
  const spikeV = ctx.createLinearGradient(cx, 0, cx, H);
  spikeV.addColorStop(0, rgba(color, 0));
  spikeV.addColorStop(0.5, rgba(color, 0.4));
  spikeV.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = spikeV;
  ctx.fillRect(cx - 1.5, 0, 3, H);
  ctx.restore();
  // 轻微颗粒，避免渐变出现色带
  addGrain(ctx, W, H, rng, 3);
}

/** 128x128 柔和烟雾团（透明背景）：多个柔和椭圆叠加 + 边缘扰动。 */
function drawSmokePuff(ctx, W, H) {
  // 注意：烟雾图不需要跨边界平铺，直接用确定性 rng
  const rng = makeRng(hashString('smoke|0'));
  ctx.clearRect(0, 0, W, H);
  const cx = W / 2;
  const cy = H / 2;
  // 先画若干柔和团块
  const blobs = 14;
  for (let i = 0; i < blobs; i++) {
    const a = (i / blobs) * TAU + rng() * 0.4;
    const dist = rng() * W * 0.22;
    const x = cx + Math.cos(a) * dist;
    const y = cy + Math.sin(a) * dist * 0.9;
    const r = W * (0.16 + rng() * 0.22);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const alpha = 0.05 + rng() * 0.09;
    g.addColorStop(0, `rgba(214,224,240,${alpha})`);
    g.addColorStop(0.45, `rgba(170,186,214,${alpha * 0.7})`);
    g.addColorStop(1, 'rgba(120,140,180,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  // 中心更亮的核心
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, W * 0.3);
  core.addColorStop(0, 'rgba(230,240,255,0.32)');
  core.addColorStop(0.5, 'rgba(160,180,210,0.12)');
  core.addColorStop(1, 'rgba(90,110,150,0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, W, H);
  // 边缘用 destination-out 打碎，形成不规则烟团轮廓
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 26; i++) {
    const a = rng() * TAU;
    const dist = W * (0.32 + rng() * 0.2);
    const x = cx + Math.cos(a) * dist;
    const y = cy + Math.sin(a) * dist * 0.9;
    const r = W * (0.05 + rng() * 0.13);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${0.35 + rng() * 0.4})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // 圆形外轮廓再削一圈，避免出现方形边界
  const edge = ctx.createRadialGradient(cx, cy, W * 0.3, cx, cy, W * 0.5);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// -----------------------------------------------------------------------------
// 十二、全息网格
// -----------------------------------------------------------------------------

/** 512x512 发光全息网格（可平铺）：主网格 + 细网格 + 节点 + 脉冲弧。 */
function drawHoloGrid(ctx, W, H) {
  const rng = makeRng(hashString('holo-grid|0'));
  ctx.clearRect(0, 0, W, H);
  // 底：极暗青色晕
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, 'rgba(6,20,30,0.9)');
  bg.addColorStop(0.5, 'rgba(4,14,24,0.75)');
  bg.addColorStop(1, 'rgba(8,24,36,0.9)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // 细网格（每 32px，实际 16 等分）
  ctx.strokeStyle = 'rgba(94,231,255,0.16)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 16; i++) {
    const p = (i * W) / 16;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, H);
    ctx.moveTo(0, p);
    ctx.lineTo(W, p);
    ctx.stroke();
  }
  // 主网格（每 128px）
  ctx.save();
  ctx.shadowColor = 'rgba(94,231,255,0.85)';
  ctx.shadowBlur = 14;
  ctx.strokeStyle = 'rgba(94,231,255,0.72)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i <= 4; i++) {
    const p = (i * W) / 4;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, H);
    ctx.moveTo(0, p);
    ctx.lineTo(W, p);
    ctx.stroke();
  }
  ctx.restore();
  // 交叉节点
  for (let i = 0; i <= 4; i++) {
    for (let j = 0; j <= 4; j++) {
      const p = (i * W) / 4;
      const q = (j * H) / 4;
      const isCorner = (i === 0 || i === 4) && (j === 0 || j === 4);
      const r = isCorner ? 5 : 3.2;
      ctx.save();
      ctx.shadowColor = 'rgba(94,231,255,0.95)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = isCorner ? 'rgba(255,47,179,0.95)' : 'rgba(94,231,255,0.95)';
      ctx.beginPath();
      ctx.arc(p, q, r, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }
  // 菱形单元格装饰
  const cells = [
    [1, 1, 'rgba(94,231,255,0.5)'],
    [2, 1, 'rgba(255,47,179,0.5)'],
    [1, 2, 'rgba(168,107,255,0.5)'],
  ];
  for (const [i, j, col] of cells) {
    const cx = (i * W) / 4;
    const cy = (j * H) / 4;
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 18);
    ctx.lineTo(cx + 18, cy);
    ctx.lineTo(cx, cy - 18);
    ctx.lineTo(cx - 18, cy);
    ctx.closePath();
    ctx.stroke();
  }
  // 扫描脉冲带
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const band = ctx.createLinearGradient(0, H * 0.45, 0, H * 0.62);
  band.addColorStop(0, 'rgba(94,231,255,0)');
  band.addColorStop(0.5, 'rgba(94,231,255,0.14)');
  band.addColorStop(1, 'rgba(94,231,255,0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, H * 0.45, W, H * 0.17);
  ctx.restore();
  // 细微颗粒 / 数据点
  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = `rgba(94,231,255,${0.05 + rng() * 0.2})`;
    ctx.fillRect(Math.floor(rng() * 16) * 32 + rng() * 32, Math.floor(rng() * 16) * 32 + rng() * 32, 1.6, 1.6);
  }
  // 四个角上的数据条
  ctx.font = `600 14px ${MONO_STACK}`;
  ctx.fillStyle = 'rgba(94,231,255,0.55)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('GRID//0x5E', 14, 14);
  ctx.textAlign = 'right';
  ctx.fillText('SYNC 99.2%', W - 14, H - 28);
}

// -----------------------------------------------------------------------------
// 十三、涂鸦 / 警告贴纸
// -----------------------------------------------------------------------------

/** 512x256 涂鸦贴纸集合：喷漆标签、警告三角、生化标志、条形码、封条。 */
function drawGraffiti(ctx, W, H) {
  const rng = makeRng(hashString('graffiti|0'));
  ctx.clearRect(0, 0, W, H);

  // --- 1. 喷漆签名 “PELLY” ---
  ctx.save();
  ctx.translate(150, 96);
  ctx.rotate(-0.12);
  ctx.font = `bold 76px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // 喷漆底色块（不规则）
  ctx.fillStyle = 'rgba(255,47,179,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 108, 46, 0, 0, TAU);
  ctx.fill();
  // 描边喷漆
  ctx.shadowColor = 'rgba(255,47,179,0.9)';
  ctx.shadowBlur = 18;
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(255,47,179,0.9)';
  ctx.strokeText('PELLY', 0, 0);
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(94,231,255,0.95)';
  ctx.strokeText('PELLY', 0, 0);
  ctx.fillStyle = 'rgba(20,14,32,0.75)';
  ctx.fillText('PELLY', 0, 0);
  // 滴漆
  for (let i = 0; i < 5; i++) {
    const x = -80 + i * 40 + rng() * 10;
    const len = 12 + rng() * 34;
    ctx.fillStyle = 'rgba(255,47,179,0.55)';
    ctx.fillRect(x, 28, 2.4, len);
    ctx.beginPath();
    ctx.arc(x + 1.2, 28 + len, 2.6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // --- 2. 警告三角贴纸 ---
  ctx.save();
  ctx.translate(268, 84);
  ctx.rotate(0.06);
  ctx.fillStyle = 'rgba(255,204,90,0.92)';
  ctx.strokeStyle = '#120b03';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, -54);
  ctx.lineTo(58, 44);
  ctx.lineTo(-58, 44);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0d0803';
  ctx.font = `bold 54px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', 0, 14);
  ctx.restore();

  // --- 3. 生化危险标志 ---
  ctx.save();
  ctx.translate(384, 78);
  ctx.strokeStyle = 'rgba(83,255,176,0.95)';
  ctx.fillStyle = 'rgba(83,255,176,0.14)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 5;
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i / 3) * TAU;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 16, Math.sin(a) * 16, 17, a - 0.75, a + 0.75);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, TAU);
  ctx.stroke();
  ctx.restore();

  // --- 4. 霓虹条码标签 ---
  ctx.save();
  ctx.translate(64, 186);
  ctx.rotate(-0.04);
  ctx.fillStyle = 'rgba(8,10,18,0.86)';
  roundRect(ctx, -26, -34, 232, 70, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(94,231,255,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  drawBarcode(ctx, -14, -24, 180, 32, rng, '#bff3ff');
  ctx.fillStyle = 'rgba(94,231,255,0.8)';
  ctx.font = `600 12px ${MONO_STACK}`;
  ctx.textAlign = 'left';
  ctx.fillText('MODEL CYB-PEL-2099', -14, 24);
  ctx.restore();

  // --- 5. 封条（黄色斜纹胶带）---
  ctx.save();
  ctx.translate(310, 196);
  ctx.rotate(0.03);
  drawHazardStripes(ctx, -62, -22, 224, 44, rng, { bar: 18 });
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-62, -22, 224, 44);
  ctx.font = `bold 22px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#120b03';
  ctx.fillText('RESTRICTED', 50, 1);
  ctx.restore();

  // --- 6. 零散喷点 ---
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = `rgba(${rng() < 0.5 ? '255,47,179' : '94,231,255'},${0.06 + rng() * 0.18})`;
    ctx.beginPath();
    ctx.arc(rng() * W, rng() * H, 0.6 + rng() * 2.2, 0, TAU);
    ctx.fill();
  }
}

// -----------------------------------------------------------------------------
// 十四、远景天际线（2048x512，横向无缝）
// -----------------------------------------------------------------------------

/** 画一层楼群剪影：返回每栋楼的数据，供窗灯绘制复用。 */
function skylineLayer(ctx, W, H, rng, opt) {
  const { baseY, minH, maxH, color, towerChance, depth } = opt;
  const towers = [];
  let x = -40;
  while (x < W + 40) {
    const w = 18 + rng() * 74;
    const h = minH + rng() * (maxH - minH);
    const top = baseY - h;
    const lit = rng() < towerChance;
    towers.push({ x, w, top, baseY, lit });
    // 楼体
    ctx.fillStyle = color;
    ctx.fillRect(x, top, w, H - top);
    // 楼顶造型
    const kind = rng();
    if (kind < 0.3) {
      // 天线
      ctx.fillRect(x + w * 0.5 - 1.2, top - 18 - rng() * 40, 2.4, 40 + 18);
    } else if (kind < 0.5) {
      // 阶梯退台
      const sw = w * (0.5 + rng() * 0.25);
      ctx.fillRect(x + (w - sw) / 2, top - 12 - rng() * 16, sw, 34);
    } else if (kind < 0.62) {
      // 圆顶
      ctx.beginPath();
      ctx.ellipse(x + w / 2, top, w * 0.42, 16 + rng() * 14, 0, Math.PI, 0);
      ctx.fill();
    }
    // 深度：越远越淡，用半透明色盖一层
    if (depth < 1) {
      ctx.fillStyle = `rgba(16,10,32,${1 - depth})`;
      ctx.fillRect(x, top, w, H - top);
    }
    x += w + (rng() < 0.18 ? 4 + rng() * 12 : 0);
  }
  return towers;
}

/** 2048x512 远景天际线：透明上方 + 三层楼群 + 零星窗灯 + 顶部霓虹。可横向平铺。 */
function drawSkyline(ctx, W, H) {
  const rng = makeRng(hashString('skyline|0'));
  ctx.clearRect(0, 0, W, H);
  const horizon = H * 0.72;

  // --- 空气霾：地平线附近的洋红 / 青色渐变 ---
  const haze = ctx.createLinearGradient(0, H * 0.25, 0, H);
  haze.addColorStop(0, 'rgba(255,47,179,0)');
  haze.addColorStop(0.55, 'rgba(255,47,179,0.14)');
  haze.addColorStop(0.82, 'rgba(168,107,255,0.22)');
  haze.addColorStop(1, 'rgba(94,231,255,0.16)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, W, H);

  // --- 三层楼群（远 → 近），全部用 tileX 包一层保证左右无缝 ---
  const layers = [
    { baseY: horizon - 34, minH: 40, maxH: 150, color: '#151033', towerChance: 0.12, depth: 0.55 },
    { baseY: horizon - 10, minH: 60, maxH: 200, color: '#0e0a24', towerChance: 0.16, depth: 0.78 },
    { baseY: horizon + 18, minH: 80, maxH: 250, color: '#070510', towerChance: 0.2, depth: 1 },
  ];

  const allTowers = [];
  for (const layer of layers) {
    const towers = [];
    tileX(ctx, W, (octx) => {
      const r2 = makeRng(hashString(`skyline-layer|${layer.baseY}|${layer.minH}`));
      const local = skylineLayer(octx, W, H, r2, layer);
      if (towers.length === 0) towers.push(...local);
    });
    allTowers.push({ layer, towers });
  }

  // --- 窗灯：只在近中层绘制，稀疏分布，形成城市夜景 ---
  for (const { layer, towers } of allTowers) {
    const density = layer.depth > 0.9 ? 0.5 : 0.32;
    for (const t of towers) {
      const cols = Math.max(2, Math.floor(t.w / 9));
      const rows = Math.max(2, Math.floor((layer.baseY - t.top) / 11));
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          if (rng() > density) continue;
          const wx = t.x + 4 + (c * (t.w - 8)) / cols;
          const wy = t.top + 6 + (r * (layer.baseY - t.top - 10)) / rows;
          const kind = rng();
          const col = kind < 0.5 ? 'rgba(255,207,107,0.75)' : kind < 0.82 ? 'rgba(94,231,255,0.7)' : 'rgba(255,47,179,0.7)';
          ctx.fillStyle = col;
          ctx.fillRect(wx, wy, 2.4, 3.2);
        }
      }
    }
  }

  // --- 近景屋顶霓虹条与广告牌光斑 ---
  const near = allTowers[allTowers.length - 1].towers;
  for (const t of near) {
    if (!t.lit) continue;
    const col = rng() < 0.5 ? 'rgba(94,231,255,0.85)' : 'rgba(255,47,179,0.85)';
    ctx.save();
    ctx.shadowColor = col;
    ctx.shadowBlur = 16;
    ctx.fillStyle = col;
    ctx.fillRect(t.x + 3, t.top + 4, t.w - 6, 2.6);
    ctx.restore();
  }

  // --- 地平线雾带：让楼群底部自然融进天空 ---
  const ground = ctx.createLinearGradient(0, horizon - 20, 0, H);
  ground.addColorStop(0, 'rgba(10,6,20,0)');
  ground.addColorStop(0.28, 'rgba(10,6,20,0.72)');
  ground.addColorStop(1, 'rgba(4,3,10,0.98)');
  ctx.fillStyle = ground;
  ctx.fillRect(0, horizon - 20, W, H - horizon + 20);

  // --- 顶部零星飞行器拖尾（极淡）---
  for (let i = 0; i < 14; i++) {
    const x = rng() * W;
    const y = rng() * H * 0.35;
    const len = 40 + rng() * 120;
    const g = ctx.createLinearGradient(x, y, x + len, y - 6);
    g.addColorStop(0, 'rgba(94,231,255,0)');
    g.addColorStop(0.7, 'rgba(94,231,255,0.16)');
    g.addColorStop(1, 'rgba(255,255,255,0.35)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y - 6);
    ctx.stroke();
  }
}

// -----------------------------------------------------------------------------
// 十五、其他常用小贴图
// -----------------------------------------------------------------------------

/** 128x128 角色投影：黑色径向渐变椭圆（软边）。 */
function drawShadowBlob(ctx, W, H) {
  ctx.clearRect(0, 0, W, H);
  const cx = W / 2;
  const cy = H / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, 0.52);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, W / 2);
  g.addColorStop(0, 'rgba(0,0,0,0.9)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.5)');
  g.addColorStop(0.85, 'rgba(0,0,0,0.16)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, W / 2, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** 512x512 斑马线贴片（单块可平铺，供路口使用）。 */
function drawCrosswalk(ctx, W, H) {
  const rng = makeRng(hashString('crosswalk|0'));
  ctx.clearRect(0, 0, W, H);
  const bar = 64;
  const gap = 64;
  const period = bar + gap;
  // 间隙骑在上下边界上，保证纵向平铺无缝
  const start = gap / 2;
  for (let y = start; y < H; y += period) {
    paintWornLine(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(-2, y + bar / 2);
        ctx.lineTo(W + 2, y + bar / 2);
      },
      { width: bar, color: '#e9f7ff', alpha: 0.92, rng }
    );
  }
}

/** 512x512 后巷地面：脏污水泥 + 排水沟 + 油污 + 垃圾碎屑（可平铺）。 */
function drawAlley(ctx, W, H) {
  const rng = makeRng(hashString('alley|0'));
  const noise = makePeriodicNoise(0xa11e);
  fillPixels(ctx, W, H, (x, y) => {
    const n = noise(x / W, y / H, 4, 5);
    const g = 30 + n * 26;
    return [g, g * 0.98, g * 1.02];
  });
  // 水泥板缝
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(0, (i * H) / 2);
    ctx.lineTo(W, (i * H) / 2);
    ctx.moveTo((i * W) / 2, 0);
    ctx.lineTo((i * W) / 2, H);
    ctx.stroke();
  }
  // 排水沟（贴下边缘）
  ctx.fillStyle = '#08080d';
  ctx.fillRect(0, H - 26, W, 26);
  ctx.strokeStyle = 'rgba(120,130,150,0.25)';
  ctx.lineWidth = 2;
  for (let x = 8; x < W; x += 18) {
    ctx.beginPath();
    ctx.moveTo(x, H - 22);
    ctx.lineTo(x, H - 4);
    ctx.stroke();
  }
  // 油污
  for (let i = 0; i < 9; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const r = 20 + rng() * 70;
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const g = ctx.createRadialGradient(x + ox * W, y + oy * H, 0, x + ox * W, y + oy * H, r);
        g.addColorStop(0, 'rgba(4,6,14,0.55)');
        g.addColorStop(0.7, 'rgba(6,10,20,0.25)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x + ox * W - r, y + oy * H - r, r * 2, r * 2);
      }
    }
  }
  // 碎屑 / 纸片
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = `rgba(${140 + rng() * 80},${130 + rng() * 70},${120 + rng() * 70},${0.2 + rng() * 0.4})`;
    ctx.fillRect(rng() * W, rng() * (H - 30), 2 + rng() * 8, 1 + rng() * 4);
  }
  addGrain(ctx, W, H, rng, 10);
}

// -----------------------------------------------------------------------------
// 十六、贴图工厂
// -----------------------------------------------------------------------------

/** 招牌字体参数归一化：只允许系统通用字体，禁止外部字体文件。 */
function resolveSignFont(font) {
  const f = String(font || 'bold').toLowerCase();
  const italic = f.includes('italic');
  let weight = 'bold';
  if (f.includes('900') || f.includes('black') || f.includes('heavy')) weight = '900';
  else if (f.includes('light')) weight = '300';
  else if (f.includes('normal') || f.includes('regular')) weight = '400';
  return { weight: italic ? `${weight} italic` : weight, family: FONT_STACK };
}

/**
 * 程序化贴图工厂。
 *
 * - 所有贴图只生成一次并按 key 缓存，重复获取返回同一个 THREE.Texture；
 * - renderer 可以为 undefined（此时 anisotropy 退化为 1），方便在无 WebGL 环境测试；
 * - 颜色贴图 / 自发光贴图使用 SRGBColorSpace，噪点等数据贴图保持默认。
 */
export class TextureFactory {
  /** @param {THREE.WebGLRenderer} [renderer] */
  constructor(renderer) {
    this.renderer = renderer || null;
    this.cache = new Map();
    this.maxAnisotropy = 1;
    try {
      const caps = this.renderer && this.renderer.capabilities;
      if (caps && typeof caps.getMaxAnisotropy === 'function') {
        const a = caps.getMaxAnisotropy();
        if (typeof a === 'number' && isFinite(a) && a > 0) this.maxAnisotropy = a;
      }
    } catch (err) {
      // 无 WebGL 上下文（例如纯 Node 冒烟）时静默退化为 1，不打断贴图生成
      this.maxAnisotropy = 1;
    }
  }

  /**
   * 内部统一入口：生成 canvas → 绘制 → 包装成 THREE.CanvasTexture → 缓存。
   * @param {string} key 缓存键（同 key 只生成一次）
   * @param {number} w 宽
   * @param {number} h 高
   * @param {(ctx: CanvasRenderingContext2D, w: number, h: number) => void} draw 绘制函数
   * @param {{ repeat?: boolean, srgb?: boolean }} [opts]
   */
  _makeTexture(key, w, h, draw, opts = {}) {
    const cached = this.cache.get(key);
    if (cached) return cached;
    const canvas = createCanvas(w, h);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error(`[textures] 无法创建 2D 上下文：${key} (${w}x${h})`);
    ctx.save();
    draw(ctx, w, h);
    ctx.restore();
    const tex = new THREE.CanvasTexture(canvas);
    // 颜色贴图 / 自发光贴图走 sRGB；噪点等数据贴图保持默认
    tex.colorSpace = opts.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    const repeat = opts.repeat !== false;
    tex.wrapS = tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    tex.anisotropy = this.maxAnisotropy;
    tex.needsUpdate = true;
    // 记录生成信息，便于调试（不影响渲染）
    tex.userData = { key, width: w, height: h };
    this.cache.set(key, tex);
    return tex;
  }

  /** 清空并释放所有缓存贴图（切换画质 / 重建场景时可用）。 */
  dispose() {
    for (const tex of this.cache.values()) {
      try {
        tex.dispose();
      } catch (err) {
        // 忽略单个贴图释放失败，继续释放其余贴图
      }
    }
    this.cache.clear();
  }

  // ---------------------------------------------------------------- 楼宇立面

  /**
   * 楼宇窗户颜色贴图（512×1024）。
   * @param {{ variant?: number, tint?: string }} [opts]
   * variant 0~5 对应六种窗格密度 / 色温 / 亮灯率；tint 为建筑主题色。
   */
  getBuildingWindows({ variant = 0, tint = '#5ee7ff' } = {}) {
    const v = ((Number(variant) | 0) % FACADE_VARIANTS.length + FACADE_VARIANTS.length) % FACADE_VARIANTS.length;
    const color = String(tint || '#5ee7ff');
    this._buildFacadePair(v, color);
    return this.cache.get(`building-windows|${v}|${color}`);
  }

  /** 楼宇自发光贴图（512×1024），只有亮窗发光，楼体全黑。 */
  getBuildingWindowsEmissive({ variant = 0, tint = '#5ee7ff' } = {}) {
    const v = ((Number(variant) | 0) % FACADE_VARIANTS.length + FACADE_VARIANTS.length) % FACADE_VARIANTS.length;
    const color = String(tint || '#5ee7ff');
    this._buildFacadePair(v, color);
    return this.cache.get(`building-windows-emissive|${v}|${color}`);
  }

  /**
   * 成对生成「颜色贴图 + 自发光贴图」：两张图必须同一次绘制产出，
   * 否则窗格位置 / 亮灯状态会错位（emissiveMap 与 map 是逐像素对应的）。
   * @private
   */
  _buildFacadePair(variant, tint) {
    const keyMap = `building-windows|${variant}|${tint}`;
    const keyEmi = `building-windows-emissive|${variant}|${tint}`;
    if (this.cache.has(keyMap) && this.cache.has(keyEmi)) return;
    const W = 512;
    const H = 1024;
    // 颜色贴图
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');
    // 自发光贴图
    const emiCanvas = createCanvas(W, H);
    const ectx = emiCanvas.getContext('2d');
    ectx.fillStyle = '#000';
    ectx.fillRect(0, 0, W, H);
    drawFacade(ctx, ectx, W, H, variant, tint);
    // 立面按 RepeatWrapping 生成（窗格按画布尺寸整除，垂直 / 水平方向都能无缝续接）
    this._registerTexture(keyMap, canvas, W, H, true);
    this._registerTexture(keyEmi, emiCanvas, W, H, true);
  }

  /**
   * 把已有 canvas 包装成 THREE.Texture 并写入缓存。
   * @private
   */
  _registerTexture(key, canvas, w, h, repeat, srgb = true) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    tex.anisotropy = this.maxAnisotropy;
    tex.needsUpdate = true;
    tex.userData = { key, width: w, height: h };
    this.cache.set(key, tex);
    return tex;
  }

  /** 屋顶 / 设备间细节（256×256，可平铺）：管线、通风口、空调外机、警示条纹。 */
  getRoofDetails() {
    return this._makeTexture('roof-details', 256, 256, drawRoofDetails, { repeat: true });
  }

  // ---------------------------------------------------------------- 地面与道路

  /** 湿润沥青路面（512×512，可平铺）。 */
  getAsphalt() {
    return this._makeTexture('asphalt', 512, 512, drawAsphalt, { repeat: true });
  }

  /**
   * 路面标线（512×512，透明背景，可平铺）。
   * @param {'dash'|'solid'|'cross'|'arrow'|'edge'} [type]
   */
  getRoadLines(type = 'dash') {
    const kind = ['dash', 'solid', 'cross', 'arrow', 'edge'].includes(type) ? type : 'dash';
    return this._makeTexture(`road-lines|${kind}`, 512, 512, (ctx, w, h) => drawRoadLines(ctx, w, h, kind), {
      repeat: true,
    });
  }

  /** 人行道砖（256×256，可平铺）。 */
  getSidewalk() {
    return this._makeTexture('sidewalk', 256, 256, drawSidewalk, { repeat: true });
  }

  /** 斑马线贴片（512×512，透明背景，可平铺）。 */
  getCrosswalk() {
    return this._makeTexture('crosswalk', 512, 512, drawCrosswalk, { repeat: true });
  }

  /** 后巷地面（512×512，可平铺）。 */
  getAlley() {
    return this._makeTexture('alley', 512, 512, drawAlley, { repeat: true });
  }

  // ---------------------------------------------------------------- 霓虹与广告

  /**
   * 霓虹灯招牌。
   * @param {string} text 招牌文字
   * @param {{ color?: string, color2?: string, vertical?: boolean, font?: string, glow?: number }} [opts]
   * @returns {THREE.Texture} 横向 512×256；vertical=true 时 256×512
   */
  getNeonSign(text = 'NEON', { color = '#5ee7ff', color2 = '#ff2fb3', vertical = false, font = 'bold', glow = 18 } = {}) {
    const label = String(text == null ? 'NEON' : text);
    const c1 = String(color || '#5ee7ff');
    const c2 = String(color2 || '#ff2fb3');
    const vert = !!vertical;
    const g = Math.max(0, Math.min(80, Number(glow) || 0));
    const f = resolveSignFont(font);
    const key = `neon-sign|${label}|${c1}|${c2}|${vert}|${f.weight}|${g}`;
    const w = vert ? 256 : 512;
    const h = vert ? 512 : 256;
    return this._makeTexture(key, w, h, (ctx, ww, hh) => {
      drawNeonSign(ctx, ww, hh, label, { color: c1, color2: c2, vertical: vert, glow: g, font: f.weight });
    }, { repeat: false });
  }

  /**
   * 全息广告牌（1024×512）。
   * @param {{ title?: string, subtitle?: string, lines?: string[], color?: string, color2?: string,
   *           style?: 'holo'|'glitch'|'brand'|'warning'|'pelican' }} ad
   */
  getBillboard(ad = {}) {
    const a = ad && typeof ad === 'object' ? ad : {};
    const style = ['holo', 'glitch', 'brand', 'warning', 'pelican'].includes(a.style) ? a.style : 'holo';
    const title = String(a.title == null ? 'PELICAN' : a.title);
    const subtitle = String(a.subtitle == null ? '' : a.subtitle);
    const lines = Array.isArray(a.lines) ? a.lines.map((x) => String(x)) : [];
    const color = String(a.color || '#5ee7ff');
    const color2 = String(a.color2 || '#ff2fb3');
    const key = `billboard|${style}|${title}|${subtitle}|${lines.join('~')}|${color}|${color2}`;
    return this._makeTexture(key, 1024, 512, (ctx, w, h) => {
      drawBillboard(ctx, w, h, { title, subtitle, lines, color, color2, style });
    }, { repeat: false });
  }

  /** 鹈鹕头车贴徽标（256×256，透明背景）。 */
  getPelicanDecal() {
    return this._makeTexture('pelican-decal', 256, 256, drawPelicanDecal, { repeat: false });
  }

  // ---------------------------------------------------------------- 特效贴图

  /** 可平铺 RGBA 噪点（256×256），用于雨幕 / 屏幕颗粒 / 粗糙度扰动。 */
  getNoise() {
    return this._makeTexture('noise', 256, 256, drawNoise, { repeat: true, srgb: false });
  }

  /** 径向发光 sprite（128×128），中心亮白 → 指定颜色 → 透明。 */
  getGlowSprite(color = '#5ee7ff') {
    const c = String(color || '#5ee7ff');
    return this._makeTexture(`glow-sprite|${c}`, 128, 128, (ctx, w, h) => drawGlowSprite(ctx, w, h, c), {
      repeat: false,
    });
  }

  /** 柔和烟雾团（128×128，透明背景）。 */
  getSmokePuff() {
    return this._makeTexture('smoke-puff', 128, 128, drawSmokePuff, { repeat: false });
  }

  /** 发光全息网格（512×512，可平铺），用于全息地面 / 投影平台。 */
  getHoloGrid() {
    return this._makeTexture('holo-grid', 512, 512, drawHoloGrid, { repeat: true });
  }

  /** 涂鸦 / 警告贴纸集（512×256，透明背景）。 */
  getGraphiti() {
    return this._makeTexture('graffiti', 512, 256, drawGraffiti, { repeat: true });
  }

  /** 远景天际线背板（2048×512，上方透明，横向可平铺）。 */
  getSkyline() {
    return this._makeTexture('skyline', 2048, 512, drawSkyline, { repeat: true });
  }

  /** 角色投影（128×128，黑色径向渐变椭圆，透明背景）。 */
  getShadowBlob() {
    return this._makeTexture('shadow-blob', 128, 128, drawShadowBlob, { repeat: false });
  }
}

/**
 * 便捷创建函数：每次调用返回一个新的 TextureFactory。
 * @param {THREE.WebGLRenderer} [renderer]
 * @returns {TextureFactory}
 */
export function createTextureFactory(renderer) {
  return new TextureFactory(renderer);
}




