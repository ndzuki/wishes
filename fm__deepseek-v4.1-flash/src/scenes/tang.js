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
} from '../artkit.js';

function roofPath(ctx, cx, eaveY, halfW, h, lift) {
  const ridgeHalf = halfW * 0.34;
  const ridgeY = eaveY - h;
  ctx.beginPath();
  ctx.moveTo(cx - halfW, eaveY - lift);
  ctx.quadraticCurveTo(cx - halfW * 0.56, eaveY - h * 0.16, cx - ridgeHalf, ridgeY);
  ctx.lineTo(cx + ridgeHalf, ridgeY);
  ctx.quadraticCurveTo(cx + halfW * 0.56, eaveY - h * 0.16, cx + halfW, eaveY - lift);
  ctx.quadraticCurveTo(cx + halfW * 0.52, eaveY + h * 0.06, cx, eaveY + h * 0.1);
  ctx.quadraticCurveTo(cx - halfW * 0.52, eaveY + h * 0.06, cx - halfW, eaveY - lift);
  ctx.closePath();
}

function drawRoof(ctx, cx, eaveY, halfW, h, lift, z, topColor = '#332746', bottomColor = '#161327') {
  roofPath(ctx, cx, eaveY, halfW, h, lift);
  ctx.fillStyle = linearGradient(ctx, 0, eaveY - h, 0, eaveY + h * 0.1, [[0, topColor], [1, bottomColor]]);
  ctx.fill();
  ctx.strokeStyle = rgba('#f3b776', 0.5);
  ctx.lineWidth = 1.5 * z;
  ctx.beginPath();
  ctx.moveTo(cx - halfW, eaveY - lift);
  ctx.quadraticCurveTo(cx - halfW * 0.56, eaveY - h * 0.16, cx - halfW * 0.34, eaveY - h);
  ctx.lineTo(cx + halfW * 0.34, eaveY - h);
  ctx.quadraticCurveTo(cx + halfW * 0.56, eaveY - h * 0.16, cx + halfW, eaveY - lift);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffd79c', 0.62);
  ctx.lineWidth = 1.8 * z;
  ctx.beginPath();
  ctx.moveTo(cx - halfW * 0.34, eaveY - h);
  ctx.lineTo(cx + halfW * 0.34, eaveY - h);
  ctx.stroke();
  // 檐下暖灯
  for (let i = -2; i <= 2; i += 1) {
    const lx = cx + i * halfW * 0.32;
    glow(ctx, lx, eaveY + h * 0.02, 15 * z, '#ffaf5f', 0.35);
    ctx.fillStyle = rgba('#ffd594', 0.84);
    ctx.beginPath();
    ctx.arc(lx, eaveY + h * 0.01, 1.9 * z, 0, TAU);
    ctx.fill();
  }
}

