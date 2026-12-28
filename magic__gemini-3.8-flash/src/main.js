import * as THREE from 'three';
import { createPelicanRider } from './pelican.js';
import { RoadTrack } from './road.js';
import { TrafficAndRivals } from './traffic.js';
import { SoundFX } from './audio.js';

const canvas = document.getElementById('game-canvas');
const hpBar = document.getElementById('hp-bar');
const nitroBar = document.getElementById('nitro-bar');
const speedVal = document.getElementById('speed-val');
const scoreVal = document.getElementById('score-val');
const rankVal = document.getElementById('rank-val');
const floatNotice = document.getElementById('float-notice');
const startOverlay = document.getElementById('start-overlay');
const gameoverOverlay = document.getElementById('gameover-overlay');
const finalStats = document.getElementById('final-stats');
const btnStart = document.getElementById('btn-start');
const btnRestart = document.getElementById('btn-restart');

const sound = new SoundFX();

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x74b9ff);
scene.fog = new THREE.FogExp2(0x81ecec, 0.007);

const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;

const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
scene.add(ambientLight);

const sunLight = new THREE.DirectionalLight(0xfffa65, 1.3);
sunLight.position.set(20, 45, 30);
sunLight.castShadow = true;
scene.add(sunLight);

const road = new RoadTrack(scene);
const traffic = new TrafficAndRivals(scene, sound);

const playerRider = createPelicanRider(true, 0);
scene.add(playerRider.group);

const player = {
  x: 0,
  z: 0,
  speed: 0,
  maxSpeed: 160,
  accel: 55,
  brake: 70,
  drag: 18,
  hp: 100,
  maxHp: 100,
  nitro: 60,
  isBoosting: false,
  score: 0,
  swingInterval: 0,
  swingPhase: 0
};

const keys = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  attack: false,
  boost: false
};

let gameState = 'ready';
let floatHideTimestamp = 0;

function showFloatText(text, color = '#feca57') {
  floatNotice.textContent = text;
  floatNotice.style.color = color;
  floatNotice.style.opacity = '1';
  floatNotice.style.transform = 'translate(-50%, -80%) scale(1.15)';
  floatHideTimestamp = performance.now() + 1100;
}

window.addEventListener('keydown', (e) => {
  if (gameState !== 'playing') return;
  sound.wake();

  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.forward = true;
  if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.backward = true;
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
  if (e.key === ' ' || e.key === 'j' || e.key === 'J') triggerPlayerAttack();
  if (e.key === 'Shift') keys.boost = true;
});

window.addEventListener('keyup', (e) => {
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.forward = false;
  if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.backward = false;
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
  if (e.key === 'Shift') keys.boost = false;
});

if ('ontouchstart' in window) {
  const touchPanel = document.getElementById('touch-controls');
  if (touchPanel) touchPanel.style.display = 'flex';
  const bindTouch = (id, onDown, onUp) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('touchstart', (e) => { e.preventDefault(); onDown(); });
    el.addEventListener('touchend', (e) => { e.preventDefault(); onUp(); });
  };
  bindTouch('btn-left', () => { keys.left = true; }, () => { keys.left = false; });
  bindTouch('btn-right', () => { keys.right = true; }, () => { keys.right = false; });
  bindTouch('btn-nitro', () => { keys.boost = true; }, () => { keys.boost = false; });
  const atkBtn = document.getElementById('btn-attack');
  if (atkBtn) {
    atkBtn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      triggerPlayerAttack();
    });
  }
}

function triggerPlayerAttack() {
  if (player.swingInterval > 0) return;
  player.swingInterval = 0.45;
  player.swingPhase = 0.01;
  sound.triggerSmack();

  const hit = traffic.checkPlayerAttack(player, showFloatText);
  if (!hit) {
    showFloatText('挥出凶猛一鱼！', '#ced6e0');
  }
}

