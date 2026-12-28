import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildCruiserBike } from './bicycle.js';
import { createPelicanRider } from './pelican.js';
import { buildCoastalBoardwalk } from './environment.js';

// 1. 渲染器与场景初始化
const container = document.getElementById('canvas-root');
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 400);
camera.position.set(2.35, 1.68, -2.55);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
container.appendChild(renderer.domElement);

// 2. 光照系统（主太阳光 + 天海双色半球光 + 轮廓背光）
const hemiLight = new THREE.HemisphereLight(0xffdfb8, 0x264863, 0.95);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffd7a3, 2.6);
sunLight.position.set(-14, 7.5, 18);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 1;
sunLight.shadow.camera.far = 55;
sunLight.shadow.camera.left = -7;
sunLight.shadow.camera.right = 7;
sunLight.shadow.camera.top = 7;
sunLight.shadow.camera.bottom = -7;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

const rimLight = new THREE.DirectionalLight(0x7cc6ff, 0.65);
rimLight.position.set(10, 5, -10);
scene.add(rimLight);

// 3. 构建环境、自行车与鹈鹕骑手
const env = buildCoastalBoardwalk(scene);

const riderRig = new THREE.Group();
scene.add(riderRig);

const bike = buildCruiserBike();
riderRig.add(bike.root);

const pelican = createPelicanRider();
riderRig.add(pelican.root);

// 4. 海风粒子（轻微飘过的海盐微粒/蒲公英光点，增强速度感）
const breezeCount = 90;
const breezePositions = new Float32Array(breezeCount * 3);
for (let i = 0; i < breezeCount; i++) {
  breezePositions[i * 3 + 0] = (Math.random() - 0.5) * 9.0;
  breezePositions[i * 3 + 1] = 0.25 + Math.random() * 2.8;
  breezePositions[i * 3 + 2] = (Math.random() - 0.5) * 24.0;
}
const breezeGeo = new THREE.BufferGeometry();
breezeGeo.setAttribute('position', new THREE.BufferAttribute(breezePositions, 3));
const breezeMat = new THREE.PointsMaterial({
  color: 0xfff0d4,
  size: 0.022,
  transparent: true,
  opacity: 0.42,
  depthWrite: false,
});
const breezePoints = new THREE.Points(breezeGeo, breezeMat);
scene.add(breezePoints);

// 5. Web Audio 合成清脆黄铜车铃声（零外部音频资源依赖）
let audioCtx = null;
function playBellSound() {
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    const now = audioCtx.currentTime;
    const hit = (offset) => {
      const osc1 = audioCtx.createOscillator();
      const osc2 = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(1760, now + offset);
      osc2.frequency.setValueAtTime(3528, now + offset);
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.16, now + offset + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.65);
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(audioCtx.destination);
      osc1.start(now + offset);
      osc2.start(now + offset);
      osc1.stop(now + offset + 0.7);
      osc2.stop(now + offset + 0.7);
    };
    hit(0);
    hit(0.13);
  } catch {
    // 浏览器未授权音频时静默忽略
  }
}

// 6. 相机预设与 OrbitControls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 1.65;
controls.maxDistance = 8.5;
controls.maxPolarAngle = Math.PI * 0.49;
controls.target.x = 0;
controls.target.y = 0.96;
controls.target.z = 0.12;

const cameraPresets = {
  follow: { pos: new THREE.Vector3(2.15, 1.56, -2.45), target: new THREE.Vector3(0, 0.96, 0.16) },
  side: { pos: new THREE.Vector3(3.15, 1.18, 0.05), target: new THREE.Vector3(0, 0.94, 0.06) },
  front: { pos: new THREE.Vector3(1.18, 1.44, 2.78), target: new THREE.Vector3(0, 1.04, 0.12) },
};

let currentCamMode = 'follow';
let isCameraTransitioning = false;
const desiredCamPos = new THREE.Vector3().copy(camera.position);
const desiredTarget = new THREE.Vector3().copy(controls.target);

function switchCamera(mode) {
  currentCamMode = mode;
  document.querySelectorAll('[data-cam]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.cam === mode);
  });
  if (mode !== 'free' && cameraPresets[mode]) {
    desiredCamPos.copy(cameraPresets[mode].pos);
    desiredTarget.copy(cameraPresets[mode].target);
    isCameraTransitioning = true;
  } else {
    isCameraTransitioning = false;
  }
}

controls.addEventListener('start', () => {
  // 用户主动拖拽时自动切到自由视角
  if (currentCamMode !== 'free') {
    switchCamera('free');
  }
});

