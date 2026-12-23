// 逻辑层全流程验证：不经渲染，按 60Hz 直接推进 _step 跑完 3 圈，
// 检查倒计时→比赛→冲线→结算的数据完整性（用玩家自动驾驶）。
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
const tmp = process.env.TMPDIR_OUT || '/tmp/dsh-sessions/session-539c4e2bb1de3695369c32f2';
const exe = '/home/nd/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';
const browser = await chromium.launch({ executablePath: exe, args: ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-' + 'unsafe-swiftshader', '--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
page.on('console', (m) => { if (m.type() === 'error') console.log('[console.error]', m.text()); });
await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'load' });
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 30000 });
await page.evaluate(() => {
  const g = window.__GAME__;
  g.startRace();
  // 玩家自动驾驶（复用 RacerAI 逻辑，关闭玩家自己的攻击 ambition）
  const pilot = Object.create(Object.getPrototypeOf(g.ais[0]));
  Object.assign(pilot, { racer: g.player, aggro: 0.15, skill: 0.95, speedFactor: 1.02, think: 0, lane: 0, laneTarget: 0, laneTimer: 0, target: null, targetTimer: 0, holdNitro: 0, wander: 0, finished: false, attackTimer: 99 });
  g.ais.push(pilot);
  g.__pilot = pilot;
});
const stats = await page.evaluate(() => {
  const g = window.__GAME__;
  const dt = 1 / 60;
  const timeline = [];
  let steps = 0;
  let crashes = 0;
  let lastCrashed = false;
  const lastPlace = { v: 99 };
  for (; steps < 60 * 240; steps++) {
    g._step(dt);
    g.time += dt;
    const p = g.player;
    if (p.crashed && !lastCrashed) crashes++;
    lastCrashed = p.crashed;
    if (steps % 300 === 0) timeline.push({ t: +g.raceTime.toFixed(1), state: g.state, lap: p.lap, s: Math.round(p.trackS), place: p.place, hp: Math.round(p.health), spd: Math.round(p.speed * 3.6), crashes, aiFinished: g.racers.filter(r => !r.isPlayer && r.finished).length });
    if (g.state === 'results') break;
  }
  return { steps, state: g.state, raceTime: +g.raceTime.toFixed(2), timeline, results: {
    title: document.querySelector('#results-title').textContent,
    sub: document.querySelector('#results-sub').textContent,
    rows: [...document.querySelectorAll('#results-table tbody tr')].map(tr => [...tr.children].map(td => td.textContent.trim())),
    stats: [...document.querySelectorAll('.result-chip')].map(e => e.textContent.trim()),
    podium: [...document.querySelectorAll('.podium-slot .who')].map(e => e.textContent.trim()),
  }, racers: g.racers.map(r => ({ name: r.name, place: r.place, lap: r.lap, finished: r.finished, finishTime: +r.finishTime.toFixed(2), best: r.bestLap === Infinity ? null : +r.bestLap.toFixed(2), hp: Math.round(r.health), takedowns: r.takedowns, crashed: r.crashed })) };
});
console.log(JSON.stringify(stats, null, 1));
await page.screenshot({ path: join(tmp, 'logic-results.png') });
console.log('errors:', errors.length, errors.slice(0, 3));
await browser.close(); server.close();
