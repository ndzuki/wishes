import {
  TAU,
  clamp,
  drawSun,
  fillSky,
  glow,
  hash,
  mistBand,
  mod,
  rgba,
  ridge,
  stars,
  linearGradient,
  softEllipse,
} from '../artkit.js';

function drawBirds(ctx, w, H, t, p) {
  ctx.save();
  ctx.strokeStyle = rgba('#152b33', 0.7);
  ctx.lineWidth = Math.max(1.2, 1.6 * p);
  ctx.lineCap = 'round';
  const birds = [
    [0.62, 0.28, 0.9, 16],
    [0.67, 0.24, 0.72, 11],
    [0.71, 0.3, 0.6, 9],
    [0.58, 0.22, 0.55, 8],
    [0.78, 0.33, 0.5, 8],
    [0.52, 0.36, 0.46, 7],
  ];
  for (const [fx, fy, sz, speed] of birds) {
    const x = mod(fx * w + t * speed - 200, w + 260) - 80;
    const y = fy * H + Math.sin(t * 0.8 + fx * 12) * 5;
    const wing = Math.sin(t * 5.2 + fx * 18) * 0.42 + 0.2;
    const s = sz * p * 5.4;
    ctx.beginPath();
    ctx.moveTo(x - s, y + s * wing);
    ctx.quadraticCurveTo(x - s * 0.45, y - s * 0.35, x, y);
    ctx.quadraticCurveTo(x + s * 0.45, y - s * 0.35, x + s, y + s * wing);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStiltHouse(ctx, x, baseY, s, seed, t) {
  const r = hash(seed);
  const bodyW = 24 + r * 8;
  const bodyH = 24 + hash(seed + 1.2) * 8;
  const legH = 13 + hash(seed + 4.4) * 8;
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(s, s);

  // 木桩
  ctx.strokeStyle = rgba('#0c1c1e', 0.9);
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (const dx of [-bodyW * 0.55, -bodyW * 0.15, bodyW * 0.32, bodyW * 0.6]) {
    ctx.beginPath();
    ctx.moveTo(dx, 0);
    ctx.lineTo(dx + (dx < 0 ? 1 : -1) * 1.5, -legH);
    ctx.stroke();
  }

  const bodyBottom = -legH;
  const bodyTop = bodyBottom - bodyH;
  ctx.fillStyle = linearGradient(ctx, -bodyW, 0, bodyW, 0, [[0, '#132729'], [0.55, '#254044'], [1, '#0f2124']]);
  ctx.fillRect(-bodyW * 0.72, bodyTop, bodyW * 1.44, bodyH + 1);

  // 亮灯的窗
  const winW = 8 + r * 3;
  ctx.fillStyle = rgba('#ffc57a', 0.9);
  ctx.shadowColor = rgba('#ffb45a', 0.8);
  ctx.shadowBlur = 14;
  ctx.fillRect(-winW / 2, bodyTop + bodyH * 0.38, winW, winW * 0.85);
  ctx.shadowBlur = 0;

  // 茅草屋顶
  const roofW = bodyW * 1.3;
  const roofH = 21 + hash(seed + 2.1) * 7;
  ctx.beginPath();
  ctx.moveTo(-roofW, bodyTop + 4);
  ctx.quadraticCurveTo(-roofW * 0.45, bodyTop - roofH * 0.55, -1.5, bodyTop - roofH);
  ctx.quadraticCurveTo(roofW * 0.45, bodyTop - roofH * 0.55, roofW, bodyTop + 4);
  ctx.quadraticCurveTo(roofW * 0.5, bodyTop - 2, 0, bodyTop - 2.5);
  ctx.quadraticCurveTo(-roofW * 0.5, bodyTop - 2, -roofW, bodyTop + 4);
  ctx.closePath();
  ctx.fillStyle = '#1a2b2b';
  ctx.fill();
  ctx.strokeStyle = rgba('#e4ad6f', 0.28);
  ctx.lineWidth = 1;
  ctx.stroke();
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * roofW * 0.2, bodyTop - roofH * (0.55 - Math.abs(i) * 0.1));
    ctx.lineTo(i * roofW * 0.16, bodyTop - 3);
    ctx.strokeStyle = rgba('#dca667', 0.14);
    ctx.stroke();
  }

  // 炊烟
  const smokePhase = (t * 0.32 + r * 3) % 1;
  ctx.strokeStyle = rgba('#f5ddbe', 0.16 * (1 - smokePhase));
  ctx.lineWidth = 2.4 - smokePhase;
  ctx.beginPath();
  ctx.moveTo(roofW * 0.25, bodyTop - roofH * 0.72);
  ctx.bezierCurveTo(
    roofW * 0.55,
    bodyTop - roofH * 1.3 - smokePhase * 18,
    roofW * 0.05,
    bodyTop - roofH * 1.8 - smokePhase * 24,
    roofW * 0.4,
    bodyTop - roofH * 2.3 - smokePhase * 26,
  );
  ctx.stroke();
  ctx.restore();
}

