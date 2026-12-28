import * as THREE from 'three';
import './style.css';
import { buildTrack } from './track.js';
import { Racer } from './racer.js';
import { ItemManager, ITEM_TYPES } from './items.js';
import { SoundEngine } from './audio.js';

// ==================== DOM 引用 ====================
const canvas = document.getElementById('game-canvas');
const hudEl = document.getElementById('hud');
const startScreen = document.getElementById('start-screen');
const finishScreen = document.getElementById('finish-screen');
const btnStart = document.getElementById('btn-start');
const btnRestart = document.getElementById('btn-restart');
const btnMute = document.getElementById('btn-mute');
const btnReset = document.getElementById('btn-reset');

const rankNumEl = document.getElementById('rank-num');
const rankSuffixEl = document.getElementById('rank-suffix');
const lapDisplayEl = document.getElementById('lap-display');
const timeDisplayEl = document.getElementById('time-display');
const coinDisplayEl = document.getElementById('coin-display');
const itemSlotEl = document.getElementById('item-slot');
const itemIconEl = document.getElementById('item-icon');
const itemNameEl = document.getElementById('item-name');
const centerBannerEl = document.getElementById('center-banner');
const toastFeedEl = document.getElementById('toast-feed');
const speedNumEl = document.getElementById('speed-num');
const driftWrapEl = document.getElementById('drift-meter-wrap');
const driftBarFillEl = document.getElementById('drift-bar-fill');
const driftLabelEl = document.getElementById('drift-label');
const minimapCanvas = document.getElementById('minimap-canvas');
const minimapCtx = minimapCanvas.getContext('2d');

// ==================== Three.js 场景初始化 ====================
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x7dd3fc);
scene.fog = new THREE.Fog(0x7dd3fc, 160, 480);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 900);

// 阳光明媚的马里奥海滨光照
const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0xfde68a, 0.95);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
sunLight.position.set(110, 145, 75);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 20;
sunLight.shadow.camera.far = 420;
const d = 190;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
scene.add(sunLight);

// ==================== 构建赛道、道具与车手 ====================
const track = buildTrack(scene);
const itemManager = new ItemManager(scene);
const sound = new SoundEngine();

const RACER_PROFILES = [
  {
    id: 'player',
    name: '红帽鹈鹕（你）',
    isPlayer: true,
    colorHex: '#ef4444',
    appearance: { frameColor: 0xef4444, helmetColor: 0xef4444, accentColor: 0xfacc15, featherColor: 0xffffff },
  },
  {
    id: 'ai-blue',
    name: '蓝浪鹈鹕',
    isPlayer: false,
    colorHex: '#3b82f6',
    aiSkill: 0.95,
    aiLaneOffset: -3.2,
    appearance: { frameColor: 0x2563eb, helmetColor: 0x1d4ed8, accentColor: 0x38bdf8, featherColor: 0xf1f5f9 },
  },
  {
    id: 'ai-green',
    name: '椰林鹈鹕',
    isPlayer: false,
    colorHex: '#22c55e',
    aiSkill: 0.91,
    aiLaneOffset: 3.2,
    appearance: { frameColor: 0x16a34a, helmetColor: 0x15803d, accentColor: 0xa3e635, featherColor: 0xfefce8 },
  },
  {
    id: 'ai-purple',
    name: '紫电鹈鹕',
    isPlayer: false,
    colorHex: '#a855f7',
    aiSkill: 0.88,
    aiLaneOffset: 0.2,
    appearance: { frameColor: 0x9333ea, helmetColor: 0x7e22ce, accentColor: 0xf472b6, featherColor: 0xfaf5ff },
  },
];

const racers = [];
let player = null;

function getGridPose(gridIndex) {
  // 起跑格排在起终点后方
  const sampleIdx = (track.samples.length - 4 - Math.floor(gridIndex / 2) * 3) % track.samples.length;
  const s = track.samples[sampleIdx];
  const lateral = gridIndex % 2 === 0 ? -3.4 : 3.4;
  const pos = s.pos.clone().addScaledVector(s.right, lateral);
  const yaw = Math.atan2(s.tangent.x, s.tangent.z);
  return { pos, yaw, sampleIdx };
}

RACER_PROFILES.forEach((profile, idx) => {
  const pose = getGridPose(idx);
  const r = new Racer(scene, {
    ...profile,
    startPos: pose.pos,
    startYaw: pose.yaw,
    startIndex: pose.sampleIdx,
  });
  racers.push(r);
  if (r.isPlayer) player = r;
});

