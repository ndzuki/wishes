import { BRAND, ERAS, HOLD_SECONDS } from './data.js';
import { sceneLayout, paintScene } from './scenes.js';
import { drawPelican } from './pelican.js';
import { clamp, easeInOutCubic, mixHex, smoothstep } from './artkit.js';
import { Soundscape } from './audio.js';

const N = ERAS.length;
const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

const el = {
  app: document.getElementById('app'),
  canvas: document.getElementById('stage'),
  intro: document.getElementById('intro'),
  count: document.getElementById('eraCount'),
  date: document.getElementById('eraDate'),
  title: document.getElementById('eraTitle'),
  seal: document.getElementById('eraSeal'),
  en: document.getElementById('eraEn'),
  body: document.getElementById('eraBody'),
  tags: document.getElementById('eraTags'),
  stops: document.getElementById('stops'),
  playBtn: document.getElementById('playBtn'),
  soundBtn: document.getElementById('soundBtn'),
  exportBtn: document.getElementById('exportBtn'),
  fullBtn: document.getElementById('fullBtn'),
  trackFill: document.getElementById('trackFill'),
  trackWheel: document.getElementById('trackWheel'),
  hint: document.getElementById('hint'),
  toast: document.getElementById('toast'),
  live: document.getElementById('live'),
};

const ctx = el.canvas.getContext('2d', { alpha: false });
const bufA = document.createElement('canvas');
const bufB = document.createElement('canvas');
const bufCtxA = bufA.getContext('2d', { alpha: false });
const bufCtxB = bufB.getContext('2d', { alpha: false });
const sound = new Soundscape();
const stopEls = [];

const state = {
  progress: 0,
  target: 0,
  tween: null,
  autoplay: !reduceQuery.matches,
  hold: 0,
  dragging: false,
  infoEpoch: -1,
  time: 0,
  lastFrame: 0,
  reducedMotion: reduceQuery.matches,
  soundOn: false,
  soundBusy: false,
  atEndStopped: false,
  visited: new Set([0]),
  hintTimer: 0,
  toastTimer: 0,
};

let view = { w: window.innerWidth, h: window.innerHeight, dpr: 1 };

// ——————————————————————————————————————————— 视口与画布

