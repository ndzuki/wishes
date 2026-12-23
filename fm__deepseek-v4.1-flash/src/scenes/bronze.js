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

function drawSmoke(ctx, x, y, height, t, alpha = 0.05, color = '#c8a077') {
  ctx.save();
  for (let i = 0; i < 16; i += 1) {
    const k = i / 15;
    const px = x + Math.sin(k * 5.2 + t * 0.36) * (12 + k * 52) + k * 34;
    const py = y - k * height;
    const r = 18 + k * 58;
    softEllipse(ctx, px, py, r * 1.5, r * 0.9, color, alpha * (0.9 - k * 0.4));
  }
  ctx.restore();
}

function bodyPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(-78, -176);
  ctx.lineTo(-80, -150);
  ctx.bezierCurveTo(-84, -104, -66, -68, -40, -58);
  ctx.lineTo(40, -58);
  ctx.bezierCurveTo(66, -68, 84, -104, 80, -150);
  ctx.lineTo(78, -176);
  ctx.closePath();
}

function drawDing(ctx, x, baseY, s, t) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(s, s);

  // 地面投影与炉火光
  softEllipse(ctx, 0, 4, 120, 22, '#050a09', 0.62);
  softEllipse(ctx, 0, -2, 86, 12, '#ff8c3e', 0.18 + Math.sin(t * 2.1) * 0.03);

  // 三足（先画后足）
  const legFill = linearGradient(ctx, -20, 0, 26, 0, [[0, '#3a4635'], [0.55, '#7d6e49'], [1, '#343b2c']]);
  ctx.fillStyle = legFill;
  ctx.beginPath();
  ctx.moveTo(-12, -64);
  ctx.lineTo(18, -64);
  ctx.quadraticCurveTo(11, -28, 12, -2);
  ctx.lineTo(-3, -2);
  ctx.quadraticCurveTo(-7, -28, -12, -64);
  ctx.closePath();
  ctx.fill();

  // 两只前足
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 40 - 16, -72);
    ctx.lineTo(dir * 40 + 16, -72);
    ctx.quadraticCurveTo(dir * 56 + 6, -34, dir * 58 + 10, 0);
    ctx.lineTo(dir * 58 - 11, 0);
    ctx.quadraticCurveTo(dir * 53 - 8, -32, dir * 40 - 16, -72);
    ctx.closePath();
    ctx.fillStyle = legFill;
    ctx.fill();
    ctx.strokeStyle = rgba('#151a14', 0.7);
    ctx.lineWidth = 2;
    ctx.stroke();
    // 足部高光
    ctx.beginPath();
    ctx.moveTo(dir * 58 - 4, -8);
    ctx.lineTo(dir * 58 + 4, -8);
    ctx.strokeStyle = rgba('#e2b36f', 0.36);
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // 鼎耳（后层）
  ctx.strokeStyle = '#3a3e2d';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 55, -184);
    ctx.lineTo(dir * 55, -208);
    ctx.quadraticCurveTo(dir * 55, -224, dir * 39, -224);
    ctx.quadraticCurveTo(dir * 24, -224, dir * 24, -208);
    ctx.lineTo(dir * 24, -186);
    ctx.stroke();
    ctx.strokeStyle = rgba('#d2a264', 0.32);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(dir * 55, -190);
    ctx.lineTo(dir * 55, -208);
    ctx.quadraticCurveTo(dir * 55, -223, dir * 39, -223);
    ctx.stroke();
    ctx.strokeStyle = '#3a3e2d';
    ctx.lineWidth = 13;
  }

  // 鼎身
  bodyPath(ctx);
  ctx.fillStyle = linearGradient(ctx, -84, 0, 84, 0, [
    [0, '#3d4e3e'],
    [0.17, '#75835e'],
    [0.4, '#b79a61'],
    [0.62, '#8e7d52'],
    [0.84, '#4f5b44'],
    [1, '#2b372d'],
  ]);
  ctx.fill();
  ctx.strokeStyle = rgba('#141a14', 0.86);
  ctx.lineWidth = 3.4;
  ctx.stroke();

  // 铜锈斑与腰部高光
  ctx.save();
  bodyPath(ctx);
  ctx.clip();
  softEllipse(ctx, 36, -96, 54, 42, '#58a58a', 0.24);
  softEllipse(ctx, -48, -136, 40, 32, '#8cc0a4', 0.15);
  const sheen = ctx.createLinearGradient(-84, -184, 54, -58);
  sheen.addColorStop(0, rgba('#ffe4a8', 0));
  sheen.addColorStop(0.38, rgba('#ffe4a8', 0.32));
  sheen.addColorStop(0.58, rgba('#ffe4a8', 0));
  ctx.fillStyle = sheen;
  ctx.fillRect(-90, -190, 180, 150);

  // 饕餮式抽象纹带
  ctx.strokeStyle = rgba('#1c231b', 0.68);
  ctx.lineWidth = 4.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const dir of [-1, 1]) {
    // 眉眼
    ctx.beginPath();
    ctx.arc(dir * 24, -144, 8.5, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(dir * 24, -144, 3, 0, TAU);
    ctx.fillStyle = rgba('#1c231b', 0.7);
    ctx.fill();
    // 卷角
    ctx.beginPath();
    ctx.moveTo(dir * 31, -137);
    ctx.bezierCurveTo(dir * 55, -150, dir * 62, -126, dir * 44, -118);
    ctx.bezierCurveTo(dir * 33, -113, dir * 28, -125, dir * 38, -128);
    ctx.stroke();
    // 下卷云
    ctx.beginPath();
    ctx.moveTo(dir * 16, -102);
    ctx.bezierCurveTo(dir * 34, -92, dir * 58, -98, dir * 62, -114);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(dir * 46, -88);
    ctx.quadraticCurveTo(dir * 60, -82, dir * 64, -92);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, -164);
  ctx.lineTo(0, -96);
  ctx.lineTo(0, -70);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-68, -168);
  ctx.quadraticCurveTo(0, -160, 68, -168);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-72, -88);
  ctx.quadraticCurveTo(0, -76, 72, -88);
  ctx.stroke();
  // 金色描线
  ctx.strokeStyle = rgba('#ffe1a4', 0.44);
  ctx.lineWidth = 1.5;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(dir * 24, -144, 8.5, Math.PI * 0.9, Math.PI * 1.9);
    ctx.stroke();
  }
  // 底部暗部
  ctx.fillStyle = rgba('#08100d', 0.3);
  ctx.fillRect(-84, -72, 168, 20);
  ctx.restore();

  // 口沿
  roundRectPath(ctx, -91, -190, 182, 18, 8);
  ctx.fillStyle = linearGradient(ctx, -91, -190, 91, -172, [
    [0, '#3b4433'],
    [0.28, '#a18a58'],
    [0.55, '#d0ad6c'],
    [0.78, '#796b47'],
    [1, '#303a2c'],
  ]);
  ctx.fill();
  ctx.strokeStyle = rgba('#141a14', 0.85);
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffe5ad', 0.5);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-78, -184);
  ctx.lineTo(76, -184);
  ctx.stroke();
  ctx.fillStyle = rgba('#0b110d', 0.45);
  ctx.fillRect(-82, -174, 164, 3.5);

  // 铸造斑驳点
  for (let i = 0; i < 18; i += 1) {
    const px = (hash(i * 2.1 + 8) - 0.5) * 128;
    const py = -168 + hash(i * 3.7 + 2) * 96;
    ctx.fillStyle = rgba(i % 3 === 0 ? '#d5b578' : '#2f6558', 0.12 + hash(i + 4) * 0.14);
    ctx.beginPath();
    ctx.arc(px, py, 1.2 + hash(i + 9) * 2.2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawGlyph(ctx, type, size) {
  ctx.beginPath();
  switch (type) {
    case 0: // 日
      ctx.arc(0, 0, size * 0.42, 0, TAU);
      ctx.moveTo(size * 0.1, 0);
      ctx.arc(0, 0, size * 0.1, 0, TAU);
      break;
    case 1: // 月
      ctx.arc(0, 0, size * 0.46, Math.PI * 0.35, Math.PI * 1.65);
      ctx.quadraticCurveTo(-size * 0.08, 0, -size * 0.44, -size * 0.28);
      ctx.moveTo(size * 0.06, -size * 0.05);
      ctx.lineTo(size * 0.28, -size * 0.03);
      break;
    case 2: // 山
      ctx.moveTo(-size * 0.52, size * 0.36);
      ctx.lineTo(-size * 0.52, 0);
      ctx.lineTo(-size * 0.26, 0);
      ctx.lineTo(-size * 0.26, -size * 0.45);
      ctx.lineTo(0, -size * 0.45);
      ctx.lineTo(0, size * 0.02);
      ctx.lineTo(size * 0.26, size * 0.02);
      ctx.lineTo(size * 0.26, -size * 0.28);
      ctx.lineTo(size * 0.52, -size * 0.28);
      ctx.lineTo(size * 0.52, size * 0.36);
      ctx.closePath();
      break;
    case 3: // 水
      for (const dx of [-size * 0.34, 0, size * 0.34]) {
        ctx.moveTo(dx, -size * 0.5);
        ctx.bezierCurveTo(dx - size * 0.22, -size * 0.2, dx + size * 0.22, size * 0.02, dx, size * 0.24);
        ctx.bezierCurveTo(dx - size * 0.18, size * 0.4, dx + size * 0.1, size * 0.5, dx + size * 0.06, size * 0.5);
      }
      break;
    case 4: // 人
      ctx.moveTo(-size * 0.2, -size * 0.46);
      ctx.quadraticCurveTo(-size * 0.05, -size * 0.1, -size * 0.34, size * 0.48);
      ctx.moveTo(-size * 0.08, -size * 0.18);
      ctx.quadraticCurveTo(size * 0.22, -size * 0.04, size * 0.3, size * 0.3);
      break;
    case 5: // 木
      ctx.moveTo(0, -size * 0.5);
      ctx.lineTo(0, size * 0.5);
      ctx.moveTo(-size * 0.34, -size * 0.25);
      ctx.quadraticCurveTo(0, -size * 0.08, size * 0.34, -size * 0.25);
      ctx.moveTo(-size * 0.3, size * 0.2);
      ctx.quadraticCurveTo(0, size * 0.02, size * 0.3, size * 0.2);
      break;
    case 6: // 火
      ctx.moveTo(0, -size * 0.52);
      ctx.bezierCurveTo(size * 0.36, -size * 0.16, size * 0.38, size * 0.24, 0, size * 0.48);
      ctx.bezierCurveTo(-size * 0.38, size * 0.24, -size * 0.36, -size * 0.16, 0, -size * 0.52);
      ctx.moveTo(-size * 0.14, size * 0.24);
      ctx.quadraticCurveTo(0, size * 0.05, size * 0.14, size * 0.24);
      break;
    default: // 目
      ctx.moveTo(-size * 0.46, 0);
      ctx.quadraticCurveTo(0, -size * 0.4, size * 0.46, 0);
      ctx.quadraticCurveTo(0, size * 0.4, -size * 0.46, 0);
      ctx.moveTo(0, -size * 0.14);
      ctx.arc(0, 0, size * 0.14, 0, TAU);
  }
  ctx.stroke();
}

function drawOracleField(ctx, w, h, t, p) {
  const gs = clamp(w / 1440, 0.76, 1.15);
  const glyphs = [
    [0.43, 0.25, 40, 0, 0],
    [0.51, 0.36, 27, 3, 12],
    [0.55, 0.47, 33, 2, 25],
    [0.46, 0.44, 28, 1, -8],
    [0.585, 0.29, 21, 5, 18],
    [0.36, 0.32, 25, 4, -14],
  ];
  ctx.save();
  for (let i = 0; i < glyphs.length; i += 1) {
    const [fx, fy, size, type, deg] = glyphs[i];
    const x = w * fx + Math.sin(t * 0.42 + i * 1.7) * 7;
    const y = h * fy + Math.cos(t * 0.36 + i * 2.2) * 6;
    const a = 0.4 + 0.24 * (0.5 + 0.5 * Math.sin(t * 0.8 + i * 1.3));
    glow(ctx, x, y, size * gs * 1.8, '#ffc57a', a * 0.36);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(((deg * Math.PI) / 180) + Math.sin(t * 0.3 + i) * 0.04);
    ctx.strokeStyle = rgba('#ffd99a', a + 0.24);
    ctx.lineWidth = Math.max(1.5, size * gs * 0.062);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    drawGlyph(ctx, type, size * gs);
    ctx.restore();
  }
  ctx.restore();
}

function drawBell(ctx, x, topY, size, t, i) {
  ctx.save();
  ctx.translate(x, topY);
  ctx.rotate(Math.sin(t * 0.85 + i * 1.35) * 0.026);

  ctx.strokeStyle = rgba('#d3ac74', 0.38);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 15);
  ctx.stroke();

  const top = 14;
  const h = size * 1.5;
  const wTop = size * 0.4;
  const wBottom = size * 0.78;
  const bottom = top + h;
  ctx.beginPath();
  ctx.moveTo(-wTop * 0.34, top);
  ctx.quadraticCurveTo(-wTop * 0.62, top + h * 0.3, -wBottom * 0.42, bottom - 10);
  ctx.quadraticCurveTo(-wBottom * 0.5, bottom - 2, -wBottom * 0.46, bottom);
  ctx.quadraticCurveTo(0, bottom + size * 0.1, wBottom * 0.46, bottom);
  ctx.quadraticCurveTo(wBottom * 0.5, bottom - 2, wBottom * 0.42, bottom - 10);
  ctx.quadraticCurveTo(wTop * 0.62, top + h * 0.3, wTop * 0.34, top);
  ctx.quadraticCurveTo(0, top - size * 0.12, -wTop * 0.34, top);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, -wBottom * 0.5, 0, wBottom * 0.5, 0, [
    [0, '#3a422f'],
    [0.25, '#91805a'],
    [0.52, '#caa86a'],
    [0.76, '#7a6d49'],
    [1, '#2b3025'],
  ]);
  ctx.fill();
  ctx.strokeStyle = rgba('#131812', 0.84);
  ctx.lineWidth = 2;
  ctx.stroke();

  // 钲部纹饰与乳钉
  ctx.strokeStyle = rgba('#d8b879', 0.38);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-wBottom * 0.36, bottom - 18);
  ctx.quadraticCurveTo(0, bottom - 8, wBottom * 0.36, bottom - 18);
  ctx.stroke();
  ctx.fillStyle = rgba('#f5d594', 0.58);
  for (const dir of [-1, 1]) {
    for (let k = 0; k < 2; k += 1) {
      ctx.beginPath();
      ctx.arc(dir * size * 0.13, top + size * 0.42 + k * size * 0.27, size * 0.035, 0, TAU);
      ctx.fill();
    }
  }
  ctx.beginPath();
  ctx.moveTo(0, top + size * 0.18);
  ctx.lineTo(0, top + size * 0.62);
  ctx.strokeStyle = rgba('#e3c185', 0.22);
  ctx.stroke();

  // 底部受光
  ctx.beginPath();
  ctx.moveTo(-wBottom * 0.38, bottom - 2);
  ctx.quadraticCurveTo(0, bottom + size * 0.05, wBottom * 0.38, bottom - 2);
  ctx.strokeStyle = rgba('#ffdb9c', 0.48);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawBellRack(ctx, w, h, t, p) {
  const beamY = h * 0.175;
  const x0 = w * 0.605;
  const x1 = w * 0.955;
  const beamW = x1 - x0;
  ctx.save();

  // 悬绳
  ctx.strokeStyle = rgba('#b99a6d', 0.26);
  ctx.lineWidth = 1.4;
  for (const fx of [0.68, 0.84, 0.93]) {
    ctx.beginPath();
    ctx.moveTo(w * fx, 0);
    ctx.lineTo(w * fx, beamY);
    ctx.stroke();
  }

  // 横梁
  roundRectPath(ctx, x0, beamY - 7 * p, beamW, 14 * p, 6 * p);
  ctx.fillStyle = linearGradient(ctx, 0, beamY - 8 * p, 0, beamY + 8 * p, [[0, '#6d4d31'], [0.45, '#3b2a1d'], [1, '#1c1510']]);
  ctx.fill();
  ctx.strokeStyle = rgba('#0c0c09', 0.85);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.strokeStyle = rgba('#e2b072', 0.34);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x0 + 8, beamY - 4 * p);
  ctx.lineTo(x1 - 8, beamY - 4 * p);
  ctx.stroke();
  // 梁头铜套
  for (const x of [x0, x1]) {
    roundRectPath(ctx, x - 7 * p, beamY - 9 * p, 14 * p, 18 * p, 3 * p);
    ctx.fillStyle = '#8a7448';
    ctx.fill();
  }

  const stops = [
    [0.662, 0.105],
    [0.728, 0.128],
    [0.802, 0.147],
    [0.882, 0.115],
    [0.942, 0.09],
  ];
  const unit = Math.min(beamW * 0.35, 182 * p);
  for (let i = 0; i < stops.length; i += 1) {
    const [fx, sz] = stops[i];
    drawBell(ctx, w * fx, beamY + 7 * p, unit * sz * 2.2, t, i);
  }
  ctx.restore();
}

