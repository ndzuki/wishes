// 纯 Canvas 2D 程序化矢量精灵绘制：鹈鹕主角、对手帮派、警犬摩托、民用车辆、路边景物与背景

import { CANVAS_W, CANVAS_H } from './config.js';

export function drawBackground(ctx, track, skyOffset, hillOffset) {
  const pal = track.palette;
  const horizon = CANVAS_H * 0.52;

  // 渐变天空
  const grad = ctx.createLinearGradient(0, 0, 0, horizon);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(0.58, pal.skyMid);
  grad.addColorStop(1, pal.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, horizon + 12);

  // 复古落日 / 霓虹大圆月
  const sunX = CANVAS_W * 0.5 - skyOffset * 180;
  const sunY = horizon - 88;
  const sunR = 76;
  ctx.save();
  ctx.fillStyle = pal.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();
  // 复古条纹切割
  ctx.fillStyle = pal.skyMid;
  for (let i = 0; i < 5; i++) {
    const sy = sunY + 18 + i * 12;
    ctx.fillRect(sunX - sunR, sy, sunR * 2, 3 + i * 0.7);
  }
  ctx.restore();

  // 午夜赛道的星空
  if (pal.propStyle === 'neon') {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    for (let i = 0; i < 42; i++) {
      const sx = ((i * 197 + skyOffset * 90) % CANVAS_W + CANVAS_W) % CANVAS_W;
      const sy = (i * 53) % (horizon - 60);
      ctx.fillRect(sx, sy, (i % 3 === 0) ? 2.5 : 1.5, (i % 3 === 0) ? 2.5 : 1.5);
    }
  }

  // 远山剪影
  drawMountainLayer(ctx, pal.mountainFar, horizon, 115, skyOffset * 260, 0.0042, 3.1);
  drawMountainLayer(ctx, pal.mountainNear, horizon + 6, 72, hillOffset * 420, 0.0068, 1.4);
}

function drawMountainLayer(ctx, color, baseY, amp, offset, freq, phase) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, baseY + 20);
  for (let x = 0; x <= CANVAS_W; x += 24) {
    const n = (x + offset) * freq;
    const y = baseY - Math.abs(Math.sin(n + phase) * amp * 0.65 + Math.cos(n * 2.1) * amp * 0.35);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(CANVAS_W, baseY + 20);
  ctx.closePath();
  ctx.fill();
}

export function drawPolygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

