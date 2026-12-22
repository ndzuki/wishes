// 模型检视工具：把相机固定在鹈鹕/摩托周围拍特写，用于检查建模与贴图质量。
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, stat, mkdir } from 'node:fs/promises';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const dist = join(root, 'dist');
const outDir = join(root, 'shots');
await mkdir(outDir, { recursive: true });

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const port = 5201;
const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/') p = '/index.html';
    const fp = normalize(join(dist, p));
    if (!fp.startsWith(dist)) throw new Error('bad');
    const s = await stat(fp);
    if (!s.isFile()) throw new Error('nf');
    res.writeHead(200, { 'Content-Type': MIME[extname(fp)] || 'application/octet-stream' });
    res.end(await readFile(fp));
  } catch { res.writeHead(404); res.end('404'); }
});
await new Promise((r) => server.listen(port, r));

const browser = await chromium.launch({
  executablePath: '/home/nd/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-gpu-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`http://localhost:${port}/`, { waitUntil: 'load' });
await page.waitForFunction(() => document.getElementById('startBtn') && !document.getElementById('startBtn').disabled, { timeout: 120000 });
await page.click('#startBtn');
await page.waitForTimeout(2500);

// 冻结游戏循环中的相机控制，改为自由检视
async function inspect(name, setup) {
  await page.evaluate((s) => {
    const g = window.__game;
    g.__frozen = true;
    g.chaseCam.update = () => {};
    g.camera.position.set(s.cx, s.cy, s.cz);
    g.camera.up.set(0, 1, 0);
    g.camera.lookAt(s.tx, s.ty, s.tz);
    g.camera.fov = s.fov || 45;
    g.camera.updateProjectionMatrix();
  }, setup);
  await page.waitForTimeout(700);
  await page.screenshot({ path: join(outDir, `inspect-${name}.png`) });
}

const base = await page.evaluate(() => {
  const g = window.__game;
  return { x: g.rider.pos.x, z: g.rider.pos.z, yaw: g.rider.yaw, y: g.rider.y };
});

await inspect('bike-side', {
  cx: base.x + Math.cos(base.yaw) * 5.2, cy: 1.6, cz: base.z - Math.sin(base.yaw) * 5.2,
  tx: base.x, ty: 1.0, tz: base.z, fov: 42,
});
await inspect('bike-front', {
  cx: base.x - Math.sin(base.yaw) * -4.2, cy: 1.7, cz: base.z - Math.cos(base.yaw) * -4.2,
  tx: base.x, ty: 1.1, tz: base.z, fov: 40,
});
await inspect('bike-back', {
  cx: base.x + Math.sin(base.yaw) * -4.2, cy: 1.9, cz: base.z + Math.cos(base.yaw) * -4.2,
  tx: base.x, ty: 1.1, tz: base.z, fov: 40,
});
await inspect('bike-above', {
  cx: base.x + 3, cy: 5.5, cz: base.z + 4,
  tx: base.x, ty: 0.8, tz: base.z, fov: 45,
});
// 城市全景
await inspect('city-aerial', { cx: 120, cy: 140, cz: 180, tx: 0, ty: 40, tz: 0, fov: 55 });
await inspect('street', { cx: base.x + 3, cy: 2.0, cz: base.z + 8, tx: base.x, ty: 2.2, tz: base.z - 12, fov: 60 });

console.log(JSON.stringify({ base, errors }, null, 2));
await browser.close();
server.close();
