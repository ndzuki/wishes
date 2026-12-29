import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-600.css';
import '@fontsource/cormorant-garamond/latin-500-italic.css';
import '@fontsource/manrope/latin-400.css';
import '@fontsource/manrope/latin-500.css';
import notoSerif500Url from '@fontsource/noto-serif-sc/files/noto-serif-sc-chinese-simplified-500-normal.woff2?url';
import notoSerif600Url from '@fontsource/noto-serif-sc/files/noto-serif-sc-chinese-simplified-600-normal.woff2?url';
import './styles.css';
import { createShow } from './scene/index.js';
import { playBellChime } from './audio.js';

// 中文衬线字体只取简体完整包，并用 FontFace API 直接加载 woff2，避免同时打包体积翻倍的 woff。
const notoSerifLoads = [];
try {
  const regular500 = new FontFace(
    'Noto Serif SC',
    `url(${notoSerif500Url}) format('woff2')`,
    { style: 'normal', weight: '500', display: 'swap' },
  );
  const semibold600 = new FontFace(
    'Noto Serif SC',
    `url(${notoSerif600Url}) format('woff2')`,
    { style: 'normal', weight: '600', display: 'swap' },
  );
  document.fonts.add(regular500);
  document.fonts.add(semibold600);
  notoSerifLoads.push(regular500.load(), semibold600.load());
} catch (error) {
  // 字体加载失败时退回系统宋体，页面依然可用。
}

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

const stage = $('#stage');
const loader = $('#loader');
const loaderBar = $('#loaderBar');
const loaderPct = $('#loaderPct');
const loaderSub = $('#loaderSub');
const liveStatus = $('#liveStatus');
const toast = $('#toast');
const playToggle = $('#playToggle');
const speedRange = $('#speedRange');
const speedOutput = $('#speedOutput');
const orbitToggle = $('#orbitToggle');
const bellBtn = $('#bellBtn');
const viewButtons = $$('.view-btn');
const infoDialog = $('#infoDialog');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let show = null;
let toastTimer = 0;

const setProgress = (value) => {
  const ratio = Math.min(1, Math.max(0, value));
  loaderBar.style.transform = `scaleX(${ratio})`;
  loaderPct.textContent = String(Math.round(ratio * 100)).padStart(2, '0');
};

const announce = (message) => {
  liveStatus.textContent = '';
  window.setTimeout(() => {
    liveStatus.textContent = message;
  }, 20);
};

const showToast = (message, duration = 1700) => {
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add('is-visible');
  toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), duration);
};

const formatSpeed = (value) => {
  const v = Number(value);
  const text = Math.abs(v * 10 - Math.round(v * 10)) < 1e-6 ? v.toFixed(1) : v.toFixed(2);
  return `${text}×`;
};

const syncSpeedFill = (value) => {
  const min = Number(speedRange.min);
  const max = Number(speedRange.max);
  const pct = ((Number(value) - min) / (max - min)) * 100;
  speedRange.style.setProperty('--fill', `${pct}%`);
};

const syncPlayUI = (riding) => {
  playToggle.setAttribute('aria-pressed', String(riding));
  playToggle.setAttribute('aria-label', riding ? '让鹈鹕驻足' : '启程巡游');
};

const syncOrbitUI = (on) => {
  orbitToggle.setAttribute('aria-pressed', String(on));
  if (show) {
    // 环绕关闭可能来自用户拖动或镜头切换，这里不重复调用底层接口。
  }
};

