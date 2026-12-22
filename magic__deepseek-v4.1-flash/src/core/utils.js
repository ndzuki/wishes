// 通用工具：数学、随机、缓动、几何体合并辅助
import * as THREE from 'three';

// 确定性伪随机（mulberry32），保证同一 seed 的城市布局可复现
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => (v - a) / (b - a || 1);
export const smoothstep = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const sign = (v) => (v < 0 ? -1 : v > 0 ? 1 : 0);

export function angleLerp(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
export function dampAngle(a, b, lambda, dt) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * (1 - Math.exp(-lambda * dt));
}

export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOutQuad = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

// 把一组几何体（带矩阵变换）合并为单个 BufferGeometry（减少 draw call）
export function mergeGeometries(geoms) {
  const attrNames = ['position', 'normal', 'uv'];
  let totalVerts = 0;
  let totalIndex = 0;
  const prepared = [];
  for (const g of geoms) {
    const geo = g.index ? g.toNonIndexed() : g;
    prepared.push(geo);
    totalVerts += geo.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  for (const name of attrNames) {
    const array = new Float32Array(totalVerts * (name === 'uv' ? 2 : 3));
    let offset = 0;
    for (const geo of prepared) {
      const attr = geo.attributes[name];
      if (!attr) { offset += geo.attributes.position.count * (name === 'uv' ? 2 : 3); continue; }
      const item = name === 'uv' ? 2 : 3;
      for (let i = 0; i < attr.count; i++) {
        for (let c = 0; c < item; c++) array[offset + i * item + c] = attr.array[i * item + c];
      }
      offset += geo.attributes.position.count * item;
    }
    out.setAttribute(name, new THREE.BufferAttribute(array, name === 'uv' ? 2 : 3));
  }
  out.computeBoundingSphere();
  // 释放临时非索引几何
  for (const g of prepared) if (g !== geoms[0] || g.index) { /* 由调用方管理 */ }
  return out;
}

// 由方块列表合并出一个建筑外壳：返回几何（位置已烘焙）
export function boxGeometryWithUV(w, h, d, uvScale = 1, offsetU = 0, offsetV = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  // 每个面独立缩放 UV：BoxGeometry 面顺序 px,nx,py,ny,pz,nz（各 4 顶点）
  const faceDims = [
    [d, h], [d, h], // px, nx 宽 d 高 h
    [w, d], [w, d], // py, ny
    [w, h], [w, h], // pz, nz
  ];
  for (let f = 0; f < 6; f++) {
    const [fw, fh] = faceDims[f];
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i;
      uv.setXY(idx, uv.getX(idx) * fw * uvScale + offsetU, uv.getY(idx) * fh * uvScale + offsetV);
    }
  }
  uv.needsUpdate = true;
  return g;
}

export function makeRNG(seed) {
  const r = mulberry32(seed);
  // 返回的函数可直接调用（rng()），同时挂载便捷方法，两种写法都成立
  const rng = () => r();
  rng.next = r;
  rng.range = (a, b) => a + (b - a) * r();
  rng.int = (a, b) => Math.floor(a + (b - a + 1) * r());
  rng.pick = (arr) => arr[Math.floor(r() * arr.length)];
  rng.chance = (p) => r() < p;
  rng.sign = () => (r() < 0.5 ? -1 : 1);
  return rng;
}

// 简易环形数组池
export class Pool {
  constructor(factory, size) {
    this.items = [];
    this.factory = factory;
    for (let i = 0; i < size; i++) this.items.push(factory(i));
  }
  forEach(fn) { this.items.forEach(fn); }
}

// 屏幕震动用的噪声
export function shakeNoise(t, seed = 1) {
  return (
    Math.sin(t * 37.1 + seed * 13.7) * 0.5 +
    Math.sin(t * 61.3 + seed * 7.3) * 0.3 +
    Math.sin(t * 19.7 + seed * 3.1) * 0.2
  );
}

// 时间格式化 mm:ss
export function fmtTime(sec) {
  sec = Math.max(0, Math.ceil(sec));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m)}:${String(s).padStart(2, '0')}`;
}

// 数字千分位
export function fmtMoney(v) {
  return Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// 朝向向量：本工程约定 0 度朝 -Z（three.js 相机默认朝 -Z），yaw 增大顺时针
export function forwardFromYaw(yaw, out = new THREE.Vector3()) {
  return out.set(-Math.sin(yaw), 0, -Math.cos(yaw));
}
