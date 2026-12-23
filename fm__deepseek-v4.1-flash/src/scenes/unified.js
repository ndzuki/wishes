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
  softEllipse,
} from '../artkit.js';

function drawCloudStreaks(ctx, w, H, t, p) {
  ctx.save();
  const clouds = [
    [0.24, 0.42, 0.3, 0.018, 0.22],
    [0.62, 0.33, 0.26, 0.015, 0.2],
    [0.82, 0.5, 0.23, 0.02, 0.16],
    [0.42, 0.57, 0.34, 0.017, 0.14],
  ];
  for (let i = 0; i < clouds.length; i += 1) {
    const [fx, fy, fw, fh, a] = clouds[i];
    const x = mod(fx * w + t * (3 + i * 1.2) + 200, w + w * 0.35) - w * 0.17;
    const y = H * fy + Math.sin(t * 0.25 + i) * 4;
    const ww = w * fw;
    const hh = H * fh + 7 * p;
    ctx.fillStyle = linearGradient(ctx, x - ww, y, x + ww, y, [
      [0, rgba('#ffbf7f', 0)],
      [0.35, rgba('#ffb170', a)],
      [0.68, rgba('#f58b58', a * 0.8)],
      [1, rgba('#f58b58', 0)],
    ]);
    ctx.beginPath();
    ctx.ellipse(x, y, ww * 0.5, hh, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawBirds(ctx, w, H, t, p) {
  ctx.save();
  ctx.strokeStyle = rgba('#2a1718', 0.72);
  ctx.lineWidth = Math.max(1.2, 1.7 * p);
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i += 1) {
    const fx = 0.22 + i * 0.07;
    const fy = 0.26 + (i % 3) * 0.06;
    const x = mod(fx * w + t * (7 + i), w + 120) - 40;
    const y = H * fy + Math.sin(t * 0.7 + i) * 4;
    const s = (5.5 + (i % 2) * 2) * p;
    const wing = 0.3 + Math.sin(t * 4.8 + i * 1.7) * 0.38;
    ctx.beginPath();
    ctx.moveTo(x - s, y + s * wing);
    ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.3, x, y);
    ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.3, x + s, y + s * wing);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWall(ctx, w, h, H, t, p) {
  const z = clamp(w / 1440, 0.62, 1.14);
  const wallBase = H + 20;
  const wallH = 29 * z;
  const topAt = (x) => wallBase - Math.sin((x / w) * 5.45 + 0.55) * 26 * z - Math.sin((x / w) * 11.6 + 1.1) * 6 * z;

  // 墙体
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-10, topAt(-10));
  for (let i = 0; i <= 100; i += 1) {
    const x = -10 + ((w + 20) * i) / 100;
    ctx.lineTo(x, topAt(x));
  }
  ctx.lineTo(w + 10, topAt(w + 10) + wallH + 34 * z);
  for (let i = 100; i >= 0; i -= 1) {
    const x = -10 + ((w + 20) * i) / 100;
    ctx.lineTo(x, topAt(x) + wallH + 20 * z);
  }
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, 0, wallBase - 20 * z, 0, wallBase + wallH + 34 * z, [
    [0, '#63382b'],
    [0.5, '#462925'],
    [1, '#2a1a1b'],
  ]);
  ctx.fill();
  ctx.strokeStyle = rgba('#130d10', 0.65);
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // 垛口
  const step = 13 * z;
  ctx.fillStyle = '#452725';
  for (let x = 0; x < w; x += step) {
    if (Math.round(x / step) % 2 === 0) {
      const y = topAt(x);
      ctx.fillRect(x, y - 6 * z, step * 0.58, 7 * z);
    }
  }
  // 女墙亮边
  ctx.strokeStyle = rgba('#ffc386', 0.66);
  ctx.lineWidth = 1.9 * z;
  ctx.beginPath();
  for (let i = 0; i <= 100; i += 1) {
    const x = -10 + ((w + 20) * i) / 100;
    const y = topAt(x);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = rgba('#9b5e44', 0.4);
  ctx.lineWidth = 1.1 * z;
  ctx.beginPath();
  for (let i = 0; i <= 100; i += 1) {
    const x = -10 + ((w + 20) * i) / 100;
    const y = topAt(x) + wallH * 0.46;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // 敌楼
  const towers = [0.2, 0.425, 0.735, 0.895];
  for (let k = 0; k < towers.length; k += 1) {
    const x = w * towers[k];
    const base = topAt(x) + wallH + 4 * z;
    const tw = 31 * z;
    const th = 56 * z;
    const top = base - th;
    // 楼身
    ctx.fillStyle = linearGradient(ctx, x - tw / 2, 0, x + tw / 2, 0, [
      [0, '#321e1d'],
      [0.42, '#58312b'],
      [0.7, '#442622'],
      [1, '#281719'],
    ]);
    ctx.fillRect(x - tw / 2, top, tw, th);
    ctx.strokeStyle = rgba('#120c0e', 0.8);
    ctx.lineWidth = 1.2 * z;
    ctx.strokeRect(x - tw / 2, top, tw, th);
    // 顶垛
    for (let i = -2; i <= 2; i += 1) {
      ctx.fillRect(x + i * (tw / 5.2) - tw / 12, top - 6 * z, tw / 7, 7 * z);
    }
    // 箭窗与门洞
    ctx.fillStyle = rgba('#140c0d', 0.86);
    ctx.beginPath();
    ctx.roundRect(x - tw * 0.11, top + th * 0.3, tw * 0.22, th * 0.3, 2 * z);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, base - 2 * z, tw * 0.18, Math.PI, TAU);
    ctx.closePath();
    ctx.fill();
    // 暖光
    ctx.fillStyle = rgba('#ffc178', 0.62 + 0.12 * Math.sin(t * 1.8 + k));
    ctx.fillRect(x - tw * 0.07, top + th * 0.36, tw * 0.14, th * 0.15);
    ctx.strokeStyle = rgba('#f3b372', 0.52);
    ctx.lineWidth = 1.4 * z;
    ctx.beginPath();
    ctx.moveTo(x - tw / 2, top);
    ctx.lineTo(x + tw / 2, top);
    ctx.stroke();
  }

  // 一缕烽烟
  const tx = w * 0.4;
  const ty = topAt(tx) - 52 * z;
  ctx.strokeStyle = rgba('#e5b17d', 0.3);
  ctx.lineWidth = 2.2 * z;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tx + 4 * z, ty);
  ctx.bezierCurveTo(tx + 20 * z, ty - 20 * z, tx - 12 * z, ty - 42 * z, tx + 16 * z, ty - 68 * z);
  ctx.stroke();
  glow(ctx, tx + 3 * z, ty + 2 * z, 20 * z, '#ff9c51', 0.44);
  ctx.restore();
}

