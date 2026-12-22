/* 鹈鹕飙车 —— 菜单界面：标题、操作说明、车铺、结算、结局、暂停
 * 按钮是「立即模式」：每帧重画并登记热区，键盘和鼠标共用同一份列表。 */
(function () {
  'use strict';
  const PP = window.PP;
  const G = PP.G;
  const W = PP.W;
  const H = PP.H;
  const UI = (PP.UI = {
    items: [], focus: 0, handler: null, tab: 'bikes', confirmReset: false,
    pointer: { x: -1, y: -1 }, moved: false, clicked: false, focusId: null, lockUntil: 0,
  });

  UI.begin = function () {
    UI.items.length = 0;
  };

  function button(ctx, id, x, y, w, h, label, opt) {
    opt = opt || {};
    const idx = UI.items.length;
    const disabled = !!opt.disabled;
    UI.items.push({ id: id, x: x, y: y, w: w, h: h, disabled: disabled });
    const f = UI.focus === idx && !disabled;
    const base = opt.color || '#2a9d8f';
    const r = opt.r === undefined ? 14 : opt.r;
    ctx.save();
    if (disabled) ctx.globalAlpha = 0.42;
    G.rr(ctx, x, y + 4, w, h, r);
    G.fill(ctx, 'rgba(0,0,0,0.35)');
    G.rr(ctx, x, y, w, h, r);
    G.fill(ctx, f ? '#ffd166' : base);
    if (f) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    G.text(ctx, label, x + w / 2, y + h / 2 + 1, opt.size || 24, f ? '#1b1b1b' : '#ffffff', {
      stroke: f ? null : 'rgba(0,0,0,0.3)', lw: 4,
    });
    ctx.restore();
    return idx;
  }
  UI.button = button;

  // 键盘导航 + 鼠标点击。在一帧的最后调用
  UI.finish = function (events) {
    let moved = false;
    const locked = performance.now() < UI.lockUntil;
    if (UI.focusId) {
      // 进入界面时把焦点放到主按钮上
      for (let i = 0; i < UI.items.length; i++) {
        if (UI.items[i].id === UI.focusId) UI.focus = i;
      }
      UI.focusId = null;
    }
    const prev = (d) => {
      const n = UI.items.length;
      for (let i = 1; i <= n; i++) {
        const k = (UI.focus + d * i + n * 4) % n;
        if (!UI.items[k].disabled) {
          if (k !== UI.focus) moved = true;
          UI.focus = k;
          return;
        }
      }
    };
    for (const e of locked ? [] : events) {
      if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'ArrowLeft' || e.code === 'KeyA') prev(-1);
      else if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'ArrowRight' || e.code === 'KeyD') prev(1);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') {
        const it = UI.items[UI.focus];
        if (it && !it.disabled && UI.handler) UI.handler(it.id);
      } else if (e.code === 'Escape' || e.code === 'Backspace') {
        if (UI.handler) UI.handler('back');
      }
    }
    if (moved) PP.Audio.uiMove();
    if (UI.moved) {
      UI.moved = false;
      for (let i = 0; i < UI.items.length; i++) {
        const it = UI.items[i];
        if (!it.disabled && UI.pointer.x >= it.x && UI.pointer.x <= it.x + it.w && UI.pointer.y >= it.y && UI.pointer.y <= it.y + it.h) {
          UI.focus = i;
          break;
        }
      }
    }
    if (UI.clicked) {
      UI.clicked = false;
      if (locked) return;
      for (let i = 0; i < UI.items.length; i++) {
        const it = UI.items[i];
        if (UI.pointer.x >= it.x && UI.pointer.x <= it.x + it.w && UI.pointer.y >= it.y && UI.pointer.y <= it.y + it.h) {
          if (!it.disabled && UI.handler) {
            UI.focus = i;
            UI.handler(it.id);
          }
          break;
        }
      }
    }
    if (UI.focus >= UI.items.length) UI.focus = 0;
  };

  function card(ctx, x, y, w, h) {
    G.rr(ctx, x, y, w, h, 20);
    G.fill(ctx, 'rgba(14,20,48,0.82)');
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function wrap(ctx, str, x, y, maxW, lh) {
    let line = '';
    let yy = y;
    for (const ch of str) {
      if (ctx.measureText(line + ch).width > maxW) {
        ctx.fillText(line, x, yy);
        line = '';
        yy += lh;
      }
      line += ch;
    }
    if (line) ctx.fillText(line, x, yy);
    return yy + lh;
  }
  function para(ctx, str, x, y, maxW, size, col, lh) {
    ctx.font = '600 ' + size + 'px ' + PP.FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = col;
    return wrap(ctx, str, x, y, maxW, lh || size * 1.5);
  }

  function backdrop(ctx, c0, c1) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, c0);
    g.addColorStop(1, c1);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  function fishCount(ctx, x, y, n, size) {
    PP.HUD.fishIcon(ctx, x, y, size * 1.5, '#4dabf7');
    G.text(ctx, String(n), x + size * 0.95, y + 1, size, '#ffffff', { align: 'left' });
  }

  // ================================================================ 标题
  UI.title = function (ctx, game) {
    const s = game.save;
    const t = game.t;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(8,12,34,0.78)');
    g.addColorStop(0.42, 'rgba(8,12,34,0.2)');
    g.addColorStop(1, 'rgba(8,12,34,0.72)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const bike = PP.BIKES.find((b) => b.id === s.bike) || PP.BIKES[0];
    PP.Riders.pelicanSide(ctx, 290, 652, 1.4, t * 5, t, bike.color);

    ctx.save();
    ctx.translate(W / 2, 150);
    ctx.rotate(-0.035);
    ctx.font = '900 150px ' + PP.FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillText(PP.TXT.title, 6, 12);
    ctx.strokeStyle = '#14213d';
    ctx.lineWidth = 28;
    ctx.strokeText(PP.TXT.title, 0, 0);
    const lg = ctx.createLinearGradient(0, -70, 0, 70);
    lg.addColorStop(0, '#fff3a0');
    lg.addColorStop(0.55, '#ffd23f');
    lg.addColorStop(1, '#ff9f1c');
    ctx.fillStyle = lg;
    ctx.fillText(PP.TXT.title, 0, 0);
    ctx.restore();
    G.text(ctx, PP.TXT.subtitle, W / 2, 252, 34, '#ffffff', { stroke: '#14213d', lw: 8 });
    G.text(ctx, 'PELICAN  PEDAL  RAMPAGE', W / 2, 292, 16, '#ffe14d', { stroke: 'rgba(20,33,61,0.9)', lw: 4 });

    const x = 850;
    const w = 330;
    let y = 336;
    const step = 68;
    if (s.races > 0) button(ctx, 'start', x, y, w, 56, '继续 · 第 ' + (s.stage + 1) + ' 站', { color: '#e76f51', size: 26 });
    else button(ctx, 'start', x, y, w, 56, '开始比赛', { color: '#e76f51', size: 28 });
    y += step;
    button(ctx, 'help', x, y, w, 56, '操作说明');
    y += step;
    button(ctx, 'sound', x, y, w, 56, '声音：' + (s.sound ? '开' : '关'), { color: '#457b9d' });
    y += step;
    button(ctx, 'music', x, y, w, 56, '音乐：' + (s.music ? '开' : '关'), { color: '#457b9d' });
    y += step;
    if (s.champion) {
      button(ctx, 'ending', x, y, w, 56, '冠军殿堂', { color: '#b58300' });
      y += step;
    }
    if (s.races > 0) {
      button(ctx, 'reset', x, y, w, 56, UI.confirmReset ? '确定清空？再点一次' : '重新开始', { color: '#6c757d', size: UI.confirmReset ? 22 : 24 });
    }

    if (s.races > 0) {
      G.text(ctx, '鱼 ' + s.fish + ' 条　·　冠军 ' + s.wins + ' 次', 40, 60, 22, '#ffffff', { align: 'left', stroke: 'rgba(0,0,0,0.6)', lw: 5 });
    }
    if (s.champion) G.text(ctx, '★ 海岸车神 ★', 40, 96, 22, '#ffe14d', { align: 'left', stroke: 'rgba(0,0,0,0.6)', lw: 5 });
    G.text(ctx, '↑↓ 选择　Enter 确认　M 静音', W / 2, H - 26, 18, '#cfd8ea', { stroke: 'rgba(0,0,0,0.6)', lw: 4 });
  };

  // ================================================================ 操作说明
  function keycap(ctx, x, y, label, w) {
    w = w || 46;
    G.rr(ctx, x, y + 4, w, 40, 9);
    G.fill(ctx, 'rgba(0,0,0,0.45)');
    G.rr(ctx, x, y, w, 40, 9);
    G.fill(ctx, '#f1f3f5');
    G.text(ctx, label, x + w / 2, y + 21, 20, '#1b1b1b');
  }

  UI.help = function (ctx, game) {
    backdrop(ctx, '#1d3557', '#0b132b');
    card(ctx, 110, 50, 1060, 620);
    G.text(ctx, '操作说明', W / 2, 100, 44, '#ffe14d');
    const rows = [
      [['↑', 'W'], '加速'],
      [['↓', 'S'], '刹车'],
      [['←', '→', 'A', 'D'], '转向'],
      [['J', 'Z', '空格'], '啄：朝按住的方向一侧；不按方向就啄最近的人'],
      [['K', 'X'], '踢：更远、更狠，也更费体力'],
      [['L', 'C'], '车铃：把挡路的海鸥吓飞'],
      [['Shift'], '冲刺：耗体力，体力见底会喘'],
      [['P', 'Esc'], '暂停'],
      [['M'], '静音'],
    ];
    let y = 158;
    for (const r of rows) {
      let x = 160;
      for (const k of r[0]) {
        const w = k.length > 1 ? 70 : 46;
        keycap(ctx, x, y, k, w);
        x += w + 10;
      }
      G.text(ctx, r[1], Math.max(x + 14, 520), y + 21, 21, '#ffffff', { align: 'left' });
      y += 48;
    }
    const tips = [
      '把对手的体力打空，他就会摔车，还会掉一地鲜鱼。',
      '别在鹭鸶交警面前超速。被拦下要罚款，比赛也算黄。',
      '冲进沙地会掉速；撞树、撞车、冲进海里都会摔。',
      '鱼能修车、换车、升级。前三名晋级，最后一站只认冠军。',
    ];
    y += 8;
    G.text(ctx, '诀窍', 160, y, 24, '#8ce99a', { align: 'left' });
    y += 36;
    for (const tp of tips) {
      G.ell(ctx, 170, y, 5, 5);
      G.fill(ctx, '#ffe14d');
      y = para(ctx, tp, 190, y, 900, 20, '#e9ecef', 28) + 6;
    }
    button(ctx, 'back', W / 2 - 130, 604, 260, 50, '返回', { color: '#e76f51' });
  };

  // ================================================================ 车铺
  UI.shop = function (ctx, game) {
    const s = game.save;
    const t = game.t;
    backdrop(ctx, '#2b2d42', '#14162b');
    // 地板
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.fillRect(0, 690, W, 30);

    card(ctx, 24, 18, 1232, 64);
    G.text(ctx, '老海修车铺', 56, 51, 34, '#ffe14d', { align: 'left' });
    G.text(ctx, '“修车、换车、升级。没钱？赊账也行。”', 270, 53, 18, '#adb5bd', { align: 'left' });
    fishCount(ctx, 1030, 50, s.fish, 34);
    button(ctx, 'title', 1160, 30, 80, 40, '返回', { color: '#6c757d', size: 18, r: 10 });

    // ---- 左：当前座驾
    const bike = PP.BIKES.find((b) => b.id === s.bike) || PP.BIKES[0];
    const up = s.upgrades;
    const grip = bike.grip + PP.UPGRADES[0].levels[up.tire].grip;
    const accel = bike.accel * (1 + PP.UPGRADES[1].levels[up.gear].accel);
    card(ctx, 24, 96, 420, 600);
    PP.Riders.pelicanSide(ctx, 214, 330, 0.8, t * 3.2, t, bike.color);
    G.text(ctx, bike.name, 234, 362, 34, '#ffffff');
    para(ctx, bike.desc, 60, 400, 360, 17, '#adb5bd', 24);
    const stats = [
      ['极速', bike.top / 12000, '#4dabf7'],
      ['加速', accel / 8200, '#8ce99a'],
      ['抓地', grip / 1.75, '#ffe14d'],
      ['耐撞', bike.tough / 1.5, '#ffa94d'],
      ['越野', bike.offroad / 0.82, '#c0eb75'],
    ];
    let y = 462;
    for (const st of stats) {
      G.text(ctx, st[0], 60, y, 18, '#e9ecef', { align: 'left' });
      G.rr(ctx, 120, y - 9, 280, 18, 9);
      G.fill(ctx, 'rgba(0,0,0,0.5)');
      G.rr(ctx, 122, y - 7, Math.max(12, 276 * Math.min(1, st[1])), 14, 7);
      G.fill(ctx, st[2]);
      y += 28;
    }
    const cond = Math.round(s.cond);
    G.text(ctx, '车况', 60, 612, 18, '#e9ecef', { align: 'left' });
    G.rr(ctx, 120, 603, 200, 18, 9);
    G.fill(ctx, 'rgba(0,0,0,0.5)');
    G.rr(ctx, 122, 605, Math.max(12, 196 * (cond / 100)), 14, 7);
    G.fill(ctx, cond > 45 ? '#4dabf7' : cond > 20 ? '#ffa94d' : '#ff6b6b');
    G.text(ctx, cond + '%', 330, 612, 18, '#ffffff', { align: 'left' });
    const cost = Math.ceil((100 - cond) * 0.8);
    const patch = game.patchUp();
    let label = '车况良好';
    if (cost > 0) label = s.fish >= cost ? '修车（' + cost + ' 条鱼）' : patch > 0 ? '钱不够，先修一点（' + patch + ' 条鱼）' : '修车（' + cost + ' 条鱼）';
    button(ctx, 'repair', 60, 634, 348, 46, label, { disabled: cost <= 0, color: '#2a9d8f', size: 20 });

    // ---- 中：换车 / 升级
    card(ctx, 460, 96, 440, 600);
    const tb = button(ctx, 'tab:bikes', 480, 112, 196, 44, '换车', { color: UI.tab === 'bikes' ? '#e76f51' : '#495057', size: 22 });
    button(ctx, 'tab:up', 684, 112, 196, 44, '升级', { color: UI.tab === 'up' ? '#e76f51' : '#495057', size: 22 });
    if (UI.tab === 'bikes') {
      y = 172;
      for (const b of PP.BIKES) {
        G.rr(ctx, 478, y, 404, 122, 14);
        G.fill(ctx, b.id === s.bike ? 'rgba(255,209,102,0.16)' : 'rgba(255,255,255,0.05)');
        G.text(ctx, b.name, 498, y + 30, 26, '#ffffff', { align: 'left' });
        G.text(ctx, '极速 ' + PP.Race.kmh(b.top) + ' km/h', 498, y + 64, 17, '#9bf6ff', { align: 'left' });
        para(ctx, b.desc, 498, y + 90, 262, 15, '#adb5bd', 20);
        const owned = s.owned.indexOf(b.id) >= 0;
        if (b.id === s.bike) button(ctx, 'noop', 760, y + 38, 104, 44, '已装备', { disabled: true, size: 19 });
        else if (owned) button(ctx, 'equip:' + b.id, 760, y + 38, 104, 44, '装备', { color: '#457b9d', size: 20 });
        else {
          button(ctx, 'buy:' + b.id, 760, y + 38, 104, 44, '买 ' + b.price, { disabled: s.fish < b.price, color: '#2a9d8f', size: 19 });
        }
        y += 130;
      }
    } else {
      y = 172;
      for (const u of PP.UPGRADES) {
        const lv = s.upgrades[u.id];
        const cur = u.levels[lv];
        const nx = u.levels[lv + 1];
        G.rr(ctx, 478, y, 404, 164, 14);
        G.fill(ctx, 'rgba(255,255,255,0.05)');
        G.ell(ctx, 530, y + 52, 34, 34);
        G.fill(ctx, '#ffd166');
        G.text(ctx, u.icon, 530, y + 54, 30, '#1b1b1b');
        G.text(ctx, u.name, 580, y + 34, 26, '#ffffff', { align: 'left' });
        G.text(ctx, '现在：' + cur.name, 580, y + 68, 18, '#8ce99a', { align: 'left' });
        if (nx) {
          let eff = '';
          if (u.id === 'tire') eff = '抓地 +' + nx.grip;
          else if (u.id === 'gear') eff = '加速 +' + Math.round(nx.accel * 100) + '%';
          else eff = '受伤 -' + Math.round(nx.guard * 100) + '%';
          G.text(ctx, '下一级：' + nx.name + '（' + eff + '）', 498, y + 124, 18, '#ffe14d', { align: 'left' });
          button(ctx, 'up:' + u.id, 716, y + 56, 148, 42, '升级 ' + nx.price, { disabled: s.fish < nx.price, color: '#2a9d8f', size: 19 });
        } else {
          G.text(ctx, '已经满级', 498, y + 124, 18, '#adb5bd', { align: 'left' });
          button(ctx, 'noop', 716, y + 56, 148, 42, '满级', { disabled: true, size: 19 });
        }
        // 等级点
        for (let i = 0; i < 3; i++) {
          G.ell(ctx, 800 + i * 22, y + 36, 7, 7);
          G.fill(ctx, i <= lv ? '#ffe14d' : 'rgba(255,255,255,0.2)');
        }
        y += 174;
      }
    }
    void tb;

    // ---- 右：下一站
    const idx = game.stageIndex();
    const st = PP.STAGES[idx];
    card(ctx, 916, 96, 340, 600);
    G.text(ctx, '下一站', 940, 128, 18, '#9fb0cc', { align: 'left' });
    if (s.champion) {
      button(ctx, 'stage:prev', 1118, 108, 44, 36, '◀', { color: '#495057', size: 18, r: 10, disabled: idx <= 0 });
      button(ctx, 'stage:next', 1170, 108, 44, 36, '▶', { color: '#495057', size: 18, r: 10, disabled: idx >= PP.STAGES.length - 1 });
    }
    G.text(ctx, st.name, 940, 172, 38, '#ffffff', { align: 'left' });
    para(ctx, st.blurb, 940, 222, 290, 18, '#adb5bd', 26);
    let len = 0;
    for (const sec of st.sections) len += sec[0] + sec[1] + sec[2];
    G.text(ctx, '赛程', 940, 286, 18, '#9fb0cc', { align: 'left' });
    G.text(ctx, ((len * PP.SEG) / 230000).toFixed(1) + ' 公里', 1040, 286, 20, '#ffffff', { align: 'left' });
    G.text(ctx, '目标', 940, 318, 18, '#9fb0cc', { align: 'left' });
    G.text(ctx, st.final ? '冠军' : '前 ' + st.qualify + ' 名', 1040, 318, 20, '#ffe14d', { align: 'left' });
    G.text(ctx, '奖金', 940, 350, 18, '#9fb0cc', { align: 'left' });
    const pz = [0, 1, 2].map((i) => Math.round(PP.PRIZES[i] * st.prizeMul));
    G.text(ctx, pz.join(' / ') + ' 条鱼', 1040, 350, 18, '#ffffff', { align: 'left' });
    G.text(ctx, '对手', 940, 386, 18, '#9fb0cc', { align: 'left' });
    let ry = 386;
    let rx = 1040;
    for (const id of st.rivals) {
      const nm = PP.RIVALS[id].name;
      if (rx + nm.length * 19 > 1240) {
        rx = 1040;
        ry += 30;
      }
      G.text(ctx, nm, rx, ry, 18, PP.RIVALS[id].boss ? '#ff6b6b' : '#e9ecef', { align: 'left' });
      rx += nm.length * 19 + 14;
    }
    if (s.best[st.id]) {
      G.text(ctx, '你的最好成绩：第 ' + s.best[st.id] + ' 名', 940, 500, 17, '#8ce99a', { align: 'left' });
    }
    if (cond < 45) G.text(ctx, '车况太差，极速会下降。', 940, 530, 17, '#ffa94d', { align: 'left' });
    if (st.copEvery) G.text(ctx, '这一站有鹭鸶交警巡逻。', 940, 558, 17, '#9bf6ff', { align: 'left' });
    button(ctx, 'go', 940, 606, 292, 70, '出发！', { color: '#e76f51', size: 34, r: 18 });
  };

  // ================================================================ 结算
  UI.results = function (ctx, game) {
    const r = game.result;
    const s = game.save;
    const st = game.race.stage;
    backdrop(ctx, '#1d3557', '#0b132b');
    let head;
    let hc = '#ffe14d';
    if (r.reason === 'busted') {
      head = '被鹭鸶交警拦下了';
      hc = '#ff6b6b';
    } else if (r.reason === 'wrecked') {
      head = '车散架了';
      hc = '#ff6b6b';
    } else {
      head = '第 ' + r.place + ' 名';
    }
    G.text(ctx, head, W / 2, 70, 64, hc, { stroke: 'rgba(0,0,0,0.5)', lw: 10 });
    let sub = '';
    if (r.reason === 'busted') sub = '罚款 ' + r.fine + ' 条鱼。鹈鹕表示下次一定慢点骑。';
    else if (r.reason === 'wrecked') sub = '拖回修车铺吧。';
    else if (r.qualify) sub = st.final ? '冠军！海岸车神！' : '晋级下一站！';
    else sub = '没进前 ' + st.qualify + ' 名，再来一次吧。';
    G.text(ctx, sub, W / 2, 126, 26, '#ffffff');

    // 收支
    card(ctx, 40, 164, 380, 380);
    G.text(ctx, '这一趟的鱼', 64, 198, 24, '#9fb0cc', { align: 'left' });
    const rows = [
      ['名次奖金', '+' + r.prize, '#ffe14d'],
      ['路上捡的鱼', '+' + r.fish, '#8ce99a'],
      ['奖励', '+' + r.bonus, '#8ce99a'],
      ['交警罚款', r.fine ? '-' + r.fine : '0', '#ff6b6b'],
    ];
    let y = 244;
    for (const row of rows) {
      G.text(ctx, row[0], 64, y, 22, '#e9ecef', { align: 'left' });
      G.text(ctx, row[1], 396, y, 24, row[2], { align: 'right' });
      y += 42;
    }
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(64, y - 14, 332, 2);
    G.text(ctx, '现在共有', 64, y + 22, 22, '#e9ecef', { align: 'left' });
    fishCount(ctx, 300, y + 22, s.fish, 28);

    // 名次表
    card(ctx, 440, 164, 400, 380);
    G.text(ctx, '名次表', 464, 198, 24, '#9fb0cc', { align: 'left' });
    y = 240;
    r.order.forEach((o, i) => {
      if (o.isPlayer) {
        G.rr(ctx, 452, y - 17, 376, 34, 10);
        G.fill(ctx, 'rgba(255,209,102,0.25)');
      }
      G.text(ctx, String(i + 1), 480, y, 22, i < 3 ? '#ffe14d' : '#cfd8ea');
      G.text(ctx, o.name, 520, y, 22, o.isPlayer ? '#ffe14d' : '#ffffff', { align: 'left' });
      G.text(ctx, o.finished ? '完赛' : '未完赛', 810, y, 17, o.finished ? '#8ce99a' : '#868e96', { align: 'right' });
      y += 36;
    });

    // 统计
    card(ctx, 860, 164, 380, 380);
    G.text(ctx, '骑行统计', 884, 198, 24, '#9fb0cc', { align: 'left' });
    const st2 = [
      ['用时', r.finished ? PP.fmtTime(r.time) : '未完赛'],
      ['最高时速', PP.Race.kmh(r.stats.topSpeed) + ' km/h'],
      ['命中', r.stats.hits + ' 次'],
      ['击倒', r.stats.kos + ' 人'],
      ['摔车', r.stats.crashes + ' 次'],
      ['擦肩而过', r.stats.nearMiss + ' 次'],
      ['车况', r.cond + '%'],
    ];
    y = 244;
    for (const row of st2) {
      G.text(ctx, row[0], 884, y, 21, '#e9ecef', { align: 'left' });
      G.text(ctx, row[1], 1216, y, 21, '#ffffff', { align: 'right' });
      y += 40;
    }

    const tips = [
      '鹈鹕说：并排时先啄再踢，对手还没反应过来就飞出去了。',
      '鹈鹕说：冲刺留到直道用，弯道里冲太快会被甩出去。',
      '鹈鹕说：听到警笛别慌，把他啄下车就不用交罚款了。',
      '鹈鹕说：海鸥挡路时按车铃，省得被糊一脸羽毛。',
      '鹈鹕说：逆行超车最省时间，就是有点费命。',
    ];
    G.text(ctx, tips[Math.floor(game.t * 0.2) % tips.length], W / 2, 584, 20, '#9bf6ff');

    if (r.qualify) {
      button(ctx, 'next', W / 2 - 150, 620, 300, 62, st.final ? '颁奖典礼' : '下一站 →', { color: '#e76f51', size: 30, r: 16 });
    } else {
      button(ctx, 'retry', W / 2 - 290, 620, 270, 62, '再来一次', { color: '#e76f51', size: 28, r: 16 });
      button(ctx, 'shop', W / 2 + 20, 620, 270, 62, '回修车铺', { color: '#2a9d8f', size: 28, r: 16 });
    }
  };

  // ================================================================ 结局
  UI.ending = function (ctx, game) {
    const t = game.t;
    const s = game.save;
    backdrop(ctx, '#3a0ca3', '#0b132b');
    // 彩带
    const cols = ['#ffe14d', '#ff6b6b', '#8ce99a', '#4dabf7', '#ff9f1c', '#ffffff'];
    for (let i = 0; i < 90; i++) {
      const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const px = Math.abs(x) * W;
      const py = ((t * (60 + (i % 7) * 14) + i * 97) % (H + 40)) - 20;
      ctx.save();
      ctx.translate(px + Math.sin(t * 2 + i) * 18, py);
      ctx.rotate(t * 3 + i);
      ctx.fillStyle = cols[i % cols.length];
      ctx.fillRect(-6, -3, 12, 6);
      ctx.restore();
    }
    // 金色大鱼奖杯
    const cx = W / 2;
    const cy = 330 + Math.sin(t * 2) * 8;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + t * 0.4;
      ctx.strokeStyle = 'rgba(255,236,150,0.6)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 150, cy + Math.sin(a) * 110);
      ctx.lineTo(cx + Math.cos(a) * 260, cy + Math.sin(a) * 190);
      ctx.stroke();
    }
    G.ell(ctx, cx, cy + 96, 150, 18);
    G.fill(ctx, 'rgba(0,0,0,0.3)');
    PP.HUD.fishIcon(ctx, cx, cy, 300, '#ffd23f', '#fff3b0');
    ctx.save();
    ctx.translate(cx + 76, cy - 12);
    G.poly(ctx, [-10, -22, 34, -40, 30, 10]);
    G.fill(ctx, '#ff6b6b');
    ctx.restore();

    G.text(ctx, '海岸车神！', W / 2, 96, 84, '#ffe14d', { stroke: '#14213d', lw: 16 });
    G.text(ctx, '大嘴骑着自行车，啄翻了整条海岸公路。', W / 2, 160, 28, '#ffffff');
    G.text(ctx, '冠军 ' + s.wins + ' 次　·　鱼 ' + s.fish + ' 条　·　现役座驾：' + (PP.BIKES.find((b) => b.id === s.bike) || PP.BIKES[0]).name,
      W / 2, 520, 22, '#cfd8ea');
    G.text(ctx, '全部画面与声音均由代码生成，没有用任何外部素材。', W / 2, 560, 18, '#9fb0cc');
    button(ctx, 'title', W / 2 - 150, 612, 300, 62, '回到标题', { color: '#e76f51', size: 28, r: 16 });
  };

  // ================================================================ 暂停
  UI.pause = function (ctx, game) {
    ctx.fillStyle = 'rgba(6,10,28,0.72)';
    ctx.fillRect(0, 0, W, H);
    G.text(ctx, '暂停', W / 2, 200, 72, '#ffe14d', { stroke: '#14213d', lw: 12 });
    button(ctx, 'resume', W / 2 - 150, 290, 300, 58, '继续', { color: '#e76f51', size: 28 });
    button(ctx, 'retry', W / 2 - 150, 366, 300, 58, '重新开始本场', { color: '#2a9d8f', size: 24 });
    button(ctx, 'quit', W / 2 - 150, 442, 300, 58, '放弃比赛', { color: '#6c757d', size: 24 });
    G.text(ctx, 'P / Esc 继续', W / 2, 540, 18, '#cfd8ea');
  };
})();