function drawTower(ctx, cx, baseY, halfW, height, z, t, index) {
  const bodyH = height * 0.42;
  const bodyTop = baseY - bodyH;
  // 城台
  ctx.fillStyle = linearGradient(ctx, cx - halfW * 0.85, 0, cx + halfW * 0.85, 0, [[0, '#221c34'], [0.5, '#3e2b3e'], [1, '#1d1830']]);
  ctx.fillRect(cx - halfW * 0.7, bodyTop, halfW * 1.4, bodyH);
  ctx.strokeStyle = rgba('#0c0b17', 0.8);
  ctx.lineWidth = 1.4 * z;
  ctx.strokeRect(cx - halfW * 0.7, bodyTop, halfW * 1.4, bodyH);

  // 朱柱与花窗
  const cols = 4;
  for (let i = 0; i <= cols; i += 1) {
    const px = cx - halfW * 0.62 + (i / cols) * halfW * 1.24;
    ctx.strokeStyle = rgba('#bf453b', 0.85);
    ctx.lineWidth = 3.3 * z;
    ctx.beginPath();
    ctx.moveTo(px, bodyTop + 2);
    ctx.lineTo(px, baseY - 1);
    ctx.stroke();
  }
  const lights = 5 + index;
  for (let i = 0; i < lights; i += 1) {
    const lx = cx - halfW * 0.46 + (i / (lights - 1)) * halfW * 0.92;
    const flicker = 0.7 + 0.2 * Math.sin(t * 2.2 + i * 1.7 + index);
    glow(ctx, lx, bodyTop + bodyH * 0.52, 19 * z, '#ffb25f', 0.32 * flicker);
    ctx.fillStyle = rgba('#ffd18b', 0.88 * flicker);
    ctx.fillRect(lx - 2.5 * z, bodyTop + bodyH * 0.38, 5 * z, bodyH * 0.32);
  }
  // 门洞
  ctx.fillStyle = rgba('#130e1c', 0.86);
  ctx.beginPath();
  ctx.roundRect(cx - halfW * 0.12, baseY - bodyH * 0.6, halfW * 0.24, bodyH * 0.6, 3 * z);
  ctx.fill();

  // 下层屋檐
  const eave1 = bodyTop + 2 * z;
  drawRoof(ctx, cx, eave1, halfW, height * 0.27, 8 * z, z);
  const upperBase = eave1 - height * 0.27;
  // 上层小楼
  const upperH = height * 0.22;
  ctx.fillStyle = linearGradient(ctx, cx - halfW * 0.42, 0, cx + halfW * 0.42, 0, [[0, '#382230'], [0.5, '#633038'], [1, '#2a1a2b']]);
  ctx.fillRect(cx - halfW * 0.38, upperBase - upperH, halfW * 0.76, upperH + 2);
  for (const dir of [-1, 1]) {
    const lx = cx + dir * halfW * 0.19;
    glow(ctx, lx, upperBase - upperH * 0.48, 16 * z, '#ffb25f', 0.34);
    ctx.fillStyle = rgba('#ffd18b', 0.86);
    ctx.fillRect(lx - 2.4 * z, upperBase - upperH * 0.62, 4.8 * z, upperH * 0.4);
  }
  // 上层屋檐
  const eave2 = upperBase - upperH + 2 * z;
  drawRoof(ctx, cx, eave2, halfW * 0.72, height * 0.23, 7 * z, z, '#3b2b4c', '#181328');
  // 宝顶
  const topY = eave2 - height * 0.23;
  ctx.strokeStyle = '#f0bb70';
  ctx.lineWidth = 2.2 * z;
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx, topY - 12 * z);
  ctx.stroke();
  ctx.fillStyle = '#e4ac60';
  ctx.beginPath();
  ctx.arc(cx, topY - 13 * z, 3 * z, 0, TAU);
  ctx.fill();
}

function drawPagoda(ctx, x, baseY, height, z, t) {
  const tiers = 7;
  const unit = height / tiers;
  const baseHalf = 38 * z;
  ctx.save();
  // 塔身在地面处的一点基座
  ctx.fillStyle = '#1b1526';
  ctx.fillRect(x - baseHalf * 1.15, baseY - 8 * z, baseHalf * 2.3, 10 * z);

  for (let i = 0; i < tiers; i += 1) {
    const floorY = baseY - i * unit;
    const hw = baseHalf * (1 - i * 0.055);
    const bodyH = unit * 0.55;
    const bodyTop = floorY - bodyH;
    // 塔身
    ctx.fillStyle = linearGradient(ctx, x - hw * 0.65, 0, x + hw * 0.65, 0, [
      [0, '#1f1830'],
      [0.42, '#39243c'],
      [0.72, '#4b2b3e'],
      [1, '#1b152b'],
    ]);
    ctx.fillRect(x - hw * 0.62, bodyTop, hw * 1.24, bodyH + 1);
    ctx.strokeStyle = rgba('#0b0a16', 0.8);
    ctx.lineWidth = 1.1 * z;
    ctx.strokeRect(x - hw * 0.62, bodyTop, hw * 1.24, bodyH + 1);
    // 亮窗
    const flicker = 0.72 + 0.24 * Math.sin(t * 1.5 + i * 1.1);
    glow(ctx, x, bodyTop + bodyH * 0.5, 20 * z, '#ffb45e', 0.3 * flicker);
    ctx.fillStyle = rgba('#ffd28a', 0.9 * flicker);
    ctx.beginPath();
    ctx.roundRect(x - 2.2 * z, bodyTop + bodyH * 0.28, 4.4 * z, bodyH * 0.4, 2 * z);
    ctx.fill();
    // 塔檐
    const eaveY = bodyTop + 1.5 * z;
    const halfW = hw * 1.28;
    const eaveH = unit * 0.58;
    ctx.beginPath();
    ctx.moveTo(x - halfW, eaveY - 4 * z);
    ctx.quadraticCurveTo(x - halfW * 0.55, eaveY - eaveH * 0.1, x - halfW * 0.32, eaveY - eaveH);
    ctx.lineTo(x + halfW * 0.32, eaveY - eaveH);
    ctx.quadraticCurveTo(x + halfW * 0.55, eaveY - eaveH * 0.1, x + halfW, eaveY - 4 * z);
    ctx.quadraticCurveTo(x + halfW * 0.5, eaveY + 4 * z, x, eaveY + 5 * z);
    ctx.quadraticCurveTo(x - halfW * 0.5, eaveY + 4 * z, x - halfW, eaveY - 4 * z);
    ctx.closePath();
    ctx.fillStyle = linearGradient(ctx, 0, eaveY - eaveH, 0, eaveY + 5 * z, [[0, '#3a2b4f'], [1, '#171327']]);
    ctx.fill();
    ctx.strokeStyle = rgba('#f2b977', 0.5);
    ctx.lineWidth = 1.3 * z;
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffd79e', 0.56);
    ctx.lineWidth = 1.2 * z;
    ctx.beginPath();
    ctx.moveTo(x - halfW * 0.32, eaveY - eaveH);
    ctx.lineTo(x + halfW * 0.32, eaveY - eaveH);
    ctx.stroke();
  }
  // 塔刹
  const top = baseY - height - 2 * z;
  ctx.strokeStyle = '#efbb6e';
  ctx.lineWidth = 2.6 * z;
  ctx.beginPath();
  ctx.moveTo(x, top + 4 * z);
  ctx.lineTo(x, top - 24 * z);
  ctx.stroke();
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.ellipse(x, top - 4 * z - i * 6 * z, (6 - i * 1.2) * z, 2.2 * z, 0, 0, TAU);
    ctx.strokeStyle = rgba('#f5c57c', 0.7);
    ctx.lineWidth = 1.5 * z;
    ctx.stroke();
  }
  glow(ctx, x, top - 12 * z, 30 * z, '#ffcb80', 0.25);
  ctx.restore();
}

