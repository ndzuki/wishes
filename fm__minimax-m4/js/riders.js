/* 鹈鹕飙车 —— 骑手：鹈鹕（玩家）、各路对手鸟、鹭鸶交警。全部是矢量绘制。
 * 约定：原点 = 轮胎触地点，y 向上为负；s=1 时鹈鹕约 240 像素高。 */
(function () {
  'use strict';
  const PP = window.PP;
  const G = PP.G;
  const R = (PP.Riders = {});
  const OUT = '#6f7c8f';

  // 攻击的伸展曲线：蓄力（略收）→ 出手 → 收招
  function strike(k, wind, hit, hold) {
    if (k < wind) return -0.15 * (k / wind);
    if (k < hit) return PP.lerp(-0.15, 1, PP.easeOut((k - wind) / (hit - wind)));
    if (k < hold) return 1;
    return PP.lerp(1, 0, PP.easeInOut((k - hold) / (1 - hold)));
  }
  R.strike = strike;

  // ================================================================ 鹈鹕（背面）
  function bikeRear(ctx, col) {
    ctx.lineCap = 'round';
    // 车把（最远，两端露在身体外面）
    ctx.strokeStyle = '#3b3f4b';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-100, -128);
    ctx.lineTo(100, -128);
    ctx.stroke();
    G.rr(ctx, -116, -135, 24, 14, 6);
    G.fill(ctx, '#1b1b1b');
    G.rr(ctx, 92, -135, 24, 14, 6);
    G.fill(ctx, '#1b1b1b');
    // 刹车把
    ctx.strokeStyle = '#adb5bd';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-84, -124);
    ctx.lineTo(-104, -118);
    ctx.moveTo(84, -124);
    ctx.lineTo(104, -118);
    ctx.stroke();
    G.ell(ctx, 76, -141, 8, 7);
    G.fill(ctx, '#ced4da'); // 车铃
    // 后轮
    G.ell(ctx, 0, -38, 10, 37);
    G.fill(ctx, '#1c1e26');
    G.ell(ctx, 0, -38, 4, 30);
    G.fill(ctx, '#6c757d');
    // 挡泥板
    ctx.strokeStyle = col;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-12, -46);
    ctx.quadraticCurveTo(-13, -80, 0, -80);
    ctx.quadraticCurveTo(13, -80, 12, -46);
    ctx.stroke();
    G.rr(ctx, -5, -67, 10, 13, 3);
    G.fill(ctx, '#ff3b3b');
    // 后上叉
    ctx.strokeStyle = col;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-4, -42);
    ctx.lineTo(-12, -96);
    ctx.moveTo(4, -42);
    ctx.lineTo(12, -96);
    ctx.stroke();
    // 后货架
    ctx.strokeStyle = '#adb5bd';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-20, -74);
    ctx.lineTo(20, -74);
    ctx.moveTo(-16, -74);
    ctx.lineTo(-4, -44);
    ctx.moveTo(16, -74);
    ctx.lineTo(4, -44);
    ctx.stroke();
  }

  function pelicanBeak(ctx, hx, hy, sgn, L, open, tint) {
    const bx = hx + sgn * 5;
    const by = hy + 3;
    const tx = bx + sgn * L;
    const ty = by + L * 0.16;
    const up = open * L * 0.42;
    const dn = open * L * 0.5;
    ctx.lineJoin = 'round';
    if (open > 0.02) {
      G.poly(ctx, [bx, by, tx, ty - up, tx, ty + dn]);
      G.fill(ctx, '#7a2e3a');
    }
    // 喉囊
    ctx.beginPath();
    ctx.moveTo(bx, by + 4);
    ctx.quadraticCurveTo(bx + sgn * L * 0.45, by + 22 + L * 0.26 + dn * 0.6, tx - sgn * 2, ty + dn);
    ctx.quadraticCurveTo(bx + sgn * L * 0.55, by + 6 + dn * 0.4, bx, by - 2);
    ctx.closePath();
    G.fill(ctx, tint('#ffc94d'));
    ctx.strokeStyle = '#c97a00';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // 上喙
    ctx.beginPath();
    ctx.moveTo(bx - sgn * 2, by - 9);
    ctx.quadraticCurveTo(bx + sgn * L * 0.5, by - 12 - up * 0.5, tx, ty - up);
    ctx.lineTo(tx, ty - up + 5);
    ctx.quadraticCurveTo(bx + sgn * L * 0.5, by - 1 - up * 0.4, bx - sgn * 2, by + 3);
    ctx.closePath();
    G.fill(ctx, tint('#ff9f1c'));
    ctx.stroke();
    G.ell(ctx, tx, ty - up + 3, 4.2, 4.6);
    G.fill(ctx, tint('#e85d04'));
  }

  function pelicanBody(ctx, st) {
    const t = st.t || 0;
    const look = st.look || 0;
    const hurt = st.hurt || 0;
    const C = (c) => (hurt > 0.01 ? PP.mix(c, '#ff4d4d', hurt * 0.6) : c);
    const WHITE = C('#fdfcf5');
    const atk = st.attack;
    let ext = 0;
    let side = 1;
    let kind = null;
    if (atk) {
      kind = atk.type;
      side = atk.side;
      ext = strike(atk.k, 0.16, 0.34, 0.52);
    }
    const bob = Math.sin(st.pedal * 2) * 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 腿（蹬踏）
    for (const s of [-1, 1]) {
      const ph = st.pedal + (s > 0 ? Math.PI : 0);
      const fx = s * 27;
      const fy = -27 + Math.sin(ph) * 17;
      ctx.strokeStyle = C('#ff8c2a');
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(s * 15, -84 + bob);
      ctx.quadraticCurveTo(s * 37, (fy - 84) / 2 - 8, fx, fy);
      ctx.stroke();
      G.poly(ctx, [fx - 14, fy - 3, fx + 14, fy - 3, fx + s * 4, fy + 11]);
      G.fill(ctx, C('#ff8c2a'));
    }

    // 尾羽
    G.poly(ctx, [-18, -72, 0, -32, 18, -72]);
    G.fill(ctx, C('#e3e9f0'));
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2;
    ctx.stroke();
    G.poly(ctx, [-9, -72, 0, -44, 9, -72]);
    G.fill(ctx, WHITE);

    // 手臂（伸向车把）
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 40, -164 + bob);
      ctx.quadraticCurveTo(s * 70, -154 + bob, s * 100, -131);
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 17;
      ctx.stroke();
      ctx.strokeStyle = WHITE;
      ctx.lineWidth = 12.5;
      ctx.stroke();
      G.ell(ctx, s * 103, -130, 10, 9);
      G.fill(ctx, C('#2b2d42'));
    }

    // 身体
    ctx.beginPath();
    ctx.moveTo(0, -196 + bob);
    ctx.bezierCurveTo(44, -196 + bob, 58, -150 + bob, 56, -112);
    ctx.bezierCurveTo(54, -74, 30, -58, 0, -58);
    ctx.bezierCurveTo(-30, -58, -54, -74, -56, -112);
    ctx.bezierCurveTo(-58, -150 + bob, -44, -196 + bob, 0, -196 + bob);
    const g = ctx.createLinearGradient(-58, 0, 58, 0);
    g.addColorStop(0, C('#c9d3df'));
    g.addColorStop(0.28, WHITE);
    g.addColorStop(0.74, WHITE);
    g.addColorStop(1, C('#d2dbe6'));
    G.fill(ctx, g);
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // 背上的羽毛纹
    ctx.strokeStyle = C('#d5dde8');
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      for (let j = -1; j <= 1; j++) {
        const fx = j * 17 + (i % 2) * 8;
        const fy = -150 + i * 22 + bob;
        ctx.beginPath();
        ctx.moveTo(fx - 7, fy);
        ctx.quadraticCurveTo(fx, fy + 8, fx + 7, fy);
        ctx.stroke();
      }
    }

    // 收拢的翅膀 + 黑色飞羽
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 32, -178 + bob);
      ctx.bezierCurveTo(s * 70, -172 + bob, s * 78, -122, s * 62, -82);
      ctx.bezierCurveTo(s * 54, -100, s * 44, -128, s * 30, -150 + bob);
      ctx.closePath();
      G.fill(ctx, C('#edf1f6'));
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 2;
      ctx.stroke();
      G.poly(ctx, [s * 62, -82, s * 74, -108, s * 56, -100]);
      G.fill(ctx, C('#2b2d42'));
      G.poly(ctx, [s * 58, -84, s * 64, -112, s * 48, -102]);
      G.fill(ctx, C('#3b3f4b'));
    }

    // 脖子
    const peck = kind === 'peck' ? ext : 0;
    const hx = look * 9 + side * peck * 78;
    const hy = -242 + bob + peck * 12;
    ctx.beginPath();
    ctx.moveTo(0, -186 + bob);
    ctx.bezierCurveTo(-look * 6 - side * peck * 8, -206 + bob, hx * 0.4 - look * 4, -216 + bob + peck * 4, hx, hy + 12);
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 28;
    ctx.stroke();
    ctx.strokeStyle = WHITE;
    ctx.lineWidth = 23;
    ctx.stroke();

    // 围巾
    const sx0 = hx * 0.22;
    const sy0 = -190 + bob;
    const w1 = Math.sin(t * 11);
    const w2 = Math.sin(t * 9 + 1.3);
    const w3 = Math.sin(t * 13 + 2.1);
    ctx.beginPath();
    ctx.moveTo(sx0 - 10, sy0 + 2);
    ctx.bezierCurveTo(
      sx0 - 30 + w1 * 6, sy0 + 10 + w2 * 5,
      sx0 - 46 + w2 * 10, sy0 + 4 + w1 * 8,
      sx0 - 72 + w3 * 8 + w1 * 8, sy0 + 16 + w2 * 9
    );
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#3a86ff';
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#a8c8ff';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sx0 - 15, sy0);
    ctx.quadraticCurveTo(sx0, sy0 + 8, sx0 + 15, sy0);
    ctx.lineWidth = 13;
    ctx.strokeStyle = '#3a86ff';
    ctx.stroke();

    // 头
    G.ell(ctx, hx, hy, 23, 22);
    G.fill(ctx, WHITE);
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // 喙
    const sgn = kind === 'peck' ? side : look >= 0 ? 1 : -1;
    const la = kind === 'peck' ? 1 : Math.abs(look);
    const L = 22 + la * 62 + peck * 10;
    const open = kind === 'peck' ? Math.max(0, ext) * 0.3 : 0;
    pelicanBeak(ctx, hx, hy, sgn, L, open, C);

    // 眼睛（侧脸时才看得见）
    if (la > 0.25) {
      ctx.globalAlpha = PP.sat((la - 0.25) * 3);
      G.ell(ctx, hx + sgn * 13, hy - 4, 3.8, 3.8);
      G.fill(ctx, '#1b1b1b');
      G.ell(ctx, hx + sgn * 14, hy - 5.2, 1.3, 1.3);
      G.fill(ctx, '#ffffff');
      if (kind === 'peck') {
        ctx.strokeStyle = '#1b1b1b';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(hx + sgn * 7, hy - 12);
        ctx.lineTo(hx + sgn * 19, hy - 8);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // 头盔
    ctx.beginPath();
    ctx.arc(hx, hy - 3, 25, Math.PI * 1.03, Math.PI * 1.97);
    ctx.closePath();
    G.fill(ctx, C('#e63946'));
    ctx.strokeStyle = '#9d0208';
    ctx.lineWidth = 2;
    ctx.stroke();
    G.rr(ctx, hx - 4, hy - 27, 8, 19, 4);
    G.fill(ctx, '#ffffff');

    // 踢腿
    if (kind === 'kick' && ext > 0) {
      const kx = side * (30 + ext * 84);
      const ky = -58 - ext * 10;
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(side * 16, -86);
      ctx.lineTo(kx, ky);
      ctx.stroke();
      ctx.strokeStyle = '#ff8c2a';
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.save();
      ctx.translate(kx, ky);
      ctx.scale(side, 1);
      G.poly(ctx, [-4, -9, 34, -22, 40, -4, 36, 14, -4, 9]);
      G.fill(ctx, '#ff8c2a');
      ctx.strokeStyle = '#c25e00';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(34, -11);
      ctx.moveTo(0, 0);
      ctx.lineTo(38, 1);
      ctx.moveTo(0, 0);
      ctx.lineTo(32, 10);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }
  }

  // st: { pedal, lean, look, attack:{type,side,k}, hurt, t, bikeColor }
  R.drawPelican = function (ctx, x, y, s, st) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    G.ell(ctx, 0, 0, 48, 9);
    G.fill(ctx, 'rgba(0,0,0,0.28)');
    ctx.rotate((st.lean || 0) * 0.2);
    bikeRear(ctx, st.bikeColor || '#d1495b');
    pelicanBody(ctx, st);
    ctx.restore();
  };

  // 摔车：整个人翻滚 → 躺平 → 爬起来
  R.drawCrash = function (ctx, x, y, s, k, t, fn) {
    let rot = 0;
    let tx = 0;
    let ty = 0;
    let arc = 0;
    const end = -Math.PI * 3.5;
    if (k < 0.4) {
      const u = k / 0.4;
      rot = end * u;
      tx = 60 * u;
      ty = 50 * u;
      arc = Math.sin(u * Math.PI) * 120;
    } else if (k < 0.8) {
      rot = end;
      tx = 60;
      ty = 50;
    } else {
      const u = PP.easeInOut((k - 0.8) / 0.2);
      rot = end * (1 - u);
      tx = 60 * (1 - u);
      ty = 50 * (1 - u);
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    G.ell(ctx, tx * 0.5, 0, 70, 10);
    G.fill(ctx, 'rgba(0,0,0,0.22)');
    ctx.translate(tx, ty - arc);
    ctx.translate(0, -120);
    ctx.rotate(rot);
    ctx.translate(0, 120);
    fn(ctx);
    ctx.restore();
    if (k > 0.3 && k < 0.92) {
      ctx.save();
      ctx.translate(x - 120 * s, y - 150 * s);
      for (let i = 0; i < 3; i++) {
        const a = t * 6 + (i * Math.PI * 2) / 3;
        star(ctx, Math.cos(a) * 34 * s, Math.sin(a) * 12 * s, 11 * s, '#ffe14d');
      }
      ctx.restore();
    }
  };

  function star(ctx, x, y, r, col) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? r * 0.45 : r;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    G.fill(ctx, col);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  R.star = star;

  // ================================================================ 对手鸟（通用）
  // 各物种的参数：body 身体色，wing 翅膀色，head 头色，neck 脖子长度，beak 喙型
  const SPEC = {
    gull: {
      body: '#f8f9fa', bodyW: 96, bodyH: 104, wing: '#aeb8c4', wingTip: '#343a40',
      head: '#ffffff', headR: 21, neck: 12, neckW: 22, neckCol: '#ffffff',
      beak: { type: 'cone', col: '#ffb703', tip: '#e63946', len: 34, drop: 0.12 },
      leg: '#f1f3f5', foot: '#ffb703', pattern: 'plain',
    },
    duck: {
      body: '#a98467', bodyW: 104, bodyH: 104, wing: '#8a6a50', wingTip: '#5c4332',
      head: '#2d6a4f', headR: 22, neck: 10, neckW: 24, neckCol: '#2d6a4f',
      beak: { type: 'duck', col: '#ffb703', len: 34, drop: 0.06 },
      leg: '#a98467', foot: '#ff8c2a', pattern: 'plain',
    },
    parrot: {
      body: '#2ecc71', bodyW: 92, bodyH: 104, wing: '#27ae60', wingTip: '#e63946',
      head: '#e74c3c', headR: 21, neck: 6, neckW: 24, neckCol: '#e74c3c',
      beak: { type: 'hook', col: '#f5e6c8', tip: '#343a40', len: 26, drop: 0.3 },
      leg: '#27ae60', foot: '#495057', pattern: 'sheen',
    },
    penguin: {
      body: '#1b1b2f', bodyW: 112, bodyH: 116, wing: '#1b1b2f', wingTip: '#111',
      head: '#1b1b2f', headR: 23, neck: 4, neckW: 30, neckCol: '#1b1b2f',
      beak: { type: 'cone', col: '#ff9f1c', tip: '#ff9f1c', len: 26, drop: 0.1 },
      leg: '#1b1b2f', foot: '#ff9f1c', pattern: 'sheen',
    },
    flamingo: {
      body: '#ff8fab', bodyW: 96, bodyH: 100, wing: '#fb6f92', wingTip: '#2b2d42',
      head: '#ff8fab', headR: 19, neck: 62, neckW: 13, neckCol: '#ff8fab',
      beak: { type: 'flamingo', col: '#ffc2d1', tip: '#2b2d42', len: 46, drop: 0.5 },
      leg: '#fb6f92', foot: '#fb6f92', pattern: 'plain',
    },
    ostrich: {
      body: '#3d342b', bodyW: 116, bodyH: 112, wing: '#2b241d', wingTip: '#f8f9fa',
      head: '#d8b4a0', headR: 17, neck: 72, neckW: 14, neckCol: '#d8b4a0',
      beak: { type: 'duck', col: '#e6b89c', len: 30, drop: 0.08 },
      leg: '#d8b4a0', foot: '#c9977f', pattern: 'tail',
    },
    owl: {
      body: '#8d6e63', bodyW: 110, bodyH: 114, wing: '#6d4c41', wingTip: '#4e342e',
      head: '#a1887f', headR: 28, neck: 2, neckW: 34, neckCol: '#a1887f',
      beak: { type: 'hook', col: '#ffb703', tip: '#ffb703', len: 14, drop: 0.4 },
      leg: '#6d4c41', foot: '#ffb703', pattern: 'speckle',
    },
    crow: {
      body: '#212529', bodyW: 100, bodyH: 108, wing: '#111417', wingTip: '#000',
      head: '#212529', headR: 22, neck: 10, neckW: 24, neckCol: '#212529',
      beak: { type: 'hook', col: '#495057', tip: '#111', len: 40, drop: 0.12 },
      leg: '#212529', foot: '#343a40', pattern: 'sheen',
    },
    heron: {
      body: '#e9ecef', bodyW: 100, bodyH: 108, wing: '#adb5bd', wingTip: '#495057',
      head: '#f8f9fa', headR: 20, neck: 66, neckW: 14, neckCol: '#f8f9fa',
      beak: { type: 'dagger', col: '#ffb703', tip: '#e85d04', len: 62, drop: 0.1 },
      leg: '#adb5bd', foot: '#495057', pattern: 'vest',
    },
  };

  function drawBeak(ctx, B, hx, hy, sgn, la, open, r) {
    const L = B.len * (0.3 + 0.7 * la);
    const bx = hx + sgn * r * 0.5;
    const by = hy + r * 0.14;
    const tx = bx + sgn * L;
    const ty = by + L * B.drop;
    const up = open * L * 0.3;
    const dn = open * L * 0.36;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1.5;
    switch (B.type) {
      case 'cone':
        G.poly(ctx, [bx, by - r * 0.3 - up, tx, ty - up + 2, bx, by + r * 0.3 + dn]);
        G.fill(ctx, B.col);
        ctx.stroke();
        if (B.tip) {
          G.ell(ctx, tx - sgn * 4, ty - up + 3, 4, 4);
          G.fill(ctx, B.tip);
        }
        break;
      case 'duck':
        ctx.beginPath();
        ctx.moveTo(bx, by - r * 0.24 - up);
        ctx.quadraticCurveTo(bx + sgn * L * 0.6, by - r * 0.34 - up, tx, ty - r * 0.1 - up);
        ctx.quadraticCurveTo(tx + sgn * 6, ty + r * 0.1, tx - sgn * 4, ty + r * 0.22 + dn);
        ctx.quadraticCurveTo(bx + sgn * L * 0.5, by + r * 0.4 + dn, bx, by + r * 0.26 + dn);
        ctx.closePath();
        G.fill(ctx, B.col);
        ctx.stroke();
        break;
      case 'hook':
        ctx.beginPath();
        ctx.moveTo(bx, by - r * 0.44 - up);
        ctx.quadraticCurveTo(bx + sgn * L * 0.95, by - r * 0.56 - up, tx, ty + r * 0.3 - up);
        ctx.quadraticCurveTo(bx + sgn * L * 0.55, by + r * 0.14, bx, by + r * 0.36 + dn);
        ctx.closePath();
        G.fill(ctx, B.col);
        ctx.stroke();
        if (B.tip) {
          G.poly(ctx, [tx - sgn * L * 0.42, ty - r * 0.1 - up, tx, ty + r * 0.3 - up, tx - sgn * L * 0.3, ty + r * 0.12]);
          G.fill(ctx, B.tip);
        }
        break;
      case 'flamingo':
        ctx.beginPath();
        ctx.moveTo(bx, by - r * 0.24);
        ctx.quadraticCurveTo(bx + sgn * L * 0.7, by - r * 0.2, tx, ty + L * 0.32);
        ctx.quadraticCurveTo(tx - sgn * L * 0.2, ty + L * 0.12, bx, by + r * 0.3);
        ctx.closePath();
        G.fill(ctx, B.col);
        ctx.stroke();
        G.poly(ctx, [tx - sgn * L * 0.36, ty - L * 0.02, tx, ty + L * 0.32, tx - sgn * L * 0.24, ty + L * 0.1]);
        G.fill(ctx, B.tip);
        break;
      case 'dagger':
        G.poly(ctx, [bx, by - r * 0.26 - up, tx, ty - up, bx, by + r * 0.24 + dn]);
        G.fill(ctx, B.col);
        ctx.stroke();
        G.poly(ctx, [tx - sgn * L * 0.3, ty - up - 1, tx, ty - up, tx - sgn * L * 0.3, ty - up + 5]);
        G.fill(ctx, B.tip);
        break;
    }
  }

  // 头饰（每个物种不一样）
  const HATS = {
    gull(ctx, hx, hy, sgn, r, C) {
      ctx.beginPath();
      ctx.arc(hx, hy - r * 0.2, r * 0.98, Math.PI * 1.06, Math.PI * 1.94);
      ctx.closePath();
      G.fill(ctx, C('#ffd23f'));
      G.ell(ctx, hx + sgn * r * 0.75, hy - r * 0.34, r * 0.62, r * 0.17);
      G.fill(ctx, C('#f4b400'));
    },
    duck(ctx, hx, hy, sgn, r, C) {
      ctx.beginPath();
      ctx.arc(hx, hy - r * 0.25, r * 0.96, Math.PI * 1.1, Math.PI * 1.9);
      ctx.closePath();
      G.fill(ctx, C('#e63946'));
      G.ell(ctx, hx, hy - r * 0.3, r * 1.0, r * 0.16);
      G.fill(ctx, C('#c1121f'));
    },
    parrot(ctx, hx, hy, sgn, r, C, st) {
      ctx.beginPath();
      ctx.arc(hx, hy - r * 0.15, r * 1.02, Math.PI * 1.02, Math.PI * 1.98);
      ctx.closePath();
      G.fill(ctx, C('#1d3557'));
      // 头巾的结
      const w = Math.sin((st.t || 0) * 10);
      ctx.beginPath();
      ctx.moveTo(hx - sgn * r * 0.9, hy - r * 0.3);
      ctx.quadraticCurveTo(hx - sgn * r * 1.6, hy - r * 0.5 + w * 4, hx - sgn * r * 2.1, hy - r * 0.1 + w * 7);
      ctx.lineWidth = 7;
      ctx.strokeStyle = C('#1d3557');
      ctx.stroke();
      // 墨镜
      G.rr(ctx, hx + sgn * r * 0.25 - r * 0.3, hy - r * 0.2, r * 0.6, r * 0.32, 4);
      G.fill(ctx, '#111');
    },
    penguin(ctx, hx, hy, sgn, r, C) {
      ctx.beginPath();
      ctx.arc(hx, hy - r * 0.1, r * 1.06, Math.PI * 1.02, Math.PI * 1.98);
      ctx.closePath();
      G.fill(ctx, C('#343a40'));
      G.rr(ctx, hx - r * 1.0, hy - r * 0.34, r * 2.0, r * 0.24, 4);
      G.fill(ctx, C('#f8f9fa'));
      G.ell(ctx, hx + sgn * r * 0.62, hy + r * 0.24, r * 0.3, r * 0.42);
      G.fill(ctx, C('#ffb703'));
    },
    flamingo(ctx, hx, hy, sgn, r, C) {
      ctx.beginPath();
      ctx.arc(hx, hy - r * 0.12, r * 1.06, Math.PI * 1.03, Math.PI * 1.97);
      ctx.closePath();
      G.fill(ctx, C('#ff5d8f'));
      star(ctx, hx, hy - r * 0.62, r * 0.34, '#fff');
    },
    ostrich(ctx, hx, hy, sgn, r, C) {
      ctx.beginPath();
      ctx.arc(hx, hy - r * 0.05, r * 1.08, Math.PI * 1.0, Math.PI * 2.0);
      ctx.closePath();
      G.fill(ctx, C('#7a4e2d'));
      for (const s of [-1, 1]) {
        G.ell(ctx, hx + s * r * 0.5, hy - r * 0.62, r * 0.34, r * 0.3);
        G.fill(ctx, C('#ced4da'));
        G.ell(ctx, hx + s * r * 0.5, hy - r * 0.62, r * 0.2, r * 0.17);
        G.fill(ctx, C('#7fd1e8'));
      }
    },
    owl(ctx, hx, hy, sgn, r, C, st) {
      for (const s of [-1, 1]) {
        G.poly(ctx, [hx + s * r * 0.5, hy - r * 0.6, hx + s * r * 1.05, hy - r * 1.15, hx + s * r * 0.95, hy - r * 0.3]);
        G.fill(ctx, C('#8d6e63'));
      }
      G.poly(ctx, [hx - r * 1.15, hy - r * 0.8, hx, hy - r * 1.22, hx + r * 1.15, hy - r * 0.8, hx, hy - r * 0.4]);
      G.fill(ctx, C('#212529'));
      const w = Math.sin((st.t || 0) * 7) * 4;
      ctx.beginPath();
      ctx.moveTo(hx, hy - r * 0.8);
      ctx.quadraticCurveTo(hx + r * 0.9, hy - r * 0.9, hx + r * 1.1, hy - r * 0.2 + w);
      ctx.lineWidth = 3;
      ctx.strokeStyle = C('#ffd166');
      ctx.stroke();
      G.ell(ctx, hx + r * 1.1, hy - r * 0.15 + w, 4, 5);
      G.fill(ctx, C('#ffd166'));
    },
    crow(ctx, hx, hy, sgn, r, C) {
      ctx.beginPath();
      ctx.arc(hx, hy - r * 0.12, r * 1.06, Math.PI * 1.03, Math.PI * 1.97);
      ctx.closePath();
      G.fill(ctx, C('#111111'));
      G.rr(ctx, hx - r * 0.16, hy - r * 1.16, r * 0.32, r * 0.78, 4);
      G.fill(ctx, C('#e63946'));
    },
    heron(ctx, hx, hy, sgn, r, C) {
      // 警帽
      ctx.beginPath();
      ctx.arc(hx, hy - r * 0.3, r * 1.0, Math.PI * 1.04, Math.PI * 1.96);
      ctx.closePath();
      G.fill(ctx, C('#1d3557'));
      G.rr(ctx, hx - r * 1.1, hy - r * 0.42, r * 2.2, r * 0.26, 4);
      G.fill(ctx, C('#14213d'));
      G.ell(ctx, hx, hy - r * 0.74, r * 0.22, r * 0.22);
      G.fill(ctx, C('#ffd166'));
    },
  };

  function drawBird(ctx, P, V, st) {
    const t = st.t || 0;
    const look = st.look || 0;
    const hurt = st.hurt || 0;
    const C = (c) => (hurt > 0.01 ? PP.mix(c, '#ff4d4d', hurt * 0.6) : c);
    const atk = st.attack;
    let ext = 0;
    let side = 1;
    let kind = null;
    if (atk) {
      kind = atk.type;
      side = atk.side;
      ext = strike(atk.k, 0.16, 0.34, 0.52);
    }
    const seat = V.seat;
    const bw = P.bodyW;
    const bh = P.bodyH;
    const top = seat - bh + 6;
    const by = seat - bh / 2 + 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 腿（夹着车身）
    for (const s of [-1, 1]) {
      ctx.strokeStyle = C(P.leg);
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(s * bw * 0.3, seat - 18);
      ctx.quadraticCurveTo(s * (V.peg + 12), seat + 8, s * V.peg, V.pegY);
      ctx.stroke();
      G.ell(ctx, s * V.peg, V.pegY + 3, 12, 7);
      G.fill(ctx, C(P.foot));
    }

    // 身体
    ctx.beginPath();
    ctx.moveTo(0, top);
    ctx.bezierCurveTo(bw * 0.44, top, bw * 0.56, by - bh * 0.1, bw * 0.52, by + bh * 0.12);
    ctx.bezierCurveTo(bw * 0.48, seat - 2, bw * 0.2, seat + 6, 0, seat + 6);
    ctx.bezierCurveTo(-bw * 0.2, seat + 6, -bw * 0.48, seat - 2, -bw * 0.52, by + bh * 0.12);
    ctx.bezierCurveTo(-bw * 0.56, by - bh * 0.1, -bw * 0.44, top, 0, top);
    const g = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
    g.addColorStop(0, C(PP.mixHex(P.body, '#000000', 0.22)));
    g.addColorStop(0.3, C(P.body));
    g.addColorStop(0.72, C(P.body));
    g.addColorStop(1, C(PP.mixHex(P.body, '#000000', 0.16)));
    G.fill(ctx, g);
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // 背上的花纹
    if (P.pattern === 'speckle') {
      ctx.fillStyle = 'rgba(255,235,210,0.55)';
      for (let i = 0; i < 14; i++) {
        const rx = ((i * 53) % 60) - 30;
        const ry = top + 18 + ((i * 37) % 70);
        G.ell(ctx, rx, ry, 4, 3);
        ctx.fill();
      }
    } else if (P.pattern === 'sheen') {
      ctx.strokeStyle = 'rgba(120,160,255,0.35)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-bw * 0.22 + i * 9, top + 20 + i * 16);
        ctx.lineTo(-bw * 0.3 + i * 9, top + 52 + i * 16);
        ctx.stroke();
      }
    } else if (P.pattern === 'tail') {
      G.poly(ctx, [-bw * 0.2, seat - 4, -bw * 0.3, seat + 26, -bw * 0.1, seat + 14, 0, seat + 30, bw * 0.1, seat + 14, bw * 0.3, seat + 26, bw * 0.2, seat - 4]);
      G.fill(ctx, C('#f8f9fa'));
    } else if (P.pattern === 'vest') {
      // 反光背心
      ctx.save();
      ctx.clip();
      ctx.fillStyle = C('#c8f03c');
      ctx.fillRect(-bw, top + 14, bw * 2, bh - 22);
      ctx.fillStyle = C('#dee2e6');
      ctx.fillRect(-bw, top + 34, bw * 2, 10);
      ctx.fillRect(-bw, top + 62, bw * 2, 10);
      ctx.restore();
    }

    // 手臂 → 车把
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * bw * 0.38, top + 26);
      ctx.quadraticCurveTo(s * (bw * 0.5 + 12), top + 30, s * V.grip, V.gripY);
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 16;
      ctx.stroke();
      ctx.strokeStyle = C(P.wing);
      ctx.lineWidth = 12;
      ctx.stroke();
      G.ell(ctx, s * V.grip, V.gripY, 9, 8);
      G.fill(ctx, C(P.wingTip));
    }
    // 扇翅膀（攻击）
    if (kind === 'peck' && ext > 0) {
      const wx = side * (bw * 0.42 + ext * 96);
      const wy = top + 24 + ext * 6;
      ctx.beginPath();
      ctx.moveTo(side * bw * 0.3, top + 12);
      ctx.quadraticCurveTo(side * (bw * 0.5 + ext * 50), top - 34 * ext - 6, wx, wy - 12);
      ctx.lineTo(wx - side * 8, wy + 4);
      ctx.lineTo(wx + side * 4, wy + 18);
      ctx.lineTo(wx - side * 14, wy + 26);
      ctx.quadraticCurveTo(side * (bw * 0.5 + ext * 30), top + 60, side * bw * 0.36, top + 52);
      ctx.closePath();
      G.fill(ctx, C(P.wing));
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      G.poly(ctx, [wx, wy - 12, wx - side * 8, wy + 4, wx + side * 4, wy + 18, wx - side * 16, wy + 10]);
      G.fill(ctx, C(P.wingTip));
    }

    // 脖子
    const lunge = kind === 'peck' ? ext : 0;
    const r = P.headR;
    const hx = look * 8 + side * lunge * 40;
    const hy = top - P.neck - r * 0.72 + lunge * 8;
    if (P.neck > 0) {
      ctx.beginPath();
      ctx.moveTo(0, top + 8);
      ctx.bezierCurveTo(-look * 5, top - P.neck * 0.4, hx * 0.5 + 6, top - P.neck * 0.6, hx, hy + r * 0.5);
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = P.neckW + 4.5;
      ctx.stroke();
      ctx.strokeStyle = C(P.neckCol);
      ctx.lineWidth = P.neckW;
      ctx.stroke();
    }
    // 头
    G.ell(ctx, hx, hy, r, r * 0.94);
    G.fill(ctx, C(P.head));
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    const sgn = kind === 'peck' ? side : look >= 0 ? 1 : -1;
    const la = kind === 'peck' ? 1 : Math.abs(look);
    drawBeak(ctx, P.beak, hx, hy, sgn, la, lunge * 0.5, r);
    if (la > 0.2) {
      ctx.globalAlpha = PP.sat((la - 0.2) * 3);
      G.ell(ctx, hx + sgn * r * 0.5, hy - r * 0.16, r * 0.19, r * 0.19);
      G.fill(ctx, P.species === 'owl' ? '#ffd166' : '#111');
      G.ell(ctx, hx + sgn * r * 0.55, hy - r * 0.22, r * 0.07, r * 0.07);
      G.fill(ctx, '#fff');
      ctx.globalAlpha = 1;
    }
    if (HATS[P.species]) HATS[P.species](ctx, hx, hy, sgn, r, C, st);

    // 踢腿
    if (kind === 'kick' && ext > 0) {
      const kx = side * (V.peg + ext * 86);
      const ky = V.pegY - 8 - ext * 14;
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 17;
      ctx.beginPath();
      ctx.moveTo(side * bw * 0.3, seat - 18);
      ctx.lineTo(kx, ky);
      ctx.stroke();
      ctx.strokeStyle = C(P.leg);
      ctx.lineWidth = 13;
      ctx.stroke();
      ctx.save();
      ctx.translate(kx, ky);
      ctx.scale(side, 1);
      G.poly(ctx, [-6, -10, 26, -16, 34, 0, 26, 16, -6, 10]);
      G.fill(ctx, C(P.foot));
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  // ================================================================ 车辆（背面）
  function wheel(ctx, w, h, knob) {
    G.rr(ctx, -w / 2, -h, w, h, w * 0.3);
    G.fill(ctx, '#1c1e26');
    G.rr(ctx, -w * 0.18, -h * 0.9, w * 0.36, h * 0.62, 3);
    G.fill(ctx, '#343844');
    if (knob) {
      ctx.fillStyle = '#1c1e26';
      for (let i = 0; i < 5; i++) {
        ctx.fillRect(-w / 2 - 3, -h + 6 + i * (h / 5), w + 6, 5);
      }
    }
  }

  const VEH = {
    scooter: {
      seat: -172, grip: 44, gripY: -200, peg: 36, pegY: -74,
      draw(ctx, sp, st) {
        wheel(ctx, 20, 54);
        G.rr(ctx, 16, -70, 26, 14, 7);
        G.fill(ctx, '#adb5bd');
        G.rr(ctx, -38, -156, 76, 108, 28);
        G.fill(ctx, sp.veh);
        G.rr(ctx, -26, -70, 52, 26, 8);
        G.fill(ctx, PP.mixHex(sp.veh, '#000000', 0.3));
        G.rr(ctx, -15, -130, 30, 15, 5);
        G.fill(ctx, '#ff4d4d');
        G.rr(ctx, -13, -108, 26, 18, 3);
        G.fill(ctx, '#f8f9fa');
        G.rr(ctx, -24, -178, 48, 24, 9);
        G.fill(ctx, '#2b2d42');
        // 后备箱
        G.rr(ctx, -30, -232, 60, 56, 9);
        G.fill(ctx, '#f8f9fa');
        ctx.fillStyle = '#e63946';
        ctx.fillRect(-30, -214, 60, 12);
        for (const s of [-1, 1]) {
          ctx.strokeStyle = '#343a40';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(s * 30, -190);
          ctx.lineTo(s * 54, -226);
          ctx.stroke();
          G.ell(ctx, s * 56, -230, 10, 8);
          G.fill(ctx, '#343a40');
        }
      },
    },
    moped: {
      seat: -170, grip: 46, gripY: -204, peg: 36, pegY: -70,
      draw(ctx, sp, st) {
        wheel(ctx, 20, 56);
        G.rr(ctx, 14, -66, 30, 13, 6);
        G.fill(ctx, '#adb5bd');
        G.rr(ctx, -22, -92, 44, 38, 6);
        G.fill(ctx, '#868e96');
        ctx.fillStyle = '#495057';
        for (let i = 0; i < 3; i++) ctx.fillRect(-18, -86 + i * 10, 36, 4);
        G.rr(ctx, -32, -158, 64, 76, 20);
        G.fill(ctx, sp.veh);
        G.rr(ctx, -24, -120, 48, 10, 4);
        G.fill(ctx, PP.mixHex(sp.veh, '#000000', 0.25));
        G.rr(ctx, -13, -146, 26, 13, 4);
        G.fill(ctx, '#ff4d4d');
        G.rr(ctx, -12, -118, 24, 18, 3);
        G.fill(ctx, '#f8f9fa');
        G.rr(ctx, -22, -176, 44, 22, 8);
        G.fill(ctx, '#2b2d42');
        for (const s of [-1, 1]) {
          ctx.strokeStyle = '#343a40';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(s * 30, -196);
          ctx.lineTo(s * 52, -230);
          ctx.stroke();
          G.ell(ctx, s * 54, -234, 10, 8);
          G.fill(ctx, '#343a40');
          G.ell(ctx, s * 34, -146, 5, 5);
          G.fill(ctx, '#ffa94d');
        }
      },
    },
    sport: {
      seat: -166, grip: 48, gripY: -196, peg: 38, pegY: -84,
      draw(ctx, sp, st) {
        wheel(ctx, 34, 72);
        for (const s of [-1, 1]) {
          G.ell(ctx, s * 11, -80, 7, 7);
          G.fill(ctx, '#868e96');
          G.poly(ctx, [s * 36, -150, s * 22, -162, s * 18, -112, s * 32, -96]);
          G.fill(ctx, sp.veh2 || sp.veh);
        }
        G.poly(ctx, [-27, -154, 27, -154, 17, -72, -17, -72]);
        G.fill(ctx, sp.veh);
        G.rr(ctx, -11, -134, 22, 9, 4);
        G.fill(ctx, '#ff4d4d');
        G.rr(ctx, -23, -168, 46, 18, 7);
        G.fill(ctx, '#2b2d42');
        for (const s of [-1, 1]) {
          ctx.strokeStyle = '#343a40';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(s * 28, -186);
          ctx.lineTo(s * 52, -222);
          ctx.stroke();
          G.ell(ctx, s * 54, -226, 10, 8);
          G.fill(ctx, '#343a40');
        }
      },
    },
    chopper: {
      seat: -146, grip: 72, gripY: -238, peg: 44, pegY: -70,
      draw(ctx, sp, st) {
        wheel(ctx, 38, 74);
        for (const s of [-1, 1]) {
          G.rr(ctx, s > 0 ? 26 : -52, -80, 26, 17, 8);
          G.fill(ctx, '#ced4da');
          G.ell(ctx, s > 0 ? 50 : -50, -71, 5, 6);
          G.fill(ctx, '#343a40');
        }
        G.rr(ctx, -31, -104, 62, 48, 22);
        G.fill(ctx, sp.veh);
        G.ell(ctx, 0, -90, 9, 9);
        G.fill(ctx, '#ff4d4d');
        // 高靠背
        for (const s of [-1, 1]) {
          ctx.strokeStyle = '#ced4da';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(s * 12, -104);
          ctx.lineTo(s * 14, -206);
          ctx.stroke();
        }
        G.rr(ctx, -15, -210, 30, 36, 9);
        G.fill(ctx, '#2b2d42');
        G.rr(ctx, -22, -152, 44, 18, 7);
        G.fill(ctx, '#2b2d42');
        // 高车把
        ctx.strokeStyle = '#ced4da';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(-72, -238);
        ctx.lineTo(72, -238);
        ctx.stroke();
        for (const s of [-1, 1]) {
          G.rr(ctx, s * 72 - 11, -244, 22, 12, 5);
          G.fill(ctx, '#1b1b1b');
          G.ell(ctx, s * 62, -262, 9, 7);
          G.fill(ctx, '#343a40');
        }
      },
    },
    cruiser: {
      seat: -152, grip: 54, gripY: -206, peg: 46, pegY: -66,
      draw(ctx, sp, st) {
        wheel(ctx, 36, 72);
        for (const s of [-1, 1]) {
          G.rr(ctx, s > 0 ? 24 : -50, -66, 26, 17, 8);
          G.fill(ctx, '#ced4da');
          G.rr(ctx, s > 0 ? 26 : -58, -118, 32, 60, 9);
          G.fill(ctx, '#5c3d2e');
          ctx.fillStyle = '#3d281d';
          ctx.fillRect(s > 0 ? 26 : -58, -104, 32, 5);
          G.ell(ctx, s > 0 ? 42 : -42, -100, 4, 4);
          G.fill(ctx, '#ffd166');
        }
        G.rr(ctx, -31, -108, 62, 54, 24);
        G.fill(ctx, sp.veh);
        G.rr(ctx, -13, -104, 26, 13, 5);
        G.fill(ctx, '#ff4d4d');
        G.rr(ctx, -30, -156, 60, 20, 9);
        G.fill(ctx, '#2b2d42');
        G.rr(ctx, -17, -184, 34, 32, 9);
        G.fill(ctx, '#2b2d42');
        for (const s of [-1, 1]) {
          ctx.strokeStyle = '#343a40';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(s * 34, -196);
          ctx.lineTo(s * 56, -228);
          ctx.stroke();
          G.ell(ctx, s * 58, -232, 10, 8);
          G.fill(ctx, '#343a40');
        }
      },
    },
    dirt: {
      seat: -154, grip: 58, gripY: -216, peg: 36, pegY: -78,
      draw(ctx, sp, st) {
        wheel(ctx, 22, 76, true);
        G.rr(ctx, 14, -102, 20, 44, 9);
        G.fill(ctx, '#ced4da');
        G.rr(ctx, -21, -110, 42, 17, 8);
        G.fill(ctx, sp.veh);
        G.rr(ctx, -18, -134, 36, 27, 6);
        G.fill(ctx, '#f8f9fa');
        G.text(ctx, '7', 0, -120, 22, '#1b1b1b');
        G.rr(ctx, -26, -150, 52, 20, 8);
        G.fill(ctx, sp.veh);
        G.rr(ctx, -17, -160, 34, 22, 8);
        G.fill(ctx, '#2b2d42');
        ctx.strokeStyle = '#343a40';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(-58, -216);
        ctx.lineTo(58, -216);
        ctx.stroke();
        for (const s of [-1, 1]) {
          G.rr(ctx, s * 58 - 10, -222, 20, 12, 5);
          G.fill(ctx, '#1b1b1b');
          G.ell(ctx, s * 50, -238, 9, 7);
          G.fill(ctx, '#343a40');
        }
      },
    },
    police: {
      seat: -152, grip: 54, gripY: -206, peg: 46, pegY: -66,
      draw(ctx, sp, st) {
        wheel(ctx, 36, 72);
        for (const s of [-1, 1]) {
          G.rr(ctx, s > 0 ? 24 : -50, -66, 26, 17, 8);
          G.fill(ctx, '#ced4da');
          G.rr(ctx, s > 0 ? 26 : -58, -118, 32, 60, 9);
          G.fill(ctx, '#f8f9fa');
          ctx.fillStyle = '#1d3557';
          ctx.fillRect(s > 0 ? 26 : -58, -98, 32, 10);
        }
        G.rr(ctx, -31, -108, 62, 54, 24);
        G.fill(ctx, '#f8f9fa');
        ctx.fillStyle = '#1d3557';
        ctx.fillRect(-31, -92, 62, 12);
        G.rr(ctx, -13, -80, 26, 12, 4);
        G.fill(ctx, '#ff4d4d');
        G.rr(ctx, -30, -156, 60, 20, 9);
        G.fill(ctx, '#2b2d42');
        // 后箱 + 警灯
        G.rr(ctx, -36, -236, 72, 82, 10);
        G.fill(ctx, '#f8f9fa');
        ctx.fillStyle = '#1d3557';
        ctx.fillRect(-36, -214, 72, 12);
        G.text(ctx, '交警', 0, -180, 30, '#1d3557');
        G.rr(ctx, -12, -250, 24, 16, 4);
        G.fill(ctx, '#343a40');
        const on = Math.floor((st.t || 0) * 6) % 2;
        G.rr(ctx, -30, -268, 30, 20, 6);
        G.fill(ctx, on ? '#ff3b3b' : '#7a1010');
        G.rr(ctx, 0, -268, 30, 20, 6);
        G.fill(ctx, on ? '#101a7a' : '#3b6bff');
        for (const s of [-1, 1]) {
          ctx.strokeStyle = '#343a40';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(s * 36, -196);
          ctx.lineTo(s * 58, -228);
          ctx.stroke();
          G.ell(ctx, s * 60, -232, 10, 8);
          G.fill(ctx, '#343a40');
        }
      },
    },
  };

  // spec: { species, bike, veh, veh2 }
  R.drawRival = function (ctx, x, y, s, spec, st) {
    const P = SPEC[spec.species];
    P.species = spec.species;
    const V = VEH[spec.bike];
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    G.ell(ctx, 0, 0, 52, 10);
    G.fill(ctx, 'rgba(0,0,0,0.28)');
    ctx.rotate((st.lean || 0) * 0.2);
    V.draw(ctx, spec, st);
    drawBird(ctx, P, V, st);
    ctx.restore();
  };

  // 警灯的光晕（叠加绘制）
  R.copGlow = function (ctx, x, y, s, t) {
    const on = Math.floor(t * 6) % 2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 2, x, y, 90 * s);
    g.addColorStop(0, on ? 'rgba(255,60,60,0.9)' : 'rgba(60,110,255,0.9)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 90 * s, y - 90 * s, 180 * s, 180 * s);
    ctx.restore();
  };

  // ================================================================ 鹈鹕（侧面，做标题和车铺的吉祥物）
  R.pelicanSide = function (ctx, x, y, s, phase, t, col) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    col = col || '#d1495b';
    const rw = 46;
    const rear = [-80, -rw];
    const front = [116, -rw];
    const bb = [-4, -rw + 2];
    const seat = [-30, -120];
    const head = [86, -130];
    const hb = [90, -110];
    G.ell(ctx, 18, 0, 150, 10);
    G.fill(ctx, 'rgba(0,0,0,0.22)');
    // 轮子
    for (const w of [rear, front]) {
      ctx.strokeStyle = '#1c1e26';
      ctx.lineWidth = 8;
      G.ell(ctx, w[0], w[1], rw, rw);
      ctx.stroke();
      ctx.strokeStyle = '#adb5bd';
      ctx.lineWidth = 2;
      G.ell(ctx, w[0], w[1], rw - 7, rw - 7);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = phase + (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(w[0], w[1]);
        ctx.lineTo(w[0] + Math.cos(a) * (rw - 7), w[1] + Math.sin(a) * (rw - 7));
        ctx.stroke();
      }
      G.ell(ctx, w[0], w[1], 5, 5);
      G.fill(ctx, '#495057');
    }
    // 车架
    ctx.strokeStyle = col;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(rear[0], rear[1]);
    ctx.lineTo(bb[0], bb[1]);
    ctx.lineTo(seat[0], seat[1]);
    ctx.lineTo(rear[0], rear[1]);
    ctx.moveTo(seat[0] + 5, seat[1] + 14);
    ctx.lineTo(head[0], head[1] + 10);
    ctx.moveTo(hb[0], hb[1]);
    ctx.lineTo(bb[0], bb[1]);
    ctx.moveTo(head[0], head[1] - 12);
    ctx.lineTo(hb[0], hb[1]);
    ctx.stroke();
    ctx.strokeStyle = '#adb5bd';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(hb[0], hb[1]);
    ctx.lineTo(front[0], front[1]);
    ctx.stroke();
    ctx.strokeStyle = '#3b3f4b';
    ctx.beginPath();
    ctx.moveTo(head[0], head[1] - 12);
    ctx.lineTo(head[0] - 4, head[1] - 36);
    ctx.lineTo(head[0] + 22, head[1] - 40);
    ctx.stroke();
    G.rr(ctx, head[0] + 14, head[1] - 46, 20, 11, 5);
    G.fill(ctx, '#1b1b1b');
    G.rr(ctx, seat[0] - 28, seat[1] - 12, 48, 13, 6);
    G.fill(ctx, '#2b2d42');

    const ca = phase;
    const p1 = [bb[0] + Math.cos(ca) * 22, bb[1] + Math.sin(ca) * 22];
    const p2 = [bb[0] - Math.cos(ca) * 22, bb[1] - Math.sin(ca) * 22];
    function leg(p, c) {
      ctx.beginPath();
      ctx.moveTo(-6, -132);
      ctx.quadraticCurveTo(26, -104, p[0], p[1] - 5);
      ctx.strokeStyle = c;
      ctx.lineWidth = 9;
      ctx.stroke();
      G.poly(ctx, [p[0] - 8, p[1] - 6, p[0] + 26, p[1] - 3, p[0] + 22, p[1] + 6, p[0] - 8, p[1] + 4]);
      G.fill(ctx, c);
    }
    // 远侧的腿
    leg(p2, '#e07a1f');
    ctx.strokeStyle = '#495057';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(bb[0], bb[1]);
    ctx.lineTo(p2[0], p2[1]);
    ctx.moveTo(bb[0], bb[1]);
    ctx.lineTo(p1[0], p1[1]);
    ctx.stroke();
    G.ell(ctx, bb[0], bb[1], 13, 13);
    ctx.strokeStyle = '#adb5bd';
    ctx.lineWidth = 4;
    ctx.stroke();

    // 尾羽
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.translate(-58, -158);
      ctx.rotate(-0.5 + i * 0.28);
      G.poly(ctx, [0, -9, -46, 0, 0, 9]);
      G.fill(ctx, i === 1 ? '#fdfcf5' : '#dfe6ee');
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
    // 身体
    ctx.save();
    ctx.translate(-4, -168);
    ctx.rotate(-0.14);
    G.ell(ctx, 0, 0, 70, 50);
    G.fill(ctx, '#fdfcf5');
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();
    // 收拢的翅膀
    ctx.beginPath();
    ctx.moveTo(-52, -176);
    ctx.bezierCurveTo(-20, -206, 30, -196, 44, -172);
    ctx.bezierCurveTo(20, -150, -30, -138, -66, -150);
    ctx.closePath();
    G.fill(ctx, '#edf1f6');
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      G.poly(ctx, [-66 + i * 10, -150 + i * 4, -40 + i * 10, -142 + i * 4, -50 + i * 10, -156 + i * 3]);
      G.fill(ctx, '#2b2d42');
    }
    // 脖子
    ctx.beginPath();
    ctx.moveTo(44, -190);
    ctx.bezierCurveTo(84, -214, 36, -240, 70, -262);
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 27;
    ctx.stroke();
    ctx.strokeStyle = '#fdfcf5';
    ctx.lineWidth = 22;
    ctx.stroke();
    // 围巾
    const w1 = Math.sin(t * 9);
    const w2 = Math.sin(t * 7 + 1);
    ctx.beginPath();
    ctx.moveTo(40, -198);
    ctx.bezierCurveTo(10, -210 + w1 * 5, -14, -196 + w2 * 6, -44, -208 + w1 * 8);
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#3a86ff';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(30, -200);
    ctx.quadraticCurveTo(46, -188, 60, -202);
    ctx.lineWidth = 13;
    ctx.stroke();
    // 头
    G.ell(ctx, 76, -268, 22, 21);
    G.fill(ctx, '#fdfcf5');
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // 喙
    const bx = 92;
    const by = -268;
    const tx = 212;
    const ty = -246;
    ctx.beginPath();
    ctx.moveTo(bx, by + 6);
    ctx.quadraticCurveTo(bx + 62, by + 52, tx - 4, ty + 2);
    ctx.quadraticCurveTo(bx + 70, by + 8, bx, by - 2);
    ctx.closePath();
    G.fill(ctx, '#ffc94d');
    ctx.strokeStyle = '#c97a00';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx - 4, by - 11);
    ctx.quadraticCurveTo(bx + 70, by - 14, tx, ty);
    ctx.lineTo(tx, ty + 6);
    ctx.quadraticCurveTo(bx + 66, by + 2, bx - 4, by + 5);
    ctx.closePath();
    G.fill(ctx, '#ff9f1c');
    ctx.stroke();
    G.ell(ctx, tx, ty + 3, 5, 5.5);
    G.fill(ctx, '#e85d04');
    G.ell(ctx, 84, -274, 4.2, 4.2);
    G.fill(ctx, '#1b1b1b');
    G.ell(ctx, 85.2, -275.4, 1.4, 1.4);
    G.fill(ctx, '#fff');
    // 头盔
    ctx.beginPath();
    ctx.arc(74, -272, 24.5, Math.PI * 1.02, Math.PI * 1.9);
    ctx.closePath();
    G.fill(ctx, '#e63946');
    ctx.strokeStyle = '#9d0208';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.save();
    ctx.translate(74, -272);
    ctx.rotate(-0.25);
    G.rr(ctx, -4, -24, 8, 20, 4);
    G.fill(ctx, '#fff');
    ctx.restore();
    // 伸向车把的翅膀
    ctx.beginPath();
    ctx.moveTo(14, -190);
    ctx.quadraticCurveTo(60, -200, 106, -172);
    ctx.quadraticCurveTo(64, -158, 20, -160);
    ctx.closePath();
    G.fill(ctx, '#edf1f6');
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      G.poly(ctx, [104 - i * 9, -172 + i * 1, 92 - i * 10, -164 + i * 3, 100 - i * 9, -180 + i * 4]);
      G.fill(ctx, '#2b2d42');
    }
    // 近侧的腿
    leg(p1, '#ff8c2a');
    ctx.restore();
  };
})();
