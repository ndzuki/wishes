#!/usr/bin/env node
/**
 * 浏览器冒烟测试（需要 Playwright 与 Chrome，二者均不作为作品依赖）。
 *
 * 先启动本地预览：npm start
 * 再运行：
 *   PLAYWRIGHT_MODULE=/path/to/playwright/index.js CHROME_PATH=/usr/bin/google-chrome-stable \
 *     node tests/browser-smoke.mjs
 *
 * 环境变量：
 *   BASE_URL           默认 http://127.0.0.1:4173
 *   PLAYWRIGHT_MODULE  必填（本机全局安装 Playwright 的入口文件）
 *   CHROME_PATH        可选，本机 Chrome 可执行文件
 */
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173';
const PW = process.env.PLAYWRIGHT_MODULE || 'playwright';
let chromium;
try {
  const mod = await import(PW);
  chromium = mod.chromium || (mod.default && mod.default.chromium);
} catch (error) {
  console.error('无法加载 Playwright。请设置 PLAYWRIGHT_MODULE 指向 playwright/index.js。');
  console.error(String(error));
  process.exit(2);
}
if (!chromium) {
  console.error('Playwright 模块中没有 chromium。');
  process.exit(2);
}

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--force-color-profile=srgb'],
});

const tempDir = mkdtempSync(join(tmpdir(), 'pelican-smoke-'));