function resize() {
  const w = Math.max(280, window.innerWidth);
  const h = Math.max(280, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
  view = { w, h, dpr };
  for (const c of [el.canvas, bufA, bufB]) {
    c.width = Math.max(1, Math.round(w * dpr));
    c.height = Math.max(1, Math.round(h * dpr));
  }
}

function drawSceneTo(bufContext, index, local, t, layout) {
  bufContext.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  bufContext.globalAlpha = 1;
  bufContext.globalCompositeOperation = 'source-over';
  bufContext.clearRect(0, 0, view.w, view.h);
  paintScene(bufContext, view.w, view.h, index, t, local, layout);
}

function renderFrame(tz) {
  const { w, h, dpr } = view;
  const layout = sceneLayout(w, h);
  const progress = clamp(state.progress, 0, N - 1);
  const i = Math.min(N - 1, Math.floor(progress));
  const f = i >= N - 1 ? 0 : progress - i;

  let back = i;
  let front = null;
  let mix = 0;
  if (i < N - 1) {
    mix = smoothstep(0.34, 0.66, f);
    if (mix > 0.998) {
      back = i + 1;
      mix = 0;
    } else if (mix > 0.001) {
      front = i + 1;
    }
  }
  const localBack = back === i ? f : f - 1;

  drawSceneTo(bufCtxA, back, localBack, tz, layout);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(bufA, 0, 0, w, h);

  if (front !== null) {
    drawSceneTo(bufCtxB, front, f - 1, tz, layout);
    ctx.globalAlpha = mix;
    ctx.drawImage(bufB, 0, 0, w, h);
    ctx.globalAlpha = 1;
  }

  let accent;
  if (front !== null) accent = mixHex(ERAS[back].scarf, ERAS[front].scarf, mix);
  else accent = ERAS[back].scarf;

  drawPelican(ctx, layout.pelicanX, layout.baseline, layout.scale, tz, accent);
}

// ——————————————————————————————————————————— 信息与时间轴

function updateStops() {
  for (let i = 0; i < stopEls.length; i += 1) {
    const node = stopEls[i];
    const active = i === state.infoEpoch;
    node.classList.toggle('is-active', active);
    node.classList.toggle('is-visited', state.visited.has(i));
    if (active) node.setAttribute('aria-current', 'step');
    else node.removeAttribute('aria-current');
  }
}

function animateInfo() {
  if (state.reducedMotion) return;
  const nodes = [el.title, el.seal, el.en, el.body, el.tags, el.intro.querySelector('.intro-kicker')].filter(Boolean);
  nodes.forEach((node, index) => {
    if (typeof node.animate !== 'function') return;
    node.animate(
      [
        { opacity: 0, translate: '0 12px' },
        { opacity: 1, translate: '0 0' },
      ],
      {
        duration: 660,
        delay: index * 42,
        easing: 'cubic-bezier(0.2, 0.75, 0.2, 1)',
      },
    );
  });
}

function setInfo(index, animate = true) {
  const i = clamp(Math.round(index), 0, N - 1);
  const changed = i !== state.infoEpoch;
  state.infoEpoch = i;
  const era = ERAS[i];

  el.count.textContent = era.count;
  el.date.textContent = era.date;
  el.title.textContent = era.title;
  el.seal.textContent = era.numeral;
  el.en.textContent = era.en;
  el.body.textContent = era.body;
  el.tags.replaceChildren(
    ...era.tags.map((tag) => {
      const li = document.createElement('li');
      li.className = 'tag';
      li.textContent = tag;
      return li;
    }),
  );
  document.documentElement.style.setProperty('--accent', era.accent);
  document.documentElement.style.setProperty('--accent-rgb', era.accentRgb);
  el.canvas.setAttribute('aria-label', `鹈鹕骑行长卷：${era.title}。${era.canvasLabel}`);

  state.visited.add(i);
  updateStops();
  if (changed) {
    el.live.textContent = `${era.count}，${era.title}，${era.date}。`;
    sound.setEra(i, true);
    if (animate) animateInfo();
  }
}

function updateTrackUI() {
  const pct = clamp(state.progress / (N - 1), 0, 1) * 100;
  el.trackFill.style.width = `${pct}%`;
  el.trackWheel.style.left = `${pct}%`;
}

// ——————————————————————————————————————————— 自动漫游与切换

function updatePlayButton() {
  el.playBtn.setAttribute('aria-pressed', String(state.autoplay));
  el.playBtn.setAttribute('aria-label', state.autoplay ? '暂停自动漫游' : '开始自动漫游');
}

function pauseAuto() {
  if (!state.autoplay) return;
  state.autoplay = false;
  updatePlayButton();
}

function goToEra(index, opts = {}) {
  const target = clamp(Math.round(index), 0, N - 1);
  state.atEndStopped = false;
  if (opts.instant) {
    state.progress = target;
    state.target = target;
    state.tween = null;
    state.hold = 0;
    if (state.infoEpoch !== target) setInfo(target);
    if (opts.manual) pauseAuto();
    return;
  }
  const from = state.progress;
  const dist = Math.abs(target - from);
  state.target = target;
  state.hold = 0;
  if (dist < 0.0005) {
    state.progress = target;
    state.tween = null;
    if (state.infoEpoch !== target) setInfo(target);
    return;
  }
  const dur = Math.min(900 + dist * 220, 2200) * (state.reducedMotion ? 0.62 : 1);
  state.tween = {
    start: performance.now(),
    dur,
    from,
    to: target,
  };
  if (opts.deferInfo) {
    state.tween.revealPending = true;
    state.tween.revealAt = target > from ? target - 0.5 : target + 0.5;
  } else {
    setInfo(target);
  }
  if (opts.manual) pauseAuto();
}

function manualGo(index) {
  dismissHint();
  pauseAuto();
  goToEra(index, { manual: true });
}

function stepManual(dir) {
  dismissHint();
  pauseAuto();
  const base = state.tween ? state.target : Math.round(state.progress);
  const next = clamp(base + dir, 0, N - 1);
  goToEra(next, { manual: true });
}

function togglePlayback() {
  dismissHint();
  if (state.autoplay) {
    state.autoplay = false;
    updatePlayButton();
    return;
  }
  if (state.infoEpoch >= N - 1 && !state.tween && (state.atEndStopped || state.hold < 0.25)) {
    // 已停在终点：重新出发；若只是停在最后一程的快态中（刚暂停不久），则接着把停留走完
    goToEra(0);
  }
  state.autoplay = true;
  updatePlayButton();
}

// ——————————————————————————————————————————— 提示与浮层

function dismissHint() {
  if (state.hintTimer) {
    window.clearTimeout(state.hintTimer);
    state.hintTimer = 0;
  }
  el.hint.classList.add('is-hidden');
}

function showToast(message, duration = 2400) {
  el.toast.textContent = message;
  el.toast.classList.add('is-show');
  if (state.toastTimer) window.clearTimeout(state.toastTimer);
  state.toastTimer = window.setTimeout(() => {
    el.toast.classList.remove('is-show');
    state.toastTimer = 0;
  }, duration);
}

// ——————————————————————————————————————————— 声景

async function toggleSound() {
  if (state.soundBusy) return;
  state.soundBusy = true;
  dismissHint();
  try {
    const on = await sound.toggle(state.infoEpoch);
    state.soundOn = on;
    el.soundBtn.setAttribute('aria-pressed', String(on));
    showToast(on ? `声景已开启 · ${ERAS[state.infoEpoch].title}` : '声景已静音');
  } catch (err) {
    console.warn('[soundscape]', err);
    state.soundOn = false;
    el.soundBtn.setAttribute('aria-pressed', 'false');
    showToast('当前环境暂时无法开启声景');
  } finally {
    state.soundBusy = false;
  }
}

// ——————————————————————————————————————————— 留影明信片

function paintPostcard(canvasEl, progress, time, accent) {
  const W = canvasEl.width;
  const H = canvasEl.height;
  const x = canvasEl.getContext('2d');
  const layout = sceneLayout(W, H);
  const i = clamp(Math.floor(progress), 0, N - 1);
  const f = i >= N - 1 ? 0 : clamp(progress - i, 0, 1);
  let back = i;
  let front = null;
  let mix = 0;
  if (i < N - 1) {
    mix = smoothstep(0.34, 0.66, f);
    if (mix > 0.998) {
      back = i + 1;
      mix = 0;
    } else if (mix > 0.001) {
      front = i + 1;
    }
  }
  const localBack = back === i ? f : f - 1;

  const tmpA = document.createElement('canvas');
  tmpA.width = W;
  tmpA.height = H;
  const a = tmpA.getContext('2d', { alpha: false });
  a.setTransform(1, 0, 0, 1, 0, 0);
  paintScene(a, W, H, back, time, localBack, layout);
  x.drawImage(tmpA, 0, 0);

  if (front !== null) {
    const tmpB = document.createElement('canvas');
    tmpB.width = W;
    tmpB.height = H;
    const b = tmpB.getContext('2d', { alpha: false });
    b.setTransform(1, 0, 0, 1, 0, 0);
    paintScene(b, W, H, front, time, f - 1, layout);
    x.globalAlpha = mix;
    x.drawImage(tmpB, 0, 0);
    x.globalAlpha = 1;
  }

  const era = ERAS[clamp(Math.round(progress), 0, N - 1)];
  const accent2 = era.accent;

  // 压暗文字区
  x.fillStyle = (() => {
    const g = x.createLinearGradient(0, H * 0.32, 0, H);
    g.addColorStop(0, 'rgba(5, 12, 12, 0)');
    g.addColorStop(0.42, 'rgba(5, 12, 12, 0.42)');
    g.addColorStop(0.75, 'rgba(5, 12, 12, 0.82)');
    g.addColorStop(1, 'rgba(5, 12, 12, 0.94)');
    return g;
  })();
  x.fillRect(0, 0, W, H);
  x.fillStyle = (() => {
    const g = x.createLinearGradient(0, 0, W * 0.58, 0);
    g.addColorStop(0, 'rgba(5, 12, 12, 0.58)');
    g.addColorStop(0.55, 'rgba(5, 12, 12, 0.2)');
    g.addColorStop(1, 'rgba(5, 12, 12, 0)');
    return g;
  })();
  x.fillRect(0, 0, W, H);

  // 鹈鹕画在压暗层之上，让主体保持明亮
  drawPelican(x, layout.pelicanX, layout.baseline, layout.scale, time, accent);

  // 细边框与四角
  x.strokeStyle = 'rgba(245, 231, 207, 0.26)';
  x.lineWidth = 2;
  x.strokeRect(34, 34, W - 68, H - 68);
  x.strokeStyle = accent2;
  x.lineWidth = 3;
  const corners = [
    [34, 34, 1, 1],
    [W - 34, 34, -1, 1],
    [34, H - 34, 1, -1],
    [W - 34, H - 34, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    x.beginPath();
    x.moveTo(cx + dx * 44, cy);
    x.lineTo(cx, cy);
    x.lineTo(cx, cy + dy * 44);
    x.stroke();
  }

  // 品牌印
  const sealX = 72;
  const sealY = 64;
  x.save();
  x.translate(sealX + 28, sealY + 28);
  x.rotate(-0.04);
  x.fillStyle = '#b7372a';
  x.beginPath();
  x.roundRect(-28, -28, 56, 56, 10);
  x.fill();
  x.strokeStyle = 'rgba(249, 236, 215, 0.3)';
  x.lineWidth = 2;
  x.beginPath();
  x.roundRect(-22, -22, 44, 44, 6);
  x.stroke();
  x.fillStyle = '#f9ecd7';
  x.font = '700 34px "AR PL UKai CN", "Noto Serif CJK SC", serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('骑', 0, 3);
  x.restore();

  x.textAlign = 'left';
  x.textBaseline = 'alphabetic';
  x.fillStyle = '#fff9ec';
  x.font = '700 30px "Noto Serif CJK SC", "Songti SC", serif';
  x.fillText(BRAND.title, sealX + 76, sealY + 28);
  x.fillStyle = accent2;
  x.font = '600 14px Georgia, "Times New Roman", serif';
  x.fillText('PELICAN THROUGH FIVE MILLENNIA', sealX + 78, sealY + 52);

  // 右上角期数
  x.textAlign = 'right';
  x.fillStyle = 'rgba(247, 239, 224, 0.72)';
  x.font = '500 18px "Noto Serif CJK SC", "Songti SC", serif';
  x.fillText(`长卷 · ${era.count}`, W - 76, 82);

  // 主文案
  x.textAlign = 'left';
  x.fillStyle = accent2;
  x.font = '600 22px "Noto Serif CJK SC", "Songti SC", serif';
  x.fillText(`${era.count}  ·  ${era.date}  ·  ${era.period}`, 84, H - 236);
  x.fillStyle = '#fff9ec';
  x.font = '700 92px "Noto Serif CJK SC", "Songti SC", serif';
  x.fillText(era.title, 80, H - 140);
  x.fillStyle = accent2;
  x.font = '600 17px Georgia, "Times New Roman", serif';
  x.fillText(era.en, 86, H - 104);
  x.fillStyle = 'rgba(247, 239, 224, 0.88)';
  x.font = '500 22px "Noto Serif CJK SC", "Songti SC", serif';
  x.fillText(era.tags.join('  ·  '), 86, H - 66);

  // 右下角落款印
  x.save();
  x.translate(W - 112, H - 126);
  x.rotate(0.025);
  x.fillStyle = 'rgba(183, 55, 42, 0.94)';
  x.beginPath();
  x.roundRect(-34, -34, 68, 68, 8);
  x.fill();
  x.strokeStyle = 'rgba(249, 236, 215, 0.34)';
  x.lineWidth = 2;
  x.beginPath();
  x.roundRect(-27, -27, 54, 54, 4);
  x.stroke();
  x.fillStyle = '#f9ecd7';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = '700 40px "AR PL UKai CN", "Noto Serif CJK SC", serif';
  x.fillText('卷', 0, 3);
  x.restore();
  x.textAlign = 'right';
  x.textBaseline = 'alphabetic';
  x.fillStyle = 'rgba(247, 239, 224, 0.74)';
  x.font = '500 20px "Noto Serif CJK SC", "Songti SC", serif';
  x.fillText(BRAND.footer, W - 78, H - 62);
}

function exportPostcard() {
  dismissHint();
  try {
    const W = 1600;
    const H = 1000;
    const canvasEl = document.createElement('canvas');
    canvasEl.width = W;
    canvasEl.height = H;
    const progress = state.progress;
    const time = state.time * (state.reducedMotion ? 0.35 : 1);
    const i = Math.min(N - 1, Math.floor(progress));
    const f = i >= N - 1 ? 0 : progress - i;
    const mix = i < N - 1 ? smoothstep(0.34, 0.66, f) : 0;
    const accent =
      i < N - 1 && mix > 0.001 && mix < 0.998
        ? mixHex(ERAS[i].scarf, ERAS[i + 1].scarf, mix)
        : ERAS[i + (mix > 0.998 ? 1 : 0)].scarf;
    paintPostcard(canvasEl, progress, time, accent);
    const era = ERAS[clamp(Math.round(progress), 0, N - 1)];
    const filename = `鹈鹕骑行五千年-${era.title}.png`;
    canvasEl.toBlob((blob) => {
      if (!blob) {
        showToast('明信片未能生成');
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.rel = 'noopener';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      window.setTimeout(() => {
        a.remove();
        URL.revokeObjectURL(url);
      }, 1600);
      showToast(`已留影：${filename}`);
    }, 'image/png');
  } catch (err) {
    console.warn('[postcard]', err);
    showToast('明信片未能生成');
  }
}

// ——————————————————————————————————————————— 全屏

async function toggleFullscreen() {
  dismissHint();
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  } catch (err) {
    console.warn('[fullscreen]', err);
    showToast('当前浏览器未允许全屏');
  }
}

document.addEventListener('fullscreenchange', () => {
  const on = Boolean(document.fullscreenElement);
  el.fullBtn.setAttribute('aria-pressed', String(on));
  el.fullBtn.setAttribute('aria-label', on ? '退出全屏' : '全屏');
  const label = el.fullBtn.querySelector('.btn-label');
  if (label) label.textContent = on ? '退出' : '全屏';
});

// ——————————————————————————————————————————— 交互：拖动、滚轮、键盘

let drag = null;

function pointerDown(event) {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  if (drag) return;
  drag = {
    id: event.pointerId,
    startX: event.clientX,
    beginProgress: state.progress,
    moved: false,
    lastX: event.clientX,
    lastT: performance.now(),
    vx: 0,
  };
  try {
    el.canvas.setPointerCapture(event.pointerId);
  } catch {
    /* 设备不支持指针捕获时忽略 */
  }
  dismissHint();
}

function pointerMove(event) {
  if (!drag || event.pointerId !== drag.id) return;
  const dx = event.clientX - drag.startX;
  if (!drag.moved && Math.abs(dx) > 6) {
    // 拖动真正开始时才接管当前进度，避免单击打断正在进行的转场
    if (state.tween) {
      state.tween = null;
      state.target = state.progress;
    }
    drag.moved = true;
    drag.startX = event.clientX;
    drag.beginProgress = state.progress;
    drag.lastX = event.clientX;
    drag.lastT = performance.now();
    drag.vx = 0;
    state.dragging = true;
    pauseAuto();
    el.canvas.classList.add('is-grabbing');
    return;
  }
  if (!drag.moved) return;
  if (event.cancelable) event.preventDefault();
  const now = performance.now();
  const dt = Math.max(1, now - drag.lastT);
  const prevX = drag.lastX;
  drag.lastX = event.clientX;
  drag.lastT = now;
  const span = Math.max(300, view.w * 0.62);
  const instant = (-(event.clientX - prevX) / dt) * (1000 / span);
  drag.vx = drag.vx * 0.68 + instant * 0.32;
  state.progress = clamp(drag.beginProgress - (event.clientX - drag.startX) / span, 0, N - 1);
  state.target = state.progress;
  const nearest = clamp(Math.round(state.progress), 0, N - 1);
  if (nearest !== state.infoEpoch) setInfo(nearest);
}

function endDrag(event) {
  if (!drag || (event && event.pointerId !== drag.id)) return;
  const d = drag;
  drag = null;
  state.dragging = false;
  el.canvas.classList.remove('is-grabbing');
  try {
    el.canvas.releasePointerCapture(d.id);
  } catch {
    /* 已释放则忽略 */
  }
  if (!d.moved) return;
  const projected = clamp(state.progress + d.vx * 0.16, 0, N - 1);
  const next = clamp(Math.round(projected), 0, N - 1);
  pauseAuto();
  goToEra(next, { manual: false });
}

el.canvas.addEventListener('pointerdown', pointerDown);
el.canvas.addEventListener('pointermove', pointerMove);
el.canvas.addEventListener('pointerup', endDrag);
el.canvas.addEventListener('pointercancel', endDrag);
el.canvas.addEventListener('dragstart', (e) => e.preventDefault());

let wheelAccum = 0;
let wheelLockedUntil = 0;
let wheelLastAt = 0;

window.addEventListener(
  'wheel',
  (event) => {
    if (event.ctrlKey) return;
    if (state.dragging) return;
    event.preventDefault();
    dismissHint();
    const now = performance.now();
    if (now - wheelLastAt > 260) wheelAccum = 0;
    wheelLastAt = now;
    if (now < wheelLockedUntil) return;
    const rawDelta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    // Firefox 等浏览器可能以“行/页”为单位上报滚轮；统一折算成像素距离
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? view.h : 1;
    wheelAccum += rawDelta * unit;
    if (Math.abs(wheelAccum) < 34) return;
    const dir = wheelAccum > 0 ? 1 : -1;
    wheelAccum = 0;
    wheelLockedUntil = now + 600;
    const base = state.tween ? state.target : Math.round(state.progress);
    const next = clamp(base + dir, 0, N - 1);
    if (next !== clamp(Math.round(state.progress), 0, N - 1) || next !== base) {
      pauseAuto();
      goToEra(next, { manual: true });
    }
  },
  { passive: false },
);

window.addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const target = event.target;
  const tag = target && target.tagName ? target.tagName : '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  const key = event.key;
  if (key === 'ArrowRight' || key === 'ArrowDown' || key === 'PageDown') {
    event.preventDefault();
    stepManual(1);
  } else if (key === 'ArrowLeft' || key === 'ArrowUp' || key === 'PageUp') {
    event.preventDefault();
    stepManual(-1);
  } else if (key === 'Home') {
    event.preventDefault();
    manualGo(0);
  } else if (key === 'End') {
    event.preventDefault();
    manualGo(N - 1);
  } else if (key === ' ' || event.code === 'Space') {
    if (tag === 'BUTTON' || tag === 'A') return;
    event.preventDefault();
    togglePlayback();
  } else if (key === 'm' || key === 'M') {
    event.preventDefault();
    toggleSound();
  } else if (key === 'e' || key === 'E') {
    event.preventDefault();
    exportPostcard();
  } else if (key === 'f' || key === 'F') {
    event.preventDefault();
    toggleFullscreen();
  }
});

