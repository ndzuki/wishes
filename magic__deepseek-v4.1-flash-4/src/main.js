import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createBicycle, BIKE } from './bicycle.js';
import { createPelican } from './pelican.js';
import { createEnvironment } from './environment.js';

const BASE_METRES_PER_SECOND = 3.0;
const CRANK_RAD_PER_SECOND = 5.0;
const WHEEL_RADIUS = BIKE.wheelRadius;

function init() {
  const stage = document.getElementById('stage');
  const loading = document.getElementById('loading');
  const fallback = document.getElementById('fallback');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    fallback.hidden = false;
    loading.classList.add('hidden');
    console.error(err);
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 600);
  const narrow = window.innerWidth / window.innerHeight < 0.85;
  camera.position.set(narrow ? 5.8 : 4.55, narrow ? 3.1 : 2.65, narrow ? 6.9 : 5.35);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0.18, 1.52, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.enablePan = false;
  controls.minDistance = 3.3;
  controls.maxDistance = 12.5;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = 1.52;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.42;
  controls.update();

  // ---------------------------------------------------------------- 场景
  const env = createEnvironment(scene, renderer);
  const bike = createBicycle({ anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()) });
  const pelican = createPelican();
  const rig = new THREE.Group();
  rig.add(bike.group, pelican.group);
  scene.add(rig);

  // ---------------------------------------------------------------- 状态
  const state = {
    paused: false,
    autoOrbit: true,
    rideSpeed: 1,
    rideSpeedTarget: 1,
    crankAngle: 0,
    distance: 0,
    elapsed: 0,
    resumeTimer: null,
    userDragging: false,
    hudOverride: false,
    frozen: false,
  };

  // ---------------------------------------------------------------- 界面
  const pauseBtn = document.getElementById('pauseBtn');
  const orbitBtn = document.getElementById('orbitBtn');
  const bellBtn = document.getElementById('bellBtn');
  const speedValue = document.getElementById('speedValue');
  const cadenceValue = document.getElementById('cadenceValue');

  function refreshButtons() {
    pauseBtn.classList.toggle('is-active', state.paused);
    pauseBtn.querySelector('.btn-label').textContent = state.paused ? '继续骑行' : '暂停骑行';
    pauseBtn.querySelector('.icon-pause').style.display = state.paused ? 'none' : '';
    pauseBtn.querySelector('.icon-play').style.display = state.paused ? '' : 'none';
    orbitBtn.classList.toggle('is-active', state.autoOrbit);
    orbitBtn.querySelector('.btn-label').textContent = state.autoOrbit ? '环绕中' : '自动环绕';
    orbitBtn.setAttribute('aria-pressed', String(state.autoOrbit));
    pauseBtn.setAttribute('aria-pressed', String(state.paused));
  }

  function setPaused(paused) {
    state.frozen = false;
    state.hudOverride = false;
    state.paused = paused;
    state.rideSpeedTarget = paused ? 0 : 1;
    refreshButtons();
  }

  function setAutoOrbit(on) {
    state.autoOrbit = on;
    controls.autoRotate = on;
    refreshButtons();
  }

  let audioCtx = null;
  function playBell() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      const master = audioCtx.createGain();
      master.gain.value = 0.16;
      master.connect(audioCtx.destination);
      for (const offset of [0, 0.18]) {
        for (const [freq, gainValue, decay] of [
          [2093, 1.0, 0.9],
          [2621, 0.55, 0.7],
          [4186, 0.3, 0.5],
        ]) {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + offset);
          osc.frequency.exponentialRampToValueAtTime(freq * 1.004, now + offset + decay);
          gain.gain.setValueAtTime(0.0001, now + offset);
          gain.gain.exponentialRampToValueAtTime(gainValue, now + offset + 0.008);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + decay);
          osc.connect(gain).connect(master);
          osc.start(now + offset);
          osc.stop(now + offset + decay + 0.05);
        }
      }
      window.setTimeout(() => master.disconnect(), 2200);
    } catch (err) {
      console.warn('bell audio unavailable', err);
    }
  }

  function ringBell() {
    bike.ringBell();
    playBell();
  }

  pauseBtn.addEventListener('click', () => setPaused(!state.paused));
  orbitBtn.addEventListener('click', () => setAutoOrbit(!state.autoOrbit));
  bellBtn.addEventListener('click', ringBell);

  window.addEventListener('keydown', (event) => {
    const tag = event.target && event.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (event.code === 'Space') {
      event.preventDefault();
      setPaused(!state.paused);
    } else if (event.key === 'b' || event.key === 'B') {
      ringBell();
    } else if (event.key === 'o' || event.key === 'O') {
      setAutoOrbit(!state.autoOrbit);
    }
  });

  // 用户拖拽时暂停自动环绕，松手几秒后恢复
  function pauseAutoOrbitForInteraction() {
    state.userDragging = true;
    controls.autoRotate = false;
    window.clearTimeout(state.resumeTimer);
  }
  function scheduleAutoOrbitResume() {
    state.userDragging = false;
    window.clearTimeout(state.resumeTimer);
    if (!state.autoOrbit) return;
    state.resumeTimer = window.setTimeout(() => {
      if (state.autoOrbit && !state.userDragging) controls.autoRotate = true;
    }, 3800);
  }
  renderer.domElement.addEventListener('pointerdown', pauseAutoOrbitForInteraction);
  window.addEventListener('pointerup', scheduleAutoOrbitResume);
  renderer.domElement.addEventListener('wheel', pauseAutoOrbitForInteraction, { passive: true });
  renderer.domElement.addEventListener('wheel', () => {
    window.clearTimeout(state.resumeTimer);
    state.resumeTimer = window.setTimeout(() => {
      if (state.autoOrbit && !state.userDragging) {
        controls.autoRotate = true;
        state.userDragging = false;
      }
    }, 2200);
  }, { passive: true });

  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', onResize);

  refreshButtons();

  // ---------------------------------------------------------------- 主循环
  const clock = new THREE.Clock();
  let hudTimer = 0;
  let frames = 0;

  function frame() {
    const rawDt = clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    state.elapsed += dt;

    // 平滑启停：刹车比起步更干脆一些
    if (state.frozen) {
      state.rideSpeed = 0;
      state.rideSpeedTarget = 0;
    } else {
      const smoothRate = state.rideSpeedTarget === 0 ? 11 : 6.5;
      state.rideSpeed += (state.rideSpeedTarget - state.rideSpeed) * Math.min(1, dt * smoothRate);
      if (Math.abs(state.rideSpeed - state.rideSpeedTarget) < 0.012) state.rideSpeed = state.rideSpeedTarget;
    }

    const rideDt = dt * state.rideSpeed;
    state.crankAngle -= CRANK_RAD_PER_SECOND * rideDt;
    state.distance += BASE_METRES_PER_SECOND * rideDt;
    const travelled = state.distance;

    // 车轮滚动
    const wheelAngle = -travelled / WHEEL_RADIUS;
    bike.rearWheel.rotation.z = wheelAngle;
    bike.frontWheel.rotation.z = wheelAngle;

    const pedalPos = bike.getPedalPositions(state.crankAngle);
    bike.update({ dt, crankAngle: state.crankAngle, t: state.elapsed });
    pelican.update({ dt, crankAngle: state.crankAngle, pedalPos });
    env.update(dt, travelled, camera, state.elapsed);

    controls.update();

    // HUD 数值（约每 0.12 秒刷新一次）
    hudTimer -= dt;
    if (hudTimer <= 0) {
      hudTimer = 0.12;
      const shownSpeed = state.hudOverride ? 1 : state.rideSpeed;
      const kmh = BASE_METRES_PER_SECOND * 3.6 * shownSpeed;
      const rpm = (CRANK_RAD_PER_SECOND / (Math.PI * 2)) * 60 * shownSpeed;
      speedValue.textContent = kmh.toFixed(1);
      cadenceValue.textContent = Math.round(rpm);
    }

    renderer.render(scene, camera);

    frames += 1;
    if (frames === 2) {
      document.body.classList.add('is-ready');
      loading.classList.add('hidden');
      window.__pelicanReady = true;
    }
    requestAnimationFrame(frame);
  }

  // 供自动化截图与调试使用的小接口
  window.__pelican = {
    scene,
    camera,
    renderer,
    controls,
    state,
    setPaused,
    setAutoOrbit,
    ringBell,
    setCamera(px, py, pz, tx = 0.18, ty = 1.52, tz = 0) {
      camera.position.set(px, py, pz);
      controls.target.set(tx, ty, tz);
      controls.autoRotate = false;
      state.autoOrbit = false;
      refreshButtons();
      controls.update();
    },
    setRideTime(seconds) {
      // 将骑行状态推进到指定秒数，便于拍出固定姿态
      state.rideSpeed = 1;
      state.rideSpeedTarget = 1;
      state.paused = false;
      state.crankAngle = -CRANK_RAD_PER_SECOND * seconds;
      state.distance = BASE_METRES_PER_SECOND * seconds;
      state.elapsed = seconds;
      state.frozen = false;
      state.hudOverride = false;
      refreshButtons();
    },
    freezeAt(seconds, showRideHud = false) {
      // 定格在某个骑行姿态（环境仍保持轻微流动），界面维持骑行中的状态
      state.frozen = true;
      state.paused = false;
      state.rideSpeed = 0;
      state.rideSpeedTarget = 0;
      state.crankAngle = -CRANK_RAD_PER_SECOND * seconds;
      state.distance = BASE_METRES_PER_SECOND * seconds;
      state.elapsed = seconds;
      state.hudOverride = showRideHud;
      refreshButtons();
    },
  };

  requestAnimationFrame(frame);
}

init();
