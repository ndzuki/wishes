import { Game } from './game.js';

function boot() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) throw new Error('找不到画布 #game-canvas');
  const game = new Game(canvas);
  window.__GAME__ = game;
  document.documentElement.dataset.ready = '1';
}

try {
  boot();
} catch (err) {
  console.error('[boot] 初始化失败', err);
  const loading = document.getElementById('loading');
  if (loading) {
    loading.textContent = `初始化出错：${err.message}`;
    loading.style.color = '#ff6a5a';
  }
}