function drawWallAndCity(ctx, w, h, H, G, t, z) {
  const wallBase = H + (G - H) * 0.68;
  const wallTop = wallBase - 52 * z;
  const x0 = w * 0.24;
  const x1 = w * 1.02;

  // 城楼（先画后面的塔）
  drawPagoda(ctx, w * 0.862, wallBase + 4 * z, 252 * z, z, t);

  // 城墙
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, wallTop, x1 - x0, wallBase - wallTop + 8 * z);
  ctx.fillStyle = linearGradient(ctx, 0, wallTop, 0, wallBase, [[0, '#2b2038'], [0.55, '#1e1930'], [1, '#131120']]);
  ctx.fill();
  // 砖缝
  ctx.strokeStyle = rgba('#f0c08a', 0.08);
  ctx.lineWidth = 1;
  for (let row = 0; row < 5; row += 1) {
    const y = wallTop + (row + 0.5) * ((wallBase - wallTop) / 5);
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
  }
  // 垛口
  for (let x = x0; x < x1; x += 17 * z) {
    ctx.fillStyle = '#2e223c';
    ctx.fillRect(x, wallTop - 7 * z, 9 * z, 8 * z);
  }
  ctx.strokeStyle = rgba('#f1ba78', 0.48);
  ctx.lineWidth = 1.5 * z;
  ctx.beginPath();
  ctx.moveTo(x0, wallTop);
  ctx.lineTo(x1, wallTop);
  ctx.stroke();
  // 墙脚暗部
  ctx.fillStyle = linearGradient(ctx, 0, wallBase - 18 * z, 0, wallBase + 10 * z, [[0, rgba('#05050c', 0)], [1, rgba('#05050c', 0.66)]]);
  ctx.fillRect(x0, wallBase - 18 * z, x1 - x0, 28 * z);
  ctx.restore();

  // 城门楼与角楼
  drawTower(ctx, w * 0.565, wallBase + 4 * z, 88 * z, 110 * z, z, t, 0);
  drawTower(ctx, w * 0.35, wallTop + 20 * z, 48 * z, 58 * z, z, t, 1);
  drawTower(ctx, w * 0.78, wallTop + 20 * z, 54 * z, 64 * z, z, t, 2);

  // 城门洞与灯火
  const gateX = w * 0.565;
  ctx.fillStyle = rgba('#0b0915', 0.88);
  ctx.beginPath();
  ctx.roundRect(gateX - 18 * z, wallBase - 28 * z, 36 * z, 34 * z, 17 * z);
  ctx.fill();
  glow(ctx, gateX, wallBase - 10 * z, 60 * z, '#ffad60', 0.24);
  for (const dir of [-1, 1]) {
    glow(ctx, gateX + dir * 34 * z, wallBase - 24 * z, 26 * z, '#ff9d52', 0.45);
    ctx.fillStyle = rgba('#ffd08a', 0.92);
    ctx.beginPath();
    ctx.arc(gateX + dir * 34 * z, wallBase - 24 * z, 3 * z, 0, TAU);
    ctx.fill();
  }
}

