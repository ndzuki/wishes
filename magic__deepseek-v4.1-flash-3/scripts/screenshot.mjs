import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';

const root = resolve(import.meta.dirname, '..');
const pageUrl = pathToFileURL(resolve(root, 'pelican-ride.html')).href;
const outDir = process.env.SHOT_DIR || resolve(root, 'screenshots/raw');
await mkdir(outDir, { recursive: true });

const executablePath =
  process.env.CHROMIUM_PATH || '/home/nd/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
    '--hide-scrollbars',
  ],
});

const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  acceptDownloads: true,
});
const page = await context.newPage();
const consoleErrors = [];
const pageErrors = [];
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text());
  if (message.type() === 'warning') console.log(`[browser warning] ${message.text()}`);
});
page.on('pageerror', (error) => pageErrors.push(error.message));

async function shot(name) {
  await page.mouse.move(760, 420);
  await page.waitForTimeout(250);
  await page.screenshot({ path: resolve(outDir, `${name}.png`), type: 'png' });
  console.log(`  captured ${name}.png`);
}

async function waitForScene() {
  await page.waitForFunction(() => document.body.dataset.ready === 'true', null, { timeout: 30000 });
  await page.waitForTimeout(2300);
}

try {
  console.log(`→ ${pageUrl}`);
  await page.goto(pageUrl, { waitUntil: 'load' });
  await waitForScene();

  const initialState = await page.evaluate(() => window.__PELICAN__.getState());
  console.log('initial state:', JSON.stringify(initialState));

  await shot('sunset');

  // 交互冒烟：播放/暂停
  await page.locator('#playBtn').click();
  await page.waitForTimeout(200);
  const pausedState = await page.evaluate(() => window.__PELICAN__.getState());
  if (!pausedState.paused) throw new Error('播放/暂停按钮未生效');
  await page.locator('#playBtn').click();
  await page.waitForTimeout(200);
  const resumedState = await page.evaluate(() => window.__PELICAN__.getState());
  if (resumedState.paused) throw new Error('恢复播放按钮未生效');
  console.log('  play/pause interaction OK');

  // 交互冒烟：速度滑块
  await page.evaluate(() => {
    const slider = document.getElementById('speedSlider');
    slider.value = '6.2';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const speedText = await page.locator('#speedValue').textContent();
  if (speedText !== '22.3') throw new Error(`速度读数不符合预期：${speedText}`);
  console.log('  speed slider interaction OK');

  // 交互冒烟：车铃
  await page.locator('#bellBtn').click();
  await page.waitForTimeout(300);
  console.log('  bell interaction OK');

  // 镜头切换
  await page.locator('#cameraBtn').click();
  await page.waitForTimeout(2200);
  const frontState = await page.evaluate(() => window.__PELICAN__.getState());
  if (frontState.cameraMode !== 'front') throw new Error(`镜头切换未生效：${frontState.cameraMode}`);
  await shot('front');
  console.log('  camera interaction OK');

  // 回到侧拍
  await page.evaluate(() => window.__PELICAN__.setCameraMode(0));
  await page.waitForTimeout(1500);

  // 晴昼
  await page.locator('#moodBtn').click();
  await page.waitForTimeout(2700);
  const dayState = await page.evaluate(() => window.__PELICAN__.getState());
  if (dayState.mood !== 'day') throw new Error(`天气切换未生效：${dayState.mood}`);
  await shot('day');

  // 星夜
  await page.locator('#moodBtn').click();
  await page.waitForTimeout(2700);
  const nightState = await page.evaluate(() => window.__PELICAN__.getState());
  if (nightState.mood !== 'night') throw new Error(`天气切换未生效：${nightState.mood}`);
  await shot('night');
  console.log('  mood interaction OK');

  // 明信片下载
  const downloadPromise = page.waitForEvent('download', { timeout: 15000 });
  await page.locator('#postcardBtn').click();
  const download = await downloadPromise;
  const downloadPath = resolve(outDir, 'postcard-test.png');
  await download.saveAs(downloadPath);
  console.log(`  postcard download OK -> ${downloadPath}`);

  // 手机竖屏布局
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.evaluate(() => window.__PELICAN__.setMood(0));
  await page.waitForTimeout(2700);
  await shot('mobile');
  console.log('  mobile layout captured');

  const finalState = await page.evaluate(() => window.__PELICAN__.getState());
  console.log('final state:', JSON.stringify(finalState));

  if (consoleErrors.length || pageErrors.length) {
    console.error('console errors:', consoleErrors);
    console.error('page errors:', pageErrors);
    process.exitCode = 1;
  } else {
    console.log('✓ 无 console error / page error');
  }
} finally {
  await browser.close();
}