// ==================== 游戏状态与输入 ====================
let gameState = 'menu'; // 'menu' | 'countdown' | 'racing' | 'finished'
let totalLaps = 3;
let countdownTimer = 0;
let lastCountdownInt = 4;
let raceTime = 0;
let rocketWindowHit = false;
let bannerTimer = 0;

const input = {
  up: false,
  down: false,
  left: false,
  right: false,
  drift: false,
  useItem: false,
};

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (code === 'KeyW' || code === 'ArrowUp') input.up = true;
  if (code === 'KeyS' || code === 'ArrowDown') input.down = true;
  if (code === 'KeyA' || code === 'ArrowLeft') input.left = true;
  if (code === 'KeyD' || code === 'ArrowRight') input.right = true;
  if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Space') input.drift = true;
  if (code === 'KeyE' || code === 'KeyJ' || code === 'Enter') {
    if (gameState === 'racing') input.useItem = true;
  }
  if (code === 'KeyR' && gameState === 'racing') resetPlayerToTrack();
  if (code === 'KeyM') toggleMute();
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'KeyW' || code === 'ArrowUp') input.up = false;
  if (code === 'KeyS' || code === 'ArrowDown') input.down = false;
  if (code === 'KeyA' || code === 'ArrowLeft') input.left = false;
  if (code === 'KeyD' || code === 'ArrowRight') input.right = false;
  if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Space') input.drift = false;
  if (code === 'KeyE' || code === 'KeyJ' || code === 'Enter') input.useItem = false;
});

// 圈数选择
document.querySelectorAll('.lap-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.lap-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    totalLaps = Number(btn.dataset.laps) || 3;
  });
});

btnStart.addEventListener('click', startRace);
btnRestart.addEventListener('click', startRace);
btnMute.addEventListener('click', toggleMute);
btnReset.addEventListener('click', resetPlayerToTrack);

function toggleMute() {
  sound.init();
  sound.setMuted(!sound.muted);
  btnMute.textContent = sound.muted ? '🔇' : '🔊';
}

function resetPlayerToTrack() {
  if (!player) return;
  const s = track.samples[player.trackIndex];
  player.pos.copy(s.pos);
  player.yaw = Math.atan2(s.tangent.x, s.tangent.z);
  player.speed = 0;
  player.isDrifting = false;
  showToast('已重置回赛道中心！');
}

function showBanner(text, duration = 1.2) {
  centerBannerEl.textContent = text;
  centerBannerEl.classList.add('show');
  bannerTimer = duration;
}

function showToast(msg) {
  const el = document.createElement('div');
  el.className = 'toast-msg';
  el.textContent = msg;
  toastFeedEl.appendChild(el);
  setTimeout(() => el.remove(), 2200);
}

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const cs = Math.floor((sec * 100) % 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function startRace() {
  sound.init();
  sound.startBgm();
  itemManager.clear();

  racers.forEach((r, idx) => {
    const pose = getGridPose(idx);
    r.reset(pose.pos, pose.yaw, pose.sampleIdx);
  });

  startScreen.classList.add('hidden');
  finishScreen.classList.add('hidden');
  hudEl.classList.remove('hidden');

  gameState = 'countdown';
  countdownTimer = 3.2;
  lastCountdownInt = 4;
  raceTime = 0;
  rocketWindowHit = false;
  lapDisplayEl.textContent = `1 / ${totalLaps}`;
}

function showFinishScreen() {
  gameState = 'finished';
  sound.playFinish();
  sound.stopBgm();

  const sorted = [...racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });

  const playerRank = sorted.indexOf(player) + 1;
  document.getElementById('finish-trophy').textContent =
    playerRank === 1 ? '🏆' : playerRank === 2 ? '🥈' : playerRank === 3 ? '🥉' : '🏁';
  document.getElementById('finish-title').textContent = `第 ${playerRank} 名！`;
  document.getElementById('finish-total-time').textContent = formatTime(player.finishTime);
  document.getElementById('finish-best-lap').textContent =
    player.bestLapTime < Infinity ? formatTime(player.bestLapTime) : formatTime(player.finishTime);
  document.getElementById('finish-coins').textContent = `${player.coins} / 10`;

  const listEl = document.getElementById('standings-list');
  listEl.innerHTML = '';
  sorted.forEach((r, i) => {
    const row = document.createElement('div');
    row.className = `standing-row ${r.isPlayer ? 'is-player' : ''}`;
    const timeStr = r.finished ? formatTime(r.finishTime) : '行驶中';
    row.innerHTML = `<span>#${i + 1} ${r.name}</span><span class="mono">${timeStr}</span>`;
    listEl.appendChild(row);
  });

  finishScreen.classList.remove('hidden');
}

