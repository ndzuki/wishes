import * as THREE from 'three';

function makeCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

function finalize(canvas, { repeat = false } = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
  }
  texture.needsUpdate = true;
  return texture;
}

function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function drawStar(ctx, x, y, points, outer, inner, rotation = 0) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const a = rotation + (i * Math.PI) / points;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawRosette(ctx, x, y, radius, petals = 6, rotation = 0) {
  for (let i = 0; i < petals; i += 1) {
    const a = rotation + (i * Math.PI * 2) / petals;
    ctx.beginPath();
    ctx.ellipse(
      x + Math.cos(a) * radius * 0.52,
      y + Math.sin(a) * radius * 0.52,
      radius * 0.46,
      radius * 0.2,
      a,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.16, 0, Math.PI * 2);
  ctx.stroke();
}

const GOLD_RGB = '232, 188, 116';

/** 月轮背板：青绿珐琅底上的占星盘刻纹、星回与日芒。 */
export function createHaloTexture() {
  const size = 2048;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const c = size / 2;
  const gold = (a) => `rgba(${GOLD_RGB}, ${a})`;
  const rand = rng(7);

  const base = ctx.createRadialGradient(c * 0.84, c * 0.7, 60, c, c, c * 1.08);
  base.addColorStop(0, '#124650');
  base.addColorStop(0.28, '#0c333c');
  base.addColorStop(0.64, '#062028');
  base.addColorStop(1, '#020c10');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // 不均匀的矿物釉面肌理。
  for (let i = 0; i < 170; i += 1) {
    const x = c + (rand() - 0.5) * size;
    const y = c + (rand() - 0.5) * size;
    const r = 90 + rand() * 280;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const tone = rand() > 0.5 ? '90, 190, 196' : '0, 8, 12';
    g.addColorStop(0, `rgba(${tone}, ${0.018 + rand() * 0.03})`);
    g.addColorStop(1, `rgba(${tone}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 斜向的玻璃高光。
  const sheen = ctx.createLinearGradient(0, 0, size, size);
  sheen.addColorStop(0.18, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.42, 'rgba(210,240,235,0.055)');
  sheen.addColorStop(0.58, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(c, c);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const ring = (r, width, alpha) => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = gold(alpha);
    ctx.lineWidth = width;
    ctx.stroke();
  };

  // 外沿鎏金同心环。
  ctx.shadowColor = 'rgba(255, 196, 105, 0.5)';
  ctx.shadowBlur = 24;
  ring(1004, 11, 0.94);
  ctx.shadowBlur = 0;
  ring(978, 2.5, 0.6);
  ring(956, 1.4, 0.4);
  ring(918, 3.5, 0.56);

  // 刻度细密地排成一圈。
  for (let i = 0; i < 96; i += 1) {
    const a = (i / 96) * Math.PI * 2;
    const major = i % 8 === 0;
    const mid = i % 4 === 0;
    const r0 = major ? 930 : mid ? 942 : 950;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * 966, Math.sin(a) * 966);
    ctx.strokeStyle = gold(major ? 0.78 : 0.44);
    ctx.lineWidth = major ? 4 : 2;
    ctx.stroke();
  }

  // 交织的绳结带。
  for (let strand = 0; strand < 2; strand += 1) {
    ctx.beginPath();
    for (let i = 0; i <= 220; i += 1) {
      const a = (i / 220) * Math.PI * 2;
      const r = 896 + Math.sin(a * 48 + strand * Math.PI) * 13;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = gold(strand === 0 ? 0.46 : 0.28);
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  ring(866, 2, 0.42);
  ring(776, 2, 0.38);
  ring(756, 6, 0.46);

  // 十二枚八芒星，像占星盘上的黄道标记。
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const r = 822;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    drawStar(ctx, x, y, 8, 27, 7, a);
    ctx.fillStyle = gold(0.7);
    ctx.fill();
    ctx.strokeStyle = gold(0.4);
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // 星与星之间的小珍珠。
  for (let i = 0; i < 36; i += 1) {
    const a = (i / 36) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 822, Math.sin(a) * 822, i % 3 === 0 ? 6 : 3.5, 0, Math.PI * 2);
    ctx.fillStyle = gold(i % 3 === 0 ? 0.7 : 0.42);
    ctx.fill();
  }

  // 花瓣回纹环。
  for (let i = 0; i < 36; i += 1) {
    const a = (i / 36) * Math.PI * 2;
    const x = Math.cos(a) * 660;
    const y = Math.sin(a) * 660;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(-32, 0);
    ctx.bezierCurveTo(-24, -46, 24, -46, 32, 0);
    ctx.bezierCurveTo(24, 22, -24, 22, -32, 0);
    ctx.strokeStyle = gold(i % 2 === 0 ? 0.5 : 0.28);
    ctx.lineWidth = i % 2 === 0 ? 3.5 : 2;
    ctx.stroke();
    ctx.restore();
  }
  ring(602, 2, 0.34);
  ring(562, 4, 0.4);

  // 日芒：内圈向外发散，长短相间。
  const rayCount = 40;
  for (let i = 0; i < rayCount; i += 1) {
    const a = (i / rayCount) * Math.PI * 2;
    const long = i % 2 === 0;
    const r0 = 305;
    const r1 = long ? 536 : 470;
    const width = long ? 5 : 3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.strokeStyle = gold(long ? 0.34 : 0.2);
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(Math.cos(a) * (r1 + 12), Math.sin(a) * (r1 + 12), long ? 6 : 3.6, 0, Math.PI * 2);
    ctx.fillStyle = gold(long ? 0.6 : 0.36);
    ctx.fill();
  }

  // 中心星座图：点与细线隐在鹈鹕身后，转头时若隐若现。
  const constellation = [];
  for (let i = 0; i < 22; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * 255;
    constellation.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  ctx.strokeStyle = gold(0.3);
  ctx.lineWidth = 2;
  for (let i = 0; i < constellation.length - 1; i += 1) {
    if (i % 3 === 0) continue;
    ctx.beginPath();
    ctx.moveTo(constellation[i][0], constellation[i][1]);
    ctx.lineTo(constellation[i + 1][0], constellation[i + 1][1]);
    ctx.stroke();
  }
  for (const [x, y] of constellation) {
    ctx.beginPath();
    ctx.arc(x, y, 4.5 + rand() * 3, 0, Math.PI * 2);
    ctx.fillStyle = gold(0.5 + rand() * 0.3);
    ctx.fill();
  }
  ring(206, 1.5, 0.3);
  ring(112, 2.5, 0.35);

  // 细碎的金粉斑。
  for (let i = 0; i < 420; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * 990;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, rand() * 2.2 + 0.6, 0, Math.PI * 2);
    ctx.fillStyle = gold(0.12 + rand() * 0.42);
    ctx.fill();
  }

  ctx.restore();
  return finalize(canvas);
}

/** 圆形展台台面：青绿漆底上的金色星盘与缠枝花环。 */
export function createDaisTexture() {
  const size = 2048;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const c = size / 2;
  const gold = (a) => `rgba(${GOLD_RGB}, ${a})`;
  const rand = rng(19);

  const base = ctx.createRadialGradient(c * 0.86, c * 0.72, 80, c, c, c * 1.04);
  base.addColorStop(0, '#0f3540');
  base.addColorStop(0.42, '#0a2a32');
  base.addColorStop(0.8, '#051a20');
  base.addColorStop(1, '#020d11');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 120; i += 1) {
    const x = c + (rand() - 0.5) * size;
    const y = c + (rand() - 0.5) * size;
    const r = 120 + rand() * 260;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(88, 168, 176, ${0.02 + rand() * 0.03})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(c, c);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const ring = (r, width, alpha) => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = gold(alpha);
    ctx.lineWidth = width;
    ctx.stroke();
  };

  ctx.shadowColor = 'rgba(255, 190, 100, 0.45)';
  ctx.shadowBlur = 22;
  ring(1006, 10, 0.95);
  ctx.shadowBlur = 0;
  ring(982, 2.5, 0.55);

  // 编织滚边。
  for (let strand = 0; strand < 2; strand += 1) {
    ctx.beginPath();
    for (let i = 0; i <= 260; i += 1) {
      const a = (i / 260) * Math.PI * 2;
      const r = 946 + Math.sin(a * 58 + strand * Math.PI) * 15;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = gold(strand === 0 ? 0.52 : 0.3);
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  ring(900, 3, 0.5);
  ring(876, 1.5, 0.34);

  // 刻度。
  for (let i = 0; i < 120; i += 1) {
    const a = (i / 120) * Math.PI * 2;
    const major = i % 10 === 0;
    const r0 = major ? 894 : 910;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * 934, Math.sin(a) * 934);
    ctx.strokeStyle = gold(major ? 0.7 : 0.36);
    ctx.lineWidth = major ? 4 : 2;
    ctx.stroke();
  }

  // 缠枝花环：二十四组卷叶与珍珠。
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    const x = Math.cos(a) * 800;
    const y = Math.sin(a) * 800;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(-56, 0);
    ctx.bezierCurveTo(-34, 54, 24, 62, 56, 8);
    ctx.bezierCurveTo(28, -12, -18, -30, -56, 0);
    ctx.strokeStyle = gold(i % 2 === 0 ? 0.5 : 0.3);
    ctx.lineWidth = i % 2 === 0 ? 4 : 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(62, 8, 8, 0, Math.PI * 2);
    ctx.fillStyle = gold(0.52);
    ctx.fill();
    ctx.restore();
  }
  ring(698, 2, 0.4);
  ring(672, 4, 0.46);

  // 十六道罗盘主芒。
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2 + Math.PI / 16;
    const long = i % 2 === 0;
    const r0 = 232;
    const r1 = long ? 630 : 470;
    const spread = long ? 0.022 : 0.014;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - spread) * r0, Math.sin(a - spread) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.lineTo(Math.cos(a + spread) * r0, Math.sin(a + spread) * r0);
    ctx.closePath();
    ctx.fillStyle = gold(long ? 0.16 : 0.09);
    ctx.fill();
    ctx.strokeStyle = gold(long ? 0.55 : 0.34);
    ctx.lineWidth = long ? 2.6 : 1.8;
    ctx.stroke();
  }

  for (let i = 0; i < 32; i += 1) {
    const a = (i / 32) * Math.PI * 2;
    const long = i % 2 === 0;
    const r1 = long ? 610 : 500;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 160, Math.sin(a) * 160);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.strokeStyle = gold(long ? 0.3 : 0.16);
    ctx.lineWidth = long ? 2.4 : 1.5;
    ctx.stroke();
  }

  // 中心多芒星与花心。
  for (let layer = 0; layer < 2; layer += 1) {
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2 + layer * (Math.PI / 16);
      const r1 = layer === 0 ? 310 : 196;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.028) * 70, Math.sin(a - 0.028) * 70);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.lineTo(Math.cos(a + 0.028) * 70, Math.sin(a + 0.028) * 70);
      ctx.closePath();
      ctx.fillStyle = gold(layer === 0 ? 0.16 : 0.26);
      ctx.fill();
      ctx.strokeStyle = gold(0.5);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  ring(430, 1.5, 0.34);
  ring(400, 3, 0.4);
  drawRosette(ctx, 0, 0, 230, 8, 0);
  ctx.strokeStyle = gold(0.45);
  ctx.lineWidth = 3;
  ring(348, 2, 0.38);
  ring(120, 3, 0.5);
  ctx.beginPath();
  ctx.arc(0, 0, 54, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(3, 14, 17, 0.8)';
  ctx.fill();
  ctx.strokeStyle = gold(0.65);
  ctx.lineWidth = 4;
  ctx.stroke();

  // 沿环散布的花窗小星。
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2 + Math.PI / 24;
    const x = Math.cos(a) * 588;
    const y = Math.sin(a) * 588;
    drawStar(ctx, x, y, 4, 14, 3.6, a);
    ctx.fillStyle = gold(0.42);
    ctx.fill();
  }

  // 金粉。
  for (let i = 0; i < 360; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * 980;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, rand() * 2.1 + 0.5, 0, Math.PI * 2);
    ctx.fillStyle = gold(0.1 + rand() * 0.3);
    ctx.fill();
  }

  ctx.restore();
  return finalize(canvas);
}

/** 丝巾：青绿缎面、两侧金线、连续的小团花。 */
export function createScarfTexture() {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const gold = (a) => `rgba(${GOLD_RGB}, ${a})`;

  const base = ctx.createLinearGradient(0, 0, w, h);
  base.addColorStop(0, '#0c4b55');
  base.addColorStop(0.35, '#083740');
  base.addColorStop(0.65, '#0f5660');
  base.addColorStop(1, '#062b33');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  // 缎面纵向光带。
  for (let x = 0; x < w; x += 2) {
    const a = 0.035 + 0.05 * Math.sin((x / w) * Math.PI * 10);
    ctx.fillStyle = `rgba(170, 235, 230, ${Math.abs(a)})`;
    ctx.fillRect(x, 0, 2, h);
  }

  // 金边与回纹。
  ctx.fillStyle = gold(0.94);
  ctx.fillRect(0, 10, w, 7);
  ctx.fillRect(0, h - 17, w, 7);
  ctx.fillStyle = gold(0.52);
  ctx.fillRect(0, 24, w, 2.5);
  ctx.fillRect(0, h - 26.5, w, 2.5);

  for (let x = 32; x < w; x += 64) {
    ctx.beginPath();
    for (let i = 0; i <= 64; i += 1) {
      const y = 39 + Math.sin((i / 64) * Math.PI * 2) * 6;
      if (i === 0) ctx.moveTo(x + i - 32, y);
      else ctx.lineTo(x + i - 32, y);
    }
    ctx.strokeStyle = gold(0.46);
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // 连续团花。
  for (let x = 64; x < w; x += 128) {
    ctx.save();
    ctx.translate(x, h / 2);
    ctx.strokeStyle = gold(0.92);
    ctx.lineWidth = 4;
    drawRosette(ctx, 0, 0, 25, 8, 0);
    ctx.stroke();
    ctx.fillStyle = gold(0.9);
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    // 两侧小菱形。
    for (const dx of [-36, 36]) {
      ctx.beginPath();
      ctx.moveTo(dx, -8);
      ctx.lineTo(dx + 8, 0);
      ctx.lineTo(dx, 8);
      ctx.lineTo(dx - 8, 0);
      ctx.closePath();
      ctx.strokeStyle = gold(0.62);
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  const texture = finalize(canvas, { repeat: true });
  texture.repeat.set(2.2, 1);
  texture.offset.x = 0.1;
  return texture;
}

/** 柔光晕，用于灯笼、月轮外晕和镜头光斑。 */
export function createGlowTexture({
  size = 256,
  inner = 'rgba(255, 236, 200, 1)',
  middle = 'rgba(255, 186, 98, 0.42)',
  outer = 'rgba(255, 130, 40, 0.08)',
} = {}) {
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const c = size / 2;
  const gradient = ctx.createRadialGradient(c, c, 0, c, c, c);
  gradient.addColorStop(0, inner);
  gradient.addColorStop(0.28, middle);
  gradient.addColorStop(0.62, outer);
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** 柔和接触阴影。 */
export function createShadowTexture() {
  const size = 512;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const c = size / 2;
  const gradient = ctx.createRadialGradient(c, c, 0, c, c, c);
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  gradient.addColorStop(0.35, 'rgba(0, 0, 0, 0.46)');
  gradient.addColorStop(0.7, 'rgba(0, 0, 0, 0.14)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}
