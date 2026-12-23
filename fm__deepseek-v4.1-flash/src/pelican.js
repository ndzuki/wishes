import { TAU, clamp, linearGradient, mixHex, rgba, roundRectPath, softEllipse } from './artkit.js';

const INK = '#1b2523';
const R = 46;
const REAR = [-78, -46];
const FRONT = [86, -46];
const CRANK = [-8, -54];

function drawWheel(ctx, cx, cy, angle, accent) {
  ctx.save();
  ctx.translate(cx, cy);

  // 外胎
  ctx.strokeStyle = '#17211f';
  ctx.lineWidth = 9.5;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba('#f3d8a7', 0.26);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, R - 2.8, Math.PI * 1.04, Math.PI * 1.56);
  ctx.stroke();

  // 轮圈
  ctx.strokeStyle = '#ecd3a2';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, R - 6.2, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba('#7a5f3d', 0.55);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, R - 8, 0, TAU);
  ctx.stroke();

  // 辐条
  ctx.save();
  ctx.rotate(angle);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    ctx.strokeStyle = i % 2 === 0 ? rgba('#f8e8c8', 0.56) : rgba('#e0c697', 0.36);
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 7, Math.sin(a) * 7);
    ctx.lineTo(Math.cos(a) * (R - 10), Math.sin(a) * (R - 10));
    ctx.stroke();
    if (i % 3 === 0) {
      ctx.fillStyle = rgba('#f6d9a6', 0.7);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (R - 10), Math.sin(a) * (R - 10), 1.6, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();

  // 花鼓
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, TAU);
  ctx.fillStyle = '#273230';
  ctx.fill();
  ctx.strokeStyle = '#d6ac67';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 2.6, 0, TAU);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.restore();
}

function drawFenders(ctx, accent) {
  ctx.save();
  ctx.lineCap = 'round';
  const arcs = [
    [REAR[0], REAR[1], -Math.PI * 1.05, -Math.PI * 0.08],
    [FRONT[0], FRONT[1], -Math.PI * 0.97, -Math.PI * 0.1],
  ];
  for (const [cx, cy, a0, a1] of arcs) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, R + 8, a0, a1);
    ctx.stroke();
    ctx.strokeStyle = '#f4e3c1';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.arc(cx, cy, R + 8, a0, a1);
    ctx.stroke();
    ctx.strokeStyle = rgba(accent, 0.9);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, R + 9.5, a0 + 0.12, a1 - 0.12);
    ctx.stroke();
  }
  ctx.restore();
}

function tube(ctx, pts, outer, inner) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = inner + 4.2;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) {
    if (pts[i].length === 4) ctx.quadraticCurveTo(pts[i][0], pts[i][1], pts[i][2], pts[i][3]);
    else ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.stroke();
  ctx.strokeStyle = outer;
  ctx.lineWidth = inner;
  ctx.stroke();
  ctx.restore();
}

