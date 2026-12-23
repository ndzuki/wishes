import {
  TAU,
  clamp,
  drawSun,
  fillSky,
  glow,
  hash,
  linearGradient,
  mistBand,
  mod,
  rgba,
  ridge,
  roundRectPath,
  softEllipse,
  stars,
  waveLine,
} from '../artkit.js';

function drawClouds(ctx, w, H, t, p) {
  const bands = [
    [0.24, 0.38, 0.3, 0.018, '#ffe3b8', 0.22, 4],
    [0.58, 0.31, 0.26, 0.014, '#ffd19c', 0.18, 6],
    [0.83, 0.52, 0.3, 0.02, '#fff0cf', 0.2, 5],
    [0.44, 0.57, 0.36, 0.015, '#ffc99a', 0.14, 7],
  ];
  ctx.save();
  for (let i = 0; i < bands.length; i += 1) {
    const [fx, fy, fw, fh, col, a, speed] = bands[i];
    const x = mod(fx * w + t * speed + 160, w + w * 0.36) - w * 0.18;
    const y = H * fy + Math.sin(t * 0.25 + i) * 3;
    const ww = w * fw;
    const hh = H * fh + 8 * p;
    ctx.fillStyle = linearGradient(ctx, x - ww / 2, 0, x + ww / 2, 0, [
      [0, rgba(col, 0)],
      [0.35, rgba(col, a)],
      [0.7, rgba(col, a * 0.7)],
      [1, rgba(col, 0)],
    ]);
    ctx.beginPath();
    ctx.ellipse(x, y, ww / 2, hh, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawSpaceStation(ctx, x, y, s, t) {
  ctx.save();
  ctx.translate(x + Math.sin(t * 0.25) * 4, y + Math.sin(t * 0.7) * 3);
  ctx.scale(s, s);
  ctx.rotate(-0.14 + Math.sin(t * 0.35) * 0.035);

  // 背光
  glow(ctx, 0, 0, 140, '#bfe7ff', 0.16);

  // 太阳能帆板
  for (const dir of [-1, 1]) {
    for (const row of [-1, 1]) {
      const px = dir * 46;
      const py = row * 13;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(dir * 0.05 * row);
      ctx.fillStyle = linearGradient(ctx, -28, 0, 28, 0, [
        [0, '#1f4c86'],
        [0.48, '#3f8fc4'],
        [0.78, '#8cd1ef'],
        [1, '#2e6ea8'],
      ]);
      ctx.beginPath();
      ctx.roundRect(-29, -9.5, 58, 19, 2.4);
      ctx.fill();
      ctx.strokeStyle = rgba('#d9f3ff', 0.65);
      ctx.lineWidth = 1;
      ctx.stroke();
      // 电池格栅
      ctx.strokeStyle = rgba('#c8ebfb', 0.26);
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * 10, -9);
        ctx.lineTo(i * 10, 9);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-29, 0);
      ctx.lineTo(29, 0);
      ctx.stroke();
      ctx.restore();
    }
    // 桁架
    ctx.strokeStyle = '#dbe6e8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(dir * 12, 0);
    ctx.lineTo(dir * 20, 0);
    ctx.stroke();
  }

  // 舱段
  ctx.fillStyle = linearGradient(ctx, 0, -13, 0, 13, [
    [0, '#fffdf4'],
    [0.5, '#dfe2db'],
    [1, '#8b9a9c'],
  ]);
  roundRectPath(ctx, -22, -12, 44, 24, 9);
  ctx.fill();
  ctx.strokeStyle = rgba('#325362', 0.5);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // 舱段环缝与高光
  ctx.strokeStyle = rgba('#4c6f7c', 0.42);
  for (const dx of [-9, 5]) {
    ctx.beginPath();
    ctx.moveTo(dx, -11);
    ctx.lineTo(dx, 11);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#ffffff', 0.8);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-12, -8);
  ctx.lineTo(11, -8);
  ctx.stroke();
  // 对接舱
  roundRectPath(ctx, 22, -6, 14, 12, 4);
  ctx.fillStyle = '#d7dedb';
  ctx.fill();
  ctx.strokeStyle = rgba('#325362', 0.45);
  ctx.stroke();
  // 小机械臂
  ctx.strokeStyle = '#d9e3e2';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-14, 12);
  ctx.lineTo(-24, 26);
  ctx.lineTo(-12, 34);
  ctx.stroke();
  ctx.fillStyle = rgba('#ffd47f', 0.85);
  ctx.beginPath();
  ctx.arc(12, 0, 2, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawKite(ctx, x, y, s, t) {
  ctx.save();
  ctx.translate(x + Math.sin(t * 0.8) * 6, y + Math.cos(t * 0.65) * 5);
  ctx.rotate(-0.22 + Math.sin(t * 0.9) * 0.1);
  ctx.scale(s, s);
  // 飘带
  ctx.strokeStyle = rgba('#f0b765', 0.8);
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 6, 25);
    ctx.bezierCurveTo(dir * 16 + Math.sin(t * 2.2 + dir) * 8, 44, dir * 8, 62, dir * 14 + Math.sin(t * 2 + dir) * 9, 82);
    ctx.stroke();
  }
  // 翅膀
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.quadraticCurveTo(-58, -38, -74, -4);
  ctx.quadraticCurveTo(-42, 2, -16, 21);
  ctx.quadraticCurveTo(-8, 37, 0, 60);
  ctx.quadraticCurveTo(8, 37, 16, 21);
  ctx.quadraticCurveTo(42, 2, 74, -4);
  ctx.quadraticCurveTo(58, -38, 0, -6);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, -60, -30, 50, 46, [
    [0, '#cf3f31'],
    [0.48, '#b63229'],
    [1, '#7e2222'],
  ]);
  ctx.fill();
  ctx.strokeStyle = rgba('#ffd58b', 0.75);
  ctx.lineWidth = 2;
  ctx.stroke();
  // 燕身与金纹
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.quadraticCurveTo(12, 8, 0, 46);
  ctx.quadraticCurveTo(-12, 8, 0, -24);
  ctx.fillStyle = '#f2c470';
  ctx.fill();
  ctx.strokeStyle = rgba('#5e1d1d', 0.6);
  ctx.lineWidth = 1.6;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(dir * 27, 2, 13, dir < 0 ? Math.PI * 0.35 : Math.PI * 0.3, dir < 0 ? Math.PI * 1.1 : Math.PI * 1.35);
    ctx.stroke();
  }
  ctx.fillStyle = '#2c1a1a';
  ctx.beginPath();
  ctx.arc(-6, -9, 2.2, 0, TAU);
  ctx.arc(6, -9, 2.2, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawDrone(ctx, x, y, s, t) {
  ctx.save();
  ctx.translate(x + Math.sin(t * 0.55) * 14, y + Math.sin(t * 1.6) * 4);
  ctx.scale(s, s);
  ctx.rotate(0.06 + Math.sin(t * 0.8) * 0.04);
  // 旋翼模糊
  for (const [dx, dy] of [[-22, -6], [22, -6], [-22, 7], [22, 7]]) {
    ctx.strokeStyle = rgba('#e9f6f5', 0.45);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(dx, dy - 3, 13, 3.2, 0, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(dx, dy - 3);
    ctx.lineTo(dx, dy + 2);
    ctx.strokeStyle = rgba('#34555c', 0.8);
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.strokeStyle = '#35545c';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-22, 1);
  ctx.lineTo(22, 1);
  ctx.stroke();
  roundRectPath(ctx, -13, -6, 26, 12, 5);
  ctx.fillStyle = linearGradient(ctx, 0, -6, 0, 8, [[0, '#f7f6ef'], [1, '#8e9c9f']]);
  ctx.fill();
  ctx.strokeStyle = rgba('#2e4a50', 0.6);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = rgba('#59d8c1', 0.9);
  ctx.beginPath();
  ctx.arc(7, 0, 2, 0, TAU);
  ctx.fill();
  // 小包裹
  ctx.strokeStyle = rgba('#51686a', 0.7);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.lineTo(0, 17);
  ctx.stroke();
  roundRectPath(ctx, -9, 15, 18, 13, 3);
  ctx.fillStyle = '#e39a58';
  ctx.fill();
  ctx.strokeStyle = rgba('#8c4c2d', 0.72);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-9, 20);
  ctx.lineTo(9, 20);
  ctx.stroke();
  ctx.restore();
}

function drawHillCleanEnergy(ctx, w, h, H, G, t, z, p) {
  const gap = G - H;
  // 左侧青绿缓坡
  ctx.save();
  const hillPath = () => {
    ctx.beginPath();
    ctx.moveTo(-10, G + 12);
    ctx.lineTo(-10, H + gap * 0.34);
    ctx.bezierCurveTo(w * 0.07, H + gap * 0.16, w * 0.18, H + gap * 0.22, w * 0.285, G - gap * 0.13);
    ctx.bezierCurveTo(w * 0.33, G - gap * 0.08, w * 0.36, G + gap * 0.02, w * 0.395, G + gap * 0.1);
    ctx.lineTo(w * 0.395, G + 16);
    ctx.lineTo(-10, G + 16);
    ctx.closePath();
  };
  hillPath();
  ctx.fillStyle = linearGradient(ctx, 0, H + gap * 0.25, 0, G + 10, [
    [0, '#98b978'],
    [0.35, '#5d9568'],
    [0.75, '#2f6c56'],
    [1, '#1a4c44'],
  ]);
  ctx.fill();
  ctx.strokeStyle = rgba('#ffe2a6', 0.48);
  ctx.lineWidth = 2 * z;
  ctx.beginPath();
  ctx.moveTo(-10, H + gap * 0.34);
  ctx.bezierCurveTo(w * 0.07, H + gap * 0.16, w * 0.18, H + gap * 0.22, w * 0.285, G - gap * 0.13);
  ctx.bezierCurveTo(w * 0.33, G - gap * 0.08, w * 0.36, G + gap * 0.02, w * 0.395, G + gap * 0.1);
  ctx.stroke();
  // 坡面等高线
  ctx.strokeStyle = rgba('#e9e3b8', 0.14);
  ctx.lineWidth = 1.2 * p;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(0, H + gap * (0.42 + i * 0.13));
    ctx.bezierCurveTo(w * 0.1, H + gap * (0.3 + i * 0.13), w * 0.22, H + gap * (0.38 + i * 0.13), w * 0.36, G - gap * (0.08 - i * 0.035));
    ctx.stroke();
  }
  // 坡上小树
  for (let i = 0; i < 16; i += 1) {
    const fx = 0.015 + hash(i * 2.3 + 4) * 0.31;
    const baseY = G - gap * 0.2 + hash(i * 3.1 + 9) * gap * 0.26;
    const r = (10 + hash(i + 3) * 13) * z;
    ctx.strokeStyle = rgba('#1a342d', 0.8);
    ctx.lineWidth = 1.8 * z;
    ctx.beginPath();
    ctx.moveTo(w * fx, baseY);
    ctx.lineTo(w * fx + 1.4 * z, baseY - r * 0.8);
    ctx.stroke();
    softEllipse(ctx, w * fx, baseY - r, r * 1.05, r * 0.82, i % 3 === 0 ? '#c1d391' : '#3e7d5b', 0.78);
    softEllipse(ctx, w * fx - r * 0.22, baseY - r * 1.25, r * 0.6, r * 0.46, '#e4e3a6', 0.36);
  }

  // 光伏板阵
  ctx.save();
  for (let row = 0; row < 2; row += 1) {
    for (let i = 0; i < 6; i += 1) {
      const px = w * (0.038 + i * 0.043 + row * 0.012);
      const py = G - gap * (0.17 - row * 0.1) + Math.sin(i * 1.7 + row) * gap * 0.025;
      const s = (1.3 - row * 0.2) * z;
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(s, s);
      ctx.strokeStyle = '#4c5c58';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-8, 9);
      ctx.lineTo(-7, 2);
      ctx.moveTo(8, 7);
      ctx.lineTo(7, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(-8, -12);
      ctx.lineTo(12, -14);
      ctx.lineTo(13, -2);
      ctx.closePath();
      ctx.fillStyle = linearGradient(ctx, -10, -14, 12, 0, [[0, '#1e537c'], [0.55, '#3f8bb4'], [1, '#8ed0e9']]);
      ctx.fill();
      ctx.strokeStyle = rgba('#e7f8ff', 0.55);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.strokeStyle = rgba('#d7f1ff', 0.28);
      for (let k = -1; k <= 1; k += 1) {
        ctx.beginPath();
        ctx.moveTo(k * 6, -13);
        ctx.lineTo(k * 5.5, -1);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-11, -6);
      ctx.lineTo(12, -8);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();

  // 风机
  const turbines = [
    [0.052, 0.1, 0.86, 0.3],
    [0.132, 0.16, 1.04, 1.4],
    [0.212, 0.12, 0.92, 2.5],
    [0.288, 0.07, 0.78, 3.3],
  ];
  for (let i = 0; i < turbines.length; i += 1) {
    const [fx, fOff, ts, phase] = turbines[i];
    const baseX = w * fx;
    const baseY = G - gap * (0.22 + fOff * 0.5) + 4 * z;
    drawTurbine(ctx, baseX, baseY, ts * z, t, phase);
  }
  ctx.restore();
}

function drawTurbine(ctx, x, baseY, s, t, phase) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(s, s);
  // 塔筒
  ctx.beginPath();
  ctx.moveTo(-3.4, 0);
  ctx.lineTo(-1.5, -124);
  ctx.lineTo(1.5, -124);
  ctx.lineTo(3.4, 0);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, -3, 0, 3, 0, [[0, '#c9d4ce'], [0.45, '#fffaf0'], [1, '#94a6a2']]);
  ctx.fill();
  ctx.strokeStyle = rgba('#3d5858', 0.35);
  ctx.lineWidth = 0.9;
  ctx.stroke();
  // 机舱
  roundRectPath(ctx, -8, -130, 16, 8, 3.5);
  ctx.fillStyle = '#f5f1e7';
  ctx.fill();
  ctx.strokeStyle = rgba('#4c6362', 0.4);
  ctx.stroke();
  // 轮毂与叶片
  ctx.translate(2, -126);
  const rot = t * 1.25 + phase;
  for (let i = 0; i < 3; i += 1) {
    ctx.save();
    ctx.rotate(rot + (i * TAU) / 3);
    ctx.beginPath();
    ctx.moveTo(1.8, -2.6);
    ctx.quadraticCurveTo(32, -7, 64, -2);
    ctx.quadraticCurveTo(66, 0.8, 60, 2.2);
    ctx.quadraticCurveTo(32, 3.4, 1.8, 2.4);
    ctx.closePath();
    ctx.fillStyle = linearGradient(ctx, 0, 0, 64, 0, [[0, '#fbf7ea'], [0.6, '#f1eee2'], [1, '#d2ddd7']]);
    ctx.fill();
    ctx.strokeStyle = rgba('#526b68', 0.32);
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 4.6, 0, TAU);
  ctx.fillStyle = '#fdf9ef';
  ctx.fill();
  ctx.strokeStyle = rgba('#3f5b5b', 0.5);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function drawSimpleTower(ctx, x, baseY, tw, th, z, seed, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.roundRect(x - tw / 2, baseY - th, tw, th + 2, Math.min(3 * z, tw * 0.16));
  ctx.fillStyle = linearGradient(ctx, 0, baseY - th, 0, baseY, [
    [0, '#9ac5cf'],
    [0.35, '#6ba2b5'],
    [1, '#3a738d'],
  ]);
  ctx.fill();
  ctx.fillStyle = rgba('#e9f5f4', 0.22);
  ctx.fillRect(x - tw / 2 + 2, baseY - th + 2, Math.max(1.2, tw * 0.12), th - 4);
  // 窗点
  const cols = Math.max(2, Math.floor(tw / (5.2 * z)));
  const rows = Math.min(16, Math.floor(th / (8.5 * z)));
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (hash(seed * 3.1 + r * 5.7 + c * 2.3) < 0.46) continue;
      const wx = x - tw / 2 + tw * ((c + 0.55) / cols);
      const wy = baseY - th + th * ((r + 0.5) / rows);
      ctx.fillStyle = rgba(hash(seed + r + c * 3.1) > 0.58 ? '#ffe6b0' : '#d2f1f4', 0.24 + hash(seed + c + r) * 0.34);
      ctx.fillRect(wx - 1.1 * z, wy - 1.2 * z, 2.2 * z, 2.4 * z);
    }
  }
  ctx.restore();
}

