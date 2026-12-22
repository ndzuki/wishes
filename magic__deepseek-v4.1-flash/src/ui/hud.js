// HUD 渲染层：数值、速度表、雷达、任务卡、任务横幅、结算卡、地图与触控。
// 与游戏逻辑解耦：只读取 game.state 快照并绘制 DOM/Canvas。
import { fmtMoney, clamp } from '../core/utils.js';

const $ = (id) => document.getElementById(id);

export class HUD {
  constructor(game) {
    this.game = game;
    this.el = {
      hud: $('hud'), wanted: $('wanted'), radioName: $('radioName'), radioGenre: $('radioGenre'),
      radioChip: $('radio'), cash: $('cash'), fishCount: $('fishCount'), clock: $('clock'),
      speedo: $('speedo'), speedNum: $('speedNum'), nitroFill: $('nitroFill'),
      radar: $('radar'), missionCard: $('missionCard'), mcType: $('mcType'), mcTime: $('mcTime'),
      mcTitle: $('mcTitle'), mcBar: $('mcBar'), mcHint: $('mcHint'),
      prompt: $('prompt'), promptText: $('promptText'), banner: $('banner'),
      bannerKicker: $('bannerKicker'), bannerTitle: $('bannerTitle'), bannerSub: $('bannerSub'),
      toasts: $('toasts'), mapOverlay: $('mapOverlay'), mapCanvas: $('mapCanvas'),
      garage: $('garage'), upgradeList: $('upgradeList'), garageCash: $('garageCash'),
      pause: $('pause'), result: $('result'),
    };
    this.stars = Array.from(this.el.wanted.querySelectorAll('.star'));
    this.speedoCtx = this.el.speedo.getContext('2d');
    this.radarCtx = this.el.radar.getContext('2d');
    this.mapCtx = this.el.mapCanvas.getContext('2d');
    this.speedoDpr = Math.min(2, window.devicePixelRatio || 1);
    this._setupCanvas(this.el.speedo, this.speedoDpr);
    this._setupCanvas(this.el.radar, this.speedoDpr);
    this.cache = { cash: -1, fish: '', clock: '', speed: -1, nitro: -1, stars: -1, card: '', banner: '' };
    this.bannerTimer = 0;
    this.radarPulse = 0;
    this.toastTimes = [];
    this.mapOpen = false;
    this.mapZoom = 1;
  }

  _setupCanvas(canvas, dpr) {
    const w = canvas.width, h = canvas.height;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = canvas.clientWidth ? canvas.style.width : w + 'px';
  }

  show() { this.el.hud.classList.remove('hidden'); }
  hide() { this.el.hud.classList.add('hidden'); }

  setCash(v, pop = false) {
    this.el.cash.textContent = fmtMoney(v);
    if (pop) {
      const el = this.el.cash.parentElement;
      el.classList.remove('pop');
      void el.offsetWidth;
      el.classList.add('pop');
    }
  }

  setFish(n, total) { this.el.fishCount.textContent = `${n}/${total}`; }

