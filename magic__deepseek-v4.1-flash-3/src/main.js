import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createAtmosphere, MOODS } from './atmosphere.js';
import { createIsland } from './island.js';
import { createPelicanRig } from './pelicanRig.js';
import { createBellAudio } from './audio.js';

const TAU = Math.PI * 2;
const ROAD_RADIUS = 7.0;
const RIDER_Y = 0.035;

const canvas = document.getElementById('stage');
const loader = document.getElementById('loader');
const toast = document.getElementById('toast');
const speedSlider = document.getElementById('speedSlider');
const speedValue = document.getElementById('speedValue');
const distanceLabel = document.getElementById('distance');
const playBtn = document.getElementById('playBtn');
const playLabel = document.getElementById('playLabel');
const playIconPath = document.getElementById('playIconPath');
const cameraBtn = document.getElementById('cameraBtn');
const cameraLabel = document.getElementById('cameraLabel');
const moodBtn = document.getElementById('moodBtn');
const moodBtnLabel = document.getElementById('moodBtnLabel');
const moodLabel = document.getElementById('moodLabel');
const moodClock = document.getElementById('moodClock');
const weatherText = document.getElementById('weatherText');
const bellBtn = document.getElementById('bellBtn');
const postcardBtn = document.getElementById('postcardBtn');

function showFatalError(error) {
  console.error(error);
  loader.classList.remove('hidden');
  loader.innerHTML = `
    <div class="loader-card">
      <p class="eyebrow">PELICAN BAY</p>
      <h2>海面起雾了，3D 场景没能加载</h2>
      <p style="margin-top:16px;color:rgba(246,236,217,.72);font-size:13px;line-height:1.7">
        请确认浏览器支持 WebGL，或刷新页面再试一次。
      </p>
    </div>
  `;
}

let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
} catch (error) {
  showFatalError(error);
  throw error;
}

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.03;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 700);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.enablePan = false;
controls.minDistance = 5.2;
controls.maxDistance = 26;
controls.minPolarAngle = 0.22;
controls.maxPolarAngle = Math.PI * 0.52;
controls.rotateSpeed = 0.62;
controls.zoomSpeed = 0.72;

const atmosphere = createAtmosphere(scene, renderer);
const island = createIsland({ anisotropy: renderer.capabilities.getMaxAnisotropy() });
scene.add(island.group);

const rig = createPelicanRig();
const leanGroup = new THREE.Group();
leanGroup.add(rig.group);
const rider = new THREE.Group();
rider.add(leanGroup);
scene.add(rider);

const bellAudio = createBellAudio();

// ------------------------------------------------------------------ 相机

const isPortrait = () => window.innerWidth / window.innerHeight < 0.82;

const cameraModes = [
  {
    id: 'side',
    label: '侧拍',
    focusY: 3.15,
    offset: () =>
      isPortrait() ? new THREE.Vector3(2.6, 3.6, 14.2) : new THREE.Vector3(2.2, 3.4, 10.7),
  },
  {
    id: 'front',
    label: '正面',
    focusY: 3.2,
    offset: () =>
      isPortrait() ? new THREE.Vector3(17.5, 4.2, -2.0) : new THREE.Vector3(14.0, 4.0, -1.6),
  },
  {
    id: 'aerial',
    label: '俯瞰',
    focusY: 2.6,
    offset: () =>
      isPortrait() ? new THREE.Vector3(0.5, 12.5, 12.2) : new THREE.Vector3(0.5, 10.4, 9.8),
  },
  { id: 'orbit', label: '自由', offset: null, focusY: 2.9 },
];

let cameraModeIndex = 0;
let theta = 0.28;
let speed = 4.2;
let paused = false;
let distance = 0;
let elapsed = 0;
let introElapsed = 0;
let hudAccumulator = 0;

rider.position.set(Math.cos(theta) * ROAD_RADIUS, RIDER_Y, Math.sin(theta) * ROAD_RADIUS);
rider.rotation.y = Math.PI / 2 - theta;
leanGroup.rotation.x = -0.052;

const focus = new THREE.Vector3();
const scratchDesired = new THREE.Vector3();
const scratchOffset = new THREE.Vector3();
const scratchDelta = new THREE.Vector3();
const scratchQuat = new THREE.Quaternion();
const currentLocalOffset = cameraModes[0].offset().clone().multiplyScalar(1.55);
currentLocalOffset.y += 1.2;
let currentFocusY = 2.9;

function updateFocus() {
  focus.copy(rider.position);
  focus.y += currentFocusY;
}

function captureLocalOffset() {
  scratchQuat.copy(rider.quaternion).invert();
  currentLocalOffset.copy(camera.position).sub(rider.position).applyQuaternion(scratchQuat);
}