function drawTwistedTower(ctx, cx, baseY, th, tw, z) {
  const left = [];
  const right = [];
  for (let i = 0; i <= 22; i += 1) {
    const q = i / 22;
    const y = baseY - th * q;
    const shift = Math.sin(q * 2.35 + 0.2) * tw * 0.16 * q;
    const hw = (tw / 2) * (1 - 0.44 * Math.pow(q, 1.9));
    left.push([cx + shift - hw, y]);
    right.push([cx + shift + hw, y]);
  }
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(left[0][0], left[0][1]);
  for (let i = 1; i < left.length; i += 1) ctx.lineTo(left[i][0], left[i][1]);
  ctx.quadraticCurveTo(cx + 4 * z, baseY - th - 7 * z, right[right.length - 1][0], right[right.length - 1][1]);
  for (let i = right.length - 2; i >= 0; i -= 1) ctx.lineTo(right[i][0], right[i][1]);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, cx - tw * 0.55, 0, cx + tw * 0.55, 0, [
    [0, '#bfe0e5'],
    [0.3, '#78b4c4'],
    [0.62, '#3d7f9c'],
    [1, '#275b79'],
  ]);
  ctx.fill();
  ctx.strokeStyle = rgba('#e8f8f8', 0.58);
  ctx.lineWidth = 1.2 * z;
  ctx.stroke();
  // 扭转玻璃栏
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - tw, baseY - th - 10 * z, tw * 2, th + 12 * z);
  ctx.clip();
  for (let i = 0; i < 22; i += 1) {
    const q = i / 22;
    const y = baseY - th * q;
    const shift = Math.sin(q * 2.35 + 0.2) * tw * 0.16 * q;
    const hw = (tw / 2) * (1 - 0.44 * Math.pow(q, 1.9));
    ctx.strokeStyle = rgba(i % 3 === 0 ? '#e8f9fa' : '#184f6d', i % 3 === 0 ? 0.22 : 0.16);
    ctx.lineWidth = (i % 3 === 0 ? 1.2 : 0.8) * z;
    ctx.beginPath();
    ctx.moveTo(cx + shift - hw, y - 2 * z);
    ctx.quadraticCurveTo(cx + shift, y - 6 * z, cx + shift + hw, y - 2 * z);
    ctx.stroke();
  }
  // 竖向高光
  ctx.strokeStyle = rgba('#ffffff', 0.32);
  ctx.lineWidth = 3 * z;
  ctx.beginPath();
  ctx.moveTo(cx - tw * 0.24, baseY - th * 0.08);
  ctx.bezierCurveTo(cx - tw * 0.36, baseY - th * 0.4, cx - tw * 0.12, baseY - th * 0.74, cx - tw * 0.02, baseY - th * 0.94);
  ctx.stroke();
  ctx.restore();
  // 塔冠天线
  ctx.strokeStyle = '#e6f1f0';
  ctx.lineWidth = 2.2 * z;
  ctx.beginPath();
  ctx.moveTo(cx + 3 * z, baseY - th - 2 * z);
  ctx.lineTo(cx + 5 * z, baseY - th - 26 * z);
  ctx.stroke();
  ctx.restore();
}