function drawFrame(ctx, accent) {
  // 后上叉、后下叉、座管、下管、上管、头管、前叉
  tube(ctx, [[REAR[0], REAR[1]], [-34, -138]], '#4a5b58', 3);
  tube(ctx, [[REAR[0], REAR[1]], [CRANK[0], CRANK[1]]], '#4a5b58', 3);
  tube(ctx, [[CRANK[0], CRANK[1]], [-34, -138]], accent, 5.4);
  tube(ctx, [[CRANK[0], CRANK[1]], [62, -112]], accent, 5.4);
  tube(ctx, [[-34, -138], [50, -156]], accent, 5.2);
  tube(ctx, [[50, -156], [62, -112]], '#495b58', 6.4);
  tube(ctx, [[62, -112], [78, -86, FRONT[0], FRONT[1]]], '#4b5c59', 3.4);

  // 车架高光
  ctx.save();
  ctx.strokeStyle = rgba('#ffe0b2', 0.55);
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-28, -141);
  ctx.lineTo(44, -158);
  ctx.stroke();
  ctx.restore();

  // 把立与燕把
  tube(ctx, [[50, -156], [43, -177]], '#7c8a85', 4.2);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6.6;
  ctx.beginPath();
  ctx.moveTo(30, -179);
  ctx.quadraticCurveTo(41, -192, 55, -186);
  ctx.quadraticCurveTo(67, -180, 72, -172);
  ctx.stroke();
  ctx.strokeStyle = '#dfc79f';
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.strokeStyle = '#2d3836';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(64, -177);
  ctx.lineTo(74, -170);
  ctx.stroke();
  ctx.restore();

  // 坐垫
  ctx.save();
  ctx.strokeStyle = '#384643';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-34, -138);
  ctx.lineTo(-37, -151);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-60, -153);
  ctx.quadraticCurveTo(-40, -161, -16, -153);
  ctx.quadraticCurveTo(-22, -145, -42, -146);
  ctx.quadraticCurveTo(-54, -146, -60, -153);
  ctx.closePath();
  ctx.fillStyle = '#3e2d24';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.strokeStyle = rgba('#d9b17b', 0.5);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-55, -153);
  ctx.quadraticCurveTo(-38, -158, -21, -153);
  ctx.stroke();
  ctx.restore();

  // 车铃
  ctx.save();
  ctx.beginPath();
  ctx.arc(57, -188, 5.8, 0, TAU);
  ctx.fillStyle = '#e4b35f';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = rgba('#fff3cf', 0.75);
  ctx.beginPath();
  ctx.arc(55.6, -190, 1.8, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawDrivetrain(ctx, phi) {
  ctx.save();
  // 链条
  ctx.strokeStyle = rgba('#26312f', 0.72);
  ctx.lineWidth = 2.4;
  ctx.setLineDash([4.2, 3.2]);
  ctx.beginPath();
  ctx.moveTo(CRANK[0], CRANK[1] - 14);
  ctx.lineTo(REAR[0], REAR[1] - 8);
  ctx.moveTo(CRANK[0], CRANK[1] + 14);
  ctx.lineTo(REAR[0], REAR[1] + 8);
  ctx.stroke();
  ctx.setLineDash([]);

  // 牙盘
  ctx.beginPath();
  ctx.arc(CRANK[0], CRANK[1], 16, 0, TAU);
  ctx.fillStyle = '#26312f';
  ctx.fill();
  ctx.strokeStyle = '#e1b871';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.strokeStyle = rgba('#f3d298', 0.65);
  ctx.lineWidth = 2;
  ctx.setLineDash([2.4, 2.6]);
  ctx.beginPath();
  ctx.arc(CRANK[0], CRANK[1], 18.6, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = rgba('#d5ae6e', 0.5);
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * TAU + 0.3;
    ctx.beginPath();
    ctx.arc(CRANK[0] + Math.cos(a) * 9, CRANK[1] + Math.sin(a) * 9, 2.3, 0, TAU);
    ctx.fill();
  }

  const near = [CRANK[0] + 21 * Math.cos(phi), CRANK[1] + 21 * Math.sin(phi)];
  const far = [CRANK[0] + 21 * Math.cos(phi + Math.PI), CRANK[1] + 21 * Math.sin(phi + Math.PI)];

  const arm = (pt, alpha) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(CRANK[0], CRANK[1]);
    ctx.lineTo(pt[0], pt[1]);
    ctx.stroke();
    ctx.strokeStyle = '#b8aa8d';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(CRANK[0], CRANK[1]);
    ctx.lineTo(pt[0], pt[1]);
    ctx.stroke();
    roundRectPath(ctx, pt[0] - 11, pt[1] - 3.4, 22, 6.8, 3);
    ctx.fillStyle = '#26312f';
    ctx.fill();
    ctx.strokeStyle = rgba('#f1dfbd', 0.45);
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = rgba('#e37755', 0.8);
    ctx.fillRect(pt[0] - 8, pt[1] - 0.9, 4, 1.8);
    ctx.fillRect(pt[0] + 4, pt[1] - 0.9, 4, 1.8);
    ctx.restore();
  };
  arm(far, 0.86);
  arm(near, 1);
  ctx.restore();
  return { near, far };
}

function drawLeg(ctx, hip, foot, color, outline, lw) {
  const dx = foot[0] - hip[0];
  const dy = foot[1] - hip[1];
  const len = Math.hypot(dx, dy) || 1;
  const mx = (hip[0] + foot[0]) / 2;
  const my = (hip[1] + foot[1]) / 2;
  const kx = mx + (dy / len) * 14.5;
  const ky = my - (dx / len) * 14.5;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw + 4.4;
  ctx.beginPath();
  ctx.moveTo(hip[0], hip[1]);
  ctx.quadraticCurveTo(kx, ky, foot[0], foot[1] - 4);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(hip[0], hip[1]);
  ctx.quadraticCurveTo(kx, ky, foot[0], foot[1] - 4);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffe0a8', 0.42);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(hip[0] - 1.4, hip[1] + 1.5);
  ctx.quadraticCurveTo(kx - 1.6, ky, foot[0] - 1.8, foot[1] - 6);
  ctx.stroke();
  ctx.restore();
}