try {
  // ——— 桌面端交互 ———
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      const Native = window.AudioContext || window.webkitAudioContext;
      if (!Native) return;
      const stats = { created: 0, contexts: [] };
      function TrackedAudioContext(...args) {
        const instance = new Native(...args);
        stats.created += 1;
        stats.contexts.push(instance);
        return instance;
      }
      TrackedAudioContext.prototype = Native.prototype;
      window.AudioContext = TrackedAudioContext;
      window.webkitAudioContext = TrackedAudioContext;
      window.__audioStats = stats;
    });
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    await page.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    const snap = () => page.evaluate(() => window.__scrollDebug.snapshot());
    let s = await snap();
    check('initial autoplay on, era 0', s.autoplay && s.infoEpoch === 0 && s.progress === 0, JSON.stringify(s));

    await page.locator('.stop').nth(2).click();
    await page.waitForTimeout(1800);
    s = await snap();
    check('timeline click moves to era 2 and pauses autoplay', s.infoEpoch === 2 && Math.abs(s.progress - 2) < 0.001 && !s.autoplay, JSON.stringify(s));
    check('info title updates (山河一统)', (await page.locator('#eraTitle').innerText()) === '山河一统');

    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(1800);
    s = await snap();
    check('ArrowRight to era 3', s.infoEpoch === 3 && Math.abs(s.progress - 3) < 0.001, JSON.stringify(s));

    await page.keyboard.press('Home');
    await page.waitForTimeout(1900);
    s = await snap();
    check('Home to era 0', s.infoEpoch === 0 && Math.abs(s.progress) < 0.001, JSON.stringify(s));

    await page.keyboard.press('End');
    await page.waitForTimeout(2600);
    s = await snap();
    check('End to era 6', s.infoEpoch === 6 && Math.abs(s.progress - 6) < 0.001, JSON.stringify(s));

    await page.mouse.move(640, 400);
    await page.mouse.wheel(0, -120);
    await page.waitForTimeout(1800);
    s = await snap();
    check('wheel up goes to era 5', s.infoEpoch === 5 && Math.abs(s.progress - 5) < 0.001, JSON.stringify(s));

    await page.locator('.stop').nth(4).click();
    await page.waitForTimeout(120);
    await page.mouse.click(700, 300);
    await page.waitForTimeout(1900);
    s = await snap();
    check('plain canvas click does not cancel an in-flight transition', s.infoEpoch === 4 && Math.abs(s.progress - 4) < 0.001 && !s.tween, JSON.stringify(s));

    // 按住向左拖 → 前进
    await page.mouse.move(800, 420);
    await page.mouse.down();
    for (let i = 1; i <= 12; i += 1) { await page.mouse.move(800 - i * 32, 420); await page.waitForTimeout(16); }
    await page.mouse.up();
    await page.waitForTimeout(2000);
    s = await snap();
    check('drag left goes forward', s.infoEpoch === 5 && Math.abs(s.progress - 5) < 0.001, JSON.stringify(s));

    // 按住向右拖 → 后退
    await page.mouse.move(500, 420);
    await page.mouse.down();
    for (let i = 1; i <= 12; i += 1) { await page.mouse.move(500 + i * 32, 420); await page.waitForTimeout(16); }
    await page.mouse.up();
    await page.waitForTimeout(2000);
    s = await snap();
    check('drag right goes back', s.infoEpoch === 4 && Math.abs(s.progress - 4) < 0.001, JSON.stringify(s));

    // Space：先让焦点从时间轴按钮回到页面主体
    await page.locator('.stop').nth(1).click();
    await page.waitForTimeout(1600);
    await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await page.keyboard.press('Space');
    await page.waitForTimeout(200);
    s = await snap();
    check('Space starts autoplay', s.autoplay && (await page.locator('#playBtn').getAttribute('aria-pressed')) === 'true', JSON.stringify(s));
    await page.keyboard.press('Space');
    await page.waitForTimeout(200);
    s = await snap();
    check('Space pauses autoplay', !s.autoplay && (await page.locator('#playBtn').getAttribute('aria-pressed')) === 'false', JSON.stringify(s));

    // 声景
    await page.locator('#soundBtn').click();
    await page.waitForTimeout(900);
    s = await snap();
    check('soundscape toggles on', s.soundOn && (await page.locator('#soundBtn').getAttribute('aria-pressed')) === 'true', JSON.stringify(s));
    await page.locator('.stop').nth(3).click();
    await page.waitForTimeout(1600);
    await page.locator('#soundBtn').click();
    await page.waitForTimeout(800);
    s = await snap();
    check('soundscape toggles off cleanly after era change', !s.soundOn && (await page.locator('#soundBtn').getAttribute('aria-pressed')) === 'false', JSON.stringify(s));

    // 快速关→开→关：旧 AudioContext 必须在淡出后真正关闭，不能泄漏
    await page.waitForTimeout(700);
    for (let n = 0; n < 3; n += 1) {
      await page.locator('#soundBtn').click();
      await page.waitForTimeout(140);
      await page.locator('#soundBtn').click();
      await page.waitForTimeout(140);
    }
    await page.locator('#soundBtn').click();
    await page.waitForTimeout(950);
    s = await snap();
    const midStates = await page.evaluate(() => window.__audioStats.contexts.map((c) => c.state));
    check('rapid sound toggles leave at most one open AudioContext', s.soundOn && midStates.filter((st) => st !== 'closed').length <= 1, JSON.stringify({ open: midStates.filter((st) => st !== 'closed').length, total: midStates.length }));
    await page.locator('#soundBtn').click();
    await page.waitForTimeout(950);
    const endStates = await page.evaluate(() => window.__audioStats.contexts.map((c) => c.state));
    check('sound off closes every created AudioContext', endStates.length >= 2 && endStates.every((st) => st === 'closed'), JSON.stringify({ total: endStates.length, open: endStates.filter((st) => st !== 'closed').length }));

    // 留影下载
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 20000 }),
      page.locator('#exportBtn').click(),
    ]);
    const postcard = join(tempDir, 'postcard.png');
    await download.saveAs(postcard);
    const buf = readFileSync(postcard);
    const png = buf.length > 50000 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    const dims = png ? `${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}` : '';
    check('postcard PNG downloaded (1600x1000)', png && dims === '1600x1000' && download.suggestedFilename().endsWith('.png'), `${download.suggestedFilename()} ${dims} ${statSync(postcard).size}B`);

    // 全屏：无头环境可能被拒，必须优雅处理
    await page.locator('#fullBtn').click();
    await page.waitForTimeout(700);
    const fs = await page.evaluate(() => ({
      full: Boolean(document.fullscreenElement),
      label: document.querySelector('#fullBtn .btn-label')?.textContent,
      toast: document.getElementById('toast').textContent,
    }));
    check('fullscreen works or reports gracefully', fs.full === true || fs.toast.length > 0, JSON.stringify(fs));
    if (fs.full) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }

    check('desktop run has no console/page errors', errors.length === 0, JSON.stringify(errors));
    await ctx.close();
  }

  // ——— 自动漫游节拍 ———
  {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 760 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(12900);
    const s = await page.evaluate(() => window.__scrollDebug.snapshot());
    check('autoplay advances after the hold window', s.infoEpoch === 1 && Math.abs(s.progress - 1) < 0.001 && s.autoplay, JSON.stringify(s));
    check('autoplay run has no errors', errors.length === 0, JSON.stringify(errors));
    await ctx.close();
  }

  // ——— 减少动态 ———
  {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 760 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(700);
    const s = await page.evaluate(() => ({ snap: window.__scrollDebug.snapshot(), pressed: document.getElementById('playBtn').getAttribute('aria-pressed') }));
    check('reduced motion turns autoplay off', !s.snap.autoplay && s.snap.reducedMotion && s.pressed === 'false', JSON.stringify(s));
    await page.waitForTimeout(1400);
    const s2 = await page.evaluate(() => window.__scrollDebug.snapshot());
    check('reduced motion stays paused', s2.infoEpoch === 0 && s2.progress === 0, JSON.stringify(s2));
    check('reduced motion run has no errors', errors.length === 0, JSON.stringify(errors));
    await ctx.close();
  }

  // ——— 手机视口与滑动 ———
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    await page.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(700);
    const layout = await page.evaluate(() => {
      const R = (sel) => { const b = document.querySelector(sel).getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; };
      return {
        overflowX: document.documentElement.scrollWidth - innerWidth,
        overflowY: document.documentElement.scrollHeight - innerHeight,
        title: R('#eraTitle'), body: R('#eraBody'), tags: R('#eraTags'), footer: R('.journey'), play: R('#playBtn'), canvas: [document.getElementById('stage').width, document.getElementById('stage').height],
        labels: [...document.querySelectorAll('.glass-btn')].map((b) => b.getAttribute('aria-label')),
      };
    });
    check('mobile has no page overflow', layout.overflowX === 0 && layout.overflowY === 0, JSON.stringify(layout));
    check('mobile keeps copy above footer', layout.body.y + layout.body.h < layout.footer.y && layout.tags.y + layout.tags.h < layout.footer.y && layout.title.x >= 0 && layout.title.x + layout.title.w < 390);
    check('mobile icon buttons keep accessible names', layout.labels.every(Boolean), JSON.stringify(layout.labels));

    await page.mouse.move(300, 330);
    await page.mouse.down();
    for (let i = 1; i <= 12; i += 1) { await page.mouse.move(300 - i * 22, 330); await page.waitForTimeout(16); }
    await page.mouse.up();
    await page.waitForTimeout(2000);
    const s = await page.evaluate(() => window.__scrollDebug.snapshot());
    check('mobile swipe left advances era', s.infoEpoch === 1 && Math.abs(s.progress - 1) < 0.001, JSON.stringify(s));
    check('mobile run has no errors', errors.length === 0, JSON.stringify(errors));
    await ctx.close();
  }

  // ——— 滚轮行/页模式归一化 ———
  {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 760 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await page.locator('.stop').nth(4).click();
    await page.waitForTimeout(1700);
    await page.evaluate(() => window.dispatchEvent(new WheelEvent('wheel', { deltaY: -3, deltaMode: 1, bubbles: true, cancelable: true })));
    await page.waitForTimeout(2000);
    let s = await page.evaluate(() => window.__scrollDebug.snapshot());
    check('line-mode wheel (deltaMode=1) moves one era back', s.infoEpoch === 3 && Math.abs(s.progress - 3) < 0.001, JSON.stringify(s));
    await page.evaluate(() => window.dispatchEvent(new WheelEvent('wheel', { deltaY: 1, deltaMode: 2, bubbles: true, cancelable: true })));
    await page.waitForTimeout(2000);
    s = await page.evaluate(() => window.__scrollDebug.snapshot());
    check('page-mode wheel (deltaMode=2) moves one era forward', s.infoEpoch === 4 && Math.abs(s.progress - 4) < 0.001, JSON.stringify(s));
    check('wheel-mode run has no errors', errors.length === 0, JSON.stringify(errors));
    await ctx.close();
  }

  // ——— 最后一程的暂停 / 恢复语义 ———
  {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 760 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await page.evaluate(() => window.__scrollDebug.goToEra(6, { instant: true }));
    await page.waitForTimeout(900);
    let s = await page.evaluate(() => window.__scrollDebug.snapshot());
    check('final-era hold begins with autoplay on', s.infoEpoch === 6 && s.autoplay === true, JSON.stringify(s));
    await page.keyboard.press('Space');
    await page.waitForTimeout(250);
    s = await page.evaluate(() => window.__scrollDebug.snapshot());
    check('Space pauses during the final-era hold', s.autoplay === false && s.infoEpoch === 6, JSON.stringify(s));
    await page.keyboard.press('Space');
    await page.waitForTimeout(550);
    s = await page.evaluate(() => window.__scrollDebug.snapshot());
    check('resuming final-era hold stays at era 6', s.autoplay === true && s.infoEpoch === 6 && Math.abs(s.progress - 6) < 0.001, JSON.stringify(s));
    check('final-era run has no errors', errors.length === 0, JSON.stringify(errors));
    await ctx.close();
  }

  // ——— 视口矩阵与矮横屏 ———
  {
    const sizes = [[1920, 1080], [1366, 768], [1024, 768], [844, 390], [768, 1024], [390, 844], [360, 780], [740, 360], [667, 375], [640, 360], [568, 320]];
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${BASE}/?debug=1`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    for (const [w, h] of sizes) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(300);
      await page.evaluate(() => window.__scrollDebug.goToEra(5, { instant: true }));
      await page.waitForTimeout(220);
      const info = await page.evaluate(() => {
        const R = (sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, r: b.right, b: b.bottom }; };
        const tags = document.querySelector('#eraTags');
        const cs = getComputedStyle(tags);
        return {
          ox: document.documentElement.scrollWidth - innerWidth,
          oy: document.documentElement.scrollHeight - innerHeight,
          title: R('#eraTitle'),
          seal: R('#eraSeal'),
          body: R('#eraBody'),
          tags: R('#eraTags'),
          footer: R('.journey'),
          brand: R('.brand'),
          actions: R('.top-actions'),
          tagsShown: cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.height) > 0,
        };
      });
      const okLayout = info.ox === 0 && info.oy === 0
        && info.title.x >= 0 && info.title.r <= w && info.title.y >= 0 && info.title.b <= h
        && info.title.r <= info.seal.x
        && info.body.b <= info.footer.y
        && (!info.tagsShown || info.tags.b <= info.footer.y)
        && info.brand.r <= info.actions.x;
      check(`viewport ${w}x${h} keeps layout intact`, okLayout, okLayout ? '' : JSON.stringify(info));
    }
    check('viewport matrix run has no errors', errors.length === 0, JSON.stringify(errors));
    await ctx.close();
  }
} finally {
  await browser.close();
  rmSync(tempDir, { recursive: true, force: true });
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} browser checks passed.`);
if (failed.length) {
  console.error(JSON.stringify(failed, null, 2));
  process.exit(1);
}
