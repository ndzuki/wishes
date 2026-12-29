/* ============================================================
 * 03-materials.js — 程序化纹样 + 珐琅描金材质库 + 金属/霓虹材质
 * 一切花纹都在运行时用 Canvas 2D 画出来，不依赖外部图片。
 * ============================================================ */

const GOLD_LINE = '#ffe6a3';   // 描金在颜色贴图里的“本体色”（最终颜色由金属反射决定）
const GOLD_DEEP = '#e9b24a';

// ---------- 平铺纹样（tileable），每个函数只负责画花纹 ----------

// 1) 大马士革团花：半错位排列的鸢尾花 + 侧卷草 + 菱形星点
function patDamask(ctx, W, H, c, lw) {
  ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const put = (cx, cy, s, fn) => {
    for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) {
      ctx.save(); ctx.translate(cx + ox, cy + oy); ctx.scale(s, s); fn(); ctx.restore();
    }
  };
  // 中心鸢尾 + 上下卷草
  const motifA = (scale) => {
    drawFleur(ctx, 0, 0, scale, 0);
    for (const sx of [-1, 1]) {
      ctx.save(); ctx.scale(sx, 1);
      drawScroll(ctx, scale * 0.34, scale * 0.5, scale * 0.62, 1, 1, 0.78, lw * 0.95);
      drawScroll(ctx, scale * 0.26, -scale * 0.52, scale * 0.5, 1, 1, 0.78, lw * 0.95);
      ctx.restore();
    }
  };
  // 半错位两列
  const u = Math.min(W, H);
  put(W * 0.25, H * 0.26, u * 0.21, () => motifA(1.1));
  put(W * 0.75, H * 0.76, u * 0.21, () => motifA(1.1));
  // 小花与菱形，填满交错位
  for (const [fx, fy, r] of [[0.75, 0.26, 0.075], [0.25, 0.76, 0.075]]) {
    put(W * fx, H * fy, u, () => { drawRosette(ctx, 0, 0, r, 8, false); ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, TAU); ctx.fill(); });
  }
  // 菱形连线格
  put(W * 0.75, H * 0.26, u, () => {
    ctx.lineWidth = lw / u * 1.1;
    drawLozenge(ctx, 0, 0, 0.2, 0.2);
    drawRosette(ctx, 0, 0, 0.07, 4, true);
  });
  put(W * 0.25, H * 0.76, u, () => {
    ctx.lineWidth = lw / u * 1.1;
    drawLozenge(ctx, 0, 0, 0.2, 0.2);
    drawRosette(ctx, 0, 0, 0.07, 4, true);
  });
  // 小圆点（珠点）
  for (const [fx, fy] of [[0.0, 0.0], [0.5, 0.0], [0.0, 0.5], [0.5, 0.5], [0.5, 0.26], [0, 0.26], [0.5, 0.76], [0, 0.76]]) {
    put(W * fx, H * fy, u, () => { ctx.beginPath(); ctx.arc(0, 0, 0.022, 0, TAU); ctx.fill(); });
  }
}

// 2) 波浪藤蔓：S 形连续藤 + 叶片 + 花苞（横向连续）
function patVine(ctx, W, H, c, lw) {
  ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const rows = 2;
  for (let r = 0; r < rows; r++) {
    const y0 = (r + 0.5) * H / rows;
    const dir = r % 2 === 0 ? 1 : -1;
    for (const ox of [-W, 0, W]) {
      // 主藤：正弦波
      ctx.lineWidth = lw;
      ctx.beginPath();
      for (let i = 0; i <= 64; i++) {
        const x = ox + (i / 64) * W;
        const y = y0 + Math.sin((i / 64) * TAU * 2) * (H / rows) * 0.26 * dir;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      // 藤上的螺旋卷须 + 叶
      for (let k = 0; k < 4; k++) {
        const fx = (k + 0.25) / 4;
        const x = ox + fx * W;
        const ph = fx * TAU * 2;
        const y = y0 + Math.sin(ph) * (H / rows) * 0.26 * dir;
        const up = Math.cos(ph) * dir > 0 ? 1 : -1;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1, up * dir);
        const s = (H / rows) * 0.36;
        ctx.save(); ctx.scale(1, -1); drawScroll(ctx, 0, 0, s * 0.8, 1, 1, 0.78, lw * 0.8); ctx.restore();
        // 叶
        ctx.beginPath();
        ctx.moveTo(-0.08 * W, 0);
        ctx.quadraticCurveTo(0.0, -s * 0.85, 0.1 * W * 0.25, -s * 0.2);
        ctx.quadraticCurveTo(0.0, -s * 0.3, -0.08 * W, 0);
        ctx.fill();
        ctx.restore();
      }
      // 花苞
      for (let k = 0; k < 4; k++) {
        const fx = (k + 0.75) / 4;
        const x = ox + fx * W;
        const ph = fx * TAU * 2;
        const y = y0 + Math.sin(ph) * (H / rows) * 0.26 * dir;
        const s = (H / rows) * 0.1;
        drawRosette(ctx, x, y, s, 6, true);
      }
    }
  }
}

