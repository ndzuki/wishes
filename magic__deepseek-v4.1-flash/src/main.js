// 入口：创建游戏、展示载入进度、启动。
import { Game } from './game.js';

const canvas = document.getElementById('scene');
const bootBar = document.getElementById('bootBar');
const bootText = document.getElementById('bootText');
const startBtn = document.getElementById('startBtn');
const fatal = document.getElementById('fatal');

function showFatal(msg) {
  fatal.classList.remove('hidden');
  fatal.textContent = '⚠ 游戏启动失败\n\n' + msg + '\n\n请使用支持 WebGL2 的现代浏览器（Chrome / Edge / Firefox / Safari 15+）打开。';
}

function progress(label, pct) {
  if (bootBar) bootBar.style.width = pct + '%';
  if (bootText) bootText.textContent = label;
}

async function boot() {
  try {
    const canvasEl = document.createElement('canvas');
    const gl = canvasEl.getContext('webgl2') || canvasEl.getContext('webgl');
    if (!gl) {
      showFatal('当前浏览器不支持 WebGL。');
      return;
    }
    const game = new Game(canvas, { quality: 'high' });
    window.__game = game;
    await game.init(progress);
    startBtn.disabled = false;
    startBtn.textContent = '进入夜之城';
    progress('准备就绪 · 点击进入', 100);
  } catch (err) {
    console.error(err);
    showFatal((err && err.stack) || String(err));
  }
}

boot();
