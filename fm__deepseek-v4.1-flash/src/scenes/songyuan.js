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
  waveLine,
} from '../artkit.js';

function drawCompass(ctx, cx, cy, R, t, p) {
  ctx.save();
  ctx.translate(cx, cy);

  // 淡色底
  softEllipse(ctx, 0, 0, R * 1.55, R * 1.55, '#f9f4e7', 0.34);
  ctx.strokeStyle = rgba('#2f625d', 0.46);
  ctx.lineWidth = 1.8 * p;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba('#2f625d', 0.3);
  ctx.lineWidth = 1.1 * p;
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.9, 0, TAU);
  ctx.stroke();

  // 缓慢转动的刻度盘
  ctx.save();
  ctx.rotate(t * 0.035);
  for (let i = 0; i < 48; i += 1) {
    const ang = (i / 48) * TAU;
    const major = i % 4 === 0;
    const r0 = R * (major ? 0.78 : 0.84);
    const r1 = R * 0.9;
    ctx.strokeStyle = rgba(i % 12 === 0 ? '#b17a40' : '#2f625d', i % 12 === 0 ? 0.66 : 0.38);
    ctx.lineWidth = (major ? 1.7 : 1) * p;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
    ctx.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
    ctx.stroke();
  }
  // 十八个小菱点
  for (let i = 0; i < 18; i += 1) {
    const ang = (i / 18) * TAU + t * 0.02;
    const rr = R * 0.73;
    ctx.save();
    ctx.translate(Math.cos(ang) * rr, Math.sin(ang) * rr);
    ctx.rotate(ang);
    ctx.fillStyle = rgba('#3d716a', 0.26);
    ctx.fillRect(-2.4 * p, -2.4 * p, 4.8 * p, 4.8 * p);
    ctx.restore();
  }
  ctx.restore();

  // 内环
  ctx.strokeStyle = rgba('#2f625d', 0.34);
  ctx.lineWidth = 1.2 * p;
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.66, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.42, 0, TAU);
  ctx.stroke();

  // 四方刻字
  ctx.font = `600 ${Math.round(R * 0.25)}px "Noto Serif CJK SC", "Songti SC", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = rgba('#24544f', 0.64);
  const dirs = [
    ['北', 0, -1],
    ['东', 1, 0],
    ['南', 0, 1],
    ['西', -1, 0],
  ];
  for (const [ch, dx, dy] of dirs) {
    ctx.fillText(ch, dx * R * 0.53, dy * R * 0.53 + 0.5);
  }

  // 磁针
  const ang = -Math.PI / 4 + Math.sin(t * 0.55) * 0.07;
  ctx.save();
  ctx.rotate(ang);
  const len = R * 0.52;
  ctx.beginPath();
  ctx.moveTo(0, -len);
  ctx.lineTo(R * 0.085, 0);
  ctx.lineTo(0, R * 0.08);
  ctx.closePath();
  ctx.fillStyle = rgba('#bd5b42', 0.78);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, len);
  ctx.lineTo(R * 0.085, 0);
  ctx.lineTo(0, -R * 0.08);
  ctx.closePath();
  ctx.fillStyle = rgba('#274f4d', 0.7);
  ctx.fill();
  ctx.strokeStyle = rgba('#1f3b39', 0.34);
  ctx.lineWidth = 1 * p;
  ctx.beginPath();
  ctx.moveTo(0, -len);
  ctx.lineTo(0, len);
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.075, 0, TAU);
  ctx.fillStyle = '#d7b06d';
  ctx.fill();
  ctx.strokeStyle = rgba('#2f5f59', 0.6);
  ctx.lineWidth = 1.4 * p;
  ctx.stroke();
  ctx.restore();
}

function drawHouse(ctx, x, baseY, wdt, hgt, z, t, seed) {
  const half = wdt / 2;
  const wallTop = baseY - hgt;
  const ridgeH = 10 * z + hgt * 0.12;

  ctx.save();
  // 山墙（马头墙意）
  ctx.fillStyle = '#cfd9cd';
  for (const dir of [-1, 1]) {
    const gx = x + dir * (half + 2 * z);
    ctx.fillRect(gx - 3.2 * z, wallTop - 4 * z, 6.4 * z, hgt + 4 * z);
    ctx.fillStyle = '#233e3c';
    ctx.fillRect(gx - 5 * z, wallTop - 8 * z, 10 * z, 4.4 * z);
    ctx.fillStyle = '#cfd9cd';
  }

  // 白粉墙
  ctx.fillStyle = linearGradient(ctx, 0, wallTop, 0, baseY, [
    [0, '#eeeade'],
    [0.5, '#e4e4d6'],
    [1, '#b8c8ba'],
  ]);
  ctx.fillRect(x - half, wallTop, wdt, hgt);
  // 墙面雨渍
  ctx.fillStyle = linearGradient(ctx, 0, wallTop, 0, wallTop + hgt * 0.4, [
    [0, rgba('#34524c', 0.3)],
    [1, rgba('#34524c', 0)],
  ]);
  ctx.fillRect(x - half, wallTop, wdt, hgt * 0.4);
  ctx.strokeStyle = rgba('#4e6d63', 0.28);
  ctx.lineWidth = 1 * z;
  ctx.strokeRect(x - half, wallTop, wdt, hgt);

  // 黛瓦屋顶
  ctx.beginPath();
  ctx.moveTo(x - half - 7 * z, wallTop + 5 * z);
  ctx.quadraticCurveTo(x - half * 0.52, wallTop - ridgeH * 0.55, x - half * 0.32, wallTop - ridgeH);
  ctx.lineTo(x + half * 0.32, wallTop - ridgeH);
  ctx.quadraticCurveTo(x + half * 0.52, wallTop - ridgeH * 0.55, x + half + 7 * z, wallTop + 5 * z);
  ctx.quadraticCurveTo(x + half * 0.5, wallTop + 1.5 * z, x, wallTop + 2 * z);
  ctx.quadraticCurveTo(x - half * 0.5, wallTop + 1.5 * z, x - half - 7 * z, wallTop + 5 * z);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, 0, wallTop - ridgeH, 0, wallTop + 4 * z, [
    [0, '#3f615a'],
    [0.55, '#223c3b'],
    [1, '#142927'],
  ]);
  ctx.fill();
  ctx.strokeStyle = rgba('#e5c78a', 0.24);
  ctx.lineWidth = 1 * z;
  ctx.beginPath();
  ctx.moveTo(x - half - 7 * z, wallTop + 5 * z);
  ctx.quadraticCurveTo(x - half * 0.52, wallTop - ridgeH * 0.55, x - half * 0.32, wallTop - ridgeH);
  ctx.lineTo(x + half * 0.32, wallTop - ridgeH);
  ctx.quadraticCurveTo(x + half * 0.52, wallTop - ridgeH * 0.55, x + half + 7 * z, wallTop + 5 * z);
  ctx.stroke();
  // 瓦垄
  ctx.strokeStyle = rgba('#9fc0ae', 0.18);
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + i * half * 0.28, wallTop - ridgeH + 2 * z);
    ctx.lineTo(x + i * half * 0.4, wallTop + 2 * z);
    ctx.stroke();
  }

  // 窗与门
  const winCount = wdt > 40 * z ? 2 : 1;
  for (let i = 0; i < winCount; i += 1) {
    const wx = winCount === 1 ? x : x + (i === 0 ? -half * 0.42 : half * 0.42);
    const wy = wallTop + hgt * 0.34;
    const ww = 9 * z;
    const wh = 11 * z;
    const lit = hash(seed + i * 2.7 + t * 0.06) > 0.38;
    glow(ctx, wx, wy + wh / 2, 18 * z, '#ffc36e', lit ? 0.3 : 0.08);
    ctx.fillStyle = lit ? rgba('#ffca7c', 0.86) : rgba('#513f36', 0.8);
    ctx.fillRect(wx - ww / 2, wy, ww, wh);
    ctx.strokeStyle = rgba('#3b2b27', 0.9);
    ctx.lineWidth = 1.6 * z;
    ctx.strokeRect(wx - ww / 2, wy, ww, wh);
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(wx, wy + wh);
    ctx.moveTo(wx - ww / 2, wy + wh * 0.5);
    ctx.lineTo(wx + ww / 2, wy + wh * 0.5);
    ctx.stroke();
  }
  if (hash(seed + 5.1) > 0.4) {
    ctx.fillStyle = rgba('#3e2d29', 0.85);
    ctx.fillRect(x - 5 * z, baseY - 17 * z, 10 * z, 17 * z);
    ctx.fillStyle = rgba('#f0b45c', 0.62);
    ctx.beginPath();
    ctx.arc(x + 2.4 * z, baseY - 8 * z, 1.1 * z, 0, TAU);
    ctx.fill();
  }
  // 墙脚青苔
  ctx.fillStyle = linearGradient(ctx, 0, baseY - 8 * z, 0, baseY, [[0, rgba('#3f6e5e', 0)], [1, rgba('#3f6e5e', 0.56)]]);
  ctx.fillRect(x - half, baseY - 8 * z, wdt, 8 * z);
  ctx.restore();
}

function drawBridge(ctx, w, H, G, t, z, p) {
  const cx = w * 0.475;
  const hs = clamp(w * 0.072, 42, 114);
  const gap = G - H;
  const waterTop = H + gap * 0.16;
  const yTop = waterTop - gap * 0.78;
  const yFoot = G - gap * 0.07;
  const yBase = G + 8;
  const outerY = (u) => yTop + (yFoot - yTop) * Math.pow(Math.min(1, Math.abs(u) / 1.06), 2.05);

  ctx.save();
  // 桥体：外轮廓减去拱洞（evenodd）
  ctx.beginPath();
  ctx.moveTo(cx - hs * 1.13, yBase);
  for (let i = 0; i <= 28; i += 1) {
    const u = -1.06 + (2.12 * i) / 28;
    ctx.lineTo(cx + u * hs, outerY(u));
  }
  ctx.lineTo(cx + hs * 1.13, yBase);
  ctx.closePath();
  // 拱洞
  const archHalf = 0.66;
  const archTop = yTop + (yBase - yTop) * 0.45;
  ctx.moveTo(cx - archHalf * hs, yBase);
  for (let i = 0; i <= 24; i += 1) {
    const u = -archHalf + (2 * archHalf * i) / 24;
    const y = archTop + (yBase - archTop) * Math.pow(Math.abs(u) / archHalf, 2);
    ctx.lineTo(cx + u * hs, y);
  }
  ctx.lineTo(cx + archHalf * hs, yBase);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, 0, yTop, 0, yBase, [
    [0, '#c8c9b4'],
    [0.35, '#acb6a4'],
    [0.7, '#7e9587'],
    [1, '#58796e'],
  ]);
  ctx.fill('evenodd');
  ctx.strokeStyle = rgba('#385a52', 0.55);
  ctx.lineWidth = 1.8 * z;
  ctx.stroke();

  // 拱券石线
  ctx.strokeStyle = rgba('#44685d', 0.42);
  ctx.lineWidth = 1.25 * z;
  for (const off of [0.08, 0.16]) {
    ctx.beginPath();
    for (let i = 0; i <= 24; i += 1) {
      const u = (-archHalf + (2 * archHalf * i) / 24) * (1 + off * 0.6);
      const y = archTop + (yBase - archTop) * Math.pow(Math.abs(u) / (archHalf * (1 + off * 0.6)), 2) - off * (yBase - archTop) * 0.26;
      if (i === 0) ctx.moveTo(cx + u * hs, y);
      else ctx.lineTo(cx + u * hs, y);
    }
    ctx.stroke();
  }
  // 桥面石纹
  for (let i = -4; i <= 4; i += 1) {
    const u = i * 0.22;
    const yy = outerY(u);
    ctx.strokeStyle = rgba('#3e6158', 0.26);
    ctx.lineWidth = 1 * z;
    ctx.beginPath();
    ctx.moveTo(cx + u * hs, yy + 5 * z);
    ctx.lineTo(cx + u * hs + 2 * z, yy + 20 * z);
    ctx.stroke();
  }
  // 桥面亮边
  ctx.strokeStyle = rgba('#f6f0dc', 0.6);
  ctx.lineWidth = 2.4 * z;
  ctx.beginPath();
  for (let i = 0; i <= 28; i += 1) {
    const u = -1.06 + (2.12 * i) / 28;
    const yy = outerY(u) + 1.5 * z;
    if (i === 0) ctx.moveTo(cx + u * hs, yy);
    else ctx.lineTo(cx + u * hs, yy);
  }
  ctx.stroke();

  // 栏杆
  ctx.strokeStyle = rgba('#3e6259', 0.62);
  ctx.lineWidth = 2 * z;
  ctx.beginPath();
  for (let i = 0; i <= 28; i += 1) {
    const u = -0.95 + (1.9 * i) / 28;
    const yy = outerY(u) - 10 * z;
    if (i === 0) ctx.moveTo(cx + u * hs, yy);
    else ctx.lineTo(cx + u * hs, yy);
  }
  ctx.stroke();
  for (let i = 0; i <= 10; i += 1) {
    const u = -0.9 + (1.8 * i) / 10;
    const yy = outerY(u);
    ctx.strokeStyle = rgba('#36584f', 0.58);
    ctx.lineWidth = 2.2 * z;
    ctx.beginPath();
    ctx.moveTo(cx + u * hs, yy - 10 * z);
    ctx.lineTo(cx + u * hs, yy + 1 * z);
    ctx.stroke();
    ctx.fillStyle = '#829889';
    ctx.beginPath();
    ctx.arc(cx + u * hs, yy - 12 * z, 2.2 * z, 0, TAU);
    ctx.fill();
  }

  // 桥上撑伞人
  const ux = 0.26;
  const px = cx + ux * hs;
  const py = outerY(ux) - 2 * z;
  ctx.fillStyle = '#2d4642';
  ctx.beginPath();
  ctx.moveTo(px - 3.4 * z, py);
  ctx.lineTo(px - 2.4 * z, py - 15 * z);
  ctx.lineTo(px + 2.4 * z, py - 15 * z);
  ctx.lineTo(px + 4 * z, py);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(px, py - 17.5 * z, 2.7 * z, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#3f342d';
  ctx.lineWidth = 1.2 * z;
  ctx.beginPath();
  ctx.moveTo(px, py - 10 * z);
  ctx.lineTo(px + 2 * z, py - 31 * z);
  ctx.stroke();
  ctx.fillStyle = rgba('#d17a64', 0.92);
  ctx.beginPath();
  ctx.moveTo(px - 15 * z, py - 28 * z);
  ctx.quadraticCurveTo(px + 2 * z, py - 42 * z, px + 19 * z, py - 28 * z);
  ctx.quadraticCurveTo(px + 2 * z, py - 32 * z, px - 15 * z, py - 28 * z);
  ctx.fill();
  ctx.strokeStyle = rgba('#7d3e37', 0.45);
  ctx.lineWidth = 1 * z;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(px + 2 * z, py - 33 * z);
    ctx.lineTo(px + 2 * z + i * 6.5 * z, py - 28.6 * z);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBoat(ctx, x, y, s, t, phase, z) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 1.1 + phase) * 1.4 * z);
  ctx.scale(s, s);
  ctx.rotate(Math.sin(t * 0.9 + phase) * 0.012);

  // 倒影
  ctx.save();
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = '#2e4d48';
  ctx.beginPath();
  ctx.ellipse(0, 15, 42, 5, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  // 船身
  ctx.beginPath();
  ctx.moveTo(-52, 0);
  ctx.quadraticCurveTo(-38, 13, 0, 14);
  ctx.quadraticCurveTo(42, 13, 58, -1);
  ctx.quadraticCurveTo(32, 5, 0, 5);
  ctx.quadraticCurveTo(-32, 5, -52, 0);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, 0, -2, 0, 16, [[0, '#5b4a37'], [0.55, '#2d3f3a'], [1, '#172d2b']]);
  ctx.fill();
  ctx.strokeStyle = rgba('#0e211f', 0.7);
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // 乌篷
  ctx.beginPath();
  ctx.moveTo(-26, 2);
  ctx.quadraticCurveTo(-22, -24, -2, -25);
  ctx.quadraticCurveTo(22, -24, 26, 2);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, 0, -25, 0, 2, [[0, '#35433d'], [0.6, '#1b2b29'], [1, '#0f1e1d']]);
  ctx.fill();
  ctx.strokeStyle = rgba('#b99b6d', 0.3);
  ctx.lineWidth = 1;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 9, 0);
    ctx.quadraticCurveTo(i * 10 - 1, -16, i * 4, -24 + Math.abs(i) * 2);
    ctx.stroke();
  }

  // 船桨
  ctx.strokeStyle = '#4b3a2b';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(38, -8);
  ctx.lineTo(68, 13);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(72, 16, 7, 2.4, 0.55, 0, TAU);
  ctx.fillStyle = '#503d2d';
  ctx.fill();

  // 船头灯
  glow(ctx, 43, -8, 24, '#ffbb6a', 0.5);
  ctx.fillStyle = rgba('#ffd38c', 0.94);
  ctx.beginPath();
  ctx.arc(43, -8, 2.3, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawRain(ctx, w, h, t, p, z) {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 68; i += 1) {
    const len = (13 + hash(i * 2.7 + 3) * 20) * z;
    const speed = 180 + hash(i + 5) * 150;
    const px = mod(hash(i * 3.1 + 1) * w + t * 18, w + 80) - 30;
    const py = mod(hash(i * 5.3 + 7) * h + t * speed, h + len + 30) - len;
    const a = 0.09 + hash(i + 9) * 0.15;
    ctx.strokeStyle = rgba(i % 3 === 0 ? '#f7f4e8' : '#dcebe3', a);
    ctx.lineWidth = (0.9 + hash(i + 12) * 0.7) * p;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - len * 0.24, py + len);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWillow(ctx, w, h, G, H, t, z, p) {
  const baseX = w * 0.93;
  const baseY = G + (h - G) * 0.35;
  const topX = w * 0.905;
  const topY = H * (w < 820 ? 0.8 : 0.54);
  ctx.save();
  // 树冠的柔和叶团
  softEllipse(ctx, topX - 6 * z, topY + 14 * z, 118 * z, 38 * z, '#6f987b', 0.26);
  softEllipse(ctx, topX - 42 * z, topY + 24 * z, 70 * z, 28 * z, '#9ab78c', 0.2);

  // 树干
  ctx.strokeStyle = '#345246';
  ctx.lineCap = 'round';
  ctx.lineWidth = 8.4 * z;
  ctx.beginPath();
  ctx.moveTo(baseX, baseY);
  ctx.bezierCurveTo(baseX - 12 * z, baseY - 70 * z, topX + 12 * z, topY + 80 * z, topX, topY);
  ctx.stroke();
  ctx.strokeStyle = rgba('#b9c39a', 0.36);
  ctx.lineWidth = 2.4 * z;
  ctx.beginPath();
  ctx.moveTo(baseX - 2.4 * z, baseY - 20 * z);
  ctx.bezierCurveTo(baseX - 12 * z, baseY - 70 * z, topX + 8 * z, topY + 80 * z, topX - 2.4 * z, topY + 8 * z);
  ctx.stroke();

  // 主枝
  const branches = [
    [[topX, topY], [topX - 36 * z, topY - 26 * z], [topX - 86 * z, topY + 2 * z]],
    [[topX, topY + 8 * z], [topX + 42 * z, topY - 20 * z], [topX + 82 * z, topY + 8 * z]],
    [[topX - 10 * z, topY + 20 * z], [topX - 64 * z, topY + 10 * z], [topX - 110 * z, topY + 30 * z]],
    [[topX + 4 * z, topY + 24 * z], [topX + 46 * z, topY + 22 * z], [topX + 88 * z, topY + 40 * z]],
    [[topX, topY - 6 * z], [topX + 10 * z, topY - 38 * z], [topX + 24 * z, topY - 46 * z]],
  ];
  ctx.strokeStyle = '#3a594c';
  ctx.lineWidth = 3.8 * z;
  for (const b of branches) {
    ctx.beginPath();
    ctx.moveTo(b[0][0], b[0][1]);
    ctx.quadraticCurveTo(b[1][0], b[1][1], b[2][0], b[2][1]);
    ctx.stroke();
  }

  // 垂枝
  for (let i = 0; i < 26; i += 1) {
    const seed = i * 3.7 + 2;
    const rootX = topX - 122 * z + (i / 25) * 244 * z + Math.sin(t * 0.5 + i) * 4 * z;
    const rootY = topY - 18 * z + hash(seed) * 46 * z;
    const length = (96 + hash(seed + 2) * 152) * z;
    const sway = Math.sin(t * 0.85 + i * 0.6) * (9 + hash(i) * 8) * z;
    const endX = rootX + sway + (hash(seed + 4) - 0.5) * 20 * z;
    const endY = Math.min(baseY - 6 * z, rootY + length);
    ctx.strokeStyle = rgba(i % 3 === 0 ? '#9dba8d' : i % 3 === 1 ? '#5f8a6d' : '#7b9e77', 0.56);
    ctx.lineWidth = (1.2 + hash(seed + 5) * 1.1) * z;
    ctx.beginPath();
    ctx.moveTo(rootX, rootY);
    ctx.bezierCurveTo(rootX + 8 * z, rootY + length * 0.3, endX - 5 * z, rootY + length * 0.7, endX, endY);
    ctx.stroke();

    // 柳叶
    const leaves = 8;
    for (let k = 0; k < leaves; k += 1) {
      const q = (k + 0.6) / leaves;
      const lx = rootX + (endX - rootX) * q + Math.sin(q * 3.1) * 6 * z;
      const ly = rootY + (endY - rootY) * q;
      const dir = k % 2 === 0 ? 1 : -1;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(dir * 0.75 + Math.sin(t * 0.7 + i + k) * 0.16);
      ctx.fillStyle = rgba(k % 3 === 0 ? '#bfd3a0' : k % 3 === 1 ? '#7fa27d' : '#96b58d', 0.62 + hash(seed + k) * 0.22);
      ctx.beginPath();
      ctx.ellipse(0, 0, (4.8 + hash(seed + k + 8) * 3.8) * z, 1.8 * z, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawTypeBlock(ctx, x, y, size, ch, angle, z) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  softEllipse(ctx, 3 * z, 4 * z, size * 0.74, size * 0.2, '#0c1a18', 0.28);
  roundRectPath(ctx, -size / 2, -size, size, size, 3 * z);
  ctx.fillStyle = linearGradient(ctx, -size / 2, 0, size / 2, 0, [[0, '#a4794a'], [0.5, '#82603b'], [1, '#5d422b']]);
  ctx.fill();
  ctx.strokeStyle = rgba('#2c1d13', 0.8);
  ctx.lineWidth = 1.4 * z;
  ctx.stroke();
  ctx.strokeStyle = rgba('#f1d3a1', 0.28);
  ctx.lineWidth = 1 * z;
  ctx.strokeRect(-size * 0.37, -size * 0.87, size * 0.74, size * 0.74);
  ctx.fillStyle = rgba('#f7e3bd', 0.92);
  ctx.font = `700 ${Math.round(size * 0.54)}px "Noto Serif CJK SC", "Songti SC", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ch, 0, -size * 0.49);
  ctx.restore();
}

