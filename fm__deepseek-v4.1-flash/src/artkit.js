/**
 * 长卷共用画笔：颜色、山脊、光晕、星子与薄雾。
 * 全部为纯 Canvas 2D 矢量绘制，不依赖任何外部素材。
 */
export const TAU = Math.PI * 2;

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const fract = (v) => v - Math.floor(v);
export const mod = (v, n) => ((v % n) + n) % n;

export function smoothstep(edge0, edge1, v) {
  const t = clamp((v - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function hash(n) {
  return fract(Math.sin(n * 127.1 + 311.7) * 43758.5453123);
}

export function hash2(a, b) {
  return hash(a * 1.371 + b * 19.19 + 0.73);
}

const hexCache = new Map();

export function hexToRgb(hex) {
  const cached = hexCache.get(hex);
  if (cached) return cached;
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const out = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  hexCache.set(hex, out);
  return out;
}

export function rgba(hex, alpha = 1) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function mixHex(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const c = ca.map((v, i) => Math.round(lerp(v, cb[i], t)));
  return `#${c.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('')}`;
}

export function linearGradient(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [at, color] of stops) g.addColorStop(clamp(at, 0, 1), color);
  return g;
}

export function fillSky(ctx, w, h, stops, bottom = h) {
  ctx.fillStyle = linearGradient(ctx, 0, 0, 0, bottom, stops);
  ctx.fillRect(0, 0, w, h + 2);
}

export function glow(ctx, x, y, r, color, alpha = 1) {
  if (r <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, 0.62 * alpha));
  g.addColorStop(0.34, rgba(color, 0.28 * alpha));
  g.addColorStop(0.68, rgba(color, 0.08 * alpha));
  g.addColorStop(1, rgba(color, 0));
  ctx.save();
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function drawSun(ctx, x, y, r, opts = {}) {
  const {
    glowColor = '#ffd27a',
    glowAlpha = 0.72,
    glowSize = 5.2,
    top = '#fff4d6',
    bottom = '#ffb15a',
    ring = null,
    ringAlpha = 0.45,
  } = opts;
  glow(ctx, x, y, r * glowSize, glowColor, glowAlpha);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = linearGradient(ctx, x, y - r, x, y + r, [[0, top], [0.58, bottom], [1, bottom]]);
  ctx.fill();
  if (ring) {
    ctx.strokeStyle = rgba(ring, ringAlpha);
    ctx.lineWidth = Math.max(1, r * 0.035);
    ctx.beginPath();
    ctx.arc(x, y, r * 1.08, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

function traceRidge(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i += 1) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    ctx.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last[0], last[1]);
}

/**
 * 画一层写意山脊。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {object} opts
 */
export function ridge(ctx, w, h, opts = {}) {
  const {
    baseY = h * 0.6,
    amp = 100,
    seed = 1,
    color = '#17353b',
    alpha = 1,
    bottomY = h + 4,
    points = 30,
    rim = null,
    rimAlpha = 0.22,
    rimWidth = 1.6,
    shift = 0,
    power = 1.45,
    skew = 0,
  } = opts;
  const n = Math.max(8, Math.round(points));
  const pts = [];
  for (let i = 0; i <= n; i += 1) {
    const k = i / n;
    const x = -w * 0.08 + k * w * 1.16 + shift;
    const n1 = hash(seed + i * 1.73);
    const n2 = hash2(seed * 1.31 + i * 2.17, 4.2);
    const bump = Math.pow(n1 * 0.62 + n2 * 0.38, power);
    const drift = skew * Math.sin(k * Math.PI);
    pts.push([x, baseY - amp * bump + drift]);
  }
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], bottomY);
  for (const [px, py] of pts) ctx.lineTo(px, py);
  // 用平滑的顶部曲线替换折线：直接重新描一条曲线路径
  ctx.closePath();
  ctx.beginPath();
  ctx.moveTo(pts[0][0], bottomY);
  ctx.lineTo(pts[0][0], pts[0][1]);
  traceRidge(ctx, pts);
  ctx.lineTo(pts[pts.length - 1][0], bottomY);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (rim) {
    ctx.strokeStyle = rgba(rim, rimAlpha);
    ctx.lineWidth = rimWidth;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    traceRidge(ctx, pts);
    ctx.stroke();
  }
  ctx.restore();
  return pts;
}

export function stars(ctx, w, h, opts = {}) {
  const {
    count = 70,
    seed = 1,
    t = 0,
    maxY = h * 0.5,
    color = '#fff1cf',
    minAlpha = 0.08,
    maxAlpha = 0.72,
    size = 1.3,
  } = opts;
  ctx.save();
  for (let i = 0; i < count; i += 1) {
    const px = hash(seed + i * 3.17) * w;
    const py = Math.pow(hash(seed * 2.1 + i * 5.53), 1.25) * maxY;
    const twinkle = 0.55 + 0.45 * Math.sin(t * (0.5 + hash(i + seed) * 1.4) + i * 2.3);
    const a = lerp(minAlpha, maxAlpha, hash(i * 1.9 + seed)) * twinkle;
    const r = size * (0.55 + hash(i * 7.1 + seed) * 0.9);
    ctx.globalAlpha = a;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, TAU);
    ctx.fill();
    if (r > 1.45) {
      ctx.globalAlpha = a * 0.4;
      ctx.fillRect(px - r * 3.2, py - 0.35, r * 6.4, 0.7);
      ctx.fillRect(px - 0.35, py - r * 3.2, 0.7, r * 6.4);
    }
  }
  ctx.restore();
}