// 3) 鱼鳞花瓣（连续扇形鳞片，横向错位半格）
function patScale(ctx, W, H, c, lw) {
  ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineCap = 'round';
  const cols = 4, rows = 4;
  const cw = W / cols, ch = H / rows;
  for (let r = -1; r <= rows; r++) {
    for (let k = -1; k <= cols; k++) {
      const cx = (k + (r % 2 === 0 ? 0 : 0.5)) * cw;
      const cy = r * ch;
      ctx.lineWidth = lw;
      ctx.beginPath(); ctx.arc(cx, cy, cw * 0.5, 0, Math.PI); ctx.stroke();
      ctx.lineWidth = lw * 0.7;
      ctx.beginPath(); ctx.arc(cx, cy, cw * 0.34, 0.2, Math.PI - 0.2); ctx.stroke();
      // 放射短线
      for (let i = -2; i <= 2; i++) {
        const a = Math.PI / 2 + i * 0.42;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * cw * 0.12, cy + Math.sin(a) * cw * 0.12);
        ctx.lineTo(cx + Math.cos(a) * cw * 0.3, cy + Math.sin(a) * cw * 0.3);
        ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(cx, cy + ch * 0.32, cw * 0.055, 0, TAU); ctx.fill();
    }
  }
}

// 4) 祥云卷：圆润的云头 + 拖尾，错位排列
function patCloud(ctx, W, H, c, lw) {
  ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const cloud = (s) => {
    ctx.lineWidth = lw / s;
    // 云头：三个相切的圆卷
    ctx.beginPath(); ctx.arc(0, 0, 0.5, Math.PI * 0.6, Math.PI * 2.1); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 0.28, Math.PI * 0.7, Math.PI * 2.2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 0.1, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(0.62, 0.12, 0.3, Math.PI * 1.05, Math.PI * 2.55); ctx.stroke();
    ctx.beginPath(); ctx.arc(0.66, 0.16, 0.13, 0.2, Math.PI * 1.8); ctx.stroke();
    ctx.beginPath(); ctx.arc(-0.56, 0.2, 0.24, Math.PI * 1.2, Math.PI * 2.5); ctx.stroke();
    // 拖尾
    ctx.beginPath();
    ctx.moveTo(0.92, 0.34);
    ctx.bezierCurveTo(1.3, 0.5, 1.5, 0.2, 1.9, 0.36);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-0.78, 0.36);
    ctx.bezierCurveTo(-1.1, 0.52, -1.3, 0.3, -1.6, 0.42);
    ctx.stroke();
  };
  const u = Math.min(W, H) / 4;
  const items = [[0.22, 0.28, 1], [0.72, 0.78, 0.92], [0.72, 0.28, 0.62], [0.22, 0.78, 0.62]];
  for (const [fx, fy, s] of items) {
    for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) {
      ctx.save(); ctx.translate(fx * W + ox, fy * H + oy); ctx.scale(u * s * 0.9, u * s * 0.9);
      cloud(1);
      ctx.restore();
    }
  }
}