// ==================== 小地图绘制 ====================
let minimapBounds = null;
function computeMinimapBounds() {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const s of track.samples) {
    if (s.pos.x < minX) minX = s.pos.x;
    if (s.pos.x > maxX) maxX = s.pos.x;
    if (s.pos.z < minZ) minZ = s.pos.z;
    if (s.pos.z > maxZ) maxZ = s.pos.z;
  }
  minimapBounds = { minX, maxX, minZ, maxZ };
}
computeMinimapBounds();

function drawMinimap() {
  const ctx = minimapCtx;
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  ctx.clearRect(0, 0, w, h);

  const pad = 16;
  const spanX = minimapBounds.maxX - minimapBounds.minX;
  const spanZ = minimapBounds.maxZ - minimapBounds.minZ;
  const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);

  const mapX = (x) => pad + (x - minimapBounds.minX) * scale;
  const mapY = (z) => pad + (z - minimapBounds.minZ) * scale;

  // 赛道轮廓
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    const px = mapX(s.pos.x);
    const py = mapY(s.pos.z);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 7;
  ctx.stroke();

  // 车手圆点
  racers.forEach((r) => {
    ctx.beginPath();
    ctx.arc(mapX(r.pos.x), mapY(r.pos.z), r.isPlayer ? 5.5 : 4, 0, Math.PI * 2);
    ctx.fillStyle = r.colorHex;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
  });
}

// ==================== 相机跟随 ====================
const camPosSmooth = new THREE.Vector3();
const camLookSmooth = new THREE.Vector3();
let camInit = false;

function updateCamera(dt, elapsed) {
  if (gameState === 'menu') {
    // 菜单界面：优雅环绕运镜展示骑车鹈鹕与海滨赛道
    const angle = elapsed * 0.35;
    const target = player.pos;
    camera.position.set(
      target.x + Math.sin(angle) * 11,
      target.y + 4.8,
      target.z + Math.cos(angle) * 11
    );
    camera.lookAt(target.x, target.y + 1.6, target.z);
    return;
  }

  const dist = player.boostTimer > 0 ? 10.6 : 9.4;
  const height = 4.6;
  const desiredPos = new THREE.Vector3(
    player.pos.x - Math.sin(player.yaw) * dist,
    player.pos.y + height,
    player.pos.z - Math.cos(player.yaw) * dist
  );
  const desiredLook = new THREE.Vector3(
    player.pos.x + Math.sin(player.yaw) * 6.5,
    player.pos.y + 1.8,
    player.pos.z + Math.cos(player.yaw) * 6.5
  );

  if (!camInit) {
    camPosSmooth.copy(desiredPos);
    camLookSmooth.copy(desiredLook);
    camInit = true;
  } else {
    camPosSmooth.lerp(desiredPos, Math.min(1, dt * 8.5));
    camLookSmooth.lerp(desiredLook, Math.min(1, dt * 11));
  }

  // 加速时 FOV 拉宽增强速度感
  const targetFov = player.boostTimer > 0 ? 74 : 62;
  camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
  camera.updateProjectionMatrix();

  camera.position.copy(camPosSmooth);
  camera.lookAt(camLookSmooth);
}