export function mistBand(ctx, x, y, width, height, color, alpha = 1) {
  const left = x - width / 2;
  const right = x + width / 2;
  ctx.save();
  const g = ctx.createLinearGradient(left, 0, right, 0);
  g.addColorStop(0, rgba(color, 0));
  g.addColorStop(0.28, rgba(color, 0.62 * alpha));
  g.addColorStop(0.55, rgba(color, alpha));
  g.addColorStop(0.82, rgba(color, 0.5 * alpha));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, width / 2, height / 2, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function softEllipse(ctx, cx, cy, rx, ry, color, alpha = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / Math.max(1, rx));
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.55, rgba(color, alpha * 0.45));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/** 弧形山脊/坡面填充：从左侧基线沿贝塞尔到右侧基线，再落到底部。 */
export function hill(ctx, w, h, opts = {}) {
  const {
    leftY = h * 0.8,
    rightY = h * 0.8,
    lift = 60,
    liftAt = 0.5,
    seed = 1,
    color = '#173b3a',
    bottomY = h + 4,
  } = opts;
  const c1x = w * 0.28;
  const c1y = leftY - lift * (0.65 + hash(seed) * 0.5);
  const c2x = w * 0.68;
  const c2y = rightY - lift * (0.65 + hash(seed * 2.3 + 1) * 0.5);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-10, bottomY);
  ctx.lineTo(-10, leftY);
  ctx.bezierCurveTo(c1x, c1y, c2x, c2y, w + 10, rightY);
  ctx.lineTo(w + 10, bottomY);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
  return { c1x, c1y, c2x, c2y, leftY, rightY, liftAt };
}

/** 逐行输出可读性更好的色带（用于沙丘、水纹等）。 */
export function waveLine(ctx, x0, x1, y, amp, wavelength, phase, color, width = 1.4, alpha = 1) {
  ctx.save();
  ctx.strokeStyle = typeof color === 'string' && color.startsWith('#') ? rgba(color, alpha) : color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const steps = Math.max(8, Math.ceil((x1 - x0) / 8));
  for (let i = 0; i <= steps; i += 1) {
    const x = lerp(x0, x1, i / steps);
    const py = y + Math.sin((x / wavelength) * TAU + phase) * amp;
    if (i === 0) ctx.moveTo(x, py);
    else ctx.lineTo(x, py);
  }
  ctx.stroke();
  ctx.restore();
}
