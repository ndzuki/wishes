import { SoundEngine } from './audio.js';
import { Game } from './game.js';
import { TRACK_THEMES } from './road.js';

const mountEl = document.getElementById('canvas-mount');
const hud = document.getElementById('hud');
const screenTitle = document.getElementById('screen-title');
const screenResult = document.getElementById('screen-result');

const sound = new SoundEngine();
let selectedTrack = 0;

const ui = {
  pos: document.getElementById('hud-pos'),
  ko: document.getElementById('hud-ko'),
  trackName: document.getElementById('hud-track-name'),
  dist: document.getElementById('hud-dist'),
  progress: document.getElementById('hud-progress'),
  weapon: document.getElementById('hud-weapon'),
  hp: document.getElementById('hud-hp'),
  nitro: document.getElementById('hud-nitro'),
  speed: document.getElementById('hud-speed'),
  warnLeft: document.getElementById('rear-warning-left'),
  warnRight: document.getElementById('rear-warning-right'),
  callout: document.getElementById('callout'),
  onFinish: ({ rank, ko, maxSpeed, score }) => {
    hud.classList.add('hidden');
    screenResult.classList.remove('hidden');
    document.getElementById('result-title').textContent = rank <= 3 ? '冲线胜利！称霸公路！' : '完成比赛！';
    document.getElementById('res-pos').textContent = `#${rank}`;
    document.getElementById('res-ko').textContent = `${ko}`;
    document.getElementById('res-maxspeed').textContent = `${maxSpeed} KM/H`;
    document.getElementById('res-score').textContent = `${score}`;
  },
};

const game = new Game(mountEl, sound, ui);

// 赛道选择
document.querySelectorAll('.track-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.track-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    selectedTrack = Number(btn.dataset.track) || 0;
  });
});

function startGame() {
  screenTitle.classList.add('hidden');
  screenResult.classList.add('hidden');
  hud.classList.remove('hidden');
  ui.trackName.textContent = TRACK_THEMES[selectedTrack].name;
  game.start(selectedTrack);
}

document.getElementById('btn-start').addEventListener('click', startGame);
document.getElementById('btn-retry').addEventListener('click', startGame);
document.getElementById('btn-menu').addEventListener('click', () => {
  screenResult.classList.add('hidden');
  screenTitle.classList.remove('hidden');
});

const muteBtn = document.getElementById('btn-mute');
muteBtn.addEventListener('click', () => {
  sound.setMuted(!sound.muted);
  muteBtn.textContent = sound.muted ? '🔇' : '🔊';
});