function drawMeander(ctx, w, y, size, stroke, alpha) {
  ctx.save();
  ctx.strokeStyle = rgba(stroke, alpha);
  ctx.lineWidth = Math.max(1.2, size * 0.09);
  ctx.lineJoin = 'miter';
  const step = size * 2.15;
  for (let x = -step; x < w + step; x += step) {
    const s = size;
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.42);
    ctx.lineTo(x, y - s * 0.42);
    ctx.lineTo(x + s * 0.52, y - s * 0.42);
    ctx.lineTo(x + s * 0.52, y + s * 0.22);
    ctx.lineTo(x + s * 0.2, y + s * 0.22);
    ctx.lineTo(x + s * 0.2, y - s * 0.14);
    ctx.lineTo(x + s * 0.32, y - s * 0.14);
    ctx.moveTo(x + s * 0.52, y + s * 0.42);
    ctx.lineTo(x + s, y + s * 0.42);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEmbers(ctx, w, h, G, B, t, p) {
  ctx.save();
  for (let i = 0; i < 46; i += 1) {
    const seed = i * 3.13 + 5;
    const baseX = w * (0.07 + hash(seed) * 0.37);
    const span = h - G + 150;
    const life = mod(t * (0.028 + hash(seed + 4) * 0.04) + hash(seed + 8), 1);
    const px = baseX + Math.sin(t * 0.7 + i) * (10 + life * 26) + (hash(seed + 12) - 0.5) * 30;
    const py = G + 26 - life * span;
    const a = (1 - life) * (0.3 + hash(seed + 16) * 0.58);
    const r = (1.1 + hash(seed + 20) * 2.5) * p * (1 - life * 0.25);
    glow(ctx, px, py, r * 7, '#ff9745', a * 0.55);
    ctx.globalAlpha = a;
    ctx.fillStyle = i % 4 === 0 ? '#fff0c2' : '#ffbd70';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function paintBronze(ctx, w, h, t, local, L) {
  const H = L.horizon;
  const G = L.ground;
  const B = L.baseline;
  const p = clamp(w / 1440, 0.62, 1.2);
  const gap = G - H;

  fillSky(ctx, w, h, [
    [0, '#07100e'],
    [0.26, '#12201b'],
    [0.48, '#2e2a1e'],
    [0.68, '#5a4028'],
    [0.82, '#8e5b33'],
    [0.93, '#c27d44'],
    [1, '#dda35e'],
  ], H * 1.12);

  stars(ctx, w, h, { count: w < 600 ? 22 : 42, seed: 4.2, t, maxY: H * 0.46, color: '#f3d9ae', maxAlpha: 0.36, size: 1.1 });

  // 炉火般的太阳
  const sunX = w * 0.72;
  const sunY = H * 0.78;
  const sunR = clamp(Math.min(w, h) * 0.08, 26, 84);
  drawSun(ctx, sunX, sunY, sunR, {
    glowColor: '#ffa554',
    glowAlpha: 0.92,
    glowSize: 7.4,
    top: '#fff0c8',
    bottom: '#e38745',
    ring: '#ffe6ad',
    ringAlpha: 0.3,
  });

  // 烟柱
  drawSmoke(ctx, w * 0.31, G + 10, h * 0.43, t, 0.048, '#c9a27a');
  drawSmoke(ctx, w * 0.47, H + 46, h * 0.36, t, 0.032, '#b58e68');

  // 远山
  ridge(ctx, w, h, {
    baseY: H + 4,
    amp: H * 0.16,
    seed: 7.6,
    color: '#243028',
    points: 26,
    shift: -local * w * 0.02,
    rim: '#d69858',
    rimAlpha: 0.22,
    rimWidth: 1.5,
  });
  ridge(ctx, w, h, {
    baseY: H + 38,
    amp: H * 0.1,
    seed: 2.8,
    color: '#141c17',
    points: 22,
    shift: -local * w * 0.03,
    rim: '#d19a62',
    rimAlpha: 0.2,
    rimWidth: 1.3,
  });

  // 远处作坊火光
  for (const fx of [0.39, 0.59, 0.64]) {
    const x = w * fx;
    const y = H + 24 + hash(fx * 90) * 18;
    glow(ctx, x, y, 46 * p, '#ff8a3c', 0.3 + 0.06 * Math.sin(t * 2 + fx * 30));
    glow(ctx, x, y, 14 * p, '#ffd183', 0.45);
  }

  mistBand(ctx, w * 0.5, H + 38, w * 1.25, H * 0.1, '#d39b65', 0.28);

  // 甲骨星图
  drawOracleField(ctx, w, h, t, p);

  // 地面
  ctx.fillStyle = linearGradient(ctx, 0, G - 20, 0, h, [
    [0, '#4b3524'],
    [0.3, '#31231a'],
    [0.72, '#1b1511'],
    [1, '#0b0b09'],
  ]);
  ctx.fillRect(0, G - 6, w, h - G + 8);
  // 地面受光带
  ctx.fillStyle = linearGradient(ctx, 0, G, 0, G + 90 * p, [[0, rgba('#f0ad65', 0.26)], [1, rgba('#f0ad65', 0)]]);
  ctx.fillRect(0, G, w, 70 * p);
  drawMeander(ctx, w, B + 42, 15 * p, '#d8a566', 0.18);
  drawMeander(ctx, w, B + 68, 15 * p, '#d8a566', 0.07);

  // 地面碎屑与砂砾
  ctx.save();
  for (let i = 0; i < 65; i += 1) {
    const px = hash(i * 2.33 + 9) * w;
    const py = G + 8 + hash(i * 4.19 + 3) * (h - G - 10);
    ctx.fillStyle = rgba(i % 3 === 0 ? '#c28f58' : '#060706', 0.14 + hash(i + 6) * 0.16);
    ctx.beginPath();
    ctx.ellipse(px, py, (1.2 + hash(i + 2) * 3.2) * p, (0.8 + hash(i + 4) * 1.2) * p, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // 大鼎与背后的炉火反光
  glow(ctx, w * 0.18, B - 92 * p, 230 * p, '#ff9c4f', 0.13);
  drawDing(ctx, w * 0.205, B + 30, p * 1.08, t);

  // 编钟
  drawBellRack(ctx, w, h, t, p);

  // 炉火前地面余烬
  softEllipse(ctx, w * 0.2, B + 30, 240 * p, 32 * p, '#ff8a3c', 0.08 + Math.sin(t * 1.7) * 0.02);

  drawEmbers(ctx, w, h, G, B, t, p);
}
