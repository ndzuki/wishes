/* 鹈鹕飙车 —— 比赛中的 HUD：名次、进度、时速、体力、车况、提示 */
(function () {
  'use strict';
  const PP = window.PP;
  const G = PP.G;
  const HUD = (PP.HUD = {});

  function panel(ctx, x, y, w, h, r) {
    G.rr(ctx, x, y, w, h, r === undefined ? 16 : r);
    G.fill(ctx, 'rgba(10,16,40,0.6)');
  }

  function bar(ctx, x, y, w, h, frac, col) {
    G.rr(ctx, x, y, w, h, h / 2);
    G.fill(ctx, 'rgba(0,0,0,0.55)');
    if (frac > 0.01) {
      G.rr(ctx, x + 2, y + 2, Math.max(h - 4, (w - 4) * Math.min(1, frac)), h - 4, (h - 4) / 2);
      G.fill(ctx, col);
    }
  }

  function fishIcon(ctx, x, y, len, body, belly) {
    const hl = len / 2;
    G.poly(ctx, [x - hl * 0.5, y, x - hl, y - hl * 0.45, x - hl * 0.8, y, x - hl, y + hl * 0.45]);
    G.fill(ctx, body);
    G.ell(ctx, x + hl * 0.08, y, hl * 0.62, hl * 0.38);
    G.fill(ctx, body);
    G.ell(ctx, x + hl * 0.16, y + hl * 0.14, hl * 0.4, hl * 0.16);
    G.fill(ctx, belly || '#e7f5ff');
    G.ell(ctx, x + hl * 0.46, y - hl * 0.08, hl * 0.09, hl * 0.09);
    G.fill(ctx, '#ffffff');
    G.ell(ctx, x + hl * 0.48, y - hl * 0.08, hl * 0.045, hl * 0.045);
    G.fill(ctx, '#111111');
  }
  HUD.fishIcon = fishIcon;

  function speedLines(ctx, sp, t) {
    const a = Math.min(0.5, (sp - 0.5) * 0.9);
    if (a <= 0.01) return;
    ctx.strokeStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const cx = PP.W / 2;
    const cy = PP.HORIZON + 30;
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + Math.sin(i * 7.3) * 0.12;
      const ph = (t * 2.4 + i * 0.37) % 1;
      const r1 = 330 + ph * 520;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * r1 * 1.25, cy + Math.sin(ang) * r1 * 0.72);
      ctx.lineTo(cx + Math.cos(ang) * (r1 + 110) * 1.25, cy + Math.sin(ang) * (r1 + 110) * 0.72);
      ctx.stroke();
    }
  }

  HUD.draw = function (ctx, race, save, opt) {
    const W = PP.W;
    const H = PP.H;
    const p = race.player;
    const tr = race.tr;
    const t = race.t;
    const sp = p.speed / PP.REF;
    if (!opt || !opt.noFx) speedLines(ctx, sp, t);

    // 警灯边框
    let chasing = false;
    let bust = 0;
    for (const c of race.cops) {
      if (c.state === 'chase' && !c.crash) chasing = true;
      if (c.bust > bust) bust = c.bust;
    }
    if (chasing) {
      const on = Math.floor(t * 6) % 2;
      const g = ctx.createLinearGradient(0, 0, W, 0);
      g.addColorStop(0, on ? 'rgba(255,40,40,0.55)' : 'rgba(40,90,255,0.55)');
      g.addColorStop(0.12, 'rgba(0,0,0,0)');
      g.addColorStop(0.88, 'rgba(0,0,0,0)');
      g.addColorStop(1, on ? 'rgba(40,90,255,0.55)' : 'rgba(255,40,40,0.55)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }

    // ---- 名次与时间
    const place = PP.Race.place(race);
    const good = place <= race.stage.qualify;
    panel(ctx, 22, 18, 250, 104);
    G.text(ctx, String(place), 74, 74, 78, good ? '#ffe14d' : '#ffffff', { stroke: 'rgba(0,0,0,0.6)', lw: 8 });
    G.text(ctx, '/' + race.racers.length, 112, 88, 30, '#cfd8ea', { align: 'left' });
    G.text(ctx, '名次', 204, 46, 17, '#9fb0cc');
    G.text(ctx, PP.fmtTime(p.finished ? p.finishT : t), 204, 82, 26, '#ffffff');

    // ---- 进度条
    const x0 = 330;
    const x1 = 950;
    const by = 46;
    panel(ctx, 290, 18, 700, 56);
    G.text(ctx, '起点', x0 - 16, by + 1, 15, '#9fb0cc', { align: 'right' });
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    G.rr(ctx, x0, by - 5, x1 - x0, 10, 5);
    ctx.fill();
    const span = tr.finishZ - tr.startZ;
    const prog = (z) => PP.sat((z - tr.startZ) / span);
    ctx.fillStyle = '#ffd166';
    G.rr(ctx, x0, by - 5, Math.max(10, (x1 - x0) * prog(p.z)), 10, 5);
    ctx.fill();
    // 终点旗
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        ctx.fillStyle = (r + c) % 2 ? '#1b1b1b' : '#ffffff';
        ctx.fillRect(x1 + 8 + c * 7, by - 11 + r * 7, 7, 7);
      }
    }
    for (const r of race.rivals) {
      const rx = x0 + (x1 - x0) * prog(r.z);
      G.ell(ctx, rx, by + (r.seed > 50 ? -9 : 9), 4.5, 4.5);
      G.fill(ctx, r.finished ? '#8ce99a' : '#cfd8ea');
    }
    for (const c of race.cops) {
      const cx = x0 + (x1 - x0) * prog(c.z);
      G.ell(ctx, cx, by - 12, 4, 4);
      G.fill(ctx, Math.floor(t * 6) % 2 ? '#ff6b6b' : '#6b9bff');
    }
    G.ell(ctx, x0 + (x1 - x0) * prog(p.z), by, 9, 9);
    G.fill(ctx, '#ff9f1c');
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
    const left = Math.max(0, (tr.finishZ - p.z) / 230000);
    G.text(ctx, '剩余 ' + left.toFixed(1) + ' 公里', (x0 + x1) / 2, 64, 14, '#cfd8ea');

    // ---- 鱼
    panel(ctx, 1008, 18, 250, 56);
    fishIcon(ctx, 1044, 46, 40, '#4dabf7');
    const total = (save.fish || 0) + race.fish + race.bonus;
    G.text(ctx, String(total), 1072, 47, 30, '#ffffff', { align: 'left' });
    const gain = race.fish + race.bonus;
    if (gain > 0) G.text(ctx, '+' + gain, 1244, 49, 18, '#ffe14d', { align: 'right' });

    // ---- 时速（触屏上挪到左上，给虚拟按键让位）
    const oy = PP.touch ? -452 : 0;
    panel(ctx, 22, 574 + oy, 250, 124);
    const kmh = PP.Race.kmh(p.speed);
    G.text(ctx, String(kmh), 110, 624 + oy, 70, p.sprinting ? '#ffe14d' : '#ffffff', { stroke: 'rgba(0,0,0,0.5)', lw: 6 });
    G.text(ctx, 'km/h', 186, 642 + oy, 18, '#9fb0cc');
    bar(ctx, 42, 668 + oy, 210, 14, p.speed / (PP.REF * 0.9), p.sprinting ? '#ffe14d' : '#4dabf7');
    if (p.sprinting) G.text(ctx, '冲刺！', 232, 600 + oy, 18, '#ffe14d', { align: 'right' });
    else if (p.winded) G.text(ctx, '喘口气…', 232, 600 + oy, 16, '#ff9b85', { align: 'right' });

    // ---- 体力 / 车况（触屏上挪到右上）
    const ry = PP.touch ? -510 : 0;
    panel(ctx, 1000, 592 + ry, 258, 106);
    G.text(ctx, '体力', 1018, 618 + ry, 18, '#ffffff', { align: 'left' });
    const st = p.stamina / p.maxStamina;
    bar(ctx, 1070, 607 + ry, 170, 22, st, st > 0.3 ? '#8ce99a' : '#ff6b6b');
    G.text(ctx, '车况', 1018, 660 + ry, 18, '#ffffff', { align: 'left' });
    const cd = Math.max(0, p.cond) / 100;
    bar(ctx, 1070, 649 + ry, 170, 22, cd, cd > 0.45 ? '#4dabf7' : cd > 0.2 ? '#ffa94d' : '#ff6b6b');

    // ---- 提示文字
    if (race.msg) {
      const m = race.msg;
      const age = m.life - m.t;
      const k = Math.min(1, age * 8);
      const sc = 1 + (1 - k) * 0.5;
      ctx.save();
      ctx.translate(W / 2, 176);
      ctx.scale(sc, sc);
      ctx.globalAlpha = Math.min(1, m.t * 3);
      G.text(ctx, m.s, 0, 0, 44, m.c, { stroke: 'rgba(0,0,0,0.8)', lw: 9 });
      ctx.restore();
    }

    // ---- 倒计时
    if (race.state === 'count') {
      const n = Math.ceil(race.count);
      if (n >= 1 && n <= 3) {
        const f = race.count - Math.floor(race.count);
        const sc = 1 + f * 0.6;
        ctx.save();
        ctx.translate(W / 2, 330);
        ctx.scale(sc, sc);
        G.text(ctx, String(n), 0, 0, 190, '#ffe14d', { stroke: '#1b1b1b', lw: 22 });
        ctx.restore();
      }
      G.text(ctx, '准备……', W / 2, 470, 30, '#ffffff', { stroke: 'rgba(0,0,0,0.7)', lw: 6 });
    } else if (race.goT > 0) {
      ctx.save();
      ctx.translate(W / 2, 330);
      ctx.scale(1 + race.goT * 0.25, 1 + race.goT * 0.25);
      G.text(ctx, '出发！', 0, 0, 150, '#8ce99a', { stroke: '#1b1b1b', lw: 20 });
      ctx.restore();
    }

    // ---- 交警
    if (chasing) {
      G.text(ctx, '交警追捕中！', W / 2, 110, 30, Math.floor(t * 6) % 2 ? '#ff6b6b' : '#6b9bff', { stroke: 'rgba(0,0,0,0.8)', lw: 7 });
    } else if (race.copWarn > 0) {
      const a = 0.6 + 0.4 * Math.sin(t * 9);
      ctx.globalAlpha = a;
      panel(ctx, W / 2 - 230, 90, 460, 42, 21);
      G.text(ctx, '⚠ ' + PP.TXT.copWarn, W / 2, 112, 22, '#ffe14d');
      ctx.globalAlpha = 1;
    }
    if (bust > 0.02) {
      panel(ctx, W / 2 - 170, 132, 340, 54, 14);
      G.text(ctx, '逮捕中', W / 2 - 150, 160, 20, '#ff6b6b', { align: 'left' });
      bar(ctx, W / 2 - 76, 147, 230, 24, bust, '#ff6b6b');
    }

    // ---- 出招提示：旁边有人够得着时，在对应一侧亮起
    if (race.state === 'run' && !p.crash) {
      const reach = (side) => {
        for (const o of race.racers.concat(race.cops)) {
          if (o === p || o.crash) continue;
          const dx = (o.x - p.x) * side;
          if (Math.abs(o.z - p.z) < 210 && dx > 0.03 && dx < 0.68) return true;
        }
        return false;
      };
      const pulse = 0.7 + 0.3 * Math.sin(t * 12);
      for (const side of [-1, 1]) {
        if (!reach(side)) continue;
        ctx.globalAlpha = pulse;
        const cx = W / 2 + side * 250;
        panel(ctx, cx - 92, 652, 184, 40, 20);
        G.text(ctx, side < 0 ? '◀ J 啄 · K 踢' : 'J 啄 · K 踢 ▶', cx, 673, 20, '#ffe14d');
        ctx.globalAlpha = 1;
      }
    }

    // ---- 开局操作提示
    if (race.state === 'run' && race.t < 7 && !race.demo) {
      ctx.globalAlpha = Math.min(1, (7 - race.t) * 1.2);
      panel(ctx, W / 2 - 330, 598, 660, 40, 20);
      G.text(ctx, '↑ 加速   ←→ 转向   J 啄   K 踢   L 车铃   Shift 冲刺', W / 2, 619, 19, '#ffffff');
      ctx.globalAlpha = 1;
    }
  };
})();
