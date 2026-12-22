// 玩法自动化冒烟：接任务、行驶、通缉、上下车、改装、收集
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, stat, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const dist = join(process.cwd(), 'dist');
const out = join(process.cwd(), 'shots'); await mkdir(out, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const server = createServer(async (req, res) => {
  try { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p === '/') p = '/index.html';
    const fp = normalize(join(dist, p)); if (!fp.startsWith(dist)) throw new Error('bad');
    const s = await stat(fp); if (!s.isFile()) throw new Error('nf');
    res.writeHead(200, { 'Content-Type': MIME[extname(fp)] || 'application/octet-stream' }); res.end(await readFile(fp));
  } catch { res.writeHead(404); res.end('404'); }
});
await new Promise(r => server.listen(5215, r));
const b = await chromium.launch({ executablePath: '/home/nd/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome', args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:5215/', { waitUntil: 'load' });
await p.waitForFunction(() => document.getElementById('startBtn') && !document.getElementById('startBtn').disabled, { timeout: 180000, polling: 250 });
await p.click('#startBtn');
await p.waitForTimeout(1200);

const results = {};
// 1) 直接把玩家挪到任务点，测试接单
results.missionStart = await p.evaluate(() => {
  const g = window.__game;
  const m = g.missions.available[0];
  g.rider.reset(m.x, m.z + 3, 0);
  const prompt = g.missions.getNearbyPrompt(g.rider);
  g.interact();
  return { prompt: prompt && prompt.kind, active: g.missions.active && g.missions.active.type };
});
await p.waitForTimeout(800);
await p.screenshot({ path: join(out, 'play-01-mission.png') });

// 2) 传送到取货点，完成第一阶段
results.deliverStage = await p.evaluate(() => {
  const g = window.__game;
  const a = g.missions.active; if (!a) return 'no active mission';
  const t = g.missions.getActiveTarget();
  g.rider.reset(t.x, t.z + 2, 0);
  g.missions.update(0.016, g.rider, g.time);
  return { stage: g.missions.active.stage };
});
await p.waitForTimeout(600);

// 3) 触发通缉：撞墙/犯罪
results.wanted = await p.evaluate(() => {
  const g = window.__game;
  g.police.addCrime(2.5, 'test');
  g.police.update(0.5, g.rider, () => {}, g.time + 1);
  return { wanted: g.police.wanted, level: g.police.level, drones: g.police.drones.filter(d=>d.active).length, cars: g.police.cars.filter(c=>c.active).length };
});
await p.waitForTimeout(2500);
await p.screenshot({ path: join(out, 'play-02-wanted.png') });

// 4) 下车 / 上车
results.onFoot = await p.evaluate(() => {
  const g = window.__game;
  g.rider.mode = 'bike';
  g.interact();
  const mode = g.rider.mode;
  g.interact();
  return { afterDismount: mode, afterMount: g.rider.mode };
});

// 5) 改装工坊
results.garage = await p.evaluate(() => {
  const g = window.__game;
  g.cash = 5000;
  g.openGarage();
  const btns = document.querySelectorAll('#upgradeList .upg-buy').length;
  const first = document.querySelector('#upgradeList .upg-buy');
  const before = g.cash;
  first && first.click();
  return { rows: btns, spent: before - g.cash, engine: g.upgrades.engine, visible: !document.getElementById('garage').classList.contains('hidden') };
});
await p.waitForTimeout(700);
await p.screenshot({ path: join(out, 'play-03-garage.png') });
await p.evaluate(() => window.__game.closeGarage());

// 6) 收集品拾取
results.collect = await p.evaluate(() => {
  const g = window.__game;
  const c = g.missions.collectibles.find(c => !c.taken);
  g.rider.reset(c.x, c.z + 1, 0);
  g.missions.update(0.016, g.rider, g.time);
  return { taken: c.taken, count: g.missions.collectedCount, cash: g.cash };
});

// 7) 竞速任务
results.race = await p.evaluate(() => {
  const g = window.__game;
  g.missions.cancelMission();
  g.missions.cooldown = 0;
  const ok = g.missions.startMission('race');
  return { started: ok, type: g.missions.active && g.missions.active.type, gates: g.missions.active && g.missions.active.gates.length };
});
await p.waitForTimeout(900);
await p.screenshot({ path: join(out, 'play-04-race.png') });

// 8) 音效与电台
results.audio = await p.evaluate(() => {
  const g = window.__game;
  g.audio.playSfx('pickup'); g.audio.playSfx('cash'); g.audio.playSfx('nitro');
  const info = g.audio.nextStation();
  return { station: info && info.name, ctx: g.audio.ctx ? g.audio.ctx.state : 'none' };
});

// 9) 最终状态
results.final = await p.evaluate(() => window.__game.stats());
console.log(JSON.stringify({ results, errs }, null, 1));
await b.close(); server.close();