function drawPearlTower(ctx, cx, baseY, th, tw, z) {
  ctx.save();
  const shaftW = tw * 0.13;
  // 支架
  ctx.strokeStyle = '#9c697e';
  ctx.lineWidth = 3 * z;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - tw * 0.42, baseY);
  ctx.lineTo(cx - tw * 0.16, baseY - th * 0.28);
  ctx.moveTo(cx + tw * 0.42, baseY);
  ctx.lineTo(cx + tw * 0.16, baseY - th * 0.28);
  ctx.stroke();
  // 塔身
  ctx.strokeStyle = linearGradient(ctx, cx - shaftW, 0, cx + shaftW, 0, [[0, '#f6ded6'], [0.5, '#c58d9d'], [1, '#7c4b65']]);
  ctx.lineWidth = shaftW * 2;
  ctx.beginPath();
  ctx.moveTo(cx, baseY);
  ctx.lineTo(cx, baseY - th);
  ctx.stroke();
  // 球体
  const spheres = [
    [0.47, 0.48, 0.42],
    [0.77, 0.34, 0.3],
    [0.93, 0.2, 0.16],
  ];
  for (let i = 0; i < spheres.length; i += 1) {
    const [q, rq, alpha] = spheres[i];
    const sy = baseY - th * q;
    const rr = tw * rq;
    ctx.beginPath();
    ctx.arc(cx, sy, rr, 0, TAU);
    const g = ctx.createRadialGradient(cx - rr * 0.32, sy - rr * 0.36, rr * 0.1, cx, sy, rr);
    g.addColorStop(0, '#fff0e2');
    g.addColorStop(0.34, '#efb7b3');
    g.addColorStop(0.72, '#b56a85');
    g.addColorStop(1, '#6f3a5c');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = rgba('#ffeadf', 0.35);
    ctx.lineWidth = 1.2 * z;
    ctx.stroke();
    // 环带
    ctx.strokeStyle = rgba('#4e2f4c', 0.26);
    ctx.lineWidth = 1 * z;
    ctx.beginPath();
    ctx.ellipse(cx, sy + rr * 0.06, rr * 0.96, rr * 0.26, 0, 0, Math.PI);
    ctx.stroke();
    if (alpha) {
      ctx.fillStyle = rgba('#dfeef0', 0.28);
      ctx.beginPath();
      ctx.ellipse(cx - rr * 0.32, sy - rr * 0.36, rr * 0.25, rr * 0.18, -0.4, 0, TAU);
      ctx.fill();
    }
  }
  // 天线
  ctx.strokeStyle = '#e6d3d6';
  ctx.lineWidth = 1.9 * z;
  ctx.beginPath();
  ctx.moveTo(cx, baseY - th * 0.95);
  ctx.lineTo(cx, baseY - th * 1.12);
  ctx.stroke();
  glow(ctx, cx, baseY - th * 0.47, tw * 2.4, '#ffdcb6', 0.2);
  ctx.restore();
}