function drawLantern(ctx, x, y, size, t, i, z) {
  ctx.save();
  ctx.translate(x, y);
  const sway = Math.sin(t * 1.05 + i * 1.35) * 0.06;
  ctx.rotate(sway);

  // 挂绳
  ctx.strokeStyle = rgba('#e0b077', 0.42);
  ctx.lineWidth = 1.2 * z;
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.72);
  ctx.lineTo(0, 0);
  ctx.stroke();

  // 光晕
  glow(ctx, 0, size * 0.62, size * 5.2, '#ff8b4d', 0.55);

  // 灯身
  const bodyY = size * 0.68;
  ctx.beginPath();
  ctx.ellipse(0, bodyY, size * 0.62, size * 0.72, 0, 0, TAU);
  ctx.fillStyle = linearGradient(ctx, -size * 0.6, 0, size * 0.6, 0, [
    [0, '#b5342a'],
    [0.35, '#f26843'],
    [0.58, '#ffb45e'],
    [0.78, '#e95136'],
    [1, '#9e2b26'],
  ]);
  ctx.fill();
  // 灯骨
  ctx.strokeStyle = rgba('#7f1f20', 0.55);
  ctx.lineWidth = 1.1 * z;
  for (const k of [-0.32, 0, 0.32]) {
    ctx.beginPath();
    ctx.ellipse(0, bodyY, Math.abs(k) * size * 0.8 + 0.5, size * 0.7, 0, 0, TAU);
    ctx.stroke();
  }
  // 上下金盖
  ctx.fillStyle = '#e7b365';
  for (const yy of [bodyY - size * 0.68, bodyY + size * 0.68]) {
    ctx.beginPath();
    ctx.roundRect(-size * 0.24, yy - size * 0.09, size * 0.48, size * 0.18, 2 * z);
    ctx.fill();
  }
  // 流苏
  ctx.strokeStyle = rgba('#ffb46b', 0.75);
  ctx.lineWidth = 1.3 * z;
  ctx.lineCap = 'round';
  for (let k = -1; k <= 1; k += 1) {
    ctx.beginPath();
    ctx.moveTo(k * size * 0.13, bodyY + size * 0.74);
    ctx.quadraticCurveTo(k * size * 0.2 + Math.sin(t * 1.8 + i + k) * 2, bodyY + size * 1.05, k * size * 0.15, bodyY + size * 1.28);
    ctx.stroke();
  }
  // 高光
  ctx.fillStyle = rgba('#ffe2af', 0.5);
  ctx.beginPath();
  ctx.ellipse(-size * 0.2, bodyY - size * 0.24, size * 0.12, size * 0.24, -0.35, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawLanternString(ctx, w, h, G, H, t, p, z) {
  const zz = Math.max(z, 0.7);
  const x0 = w * 0.41;
  const x1 = w * 0.99;
  const y0 = h * (w < 820 ? 0.43 : 0.355);
  const sag = h * (w < 820 ? 0.055 : 0.085);
  const cordY = (k) => y0 + Math.sin(k * Math.PI) * sag + k * h * 0.012;

  ctx.save();
  // 绳索
  ctx.strokeStyle = rgba('#d9ad7d', 0.42);
  ctx.lineWidth = 1.3 * zz;
  ctx.beginPath();
  for (let i = 0; i <= 46; i += 1) {
    const k = i / 46;
    const x = x0 + (x1 - x0) * k;
    const y = cordY(k);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  // 小旗
  for (let i = 0; i < 3; i += 1) {
    const k = 0.3 + i * 0.22;
    const x = x0 + (x1 - x0) * k;
    const y = cordY(k);
    ctx.fillStyle = rgba('#f0b45f', 0.72);
    ctx.beginPath();
    ctx.moveTo(x - 3 * zz, y + 2);
    ctx.lineTo(x + 8 * zz, y + 6 * zz + Math.sin(t * 2.4 + i) * 1.4);
    ctx.lineTo(x - 1 * zz, y + 11 * zz);
    ctx.closePath();
    ctx.fill();
  }

  const count = w < 820 ? 7 : 9;
  for (let i = 0; i < count; i += 1) {
    const k = (i + 0.55) / count;
    const x = x0 + (x1 - x0) * k;
    const y = cordY(k) + 13 * zz;
    const size = (16 + (i % 3) * 4 + hash(i + 2) * 4) * zz;
    drawLantern(ctx, x, y, size, t, i, zz);
  }
  // 空中金尘
  for (let i = 0; i < 26; i += 1) {
    const px = mod(hash(i * 2.4 + 6) * w + t * (8 + hash(i) * 10), w + 40) - 20;
    const py = y0 + hash(i * 4.9 + 2) * (G - y0) + Math.sin(t * 0.8 + i) * 12;
    const a = 0.14 + 0.34 * (0.5 + 0.5 * Math.sin(t * (0.9 + hash(i + 3) * 1.1) + i));
    glow(ctx, px, py, 16 * p, '#ffbf7a', a * 0.5);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#ffe0a8';
    ctx.beginPath();
    ctx.arc(px, py, (1.1 + hash(i + 5) * 1.7) * p, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawBranch(ctx, w, h, G, H, t, p, z) {
  ctx.save();
  // 树影
  ctx.strokeStyle = '#1a1424';
  ctx.lineCap = 'round';
  const baseX = w * 1.035;
  const baseY = G + (h - G) * 0.42;

  const branch = (points, width) => {
    ctx.strokeStyle = '#1a1424';
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length - 1; i += 2) {
      ctx.quadraticCurveTo(points[i][0], points[i][1], points[i + 1][0], points[i + 1][1]);
    }
    ctx.stroke();
  };

  branch([[baseX, baseY], [w * 0.95, baseY - 70 * z], [w * 0.86, H * 0.75], [w * 0.8, H * 0.64], [w * 0.72, H * 0.56]], 9 * z);
  branch([[w * 0.91, H * 0.7], [w * 0.85, H * 0.63], [w * 0.77, H * 0.63]], 4.5 * z);
  branch([[w * 0.89, H * 0.68], [w * 0.92, H * 0.57], [w * 0.86, H * 0.48]], 4 * z);
  branch([[w * 0.86, H * 0.7], [w * 0.84, H * 0.81], [w * 0.78, H * 0.82]], 3.4 * z);
  branch([[w * 0.82, H * 0.62], [w * 0.8, H * 0.54], [w * 0.74, H * 0.5]], 2.6 * z);

  // 花簇
  const blossoms = [
    [0.825, 0.56, 1.1], [0.795, 0.64, 1.25], [0.875, 0.52, 1.0], [0.9, 0.59, 0.85],
    [0.77, 0.58, 1.05], [0.845, 0.68, 1.2], [0.79, 0.78, 0.95], [0.9, 0.72, 0.9],
    [0.75, 0.52, 0.8], [0.82, 0.47, 0.75], [0.93, 0.64, 0.7], [0.75, 0.81, 0.8],
  ];
  for (let i = 0; i < blossoms.length; i += 1) {
    const [fx, fy, sc] = blossoms[i];
    const bx = w * fx + Math.sin(t * 0.7 + i) * 2 * p;
    const by = H * fy;
    const r = 13 * sc * z;
    glow(ctx, bx, by, r * 4.2, '#ffb2a4', 0.16);
    for (let k = 0; k < 5; k += 1) {
      const ang = (k / 5) * TAU + i * 0.6;
      ctx.fillStyle = k % 2 === 0 ? rgba('#ffd5cd', 0.92) : rgba('#f5aca8', 0.9);
      ctx.beginPath();
      ctx.ellipse(bx + Math.cos(ang) * r * 0.52, by + Math.sin(ang) * r * 0.46, r * 0.46, r * 0.31, ang, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = rgba('#ffe4a6', 0.95);
    ctx.beginPath();
    ctx.arc(bx, by, r * 0.2, 0, TAU);
    ctx.fill();
  }

  // 飘落花瓣
  for (let i = 0; i < 30; i += 1) {
    const speed = 12 + hash(i + 1) * 22;
    const px = mod(hash(i * 2.9 + 3) * w * 1.05 + Math.sin(t * 0.6 + i * 1.2) * 30 + t * 9, w + 30) - 15;
    const py = mod(hash(i * 4.1 + 7) * h + t * speed, h + 40) - 20;
    const rot = t * (0.5 + hash(i + 9) * 0.9) + i * 1.7;
    const s = (3.2 + hash(i + 12) * 3.4) * p;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.globalAlpha = 0.5 + hash(i + 15) * 0.4;
    ctx.fillStyle = i % 3 === 0 ? '#ffe0d4' : i % 3 === 1 ? '#f6b2ad' : '#ffc9bd';
    ctx.beginPath();
    ctx.moveTo(-s, 0);
    ctx.quadraticCurveTo(0, -s * 0.9, s, 0);
    ctx.quadraticCurveTo(0, s * 0.9, -s, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawStreet(ctx, w, h, H, G, B, t, p) {
  ctx.save();
  // 青石路面
  ctx.fillStyle = linearGradient(ctx, 0, G - 10, 0, h, [
    [0, '#2b2647'],
    [0.3, '#1b1a34'],
    [0.68, '#111127'],
    [1, '#080a17'],
  ]);
  ctx.fillRect(0, G - 10, w, h - G + 12);

  const vpX = w * 0.61;
  const vpY = H + 28;
  // 纵向石缝
  ctx.strokeStyle = rgba('#f1c28d', 0.09);
  ctx.lineWidth = 1.1 * p;
  for (let i = -9; i <= 9; i += 1) {
    const bx = vpX + i * w * 0.075;
    ctx.beginPath();
    ctx.moveTo(vpX + i * 10 * p, vpY);
    ctx.lineTo(bx, h + 10);
    ctx.stroke();
  }
  // 横向石缝（近疏远密）
  for (let i = 0; i < 7; i += 1) {
    const k = Math.pow(i / 6, 1.65);
    const y = G + k * (h - G);
    ctx.strokeStyle = rgba('#f1c28d', 0.07 + i * 0.012);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  // 地面反光
  for (let i = 0; i < 9; i += 1) {
    const rx = w * (0.45 + i * 0.066);
    const baseY = G + (B - G) * 0.2 + (i % 3) * 16 * p;
    const a = 0.08 + 0.035 * Math.sin(t * 1.3 + i * 1.8);
    softEllipse(ctx, rx, baseY + 34 * p, 32 * p, 92 * p, '#ff9d5e', a);
    ctx.strokeStyle = rgba('#ffc282', 0.12);
    ctx.lineWidth = 1.2 * p;
    ctx.beginPath();
    ctx.ellipse(rx + Math.sin(i) * 12, baseY + 30 * p, (22 + (i % 3) * 10) * p, (6 + (i % 2) * 3) * p, 0, 0, TAU);
    ctx.stroke();
  }
  // 水洼
  for (const [fx, fy, rx] of [[0.36, 0.77, 42], [0.71, 0.82, 58], [0.88, 0.75, 30], [0.52, 0.9, 65]]) {
    softEllipse(ctx, w * fx, h * fy + (B - h * 0.77) * 0, rx * p, rx * p * 0.22, '#080b1b', 0.42);
    ctx.strokeStyle = rgba('#e8b987', 0.16);
    ctx.lineWidth = 1.2 * p;
    ctx.beginPath();
    ctx.ellipse(w * fx, h * fy, rx * p, rx * p * 0.22, 0, 0, TAU);
    ctx.stroke();
    glow(ctx, w * fx - rx * p * 0.14, h * fy, rx * p * 0.9, '#ff9a56', 0.12);
  }
  // 近景落花
  for (let i = 0; i < 28; i += 1) {
    const px = hash(i * 2.2 + 71) * w;
    const py = G + hash(i * 3.6 + 73) * (h - G);
    ctx.fillStyle = rgba(i % 2 === 0 ? '#f6b1ad' : '#ffd4c7', 0.28 + hash(i + 77) * 0.35);
    ctx.beginPath();
    ctx.ellipse(px, py, (2.4 + hash(i + 75) * 3.2) * p, (1.2 + hash(i + 78) * 1.6) * p, hash(i + 80) * 2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function paintTang(ctx, w, h, t, local, L) {
  const H = L.horizon;
  const G = L.ground;
  const B = L.baseline;
  const p = clamp(w / 1440, 0.62, 1.2);
  const z = clamp(w / 1440, 0.62, 1.14);

  fillSky(ctx, w, h, [
    [0, '#080d27'],
    [0.24, '#131a40'],
    [0.46, '#2d285a'],
    [0.64, '#593560'],
    [0.82, '#a04f5e'],
    [0.93, '#d77d60'],
    [1, '#eeaa76'],
  ], H * 1.12);

  stars(ctx, w, h, { count: w < 600 ? 38 : 76, seed: 7.3, t, maxY: H * 0.68, color: '#f6e7cd', maxAlpha: 0.7 });

  // 满月
  const moonX = w * 0.705;
  const moonY = H * 0.45;
  const moonR = clamp(Math.min(w, h) * 0.074, 24, 74);
  drawSun(ctx, moonX, moonY, moonR, {
    glowColor: '#f7d99c',
    glowAlpha: 0.48,
    glowSize: 4.4,
    top: '#fff8e5',
    bottom: '#ecd39a',
  });
  // 月面阴影
  ctx.save();
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 0.94, 0, TAU);
  ctx.clip();
  softEllipse(ctx, moonX - moonR * 0.28, moonY - moonR * 0.24, moonR * 0.28, moonR * 0.23, '#b79a74', 0.16);
  softEllipse(ctx, moonX + moonR * 0.3, moonY + moonR * 0.18, moonR * 0.34, moonR * 0.26, '#ad8f69', 0.14);
  softEllipse(ctx, moonX + moonR * 0.05, moonY - moonR * 0.42, moonR * 0.18, moonR * 0.14, '#b1956e', 0.12);
  ctx.restore();

  mistBand(ctx, w * 0.3, H * 0.74, w * 0.55, H * 0.055, '#d58a82', 0.14);
  mistBand(ctx, w * 0.8, H * 0.58, w * 0.42, H * 0.04, '#e2a186', 0.12);

  // 远山
  ridge(ctx, w, h, {
    baseY: H + 14,
    amp: H * 0.14,
    seed: 6.7,
    color: '#23214a',
    points: 26,
    shift: -local * w * 0.02,
    rim: '#e4a47d',
    rimAlpha: 0.24,
    rimWidth: 1.5,
  });
  ridge(ctx, w, h, {
    baseY: H + 45,
    amp: H * 0.09,
    seed: 2.2,
    color: '#171831',
    points: 22,
    shift: -local * w * 0.03,
    rim: '#ce8f77',
    rimAlpha: 0.2,
    rimWidth: 1.3,
  });
  mistBand(ctx, w * 0.52, H + 52, w * 1.35, H * 0.085, '#b4757e', 0.22);

  // 长安城与塔
  drawWallAndCity(ctx, w, h, H, G, t, z);

  // 街市暖光
  softEllipse(ctx, w * 0.62, G + 8, w * 0.4, 34 * p, '#ff9259', 0.16);

  // 青石街
  drawStreet(ctx, w, h, H, G, B, t, p);

  // 花枝与落叶（在灯串之后会再被灯串压住，先画枝干）
  drawBranch(ctx, w, h, G, H, t, p, z);

  // 灯串
  drawLanternString(ctx, w, h, G, H, t, p, z);

  // 前景落花
  ctx.save();
  for (let i = 0; i < 16; i += 1) {
    const px = mod(hash(i * 2.1 + 51) * w + Math.sin(t * 0.7 + i) * 24 + t * 7, w + 20) - 10;
    const py = mod(hash(i * 4.7 + 57) * h + t * (16 + hash(i + 3) * 16), h + 20) - 10;
    const s = (4 + hash(i + 9) * 4) * p;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(t * 0.8 + i);
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = i % 2 === 0 ? '#ffd6ca' : '#f5ada8';
    ctx.beginPath();
    ctx.moveTo(-s, 0);
    ctx.quadraticCurveTo(0, -s * 0.8, s, 0);
    ctx.quadraticCurveTo(0, s * 0.8, -s, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // 远处灯火的光晕
  glow(ctx, w * 0.565, H + 70 * z, 140 * z, '#ffad63', 0.1);
}
