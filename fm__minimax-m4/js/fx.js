/* 鹈鹕飙车 —— 粒子与飘字：羽毛、尘土、火花、星星、提示文字、震屏 */
(function () {
  'use strict';
  const PP = window.PP;
  const G = PP.G;
  const FX = (PP.FX = { parts: [], texts: [], shake: 0 });

  const rnd = (a, b) => a + Math.random() * (b - a);

  FX.clear = function () {
    FX.parts.length = 0;
    FX.texts.length = 0;
    FX.shake = 0;
  };

  FX.feathers = function (x, y, n, col, spread) {
    spread = spread || 1;
    for (let i = 0; i < n; i++) {
      FX.parts.push({
        k: 'feather', x: x + rnd(-20, 20) * spread, y: y + rnd(-30, 10) * spread,
        vx: rnd(-190, 190) * spread, vy: rnd(-260, -60), g: 260,
        r: rnd(0, 6.28), vr: rnd(-7, 7), s: rnd(7, 15), life: rnd(0.6, 1.2), t: 0, c: col || '#ffffff',
      });
    }
  };

  FX.dust = function (x, y, n, col, size) {
    for (let i = 0; i < n; i++) {
      FX.parts.push({
        k: 'dust', x: x + rnd(-18, 18), y: y + rnd(-6, 6), vx: rnd(-60, 60), vy: rnd(-40, 20), g: -20,
        r: 0, vr: 0, s: rnd(8, 18) * (size || 1), life: rnd(0.35, 0.7), t: 0, c: col || 'rgba(214,190,140,0.7)',
      });
    }
  };

  FX.sparks = function (x, y, n) {
    for (let i = 0; i < n; i++) {
      FX.parts.push({
        k: 'spark', x: x, y: y, vx: rnd(-320, 320), vy: rnd(-360, 40), g: 900,
        r: 0, vr: 0, s: rnd(10, 22), life: rnd(0.25, 0.5), t: 0, c: i % 2 ? '#ffe14d' : '#ff9f1c',
      });
    }
  };

  FX.stars = function (x, y, n) {
    for (let i = 0; i < n; i++) {
      FX.parts.push({
        k: 'star', x: x + rnd(-30, 30), y: y + rnd(-20, 20), vx: rnd(-160, 160), vy: rnd(-300, -120), g: 500,
        r: rnd(0, 6.28), vr: rnd(-6, 6), s: rnd(8, 14), life: rnd(0.5, 0.9), t: 0, c: '#ffe14d',
      });
    }
  };

  FX.splash = function (x, y, n) {
    for (let i = 0; i < n; i++) {
      FX.parts.push({
        k: 'dust', x: x + rnd(-30, 30), y: y, vx: rnd(-200, 200), vy: rnd(-420, -120), g: 900,
        r: 0, vr: 0, s: rnd(6, 14), life: rnd(0.5, 0.9), t: 0, c: 'rgba(170,225,250,0.9)',
      });
    }
  };

  FX.ring = function (x, y, col) {
    FX.parts.push({ k: 'ring', x: x, y: y, vx: 0, vy: 0, g: 0, r: 0, vr: 0, s: 10, life: 0.4, t: 0, c: col || '#ffe14d' });
  };

  FX.text = function (str, x, y, col, size) {
    FX.texts.push({ s: str, x: x, y: y, vy: -70, c: col || '#ffffff', size: size || 26, life: 1.1, t: 0 });
  };

  FX.update = function (dt) {
    const ps = FX.parts;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.t += dt;
      if (p.t >= p.life) {
        ps[i] = ps[ps.length - 1];
        ps.pop();
        continue;
      }
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += p.vr * dt;
      if (p.k === 'feather') p.vx *= Math.exp(-2.2 * dt);
    }
    const ts = FX.texts;
    for (let i = ts.length - 1; i >= 0; i--) {
      const t = ts[i];
      t.t += dt;
      if (t.t >= t.life) {
        ts.splice(i, 1);
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= Math.exp(-2.5 * dt);
    }
    FX.shake = Math.max(0, FX.shake - dt * 38);
  };

  FX.draw = function (ctx) {
    const ps = FX.parts;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      const k = 1 - p.t / p.life;
      ctx.globalAlpha = Math.min(1, k * 2.2);
      if (p.k === 'feather') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        G.ell(ctx, 0, 0, p.s, p.s * 0.36);
        G.fill(ctx, p.c);
        ctx.strokeStyle = 'rgba(60,70,90,0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-p.s, 0);
        ctx.lineTo(p.s, 0);
        ctx.stroke();
        ctx.restore();
      } else if (p.k === 'dust') {
        G.ell(ctx, p.x, p.y, p.s * (1.6 - k * 0.6), p.s * (1.6 - k * 0.6));
        G.fill(ctx, p.c);
      } else if (p.k === 'spark') {
        ctx.strokeStyle = p.c;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        ctx.stroke();
      } else if (p.k === 'star') {
        PP.Riders.star(ctx, p.x, p.y, p.s, p.c);
      } else if (p.k === 'ring') {
        const r = p.s + (1 - k) * 70;
        ctx.strokeStyle = p.c;
        ctx.lineWidth = 5 * k;
        G.ell(ctx, p.x, p.y, r, r * 0.5);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    const ts = FX.texts;
    for (let i = 0; i < ts.length; i++) {
      const t = ts[i];
      ctx.globalAlpha = Math.min(1, (1 - t.t / t.life) * 2.5);
      G.text(ctx, t.s, t.x, t.y, t.size, t.c, { stroke: 'rgba(0,0,0,0.75)', lw: t.size * 0.22 });
    }
    ctx.globalAlpha = 1;
  };
})();