function drawSteppedTower(ctx, cx, baseY, th, tw, z) {
  const cols = [
    [0, 0.64, 1.0],
    [0.64, 0.2, 0.76],
    [0.84, 0.1, 0.52],
    [0.94, 0.06, 0.3],
  ];
  ctx.save();
  for (let i = 0; i < cols.length; i += 1) {
    const [start, hq, wq] = cols[i];
    const y = baseY - th * start;
    const ww = tw * wq;
    const hh = th * hq;
    roundRectPath(ctx, cx - ww / 2, y - hh, ww, hh + (i === 0 ? 0 : 1), 1.6 * z);
    ctx.fillStyle = linearGradient(ctx, cx - ww / 2, 0, cx + ww / 2, 0, [
      [0, '#c8e3e6'],
      [0.32, '#7fb7c7'],
      [0.68, '#3e7c98'],
      [1, '#2c5d7a'],
    ]);
    ctx.fill();
    ctx.strokeStyle = rgba('#e8f7f8', 0.46);
    ctx.lineWidth = 1 * z;
    ctx.stroke();
    // 横向玻璃亮带
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - ww / 2, y - hh, ww, hh);
    ctx.clip();
    for (let k = 1; k < 8; k += 1) {
      const ly = y - hh + (hh * k) / 8;
      ctx.fillStyle = rgba(k % 2 === 0 ? '#effbfa' : '#164c68', k % 2 === 0 ? 0.18 : 0.14);
      ctx.fillRect(cx - ww / 2, ly, ww, 2.2 * z);
    }
    ctx.fillStyle = rgba('#ffffff', 0.24);
    ctx.fillRect(cx - ww / 2 + ww * 0.12, y - hh, ww * 0.1, hh);
    ctx.restore();
  }
  // 尖顶
  ctx.strokeStyle = '#e3f2f2';
  ctx.lineWidth = 2 * z;
  ctx.beginPath();
  ctx.moveTo(cx, baseY - th);
  ctx.lineTo(cx, baseY - th - 24 * z);
  ctx.stroke();
  glow(ctx, cx, baseY - th - 26 * z, 12 * z, '#ffd998', 0.6);
  ctx.fillStyle = '#ffe3a8';
  ctx.beginPath();
  ctx.arc(cx, baseY - th - 25 * z, 1.8 * z, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawLoopTower(ctx, cx, baseY, th, tw, z) {
  ctx.save();
  const outer = () => {
    ctx.beginPath();
    ctx.moveTo(cx - tw * 0.58, baseY);
    ctx.lineTo(cx - tw * 0.34, baseY - th);
    ctx.lineTo(cx + tw * 0.52, baseY - th * 0.94);
    ctx.lineTo(cx + tw * 0.62, baseY);
    ctx.closePath();
  };
  const hole = () => {
    ctx.moveTo(cx - tw * 0.26, baseY - th * 0.77);
    ctx.lineTo(cx - tw * 0.1, baseY - th * 0.34);
    ctx.lineTo(cx + tw * 0.4, baseY - th * 0.3);
    ctx.lineTo(cx + tw * 0.3, baseY - th * 0.73);
    ctx.closePath();
  };
  outer();
  hole();
  ctx.fillStyle = linearGradient(ctx, cx - tw * 0.6, 0, cx + tw * 0.62, 0, [
    [0, '#c2dde0'],
    [0.28, '#7db5c3'],
    [0.65, '#3d7994'],
    [1, '#27546f'],
  ]);
  ctx.fill('evenodd');
  // 玻璃网格（裁切外轮廓并避开洞孔由 evenodd 填充覆盖）
  ctx.save();
  outer();
  ctx.clip('evenodd');
  for (let i = 0; i < 12; i += 1) {
    const yy = baseY - th * (0.06 + i * 0.075);
    ctx.strokeStyle = rgba('#ecf9f9', 0.16);
    ctx.lineWidth = 1.2 * z;
    ctx.beginPath();
    ctx.moveTo(cx - tw, yy);
    ctx.lineTo(cx + tw, yy - 6 * z);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#ffffff', 0.26);
  ctx.lineWidth = 3 * z;
  ctx.beginPath();
  ctx.moveTo(cx - tw * 0.34, baseY - 4 * z);
  ctx.lineTo(cx - tw * 0.14, baseY - th + 6 * z);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = rgba('#e7f7f7', 0.5);
  ctx.lineWidth = 1.1 * z;
  outer();
  ctx.stroke();
  ctx.restore();
}

function drawCity(ctx, w, h, H, G, t, z) {
  const gap = G - H;
  const cityBase = H + gap * 0.52;
  const unit = clamp(h * 0.16, 95 * z, 170 * z);

  // 背层楼群
  const back = [
    [0.468, 0.034, 0.72, 11],
    [0.497, 0.03, 0.55, 14],
    [0.527, 0.026, 0.86, 17],
    [0.607, 0.028, 0.6, 21],
    [0.628, 0.024, 0.92, 23],
    [0.69, 0.032, 0.7, 27],
    [0.752, 0.028, 0.82, 31],
    [0.835, 0.034, 0.66, 35],
    [0.883, 0.026, 0.86, 38],
    [0.918, 0.032, 0.58, 41],
  ];
  for (const [fx, fw, fh, seed] of back) {
    drawSimpleTower(ctx, w * fx, cityBase + 1, fw * w, unit * fh, z, seed, 0.72);
  }

  // 前层标志性轮廓
  drawSimpleTower(ctx, w * 0.495, cityBase + 2, w * 0.028, unit * 0.62, z, 51, 1);
  drawSimpleTower(ctx, w * 0.545, cityBase + 2, w * 0.026, unit * 0.56, z, 53, 1);
  drawSimpleTower(ctx, w * 0.64, cityBase + 2, w * 0.03, unit * 0.72, z, 55, 1);
  drawTwistedTower(ctx, w * 0.705, cityBase + 2, unit * 1.52, w * 0.046, z);
  drawPearlTower(ctx, w * 0.758, cityBase + 2, unit * 1.2, w * 0.036, z);
  drawSteppedTower(ctx, w * 0.818, cityBase + 2, unit * 1.3, w * 0.04, z);
  drawSimpleTower(ctx, w * 0.864, cityBase + 2, w * 0.03, unit * 0.68, z, 61, 1);
  drawLoopTower(ctx, w * 0.907, cityBase + 2, unit * 0.82, w * 0.052, z);
  drawSimpleTower(ctx, w * 0.95, cityBase + 2, w * 0.03, unit * 0.52, z, 67, 1);

  // 楼群底部的晨雾与暖光
  ctx.fillStyle = linearGradient(ctx, 0, cityBase - 22 * z, 0, cityBase + 4, [
    [0, rgba('#ffe4b5', 0)],
    [0.6, rgba('#ffe4b5', 0.3)],
    [1, rgba('#ffd394', 0.4)],
  ]);
  ctx.fillRect(w * 0.44, cityBase - 22 * z, w * 0.58, 28 * z);

  return { cityBase, unit };
}

function drawWaterAndReflections(ctx, w, H, G, cityBase, sunX, t, z, p) {
  const waterTop = cityBase - 3;
  const waterBottom = G + 8;

  // 水面
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, waterTop, w, waterBottom - waterTop);
  ctx.clip();
  ctx.fillStyle = linearGradient(ctx, 0, waterTop, 0, waterBottom, [
    [0, '#8fc9c6'],
    [0.25, '#4da0ad'],
    [0.58, '#2a768f'],
    [1, '#174f69'],
  ]);
  ctx.fillRect(0, waterTop, w, waterBottom - waterTop);

  // 朝阳倒影
  for (let i = 0; i < 16; i += 1) {
    const q = i / 15;
    const yy = waterTop + 3 + q * (waterBottom - waterTop);
    const wob = Math.sin(t * 1.3 + i * 1.4) * (4 + q * 20) * p;
    const ww = (16 + q * 68) * p + Math.sin(t * 0.9 + i) * 5 * p;
    ctx.fillStyle = rgba(i % 2 === 0 ? '#ffe0a2' : '#ffbf78', 0.48 * (1 - q * 0.5));
    ctx.beginPath();
    ctx.ellipse(sunX + wob, yy, ww, (1.3 + q * 2.2) * p, 0, 0, TAU);
    ctx.fill();
  }

  // 波纹
  for (let i = 0; i < 9; i += 1) {
    const q = (i + 0.6) / 9;
    const yy = waterTop + q * (waterBottom - waterTop);
    waveLine(ctx, -20, w + 20, yy, (0.8 + q * 2.1) * z, (56 + i * 14) * z, t * 0.8 + i * 1.4, i % 2 === 0 ? '#fff2d2' : '#0c3a54', 1.1 + q * 1.4, 0.12 + q * 0.1);
  }

  // 建筑倒影
  const strips = [
    [0.705, 0.034, '#7bb8c5', 1.2],
    [0.758, 0.022, '#d5939f', 2.4],
    [0.818, 0.03, '#75b2c3', 0.5],
    [0.907, 0.042, '#4d8fa5', 3.1],
    [0.864, 0.022, '#84bdca', 1.7],
    [0.545, 0.022, '#75aabc', 2.8],
    [0.64, 0.02, '#6ca5b8', 0.9],
  ];
  for (const [fx, fw, col, phase] of strips) {
    const rx = w * fx;
    const rw = fw * w;
    const hgt = (waterBottom - waterTop) * 0.9;
    for (let k = 0; k < 10; k += 1) {
      const q = k / 10;
      const yy = waterTop + 2 + q * hgt;
      const wob = Math.sin(t * 1.15 + phase + k * 0.9) * (3 + q * 9) * p;
      ctx.fillStyle = rgba(col, 0.34 * (1 - q * 0.92));
      ctx.fillRect(rx - rw / 2 + wob, yy, rw * (1 - q * 0.26), Math.max(1.2, (2.2 - q * 1.2) * z));
    }
  }
  ctx.restore();
}

function drawViaduct(ctx, w, h, G, waterTop, deckY, z, p) {
  const deckH = 8 * z;
  ctx.save();
  // 桥墩
  for (const fx of [0.05, 0.21, 0.37, 0.53, 0.69, 0.85, 0.985]) {
    const x = w * fx;
    const topY = deckY + deckH * 0.4;
    const pierW = 12 * z;
    ctx.fillStyle = linearGradient(ctx, x - pierW / 2, 0, x + pierW / 2, 0, [
      [0, '#5e7478'],
      [0.35, '#d5d9d1'],
      [0.62, '#a6b3ae'],
      [1, '#516a70'],
    ]);
    ctx.beginPath();
    ctx.moveTo(x - pierW / 2, topY);
    ctx.lineTo(x - pierW * 0.36, G + 26);
    ctx.lineTo(x + pierW * 0.36, G + 26);
    ctx.lineTo(x + pierW / 2, topY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgba('#f4e9cd', 0.36);
    ctx.fillRect(x - pierW * 0.28, topY, pierW * 0.2, G + 26 - topY);
    // 桥墩帽
    roundRectPath(ctx, x - pierW * 0.9, topY - 4 * z, pierW * 1.8, 5 * z, 2 * z);
    ctx.fillStyle = '#c9cfc8';
    ctx.fill();
  }

  // 桥面
  roundRectPath(ctx, -20, deckY, w + 40, deckH, 3 * z);
  ctx.fillStyle = linearGradient(ctx, 0, deckY, 0, deckY + deckH, [
    [0, '#f7f1e3'],
    [0.35, '#dfe3da'],
    [0.72, '#9aa9a7'],
    [1, '#657a7e'],
  ]);
  ctx.fill();
  ctx.strokeStyle = rgba('#344e55', 0.35);
  ctx.lineWidth = 1.1 * z;
  ctx.beginPath();
  ctx.moveTo(-20, deckY + deckH);
  ctx.lineTo(w + 20, deckY + deckH);
  ctx.stroke();
  // 桥面护栏线
  ctx.strokeStyle = rgba('#ffffff', 0.62);
  ctx.lineWidth = 1.6 * z;
  ctx.beginPath();
  ctx.moveTo(-20, deckY + 1.5 * z);
  ctx.lineTo(w + 20, deckY + 1.5 * z);
  ctx.stroke();
  ctx.strokeStyle = rgba('#dfe6dd', 0.4);
  ctx.lineWidth = 1.1 * z;
  ctx.beginPath();
  ctx.moveTo(-20, deckY - 7 * z);
  ctx.lineTo(w + 20, deckY - 7 * z);
  ctx.stroke();
  for (let x = 0; x < w + 30; x += 44 * z) {
    ctx.beginPath();
    ctx.moveTo(x, deckY - 7 * z);
    ctx.lineTo(x, deckY + 1 * z);
    ctx.stroke();
  }
  ctx.restore();
}

function trainBodyPath(ctx, cx0, cw, th, nose) {
  ctx.beginPath();
  if (nose) {
    ctx.moveTo(cx0, th * 0.16);
    ctx.lineTo(cx0 + cw * 0.6, th * 0.1);
    ctx.quadraticCurveTo(cx0 + cw * 1.02, th * 0.17, cx0 + cw * 1.16, th * 0.56);
    ctx.quadraticCurveTo(cx0 + cw * 1.2, th * 0.9, cx0 + cw * 0.86, th * 0.96);
    ctx.lineTo(cx0, th * 0.96);
    ctx.quadraticCurveTo(cx0 - th * 0.08, th * 0.86, cx0, th * 0.16);
  } else {
    ctx.roundRect(cx0, th * 0.1, cw, th * 0.86, 5 * (th / 32));
  }
  ctx.closePath();
}

function drawTrain(ctx, x, deckY, length, height, t) {
  const cars = 7;
  const gap = 3.4 * (height / 32);
  const cw = (length - gap * (cars - 1)) / cars;
  const th = height;
  const sc = th / 32;
  ctx.save();
  // 车影
  softEllipse(ctx, x + length * 0.5, deckY + 1, length * 0.52, 4.6 * sc, '#0d1e26', 0.34);

  // 尾流线
  ctx.strokeStyle = rgba('#ffffff', 0.24);
  ctx.lineWidth = 1.4 * sc;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x - 12 * sc - i * 18 * sc, deckY - 8 * sc - i * 8 * sc);
    ctx.lineTo(x - 48 * sc - i * 22 * sc, deckY - 8 * sc - i * 8 * sc);
    ctx.stroke();
  }

  // 车身以桥面为底，整体上移到轨道上方
  ctx.save();
  ctx.translate(0, deckY - th * 0.96);
  for (let i = 0; i < cars; i += 1) {
    const cx0 = x + i * (cw + gap);
    const isNose = i === cars - 1;
    const isTail = i === 0;
    ctx.save();
    trainBodyPath(ctx, cx0, cw, th, isNose);
    ctx.fillStyle = linearGradient(ctx, 0, -th * 0.1, 0, th * 1.15, [
      [0, '#ffffff'],
      [0.28, '#f7faf8'],
      [0.58, '#dde7e8'],
      [0.8, '#aabcc1'],
      [1, '#6f888f'],
    ]);
    ctx.fill();
    ctx.strokeStyle = rgba('#31525e', 0.55);
    ctx.lineWidth = 1.2 * sc;
    ctx.stroke();
    // 车内装饰
    ctx.save();
    trainBodyPath(ctx, cx0, cw, th, isNose);
    ctx.clip();
    // 蓝色腰带与细暖线
    const stripeY = th * 0.66;
    ctx.fillStyle = '#1f6b88';
    ctx.fillRect(cx0 - 4, stripeY, cw + 30, th * 0.1);
    ctx.fillStyle = '#e36b4c';
    ctx.fillRect(cx0 - 4, stripeY + th * 0.1, cw + 30, th * 0.035);
    // 车窗带
    const winY = th * 0.28;
    const winH = th * 0.22;
    ctx.fillStyle = rgba('#143f54', 0.9);
    ctx.beginPath();
    if (isNose) {
      ctx.roundRect(cx0 + cw * 0.08, winY, cw * 0.62, winH, 3 * sc);
      ctx.roundRect(cx0 + cw * 0.76, winY + th * 0.02, cw * 0.22, winH * 0.8, 3 * sc);
    } else {
      ctx.roundRect(cx0 + cw * 0.06, winY, cw * 0.88, winH, 3 * sc);
    }
    ctx.fill();
    // 窗中暖光
    ctx.fillStyle = rgba('#ffe2a6', 0.36);
    for (let k = 0; k < 5; k += 1) {
      const kx = cx0 + cw * (0.13 + k * 0.16);
      if (kx > cx0 + cw * 1.02) break;
      ctx.fillRect(kx, winY + winH * 0.2, cw * 0.07, winH * 0.5);
    }
    // 车门缝
    if (!isNose) {
      ctx.strokeStyle = rgba('#57727a', 0.5);
      ctx.lineWidth = 1.1 * sc;
      for (const dx of [0.03, 0.97]) {
        ctx.beginPath();
        ctx.moveTo(cx0 + cw * dx, th * 0.18);
        ctx.lineTo(cx0 + cw * dx, th * 0.9);
        ctx.stroke();
      }
    }
    // 高光
    ctx.fillStyle = rgba('#ffffff', 0.58);
    ctx.fillRect(cx0 + 2 * sc, th * 0.13, isNose ? cw * 0.9 : cw - 4 * sc, th * 0.05);
    ctx.restore();

    // 车顶设备
    if (i === 2) {
      ctx.strokeStyle = '#51666a';
      ctx.lineWidth = 1.2 * sc;
      ctx.beginPath();
      ctx.moveTo(cx0 + cw * 0.34, th * 0.1);
      ctx.lineTo(cx0 + cw * 0.42, th * 0.01);
      ctx.lineTo(cx0 + cw * 0.56, th * 0.01);
      ctx.lineTo(cx0 + cw * 0.62, th * 0.1);
      ctx.stroke();
    }
    // 车底裙边
    ctx.fillStyle = '#2a424b';
    ctx.fillRect(cx0 + cw * 0.04, th * 0.92, isNose ? cw * 0.88 : cw * 0.92, th * 0.08);

    // 车头灯
    if (isNose) {
      const tipX = cx0 + cw * 1.12;
      const tipY = th * 0.62;
      glow(ctx, tipX, tipY, 34 * sc, '#fff1c7', 0.85);
      ctx.fillStyle = '#fff6d8';
      ctx.beginPath();
      ctx.ellipse(tipX - 1.5 * sc, tipY, 3.2 * sc, 2.1 * sc, 0.2, 0, TAU);
      ctx.fill();
    }
    if (isTail) {
      ctx.fillStyle = rgba('#e36b4c', 0.86);
      ctx.beginPath();
      ctx.arc(cx0 + 3.4 * sc, th * 0.56, 1.6 * sc, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
  ctx.restore();
}

function drawTrackPath(ctx, w, h, G, B, z, p) {
  const centerAt = (x) => B + Math.sin((x / w) * Math.PI * 1.35 + 0.35) * 7 * z + 3 * z;
  const half = 31 * z + 5 * p;

  ctx.save();
  const sampleN = 26;
  ctx.beginPath();
  for (let i = 0; i <= sampleN; i += 1) {
    const x = -20 + ((w + 40) * i) / sampleN;
    const y = centerAt(x) - half;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = sampleN; i >= 0; i -= 1) {
    const x = -20 + ((w + 40) * i) / sampleN;
    ctx.lineTo(x, centerAt(x) + half);
  }
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, 0, B - half, 0, B + half * 1.3, [
    [0, '#e8c792'],
    [0.3, '#d4ad7c'],
    [0.62, '#b88561'],
    [1, '#8d614b'],
  ]);
  ctx.fill();

  // 路缘亮线
  ctx.strokeStyle = rgba('#fff1d2', 0.5);
  ctx.lineWidth = 1.8 * z;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= sampleN; i += 1) {
      const x = -20 + ((w + 40) * i) / sampleN;
      const y = centerAt(x) + side * half;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // 中线和骑行标记
  ctx.setLineDash([12 * z, 18 * z]);
  ctx.strokeStyle = rgba('#fff3da', 0.42);
  ctx.lineWidth = 2 * z;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= sampleN; i += 1) {
    const x = -20 + ((w + 40) * i) / sampleN;
    const y = centerAt(x);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  // 路面斑驳光点
  for (let i = 0; i < 30; i += 1) {
    const px = hash(i * 2.7 + 3) * w;
    const py = centerAt(px) + (hash(i * 4.1 + 5) - 0.5) * half * 1.5;
    ctx.fillStyle = rgba(i % 2 === 0 ? '#fff0d3' : '#5d4034', 0.12 + hash(i + 8) * 0.1);
    ctx.beginPath();
    ctx.ellipse(px, py, (2 + hash(i + 2) * 5) * p, (0.9 + hash(i + 4) * 1.6) * p, 0, 0, TAU);
    ctx.fill();
  }
  return { centerAt, half };
}

function drawRoundTree(ctx, x, baseY, s, t, seed, kind) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(s, s);
  softEllipse(ctx, 0, 3, 60, 12, '#061612', 0.36);
  // 树干
  ctx.strokeStyle = '#3a2c22';
  ctx.lineWidth = 7.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-6, -36, 3, -70);
  ctx.stroke();
  ctx.strokeStyle = rgba('#b1885b', 0.34);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-2, -8);
  ctx.quadraticCurveTo(-7, -38, 0, -64);
  ctx.stroke();
  // 分枝
  ctx.strokeStyle = '#3a2c22';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(1, -48);
  ctx.quadraticCurveTo(-28, -68, -42, -90);
  ctx.moveTo(2, -56);
  ctx.quadraticCurveTo(26, -72, 38, -96);
  ctx.stroke();

  const sway = Math.sin(t * 0.7 + seed) * 2.5;
  const blobs = [
    [-32, -96, 36, '#5b9161'],
    [26, -104, 40, '#5a8e5b'],
    [-2, -126, 46, '#6ea36c'],
    [-46, -122, 28, '#78a970'],
    [40, -132, 30, '#7daf71'],
    [8, -90, 34, '#437b57'],
  ];
  for (let i = 0; i < blobs.length; i += 1) {
    const [bx, by, br, col] = blobs[i];
    const px = bx + sway * (0.4 + (i % 3) * 0.22);
    const py = by + Math.cos(t * 0.6 + i + seed) * 2;
    softEllipse(ctx, px, py + br * 0.24, br * 0.98, br * 0.8, '#1f4a3a', 0.42);
    softEllipse(ctx, px, py, br, br * 0.84, kind === 'blossom' && i < 3 ? '#e7a9a2' : col, 0.86);
    softEllipse(ctx, px - br * 0.25, py - br * 0.3, br * 0.5, br * 0.4, kind === 'blossom' ? '#fff0e5' : '#d9e3a0', 0.42);
  }
  // 叶/花点
  for (let i = 0; i < 24; i += 1) {
    const ang = hash(seed + i * 1.7) * TAU;
    const rr = 20 + hash(seed + i * 2.3 + 4) * 62;
    const px = Math.cos(ang) * rr * 0.9 + sway;
    const py = -110 + Math.sin(ang) * rr * 0.62;
    ctx.fillStyle = rgba(kind === 'blossom' ? (i % 2 === 0 ? '#ffe3d9' : '#f0b2ab') : i % 3 === 0 ? '#e7e7a6' : '#b4d18b', 0.48 + hash(i + seed) * 0.36);
    ctx.beginPath();
    ctx.arc(px, py, 1.8 + hash(seed + i) * 2.6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawLamp(ctx, x, baseY, s, z, t) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(s, s);
  const h = 88;
  // 灯杆
  ctx.strokeStyle = '#41565a';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -h);
  ctx.quadraticCurveTo(0, -h - 13, 14, -h - 15);
  ctx.stroke();
  ctx.strokeStyle = rgba('#e6efec', 0.5);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-1, -4);
  ctx.lineTo(-1, -h + 2);
  ctx.stroke();
  // 灯头
  ctx.fillStyle = '#e7efe9';
  roundRectPath(ctx, 10, -h - 19, 19, 7, 3.2);
  ctx.fill();
  glow(ctx, 20, -h - 14, 44, '#ffe3a0', 0.6);
  ctx.fillStyle = rgba('#fff1c8', 0.95);
  ctx.beginPath();
  ctx.ellipse(20, -h - 13.5, 6.5, 2.6, 0, 0, TAU);
  ctx.fill();
  // 太阳能小板
  ctx.save();
  ctx.translate(-3, -h - 2);
  ctx.rotate(-0.28);
  ctx.fillStyle = '#2c6587';
  ctx.fillRect(-12, -5, 24, 7);
  ctx.strokeStyle = rgba('#cfedf7', 0.55);
  ctx.lineWidth = 0.9;
  ctx.strokeRect(-12, -5, 24, 7);
  ctx.restore();
  // 底部小丛
  softEllipse(ctx, 0, 1, 17, 6, '#1d493b', 0.7);
  ctx.restore();
}

