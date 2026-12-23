// 通用数学与格式工具：只放与框架无关的小函数，保持各模块轻量。
export const TAU = Math.PI * 2;

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
/** 与帧率无关的指数平滑：lambda 越大跟得越紧 */
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const sign = (v) => (v < 0 ? -1 : v > 0 ? 1 : 0);

export function rand(min, max) {
  return min + Math.random() * (max - min);
}

export function randInt(min, max) {
  return Math.floor(rand(min, max + 1));
}

export function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

/** 可复现的伪随机数：场景布置用它，保证每次刷新同一赛道看起来一致 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 把任意角度归一到 (-PI, PI]，用于比较朝向差 */
export function wrapAngle(a) {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
}

/** 里程差（环形赛道），结果落在 (-len/2, len/2] */
export function wrapDelta(d, len) {
  let r = d % len;
  if (r > len / 2) r -= len;
  if (r <= -len / 2) r += len;
  return r;
}

export function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

export function formatTimeShort(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return '--:--.--';
  return formatTime(sec);
}

export const kmh = (ms) => Math.round(ms * 3.6);

/** 由小到大排名的稳定比较器 */
export function byDesc(key) {
  return (a, b) => key(b) - key(a);
}