// 7. 氛围切换
function switchAtmosphere(mode) {
  const preset = env.applyAtmosphere(mode);
  document.querySelectorAll('[data-time]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.time === mode);
  });
  if (mode === 'morning') {
    hemiLight.color.setHex(0xe8f4ff);
    hemiLight.groundColor.setHex(0x4c7c89);
    hemiLight.intensity = 1.15;
    sunLight.color.setHex(0xfff4d8);
    sunLight.intensity = 2.4;
    bike.lampLensMat.emissiveIntensity = 0.25;
  } else if (mode === 'dusk') {
    hemiLight.color.setHex(0x7c84b8);
    hemiLight.groundColor.setHex(0x162238);
    hemiLight.intensity = 0.72;
    sunLight.color.setHex(0xff9b71);
    sunLight.intensity = 1.45;
    bike.lampLensMat.emissiveIntensity = 2.4;
  } else {
    hemiLight.color.setHex(0xffdfb8);
    hemiLight.groundColor.setHex(0x264863);
    hemiLight.intensity = 0.95;
    sunLight.color.setHex(0xffd7a3);
    sunLight.intensity = 2.6;
    bike.lampLensMat.emissiveIntensity = 1.25;
  }
  sunLight.position.copy(preset.sunDir).multiplyScalar(22);
}

switchAtmosphere('golden');

// 8. 交互状态：冲刺 & 鸣铃振翅
let isSprinting = false;
let currentSpeed = 5.1; // m/s (约 18.4 km/h)
let crankAngle = 0;
let bellAnimTimer = 0;

function triggerBellGreeting() {
  bellAnimTimer = 1.5;
  playBellSound();
}

function setSprint(active) {
  isSprinting = active;
  const btn = document.getElementById('btn-sprint');
  if (btn) btn.classList.toggle('is-active', active);
}

// 绑定 UI 事件
document.querySelectorAll('[data-cam]').forEach((btn) => {
  btn.addEventListener('click', () => switchCamera(btn.dataset.cam));
});
document.querySelectorAll('[data-time]').forEach((btn) => {
  btn.addEventListener('click', () => switchAtmosphere(btn.dataset.time));
});
document.getElementById('btn-sprint')?.addEventListener('click', () => setSprint(!isSprinting));
document.getElementById('btn-bell')?.addEventListener('click', triggerBellGreeting);

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    setSprint(true);
  } else if (e.code === 'KeyB') {
    triggerBellGreeting();
  } else if (e.key === '1') switchCamera('follow');
  else if (e.key === '2') switchCamera('side');
  else if (e.key === '3') switchCamera('front');
  else if (e.key === '4') switchCamera('free');
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') {
    setSprint(false);
  }
});

// 9. 窗口自适应
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});

// 10. 主渲染循环
const timer = new THREE.Timer();
const speedReadout = document.getElementById('speed-readout');
const cadenceReadout = document.getElementById('cadence-readout');

const _leftPedalPos = new THREE.Vector3();
const _rightPedalPos = new THREE.Vector3();
let lastHudUpdate = 0;

