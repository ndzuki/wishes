import * as THREE from 'three';

/** 画一条带轻微起伏的木纹线 */
function grainLine(g, x, width, height, color, wobble, seed) {
  g.strokeStyle = color;
  g.lineWidth = 1 + (seed % 2);
  g.beginPath();
  let x0 = x;
  for (let y = 0; y <= height; y += 16) {
    const dx = Math.sin((y + seed * 37) * 0.045) * wobble;
    if (y === 0) g.moveTo(x0 + dx, y);
    else g.lineTo(x0 + dx, y);
  }
  g.stroke();
}

/** 程序生成的栈道木板贴图（沿 v 方向铺设，u 方向 4 块板） */
export function makeWoodTexture(maxAnisotropy = 4) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  const cols = 4;
  const w = size / cols;
  const bases = ['#a86b3c', '#9c6034', '#b17443', '#a2663a', '#b57b4a', '#96603a'];

  for (let i = 0; i < cols; i++) {
    const x = i * w;
    const grad = g.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, bases[(i * 2) % bases.length]);
    grad.addColorStop(0.5, bases[(i * 2 + 1) % bases.length]);
    grad.addColorStop(1, bases[(i * 2) % bases.length]);
    g.fillStyle = grad;
    g.fillRect(x, 0, w, size);

    // 木纹
    for (let k = 0; k < 16; k++) {
      const gx = x + 8 + Math.random() * (w - 16);
      const dark = Math.random() > 0.45;
      grainLine(
        g,
        gx,
        w,
        size,
        dark ? 'rgba(70, 38, 18, 0.22)' : 'rgba(240, 196, 140, 0.16)',
        3 + Math.random() * 4,
        k + i * 17,
      );
    }
    // 木节
    for (let k = 0; k < 2; k++) {
      const kx = x + w * (0.25 + Math.random() * 0.5);
      const ky = Math.random() * size;
      const r = 5 + Math.random() * 6;
      const rg = g.createRadialGradient(kx, ky, 1, kx, ky, r * 1.8);
      rg.addColorStop(0, 'rgba(74, 40, 18, 0.65)');
      rg.addColorStop(0.55, 'rgba(110, 62, 30, 0.35)');
      rg.addColorStop(1, 'rgba(110, 62, 30, 0)');
      g.fillStyle = rg;
      g.beginPath();
      g.ellipse(kx, ky, r * 1.2, r * 2, 0, 0, Math.PI * 2);
      g.fill();
    }
    // 板与板之间的接缝
    g.fillStyle = 'rgba(38, 20, 10, 0.85)';
    g.fillRect(x - 2, 0, 4, size);
    g.fillStyle = 'rgba(255, 214, 160, 0.28)';
    g.fillRect(x + 2, 0, 2, size);
    // 横向拼缝
    const joints = 1 + (i % 2);
    for (let j = 0; j < joints; j++) {
      const jy = ((i * 0.31 + j * 0.53 + 0.17) % 1) * size;
      g.fillStyle = 'rgba(40, 22, 10, 0.7)';
      g.fillRect(x, jy, w, 3);
      g.fillStyle = 'rgba(255, 214, 160, 0.16)';
      g.fillRect(x, jy + 3, w, 2);
    }
  }
  // 钉子
  g.fillStyle = 'rgba(48, 42, 38, 0.75)';
  for (let i = 0; i < cols; i++) {
    for (const ny of [24, size / 2 - 6, size - 24]) {
      for (const nx of [i * w + 14, (i + 1) * w - 14]) {
        g.beginPath();
        g.arc(nx, ny, 2.4, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** 藤编车篮贴图 */
export function makeWickerTexture(maxAnisotropy = 4) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  g.fillStyle = '#6b4222';
  g.fillRect(0, 0, size, size);

  const rows = 10;
  const cols = 8;
  const rh = size / rows;
  const cw = size / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const offset = (r % 2) * (cw / 2);
      const x = c * cw + offset;
      const y = r * rh;
      const grad = g.createLinearGradient(x, y, x, y + rh);
      grad.addColorStop(0, '#d9a163');
      grad.addColorStop(0.45, '#b37a41');
      grad.addColorStop(1, '#7d4d25');
      g.fillStyle = grad;
      for (const dx of [0, -size]) {
        g.beginPath();
        g.roundRect(x + dx + 2, y + 3, cw - 4, rh - 6, 5);
        g.fill();
      }
      g.strokeStyle = 'rgba(50, 28, 12, 0.35)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x + 4, y + rh * 0.5);
      g.lineTo(x + cw - 4, y + rh * 0.5);
      g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** 柔和的径向光晕精灵贴图 */
export function makeGlowTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.18, 'rgba(255,244,214,0.85)');
  grad.addColorStop(0.45, 'rgba(255,205,140,0.32)');
  grad.addColorStop(1, 'rgba(255,180,110,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 圆形软阴影/光斑贴图 */
export function makeSoftDotTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.5, 'rgba(255,230,190,0.5)');
  grad.addColorStop(1, 'rgba(255,220,180,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}
