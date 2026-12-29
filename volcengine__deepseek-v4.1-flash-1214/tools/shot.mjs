// 本地自测：用无头 Chromium（SwiftShader 软件 WebGL）打开构建产物并截图。
// 用法：node tools/shot.mjs [outPrefix] [view1,view2,...] [--size=1600x1000] [--crank=1.2] [--wait=1500]
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flags = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? '1']; }));
const pos = args.filter((a) => !a.startsWith('--'));
const prefix = pos[0] || 'shot';
const views = (pos[1] || 'hero').split(',');
const [W, H] = (flags.size || '1440x900').split('x').map(Number);
const outDir = path.join(ROOT, flags.out || 'tools/shots');
fs.mkdirSync(outDir, { recursive: true });

const require = createRequire('/home/nd/.local/share/mise/installs/node/26.13.1/lib/node_modules/@playwright/mcp/node_modules/');
const { chromium } = require('playwright-core');
const exe = process.env.HOME + '/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';
const browser = await chromium.launch({
  executablePath: exe,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-gpu-sandbox', '--enable-webgl', '--disable-dev-shm-usage'],
});
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: Number(flags.dpr || 1) });
const logs = [];
page.on('console', (m) => { const t = m.type(); if (t === 'error' || t === 'warning' || flags.verbose) logs.push(`[${t}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${(e.stack || '').split('\n').slice(0, 6).join('\n')}`));
page.on('requestfailed', (r) => logs.push(`[reqfail] ${r.url()} ${r.failure()?.errorText}`));

// 本地测试环境访问 Google Fonts 会挂起：直接中止字体请求（产物在线上仍会正常加载字体）
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
const url = pathToFileURL(path.join(ROOT, 'dist', 'manifest.html')).href;
const t0 = Date.now();
await page.goto(url, { waitUntil: 'commit', timeout: 120000 });
try {
  await page.waitForFunction(() => window.__gold && document.getElementById('loading')?.hidden === true, null, { timeout: Number(flags.timeout || 180000) });
} catch (e) {
  logs.push('[wait-timeout] __gold not ready: ' + e.message.split('\n')[0]);
}
console.log(`ready in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
const info = await page.evaluate(() => {
  if (!window.__gold) return { marks: window.__marks };
  const g = window.__gold; const r = g.renderer.info;
  return { calls: r.render.calls, tris: r.render.triangles, geos: r.memory.geometries, tex: r.memory.textures, programs: r.programs?.length, marks: window.__marks };
});
console.log('render info', JSON.stringify(info));

for (const v of views) {
  await page.evaluate(([view, crank]) => {
    const g = window.__gold; if (!g) return;
    g.setAuto(false); g.setPlay(false);
    if (crank !== null) g.state.crankAngle = crank;
    if (view.includes(':')) {
      // 自定义机位 px,py,pz,tx,ty,tz
      const n = view.replace(/^cam:/, '').split('_').map(Number);
      g.setCamera(n[0], n[1], n[2], n[3], n[4], n[5]);
    } else if (view === 'ui') {
      // 保留界面
    } else g.setView(view);
  }, [v, flags.crank !== undefined ? Number(flags.crank) : 1.1]);
  // 等至少 3 帧真正用新机位渲染完（软件渲染一帧可能好几秒），否则截到的是上一张画面
  await page.evaluate(() => new Promise((res) => { let n = 0; const f = () => { if (++n >= 3) res(); else requestAnimationFrame(f); }; requestAnimationFrame(f); }));
  await page.waitForTimeout(Number(flags.wait || 300));
  const name = v.replace(/[^a-z0-9]+/gi, '_').slice(0, 40);
  const file = path.join(outDir, `${prefix}_${name}.png`);
  await page.screenshot({ path: file, type: 'png' });
  console.log('saved', path.relative(ROOT, file));
}
if (logs.length) console.log('--- console ---\n' + logs.slice(0, 40).join('\n'));
else console.log('console: clean');
await browser.close();