function setCameraMode(index) {
  const previousMode = cameraModes[cameraModeIndex];
  cameraModeIndex = ((index % cameraModes.length) + cameraModes.length) % cameraModes.length;
  const nextMode = cameraModes[cameraModeIndex];
  if (previousMode.id === 'orbit' && nextMode.id !== 'orbit') {
    captureLocalOffset();
  }
  cameraLabel.textContent = `镜头 · ${nextMode.label}`;
  if (nextMode.id === 'orbit') {
    updateFocus();
    controls.target.copy(focus);
  }
}

function cycleCamera() {
  setCameraMode(cameraModeIndex + 1);
}

camera.position.copy(currentLocalOffset).applyQuaternion(rider.quaternion).add(rider.position);
updateFocus();
controls.target.copy(focus);
camera.lookAt(focus);

controls.addEventListener('start', () => {
  if (cameraModes[cameraModeIndex].id !== 'orbit') {
    setCameraMode(cameraModes.findIndex((mode) => mode.id === 'orbit'));
  }
});

canvas.addEventListener(
  'wheel',
  () => {
    if (cameraModes[cameraModeIndex].id !== 'orbit') {
      setCameraMode(cameraModes.findIndex((mode) => mode.id === 'orbit'));
    }
  },
  { passive: true },
);

function updateCamera(dt) {
  const mode = cameraModes[cameraModeIndex];
  const targetFocusY = mode.focusY ?? 2.9;
  currentFocusY += (targetFocusY - currentFocusY) * (1 - Math.exp(-dt * 4.5));
  updateFocus();

  if (mode.id === 'orbit') {
    scratchDelta.copy(focus).sub(controls.target);
    camera.position.add(scratchDelta);
    controls.target.copy(focus);
    controls.update();
    return;
  }

  scratchOffset.copy(mode.offset());
  const lambda = introElapsed < 2.2 ? 1.5 : 2.7;
  currentLocalOffset.lerp(scratchOffset, 1 - Math.exp(-dt * lambda));
  scratchDesired.copy(currentLocalOffset).applyQuaternion(rider.quaternion).add(rider.position);
  camera.position.copy(scratchDesired);
  controls.target.copy(focus);
  camera.lookAt(focus);
}

// ------------------------------------------------------------------ 状态与交互

let toastTimer = 0;

function showToast(message, duration = 2600) {
  toast.textContent = message;
  toast.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('show'), duration);
}

function syncPlayButton() {
  playLabel.textContent = paused ? '继续' : '暂停';
  playBtn.setAttribute('aria-pressed', String(paused));
  playIconPath.setAttribute('d', paused ? 'M8 5l10 7-10 7z' : 'M8 5v14M16 5v14');
}

function togglePause() {
  paused = !paused;
  syncPlayButton();
  showToast(paused ? '已停下，海风还在继续' : '继续出发');
}

function ringBell() {
  rig.triggerBell();
  bellAudio.ring();
  showToast('叮铃—— 鹈鹕先生按响了车铃');
}

function syncSpeedUI() {
  speedValue.textContent = (speed * 3.6).toFixed(1);
  const fill = ((speed - 2) / (8 - 2)) * 100;
  speedSlider.style.setProperty('--fill', `${fill.toFixed(1)}%`);
}

speedSlider.addEventListener('input', () => {
  speed = Number.parseFloat(speedSlider.value);
  syncSpeedUI();
});

playBtn.addEventListener('click', togglePause);
cameraBtn.addEventListener('click', cycleCamera);
bellBtn.addEventListener('click', ringBell);
moodBtn.addEventListener('click', () => applyMood(moodIndex + 1));
postcardBtn.addEventListener('click', createPostcard);

let moodIndex = 0;

function applyMood(index) {
  moodIndex = ((index % MOODS.length) + MOODS.length) % MOODS.length;
  const mood = atmosphere.setMood(moodIndex);
  document.body.dataset.mood = mood.id;
  moodLabel.textContent = mood.label;
  moodClock.textContent = mood.clock;
  weatherText.textContent = mood.weather;
  moodBtnLabel.textContent = `时光 · ${mood.label}`;
}

// ------------------------------------------------------------------ 明信片