function startGame() {
  sound.boot();
  sound.wake();
  gameState = 'playing';
  startOverlay.style.display = 'none';
  gameoverOverlay.style.display = 'none';

  player.hp = 100;
  player.nitro = 60;
  player.speed = 40;
  player.score = 0;
  player.x = 0;
  player.z = 0;

  traffic.spawnInitial(player.z);
}

function gameOver() {
  gameState = 'gameover';
  sound.triggerWreck();
  gameoverOverlay.style.display = 'flex';
  finalStats.innerHTML = `最终得分: <b style="color:#2ed573;">${player.score}</b><br>飞驰里程: <b>${Math.floor(player.z)} 米</b>`;
}

btnStart.addEventListener('click', startGame);
btnRestart.addEventListener('click', startGame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const delta = Math.min(clock.getDelta(), 0.1);

  if (gameState === 'playing') {
    player.isBoosting = keys.boost && player.nitro > 0;
    if (player.isBoosting) {
      player.nitro = Math.max(0, player.nitro - delta * 25);
    }

    const currentMaxSpeed = player.isBoosting ? player.maxSpeed * 1.35 : player.maxSpeed;

    if (keys.forward) {
      player.speed = Math.min(currentMaxSpeed, player.speed + player.accel * delta * (player.isBoosting ? 1.8 : 1.0));
    } else if (keys.backward) {
      player.speed = Math.max(0, player.speed - player.brake * delta);
    } else {
      player.speed = Math.max(15, player.speed - player.drag * delta);
    }

    let targetLean = 0;
    const steerSpeed = 8.5;
    if (keys.left) {
      player.x -= steerSpeed * delta;
      targetLean = -0.4;
    }
    if (keys.right) {
      player.x += steerSpeed * delta;
      targetLean = 0.4;
    }
    player.x = THREE.MathUtils.clamp(player.x, -5.8, 5.8);
    playerRider.setLean(targetLean);

    const moveDist = player.speed * 0.45 * delta;
    player.z += moveDist;
    player.score += Math.floor(moveDist * 0.5);

    playerRider.group.position.set(player.x, 0, player.z);
    playerRider.animateWheels(moveDist);

    if (player.swingInterval > 0) {
      player.swingInterval -= delta;
      player.swingPhase += delta / 0.4;
      playerRider.playAttackAnim(player.swingPhase);
    }

    sound.setEngineRev(player.speed / player.maxSpeed, player.isBoosting);

    road.update(player.z);
    traffic.update(delta, player, showFloatText);

    let rank = 1;
    for (const rival of traffic.rivals) {
      if (!rival.isKnockedOut && rival.z > player.z) {
        rank++;
      }
    }

    hpBar.style.width = `${Math.max(0, player.hp)}%`;
    nitroBar.style.width = `${Math.max(0, player.nitro)}%`;
    speedVal.textContent = Math.floor(player.speed);
    scoreVal.textContent = player.score;
    rankVal.textContent = `第 ${rank} 名`;

    if (player.hp <= 0) {
      gameOver();
    }
  }

  if (floatHideTimestamp > 0 && performance.now() > floatHideTimestamp) {
    floatNotice.style.opacity = '0';
    floatNotice.style.transform = 'translate(-50%, -50%) scale(0.9)';
    floatHideTimestamp = 0;
  }

  const camTargetZ = player.z - 3.8;
  const camTargetX = player.x * 0.8;
  const camTargetY = 2.0 + (player.speed / player.maxSpeed) * 0.4;

  camera.position.x = THREE.MathUtils.lerp(camera.position.x, camTargetX, 0.15);
  camera.position.y = THREE.MathUtils.lerp(camera.position.y, camTargetY, 0.15);
  camera.position.z = THREE.MathUtils.lerp(camera.position.z, camTargetZ, 0.18);

  const lookAtZ = player.z + 8;
  const lookAtX = player.x * 0.5;
  camera.lookAt(lookAtX, 1.4, lookAtZ);

  renderer.render(scene, camera);
}

animate();
