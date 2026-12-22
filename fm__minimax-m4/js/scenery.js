/* 鹈鹕飙车 —— 路旁景物、车辆、道具：全部用代码画出来，没有任何外部图片 */
(function () {
  'use strict';
  const PP = window.PP;
  const G = PP.G;
  const SC = (PP.Scenery = { defs: {}, cache: {} });

  function def(name, w, h, res, draw, opt) {
    SC.defs[name] = Object.assign(
      { name: name, w: w, h: h, res: res, draw: draw, ax: w / 2, ay: h, solid: 0 },
      opt || {}
    );
  }
  // night=true 时返回一个压暗偏蓝的夜间版本（车辆压得轻一些，灯光和道具不变）
  SC.get = function (name, night) {
    const key = night ? name + ':n' : name;
    let s = SC.cache[key];
    if (!s) {
      const d = SC.defs[name];
      if (!d) throw new Error('未知景物：' + name);
      if (!night) {
        s = G.bake(d);
      } else {
        const dim = d.dim === undefined ? 0.44 : d.dim;
        s = G.bake({
          name: key, w: d.w, h: d.h, res: d.res, ax: d.ax, ay: d.ay, solid: d.solid, soft: d.soft, flat: d.flat, glow: d.glow,
          draw: function (x) {
            d.draw(x);
            if (dim > 0) {
              x.globalCompositeOperation = 'source-atop';
              x.fillStyle = 'rgba(10,16,58,' + dim + ')';
              x.fillRect(0, 0, d.w, d.h);
            }
          },
        });
      }
      SC.cache[key] = s;
    }
    return s;
  };
  SC.draw = function (ctx, name, sx, sy, k, ky) {
    G.draw(ctx, SC.get(name), sx, sy, k, ky);
  };

  // ---------------------------------------------------------------- 小零件
  function fishShape(ctx, x, y, len, body, belly, fin) {
    const hl = len / 2;
    G.poly(ctx, [x - hl * 0.5, y, x - hl, y - hl * 0.44, x - hl * 0.8, y, x - hl, y + hl * 0.44]);
    G.fill(ctx, fin || body);
    G.ell(ctx, x + hl * 0.08, y, hl * 0.62, hl * 0.36);
    G.fill(ctx, body);
    ctx.save();
    G.ell(ctx, x + hl * 0.08, y, hl * 0.62, hl * 0.36);
    ctx.clip();
    G.ell(ctx, x + hl * 0.12, y + hl * 0.34, hl * 0.6, hl * 0.24);
    G.fill(ctx, belly);
    ctx.restore();
    G.ell(ctx, x + hl * 0.46, y - hl * 0.08, hl * 0.075, hl * 0.075);
    G.fill(ctx, '#ffffff');
    G.ell(ctx, x + hl * 0.48, y - hl * 0.08, hl * 0.04, hl * 0.04);
    G.fill(ctx, '#111111');
  }

  function shadow(ctx, x, y, rx, ry) {
    G.ell(ctx, x, y, rx, ry);
    G.fill(ctx, 'rgba(0,0,0,0.28)');
  }

  function tire(ctx, x, y, w, h) {
    G.rr(ctx, x, y, w, h, w * 0.22);
    G.fill(ctx, '#1c1e26');
    G.rr(ctx, x + w * 0.2, y + h * 0.12, w * 0.6, h * 0.3, 4);
    G.fill(ctx, '#2d303b');
  }

  function plate(ctx, x, y, w, h, txt) {
    G.rr(ctx, x, y, w, h, 6);
    G.fill(ctx, '#f8f9fa');
    G.text(ctx, txt, x + w / 2, y + h / 2 + 1, h * 0.72, '#1b1b1b');
  }

  function tailLight(ctx, x, y, w, h) {
    G.rr(ctx, x, y, w, h, Math.min(w, h) * 0.3);
    G.fill(ctx, '#d7263d');
    G.rr(ctx, x + w * 0.18, y + h * 0.2, w * 0.64, h * 0.6, Math.min(w, h) * 0.2);
    G.fill(ctx, '#ff6b6b');
  }

  function glass(ctx, pts, col) {
    G.poly(ctx, pts);
    G.fill(ctx, col || '#2b3a55');
    ctx.save();
    G.poly(ctx, pts);
    ctx.clip();
    G.poly(ctx, [pts[0] + 18, pts[1], pts[0] + 70, pts[1], pts[0] + 30, pts[3], pts[0] - 22, pts[3]]);
    G.fill(ctx, 'rgba(255,255,255,0.16)');
    ctx.restore();
  }

  function frond(ctx, cx, cy, deg, len, droop, thick, col) {
    const a = (deg * Math.PI) / 180;
    const ex = cx + Math.cos(a) * len;
    const ey = cy + Math.sin(a) * len * 0.6 + droop;
    const mx = cx + Math.cos(a) * len * 0.5;
    const my = cy + Math.sin(a) * len * 0.3 - len * 0.16;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(mx, my - thick, ex, ey);
    ctx.quadraticCurveTo(mx, my + thick * 0.9, cx, cy);
    ctx.closePath();
    G.fill(ctx, col);
    ctx.strokeStyle = 'rgba(10,60,30,0.5)';
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  function palmDraw(lean, hgt, seed, dark) {
    return function (ctx) {
      const R = PP.rng(seed);
      const bx = 600;
      const by = 1500;
      const N = 22;
      const L = [];
      const Rt = [];
      let cx = bx;
      let cy = by;
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        cx = bx + lean * t * t;
        cy = by - hgt * t;
        const hw = PP.lerp(40, 20, t);
        L.push([cx - hw, cy]);
        Rt.push([cx + hw, cy]);
      }
      shadow(ctx, bx, by - 6, 130, 22);
      G.poly(ctx, L.flat().concat(Rt.slice().reverse().flat()));
      G.fill(ctx, '#a06c44');
      ctx.strokeStyle = 'rgba(70,40,20,0.4)';
      ctx.lineWidth = 6;
      for (let i = 1; i < N; i++) {
        ctx.beginPath();
        ctx.moveTo(L[i][0], L[i][1]);
        ctx.lineTo(Rt[i][0], Rt[i][1] + 8);
        ctx.stroke();
      }
      const greens = dark
        ? ['#1f7a3a', '#2b8a3e', '#23703a', '#2f9e44']
        : ['#2f9e44', '#37b24d', '#2b8a3e', '#40c057'];
      const fr = [
        [-172, 500, 150], [-150, 600, 90], [-122, 640, 40], [-96, 600, -10],
        [-66, 620, 50], [-38, 580, 110], [-12, 500, 170], [178, 480, 180],
      ];
      // 先画靠后的叶子，再画靠前的
      const order = [0, 7, 1, 6, 2, 5, 3, 4];
      for (let k = 0; k < order.length; k++) {
        const f = fr[order[k]];
        frond(ctx, cx, cy, f[0] + (R() - 0.5) * 8, f[1] * (0.94 + R() * 0.12), f[2], 64, greens[k % 4]);
      }
      for (let k = 0; k < 3; k++) {
        G.ell(ctx, cx - 34 + k * 34, cy + 30 + (k % 2) * 14, 30, 30);
        G.fill(ctx, '#6b4226');
        G.ell(ctx, cx - 42 + k * 34, cy + 22 + (k % 2) * 14, 9, 9);
        G.fill(ctx, 'rgba(255,255,255,0.18)');
      }
    };
  }
  def('palm', 1200, 1500, 0.6, palmDraw(-150, 1120, 11, false), { solid: 0.11 });
  def('palm2', 1200, 1500, 0.6, palmDraw(190, 1220, 23, true), { solid: 0.11 });
  def('palm3', 1200, 1500, 0.6, palmDraw(-60, 1040, 37, false), { solid: 0.11 });

  def('bush', 460, 300, 0.9, function (ctx) {
    shadow(ctx, 230, 290, 200, 16);
    const blobs = [
      [120, 210, 100, '#2b8a3e'], [320, 200, 110, '#2f9e44'], [220, 150, 120, '#37b24d'],
      [160, 230, 80, '#40c057'], [300, 240, 80, '#2b8a3e'], [230, 110, 70, '#51cf66'],
    ];
    for (const b of blobs) {
      G.ell(ctx, b[0], b[1], b[2], b[2] * 0.82);
      G.fill(ctx, b[3]);
    }
  }, { solid: 0.2 });

  def('rock', 560, 400, 0.9, function (ctx) {
    shadow(ctx, 280, 390, 250, 16);
    G.poly(ctx, [30, 392, 90, 220, 200, 90, 330, 60, 450, 150, 530, 300, 520, 392]);
    G.fill(ctx, '#8b8d96');
    G.poly(ctx, [200, 90, 330, 60, 450, 150, 360, 200, 240, 180]);
    G.fill(ctx, '#b9bbc3');
    G.poly(ctx, [30, 392, 90, 220, 200, 300, 520, 392]);
    G.fill(ctx, '#6e707a');
  }, { solid: 0.28 });

  def('rock2', 420, 280, 0.9, function (ctx) {
    shadow(ctx, 210, 272, 190, 14);
    G.poly(ctx, [20, 274, 70, 140, 180, 60, 300, 90, 400, 220, 390, 274]);
    G.fill(ctx, '#9a8f86');
    G.poly(ctx, [180, 60, 300, 90, 260, 150, 150, 130]);
    G.fill(ctx, '#c2b8ae');
    G.poly(ctx, [20, 274, 70, 140, 170, 210, 390, 274]);
    G.fill(ctx, '#7b716a');
  }, { solid: 0.22 });

  // ---- 路牌 ----
  def('signWarn', 400, 900, 0.8, function (ctx) {
    G.rr(ctx, 188, 400, 24, 500, 6);
    G.fill(ctx, '#8d949e');
    G.poly(ctx, [200, 60, 380, 240, 200, 420, 20, 240]);
    G.fill(ctx, '#1b1b1b');
    G.poly(ctx, [200, 84, 356, 240, 200, 396, 44, 240]);
    G.fill(ctx, '#ffd23f');
    ctx.beginPath();
    ctx.moveTo(150, 320);
    ctx.quadraticCurveTo(150, 190, 262, 190);
    ctx.lineWidth = 24;
    ctx.strokeStyle = '#1b1b1b';
    ctx.stroke();
    G.poly(ctx, [312, 190, 256, 152, 256, 228]);
    G.fill(ctx, '#1b1b1b');
  }, { solid: 0.05 });

  def('signLimit', 400, 900, 0.8, function (ctx) {
    G.rr(ctx, 188, 400, 24, 500, 6);
    G.fill(ctx, '#8d949e');
    G.ell(ctx, 200, 220, 176, 176);
    G.fill(ctx, '#e63946');
    G.ell(ctx, 200, 220, 128, 128);
    G.fill(ctx, '#ffffff');
    G.text(ctx, '60', 200, 226, 150, '#1b1b1b');
  }, { solid: 0.05 });

  function boardSign(name, txt, bg) {
    def(name, 520, 900, 0.8, function (ctx) {
      G.rr(ctx, 100, 300, 26, 600, 6);
      G.fill(ctx, '#8d949e');
      G.rr(ctx, 394, 300, 26, 600, 6);
      G.fill(ctx, '#8d949e');
      G.rr(ctx, 14, 50, 492, 280, 22);
      G.fill(ctx, '#ffffff');
      G.rr(ctx, 28, 64, 464, 252, 14);
      G.fill(ctx, bg);
      G.text(ctx, txt, 260, 196, 118, '#ffffff');
    }, { solid: 0.3 });
  }
  boardSign('signA', '渔村', '#1e6fd9');
  boardSign('signB', '海滨', '#1e6fd9');
  boardSign('signC', '椰林', '#2a9d8f');
  boardSign('signD', '落日崖', '#d9480f');
  boardSign('signE', '环岛', '#6741d9');
  def('signKm', 520, 900, 0.8, function (ctx) {
    G.rr(ctx, 100, 300, 26, 600, 6);
    G.fill(ctx, '#8d949e');
    G.rr(ctx, 394, 300, 26, 600, 6);
    G.fill(ctx, '#8d949e');
    G.rr(ctx, 14, 50, 492, 280, 22);
    G.fill(ctx, '#ffffff');
    G.rr(ctx, 28, 64, 464, 252, 14);
    G.fill(ctx, '#e63946');
    G.text(ctx, '最后', 260, 138, 104, '#ffffff');
    G.text(ctx, '1公里', 260, 250, 104, '#ffe14d');
  }, { solid: 0.3 });

  // ---- 广告牌 ----
  function billboard(name, bg, txt, txtCol, deco) {
    def(name, 1240, 1080, 0.62, function (ctx) {
      shadow(ctx, 620, 1070, 520, 18);
      G.rr(ctx, 170, 540, 46, 540, 6);
      G.fill(ctx, '#4a4f5c');
      G.rr(ctx, 1024, 540, 46, 540, 6);
      G.fill(ctx, '#4a4f5c');
      G.rr(ctx, 14, 24, 1212, 560, 30);
      G.fill(ctx, '#2b2d42');
      G.rr(ctx, 36, 46, 1168, 516, 18);
      G.fill(ctx, bg);
      deco(ctx);
      G.text(ctx, txt, 760, 312, txt.length > 4 ? 150 : 176, txtCol, { stroke: 'rgba(0,0,0,0.28)', lw: 14 });
    }, { solid: 0.5 });
  }
  billboard('bbFish', '#ffb703', '鲜鱼快递', '#14213d', function (ctx) {
    fishShape(ctx, 270, 300, 380, '#219ebc', '#caf0f8', '#126782');
  });
  billboard('bbBike', '#219ebc', '老海修车', '#ffffff', function (ctx) {
    // 扳手
    ctx.save();
    ctx.translate(260, 300);
    ctx.rotate(-0.7);
    G.rr(ctx, -34, -150, 68, 300, 20);
    G.fill(ctx, '#f1faee');
    G.ell(ctx, 0, -160, 74, 74);
    G.fill(ctx, '#f1faee');
    G.rr(ctx, -26, -226, 52, 90, 10);
    G.fill(ctx, '#219ebc');
    ctx.restore();
  });
  billboard('bbCan', '#fb8500', '鹈鹕鱼罐头', '#ffffff', function (ctx) {
    G.rr(ctx, 170, 130, 200, 340, 30);
    G.fill(ctx, '#e9ecef');
    G.rr(ctx, 170, 230, 200, 140, 0);
    G.fill(ctx, '#d62828');
    fishShape(ctx, 270, 300, 160, '#ffd166', '#fff3b0', '#f4a261');
  });
  billboard('bbIce', '#ff8fab', '海鸥冰棍', '#ffffff', function (ctx) {
    G.rr(ctx, 244, 330, 52, 170, 20);
    G.fill(ctx, '#f4d58d');
    G.rr(ctx, 170, 110, 200, 250, 60);
    G.fill(ctx, '#fff0f3');
    G.rr(ctx, 170, 110, 200, 120, 60);
    G.fill(ctx, '#9d4edd');
  });

  // ---- 路灯 ----
  def('lamp', 520, 1500, 0.62, function (ctx) {
    G.rr(ctx, 222, 1380, 76, 120, 14);
    G.fill(ctx, '#3c4150');
    G.rr(ctx, 242, 180, 30, 1220, 8);
    G.fill(ctx, '#4a4f5c');
    ctx.beginPath();
    ctx.moveTo(257, 190);
    ctx.quadraticCurveTo(260, 80, 420, 96);
    ctx.lineWidth = 26;
    ctx.strokeStyle = '#4a4f5c';
    ctx.stroke();
    G.rr(ctx, 360, 84, 150, 46, 20);
    G.fill(ctx, '#3c4150');
    G.ell(ctx, 436, 134, 56, 16);
    G.fill(ctx, '#ffe9a8');
  }, { solid: 0.05 });
  def('lampGlow', 900, 900, 0.5, function (ctx) {
    const g = ctx.createRadialGradient(450, 450, 10, 450, 450, 450);
    g.addColorStop(0, 'rgba(255,232,160,0.85)');
    g.addColorStop(0.25, 'rgba(255,220,140,0.35)');
    g.addColorStop(1, 'rgba(255,220,140,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 900, 900);
  }, { ax: 450, ay: 450, glow: true });

  // ---- 村舍 ----
  function hut(name, wall, roof) {
    def(name, 1100, 1000, 0.6, function (ctx) {
      shadow(ctx, 550, 990, 480, 18);
      ctx.fillStyle = wall;
      ctx.fillRect(150, 480, 800, 510);
      ctx.strokeStyle = 'rgba(0,0,0,0.14)';
      ctx.lineWidth = 6;
      for (let x = 150; x <= 950; x += 80) {
        ctx.beginPath();
        ctx.moveTo(x, 480);
        ctx.lineTo(x, 990);
        ctx.stroke();
      }
      G.rr(ctx, 470, 620, 170, 370, 10);
      G.fill(ctx, '#7a4e2d');
      G.ell(ctx, 610, 810, 12, 12);
      G.fill(ctx, '#ffd166');
      G.rr(ctx, 220, 600, 180, 160, 10);
      G.fill(ctx, '#f8f9fa');
      G.rr(ctx, 234, 614, 152, 132, 6);
      G.fill(ctx, '#7fd1e8');
      G.rr(ctx, 720, 600, 180, 160, 10);
      G.fill(ctx, '#f8f9fa');
      G.rr(ctx, 734, 614, 152, 132, 6);
      G.fill(ctx, '#7fd1e8');
      G.poly(ctx, [70, 520, 550, 130, 1030, 520]);
      G.fill(ctx, roof);
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 7;
      for (let i = 1; i < 6; i++) {
        const t = i / 6;
        ctx.beginPath();
        ctx.moveTo(PP.lerp(550, 70, t), PP.lerp(130, 520, t) + 10);
        ctx.lineTo(PP.lerp(550, 1030, t), PP.lerp(130, 520, t) + 10);
        ctx.stroke();
      }
    }, { solid: 0.5 });
  }
  hut('hutA', '#ffd9a0', '#c9973f');
  hut('hutB', '#bfe3f5', '#b5651d');
  hut('hutC', '#ffc8dd', '#8d6e63');

  def('umbrella', 900, 820, 0.7, function (ctx) {
    shadow(ctx, 450, 808, 260, 16);
    G.rr(ctx, 438, 240, 24, 570, 8);
    G.fill(ctx, '#f1faee');
    const cols = ['#e63946', '#f8f9fa'];
    for (let i = 0; i < 8; i++) {
      const a0 = Math.PI + (i * Math.PI) / 8;
      const a1 = a0 + Math.PI / 8;
      ctx.beginPath();
      ctx.moveTo(450, 300);
      ctx.ellipse(450, 300, 420, 240, 0, a0, a1);
      ctx.closePath();
      G.fill(ctx, cols[i % 2]);
    }
    G.ell(ctx, 450, 300, 420, 240, 0, Math.PI, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 6;
    ctx.stroke();
    G.ell(ctx, 450, 52, 18, 18);
    G.fill(ctx, '#ffd166');
  }, { solid: 0.06 });

  def('surf', 380, 720, 0.8, function (ctx) {
    ctx.save();
    ctx.translate(190, 360);
    ctx.rotate(0.16);
    ctx.beginPath();
    ctx.moveTo(0, -350);
    ctx.bezierCurveTo(120, -220, 120, 180, 0, 350);
    ctx.bezierCurveTo(-120, 180, -120, -220, 0, -350);
    G.fill(ctx, '#00b4d8');
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-30, -360, 60, 720);
    ctx.fillStyle = '#ff7b54';
    ctx.fillRect(-130, -20, 260, 40);
    ctx.restore();
    ctx.restore();
  }, { solid: 0.06 });

  def('boat', 1000, 820, 0.6, function (ctx) {
    G.rr(ctx, 628, 60, 16, 470, 6);
    G.fill(ctx, '#7a4e2d');
    G.poly(ctx, [644, 70, 760, 104, 644, 140]);
    G.fill(ctx, '#ffd166');
    G.rr(ctx, 320, 300, 320, 230, 10);
    G.fill(ctx, '#f8f9fa');
    G.rr(ctx, 296, 268, 368, 46, 10);
    G.fill(ctx, '#1d3557');
    G.rr(ctx, 366, 346, 100, 90, 8);
    G.fill(ctx, '#7fd1e8');
    G.rr(ctx, 500, 346, 100, 90, 8);
    G.fill(ctx, '#7fd1e8');
    G.poly(ctx, [40, 520, 960, 520, 870, 790, 150, 790]);
    G.fill(ctx, '#d62828');
    G.poly(ctx, [40, 520, 960, 520, 946, 566, 56, 566]);
    G.fill(ctx, '#f8f9fa');
    G.ell(ctx, 500, 790, 480, 22);
    G.fill(ctx, 'rgba(255,255,255,0.55)');
  }, { solid: 0.5 });

  def('lighthouse', 800, 2800, 0.4, function (ctx) {
    G.ell(ctx, 400, 2770, 380, 60);
    G.fill(ctx, '#6e707a');
    const bands = 6;
    for (let i = 0; i < bands; i++) {
      const t0 = i / bands;
      const t1 = (i + 1) / bands;
      const y0 = PP.lerp(620, 2740, t0);
      const y1 = PP.lerp(620, 2740, t1);
      const w0 = PP.lerp(92, 180, t0);
      const w1 = PP.lerp(92, 180, t1);
      G.poly(ctx, [400 - w0, y0, 400 + w0, y0, 400 + w1, y1, 400 - w1, y1]);
      G.fill(ctx, i % 2 ? '#f8f9fa' : '#d62828');
    }
    G.rr(ctx, 270, 570, 260, 60, 10);
    G.fill(ctx, '#2b2d42');
    G.rr(ctx, 318, 380, 164, 200, 10);
    G.fill(ctx, '#ffe9a8');
    ctx.strokeStyle = '#2b2d42';
    ctx.lineWidth = 10;
    ctx.strokeRect(318, 380, 164, 200);
    G.poly(ctx, [286, 386, 400, 230, 514, 386]);
    G.fill(ctx, '#d62828');
    G.rr(ctx, 350, 2560, 100, 180, 40);
    G.fill(ctx, '#3b3f4b');
  }, { solid: 0.3 });

  def('cone', 180, 240, 1.2, function (ctx) {
    G.rr(ctx, 16, 196, 148, 36, 8);
    G.fill(ctx, '#d9480f');
    G.poly(ctx, [36, 200, 144, 200, 106, 24, 74, 24]);
    G.fill(ctx, '#ff7b00');
    G.poly(ctx, [52, 126, 128, 126, 118, 86, 62, 86]);
    G.fill(ctx, '#ffffff');
  }, { solid: 0.07, soft: true });

  def('fence', 1000, 340, 0.7, function (ctx) {
    ctx.fillStyle = '#8a5a3b';
    ctx.fillRect(0, 120, 1000, 30);
    ctx.fillRect(0, 230, 1000, 30);
    for (let i = 0; i < 8; i++) {
      const x = 30 + i * 122;
      const top = i % 2 ? 40 : 10;
      G.poly(ctx, [x, 340, x, top + 40, x + 32, top, x + 64, top + 40, x + 64, 340]);
      G.fill(ctx, i % 2 ? '#b07a4f' : '#c08a5c');
    }
  }, { solid: 0.5 });

  def('rail', 1000, 280, 0.7, function (ctx) {
    for (const x of [90, 480, 870]) {
      G.rr(ctx, x, 90, 34, 190, 6);
      G.fill(ctx, '#6c757d');
    }
    G.rr(ctx, 0, 50, 1000, 90, 14);
    G.fill(ctx, '#dee2e6');
    ctx.fillStyle = '#adb5bd';
    ctx.fillRect(0, 88, 1000, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillRect(0, 58, 1000, 10);
  }, { solid: 0.5 });

  def('deadtree', 900, 1200, 0.55, function (ctx) {
    shadow(ctx, 450, 1190, 170, 16);
    ctx.strokeStyle = '#6b5a4a';
    ctx.lineCap = 'round';
    const br = [
      [450, 1190, 430, 700, 46], [430, 700, 380, 360, 34], [380, 360, 300, 120, 20],
      [380, 360, 470, 100, 20], [430, 760, 600, 480, 28], [600, 480, 720, 300, 16],
      [600, 480, 760, 520, 14], [430, 900, 250, 640, 24], [250, 640, 150, 440, 14],
      [250, 640, 220, 380, 12],
    ];
    for (const b of br) {
      ctx.beginPath();
      ctx.moveTo(b[0], b[1]);
      ctx.quadraticCurveTo((b[0] + b[2]) / 2 + 20, (b[1] + b[3]) / 2, b[2], b[3]);
      ctx.lineWidth = b[4];
      ctx.stroke();
    }
  }, { solid: 0.1 });

  def('grass', 300, 170, 1.2, function (ctx) {
    const cols = ['#2f9e44', '#37b24d', '#2b8a3e', '#51cf66'];
    for (let i = 0; i < 9; i++) {
      const x = 60 + i * 22;
      const lean = (i - 4) * 16;
      const h = 80 + ((i * 37) % 70);
      G.poly(ctx, [x - 12, 168, x + 12, 168, x + lean, 168 - h]);
      G.fill(ctx, cols[i % 4]);
    }
  });

  def('starfish', 220, 120, 1.4, function (ctx) {
    ctx.save();
    ctx.translate(110, 60);
    ctx.scale(1, 0.55);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 42 : 100;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    G.fill(ctx, '#ff8fa3');
    ctx.restore();
  });

  // ---- 起点 / 终点拱门 ----
  function gate(name, txt, c1) {
    def(name, 2700, 1450, 0.42, function (ctx) {
      for (const x of [150, 2430]) {
        for (let i = 0; i < 9; i++) {
          ctx.fillStyle = i % 2 ? '#f8f9fa' : c1;
          ctx.fillRect(x, 380 + i * 118, 120, 118);
        }
        G.rr(ctx, x - 14, 1380, 148, 60, 10);
        G.fill(ctx, '#3b3f4b');
      }
      G.rr(ctx, 130, 110, 2440, 320, 26);
      G.fill(ctx, '#1b1b1b');
      // 上下两排方格旗
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 24; c++) {
          ctx.fillStyle = (r + c) % 2 ? '#f8f9fa' : '#1b1b1b';
          ctx.fillRect(150 + c * 100, r === 0 ? 126 : 366, 100, 48);
        }
      }
      G.rr(ctx, 760, 190, 1180, 160, 20);
      G.fill(ctx, c1);
      G.text(ctx, txt, 1350, 276, 150, '#ffe14d', { stroke: '#1b1b1b', lw: 16 });
    }, {
      parts: [{ x: -1.425, hw: 0.09 }, { x: 1.425, hw: 0.09 }],
    });
  }
  gate('gateStart', '起 点', '#1e6fd9');
  gate('gateFinish', '终 点', '#d62828');

  // ---------------------------------------------------------------- 车辆（背面）
  def('taxiR', 460, 400, 0.85, function (ctx) {
    shadow(ctx, 230, 388, 215, 16);
    tire(ctx, 28, 318, 86, 78);
    tire(ctx, 346, 318, 86, 78);
    G.rr(ctx, 14, 208, 432, 150, 40);
    G.fill(ctx, '#f7c531');
    G.rr(ctx, 14, 316, 432, 48, 18);
    G.fill(ctx, '#3b3f4b');
    G.poly(ctx, [66, 224, 104, 96, 356, 96, 394, 224]);
    G.fill(ctx, '#f7c531');
    glass(ctx, [92, 210, 120, 114, 340, 114, 368, 210]);
    tailLight(ctx, 28, 234, 74, 36);
    tailLight(ctx, 358, 234, 74, 36);
    plate(ctx, 170, 284, 120, 44, '海A·520');
    G.rr(ctx, 186, 54, 88, 44, 10);
    G.fill(ctx, '#ffffff');
    G.text(ctx, '出租', 230, 77, 28, '#d62828');
  });  SC.defs['taxiR'].dim = 0.3;

  def('vanR', 500, 600, 0.8, function (ctx) {
    shadow(ctx, 250, 588, 235, 16);
    tire(ctx, 30, 500, 92, 90);
    tire(ctx, 378, 500, 92, 90);
    G.rr(ctx, 16, 150, 468, 410, 44);
    G.fill(ctx, '#fff5e6');
    ctx.save();
    G.rr(ctx, 16, 150, 468, 410, 44);
    ctx.clip();
    ctx.fillStyle = '#ff8fab';
    ctx.fillRect(0, 340, 500, 150);
    ctx.restore();
    G.rr(ctx, 90, 196, 320, 130, 22);
    G.fill(ctx, '#2b3a55');
    G.poly(ctx, [110, 196, 170, 196, 130, 326, 70, 326]);
    G.fill(ctx, 'rgba(255,255,255,0.15)');
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(247, 190, 6, 360);
    G.text(ctx, '冰棍', 250, 418, 100, '#ffffff', { stroke: '#d6336c', lw: 12 });
    tailLight(ctx, 26, 380, 30, 84);
    tailLight(ctx, 444, 380, 30, 84);
    G.rr(ctx, 16, 520, 468, 40, 14);
    G.fill(ctx, '#3b3f4b');
    // 车顶的大甜筒
    G.poly(ctx, [214, 152, 286, 152, 250, 74]);
    G.fill(ctx, '#e9b872');
    G.ell(ctx, 250, 62, 42, 40);
    G.fill(ctx, '#ff8fab');
    G.ell(ctx, 250, 26, 28, 26);
    G.fill(ctx, '#fff5e6');
  });  SC.defs['vanR'].dim = 0.3;

  def('truckR', 600, 640, 0.75, function (ctx) {
    shadow(ctx, 300, 626, 285, 18);
    tire(ctx, 46, 520, 116, 110);
    tire(ctx, 438, 520, 116, 110);
    G.rr(ctx, 16, 30, 568, 420, 18);
    G.fill(ctx, '#2f6fd0');
    G.rr(ctx, 34, 48, 532, 384, 10);
    G.fill(ctx, '#eaf4ff');
    fishShape(ctx, 300, 176, 340, '#219ebc', '#caf0f8', '#126782');
    G.text(ctx, '鲜鱼速运', 300, 350, 84, '#1d3557');
    G.rr(ctx, 34, 450, 532, 78, 10);
    G.fill(ctx, '#3a3f4b');
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = i % 2 ? '#f8f9fa' : '#e63946';
      ctx.fillRect(40 + i * 58, 496, 58, 26);
    }
    tailLight(ctx, 48, 454, 80, 34);
    tailLight(ctx, 472, 454, 80, 34);
    plate(ctx, 236, 460, 128, 34, '海A·886');
  });  SC.defs['truckR'].dim = 0.3;

  def('busR', 580, 580, 0.75, function (ctx) {
    shadow(ctx, 290, 568, 275, 18);
    tire(ctx, 40, 480, 100, 92);
    tire(ctx, 440, 480, 100, 92);
    G.rr(ctx, 10, 30, 560, 490, 40);
    G.fill(ctx, '#2ec4b6');
    G.rr(ctx, 10, 380, 560, 140, 0);
    G.fill(ctx, '#cbf3f0');
    G.rr(ctx, 44, 76, 492, 160, 22);
    G.fill(ctx, '#2b3a55');
    G.poly(ctx, [70, 76, 150, 76, 100, 236, 30, 236]);
    G.fill(ctx, 'rgba(255,255,255,0.15)');
    G.text(ctx, '环岛巴士', 290, 312, 86, '#ffffff', { stroke: '#0b7285', lw: 12 });
    tailLight(ctx, 30, 410, 56, 40);
    tailLight(ctx, 494, 410, 56, 40);
    G.rr(ctx, 10, 484, 560, 36, 12);
    G.fill(ctx, '#3b3f4b');
    G.rr(ctx, 220, 26, 140, 30, 8);
    G.fill(ctx, '#ff9f1c');
  });  SC.defs['busR'].dim = 0.3;

  def('buggyR', 520, 460, 0.85, function (ctx) {
    shadow(ctx, 260, 448, 250, 16);
    tire(ctx, 8, 300, 124, 150);
    tire(ctx, 388, 300, 124, 150);
    G.rr(ctx, 40, 386, 120, 30, 6);
    G.fill(ctx, '#495057');
    G.rr(ctx, 360, 386, 120, 30, 6);
    G.fill(ctx, '#495057');
    G.rr(ctx, 56, 256, 408, 96, 26);
    G.fill(ctx, '#ff8c42');
    G.rr(ctx, 176, 196, 168, 78, 14);
    G.fill(ctx, '#495057');
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = '#adb5bd';
      ctx.fillRect(190 + i * 38, 212, 22, 46);
    }
    G.rr(ctx, 120, 150, 96, 116, 22);
    G.fill(ctx, '#d62828');
    G.rr(ctx, 304, 150, 96, 116, 22);
    G.fill(ctx, '#d62828');
    ctx.strokeStyle = '#2b2d42';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(84, 262);
    ctx.lineTo(124, 84);
    ctx.lineTo(396, 84);
    ctx.lineTo(436, 262);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(260, 84);
    ctx.lineTo(260, 262);
    ctx.stroke();
    ctx.save();
    ctx.translate(260, 56);
    ctx.rotate(-0.05);
    G.ell(ctx, 0, 0, 230, 24);
    G.fill(ctx, '#00b4d8');
    G.ell(ctx, 0, 0, 230, 7);
    G.fill(ctx, '#ffd166');
    ctx.restore();
    G.ell(ctx, 96, 300, 20, 20);
    G.fill(ctx, '#e63946');
    G.ell(ctx, 424, 300, 20, 20);
    G.fill(ctx, '#e63946');
    ctx.strokeStyle = '#2b2d42';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(440, 260);
    ctx.lineTo(486, 26);
    ctx.stroke();
    G.poly(ctx, [486, 26, 520, 44, 484, 62]);
    G.fill(ctx, '#ff5d8f');
  });  SC.defs['buggyR'].dim = 0.3;

  // ---------------------------------------------------------------- 车辆（迎面）
  function headLight(ctx, x, y, r) {
    G.ell(ctx, x, y, r, r);
    G.fill(ctx, '#fff3b0');
    G.ell(ctx, x, y, r * 0.55, r * 0.55);
    G.fill(ctx, '#ffffff');
  }

  def('carF', 460, 400, 0.85, function (ctx) {
    shadow(ctx, 230, 388, 215, 16);
    tire(ctx, 28, 318, 86, 78);
    tire(ctx, 346, 318, 86, 78);
    G.rr(ctx, 14, 208, 432, 150, 40);
    G.fill(ctx, '#4dabf7');
    G.rr(ctx, 14, 316, 432, 48, 18);
    G.fill(ctx, '#343a40');
    G.poly(ctx, [66, 224, 104, 96, 356, 96, 394, 224]);
    G.fill(ctx, '#4dabf7');
    glass(ctx, [92, 210, 120, 114, 340, 114, 368, 210], '#33507a');
    G.rr(ctx, 146, 262, 168, 46, 10);
    G.fill(ctx, '#212529');
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = '#adb5bd';
      ctx.fillRect(156, 270 + i * 12, 148, 4);
    }
    headLight(ctx, 72, 270, 32);
    headLight(ctx, 388, 270, 32);
    plate(ctx, 170, 330, 120, 30, '海A·520');
  });  SC.defs['carF'].dim = 0.3;

  def('truckF', 600, 640, 0.75, function (ctx) {
    shadow(ctx, 300, 626, 285, 18);
    tire(ctx, 46, 520, 116, 110);
    tire(ctx, 438, 520, 116, 110);
    G.rr(ctx, 50, 110, 500, 440, 46);
    G.fill(ctx, '#2f6fd0');
    G.rr(ctx, 86, 150, 428, 190, 26);
    G.fill(ctx, '#33507a');
    G.poly(ctx, [110, 150, 190, 150, 140, 340, 60, 340]);
    G.fill(ctx, 'rgba(255,255,255,0.16)');
    for (const x of [26, 546]) {
      G.rr(ctx, x, 190, 30, 90, 8);
      G.fill(ctx, '#343a40');
    }
    G.rr(ctx, 110, 370, 380, 110, 14);
    G.fill(ctx, '#212529');
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = '#ced4da';
      ctx.fillRect(124, 382 + i * 19, 352, 7);
    }
    headLight(ctx, 84, 420, 30);
    headLight(ctx, 516, 420, 30);
    G.rr(ctx, 36, 500, 528, 56, 16);
    G.fill(ctx, '#adb5bd');
    plate(ctx, 236, 508, 128, 34, '海A·886');
    for (let i = 0; i < 5; i++) {
      G.ell(ctx, 180 + i * 60, 118, 14, 10);
      G.fill(ctx, '#ffa94d');
    }
  });  SC.defs['truckF'].dim = 0.3;

  def('buggyF', 520, 460, 0.85, function (ctx) {
    shadow(ctx, 260, 448, 250, 16);
    tire(ctx, 8, 300, 124, 150);
    tire(ctx, 388, 300, 124, 150);
    G.rr(ctx, 56, 250, 408, 100, 30);
    G.fill(ctx, '#ff8c42');
    ctx.strokeStyle = '#2b2d42';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(110, 256);
    ctx.lineTo(150, 110);
    ctx.lineTo(370, 110);
    ctx.lineTo(410, 256);
    ctx.stroke();
    glass(ctx, [160, 236, 172, 126, 348, 126, 360, 236], '#33507a');
    // 司机
    G.ell(ctx, 260, 196, 44, 46);
    G.fill(ctx, '#f4f6f8');
    G.poly(ctx, [260, 196, 300, 206, 262, 220]);
    G.fill(ctx, '#ffb703');
    G.ell(ctx, 250, 186, 6, 6);
    G.fill(ctx, '#111');
    headLight(ctx, 110, 296, 30);
    headLight(ctx, 410, 296, 30);
    G.rr(ctx, 196, 300, 128, 30, 8);
    G.fill(ctx, '#343a40');
  });  SC.defs['buggyF'].dim = 0.3;

  // ---------------------------------------------------------------- 道具与路面贴花
  function glowDisc(ctx, x, y, r, c0, c1) {
    const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
    g.addColorStop(0, c0);
    g.addColorStop(1, c1);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  def('fish', 520, 520, 0.7, function (ctx) {
    glowDisc(ctx, 260, 260, 260, 'rgba(255,236,150,0.85)', 'rgba(255,236,150,0)');
    fishShape(ctx, 276, 260, 330, '#4dabf7', '#e7f5ff', '#1c7ed6');
  }, { ax: 260, ay: 260 });

  def('soda', 520, 520, 0.7, function (ctx) {
    glowDisc(ctx, 260, 260, 260, 'rgba(160,255,200,0.85)', 'rgba(160,255,200,0)');
    ctx.save();
    ctx.translate(260, 262);
    ctx.rotate(0.2);
    G.rr(ctx, -70, -120, 140, 250, 26);
    G.fill(ctx, '#ff6b6b');
    G.rr(ctx, -70, -40, 140, 90, 0);
    G.fill(ctx, '#ffffff');
    G.text(ctx, '汽水', 0, 8, 62, '#e03131');
    G.rr(ctx, -74, -132, 148, 30, 12);
    G.fill(ctx, '#ced4da');
    ctx.strokeStyle = '#f8f9fa';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(20, -130);
    ctx.lineTo(60, -220);
    ctx.stroke();
    ctx.restore();
  }, { ax: 260, ay: 260 });

  def('puddle', 760, 260, 0.8, function (ctx) {
    G.ell(ctx, 380, 130, 370, 120);
    G.fill(ctx, 'rgba(70,150,210,0.75)');
    G.ell(ctx, 330, 112, 250, 66);
    G.fill(ctx, 'rgba(150,215,245,0.7)');
    G.ell(ctx, 250, 92, 110, 22);
    G.fill(ctx, 'rgba(255,255,255,0.75)');
  }, { ax: 380, ay: 130, flat: 0.34 });

  function gullFrame(name, up) {
    def(name, 640, 320, 0.9, function (ctx) {
      ctx.save();
      ctx.translate(320, 170);
      // 翅膀
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * 30, -10);
        ctx.quadraticCurveTo(s * 170, up ? -150 : 40, s * 300, up ? -60 : 90);
        ctx.quadraticCurveTo(s * 170, up ? -30 : 100, s * 30, 30);
        ctx.closePath();
        G.fill(ctx, '#aeb8c4');
        G.poly(ctx, [s * 240, up ? -92 : 78, s * 300, up ? -60 : 90, s * 236, up ? -62 : 96]);
        G.fill(ctx, '#343a40');
      }
      G.ell(ctx, 0, 10, 96, 44);
      G.fill(ctx, '#ffffff');
      G.ell(ctx, -84, -14, 34, 32);
      G.fill(ctx, '#ffffff');
      G.poly(ctx, [-110, -14, -170, -4, -110, 4]);
      G.fill(ctx, '#ffb703');
      G.ell(ctx, -92, -20, 6, 6);
      G.fill(ctx, '#111');
      G.poly(ctx, [70, 4, 130, -10, 128, 22]);
      G.fill(ctx, '#dee2e6');
      ctx.restore();
    }, { ax: 320, ay: 160 });
  }
  gullFrame('gullA', true);
  gullFrame('gullB', false);

  // 夜间不变暗的：发光体和道具
  SC.defs.fish.dim = 0;
  SC.defs.soda.dim = 0;
  SC.defs.lampGlow.dim = 0;
  SC.defs.gullA.dim = 0.2;
  SC.defs.gullB.dim = 0.2;
})();