  // 游戏内时间：传入的是"当天已过秒数"（22:00 起算的绝对时刻），直接换算显示
  setClock(seconds) {
    const total = Math.floor(Math.max(0, seconds) / 60) % (24 * 60);
    const h = Math.floor(total / 60);
    const m = total % 60;
    this.el.clock.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  setWanted(level) {
    const lv = Math.round(level * 2) / 2;
    for (const s of this.stars) {
      const i = Number(s.dataset.i);
      s.classList.toggle('on', i <= lv);
    }
  }

  setRadio(info) {
    if (!info) return;
    this.el.radioName.textContent = info.name;
    this.el.radioGenre.textContent = info.genre;
    this.el.radioChip.style.borderColor = (info.color || '#5ee7ff') + '99';
    this.el.radioChip.querySelector('.radio-dot').style.background = info.color || '#5ee7ff';
    this.el.radioChip.querySelector('.radio-dot').style.boxShadow = `0 0 9px ${info.color || '#5ee7ff'}`;
    this.el.radioChip.classList.remove('flash');
    void this.el.radioChip.offsetWidth;
    this.el.radioChip.classList.add('flash');
  }

  setSpeed(kph, nitro, nitroActive) {
    const rounded = Math.round(kph);
    if (rounded !== this.cache.speed) {
      this.el.speedNum.textContent = rounded;
      this.cache.speed = rounded;
    }
    const pct = Math.round(nitro * 100);
    if (pct !== this.cache.nitro) {
      this.el.nitroFill.style.width = pct + '%';
      this.el.nitroFill.classList.toggle('low', nitro < 0.25);
      this.cache.nitro = pct;
    }
    this.el.speedo.classList.toggle('boosting', !!nitroActive);
  }

  setMissionCard({ type = '自由探索', title = '夜色正浓，随意兜风', hint = '', progress = 0, time = '', state = '' }) {
    this.el.mcType.textContent = type;
    this.el.mcTitle.textContent = title;
    this.el.mcHint.textContent = hint;
    this.el.mcTime.textContent = time;
    this.el.mcBar.style.width = clamp(progress, 0, 1) * 100 + '%';
    this.el.missionCard.className = 'mission-card' + (state ? ' ' + state : '');
  }

  showBanner(kicker, title, sub, duration = 3.2, variant = '') {
    this.el.bannerKicker.textContent = kicker;
    this.el.bannerTitle.textContent = title;
    this.el.bannerSub.textContent = sub || '';
    this.el.banner.classList.toggle('wanted', variant === 'wanted');
    this.el.banner.classList.remove('hidden');
    const inner = this.el.banner.querySelector('.banner-inner');
    inner.style.animation = 'none';
    void inner.offsetWidth;
    inner.style.animation = '';
    this.bannerTimer = duration;
  }

  toast(text, kind = '', duration = 2.6) {
    const div = document.createElement('div');
    div.className = 'toast ' + kind;
    div.innerHTML = text;
    this.el.toasts.appendChild(div);
    setTimeout(() => div.remove(), duration * 1000 + 400);
    // 限制数量
    while (this.el.toasts.children.length > 5) this.el.toasts.firstChild.remove();
  }

  showPrompt(text) {
    if (!text) { this.el.prompt.classList.add('hidden'); return; }
    this.el.prompt.classList.remove('hidden');
    if (this.el.promptText.textContent !== text) this.el.promptText.textContent = text;
  }

  // -------------------------------------------------- 每帧
  update(dt, state) {
    // 横幅淡出
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.el.banner.classList.add('hidden');
    }
    this.setWanted(state.wanted);
    this.setSpeed(state.kph, state.nitro, state.nitroActive);
    this.setCash(state.cash);
    this.setFish(state.fish, state.fishTotal);
    this.setClock(state.clock);
    this.drawSpeedo(state);
    this.drawRadar(state);
    this.setMissionCard(state.missionCard);
    this.showPrompt(state.prompt);
    if (this.el.prompt.classList.contains('hidden') === false && !state.prompt) {
      this.el.prompt.classList.add('hidden');
    }
    if (this.mapOpen) this.drawMap(state);
  }

  drawSpeedo(state) {
    const ctx = this.speedoCtx;
    const dpr = this.speedoDpr;
    const w = this.el.speedo.width / dpr, h = this.el.speedo.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2;
    const r = Math.min(w, h) / 2 - 6;
    const start = Math.PI * 0.75, end = Math.PI * 2.25;
    const maxKph = 210; // 常规极速约 105，引擎满级约 133，氮气满级约 200
    const pct = clamp(state.kph / maxKph, 0, 1);
    const boost = state.nitroActive;

    // 背景环比
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, end);
    ctx.strokeStyle = 'rgba(94,231,255,.1)';
    ctx.lineWidth = 7;
    ctx.stroke();

    // 刻度
    for (let i = 0; i <= 14; i++) {
      const a = start + (i / 14) * (end - start);
      const len = i % 2 === 0 ? 10 : 5;
      const x0 = cx + Math.cos(a) * (r - 2);
      const y0 = cy + Math.sin(a) * (r - 2);
      const x1 = cx + Math.cos(a) * (r - 2 - len);
      const y1 = cy + Math.sin(a) * (r - 2 - len);
      ctx.beginPath();
      ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
      ctx.strokeStyle = i / 14 < pct ? 'rgba(94,231,255,.95)' : 'rgba(94,231,255,.24)';
      ctx.lineWidth = i % 2 === 0 ? 2 : 1.2;
      ctx.stroke();
    }