export function paintSongYuan(ctx, w, h, t, local, L) {
  const H = L.horizon;
  const G = L.ground;
  const B = L.baseline;
  const p = clamp(w / 1440, 0.62, 1.2);
  const z = clamp(w / 1440, 0.62, 1.14);
  const gap = G - H;

  fillSky(ctx, w, h, [
    [0, '#aecbc6'],
    [0.24, '#c5d9d0'],
    [0.48, '#dfe6d8'],
    [0.7, '#eee9d6'],
    [0.88, '#f6ead0'],
    [1, '#f7e2c0'],
  ], H * 1.12);

  // 淡日
  const sunX = w * 0.24;
  const sunY = h * 0.2;
  const sunR = clamp(Math.min(w, h) * 0.062, 20, 60);
  drawSun(ctx, sunX, sunY, sunR, {
    glowColor: '#fff4d5',
    glowAlpha: 0.46,
    glowSize: 5,
    top: '#fffaf0',
    bottom: '#f3e2b9',
  });

  // 飞鸟
  ctx.save();
  ctx.strokeStyle = rgba('#315c57', 0.52);
  ctx.lineWidth = 1.3 * p;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i += 1) {
    const bx = w * (0.42 + i * 0.055) + Math.sin(t * 0.5 + i) * 6;
    const by = h * (0.25 + (i % 2) * 0.035) + Math.cos(t * 0.7 + i) * 4;
    const s = (4.4 + i * 0.8) * p;
    const flap = 0.2 + Math.sin(t * 4.6 + i * 1.6) * 0.3;
    ctx.beginPath();
    ctx.moveTo(bx - s, by + s * flap);
    ctx.quadraticCurveTo(bx - s * 0.4, by - s * 0.3, bx, by);
    ctx.quadraticCurveTo(bx + s * 0.4, by - s * 0.3, bx + s, by + s * flap);
    ctx.stroke();
  }
  ctx.restore();

  // 青绿山水：三层矿物色
  ridge(ctx, w, h, {
    baseY: H - 6,
    amp: H * 0.24,
    seed: 3.6,
    color: '#9bbab2',
    points: 18,
    shift: -local * w * 0.022,
    rim: '#f4dfa8',
    rimAlpha: 0.46,
    rimWidth: 1.8,
    power: 1.15,
    bottomY: G + 80,
  });
  ridge(ctx, w, h, {
    baseY: H + 12,
    amp: H * 0.17,
    seed: 7.9,
    color: '#65958d',
    points: 20,
    shift: -local * w * 0.03,
    rim: '#efd59a',
    rimAlpha: 0.42,
    rimWidth: 1.7,
    power: 1.2,
    bottomY: G + 70,
  });
  // 山体明暗带
  ctx.save();
  ctx.globalAlpha = 0.24;
  ctx.fillStyle = linearGradient(ctx, 0, H * 0.2, 0, H * 0.9, [[0, rgba('#f2e6bf', 0)], [0.45, rgba('#f2e6bf', 0.5)], [1, rgba('#2f6a65', 0.45)]]);
  ctx.fillRect(0, H * 0.2, w, H * 0.8);
  ctx.restore();

  ridge(ctx, w, h, {
    baseY: H + 34,
    amp: H * 0.09,
    seed: 9.2,
    color: '#3a716b',
    points: 22,
    shift: -local * w * 0.04,
    rim: '#e9cf94',
    rimAlpha: 0.32,
    rimWidth: 1.4,
    bottomY: G + 50,
  });

  mistBand(ctx, w * 0.3, H * 0.5, w * 0.65, H * 0.08, '#f6f2e4', 0.42);
  mistBand(ctx, w * 0.78, H * 0.64, w * 0.58, H * 0.07, '#f4efdf', 0.42);
  mistBand(ctx, w * 0.55, H * 0.78, w * 1.2, H * 0.085, '#eef0e1', 0.4);

  // 罗盘悬在山水之上
  drawCompass(ctx, w * 0.83, L.mobile ? h * 0.2 : h * 0.25, clamp(Math.min(w, h) * 0.082, 30, 78), t, p);

  // 远岸绿带
  const waterTop = H + gap * 0.16;
  const landTop = waterTop - gap * 0.6;
  ctx.fillStyle = linearGradient(ctx, 0, landTop, 0, waterTop + 8, [
    [0, '#7da58e'],
    [0.55, '#5d8b77'],
    [1, '#3d6c60'],
  ]);
  ctx.fillRect(0, landTop, w, waterTop - landTop + 8);

  // 岸边树丛
  for (let i = 0; i < 14; i += 1) {
    const tx = hash(i * 2.7 + 4) * w;
    const ty = landTop + 10 * z + hash(i + 7) * gap * 0.2;
    const r = (14 + hash(i + 9) * 20) * z;
    softEllipse(ctx, tx, ty, r * 1.25, r * 0.8, i % 2 === 0 ? '#3f715d' : '#6c9774', 0.54);
    softEllipse(ctx, tx - r * 0.15, ty - r * 0.28, r * 0.7, r * 0.48, '#a8c597', 0.26);
  }

  // 水乡人家
  const houses = [
    [0.068, 0.74, 1.0, 11],
    [0.145, 0.95, 1.06, 12],
    [0.228, 0.8, 0.92, 9],
    [0.305, 1.05, 1.1, 10],
    [0.392, 0.86, 1.0, 11],
    [0.68, 0.9, 1.04, 10],
    [0.762, 1.02, 1.15, 9],
    [0.844, 0.8, 0.96, 11],
    [0.92, 0.9, 1.06, 10],
  ];
  const bankY = waterTop + 2 * z;
  for (const [fx, fw, fh, seed] of houses) {
    drawHouse(ctx, w * fx, bankY, fw * 58 * z, (fh * 4.5 + 27) * z, z, t, seed);
  }

  // 水面
  const waterBottom = G + 2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, waterTop, w, waterBottom - waterTop + 2);
  ctx.clip();
  ctx.fillStyle = linearGradient(ctx, 0, waterTop, 0, waterBottom, [
    [0, '#d9e6da'],
    [0.3, '#b8d4c7'],
    [0.68, '#84b1a7'],
    [1, '#518a84'],
  ]);
  ctx.fillRect(0, waterTop, w, waterBottom - waterTop + 2);

  // 建筑倒影
  for (const [fx, fw, fh] of houses) {
    const rx = w * fx;
    const rw = fw * 46 * z;
    const rh = (fh * 4.4 + 20) * z;
    ctx.fillStyle = linearGradient(ctx, 0, waterTop, 0, waterTop + rh, [
      [0, rgba('#f1eedf', 0.5)],
      [0.45, rgba('#b6cabe', 0.24)],
      [1, rgba('#46756c', 0)],
    ]);
    for (let k = 0; k < 8; k += 1) {
      const q = k / 8;
      const wy = waterTop + 5 * z + q * rh;
      const wob = Math.sin(t * 1.15 + fx * 27 + k * 0.9) * 5 * z;
      ctx.globalAlpha = 0.46 * (1 - q * 0.8);
      ctx.fillRect(rx - rw / 2 + wob, wy, rw, Math.max(1.4, (2.4 - q * 1.2) * z));
    }
    // 暖窗倒影
    glow(ctx, rx, waterTop + 7 * z, rw * 0.8, '#ffc16e', 0.1);
  }
  ctx.globalAlpha = 1;

  // 水波
  for (let i = 0; i < 10; i += 1) {
    const row = (i + 0.6) / 10;
    const yy = waterTop + row * (waterBottom - waterTop);
    waveLine(ctx, -20, w + 20, yy, (1.2 + row * 2.2) * z, (64 + i * 11) * z, t * 0.7 + i * 1.4 + local * 2, '#f8f6e8', 1.1 + row, 0.1 + row * 0.1);
    waveLine(ctx, -20, w + 20, yy + 5 * z, (0.9 + row * 1.8) * z, (80 + i * 9) * z, t * 0.5 + i * 1.9 + 1, '#2e655e', 1.2 + row, 0.07 + row * 0.08);
  }

  // 雨点涟漪
  for (let i = 0; i < 16; i += 1) {
    const life = mod(t * 0.42 + hash(i * 2.7 + 3), 1);
    const rx = hash(i * 4.1 + 2) * w;
    const ry = waterTop + (0.15 + hash(i * 5.2 + 6) * 0.78) * (waterBottom - waterTop);
    const rr = (5 + life * 28) * z;
    ctx.strokeStyle = rgba('#fffdf3', (1 - life) * 0.4);
    ctx.lineWidth = 1.1 * z;
    ctx.beginPath();
    ctx.ellipse(rx, ry, rr, rr * 0.34, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();

  // 拱桥与船
  drawBridge(ctx, w, H, G, t, z, p);
  drawBoat(ctx, w * 0.69, waterTop + (waterBottom - waterTop) * 0.58, 0.82 * z, t, 0.4, z);
  drawBoat(ctx, w * 0.36, waterTop + (waterBottom - waterTop) * 0.36, 0.5 * z, t, 2.2, z);

  // 近岸与石板路
  ctx.fillStyle = linearGradient(ctx, 0, G - 2, 0, h, [
    [0, '#587b6b'],
    [0.28, '#3e6258'],
    [0.62, '#294a46'],
    [1, '#122b2d'],
  ]);
  ctx.fillRect(0, G - 2, w, h - G + 4);
  // 水岸线
  ctx.strokeStyle = rgba('#f4eedb', 0.52);
  ctx.lineWidth = 2 * z;
  ctx.beginPath();
  ctx.moveTo(0, G);
  ctx.lineTo(w, G);
  ctx.stroke();
  ctx.strokeStyle = rgba('#b6c8b5', 0.22);
  ctx.lineWidth = 1.2 * z;
  for (let i = 0; i < 26; i += 1) {
    const x = (i / 25) * w;
    ctx.beginPath();
    ctx.moveTo(x, G + 2 * z);
    ctx.lineTo(x + 2 * z, G + 15 * z);
    ctx.stroke();
  }
  // 石板路高光带
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-10, B + 26);
  ctx.bezierCurveTo(w * 0.3, B + 10, w * 0.68, B + 36, w + 10, B + 14);
  ctx.lineTo(w + 10, B + 64);
  ctx.bezierCurveTo(w * 0.68, B + 82, w * 0.3, B + 58, -10, B + 76);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, 0, B, 0, B + 82, [
    [0, rgba('#e9dfc0', 0.28)],
    [0.55, rgba('#c3c5aa', 0.13)],
    [1, rgba('#7f9782', 0)],
  ]);
  ctx.fill();
  // 石板缝
  ctx.strokeStyle = rgba('#e4e3cb', 0.1);
  ctx.lineWidth = 1.1 * p;
  for (let i = 0; i < 6; i += 1) {
    const y = G + 20 * z + i * (h - G) * 0.14;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(w * 0.5, y - 8 * z, w, y + 2 * z);
    ctx.stroke();
  }
  ctx.restore();

  // 近岸草丛
  ctx.save();
  for (let i = 0; i < 60; i += 1) {
    const px = hash(i * 2.1 + 31) * w;
    const py = G + hash(i * 3.7 + 35) * (h - G) * 0.55;
    const len = (4 + hash(i + 42) * 9) * p;
    ctx.strokeStyle = rgba(i % 3 === 0 ? '#c4c58f' : '#6e997a', 0.32 + hash(i + 45) * 0.26);
    ctx.lineWidth = 1.2 * p;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + 2 * p, py - len * 0.6, px + Math.sin(t * 1.1 + i) * 2.6 * p, py - len);
    ctx.stroke();
  }
  ctx.restore();

  // 活字方块的木托与三枚字模
  const blockBase = B + 34 * z;
  softEllipse(ctx, w * 0.17, blockBase + 3 * z, 88 * z, 17 * z, '#081514', 0.32);
  roundRectPath(ctx, w * 0.17 - 86 * z, blockBase - 11 * z, 172 * z, 17 * z, 5 * z);
  ctx.fillStyle = linearGradient(ctx, 0, blockBase - 11 * z, 0, blockBase + 6 * z, [[0, '#7e6240'], [1, '#3c2d1f']]);
  ctx.fill();
  ctx.strokeStyle = rgba('#1c1410', 0.6);
  ctx.lineWidth = 1.3 * z;
  ctx.stroke();
  drawTypeBlock(ctx, w * 0.17 - 51 * z, blockBase - 12 * z, 32 * z, '活', -0.12, z);
  drawTypeBlock(ctx, w * 0.17 - 11 * z, blockBase - 12 * z, 39 * z, '字', 0.055, z);
  drawTypeBlock(ctx, w * 0.17 + 37 * z, blockBase - 12 * z, 45 * z, '印', -0.035, z);

  // 垂柳
  drawWillow(ctx, w, h, G, H, t, z, p);

  // 低雾
  mistBand(ctx, w * 0.5, G + 16 * z, w * 1.2, 44 * z, '#eef3e2', 0.2);

  // 雨丝
  drawRain(ctx, w, h, t, p, z);
}