function animate(timestamp) {
  requestAnimationFrame(animate);

  timer.update(timestamp);
  const dt = Math.min(timer.getDelta(), 0.05);
  const elapsed = timer.getElapsed();

  // 平滑速度插值
  const targetSpeed = isSprinting ? 8.6 : 5.1;
  currentSpeed = THREE.MathUtils.lerp(currentSpeed, targetSpeed, 1 - Math.exp(-3.5 * dt));

  // 车轮与曲柄联动（后轮周长驱动角速度，踏频按比例）
  const wheelOmega = currentSpeed / bike.wheelRadius;
  const crankOmega = wheelOmega * 0.48;
  bike.frontWheel.rotation.x += wheelOmega * dt;
  bike.rearWheel.rotation.x += wheelOmega * dt;

  crankAngle += crankOmega * dt;
  bike.crankGroup.rotation.x = crankAngle;
  // 保持左右踏板水平朝上
  bike.leftPedalPivot.rotation.x = -crankAngle;
  bike.rightPedalPivot.rotation.x = -crankAngle;

  // 轻微的骑行左右摇车（Sway）与前叉微操
  const sway = Math.sin(crankAngle) * (isSprinting ? 0.045 : 0.022);
  riderRig.rotation.z = sway;
  riderRig.position.x = Math.sin(elapsed * 0.85) * 0.14;
  bike.steerGroup.rotation.y = Math.cos(elapsed * 0.85) * 0.035 - sway * 0.4;

  // 鹈鹕身体跟随踩踏的轻微起伏与前倾
  pelican.pelvis.position.y = 0.94 + Math.abs(Math.sin(crankAngle)) * 0.014;
  pelican.torso.rotation.x = (isSprinting ? 0.34 : 0.24) + Math.sin(crankAngle * 2) * 0.02;
  pelican.headGroup.rotation.x = -pelican.torso.rotation.x * 0.78 + Math.sin(elapsed * 1.8) * 0.03;
  pelican.headGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.09;

  // 喉囊呼吸微动
  const breath = 1.0 + Math.sin(elapsed * 2.6) * 0.035;
  pelican.pouch.scale.set(0.84 * breath, 0.88 * breath, 2.05);

  // 鸣铃致意动画（张嘴鸣叫 + 右翅抬起挥舞 + 车铃拨片颤动）
  if (bellAnimTimer > 0) {
    bellAnimTimer = Math.max(0, bellAnimTimer - dt);
    const wavePhase = Math.sin((1.5 - bellAnimTimer) * Math.PI * 3.5);
    const envFade = Math.min(1, bellAnimTimer * 2.2);
    pelican.lowerJawPivot.rotation.x = 0.24 * Math.abs(wavePhase) * envFade;
    pelican.rightWing.shoulder.rotation.z = -1.15 * envFade;
    pelican.rightWing.shoulder.rotation.x = -0.35 * envFade;
    pelican.rightWing.elbow.rotation.z = -0.45 * wavePhase * envFade;
    bike.bellStriker.rotation.y = wavePhase * 0.55 * envFade;
  } else {
    pelican.lowerJawPivot.rotation.x = THREE.MathUtils.lerp(pelican.lowerJawPivot.rotation.x, 0.02, 0.15);
    pelican.rightWing.shoulder.rotation.z = THREE.MathUtils.lerp(pelican.rightWing.shoulder.rotation.z, 0, 0.12);
    pelican.rightWing.shoulder.rotation.x = THREE.MathUtils.lerp(pelican.rightWing.shoulder.rotation.x, 0, 0.12);
    pelican.rightWing.elbow.rotation.z = THREE.MathUtils.lerp(pelican.rightWing.elbow.rotation.z, 0, 0.12);
    bike.bellStriker.rotation.y = 0;
  }

  // 围巾随风速波浪飘动（首段保持向后下方微垂，尾端随风起伏）
  const windFreq = 6.5 + currentSpeed * 0.9;
  const windAmp = 0.08 + (currentSpeed - 5.0) * 0.02;
  for (let i = 0; i < pelican.scarfTails.length; i++) {
    const seg = pelican.scarfTails[i];
    const baseTiltX = i === 0 ? -0.28 : 0.02;
    seg.rotation.y = (i === 0 ? 0.14 : 0) + Math.sin(elapsed * windFreq - i * 0.75) * (windAmp + i * 0.035);
    seg.rotation.x = baseTiltX + Math.cos(elapsed * windFreq * 0.8 - i * 0.6) * (0.06 + i * 0.022);
  }

  // 双腿 2-Bone IK 对齐到左右踏板顶面
  riderRig.updateMatrixWorld(true);
  bike.leftPedalPivot.getWorldPosition(_leftPedalPos);
  bike.rightPedalPivot.getWorldPosition(_rightPedalPos);
  riderRig.worldToLocal(_leftPedalPos);
  riderRig.worldToLocal(_rightPedalPos);
  _leftPedalPos.x -= 0.04;
  _leftPedalPos.y += 0.02;
  _rightPedalPos.x += 0.04;
  _rightPedalPos.y += 0.02;

  pelican.solveLegIK(pelican.leftLeg, _leftPedalPos);
  pelican.solveLegIK(pelican.rightLeg, _rightPedalPos);

  // 环境与海风粒子更新
  env.update(dt, elapsed, currentSpeed);

  const posAttr = breezeGeo.attributes.position;
  for (let i = 0; i < breezeCount; i++) {
    let z = posAttr.getZ(i) - (currentSpeed * 1.15) * dt;
    let x = posAttr.getX(i) + Math.sin(elapsed * 1.5 + i) * 0.25 * dt;
    if (z < -12) z += 24;
    if (x > 4.5) x = -4.5;
    posAttr.setX(i, x);
    posAttr.setZ(i, z);
  }
  posAttr.needsUpdate = true;

  // 相机平滑过渡
  if (isCameraTransitioning && currentCamMode !== 'free') {
    camera.position.lerp(desiredCamPos, 1 - Math.exp(-5.0 * dt));
    controls.target.lerp(desiredTarget, 1 - Math.exp(-5.0 * dt));
    if (camera.position.distanceTo(desiredCamPos) < 0.015) {
      isCameraTransitioning = false;
    }
  }
  controls.update();

  // 更新右上角仪表读数（约 8Hz 节流）
  if (elapsed - lastHudUpdate > 0.12) {
    lastHudUpdate = elapsed;
    const kmh = (currentSpeed * 3.6).toFixed(1);
    const rpm = Math.round((crankOmega / (Math.PI * 2)) * 60);
    if (speedReadout) speedReadout.innerHTML = `${kmh} <small>km/h</small>`;
    if (cadenceReadout) cadenceReadout.innerHTML = `${rpm} <small>rpm</small>`;
  }

  renderer.render(scene, camera);
}

animate();
