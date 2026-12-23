// 在无碰撞干扰下验证左右转向符号
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, normalize, extname } from 'node:path';
import { chromium } from 'playwright-core';
const root = join(process.cwd(), 'dist');
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (rel === '/') rel = '/index.html';
    const target = normalize(join(root, rel));
    await stat(target);
    res.writeHead(200, { 'content-type': extname(target) === '.html' ? 'text/html; charset=utf-8' : extname(target) === '.css' ? 'text/css' : 'text/javascript' });
    res.end(await readFile(target));
  } catch { res.writeHead(404).end('not found'); }
});
await new Promise((r) => server.listen(0, r));
const exe = '/home/nd/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';
const browser = await chromium.launch({ executablePath: exe, args: ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-' + 'unsafe-swiftshader', '--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'load' });
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 30000 });
await page.keyboard.press('Enter');
await page.waitForFunction(() => window.__GAME__.state === 'race', null, { timeout: 20000 });
// 把 AI 挪到远处、关闭它们的 AI 驱动，玩家移到直道起点
await page.evaluate(() => {
  const g = window.__GAME__;
  g.racers.forEach((r, i) => { if (!r.isPlayer) { r.crashed = true; r.crashTimer = 9999; r.mesh.visible = false; r.position.set(5000 + i * 10, 0, 5000); } });
  g.ais.forEach(a => { a.update = () => {}; });
});
const snap = (label) => page.evaluate((label) => { const g = window.__GAME__, p = g.player; return { label, yaw: +p.yaw.toFixed(3), lat: +p.lateral.toFixed(2), yawRate: +(p._yawRate||0).toFixed(3), lean: +p.lean.toFixed(2), speed: +p.speed.toFixed(1), crashed: p.crashed, health: Math.round(p.health) }; }, label);
await page.keyboard.down('ArrowUp');
await page.waitForTimeout(700);
console.log(JSON.stringify(await snap('cruise')));
await page.keyboard.down('ArrowRight');
await page.waitForTimeout(400);
console.log(JSON.stringify(await snap('right-400ms')));
await page.keyboard.up('ArrowRight');
await page.waitForTimeout(400);
await page.keyboard.down('ArrowLeft');
await page.waitForTimeout(700);
console.log(JSON.stringify(await snap('left-700ms')));
await page.keyboard.up('ArrowLeft');
await page.keyboard.up('ArrowUp');
await browser.close(); server.close();
