import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = process.argv[2] || path.join(root, 'screenshots');
await mkdir(outDir, { recursive: true });

const exeCandidates = [
  process.env.CHROMIUM_PATH,
  '/home/nd/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome',
  '/home/nd/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell',
].filter(Boolean);
const executablePath = exeCandidates.find((p) => existsSync(p));

const browser = await chromium.launch({
  headless: true,
  executablePath,
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--font-render-hinting=none',
  ],
});

const problems = [];

async function makePage(viewport) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  page.on('pageerror', (err) => problems.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') problems.push(`console.error: ${msg.text()}`);
  });
  await page.goto(pathToFileURL(path.join(root, 'index.html')).href, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__pelicanReady === true, null, { timeout: 30000 });
  await page.waitForTimeout(600);
  return page;
}

const page = await makePage({ width: 1440, height: 900 });

// ---------------------------------------------------------------- 交互断言
const before = await page.evaluate(() => ({
  paused: window.__pelican.state.paused,
  orbit: window.__pelican.state.autoOrbit,
  cam: window.__pelican.camera.position.toArray(),
}));

// 先验证骑行确实在动：距离与曲柄角度持续变化
const rideA = await page.evaluate(() => ({
  distance: window.__pelican.state.distance,
  crank: window.__pelican.state.crankAngle,
  wheel: window.__pelican.scene.getObjectByName('bicycle') ? 1 : 0,
}));
let rideB = rideA;
try {
  // 软件渲染帧率较低，用等待条件代替固定时长，避免误报
  await page.waitForFunction(
    ({ distance, crank }) =>
      window.__pelican.state.distance > distance + 0.3 &&
      Math.abs(window.__pelican.state.crankAngle - crank) > 0.5,
    { distance: rideA.distance, crank: rideA.crank },
    { timeout: 20000 },
  );
  rideB = await page.evaluate(() => ({
    distance: window.__pelican.state.distance,
    crank: window.__pelican.state.crankAngle,
  }));
} catch {
  rideB = await page.evaluate(() => ({
    distance: window.__pelican.state.distance,
    crank: window.__pelican.state.crankAngle,
  }));
}
if (!(rideB.distance > rideA.distance + 0.3)) {
  problems.push(`骑行距离没有推进（${rideA.distance.toFixed(2)} → ${rideB.distance.toFixed(2)}）`);
}
if (Math.abs(rideB.crank - rideA.crank) < 0.5) {
  problems.push('曲柄角度没有变化，踏频动画可能停了');
}
if (rideA.wheel !== 1) problems.push('场景里找不到自行车节点');

await page.click('#orbitBtn');
await page.waitForTimeout(120);
const orbitAfter = await page.evaluate(() => window.__pelican.state.autoOrbit);
if (orbitAfter !== !before.orbit) problems.push('orbit 按钮未切换自动环绕状态');

await page.click('#pauseBtn');
const pausedAfter = await page.evaluate(() => window.__pelican.state.paused);
if (pausedAfter !== true) problems.push('暂停按钮未暂停骑行');
try {
  await page.waitForFunction(() => window.__pelican.state.rideSpeed === 0, null, { timeout: 4000 });
} catch {
  problems.push('暂停后车速没有归零');
}
const distPaused1 = await page.evaluate(() => window.__pelican.state.distance);
await page.waitForTimeout(400);
const distPaused2 = await page.evaluate(() => window.__pelican.state.distance);
if (Math.abs(distPaused2 - distPaused1) > 1e-6) problems.push('暂停后仍在前进');
await page.click('#pauseBtn');
await page.waitForTimeout(300);

await page.click('#bellBtn');
await page.waitForTimeout(150);

// 拖拽旋转
await page.mouse.move(760, 430);
await page.mouse.down();
await page.mouse.move(920, 470, { steps: 8 });
await page.mouse.up();
await page.waitForTimeout(200);
const camAfter = await page.evaluate(() => window.__pelican.camera.position.toArray());
const camMoved = Math.hypot(
  camAfter[0] - before.cam[0],
  camAfter[1] - before.cam[1],
  camAfter[2] - before.cam[2],
);
if (camMoved < 0.05) problems.push(`拖拽没有改变镜头位置（位移 ${camMoved.toFixed(3)}）`);

// 空格暂停
const pausedBeforeSpace = await page.evaluate(() => window.__pelican.state.paused);
await page.keyboard.press('Space');
await page.waitForTimeout(120);
const pausedAfterSpace = await page.evaluate(() => window.__pelican.state.paused);
if (pausedAfterSpace === pausedBeforeSpace) problems.push('空格键未切换暂停状态');
await page.keyboard.press('Space');

// ---------------------------------------------------------------- 取景截图
const shots = [
  { name: 'hero', cam: [4.6, 2.7, 5.4], target: [0.15, 1.55, 0], t: 0.7 },
  { name: 'closeup', cam: [2.55, 2.15, 2.85], target: [0.35, 2.0, 0], t: 1.1 },
  { name: 'sunset', cam: [5.4, 3.1, 7.0], target: [-0.2, 1.5, -0.2], t: 0.3 },
  { name: 'low', cam: [3.4, 1.15, 4.1], target: [0.0, 1.85, 0], t: 1.5 },
  { name: 'rear', cam: [-4.3, 2.5, 4.7], target: [0.0, 1.5, 0], t: 0.9 },
];

for (const shot of shots) {
  await page.evaluate(
    ({ cam, target, t }) => {
      window.__pelican.setCamera(cam[0], cam[1], cam[2], target[0], target[1], target[2]);
      window.__pelican.freezeAt(t, true);
    },
    shot,
  );
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(outDir, `${shot.name}.png`) });
  console.log(`✓ 截图 ${shot.name}.png`);
}

await page.close();

// ---------------------------------------------------------------- 移动端
const mobile = await makePage({ width: 390, height: 844 });
await mobile.evaluate(() => {
  window.__pelican.setAutoOrbit(false);
  window.__pelican.freezeAt(0.5, true);
});
await mobile.waitForTimeout(350);
await mobile.screenshot({ path: path.join(outDir, 'mobile.png') });
console.log('✓ 截图 mobile.png');
await mobile.close();

await browser.close();

if (problems.length) {
  console.error('发现问题：');
  for (const p of problems) console.error(' -', p);
  process.exit(1);
}
console.log('✓ 交互检查通过，未发现控制台错误');
