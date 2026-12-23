// 游戏入口、UI 状态机、输入监听与 HUD 同步

import { TRACKS, MAX_SPEED } from './config.js';
import { SoundEngine } from './audio.js';
import { GameEngine } from './game.js';

const canvas = document.getElementById('game-canvas');
const hud = document.getElementById('hud');
const screenTitle = document.getElementById('screen-title');
const screenPause = document.getElementById('screen-pause');
const screenFinish = document.getElementById('screen-finish');
const trackGrid = document.getElementById('track-grid');

const elPos = document.getElementById('hud-pos');
const elTrackName = document.getElementById('hud-track-name');
const elProgressFill = document.getElementById('hud-progress-fill');
const elProgressMarker = document.getElementById('hud-progress-marker');
const elDist = document.getElementById('hud-dist');
const elTime = document.getElementById('hud-time');
const elKo = document.getElementById('hud-ko');
const elBounty = document.getElementById('hud-bounty');
const elHpFill = document.getElementById('hud-hp-fill');
const elNitroFill = document.getElementById('hud-nitro-fill');
const elWeapon = document.getElementById('hud-weapon');
const elSpeed = document.getElementById('hud-speed');
const elGear = document.getElementById('hud-gear');
const elPoliceAlert = document.getElementById('police-alert');
const elRearWarning = document.getElementById('rear-warning');

const btnStart = document.getElementById('btn-start');
const btnMuteTitle = document.getElementById('btn-mute-title');
const btnResume = document.getElementById('btn-resume');
const btnRestartPause = document.getElementById('btn-restart-pause');
const btnMenuPause = document.getElementById('btn-menu-pause');
const btnNextTrack = document.getElementById('btn-next-track');
const btnRetry = document.getElementById('btn-retry');
const btnMenuFinish = document.getElementById('btn-menu-finish');

const sound = new SoundEngine();
let selectedTrackIndex = 0;

function formatTime(sec) {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
}

function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

function showFinishScreen(result) {
  hud.classList.add('hidden');
  screenFinish.classList.remove('hidden');

  document.getElementById('finish-grade').textContent = result.wrecked ? 'X' : result.grade;
  document.getElementById('finish-title').textContent = result.wrecked ? 'BIKE WRECKED!' : 'CHECKERED FLAG!';
  document.getElementById('finish-subtitle').textContent = result.wrecked
    ? 'Your pelican took too many hits. Patch the bike and get revenge!'
    : result.position === 1
      ? 'Undisputed monarch of the asphalt. The highway belongs to the pelican!'
      : 'Solid chaos on the open road. Swing harder for 1st place!';

  document.getElementById('stat-pos').textContent = `${ordinal(result.position)} / ${result.totalRacers}`;
  document.getElementById('stat-time').textContent = formatTime(result.raceTime);
  document.getElementById('stat-ko').textContent = String(result.koCount);
  document.getElementById('stat-bounty').textContent = `$${result.totalBounty.toLocaleString()}`;
}

const game = new GameEngine(canvas, sound, showFinishScreen);

// 渲染赛道选择卡片
function renderTrackCards() {
  trackGrid.innerHTML = '';
  TRACKS.forEach((track, idx) => {
    const card = document.createElement('div');
    card.className = `track-card${idx === selectedTrackIndex ? ' selected' : ''}`;
    card.innerHTML = `
      <div class="track-card-tag">${track.tag}</div>
      <div class="track-card-title">${track.name}</div>
      <div class="track-card-desc">${track.desc}</div>
    `;
    card.addEventListener('click', () => {
      selectedTrackIndex = idx;
      renderTrackCards();
      game.loadTrack(TRACKS[selectedTrackIndex]);
    });
    trackGrid.appendChild(card);
  });
}

function startSelectedRace() {
  sound.init();
  const track = TRACKS[selectedTrackIndex];
  game.loadTrack(track);
  elTrackName.textContent = track.name;
  screenTitle.classList.add('hidden');
  screenPause.classList.add('hidden');
  screenFinish.classList.add('hidden');
  hud.classList.remove('hidden');
  game.start();
}

function returnToMenu() {
  game.state = 'menu';
  hud.classList.add('hidden');
  screenPause.classList.add('hidden');
  screenFinish.classList.add('hidden');
  screenTitle.classList.remove('hidden');
  game.loadTrack(TRACKS[selectedTrackIndex]);
}

