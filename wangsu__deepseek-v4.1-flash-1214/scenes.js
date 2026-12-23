/* 十幕长卷的原生 Canvas 绘制。所有造型均为程序原创，不依赖外部素材。 */
(function () {
  'use strict';

  var W = 1200;
  var H = 920;
  var TAU = Math.PI * 2;
  var INK = '#1d211c';

  function hexA(hex, alpha) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
  }

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  function seeded(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var q = s;
      q = Math.imul(q ^ (q >>> 15), q | 1);
      q ^= q + Math.imul(q ^ (q >>> 7), q | 61);
      return ((q ^ (q >>> 14)) >>> 0) / 4294967296;
    };
  }

  function rr(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function bg(ctx, stops) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    stops.forEach(function (s) {
      g.addColorStop(s[0], s[1]);
    });
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  function glow(ctx, x, y, r, color, alpha) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, hexA(color, alpha));
    g.addColorStop(0.45, hexA(color, alpha * 0.45));
    g.addColorStop(1, hexA(color, 0));
    ctx.save();
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }

  function drawStars(ctx, count, seed, maxY, t) {
    var rnd = seeded(seed);
    ctx.save();
    for (var i = 0; i < count; i++) {
      var x = rnd() * W;
      var y = rnd() * maxY;
      var r = 0.6 + rnd() * 1.5;
      var tw = 0.35 + 0.45 * Math.abs(Math.sin(t * (0.5 + rnd() * 0.9) + i));
      ctx.globalAlpha = tw;
      ctx.fillStyle = '#f7eed8';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawGlyph(ctx, ch, x, y, size, color, alpha, rotate) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.font = '600 ' + size + 'px "Noto Serif CJK SC", "Songti SC", "STSong", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.translate(x, y);
    if (rotate) ctx.rotate(rotate);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  }

  function cloud(ctx, x, y, s, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, 64 * s, 18 * s, 0, 0, TAU);
    ctx.ellipse(x - 46 * s, y + 5 * s, 38 * s, 14 * s, 0, 0, TAU);
    ctx.ellipse(x + 42 * s, y + 4 * s, 44 * s, 13 * s, 0, 0, TAU);
    ctx.ellipse(x + 10 * s, y - 12 * s, 36 * s, 17 * s, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function ridge(ctx, pts, baseY, fill, alpha) {
    ctx.save();
    if (alpha != null) ctx.globalAlpha = alpha;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], baseY);
    ctx.lineTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) {
      var mx = (pts[i - 1][0] + pts[i][0]) / 2;
      var my = (pts[i - 1][1] + pts[i][1]) / 2;
      ctx.quadraticCurveTo(pts[i - 1][0], pts[i - 1][1], mx, my);
    }
    var last = pts[pts.length - 1];
    ctx.lineTo(last[0], last[1]);
    ctx.lineTo(last[0], baseY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function softHill(ctx, baseY, amp, phase, fill, alpha) {
    ctx.save();
    if (alpha != null) ctx.globalAlpha = alpha;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (var x = 0; x <= W; x += 24) {
      var y = baseY + Math.sin(x * 0.0048 + phase) * amp + Math.sin(x * 0.011 + phase * 1.7) * amp * 0.34;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function mistBand(ctx, y, h, color, alpha) {
    var g = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2);
    g.addColorStop(0, hexA(color, 0));
    g.addColorStop(0.5, hexA(color, alpha));
    g.addColorStop(1, hexA(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, y - h / 2, W, h);
  }

  function birds(ctx, x, y, s, color, alpha, t) {
    ctx.save();
    ctx.strokeStyle = hexA(color, alpha);
    ctx.lineWidth = 2.2 * s;
    ctx.lineCap = 'round';
    var wing = 5 + Math.sin(t * 2.4) * 2.2;
    for (var i = 0; i < 3; i++) {
      var bx = x + i * 28 * s;
      var by = y + (i % 2) * 11 * s;
      ctx.beginPath();
      ctx.moveTo(bx - 11 * s, by - wing * s);
      ctx.quadraticCurveTo(bx - 4 * s, by - 2 * s, bx, by + 2 * s);
      ctx.quadraticCurveTo(bx + 5 * s, by - 3 * s, bx + 12 * s, by - wing * s);
      ctx.stroke();
    }
    ctx.restore();
  }

  function roadBand(ctx, t, o) {
    var path = new Path2D();
    path.moveTo(-30, 842);
    path.bezierCurveTo(230, 804, 430, 814, 610, 818);
    path.bezierCurveTo(810, 822, 985, 800, 1230, 828);
    path.lineTo(1230, H + 10);
    path.lineTo(-30, H + 10);
    path.closePath();
    ctx.save();
    ctx.fillStyle = o.fill;
    ctx.fill(path);
    if (o.edge) {
      ctx.beginPath();
      ctx.moveTo(-30, 842);
      ctx.bezierCurveTo(230, 804, 430, 814, 610, 818);
      ctx.bezierCurveTo(810, 822, 985, 800, 1230, 828);
      ctx.strokeStyle = o.edge;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
    if (o.tracks) {
      ctx.save();
      ctx.clip(path);
      ctx.strokeStyle = o.tracks;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-30, 860);
      ctx.bezierCurveTo(230, 820, 430, 832, 610, 836);
      ctx.bezierCurveTo(810, 840, 985, 818, 1230, 848);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-30, 886);
      ctx.bezierCurveTo(230, 846, 430, 858, 610, 862);
      ctx.bezierCurveTo(810, 866, 985, 844, 1230, 876);
      ctx.stroke();
      ctx.restore();
    }
    if (o.dashes) {
      ctx.save();
      ctx.clip(path);
      ctx.strokeStyle = o.dashes;
      ctx.lineWidth = o.dashWidth || 6;
      ctx.lineCap = 'round';
      var off = (t * 112) % 150;
      for (var x = -180 - off; x < W + 180; x += 150) {
        ctx.beginPath();
        ctx.moveTo(x, 877);
        ctx.lineTo(x + 70, 877);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function grassTuft(ctx, x, y, s, color, alpha, sway) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2 * s;
    ctx.lineCap = 'round';
    for (var i = -3; i <= 3; i++) {
      var lean = i * 5 * s + Math.sin(sway + i) * 3 * s;
      ctx.beginPath();
      ctx.moveTo(i * 3 * s, 0);
      ctx.quadraticCurveTo(lean * 0.4, -14 * s, lean, -(22 + (i % 3) * 4) * s);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* 鹈鹕与单车                                                          */
  /* ------------------------------------------------------------------ */

  function drawWheel(ctx, cx, cy, angle, p) {
    var r = 50;
    ctx.save();
    ctx.translate(cx, cy);
    // 外胎
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.strokeStyle = '#1b1d19';
    ctx.lineWidth = 8;
    ctx.stroke();
    // 轮圈
    ctx.beginPath();
    ctx.arc(0, 0, r - 4.5, 0, TAU);
    ctx.strokeStyle = p.rim || '#e8d8b5';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // 辐条
    ctx.save();
    ctx.rotate(angle);
    ctx.strokeStyle = hexA(p.rim || '#e8d8b5', 0.62);
    ctx.lineWidth = 1.2;
    for (var i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -(r - 7));
      ctx.stroke();
    }
    // 气门/反光片
    ctx.fillStyle = '#d86a3c';
    ctx.beginPath();
    ctx.arc(0, -(r - 12), 3.2, 0, TAU);
    ctx.fill();
    ctx.restore();
    // 轮毂
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, TAU);
    ctx.fillStyle = p.rim || '#e8d8b5';
    ctx.fill();
    ctx.restore();
  }

  function drawLeg(ctx, hip, pedal, far, p) {
    var dx = pedal.x - hip.x;
    var dy = pedal.y - hip.y;
    var raw = Math.sqrt(dx * dx + dy * dy) || 1;
    var d = clamp(raw, 18, 122);
    var a = 60;
    var b = 64;
    var dirx = dx / raw;
    var diry = dy / raw;
    var baseD = (a * a - b * b + d * d) / (2 * d);
    var h = Math.sqrt(Math.max(a * a - baseD * baseD, 0));
    var baseX = hip.x + dirx * baseD;
    var baseY = hip.y + diry * baseD;
    var nx = diry;
    var ny = -dirx;
    var knee = { x: baseX + nx * h, y: baseY + ny * h };
    var legColor = far ? '#b97734' : '#df9242';
    var outline = 'rgba(58,35,18,0.78)';

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = outline;
    ctx.lineWidth = far ? 10 : 11;
    ctx.beginPath();
    ctx.moveTo(hip.x, hip.y);
    ctx.lineTo(knee.x, knee.y);
    ctx.lineTo(pedal.x, pedal.y);
    ctx.stroke();
    ctx.strokeStyle = legColor;
    ctx.lineWidth = far ? 6 : 6.8;
    ctx.beginPath();
    ctx.moveTo(hip.x, hip.y);
    ctx.lineTo(knee.x, knee.y);
    ctx.lineTo(pedal.x, pedal.y);
    ctx.stroke();
    // 脚掌
    ctx.save();
    ctx.translate(pedal.x + 4, pedal.y - 2);
    ctx.rotate(0.12);
    ctx.fillStyle = legColor;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 5, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  function drawDing(ctx, cx, baseY, s, color, hi, t) {
    ctx.save();
    ctx.translate(cx, baseY);
    ctx.scale(s, s);

    // 四足（后足略暗）
    ctx.fillStyle = hexA(color, 0.8);
    [-86, 86].forEach(function (x) {
      ctx.beginPath();
      ctx.moveTo(x - 16, -86);
      ctx.lineTo(x + 16, -86);
      ctx.lineTo(x + 12, 0);
      ctx.lineTo(x - 12, 0);
      ctx.closePath();
      ctx.fill();
    });
    ctx.fillStyle = color;
    [-42, 42].forEach(function (x) {
      ctx.beginPath();
      ctx.moveTo(x - 19, -86);
      ctx.lineTo(x + 19, -86);
      ctx.lineTo(x + 15, 0);
      ctx.lineTo(x - 15, 0);
      ctx.closePath();
      ctx.fill();
    });

    // 双耳
    ctx.strokeStyle = color;
    ctx.lineWidth = 22;
    ctx.lineJoin = 'round';
    [-82, 82].forEach(function (x) {
      ctx.beginPath();
      ctx.moveTo(x, -212);
      ctx.lineTo(x, -252);
      ctx.quadraticCurveTo(x, -266, x + (x < 0 ? 26 : -26), -266);
      ctx.lineTo(x + (x < 0 ? 42 : -42), -266);
      ctx.stroke();
    });

    // 鼎身
    var g = ctx.createLinearGradient(0, -220, 0, -60);
    g.addColorStop(0, hi);
    g.addColorStop(0.4, color);
    g.addColorStop(1, hexA(color, 0.86));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-138, -216);
    ctx.lineTo(138, -216);
    ctx.quadraticCurveTo(146, -214, 144, -200);
    ctx.lineTo(126, -102);
    ctx.quadraticCurveTo(120, -72, 84, -72);
    ctx.lineTo(-84, -72);
    ctx.quadraticCurveTo(-120, -72, -126, -102);
    ctx.lineTo(-144, -200);
    ctx.quadraticCurveTo(-146, -214, -138, -216);
    ctx.closePath();
    ctx.fill();

    // 口沿
    ctx.fillStyle = hexA(hi, 0.92);
    rr(ctx, -148, -224, 296, 24, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(24,20,14,0.28)';
    rr(ctx, -132, -221, 264, 10, 5);
    ctx.fill();

    // 纹带
    ctx.strokeStyle = hexA(hi, 0.62);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-133, -186);
    ctx.lineTo(133, -186);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-122, -122);
    ctx.lineTo(122, -122);
    ctx.stroke();

    // 饕餮纹抽象：双眼、角、鼻梁
    ctx.fillStyle = hexA('#211a13', 0.72);
    [-54, 54].forEach(function (x) {
      ctx.beginPath();
      ctx.arc(x, -156, 12, 0, TAU);
      ctx.fill();
    });
    ctx.strokeStyle = hexA(hi, 0.68);
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    [-1, 1].forEach(function (dir) {
      ctx.beginPath();
      ctx.moveTo(dir * 18, -162);
      ctx.quadraticCurveTo(dir * 42, -182, dir * 74, -168);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(dir * 20, -146);
      ctx.quadraticCurveTo(dir * 62, -136, dir * 92, -152);
      ctx.stroke();
      // 回纹立柱
      ctx.beginPath();
      ctx.moveTo(dir * 100, -186);
      ctx.lineTo(dir * 100, -124);
      ctx.lineTo(dir * 114, -124);
      ctx.lineTo(dir * 114, -138);
      ctx.lineTo(dir * 106, -138);
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(0, -180);
    ctx.lineTo(0, -128);
    ctx.stroke();

    // 铜绿斑驳
    var rnd = seeded(44);
    ctx.globalAlpha = 0.16;
    for (var i = 0; i < 22; i++) {
      ctx.fillStyle = i % 2 ? '#7fb7a0' : '#2a1d13';
      ctx.beginPath();
      ctx.ellipse(-110 + rnd() * 220, -200 + rnd() * 110, 2 + rnd() * 7, 1 + rnd() * 4, rnd() * 3, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawRider(ctx, t, p, x, groundY, scale) {
    var s = scale || 1;
    var wheelAng = t * 2.5;
    var bob = Math.sin(t * 3.2) * 1.4;
    var nearColor = p.leg || '#df9242';
    var farColor = p.legFar || '#b97734';
    var bike = p.bike || '#264c45';
    var rim = p.rim || '#eadab8';
    var scarf = p.scarf || '#b73c2c';
    var pedAng = t * 2.75;
    var bb = { x: -2, y: -56 };
    var pedalR = 24;
    var nearPedal = { x: bb.x + Math.cos(pedAng) * pedalR, y: bb.y + Math.sin(pedAng) * pedalR };
    var farPedal = { x: bb.x - Math.cos(pedAng) * pedalR, y: bb.y - Math.sin(pedAng) * pedalR };
    var rearAxle = { x: -78, y: -50 };
    var frontAxle = { x: 72, y: -50 };
    var seatTop = { x: -34, y: -136 };
    var headTop = { x: 50, y: -146 };
    var headBottom = { x: 60, y: -100 };

    ctx.save();
    ctx.translate(x, groundY);

    // 地面阴影
    ctx.save();
    ctx.scale(1, 0.25);
    ctx.beginPath();
    ctx.arc(-12, 34, 118, 0, TAU);
    ctx.fillStyle = 'rgba(13,16,12,0.24)';
    ctx.fill();
    ctx.restore();

    ctx.translate(0, bob);
    ctx.scale(s, s);

    // 速度线
    ctx.save();
    ctx.strokeStyle = hexA(p.speed || '#fff3d9', 0.34);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (var i = 0; i < 3; i++) {
      var sx = -148 - ((t * 54 + i * 41) % 94);
      var sy = -74 + i * 26 + Math.sin(t * 2 + i) * 4;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 28, sy);
      ctx.stroke();
    }
    ctx.restore();

    // 远侧腿
    drawLeg(ctx, { x: -38, y: -150 }, farPedal, true, p);

    // 车轮
    drawWheel(ctx, rearAxle.x, rearAxle.y, wheelAng, p);
    drawWheel(ctx, frontAxle.x, frontAxle.y, wheelAng, p);

    // 后货架与行囊
    ctx.save();
    ctx.strokeStyle = hexA('#1e201b', 0.88);
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-126, -112);
    ctx.lineTo(-44, -112);
    ctx.moveTo(-118, -112);
    ctx.lineTo(-104, -96);
    ctx.moveTo(-66, -112);
    ctx.lineTo(-72, -94);
    ctx.stroke();
    ctx.fillStyle = p.bag || '#b38b59';
    ctx.strokeStyle = 'rgba(55,37,20,0.75)';
    ctx.lineWidth = 2;
    rr(ctx, -124, -122, 50, 38, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,240,205,0.2)';
    rr(ctx, -118, -116, 38, 12, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(55,37,20,0.6)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-120, -104);
    ctx.lineTo(-78, -104);
    ctx.stroke();
    ctx.fillStyle = '#e2c078';
    ctx.beginPath();
    ctx.arc(-98, -104, 3.6, 0, TAU);
    ctx.fill();
    ctx.restore();

    // 车架
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    function tube(a, b, w, col) {
      ctx.strokeStyle = col || bike;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    tube(rearAxle, bb, 5.5);
    tube(rearAxle, seatTop, 5);
    tube(seatTop, bb, 6.5);
    tube(seatTop, headTop, 7);
    tube(bb, headBottom, 7);
    tube(headTop, headBottom, 8);
    // 前叉
    ctx.strokeStyle = bike;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(headBottom.x, headBottom.y);
    ctx.quadraticCurveTo(66, -78, frontAxle.x, frontAxle.y);
    ctx.stroke();
    // 车架受光
    ctx.strokeStyle = 'rgba(255,246,224,0.22)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-30, -134);
    ctx.lineTo(46, -143);
    ctx.stroke();
    ctx.restore();

    // 牙盘与链条
    ctx.save();
    ctx.strokeStyle = 'rgba(28,28,22,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(rearAxle.x, rearAxle.y - 8);
    ctx.lineTo(bb.x, bb.y - 15);
    ctx.moveTo(rearAxle.x, rearAxle.y + 8);
    ctx.lineTo(bb.x, bb.y + 15);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bb.x, bb.y, 16, 0, TAU);
    ctx.fillStyle = '#3a3a2f';
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rearAxle.x, rearAxle.y, 10, 0, TAU);
    ctx.fillStyle = '#3a3a2f';
    ctx.fill();
    ctx.stroke();
    // 近侧曲柄与踏板
    ctx.strokeStyle = '#33352d';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(bb.x, bb.y);
    ctx.lineTo(nearPedal.x, nearPedal.y);
    ctx.stroke();
    ctx.save();
    ctx.translate(nearPedal.x, nearPedal.y);
    ctx.rotate(0.12);
    ctx.fillStyle = '#2c2e27';
    rr(ctx, -11, -4, 22, 8, 3);
    ctx.fill();
    ctx.restore();
    ctx.restore();

    // 车把
    ctx.save();
    ctx.strokeStyle = '#2c2f28';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(50, -146);
    ctx.lineTo(56, -176);
    ctx.quadraticCurveTo(58, -183, 72, -181);
    ctx.lineTo(82, -177);
    ctx.stroke();
    ctx.strokeStyle = '#4a3423';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(74, -180);
    ctx.lineTo(86, -176);
    ctx.stroke();
    ctx.restore();

    // 座垫
    ctx.save();
    ctx.fillStyle = '#3a2c20';
    ctx.strokeStyle = 'rgba(18,16,12,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-36, -139, 29, 9, -0.05, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 近侧腿（在车架之上、身体之下）
    drawLeg(ctx, { x: -26, y: -148 }, nearPedal, false, p);

    // 尾羽
    ctx.save();
    ctx.fillStyle = '#f4eede';
    ctx.strokeStyle = 'rgba(35,34,27,0.62)';
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-72, -204);
    ctx.quadraticCurveTo(-100, -208, -120, -194);
    ctx.quadraticCurveTo(-100, -190, -88, -183);
    ctx.quadraticCurveTo(-106, -180, -118, -168);
    ctx.quadraticCurveTo(-92, -166, -68, -176);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 身体
    ctx.save();
    ctx.translate(-22, -198);
    ctx.rotate(-0.1);
    var bodyGrad = ctx.createLinearGradient(0, -46, 0, 48);
    bodyGrad.addColorStop(0, '#fdf9ef');
    bodyGrad.addColorStop(0.65, '#f3eddf');
    bodyGrad.addColorStop(1, '#ddd4c0');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = 'rgba(35,34,27,0.62)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 62, 46, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    // 胸腹阴影
    ctx.beginPath();
    ctx.ellipse(14, 18, 40, 22, 0.12, 0.2, Math.PI - 0.2);
    ctx.strokeStyle = 'rgba(90,76,52,0.24)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();

    // 围巾飘带
    ctx.save();
    var wv = Math.sin(t * 6.2) * 7;
    var wv2 = Math.sin(t * 6.2 + 0.9) * 5;
    ctx.fillStyle = scarf;
    ctx.strokeStyle = 'rgba(78,22,15,0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(8, -242);
    ctx.bezierCurveTo(-12, -252, -34, -240 - wv * 0.4, -66, -250 + wv);
    ctx.bezierCurveTo(-40, -236, -16, -228, 4, -230);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(8, -234);
    ctx.bezierCurveTo(-10, -224, -28, -214 - wv2 * 0.4, -54, -218 + wv2);
    ctx.bezierCurveTo(-34, -210, -14, -212, 4, -222);
    ctx.closePath();
    ctx.fillStyle = hexA(scarf, 0.86);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 脖颈
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(35,34,27,0.6)';
    ctx.lineWidth = 33;
    ctx.beginPath();
    ctx.moveTo(-2, -214);
    ctx.bezierCurveTo(30, -226, 8, -262, 46, -287);
    ctx.stroke();
    ctx.strokeStyle = '#f7f2e5';
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.moveTo(-2, -214);
    ctx.bezierCurveTo(30, -226, 8, -262, 46, -287);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(2, -224);
    ctx.bezierCurveTo(22, -236, 8, -264, 38, -285);
    ctx.stroke();
    ctx.restore();

    // 头部
    ctx.save();
    ctx.fillStyle = '#fbf7ec';
    ctx.strokeStyle = 'rgba(35,34,27,0.62)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(62, -293, 27, 0, TAU);
    ctx.fill();
    ctx.stroke();
    // 脸颊与眼睛
    ctx.fillStyle = 'rgba(208,155,105,0.2)';
    ctx.beginPath();
    ctx.ellipse(70, -284, 10, 6, -0.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1c1d18';
    ctx.beginPath();
    ctx.arc(74, -300, 4.8, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(75.7, -301.8, 1.8, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(35,34,27,0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(73, -300, 7, Math.PI * 1.18, Math.PI * 1.86);
    ctx.stroke();
    ctx.restore();

    // 巨大的喙与喉囊
    ctx.save();
    ctx.fillStyle = '#eaa23e';
    ctx.strokeStyle = 'rgba(112,63,25,0.9)';
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(83, -302);
    ctx.quadraticCurveTo(124, -297, 185, -276);
    ctx.quadraticCurveTo(132, -273, 88, -279);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e7a364';
    ctx.beginPath();
    ctx.moveTo(87, -281);
    ctx.quadraticCurveTo(132, -275, 181, -277);
    ctx.bezierCurveTo(168, -251, 146, -230, 116, -227);
    ctx.bezierCurveTo(95, -225, 82, -246, 83, -266);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(112,63,25,0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(99, -258);
    ctx.quadraticCurveTo(124, -246, 152, -249);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(94, -243);
    ctx.quadraticCurveTo(118, -236, 140, -238);
    ctx.stroke();
    ctx.restore();

    // 围巾领圈
    ctx.save();
    ctx.translate(21, -245);
    ctx.rotate(-0.62);
    ctx.fillStyle = scarf;
    ctx.strokeStyle = 'rgba(78,22,15,0.5)';
    ctx.lineWidth = 1.6;
    rr(ctx, -17, -8, 34, 16, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,236,208,0.28)';
    rr(ctx, -10, -5, 13, 4, 2);
    ctx.fill();
    ctx.restore();

    // 折叠的翅膀
    ctx.save();
    ctx.fillStyle = '#ebe4d4';
    ctx.strokeStyle = 'rgba(35,34,27,0.58)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(2, -220);
    ctx.bezierCurveTo(-20, -230, -56, -214, -68, -186);
    ctx.bezierCurveTo(-52, -166, -16, -166, 8, -180);
    ctx.bezierCurveTo(18, -194, 16, -211, 2, -220);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(80,76,62,0.34)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-8, -212);
    ctx.quadraticCurveTo(-32, -196, -52, -180);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-4, -198);
    ctx.quadraticCurveTo(-26, -184, -42, -172);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(2, -186);
    ctx.quadraticCurveTo(-16, -176, -26, -168);
    ctx.stroke();
    ctx.restore();

    // 扶着车把的翅膀
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(35,34,27,0.6)';
    ctx.lineWidth = 17;
    ctx.beginPath();
    ctx.moveTo(0, -218);
    ctx.quadraticCurveTo(38, -224, 69, -177);
    ctx.stroke();
    ctx.strokeStyle = '#f6f1e3';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(0, -218);
    ctx.quadraticCurveTo(38, -224, 69, -177);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(35,34,27,0.6)';
    ctx.lineWidth = 1.7;
    ctx.fillStyle = '#f6f1e3';
    for (var f = 0; f < 3; f++) {
      ctx.beginPath();
      ctx.moveTo(64 + f * 3, -180 + f * 1.4);
      ctx.quadraticCurveTo(76 + f * 3, -181 + f * 1.5, 79 + f * 3, -171 + f * 1.6);
      ctx.quadraticCurveTo(69 + f * 3, -173 + f * 1.4, 65 + f * 3, -173 + f * 1.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // 车篮与卷轴
    ctx.save();
    ctx.strokeStyle = 'rgba(45,38,25,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(84, -112);
    ctx.lineTo(62, -100);
    ctx.moveTo(132, -112);
    ctx.lineTo(140, -88);
    ctx.stroke();
    // 卷轴
    ctx.save();
    ctx.translate(108, -164);
    ctx.rotate(-0.22);
    ctx.fillStyle = '#f3e4c3';
    ctx.strokeStyle = 'rgba(88,59,28,0.72)';
    ctx.lineWidth = 1.8;
    rr(ctx, -29, -8, 58, 16, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b6402c';
    rr(ctx, 4, -8, 7, 16, 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(88,59,28,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-20, -3);
    ctx.lineTo(0, -3);
    ctx.moveTo(-20, 2);
    ctx.lineTo(0, 2);
    ctx.stroke();
    ctx.restore();
    // 藤篮
    ctx.fillStyle = '#c4985a';
    ctx.strokeStyle = 'rgba(72,47,22,0.8)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(82, -150);
    ctx.lineTo(134, -150);
    ctx.lineTo(126, -110);
    ctx.lineTo(90, -110);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(86,56,26,0.42)';
    ctx.lineWidth = 1.4;
    for (var bx = 92; bx <= 126; bx += 8) {
      ctx.beginPath();
      ctx.moveTo(bx, -148);
      ctx.lineTo(bx + (bx - 108) * -0.14, -112);
      ctx.stroke();
    }
    for (var by = -139; by <= -119; by += 10) {
      ctx.beginPath();
      ctx.moveTo(86, by);
      ctx.lineTo(130, by);
      ctx.stroke();
    }
    ctx.fillStyle = '#d8b272';
    rr(ctx, 80, -153, 56, 7, 3.5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 车铃
    ctx.save();
    ctx.fillStyle = '#e5c477';
    ctx.strokeStyle = 'rgba(52,38,18,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(64, -183, 5, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 前灯（夜色场景）
    if (p.lamp) {
      glow(ctx, 84, -116, 74, '#ffd28a', 0.36);
      ctx.save();
      ctx.fillStyle = '#ffe4ac';
      ctx.strokeStyle = 'rgba(70,45,20,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(84, -116, 7, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 车后尘点
    if (p.dust) {
      ctx.save();
      ctx.fillStyle = p.dust;
      for (var di = 0; di < 4; di++) {
        var life = (t * 0.8 + di * 0.27) % 1;
        ctx.globalAlpha = (1 - life) * 0.35;
        ctx.beginPath();
        ctx.arc(-132 - life * 70, -18 - life * 38 - di * 4, 4 + life * 10, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* 第一幕 · 文明曙光                                                   */
  /* ------------------------------------------------------------------ */

  function drawPotterySun(ctx, x, y, r, t) {
    glow(ctx, x, y, r * 3.3, '#f6c682', 0.55);
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.clip();
    var g = ctx.createRadialGradient(x - r * 0.2, y - r * 0.25, r * 0.1, x, y, r);
    g.addColorStop(0, '#f8d39e');
    g.addColorStop(0.6, '#eca66e');
    g.addColorStop(1, '#dd8553');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    // 彩陶旋纹
    ctx.strokeStyle = 'rgba(143,61,35,0.58)';
    ctx.lineCap = 'round';
    for (var arm = 0; arm < 3; arm++) {
      ctx.beginPath();
      for (var i = 0; i <= 46; i++) {
        var theta = (i / 46) * Math.PI * 2.35;
        var rad = r * (0.1 + 0.72 * (i / 46));
        var ang = theta + arm * (TAU / 3) + 0.35;
        var px = x + Math.cos(ang) * rad;
        var py = y + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.lineWidth = 5.2;
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(143,61,35,0.4)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.86, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, r * 0.95, 0, TAU);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = 'rgba(116,54,30,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  function drawReeds(ctx, x, baseY, count, height, seed, t, color, alpha) {
    var rnd = seeded(seed);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineCap = 'round';
    for (var i = 0; i < count; i++) {
      var px = x + (rnd() - 0.5) * 150;
      var h = height * (0.62 + rnd() * 0.5);
      var sway = Math.sin(t * 1.3 + i * 0.9) * 7 + (i % 3 - 1) * 3;
      ctx.globalAlpha = alpha * (0.65 + rnd() * 0.35);
      ctx.lineWidth = 2.6 + rnd() * 1.8;
      ctx.beginPath();
      ctx.moveTo(px, baseY);
      ctx.quadraticCurveTo(px + sway * 0.4, baseY - h * 0.55, px + sway, baseY - h);
      ctx.stroke();
      if (rnd() > 0.35) {
        // 蒲棒
        ctx.save();
        ctx.translate(px + sway, baseY - h);
        ctx.rotate(sway * 0.02);
        ctx.beginPath();
        ctx.ellipse(0, -14, 5, 18, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      } else {
        // 细叶
        for (var l = 0; l < 2; l++) {
          var ly = baseY - h * (0.36 + l * 0.22);
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(px + sway * 0.3, ly);
          ctx.quadraticCurveTo(px + 18, ly - 22, px + 42 + l * 8, ly - 8);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  function sceneDawn(ctx, t) {
    bg(ctx, [[0, '#dcc8a8'], [0.36, '#f1ddbb'], [0.56, '#f3e1bd'], [0.7, '#d4cdaa'], [1, '#9da57c']]);
    drawGlyph(ctx, '玉', 1064, 120, 210, '#5b5439', 0.07);

    // 远山与晨雾
    drawPotterySun(ctx, 878, 252, 92, t);
    cloud(ctx, 292 + Math.sin(t * 0.08) * 14, 226, 1.3, '#f7ebd1', 0.36);
    cloud(ctx, 640 + Math.sin(t * 0.06 + 1) * 12, 180, 0.9, '#f8ecd3', 0.28);
    ridge(ctx, [[-40, 590], [120, 520], [260, 566], [420, 508], [590, 556], [760, 500], [930, 548], [1080, 510], [1260, 540]], 700, '#a9af8f', 0.55);
    ridge(ctx, [[-40, 630], [170, 584], [330, 614], [510, 578], [700, 616], [900, 582], [1060, 604], [1260, 580]], 720, '#8e977a', 0.6);
    mistBand(ctx, 660, 90, '#f4e8cd', 0.55);

    // 河流
    ctx.save();
    var river = ctx.createLinearGradient(0, 650, 0, 760);
    river.addColorStop(0, 'rgba(205,205,168,0.75)');
    river.addColorStop(1, 'rgba(160,178,148,0.55)');
    ctx.fillStyle = river;
    ctx.beginPath();
    ctx.moveTo(0, 676);
    ctx.bezierCurveTo(260, 652, 520, 686, 760, 670);
    ctx.bezierCurveTo(940, 658, 1090, 674, 1200, 664);
    ctx.lineTo(1200, 782);
    ctx.lineTo(0, 782);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(252,242,218,0.52)';
    ctx.lineWidth = 2;
    for (var w = 0; w < 8; w++) {
      var wy = 686 + w * 11;
      var wo = Math.sin(t * 0.6 + w) * 22;
      ctx.beginPath();
      ctx.moveTo(640 + (w * 63) % 210 + wo, wy);
      ctx.lineTo(820 + (w * 53) % 190 + wo, wy);
      ctx.stroke();
    }
    ctx.restore();

    // 良渚古城台地
    ctx.save();
    ctx.fillStyle = '#8f9474';
    ctx.beginPath();
    ctx.moveTo(-20, 676);
    ctx.lineTo(80, 646);
    ctx.lineTo(170, 636);
    ctx.lineTo(250, 600);
    ctx.lineTo(352, 600);
    ctx.lineTo(402, 628);
    ctx.lineTo(470, 644);
    ctx.lineTo(470, 690);
    ctx.lineTo(-20, 704);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(246,235,208,0.3)';
    ctx.lineWidth = 2;
    for (var h = 0; h < 4; h++) {
      ctx.beginPath();
      ctx.moveTo(40, 650 + h * 12);
      ctx.lineTo(430, 640 + h * 11);
      ctx.stroke();
    }
    // 城台小岗
    ctx.fillStyle = '#7f8769';
    ctx.fillRect(270, 578, 42, 24);
    ctx.fillRect(330, 590, 38, 18);
    ctx.fillStyle = '#6d765d';
    for (var p = 0; p < 3; p++) ctx.fillRect(280 + p * 14, 566, 5, 14);
    ctx.restore();

    // 稻田
    ctx.save();
    var field = ctx.createLinearGradient(0, 700, 0, 830);
    field.addColorStop(0, '#9aa377');
    field.addColorStop(1, '#77845e');
    ctx.fillStyle = field;
    ctx.fillRect(0, 704, W, 140);
    ctx.strokeStyle = 'rgba(238,230,196,0.34)';
    ctx.lineWidth = 3;
    for (var i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(-20, 718 + i * 14);
      ctx.quadraticCurveTo(260, 700 + i * 15, 560, 720 + i * 14);
      ctx.quadraticCurveTo(880, 738 + i * 13, 1220, 706 + i * 15);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(66,81,48,0.35)';
    ctx.lineWidth = 1.4;
    for (var j = 0; j < 26; j++) {
      var gx = 30 + j * 46;
      ctx.beginPath();
      ctx.moveTo(gx, 716);
      ctx.lineTo(gx + 6, 818);
      ctx.stroke();
    }
    ctx.restore();

    roadBand(ctx, t, { fill: '#c5ac7f', edge: 'rgba(91,76,45,0.45)', tracks: 'rgba(104,83,50,0.2)' });

    // 两侧芦苇
    drawReeds(ctx, 88, 846, 15, 240, 31, t, '#4f5c3c', 0.84);
    drawReeds(ctx, 1152, 848, 14, 230, 87, t, '#4e5b3b', 0.8);

    drawRider(ctx, t, { bike: '#284b43', rim: '#ecdab5', scarf: '#b83d2c', speed: '#fff4d8', bag: '#b18854', dust: 'rgba(240,227,196,0.7)' }, 606, 814, 1);

    // 前景苇叶与飞絮
    ctx.save();
    ctx.strokeStyle = 'rgba(53,67,39,0.9)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (var k = 0; k < 5; k++) {
      var fx = 150 + k * 16;
      var sway2 = Math.sin(t * 1.1 + k) * 10;
      ctx.beginPath();
      ctx.moveTo(fx, 922);
      ctx.quadraticCurveTo(fx + sway2 * 0.5, 830, fx + sway2 + 22, 738 - k * 14);
      ctx.stroke();
    }
    ctx.restore();
    birds(ctx, 330, 286, 0.9, '#5d5743', 0.5, t);
    var rnd = seeded(11);
    ctx.save();
    for (var d = 0; d < 18; d++) {
      var dx = (rnd() * W + Math.sin(t * 0.3 + d) * 30 + t * 6) % W;
      var dy = 240 + rnd() * 440 + Math.sin(t * 0.7 + d * 2) * 16;
      ctx.globalAlpha = 0.2 + 0.35 * Math.abs(Math.sin(t * 0.9 + d));
      ctx.fillStyle = '#fff4d7';
      ctx.beginPath();
      ctx.arc(dx, dy, 1 + rnd() * 2.1, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* 第二幕 · 青铜礼乐                                                   */
  /* ------------------------------------------------------------------ */

  function sceneShang(ctx, t) {
    bg(ctx, [[0, '#0c2021'], [0.4, '#173130'], [0.68, '#3c3c2e'], [0.86, '#6e4428'], [1, '#241c16']]);
    drawStars(ctx, 46, 7, 360, t);
    drawGlyph(ctx, '鼎', 1052, 128, 205, '#e5bd75', 0.08);

    ridge(ctx, [[-40, 650], [140, 560], [320, 630], [500, 556], [700, 640], [880, 570], [1050, 620], [1260, 560]], 800, '#0b191a', 0.9);
    ridge(ctx, [[-40, 700], [210, 648], [430, 696], [640, 660], [860, 700], [1080, 652], [1260, 680]], 840, '#101f1e', 1);

    // 炉火的光
    glow(ctx, 168, 650, 420, '#f0a34d', 0.24);
    glow(ctx, 168, 688, 130, '#ffb96a', 0.36);

    // 甲骨文字在烟中浮动
    ctx.save();
    var glyphs = [
      ['日', 286, 206, 42],
      ['月', 438, 154, 50],
      ['山', 588, 252, 40],
      ['水', 718, 160, 44],
      ['王', 392, 318, 36],
      ['雨', 790, 300, 32],
      ['田', 176, 328, 34],
      ['人', 520, 346, 28]
    ];
    glyphs.forEach(function (g, i) {
      var bobY = Math.sin(t * 0.6 + i * 1.3) * 8;
      ctx.save();
      ctx.globalAlpha = 0.14 + 0.08 * Math.abs(Math.sin(t * 0.5 + i));
      ctx.fillStyle = '#f0cd91';
      ctx.font = '600 ' + g[3] + 'px "Noto Serif CJK SC", "Songti SC", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(g[0], g[1], g[2] + bobY);
      ctx.restore();
    });
    ctx.restore();

    // 远处的烟
    ctx.save();
    for (var s = 0; s < 7; s++) {
      var sp = (t * 0.05 + s * 0.16) % 1;
      ctx.globalAlpha = (1 - sp) * 0.1;
      ctx.fillStyle = '#cfc3a2';
      ctx.beginPath();
      ctx.ellipse(150 + Math.sin(s * 2 + t * 0.2) * 60 + sp * 90, 600 - sp * 360, 46 + sp * 70, 26 + sp * 44, 0, 0, TAU);
      ctx.fill();
    }
    for (var s2 = 0; s2 < 5; s2++) {
      var sp2 = (t * 0.06 + s2 * 0.2 + 0.4) % 1;
      ctx.globalAlpha = (1 - sp2) * 0.08;
      ctx.fillStyle = '#d8c9a8';
      ctx.beginPath();
      ctx.ellipse(910 + Math.sin(s2 * 1.7 + t * 0.2) * 34 + sp2 * 40, 470 - sp2 * 280, 30 + sp2 * 60, 18 + sp2 * 32, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // 祭台与地面
    ctx.save();
    ctx.fillStyle = '#1b1c17';
    ctx.beginPath();
    ctx.moveTo(0, 760);
    ctx.quadraticCurveTo(300, 736, 610, 748);
    ctx.quadraticCurveTo(900, 760, 1200, 738);
    ctx.lineTo(1200, 920);
    ctx.lineTo(0, 920);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    roadBand(ctx, t, { fill: '#3a2d23', edge: 'rgba(230,174,104,0.32)', tracks: 'rgba(20,16,12,0.4)' });

    // 左侧祭火
    drawForge(ctx, 172, 794, t);

    // 巨型青铜鼎
    drawDing(ctx, 938, 762, 0.94, '#7f5b33', '#c4924e', t);

    // 地面碎石
    ctx.save();
    ctx.fillStyle = 'rgba(16,15,12,0.7)';
    var stones = [[60, 884, 42, 12], [298, 902, 34, 10], [770, 896, 30, 9], [1100, 880, 46, 12], [640, 908, 22, 7]];
    stones.forEach(function (st) {
      ctx.beginPath();
      ctx.ellipse(st[0], st[1], st[2], st[3], 0.1, 0, TAU);
      ctx.fill();
    });
    ctx.restore();

    drawRider(ctx, t, { bike: '#d7a458', rim: '#f3e2bb', scarf: '#c6412e', speed: '#ffdca4', bag: '#7d5936', leg: '#e19542', legFar: '#b47630', dust: 'rgba(244,180,110,0.6)' }, 606, 814, 1);

    // 火星
    ctx.save();
    for (var i = 0; i < 34; i++) {
      var rnd = seeded(120 + i);
      var a = rnd();
      var b = rnd();
      var c = rnd();
      var life = (t * (0.16 + a * 0.24) + a) % 1;
      var ex = 172 + Math.sin(life * 8 + i) * (40 + b * 140) + life * 150;
      var ey = 770 - life * (180 + c * 260);
      ctx.globalAlpha = (1 - life) * (0.4 + b * 0.5);
      ctx.fillStyle = i % 3 === 0 ? '#ffe1a3' : '#f29d4e';
      ctx.beginPath();
      ctx.arc(ex, ey, 1 + c * 2.6, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawForge(ctx, x, baseY, t) {
    ctx.save();
    ctx.translate(x, baseY);
    // 台座
    ctx.fillStyle = '#2a2119';
    ctx.beginPath();
    ctx.moveTo(-74, 0);
    ctx.lineTo(-58, -24);
    ctx.lineTo(58, -24);
    ctx.lineTo(74, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(205,150,82,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // 火焰
    var wob = Math.sin(t * 5.1) * 9;
    var wob2 = Math.sin(t * 6.3 + 1.1) * 7;
    function flame(w, h, fill, offset) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(-w, -24);
      ctx.quadraticCurveTo(-w * 1.25, -24 - h * 0.36, -w * 0.36 + offset + wob * 0.4, -24 - h * 0.58);
      ctx.quadraticCurveTo(-w * 0.2 + wob, -24 - h * 0.86, wob2 * 0.8, -24 - h);
      ctx.quadraticCurveTo(w * 0.44 + wob * 0.6, -24 - h * 0.66, w * 0.5 + offset, -24 - h * 0.46);
      ctx.quadraticCurveTo(w * 1.3, -24 - h * 0.28, w, -24);
      ctx.closePath();
      ctx.fill();
    }
    flame(58, 132, 'rgba(204,83,39,0.9)', -4);
    flame(42, 104, 'rgba(238,148,62,0.92)', 3);
    flame(26, 74, 'rgba(251,208,130,0.92)', 0);
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* 第三幕 · 百家争鸣                                                   */
  /* ------------------------------------------------------------------ */

  function drawBambooGrove(ctx, t) {
    ctx.save();
    var stalks = [
      { x: 30, top: 300, w: 13, lean: -0.03 },
      { x: 76, top: 254, w: 17, lean: 0.015 },
      { x: 124, top: 342, w: 11, lean: -0.02 },
      { x: 168, top: 396, w: 9, lean: 0.04 },
      { x: 8, top: 232, w: 15, lean: 0.02 }
    ];
    var rnd = seeded(53);
    stalks.forEach(function (st, si) {
      var sway = Math.sin(t * 0.9 + si * 1.4) * 6;
      ctx.strokeStyle = si % 2 ? '#5f7455' : '#4c6348';
      ctx.lineWidth = st.w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(st.x - 12, 830);
      ctx.quadraticCurveTo(st.x + st.lean * 200 + sway * 0.4, 600, st.x + sway, st.top);
      ctx.stroke();
      // 竹节
      ctx.strokeStyle = 'rgba(225,222,188,0.28)';
      ctx.lineWidth = 2.5;
      for (var y = 790; y > st.top + 30; y -= 68) {
        var tpos = (830 - y) / (830 - st.top);
        var nx = st.x - 12 + (st.x + sway - (st.x - 12)) * tpos;
        ctx.beginPath();
        ctx.moveTo(nx - st.w * 0.62, y);
        ctx.lineTo(nx + st.w * 0.62, y - 2);
        ctx.stroke();
      }
      // 竹叶
      for (var l = 0; l < 6; l++) {
        var ly = st.top + 60 + l * 54 + rnd() * 30;
        var tpos2 = (830 - ly) / (830 - st.top);
        var lx = st.x - 12 + (st.x + sway - (st.x - 12)) * tpos2;
        var dir = (l + si) % 2 ? 1 : -1;
        var len = 46 + rnd() * 36;
        ctx.fillStyle = l % 3 === 0 ? 'rgba(76,99,72,0.72)' : 'rgba(96,122,84,0.66)';
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(dir * (0.4 + rnd() * 0.5) + Math.sin(t * 1.1 + l) * 0.06);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(dir * len * 0.5, -9, dir * len, 2);
        ctx.quadraticCurveTo(dir * len * 0.5, 8, 0, 0);
        ctx.fill();
        ctx.restore();
      }
    });
    ctx.restore();
  }

  function drawBambooScroll(ctx, t) {
    ctx.save();
    ctx.translate(932, 142);
    ctx.rotate(-0.055);
    // 投影
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#2b2a1c';
    rr(ctx, -118, 12, 252, 292, 6);
    ctx.fill();
    ctx.restore();
    var chars = ['仁', '义', '礼', '智', '信', '道', '法', '墨'];
    for (var i = 0; i < 8; i++) {
      var sx = -124 + i * 31.5;
      var sy = Math.sin(t * 0.9 + i * 0.72) * 2.6;
      var g = ctx.createLinearGradient(sx, 0, sx + 27, 0);
      g.addColorStop(0, '#c7a165');
      g.addColorStop(0.55, '#d6b47a');
      g.addColorStop(1, '#b98f55');
      ctx.fillStyle = g;
      ctx.strokeStyle = 'rgba(92,65,30,0.72)';
      ctx.lineWidth = 1.6;
      rr(ctx, sx, sy, 27, 278, 4);
      ctx.fill();
      ctx.stroke();
      // 简上纹理
      ctx.strokeStyle = 'rgba(104,75,36,0.26)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx + 8, 16 + sy);
      ctx.lineTo(sx + 8, 262 + sy);
      ctx.moveTo(sx + 19, 16 + sy);
      ctx.lineTo(sx + 19, 262 + sy);
      ctx.stroke();
      ctx.save();
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = '#302719';
      ctx.font = '600 25px "Noto Serif CJK SC", "Songti SC", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(chars[i], sx + 13.5, 116 + sy);
      ctx.restore();
    }
    // 编绳
    ctx.strokeStyle = 'rgba(92,58,27,0.82)';
    ctx.lineWidth = 3.4;
    [34, 238].forEach(function (cy) {
      ctx.beginPath();
      ctx.moveTo(-130, cy);
      for (var x = -130; x <= 128; x += 10) {
        ctx.lineTo(x, cy + Math.sin((x + cy) * 0.05) * 2.4);
      }
      ctx.stroke();
    });
    // 朱印
    ctx.save();
    ctx.translate(105, 258);
    ctx.rotate(0.04);
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = '#aa3b2a';
    rr(ctx, -13, -13, 26, 26, 3);
    ctx.fill();
    ctx.fillStyle = '#f5e6cc';
    ctx.font = '600 17px "Noto Serif CJK SC", "Songti SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('书', 0, 1);
    ctx.restore();
    ctx.restore();
  }

  function drawFallingLeaves(ctx, t) {
    ctx.save();
    for (var i = 0; i < 14; i++) {
      var rnd = seeded(700 + i);
      var x0 = rnd() * W;
      var speed = 14 + rnd() * 20;
      var y = (rnd() * 700 + t * speed) % 740 + 60;
      var x = (x0 + Math.sin(t * 0.6 + i) * 34 - y * 0.12 + W) % W;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(t * 0.8 + i) * 1.1 + i);
      ctx.globalAlpha = 0.22 + rnd() * 0.3;
      ctx.fillStyle = i % 3 === 0 ? '#7e8b55' : '#a09a5e';
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 3.2, 0.5, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function sceneZhou(ctx, t) {
    bg(ctx, [[0, '#d6d5bf'], [0.4, '#ece4cc'], [0.64, '#e7dcc1'], [0.82, '#c9c6a7'], [1, '#98a17d']]);
    glow(ctx, 834, 198, 210, '#fff5da', 0.42);
    ctx.save();
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = '#fbf1d5';
    ctx.beginPath();
    ctx.arc(834, 198, 60, 0, TAU);
    ctx.fill();
    ctx.restore();

    cloud(ctx, 610 + Math.sin(t * 0.07) * 14, 150, 1.1, '#fbf5e4', 0.34);
    cloud(ctx, 990 + Math.sin(t * 0.05 + 2) * 10, 262, 0.75, '#fbf5e4', 0.28);

    ridge(ctx, [[-40, 566], [130, 480], [290, 552], [450, 456], [640, 540], [790, 486], [960, 544], [1100, 484], [1260, 530]], 760, '#aeb49c', 0.62);
    ridge(ctx, [[-40, 632], [190, 550], [380, 622], [560, 558], [760, 626], [960, 570], [1120, 612], [1260, 580]], 800, '#8c987f', 0.68);
    mistBand(ctx, 640, 110, '#f6eedb', 0.58);

    // 竹林与竹简
    drawBambooGrove(ctx, t);
    drawBambooScroll(ctx, t);

    // 草坡
    ctx.save();
    var g = ctx.createLinearGradient(0, 700, 0, 920);
    g.addColorStop(0, '#8f9a73');
    g.addColorStop(1, '#6c7c5a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 736);
    ctx.quadraticCurveTo(280, 706, 520, 736);
    ctx.quadraticCurveTo(820, 770, 1200, 724);
    ctx.lineTo(1200, 920);
    ctx.lineTo(0, 920);
    ctx.closePath();
    ctx.fill();
    // 田垄
    ctx.strokeStyle = 'rgba(236,229,197,0.28)';
    ctx.lineWidth = 3;
    for (var i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(-20, 756 + i * 18);
      ctx.quadraticCurveTo(300, 722 + i * 18, 600, 754 + i * 18);
      ctx.quadraticCurveTo(900, 784 + i * 17, 1220, 744 + i * 18);
      ctx.stroke();
    }
    ctx.restore();

    roadBand(ctx, t, { fill: '#c8b486', edge: 'rgba(65,75,46,0.45)', tracks: 'rgba(98,86,52,0.2)' });

    // 草与野花
    for (var k = 0; k < 8; k++) {
      grassTuft(ctx, 32 + k * 24, 826 + (k % 2) * 20, 0.9, '#4d6040', 0.75, t * 1.2 + k);
      grassTuft(ctx, 1084 + k * 14, 822 + (k % 2) * 17, 0.85, '#4d6040', 0.72, t * 1.2 + k + 3);
    }

    drawRider(ctx, t, { bike: '#3d5645', rim: '#ede1c0', scarf: '#b43b2c', speed: '#f7f0dc', bag: '#a68458', dust: 'rgba(233,224,190,0.65)' }, 606, 814, 1);

    drawFallingLeaves(ctx, t);
    birds(ctx, 512, 250, 0.72, '#5c5f49', 0.5, t);
  }

  /* ------------------------------------------------------------------ */
  /* 第四幕 · 六合同风                                                   */
  /* ------------------------------------------------------------------ */

  function drawTower(ctx, x, y, s, t, phase) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = '#a5937b';
    ctx.strokeStyle = 'rgba(61,43,28,0.62)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.rect(-24, -60, 48, 64);
    ctx.fill();
    ctx.stroke();
    // 垛口
    ctx.fillStyle = '#b3a086';
    for (var i = -24; i < 24; i += 12) {
      ctx.fillRect(i, -69, 7, 10);
    }
    // 窗洞
    ctx.fillStyle = 'rgba(48,34,24,0.72)';
    rr(ctx, -8, -34, 16, 26, 7);
    ctx.fill();
    // 旗杆与旗
    ctx.strokeStyle = '#5d4631';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(12, -69);
    ctx.lineTo(12, -108);
    ctx.stroke();
    var wave = Math.sin(t * 4 + phase) * 5;
    ctx.fillStyle = '#b3402c';
    ctx.beginPath();
    ctx.moveTo(12, -107);
    ctx.quadraticCurveTo(31, -104 + wave, 46, -99 + wave * 0.5);
    ctx.quadraticCurveTo(28, -94 - wave * 0.4, 12, -91);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function paintGreatWall(ctx, t) {
    function wallY(x) {
      return 548 - Math.sin(x * 0.006 + 0.5) * 34 - Math.sin(x * 0.014 + 1.1) * 13;
    }
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // 墙体
    ctx.strokeStyle = '#9e8c76';
    ctx.lineWidth = 16;
    ctx.beginPath();
    for (var x = -30; x <= 1230; x += 6) {
      var y = wallY(x);
      if (x === -30) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // 墙顶受光
    ctx.strokeStyle = 'rgba(247,219,171,0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (var x2 = -30; x2 <= 1230; x2 += 6) {
      var y2 = wallY(x2) - 6.5;
      if (x2 === -30) ctx.moveTo(x2, y2);
      else ctx.lineTo(x2, y2);
    }
    ctx.stroke();
    // 垛口
    ctx.fillStyle = '#b6a38a';
    for (var x3 = 4; x3 <= 1200; x3 += 18) {
      ctx.fillRect(x3 - 4, wallY(x3) - 14, 8, 9);
    }
    drawTower(ctx, 265, wallY(265), 1, t, 0);
    drawTower(ctx, 950, wallY(950), 0.86, t, 1.2);
    ctx.restore();
  }

  function drawCamel(ctx, x, y, s, phase, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    var step = Math.sin(phase) * 3.2;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // 腿
    ctx.lineWidth = 5;
    var legs = [[-14, -22, -16 + step, 0], [-4, -22, -2 - step, 0], [10, -22, 12 + step, 0], [19, -22, 22 - step, 0]];
    legs.forEach(function (l) {
      ctx.beginPath();
      ctx.moveTo(l[0], l[1]);
      ctx.quadraticCurveTo(l[0] - 2, -10, l[2], l[3]);
      ctx.stroke();
    });
    // 身体
    ctx.beginPath();
    ctx.ellipse(0, -30, 25, 13, 0, 0, TAU);
    ctx.fill();
    // 驼峰
    ctx.beginPath();
    ctx.moveTo(-15, -36);
    ctx.quadraticCurveTo(-8, -54, 0, -36);
    ctx.quadraticCurveTo(8, -52, 16, -36);
    ctx.closePath();
    ctx.fill();
    // 颈部与喙
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(18, -34);
    ctx.quadraticCurveTo(34, -38, 34, -60);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(36, -64, 9, 5.5, 0.2, 0, TAU);
    ctx.fill();
    // 耳朵
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(31, -68);
    ctx.lineTo(29, -75);
    ctx.stroke();
    // 尾巴
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-23, -31);
    ctx.quadraticCurveTo(-33, -28, -31, -17);
    ctx.stroke();
    ctx.restore();
  }

  function sceneHan(ctx, t) {
    bg(ctx, [[0, '#c28653'], [0.34, '#e3ad75'], [0.56, '#f2cf98'], [0.7, '#edcb95'], [0.84, '#d3a16c'], [1, '#9a6540']]);
    glow(ctx, 870, 262, 250, '#ffe9b5', 0.6);
    ctx.save();
    ctx.fillStyle = '#fbe5b0';
    ctx.beginPath();
    ctx.arc(870, 262, 76, 0, TAU);
    ctx.fill();
    ctx.restore();
    drawGlyph(ctx, '汉', 1052, 118, 200, '#fff1cf', 0.09);
    cloud(ctx, 356, 210, 1.2, '#f9dfb8', 0.34);
    cloud(ctx, 1110, 150, 0.7, '#f9e2bd', 0.28);

    ridge(ctx, [[-40, 550], [140, 470], [320, 534], [520, 454], [710, 526], [900, 462], [1080, 520], [1260, 470]], 760, '#a56d47', 0.6);
    ridge(ctx, [[-40, 610], [190, 536], [380, 590], [560, 524], [760, 586], [960, 530], [1130, 580], [1260, 548]], 800, '#8c5c3c', 0.72);
    mistBand(ctx, 622, 82, '#f6d9a6', 0.42);

    paintGreatWall(ctx, t);

    // 沙丘
    ctx.save();
    ctx.fillStyle = '#c48c57';
    ctx.beginPath();
    ctx.moveTo(0, 686);
    ctx.quadraticCurveTo(240, 642, 480, 694);
    ctx.quadraticCurveTo(760, 748, 1010, 678);
    ctx.quadraticCurveTo(1130, 650, 1200, 676);
    ctx.lineTo(1200, 830);
    ctx.lineTo(0, 830);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(241,192,124,0.45)';
    ctx.beginPath();
    ctx.moveTo(0, 686);
    ctx.quadraticCurveTo(240, 642, 480, 694);
    ctx.quadraticCurveTo(760, 748, 1010, 678);
    ctx.quadraticCurveTo(1130, 650, 1200, 676);
    ctx.lineTo(1200, 700);
    ctx.quadraticCurveTo(1000, 714, 760, 768);
    ctx.quadraticCurveTo(430, 730, 0, 724);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 驼队
    var cA = Math.sin(t * 2.1) * 2;
    drawCamel(ctx, 892, 736, 0.88, t * 2 + cA, 'rgba(85,55,35,0.78)');
    drawCamel(ctx, 968, 726, 0.72, t * 2 + 1.2 + cA, 'rgba(85,55,35,0.66)');
    drawCamel(ctx, 1028, 738, 0.62, t * 2 + 2.4 + cA, 'rgba(85,55,35,0.56)');

    // 前景沙地
    ctx.save();
    var g = ctx.createLinearGradient(0, 760, 0, 920);
    g.addColorStop(0, '#b47e4e');
    g.addColorStop(1, '#8e5d38');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 782);
    ctx.quadraticCurveTo(300, 752, 590, 778);
    ctx.quadraticCurveTo(900, 806, 1200, 762);
    ctx.lineTo(1200, 920);
    ctx.lineTo(0, 920);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    roadBand(ctx, t, { fill: '#c69460', edge: 'rgba(255,232,188,0.4)', tracks: 'rgba(118,80,48,0.25)' });

    // 风沙线
    ctx.save();
    ctx.strokeStyle = 'rgba(255,231,191,0.22)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (var i = 0; i < 5; i++) {
      var wx = ((t * 40 + i * 230) % (W + 240)) - 120;
      var wy = 650 + i * 24 + Math.sin(t * 1.2 + i) * 8;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 60, wy - 8, wx + 130, wy);
      ctx.stroke();
    }
    ctx.restore();

    drawRider(ctx, t, { bike: '#3c4031', rim: '#f1dcae', scarf: '#b5372b', speed: '#ffe9c1', bag: '#8e633e', dust: 'rgba(245,207,153,0.65)' }, 606, 814, 1);

    birds(ctx, 1040, 320, 0.7, '#6d452d', 0.5, t);
  }

  /* ------------------------------------------------------------------ */
  /* 第五幕 · 长安月明                                                   */
  /* ------------------------------------------------------------------ */

  function drawTangPagoda(ctx, x, baseY, s) {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(s, s);
    // 台基
    ctx.fillStyle = '#0e1728';
    ctx.fillRect(-70, -26, 140, 26);
    ctx.fillStyle = 'rgba(213,164,102,0.2)';
    ctx.fillRect(-64, -26, 128, 3);
    var y = -26;
    for (var i = 0; i < 7; i++) {
      var w = 104 - i * 9;
      var h = 38 - i * 1.6;
      y -= h;
      ctx.fillStyle = i % 2 ? '#111c30' : '#0e182a';
      ctx.fillRect(-w / 2, y, w, h);
      ctx.strokeStyle = 'rgba(50,70,104,0.62)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-w / 2, y, w, h);
      // 檐口
      ctx.fillStyle = '#0a1322';
      ctx.beginPath();
      ctx.moveTo(-w / 2 - 12, y + h);
      ctx.quadraticCurveTo(-w / 2 - 4, y + h - 3, -w / 2, y + h - 8);
      ctx.lineTo(w / 2, y + h - 8);
      ctx.quadraticCurveTo(w / 2 + 4, y + h - 3, w / 2 + 12, y + h);
      ctx.closePath();
      ctx.fill();
      // 亮窗
      ctx.fillStyle = 'rgba(238,174,92,0.82)';
      var rows = 2;
      for (var r = 0; r < rows; r++) {
        var wy = y + 8 + r * 13;
        var doors = i < 3 ? 1 : 2;
        for (var d = 0; d < doors; d++) {
          var wx = doors === 1 ? -4 : (d === 0 ? -w / 2 + 10 : w / 2 - 16);
          rr(ctx, wx, wy, 7, 9, 2);
          ctx.fill();
        }
      }
      y -= 4;
    }
    // 塔刹
    ctx.strokeStyle = '#0c1628';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(0, y - 42);
    ctx.stroke();
    ctx.fillStyle = 'rgba(238,190,112,0.7)';
    ctx.beginPath();
    ctx.arc(0, y - 44, 4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawTangHall(ctx, x, baseY, s, t) {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(s, s);
    // 大殿墙体
    ctx.fillStyle = '#3b2028';
    ctx.fillRect(-150, -90, 300, 90);
    ctx.fillStyle = '#26151d';
    ctx.fillRect(-150, -90, 300, 8);
    // 亮窗
    for (var i = 0; i < 5; i++) {
      ctx.fillStyle = i === 2 ? 'rgba(247,190,104,0.82)' : 'rgba(225,146,74,0.6)';
      rr(ctx, -118 + i * 48, -68, 28, 34, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(35,20,24,0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // 大屋顶
    var roof = ctx.createLinearGradient(0, -170, 0, -80);
    roof.addColorStop(0, '#1b2438');
    roof.addColorStop(1, '#0b1220');
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(-196, -86);
    ctx.quadraticCurveTo(-170, -108, -126, -118);
    ctx.quadraticCurveTo(-98, -150, -62, -176);
    ctx.lineTo(62, -176);
    ctx.quadraticCurveTo(98, -150, 126, -118);
    ctx.quadraticCurveTo(170, -108, 196, -86);
    ctx.quadraticCurveTo(150, -100, 110, -94);
    ctx.lineTo(-110, -94);
    ctx.quadraticCurveTo(-150, -100, -196, -86);
    ctx.closePath();
    ctx.fill();
    // 飞檐
    ctx.strokeStyle = 'rgba(199,146,82,0.42)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-198, -86);
    ctx.quadraticCurveTo(-170, -108, -126, -118);
    ctx.quadraticCurveTo(-98, -150, -62, -176);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(198, -86);
    ctx.quadraticCurveTo(170, -108, 126, -118);
    ctx.quadraticCurveTo(98, -150, 62, -176);
    ctx.stroke();
    // 灯笼
    for (var l = 0; l < 3; l++) {
      var lx = -116 + l * 116;
      var sway = Math.sin(t * 1.4 + l) * 3;
      ctx.strokeStyle = 'rgba(205,160,100,0.4)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(lx, -90);
      ctx.lineTo(lx + sway, -66);
      ctx.stroke();
      glow(ctx, lx + sway, -56, 30, '#f6a34e', 0.38);
      ctx.fillStyle = '#d96e38';
      rr(ctx, lx + sway - 6, -64, 12, 15, 5);
      ctx.fill();
    }
    ctx.restore();
  }

  function sceneTang(ctx, t) {
    bg(ctx, [[0, '#080f23'], [0.34, '#14213e'], [0.58, '#2e2a45'], [0.76, '#5b3a45'], [1, '#171521']]);
    drawStars(ctx, 58, 9, 420, t);
    // 月亮
    glow(ctx, 872, 190, 240, '#f5dfa8', 0.38);
    ctx.save();
    var mg = ctx.createRadialGradient(850, 170, 10, 872, 190, 68);
    mg.addColorStop(0, '#fff5d8');
    mg.addColorStop(1, '#e9cf97');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(872, 190, 67, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(155,130,88,0.16)';
    ctx.beginPath();
    ctx.arc(852, 174, 18, 0, TAU);
    ctx.arc(892, 211, 12, 0, TAU);
    ctx.arc(884, 170, 8, 0, TAU);
    ctx.fill();
    ctx.restore();

    drawGlyph(ctx, '唐', 330, 180, 180, '#f4dfb0', 0.055);

    // 远处楼阁与城墙
    ctx.save();
    ctx.fillStyle = '#0d1527';
    ctx.beginPath();
    ctx.moveTo(0, 672);
    ctx.lineTo(0, 640);
    ctx.lineTo(140, 632);
    ctx.lineTo(300, 644);
    ctx.lineTo(460, 630);
    ctx.lineTo(620, 642);
    ctx.lineTo(800, 628);
    ctx.lineTo(980, 640);
    ctx.lineTo(1200, 626);
    ctx.lineTo(1200, 760);
    ctx.lineTo(0, 760);
    ctx.closePath();
    ctx.fill();
    for (var i = 0; i < 26; i++) {
      ctx.fillRect(10 + i * 46, 636 + ((i * 13) % 7), 16, 12);
    }
    ctx.restore();

    drawTangPagoda(ctx, 186, 744, 1.0);
    drawTangHall(ctx, 1010, 758, 0.96, t);

    // 孔明灯
    ctx.save();
    for (var k = 0; k < 8; k++) {
      var rnd = seeded(88 + k);
      var a = rnd();
      var b = rnd();
      var life = (t * (0.018 + a * 0.012) + a) % 1;
      var lx = 480 + b * 560 + Math.sin(life * 7 + k) * 26;
      var ly = 560 - life * 430;
      ctx.globalAlpha = (1 - life) * 0.85;
      glow(ctx, lx, ly, 28, '#f5ae5c', 0.42);
      ctx.fillStyle = '#f0b467';
      rr(ctx, lx - 5, ly - 8, 10, 15, 4);
      ctx.fill();
    }
    ctx.restore();

    // 地面
    ctx.save();
    var gg = ctx.createLinearGradient(0, 740, 0, 920);
    gg.addColorStop(0, '#1e1a24');
    gg.addColorStop(1, '#112028');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.moveTo(0, 760);
    ctx.quadraticCurveTo(300, 732, 610, 752);
    ctx.quadraticCurveTo(900, 772, 1200, 740);
    ctx.lineTo(1200, 920);
    ctx.lineTo(0, 920);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    roadBand(ctx, t, { fill: '#22212d', edge: 'rgba(238,186,112,0.32)', dashes: 'rgba(238,196,132,0.3)', dashWidth: 5 });

    // 路面灯影
    ctx.save();
    [[300, 862, 120, 14], [850, 880, 160, 16], [1050, 858, 90, 11]].forEach(function (e) {
      ctx.fillStyle = 'rgba(236,164,90,0.12)';
      ctx.beginPath();
      ctx.ellipse(e[0], e[1], e[2], e[3], 0, 0, TAU);
      ctx.fill();
    });
    ctx.restore();

    // 竖排题句
    ctx.save();
    ctx.globalAlpha = 0.82;
    ctx.fillStyle = '#f1daa9';
    ctx.font = '500 31px "Noto Serif CJK SC", "Songti SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var verse = ['长', '安', '一', '片', '月'];
    verse.forEach(function (ch, i) {
      ctx.fillText(ch, 1046, 136 + i * 42);
    });
    ctx.globalAlpha = 0.5;
    ctx.font = '400 12px "Noto Sans CJK SC", "PingFang SC", sans-serif';
    var note = ['李', '白', '·', '子', '夜', '吴', '歌'];
    note.forEach(function (ch, i) {
      ctx.fillText(ch, 1086, 144 + i * 19);
    });
    ctx.restore();

    drawRider(ctx, t, { bike: '#d7a75a', rim: '#f7e4b6', scarf: '#c63c2b', speed: '#ffe4b0', bag: '#8a5c3d', dust: 'rgba(242,203,150,0.5)', lamp: true }, 596, 814, 1);

    birds(ctx, 460, 262, 0.72, '#0a1222', 0.6, t);
  }

  /* ------------------------------------------------------------------ */
  /* 第六幕 · 宋元华章                                                   */
  /* ------------------------------------------------------------------ */

  function drawSongHouse(ctx, x, baseY, s, t) {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(s, s);
    // 白墙
    ctx.fillStyle = '#e5ddc7';
    ctx.strokeStyle = 'rgba(42,53,45,0.6)';
    ctx.lineWidth = 2;
    ctx.fillRect(-86, -92, 172, 92);
    ctx.strokeRect(-86, -92, 172, 92);
    // 木梁
    ctx.fillStyle = '#3b514b';
    ctx.fillRect(-86, -92, 172, 8);
    [-86, -28, 28, 80].forEach(function (x2) {
      ctx.fillRect(x2, -90, 6, 90);
    });
    // 窗
    ctx.fillStyle = 'rgba(240,186,104,0.78)';
    rr(ctx, -72, -64, 34, 28, 2);
    ctx.fill();
    rr(ctx, 36, -64, 34, 28, 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(55,45,30,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-55, -64);
    ctx.lineTo(-55, -36);
    ctx.moveTo(53, -64);
    ctx.lineTo(53, -36);
    ctx.stroke();
    // 屋顶
    ctx.fillStyle = '#3c5550';
    ctx.beginPath();
    ctx.moveTo(-122, -94);
    ctx.quadraticCurveTo(-106, -100, -92, -104);
    ctx.lineTo(-58, -140);
    ctx.lineTo(58, -140);
    ctx.lineTo(92, -104);
    ctx.quadraticCurveTo(106, -100, 122, -94);
    ctx.quadraticCurveTo(100, -94, 82, -88);
    ctx.lineTo(-82, -88);
    ctx.quadraticCurveTo(-100, -94, -122, -94);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,224,204,0.26)';
    ctx.lineWidth = 2;
    for (var i = -5; i <= 5; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 14, -138);
      ctx.lineTo(i * 20, -90);
      ctx.stroke();
    }
    // 檐角
    ctx.strokeStyle = '#3c5550';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-120, -94);
    ctx.quadraticCurveTo(-132, -98, -136, -106);
    ctx.moveTo(120, -94);
    ctx.quadraticCurveTo(132, -98, 136, -106);
    ctx.stroke();
    // 灯笼
    ctx.strokeStyle = 'rgba(60,45,30,0.6)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -88);
    ctx.lineTo(0, -76);
    ctx.stroke();
    glow(ctx, 0, -70, 28, '#f4a44e', 0.34);
    ctx.fillStyle = '#cf6e3a';
    rr(ctx, -6, -78, 12, 15, 5);
    ctx.fill();
    ctx.restore();
  }

  function drawCompass(ctx, x, y, r, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 0.06);
    ctx.globalAlpha = 0.72;
    ctx.strokeStyle = '#e6d3a9';
    ctx.fillStyle = '#e6d3a9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r - 12, 0, TAU);
    ctx.stroke();
    for (var i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate(i * Math.PI / 4);
      var long = i % 2 === 0;
      ctx.beginPath();
      ctx.moveTo(0, -(r - 14));
      ctx.lineTo(long ? 7 : 4, -8);
      ctx.lineTo(0, 0);
      ctx.lineTo(long ? -7 : -4, -8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.rotate(-t * 0.06);
    ctx.globalAlpha = 0.9;
    ctx.font = '600 24px "Noto Serif CJK SC", "Songti SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('海', 0, 2);
    ctx.restore();
  }

  function drawTypeTiles(ctx, t) {
    var chars = ['活', '字', '印', '书', '航', '海'];
    var rnd = seeded(672);
    ctx.save();
    for (var i = 0; i < 6; i++) {
      var col = i % 3;
      var row = Math.floor(i / 3);
      var x = 106 + col * 72 + (rnd() - 0.5) * 10;
      var y = 140 + row * 78 + (rnd() - 0.5) * 10 + Math.sin(t * 0.95 + i * 0.9) * 5;
      var rot = (rnd() - 0.5) * 0.22 + Math.sin(t * 0.6 + i) * 0.03;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = 'rgba(20,30,26,0.28)';
      rr(ctx, -21, -19, 54, 54, 8);
      ctx.fill();
      ctx.fillStyle = '#2e4a44';
      ctx.strokeStyle = 'rgba(225,211,177,0.55)';
      ctx.lineWidth = 2;
      rr(ctx, -26, -26, 54, 54, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#efdfbd';
      ctx.font = '600 27px "Noto Serif CJK SC", "Songti SC", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(chars[i], 1, 2);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawJunkBoat(ctx, x, y, s, t, color) {
    ctx.save();
    ctx.translate(x, y + Math.sin(t * 1.6) * 3);
    ctx.scale(s, s);
    ctx.rotate(Math.sin(t * 1.2) * 0.012);
    // 船身
    ctx.fillStyle = '#4b3626';
    ctx.strokeStyle = '#2e2017';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-88, -4);
    ctx.quadraticCurveTo(-66, 24, 26, 26);
    ctx.quadraticCurveTo(80, 26, 102, -10);
    ctx.lineTo(72, -2);
    ctx.quadraticCurveTo(30, 12, -42, 10);
    ctx.lineTo(-88, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 桅杆
    ctx.strokeStyle = '#3e2e20';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(6, 6);
    ctx.lineTo(6, -114);
    ctx.stroke();
    // 帆
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(62,45,28,0.6)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(10, -108);
    ctx.quadraticCurveTo(64, -92, 58, -44);
    ctx.lineTo(10, -38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    for (var i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(10, -92 + i * 15);
      ctx.lineTo(56 - i * 2, -90 + i * 14);
      ctx.stroke();
    }
    // 小旗
    var w = Math.sin(t * 4) * 4;
    ctx.fillStyle = '#b6432f';
    ctx.beginPath();
    ctx.moveTo(6, -114);
    ctx.quadraticCurveTo(22, -110 + w, 32, -106);
    ctx.quadraticCurveTo(18, -102, 6, -100);
    ctx.closePath();
    ctx.fill();
    // 水波
    ctx.strokeStyle = 'rgba(233,240,222,0.7)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (var wv = 0; wv < 3; wv++) {
      ctx.beginPath();
      ctx.moveTo(-108, 26 + wv * 8);
      ctx.quadraticCurveTo(-84 + Math.sin(t * 2 + wv) * 8, 20 + wv * 8, -62, 27 + wv * 8);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(64, 28 + wv * 7);
      ctx.quadraticCurveTo(88, 22 + wv * 7, 110, 28 + wv * 7);
      ctx.stroke();
    }
    ctx.restore();
  }

  function sceneSong(ctx, t) {
    bg(ctx, [[0, '#9fb9ad'], [0.3, '#c9d6c5'], [0.56, '#e6e1c8'], [0.76, '#d7d8bd'], [1, '#9dae91']]);
    glow(ctx, 800, 176, 230, '#fff7de', 0.36);
    ctx.save();
    ctx.globalAlpha = 0.64;
    ctx.fillStyle = '#f8f0da';
    ctx.beginPath();
    ctx.arc(800, 176, 52, 0, TAU);
    ctx.fill();
    ctx.restore();
    cloud(ctx, 620 + Math.sin(t * 0.07) * 16, 190, 1.2, '#f7f3e4', 0.34);
    cloud(ctx, 300 + Math.sin(t * 0.05 + 1) * 12, 260, 0.9, '#f7f3e4', 0.24);

    ridge(ctx, [[-40, 536], [140, 444], [330, 524], [510, 420], [700, 512], [880, 438], [1060, 514], [1260, 450]], 720, '#9eb7a8', 0.62);
    ridge(ctx, [[-40, 604], [190, 508], [380, 586], [580, 512], [790, 598], [980, 534], [1140, 588], [1260, 552]], 760, '#6f9487', 0.7);
    ridge(ctx, [[-40, 662], [230, 592], [460, 654], [700, 594], [920, 654], [1110, 610], [1260, 634]], 800, '#426b60', 0.82);
    mistBand(ctx, 592, 110, '#eef0dd', 0.58);

    // 河流
    ctx.save();
    var water = ctx.createLinearGradient(0, 620, 0, 820);
    water.addColorStop(0, '#7fa9a0');
    water.addColorStop(0.5, '#93b7aa');
    water.addColorStop(1, '#c4ceb2');
    ctx.fillStyle = water;
    ctx.fillRect(0, 618, W, 210);
    ctx.restore();
    // 水纹
    ctx.save();
    for (var i = 0; i < 12; i++) {
      var wx = ((i * 137) % 1180) + 10;
      var wy = 634 + ((i * 53) % 150);
      var wob = Math.sin(t * 1.2 + i) * 16;
      ctx.strokeStyle = 'rgba(240,244,225,' + (0.18 + (i % 3) * 0.08) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx + wob, wy);
      ctx.quadraticCurveTo(wx + 34 + wob, wy - 4, wx + 70 + wob, wy);
      ctx.stroke();
    }
    ctx.restore();

    drawQingmingBridge(ctx, t);
    drawJunkBoat(ctx, 886, 708, 0.9, t, '#d2b17a');

    // 河岸与田地
    ctx.save();
    var bank = ctx.createLinearGradient(0, 744, 0, 920);
    bank.addColorStop(0, '#92a681');
    bank.addColorStop(1, '#5f785d');
    ctx.fillStyle = bank;
    ctx.beginPath();
    ctx.moveTo(0, 752);
    ctx.quadraticCurveTo(280, 736, 560, 756);
    ctx.quadraticCurveTo(860, 780, 1200, 746);
    ctx.lineTo(1200, 920);
    ctx.lineTo(0, 920);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    drawSongHouse(ctx, 206, 742, 0.98, t);
    drawSongHouse(ctx, 58, 760, 0.72, t);

    roadBand(ctx, t, { fill: '#baaa83', edge: 'rgba(36,58,50,0.45)', tracks: 'rgba(92,77,48,0.22)' });

    // 前景浮萍
    ctx.save();
    for (var p = 0; p < 6; p++) {
      ctx.fillStyle = 'rgba(74,112,82,0.72)';
      ctx.beginPath();
      ctx.ellipse(380 + p * 42, 806 + (p % 2) * 9, 17, 6, 0.1, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    drawTypeTiles(ctx, t);
    drawCompass(ctx, 1042, 164, 54, t);

    drawRider(ctx, t, { bike: '#2f5650', rim: '#ebe0c2', scarf: '#b63e2c', speed: '#f7f2df', bag: '#a77f55', dust: 'rgba(218,229,204,0.65)' }, 608, 814, 1);

    birds(ctx, 690, 328, 0.66, '#35524b', 0.5, t);
  }

  function bridgeY(x) {
    var t = clamp((x - 668) / 512, 0, 1);
    return (1 - t) * (1 - t) * 624 + 2 * (1 - t) * t * 462 + t * t * 612;
  }

  function drawQingmingBridge(ctx, t) {
    ctx.save();
    // 桥身
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#6b4d35';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(668, 624);
    ctx.quadraticCurveTo(924, 462, 1180, 612);
    ctx.stroke();
    ctx.strokeStyle = '#8d6a49';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(668, 616);
    ctx.quadraticCurveTo(924, 454, 1180, 604);
    ctx.stroke();
    // 桥底阴影
    ctx.strokeStyle = 'rgba(38,34,28,0.35)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(692, 632);
    ctx.quadraticCurveTo(924, 478, 1158, 620);
    ctx.stroke();
    // 栏杆
    ctx.strokeStyle = '#4d3727';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(668, 592);
    ctx.quadraticCurveTo(924, 430, 1180, 580);
    ctx.stroke();
    ctx.lineWidth = 2.4;
    for (var x = 688; x <= 1160; x += 26) {
      var y = bridgeY(x) - 18;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 22);
      ctx.stroke();
    }
    // 桥头提示柱
    [672, 1176].forEach(function (px) {
      var py = bridgeY(px) - 14;
      ctx.strokeStyle = '#4d3727';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px, py - 36);
      ctx.stroke();
      ctx.fillStyle = '#b8432f';
      ctx.beginPath();
      ctx.moveTo(px, py - 36);
      ctx.quadraticCurveTo(px - 16, py - 32 + Math.sin(t * 3) * 2, px - 24, py - 27);
      ctx.quadraticCurveTo(px - 12, py - 24, px, py - 22);
      ctx.closePath();
      ctx.fill();
    });
    // 桥上行人
    var rnd = seeded(908);
    for (var i = 0; i < 7; i++) {
      var fx = 760 + i * 52 + rnd() * 12;
      var fy = bridgeY(fx) - 16;
      ctx.fillStyle = 'rgba(48,39,32,0.74)';
      ctx.beginPath();
      ctx.ellipse(fx, fy - 16, 3.6, 9, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(fx, fy - 29, 4, 0, TAU);
      ctx.fill();
      // 油纸伞
      ctx.fillStyle = i % 2 ? 'rgba(183,80,50,0.75)' : 'rgba(219,182,122,0.8)';
      ctx.beginPath();
      ctx.arc(fx, fy - 34, 11, Math.PI, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* 第七幕 · 宫阙远帆                                                   */
  /* ------------------------------------------------------------------ */

  function drawForbiddenHall(ctx, x, baseY, s, t) {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(s, s);
    // 三层汉白玉台基
    var tiers = [
      [-216, -16, 432, 16, '#d9d0ba'],
      [-192, -34, 384, 18, '#e4dbc7'],
      [-164, -52, 328, 18, '#eee6d5']
    ];
    tiers.forEach(function (tr, i) {
      ctx.fillStyle = tr[4];
      ctx.strokeStyle = 'rgba(86,73,54,0.35)';
      ctx.lineWidth = 2;
      ctx.fillRect(tr[0], tr[1], tr[2], tr[3]);
      ctx.strokeRect(tr[0], tr[1], tr[2], tr[3]);
      // 栏板望柱
      ctx.strokeStyle = 'rgba(92,77,54,0.5)';
      ctx.lineWidth = 2;
      for (var px = tr[0] + 10; px <= tr[0] + tr[2] - 10; px += 22) {
        ctx.beginPath();
        ctx.moveTo(px, tr[1]);
        ctx.lineTo(px, tr[1] - 11);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(tr[0] + 4, tr[1] - 8);
      ctx.lineTo(tr[0] + tr[2] - 4, tr[1] - 8);
      ctx.stroke();
    });
    // 墙体
    ctx.fillStyle = '#a33d2d';
    ctx.strokeStyle = 'rgba(61,27,19,0.5)';
    ctx.lineWidth = 2;
    ctx.fillRect(-132, -170, 264, 120);
    ctx.strokeRect(-132, -170, 264, 120);
    // 立柱
    ctx.fillStyle = '#7e2c23';
    for (var c = -128; c <= 128; c += 52) {
      ctx.fillRect(c, -170, 8, 120);
    }
    // 门窗
    for (var i = 0; i < 5; i++) {
      var wx = -112 + i * 47;
      ctx.fillStyle = i === 2 ? '#4a1e19' : 'rgba(243,202,124,0.88)';
      ctx.strokeStyle = 'rgba(60,26,20,0.6)';
      ctx.lineWidth = 2;
      rr(ctx, wx, -144, 34, 60, 3);
      ctx.fill();
      ctx.stroke();
      if (i !== 2) {
        ctx.beginPath();
        ctx.moveTo(wx + 17, -144);
        ctx.lineTo(wx + 17, -84);
        ctx.moveTo(wx, -114);
        ctx.lineTo(wx + 34, -114);
        ctx.stroke();
      } else {
        // 门钉
        ctx.fillStyle = 'rgba(225,177,92,0.85)';
        for (var r = 0; r < 4; r++) {
          for (var d = 0; d < 2; d++) {
            ctx.beginPath();
            ctx.arc(wx + 10 + d * 14, -130 + r * 14, 1.8, 0, TAU);
            ctx.fill();
          }
        }
      }
    }
    // 额枋
    ctx.fillStyle = '#2f5d5d';
    ctx.fillRect(-140, -180, 280, 12);
    ctx.fillStyle = '#d5a84c';
    ctx.fillRect(-140, -180, 280, 4);
    // 下层檐口
    function roof(y, wTop, wEave, h, topY, fillA, fillB) {
      var rg = ctx.createLinearGradient(0, topY, 0, y);
      rg.addColorStop(0, fillA);
      rg.addColorStop(1, fillB);
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(-wEave, y);
      ctx.quadraticCurveTo(-wEave * 0.72, y - h * 0.42, -wTop, y - h);
      ctx.lineTo(wTop, y - h);
      ctx.quadraticCurveTo(wEave * 0.72, y - h * 0.42, wEave, y);
      ctx.quadraticCurveTo(wEave * 0.68, y - 9, wEave * 0.56, y - 6);
      ctx.lineTo(-wEave * 0.56, y - 6);
      ctx.quadraticCurveTo(-wEave * 0.68, y - 9, -wEave, y);
      ctx.closePath();
      ctx.fill();
      // 脊线
      ctx.strokeStyle = 'rgba(92,56,22,0.75)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-wTop - 2, y - h);
      ctx.lineTo(wTop + 2, y - h);
      ctx.stroke();
      // 瓦垄
      ctx.strokeStyle = 'rgba(120,76,27,0.36)';
      ctx.lineWidth = 2;
      for (var x2 = -wEave + 18; x2 <= wEave - 18; x2 += 18) {
        ctx.beginPath();
        ctx.moveTo(x2, y - 8);
        ctx.lineTo(x2 * (wTop / wEave), y - h + 2);
        ctx.stroke();
      }
      // 檐角起翘
      ctx.strokeStyle = '#b17e34';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-wEave, y);
      ctx.quadraticCurveTo(-wEave - 12, y - 5, -wEave - 18, y - 18);
      ctx.moveTo(wEave, y);
      ctx.quadraticCurveTo(wEave + 12, y - 5, wEave + 18, y - 18);
      ctx.stroke();
    }
    roof(-166, 128, 192, 48, -216, '#e1b153', '#c28a34');
    // 上层殿身
    ctx.fillStyle = '#8e3427';
    ctx.fillRect(-112, -246, 224, 54);
    for (var c2 = -108; c2 <= 108; c2 += 43) {
      ctx.fillStyle = '#6e2820';
      ctx.fillRect(c2, -246, 6, 54);
    }
    // 上层窗
    for (var w2 = 0; w2 < 5; w2++) {
      ctx.fillStyle = 'rgba(245,200,118,0.86)';
      rr(ctx, -94 + w2 * 39, -234, 26, 26, 2);
      ctx.fill();
    }
    roof(-240, 82, 158, 52, -292, '#e8bb5e', '#c38a32');
    // 正脊吻兽
    ctx.fillStyle = '#b58230';
    [-84, 84].forEach(function (x3) {
      ctx.beginPath();
      ctx.moveTo(x3, -292);
      ctx.quadraticCurveTo(x3 + (x3 < 0 ? -12 : 12), -300, x3 + (x3 < 0 ? -8 : 8), -310);
      ctx.quadraticCurveTo(x3 + (x3 < 0 ? -2 : 2), -300, x3 + (x3 < 0 ? 6 : -6), -294);
      ctx.closePath();
      ctx.fill();
    });
    // 宫灯
    for (var l = 0; l < 2; l++) {
      var lx = -150 + l * 300;
      var sway = Math.sin(t * 1.2 + l) * 3;
      ctx.strokeStyle = 'rgba(77,45,24,0.6)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(lx, -180);
      ctx.lineTo(lx + sway, -164);
      ctx.stroke();
      glow(ctx, lx + sway, -154, 22, '#ffc274', 0.35);
      ctx.fillStyle = '#d36b38';
      rr(ctx, lx + sway - 6, -164, 12, 16, 4);
      ctx.fill();
    }
    ctx.restore();
  }

  function paintTreasureShip(ctx, x, y, s, t) {
    ctx.save();
    ctx.translate(x, y + Math.sin(t * 1.2) * 3);
    ctx.scale(s, s);
    ctx.rotate(Math.sin(t * 0.9) * 0.008);
    // 船身
    var hull = ctx.createLinearGradient(0, -10, 0, 52);
    hull.addColorStop(0, '#6a4028');
    hull.addColorStop(1, '#3a2418');
    ctx.fillStyle = hull;
    ctx.strokeStyle = '#2b1a11';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-182, -18);
    ctx.quadraticCurveTo(-152, 26, -96, 38);
    ctx.lineTo(102, 38);
    ctx.quadraticCurveTo(164, 24, 206, -34);
    ctx.quadraticCurveTo(160, -18, 118, -8);
    ctx.quadraticCurveTo(48, 6, -52, 2);
    ctx.quadraticCurveTo(-118, -2, -154, -6);
    ctx.quadraticCurveTo(-172, -10, -182, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 船头瑞兽眼
    ctx.fillStyle = '#e4b05e';
    ctx.beginPath();
    ctx.arc(178, -16, 5, 0, TAU);
    ctx.fill();
    // 甲板楼
    ctx.fillStyle = '#54321f';
    ctx.fillRect(-66, -56, 132, 58);
    ctx.fillStyle = 'rgba(244,201,126,0.75)';
    for (var i = 0; i < 6; i++) {
      rr(ctx, -56 + i * 20, -46, 11, 14, 2);
      ctx.fill();
    }
    ctx.fillStyle = '#7e3e29';
    ctx.fillRect(-74, -60, 148, 8);
    // 桅杆与帆
    var masts = [
      { x: -96, top: -224, w: 44, h: 168, flag: 0 },
      { x: -26, top: -278, w: 56, h: 206, flag: 1 },
      { x: 48, top: -252, w: 50, h: 184, flag: 2 },
      { x: 118, top: -204, w: 40, h: 152, flag: 3 }
    ];
    masts.forEach(function (m, idx) {
      ctx.strokeStyle = '#3d2a1c';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(m.x, -30);
      ctx.lineTo(m.x, m.top);
      ctx.stroke();
      // 帆
      var sg = ctx.createLinearGradient(m.x - m.w / 2, 0, m.x + m.w / 2, 0);
      sg.addColorStop(0, '#e6c68d');
      sg.addColorStop(0.55, '#d6b278');
      sg.addColorStop(1, '#bf965e');
      ctx.fillStyle = sg;
      ctx.strokeStyle = 'rgba(84,58,32,0.7)';
      ctx.lineWidth = 2;
      var topY = m.top + 24;
      var bottomY = topY + m.h;
      ctx.beginPath();
      ctx.moveTo(m.x + 6, topY);
      ctx.quadraticCurveTo(m.x + m.w / 2 + 14, topY + m.h * 0.4, m.x + m.w / 2 - 2, bottomY);
      ctx.lineTo(m.x - m.w / 2, bottomY - 8);
      ctx.quadraticCurveTo(m.x - m.w / 2 - 8, topY + m.h * 0.5, m.x - 4, topY + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 竹节帆骨
      ctx.strokeStyle = 'rgba(86,58,30,0.52)';
      ctx.lineWidth = 2.2;
      for (var b = 1; b < 7; b++) {
        var yy = topY + (m.h / 7) * b;
        ctx.beginPath();
        ctx.moveTo(m.x - m.w / 2 + 1, yy - 2);
        ctx.quadraticCurveTo(m.x + 2, yy + 5, m.x + m.w / 2 - 1, yy - 2);
        ctx.stroke();
      }
      // 小旗
      var wave = Math.sin(t * 4 + idx) * 5;
      ctx.fillStyle = idx % 2 ? '#b6432f' : '#e0b257';
      ctx.beginPath();
      ctx.moveTo(m.x, m.top);
      ctx.quadraticCurveTo(m.x + 16, m.top + 2 + wave, m.x + 32, m.top + 8);
      ctx.quadraticCurveTo(m.x + 16, m.top + 12 - wave * 0.3, m.x, m.top + 14);
      ctx.closePath();
      ctx.fill();
    });
    // 浪花
    ctx.save();
    ctx.strokeStyle = 'rgba(235,243,232,0.78)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (var w = 0; w < 4; w++) {
      var off = Math.sin(t * 1.8 + w * 1.1) * 9;
      ctx.beginPath();
      ctx.moveTo(-190 - w * 16, 44 + w * 7);
      ctx.quadraticCurveTo(-152, 28 + w * 7 + off, -112, 42 + w * 7);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(66 + w * 22, 42 + w * 6 + off * 0.4);
      ctx.quadraticCurveTo(108, 30 + w * 6, 146 + w * 12, 40 + w * 6);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  }

  function sceneMing(ctx, t) {
    bg(ctx, [[0, '#9dbfc4'], [0.32, '#c7d9d2'], [0.56, '#e9dfc0'], [0.74, '#f2dfb6'], [1, '#b8b08e']]);
    glow(ctx, 594, 198, 210, '#ffe9bb', 0.5);
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#fae9c1';
    ctx.beginPath();
    ctx.arc(594, 198, 56, 0, TAU);
    ctx.fill();
    ctx.restore();
    // 祥云
    cloud(ctx, 846 + Math.sin(t * 0.06) * 12, 148, 1.14, '#f8f2e0', 0.48);
    cloud(ctx, 710 + Math.sin(t * 0.05 + 1) * 10, 256, 0.74, '#faf4e4', 0.34);
    cloud(ctx, 180 + Math.sin(t * 0.07 + 2) * 12, 280, 0.8, '#faf4e4', 0.3);

    // 远山
    ridge(ctx, [[-40, 542], [150, 466], [340, 538], [520, 486], [720, 542], [900, 490], [1080, 544], [1260, 502]], 720, '#95b3b1', 0.46);

    // 海面
    ctx.save();
    var sea = ctx.createLinearGradient(0, 560, 0, 830);
    sea.addColorStop(0, '#5c909c');
    sea.addColorStop(0.55, '#7eabb0');
    sea.addColorStop(1, '#b6c9bd');
    ctx.fillStyle = sea;
    ctx.beginPath();
    ctx.moveTo(470, 580);
    ctx.quadraticCurveTo(720, 560, 1200, 566);
    ctx.lineTo(1200, 850);
    ctx.lineTo(470, 850);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // 海纹
    ctx.save();
    for (var i = 0; i < 11; i++) {
      var wx = 520 + ((i * 97) % 620);
      var wy = 600 + ((i * 43) % 160);
      var wob = Math.sin(t * 1.1 + i) * 12;
      ctx.strokeStyle = 'rgba(240,246,233,' + (0.16 + (i % 3) * 0.09) + ')';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(wx + wob, wy);
      ctx.quadraticCurveTo(wx + 26 + wob, wy - 5, wx + 62 + wob, wy);
      ctx.stroke();
    }
    ctx.restore();

    // 宝船
    paintTreasureShip(ctx, 928, 700, 0.86, t);

    // 宫阙
    drawForbiddenHall(ctx, 276, 762, 0.95, t);

    // 码头与地面
    ctx.save();
    var ground = ctx.createLinearGradient(0, 760, 0, 920);
    ground.addColorStop(0, '#b3a887');
    ground.addColorStop(1, '#8f876b');
    ctx.fillStyle = ground;
    ctx.beginPath();
    ctx.moveTo(0, 772);
    ctx.quadraticCurveTo(320, 744, 610, 768);
    ctx.quadraticCurveTo(900, 792, 1200, 758);
    ctx.lineTo(1200, 920);
    ctx.lineTo(0, 920);
    ctx.closePath();
    ctx.fill();
    // 石缝
    ctx.strokeStyle = 'rgba(70,65,50,0.22)';
    ctx.lineWidth = 2;
    for (var r = 0; r < 5; r++) {
      ctx.beginPath();
      ctx.moveTo(0, 790 + r * 26);
      ctx.quadraticCurveTo(330, 766 + r * 25, 610, 790 + r * 25);
      ctx.quadraticCurveTo(900, 814 + r * 24, 1200, 780 + r * 25);
      ctx.stroke();
    }
    ctx.restore();

    roadBand(ctx, t, { fill: '#b7ab8d', edge: 'rgba(37,52,54,0.42)', tracks: 'rgba(90,80,58,0.22)' });

    drawRider(ctx, t, { bike: '#2a4148', rim: '#f2dfb8', scarf: '#b83c2b', speed: '#fff0d0', bag: '#8d6e4c', dust: 'rgba(236,225,196,0.6)' }, 606, 814, 1);

    birds(ctx, 720, 358, 0.75, '#f7f1e1', 0.82, t);
    birds(ctx, 1060, 300, 0.55, '#506f74', 0.45, t);
  }

  /* ------------------------------------------------------------------ */
  /* 第八幕 · 山河觉醒                                                   */
  /* ------------------------------------------------------------------ */

  function drawStorm(ctx, t) {
    // 厚重云层
    var rnd = seeded(384);
    ctx.save();
    for (var i = 0; i < 16; i++) {
      var cx = rnd() * 1300 - 50 + Math.sin(t * 0.05 + i) * 16;
      var cy = 60 + rnd() * 250;
      var s = 1.2 + rnd() * 1.7;
      var dark = i % 3 === 0 ? '#101a22' : '#22303a';
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 150 * s, 42 * s, 0, 0, TAU);
      ctx.ellipse(cx + 70 * s, cy + 12 * s, 110 * s, 34 * s, 0, 0, TAU);
      ctx.ellipse(cx - 80 * s, cy + 18 * s, 90 * s, 28 * s, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    // 云层下缘的暖光
    ctx.save();
    var g = ctx.createLinearGradient(0, 300, 0, 500);
    g.addColorStop(0, 'rgba(236,123,72,0)');
    g.addColorStop(1, 'rgba(236,123,72,0.28)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 300, W, 210);
    ctx.restore();
  }

  function drawSteamship(ctx, x, y, s, t) {
    ctx.save();
    ctx.translate(x, y + Math.sin(t * 1.3) * 2);
    ctx.scale(s, s);
    // 烟
    ctx.save();
    for (var i = 0; i < 6; i++) {
      var life = (t * 0.07 + i * 0.17) % 1;
      ctx.globalAlpha = (1 - life) * 0.28;
      ctx.fillStyle = '#121c23';
      ctx.beginPath();
      ctx.ellipse(-46 - life * 160 + Math.sin(i * 2) * 22, -116 - life * 160, 18 + life * 42, 12 + life * 30, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    // 船体
    ctx.fillStyle = '#14232b';
    ctx.beginPath();
    ctx.moveTo(-152, -22);
    ctx.quadraticCurveTo(-128, 16, -72, 24);
    ctx.lineTo(86, 24);
    ctx.quadraticCurveTo(136, 12, 170, -22);
    ctx.lineTo(118, -14);
    ctx.lineTo(-98, -14);
    ctx.closePath();
    ctx.fill();
    // 甲板室
    ctx.fillRect(-94, -56, 168, 42);
    ctx.fillRect(-44, -86, 78, 32);
    // 烟囱
    ctx.fillStyle = '#1d2c33';
    ctx.fillRect(-72, -124, 22, 68);
    ctx.fillRect(10, -116, 22, 62);
    ctx.fillStyle = 'rgba(198,104,66,0.6)';
    ctx.fillRect(-72, -116, 22, 5);
    ctx.fillRect(10, -108, 22, 5);
    // 桅杆
    ctx.strokeStyle = '#14232b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(112, -14);
    ctx.lineTo(112, -110);
    ctx.moveTo(-116, -14);
    ctx.lineTo(-116, -92);
    ctx.stroke();
    // 灯光窗
    ctx.fillStyle = 'rgba(242,182,104,0.8)';
    for (var w = 0; w < 5; w++) {
      ctx.fillRect(-82 + w * 18, -44, 8, 9);
    }
    ctx.restore();
  }

  function sceneAwaken(ctx, t) {
    bg(ctx, [[0, '#101c26'], [0.28, '#263846'], [0.48, '#5e4646'], [0.62, '#b1583f'], [0.72, '#e58a4e'], [0.82, '#f3b26b'], [0.88, '#4c433c'], [1, '#1c2729']]);
    drawStorm(ctx, t);

    // 红日
    glow(ctx, 836, 468, 330, '#ff8a4c', 0.46);
    ctx.save();
    var sg = ctx.createRadialGradient(820, 450, 12, 836, 468, 104);
    sg.addColorStop(0, '#ffd79b');
    sg.addColorStop(0.45, '#f58f52');
    sg.addColorStop(1, '#cb4f34');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(836, 468, 100, 0, TAU);
    ctx.fill();
    ctx.restore();
    // 压在日上的云
    cloud(ctx, 730 + Math.sin(t * 0.09) * 16, 424, 1.35, '#1a2832', 0.6);
    cloud(ctx, 950 + Math.sin(t * 0.07 + 1) * 12, 392, 1.05, '#22323c', 0.52);

    // 海
    ctx.save();
    var sea = ctx.createLinearGradient(0, 560, 0, 810);
    sea.addColorStop(0, '#7b4b40');
    sea.addColorStop(0.22, '#3e4245');
    sea.addColorStop(0.6, '#25363c');
    sea.addColorStop(1, '#18262a');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 566, W, 260);
    ctx.restore();
    // 海面波光
    ctx.save();
    for (var i = 0; i < 22; i++) {
      var wy = 592 + (i % 12) * 16;
      var wx = ((i * 131) % 1180) + Math.sin(t * 0.7 + i) * 22 - 20;
      var wl = 28 + (i % 4) * 20;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(247,167,102,0.4)' : 'rgba(200,208,198,0.18)';
      ctx.lineWidth = 2 + (i % 3);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + wl * 0.5, wy - 6, wx + wl, wy);
      ctx.stroke();
    }
    ctx.restore();

    // 老城楼
    ctx.save();
    ctx.fillStyle = '#17242b';
    ctx.beginPath();
    ctx.moveTo(20, 590);
    ctx.lineTo(20, 558);
    ctx.lineTo(250, 548);
    ctx.lineTo(250, 586);
    ctx.closePath();
    ctx.fill();
    for (var b = 0; b < 17; b++) {
      ctx.fillRect(24 + b * 14, 546, 8, 12);
    }
    // 城楼屋身
    ctx.fillRect(110, 500, 90, 50);
    ctx.beginPath();
    ctx.moveTo(78, 506);
    ctx.quadraticCurveTo(126, 480, 146, 452);
    ctx.lineTo(166, 452);
    ctx.quadraticCurveTo(186, 480, 234, 506);
    ctx.quadraticCurveTo(186, 498, 156, 500);
    ctx.lineTo(154, 500);
    ctx.quadraticCurveTo(124, 498, 78, 506);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(239,168,102,0.5)';
    for (var bw = 0; bw < 3; bw++) {
      ctx.fillRect(128 + bw * 20, 516, 8, 14);
    }
    ctx.restore();

    // 蒸汽轮船
    drawSteamship(ctx, 944, 672, 1.0, t);

    // 飞鸟与风线
    birds(ctx, 640, 380, 0.74, '#f1c08b', 0.55, t);
    ctx.save();
    ctx.strokeStyle = 'rgba(235,185,140,0.12)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (var w = 0; w < 6; w++) {
      var lx = ((t * 80 + w * 220) % (W + 200)) - 100;
      var ly = 300 + w * 42;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + 100, ly - 16);
      ctx.stroke();
    }
    ctx.restore();

    // 题句
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = '#f5ddb2';
    ctx.font = '500 31px "Noto Serif CJK SC", "Songti SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ['红', '日', '初', '升', '，', '其', '道', '大', '光'].forEach(function (ch, i) {
      ctx.fillText(ch, 1040, 118 + i * 38);
    });
    ctx.globalAlpha = 0.58;
    ctx.font = '400 12px "Noto Sans CJK SC", "PingFang SC", sans-serif';
    ['梁', '启', '超', '《', '少', '年', '中', '国', '说', '》'].forEach(function (ch, i) {
      ctx.fillText(ch, 1080, 140 + i * 20);
    });
    ctx.restore();

    // 地面
    ctx.save();
    var road = ctx.createLinearGradient(0, 760, 0, 920);
    road.addColorStop(0, '#2c3333');
    road.addColorStop(1, '#141f21');
    ctx.fillStyle = road;
    ctx.beginPath();
    ctx.moveTo(0, 800);
    ctx.quadraticCurveTo(250, 778, 610, 818);
    ctx.quadraticCurveTo(880, 846, 1200, 786);
    ctx.lineTo(1200, 920);
    ctx.lineTo(0, 920);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    roadBand(ctx, t, { fill: '#2c3030', edge: 'rgba(244,163,98,0.46)', tracks: 'rgba(8,13,14,0.45)' });

    // 水洼与晨光
    ctx.save();
    ctx.fillStyle = 'rgba(242,144,84,0.15)';
    [[310, 872, 96, 12], [912, 888, 130, 15], [1080, 858, 70, 9]].forEach(function (p) {
      ctx.beginPath();
      ctx.ellipse(p[0], p[1], p[2], p[3], 0, 0, TAU);
      ctx.fill();
    });
    ctx.restore();

    drawRider(ctx, t, { bike: '#d5a158', rim: '#f6e4bc', scarf: '#c7402e', speed: '#ffd9a4', bag: '#7b5638', dust: 'rgba(222,178,135,0.55)' }, 606, 814, 1);
  }

  /* ------------------------------------------------------------------ */
  /* 第九幕 · 复兴征程                                                   */
  /* ------------------------------------------------------------------ */

  function drawBirdNest(ctx, x, baseY, s, t) {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(s, s);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, -44, 112, 44, 0, 0, TAU);
    ctx.clip();
    ctx.fillStyle = 'rgba(127,104,74,0.36)';
    ctx.fillRect(-120, -90, 240, 100);
    ctx.strokeStyle = 'rgba(65,55,43,0.8)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (var i = -9; i <= 9; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 15 - 40, -90);
      ctx.lineTo(i * 15 + 50, 4);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i * 15 + 40, -90);
      ctx.lineTo(i * 15 - 50, 4);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(52,48,39,0.9)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, -44, 112, 44, 0, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -44, 88, 30, 0, 0, TAU);
    ctx.strokeStyle = 'rgba(52,48,39,0.55)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  function drawViaductTrain(ctx, t, variant) {
    var deckY = variant === 'today' ? 468 : 480;
    // 高架
    ctx.save();
    ctx.fillStyle = 'rgba(208,205,190,0.96)';
    ctx.fillRect(-20, deckY, W + 40, 14);
    ctx.fillStyle = 'rgba(90,97,92,0.45)';
    ctx.fillRect(-20, deckY + 14, W + 40, 6);
    for (var px = 40; px < W; px += 182) {
      ctx.fillStyle = 'rgba(191,190,175,0.9)';
      ctx.beginPath();
      ctx.moveTo(px, deckY + 20);
      ctx.lineTo(px + 16, deckY + 20);
      ctx.lineTo(px + 26, 760);
      ctx.lineTo(px + 4, 760);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 列车
    ctx.save();
    var ty = variant === 'today' ? 416 : 427;
    var nose = variant === 'today' ? 1100 : 1048;
    var cars = 7;
    var carW = 100;
    var gap = 5;
    var extra = 26;
    var startX = nose - ((cars - 1) * (carW + gap) + carW + extra);
    var shift = Math.sin(t * 0.5) * 5;
    var accent = variant === 'today' ? '#c7412d' : '#cc5a32';
    ctx.translate(shift, 0);

    function carPath(x, w, isFront) {
      ctx.beginPath();
      if (isFront) {
        ctx.moveTo(x + 8, ty + 4);
        ctx.quadraticCurveTo(x + w * 0.5, ty + 1, x + w - 44, ty + 5);
        ctx.bezierCurveTo(x + w - 16, ty + 8, x + w + 4, ty + 18, x + w + extra, ty + 30);
        ctx.quadraticCurveTo(x + w + extra - 9, ty + 39, x + w - 8, ty + 42);
        ctx.lineTo(x + 6, ty + 42);
        ctx.quadraticCurveTo(x, ty + 42, x, ty + 36);
        ctx.lineTo(x, ty + 13);
        ctx.quadraticCurveTo(x, ty + 8, x + 8, ty + 4);
        ctx.closePath();
      } else {
        ctx.moveTo(x + 8, ty + 4);
        ctx.quadraticCurveTo(x + w / 2, ty, x + w - 8, ty + 4);
        ctx.quadraticCurveTo(x + w, ty + 7, x + w, ty + 14);
        ctx.lineTo(x + w, ty + 38);
        ctx.quadraticCurveTo(x + w, ty + 42, x + w - 6, ty + 42);
        ctx.lineTo(x + 6, ty + 42);
        ctx.quadraticCurveTo(x, ty + 42, x, ty + 38);
        ctx.lineTo(x, ty + 13);
        ctx.quadraticCurveTo(x, ty + 8, x + 8, ty + 4);
        ctx.closePath();
      }
    }

    // 车厢连接处
    ctx.fillStyle = 'rgba(51,64,63,0.86)';
    for (var g = 0; g < cars - 1; g++) {
      ctx.fillRect(startX + g * (carW + gap) + carW - 1, ty + 21, gap + 2, 18);
    }

    for (var c = 0; c < cars; c++) {
      var cx = startX + c * (carW + gap);
      var isFront = c === cars - 1;
      ctx.save();
      ctx.shadowColor = 'rgba(20,35,40,0.22)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 7;
      var bodyGradient = ctx.createLinearGradient(0, ty + 2, 0, ty + 43);
      bodyGradient.addColorStop(0, '#fbfaf5');
      bodyGradient.addColorStop(0.62, '#f1eee5');
      bodyGradient.addColorStop(1, '#d7d7cd');
      ctx.fillStyle = bodyGradient;
      ctx.strokeStyle = 'rgba(55,70,72,0.55)';
      ctx.lineWidth = 2;
      carPath(cx, carW, isFront);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // 腰线与车头流线补色（裁切在车体内）
      ctx.save();
      carPath(cx, carW, isFront);
      ctx.clip();
      ctx.fillStyle = accent;
      ctx.fillRect(cx, ty + 32, carW + extra, 4.2);
      if (isFront) {
        var ngr = ctx.createLinearGradient(cx + carW - 30, ty + 6, cx + carW + extra, ty + 40);
        ngr.addColorStop(0, 'rgba(255,255,255,0.1)');
        ngr.addColorStop(1, 'rgba(68,96,104,0.3)');
        ctx.fillStyle = ngr;
        ctx.fillRect(cx + carW - 30, ty, 60, 44);
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.36)';
        ctx.fillRect(cx + 4, ty + 7, carW - 8, 3);
      }
      ctx.restore();

      // 车窗
      ctx.fillStyle = 'rgba(36,59,69,0.9)';
      for (var wi = 0; wi < 5; wi++) {
        rr(ctx, cx + 9 + wi * 14.6, ty + 12, 10, 13, 3);
        ctx.fill();
      }
      if (isFront) {
        // 流线型驾驶舱窗
        ctx.beginPath();
        ctx.moveTo(cx + 82, ty + 12);
        ctx.quadraticCurveTo(cx + 100, ty + 12, cx + 114, ty + 22);
        ctx.quadraticCurveTo(cx + 100, ty + 25, cx + 88, ty + 24);
        ctx.closePath();
        ctx.fill();
      }
      // 车底设备与转向架
      ctx.fillStyle = '#38433f';
      rr(ctx, cx + 10, ty + 41, (isFront ? carW + 6 : carW) - 20, 4, 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(52,66,64,0.8)';
      ctx.fillRect(cx + 14, ty + 44.5, 18, 2.6);
      ctx.fillRect(cx + carW - 34, ty + 44.5, 18, 2.6);
    }

    // 车头灯
    var tipX = startX + (cars - 1) * (carW + gap) + carW + extra;
    glow(ctx, tipX - 8, ty + 31, 18, '#ffe3a8', 0.42);
    ctx.fillStyle = '#ffe4a9';
    ctx.beginPath();
    ctx.arc(tipX - 5, ty + 30.5, 2.4, 0, TAU);
    ctx.fill();

    // 受电弓与接触网
    ctx.strokeStyle = 'rgba(54,72,76,0.8)';
    ctx.lineWidth = 2.2;
    var pxx = startX + (carW + gap) + 50;
    ctx.beginPath();
    ctx.moveTo(pxx, ty + 3);
    ctx.lineTo(pxx + 13, ty - 15);
    ctx.lineTo(pxx + 29, ty - 15);
    ctx.lineTo(pxx + 42, ty + 3);
    ctx.moveTo(pxx + 13, ty - 15);
    ctx.lineTo(pxx + 42, ty + 3);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-20, ty - 19);
    ctx.lineTo(W + 20, ty - 19);
    ctx.strokeStyle = 'rgba(70,82,84,0.32)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  function drawReformSkyline(ctx) {
    var buildings = [
      [-20, 636, 84, 100, '#547581'],
      [72, 592, 54, 145, '#4a6b78'],
      [140, 640, 70, 96, '#587986'],
      [330, 618, 50, 118, '#4d6c79'],
      [398, 660, 88, 78, '#5d7c87'],
      [606, 606, 56, 132, '#4d6f7d'],
      [668, 574, 42, 164, '#456775'],
      [720, 630, 72, 108, '#557683'],
      [796, 588, 44, 150, '#486a78'],
      [850, 634, 86, 104, '#5b7b86'],
      [948, 566, 38, 172, '#426472'],
      [992, 610, 66, 128, '#527480'],
      [1064, 646, 92, 92, '#5f7d87']
    ];
    ctx.save();
    buildings.forEach(function (b) {
      ctx.fillStyle = b[4];
      ctx.fillRect(b[0], b[1], b[2], b[3]);
      // 楼面反光
      ctx.fillStyle = 'rgba(232,238,229,0.16)';
      ctx.fillRect(b[0] + 6, b[1] + 8, b[2] * 0.28, b[3] - 16);
      // 窗格
      ctx.fillStyle = 'rgba(225,236,228,0.16)';
      for (var y = b[1] + 14; y < b[1] + b[3] - 6; y += 13) {
        for (var x = b[0] + 8; x < b[0] + b[2] - 6; x += 11) {
          ctx.fillRect(x, y, 4, 2);
        }
      }
    });
    // 电视塔
    ctx.strokeStyle = '#4f6d78';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(280, 700);
    ctx.lineTo(280, 560);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(280, 560);
    ctx.lineTo(280, 500);
    ctx.stroke();
    ctx.fillStyle = '#5e7b86';
    ctx.beginPath();
    ctx.ellipse(280, 580, 15, 12, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#cb5939';
    ctx.beginPath();
    ctx.arc(280, 500, 3.6, 0, TAU);
    ctx.fill();
    // 塔吊
    ctx.strokeStyle = 'rgba(190,92,54,0.8)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    [[1130, 712, 1130, 560], [1130, 560, 1220, 560], [1130, 560, 1066, 548], [1066, 548, 1066, 590], [1130, 580, 1190, 560]].forEach(function (l) {
      ctx.beginPath();
      ctx.moveTo(l[0], l[1]);
      ctx.lineTo(l[2], l[3]);
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawGreenField(ctx, t) {
    ctx.save();
    var g = ctx.createLinearGradient(0, 680, 0, 920);
    g.addColorStop(0, '#91a273');
    g.addColorStop(1, '#637b56');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 726);
    ctx.quadraticCurveTo(260, 690, 520, 722);
    ctx.quadraticCurveTo(820, 760, 1200, 710);
    ctx.lineTo(1200, 920);
    ctx.lineTo(0, 920);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(235,226,188,0.3)';
    ctx.lineWidth = 3;
    for (var i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.moveTo(-20, 746 + i * 18);
      ctx.quadraticCurveTo(280, 712 + i * 18, 580, 746 + i * 18);
      ctx.quadraticCurveTo(880, 780 + i * 17, 1220, 734 + i * 18);
      ctx.stroke();
    }
    ctx.restore();
  }

  function sceneReform(ctx, t) {
    bg(ctx, [[0, '#6ea6b8'], [0.3, '#a9c8c4'], [0.55, '#e6d5b0'], [0.72, '#f3ce93'], [0.86, '#d8b77d'], [1, '#8d9c70']]);
    glow(ctx, 226, 270, 260, '#ffe2a4', 0.5);
    ctx.save();
    ctx.fillStyle = '#f9dd9f';
    ctx.beginPath();
    ctx.arc(226, 270, 66, 0, TAU);
    ctx.fill();
    ctx.restore();
    cloud(ctx, 590 + Math.sin(t * 0.07) * 18, 154, 1.25, '#fbf3e1', 0.4);
    cloud(ctx, 880 + Math.sin(t * 0.06 + 1) * 14, 242, 0.9, '#fbf3e1', 0.3);

    ridge(ctx, [[-40, 584], [170, 510], [350, 574], [540, 500], [720, 572], [900, 514], [1080, 568], [1260, 532]], 760, '#9cb5ad', 0.68);
    ridge(ctx, [[-40, 640], [200, 584], [420, 634], [640, 580], [860, 636], [1080, 592], [1260, 614]], 790, '#7f9e96', 0.78);

    drawReformSkyline(ctx);

    // 体育场
    drawBirdNest(ctx, 236, 768, 1.12, t);

    // 高架列车
    drawViaductTrain(ctx, t, 'reform');

    drawGreenField(ctx, t);

    // 树带
    ctx.save();
    for (var i = 0; i < 16; i++) {
      var x = 40 + i * 78 + (i % 3) * 13;
      var y = 770 + (i % 2) * 10;
      ctx.fillStyle = i % 3 === 0 ? '#536b4d' : '#657e56';
      ctx.beginPath();
      ctx.arc(x, y - 16, 19 + (i % 3) * 4, 0, TAU);
      ctx.arc(x + 17, y - 8, 14, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    roadBand(ctx, t, { fill: '#b9ae8f', edge: 'rgba(36,55,55,0.42)', tracks: 'rgba(91,84,60,0.22)' });

    // 草与小花
    for (var k = 0; k < 7; k++) {
      grassTuft(ctx, 20 + k * 27, 840 + (k % 2) * 18, 0.9, '#4b6041', 0.72, t * 1.2 + k);
      grassTuft(ctx, 1076 + k * 18, 840 + (k % 2) * 18, 0.85, '#4b6041', 0.68, t * 1.2 + k + 2);
    }

    drawRider(ctx, t, { bike: '#2f5158', rim: '#f1e2be', scarf: '#be432e', speed: '#fff3d9', bag: '#9b7954', dust: 'rgba(232,222,192,0.6)' }, 606, 814, 1);

    birds(ctx, 760, 360, 0.66, '#516d74', 0.46, t);
  }

  /* ------------------------------------------------------------------ */
  /* 第十幕 · 今日中国                                                   */
  /* ------------------------------------------------------------------ */

  function drawStation(ctx, x, y, s, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.rotate(-0.13);
    // 主太阳能帆板
    function panel(px, py, w, h, rot) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      var pg = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
      pg.addColorStop(0, '#2e5f8d');
      pg.addColorStop(1, '#173a5e');
      ctx.fillStyle = pg;
      ctx.strokeStyle = 'rgba(224,235,235,0.9)';
      ctx.lineWidth = 2.4;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = 'rgba(218,230,230,0.42)';
      ctx.lineWidth = 1.3;
      for (var gx = -w / 2 + 14; gx < w / 2; gx += 16) {
        ctx.beginPath();
        ctx.moveTo(gx, -h / 2);
        ctx.lineTo(gx, h / 2);
        ctx.stroke();
      }
      for (var gy = -h / 2 + 12; gy < h / 2; gy += 12) {
        ctx.beginPath();
        ctx.moveTo(-w / 2, gy);
        ctx.lineTo(w / 2, gy);
        ctx.stroke();
      }
      ctx.restore();
    }
    panel(-142, 0, 150, 58, 0);
    panel(142, 0, 150, 58, 0);
    // 连接桁架
    ctx.strokeStyle = '#c8d3d2';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-68, 0);
    ctx.lineTo(68, 0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(204,168,94,0.9)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-92, 0);
    ctx.lineTo(-68, 0);
    ctx.moveTo(68, 0);
    ctx.lineTo(92, 0);
    ctx.stroke();

    // 实验舱（上下）
    ctx.fillStyle = '#e9eeeb';
    ctx.strokeStyle = 'rgba(235,243,240,0.88)';
    ctx.lineWidth = 2.2;
    rr(ctx, -13, -94, 26, 68, 12);
    ctx.fill();
    ctx.stroke();
    rr(ctx, -13, 26, 26, 68, 12);
    ctx.fill();
    ctx.stroke();
    // 节点舱
    ctx.fillStyle = '#dfe6e3';
    rr(ctx, -22, -22, 44, 44, 14);
    ctx.fill();
    ctx.stroke();
    // 核心舱（横向）
    var cg = ctx.createLinearGradient(0, -20, 0, 20);
    cg.addColorStop(0, '#fbfdfa');
    cg.addColorStop(0.55, '#e4ebe8');
    cg.addColorStop(1, '#bcc9c8');
    ctx.fillStyle = cg;
    rr(ctx, -76, -18, 152, 36, 17);
    ctx.fill();
    ctx.stroke();
    // 舱段细节
    ctx.strokeStyle = 'rgba(80,102,108,0.5)';
    ctx.lineWidth = 1.6;
    for (var i = -52; i <= 52; i += 26) {
      ctx.beginPath();
      ctx.moveTo(i, -16);
      ctx.lineTo(i, 16);
      ctx.stroke();
    }
    ctx.fillStyle = '#c94e31';
    rr(ctx, 34, -6, 18, 11, 2);
    ctx.fill();
    // 小太阳能板
    ctx.fillStyle = '#1f4d79';
    ctx.save();
    ctx.translate(-50, -78);
    ctx.fillRect(-34, -12, 68, 24);
    ctx.strokeStyle = 'rgba(220,233,234,0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-34, -12, 68, 24);
    ctx.restore();
    ctx.save();
    ctx.translate(50, 78);
    ctx.fillRect(-34, -12, 68, 24);
    ctx.stroke();
    ctx.restore();
    // 小天线
    ctx.strokeStyle = '#e9efe9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(72, -18);
    ctx.lineTo(88, -40);
    ctx.stroke();
    ctx.fillStyle = '#f6cd7d';
    ctx.beginPath();
    ctx.arc(88, -40, 4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawPlane(ctx, x, y, s, t) {
    ctx.save();
    ctx.translate(x + Math.sin(t * 0.4) * 5, y);
    ctx.scale(s, s);
    ctx.rotate(-0.06);
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-40, 0);
    ctx.lineTo(-160, 6);
    ctx.stroke();
    ctx.fillStyle = '#f8f8f2';
    ctx.strokeStyle = 'rgba(62,82,92,0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-42, 0);
    ctx.quadraticCurveTo(-10, -9, 38, -7);
    ctx.quadraticCurveTo(54, -5, 58, 0);
    ctx.quadraticCurveTo(40, 7, 8, 8);
    ctx.quadraticCurveTo(-20, 8, -42, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 机翼
    ctx.fillStyle = '#e6e9e2';
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.lineTo(-18, 24);
    ctx.lineTo(-6, 24);
    ctx.lineTo(12, 2);
    ctx.closePath();
    ctx.fill();
    // 尾翼
    ctx.fillStyle = '#bd3f2d';
    ctx.beginPath();
    ctx.moveTo(-40, -2);
    ctx.lineTo(-52, -18);
    ctx.lineTo(-42, -18);
    ctx.lineTo(-30, -4);
    ctx.closePath();
    ctx.fill();
    // 窗线
    ctx.strokeStyle = 'rgba(44,69,82,0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-24, -2);
    ctx.lineTo(32, -2);
    ctx.stroke();
    ctx.restore();
  }

  function paintWindTurbine(ctx, x, baseY, s, phase, t) {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(s, s);
    ctx.strokeStyle = '#f7f5eb';
    ctx.lineCap = 'round';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -132);
    ctx.stroke();
    ctx.save();
    ctx.translate(0, -136);
    ctx.rotate(t * 0.85 + phase);
    ctx.strokeStyle = '#fbfaf4';
    ctx.lineWidth = 6;
    for (var i = 0; i < 3; i++) {
      ctx.rotate(TAU / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(10, -34, 4, -72);
      ctx.stroke();
    }
    ctx.fillStyle = '#f4f2e8';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  function drawSolarFarm(ctx, x, y, cols, rows, color) {
    ctx.save();
    ctx.translate(x, y);
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var px = c * 54 + r * 18;
        var py = r * 20 - c * 3;
        ctx.save();
        ctx.translate(px, py);
        ctx.fillStyle = color;
        ctx.strokeStyle = 'rgba(235,244,240,0.65)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(40, 0);
        ctx.lineTo(48, 15);
        ctx.lineTo(8, 15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(22, 15);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function drawGreenHills(ctx, t) {
    ctx.save();
    var h1 = ctx.createLinearGradient(0, 640, 0, 800);
    h1.addColorStop(0, '#7ca187');
    h1.addColorStop(1, '#4f7b66');
    ctx.fillStyle = h1;
    ctx.beginPath();
    ctx.moveTo(0, 706);
    ctx.quadraticCurveTo(180, 620, 390, 680);
    ctx.quadraticCurveTo(600, 738, 820, 678);
    ctx.quadraticCurveTo(1020, 624, 1200, 694);
    ctx.lineTo(1200, 860);
    ctx.lineTo(0, 860);
    ctx.closePath();
    ctx.fill();
    var h2 = ctx.createLinearGradient(0, 720, 0, 900);
    h2.addColorStop(0, '#688f70');
    h2.addColorStop(1, '#416754');
    ctx.fillStyle = h2;
    ctx.beginPath();
    ctx.moveTo(0, 760);
    ctx.quadraticCurveTo(300, 690, 590, 744);
    ctx.quadraticCurveTo(880, 800, 1200, 730);
    ctx.lineTo(1200, 920);
    ctx.lineTo(0, 920);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawModernSkyline(ctx) {
    var bld = [
      [624, 600, 40, 96, '#4d7887'],
      [670, 566, 34, 130, '#416c7c'],
      [710, 620, 46, 76, '#587f8a'],
      [764, 552, 30, 144, '#3d6878'],
      [800, 600, 52, 96, '#4d7887'],
      [858, 574, 36, 122, '#456f7f'],
      [902, 534, 28, 162, '#3b6474'],
      [938, 612, 58, 84, '#567f8b'],
      [1002, 584, 32, 112, '#456f7d'],
      [1042, 556, 24, 140, '#3b6574'],
      [1072, 624, 64, 72, '#5a818c']
    ];
    ctx.save();
    bld.forEach(function (b) {
      ctx.fillStyle = b[4];
      ctx.fillRect(b[0], b[1], b[2], b[3]);
      ctx.fillStyle = 'rgba(225,238,228,0.18)';
      ctx.fillRect(b[0] + 4, b[1] + 6, b[2] * 0.25, b[3] - 12);
      ctx.fillStyle = 'rgba(224,238,231,0.2)';
      for (var y = b[1] + 10; y < b[1] + b[3] - 4; y += 11) {
        ctx.fillRect(b[0] + 6, y, b[2] - 12, 1.5);
      }
    });
    // 地标高塔
    ctx.fillStyle = '#396372';
    ctx.beginPath();
    ctx.moveTo(1010, 544);
    ctx.quadraticCurveTo(1042, 500, 1054, 460);
    ctx.quadraticCurveTo(1056, 500, 1044, 544);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#396372';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(1054, 460);
    ctx.lineTo(1054, 444);
    ctx.stroke();
    ctx.restore();
  }

  function sceneToday(ctx, t) {
    bg(ctx, [[0, '#4c8fbd'], [0.3, '#86bed9'], [0.56, '#cbe2dc'], [0.72, '#e8e8d2'], [0.86, '#c9d6b6'], [1, '#7da184']]);
    glow(ctx, 892, 226, 270, '#ffe9b3', 0.55);
    ctx.save();
    var sunG = ctx.createRadialGradient(880, 214, 8, 892, 226, 74);
    sunG.addColorStop(0, '#fff7d9');
    sunG.addColorStop(1, '#f4ce87');
    ctx.fillStyle = sunG;
    ctx.beginPath();
    ctx.arc(892, 226, 70, 0, TAU);
    ctx.fill();
    ctx.restore();

    cloud(ctx, 730 + Math.sin(t * 0.06) * 18, 254, 1.25, '#fbfaf1', 0.5);
    cloud(ctx, 520 + Math.sin(t * 0.05 + 1) * 14, 162, 0.86, '#fbfaf1', 0.36);
    cloud(ctx, 1100 + Math.sin(t * 0.07 + 2) * 12, 320, 0.84, '#fbfaf1', 0.4);

    // 天宫空间站与大飞机
    drawStation(ctx, 412, 180, 0.94, t);
    drawPlane(ctx, 724, 128, 0.82, t);

    ridge(ctx, [[-40, 590], [150, 536], [340, 590], [530, 544], [720, 596], [900, 550], [1080, 596], [1260, 560]], 720, '#8fb3b0', 0.45);

    drawModernSkyline(ctx);

    // 风力发电机
    paintWindTurbine(ctx, 118, 642, 0.72, 0.4, t);
    paintWindTurbine(ctx, 196, 662, 0.56, 2.2, t);

    // 高架列车
    drawViaductTrain(ctx, t, 'today');

    drawGreenHills(ctx, t);

    // 光伏与风机
    drawSolarFarm(ctx, 856, 690, 5, 2, '#265478');
    drawSolarFarm(ctx, 1034, 676, 2, 2, '#265478');
    paintWindTurbine(ctx, 1118, 652, 0.55, 1.1, t);

    // 河流
    ctx.save();
    ctx.fillStyle = 'rgba(113,170,180,0.62)';
    ctx.beginPath();
    ctx.moveTo(0, 700);
    ctx.quadraticCurveTo(280, 668, 500, 708);
    ctx.quadraticCurveTo(700, 744, 420, 764);
    ctx.quadraticCurveTo(220, 778, 0, 756);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(242,248,238,0.45)';
    ctx.lineWidth = 2;
    for (var i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(40 + i * 70 + Math.sin(t + i) * 10, 724 + i * 10);
      ctx.quadraticCurveTo(100 + i * 70, 716 + i * 10, 160 + i * 70, 724 + i * 10);
      ctx.stroke();
    }
    ctx.restore();

    roadBand(ctx, t, { fill: '#bab398', edge: 'rgba(32,60,60,0.42)', tracks: 'rgba(90,87,66,0.22)' });
    // 骑行道虚线
    ctx.save();
    ctx.clip();
    ctx.restore();

    // 草坡花木
    for (var k = 0; k < 8; k++) {
      grassTuft(ctx, 16 + k * 25, 846 + (k % 2) * 16, 0.86, '#41664d', 0.74, t * 1.2 + k);
      grassTuft(ctx, 1074 + k * 17, 838 + (k % 2) * 18, 0.82, '#41664d', 0.68, t * 1.2 + k + 2);
    }
    // 小花
    ctx.save();
    for (var f = 0; f < 12; f++) {
      var fx = 52 + f * 21 + (f % 3) * 9;
      var fy = 832 + (f % 4) * 11;
      ctx.fillStyle = f % 3 === 0 ? '#f4e3b4' : '#e7a15c';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.6, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    drawRider(ctx, t, { bike: '#25515d', rim: '#f2e4c2', scarf: '#c1432e', speed: '#fff5dd', bag: '#9a7953', dust: 'rgba(230,231,210,0.6)' }, 606, 814, 1);

    birds(ctx, 560, 322, 0.62, '#5e858c', 0.42, t);
    birds(ctx, 960, 360, 0.5, '#5e858c', 0.35, t);
  }

  var SCENES = [sceneDawn, sceneShang, sceneZhou, sceneHan, sceneTang, sceneSong, sceneMing, sceneAwaken, sceneReform, sceneToday];

  window.PelicanScenes = {
    WIDTH: W,
    HEIGHT: H,
    drawScene: function (ctx, index, t) {
      var scene = SCENES[index] || SCENES[0];
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.clip();
      scene(ctx, t || 0);
      ctx.restore();
    }
  };
})();
