(function () {
  'use strict';

  const TAU = Math.PI * 2;

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function rgba(hex, alpha) {
    if (!hex) return 'rgba(0,0,0,0)';
    if (hex.startsWith('rgb')) return hex;
    const h = hex.replace('#', '');
    const full = h.length === 3 ? h.split('').map(function (c) { return c + c; }).join('') : h;
    const n = parseInt(full, 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }

  function shade(hex, amount) {
    const h = hex.replace('#', '');
    const n = parseInt(h, 16);
    let r = (n >> 16) & 255;
    let g = (n >> 8) & 255;
    let b = n & 255;
    if (amount < 0) {
      r = Math.round(r * (1 + amount));
      g = Math.round(g * (1 + amount));
      b = Math.round(b * (1 + amount));
    } else {
      r = Math.round(r + (255 - r) * amount);
      g = Math.round(g + (255 - g) * amount);
      b = Math.round(b + (255 - b) * amount);
    }
    return '#' + [r, g, b].map(function (v) { return clamp(v, 0, 255).toString(16).padStart(2, '0'); }).join('');
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  function layout(w, h) {
    const mobile = w < 700;
    const groundY = h * (mobile ? 0.58 : 0.70);
    const roadCenter = h * (mobile ? 0.68 : 0.845);
    return {
      w: w,
      h: h,
      mobile: mobile,
      groundY: groundY,
      roadCenter: roadCenter,
      landBase: groundY + (roadCenter - groundY) * 0.52,
      scale: clamp(h / 900, 0.65, 1.35) * (mobile ? 0.84 : 1)
    };
  }

  /* ------------------------------------------------------------------ */
  /* Sky, mountains, ground                                             */
  /* ------------------------------------------------------------------ */

  function drawSky(ctx, w, h, L, era, t) {
    const P = era.palette;
    const g = ctx.createLinearGradient(0, 0, 0, L.groundY + h * 0.05);
    g.addColorStop(0, P.sky[0]);
    g.addColorStop(0.55, P.sky[1]);
    g.addColorStop(1, P.sky[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, L.groundY + h * 0.08);

    if (era.stars) {
      const rng = mulberry32(era.id.length * 977 + 31);
      for (let i = 0; i < 95; i++) {
        const x = rng() * w;
        const y = rng() * L.groundY * 0.66;
        const r = 0.5 + rng() * 1.25;
        const tw = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * (0.5 + rng()) + i));
        ctx.globalAlpha = 0.3 + tw * 0.6 * (1 - y / (L.groundY * 1.1));
        ctx.fillStyle = '#fff3cf';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    const sunX = w * (L.mobile ? 0.72 : 0.73);
    const sunY = h * (L.mobile ? 0.35 : 0.22);
    const sunR = Math.min(w, h) * (era.id === 'dawn' ? 0.072 : 0.048);
    const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.3, sunX, sunY, sunR * 4.6);
    glow.addColorStop(0, P.sunGlow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - sunR * 5, sunY - sunR * 5, sunR * 10, sunR * 10);
    ctx.fillStyle = P.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, TAU);
    ctx.fill();

    // Soft halo rings
    ctx.strokeStyle = rgba(P.sun, 0.16);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR * 1.35, 0, TAU);
    ctx.stroke();

    drawClouds(ctx, w, h, L, era, t);
  }

  function drawClouds(ctx, w, h, L, era, t) {
    const P = era.palette;
    const rng = mulberry32(era.no.charCodeAt(1) * 713 + 17);
    const count = L.mobile ? 4 : 7;
    ctx.save();
    for (let i = 0; i < count; i++) {
      const baseX = rng() * (w + 340) - 170;
      const y = h * (0.11 + rng() * 0.31);
      const s = (L.mobile ? 0.55 : 0.7) + rng() * 0.8;
      const alpha = 0.07 + rng() * 0.12;
      const drift = (t * (4 + rng() * 7) + i * 40) % (w + 440);
      drawCloud(ctx, baseX - drift, y, s, P.sun, alpha);
    }
    ctx.restore();
  }

  function drawCloud(ctx, x, y, s, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = rgba(color, alpha);
    ctx.beginPath();
    ctx.moveTo(-90, 8);
    ctx.bezierCurveTo(-120, 8, -128, -22, -98, -26);
    ctx.bezierCurveTo(-86, -54, -44, -58, -28, -34);
    ctx.bezierCurveTo(-10, -68, 42, -64, 56, -28);
    ctx.bezierCurveTo(84, -32, 104, -12, 96, 8);
    ctx.bezierCurveTo(58, 18, -48, 18, -90, 8);
    ctx.closePath();
    ctx.fill();
    // trailing ribbon
    ctx.fillStyle = rgba(color, alpha * 0.55);
    ctx.beginPath();
    ctx.moveTo(52, 2);
    ctx.bezierCurveTo(124, -8, 196, 6, 258, -4);
    ctx.bezierCurveTo(196, 20, 120, 18, 54, 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawRidges(ctx, w, h, L, era) {
    const P = era.palette;
    drawRidge(ctx, w, h, L, L.groundY + 14, h * 0.19, P.far, 0.56, 4, 1, 0);
    drawRidge(ctx, w, h, L, L.groundY + 25, h * 0.14, P.mid, 0.72, 9, 1, 2);
    drawRidge(ctx, w, h, L, L.groundY + 42, h * 0.085, P.near, 0.82, 17, 1, 4);

    const haze = ctx.createLinearGradient(0, L.groundY - h * 0.22, 0, L.groundY + h * 0.02);
    haze.addColorStop(0, 'rgba(255,255,255,0)');
    haze.addColorStop(1, P.mist);
    ctx.fillStyle = haze;
    ctx.fillRect(0, L.groundY - h * 0.22, w, h * 0.24);
  }

  function drawRidge(ctx, w, h, L, baseY, amp, color, alpha, seed, speed, offset) {
    const rng = mulberry32(seed * 211 + 7);
    const p = [rng() * TAU, rng() * TAU, rng() * TAU, rng() * TAU];
    const step = Math.max(8, w / 100);
    ctx.beginPath();
    ctx.moveTo(-step, baseY + amp);
    for (let x = -step; x <= w + step; x += step) {
      const u = x / w;
      const n =
        Math.sin(u * 5.4 + p[0]) * 0.5 +
        Math.sin(u * 12.3 + p[1]) * 0.27 +
        Math.sin(u * 25.1 + p[2]) * 0.14 +
        Math.sin(u * 47 + p[3]) * 0.07;
      const y = baseY - amp * (0.38 + 0.42 * n) - Math.sin(u * 2.2 + offset) * amp * 0.08;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w + step, baseY + amp);
    ctx.lineTo(-step, baseY + amp);
    ctx.closePath();
    ctx.fillStyle = rgba(color, alpha);
    ctx.fill();
  }

  function drawGround(ctx, w, h, L, era, t) {
    const P = era.palette;
    const g = ctx.createLinearGradient(0, L.groundY, 0, h);
    g.addColorStop(0, shade(P.ground, 0.06));
    g.addColorStop(0.45, P.ground);
    g.addColorStop(1, shade(P.ground, -0.48));
    ctx.fillStyle = g;
    ctx.fillRect(0, L.groundY, w, h - L.groundY);

    // subtle contour bands
    ctx.save();
    ctx.strokeStyle = rgba(P.ink, 0.10);
    ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      const y = L.groundY + h * 0.03 + i * h * 0.022;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.3, y - 6, w * 0.62, y + 8, w, y - 2);
      ctx.stroke();
    }
    ctx.restore();

    // river / water reflection band
    if (['dawn', 'song', 'ming', 'today'].indexOf(era.id) >= 0) {
      const waterY = L.groundY + h * 0.008;
      const wg = ctx.createLinearGradient(0, waterY, 0, waterY + h * 0.04);
      wg.addColorStop(0, rgba(P.sun, 0.20));
      wg.addColorStop(1, rgba(P.sun, 0.02));
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.moveTo(0, waterY + 6);
      ctx.bezierCurveTo(w * 0.26, waterY - 4, w * 0.52, waterY + 14, w, waterY + 2);
      ctx.lineTo(w, waterY + h * 0.035);
      ctx.bezierCurveTo(w * 0.64, waterY + h * 0.028, w * 0.3, waterY + h * 0.045, 0, waterY + h * 0.03);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgba(P.sun, 0.18);
      ctx.lineWidth = 1;
      for (let i = 0; i < 5; i++) {
        const y = waterY + 10 + i * 5;
        const off = Math.sin(t * 0.8 + i) * 18;
        ctx.beginPath();
        ctx.moveTo(w * 0.08 + i * 40 + off, y);
        ctx.lineTo(w * 0.24 + i * 40 + off, y);
        ctx.stroke();
      }
    }

    // road ribbon
    const top = L.roadCenter - h * 0.058;
    const bottom = L.roadCenter + h * 0.068;
    const rg = ctx.createLinearGradient(0, top, 0, bottom);
    rg.addColorStop(0, shade(P.road, 0.12));
    rg.addColorStop(1, shade(P.road, -0.24));
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(0, top);
    ctx.bezierCurveTo(w * 0.3, top - h * 0.012, w * 0.7, top + h * 0.014, w, top - h * 0.004);
    ctx.lineTo(w, bottom);
    ctx.bezierCurveTo(w * 0.7, bottom + h * 0.01, w * 0.3, bottom - h * 0.01, 0, bottom + h * 0.004);
    ctx.closePath();
    ctx.fill();

    // road edges
    ctx.strokeStyle = rgba(P.roadLine, 0.55);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, top + 1);
    ctx.bezierCurveTo(w * 0.3, top - h * 0.012 + 1, w * 0.7, top + h * 0.014 + 1, w, top - h * 0.004 + 1);
    ctx.stroke();

    // moving lane marks
    ctx.save();
    const shift = (t * (L.mobile ? 70 : 130)) % 190;
    for (let x = -200 - shift; x < w + 200; x += 190) {
      ctx.fillStyle = rgba(P.roadLine, 0.38);
      roundRect(ctx, x, L.roadCenter - h * 0.003, 62, 3.2, 2);
      ctx.fill();
    }
    ctx.restore();

    // fine road speckle
    const rng = mulberry32(573 + era.no.charCodeAt(1));
    ctx.fillStyle = rgba(P.ink, 0.12);
    for (let i = 0; i < 36; i++) {
      const x = rng() * w;
      const y = top + rng() * (bottom - top);
      ctx.fillRect(x, y, 2 + rng() * 5, 1);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Small decorative helpers                                           */
  /* ------------------------------------------------------------------ */

  function roof(ctx, cx, y, w, h, color, edge, upturn) {
    const u = upturn == null ? 0.55 : upturn;
    function trace() {
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.26, y);
      ctx.lineTo(cx + w * 0.26, y);
      ctx.quadraticCurveTo(cx + w * 0.4, y + h * 0.22, cx + w * 0.52, y + h * u);
      ctx.quadraticCurveTo(cx + w * 0.42, y + h * 0.76, cx + w * 0.3, y + h * 0.68);
      ctx.quadraticCurveTo(cx, y + h * 0.8, cx - w * 0.3, y + h * 0.68);
      ctx.quadraticCurveTo(cx - w * 0.42, y + h * 0.76, cx - w * 0.52, y + h * u);
      ctx.quadraticCurveTo(cx - w * 0.4, y + h * 0.22, cx - w * 0.26, y);
      ctx.closePath();
    }
    trace();
    ctx.fillStyle = color;
    ctx.fill();
    if (edge) {
      ctx.strokeStyle = edge;
      ctx.lineWidth = Math.max(1, w * 0.008);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.26, y);
      ctx.lineTo(cx + w * 0.26, y);
      ctx.stroke();
    }
    if (w > 110) {
      ctx.save();
      trace();
      ctx.clip();
      ctx.strokeStyle = rgba('#3f2616', 0.13);
      ctx.lineWidth = Math.max(1, w * 0.006);
      for (let i = -4; i <= 4; i++) {
        const x0 = cx + i * w * 0.09;
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.quadraticCurveTo(x0 + i * w * 0.02, y + h * 0.4, x0 + i * w * 0.045, y + h * 0.85);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function smallRoof(ctx, cx, y, w, h, color, edge) {
    roof(ctx, cx, y, w, h, color, edge, 0.68);
  }

  function post(ctx, x, y0, y1, w, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x - w / 2, y0, w, y1 - y0);
  }

  function cloudBand(ctx, w, h, y, color, alpha, offset) {
    ctx.save();
    ctx.strokeStyle = rgba(color, alpha * 0.38);
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = -40; x < w + 80; x += 36) {
      const yy = y + Math.sin((x + offset) * 0.013) * 8 + Math.sin((x + offset) * 0.031) * 4;
      if (x === -40) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
    ctx.restore();
  }

  function birds(ctx, x, y, s, color, t) {
    ctx.save();
    ctx.strokeStyle = rgba(color, 0.5);
    ctx.lineWidth = Math.max(1, s * 0.07);
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const bx = x + i * s * 3.4 + Math.sin(t * 0.35 + i) * s * 0.4;
      const by = y + (i % 2 ? 1 : -1) * s * 1.2 + Math.cos(t * 0.3 + i * 1.6) * s * 0.7;
      const flap = 0.25 + 0.15 * Math.sin(t * 2.5 + i);
      ctx.beginPath();
      ctx.moveTo(bx - s, by);
      ctx.quadraticCurveTo(bx - s * 0.4, by - s * flap, bx, by);
      ctx.quadraticCurveTo(bx + s * 0.4, by - s * flap, bx + s, by);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawWaterWaves(ctx, x0, x1, y, color, t, alpha) {
    ctx.save();
    ctx.strokeStyle = rgba(color, alpha == null ? 0.35 : alpha);
    ctx.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
      const yy = y + i * 5;
      const off = Math.sin(t * 0.9 + i * 1.4) * 12;
      ctx.beginPath();
      ctx.moveTo(x0 + off, yy);
      ctx.bezierCurveTo(x0 + (x1 - x0) * 0.3 + off, yy - 3, x0 + (x1 - x0) * 0.7 + off, yy + 3, x1 + off, yy);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* Artefacts and architecture                                         */
  /* ------------------------------------------------------------------ */

  function drawJadeCong(ctx, cx, baseY, s, color, accent) {
    ctx.save();
    // altar
    ctx.fillStyle = rgba(accent, 0.38);
    ctx.beginPath();
    ctx.ellipse(cx, baseY + 4, 82 * s, 15 * s, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = shade(color, -0.2);
    roundRect(ctx, cx - 64 * s, baseY - 16 * s, 128 * s, 18 * s, 4 * s);
    ctx.fill();

    const top = baseY - 146 * s;
    const g = ctx.createLinearGradient(cx - 42 * s, top, cx + 42 * s, baseY);
    g.addColorStop(0, shade(color, 0.25));
    g.addColorStop(0.5, color);
    g.addColorStop(1, shade(color, -0.24));
    ctx.fillStyle = g;
    roundRect(ctx, cx - 38 * s, top + 12 * s, 76 * s, 120 * s, 6 * s);
    ctx.fill();
    ctx.strokeStyle = rgba('#e5f3e7', 0.4);
    ctx.lineWidth = Math.max(1, s);
    ctx.stroke();

    // top face
    ctx.fillStyle = shade(color, 0.22);
    ctx.beginPath();
    ctx.moveTo(cx - 38 * s, top + 12 * s);
    ctx.lineTo(cx - 20 * s, top);
    ctx.lineTo(cx + 46 * s, top + 4 * s);
    ctx.lineTo(cx + 38 * s, top + 14 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgba('#1e4138', 0.78);
    ctx.beginPath();
    ctx.ellipse(cx + 3 * s, top + 7 * s, 22 * s, 6 * s, -0.06, 0, TAU);
    ctx.fill();

    // tier lines and corner circles
    ctx.strokeStyle = rgba('#d8f0e3', 0.28);
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const y = top + 34 * s + i * 19 * s;
      ctx.beginPath();
      ctx.moveTo(cx - 36 * s, y);
      ctx.lineTo(cx + 36 * s, y);
      ctx.stroke();
    }
    ctx.fillStyle = rgba(accent, 0.78);
    for (let i = 0; i < 5; i++) {
      const y = top + 34 * s + i * 19 * s;
      ctx.beginPath();
      ctx.arc(cx - 27 * s, y - 8 * s, 2.4 * s, 0, TAU);
      ctx.arc(cx + 27 * s, y - 8 * s, 2.4 * s, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPottery(ctx, cx, baseY, s, color, accent) {
    ctx.save();
    const sizes = [
      { dx: -96 * s, h: 84 * s, w: 62 * s, c: shade(color, 0.18) },
      { dx: 0, h: 118 * s, w: 76 * s, c: color },
      { dx: 86 * s, h: 68 * s, w: 54 * s, c: shade(color, -0.18) }
    ];
    sizes.forEach(function (o, idx) {
      const x = cx + o.dx;
      const hh = o.h;
      const ww = o.w;
      ctx.fillStyle = o.c;
      ctx.beginPath();
      ctx.moveTo(x - ww * 0.22, baseY - hh);
      ctx.lineTo(x + ww * 0.22, baseY - hh);
      ctx.bezierCurveTo(x + ww * 0.2, baseY - hh * 0.76, x + ww * 0.52, baseY - hh * 0.6, x + ww * 0.5, baseY - hh * 0.3);
      ctx.bezierCurveTo(x + ww * 0.48, baseY - 4 * s, x + ww * 0.2, baseY, x, baseY);
      ctx.bezierCurveTo(x - ww * 0.2, baseY, x - ww * 0.48, baseY - 4 * s, x - ww * 0.5, baseY - hh * 0.3);
      ctx.bezierCurveTo(x - ww * 0.52, baseY - hh * 0.6, x - ww * 0.2, baseY - hh * 0.76, x - ww * 0.22, baseY - hh);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgba(accent, 0.6);
      ctx.lineWidth = Math.max(1, 1.5 * s);
      ctx.beginPath();
      ctx.moveTo(x - ww * 0.24, baseY - hh * 0.86);
      ctx.lineTo(x + ww * 0.24, baseY - hh * 0.86);
      ctx.stroke();
      // painted band
      ctx.strokeStyle = rgba(accent, 0.82);
      ctx.lineWidth = Math.max(1.4, 2.2 * s);
      ctx.beginPath();
      const y = baseY - hh * 0.5;
      ctx.moveTo(x - ww * 0.39, y + 4 * s);
      for (let k = 0; k < 5; k++) {
        ctx.lineTo(x - ww * 0.39 + (k + 0.5) * ww * 0.156, y - 4 * s);
        ctx.lineTo(x - ww * 0.39 + (k + 1) * ww * 0.156, y + 4 * s);
      }
      ctx.stroke();
      ctx.fillStyle = rgba('#241b16', 0.2);
      ctx.beginPath();
      ctx.ellipse(x, baseY - hh + 2 * s, ww * 0.22, 4 * s, 0, 0, TAU);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawDing(ctx, cx, baseY, s, color, accent) {
    ctx.save();
    // smoke
    ctx.strokeStyle = rgba('#f4e6c8', 0.14);
    ctx.lineWidth = 8 * s;
    ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      const x = cx + (i ? 28 : -28) * s;
      ctx.moveTo(x, baseY - 235 * s);
      ctx.bezierCurveTo(x - 24 * s, baseY - 285 * s, x + 32 * s, baseY - 325 * s, x + 8 * s, baseY - 380 * s);
      ctx.stroke();
    }
    // stone platform
    ctx.fillStyle = rgba('#0a1716', 0.42);
    roundRect(ctx, cx - 112 * s, baseY - 14 * s, 224 * s, 18 * s, 4 * s);
    ctx.fill();

    // legs
    ctx.strokeStyle = shade(color, -0.2);
    ctx.lineWidth = 15 * s;
    ctx.lineCap = 'round';
    [-62, 0, 62].forEach(function (dx, i) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * s, baseY - 78 * s);
      ctx.lineTo(cx + dx * (i === 1 ? 0.8 : 1.02) * s, baseY - 5 * s);
      ctx.stroke();
    });

    // body
    const top = baseY - 182 * s;
    const bg = ctx.createLinearGradient(cx - 80 * s, top, cx + 80 * s, baseY - 50 * s);
    bg.addColorStop(0, shade(color, 0.28));
    bg.addColorStop(0.5, color);
    bg.addColorStop(1, shade(color, -0.28));
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(cx - 78 * s, top + 8 * s);
    ctx.bezierCurveTo(cx - 94 * s, top + 68 * s, cx - 58 * s, baseY - 64 * s, cx, baseY - 64 * s);
    ctx.bezierCurveTo(cx + 58 * s, baseY - 64 * s, cx + 94 * s, top + 68 * s, cx + 78 * s, top + 8 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#f4d998', 0.35);
    ctx.lineWidth = Math.max(1.2, s * 1.3);
    ctx.stroke();

    // rim
    ctx.fillStyle = shade(color, 0.16);
    roundRect(ctx, cx - 84 * s, top - 4 * s, 168 * s, 15 * s, 6 * s);
    ctx.fill();

    // ears
    [-64, 64].forEach(function (dx) {
      ctx.strokeStyle = shade(color, 0.08);
      ctx.lineWidth = 9 * s;
      ctx.beginPath();
      ctx.rect(cx + dx * s - 10 * s, top - 36 * s, 20 * s, 34 * s);
      ctx.stroke();
    });

    // meander band
    ctx.strokeStyle = rgba(accent, 0.8);
    ctx.lineWidth = Math.max(1.3, 2 * s);
    const bandY = top + 32 * s;
    for (let i = 0; i < 6; i++) {
      const x = cx - 66 * s + i * 22 * s;
      ctx.beginPath();
      ctx.moveTo(x, bandY);
      ctx.lineTo(x + 14 * s, bandY);
      ctx.lineTo(x + 14 * s, bandY + 13 * s);
      ctx.lineTo(x + 5 * s, bandY + 13 * s);
      ctx.stroke();
    }
    // patina glints
    ctx.fillStyle = rgba('#b7e3c3', 0.18);
    ctx.beginPath();
    ctx.ellipse(cx + 34 * s, top + 72 * s, 22 * s, 10 * s, -0.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawOracle(ctx, cx, baseY, s, color, accent) {
    ctx.save();
    // stand
    ctx.fillStyle = rgba('#1a100b', 0.8);
    ctx.fillRect(cx - 80 * s, baseY - 150 * s, 8 * s, 150 * s);
    ctx.fillRect(cx + 72 * s, baseY - 150 * s, 8 * s, 150 * s);
    ctx.fillRect(cx - 92 * s, baseY - 158 * s, 184 * s, 10 * s);
    ctx.fillRect(cx - 92 * s, baseY - 12 * s, 184 * s, 12 * s);
    // shell
    ctx.fillStyle = shade(color, 0.08);
    ctx.beginPath();
    ctx.moveTo(cx, baseY - 300 * s);
    ctx.bezierCurveTo(cx + 70 * s, baseY - 290 * s, cx + 84 * s, baseY - 196 * s, cx + 44 * s, baseY - 142 * s);
    ctx.bezierCurveTo(cx + 20 * s, baseY - 112 * s, cx - 26 * s, baseY - 112 * s, cx - 52 * s, baseY - 144 * s);
    ctx.bezierCurveTo(cx - 90 * s, baseY - 204 * s, cx - 70 * s, baseY - 294 * s, cx, baseY - 300 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#3b2417', 0.5);
    ctx.lineWidth = Math.max(1, 1.3 * s);
    ctx.stroke();
    // cracks
    ctx.strokeStyle = rgba('#4b2d1c', 0.6);
    ctx.lineWidth = 1.5 * s;
    ctx.beginPath();
    ctx.moveTo(cx - 2 * s, baseY - 286 * s);
    ctx.lineTo(cx - 12 * s, baseY - 228 * s);
    ctx.lineTo(cx + 8 * s, baseY - 194 * s);
    ctx.lineTo(cx - 4 * s, baseY - 142 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 46 * s, baseY - 232 * s);
    ctx.lineTo(cx - 16 * s, baseY - 220 * s);
    ctx.moveTo(cx + 36 * s, baseY - 242 * s);
    ctx.lineTo(cx + 16 * s, baseY - 208 * s);
    ctx.stroke();
    // shell scutes
    ctx.strokeStyle = rgba('#6b4427', 0.28);
    ctx.lineWidth = 1.2 * s;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(cx, baseY - 168 * s - i * 28 * s, 46 * s - i * 5 * s, 15 * s, 0, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
    // glyph marks
    ctx.strokeStyle = rgba(accent, 0.92);
    ctx.lineWidth = Math.max(1.5, 2.1 * s);
    ctx.lineCap = 'round';
    // sun
    ctx.beginPath();
    ctx.arc(cx - 28 * s, baseY - 258 * s, 8 * s, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - 28 * s, baseY - 258 * s, 2 * s, 0, TAU);
    ctx.stroke();
    // moon
    ctx.beginPath();
    ctx.arc(cx + 22 * s, baseY - 266 * s, 9 * s, Math.PI * 0.25, Math.PI * 1.5);
    ctx.stroke();
    // person
    ctx.beginPath();
    ctx.moveTo(cx - 24 * s, baseY - 218 * s);
    ctx.lineTo(cx - 18 * s, baseY - 206 * s);
    ctx.moveTo(cx - 24 * s, baseY - 218 * s);
    ctx.lineTo(cx - 32 * s, baseY - 204 * s);
    ctx.moveTo(cx - 24 * s, baseY - 218 * s);
    ctx.lineTo(cx - 24 * s, baseY - 196 * s);
    ctx.stroke();
    // king / pattern
    ctx.beginPath();
    ctx.moveTo(cx + 10 * s, baseY - 204 * s);
    ctx.lineTo(cx + 36 * s, baseY - 204 * s);
    ctx.moveTo(cx + 13 * s, baseY - 214 * s);
    ctx.lineTo(cx + 13 * s, baseY - 188 * s);
    ctx.moveTo(cx + 34 * s, baseY - 214 * s);
    ctx.lineTo(cx + 34 * s, baseY - 188 * s);
    ctx.moveTo(cx + 21 * s, baseY - 222 * s);
    ctx.lineTo(cx + 21 * s, baseY - 180 * s);
    ctx.moveTo(cx + 10 * s, baseY - 180 * s);
    ctx.lineTo(cx + 36 * s, baseY - 180 * s);
    ctx.stroke();
    // crack mark
    ctx.beginPath();
    ctx.moveTo(cx + 2 * s, baseY - 172 * s);
    ctx.lineTo(cx + 14 * s, baseY - 158 * s);
    ctx.lineTo(cx + 6 * s, baseY - 146 * s);
    ctx.stroke();
    ctx.restore();
  }

  function drawBells(ctx, cx, baseY, s, color, accent) {
    ctx.save();
    ctx.fillStyle = rgba('#120d0a', 0.82);
    ctx.fillRect(cx - 92 * s, baseY - 175 * s, 10 * s, 175 * s);
    ctx.fillRect(cx + 82 * s, baseY - 175 * s, 10 * s, 175 * s);
    ctx.fillRect(cx - 104 * s, baseY - 188 * s, 208 * s, 14 * s);
    for (let i = 0; i < 4; i++) {
      const bx = cx - 60 * s + i * 40 * s;
      const bh = (58 - i * 5) * s;
      const top = baseY - 174 * s;
      ctx.fillStyle = i % 2 ? shade(color, 0.15) : color;
      ctx.beginPath();
      ctx.moveTo(bx - 10 * s, top);
      ctx.lineTo(bx + 10 * s, top);
      ctx.lineTo(bx + 15 * s, top + bh * 0.72);
      ctx.quadraticCurveTo(bx + 14 * s, top + bh, bx, top + bh);
      ctx.quadraticCurveTo(bx - 14 * s, top + bh, bx - 15 * s, top + bh * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgba(accent, 0.55);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bx, top + bh * 0.25, 3 * s, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawGreatWall(ctx, w, L, s, color, edge) {
    const yTop = L.groundY - 118 * s;
    const yBase = L.groundY - 24 * s;
    ctx.save();
    // body
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(w * 0.43, yBase + 10 * s);
    for (let x = w * 0.43; x <= w + 20; x += w * 0.06) {
      const yy = yTop + Math.sin((x / w) * 7.5) * 20 * s;
      ctx.lineTo(x, yy);
    }
    for (let x = w + 20; x >= w * 0.43; x -= w * 0.06) {
      const yy = yBase + Math.sin((x / w) * 6) * 12 * s;
      ctx.lineTo(x, yy);
    }
    ctx.closePath();
    ctx.fill();
    // crenels
    ctx.fillStyle = color;
    for (let x = w * 0.44; x < w + 10; x += 24 * s) {
      const yy = yTop + Math.sin((x / w) * 7.5) * 20 * s;
      ctx.fillRect(x, yy - 12 * s, 12 * s, 14 * s);
    }
    // towers
    [0.58, 0.78, 0.95].forEach(function (p, i) {
      const x = w * p;
      const yy = yTop + Math.sin(p * 7.5) * 20 * s;
      const tw = 58 * s;
      const th = 82 * s;
      ctx.fillStyle = shade(color, 0.04);
      ctx.fillRect(x - tw / 2, yy - th + 18 * s, tw, th);
      ctx.fillStyle = shade(color, 0.15);
      for (let k = 0; k < 3; k++) {
        ctx.fillRect(x - tw / 2 + k * (tw / 2.3), yy - th + 4 * s, tw / 4.2, 18 * s);
      }
      ctx.fillStyle = rgba(edge, 0.55);
      ctx.fillRect(x - 7 * s, yy - th * 0.45, 14 * s, 20 * s);
      ctx.strokeStyle = rgba(edge, 0.3);
      ctx.lineWidth = 1;
      ctx.strokeRect(x - tw / 2, yy - th + 18 * s, tw, th);
    });
    ctx.restore();
  }

  function drawCamel(ctx, cx, baseY, s, color) {
    ctx.save();
    ctx.fillStyle = color;
    // legs
    const legs = [-18, -7, 9, 20];
    legs.forEach(function (dx, i) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * s, baseY - 42 * s);
      ctx.lineTo(cx + (dx + (i % 2 ? 3 : -2)) * s, baseY);
      ctx.lineWidth = 5.2 * s;
      ctx.strokeStyle = color;
      ctx.lineCap = 'round';
      ctx.stroke();
    });
    // body
    ctx.beginPath();
    ctx.ellipse(cx, baseY - 60 * s, 32 * s, 17 * s, 0, 0, TAU);
    ctx.fill();
    // humps
    ctx.beginPath();
    ctx.ellipse(cx - 11 * s, baseY - 78 * s, 11 * s, 12 * s, 0, 0, TAU);
    ctx.ellipse(cx + 10 * s, baseY - 78 * s, 10 * s, 11 * s, 0, 0, TAU);
    ctx.fill();
    // neck & head
    ctx.strokeStyle = color;
    ctx.lineWidth = 8.5 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + 23 * s, baseY - 62 * s);
    ctx.quadraticCurveTo(cx + 40 * s, baseY - 80 * s, cx + 42 * s, baseY - 100 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx + 46 * s, baseY - 105 * s, 10 * s, 7 * s, -0.25, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 37 * s, baseY - 110 * s);
    ctx.lineTo(cx + 36 * s, baseY - 122 * s);
    ctx.stroke();
    // tail
    ctx.lineWidth = 2.5 * s;
    ctx.beginPath();
    ctx.moveTo(cx - 31 * s, baseY - 62 * s);
    ctx.quadraticCurveTo(cx - 43 * s, baseY - 50 * s, cx - 38 * s, baseY - 38 * s);
    ctx.stroke();
    ctx.restore();
  }

  function drawWarrior(ctx, cx, baseY, s, color, accent) {
    ctx.save();
    ctx.fillStyle = shade(color, -0.1);
    ctx.beginPath();
    ctx.ellipse(cx, baseY - 3 * s, 42 * s, 8 * s, 0, 0, TAU);
    ctx.fill();
    // legs / robe
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx - 27 * s, baseY - 8 * s);
    ctx.lineTo(cx - 30 * s, baseY - 90 * s);
    ctx.lineTo(cx + 28 * s, baseY - 90 * s);
    ctx.lineTo(cx + 26 * s, baseY - 8 * s);
    ctx.lineTo(cx + 8 * s, baseY - 8 * s);
    ctx.lineTo(cx + 4 * s, baseY - 82 * s);
    ctx.lineTo(cx - 6 * s, baseY - 82 * s);
    ctx.lineTo(cx - 10 * s, baseY - 8 * s);
    ctx.closePath();
    ctx.fill();
    // torso
    ctx.fillStyle = shade(color, 0.06);
    roundRect(ctx, cx - 34 * s, baseY - 156 * s, 68 * s, 70 * s, 8 * s);
    ctx.fill();
    // armor lines
    ctx.strokeStyle = rgba(accent, 0.45);
    ctx.lineWidth = 1.2 * s;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(cx - 30 * s, baseY - 144 * s + i * 14 * s);
      ctx.lineTo(cx + 30 * s, baseY - 144 * s + i * 14 * s);
      ctx.stroke();
    }
    // arms
    ctx.strokeStyle = color;
    ctx.lineWidth = 13 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 30 * s, baseY - 142 * s);
    ctx.lineTo(cx - 50 * s, baseY - 94 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 30 * s, baseY - 142 * s);
    ctx.lineTo(cx + 46 * s, baseY - 98 * s);
    ctx.stroke();
    // head & topknot
    ctx.fillStyle = shade(color, 0.1);
    ctx.beginPath();
    ctx.ellipse(cx, baseY - 172 * s, 21 * s, 24 * s, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = shade(color, -0.12);
    ctx.beginPath();
    ctx.arc(cx + 12 * s, baseY - 194 * s, 9 * s, 0, TAU);
    ctx.fill();
    // spear
    ctx.strokeStyle = rgba('#2a1c15', 0.9);
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(cx + 55 * s, baseY);
    ctx.lineTo(cx + 51 * s, baseY - 225 * s);
    ctx.stroke();
    ctx.fillStyle = rgba(accent, 0.9);
    ctx.beginPath();
    ctx.moveTo(cx + 51 * s, baseY - 244 * s);
    ctx.lineTo(cx + 44 * s, baseY - 220 * s);
    ctx.lineTo(cx + 58 * s, baseY - 220 * s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawPavilion(ctx, cx, baseY, s, color, roofColor, accent) {
    ctx.save();
    // base
    ctx.fillStyle = rgba(color, 0.6);
    roundRect(ctx, cx - 56 * s, baseY - 12 * s, 112 * s, 14 * s, 3 * s);
    ctx.fill();
    // pillars
    ctx.fillStyle = shade(color, -0.15);
    [-38, -12, 12, 38].forEach(function (dx) {
      ctx.fillRect(cx + dx * s - 4 * s, baseY - 100 * s, 8 * s, 90 * s);
    });
    // wall / window
    ctx.fillStyle = rgba(accent, 0.25);
    ctx.fillRect(cx - 34 * s, baseY - 84 * s, 68 * s, 38 * s);
    ctx.strokeStyle = rgba(accent, 0.5);
    ctx.lineWidth = 1.2 * s;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(cx - 34 * s + i * 22 * s, baseY - 84 * s);
      ctx.lineTo(cx - 34 * s + i * 22 * s, baseY - 46 * s);
      ctx.stroke();
    }
    // roof
    smallRoof(ctx, cx, baseY - 148 * s, 164 * s, 66 * s, roofColor, rgba(accent, 0.5));
    // second tier
    ctx.fillStyle = shade(color, 0.08);
    ctx.fillRect(cx - 28 * s, baseY - 166 * s, 56 * s, 22 * s);
    smallRoof(ctx, cx, baseY - 190 * s, 112 * s, 44 * s, roofColor, rgba(accent, 0.5));
    // finial
    ctx.strokeStyle = rgba(accent, 0.9);
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.moveTo(cx, baseY - 190 * s);
    ctx.lineTo(cx, baseY - 212 * s);
    ctx.stroke();
    ctx.restore();
  }

  function drawPagoda(ctx, cx, baseY, s, color, roofColor, accent) {
    ctx.save();
    // base
    ctx.fillStyle = shade(color, -0.22);
    roundRect(ctx, cx - 112 * s, baseY - 22 * s, 224 * s, 24 * s, 3 * s);
    ctx.fill();
    const tiers = 7;
    let y = baseY - 22 * s;
    for (let i = 0; i < tiers; i++) {
      const w = lerp(142, 68, i / (tiers - 1)) * s;
      const h = lerp(46, 30, i / (tiers - 1)) * s;
      const bodyH = h * 0.72;
      // body
      const bg = ctx.createLinearGradient(cx - w / 2, y, cx + w / 2, y);
      bg.addColorStop(0, shade(color, -0.1));
      bg.addColorStop(0.5, color);
      bg.addColorStop(1, shade(color, -0.22));
      ctx.fillStyle = bg;
      ctx.fillRect(cx - w / 2 + 9 * s, y - bodyH, w - 18 * s, bodyH);
      // arched door
      ctx.fillStyle = rgba('#241311', 0.75);
      ctx.beginPath();
      ctx.arc(cx, y - bodyH * 0.42, 5.5 * s, Math.PI, 0);
      ctx.lineTo(cx + 5.5 * s, y - 5 * s);
      ctx.lineTo(cx - 5.5 * s, y - 5 * s);
      ctx.closePath();
      ctx.fill();
      // roof
      ctx.fillStyle = roofColor;
      const rw = w + 34 * s;
      const rh = h * 0.62;
      ctx.beginPath();
      ctx.moveTo(cx - rw * 0.28, y - bodyH - rh * 0.1);
      ctx.lineTo(cx + rw * 0.28, y - bodyH - rh * 0.1);
      ctx.quadraticCurveTo(cx + rw * 0.42, y - bodyH - rh * 0.2, cx + rw * 0.52, y - bodyH + rh * 0.45);
      ctx.quadraticCurveTo(cx + rw * 0.36, y - bodyH + rh * 0.25, cx + rw * 0.26, y - bodyH + rh * 0.34);
      ctx.quadraticCurveTo(cx, y - bodyH + rh * 0.46, cx - rw * 0.26, y - bodyH + rh * 0.34);
      ctx.quadraticCurveTo(cx - rw * 0.36, y - bodyH + rh * 0.25, cx - rw * 0.52, y - bodyH + rh * 0.45);
      ctx.quadraticCurveTo(cx - rw * 0.42, y - bodyH - rh * 0.2, cx - rw * 0.28, y - bodyH - rh * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgba(accent, 0.42);
      ctx.lineWidth = 1;
      ctx.stroke();
      y -= bodyH + rh * 0.12;
    }
    // spire
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3.2 * s;
    ctx.beginPath();
    ctx.moveTo(cx, y);
    ctx.lineTo(cx, y - 52 * s);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(cx, y - 30 * s, 5 * s, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawPalaceHall(ctx, cx, baseY, s, wallColor, roofColor, accent) {
    ctx.save();
    // marble terrace
    ctx.fillStyle = '#e9dfca';
    ctx.beginPath();
    ctx.moveTo(cx - 176 * s, baseY);
    ctx.lineTo(cx - 160 * s, baseY - 48 * s);
    ctx.lineTo(cx + 160 * s, baseY - 48 * s);
    ctx.lineTo(cx + 176 * s, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#8d7b66', 0.45);
    ctx.lineWidth = 1.4 * s;
    ctx.stroke();
    // balustrade
    ctx.fillStyle = '#f3ead8';
    for (let i = 0; i < 9; i++) {
      const x = cx - 150 * s + i * 37 * s;
      ctx.fillRect(x, baseY - 68 * s, 8 * s, 22 * s);
      ctx.beginPath();
      ctx.arc(x + 4 * s, baseY - 70 * s, 4.5 * s, 0, TAU);
      ctx.fill();
    }
    ctx.fillRect(cx - 160 * s, baseY - 54 * s, 320 * s, 5 * s);
    // stairs
    ctx.fillStyle = 'rgba(126,108,88,.5)';
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(cx - 36 * s + i * 3 * s, baseY - 8 * s - i * 7 * s, 72 * s - i * 6 * s, 4 * s);
    }
    // hall wall
    const wallTop = baseY - 156 * s;
    ctx.fillStyle = wallColor;
    roundRect(ctx, cx - 124 * s, wallTop, 248 * s, 96 * s, 2 * s);
    ctx.fill();
    // columns
    ctx.fillStyle = shade(accent, -0.15);
    for (let i = 0; i < 7; i++) {
      ctx.fillRect(cx - 112 * s + i * 37 * s, wallTop + 6 * s, 8 * s, 84 * s);
    }
    // doors/windows
    ctx.fillStyle = rgba('#2a1210', 0.72);
    for (let i = 0; i < 5; i++) {
      roundRect(ctx, cx - 92 * s + i * 40 * s, wallTop + 22 * s, 22 * s, 58 * s, 3 * s);
      ctx.fill();
    }
    // lower roof
    roof(ctx, cx, wallTop - 60 * s, 322 * s, 78 * s, roofColor, rgba(accent, 0.55), 0.65);
    // upper wall
    ctx.fillStyle = shade(wallColor, -0.08);
    ctx.fillRect(cx - 70 * s, wallTop - 88 * s, 140 * s, 38 * s);
    // upper roof
    roof(ctx, cx, wallTop - 144 * s, 218 * s, 70 * s, roofColor, rgba(accent, 0.55), 0.6);
    // ridge ornaments
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(cx - 48 * s, wallTop - 148 * s);
    ctx.lineTo(cx, wallTop - 160 * s);
    ctx.lineTo(cx + 48 * s, wallTop - 148 * s);
    ctx.stroke();
    ctx.restore();
  }

  function drawTreasureShip(ctx, cx, baseY, s, hullColor, sailColor, accent, t) {
    ctx.save();
    // hull
    ctx.fillStyle = hullColor;
    ctx.beginPath();
    ctx.moveTo(cx - 138 * s, baseY - 38 * s);
    ctx.quadraticCurveTo(cx - 112 * s, baseY - 2 * s, cx - 44 * s, baseY);
    ctx.lineTo(cx + 78 * s, baseY);
    ctx.quadraticCurveTo(cx + 128 * s, baseY - 12 * s, cx + 150 * s, baseY - 48 * s);
    ctx.quadraticCurveTo(cx + 84 * s, baseY - 30 * s, cx - 10 * s, baseY - 32 * s);
    ctx.quadraticCurveTo(cx - 84 * s, baseY - 34 * s, cx - 138 * s, baseY - 38 * s);
    ctx.closePath();
    ctx.fill();
    // stripe
    ctx.strokeStyle = rgba(accent, 0.7);
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(cx - 122 * s, baseY - 28 * s);
    ctx.quadraticCurveTo(cx, baseY - 18 * s, cx + 132 * s, baseY - 35 * s);
    ctx.stroke();
    // masts and sails
    [-54, 2, 58].forEach(function (dx, i) {
      const top = baseY - (240 - i * 18) * s;
      ctx.strokeStyle = '#2a1c16';
      ctx.lineWidth = 5 * s;
      ctx.beginPath();
      ctx.moveTo(cx + dx * s, baseY - 42 * s);
      ctx.lineTo(cx + dx * s, top);
      ctx.stroke();
      ctx.fillStyle = i === 1 ? shade(sailColor, 0.08) : sailColor;
      ctx.beginPath();
      ctx.moveTo(cx + dx * s + 4 * s, top + 16 * s);
      ctx.quadraticCurveTo(cx + dx * s + 70 * s, top + 67 * s, cx + dx * s + 46 * s, top + 128 * s);
      ctx.quadraticCurveTo(cx + dx * s + 24 * s, top + 150 * s, cx + dx * s + 4 * s, top + 158 * s);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgba('#e3c58c', 0.4);
      ctx.lineWidth = 1.2 * s;
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        ctx.moveTo(cx + dx * s + 6 * s, top + 36 * s + k * 26 * s);
        ctx.lineTo(cx + dx * s + (44 - k * 4) * s, top + 38 * s + k * 26 * s);
        ctx.stroke();
      }
      // pennant
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(cx + dx * s, top);
      ctx.lineTo(cx + dx * s + 26 * s, top + 7 * s + Math.sin(t * 2 + i) * 2 * s);
      ctx.lineTo(cx + dx * s, top + 15 * s);
      ctx.closePath();
      ctx.fill();
    });
    drawWaterWaves(ctx, cx - 160 * s, cx + 170 * s, baseY + 12 * s, accent, t, 0.32);
    ctx.restore();
  }

  function drawGrotto(ctx, w, L, s, color, glow, accent) {
    ctx.save();
    const x0 = w * 0.61;
    const x1 = w * 0.94;
    const top = L.groundY - 300 * s;
    const base = L.groundY + 20 * s;
    const g = ctx.createLinearGradient(x0, top, x1, base);
    g.addColorStop(0, shade(color, 0.15));
    g.addColorStop(1, shade(color, -0.35));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0, base);
    ctx.lineTo(x0 + 20 * s, top + 80 * s);
    ctx.bezierCurveTo(x0 + 80 * s, top, x1 - 120 * s, top + 30 * s, x1, top + 110 * s);
    ctx.lineTo(x1 + 20 * s, base);
    ctx.closePath();
    ctx.fill();
    // niches
    const niches = [
      { x: w * 0.76, y: base - 98 * s, rw: 78 * s, rh: 138 * s, main: true },
      { x: w * 0.655, y: base - 72 * s, rw: 48 * s, rh: 90 * s },
      { x: w * 0.875, y: base - 72 * s, rw: 48 * s, rh: 90 * s }
    ];
    niches.forEach(function (n) {
      const grad = ctx.createRadialGradient(n.x, n.y - n.rh * 0.45, 4, n.x, n.y - n.rh * 0.45, n.rh);
      grad.addColorStop(0, rgba(glow, 0.5));
      grad.addColorStop(1, rgba(glow, 0.04));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(n.x, n.y - n.rh * 0.55, n.rw / 2, Math.PI, 0);
      ctx.lineTo(n.x + n.rw / 2, n.y);
      ctx.lineTo(n.x - n.rw / 2, n.y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgba(accent, 0.35);
      ctx.lineWidth = 2 * s;
      ctx.stroke();
      // seated buddha silhouette
      const by = n.y - 8 * s;
      ctx.fillStyle = rgba(shade(accent, -0.4), 0.74);
      ctx.beginPath();
      ctx.arc(n.x, by - n.rh * 0.43, n.rw * 0.14, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(n.x, by - n.rh * 0.26, n.rw * 0.2, n.rh * 0.16, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(n.x, by - n.rh * 0.08, n.rw * 0.31, n.rh * 0.12, 0, 0, TAU);
      ctx.fill();
    });
    // hanging vines
    ctx.strokeStyle = rgba(accent, 0.3);
    ctx.lineWidth = 2 * s;
    for (let i = 0; i < 7; i++) {
      const x = x0 + 30 * s + i * 42 * s;
      ctx.beginPath();
      ctx.moveTo(x, top + 90 * s);
      ctx.quadraticCurveTo(x - 9 * s, top + 150 * s, x + 5 * s, top + 205 * s);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawRainbowBridge(ctx, w, L, s, color, accent, ink, t) {
    ctx.save();
    const cx = w * 0.7;
    const base = L.groundY + 38 * s;
    const span = 336 * s;
    const rise = 76 * s;
    function deckY(p) {
      return base - 30 * s - 4 * rise * p * (1 - p);
    }
    // canal
    const canal = ctx.createLinearGradient(0, base - 16 * s, 0, base + 26 * s);
    canal.addColorStop(0, rgba(accent, 0.22));
    canal.addColorStop(1, rgba(accent, 0.06));
    ctx.fillStyle = canal;
    ctx.fillRect(cx - span * 0.58, base - 14 * s, span * 1.16, 40 * s);
    drawWaterWaves(ctx, cx - span * 0.55, cx + span * 0.55, base + 6 * s, '#f0ead8', t || 0, 0.24);
    // stone footings at both ends
    ctx.fillStyle = shade(color, -0.2);
    [cx - span / 2, cx + span / 2].forEach(function (x) {
      ctx.fillRect(x - 16 * s, base - 26 * s, 32 * s, 30 * s);
      ctx.fillStyle = rgba('#e7ddc8', 0.25);
      ctx.fillRect(x - 16 * s, base - 26 * s, 32 * s, 3 * s);
      ctx.fillStyle = shade(color, -0.2);
    });
    // arch underside
    ctx.strokeStyle = shade(color, -0.3);
    ctx.lineWidth = 7 * s;
    for (let k = 0; k < 3; k++) {
      const rr = rise - k * 12 * s;
      ctx.beginPath();
      ctx.moveTo(cx - span / 2 + 4 * s, base - 16 * s);
      ctx.quadraticCurveTo(cx, base - 16 * s - 2 * rr, cx + span / 2 - 4 * s, base - 16 * s);
      ctx.stroke();
    }
    // bridge deck
    const deckGrad = ctx.createLinearGradient(0, base - 110 * s, 0, base - 16 * s);
    deckGrad.addColorStop(0, shade(color, 0.16));
    deckGrad.addColorStop(1, shade(color, -0.22));
    ctx.strokeStyle = deckGrad;
    ctx.lineWidth = 15 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - span / 2, base - 30 * s);
    ctx.quadraticCurveTo(cx, base - 30 * s - 2 * rise, cx + span / 2, base - 30 * s);
    ctx.stroke();
    // railings
    ctx.strokeStyle = rgba(ink, 0.68);
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.moveTo(cx - span / 2, base - 42 * s);
    ctx.quadraticCurveTo(cx, base - 42 * s - 2 * rise, cx + span / 2, base - 42 * s);
    ctx.stroke();
    for (let i = 0; i <= 10; i++) {
      const p = i / 10;
      const x = cx - span / 2 + span * p;
      const y = deckY(p);
      ctx.beginPath();
      ctx.moveTo(x, y - 5 * s);
      ctx.lineTo(x, y - 24 * s);
      ctx.stroke();
    }
    // tiny people on bridge
    ctx.fillStyle = rgba(ink, 0.75);
    const people = [0.26, 0.34, 0.43, 0.56, 0.68, 0.76];
    people.forEach(function (p, i) {
      const x = cx - span / 2 + span * p;
      const y = deckY(p);
      ctx.beginPath();
      ctx.arc(x, y - 30 * s, 3 * s, 0, TAU);
      ctx.fill();
      ctx.fillRect(x - 2 * s, y - 27 * s, 4 * s, 13 * s);
      if (i % 2 === 0) {
        ctx.fillRect(x + 2 * s, y - 24 * s, 8 * s, 2 * s);
      }
    });
    // boat under bridge
    ctx.fillStyle = rgba(ink, 0.78);
    ctx.beginPath();
    ctx.moveTo(cx - 58 * s, base + 8 * s);
    ctx.quadraticCurveTo(cx, base + 46 * s, cx + 60 * s, base + 12 * s);
    ctx.quadraticCurveTo(cx + 12 * s, base + 23 * s, cx - 58 * s, base + 8 * s);
    ctx.fill();
    ctx.fillRect(cx - 4 * s, base - 20 * s, 3 * s, 34 * s);
    ctx.fillStyle = rgba('#e9dfc8', 0.28);
    ctx.beginPath();
    ctx.moveTo(cx - 2 * s, base - 19 * s);
    ctx.lineTo(cx + 24 * s, base - 2 * s);
    ctx.lineTo(cx - 2 * s, base + 4 * s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawFactory(ctx, cx, baseY, s, color, accent) {
    ctx.save();
    // factory shed
    ctx.fillStyle = shade(color, -0.1);
    ctx.fillRect(cx - 170 * s, baseY - 78 * s, 250 * s, 78 * s);
    // sawtooth roof
    for (let i = 0; i < 4; i++) {
      const x = cx - 170 * s + i * 62 * s;
      ctx.fillStyle = shade(color, 0.1);
      ctx.beginPath();
      ctx.moveTo(x, baseY - 78 * s);
      ctx.lineTo(x + 44 * s, baseY - 112 * s);
      ctx.lineTo(x + 62 * s, baseY - 78 * s);
      ctx.closePath();
      ctx.fill();
    }
    // windows
    ctx.fillStyle = rgba(accent, 0.55);
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(cx - 156 * s + i * 38 * s, baseY - 58 * s, 20 * s, 20 * s);
    }
    // chimneys
    [-110, 20].forEach(function (dx, i) {
      const top = baseY - (210 - i * 28) * s;
      ctx.fillStyle = shade(color, -0.25);
      ctx.fillRect(cx + dx * s, top, 26 * s, baseY - top);
      ctx.fillStyle = shade(color, 0.06);
      ctx.fillRect(cx + dx * s, top, 26 * s, 7 * s);
      // smoke
      ctx.fillStyle = rgba('#d8cdbb', 0.14);
      for (let k = 0; k < 6; k++) {
        const r = (18 + k * 9) * s;
        ctx.beginPath();
        ctx.arc(cx + (dx + 12) * s - k * 18 * s, top - k * 26 * s - 10 * s, r, 0, TAU);
        ctx.fill();
      }
    });
    // gear
    ctx.save();
    ctx.translate(cx + 122 * s, baseY - 80 * s);
    ctx.rotate(0.3);
    ctx.strokeStyle = rgba(accent, 0.75);
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 44 * s, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 48 * s, Math.sin(a) * 48 * s);
      ctx.lineTo(Math.cos(a) * 60 * s, Math.sin(a) * 60 * s);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 14 * s, 0, TAU);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  function drawSteamTrain(ctx, cx, baseY, s, color, accent, t) {
    ctx.save();
    // tracks
    ctx.strokeStyle = rgba('#16191a', 0.8);
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(cx - 260 * s, baseY);
    ctx.lineTo(cx + 180 * s, baseY);
    ctx.stroke();
    ctx.strokeStyle = rgba('#d9c7a3', 0.2);
    ctx.lineWidth = 1.5 * s;
    for (let i = 0; i < 18; i++) {
      const x = cx - 250 * s + i * 26 * s;
      ctx.beginPath();
      ctx.moveTo(x, baseY - 9 * s);
      ctx.lineTo(x + 6 * s, baseY + 7 * s);
      ctx.stroke();
    }
    // locomotive body
    const bodyY = baseY - 68 * s;
    ctx.fillStyle = shade(color, 0.06);
    roundRect(ctx, cx - 78 * s, bodyY, 152 * s, 54 * s, 10 * s);
    ctx.fill();
    // boiler
    ctx.fillStyle = color;
    roundRect(ctx, cx + 18 * s, bodyY - 30 * s, 114 * s, 46 * s, 20 * s);
    ctx.fill();
    // cab
    ctx.fillStyle = shade(color, -0.15);
    roundRect(ctx, cx - 108 * s, bodyY - 54 * s, 78 * s, 78 * s, 5 * s);
    ctx.fill();
    ctx.fillStyle = rgba(accent, 0.55);
    roundRect(ctx, cx - 92 * s, bodyY - 42 * s, 32 * s, 24 * s, 3 * s);
    ctx.fill();
    // chimney
    ctx.fillStyle = shade(color, -0.2);
    ctx.fillRect(cx + 96 * s, bodyY - 70 * s, 20 * s, 42 * s);
    ctx.fillStyle = shade(color, 0.04);
    ctx.fillRect(cx + 88 * s, bodyY - 76 * s, 36 * s, 10 * s);
    // cowcatcher
    ctx.fillStyle = shade(color, -0.1);
    ctx.beginPath();
    ctx.moveTo(cx + 128 * s, baseY - 12 * s);
    ctx.lineTo(cx + 160 * s, baseY);
    ctx.lineTo(cx + 124 * s, baseY);
    ctx.closePath();
    ctx.fill();
    // wheels
    ctx.fillStyle = '#1b1d1e';
    [-58, -10, 100].forEach(function (dx, i) {
      ctx.beginPath();
      ctx.arc(cx + dx * s, baseY - 17 * s, i === 2 ? 16 * s : 22 * s, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = rgba(accent, 0.55);
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.arc(cx + dx * s, baseY - 17 * s, i === 2 ? 7 * s : 11 * s, 0, TAU);
      ctx.stroke();
    });
    // connecting rod
    ctx.strokeStyle = rgba('#d8c8a6', 0.5);
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(cx - 66 * s, baseY - 17 * s);
    ctx.lineTo(cx + 92 * s, baseY - 22 * s);
    ctx.stroke();
    // smoke clouds
    for (let i = 0; i < 8; i++) {
      const r = (14 + i * 9) * s;
      const x = cx + 106 * s - i * 32 * s - Math.sin(t + i) * 5 * s;
      const y = bodyY - 84 * s - i * 24 * s - Math.cos(t * 0.7 + i) * 5 * s;
      ctx.fillStyle = rgba('#d7cdbb', 0.14 - i * 0.012);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
    // carriage to left
    ctx.fillStyle = shade(color, -0.22);
    roundRect(ctx, cx - 250 * s, bodyY - 4 * s, 122 * s, 54 * s, 8 * s);
    ctx.fill();
    ctx.fillStyle = rgba(accent, 0.4);
    for (let i = 0; i < 4; i++) {
      roundRect(ctx, cx - 238 * s + i * 27 * s, bodyY + 10 * s, 18 * s, 18 * s, 2 * s);
      ctx.fill();
    }
    ctx.fillStyle = '#1b1d1e';
    [-222, -168].forEach(function (dx) {
      ctx.beginPath();
      ctx.arc(cx + dx * s, baseY - 16 * s, 17 * s, 0, TAU);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawGateTiananmen(ctx, cx, baseY, s, wallColor, roofColor, accent) {
    ctx.save();
    // red wall
    ctx.fillStyle = wallColor;
    ctx.fillRect(cx - 178 * s, baseY - 118 * s, 356 * s, 118 * s);
    // arches
    for (let i = -2; i <= 2; i++) {
      const x = cx + i * 58 * s;
      const h = i === 0 ? 70 * s : 50 * s;
      ctx.fillStyle = rgba('#24100e', 0.78);
      ctx.beginPath();
      ctx.moveTo(x - 20 * s, baseY);
      ctx.lineTo(x - 20 * s, baseY - h);
      ctx.arc(x, baseY - h, 20 * s, Math.PI, 0);
      ctx.lineTo(x + 20 * s, baseY);
      ctx.closePath();
      ctx.fill();
    }
    // white balustrade
    ctx.fillStyle = '#efe3cd';
    for (let i = 0; i < 12; i++) {
      const x = cx - 170 * s + i * 30 * s;
      ctx.fillRect(x, baseY - 34 * s, 6 * s, 24 * s);
      ctx.beginPath();
      ctx.arc(x + 3 * s, baseY - 36 * s, 3.6 * s, 0, TAU);
      ctx.fill();
    }
    // upper pavilion
    const pavY = baseY - 166 * s;
    ctx.fillStyle = shade(wallColor, -0.1);
    ctx.fillRect(cx - 120 * s, pavY, 240 * s, 48 * s);
    ctx.fillStyle = shade(accent, -0.1);
    for (let i = 0; i < 8; i++) {
      ctx.fillRect(cx - 112 * s + i * 32 * s, pavY + 4 * s, 7 * s, 40 * s);
    }
    ctx.fillStyle = rgba('#29120f', 0.7);
    for (let i = 0; i < 7; i++) {
      roundRect(ctx, cx - 100 * s + i * 32 * s, pavY + 12 * s, 20 * s, 24 * s, 2 * s);
      ctx.fill();
    }
    // roofs
    roof(ctx, cx, pavY - 62 * s, 310 * s, 82 * s, roofColor, rgba(accent, 0.55), 0.65);
    roof(ctx, cx, pavY - 112 * s, 200 * s, 60 * s, roofColor, rgba(accent, 0.55), 0.62);
    // flags
    [-206, 206].forEach(function (dx, i) {
      const x = cx + dx * s;
      ctx.strokeStyle = '#3b2b20';
      ctx.lineWidth = 3 * s;
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.lineTo(x, baseY - 238 * s);
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(x + 2 * s, baseY - 234 * s);
      ctx.quadraticCurveTo(x + 38 * s, baseY - 228 * s, x + 62 * s, baseY - 212 * s);
      ctx.quadraticCurveTo(x + 36 * s, baseY - 204 * s, x + 2 * s, baseY - 194 * s);
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();
  }

  function drawSatellite(ctx, cx, cy, s, color, accent, t, big) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.18);
    const k = big ? 1 : 0.55;
    // solar panels
    ctx.fillStyle = rgba(accent, 0.72);
    [-106, 106].forEach(function (dx) {
      roundRect(ctx, dx * s * k - 46 * s * k, -16 * s * k, 92 * s * k, 32 * s * k, 3 * s);
      ctx.fill();
      ctx.strokeStyle = rgba('#ffffff', 0.32);
      ctx.lineWidth = 1;
      for (let i = 1; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo((dx - 46 + i * 18.4) * s * k, -16 * s * k);
        ctx.lineTo((dx - 46 + i * 18.4) * s * k, 16 * s * k);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo((dx - 46) * s * k, 0);
      ctx.lineTo((dx + 46) * s * k, 0);
      ctx.stroke();
    });
    // body
    ctx.fillStyle = shade(color, 0.2);
    roundRect(ctx, -26 * s * k, -36 * s * k, 52 * s * k, 72 * s * k, 8 * s * k);
    ctx.fill();
    ctx.strokeStyle = rgba(accent, 0.8);
    ctx.lineWidth = 2 * s * k;
    ctx.stroke();
    // dish
    ctx.fillStyle = '#e9e4d6';
    ctx.beginPath();
    ctx.ellipse(0, -48 * s * k, 28 * s * k, 12 * s * k, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#1a2a33', 0.6);
    ctx.lineWidth = 1.5 * s * k;
    ctx.beginPath();
    ctx.moveTo(0, -48 * s * k);
    ctx.lineTo(0, -66 * s * k);
    ctx.stroke();
    // beacon
    const blink = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 4));
    ctx.fillStyle = rgba('#ff7a5c', blink);
    ctx.beginPath();
    ctx.arc(0, -72 * s * k, 4 * s * k, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawTianGong(ctx, cx, cy, s, accent, t) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.18);
    // solar panels
    [-122, 122].forEach(function (dx) {
      ctx.fillStyle = rgba('#4b8fe6', 0.78);
      roundRect(ctx, dx * s - 58 * s, -18 * s, 116 * s, 36 * s, 2 * s);
      ctx.fill();
      ctx.strokeStyle = rgba('#d9efff', 0.34);
      ctx.lineWidth = 1;
      for (let i = 1; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo((dx - 58 + i * 19.3) * s, -18 * s);
        ctx.lineTo((dx - 58 + i * 19.3) * s, 18 * s);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo((dx - 58) * s, 0);
      ctx.lineTo((dx + 58) * s, 0);
      ctx.stroke();
    });
    // core modules
    ctx.fillStyle = '#e7ebea';
    roundRect(ctx, -50 * s, -22 * s, 100 * s, 44 * s, 14 * s);
    ctx.fill();
    ctx.fillStyle = '#c9d2d3';
    roundRect(ctx, -14 * s, -48 * s, 28 * s, 100 * s, 12 * s);
    ctx.fill();
    ctx.fillStyle = '#b8c3c7';
    roundRect(ctx, -20 * s, 24 * s, 40 * s, 30 * s, 8 * s);
    ctx.fill();
    // gold foil band
    ctx.fillStyle = rgba('#f2c964', 0.85);
    ctx.fillRect(-44 * s, -6 * s, 12 * s, 12 * s);
    // antenna
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(0, -48 * s);
    ctx.lineTo(0, -72 * s);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, -76 * s, 4 * s, 0, TAU);
    ctx.fill();
    // blink
    ctx.fillStyle = rgba('#ffffff', 0.4 + 0.5 * (0.5 + 0.5 * Math.sin(t * 3)));
    ctx.beginPath();
    ctx.arc(46 * s, -18 * s, 2.5 * s, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawSkyline(ctx, cx, baseY, s, colors, t, night) {
    ctx.save();
    const rng = mulberry32(8391);
    const heights = [140, 230, 180, 300, 220, 360, 250, 190, 270, 160];
    const widths = [38, 46, 34, 52, 40, 58, 44, 36, 48, 32];
    let x = cx - 260 * s;
    heights.forEach(function (hgt, i) {
      const bw = widths[i] * s;
      const hh = hgt * s;
      const col = colors[i % colors.length];
      ctx.fillStyle = col;
      ctx.fillRect(x, baseY - hh, bw, hh);
      // rooftop
      if (i % 3 === 0) {
        ctx.fillRect(x + bw * 0.3, baseY - hh - 16 * s, bw * 0.4, 16 * s);
      }
      if (i === 5) {
        ctx.beginPath();
        ctx.moveTo(x + bw * 0.3, baseY - hh);
        ctx.lineTo(x + bw * 0.5, baseY - hh - 60 * s);
        ctx.lineTo(x + bw * 0.7, baseY - hh);
        ctx.closePath();
        ctx.fill();
      }
      // windows
      if (night) {
        ctx.fillStyle = rgba('#ffd27a', 0.56);
        for (let wy = 12; wy < hh; wy += 18 * s) {
          for (let wx = 6 * s; wx < bw - 6 * s; wx += 12 * s) {
            if (rng() > 0.42) ctx.fillRect(x + wx, baseY - hh + wy, 4 * s, 6 * s);
          }
        }
      } else {
        ctx.fillStyle = rgba('#ffffff', 0.15);
        for (let wy = 12; wy < hh; wy += 20 * s) {
          ctx.fillRect(x + 6 * s, baseY - hh + wy, bw - 12 * s, 1.5 * s);
        }
      }
      x += bw + 6 * s;
    });
    // TV tower
    const tx = cx + 150 * s;
    ctx.strokeStyle = colors[0];
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.moveTo(tx, baseY);
    ctx.lineTo(tx, baseY - 390 * s);
    ctx.stroke();
    ctx.lineWidth = 2 * s;
    ctx.fillStyle = colors[0];
    ctx.beginPath();
    ctx.arc(tx, baseY - 310 * s, 26 * s, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(tx, baseY - 250 * s, 18 * s, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#ffd27a', 0.7);
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(tx, baseY - 390 * s);
    ctx.lineTo(tx, baseY - 430 * s);
    ctx.stroke();
    // construction crane
    const cx2 = cx - 210 * s;
    ctx.strokeStyle = rgba(colors[0], 0.75);
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(cx2, baseY);
    ctx.lineTo(cx2, baseY - 330 * s);
    ctx.lineTo(cx2 + 120 * s, baseY - 310 * s);
    ctx.stroke();
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(cx2 + 120 * s, baseY - 310 * s);
    ctx.lineTo(cx2 + 120 * s, baseY - 220 * s);
    ctx.stroke();
    ctx.restore();
  }

  function drawGreenTrain(ctx, cx, baseY, s, color, accent) {
    ctx.save();
    ctx.strokeStyle = rgba('#111820', 0.75);
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(cx - 270 * s, baseY);
    ctx.lineTo(cx + 260 * s, baseY);
    ctx.stroke();
    // carriages
    const bodyY = baseY - 84 * s;
    for (let i = 0; i < 3; i++) {
      const x = cx - 250 * s + i * 152 * s;
      ctx.fillStyle = i === 2 ? color : shade(color, -0.1 * (2 - i));
      roundRect(ctx, x, bodyY, 138 * s, 58 * s, 8 * s);
      ctx.fill();
      ctx.fillStyle = rgba('#f5e8c7', 0.78);
      for (let k = 0; k < 5; k++) {
        roundRect(ctx, x + 10 * s + k * 25 * s, bodyY + 10 * s, 18 * s, 20 * s, 2 * s);
        ctx.fill();
      }
      ctx.fillStyle = accent;
      ctx.fillRect(x + 6 * s, bodyY + 42 * s, 126 * s, 4 * s);
      ctx.fillStyle = '#141b20';
      [-102, 104].forEach(function (dx) {
        ctx.beginPath();
        ctx.arc(x + dx * s, baseY - 14 * s, 16 * s, 0, TAU);
        ctx.fill();
      });
    }
    // locomotive nose
    ctx.fillStyle = shade(color, 0.08);
    roundRect(ctx, cx + 206 * s, bodyY + 4 * s, 86 * s, 52 * s, 12 * s);
    ctx.fill();
    ctx.fillStyle = rgba('#ffe3a4', 0.8);
    ctx.beginPath();
    ctx.arc(cx + 286 * s, bodyY + 30 * s, 7 * s, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawHighSpeedTrain(ctx, cx, baseY, s, t) {
    ctx.save();
    const bodyY = baseY - 70 * s;
    // viaduct
    ctx.fillStyle = 'rgba(184,196,200,.44)';
    ctx.fillRect(cx - 280 * s, baseY - 16 * s, 560 * s, 12 * s);
    for (let i = 0; i < 7; i++) {
      ctx.fillRect(cx - 250 * s + i * 84 * s, baseY - 6 * s, 14 * s, 70 * s);
    }
    // train body
    const g = ctx.createLinearGradient(0, bodyY, 0, bodyY + 56 * s);
    g.addColorStop(0, '#fbfdfc');
    g.addColorStop(1, '#c9d5d9');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - 270 * s, bodyY + 54 * s);
    ctx.lineTo(cx - 270 * s, bodyY + 4 * s);
    ctx.quadraticCurveTo(cx - 240 * s, bodyY - 4 * s, cx + 200 * s, bodyY);
    ctx.quadraticCurveTo(cx + 270 * s, bodyY + 2 * s, cx + 312 * s, bodyY + 42 * s);
    ctx.quadraticCurveTo(cx + 320 * s, bodyY + 54 * s, cx + 288 * s, bodyY + 54 * s);
    ctx.closePath();
    ctx.fill();
    // nose stripe
    ctx.strokeStyle = '#d69b43';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(cx - 266 * s, bodyY + 34 * s);
    ctx.lineTo(cx + 282 * s, bodyY + 34 * s);
    ctx.stroke();
    ctx.strokeStyle = '#6f9db0';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(cx - 266 * s, bodyY + 42 * s);
    ctx.lineTo(cx + 298 * s, bodyY + 42 * s);
    ctx.stroke();
    // windows
    ctx.fillStyle = rgba('#1b3749', 0.86);
    for (let i = 0; i < 10; i++) {
      roundRect(ctx, cx - 250 * s + i * 48 * s, bodyY + 14 * s, 30 * s, 12 * s, 3 * s);
      ctx.fill();
    }
    // windshield
    ctx.fillStyle = rgba('#17303e', 0.88);
    ctx.beginPath();
    ctx.moveTo(cx + 268 * s, bodyY + 12 * s);
    ctx.quadraticCurveTo(cx + 294 * s, bodyY + 18 * s, cx + 302 * s, bodyY + 32 * s);
    ctx.lineTo(cx + 268 * s, bodyY + 32 * s);
    ctx.closePath();
    ctx.fill();
    // pantograph
    ctx.strokeStyle = '#4d5e66';
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.moveTo(cx - 30 * s, bodyY);
    ctx.lineTo(cx - 10 * s, bodyY - 26 * s);
    ctx.lineTo(cx + 20 * s, bodyY - 26 * s);
    ctx.stroke();
    // headlight
    ctx.fillStyle = rgba('#ffe3a4', 0.9);
    ctx.beginPath();
    ctx.arc(cx + 296 * s, bodyY + 42 * s, 4 * s, 0, TAU);
    ctx.fill();
    // speed lines
    ctx.strokeStyle = rgba('#ffffff', 0.16);
    ctx.lineWidth = 2 * s;
    for (let i = 0; i < 5; i++) {
      const y = bodyY + 12 * s + i * 9 * s;
      ctx.beginPath();
      ctx.moveTo(cx - 380 * s - i * 20 * s, y);
      ctx.lineTo(cx - 300 * s, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawWindTurbine(ctx, cx, baseY, s, color, t) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.lineTo(cx, baseY - 220 * s);
    ctx.stroke();
    ctx.translate(cx, baseY - 220 * s);
    ctx.rotate(t * 0.45);
    ctx.lineWidth = 3 * s;
    for (let i = 0; i < 3; i++) {
      ctx.rotate(TAU / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -62 * s);
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, 6 * s, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawSolarPanels(ctx, cx, baseY, s, color, accent) {
    ctx.save();
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 4; i++) {
        const x = cx - 110 * s + i * 58 * s;
        const y = baseY - 36 * s + row * 22 * s;
        ctx.fillStyle = rgba(accent, 0.35);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 48 * s, y - 12 * s);
        ctx.lineTo(x + 58 * s, y + 8 * s);
        ctx.lineTo(x + 8 * s, y + 20 * s);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = rgba(color, 0.55);
        ctx.lineWidth = 1.2 * s;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawPeony(ctx, cx, baseY, s, color, accent) {
    ctx.save();
    ctx.strokeStyle = rgba('#47613d', 0.85);
    ctx.lineWidth = 2.4 * s;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + (i - 1) * 20 * s, baseY);
      ctx.quadraticCurveTo(cx + (i - 1) * 30 * s, baseY - 60 * s, cx + (i - 1) * 24 * s, baseY - 100 * s);
      ctx.stroke();
      // leaves
      ctx.fillStyle = rgba('#56714a', 0.7);
      ctx.beginPath();
      ctx.ellipse(cx + (i - 1) * 28 * s, baseY - 56 * s, 17 * s, 7 * s, -0.5, 0, TAU);
      ctx.fill();
      // flower
      const fx = cx + (i - 1) * 24 * s;
      const fy = baseY - (108 + i * 5) * s;
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * TAU + i;
        ctx.fillStyle = rgba(k % 2 ? accent : color, 0.9);
        ctx.beginPath();
        ctx.ellipse(fx + Math.cos(a) * 10 * s, fy + Math.sin(a) * 8 * s, 13 * s, 8 * s, a, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = '#f6d47f';
      ctx.beginPath();
      ctx.arc(fx, fy, 4 * s, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawLantern(ctx, cx, topY, s, color, t) {
    ctx.save();
    ctx.strokeStyle = rgba('#2b1a13', 0.8);
    ctx.lineWidth = 1.5 * s;
    ctx.beginPath();
    ctx.moveTo(cx, topY);
    ctx.lineTo(cx, topY + 26 * s + Math.sin(t * 1.3 + cx) * 2 * s);
    ctx.stroke();
    const ly = topY + 26 * s;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(cx, ly + 22 * s, 18 * s, 23 * s, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#ffd67d', 0.65);
    ctx.lineWidth = 1.2 * s;
    ctx.stroke();
    ctx.fillStyle = '#2b1a13';
    ctx.fillRect(cx - 9 * s, ly - 3 * s, 18 * s, 4 * s);
    ctx.fillRect(cx - 8 * s, ly + 43 * s, 16 * s, 4 * s);
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx, ly + 47 * s);
    ctx.lineTo(cx, ly + 62 * s);
    ctx.stroke();
    ctx.restore();
  }

  function drawBamboo(ctx, w, h, L, s, color) {
    ctx.save();
    const rng = mulberry32(7921);
    for (let i = 0; i < 16; i++) {
      const x = w * (0.02 + rng() * 0.5);
      const top = L.groundY - (h * (0.36 + rng() * 0.25));
      const width = (4 + rng() * 3.5) * s;
      ctx.strokeStyle = rgba(color, 0.16 + rng() * 0.28);
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x, L.groundY + 18 * s);
      ctx.quadraticCurveTo(x + (rng() - 0.5) * 30 * s, (L.groundY + top) / 2, x + (rng() - 0.5) * 46 * s, top);
      ctx.stroke();
      // nodes
      ctx.strokeStyle = rgba(color, 0.28);
      ctx.lineWidth = 1.2;
      for (let k = 0; k < 6; k++) {
        const yy = L.groundY - (k + 1) * (L.groundY - top) / 7;
        ctx.beginPath();
        ctx.moveTo(x - width * 0.7, yy);
        ctx.lineTo(x + width * 0.7, yy);
        ctx.stroke();
      }
      // leaves
      for (let k = 0; k < 4; k++) {
        const lx = x + (rng() - 0.5) * 55 * s;
        const ly = top + rng() * h * 0.18;
        const ang = rng() * 1.4 - 0.7;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(ang);
        ctx.fillStyle = rgba(color, 0.22 + rng() * 0.24);
        ctx.beginPath();
        ctx.ellipse(0, 0, 17 * s, 3.4 * s, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function drawTV(ctx, cx, baseY, s, color, accent) {
    ctx.save();
    ctx.fillStyle = shade(color, -0.2);
    roundRect(ctx, cx - 44 * s, baseY - 74 * s, 88 * s, 64 * s, 7 * s);
    ctx.fill();
    ctx.fillStyle = rgba(accent, 0.55);
    roundRect(ctx, cx - 34 * s, baseY - 66 * s, 50 * s, 44 * s, 5 * s);
    ctx.fill();
    ctx.strokeStyle = rgba('#d5e9ff', 0.5);
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(cx + 26 * s, baseY - 49 * s);
    ctx.lineTo(cx + 50 * s, baseY - 80 * s);
    ctx.moveTo(cx + 26 * s, baseY - 43 * s);
    ctx.lineTo(cx + 58 * s, baseY - 62 * s);
    ctx.stroke();
    ctx.fillStyle = '#1d2830';
    ctx.beginPath();
    ctx.arc(cx + 13 * s, baseY - 50 * s, 4 * s, 0, TAU);
    ctx.arc(cx + 13 * s, baseY - 36 * s, 4 * s, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* Scene compositions                                                 */
  /* ------------------------------------------------------------------ */

  function drawSceneDawn(ctx, w, h, L, P, era, t) {
    const s = L.scale;
    const base = L.landBase;
    drawJadeCong(ctx, w * 0.56, base, s, '#6f9481', P.accent);
    drawPottery(ctx, w * 0.76, base + 4 * s, s, '#b8774d', P.accent2);
    // thatched homes
    for (let i = 0; i < 3; i++) {
      const x = w * (0.36 + i * 0.075);
      const y = base - 2 * s;
      ctx.fillStyle = rgba('#5d422d', 0.65);
      ctx.beginPath();
      ctx.moveTo(x - 48 * s, y);
      ctx.lineTo(x - 34 * s, y - 44 * s);
      ctx.lineTo(x + 34 * s, y - 44 * s);
      ctx.lineTo(x + 48 * s, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = rgba('#d9bd8a', 0.9);
      ctx.beginPath();
      ctx.moveTo(x - 55 * s, y - 40 * s);
      ctx.lineTo(x, y - 82 * s);
      ctx.lineTo(x + 55 * s, y - 40 * s);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgba('#6d4c32', 0.5);
      ctx.lineWidth = 1.4 * s;
      for (let k = 0; k < 5; k++) {
        ctx.beginPath();
        ctx.moveTo(x - 40 * s + k * 16 * s, y - 42 * s);
        ctx.lineTo(x - 30 * s + k * 12 * s, y - 72 * s);
        ctx.stroke();
      }
    }
    // rice paddies
    ctx.strokeStyle = rgba('#e2d29d', 0.28);
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const y = base + 10 * s + i * 7 * s;
      ctx.beginPath();
      ctx.moveTo(w * 0.4 + i * 20 * s, y);
      ctx.bezierCurveTo(w * 0.55, y - 4, w * 0.8, y + 4, w, y);
      ctx.stroke();
    }
    birds(ctx, w * 0.44, h * 0.2, s * 2.2, P.ink, t);
    cloudBand(ctx, w, h, h * 0.34, P.mist, 0.5, t * 10);
  }

  function drawSceneBronze(ctx, w, h, L, P, era, t) {
    const s = L.scale;
    const base = L.landBase;
    // altar / palace silhouette
    ctx.fillStyle = rgba(P.near, 0.65);
    ctx.fillRect(w * 0.36, L.groundY - 60 * s, w * 0.24, 80 * s);
    ctx.fillStyle = rgba(P.mid, 0.8);
    ctx.beginPath();
    ctx.moveTo(w * 0.35, L.groundY - 60 * s);
    ctx.lineTo(w * 0.48, L.groundY - 135 * s);
    ctx.lineTo(w * 0.61, L.groundY - 60 * s);
    ctx.closePath();
    ctx.fill();
    drawBells(ctx, w * 0.66, base, s * 0.82, '#8c6b38', P.accent);
    drawOracle(ctx, w * 0.54, base, s * 0.82, '#d4b37a', P.accent2);
    drawDing(ctx, w * 0.79, base, s * 0.96, '#8f7c4c', P.accent);
    // small vessels
    drawPottery(ctx, w * 0.9, base + 2 * s, s * 0.45, '#7e6a46', P.accent);
    // forge glow
    const glow = ctx.createRadialGradient(w * 0.86, base - 30 * s, 8, w * 0.86, base - 30 * s, 120 * s);
    glow.addColorStop(0, 'rgba(255,151,69,.36)');
    glow.addColorStop(1, 'rgba(255,151,69,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(w * 0.74, base - 150 * s, 220 * s, 200 * s);
    cloudBand(ctx, w, h, h * 0.41, P.accent, 0.14, t * 8);
  }

  function drawSceneHan(ctx, w, h, L, P, era, t) {
    const s = L.scale;
    const base = L.landBase;
    drawGreatWall(ctx, w, L, s, P.mid, P.accent);
    // dunes
    ctx.fillStyle = rgba(P.ground, 0.5);
    ctx.beginPath();
    ctx.moveTo(w * 0.03, L.groundY + 18 * s);
    ctx.bezierCurveTo(w * 0.18, L.groundY - 18 * s, w * 0.3, L.groundY + 28 * s, w * 0.46, L.groundY + 10 * s);
    ctx.lineTo(w * 0.46, L.groundY + 50 * s);
    ctx.lineTo(w * 0.03, L.groundY + 50 * s);
    ctx.closePath();
    ctx.fill();
    drawCamel(ctx, w * 0.63, base - 4 * s, s * 0.74, rgba(P.ink, 0.82));
    drawCamel(ctx, w * 0.69, base + 2 * s, s * 0.64, rgba(P.ink, 0.72));
    drawCamel(ctx, w * 0.75, base + 6 * s, s * 0.54, rgba(P.ink, 0.6));
    drawWarrior(ctx, w * 0.5, base, s * 0.78, '#a76342', P.accent2);
    // bamboo slips table left
    ctx.fillStyle = rgba('#3d2a1f', 0.85);
    ctx.fillRect(w * 0.07, base - 76 * s, 150 * s, 10 * s);
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = rgba('#d2b581', 0.85);
      roundRect(ctx, w * 0.075 + i * 13 * s, base - 70 * s, 8 * s, 32 * s, 1.5 * s);
      ctx.fill();
    }
    birds(ctx, w * 0.52, h * 0.25, s * 1.8, P.ink, t);
  }

  function drawSceneWei(ctx, w, h, L, P, era, t) {
    const s = L.scale;
    const base = L.landBase;
    drawBamboo(ctx, w, h, L, s, '#35503f');
    drawGrotto(ctx, w, L, s, P.mid, '#e4c17c', P.accent);
    // scholar table & scroll
    const tx = w * 0.52;
    ctx.fillStyle = rgba('#2d211a', 0.85);
    ctx.fillRect(tx - 92 * s, base - 67 * s, 184 * s, 9 * s);
    ctx.fillStyle = rgba('#2d211a', 0.75);
    ctx.fillRect(tx - 72 * s, base - 58 * s, 7 * s, 58 * s);
    ctx.fillRect(tx + 66 * s, base - 58 * s, 7 * s, 58 * s);
    // open scroll
    ctx.fillStyle = '#efe4c8';
    ctx.beginPath();
    ctx.moveTo(tx - 55 * s, base - 71 * s);
    ctx.quadraticCurveTo(tx, base - 80 * s, tx + 65 * s, base - 71 * s);
    ctx.lineTo(tx + 65 * s, base - 64 * s);
    ctx.quadraticCurveTo(tx, base - 72 * s, tx - 55 * s, base - 64 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#2b2a25', 0.6);
    ctx.lineWidth = 1.2 * s;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(tx - 38 * s + i * 16 * s, base - 74 * s);
      ctx.quadraticCurveTo(tx - 32 * s + i * 16 * s, base - 70 * s, tx - 22 * s + i * 16 * s, base - 73 * s);
      ctx.stroke();
    }
    // brush
    ctx.strokeStyle = rgba('#1e1813', 0.9);
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(tx + 82 * s, base - 80 * s);
    ctx.lineTo(tx + 104 * s, base - 126 * s);
    ctx.stroke();
    ctx.fillStyle = '#e6e0d0';
    ctx.beginPath();
    ctx.arc(tx + 104 * s, base - 128 * s, 3 * s, 0, TAU);
    ctx.fill();
    // mist lines
    cloudBand(ctx, w, h, h * 0.48, '#f4f1dd', 0.42, t * 7);
    cloudBand(ctx, w, h, h * 0.54, '#f4f1dd', 0.3, -t * 6);
    birds(ctx, w * 0.52, h * 0.22, s * 2, P.ink, t);
  }

  function drawSceneTang(ctx, w, h, L, P, era, t) {
    const s = L.scale;
    const base = L.landBase;
    drawPagoda(ctx, w * 0.715, base, s * 0.95, '#b66b45', '#4c201d', P.accent);
    // Chang'an wall
    ctx.fillStyle = rgba(P.near, 0.8);
    ctx.fillRect(w * 0.34, L.groundY - 92 * s, w * 0.22, 112 * s);
    ctx.fillStyle = rgba(P.mid, 0.9);
    ctx.fillRect(w * 0.37, L.groundY - 112 * s, w * 0.16, 22 * s);
    ctx.fillStyle = rgba('#301715', 0.7);
    // gate
    ctx.beginPath();
    ctx.arc(w * 0.45, L.groundY + 10 * s, 34 * s, Math.PI, 0);
    ctx.lineTo(w * 0.45 + 34 * s, L.groundY + 20 * s);
    ctx.lineTo(w * 0.45 - 34 * s, L.groundY + 20 * s);
    ctx.closePath();
    ctx.fill();
    // city windows
    ctx.fillStyle = rgba(P.accent, 0.35);
    for (let i = 0; i < 9; i++) {
      ctx.fillRect(w * 0.365 + i * 24 * s, L.groundY - 68 * s, 10 * s, 15 * s);
    }
    // lantern string
    const lantY = L.groundY - 214 * s;
    ctx.strokeStyle = rgba(P.ink, 0.42);
    ctx.lineWidth = 1.2 * s;
    ctx.beginPath();
    ctx.moveTo(w * 0.43, lantY + 2 * s);
    ctx.quadraticCurveTo(w * 0.51, lantY + 10 * s, w * 0.59, lantY - 2 * s);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      drawLantern(ctx, w * (0.46 + i * 0.035), lantY + Math.abs(Math.sin(i * 1.4)) * 5 * s, s * 0.82, i % 2 ? '#f1c263' : '#d14a31', t);
    }
    // peonies
    drawPeony(ctx, w * 0.6, base, s * 0.86, '#e4a93d', '#c64535');
    // wisps
    cloudBand(ctx, w, h, h * 0.31, '#ffe7b5', 0.2, t * 9);
    cloudBand(ctx, w, h, h * 0.4, '#ffe7b5', 0.14, -t * 7);
    birds(ctx, w * 0.5, h * 0.16, s * 1.7, P.ink, t);
  }

  function drawSceneSong(ctx, w, h, L, P, era, t) {
    const s = L.scale;
    const base = L.landBase;
    // distant city roofs behind the bridge
    [0.47, 0.57, 0.8, 0.9].forEach(function (p, i) {
      const x = w * p;
      const y = L.groundY - 36 * s - (i % 2) * 22 * s;
      ctx.fillStyle = rgba(P.near, 0.42);
      ctx.fillRect(x - 42 * s, y, 84 * s, 86 * s);
      smallRoof(ctx, x, y - 26 * s, 116 * s, 32 * s, rgba(P.mid, 0.72), rgba(P.ink, 0.16));
    });
    drawRainbowBridge(ctx, w, L, s * 0.95, '#6f5a3d', P.accent, P.ink, t);
    // printing table
    const tx = w * 0.52;
    ctx.fillStyle = rgba('#3d2d20', 0.82);
    ctx.fillRect(tx - 84 * s, base - 56 * s, 170 * s, 9 * s);
    ctx.fillRect(tx - 72 * s, base - 48 * s, 7 * s, 48 * s);
    ctx.fillRect(tx + 62 * s, base - 48 * s, 7 * s, 48 * s);
    // movable type blocks
    for (let i = 0; i < 5; i++) {
      for (let k = 0; k < 2; k++) {
        ctx.fillStyle = rgba(i % 2 ? '#8d6d48' : '#a4825b', 0.95);
        roundRect(ctx, tx - 70 * s + i * 17 * s, base - 70 * s - k * 14 * s, 13 * s, 12 * s, 1.5 * s);
        ctx.fill();
      }
    }
    // celadon vases
    [0.6, 0.625].forEach(function (p, i) {
      const x = w * p;
      const hh = (88 - i * 18) * s;
      const grad = ctx.createLinearGradient(x - 20 * s, 0, x + 20 * s, 0);
      grad.addColorStop(0, '#7da99a');
      grad.addColorStop(0.5, '#b8d5c6');
      grad.addColorStop(1, '#648f80');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x - 11 * s, base - hh);
      ctx.bezierCurveTo(x - 12 * s, base - hh * 0.72, x - 26 * s, base - hh * 0.55, x - 22 * s, base - hh * 0.2);
      ctx.bezierCurveTo(x - 18 * s, base, x + 18 * s, base, x + 22 * s, base - hh * 0.2);
      ctx.bezierCurveTo(x + 26 * s, base - hh * 0.55, x + 12 * s, base - hh * 0.72, x + 11 * s, base - hh);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgba(P.accent, 0.45);
      ctx.lineWidth = 1.3 * s;
      ctx.beginPath();
      ctx.ellipse(x, base - hh * 0.55, 16 * s, 5 * s, 0, 0, TAU);
      ctx.stroke();
    });
    // hanging willow on the right
    ctx.strokeStyle = rgba('#4d6f4f', 0.42);
    ctx.lineWidth = 2.6 * s;
    for (let i = 0; i < 6; i++) {
      const x = w * 0.83 + i * 19 * s;
      const top = L.groundY - 282 * s;
      const midX = x - 20 * s;
      const midY = L.groundY - 190 * s;
      const endX = x - 8 * s + Math.sin(t + i) * 8 * s;
      const endY = L.groundY - 118 * s;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.quadraticCurveTo(midX, midY, endX, endY);
      ctx.stroke();
      for (let k = 0; k < 4; k++) {
        const p = 0.28 + k * 0.18;
        const lx = (1 - p) * (1 - p) * x + 2 * (1 - p) * p * midX + p * p * endX;
        const ly = (1 - p) * (1 - p) * top + 2 * (1 - p) * p * midY + p * p * endY;
        ctx.fillStyle = rgba('#4d6f4f', 0.3);
        ctx.beginPath();
        ctx.ellipse(lx + (k % 2 ? 8 : -7) * s, ly + 4 * s, 12 * s, 2.6 * s, 0.8, 0, TAU);
        ctx.fill();
      }
    }
    cloudBand(ctx, w, h, h * 0.37, '#f7f5e6', 0.42, t * 6);
    birds(ctx, w * 0.42, h * 0.22, s * 1.6, P.ink, t);
  }

  function drawSceneMing(ctx, w, h, L, P, era, t) {
    const s = L.scale;
    const base = L.landBase;
    drawPalaceHall(ctx, w * 0.75, base, s * 0.9, '#9c332a', '#d9a33f', '#f0c35c');
    // water beneath the treasure ship
    const shipWater = ctx.createLinearGradient(0, base - 20 * s, 0, base + 42 * s);
    shipWater.addColorStop(0, rgba(P.accent2, 0.3));
    shipWater.addColorStop(0.55, rgba(P.accent2, 0.16));
    shipWater.addColorStop(1, rgba(P.ink, 0.34));
    ctx.fillStyle = shipWater;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, base + 10 * s, w * 0.14, 34 * s, 0, 0, TAU);
    ctx.fill();
    drawWaterWaves(ctx, w * 0.39, w * 0.61, base + 16 * s, P.accent, t, 0.24);
    // treasure ship on left water
    drawTreasureShip(ctx, w * 0.5, base - 2 * s, s * 0.75, '#5b2922', '#b14732', P.accent, t);
    // blue-white porcelain in foreground
    const x = w * 0.6;
    const grad = ctx.createLinearGradient(x - 26 * s, 0, x + 26 * s, 0);
    grad.addColorStop(0, '#6d94b1');
    grad.addColorStop(0.45, '#e9f0ef');
    grad.addColorStop(1, '#527b9d');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x - 12 * s, base - 108 * s);
    ctx.bezierCurveTo(x - 14 * s, base - 78 * s, x - 32 * s, base - 62 * s, x - 26 * s, base - 22 * s);
    ctx.bezierCurveTo(x - 22 * s, base + 2 * s, x + 22 * s, base + 2 * s, x + 26 * s, base - 22 * s);
    ctx.bezierCurveTo(x + 32 * s, base - 62 * s, x + 14 * s, base - 78 * s, x + 12 * s, base - 108 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#2f5f88', 0.62);
    ctx.lineWidth = 2 * s;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(x, base - 62 * s - i * 13 * s, 21 * s, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(x - 18 * s, base - 38 * s);
    ctx.quadraticCurveTo(x, base - 28 * s, x + 18 * s, base - 38 * s);
    ctx.stroke();
    // palace wall baseline
    ctx.fillStyle = rgba('#7c2c25', 0.55);
    ctx.fillRect(w * 0.52, L.groundY - 20 * s, w * 0.3, 30 * s);
    cloudBand(ctx, w, h, h * 0.31, P.mist, 0.32, t * 5);
    birds(ctx, w * 0.44, h * 0.19, s * 1.6, P.ink, t);
  }

  function drawSceneModern(ctx, w, h, L, P, era, t) {
    const s = L.scale;
    const base = L.landBase;
    drawFactory(ctx, w * 0.74, base, s * 0.9, '#56534b', P.accent);
    drawSteamTrain(ctx, w * 0.52, base + 14 * s, s * 0.78, '#4c4b46', P.accent, t);
    // iron bridge silhouette
    ctx.strokeStyle = rgba(P.ink, 0.45);
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(w * 0.36, L.groundY - 40 * s);
    ctx.quadraticCurveTo(w * 0.52, L.groundY - 180 * s, w * 0.68, L.groundY - 40 * s);
    ctx.stroke();
    ctx.lineWidth = 2 * s;
    for (let i = 1; i < 8; i++) {
      const p = i / 8;
      const x = w * 0.36 + (w * 0.32) * p;
      const y = L.groundY - 40 * s - Math.sin(p * Math.PI) * 140 * s;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, L.groundY - 40 * s + 10 * s);
      ctx.stroke();
    }
    ctx.fillStyle = rgba(P.ink, 0.4);
    ctx.fillRect(w * 0.35, L.groundY - 46 * s, w * 0.34, 6 * s);
    ctx.strokeStyle = rgba(P.ink, 0.28);
    ctx.lineWidth = 1.4 * s;
    for (let i = 0; i < 9; i++) {
      const x = w * 0.36 + (w * 0.32) * (i / 8);
      ctx.beginPath();
      ctx.moveTo(x, L.groundY - 42 * s);
      ctx.lineTo(x + (w * 0.32) / 20, L.groundY - 74 * s);
      ctx.stroke();
    }
    // distant city
    ctx.fillStyle = rgba(P.near, 0.48);
    for (let i = 0; i < 9; i++) {
      const x = w * 0.42 + i * 32 * s;
      const hh = 40 + (i % 3) * 30;
      ctx.fillRect(x, L.groundY - hh * s, 26 * s, hh * s);
    }
    // rain
    ctx.strokeStyle = rgba('#d9e2e2', 0.14);
    ctx.lineWidth = 1;
    const rng = mulberry32(1999);
    for (let i = 0; i < 80; i++) {
      const x = rng() * w;
      const y = (rng() * h + t * 190) % h;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 9, y + 22);
      ctx.stroke();
    }
  }

  function drawSceneNewChina(ctx, w, h, L, P, era, t) {
    const s = L.scale;
    const base = L.landBase;
    drawGateTiananmen(ctx, w * 0.72, base, s * 0.88, '#9f2c25', '#d7a13f', P.accent);
    // satellite (far above)
    drawSatellite(ctx, w * 0.17, h * 0.2, s * 1.1, '#cbd6d8', P.accent, t, true);
    // tractor
    const tx = w * 0.48;
    const ty = base;
    ctx.fillStyle = rgba(P.ink, 0.78);
    roundRect(ctx, tx - 60 * s, ty - 76 * s, 86 * s, 44 * s, 8 * s);
    ctx.fill();
    ctx.fillStyle = rgba(P.ink, 0.85);
    ctx.fillRect(tx - 42 * s, ty - 104 * s, 42 * s, 32 * s);
    ctx.fillStyle = rgba(P.near, 0.9);
    ctx.beginPath();
    ctx.arc(tx - 46 * s, ty - 26 * s, 28 * s, 0, TAU);
    ctx.arc(tx + 36 * s, ty - 18 * s, 18 * s, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba(P.accent, 0.5);
    ctx.beginPath();
    ctx.arc(tx - 46 * s, ty - 26 * s, 11 * s, 0, TAU);
    ctx.arc(tx + 36 * s, ty - 18 * s, 7 * s, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#3a2018', 0.8);
    ctx.fillRect(tx - 40 * s, ty - 118 * s, 6 * s, 30 * s);
    // oil derrick silhouette
    ctx.strokeStyle = rgba(P.ink, 0.55);
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(w * 0.545, L.groundY - 20 * s);
    ctx.lineTo(w * 0.585, L.groundY - 210 * s);
    ctx.lineTo(w * 0.625, L.groundY - 20 * s);
    ctx.stroke();
    ctx.lineWidth = 1.5 * s;
    for (let i = 0; i < 4; i++) {
      const y = L.groundY - 50 * s - i * 38 * s;
      ctx.beginPath();
      ctx.moveTo(w * 0.57 - i * 6 * s, y);
      ctx.lineTo(w * 0.6 + i * 6 * s, y);
      ctx.stroke();
    }
    // red flags row on wall
    for (let i = 0; i < 5; i++) {
      const x = w * 0.6 + i * 28 * s;
      ctx.strokeStyle = rgba('#3a2b20', 0.7);
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.moveTo(x, base - 150 * s);
      ctx.lineTo(x, base - 196 * s);
      ctx.stroke();
      ctx.fillStyle = P.accent;
      ctx.beginPath();
      ctx.moveTo(x, base - 194 * s);
      ctx.lineTo(x + 17 * s, base - 187 * s);
      ctx.lineTo(x, base - 179 * s);
      ctx.closePath();
      ctx.fill();
    }
    cloudBand(ctx, w, h, h * 0.34, P.mist, 0.28, t * 7);
    birds(ctx, w * 0.48, h * 0.18, s * 1.8, P.ink, t);
  }

  function drawSceneReform(ctx, w, h, L, P, era, t) {
    const s = L.scale;
    const base = L.landBase;
    drawSkyline(ctx, w * 0.72, base, s * 0.86, [rgba(P.near, 0.92), rgba(P.mid, 0.95), rgba(P.ink, 0.85)], t, true);
    drawGreenTrain(ctx, w * 0.5, base + 20 * s, s * 0.78, '#2f6b4f', P.accent);
    // highway flyover
    ctx.strokeStyle = rgba(P.mid, 0.7);
    ctx.lineWidth = 7 * s;
    ctx.beginPath();
    ctx.moveTo(w * 0.43, L.groundY - 70 * s);
    ctx.quadraticCurveTo(w * 0.6, L.groundY - 130 * s, w * 0.9, L.groundY - 50 * s);
    ctx.stroke();
    ctx.strokeStyle = rgba(P.accent, 0.25);
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(w * 0.43, L.groundY - 74 * s);
    ctx.quadraticCurveTo(w * 0.6, L.groundY - 134 * s, w * 0.9, L.groundY - 54 * s);
    ctx.stroke();
    // street lamps
    for (let i = 0; i < 3; i++) {
      const x = w * 0.64 + i * 70 * s;
      ctx.strokeStyle = rgba(P.ink, 0.8);
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.moveTo(x, base);
      ctx.lineTo(x, base - 150 * s);
      ctx.stroke();
      ctx.fillStyle = rgba(P.accent2, 0.55);
      ctx.beginPath();
      ctx.arc(x + 8 * s, base - 150 * s, 5 * s, 0, TAU);
      ctx.fill();
    }
    cloudBand(ctx, w, h, h * 0.36, P.mist, 0.2, t * 6);
    cloudBand(ctx, w, h, h * 0.44, P.mist, 0.16, -t * 5);
  }

  function drawSceneToday(ctx, w, h, L, P, era, t) {
    const s = L.scale;
    const base = L.landBase;
    // green hills
    ctx.fillStyle = rgba('#1c5946', 0.55);
    ctx.beginPath();
    ctx.moveTo(0, L.groundY + 33 * s);
    ctx.bezierCurveTo(w * 0.2, L.groundY - 40 * s, w * 0.35, L.groundY + 20 * s, w * 0.5, L.groundY - 8 * s);
    ctx.bezierCurveTo(w * 0.68, L.groundY - 40 * s, w * 0.82, L.groundY + 28 * s, w, L.groundY + 14 * s);
    ctx.lineTo(w, L.groundY + 90 * s);
    ctx.lineTo(0, L.groundY + 90 * s);
    ctx.closePath();
    ctx.fill();
    // station in sky
    drawTianGong(ctx, w * 0.16, h * 0.2, s * 1.1, P.accent, t);
    // earth arc? distant glow
    drawHighSpeedTrain(ctx, w * 0.52, base - 26 * s, s * 0.78, t);
    // wind turbines
    drawWindTurbine(ctx, w * 0.49, L.groundY + 24 * s, s * 0.76, rgba('#dfe9e8', 0.6), t);
    drawWindTurbine(ctx, w * 0.545, L.groundY + 12 * s, s * 0.58, rgba('#dfe9e8', 0.45), t + 1);
    drawWindTurbine(ctx, w * 0.4, L.groundY + 10 * s, s * 0.48, rgba('#dfe9e8', 0.38), t + 2);
    // solar panels
    drawSolarPanels(ctx, w * 0.31, base + 6 * s, s * 0.9, P.accent, P.accent2);
    // distant skyline right
    drawSkyline(ctx, w * 0.8, base, s * 0.44, [rgba(P.mid, 0.9), rgba(P.near, 0.85), rgba(P.ink, 0.8)], t, true);
    // maglev arc / light trail
    ctx.strokeStyle = rgba(P.accent, 0.2);
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(w * 0.48, L.groundY - 30 * s);
    ctx.quadraticCurveTo(w * 0.6, L.groundY - 140 * s, w * 0.85, L.groundY - 80 * s);
    ctx.stroke();
    cloudBand(ctx, w, h, h * 0.3, P.mist, 0.25, t * 8);
    cloudBand(ctx, w, h, h * 0.39, P.mist, 0.18, -t * 6);
  }

  const SCENES = {
    dawn: drawSceneDawn,
    bronze: drawSceneBronze,
    han: drawSceneHan,
    wei: drawSceneWei,
    tang: drawSceneTang,
    song: drawSceneSong,
    ming: drawSceneMing,
    modern: drawSceneModern,
    newchina: drawSceneNewChina,
    reform: drawSceneReform,
    today: drawSceneToday
  };

  /* ------------------------------------------------------------------ */
  /* Particles                                                          */
  /* ------------------------------------------------------------------ */

  function drawParticles(ctx, w, h, L, type, P, t) {
    ctx.save();
    const rng = mulberry32(type.length * 877 + 13);
    const count = L.mobile ? 26 : 42;
    for (let i = 0; i < count; i++) {
      const bx = rng() * w;
      const by = rng() * h * 0.8 + h * 0.05;
      const speed = 0.4 + rng() * 1.1;
      const phase = rng() * TAU;
      const x = (bx - t * (L.mobile ? 16 : 28) * speed + Math.sin(t * 0.35 + phase) * 18) % (w + 80);
      const px = x < -40 ? x + w + 80 : x;
      const py = by + Math.cos(t * 0.5 + phase) * 12;
      const a = 0.2 + rng() * 0.5;
      if (type === 'rain') {
        ctx.strokeStyle = rgba('#e6eae6', 0.14);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - 8, py + 18);
        ctx.stroke();
        continue;
      }
      if (type === 'petals') {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(t * 0.6 * speed + phase);
        ctx.fillStyle = rgba(i % 3 ? '#f6d3ca' : '#f2b9a9', a * 0.75);
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.5, 2.5, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
        continue;
      }
      if (type === 'leaves') {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(t * 0.4 * speed + phase);
        ctx.fillStyle = rgba(i % 2 ? '#b8c58e' : '#d8c27e', a * 0.7);
        ctx.beginPath();
        ctx.ellipse(0, 0, 6, 2.2, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
        continue;
      }
      if (type === 'bokeh') {
        const r = 2 + rng() * 8;
        ctx.fillStyle = rgba(i % 2 ? '#ffcb72' : '#6fe4f0', a * 0.35);
        ctx.beginPath();
        ctx.arc(px, py, r, 0, TAU);
        ctx.fill();
        continue;
      }
      if (type === 'stars') {
        const tw = 0.45 + 0.5 * (0.5 + 0.5 * Math.sin(t * 2 + phase));
        ctx.fillStyle = rgba(i % 3 ? '#d9f8f6' : '#ffe2a1', a * tw);
        ctx.beginPath();
        ctx.arc(px, py * 0.65, 1 + rng() * 1.8, 0, TAU);
        ctx.fill();
        continue;
      }
      if (type === 'snow') {
        ctx.fillStyle = rgba('#fff6e5', a * 0.7);
        ctx.beginPath();
        ctx.arc(px, py, 1 + rng() * 2.4, 0, TAU);
        ctx.fill();
        continue;
      }
      if (type === 'embers' || type === 'sparks') {
        ctx.fillStyle = rgba(i % 2 ? '#ffb35c' : '#ff7e4a', a * 0.7);
        const r = 1 + rng() * 2.2;
        ctx.beginPath();
        ctx.arc(px, py - (t * 14 * speed) % 140, r, 0, TAU);
        ctx.fill();
        continue;
      }
      if (type === 'sand') {
        ctx.fillStyle = rgba('#f0d28f', a * 0.45);
        ctx.fillRect(px, py, 2 + rng() * 8, 1.4);
        continue;
      }
      // pollen / motes
      const tw = 0.55 + 0.45 * Math.sin(t * 1.1 + phase);
      ctx.fillStyle = rgba(i % 2 ? '#fff0b7' : '#f4d487', a * 0.55 * tw);
      ctx.beginPath();
      ctx.arc(px, py, 1 + rng() * 2.2, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* Pelican rider                                                      */
  /* ------------------------------------------------------------------ */

  function drawBasketArtifact(ctx, type, x, y, s, t) {
    ctx.save();
    ctx.translate(x, y);
    if (type === 'cong') {
      ctx.fillStyle = '#78a590';
      ctx.strokeStyle = rgba('#e5f3e7', 0.55);
      ctx.lineWidth = 1.4;
      roundRect(ctx, -11 * s, -20 * s, 22 * s, 28 * s, 3 * s);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(30,65,56,.8)';
      ctx.beginPath();
      ctx.ellipse(0, -18 * s, 7 * s, 2.5 * s, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = rgba('#e5f3e7', 0.4);
      ctx.beginPath();
      ctx.moveTo(-9 * s, -8 * s);
      ctx.lineTo(9 * s, -8 * s);
      ctx.moveTo(-9 * s, 0);
      ctx.lineTo(9 * s, 0);
      ctx.stroke();
    } else if (type === 'ding') {
      ctx.fillStyle = '#a58a4f';
      ctx.strokeStyle = rgba('#e7c77b', 0.6);
      ctx.lineWidth = 1.2;
      roundRect(ctx, -14 * s, -15 * s, 28 * s, 15 * s, 5 * s);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-12 * s, -24 * s, 4 * s, 10 * s);
      ctx.fillRect(8 * s, -24 * s, 4 * s, 10 * s);
      ctx.fillRect(-11 * s, 0, 4 * s, 9 * s);
      ctx.fillRect(7 * s, 0, 4 * s, 9 * s);
      ctx.fillRect(-2 * s, 0, 4 * s, 9 * s);
    } else if (type === 'scroll') {
      ctx.fillStyle = '#c9a96e';
      for (let i = 0; i < 5; i++) {
        roundRect(ctx, -16 * s + i * 7 * s, -22 * s, 5 * s, 34 * s, 1.5 * s);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(98,68,39,.75)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-16 * s, -12 * s);
      ctx.lineTo(19 * s, -12 * s);
      ctx.moveTo(-16 * s, -2 * s);
      ctx.lineTo(19 * s, -2 * s);
      ctx.stroke();
    } else if (type === 'brush') {
      ctx.strokeStyle = '#3a2a1c';
      ctx.lineWidth = 4 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-6 * s, 13 * s);
      ctx.lineTo(8 * s, -18 * s);
      ctx.stroke();
      ctx.fillStyle = '#ede4cf';
      ctx.beginPath();
      ctx.arc(9 * s, -19 * s, 4 * s, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#2b2119';
      ctx.beginPath();
      ctx.arc(11 * s, -22 * s, 2.4 * s, 0, TAU);
      ctx.fill();
    } else if (type === 'wine') {
      ctx.fillStyle = '#c95837';
      ctx.beginPath();
      ctx.ellipse(0, -8 * s, 14 * s, 16 * s, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#d6a33c';
      ctx.fillRect(-5 * s, -28 * s, 10 * s, 8 * s);
      ctx.beginPath();
      ctx.arc(0, -30 * s, 6 * s, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = '#f1c766';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, -8 * s, 8 * s, 0, TAU);
      ctx.stroke();
    } else if (type === 'vase') {
      const blue = document.body && document.body.dataset.eraId === 'ming';
      ctx.fillStyle = blue ? '#e9f0ef' : '#a9cfc0';
      ctx.beginPath();
      ctx.moveTo(-6 * s, -19 * s);
      ctx.bezierCurveTo(-7 * s, -9 * s, -16 * s, -2 * s, -12 * s, 13 * s);
      ctx.bezierCurveTo(-8 * s, 20 * s, 8 * s, 20 * s, 12 * s, 13 * s);
      ctx.bezierCurveTo(16 * s, -2 * s, 7 * s, -9 * s, 6 * s, -19 * s);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = blue ? 'rgba(48,96,139,.8)' : 'rgba(56,114,97,.75)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -1 * s, 7 * s, 0.2, Math.PI - 0.2);
      ctx.stroke();
    } else if (type === 'gear') {
      ctx.save();
      ctx.translate(0, -2 * s);
      ctx.rotate(t * 1.2);
      ctx.strokeStyle = '#d0b37a';
      ctx.lineWidth = 3.4 * s;
      ctx.beginPath();
      ctx.arc(0, 0, 12 * s, 0, TAU);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 13 * s, Math.sin(a) * 13 * s);
        ctx.lineTo(Math.cos(a) * 18 * s, Math.sin(a) * 18 * s);
        ctx.stroke();
      }
      ctx.restore();
    } else if (type === 'radio') {
      ctx.fillStyle = '#6f5b48';
      roundRect(ctx, -17 * s, -17 * s, 34 * s, 28 * s, 4 * s);
      ctx.fill();
      ctx.fillStyle = '#e7c777';
      ctx.beginPath();
      ctx.arc(-6 * s, -3 * s, 5 * s, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#2e261e';
      ctx.fillRect(2 * s, -10 * s, 10 * s, 14 * s);
      ctx.strokeStyle = '#c9b585';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(14 * s, -17 * s);
      ctx.lineTo(26 * s, -32 * s);
      ctx.stroke();
    } else if (type === 'tape') {
      ctx.fillStyle = '#30303b';
      roundRect(ctx, -18 * s, -14 * s, 36 * s, 24 * s, 3 * s);
      ctx.fill();
      ctx.strokeStyle = '#f1c766';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#d9d2bc';
      ctx.beginPath();
      ctx.arc(-7 * s, -2 * s, 4.5 * s, 0, TAU);
      ctx.arc(7 * s, -2 * s, 4.5 * s, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#30303b';
      ctx.beginPath();
      ctx.arc(-7 * s, -2 * s, 1.6 * s, 0, TAU);
      ctx.arc(7 * s, -2 * s, 1.6 * s, 0, TAU);
      ctx.fill();
    } else if (type === 'satellite') {
      ctx.fillStyle = '#dfe7e8';
      roundRect(ctx, -8 * s, -12 * s, 16 * s, 24 * s, 3 * s);
      ctx.fill();
      ctx.fillStyle = '#5d9fe6';
      ctx.fillRect(-24 * s, -7 * s, 14 * s, 14 * s);
      ctx.fillRect(10 * s, -7 * s, 14 * s, 14 * s);
      ctx.strokeStyle = '#cbe1ff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-24 * s, -7 * s);
      ctx.lineTo(-10 * s, 7 * s);
      ctx.moveTo(10 * s, -7 * s);
      ctx.lineTo(24 * s, 7 * s);
      ctx.stroke();
      ctx.strokeStyle = '#f0cf88';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -12 * s);
      ctx.lineTo(0, -22 * s);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBasket(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#8f6a3f';
    ctx.beginPath();
    ctx.moveTo(-27 * s, 0);
    ctx.lineTo(-22 * s, 26 * s);
    ctx.lineTo(24 * s, 26 * s);
    ctx.lineTo(29 * s, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#e1bd7d', 0.45);
    ctx.lineWidth = 1.2 * s;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-23 * s + i * 3 * s, 4 * s + i * 5 * s);
      ctx.lineTo(24 * s - i * 3 * s, 4 * s + i * 5 * s);
      ctx.stroke();
    }
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(-27 * s, 0);
    ctx.quadraticCurveTo(0, -14 * s, 29 * s, 0);
    ctx.stroke();
    ctx.restore();
  }

  function drawRider(ctx, w, h, L, era, t, opts) {
    const P = era.palette;
    const mobile = L.mobile;
    const baseScale = clamp(h / 900, 0.64, 1.34) * (mobile ? 0.78 : 1.06);
    const s = baseScale;
    const xRatio = opts && opts.xRatio ? opts.xRatio : (mobile ? 0.5 : 0.37);
    const x = w * xRatio;
    const y = L.roadCenter + h * 0.006;
    const bob = Math.sin(t * 2.6) * 1.4;
    const wheelAngle = t * (opts && opts.rideSpeed ? opts.rideSpeed : 8);

    ctx.save();
    // ground shadow
    ctx.fillStyle = rgba(P.ink, 0.22);
    ctx.beginPath();
    ctx.ellipse(x - 8 * s, y + 5 * s, 150 * s, 13 * s, 0, 0, TAU);
    ctx.fill();

    // dust / speed wake
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const d = (t * 38 + i * 20) % 90;
      ctx.fillStyle = rgba(P.road, 0.16 - i * 0.028);
      ctx.beginPath();
      ctx.arc(x - (112 + d) * s, y - (7 + i * 5) * s, (8 + i * 3) * s, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    ctx.translate(x, y);
    ctx.scale(s, s);

    // wheels
    function wheel(cx) {
      ctx.save();
      ctx.translate(cx, -42);
      ctx.rotate(wheelAngle);
      ctx.strokeStyle = '#17201f';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 0, 42, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(238,221,184,.6)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 35, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(234,216,180,.45)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 33, Math.sin(a) * 33);
        ctx.stroke();
      }
      ctx.fillStyle = '#c8a35b';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    wheel(-64);
    wheel(64);

    // frame
    ctx.strokeStyle = '#1b2725';
    ctx.lineWidth = 5.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // rear triangle
    ctx.beginPath();
    ctx.moveTo(-64, -42);
    ctx.lineTo(-22, -140);
    ctx.lineTo(0, -48);
    ctx.lineTo(-64, -42);
    ctx.stroke();
    // main triangle
    ctx.beginPath();
    ctx.moveTo(-22, -140);
    ctx.lineTo(52, -130);
    ctx.lineTo(0, -48);
    ctx.stroke();
    // down tube
    ctx.beginPath();
    ctx.moveTo(52, -130);
    ctx.lineTo(0, -48);
    ctx.stroke();
    // fork
    ctx.beginPath();
    ctx.moveTo(52, -130);
    ctx.lineTo(64, -84);
    ctx.lineTo(64, -42);
    ctx.stroke();
    // handlebar
    ctx.beginPath();
    ctx.moveTo(52, -130);
    ctx.lineTo(58, -158);
    ctx.lineTo(80, -158);
    ctx.stroke();
    // seat post and seat
    ctx.beginPath();
    ctx.moveTo(-22, -140);
    ctx.lineTo(-26, -154);
    ctx.stroke();
    ctx.fillStyle = '#3a2b22';
    roundRect(ctx, -48, -162, 44, 9, 4);
    ctx.fill();
    // chain guard
    ctx.strokeStyle = 'rgba(214,186,131,.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-64, -43);
    ctx.lineTo(0, -50);
    ctx.stroke();
    // gold lugs
    ctx.fillStyle = '#c6a45e';
    [[-64, -42], [-22, -140], [52, -130], [64, -42]].forEach(function (p) {
      ctx.beginPath();
      ctx.arc(p[0], p[1], 3.2, 0, TAU);
      ctx.fill();
    });

    // pedals and crank
    const crankA = t * 6.4;
    const pedalNear = { x: Math.cos(crankA) * 17, y: -48 + Math.sin(crankA) * 17 };
    const pedalFar = { x: Math.cos(crankA + Math.PI) * 17, y: -48 + Math.sin(crankA + Math.PI) * 17 };
    ctx.strokeStyle = '#56605b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.lineTo(pedalFar.x, pedalFar.y);
    ctx.stroke();
    ctx.strokeStyle = '#262e2b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.lineTo(pedalNear.x, pedalNear.y);
    ctx.stroke();
    ctx.fillStyle = '#c9aa68';
    roundRect(ctx, pedalFar.x - 9, pedalFar.y - 2, 18, 4, 2);
    ctx.fill();
    roundRect(ctx, pedalNear.x - 9, pedalNear.y - 2, 18, 4, 2);
    ctx.fill();

    // pelican legs (behind frame foreground)
    ctx.save();
    ctx.strokeStyle = '#d98f3d';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    // far leg
    ctx.beginPath();
    ctx.moveTo(-8, -158);
    ctx.quadraticCurveTo(-26, -110, pedalFar.x - 2, pedalFar.y - 2);
    ctx.stroke();
    // near leg
    ctx.beginPath();
    ctx.moveTo(2, -156);
    ctx.quadraticCurveTo(20, -108, pedalNear.x + 1, pedalNear.y - 2);
    ctx.stroke();
    // webbed feet
    ctx.fillStyle = '#e6a34a';
    ctx.beginPath();
    ctx.ellipse(pedalFar.x - 2, pedalFar.y - 3, 10, 4, -0.1, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(pedalNear.x + 1, pedalNear.y - 3, 10, 4, -0.1, 0, TAU);
    ctx.fill();
    ctx.restore();

    // ---- pelican upper body group ----
    ctx.save();
    ctx.translate(0, bob);
    ctx.rotate(Math.sin(t * 2.6 + 0.8) * 0.006);

    // scarf (behind body)
    const wave = Math.sin(t * 5.2);
    const wave2 = Math.sin(t * 4.4 + 1.4);
    ctx.fillStyle = '#c8452f';
    ctx.beginPath();
    ctx.moveTo(24, -236);
    ctx.bezierCurveTo(-2, -244 + wave * 7, -38, -218 - wave2 * 8, -88, -236 + wave * 12);
    ctx.bezierCurveTo(-50, -210 - wave2 * 3, -10, -220 + wave * 4, 28, -224);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(150,41,27,.85)';
    ctx.beginPath();
    ctx.moveTo(22, -230);
    ctx.bezierCurveTo(-6, -228 - wave2 * 5, -32, -200 + wave * 6, -70, -210 + wave2 * 10);
    ctx.bezierCurveTo(-36, -194 + wave * 2, -2, -210, 26, -220);
    ctx.closePath();
    ctx.fill();

    // tail feathers (behind body)
    ctx.fillStyle = '#e9dfcc';
    ctx.beginPath();
    ctx.moveTo(-48, -198);
    ctx.quadraticCurveTo(-92, -210, -104, -182);
    ctx.quadraticCurveTo(-84, -174, -78, -160);
    ctx.quadraticCurveTo(-96, -150, -70, -144);
    ctx.quadraticCurveTo(-40, -160, -44, -176);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(68,74,70,.26)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // body
    const bodyGrad = ctx.createLinearGradient(-42, -232, 38, -146);
    bodyGrad.addColorStop(0, '#fffdf5');
    bodyGrad.addColorStop(0.62, '#f4eddd');
    bodyGrad.addColorStop(1, '#d9d1bf');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(-8, -190, 61, 45, -0.13, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(42,50,46,.16)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // neck
    ctx.strokeStyle = 'rgba(42,50,46,.18)';
    ctx.lineWidth = 29;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(25, -212);
    ctx.quadraticCurveTo(36, -240, 50, -256);
    ctx.stroke();
    ctx.strokeStyle = '#faf5e9';
    ctx.lineWidth = 25.5;
    ctx.beginPath();
    ctx.moveTo(25, -212);
    ctx.quadraticCurveTo(36, -240, 50, -256);
    ctx.stroke();

    // head
    ctx.fillStyle = '#fbf7ec';
    ctx.beginPath();
    ctx.arc(55, -263, 24, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(42,50,46,.18)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // cheek
    ctx.fillStyle = 'rgba(236,180,130,.2)';
    ctx.beginPath();
    ctx.ellipse(62, -253, 9, 7, 0, 0, TAU);
    ctx.fill();

    // beak / pouch
    const beakGrad = ctx.createLinearGradient(78, -268, 92, -210);
    beakGrad.addColorStop(0, '#f6b24a');
    beakGrad.addColorStop(0.55, '#ee9237');
    beakGrad.addColorStop(1, '#d97b2d');
    ctx.fillStyle = beakGrad;
    ctx.beginPath();
    ctx.moveTo(76, -273);
    ctx.quadraticCurveTo(124, -272, 167, -252);
    ctx.quadraticCurveTo(154, -244, 134, -240);
    ctx.quadraticCurveTo(130, -211, 106, -206);
    ctx.quadraticCurveTo(88, -208, 80, -235);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(126,71,26,.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // upper mandible
    ctx.fillStyle = '#f6b148';
    ctx.beginPath();
    ctx.moveTo(76, -273);
    ctx.quadraticCurveTo(126, -275, 169, -253);
    ctx.quadraticCurveTo(143, -253, 104, -247);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(126,71,26,.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // pouch rim highlight
    ctx.strokeStyle = 'rgba(255,214,141,.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(96, -228);
    ctx.quadraticCurveTo(112, -216, 133, -224);
    ctx.stroke();
    // eye
    ctx.fillStyle = '#1c2321';
    ctx.beginPath();
    ctx.arc(64, -270, 3.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.beginPath();
    ctx.arc(65.2, -271.2, 1.1, 0, TAU);
    ctx.fill();
    // eyebrow
    ctx.strokeStyle = 'rgba(54,58,52,.45)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(58, -279);
    ctx.quadraticCurveTo(66, -283, 73, -277);
    ctx.stroke();

    // scarf around neck (front)
    ctx.strokeStyle = '#c8452f';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(28, -235);
    ctx.quadraticCurveTo(39, -226, 50, -228);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,201,164,.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(31, -239);
    ctx.quadraticCurveTo(40, -232, 49, -233);
    ctx.stroke();
    // knot
    ctx.fillStyle = '#b43b29';
    ctx.beginPath();
    ctx.arc(27, -235, 7, 0, TAU);
    ctx.fill();

    // folded wing
    ctx.fillStyle = '#eee5d2';
    ctx.beginPath();
    ctx.moveTo(22, -220);
    ctx.bezierCurveTo(4, -212, -30, -204, -52, -180);
    ctx.bezierCurveTo(-42, -164, -26, -154, -6, -160);
    ctx.bezierCurveTo(18, -168, 32, -192, 30, -210);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(46,54,50,.2)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    // wing feather lines
    ctx.strokeStyle = 'rgba(75,83,77,.28)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(18 - i * 15, -205 + i * 8);
      ctx.quadraticCurveTo(-8 - i * 15, -190 + i * 8, -36 - i * 8, -180 + i * 9);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(55,64,60,.35)';
    ctx.beginPath();
    ctx.moveTo(-38, -164);
    ctx.quadraticCurveTo(-30, -154, -12, -158);
    ctx.quadraticCurveTo(-26, -168, -38, -164);
    ctx.fill();

    // wing arm reaching handlebar
    ctx.strokeStyle = 'rgba(46,54,50,.2)';
    ctx.lineWidth = 19;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(22, -211);
    ctx.quadraticCurveTo(52, -196, 78, -158);
    ctx.stroke();
    ctx.strokeStyle = '#f2ebda';
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(22, -211);
    ctx.quadraticCurveTo(52, -196, 78, -158);
    ctx.stroke();
    // feathers at wingtip
    ctx.fillStyle = '#ded5c2';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(82 + i * 2, -155 - i * 4, 9, 4, 0.35, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // ---- basket (unbobbed, attached to bike) ----
    drawBasket(ctx, 92, -146, 1);
    drawBasketArtifact(ctx, era.basketType, 92, -170, 1, t);

    // front lamp glow
    const lamp = ctx.createRadialGradient(78, -126, 2, 78, -126, 36);
    lamp.addColorStop(0, 'rgba(255,213,130,.45)');
    lamp.addColorStop(1, 'rgba(255,213,130,0)');
    ctx.fillStyle = lamp;
    ctx.beginPath();
    ctx.arc(78, -126, 36, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#e7c374';
    ctx.beginPath();
    ctx.arc(79, -128, 5, 0, TAU);
    ctx.fill();

    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* Frame composition                                                  */
  /* ------------------------------------------------------------------ */

  function drawEra(ctx, w, h, era, t) {
    const L = layout(w, h);
    ctx.save();
    drawSky(ctx, w, h, L, era, t);
    drawRidges(ctx, w, h, L, era);
    drawRidgesOverlay(ctx, w, h, L, era, t);
    drawGround(ctx, w, h, L, era, t);
    const sceneFn = SCENES[era.scene] || drawSceneDawn;
    sceneFn(ctx, w, h, L, era.palette, era, t);
    drawParticles(ctx, w, h, L, era.particle, era.palette, t);
    ctx.restore();
  }

  function drawRidgesOverlay(ctx, w, h, L, era, t) {
    // a few drifting mist ribbons to soften the mountains
    ctx.save();
    const P = era.palette;
    for (let i = 0; i < 3; i++) {
      const y = L.groundY - h * (0.065 + i * 0.045);
      const xoff = Math.sin(t * 0.1 + i * 2) * 60;
      const grad = ctx.createLinearGradient(0, y, 0, y + 30);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, rgba(P.mist, 0.5));
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(w * (0.32 + i * 0.25) + xoff, y, w * 0.36, 22, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawVignette(ctx, w, h, era) {
    const P = era.palette;
    const g = ctx.createRadialGradient(w * 0.5, h * 0.48, Math.min(w, h) * 0.3, w * 0.5, h * 0.52, Math.max(w, h) * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, rgba(P.ink, 0.38));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // gentle top darkening for chrome readability
    const top = ctx.createLinearGradient(0, 0, 0, h * 0.18);
    top.addColorStop(0, 'rgba(8,12,12,.34)');
    top.addColorStop(1, 'rgba(8,12,12,0)');
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, w, h * 0.18);
    // bottom darkening under timeline
    const bot = ctx.createLinearGradient(0, h * 0.74, 0, h);
    bot.addColorStop(0, 'rgba(6,10,10,0)');
    bot.addColorStop(1, 'rgba(6,10,10,.52)');
    ctx.fillStyle = bot;
    ctx.fillRect(0, h * 0.72, w, h * 0.28);
  }

  function render(ctx, w, h, config) {
    const eras = config.eras;
    const index = config.index;
    const local = config.local;
    const prevIndex = config.prevIndex;
    const t = config.time;
    const era = eras[index];
    const L = layout(w, h);
    ctx.save();
    ctx.clearRect(0, 0, w, h);
    drawEra(ctx, w, h, era, t);

    // ink wipe from previous era
    const wipeLen = 0.18;
    if (prevIndex != null && prevIndex >= 0 && prevIndex !== index && local < wipeLen) {
      const p = clamp(local / wipeLen, 0, 1);
      const edge = w * (1 - p);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-10, -10);
      ctx.lineTo(edge + 30, -10);
      for (let y = 0; y <= h + 20; y += Math.max(18, h / 40)) {
        const wobble = Math.sin(y * 0.017 + t * 1.6) * (26 + 18 * p) + Math.sin(y * 0.038 + t) * 8;
        ctx.lineTo(edge + wobble * (1 - p * 0.2), y);
      }
      ctx.lineTo(-10, h + 10);
      ctx.closePath();
      ctx.clip();
      drawEra(ctx, w, h, eras[prevIndex], t);
      // soft ink edge
      ctx.restore();
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = rgba(era.palette.ink, 0.14 * (1 - p));
      ctx.lineWidth = 22;
      ctx.beginPath();
      for (let y = 0; y <= h; y += 12) {
        const wobble = Math.sin(y * 0.017 + t * 1.6) * 26 + Math.sin(y * 0.038 + t) * 8;
        if (y === 0) ctx.moveTo(edge + wobble, y);
        else ctx.lineTo(edge + wobble, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    if (config.showRider !== false) {
      drawRider(ctx, w, h, L, era, t, {
        xRatio: config.riderX,
        rideSpeed: config.rideSpeed
      });
    }

    drawVignette(ctx, w, h, era);
    ctx.restore();
  }

  window.LongScrollArt = {
    render: render,
    layout: layout
  };
})();