function drawFoot(ctx, foot, color) {
  ctx.save();
  ctx.translate(foot[0], foot[1] - 4.2);
  ctx.rotate(0.035);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, -2.4);
  ctx.lineTo(9, -2.8);
  ctx.quadraticCurveTo(15.5, -1.2, 15.5, 2);
  ctx.quadraticCurveTo(10.4, 4.2, 6.8, 2.6);
  ctx.quadraticCurveTo(3.4, 5.6, -1.2, 3.2);
  ctx.quadraticCurveTo(-5.4, 5.4, -8.6, 2.8);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#3c2a18';
  ctx.lineWidth = 2.1;
  ctx.stroke();
  ctx.strokeStyle = rgba('#6c4a1e', 0.5);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(1, -0.6);
  ctx.lineTo(8, -0.8);
  ctx.moveTo(2, 1.2);
  ctx.lineTo(10.5, 1.4);
  ctx.stroke();
  ctx.restore();
}

function drawBasket(ctx, t, accent) {
  ctx.save();
  // 背带连接到车把
  ctx.strokeStyle = '#5c4630';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(66, -147);
  ctx.lineTo(58, -177);
  ctx.stroke();

  // 篮中花草
  const flowers = [
    [85, -184, 10, '#ffd36f'],
    [99, -195, 8, '#ffe9bd'],
    [111, -178, 9, '#f3a79f'],
    [94, -173, 7, '#ffd36f'],
  ];
  for (let i = 0; i < 3; i += 1) {
    const fx = [85, 99, 110][i];
    const fy = [ -180, -190, -174][i];
    ctx.strokeStyle = '#4d7a55';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(88 + i * 7, -140);
    ctx.quadraticCurveTo(86 + i * 8 + Math.sin(t * 1.4 + i) * 2, -158, fx, fy + 6);
    ctx.stroke();
    // 叶片
    ctx.save();
    ctx.translate(fx - 2, fy + 14);
    ctx.rotate(-0.7);
    ctx.fillStyle = '#6d9d63';
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 3.4, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(fx + 3, fy + 21);
    ctx.rotate(0.62);
    ctx.fillStyle = '#599160';
    ctx.beginPath();
    ctx.ellipse(0, 0, 6.4, 2.8, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  for (const [fx, fy, fr, col] of flowers) {
    ctx.fillStyle = col;
    for (let k = 0; k < 5; k += 1) {
      const a = (k / 5) * TAU + fx * 0.02;
      ctx.beginPath();
      ctx.arc(fx + Math.cos(a) * fr * 0.42, fy + Math.sin(a) * fr * 0.4, fr * 0.42, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#d6883c';
    ctx.beginPath();
    ctx.arc(fx, fy, fr * 0.23, 0, TAU);
    ctx.fill();
  }

  // 藤篮本体
  const basketPath = () => {
    ctx.beginPath();
    ctx.moveTo(64, -148);
    ctx.lineTo(118, -150);
    ctx.quadraticCurveTo(116, -124, 109, -105);
    ctx.lineTo(75, -103);
    ctx.quadraticCurveTo(67, -123, 64, -148);
    ctx.closePath();
  };
  basketPath();
  ctx.fillStyle = linearGradient(ctx, 64, 0, 118, 0, [
    [0, '#e5ba76'],
    [0.45, '#c28d50'],
    [1, '#8e5d34'],
  ]);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  // 编织纹
  ctx.save();
  basketPath();
  ctx.clip();
  ctx.strokeStyle = rgba('#6d4523', 0.55);
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 6; i += 1) {
    const yy = -143 + i * 7.2;
    ctx.beginPath();
    ctx.moveTo(62, yy);
    ctx.quadraticCurveTo(90, yy + 2.6, 121, yy - 1);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#f3d6a0', 0.44);
  for (let i = 0; i < 9; i += 1) {
    const xx = 69 + i * 6.3;
    ctx.beginPath();
    ctx.moveTo(xx, -150);
    ctx.quadraticCurveTo(xx + 1.5, -124, xx + 1, -101);
    ctx.stroke();
  }
  ctx.restore();
  // 篮口
  ctx.beginPath();
  ctx.moveTo(61, -151);
  ctx.quadraticCurveTo(89, -145, 121, -152);
  ctx.lineTo(120, -145.5);
  ctx.quadraticCurveTo(90, -138.4, 62, -144.6);
  ctx.closePath();
  ctx.fillStyle = '#f0cd90';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.strokeStyle = rgba(accent, 0.9);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(66, -146.6);
  ctx.quadraticCurveTo(90, -141.6, 117, -146.4);
  ctx.stroke();
  ctx.restore();
}

function drawTail(ctx) {
  const shapes = [
    [[-48, -170], [-88, -186], [-110, -178], [-86, -164], [-54, -158]],
    [[-54, -158], [-88, -162], [-109, -152], [-84, -146], [-50, -142]],
    [[-50, -142], [-78, -138], [-95, -126], [-74, -124], [-44, -134]],
  ];
  ctx.save();
  ctx.lineJoin = 'round';
  for (let i = 0; i < shapes.length; i += 1) {
    const [a, b, c, d, e] = shapes[i];
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.quadraticCurveTo(b[0], b[1], c[0], c[1]);
    ctx.quadraticCurveTo(d[0], d[1], e[0], e[1]);
    ctx.closePath();
    ctx.fillStyle = linearGradient(ctx, -100, 0, -42, 0, [[0, '#7f8882'], [0.2, '#e7dcc7'], [1, '#f6ecd8']]);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.stroke();
    // 深色羽尖
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.quadraticCurveTo(b[0], b[1], c[0], c[1]);
    ctx.strokeStyle = rgba('#46524f', 0.82);
    ctx.lineWidth = 4.4;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawBody(ctx, accent) {
  ctx.save();
  const bodyGrad = ctx.createRadialGradient(-28, -184, 8, -14, -160, 82);
  bodyGrad.addColorStop(0, '#fffdf5');
  bodyGrad.addColorStop(0.4, '#f8eedb');
  bodyGrad.addColorStop(0.78, '#eadbc0');
  bodyGrad.addColorStop(1, '#d3c09f');
  ctx.beginPath();
  ctx.ellipse(-12, -159, 55, 43, -0.16, 0, TAU);
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // 腹部暖影
  softEllipse(ctx, 6, -140, 34, 20, '#c39b6c', 0.22);
  // 羽毛碎线
  ctx.strokeStyle = rgba('#9f876b', 0.4);
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.arc(-18 - i * 5, -145 + i * 3, 10 + i * 2, 0.25, 1.15);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWing(ctx, t) {
  ctx.save();
  const g = linearGradient(ctx, -64, -184, 22, -128, [
    [0, '#fdf6e9'],
    [0.5, '#f2e5cf'],
    [1, '#d6c3a3'],
  ]);
  ctx.beginPath();
  ctx.moveTo(20, -174);
  ctx.bezierCurveTo(2, -191, -32, -194, -57, -180);
  ctx.bezierCurveTo(-76, -170, -75, -157, -61, -148);
  ctx.bezierCurveTo(-54, -135, -36, -127, -17, -129);
  ctx.bezierCurveTo(4, -132, 21, -147, 27, -161);
  ctx.bezierCurveTo(29, -167, 27, -172, 20, -174);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.9;
  ctx.stroke();

  // 飞羽暗部
  const tips = [
    [[-56, -147], [-74, -142], [-77, -132], [-62, -134], [-48, -140]],
    [[-46, -136], [-64, -128], [-67, -118], [-51, -123], [-36, -131]],
  ];
  for (const [a, b, c, d, e] of tips) {
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.quadraticCurveTo(b[0], b[1], c[0], c[1]);
    ctx.quadraticCurveTo(d[0], d[1], e[0], e[1]);
    ctx.closePath();
    ctx.fillStyle = rgba('#5a6560', 0.78);
    ctx.fill();
    ctx.strokeStyle = rgba('#313b38', 0.7);
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // 覆羽层次
  ctx.strokeStyle = rgba('#8a7359', 0.52);
  ctx.lineWidth = 1.7;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(-40 + i * 14, -170 + i * 2);
    ctx.quadraticCurveTo(-34 + i * 13, -152 + i * 2, -16 + i * 12, -140 + i * 2.2);
    ctx.stroke();
  }
  // 翼尖高光
  ctx.strokeStyle = rgba('#fff8ea', 0.6);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-42, -178);
  ctx.quadraticCurveTo(-10, -186, 14, -172);
  ctx.stroke();
  // 轻微呼吸起伏
  ctx.restore();
}

function drawNeckAndHead(ctx, phi, t) {
  ctx.save();
  // 颈部
  const neckGrad = linearGradient(ctx, 0, -255, 52, -165, [
    [0, '#fff9ee'],
    [0.45, '#f5ead6'],
    [1, '#dcc9a8'],
  ]);
  ctx.beginPath();
  ctx.moveTo(0, -174);
  ctx.bezierCurveTo(22, -187, 24, -212, 32, -232);
  ctx.bezierCurveTo(36, -244, 42, -250, 52, -251);
  ctx.lineTo(64, -244);
  ctx.bezierCurveTo(70, -231, 64, -208, 50, -190);
  ctx.bezierCurveTo(42, -176, 28, -161, 12, -158);
  ctx.closePath();
  ctx.fillStyle = neckGrad;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.1;
  ctx.stroke();
  // 颈部阴影
  ctx.beginPath();
  ctx.moveTo(42, -208);
  ctx.quadraticCurveTo(52, -193, 42, -176);
  ctx.strokeStyle = rgba('#a68b6a', 0.32);
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.stroke();

  // 后脑冠羽
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(38 - i * 3, -256 + i * 2);
    ctx.quadraticCurveTo(26 - i * 4, -266 + i * 3, 18 - i * 2, -258 + i * 4);
    ctx.quadraticCurveTo(28 - i * 2, -254 + i * 2, 38 - i * 3, -250 + i * 2);
    ctx.closePath();
    ctx.fillStyle = i === 0 ? '#f9efdd' : '#ecdfc9';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  // 头
  const headGrad = ctx.createRadialGradient(48, -252, 4, 54, -244, 30);
  headGrad.addColorStop(0, '#fffdf6');
  headGrad.addColorStop(0.58, '#f8eedb');
  headGrad.addColorStop(1, '#ddcaa9');
  ctx.beginPath();
  ctx.ellipse(54, -244, 24, 20.5, 0.06, 0, TAU);
  ctx.fillStyle = headGrad;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.1;
  ctx.stroke();

  // 喉囊：随踩踏轻轻晃动
  const sag = Math.sin(phi * 2 + 0.4) * 2.4;
  ctx.beginPath();
  ctx.moveTo(66, -239);
  ctx.bezierCurveTo(88, -239 + sag * 0.2, 118, -232, 148, -214);
  ctx.bezierCurveTo(142, -198 + sag * 0.5, 122, -185 + sag, 102, -185 + sag);
  ctx.bezierCurveTo(82, -185 + sag, 68, -206, 66, -239);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, 96, -242, 104, -178, [
    [0, '#ffd27a'],
    [0.35, '#fbb45b'],
    [0.7, '#ef8e4b'],
    [1, '#d96f43'],
  ]);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.9;
  ctx.stroke();
  // 喉囊透光与褶纹
  softEllipse(ctx, 108, -207 + sag * 0.6, 26, 16, '#ffe2a8', 0.36);
  ctx.strokeStyle = rgba('#b25c34', 0.5);
  ctx.lineWidth = 1.7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(84, -222);
  ctx.quadraticCurveTo(100, -207 + sag * 0.6, 126, -201 + sag * 0.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(86, -208);
  ctx.quadraticCurveTo(102, -194 + sag * 0.7, 122, -190 + sag * 0.6);
  ctx.stroke();
  ctx.strokeStyle = rgba('#fff2cc', 0.45);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(80, -231);
  ctx.quadraticCurveTo(94, -223, 110, -218);
  ctx.stroke();

  // 小鱼尾，从喉囊里悄悄探出来
  ctx.save();
  ctx.translate(137, -203 + sag * 0.5);
  ctx.rotate(0.5 + Math.sin(t * 7.2) * 0.18);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(5, -8, 11, -10);
  ctx.quadraticCurveTo(8, -5, 9, 0);
  ctx.quadraticCurveTo(8, 5, 12, 10);
  ctx.quadraticCurveTo(4, 8, 0, 0);
  ctx.closePath();
  ctx.fillStyle = '#a9d9e1';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.strokeStyle = rgba('#eafcff', 0.7);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(2, -1);
  ctx.lineTo(8, -6);
  ctx.stroke();
  ctx.restore();

  // 上喙
  ctx.beginPath();
  ctx.moveTo(70, -252);
  ctx.bezierCurveTo(98, -252, 127, -239, 153, -217);
  ctx.quadraticCurveTo(158, -213, 151, -210);
  ctx.bezierCurveTo(121, -224, 96, -233, 67, -236);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, 68, -252, 152, -212, [
    [0, '#ffe5a0'],
    [0.4, '#ffc35f'],
    [0.8, '#f19a39'],
    [1, '#dd7d2c'],
  ]);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.9;
  ctx.stroke();
  // 喙尖小钩与高光
  ctx.beginPath();
  ctx.moveTo(151, -210);
  ctx.quadraticCurveTo(156, -207, 152, -203);
  ctx.quadraticCurveTo(149, -207, 146, -210);
  ctx.fillStyle = '#d87428';
  ctx.fill();
  ctx.strokeStyle = rgba('#fff3c8', 0.55);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(78, -246);
  ctx.bezierCurveTo(104, -243, 126, -232, 143, -219);
  ctx.stroke();
  // 鼻孔
  ctx.strokeStyle = rgba('#7c4a1d', 0.65);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(84, -242);
  ctx.lineTo(92, -240);
  ctx.stroke();

  // 眼睛
  ctx.beginPath();
  ctx.arc(57, -249, 4.2, 0, TAU);
  ctx.fillStyle = '#151d1c';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(58.3, -250.5, 1.35, 0, TAU);
  ctx.fillStyle = '#fffaf0';
  ctx.fill();
  ctx.strokeStyle = rgba('#2b1f18', 0.72);
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(51, -256);
  ctx.quadraticCurveTo(56, -259, 63, -256);
  ctx.stroke();
  // 腮红
  softEllipse(ctx, 48, -236, 8, 5, '#f1a48e', 0.32);
  ctx.restore();
}

function drawScarfRibbons(ctx, t, accent, bob) {
  const light = mixHex(accent, '#fff4d9', 0.42);
  const dark = mixHex(accent, '#3a1d1b', 0.4);
  const ribbon = (start, len, width, amp, phase, lift, alpha = 1) => {
    const n = 18;
    const top = [];
    const bot = [];
    const center = [];
    for (let i = 0; i <= n; i += 1) {
      const k = i / n;
      const x = start[0] - k * len;
      const wave = Math.sin(t * 6.1 - k * 4.8 + phase);
      const y = start[1] - lift * k - 4 * k * k + wave * amp * (0.18 + 0.82 * k);
      const w = width * (1 - k * 0.68) * 0.5;
      center.push([x, y]);
      top.push([x, y - w]);
      bot.push([x, y + w]);
    }
    const end = center[n];
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(top[0][0], top[0][1]);
    for (let i = 1; i < top.length; i += 1) ctx.lineTo(top[i][0], top[i][1]);
    ctx.lineTo(end[0] + len * 0.085, end[1]);
    for (let i = bot.length - 1; i >= 0; i -= 1) ctx.lineTo(bot[i][0], bot[i][1]);
    ctx.closePath();
    ctx.fillStyle = linearGradient(ctx, start[0], 0, start[0] - len, 0, [
      [0, light],
      [0.3, accent],
      [0.78, accent],
      [1, dark],
    ]);
    ctx.fill();
    ctx.strokeStyle = rgba(INK, 0.82);
    ctx.lineWidth = 1.9;
    ctx.lineJoin = 'round';
    ctx.stroke();
    // 随风起伏的中缝亮线
    ctx.beginPath();
    for (let i = 0; i <= n; i += 1) {
      const k = i / n;
      const px = center[i][0];
      const py = center[i][1] - 1.2;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = rgba('#fff6e0', 0.36);
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    ctx.stroke();
    // 末端一撮流苏
    ctx.strokeStyle = rgba(dark, 0.7);
    ctx.lineWidth = 1.2;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(end[0] + len * 0.085, end[1] + i * 2.2);
      ctx.lineTo(end[0] - 5, end[1] + i * 4.2 + Math.sin(t * 6 + i) * 1.8);
      ctx.stroke();
    }
    ctx.restore();
  };
  ctx.save();
  ribbon([17, -198 + bob], 86, 13, 8.5, 2.1, 12, 0.96);
  ribbon([16, -205 + bob], 112, 17, 10, 0, 22, 1);
  ctx.restore();
}

function drawScarfBand(ctx, accent, bob) {
  const light = mixHex(accent, '#fff4d9', 0.42);
  const dark = mixHex(accent, '#3a1d1b', 0.4);
  ctx.save();
  // 绕颈的一圈
  ctx.beginPath();
  ctx.moveTo(10, -209 + bob);
  ctx.quadraticCurveTo(32, -195 + bob, 59, -201 + bob);
  ctx.lineTo(64, -190 + bob);
  ctx.quadraticCurveTo(35, -182 + bob, 7, -197 + bob);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, 8, -210 + bob, 62, -185 + bob, [
    [0, light],
    [0.45, accent],
    [1, dark],
  ]);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.stroke();
  ctx.strokeStyle = rgba('#fff2d5', 0.36);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(14, -205 + bob);
  ctx.quadraticCurveTo(33, -193 + bob, 55, -196 + bob);
  ctx.stroke();

  // 结
  ctx.beginPath();
  ctx.ellipse(12, -201 + bob, 8.6, 9.6, -0.35, 0, TAU);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(10, -204 + bob, 3.2, 4, -0.4, 0, TAU);
  ctx.fillStyle = rgba('#fff5df', 0.4);
  ctx.fill();
  ctx.restore();
}

function drawDust(ctx, t) {
  ctx.save();
  for (let i = 0; i < 6; i += 1) {
    const phase = (t * 1.05 + i / 6) % 1;
    const px = -104 - phase * 115;
    const py = -8 - Math.sin(phase * Math.PI) * 14;
    const rr = (5 + phase * 12) * (1 - phase * 0.2);
    softEllipse(ctx, px, py, rr * 1.4, rr * 0.75, '#efd0a0', 0.2 * (1 - phase));
  }
  ctx.restore();
}

/**
 * 画一只骑单车的鹈鹕。原点在车底地面，x 向右、y 向下。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} baseY
 * @param {number} scale
 * @param {number} t
 * @param {string} accent 围巾与车架的主色
 */
export function drawPelican(ctx, x, baseY, scale, t, accent) {
  const phi = t * 4.2;
  const bob = Math.sin(phi * 2 + 0.2) * 1.8;

  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(scale, scale);

  // 落影
  softEllipse(ctx, -4, 9, 158, 14, '#07110f', 0.5);
  softEllipse(ctx, -84, 6, 52, 7, '#07110f', 0.32);
  softEllipse(ctx, 82, 6, 52, 7, '#07110f', 0.32);

  drawDust(ctx, t);

  const wheelAngle = t * 5.8 + 0.2;
  drawWheel(ctx, REAR[0], REAR[1], wheelAngle, accent);
  drawWheel(ctx, FRONT[0], FRONT[1], wheelAngle, accent);
  drawFenders(ctx, accent);

  const farPedal = [CRANK[0] + 21 * Math.cos(phi + Math.PI), CRANK[1] + 21 * Math.sin(phi + Math.PI)];
  drawLeg(ctx, [14, -123 + bob], farPedal, '#c9862e', '#352515', 7.1);
  drawFoot(ctx, farPedal, '#c9862e');

  drawFrame(ctx, accent);
  drawDrivetrain(ctx, phi);

  // 围巾向后飘在身体之后
  drawScarfRibbons(ctx, t, accent, bob);

  // 鹈鹕身体
  ctx.save();
  ctx.translate(0, bob);
  drawTail(ctx);
  drawBody(ctx, accent);
  drawWing(ctx, t);
  drawNeckAndHead(ctx, phi, t);
  ctx.restore();

  // 近侧腿
  const nearPedal = [CRANK[0] + 21 * Math.cos(phi), CRANK[1] + 21 * Math.sin(phi)];
  drawLeg(ctx, [-4, -123 + bob], nearPedal, '#e9a13a', '#3a2916', 7.6);
  drawFoot(ctx, nearPedal, '#e9a13a');

  // 车把与藤篮
  drawBasket(ctx, t, accent);

  // 围巾绕颈与结
  drawScarfBand(ctx, accent, bob);

  ctx.restore();
}