export function drawRoadFeature(ctx, feature, x, y, roadW, clipY) {
  if (y >= clipY) return;
  const w = Math.max(8, roadW * 0.14);
  const h = Math.max(4, roadW * 0.045);

  ctx.save();
  if (feature === 'nitro') {
    // 霓虹加速带
    ctx.fillStyle = '#2de2e6';
    ctx.beginPath();
    ctx.moveTo(x - w * 0.5, y);
    ctx.lineTo(x + w * 0.5, y);
    ctx.lineTo(x + w * 0.35, y - h);
    ctx.lineTo(x - w * 0.35, y - h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(x - w * 0.16, y - h * 0.72, w * 0.32, h * 0.28);
  } else if (feature === 'oil') {
    // 黑色反光油污
    ctx.fillStyle = '#12101a';
    ctx.beginPath();
    ctx.ellipse(x, y - h * 0.25, w * 0.6, h * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7b61ff';
    ctx.lineWidth = Math.max(1, w * 0.04);
    ctx.stroke();
  } else if (feature === 'crate') {
    // 武器补给箱
    const s = Math.max(10, roadW * 0.075);
    ctx.fillStyle = '#ff9f1c';
    ctx.fillRect(x - s * 0.5, y - s, s, s);
    ctx.strokeStyle = '#1c1208';
    ctx.lineWidth = Math.max(1.5, s * 0.08);
    ctx.strokeRect(x - s * 0.5, y - s, s, s);
    ctx.fillStyle = '#fff';
    ctx.font = `900 ${Math.max(8, Math.floor(s * 0.65))}px Impact, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('?', x, y - s * 0.24);
  }
  ctx.restore();
}

export function drawProp(ctx, prop, x, y, scale, clipY) {
  const s = scale * 920 * prop.scale;
  if (s < 4 || y - s * 1.4 > clipY) return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, CANVAS_W, clipY);
  ctx.clip();

  if (prop.kind === 'palm') {
    // 棕榈树
    ctx.strokeStyle = '#6b4226';
    ctx.lineWidth = Math.max(2, s * 0.09);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + s * 0.12, y - s * 0.55, x + s * 0.05, y - s * 1.15);
    ctx.stroke();

    const tx = x + s * 0.05;
    const ty = y - s * 1.15;
    ctx.fillStyle = '#2b9348';
    const angles = [-2.5, -1.9, -1.1, -0.4, 0.2, 0.8];
    for (const a of angles) {
      ctx.beginPath();
      ctx.ellipse(tx + Math.cos(a) * s * 0.28, ty + Math.sin(a) * s * 0.18, s * 0.3, s * 0.07, a, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (prop.kind === 'cactus') {
    // 仙人掌
    const w = s * 0.16;
    ctx.fillStyle = '#2d6a4f';
    ctx.fillRect(x - w * 0.5, y - s * 0.9, w, s * 0.9);
    ctx.fillRect(x - w * 1.6, y - s * 0.62, w * 1.2, w * 0.7);
    ctx.fillRect(x - w * 1.6, y - s * 0.82, w * 0.7, s * 0.25);
    ctx.fillRect(x + w * 0.4, y - s * 0.5, w * 1.2, w * 0.7);
    ctx.fillRect(x + w * 0.95, y - s * 0.74, w * 0.7, s * 0.3);
  } else if (prop.kind === 'rock') {
    ctx.fillStyle = '#8c3b2b';
    ctx.beginPath();
    ctx.moveTo(x - s * 0.48, y);
    ctx.lineTo(x - s * 0.26, y - s * 0.55);
    ctx.lineTo(x + s * 0.18, y - s * 0.64);
    ctx.lineTo(x + s * 0.48, y);
    ctx.closePath();
    ctx.fill();
  } else if (prop.kind === 'neonpost') {
    // 霓虹路灯柱
    ctx.fillStyle = '#2c2c44';
    ctx.fillRect(x - s * 0.04, y - s * 1.25, s * 0.08, s * 1.25);
    ctx.fillStyle = '#2de2e6';
    ctx.fillRect(x - s * 0.26, y - s * 1.28, s * 0.52, s * 0.09);
    ctx.fillStyle = 'rgba(45, 226, 230, 0.22)';
    ctx.beginPath();
    ctx.arc(x, y - s * 1.22, s * 0.32, 0, Math.PI * 2);
    ctx.fill();
  } else if (prop.kind === 'billboard') {
    ctx.fillStyle = '#333';
    ctx.fillRect(x - s * 0.4, y - s * 0.5, s * 0.07, s * 0.5);
    ctx.fillRect(x + s * 0.33, y - s * 0.5, s * 0.07, s * 0.5);
    ctx.fillStyle = '#ff5a1f';
    ctx.fillRect(x - s * 0.58, y - s * 1.05, s * 1.16, s * 0.58);
    ctx.strokeStyle = '#ffc43d';
    ctx.lineWidth = Math.max(1.5, s * 0.04);
    ctx.strokeRect(x - s * 0.58, y - s * 1.05, s * 1.16, s * 0.58);
  } else {
    // 公路警告牌
    ctx.fillStyle = '#666';
    ctx.fillRect(x - s * 0.03, y - s * 0.72, s * 0.06, s * 0.72);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.96);
    ctx.lineTo(x + s * 0.22, y - s * 0.72);
    ctx.lineTo(x, y - s * 0.48);
    ctx.lineTo(x - s * 0.22, y - s * 0.72);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

export function drawTrafficCar(ctx, car, x, y, scale, clipY) {
  const w = scale * 920 * car.widthFactor;
  const h = w * car.heightRatio;
  if (w < 6 || y - h > clipY) return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, CANVAS_W, clipY);
  ctx.clip();

  // 阴影
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.fillRect(x - w * 0.54, y - h * 0.08, w * 1.08, h * 0.14);

  // 轮胎
  ctx.fillStyle = '#141418';
  ctx.fillRect(x - w * 0.48, y - h * 0.28, w * 0.18, h * 0.28);
  ctx.fillRect(x + w * 0.30, y - h * 0.28, w * 0.18, h * 0.28);

  // 车身
  ctx.fillStyle = car.color;
  ctx.fillRect(x - w * 0.5, y - h * 0.68, w, h * 0.48);

  // 车顶/货厢
  ctx.fillStyle = car.roofColor;
  ctx.fillRect(x - w * 0.38, y - h, w * 0.76, h * 0.36);

  // 后窗
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(x - w * 0.3, y - h * 0.92, w * 0.6, h * 0.22);

  // 尾灯
  ctx.fillStyle = '#ff2e55';
  ctx.fillRect(x - w * 0.46, y - h * 0.56, w * 0.16, h * 0.12);
  ctx.fillRect(x + w * 0.30, y - h * 0.56, w * 0.16, h * 0.12);

  ctx.restore();
}

export function drawRivalBike(ctx, rival, x, y, scale, clipY, time) {
  const s = scale * 700;
  if (s < 5 || y - s * 1.2 > clipY) return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, CANVAS_W, clipY);
  ctx.clip();

  ctx.translate(x, y);

  // 摔车翻滚动画
  if (rival.state === 'wrecked') {
    ctx.rotate(rival.spinAngle);
    ctx.globalAlpha = Math.max(0.25, 1 - rival.wreckTimer * 0.45);
  } else {
    ctx.rotate(rival.lean * 0.22);
  }

  // 地面阴影
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.28, s * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();

  // 后轮胎
  ctx.fillStyle = '#15151a';
  ctx.fillRect(-s * 0.1, -s * 0.4, s * 0.2, s * 0.4);

  // 摩托车身
  ctx.fillStyle = rival.isPolice ? '#1e293b' : rival.type.bikeColor;
  ctx.beginPath();
  ctx.moveTo(-s * 0.2, -s * 0.24);
  ctx.lineTo(-s * 0.14, -s * 0.62);
  ctx.lineTo(s * 0.14, -s * 0.62);
  ctx.lineTo(s * 0.2, -s * 0.24);
  ctx.closePath();
  ctx.fill();

  // 警犬摩托闪烁红蓝警灯
  if (rival.isPolice) {
    const flash = Math.floor(time * 12) % 2 === 0;
    ctx.fillStyle = flash ? '#ff2e55' : '#2de2e6';
    ctx.fillRect(-s * 0.18, -s * 0.68, s * 0.14, s * 0.09);
    ctx.fillStyle = flash ? '#2de2e6' : '#ff2e55';
    ctx.fillRect(s * 0.04, -s * 0.68, s * 0.14, s * 0.09);
  }

  // 骑手夹克
  ctx.fillStyle = rival.isPolice ? '#0f172a' : rival.type.jacketColor;
  ctx.fillRect(-s * 0.17, -s * 0.92, s * 0.34, s * 0.34);

  // 骑手头部（动物帮派区分）
  ctx.fillStyle = rival.isPolice ? '#d4a373' : rival.type.accentColor;
  ctx.beginPath();
  ctx.arc(0, -s * 1.03, s * 0.14, 0, Math.PI * 2);
  ctx.fill();

  // 警帽或头盔条纹
  ctx.fillStyle = rival.isPolice ? '#1d4ed8' : '#111';
  ctx.fillRect(-s * 0.15, -s * 1.15, s * 0.3, s * 0.07);

  // 攻击中挥棒
  if (rival.attackTimer > 0) {
    const dir = rival.attackDir || 1;
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = Math.max(2, s * 0.06);
    ctx.beginPath();
    ctx.moveTo(dir * s * 0.12, -s * 0.8);
    ctx.lineTo(dir * s * 0.52, -s * 0.64);
    ctx.stroke();
  }

  // 血条（受伤时显示）
  if (rival.state === 'racing' && rival.hp < rival.maxHp && s > 22) {
    const bw = s * 0.56;
    const bh = Math.max(3, s * 0.05);
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(-bw * 0.5, -s * 1.28, bw, bh);
    ctx.fillStyle = '#ff2e55';
    ctx.fillRect(-bw * 0.5, -s * 1.28, bw * Math.max(0, rival.hp / rival.maxHp), bh);
  }

  ctx.restore();
}

export function drawPelicanPlayer(ctx, player, time) {
  const cx = CANVAS_W * 0.5 + player.visualOffsetX;
  const cy = CANVAS_H - 36 + Math.sin(time * 28) * (player.speed > 500 ? 2.5 : 0.6);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(player.lean * 0.24);

  // 氮气喷射蓝紫尾焰
  if (player.nitroActive) {
    const flameH = 42 + Math.sin(time * 60) * 14;
    for (const ex of [-34, 34]) {
      const grad = ctx.createLinearGradient(ex, -20, ex, flameH);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, '#2de2e6');
      grad.addColorStop(1, 'rgba(123, 97, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ex - 10, -24);
      ctx.lineTo(ex + 10, -24);
      ctx.lineTo(ex, flameH);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 地面投影
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 62, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // 宽后胎
  ctx.fillStyle = '#15151a';
  ctx.fillRect(-24, -84, 48, 84);
  ctx.fillStyle = '#2c2c38';
  ctx.fillRect(-14, -82, 28, 80);

  // 双排气管
  ctx.fillStyle = '#9aa5b1';
  ctx.fillRect(-44, -52, 14, 34);
  ctx.fillRect(30, -52, 14, 34);

  // 暴走重机车身（烈焰橙黑）
  ctx.fillStyle = '#ff5a1f';
  ctx.beginPath();
  ctx.moveTo(-42, -46);
  ctx.lineTo(-30, -128);
  ctx.lineTo(30, -128);
  ctx.lineTo(42, -46);
  ctx.closePath();
  ctx.fill();

  // 尾灯
  ctx.fillStyle = player.braking ? '#ff1e42' : '#b81d38';
  ctx.fillRect(-20, -104, 40, 14);
  if (player.braking) {
    ctx.fillStyle = 'rgba(255, 46, 85, 0.45)';
    ctx.beginPath();
    ctx.arc(0, -97, 30, 0, Math.PI * 2);
    ctx.fill();
  }

  // 车把
  ctx.strokeStyle = '#d9e3f0';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-58, -138);
  ctx.lineTo(58, -138);
  ctx.stroke();

  // 鹈鹕主角：黑色重机皮夹克
  ctx.fillStyle = '#1c1b24';
  ctx.beginPath();
  ctx.moveTo(-36, -122);
  ctx.lineTo(-42, -184);
  ctx.lineTo(42, -184);
  ctx.lineTo(36, -122);
  ctx.closePath();
  ctx.fill();

  // 皮夹克背后金色骷髅/羽翼徽章
  ctx.fillStyle = '#ffc43d';
  ctx.beginPath();
  ctx.moveTo(0, -172);
  ctx.lineTo(14, -152);
  ctx.lineTo(0, -138);
  ctx.lineTo(-14, -152);
  ctx.closePath();
  ctx.fill();

  // 随风飘扬的红围巾
  const scarfWave = Math.sin(time * 22) * 14 - player.lean * 22;
  ctx.strokeStyle = '#ff2e55';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(4, -182);
  ctx.quadraticCurveTo(28 + scarfWave * 0.5, -190, 56 + scarfWave, -168 + Math.cos(time * 20) * 8);
  ctx.stroke();

  // 鹈鹕白色羽毛脖子与头部
  ctx.fillStyle = '#f8f9fa';
  ctx.beginPath();
  ctx.arc(0, -206, 26, 0, Math.PI * 2);
  ctx.fill();

  // 标志性巨大橙黄鹈鹕喙（带喉囊，朝向转向侧）
  const beakDir = player.attackTimer > 0 ? player.attackDir : (player.lean >= -0.05 ? 1 : -1);
  ctx.fillStyle = '#ff9f1c';
  ctx.beginPath();
  ctx.moveTo(beakDir * 14, -214);
  ctx.lineTo(beakDir * 66, -202);
  ctx.lineTo(beakDir * 54, -184);
  ctx.quadraticCurveTo(beakDir * 30, -176, beakDir * 12, -192);
  ctx.closePath();
  ctx.fill();

  // 飞行员墨镜
  ctx.fillStyle = '#0b090a';
  ctx.fillRect(-18, -214, 36, 10);
  ctx.fillStyle = '#2de2e6';
  ctx.fillRect(-15, -212, 12, 5);
  ctx.fillRect(3, -212, 12, 5);

  // 近战攻击挥击特效（铁链 / 撬棍 / 咸鱼 / 巨喙）
  if (player.attackTimer > 0) {
    const dir = player.attackDir;
    const progress = 1 - player.attackTimer / player.attackDuration;
    const swingAngle = (-1.1 + progress * 2.2) * dir;

    ctx.save();
    ctx.translate(dir * 34, -162);
    ctx.rotate(swingAngle);

    // 挥击残影弧线
    ctx.strokeStyle = player.weapon.color;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(dir * 96, -12);
    ctx.stroke();

    // 武器头端特写
    if (player.weapon.id === 'fish') {
      ctx.fillStyle = '#5be7ff';
      ctx.beginPath();
      ctx.ellipse(dir * 86, -12, 26, 11, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (player.weapon.id === 'crowbar') {
      ctx.strokeStyle = '#ff3b5c';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(dir * 84, -12);
      ctx.lineTo(dir * 102, -26);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(dir * 94, -12, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  ctx.restore();
}
