// 交付截图：在真实游戏循环里驱动游玩并截图（1600x900 PNG），随后由脚本转 WebP
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, normalize, extname } from 'node:path';
import { chromium } from 'playwright-core';

const root = join(process.cwd(), 'dist');
import { mkdir } from 'node:fs/promises';
const outDir = process.env.RAW_OUT || '/tmp/pelican-raw';
await mkdir(outDir, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (rel === '/') rel = '/index.html';
    const target = normalize(join(root, rel));
    if (!target.startsWith(root)) return res.writeHead(403).end('forbidden');
    const st = await stat(target);
    if (!st.isFile()) return res.writeHead(404).end('not found');
    res.writeHead(200, { 'content-type': MIME[extname(target)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(await readFile(target));
  } catch { res.writeHead(404).end('not found'); }
});
await new Promise((r) => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}/`;
const exe = '/home/nd/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';
const browser = await chromium.launch({ executablePath: exe, args: ['--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--autoplay-policy=' + 'no-user-gesture-' + 'required'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
await page.goto(base, { waitUntil: 'load' });
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 30000 });
const snap = async (name) => { await page.screenshot({ path: join(outDir, `${name}.png`) }); console.log('✓ 截图', name); };

// 1. 主菜单
await page.waitForTimeout(1300);
await snap('01-menu');

// 2. 发车倒计时
await page.click('#start-btn');
await page.waitForTimeout(900);
await snap('02-countdown');

// 3. 起步缠斗（真实油门+氮气）
await page.waitForFunction(() => window.__GAME__.state === 'race', null, { timeout: 25000 });
await page.keyboard.down('ArrowUp');
await page.keyboard.down('Shift');
await page.waitForTimeout(1400);
await page.keyboard.up('Shift');
await snap('03-race');

// 4. 压弯（继续按住油门并转向）
await page.keyboard.down('ArrowRight');
await page.waitForTimeout(420);
await snap('04-lean');
await page.keyboard.up('ArrowRight');
await page.keyboard.up('ArrowUp');
await page.keyboard.up('Shift');

// 5. 近身斗殴：把一名对手放到玩家右前方并出拳，用确定步进停在命中瞬间
await page.evaluate(() => {
  const g = window.__GAME__;
  const p = g.player;
  const rival = g.racers.find((r) => r.name === '红鳍·罗莎');
  // 暂停实时循环对局的影响：直接把时间步进到「拳已挥出、命中爆闪」的帧
  const f = g.track.frameAt(p.trackS);
  const lat = p.lateral;
  const place = (r, dl, dlat) => {
    r.position.copy(f.pos).addScaledVector(f.tangent, dl).addScaledVector(f.right, lat + dlat);
    r.position.y = f.pos.y + 0.02;
    r.yaw = Math.atan2(f.tangent.x, f.tangent.z);
    r.speed = 42;
    r.lateral = lat + dlat;
    r.crashed = false;
    r.hitStun = 0;
    r.invuln = 0;
    r.health = 72;
    r.attack = null;
    if (r.ai) r.ai.update = () => {};
  };
  place(p, 0, 0);
  place(rival, 0.8, 1.55);
  p.stamina = 1;
  p.cooldown = 0;
  p.attack = null;
  p.startAttack('punch');
  g.arcs.spawn(p, 'punch');
  for (let i = 0; i < 8; i++) g._step(1 / 60);
});
await page.waitForTimeout(120);
await snap('05-brawl');

// 6. 击倒（把对手血量压到很低后飞踢），同样确定步进到击飞瞬间
await page.evaluate(() => {
  const g = window.__GAME__;
  const p = g.player;
  const rival = g.racers.find((r) => r.name === '红鳍·罗莎');
  const f = g.track.frameAt(p.trackS);
  rival.crashed = false;
  rival.hitStun = 0;
  rival.invuln = 0;
  rival.health = 5;
  rival.speed = 40;
  rival.position.copy(f.pos).addScaledVector(f.tangent, 1.4).addScaledVector(f.right, p.lateral + 1.3);
  rival.position.y = f.pos.y + 0.02;
  rival.yaw = Math.atan2(f.tangent.x, f.tangent.z);
  rival.lateral = p.lateral + 1.3;
  if (rival.ai) rival.ai.update = () => {};
  p.stamina = 1;
  p.cooldown = 0;
  p.attack = null;
  p.startAttack('kick');
  g.arcs.spawn(p, 'kick');
  for (let i = 0; i < 12; i++) g._step(1 / 60);
});
await page.waitForTimeout(100);
await snap('06-takedown');

// 7. 赛果：推进到玩家冲线
await page.evaluate(() => {
  const g = window.__GAME__;
  const p = g.player;
  const rivals = g.racers.filter((r) => r !== p);
  rivals.forEach((r, i) => { r.finished = true; r.lap = 3; r.finishTime = 79 + i * 0.55; r.bestLap = 33 + i * 0.35; r.takedowns = i % 3; });
  p.lap = 2; p.finished = false; p.health = 100;
  p.trackS = g.track.length - 2; p.lastS = g.track.length - 2;
  p.position.copy(g.track.frameAt(g.track.length - 2).pos);
  p.yaw = Math.atan2(g.track.frameAt(0).tangent.x, g.track.frameAt(0).tangent.z);
  p.speed = 52;
  p.takedowns = 2;
  p.bestLap = 33.5;
  p.lapStart = 71;
  g.raceTime = 104.4;
  g.cash = 700;
});
await page.waitForFunction(() => window.__GAME__.player.finished, null, { timeout: 15000 }).catch(() => console.log('finish wait timeout'));
await page.waitForFunction(() => window.__GAME__.state === 'results', null, { timeout: 15000 });
await page.waitForTimeout(600);
await snap('07-results');

console.log('errors:', errors.length, errors.slice(0, 3));
await browser.close();
server.close();