function drawCamel(ctx, x, y, s, phase, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#2a191d';
  ctx.fillStyle = '#2a191d';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const stride = Math.sin(phase) * 5;

  // 腿
  ctx.lineWidth = 2.6;
  for (const [dx, off] of [[-9, stride], [-4, -stride], [5, stride], [10, -stride]]) {
    ctx.beginPath();
    ctx.moveTo(dx, -11);
    ctx.lineTo(dx + off * 0.35, 0);
    ctx.stroke();
  }
  // 身体与双峰
  ctx.beginPath();
  ctx.ellipse(0, -14, 15, 7.5, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-5, -19, 5.6, Math.PI, TAU);
  ctx.arc(4, -20, 5.8, Math.PI, TAU);
  ctx.fill();
  // 驼包
  ctx.fillStyle = rgba('#b34332', 0.84);
  ctx.beginPath();
  ctx.roundRect(-9, -27, 14, 8, 2.5);
  ctx.fill();
  ctx.fillStyle = '#2a191d';
  // 头颈绘制
  ctx.lineWidth = 4.1;
  ctx.beginPath();
  ctx.moveTo(11, -16);
  ctx.quadraticCurveTo(18, -25, 21, -30);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(23, -30, 5.4, 3.4, 0.15, 0, TAU);
  ctx.fill();
  // 尾
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-15, -15);
  ctx.quadraticCurveTo(-20, -11, -18, -6);
  ctx.stroke();
  ctx.restore();
}