function jarOutline(ctx) {
  ctx.beginPath();
  ctx.moveTo(-19, -126);
  ctx.lineTo(-20, -108);
  ctx.bezierCurveTo(-42, -100, -48, -76, -45, -52);
  ctx.bezierCurveTo(-43, -22, -30, -5, -22, 0);
  ctx.lineTo(22, 0);
  ctx.bezierCurveTo(30, -5, 43, -22, 45, -52);
  ctx.bezierCurveTo(48, -76, 42, -100, 20, -108);
  ctx.lineTo(19, -126);
  ctx.closePath();
}

function drawPotteryJar(ctx, x, baseY, s, seed = 1) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(s, s);

  // 地面接触阴影
  softEllipse(ctx, 0, 3, 62, 12, '#05100f', 0.5);

  // 双耳
  ctx.strokeStyle = '#6f3a29';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(dir * 35, -86, 13, dir < 0 ? Math.PI * 0.55 : -Math.PI * 0.45, dir < 0 ? Math.PI * 1.45 : Math.PI * 0.55, dir < 0);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#e2a263', 0.5);
  ctx.lineWidth = 2;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(dir * 35, -86, 13, dir < 0 ? Math.PI * 0.7 : -Math.PI * 0.3, dir < 0 ? Math.PI * 1.3 : Math.PI * 0.3, dir < 0);
    ctx.stroke();
  }

  // 罐身
  jarOutline(ctx);
  ctx.fillStyle = linearGradient(ctx, -48, 0, 48, 0, [[0, '#c67b4b'], [0.3, '#c17848'], [0.62, '#9a5436'], [1, '#693023']]);
  ctx.fill();
  ctx.strokeStyle = rgba('#2a1712', 0.85);
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // 彩陶纹样（裁剪在罐身内）
  ctx.save();
  jarOutline(ctx);
  ctx.clip();
  ctx.strokeStyle = rgba('#3c2018', 0.78);
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  // 肩部平行弦纹
  for (const yy of [-102, -93]) {
    ctx.beginPath();
    ctx.moveTo(-50, yy + 4);
    ctx.quadraticCurveTo(0, yy - 5, 50, yy + 4);
    ctx.stroke();
  }
  // 腹部连续旋涡纹
  for (const cx of [-32, 0, 32]) {
    ctx.beginPath();
    ctx.arc(cx, -68, 13, 0.2, Math.PI * 1.55);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, -68, 6, Math.PI * 0.9, Math.PI * 2.2);
    ctx.stroke();
  }
  // 弦纹与点纹
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-50, -44);
  ctx.quadraticCurveTo(0, -35, 50, -44);
  ctx.stroke();
  for (let i = 0; i < 9; i += 1) {
    ctx.beginPath();
    ctx.arc(-36 + i * 9, -29 + Math.sin(i * 1.4 + seed) * 2, 1.8, 0, TAU);
    ctx.fillStyle = rgba('#382019', 0.7);
    ctx.fill();
  }
  ctx.restore();

  // 口沿
  ctx.beginPath();
  ctx.ellipse(0, -126, 23, 7.5, 0, 0, TAU);
  ctx.fillStyle = '#dc9660';
  ctx.fill();
  ctx.strokeStyle = rgba('#3a1f17', 0.85);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -125.5, 16, 4.2, 0, 0, TAU);
  ctx.fillStyle = rgba('#3a1c14', 0.8);
  ctx.fill();

  // 左侧高光
  ctx.beginPath();
  ctx.moveTo(-35, -92);
  ctx.quadraticCurveTo(-41, -64, -34, -34);
  ctx.strokeStyle = rgba('#ffe0b0', 0.26);
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();
}