// 5) 蔓草格：菱形网格 + 每个格子里的四瓣花和角花（密而细，适合小件）
function patTrellis(ctx, W, H, c, lw) {
  ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const n = 4, cw = W / n, ch = H / n;
  ctx.lineWidth = lw * 0.8;
  for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) {
    for (let i = -1; i <= n; i++) {
      ctx.beginPath(); ctx.moveTo(ox + i * cw, oy - ch); ctx.lineTo(ox + (i + n) * cw, oy + H + ch); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ox + i * cw, oy + H + ch); ctx.lineTo(ox + (i + n) * cw, oy - ch); ctx.stroke();
    }
  }
  const u = Math.min(W, H), s = cw * 0.7071;
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) {
    const cx = (k + 0.5) * cw, cy = (r + 0.5) * ch;
    const dark = (r + k) % 2 === 0;
    for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) {
      ctx.save(); ctx.translate(cx + ox, cy + oy);
      if (dark) {
        drawRosette(ctx, 0, 0, s * 0.28, 8, false);
        ctx.beginPath(); ctx.arc(0, 0, s * 0.08, 0, TAU); ctx.fill();
      } else {
        drawRosette(ctx, 0, 0, s * 0.2, 4, true);
      }
      ctx.restore();
      // 角花（顶点）
      ctx.save(); ctx.translate(ox + k * cw, oy + r * ch);
      ctx.beginPath(); ctx.arc(0, 0, s * 0.075, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }
}

// 6) 放射团花：给轮盘/金牌用的圆盘纹（不平铺，直接画满正方形）
function drawRadialMedallion(ctx, W, H, c, lw, opts = {}) {
  const cx = W / 2, cy = H / 2, R = W * 0.5;
  ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const ring = (r, w) => { ctx.lineWidth = w; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke(); };
  ctx.lineWidth = lw * 2; ring(R * 0.965, lw * 2.2);
  ring(R * 0.915, lw * 0.8);
  // 珠圈
  for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * R * 0.94, cy + Math.sin(a) * R * 0.94, R * 0.011, 0, TAU); ctx.fill(); }
  ring(R * 0.86, lw * 0.8);
  // 大花瓣圈（24 瓣）
  const petals = opts.petals || 24;
  for (let i = 0; i < petals; i++) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate((i / petals) * TAU);
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(0, -R * 0.5);
    ctx.bezierCurveTo(-R * 0.1, -R * 0.6, -R * 0.1, -R * 0.84, 0, -R * 0.85);
    ctx.bezierCurveTo(R * 0.1, -R * 0.84, R * 0.1, -R * 0.6, 0, -R * 0.5);
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -R * 0.55); ctx.lineTo(0, -R * 0.79); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -R * 0.82, R * 0.012, 0, TAU); ctx.fill();
    // 花瓣间小叶
    ctx.rotate(Math.PI / petals);
    ctx.beginPath();
    ctx.moveTo(0, -R * 0.52);
    ctx.quadraticCurveTo(R * 0.035, -R * 0.62, 0, -R * 0.72);
    ctx.quadraticCurveTo(-R * 0.035, -R * 0.62, 0, -R * 0.52);
    ctx.fill();
    ctx.restore();
  }
  ring(R * 0.5, lw * 1.4); ring(R * 0.455, lw * 0.7);
  // 内圈卷草（只画在左右两侧，保留中间给徽章）
  if (opts.innerScroll !== false) {
    for (let i = 0; i < 12; i++) {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate((i / 12) * TAU + Math.PI / 12);
      if (opts.leaveWindow) { ctx.restore(); continue; }
      ctx.scale(1, 1);
      ctx.translate(0, -R * 0.36);
      ctx.scale(R * 0.14, R * 0.14);
      drawScroll(ctx, -1.0, 0.3, 1.0, 1, 1, 0.78, lw * 0.85);
      drawScroll(ctx, 1.0, 0.3, 1.0, 1, -1, 0.78, lw * 0.85);
      ctx.restore();
    }
  }
  ring(R * 0.2, lw * 1.2);
  drawRosette(ctx, cx, cy, R * 0.16, 8, false);
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.045, 0, TAU); ctx.fill();
}