function drawCaravan(ctx, w, G, B, t, p) {
  ctx.save();
  const z = clamp(w / 1440, 0.62, 1.05) * 1.05;
  const baseY = G + (B - G) * 0.42;
  const start = w * 0.72;
  for (let i = 0; i < 3; i += 1) {
    const phase = t * 2.6 + i * 1.7;
    const x = start + i * 47 * z + Math.sin(t * 0.2) * 5;
    softEllipse(ctx, x, baseY + 2, 25 * z, 5 * z, '#160d10', 0.3);
    drawCamel(ctx, x, baseY + Math.sin(phase) * 0.8 * z, z, phase, 0.92 - i * 0.08);
  }
  // 引路人
  for (let i = 0; i < 2; i += 1) {
    const x = start - 38 * z + i * 22 * z;
    const bob = Math.sin(t * 3 + i * 2.1) * 1.2 * z;
    ctx.strokeStyle = '#2a191d';
    ctx.fillStyle = '#2a191d';
    ctx.lineWidth = 2.2 * z;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, baseY - 20 * z + bob);
    ctx.lineTo(x, baseY - 8 * z + bob);
    ctx.moveTo(x - 3 * z, baseY + bob);
    ctx.lineTo(x, baseY - 8 * z + bob);
    ctx.lineTo(x + 4 * z, baseY + bob);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, baseY - 24 * z + bob, 3.6 * z, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawBanner(ctx, w, h, B, t, p, side) {
  const x = side < 0 ? w * 0.075 : w * 0.932;
  const baseY = B + 62;
  const poleH = h * (w < 820 ? 0.36 : 0.41);
  const topY = baseY - poleH;
  const dir = side < 0 ? 1 : -1;
  const clothW = 64 * p;
  const clothH = poleH * 0.46;
  const clothTop = topY + 26 * p;

  ctx.save();
  // 地面投影
  softEllipse(ctx, x, baseY + 5, 34 * p, 7 * p, '#120a0c', 0.38);

  // 旗杆
  ctx.strokeStyle = '#2a1819';
  ctx.lineWidth = 4.5 * p;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.lineTo(x - 2 * p, topY);
  ctx.stroke();
  ctx.strokeStyle = rgba('#f3b876', 0.5);
  ctx.lineWidth = 1.3 * p;
  ctx.beginPath();
  ctx.moveTo(x - 1.5 * p, baseY - 16);
  ctx.lineTo(x - 3 * p, topY + 10);
  ctx.stroke();

  // 矛头旗顶
  ctx.fillStyle = '#e4ae62';
  ctx.beginPath();
  ctx.moveTo(x - 5 * p, topY - 2 * p);
  ctx.lineTo(x - 2 * p, topY - 18 * p);
  ctx.lineTo(x + 2 * p, topY - 2 * p);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - 2 * p, topY - 1 * p, 5.4 * p, 0, TAU);
  ctx.fillStyle = '#c65a3a';
  ctx.fill();

  // 旗面
  const edge = [];
  for (let i = 0; i <= 10; i += 1) {
    const k = i / 10;
    const px = x + dir * (clothW * (0.76 + 0.24 * Math.sin(k * Math.PI * 0.9)) + Math.sin(t * 2.05 - k * 4.2 + side) * 6.5 * p * (0.35 + k * 0.65));
    const py = clothTop + clothH * k + Math.sin(t * 1.9 - k * 3 + side) * 1.6 * p * k;
    edge.push([px, py]);
  }
  ctx.beginPath();
  ctx.moveTo(x, clothTop);
  for (const [px, py] of edge) ctx.lineTo(px, py);
  const last = edge[edge.length - 1];
  ctx.lineTo(x + dir * clothW * 0.42, last[1] - clothH * 0.1);
  ctx.lineTo(x, clothTop + clothH * 0.86);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, x, clothTop, x + dir * clothW, clothTop + clothH, [
    [0, '#bd3a2d'],
    [0.45, '#a62e27'],
    [1, '#7e2322'],
  ]);
  ctx.fill();
  ctx.strokeStyle = rgba('#f0b55e', 0.5);
  ctx.lineWidth = 1.4 * p;
  ctx.stroke();

  // 旗面金边
  ctx.strokeStyle = rgba('#f4c375', 0.72);
  ctx.lineWidth = 2 * p;
  ctx.beginPath();
  ctx.moveTo(x + dir * 7 * p, clothTop + 8 * p);
  for (let i = 1; i <= 8; i += 1) {
    const k = i / 10;
    const px = x + dir * (clothW * 0.86 * (0.76 + 0.24 * Math.sin(k * Math.PI * 0.9)) + Math.sin(t * 2.05 - k * 4.2 + side) * 5 * p * (0.35 + k * 0.65));
    ctx.lineTo(px, clothTop + clothH * k);
  }
  ctx.stroke();

  // 回纹方章
  const cx = x + dir * clothW * 0.4;
  const cy = clothTop + clothH * 0.4;
  const s = 8.5 * p;
  ctx.strokeStyle = rgba('#f5cc86', 0.72);
  ctx.lineWidth = 1.7 * p;
  ctx.lineJoin = 'miter';
  ctx.beginPath();
  ctx.rect(cx - s, cy - s, s * 2, s * 2);
  ctx.moveTo(cx - s * 0.58, cy + s * 0.58);
  ctx.lineTo(cx - s * 0.58, cy - s * 0.58);
  ctx.lineTo(cx + s * 0.62, cy - s * 0.58);
  ctx.lineTo(cx + s * 0.62, cy + s * 0.36);
  ctx.lineTo(cx - s * 0.08, cy + s * 0.36);
  ctx.lineTo(cx - s * 0.08, cy - s * 0.12);
  ctx.lineTo(cx + s * 0.22, cy - s * 0.12);
  ctx.stroke();
  ctx.restore();
}

