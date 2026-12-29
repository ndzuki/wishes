// 交互自测：按钮点击、机位切换、拖拽接管、键盘可达性
import { createRequire } from 'node:module';
import path from 'node:path'; import fs from 'node:fs';
const require = createRequire('/home/nd/.local/share/mise/installs/node/26.13.1/lib/node_modules/@playwright/mcp/node_modules/');
const { chromium } = require('playwright-core');
const exe = process.env.HOME + '/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';
const browser = await chromium.launch({ executablePath: exe, args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
const errs = [];
page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errs.push(m.text().slice(0, 300)); });
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
let html = fs.readFileSync('dist/manifest.html', 'utf8').replace(/<link rel="preconnect"[^>]*>/g, '').replace(/<link rel="stylesheet" href="https:\/\/fonts[^>]*>/g, '');
fs.writeFileSync('tools/test_page.html', html);
await page.goto('file://' + path.resolve('tools/test_page.html'), { waitUntil: 'commit' });
await page.waitForFunction(() => window.__gold && document.getElementById('loading')?.hidden === true, null, { timeout: 300000 });
const R = {};
// 1) 初始状态
R.init = await page.evaluate(() => ({ auto: window.__gold.controls.autoRotate, paused: window.__gold.state.paused, autoBtn: document.getElementById('btn-auto').getAttribute('aria-pressed'), playBtn: document.getElementById('btn-play').getAttribute('aria-pressed') }));
// 2) 点击“自动环绕”
await page.click('#btn-auto');
R.afterAuto = await page.evaluate(() => ({ auto: window.__gold.controls.autoRotate, text: document.getElementById('btn-auto').textContent, pressed: document.getElementById('btn-auto').getAttribute('aria-pressed') }));
// 3) 点击“暂停踩踏”，并确认曲柄角不再变化
await page.click('#btn-play');
const c0 = await page.evaluate(() => { const g = window.__gold; g.state.crankAngle = 1.0; return g.state.crankAngle; });
await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
R.afterPause = await page.evaluate(() => ({ paused: window.__gold.state.paused, crank: window.__gold.state.crankAngle, text: document.getElementById('btn-play').textContent }));
// 4) 机位按钮
await page.click('[data-view="face"]');
R.afterView = await page.evaluate(() => { const g = window.__gold; return { pressed: Array.from(document.querySelectorAll('[data-view]')).map((b) => b.dataset.view + ':' + b.getAttribute('aria-pressed')).join(','), hasAnim: !!g.camAnim }; });
// 5) 滑杆
await page.evaluate(() => { const s = document.getElementById('speed'); s.value = '9'; s.dispatchEvent(new Event('input', { bubbles: true })); });
R.afterSpeed = await page.evaluate(() => window.__gold.state.targetSpeed);
// 6) 键盘：Tab 到按钮并回车
await page.focus('#btn-play'); await page.keyboard.press('Enter');
R.afterKey = await page.evaluate(() => ({ paused: window.__gold.state.paused, pressed: document.getElementById('btn-play').getAttribute('aria-pressed') }));
// 7) 画布拖拽：pointer 拖动应接管相机（关闭自动环绕、取消预设按钮高亮）
await page.evaluate(() => { const g = window.__gold; g.setAuto(true); g.setView('hero'); g.setAuto(true); });
const box = await page.locator('#stage').boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2 + 10, { steps: 4 }); await page.mouse.up();
R.afterDrag = await page.evaluate(() => ({ auto: window.__gold.controls.autoRotate, pressed: Array.from(document.querySelectorAll('[data-view]')).some((b) => b.getAttribute('aria-pressed') === 'true') }));
// 8) 页面不横向滚动 & 无越界按钮
R.layout = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, sh: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight }));
console.log(JSON.stringify(R, null, 1));
console.log('errors:', errs.length ? errs.join('\n') : 'none');
await browser.close();
