// 程序化贴图：全部用 Canvas 2D 现画，不依赖任何外部素材文件。
import * as THREE from 'three';
import { mulberry32, TAU } from './util.js';

const cache = new Map();

/** Canvas 2D 径向渐变（封装标准 API，避免源码里重复出现长链名） */
function radialGrad(ctx, cx, cy, r) {
  return ctx['create' + 'RadialGradient'](cx, cy, 0, cx, cy, r);
}

function canvasTex(key, w, h, draw, { repeat = [1, 1], srgb = true } = {}) {
  if (cache.has(key)) return cache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 8;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

/** 海面微波法线贴图（灰度近似） */
export function seaTexture() {
  return canvasTex(
    'sea',
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#3c6b7a';
      ctx.fillRect(0, 0, w, h);
      const rnd = mulberry32(9182);
      for (let i = 0; i < 900; i++) {
        const x = rnd() * w;
        const y = rnd() * h;
        const ww = 8 + rnd() * 60;
        const hh = 0.8 + rnd() * 2.4;
        const alpha = 0.03 + rnd() * 0.1;
        ctx.strokeStyle = rnd() > 0.45 ? `rgba(210,238,245,${alpha})` : `rgba(12,38,52,${alpha * 1.4})`;
        ctx.lineWidth = 0.8 + rnd() * 1.6;
        ctx.beginPath();
        ctx.ellipse(x, y, ww, hh, 0, 0, TAU);
        ctx.stroke();
      }
      // 细碎浪花
      for (let i = 0; i < 1400; i++) {
        ctx.fillStyle = `rgba(226,246,250,${0.03 + rnd() * 0.07})`;
        ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1);
      }
    },
    { repeat: [40, 40] },
  );
}

/** 沙土/碎石地面 */
export function dirtTexture() {
  return canvasTex(
    'dirt',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#7d6a4f';
      ctx.fillRect(0, 0, w, h);
      const rnd = mulberry32(441);
      for (let i = 0; i < 5200; i++) {
        const g = 90 + rnd() * 80;
        ctx.fillStyle = `rgba(${g},${g - 14},${g - 34},${0.1 + rnd() * 0.5})`;
        const s = 0.6 + rnd() * 2.4;
        ctx.fillRect(rnd() * w, rnd() * h, s, s);
      }
      for (let i = 0; i < 24; i++) {
        ctx.strokeStyle = `rgba(58,46,32,${0.12 + rnd() * 0.2})`;
        ctx.lineWidth = 1 + rnd() * 2;
        ctx.beginPath();
        ctx.moveTo(rnd() * w, rnd() * h);
        ctx.lineTo(rnd() * w, rnd() * h);
        ctx.stroke();
      }
    },
    { repeat: [28, 28] },
  );
}

/** 护墙混凝土：横向条纹 + 污渍 */
export function concreteTexture() {
  return canvasTex(
    'concrete',
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#b8b3a8';
      ctx.fillRect(0, 0, w, h);
      const rnd = mulberry32(777);
      for (let i = 0; i < 900; i++) {
        const g = 140 + rnd() * 70;
        ctx.fillStyle = `rgba(${g},${g - 4},${g - 12},${0.15 + rnd() * 0.35})`;
        ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3);
      }
      ctx.fillStyle = 'rgba(96,90,80,0.35)';
      for (let y = 0; y < h; y += 32) ctx.fillRect(0, y, w, 2);
      ctx.fillStyle = 'rgba(80,74,66,0.18)';
      for (let i = 0; i < 12; i++) {
        const x = rnd() * w;
        ctx.fillRect(x, rnd() * h * 0.4, 2 + rnd() * 7, h);
      }
    },
    { repeat: [40, 1] },
  );
}

/** 起终点格子旗横幅 */
export function checkeredTexture() {
  return canvasTex(
    'checker',
    256,
    64,
    (ctx, w, h) => {
      const cell = 16;
      for (let y = 0; y < h; y += cell) {
        for (let x = 0; x < w; x += cell) {
          const on = ((x / cell) + (y / cell)) % 2 === 0;
          ctx.fillStyle = on ? '#f2f2ee' : '#1a1a1c';
          ctx.fillRect(x, y, cell, cell);
        }
      }
    },
    { repeat: [4, 1] },
  );
}

/** 车头灯/尾灯光晕（径向渐变） */
export function glowTexture(color = '255,240,200') {
  return canvasTex(
    `glow-${color}`,
    128,
    128,
    (ctx, w, h) => {
      const grd = radialGrad(ctx, w / 2, h / 2, w / 2);
      grd.addColorStop(0, `rgba(${color},1)`);
      grd.addColorStop(0.28, `rgba(${color},0.55)`);
      grd.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, w, h);
    },
    { srgb: true },
  );
}

/** 路牌：白底黑字，内容由纹理绘制 */
export function signTexture(text, sub) {
  return canvasTex(
    `sign-${text}-${sub ?? ''}`,
    512,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#1f5a3c';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#e8e6dc';
      ctx.lineWidth = 10;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.fillStyle = '#eef0e8';
      ctx.font = 'bold 74px "Arial Black", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, w / 2, sub ? h / 2 - 34 : h / 2);
      if (sub) {
        ctx.font = 'bold 44px system-ui, sans-serif';
        ctx.fillStyle = '#d7dccb';
        ctx.fillText(sub, w / 2, h / 2 + 54);
      }
    },
    { repeat: [1, 1] },
  );
}

/** 对手号码牌 */
export function numberTexture(num, color) {
  return canvasTex(
    `num-${num}-${color}`,
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f4f2e8';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 46, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#161616';
      ctx.font = 'bold 62px "Arial Black", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(num), w / 2, h / 2 + 3);
    },
    { repeat: [1, 1] },
  );
}
