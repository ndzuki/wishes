// 无头浏览器冒烟与截图：node tools/shot.mjs
// 启动 dist 静态服务器，在 Chromium 中加载游戏，收集 console 错误并截图。
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, stat, mkdir } from 'node:fs/promises';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const dist = join(root, 'dist');
const outDir = join(root, 'shots');
await mkdir(outDir, { recursive: true });

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json' };
const port = 5199;
const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/') p = '/index.html';
    const fp = normalize(join(dist, p));
    if (!fp.startsWith(dist)) throw new Error('bad');
    const s = await stat(fp);
    if (!s.isFile()) throw new Error('nf');
    const data = await readFile(fp);
    res.writeHead(200, { 'Content-Type': MIME[extname(fp)] || 'application/octet-stream' });
    res.end(data);
  } catch { res.writeHead(404); res.end('404'); }
});
await new Promise((r) => server.listen(port, r));

const browser = await chromium.launch({
  executablePath: '/home/nd/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-gpu-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const errors = [];
const logs = [];
page.on('console', (m) => {
  const t = `[${m.type()}] ${m.text()}`;
  logs.push(t);
  if (m.type() === 'error') errors.push(t);
});
page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message + '\n' + (e.stack || '')));

const shots = process.argv.slice(2);
const t0 = Date.now();
await page.goto(`http://localhost:${port}/`, { waitUntil: 'load', timeout: 60000 });
// 等待初始化完成（开始按钮可用）
await page.waitForFunction(() => {
  const b = document.getElementById('startBtn');
  return b && !b.disabled;
}, { timeout: 120000 }).catch(() => {});
await page.waitForTimeout(1200);
await page.screenshot({ path: join(outDir, '01-boot.png') });
console.log('boot ready in', ((Date.now() - t0) / 1000).toFixed(1), 's');

// 开始游戏
await page.click('#startBtn').catch(() => {});
await page.waitForTimeout(4000);
await page.screenshot({ path: join(outDir, '02-city.png') });

// 踩油门行驶
await page.keyboard.down('KeyW');
await page.waitForTimeout(3000);
await page.screenshot({ path: join(outDir, '03-driving.png') });
await page.keyboard.down('ShiftLeft');
await page.waitForTimeout(1500);
await page.screenshot({ path: join(outDir, '04-nitro.png') });
await page.keyboard.up('ShiftLeft');
// 转向
await page.keyboard.down('KeyA');
await page.waitForTimeout(1200);
await page.keyboard.up('KeyA');
await page.screenshot({ path: join(outDir, '05-turn.png') });
await page.keyboard.up('KeyW');

const stats = await page.evaluate(() => { try { return window.__game ? window.__game.stats() : null; } catch (e) { return { statsError: String(e) }; } });
const ready = await page.evaluate(() => (window.__game ? { ready: window.__game.ready, state: window.__game.state } : null));

// 暂停菜单
await page.keyboard.press('Escape');
await page.waitForTimeout(700);
await page.screenshot({ path: join(outDir, '06-pause.png') });
await page.keyboard.press('Escape');

// 地图
await page.keyboard.press('KeyM');
await page.waitForTimeout(700);
await page.screenshot({ path: join(outDir, '07-map.png') });
await page.keyboard.press('KeyM');

await page.waitForTimeout(800);
await page.screenshot({ path: join(outDir, '08-final.png') });

console.log(JSON.stringify({ stats, ready, errors, logCount: logs.length }, null, 2));
if (errors.length) console.log('CONSOLE ERRORS:\n' + errors.slice(0, 30).join('\n'));
if (logs.length) console.log('LOGS:\n' + logs.slice(0, 40).join('\n'));

await browser.close();
server.close();
process.exit(errors.length ? 1 : 0);