function drawFlowers(ctx, w, h, G, B, centerAt, half, t, z, p) {
  ctx.save();
  for (let i = 0; i < 82; i += 1) {
    const px = hash(i * 2.33 + 5) * w;
    const side = i % 2 === 0 ? -1 : 1;
    const off = half + (7 + hash(i * 3.7 + 8) * 24) * z;
    let py = centerAt(px) + side * off;
    if (py < G + 4) py = G + 8 + hash(i + 11) * 10;
    if (i % 5 === 0) py = G + 16 * z + hash(i * 4.4 + 9) * (h - G) * 0.5;
    const stem = (5 + hash(i + 15) * 8) * z;
    ctx.strokeStyle = rgba('#6b9c68', 0.52);
    ctx.lineWidth = 1.3 * p;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + 1.5 * z, py - stem * 0.6, px + Math.sin(t * 1.2 + i) * 2.4 * z, py - stem);
    ctx.stroke();
    const colors = ['#ffe08a', '#fff6e2', '#f2ab9f', '#ffd070', '#ddb7d8'];
    const col = colors[i % colors.length];
    const rr = (2.4 + hash(i * 2.1) * 2.4) * p;
    glow(ctx, px, py - stem, rr * 4.2, col, 0.24);
    for (let k = 0; k < 4; k += 1) {
      const a = (k / 4) * TAU + i;
      ctx.fillStyle = rgba(col, 0.88);
      ctx.beginPath();
      ctx.arc(px + Math.cos(a) * rr * 0.75, py - stem + Math.sin(a) * rr * 0.62, rr * 0.7, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = rgba('#e8994c', 0.92);
    ctx.beginPath();
    ctx.arc(px, py - stem, rr * 0.48, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawFloatingSeeds(ctx, w, h, t, p, z) {
  ctx.save();
  for (let i = 0; i < 38; i += 1) {
    const speed = 8 + hash(i + 2) * 12;
    const px = mod(hash(i * 3.3 + 1) * w + t * speed, w + 30) - 15;
    const py = h * 0.2 + hash(i * 5.7 + 4) * h * 0.66 + Math.sin(t * 0.7 + i * 1.3) * 16;
    const a = 0.14 + 0.38 * (0.5 + 0.5 * Math.sin(t * (0.6 + hash(i + 5) * 1.2) + i * 1.9));
    const r = (1 + hash(i * 2.7) * 2.1) * p;
    glow(ctx, px, py, r * 7, '#ffe4ac', a * 0.46);
    ctx.globalAlpha = a;
    ctx.fillStyle = i % 3 === 0 ? '#fff6d8' : '#ffe0a2';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, TAU);
    ctx.fill();
    if (i % 4 === 0) {
      ctx.strokeStyle = rgba('#fff3d6', a * 0.6);
      ctx.lineWidth = 1 * p;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px - 7 * z, py - 3 * z, px - 11 * z, py + 3 * z);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function paintToday(ctx, w, h, t, local, L) {
  const H = L.horizon;
  const G = L.ground;
  const B = L.baseline;
  const p = clamp(w / 1440, 0.62, 1.2);
  const z = clamp(w / 1440, 0.62, 1.14);
  const gap = G - H;
  const sunX = w * 0.72;
  const sunY = H * 0.68;

  fillSky(ctx, w, h, [
    [0, '#05263f'],
    [0.2, '#0b4865'],
    [0.42, '#267a96'],
    [0.6, '#6ab4b7'],
    [0.76, '#e3c589'],
    [0.9, '#ffe1a5'],
    [1, '#fff1cb'],
  ], H * 1.12);

  stars(ctx, w, h, { count: w < 600 ? 16 : 30, seed: 8.5, t, maxY: H * 0.36, color: '#f4fbff', maxAlpha: 0.4, size: 1 });

  const sunR = clamp(Math.min(w, h) * 0.066, 22, 68);
  drawSun(ctx, sunX, sunY, sunR, {
    glowColor: '#ffd88f',
    glowAlpha: 0.8,
    glowSize: 6.4,
    top: '#fffbe9',
    bottom: '#ffc777',
  });

  drawClouds(ctx, w, H, t, p);
  mistBand(ctx, w * 0.58, H * 0.86, w * 1.2, H * 0.08, '#ffe3b3', 0.36);

  // 空间站
  drawSpaceStation(ctx, w * 0.585, h * (L.mobile ? 0.145 : 0.165), clamp(w / 1440, 0.6, 1.05) * 0.98, t);

  // 远山
  ridge(ctx, w, h, {
    baseY: H + 10,
    amp: H * 0.085,
    seed: 3.9,
    color: '#7faeb0',
    points: 24,
    shift: -local * w * 0.014,
    rim: '#ffe3b0',
    rimAlpha: 0.36,
    rimWidth: 1.5,
    bottomY: G + 30,
  });
  ridge(ctx, w, h, {
    baseY: H + 36,
    amp: H * 0.05,
    seed: 8.1,
    color: '#4f8b93',
    points: 20,
    shift: -local * w * 0.024,
    rim: '#ffe2ae',
    rimAlpha: 0.26,
    rimWidth: 1.3,
    bottomY: G + 30,
  });

  // 城市水面、天际线与水中倒影
  const cityBase = H + (G - H) * 0.52;
  drawWaterAndReflections(ctx, w, H, G, cityBase, sunX, t, z, p);
  drawCity(ctx, w, h, H, G, t, z);

  // 左侧绿色能源坡地
  drawHillCleanEnergy(ctx, w, h, H, G, t, z, p);

  // 风筝与配送无人机
  drawKite(ctx, w * 0.885, h * 0.27, clamp(w / 1440, 0.62, 1.0) * 0.86, t);
  ctx.save();
  ctx.strokeStyle = rgba('#fff3d9', 0.22);
  ctx.lineWidth = 1.1 * p;
  ctx.beginPath();
  ctx.moveTo(w * 0.878, h * 0.325);
  ctx.bezierCurveTo(w * 0.85, h * 0.47, w * 0.82, h * 0.56, w * 0.785, B - 16 * z);
  ctx.stroke();
  ctx.restore();
  drawDrone(ctx, w * 0.455, h * 0.4, clamp(w / 1440, 0.62, 1.0) * 0.86, t);

  // 高架与高铁
  const waterTop = cityBase - 3;
  const deckY = waterTop + (G - waterTop) * 0.38;
  drawViaduct(ctx, w, h, G, waterTop, deckY, z, p);
  const trainLen = clamp(w * 0.25, 190, 430);
  const trainH = 33 * clamp(w / 1440, 0.62, 1.05) * 0.95;
  // 环行：始终留有车头或车尾在画面内，不会整列消失
  const travel = w + trainLen - 80;
  const trainX = mod(w * 0.12 + t * 90 * z, travel) - (trainLen - 40);
  // 只在桥面上显示
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, deckY - trainH * 2.4, w, trainH * 2.4 + 2);
  ctx.clip();
  drawTrain(ctx, trainX, deckY, trainLen, trainH, t);
  ctx.restore();

  // 近景绿道
  ctx.save();
  ctx.fillStyle = linearGradient(ctx, 0, G - 6, 0, h, [
    [0, '#4f8a59'],
    [0.26, '#2f6a4c'],
    [0.62, '#19483d'],
    [1, '#0a2829'],
  ]);
  ctx.fillRect(0, G - 6, w, h - G + 8);
  // 草坪受光带
  softEllipse(ctx, w * 0.24, G + 44 * z, w * 0.34, 54 * z, '#a8c573', 0.16);
  softEllipse(ctx, w * 0.77, G + 30 * z, w * 0.3, 46 * z, '#ffd796', 0.12);
  // 草丛与光斑
  for (let i = 0; i < 110; i += 1) {
    const px = hash(i * 2.9 + 31) * w;
    const py = G + 4 + hash(i * 4.3 + 37) * (h - G) * 0.85;
    const len = (4 + hash(i + 43) * 9) * p;
    ctx.strokeStyle = rgba(i % 3 === 0 ? '#bad489' : i % 3 === 1 ? '#4e8a61' : '#234f42', 0.24 + hash(i + 47) * 0.3);
    ctx.lineWidth = 1.3 * p;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + 1.8 * p, py - len * 0.6, px + Math.sin(t * 1.15 + i) * 2.6 * p, py - len);
    ctx.stroke();
  }
  ctx.restore();

  // 骑行道
  const { centerAt, half } = drawTrackPath(ctx, w, h, G, B, z, p);

  // 路灯
  drawLamp(ctx, w * 0.335, centerAt(w * 0.335) - half * 0.2, 0.82 * z, z, t);
  drawLamp(ctx, w * 0.742, centerAt(w * 0.742) + half * 0.9, 0.86 * z, z, t);

  // 树与花
  drawFlowers(ctx, w, h, G, B, centerAt, half, t, z, p);
  drawRoundTree(ctx, w * 0.055, centerAt(w * 0.055) + 52 * z, 0.96 * z, t, 1.2, 'round');
  drawRoundTree(ctx, w * 0.125, centerAt(w * 0.125) + 70 * z, 0.76 * z, t, 3.4, 'round');
  drawRoundTree(ctx, w * 0.235, centerAt(w * 0.235) + 54 * z, 0.82 * z, t, 5.1, 'round');
  drawRoundTree(ctx, w * 0.83, centerAt(w * 0.83) + 60 * z, 0.88 * z, t, 2.2, 'round');
  drawRoundTree(ctx, w * 0.91, centerAt(w * 0.91) + 74 * z, 0.94 * z, t, 6.3, 'blossom');
  drawRoundTree(ctx, w * 0.975, centerAt(w * 0.975) + 58 * z, 1.02 * z, t, 8.1, 'round');

  // 细碎小花
  ctx.save();
  for (let i = 0; i < 46; i += 1) {
    const px = hash(i * 3.1 + 71) * w;
    const py = centerAt(px) + (hash(i * 5.3 + 73) > 0.5 ? -1 : 1) * (half + (4 + hash(i + 75) * 16) * z);
    ctx.fillStyle = rgba(i % 3 === 0 ? '#fff0c8' : i % 3 === 1 ? '#ffd36f' : '#f1a7a0', 0.6 + hash(i + 79) * 0.2);
    ctx.beginPath();
    ctx.arc(px, py, (1.4 + hash(i + 81) * 1.8) * p, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // 近景光尘
  drawFloatingSeeds(ctx, w, h, t, p, z);
  glow(ctx, sunX, sunY, sunR * 2.6, '#ffd997', 0.1);
}