    // 主进度弧
    const grad = ctx.createLinearGradient(0, 0, w, h);
    if (boost) {
      grad.addColorStop(0, '#ff2fb3');
      grad.addColorStop(1, '#ffffff');
    } else if (pct > 0.8) {
      grad.addColorStop(0, '#5ee7ff');
      grad.addColorStop(1, '#ff3b5c');
    } else {
      grad.addColorStop(0, '#5ee7ff');
      grad.addColorStop(0.6, '#a86bff');
      grad.addColorStop(1, '#ff2fb3');
    }
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, start + (end - start) * pct);
    ctx.strokeStyle = grad;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.shadowBlur = 16;
    ctx.shadowColor = boost ? '#ff2fb3' : '#5ee7ff';
    ctx.stroke();
    ctx.shadowBlur = 0;

    // 内圈装饰
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.72, start + 0.15, end - 0.15);
    ctx.strokeStyle = 'rgba(94,231,255,.14)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 氮气提示环
    if (boost) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,47,179,.5)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 10]);
      ctx.lineDashOffset = -performance.now() * 0.02;
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  drawRadar(state) {
    const ctx = this.radarCtx;
    const dpr = this.speedoDpr;
    const w = this.el.radar.width / dpr, h = this.el.radar.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2;
    const R = Math.min(w, h) / 2 - 2;
    const scale = R / 170; // 170m 可视半径
    const yaw = state.yaw;

    // 背景
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    g.addColorStop(0, 'rgba(12,20,34,.92)');
    g.addColorStop(1, 'rgba(5,8,16,.95)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();

    // 网格
    ctx.strokeStyle = 'rgba(94,231,255,.1)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 2; i++) {
      ctx.beginPath(); ctx.arc(cx, cy, (R / 3) * i, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();

    // 道路（简化：以玩家为中心画网格线）
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
    ctx.translate(cx, cy);
    ctx.rotate(yaw);
    const grid = 120;
    const px = state.px, pz = state.pz;
    ctx.strokeStyle = 'rgba(94,231,255,.16)';
    ctx.lineWidth = 3;
    const offX = ((-px % grid) + grid) % grid;
    const offZ = ((-pz % grid) + grid) % grid;
    for (let i = -3; i <= 3; i++) {
      const lx = (offX + i * grid - grid / 2) * scale;
      const lz = (offZ + i * grid - grid / 2) * scale;
      ctx.beginPath(); ctx.moveTo(lx, -R * 1.6); ctx.lineTo(lx, R * 1.6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-R * 1.6, lz); ctx.lineTo(R * 1.6, lz); ctx.stroke();
    }
    ctx.restore();

    // 标记点（旋转变换：世界坐标 → 雷达）
    const cos = Math.cos(-yaw), sin = Math.sin(-yaw);
    const project = (wx, wz) => {
      const dx = wx - px, dz = wz - pz;
      // 以玩家朝向为“上”
      const rx = (dx * cos - dz * sin) * scale;
      const rz = (dx * sin + dz * cos) * scale;
      return [cx + rx, cy + rz];
    };
    const drawDot = (x, z, color, size = 3, glow = 8) => {
      const [sx, sy] = project(x, z);
      const d = Math.hypot(sx - cx, sy - cy);
      if (d > R - 2) return;
      ctx.beginPath(); ctx.arc(sx, sy, size, 0, Math.PI * 2);
      ctx.fillStyle = color; ctx.shadowBlur = glow; ctx.shadowColor = color; ctx.fill(); ctx.shadowBlur = 0;
    };
    for (const m of state.markers) {
      if (m.kind === 'mission') drawDot(m.x, m.z, '#5ee7ff', 3.6, 12);
      else if (m.kind === 'collectible') drawDot(m.x, m.z, '#ffcf6b', 2.2, 8);
      else if (m.kind === 'cash') drawDot(m.x, m.z, '#53ffb0', 2.2, 8);
      else if (m.kind === 'target') drawDot(m.x, m.z, '#ff2fb3', 4.4, 16);
      else if (m.kind === 'shop') drawDot(m.x, m.z, '#a86bff', 3.4, 12);
    }
    for (const u of state.police) {
      drawDot(u.x, u.z, u.kind === 'drone' ? '#ff6b7f' : '#ff3b5c', u.kind === 'drone' ? 2 : 3, 12);
    }
    // 导航点
    if (state.waypoint) {
      const [sx, sy] = project(state.waypoint.x, state.waypoint.z);
      const d = Math.hypot(sx - cx, sy - cy);
      if (d <= R - 4) {
        ctx.beginPath(); ctx.arc(sx, sy, 5, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.stroke();
      } else {
        const k = (R - 6) / d;
        const ex = cx + (sx - cx) * k, ey = cy + (sy - cy) * k;
        ctx.beginPath(); ctx.moveTo(ex, ey);
        ctx.lineTo(ex + (sx - cx) / d * 7, ey + (sy - cy) / d * 7);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
      }
    }

    // 玩家箭头
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.moveTo(0, -7); ctx.lineTo(5, 6); ctx.lineTo(0, 3.2); ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.shadowBlur = 12; ctx.shadowColor = '#5ee7ff';
    ctx.fill();
    ctx.restore();
    ctx.shadowBlur = 0;

    // 扫描线
    this.radarPulse = (this.radarPulse + 0.012) % 1;
    const a = this.radarPulse * Math.PI * 2;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    grad.addColorStop(0, 'rgba(94,231,255,0)');
    grad.addColorStop(1, 'rgba(94,231,255,0.16)');
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, R, a - 0.42, a);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // 边框
    ctx.beginPath(); ctx.arc(cx, cy, R - 1, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(94,231,255,.42)'; ctx.lineWidth = 1.6; ctx.stroke();
  }

  // -------------------------------------------------- 地图
  toggleMap(show) {
    this.mapOpen = show === undefined ? !this.mapOpen : show;
    this.el.mapOverlay.classList.toggle('hidden', !this.mapOpen);
    if (this.mapOpen) this.resizeMap();
  }

  resizeMap() {
    const size = Math.min(window.innerWidth * 0.9, window.innerHeight * 0.84, 900);
    this.el.mapCanvas.width = Math.floor(size);
    this.el.mapCanvas.height = Math.floor(size);
    this.el.mapCanvas.style.width = size + 'px';
    this.el.mapCanvas.style.height = size + 'px';
  }

  drawMap(state) {
    const canvas = this.el.mapCanvas;
    const ctx = this.mapCtx;
    const w = canvas.width, h = canvas.height;
    if (!w) return;
    ctx.clearRect(0, 0, w, h);
    const worldSize = 960;
    const scale = w / (worldSize * 1.02);
    const cx = w / 2, cy = h / 2;
    const toS = (x, z) => [cx + x * scale, cy + z * scale];

    // 背板
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.7);
    g.addColorStop(0, '#0d0a1c');
    g.addColorStop(1, '#05040c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // 街区块
    const grid = 120;
    ctx.strokeStyle = 'rgba(94,231,255,.2)';
    ctx.lineWidth = 1;
    for (let x = -480; x <= 480; x += grid) {
      const [sx] = toS(x, 0);
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, h); ctx.stroke();
    }
    for (let z = -480; z <= 480; z += grid) {
      const [, sy] = toS(0, z);
      ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(w, sy); ctx.stroke();
    }
    // 街区高亮块
    ctx.fillStyle = 'rgba(94,231,255,.045)';
    for (let x = -480; x < 480; x += grid) {
      for (let z = -480; z < 480; z += grid) {
        const [sx, sy] = toS(x + grid / 2, z + grid / 2);
        ctx.fillRect(sx - (grid / 2) * scale + 4, sy - (grid / 2) * scale + 4, grid * scale - 8, grid * scale - 8);
      }
    }
    // 边界
    ctx.strokeStyle = 'rgba(94,231,255,.4)';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 480 * scale, cy - 480 * scale, 960 * scale, 960 * scale);

    // 中心塔
    const [tx, ty] = toS(0, 0);
    ctx.beginPath(); ctx.arc(tx, ty, 12, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(168,107,255,.7)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath(); ctx.arc(tx, ty, 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(168,107,255,.8)'; ctx.fill();

    // 标记
    const draw = (x, z, color, size, ring = false) => {
      const [sx, sy] = toS(x, z);
      ctx.beginPath(); ctx.arc(sx, sy, size, 0, Math.PI * 2);
      if (ring) { ctx.strokeStyle = color; ctx.lineWidth = 1.8; ctx.stroke(); }
      else { ctx.fillStyle = color; ctx.shadowBlur = 8; ctx.shadowColor = color; ctx.fill(); ctx.shadowBlur = 0; }
    };
    for (const m of state.markers) {
      if (m.kind === 'mission') draw(m.x, m.z, '#5ee7ff', 6, true);
      else if (m.kind === 'collectible') draw(m.x, m.z, '#ffcf6b', 2.6);
      else if (m.kind === 'cash') draw(m.x, m.z, '#53ffb0', 2.6);
      else if (m.kind === 'target') draw(m.x, m.z, '#ff2fb3', 7, true);
      else if (m.kind === 'shop') draw(m.x, m.z, '#a86bff', 5, true);
    }
    for (const u of state.police) draw(u.x, u.z, '#ff3b5c', 2.4);
    if (state.waypoint) {
      draw(state.waypoint.x, state.waypoint.z, '#ffffff', 6, true);
    }

    // 玩家箭头
    const [px, py] = toS(state.px, state.pz);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(state.yaw + Math.PI);
    ctx.beginPath();
    ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 4); ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fillStyle = '#fff';
    ctx.shadowBlur = 14; ctx.shadowColor = '#5ee7ff';
    ctx.fill();
    ctx.restore();
    ctx.shadowBlur = 0;

    // 视野扇形
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(state.yaw + Math.PI);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 60, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5);
    ctx.closePath();
    const cone = ctx.createRadialGradient(0, 0, 0, 0, 0, 60);
    cone.addColorStop(0, 'rgba(94,231,255,.22)');
    cone.addColorStop(1, 'rgba(94,231,255,0)');
    ctx.fillStyle = cone;
    ctx.fill();
    ctx.restore();
  }

  // 地图点击 → 世界坐标
  mapClickToWorld(evt) {
    const canvas = this.el.mapCanvas;
    const rect = canvas.getBoundingClientRect();
    const x = ((evt.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((evt.clientY - rect.top) / rect.height) * canvas.height;
    const worldSize = 960;
    const scale = canvas.width / (worldSize * 1.02);
    return {
      x: (x - canvas.width / 2) / scale,
      z: (y - canvas.height / 2) / scale,
    };
  }

  // -------------------------------------------------- 改装
  showGarage(upgrades, cash, onBuy) {
    this.el.garage.classList.remove('hidden');
    this.el.garageCash.textContent = fmtMoney(cash);
    const list = this.el.upgradeList;
    list.innerHTML = '';
    for (const u of upgrades) {
      const row = document.createElement('div');
      row.className = 'upg';
      const pips = Array.from({ length: u.max }, (_, i) => `<i class="${i < u.level ? 'on' : ''}"></i>`).join('');
      row.innerHTML = `
        <div class="upg-ico">${u.icon}</div>
        <div class="upg-info">
          <div class="upg-name">${u.name}</div>
          <div class="upg-desc">${u.desc}</div>
          <div class="upg-pips">${pips}</div>
        </div>
        <button class="upg-buy">${u.level >= u.max ? '已满级' : '¥' + fmtMoney(u.cost)}</button>`;
      const btn = row.querySelector('.upg-buy');
      if (u.level >= u.max) btn.classList.add('max');
      btn.disabled = u.level >= u.max || cash < u.cost;
      btn.addEventListener('click', () => onBuy(u.id));
      list.appendChild(row);
    }
  }

  hideGarage() { this.el.garage.classList.add('hidden'); }

  // -------------------------------------------------- 结算
  showResult({ success, title, reward, lines, kicker }) {
    this.el.result.classList.remove('hidden');
    const kick = this.el.result.querySelector('.result-kicker');
    kick.textContent = kicker || (success ? 'MISSION COMPLETE' : 'MISSION FAILED');
    kick.classList.toggle('fail', !success);
    $('resTitle').textContent = title;
    $('resReward').textContent = (reward >= 0 ? '+¥' : '¥') + fmtMoney(reward);
    $('resReward').style.color = success ? '#53ffb0' : '#ff3b5c';
    const linesEl = $('resLines');
    linesEl.innerHTML = '';
    for (const [k, v] of lines || []) {
      const d = document.createElement('div');
      d.className = 'ln';
      d.innerHTML = `<span>${k}</span><b>${v}</b>`;
      linesEl.appendChild(d);
    }
  }
  hideResult() { this.el.result.classList.add('hidden'); }

  showPause(show) { this.el.pause.classList.toggle('hidden', !show); }
}