// ——————————————————————————————————————————— 主循环

function frame(now) {
  const dt = state.lastFrame > 0 ? Math.min(0.05, Math.max(0, (now - state.lastFrame) / 1000)) : 0.016;
  state.lastFrame = now;
  state.time += dt;

  if (state.tween) {
    const tween = state.tween;
    const raw = clamp((now - tween.start) / tween.dur, 0, 1);
    state.progress = tween.from + (tween.to - tween.from) * easeInOutCubic(raw);
    if (tween.revealPending) {
      const passed =
        tween.to > tween.from ? state.progress >= tween.revealAt : state.progress <= tween.revealAt;
      if (passed) {
        tween.revealPending = false;
        if (state.infoEpoch !== tween.to) setInfo(tween.to);
      }
    }
    if (raw >= 1) {
      state.progress = tween.to;
      state.target = tween.to;
      state.tween = null;
      if (state.infoEpoch !== tween.to) setInfo(tween.to);
    }
  } else if (state.autoplay && !state.dragging) {
    state.hold += dt;
    if (state.hold >= HOLD_SECONDS) {
      state.hold = 0;
      const current = clamp(Math.round(state.progress), 0, N - 1);
      if (current >= N - 1) {
        state.autoplay = false;
        state.atEndStopped = true;
        updatePlayButton();
      } else {
        dismissHint();
        goToEra(current + 1, { deferInfo: true });
      }
    }
  }

  updateTrackUI();
  const tz = state.time * (state.reducedMotion ? 0.35 : 1);
  renderFrame(tz);
  requestAnimationFrame(frame);
}