function drawPostcard() {
  renderer.render(scene, camera);
  const source = renderer.domElement;
  const width = 1600;
  const height = 1120;
  const postcard = document.createElement('canvas');
  postcard.width = width;
  postcard.height = height;
  const ctx = postcard.getContext('2d');

  ctx.fillStyle = '#f5ead6';
  ctx.fillRect(0, 0, width, height);

  const imageX = 50;
  const imageY = 50;
  const imageW = 1500;
  const imageH = 900;
  const targetAspect = imageW / imageH;
  const sourceAspect = source.width / source.height;
  let sx = 0;
  let sy = 0;
  let sw = source.width;
  let sh = source.height;
  if (sourceAspect > targetAspect) {
    sw = source.height * targetAspect;
    sx = (source.width - sw) / 2;
  } else {
    sh = source.width / targetAspect;
    sy = (source.height - sh) / 2;
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(imageX, imageY, imageW, imageH);
  ctx.clip();
  ctx.drawImage(source, sx, sy, sw, sh, imageX, imageY, imageW, imageH);
  ctx.restore();

  ctx.strokeStyle = '#16323a';
  ctx.lineWidth = 3;
  ctx.strokeRect(imageX, imageY, imageW, imageH);

  // 右上角的邮戳
  ctx.save();
  ctx.globalAlpha = 0.94;
  ctx.beginPath();
  ctx.arc(1448, 150, 56, 0, TAU);
  ctx.fillStyle = '#f5ead6';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#d9503a';
  ctx.stroke();
  ctx.fillStyle = '#d9503a';
  ctx.textAlign = 'center';
  ctx.font = '700 46px Georgia, "Times New Roman", serif';
  ctx.fillText('07', 1448, 156);
  ctx.font = '600 11px Georgia, "Times New Roman", serif';
  ctx.fillText('PELICAN BAY', 1448, 180);
  ctx.restore();

  ctx.fillStyle = '#16323a';
  ctx.textAlign = 'left';
  ctx.font = '700 44px Georgia, "Times New Roman", serif';
  ctx.fillText('PELICAN BAY', 62, 1016);
  ctx.font = '500 23px "Noto Serif CJK SC", "Songti SC", Georgia, serif';
  ctx.fillStyle = 'rgba(22, 50, 58, 0.78)';
  ctx.fillText('鹈鹕先生的环岛下午茶 · 海风明信片', 64, 1058);

  ctx.textAlign = 'right';
  ctx.font = '600 14px Georgia, "Times New Roman", serif';
  ctx.fillStyle = 'rgba(22, 50, 58, 0.56)';
  ctx.fillText('SEASIDE DIORAMA · NO. 07', 1536, 1044);
  ctx.font = '500 13px "Noto Serif CJK SC", "Songti SC", Georgia, serif';
  ctx.fillText(`在灯塔岛骑过一圈 · ${(distance / 1000).toFixed(2)} km`, 1536, 1068);

  ctx.strokeStyle = 'rgba(22, 50, 58, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(62, 985);
  ctx.lineTo(1536, 985);
  ctx.stroke();

  return postcard;
}

function createPostcard() {
  try {
    const postcard = drawPostcard();
    postcard.toBlob((blob) => {
      if (!blob) {
        showToast('明信片生成失败，请再试一次');
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'pelican-bay-postcard.png';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast('明信片已生成，正在下载');
    }, 'image/png');
  } catch (error) {
    console.error(error);
    showToast('明信片生成失败，请再试一次');
  }
}

// ------------------------------------------------------------------ 键盘与尺寸

window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  const target = event.target;
  const tag = target && target.tagName ? target.tagName : '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (event.code === 'Space') {
    if (tag === 'BUTTON') return;
    event.preventDefault();
    togglePause();
    return;
  }
  const key = event.key.toLowerCase();
  if (key === 'c') cycleCamera();
  if (key === 'm') applyMood(moodIndex + 1);
  if (key === 'b') ringBell();
});

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.fov = isPortrait() ? 42 : 40;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
}

window.addEventListener('resize', resize);

// ------------------------------------------------------------------ 主循环

const clock = new THREE.Clock();
let firstFrame = true;

function animate() {
  window.requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  introElapsed += dt;

  if (!paused) {
    theta -= (speed * dt) / ROAD_RADIUS;
    distance += speed * dt;
  }

  rider.position.set(Math.cos(theta) * ROAD_RADIUS, RIDER_Y, Math.sin(theta) * ROAD_RADIUS);
  rider.rotation.y = Math.PI / 2 - theta;
  leanGroup.rotation.x = -0.032 - (speed / 8) * 0.03;

  rig.update(dt, paused ? 0 : speed);
  const atmosphereState = atmosphere.update(dt, elapsed, paused ? 0 : speed);
  const night = atmosphereState.night;
  rig.setNight(night);
  island.update({ time: elapsed, night });

  updateCamera(dt);
  renderer.render(scene, camera);

  hudAccumulator += dt;
  if (hudAccumulator > 0.1) {
    hudAccumulator = 0;
    distanceLabel.textContent = `${(distance / 1000).toFixed(2)} km`;
  }

  if (firstFrame) {
    firstFrame = false;
    document.body.dataset.ready = 'true';
    window.setTimeout(() => loader.classList.add('hidden'), 420);
  }
}

syncSpeedUI();
syncPlayButton();
applyMood(0);
resize();
animate();

// 便于调试与自动化验证的最小接口
window.__PELICAN__ = {
  scene,
  camera,
  renderer,
  atmosphere,
  island,
  rig,
  rider,
  setMood: applyMood,
  setCameraMode,
  togglePause,
  ringBell,
  createPostcard,
  getState: () => ({
    mood: MOODS[moodIndex].id,
    cameraMode: cameraModes[cameraModeIndex].id,
    paused,
    speed,
    theta,
    distance,
    night: atmosphere.night,
  }),
};