btnStart.addEventListener('click', startSelectedRace);
btnMuteTitle.addEventListener('click', () => {
  sound.init();
  const muted = sound.toggleMute();
  btnMuteTitle.textContent = `SOUND: ${muted ? 'OFF' : 'ON'}`;
});
btnResume.addEventListener('click', () => {
  screenPause.classList.add('hidden');
  game.resume();
});
btnRestartPause.addEventListener('click', startSelectedRace);
btnMenuPause.addEventListener('click', returnToMenu);
btnRetry.addEventListener('click', startSelectedRace);
btnMenuFinish.addEventListener('click', returnToMenu);
btnNextTrack.addEventListener('click', () => {
  selectedTrackIndex = (selectedTrackIndex + 1) % TRACKS.length;
  renderTrackCards();
  startSelectedRace();
});

// 键盘与鼠标控制
window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
    e.preventDefault();
  }
  if (code === 'KeyW' || code === 'ArrowUp') game.input.up = true;
  if (code === 'KeyS' || code === 'ArrowDown') game.input.down = true;
  if (code === 'KeyA' || code === 'ArrowLeft') game.input.left = true;
  if (code === 'KeyD' || code === 'ArrowRight') game.input.right = true;
  if (code === 'Space') game.input.nitro = true;

  if (code === 'KeyJ' || code === 'KeyZ') game.triggerAttack(-1);
  if (code === 'KeyK' || code === 'KeyX') game.triggerAttack(1);

  if (code === 'KeyM') {
    sound.init();
    const muted = sound.toggleMute();
    btnMuteTitle.textContent = `SOUND: ${muted ? 'OFF' : 'ON'}`;
  }
  if (code === 'Escape') {
    if (game.state === 'playing') {
      game.pause();
      screenPause.classList.remove('hidden');
    } else if (game.state === 'paused') {
      screenPause.classList.add('hidden');
      game.resume();
    }
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'KeyW' || code === 'ArrowUp') game.input.up = false;
  if (code === 'KeyS' || code === 'ArrowDown') game.input.down = false;
  if (code === 'KeyA' || code === 'ArrowLeft') game.input.left = false;
  if (code === 'KeyD' || code === 'ArrowRight') game.input.right = false;
  if (code === 'Space') game.input.nitro = false;
});

canvas.addEventListener('mousedown', (e) => {
  if (game.state !== 'playing') return;
  if (e.button === 0) game.triggerAttack(-1);
  if (e.button === 2) game.triggerAttack(1);
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function updateHud() {
  if (game.state !== 'playing' || !game.player) return;
  const p = game.player;
  const pct = Math.max(0, Math.min(100, (p.z / game.trackLength) * 100));
  const kmh = Math.round((p.speed / MAX_SPEED) * 265);
  const gear = Math.min(6, Math.max(1, Math.ceil(kmh / 46)));

  elPos.textContent = String(game.getPlayerPosition());
  elProgressFill.style.width = `${pct}%`;
  elProgressMarker.style.left = `${pct}%`;
  elDist.textContent = `${((pct / 100) * game.track.lengthKm).toFixed(1)} / ${game.track.lengthKm.toFixed(1)} KM`;
  elTime.textContent = formatTime(game.raceTime);
  elKo.textContent = String(p.koCount);
  elBounty.textContent = `$${p.bounty}`;
  elHpFill.style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;
  elNitroFill.style.width = `${Math.max(0, p.nitro)}%`;
  elWeapon.textContent = p.weapon.name;
  elSpeed.textContent = String(kmh);
  elGear.textContent = p.nitroActive ? 'NITRO!' : `GEAR ${gear}`;

  elPoliceAlert.classList.toggle('hidden', !game.policeActive);
  elRearWarning.classList.toggle('hidden', !game.hasRearThreat());
}

// 初始化预览背景与主循环
renderTrackCards();
game.loadTrack(TRACKS[selectedTrackIndex]);

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (game.state === 'menu') {
    // 标题页动态巡航背景预览
    game.time += dt;
    game.player.z = (game.player.z + 4200 * dt) % (game.trackLength * 0.75);
    game.player.speed = 4200;
  } else {
    game.update(dt);
    updateHud();
  }

  game.render();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