function drawReeds(ctx, w, h, B, t, p, side = 1) {
  ctx.save();
  const count = side > 0 ? 15 : 6;
  for (let i = 0; i < count; i += 1) {
    const seed = side * 17 + i * 2.3;
    const baseX = side > 0 ? w * (0.82 + hash(seed) * 0.19) : w * (0.005 + hash(seed) * 0.065);
    const baseY = h * 1.02 + hash(seed + 2) * 20;
    const tall = (0.15 + hash(seed + 3) * 0.14) * h;
    const sway = Math.sin(t * 0.9 + i * 0.8 + side) * 11 * p;
    const topX = baseX - 10 * p + sway;
    const topY = B - tall;
    const midX = baseX + (topX - baseX) * 0.35 + 9 * p;
    const midY = (baseY + topY) / 2;

    ctx.strokeStyle = rgba(i % 3 === 0 ? '#b08b4e' : '#1d3b39', 0.9);
    ctx.lineWidth = (1.6 + hash(seed + 5) * 1.6) * p;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.quadraticCurveTo(midX, midY, topX, topY);
    ctx.stroke();

    // 叶片
    for (let k = 0; k < 3; k += 1) {
      const along = 0.3 + k * 0.2;
      const lx = baseX + (topX - baseX) * along + Math.sin(along * 3) * 4;
      const ly = baseY + (topY - baseY) * along;
      const dir = k % 2 === 0 ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.quadraticCurveTo(lx + dir * 22 * p, ly - 10 * p, lx + dir * 34 * p + sway * 0.3, ly - 2 * p);
      ctx.strokeStyle = rgba(k === 0 ? '#cba45e' : '#274a45', 0.7);
      ctx.lineWidth = 2.2 * p;
      ctx.stroke();
    }

    // 蒲棒
    if (i % 2 === 0) {
      ctx.save();
      ctx.translate(topX, topY);
      ctx.rotate((sway / h) * 1.7);
      ctx.fillStyle = '#6a4b2c';
      ctx.beginPath();
      ctx.ellipse(0, -8 * p, 4.2 * p, 12 * p, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#e6bb78', 0.32);
      ctx.beginPath();
      ctx.ellipse(-1.4 * p, -10 * p, 1.5 * p, 8 * p, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawMotes(ctx, w, h, H, t, p) {
  ctx.save();
  for (let i = 0; i < 34; i += 1) {
    const speed = 7 + hash(i + 3.1) * 15;
    const x = mod(hash(i * 3.3 + 1) * w + t * speed, w + 30) - 15;
    const baseY = H * 0.45 + hash(i * 5.7 + 2) * (h - H * 0.45);
    const y = baseY + Math.sin(t * (0.4 + hash(i + 7) * 0.7) + i) * 20;
    const a = 0.16 + 0.42 * (0.5 + 0.5 * Math.sin(t * (0.6 + hash(i) * 1.6) + i * 2.1));
    const r = (1.2 + hash(i * 2.1) * 2.3) * p;
    glow(ctx, x, y, r * 6.5, '#ffd28b', a * 0.42);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#ffe2ad';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function paintDawn(ctx, w, h, t, local, L) {
  const H = L.horizon;
  const G = L.ground;
  const B = L.baseline;
  const p = clamp(w / 1440, 0.62, 1.2);
  const gap = G - H;

  // 天光
  fillSky(ctx, w, h, [
    [0, '#06172d'],
    [0.26, '#0e3042'],
    [0.48, '#1d4a50'],
    [0.66, '#46645d'],
    [0.8, '#a5775a'],
    [0.92, '#e29859'],
    [1, '#f8c982'],
  ], H * 1.12);

  stars(ctx, w, h, {
    count: w < 600 ? 44 : 86,
    seed: 1.7,
    t,
    maxY: H * 0.64,
    color: '#fff1d6',
    maxAlpha: 0.72,
  });

  const sunX = w * 0.755;
  const sunY = H * 0.79;
  const sunR = clamp(Math.min(w, h) * 0.072, 25, 76);
  drawSun(ctx, sunX, sunY, sunR, {
    glowColor: '#ffc07a',
    glowAlpha: 0.78,
    glowSize: 6.2,
    top: '#fff4d8',
    bottom: '#ffad5c',
  });

  // 流云与晨雾
  mistBand(ctx, w * 0.66, H * 0.55, w * 0.62, H * 0.045, '#f1b885', 0.16);
  mistBand(ctx, w * 0.29, H * 0.68, w * 0.46, H * 0.05, '#eab084', 0.14);
  mistBand(ctx, w * 0.82, H * 0.42, w * 0.36, H * 0.032, '#d7a58e', 0.1);

  drawBirds(ctx, w, H, t, p);

  // 远山三重
  ridge(ctx, w, h, {
    baseY: H + 8,
    amp: H * 0.18,
    seed: 3.1,
    color: '#294a53',
    points: 26,
    shift: -local * w * 0.018,
    rim: '#efbf86',
    rimAlpha: 0.24,
    rimWidth: 1.6,
  });
  ridge(ctx, w, h, {
    baseY: H + 38,
    amp: H * 0.12,
    seed: 8.4,
    color: '#17373f',
    points: 24,
    shift: -local * w * 0.026,
    rim: '#eab57c',
    rimAlpha: 0.26,
    rimWidth: 1.4,
  });
  mistBand(ctx, w * 0.5, H + 42, w * 1.35, H * 0.085, '#f4c28b', 0.4);

  ridge(ctx, w, h, {
    baseY: H + 74,
    amp: H * 0.055,
    seed: 6.2,
    color: '#112d2e',
    points: 20,
    shift: -local * w * 0.032,
  });

  // 河流：从远山脚下折向左侧田野
  const riverTop = H + gap * 0.08;
  ctx.save();
  const riverShape = () => {
    ctx.beginPath();
    ctx.moveTo(w * 0.5, riverTop);
    ctx.bezierCurveTo(w * 0.44, H + gap * 0.32, w * 0.36, H + gap * 0.58, w * 0.33, G + gap * 0.08);
    ctx.bezierCurveTo(w * 0.3, G + gap * 0.5, w * 0.22, G + gap * 0.86, w * 0.06, h * 0.96);
    ctx.lineTo(w * 0.2, h * 0.98);
    ctx.bezierCurveTo(w * 0.32, G + gap * 0.9, w * 0.41, G + gap * 0.46, w * 0.44, G + gap * 0.1);
    ctx.bezierCurveTo(w * 0.48, H + gap * 0.54, w * 0.525, H + gap * 0.3, w * 0.545, riverTop);
    ctx.closePath();
  };
  riverShape();
  ctx.fillStyle = linearGradient(ctx, w * 0.2, H, w * 0.3, h, [
    [0, '#f1c18a'],
    [0.28, '#a7b49f'],
    [0.6, '#5a8f8a'],
    [1, '#244f57'],
  ]);
  ctx.fill();
  ctx.save();
  riverShape();
  ctx.clip();
  ctx.strokeStyle = rgba('#ffe2b3', 0.5);
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i += 1) {
    const yy = H + gap * 0.22 + i * (h - H) * 0.048;
    const wob = Math.sin(t * (0.7 + i * 0.03) + i * 1.7) * 6;
    ctx.globalAlpha = 0.16 + (i % 3) * 0.07;
    ctx.lineWidth = 1.2 + (i % 4) * 0.6;
    ctx.beginPath();
    ctx.moveTo(w * (0.27 + i * 0.008) + wob, yy);
    ctx.quadraticCurveTo(w * 0.36, yy - 4 + wob * 0.4, w * 0.45 - i * 0.004, yy + 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();

  // 田野与近岸
  ctx.fillStyle = linearGradient(ctx, 0, G - 12, 0, h, [
    [0, '#28493f'],
    [0.35, '#1d3c36'],
    [0.75, '#122b2b'],
    [1, '#0a1e20'],
  ]);
  ctx.fillRect(0, G, w, h - G + 2);

  // 梯田弧线
  ctx.save();
  for (let i = 0; i < 5; i += 1) {
    const y = G + (h - G) * (0.08 + i * 0.17);
    ctx.beginPath();
    ctx.moveTo(-20, y + 16);
    ctx.bezierCurveTo(w * 0.16, y - 14, w * 0.36, y + 20, w * 0.52, y - 2);
    ctx.strokeStyle = rgba('#e1bd80', 0.16 - i * 0.015);
    ctx.lineWidth = 1.5 + i * 0.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-20, y + 20);
    ctx.bezierCurveTo(w * 0.16, y - 10, w * 0.36, y + 24, w * 0.52, y + 2);
    ctx.strokeStyle = rgba('#0b1e1e', 0.34);
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  // 稻秧短笔触
  ctx.lineCap = 'round';
  for (let i = 0; i < 120; i += 1) {
    const px = hash(i * 2.7 + 5) * w * 0.55;
    const py = G + 12 + hash(i * 3.9 + 8) * (h - G) * 0.92;
    const len = (5 + hash(i + 13) * 8) * p;
    const sway = Math.sin(t * 1.2 + i * 0.6) * 2;
    ctx.strokeStyle = rgba(i % 4 === 0 ? '#d9b168' : i % 3 === 0 ? '#7fa06a' : '#3c6852', 0.35 + hash(i + 21) * 0.3);
    ctx.lineWidth = 1.3 + hash(i * 5.1) * 0.9;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + 2, py - len * 0.6, px + sway, py - len);
    ctx.stroke();
  }
  ctx.restore();

  // 河边聚落
  const houseBase = H + gap * 0.64;
  const houseScale = p * (w < 600 ? 0.95 : 1.06);
  drawStiltHouse(ctx, w * 0.085, houseBase + 8, houseScale * 0.95, 1.2, t);
  drawStiltHouse(ctx, w * 0.15, houseBase + 2, houseScale * 1.1, 2.7, t);
  drawStiltHouse(ctx, w * 0.22, houseBase + 12, houseScale * 0.86, 3.9, t);
  drawStiltHouse(ctx, w * 0.295, houseBase + 18, houseScale * 0.72, 5.6, t);

  // 岸线草
  ctx.save();
  for (let i = 0; i < 70; i += 1) {
    const px = hash(i * 1.9 + 40) * w;
    const py = G + (hash(i * 2.9 + 41) - 0.25) * (h - G) * 0.28;
    if (px > w * 0.36 && px < w * 0.82 && Math.abs(py - B) < 26) continue;
    const len = (4 + hash(i + 51) * 8) * p;
    ctx.strokeStyle = rgba(i % 3 === 0 ? '#d0a45f' : '#345a4a', 0.26 + hash(i + 61) * 0.36);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + 2, py - len * 0.7, px + Math.sin(t * 1.1 + i) * 2.4, py - len);
    ctx.stroke();
  }
  ctx.restore();

  // 骑行的土路
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-20, B + 22);
  ctx.bezierCurveTo(w * 0.28, B + 6, w * 0.7, B + 34, w + 20, B + 14);
  ctx.lineTo(w + 20, B + 68);
  ctx.bezierCurveTo(w * 0.7, B + 82, w * 0.28, B + 58, -20, B + 74);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, 0, B, 0, B + 78, [
    [0, rgba('#e8b277', 0.26)],
    [0.45, rgba('#c99160', 0.13)],
    [1, rgba('#8c5b42', 0)],
  ]);
  ctx.fill();
  ctx.strokeStyle = rgba('#f1c58f', 0.16);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-20, B + 22);
  ctx.bezierCurveTo(w * 0.28, B + 6, w * 0.7, B + 34, w + 20, B + 14);
  ctx.stroke();
  ctx.restore();

  // 彩陶罐与小罐
  const jarBase = B + 38;
  drawPotteryJar(ctx, w * 0.158, jarBase, p * 0.98, 1.1);
  drawPotteryJar(ctx, w * 0.235, jarBase + 8, p * 0.56, 4.2);

  // 芦苇
  drawReeds(ctx, w, h, B, t, p, -1);
  drawReeds(ctx, w, h, B, t, p, 1);

  // 流萤与晨光金尘
  drawMotes(ctx, w, h, H, t, p);
}