// ---------- 珐琅描金材质工厂 ----------
// 返回 { material, dispose }。
// opts: { colorA, colorB, pattern, repeat:[u,v], size, lw, metalRough, normalStrength, clearcoat, iridescence, emissive }
function makeEnamel(opts) {
  const size = opts.size || 512;
  const repeat = opts.repeat || [1, 1];
  const pat = opts.pattern;
  const lw = opts.lw || Math.max(2, size * 0.0055);
  const density = opts.density || 1; // 纹样铺几个周期（画在贴图里重复，而不是纹理 repeat，这样法线贴图也有）
  const lineCol = opts.line || GOLD_LINE;
  const drawPattern = (ctx, color, lineW) => {
    for (let ix = 0; ix < density; ix++) for (let iy = 0; iy < density; iy++) {
      ctx.save();
      ctx.translate((ix / density) * size, (iy / density) * size);
      ctx.scale(1 / density, 1 / density);
      pat(ctx, size, size, color, lineW * density);
      ctx.restore();
    }
  };

  // 1) 颜色贴图：珐琅底色（带渐变与浅浮雕暗纹） + 金线
  tick('enamel-color ' + (opts.tag || opts.pattern.name));
  const colorTex = canvasTexture(size, size, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, size * 0.25, size);
    g.addColorStop(0, opts.colorA);
    g.addColorStop(1, opts.colorB);
    ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
    if (opts.shading) opts.shading(ctx, size);
    if (opts.texture2d) opts.texture2d(ctx, size);
    ctx.save(); ctx.globalAlpha = 0.28; drawPattern(ctx, opts.shadow || '#000000', lw * 1.5); ctx.restore();
    drawPattern(ctx, lineCol, lw);
    if (opts.post) opts.post(ctx, size);
  }, { repeat });

  // 2) 金属度/粗糙度贴图：G=粗糙度 B=金属度（R 用于环境光遮蔽）
  const mrTex = canvasTexture(opts.mrSize || 256, opts.mrSize || 256, (ctx, W, H) => {
    // 珐琅：半哑、非金属 → B=0；金线：镜面金属 → B=1, G 很低
    const rough = opts.enamelRough ?? 0.5;
    const lineRough = opts.lineRough ?? 0.2;
    const lineMetal = opts.plainMetal ? 0 : 1;
    ctx.fillStyle = `rgb(255,${Math.round(rough * 255)},0)`;
    ctx.fillRect(0, 0, W, H);
    if (!opts.plainMetal) {
      ctx.save();
      ctx.scale(W / size, H / size);
      const st = `rgb(160,${Math.round(lineRough * 255)},${Math.round(lineMetal * 255)})`;
      ctx.fillStyle = ctx.strokeStyle = st;
      for (let ix = 0; ix < density; ix++) for (let iy = 0; iy < density; iy++) {
        ctx.save();
        ctx.translate((ix / density) * size, (iy / density) * size);
        ctx.scale(1 / density, 1 / density);
        pat(ctx, st, lw * 1.1);
        ctx.restore();
      }
      ctx.restore();
    }
  }, { linear: true, repeat });

  tick('enamel-mr ' + (opts.tag || opts.pattern.name));
  // 3) 高度 → 法线（金线略微凸起）
  const hCanvas = document.createElement('canvas');
  hCanvas.width = hCanvas.height = opts.normalSize || 256;
  const hctx = hCanvas.getContext('2d');
  hctx.fillStyle = '#000'; hctx.fillRect(0, 0, hCanvas.width, hCanvas.height);
  hctx.save();
  hctx.scale(hCanvas.width / size, hCanvas.height / size);
  for (let ix = 0; ix < density; ix++) for (let iy = 0; iy < density; iy++) {
    hctx.save();
    hctx.translate((ix / density) * size, (iy / density) * size);
    hctx.scale(1 / density, 1 / density);
    pat(hctx, '#ffffff', lw * 1.25);
    hctx.restore();
  }
  hctx.restore();
  const normalTex = heightToNormal(hCanvas, opts.normalStrength || 4.0);
  normalTex.wrapS = normalTex.wrapT = THREE.RepeatWrapping;
  normalTex.repeat.set(repeat[0], repeat[1]);

  tick('enamel-normal ' + (opts.tag || opts.pattern.name));
  const m = new THREE.MeshPhysicalMaterial({
    map: colorTex,
    metalnessMap: mrTex,
    roughnessMap: mrTex,
    metalness: 1.0,
    roughness: 1.0,
    normalMap: normalTex,
    normalScale: new THREE.Vector2(opts.normalScale || 0.9, opts.normalScale || 0.9),
    clearcoat: opts.clearcoat ?? 0.5,
    clearcoatRoughness: opts.clearcoatRoughness ?? 0.12,
    envMapIntensity: opts.envMapIntensity ?? 0.9,
    side: opts.side ?? THREE.FrontSide,
  });
  if (opts.emissive) { m.emissive = new THREE.Color(opts.emissive); m.emissiveIntensity = opts.emissiveIntensity ?? 0.35; m.emissiveMap = colorTex; }
  return m;
}

