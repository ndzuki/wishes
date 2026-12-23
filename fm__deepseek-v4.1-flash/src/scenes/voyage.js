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
  const clouds = [
    [0.3, 0.36, 0.34, 0.02, '#f4c08d', 0.22, 5],
    [0.62, 0.29, 0.28, 0.018, '#e6a889', 0.16, 7],
    [0.83, 0.48, 0.3, 0.022, '#ffbd82', 0.22, 4],
    [0.46, 0.58, 0.42, 0.02, '#f2a474', 0.15, 6],
  ];
  ctx.save();
  for (let i = 0; i < clouds.length; i += 1) {
    const [fx, fy, fw, fh, col, a, speed] = clouds[i];
    const x = mod(fx * w + t * speed + 200, w + w * 0.36) - w * 0.18;
    const y = H * fy + Math.sin(t * 0.2 + i) * 3;
    const ww = w * fw;
    const hh = H * fh + 8 * p;
    ctx.fillStyle = linearGradient(ctx, x - ww / 2, 0, x + ww / 2, 0, [
      [0, rgba(col, 0)],
      [0.34, rgba(col, a)],
      [0.7, rgba(col, a * 0.72)],
      [1, rgba(col, 0)],
    ]);
    ctx.beginPath();
    ctx.ellipse(x, y, ww / 2, hh, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawGulls(ctx, w, H, G, t, p, backdrop) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const gulls = [
    [0.34, 0.32, 0.85, 0.012, 13, 0.72],
    [0.46, 0.27, 0.6, 0.02, 16, 0.62],
    [0.58, 0.38, 0.9, 0.013, 15, 0.76],
    [0.66, 0.31, 0.55, 0.022, 11, 0.58],
    [0.72, 0.46, 0.66, 0.015, 12, 0.7],
    [0.86, 0.4, 0.75, 0.012, 14, 0.64],
    [0.42, 0.47, 0.5, 0.017, 10, 0.52],
    [0.79, 0.55, 0.52, 0.014, 11, 0.58],
  ];
  for (let i = 0; i < gulls.length; i += 1) {
    const [fx, fy, sc, spd, speed, alpha] = gulls[i];
    const x = backdrop
      ? mod(fx * w + t * speed * 2.2 + 120, w + 140) - 60
      : mod(fx * w + t * speed * 2.2, w + 140) - 60;
    const y = H * fy + Math.sin(t * 0.8 + i * 1.4) * 8 + (backdrop ? (G - H) * 0.15 : 0);
    const s = sc * (7 + i * 0.7) * Math.max(p, 0.75);
    const flap = Math.sin(t * 4.1 + i * 1.9) * 0.36 + 0.16;
    ctx.strokeStyle = rgba('#fff3dd', alpha);
    ctx.lineWidth = Math.max(1.2, 1.7 * p);
    ctx.beginPath();
    ctx.moveTo(x - s, y + s * flap);
    ctx.quadraticCurveTo(x - s * 0.42, y - s * 0.34, x, y);
    ctx.quadraticCurveTo(x + s * 0.42, y - s * 0.34, x + s, y + s * flap);
    ctx.stroke();
  }
  ctx.restore();
}

function roofShape(ctx, cx, eaveY, halfW, h, lift) {
  const ridgeHalf = halfW * 0.38;
  const ridgeY = eaveY - h;
  ctx.beginPath();
  ctx.moveTo(cx - halfW, eaveY - lift);
  ctx.quadraticCurveTo(cx - halfW * 0.58, eaveY - h * 0.15, cx - ridgeHalf, ridgeY);
  ctx.lineTo(cx + ridgeHalf, ridgeY);
  ctx.quadraticCurveTo(cx + halfW * 0.58, eaveY - h * 0.15, cx + halfW, eaveY - lift);
  ctx.quadraticCurveTo(cx + halfW * 0.52, eaveY + h * 0.08, cx, eaveY + h * 0.12);
  ctx.quadraticCurveTo(cx - halfW * 0.52, eaveY + h * 0.08, cx - halfW, eaveY - lift);
  ctx.closePath();
}

function drawPalaceRoof(ctx, cx, eaveY, halfW, h, lift, z, t, index) {
  roofShape(ctx, cx, eaveY, halfW, h, lift);
  ctx.fillStyle = linearGradient(ctx, 0, eaveY - h, 0, eaveY + h * 0.12, [
    [0, '#f0c16f'],
    [0.3, '#c7954f'],
    [0.7, '#855c34'],
    [1, '#3d3328'],
  ]);
  ctx.fill();
  ctx.strokeStyle = rgba('#2a2118', 0.7);
  ctx.lineWidth = 1.6 * z;
  ctx.stroke();
  // 瓦垄
  ctx.strokeStyle = rgba('#5b3b21', 0.3);
  ctx.lineWidth = 1 * z;
  for (let i = -4; i <= 4; i += 1) {
    const k = i / 4;
    ctx.beginPath();
    ctx.moveTo(cx + k * halfW * 0.34, eaveY - h + 2 * z);
    ctx.quadraticCurveTo(cx + k * halfW * 0.72, eaveY - h * 0.42, cx + k * halfW * 0.92, eaveY + 2 * z);
    ctx.stroke();
  }
  // 屋脊
  ctx.strokeStyle = rgba('#ffe2a0', 0.82);
  ctx.lineWidth = 2.4 * z;
  ctx.beginPath();
  ctx.moveTo(cx - halfW * 0.38, eaveY - h);
  ctx.lineTo(cx + halfW * 0.38, eaveY - h);
  ctx.stroke();
  // 檐口受光
  ctx.strokeStyle = rgba('#ffd58b', 0.68);
  ctx.lineWidth = 1.8 * z;
  ctx.beginPath();
  ctx.moveTo(cx - halfW, eaveY - lift);
  ctx.quadraticCurveTo(cx - halfW * 0.52, eaveY + h * 0.08, cx, eaveY + h * 0.12);
  ctx.quadraticCurveTo(cx + halfW * 0.52, eaveY + h * 0.08, cx + halfW, eaveY - lift);
  ctx.stroke();
  // 檐下灯
  for (let i = -2; i <= 2; i += 1) {
    const lx = cx + i * halfW * 0.34;
    const flicker = 0.72 + 0.22 * Math.sin(t * 2.2 + i * 1.3 + index);
    glow(ctx, lx, eaveY + h * 0.08, 22 * z, '#ffb45f', 0.36 * flicker);
    ctx.fillStyle = rgba('#ffdb9e', 0.9 * flicker);
    ctx.beginPath();
    ctx.arc(lx, eaveY + h * 0.07, 2.2 * z, 0, TAU);
    ctx.fill();
  }
}

function drawPalace(ctx, w, h, B, z, t) {
  const width = w * 0.35;
  const x0 = w * 0.012;
  const cx = x0 + width * 0.52;
  const baseY = B + 34;
  const unit = clamp(h * 0.21, 155 * z, 220 * z);
  const platformH = unit * 0.12;
  const wallH = unit * 0.3;
  const wallTop = baseY - platformH - wallH;

  ctx.save();
  // 台基投影
  softEllipse(ctx, x0 + width / 2, baseY + 3, width * 0.67, 22 * z, '#061012', 0.5);

  // 汉白玉台基
  const pW = width * 1.05;
  const pX = x0 - width * 0.025;
  roundRectPath(ctx, pX, baseY - platformH, pW, platformH, 4 * z);
  ctx.fillStyle = linearGradient(ctx, 0, baseY - platformH, 0, baseY, [[0, '#e9d9ba'], [0.5, '#c9b79a'], [1, '#857d6d']]);
  ctx.fill();
  ctx.strokeStyle = rgba('#3e3b34', 0.55);
  ctx.lineWidth = 1.5 * z;
  ctx.stroke();
  // 栏杆
  ctx.strokeStyle = rgba('#fdf2dc', 0.68);
  ctx.lineWidth = 1.8 * z;
  ctx.beginPath();
  ctx.moveTo(pX + 4 * z, baseY - platformH - 5 * z);
  ctx.lineTo(pX + pW - 4 * z, baseY - platformH - 5 * z);
  ctx.stroke();
  for (let i = 0; i <= 12; i += 1) {
    const px = pX + 4 * z + (i / 12) * (pW - 8 * z);
    ctx.strokeStyle = rgba('#efe2c8', 0.6);
    ctx.lineWidth = 2.2 * z;
    ctx.beginPath();
    ctx.moveTo(px, baseY - platformH - 6 * z);
    ctx.lineTo(px, baseY - platformH + 1 * z);
    ctx.stroke();
  }

  // 宫墙
  ctx.fillStyle = linearGradient(ctx, x0, 0, x0 + width, 0, [
    [0, '#6e211f'],
    [0.25, '#a6382c'],
    [0.58, '#b84531'],
    [0.82, '#8b2b26'],
    [1, '#57191c'],
  ]);
  ctx.fillRect(x0, wallTop, width, wallH);
  ctx.strokeStyle = rgba('#300e10', 0.65);
  ctx.lineWidth = 2 * z;
  ctx.strokeRect(x0, wallTop, width, wallH);
  // 砖缝
  ctx.strokeStyle = rgba('#3a1012', 0.18);
  ctx.lineWidth = 1;
  for (let i = 1; i < 6; i += 1) {
    const yy = wallTop + (wallH * i) / 6;
    ctx.beginPath();
    ctx.moveTo(x0, yy);
    ctx.lineTo(x0 + width, yy);
    ctx.stroke();
  }
  for (let i = 0; i < 20; i += 1) {
    const xx = x0 + ((i + 0.5) / 20) * width;
    const row = i % 5;
    const yy = wallTop + (wallH * row) / 6;
    ctx.beginPath();
    ctx.moveTo(xx, yy);
    ctx.lineTo(xx, yy + wallH / 6);
    ctx.stroke();
  }
  // 墙顶琉璃压顶
  ctx.fillStyle = linearGradient(ctx, 0, wallTop - 6 * z, 0, wallTop + 4 * z, [[0, '#faf0d6'], [0.6, '#e2c07c'], [1, '#9d7440']]);
  ctx.fillRect(x0 - 3 * z, wallTop - 5 * z, width + 6 * z, 8 * z);
  // 墙脚暗部
  ctx.fillStyle = linearGradient(ctx, 0, wallTop + wallH - 20 * z, 0, wallTop + wallH, [[0, rgba('#190a0d', 0)], [1, rgba('#190a0d', 0.5)]]);
  ctx.fillRect(x0, wallTop + wallH - 20 * z, width, 20 * z);
  // 宫门
  const gateW = width * 0.12;
  const gateH = wallH * 0.62;
  ctx.beginPath();
  ctx.roundRect(cx - gateW / 2, wallTop + wallH - gateH, gateW, gateH, gateW / 2);
  ctx.fillStyle = rgba('#1d0b10', 0.92);
  ctx.fill();
  ctx.strokeStyle = rgba('#edc175', 0.65);
  ctx.lineWidth = 2.4 * z;
  ctx.stroke();
  for (let i = 0; i < 4; i += 1) {
    for (let j = 0; j < 4; j += 1) {
      ctx.fillStyle = rgba('#e8bd72', 0.64);
      ctx.beginPath();
      ctx.arc(cx - gateW * 0.24 + i * gateW * 0.16, wallTop + wallH - gateH * 0.6 + j * gateH * 0.16, 1.2 * z, 0, TAU);
      ctx.fill();
    }
  }
  // 宫灯
  for (const dir of [-1, 1]) {
    const lx = cx + dir * width * 0.22;
    glow(ctx, lx, wallTop + wallH * 0.44, 34 * z, '#ffae5b', 0.5);
    ctx.fillStyle = rgba('#ffd18a', 0.94);
    ctx.beginPath();
    ctx.ellipse(lx, wallTop + wallH * 0.44, 4.4 * z, 6.4 * z, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#ffdf9f', 0.4);
    ctx.lineWidth = 1.2 * z;
    ctx.beginPath();
    ctx.moveTo(lx, wallTop + wallH * 0.44 + 7 * z);
    ctx.lineTo(lx, wallTop + wallH * 0.44 + 16 * z);
    ctx.stroke();
  }

  // 大殿主体
  const hallW = width * 0.68;
  const hallH = unit * 0.22;
  const hallY = wallTop - hallH;
  ctx.fillStyle = linearGradient(ctx, cx - hallW / 2, 0, cx + hallW / 2, 0, [
    [0, '#5a1b1e'],
    [0.3, '#9d352d'],
    [0.6, '#7e2825'],
    [1, '#4f171a'],
  ]);
  ctx.fillRect(cx - hallW / 2, hallY, hallW, hallH + 2);
  // 朱柱
  for (let i = 0; i <= 6; i += 1) {
    const px = cx - hallW / 2 + (i / 6) * hallW;
    ctx.strokeStyle = rgba('#d05b42', 0.85);
    ctx.lineWidth = 5 * z;
    ctx.beginPath();
    ctx.moveTo(px, hallY + 2);
    ctx.lineTo(px, hallY + hallH);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffd08b', 0.24);
    ctx.lineWidth = 1.3 * z;
    ctx.beginPath();
    ctx.moveTo(px - 1.4 * z, hallY + 2);
    ctx.lineTo(px - 1.4 * z, hallY + hallH);
    ctx.stroke();
  }
  // 隔扇门窗
  for (let i = 0; i < 7; i += 1) {
    const px = cx - hallW * 0.42 + (i / 6) * hallW * 0.84;
    const ww = hallW * 0.075;
    const wy = hallY + hallH * 0.26;
    const wh = hallH * 0.62;
    ctx.fillStyle = rgba('#2a1215', 0.8);
    ctx.fillRect(px - ww / 2, wy, ww, wh);
    const flicker = 0.72 + 0.18 * Math.sin(t * 1.9 + i * 1.2);
    glow(ctx, px, wy + wh * 0.5, 22 * z, '#ffae5a', 0.3 * flicker);
    ctx.fillStyle = rgba('#ffc77c', 0.85 * flicker);
    ctx.fillRect(px - ww * 0.3, wy + wh * 0.14, ww * 0.6, wh * 0.72);
    ctx.strokeStyle = rgba('#e8b26d', 0.4);
    ctx.lineWidth = 1 * z;
    ctx.strokeRect(px - ww / 2, wy, ww, wh);
  }

  // 下层大檐
  const eave1 = hallY + 3 * z;
  const roofH1 = unit * 0.19;
  const halfW1 = width * 0.6;
  drawPalaceRoof(ctx, cx, eave1, halfW1, roofH1, 9 * z, z, t, 0);

  // 上层楼身
  const upperW = width * 0.4;
  const upperH = unit * 0.14;
  const upperBase = eave1 - roofH1 * 0.92;
  ctx.fillStyle = linearGradient(ctx, cx - upperW / 2, 0, cx + upperW / 2, 0, [[0, '#6c2120'], [0.5, '#a6382c'], [1, '#5b1a1d']]);
  ctx.fillRect(cx - upperW / 2, upperBase - upperH, upperW, upperH + 4 * z);
  for (let i = 0; i <= 4; i += 1) {
    const px = cx - upperW / 2 + (i / 4) * upperW;
    ctx.strokeStyle = rgba('#d86148', 0.8);
    ctx.lineWidth = 3.6 * z;
    ctx.beginPath();
    ctx.moveTo(px, upperBase - upperH + 2);
    ctx.lineTo(px, upperBase + 4 * z);
    ctx.stroke();
  }
  for (let i = 0; i < 3; i += 1) {
    const px = cx + (i - 1) * upperW * 0.27;
    glow(ctx, px, upperBase - upperH * 0.5, 22 * z, '#ffb15d', 0.34);
    ctx.fillStyle = rgba('#ffd08a', 0.88);
    ctx.fillRect(px - upperW * 0.055, upperBase - upperH * 0.68, upperW * 0.11, upperH * 0.42);
  }

  // 上层檐
  const eave2 = upperBase - upperH + 3 * z;
  const roofH2 = unit * 0.22;
  drawPalaceRoof(ctx, cx, eave2, width * 0.44, roofH2, 8 * z, z, t, 1);
  // 正脊宝顶
  const topY = eave2 - roofH2;
  ctx.strokeStyle = '#f3c276';
  ctx.lineWidth = 2.6 * z;
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx, topY - 14 * z);
  ctx.stroke();
  ctx.fillStyle = '#efbb69';
  ctx.beginPath();
  ctx.arc(cx, topY - 15 * z, 3.4 * z, 0, TAU);
  ctx.fill();

  // 檐角脊兽（简化为小尖角）
  for (const dir of [-1, 1]) {
    for (const [eaveY, halfW, hh] of [[eave1, halfW1, roofH1], [eave2, width * 0.44, roofH2]]) {
      ctx.fillStyle = '#e4b267';
      ctx.beginPath();
      ctx.moveTo(cx + dir * halfW, eaveY - 9 * z);
      ctx.lineTo(cx + dir * (halfW + 8 * z), eaveY - 15 * z);
      ctx.lineTo(cx + dir * (halfW - 4 * z), eaveY - 4 * z);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawJunk(ctx, x, y, s, t, phase, alpha = 1) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 0.9 + phase) * 2.4 * s);
  ctx.scale(s, s);
  ctx.rotate(Math.sin(t * 0.7 + phase) * 0.012);
  ctx.globalAlpha = alpha;

  // 水中倒影
  for (let i = 0; i < 9; i += 1) {
    const yy = 8 + i * 7.5;
    const sw = Math.sin(t * 1.4 + phase + i) * (4 + i * 2.2);
    ctx.fillStyle = rgba(i % 2 === 0 ? '#d88e58' : '#4a352e', 0.2 - i * 0.015);
    ctx.beginPath();
    ctx.ellipse(sw, yy, 72 - i * 2.4, 2.6, 0, 0, TAU);
    ctx.fill();
  }

  // 船身
  ctx.beginPath();
  ctx.moveTo(-82, -6);
  ctx.quadraticCurveTo(-72, 16, -30, 22);
  ctx.quadraticCurveTo(18, 26, 64, 14);
  ctx.quadraticCurveTo(88, 8, 96, -10);
  ctx.quadraticCurveTo(58, -1, 18, 0);
  ctx.quadraticCurveTo(-36, -2, -82, -6);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, 0, -8, 0, 26, [
    [0, '#aa5b3a'],
    [0.35, '#703b2e'],
    [0.72, '#3a2523'],
    [1, '#1a1519'],
  ]);
  ctx.fill();
  ctx.strokeStyle = rgba('#170f12', 0.72);
  ctx.lineWidth = 2;
  ctx.stroke();
  // 船舷金线
  ctx.strokeStyle = rgba('#f2c073', 0.72);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-76, -3);
  ctx.quadraticCurveTo(-30, 1, 16, 2);
  ctx.quadraticCurveTo(56, 2, 90, -8);
  ctx.stroke();
  // 船尾楼
  ctx.fillStyle = '#42231f';
  ctx.beginPath();
  ctx.moveTo(-78, -4);
  ctx.lineTo(-84, -36);
  ctx.lineTo(-58, -32);
  ctx.lineTo(-49, -2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba('#f0bb70', 0.42);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  for (let i = 0; i < 2; i += 1) {
    glow(ctx, -65 + i * 11, -22 - i * 2, 17, '#ffb15f', 0.54);
    ctx.fillStyle = rgba('#ffd694', 0.92);
    ctx.fillRect(-68 + i * 11, -25 - i * 2, 5, 7);
  }

  // 船帆与桅杆
  const masts = [
    [-42, 94, 38, 22, 0.9],
    [-2, 124, 46, 28, 1.04],
    [38, 98, 38, 20, 0.88],
  ];
  for (let i = 0; i < masts.length; i += 1) {
    const [mx, mh, sailW, sailH, sailScale] = masts[i];
    // 桅杆
    ctx.strokeStyle = '#3a2620';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(mx, 0);
    ctx.lineTo(mx, -mh);
    ctx.stroke();
    ctx.strokeStyle = rgba('#e4b06c', 0.35);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(mx + 1, -2);
    ctx.lineTo(mx + 1, -mh + 4);
    ctx.stroke();

    // 硬帆（略带鼓起）
    const sw = sailW * sailScale;
    const sh = sailH * sailScale * 2.35;
    const top = -mh + 10;
    const bottom = top + sh;
    const bulge = Math.sin(t * 1.1 + phase + i * 1.2) * 3.5 + 5;
    ctx.beginPath();
    ctx.moveTo(mx - sw * 0.32, top);
    ctx.quadraticCurveTo(mx + sw * 0.42, top + sh * 0.12, mx + sw * 0.48 + bulge, top + sh * 0.45);
    ctx.quadraticCurveTo(mx + sw * 0.62 + bulge, top + sh * 0.76, mx + sw * 0.4, bottom);
    ctx.lineTo(mx - sw * 0.36, bottom - 3);
    ctx.quadraticCurveTo(mx - sw * 0.56, top + sh * 0.62, mx - sw * 0.42, top + sh * 0.28);
    ctx.closePath();
    ctx.fillStyle = linearGradient(ctx, mx - sw * 0.5, 0, mx + sw * 0.6, 0, [
      [0, i === 1 ? '#e0a362' : '#cc8853'],
      [0.45, i === 1 ? '#c47a48' : '#b3643f'],
      [1, i === 1 ? '#8d4a32' : '#7e3f30'],
    ]);
    ctx.fill();
    ctx.strokeStyle = rgba('#371c18', 0.62);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // 帆骨
    ctx.strokeStyle = rgba('#4f2c21', 0.58);
    ctx.lineWidth = 1.6;
    for (let k = 1; k <= 6; k += 1) {
      const q = k / 7;
      const yy = top + sh * q;
      const lx = mx - sw * (0.34 + 0.02 * Math.sin(q * 6));
      const rx = mx + sw * (0.42 + 0.08 * Math.sin(q * Math.PI)) + bulge * q;
      ctx.beginPath();
      ctx.moveTo(lx, yy);
      ctx.quadraticCurveTo(mx + sw * 0.04, yy + 2, rx, yy - 1);
      ctx.stroke();
    }
    // 帆顶旗
    ctx.strokeStyle = rgba('#ffd38f', 0.78);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(mx, -mh);
    ctx.quadraticCurveTo(mx - 16, -mh - 6 + Math.sin(t * 2.3 + i) * 3, mx - 30, -mh + 2);
    ctx.stroke();
    ctx.fillStyle = rgba('#bc4634', 0.86);
    ctx.beginPath();
    ctx.moveTo(mx, -mh);
    ctx.quadraticCurveTo(mx - 10, -mh - 8, mx - 22, -mh - 2 + Math.sin(t * 2.1 + i) * 2.5);
    ctx.lineTo(mx - 16, -mh + 3);
    ctx.closePath();
    ctx.fill();
  }

  // 船头浪花
  ctx.strokeStyle = rgba('#ffe8c8', 0.44);
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i += 1) {
    const wy = 19 + i * 5;
    ctx.beginPath();
    ctx.moveTo(58 + i * 6, wy);
    ctx.quadraticCurveTo(86 + Math.sin(t * 1.6 + i) * 6, wy - 3, 104 + i * 7, wy + 1);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLighthouse(ctx, x, baseY, s, t) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(s, s);

  // 礁石
  ctx.fillStyle = '#1d2a2e';
  ctx.beginPath();
  ctx.moveTo(-72, 12);
  ctx.quadraticCurveTo(-54, -18, -22, -16);
  ctx.quadraticCurveTo(-6, -30, 18, -18);
  ctx.quadraticCurveTo(54, -22, 72, 8);
  ctx.lineTo(82, 26);
  ctx.lineTo(-80, 26);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba('#d99b61', 0.34);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-66, 6);
  ctx.quadraticCurveTo(-50, -14, -22, -14);
  ctx.quadraticCurveTo(-6, -26, 16, -16);
  ctx.stroke();

  // 塔身
  const towerH = 138;
  ctx.beginPath();
  ctx.moveTo(-22, -14);
  ctx.lineTo(-15, -towerH);
  ctx.lineTo(15, -towerH);
  ctx.lineTo(22, -14);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, -22, 0, 22, 0, [
    [0, '#7a7d78'],
    [0.25, '#e8e0cb'],
    [0.6, '#f3ead4'],
    [1, '#9c9484'],
  ]);
  ctx.fill();
  ctx.strokeStyle = rgba('#3c3e3b', 0.55);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // 红色条带
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-22, -14);
  ctx.lineTo(-15, -towerH);
  ctx.lineTo(15, -towerH);
  ctx.lineTo(22, -14);
  ctx.closePath();
  ctx.clip();
  const bands = [
    [-64, -42],
    [-110, -88],
  ];
  for (const [y0, y1] of bands) {
    ctx.fillStyle = rgba('#ba4b3b', 0.86);
    ctx.beginPath();
    ctx.moveTo(-30, y0);
    ctx.lineTo(30, y1);
    ctx.lineTo(30, y1 + 23);
    ctx.lineTo(-30, y0 + 23);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 回廊
  ctx.fillStyle = '#2c3534';
  ctx.fillRect(-23, -towerH - 6, 46, 7);
  ctx.strokeStyle = rgba('#f3c57d', 0.55);
  ctx.lineWidth = 1.3;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 9, -towerH - 6);
    ctx.lineTo(i * 9, -towerH - 13);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-22, -towerH - 13);
  ctx.lineTo(22, -towerH - 13);
  ctx.stroke();

  // 灯室
  ctx.fillStyle = '#182528';
  ctx.fillRect(-13, -towerH - 30, 26, 18);
  glow(ctx, 0, -towerH - 21, 28, '#ffd281', 0.9);
  ctx.fillStyle = rgba('#ffe2a6', 0.96);
  ctx.fillRect(-9, -towerH - 28, 18, 14);
  ctx.strokeStyle = '#1c2a2c';
  ctx.lineWidth = 1.5;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 6, -towerH - 28);
    ctx.lineTo(i * 6, -towerH - 14);
    ctx.stroke();
  }
  // 塔顶
  ctx.beginPath();
  ctx.moveTo(-16, -towerH - 30);
  ctx.quadraticCurveTo(0, -towerH - 52, 16, -towerH - 30);
  ctx.closePath();
  ctx.fillStyle = '#8f342b';
  ctx.fill();
  ctx.strokeStyle = rgba('#f0b76a', 0.62);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.strokeStyle = '#d7a35c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -towerH - 42);
  ctx.lineTo(0, -towerH - 56);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -towerH - 58, 2.5, 0, TAU);
  ctx.fillStyle = '#efbc6d';
  ctx.fill();

  // 旋转光束
  const lampX = 0;
  const lampY = -towerH - 21;
  for (const dir of [0, Math.PI]) {
    ctx.save();
    ctx.translate(lampX, lampY);
    ctx.rotate(t * 0.32 + dir);
    const g = ctx.createLinearGradient(0, 0, 210, 0);
    g.addColorStop(0, rgba('#ffe2a4', 0.34));
    g.addColorStop(0.45, rgba('#ffe2a4', 0.12));
    g.addColorStop(1, rgba('#ffe2a4', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(6, -4);
    ctx.lineTo(220, -38);
    ctx.lineTo(220, 32);
    ctx.lineTo(6, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawQuay(ctx, w, h, H, G, B, t, z, p) {
  ctx.save();
  // 石岸
  ctx.fillStyle = linearGradient(ctx, 0, G - 2, 0, h, [
    [0, '#3c4c4b'],
    [0.22, '#2a3a3b'],
    [0.58, '#19292c'],
    [1, '#0a1518'],
  ]);
  ctx.fillRect(0, G - 2, w, h - G + 4);
  // 岸边压顶石
  ctx.fillStyle = linearGradient(ctx, 0, G - 4, 0, G + 12 * z, [
    [0, '#8c8a7b'],
    [0.35, '#5f6a63'],
    [1, '#2f3e3f'],
  ]);
  ctx.fillRect(0, G - 3, w, 15 * z);
  ctx.strokeStyle = rgba('#f8e8c8', 0.4);
  ctx.lineWidth = 1.5 * z;
  ctx.beginPath();
  ctx.moveTo(0, G - 2.5);
  ctx.lineTo(w, G - 2.5);
  ctx.stroke();
  // 压顶石分缝
  ctx.strokeStyle = rgba('#101c1e', 0.35);
  ctx.lineWidth = 1.2 * z;
  for (let i = 0; i < 18; i += 1) {
    const px = ((i + (i % 2) * 0.4) / 17) * w;
    ctx.beginPath();
    ctx.moveTo(px, G - 2);
    ctx.lineTo(px + 2 * z, G + 12 * z);
    ctx.stroke();
  }
  // 石板缝
  ctx.strokeStyle = rgba('#e7d8bb', 0.085);
  ctx.lineWidth = 1.1 * p;
  for (let i = 0; i < 6; i += 1) {
    const y = G + 20 * z + i * (h - G) * 0.16;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(w * 0.5, y - 7 * z, w, y + 3 * z);
    ctx.stroke();
  }
  for (let i = 0; i < 16; i += 1) {
    const x = hash(i * 2.4 + 7) * w;
    const y = G + 18 * z + hash(i * 3.8 + 11) * (h - G) * 0.86;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 8 * z + hash(i + 3) * 24 * z, y + 14 * z);
    ctx.strokeStyle = rgba('#e7d8bb', 0.06 + hash(i + 6) * 0.06);
    ctx.stroke();
  }
  // 海面反光
  for (let i = 0; i < 8; i += 1) {
    const px = w * (0.2 + i * 0.09);
    softEllipse(ctx, px, G + (B - G) * 0.75 + (i % 3) * 14 * z, 32 * z, 55 * z, '#ffc17e', 0.05 + 0.02 * Math.sin(t * 1.2 + i));
  }
  // 浪花拍岸
  for (let i = 0; i < 5; i += 1) {
    const y = G - 7 - i * 3;
    waveLine(ctx, -20, w + 20, y, 2.2 + i, 86 + i * 13, t * 1.1 + i * 1.3, '#fff0d4', 1.2, 0.15 - i * 0.022);
  }
  ctx.restore();
}

function drawSea(ctx, w, H, G, sunX, t, p, z) {
  ctx.save();
  ctx.fillStyle = linearGradient(ctx, 0, H - 4, 0, G + 20, [
    [0, '#2a6675'],
    [0.16, '#1c4f61'],
    [0.45, '#0f3647'],
    [0.78, '#082533'],
    [1, '#061b28'],
  ]);
  ctx.fillRect(0, H - 4, w, G - H + 26);

  // 海平线暖光
  ctx.fillStyle = linearGradient(ctx, 0, H - 8, 0, H + 24, [
    [0, rgba('#f7bc80', 0)],
    [0.38, rgba('#f7bc80', 0.24)],
    [1, rgba('#f7bc80', 0)],
  ]);
  ctx.fillRect(0, H - 8, w, 34);

  // 落日倒影
  for (let i = 0; i < 24; i += 1) {
    const q = i / 23;
    const yy = H + 2 + q * (G - H);
    const wob = Math.sin(t * 1.3 + i * 1.7) * (4 + q * 16) * p;
    const width = (16 + q * 96) * p + Math.sin(t * 0.9 + i * 0.6) * 6 * p;
    ctx.fillStyle = rgba(i % 2 === 0 ? '#ffd495' : '#e99a63', 0.34 * (1 - q * 0.55));
    ctx.beginPath();
    ctx.ellipse(sunX + wob, yy, Math.max(4, width), (1.5 + q * 2.6) * p, 0, 0, TAU);
    ctx.fill();
  }

  // 细浪
  for (let i = 0; i < 15; i += 1) {
    const q = i / 14;
    const yy = H + 6 + Math.pow(q, 1.35) * (G - H - 6);
    const amp = (0.8 + q * 3.2) * z;
    const col = i % 3 === 0 ? '#ffd09b' : i % 3 === 1 ? '#8abcc1' : '#0b2a39';
    const a = 0.08 + q * 0.12;
    waveLine(ctx, -20, w + 20, yy, amp, (46 + i * 17) * z, t * (0.5 + q * 0.6) + i * 1.3 + localOffset(t, i), col, (0.9 + q * 1.1) * p, a);
  }
  ctx.restore();
}

function localOffset(t, i) {
  return Math.sin(t * 0.25 + i) * 0.6;
}

function drawSaltMotes(ctx, w, H, G, t, p) {
  ctx.save();
  for (let i = 0; i < 32; i += 1) {
    const px = mod(hash(i * 2.9 + 2) * w + t * (10 + hash(i + 4) * 16), w + 40) - 20;
    const py = H * 0.55 + hash(i * 4.3 + 5) * (G - H * 0.55) - (G - H) * 0.3 + Math.sin(t * 0.8 + i) * 12;
    const a = 0.14 + 0.3 * (0.5 + 0.5 * Math.sin(t * (0.7 + hash(i + 8) * 0.9) + i * 1.9));
    glow(ctx, px, py, 14 * p, '#ffd498', a * 0.48);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#ffe6b8';
    ctx.beginPath();
    ctx.arc(px, py, (0.9 + hash(i + 12) * 1.9) * p, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function paintVoyage(ctx, w, h, t, local, L) {
  const H = L.horizon;
  const G = L.ground;
  const B = L.baseline;
  const p = clamp(w / 1440, 0.62, 1.2);
  const z = clamp(w / 1440, 0.62, 1.14);
  const gap = G - H;
  const sunX = w * 0.67;
  const sunY = H * 0.82;

  fillSky(ctx, w, h, [
    [0, '#061521'],
    [0.24, '#0b2637'],
    [0.45, '#17424e'],
    [0.63, '#3e6164'],
    [0.79, '#9c6650'],
    [0.9, '#d98b5a'],
    [1, '#f4b975'],
  ], H * 1.1);

  stars(ctx, w, h, { count: w < 600 ? 26 : 52, seed: 5.8, t, maxY: H * 0.5, color: '#f6e7ca', maxAlpha: 0.48, size: 1.1 });

  const sunR = clamp(Math.min(w, h) * 0.066, 22, 68);
  drawSun(ctx, sunX, sunY, sunR, {
    glowColor: '#ffb266',
    glowAlpha: 0.8,
    glowSize: 6.2,
    top: '#ffedc2',
    bottom: '#f28a4e',
  });

  drawClouds(ctx, w, H, t, p);
  mistBand(ctx, w * 0.6, H * 0.92, w * 1.1, H * 0.06, '#ffbe83', 0.32);
  drawGulls(ctx, w, H, G, t, p, false);

  // 远处山影：海天之间的一线陆地
  ridge(ctx, w, h, {
    baseY: H - 4,
    amp: H * 0.075,
    seed: 4.7,
    color: '#243d45',
    points: 24,
    shift: -local * w * 0.015,
    rim: '#e3a26c',
    rimAlpha: 0.26,
    rimWidth: 1.4,
    bottomY: H + 8,
  });

  // 海
  drawSea(ctx, w, H, G, sunX, t, p, z);

  // 大船与小船
  const waterline = H + gap * 0.3;
  const shipScale = clamp(w / 1440, 0.62, 1.04) * 1.02;
  drawJunk(ctx, w * 0.665, H + gap * 0.18, shipScale * 0.42, t, 2.1, 0.7);
  drawJunk(ctx, w * 0.79, waterline, shipScale * 0.98, t, 0.5, 1);

  // 灯塔
  drawLighthouse(ctx, w * 0.948, G + 10 * z, clamp(w / 1440, 0.62, 1.06), t);

  // 岸边近鸟
  drawGulls(ctx, w, H, G, t, p, true);

  // 海面薄雾
  mistBand(ctx, w * 0.66, H + gap * 0.12, w * 0.8, 32 * z, '#f7c18e', 0.2);

  // 石岸
  drawQuay(ctx, w, h, H, G, B, t, z, p);

  // 紫禁城
  drawPalace(ctx, w, h, B, z, t);

  // 岸上灯火
  softEllipse(ctx, w * 0.18, B + 36, w * 0.3, 30 * z, '#ff9456', 0.12);

  // 海雾金尘
  drawSaltMotes(ctx, w, H, G, t, p);
  glow(ctx, sunX, sunY, sunR * 2.4, '#ffb46d', 0.12);
}