// ==================== HUD 刷新 ====================
function updateHud() {
  if (gameState === 'menu') return;

  // 排名
  const rank = racers.filter((r) => r.totalProgress > player.totalProgress).length + 1;
  const suffixes = ['st', 'nd', 'rd', 'th'];
  rankNumEl.textContent = String(rank);
  rankSuffixEl.textContent = suffixes[Math.min(3, rank - 1)];

  lapDisplayEl.textContent = `${Math.min(player.lap, totalLaps)} / ${totalLaps}`;
  timeDisplayEl.textContent = formatTime(raceTime);
  coinDisplayEl.textContent = String(player.coins);

  // 速度表（映射为直观的马车 KM/H）
  const kmh = Math.round(Math.abs(player.speed) * 3.1);
  speedNumEl.textContent = String(kmh);
  speedNumEl.style.color = player.boostTimer > 0 ? '#facc15' : '#38bdf8';

  // 漂移蓄力条
  if (player.isDrifting) {
    driftWrapEl.classList.add('active');
    const pct = Math.min(100, (player.driftCharge / 2.2) * 100);
    driftBarFillEl.style.width = `${pct}%`;
    if (player.driftTier === 3) {
      driftBarFillEl.style.background = '#c084fc';
      driftLabelEl.textContent = '紫火 MAX！松开喷射';
    } else if (player.driftTier === 2) {
      driftBarFillEl.style.background = '#f97316';
      driftLabelEl.textContent = '橙火 2 档！';
    } else if (player.driftTier === 1) {
      driftBarFillEl.style.background = '#38bdf8';
      driftLabelEl.textContent = '蓝火 1 档';
    } else {
      driftBarFillEl.style.background = '#94a3b8';
      driftLabelEl.textContent = '漂移蓄力中...';
    }
  } else {
    driftWrapEl.classList.remove('active');
  }

  // 道具槽
  if (player.itemRollTimer > 0) {
    itemSlotEl.classList.add('rolling');
    itemSlotEl.classList.remove('has-item');
    const fake = ITEM_TYPES[Math.floor(performance.now() / 80) % ITEM_TYPES.length];
    itemIconEl.textContent = fake.icon;
    itemNameEl.textContent = '抽取中...';
  } else if (player.item) {
    itemSlotEl.classList.remove('rolling');
    itemSlotEl.classList.add('has-item');
    itemIconEl.textContent = player.item.icon;
    itemNameEl.textContent = player.item.name;
  } else {
    itemSlotEl.classList.remove('rolling', 'has-item');
    itemIconEl.textContent = '—';
    itemNameEl.textContent = '空槽';
  }

  drawMinimap();
}

// ==================== 主循环 ====================
let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const elapsed = now * 0.001;

  track.updateDecorations(dt, elapsed);

  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) {
      centerBannerEl.classList.remove('show');
    }
  }

  if (gameState === 'countdown') {
    countdownTimer -= dt;
    const curInt = Math.ceil(countdownTimer);
    if (curInt < lastCountdownInt && curInt >= 1) {
      lastCountdownInt = curInt;
      showBanner(String(curInt), 0.85);
      sound.playCountdown(false);
    }
    // 火箭起步判定窗口（最后 1.1 秒按住油门）
    if (countdownTimer < 1.15 && countdownTimer > 0 && input.up) {
      rocketWindowHit = true;
    }
    if (countdownTimer <= 0) {
      gameState = 'racing';
      sound.playCountdown(true);
      if (rocketWindowHit) {
        player.giveBoost(1.6, 26);
        sound.playBoost();
        showBanner('火箭起步! 🚀', 1.3);
      } else {
        showBanner('GO!! 🏁', 1.0);
      }
    }
  }

  if (gameState === 'racing' || gameState === 'finished') {
    if (gameState === 'racing') {
      raceTime += dt;
    }
    const ctx = {
      track,
      input,
      raceActive: gameState === 'racing',
      raceTime,
      totalLaps,
      itemManager,
      sound,
      racers,
      onAnnounce: (msg) => showToast(msg),
      onLapComplete: (racer, newLap) => {
        if (racer.isPlayer) {
          sound.playLap();
          if (newLap === totalLaps) showBanner('FINAL LAP! 🔥', 1.6);
          else showBanner(`LAP ${newLap} / ${totalLaps}`, 1.2);
        }
      },
      onFinish: (racer) => {
        if (racer.isPlayer) {
          showFinishScreen();
        }
      },
    };

    for (const r of racers) {
      r.update(dt, ctx);
    }
    input.useItem = false;

    itemManager.update(dt, racers, track, (victim, type) => {
      if (victim.isPlayer) sound.playHit();
      const label = type === 'banana' ? '踩到了香蕉皮' : '被追踪贝壳击中';
      showToast(`${victim.name} ${label}！`);
    });

    if (player.wrongWay && bannerTimer <= 0) {
      showBanner('⚠ 逆行！请掉头', 0.35);
    }

    sound.updateEngine(player.speed / 50, player.isDrifting, player.boostTimer > 0);
  }

  updateCamera(dt, elapsed);
  updateHud();
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

requestAnimationFrame(animate);