// 纯金材质（不同打磨程度）
function makeGold(kind = 'polished', envInt = 1.25) {
  const P = {
    polished: { color: 0xe3a036, metalness: 1, roughness: 0.17, envMapIntensity: envInt },
    satin: { color: 0xcf922e, metalness: 1, roughness: 0.3, envMapIntensity: envInt },
    antique: { color: 0xb07824, metalness: 1, roughness: 0.42, envMapIntensity: envInt },
    rose: { color: 0xe29056, metalness: 1, roughness: 0.22, envMapIntensity: envInt },
    dark: { color: 0x74501a, metalness: 1, roughness: 0.4, envMapIntensity: envInt },
  }[kind];
  return new THREE.MeshPhysicalMaterial(P);
}
// 珐琅素色材质（Voronoi 锤纹彩玻璃，用于尾灯等）
function makeCrystal(color, emissive = 0x000000, emissiveIntensity = 0) {
  const m = new THREE.MeshPhysicalMaterial({
    color, metalness: 0.1, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04,
    envMapIntensity: 1.4, emissive, emissiveIntensity, flatShading: true,
  });
  return m;
}

// ---------- 轮盘镂空描金纹理（圆盘正交投影贴图，用作 alphaMap + map） ----------
function makeWheelDiscTextures(size = 1024) {
  // 绘制一个 0..1 坐标（x 向右，y 向上）的绘图器
  const make = (draw) => {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const ctx = c.getContext('2d');
    // 把坐标系变成：原点中心，半径 0.5 → size/2，y 向上
    ctx.translate(size / 2, size / 2); ctx.scale(size, -size);
    draw(ctx);
    return c;
  };
  const strokeCircle = (ctx, r, w) => { ctx.lineWidth = w; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); };
  const spokes = (ctx, color, lw, n, r0, r1, wFn) => {
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      ctx.save(); ctx.rotate((i / n) * TAU);
      ctx.lineWidth = lw;
      // 弯曲辐条（像花瓣一样向外张开）
      ctx.beginPath();
      ctx.moveTo(-0.05, -r0);
      ctx.bezierCurveTo(-0.02, -(r0 + (r1 - r0) * 0.45), wFn ? -wFn : -0.07, -(r0 + (r1 - r0) * 0.75), 0.0, -r1);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0.05, -r0);
      ctx.bezierCurveTo(0.02, -(r0 + (r1 - r0) * 0.45), wFn ? wFn : 0.07, -(r0 + (r1 - r0) * 0.75), 0.0, -r1);
      ctx.stroke();
      // 辐条间的卷草
      ctx.rotate(Math.PI / n);
      ctx.save(); ctx.translate(0, -(r0 + r1) * 0.5 - 0.02); ctx.scale(0.1, 0.1);
      // 卷草向圆心方向（+y）生长，因此在翻转坐标系里先绕原点转 180°
      ctx.rotate(Math.PI);
      drawScroll(ctx, -0.9, 0.5, 0.9, 1, 1, 0.78, size * 0.0075);
      drawScroll(ctx, 0.9, 0.5, 0.9, 1, -1, 0.78, size * 0.0075);
      ctx.restore();
      ctx.beginPath(); ctx.arc(0, -(r0 + r1) * 0.5 + 0.012, 0.012, 0, TAU); ctx.fill();
      ctx.restore();
    }
  };
  // A：实心盘贴图（颜色 + 法线用）—— 深底描金
  const colorCanvas = make((ctx) => {
    const g = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 0.5);
    g.addColorStop(0, '#3a0f1c'); g.addColorStop(0.55, '#1d0710'); g.addColorStop(1, '#12040a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 0.5, 0, TAU); ctx.fill();
    const gold = GOLD_LINE;
    ctx.strokeStyle = gold; ctx.lineWidth = 0.007; ctx.lineJoin = 'round';
    // 同心金环
    for (const [r, w] of [[0.495, 0.022], [0.455, 0.006], [0.39, 0.01], [0.27, 0.008], [0.2, 0.012], [0.12, 0.006]]) { ctx.strokeStyle = gold; strokeCircle(ctx, r, w); }
    // 珠圈
    ctx.fillStyle = gold;
    for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU; ctx.beginPath(); ctx.arc(Math.cos(a) * 0.422, Math.sin(a) * 0.422, 0.011, 0, TAU); ctx.fill(); }
    for (let i = 0; i < 24; i++) { const a = ((i + 0.5) / 24) * TAU; ctx.beginPath(); ctx.arc(Math.cos(a) * 0.33, Math.sin(a) * 0.33, 0.014, 0, TAU); ctx.fill(); }
    // 28 片大花瓣（外圈）
    const petals = 28;
    for (let i = 0; i < petals; i++) {
      ctx.save(); ctx.rotate((i / petals) * TAU);
      ctx.strokeStyle = gold; ctx.lineWidth = 0.007; ctx.beginPath();
      ctx.moveTo(0, -0.28); ctx.quadraticCurveTo(-0.07, -0.34, 0, -0.385); ctx.quadraticCurveTo(0.07, -0.34, 0, -0.28); ctx.stroke();
      ctx.lineWidth = 0.004; ctx.beginPath(); ctx.moveTo(0, -0.31); ctx.lineTo(0, -0.37); ctx.stroke();
      ctx.fillStyle = gold; ctx.beginPath(); ctx.arc(0, -0.3, 0.008, 0, TAU); ctx.fill();
      ctx.restore();
    }
    spokes(ctx, gold, 0.007, 14, 0.125, 0.265, 0.055);
    // 中心花
    ctx.strokeStyle = gold;
    drawRosette(ctx, 0, 0, 0.11, 12, false);
    ctx.fillStyle = gold; ctx.beginPath(); ctx.arc(0, 0, 0.03, 0, TAU); ctx.fill();
  });
  // 把向下为正的坐标系里画的“花”翻正：上面 drawRosette/drawScroll 在 y 翻转后只是上下镜像，对称图案无影响。
  // B：alpha 贴图（白=保留实体，黑=镂空）—— 镂空部分让背景透出来
  const alphaCanvas = make((ctx) => {
    ctx.fillStyle = '#000'; ctx.fillRect(-0.5, -0.5, 1, 1);
    const w = '#ffffff';
    // 外箍 + 内盘 + 辐条 + 卷草，全部为实体
    ctx.fillStyle = w; ctx.strokeStyle = w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, 0.5, 0, TAU); ctx.arc(0, 0, 0.455, 0, TAU, true); ctx.fill('evenodd');
    ctx.beginPath(); ctx.arc(0, 0, 0.285, 0, TAU); ctx.arc(0, 0, 0.255, 0, TAU, true); ctx.fill('evenodd');
    ctx.beginPath(); ctx.arc(0, 0, 0.13, 0, TAU); ctx.fill();
    // 14 根主辐条
    spokeFill(ctx, 14, 0.125, 0.27, 0.016, 0.03);
    // 主辐条之间的 28 根细辐条（花丝）
    spokeFill(ctx, 28, 0.13, 0.262, 0.007, 0.008, Math.PI / 28);
    // 辐条间的描金卷草实体
    for (let i = 0; i < 14; i++) {
      ctx.save(); ctx.rotate(((i + 0.5) / 14) * TAU);
      ctx.save(); ctx.translate(0, -0.208); ctx.scale(0.075, 0.075);
      ctx.rotate(Math.PI);
      drawScroll(ctx, -0.95, 0.55, 1.0, 1, 1, 0.78, size * 0.0085); drawScroll(ctx, 0.95, 0.55, 1.0, 1, -1, 0.78, size * 0.0085);
      ctx.restore();
      ctx.restore();
    }
  });
  function spokeFill(ctx, n, r0, r1, w0, w1, offset = 0) {
    for (let i = 0; i < n; i++) {
      ctx.save(); ctx.rotate((i / n) * TAU + offset);
      ctx.beginPath();
      ctx.moveTo(-w0 * 0.5, -r0); ctx.lineTo(w0 * 0.5, -r0); ctx.lineTo(w1 * 0.5, -r1); ctx.lineTo(-w1 * 0.5, -r1); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.encoding = THREE.sRGBEncoding; colorTex.anisotropy = 4;
  const alphaTex = new THREE.CanvasTexture(alphaCanvas);
  alphaTex.anisotropy = 4;
  return { colorTex, alphaTex };
}