function drawDust(ctx, w, h, G, t, p) {
  ctx.save();
  for (let i = 0; i < 42; i += 1) {
    const px = mod(hash(i * 2.3 + 4) * w + t * (16 + hash(i + 6) * 26), w + 80) - 40;
    const py = G - h * 0.06 + hash(i * 4.1 + 9) * (h - G) * 0.82 + Math.sin(t * 0.8 + i) * 8;
    const a = 0.12 + hash(i + 11) * 0.26;
    const r = (0.9 + hash(i + 15) * 2.2) * p;
    ctx.globalAlpha = a;
    ctx.fillStyle = i % 3 === 0 ? '#ffe0a8' : '#e3a068';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, TAU);
    ctx.fill();
  }
  // 风线
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i += 1) {
    const y = G - h * 0.03 + i * (h * 0.045);
    const x = mod(hash(i * 1.7 + 2) * w + t * (22 + i * 5), w + 300) - 150;
    const len = (90 + hash(i + 1) * 120) * p;
    ctx.strokeStyle = rgba('#ffd9a4', 0.08 + (i % 3) * 0.035);
    ctx.lineWidth = 1.4 * p;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len * 0.5, y - 5 * p, x + len, y + Math.sin(t + i) * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export function paintUnified(ctx, w, h, t, local, L) {
  const H = L.horizon;
  const G = L.ground;
  const B = L.baseline;
  const p = clamp(w / 1440, 0.62, 1.2);
  const z = clamp(w / 1440, 0.62, 1.14);

  fillSky(ctx, w, h, [
    [0, '#181927'],
    [0.25, '#3a2430'],
    [0.46, '#782f33'],
    [0.64, '#b54934'],
    [0.78, '#e07e47'],
    [0.92, '#f4b36a'],
    [1, '#f8cd8e'],
  ], H * 1.12);

  // 落日
  const sunX = w * 0.72;
  const sunY = H * 0.7;
  const sunR = clamp(Math.min(w, h) * 0.084, 28, 86);
  drawSun(ctx, sunX, sunY, sunR, {
    glowColor: '#ff9f5c',
    glowAlpha: 0.7,
    glowSize: 5.6,
    top: '#ffe3a5',
    bottom: '#e25432',
    ring: '#ffd08a',
    ringAlpha: 0.2,
  });

  drawCloudStreaks(ctx, w, H, t, p);
  drawBirds(ctx, w, H, t, p);
  mistBand(ctx, w * 0.56, H * 0.82, w * 0.8, H * 0.08, '#f7b376', 0.32);

  // 远山
  ridge(ctx, w, h, {
    baseY: H + 14,
    amp: H * 0.13,
    seed: 5.3,
    color: '#482628',
    points: 28,
    shift: -local * w * 0.02,
    rim: '#f0a565',
    rimAlpha: 0.28,
    rimWidth: 1.5,
  });
  ridge(ctx, w, h, {
    baseY: H + 46,
    amp: H * 0.085,
    seed: 9.1,
    color: '#2c1a1e',
    points: 24,
    shift: -local * w * 0.028,
    rim: '#d88f5e',
    rimAlpha: 0.22,
    rimWidth: 1.3,
  });
  mistBand(ctx, w * 0.5, H + 34, w * 1.3, H * 0.07, '#f0ac74', 0.28);

  drawWall(ctx, w, h, H, t, p);

  // 暮霭遮住城墙脚
  mistBand(ctx, w * 0.5, H + 66, w * 1.35, H * 0.075, '#c07b59', 0.3);

  // 大地
  ctx.fillStyle = linearGradient(ctx, 0, G - 30, 0, h, [
    [0, '#b86b46'],
    [0.22, '#9a513a'],
    [0.55, '#72362f'],
    [0.82, '#4a2528'],
    [1, '#24151a'],
  ]);
  ctx.fillRect(0, G - 30, w, h - G + 32);

  // 沙丘层
  ridge(ctx, w, h, {
    baseY: G + 30,
    amp: 42 * p,
    seed: 4.4,
    color: '#9b5239',
    points: 18,
    rim: '#f3b26e',
    rimAlpha: 0.35,
    rimWidth: 1.6,
    bottomY: h + 4,
  });
  ridge(ctx, w, h, {
    baseY: G + 96,
    amp: 54 * p,
    seed: 1.9,
    color: '#68322f',
    points: 16,
    rim: '#d68e5e',
    rimAlpha: 0.25,
    rimWidth: 1.4,
    bottomY: h + 4,
    shift: -local * w * 0.015,
  });

  // 驰道：由日下向近景铺开
  const vpX = w * 0.61;
  const vpY = H + 42;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(vpX - 14 * p, vpY);
  ctx.lineTo(vpX + 18 * p, vpY);
  ctx.lineTo(w * 1.02, h + 10);
  ctx.lineTo(w * 0.2, h + 10);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, 0, vpY, 0, h, [
    [0, rgba('#f4b66f', 0.78)],
    [0.2, rgba('#d68855', 0.68)],
    [0.55, rgba('#8f4a3a', 0.8)],
    [1, rgba('#3b1f25', 0.92)],
  ]);
  ctx.fill();
  // 路缘亮线
  ctx.strokeStyle = rgba('#ffd08f', 0.38);
  ctx.lineWidth = 1.6 * p;
  ctx.beginPath();
  ctx.moveTo(vpX - 14 * p, vpY);
  ctx.lineTo(w * 0.2, h + 10);
  ctx.moveTo(vpX + 18 * p, vpY);
  ctx.lineTo(w * 1.02, h + 10);
  ctx.stroke();

  // 车辙
  ctx.strokeStyle = rgba('#311a20', 0.34);
  for (const [topDx, botFx, width] of [[-6, 0.44, 2.4], [4, 0.56, 2.2], [9, 0.68, 2.8], [0, 0.77, 1.8]]) {
    ctx.lineWidth = width * p;
    ctx.beginPath();
    ctx.moveTo(vpX + topDx * p, vpY);
    ctx.lineTo(w * botFx, h + 10);
    ctx.stroke();
  }
  // 驰道上的斜阳
  ctx.fillStyle = linearGradient(ctx, 0, vpY, 0, G + 120, [
    [0, rgba('#ffd18f', 0.36)],
    [1, rgba('#ffd18f', 0)],
  ]);
  ctx.beginPath();
  ctx.moveTo(vpX - 8 * p, vpY);
  ctx.lineTo(vpX + 12 * p, vpY);
  ctx.lineTo(w * 0.72, G + 150);
  ctx.lineTo(w * 0.46, G + 150);
  ctx.closePath();
  ctx.fill();

  // 碎石
  for (let i = 0; i < 40; i += 1) {
    const k = hash(i * 2.9 + 3);
    const px = w * (0.28 + k * 0.68);
    const py = G + 20 + hash(i * 4.7 + 5) * (h - G) * 0.86;
    ctx.fillStyle = rgba(i % 2 === 0 ? '#2a161b' : '#ffd395', 0.12 + hash(i + 8) * 0.15);
    ctx.beginPath();
    ctx.ellipse(px, py, (1 + hash(i + 12) * 2.7) * p, (0.7 + hash(i + 16) * 1.1) * p, 0.2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // 骆驼商队
  drawCaravan(ctx, w, G, B, t, p);

  // 干草与灌木
  ctx.save();
  for (let i = 0; i < 90; i += 1) {
    const px = hash(i * 1.9 + 25) * w;
    const py = G + 18 + hash(i * 3.3 + 31) * (h - G) * 0.95;
    const len = (4 + hash(i + 36) * 9) * p;
    ctx.strokeStyle = rgba(i % 4 === 0 ? '#e1ad6d' : '#3a2321', 0.26 + hash(i + 41) * 0.32);
    ctx.lineWidth = 1.25 * p;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + 2 * p, py - len * 0.6, px + Math.sin(t * 1.2 + i) * 2.5 * p, py - len);
    ctx.stroke();
  }
  // 近景砾石
  for (const [fx, fy, r] of [[0.34, 0.93, 16], [0.61, 0.955, 11], [0.86, 0.9, 19], [0.13, 0.87, 12]]) {
    softEllipse(ctx, w * fx, h * fy + 4 * p, r * p * 1.4, r * p * 0.35, '#140c10', 0.34);
    ctx.fillStyle = linearGradient(ctx, w * fx - r * p, 0, w * fx + r * p, 0, [[0, '#613a32'], [0.5, '#432b2a'], [1, '#201418']]);
    ctx.beginPath();
    ctx.ellipse(w * fx, h * fy, r * p, r * p * 0.48, -0.1, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#f0b57a', 0.3);
    ctx.lineWidth = 1.2 * p;
    ctx.beginPath();
    ctx.ellipse(w * fx, h * fy - 2 * p, r * p * 0.82, r * p * 0.34, -0.1, Math.PI * 1.08, Math.PI * 1.9);
    ctx.stroke();
  }
  ctx.restore();

  // 旗帜
  drawBanner(ctx, w, h, B, t, p, -1);
  drawBanner(ctx, w, h, B, t, p, 1);

  drawDust(ctx, w, h, G, t, p);
  glow(ctx, sunX, sunY, sunR * 2.2, '#ffbb78', 0.1);
}