const syncViewUI = (name) => {
  viewButtons.forEach((button) => {
    const active = button.dataset.view === name;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
};

const handleOrbitChange = (on) => {
  syncOrbitUI(on);
  if (on) showToast('镜头开始缓缓环绕 · 拖动可随时停下', 1900);
};

const handleInteract = () => {
  // 用户自由拖动或缩放后，镜头已不在任何预设机位。
  syncViewUI(null);
};

const startExperience = async () => {
  try {
    show = await createShow({
      container: stage,
      reducedMotion,
      quality: window.innerWidth < 800 ? 'medium' : 'high',
      onProgress: setProgress,
      onOrbitChange: handleOrbitChange,
      onInteract: handleInteract,
    });
  } catch (error) {
    console.error('[鎏金鹈鹕] 场景初始化失败：', error);
    loader.classList.add('loader--error');
    loaderSub.textContent = '当前浏览器未能启用 WebGL 展厅。请开启硬件加速，或换用最新版 Chrome、Edge、Safari 再试一次。';
    loaderPct.textContent = '--';
    return;
  }

  window.__pelicanShow = show;

  // 等字体与最短入场留白都准备好，避免标题闪烁。
  await Promise.allSettled([
    document.fonts.ready,
    ...notoSerifLoads,
    new Promise((resolve) => window.setTimeout(resolve, 420)),
  ]);

  const state = show.getState();
  syncPlayUI(state.riding);
  syncOrbitUI(state.autoOrbit);
  syncViewUI('hero');
  speedRange.value = String(state.speed);
  speedOutput.textContent = formatSpeed(state.speed);
  syncSpeedFill(state.speed);
  animateLoaderOut();

  document.documentElement.dataset.ready = 'true';
};

const animateLoaderOut = () => {
  window.setTimeout(() => {
    loader.classList.add('is-hidden');
    loader.setAttribute('aria-hidden', 'true');
    document.body.classList.add('is-ready');
  }, 120);
  window.setTimeout(() => {
    if (loader.parentElement) loader.parentElement.removeChild(loader);
  }, 2000);
};

// ---------- 控件绑定 ----------

playToggle.addEventListener('click', () => {
  if (!show) return;
  const next = !show.getState().riding;
  show.setRiding(next);
  syncPlayUI(next);
  announce(next ? '鹈鹕启程巡游。' : '鹈鹕驻足歇息。');
  if (!next) showToast('驻足片刻 · 让月光停在羽毛上', 1600);
});

speedRange.addEventListener('input', () => {
  const value = Number(speedRange.value);
  speedOutput.textContent = formatSpeed(value);
  syncSpeedFill(value);
  if (show) show.setSpeed(value);
});

orbitToggle.addEventListener('click', () => {
  if (!show) return;
  const next = !show.getState().autoOrbit;
  show.setOrbit(next);
});

viewButtons.forEach((button) => {
  button.addEventListener('click', () => {
    if (!show) return;
    const view = button.dataset.view;
    syncViewUI(view);
    document.body.classList.toggle('is-inspect', view !== 'hero');
    show.setView(view);
    const labels = { hero: '全景', profile: '侧影', closeup: '神采' };
    announce(`镜头切换至${labels[view]}。`);
    if (show.getState().autoOrbit) syncOrbitUI(true);
  });
});

$('#brandHome').addEventListener('click', () => {
  if (!show) return;
  syncViewUI('hero');
  document.body.classList.remove('is-inspect');
  show.setView('hero');
  announce('回到全景。');
});

let bellRingTimer = 0;
bellBtn.addEventListener('click', () => {
  if (show) show.ringBell();
  playBellChime();
  bellBtn.classList.remove('is-ringing');
  // 强制浏览器重新启动铃声摆动动画。
  void bellBtn.offsetWidth;
  bellBtn.classList.add('is-ringing');
  window.clearTimeout(bellRingTimer);
  bellRingTimer = window.setTimeout(() => bellBtn.classList.remove('is-ringing'), 760);
  showToast('叮铃——月光正好', 1700);
  announce('车铃轻响。');
});

// ---------- 藏品签 ----------

const openInfo = () => {
  if (!infoDialog || infoDialog.open) return;
  if (typeof infoDialog.showModal === 'function') {
    infoDialog.showModal();
  } else {
    infoDialog.setAttribute('open', '');
  }
};

const closeInfo = () => {
  if (!infoDialog) return;
  if (typeof infoDialog.close === 'function') infoDialog.close();
  else infoDialog.removeAttribute('open');
};

$('#infoOpen').addEventListener('click', openInfo);
$('#infoClose').addEventListener('click', closeInfo);
$('#infoCloseBottom').addEventListener('click', closeInfo);
infoDialog.addEventListener('click', (event) => {
  if (event.target === infoDialog) closeInfo();
});

// ---------- 键盘与加载失败 ----------

window.addEventListener('keydown', (event) => {
  const target = event.target;
  const tag = target && target.tagName ? target.tagName : '';
  const typing = ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(tag);
  if (event.code === 'Space' && !typing && !(infoDialog && infoDialog.open)) {
    event.preventDefault();
    playToggle.click();
  }
});

$('#reloadBtn').addEventListener('click', () => window.location.reload());

window.addEventListener('pagehide', () => {
  if (show && typeof show.dispose === 'function') show.dispose();
});

startExperience();