// ——————————————————————————————————————————— 初始化

function buildStops() {
  ERAS.forEach((era, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'stop';
    button.style.left = `${(index / (N - 1)) * 100}%`;
    button.dataset.era = String(index);
    button.setAttribute('aria-label', `${era.count}：${era.title}，${era.date}`);
    button.innerHTML = '<span class="stop-dot" aria-hidden="true"></span><span class="stop-name"></span>';
    button.querySelector('.stop-name').textContent = era.title;
    button.addEventListener('click', () => manualGo(index));
    el.stops.appendChild(button);
    stopEls.push(button);
  });
}

function onReduceChange(event) {
  state.reducedMotion = event.matches;
  if (event.matches) {
    state.autoplay = false;
    updatePlayButton();
  }
}

el.playBtn.addEventListener('click', togglePlayback);
el.soundBtn.addEventListener('click', toggleSound);
el.exportBtn.addEventListener('click', exportPostcard);
el.fullBtn.addEventListener('click', toggleFullscreen);
document.addEventListener('visibilitychange', () => {
  if (!sound.enabled) return;
  if (document.hidden) sound.suspend();
  else sound.resume();
});
window.addEventListener('resize', resize);
if (typeof reduceQuery.addEventListener === 'function') reduceQuery.addEventListener('change', onReduceChange);

function init() {
  buildStops();
  resize();
  setInfo(0, false);
  updatePlayButton();
  state.autoplay = !reduceQuery.matches;
  updatePlayButton();
  state.hintTimer = window.setTimeout(dismissHint, 9000);
  requestAnimationFrame(frame);
  document.documentElement.classList.add('is-ready');

  if (new URLSearchParams(window.location.search).has('debug')) {
    window.__scrollDebug = {
      snapshot: () => ({
        progress: state.progress,
        target: state.target,
        infoEpoch: state.infoEpoch,
        time: state.time,
        autoplay: state.autoplay,
        tween: Boolean(state.tween),
        dragging: state.dragging,
        soundOn: state.soundOn,
        reducedMotion: state.reducedMotion,
      }),
      goToEra,
    };
  }
}

init();
