import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  createGlowTexture,
  createHaloTexture,
  createDaisTexture,
  createScarfTexture,
  createShadowTexture,
} from './textures.js';
import {
  createEnvironmentTexture,
  createMaterials,
  createLights,
} from './materials.js';
import { buildStage } from './stage.js';
import { buildBicycle } from './bicycle.js';
import { buildPelican } from './pelican.js';
import { easeInOutCubic, smoothstep } from './utils.js';

const FOV = 31;
const PHASE_RATE = 6.4;
const CRANK_RATIO = 0.62;
const WHEEL_START = 0.36;
const CRANK_START = -0.48;

const POSES = {
  hero: {
    theta: 0.31,
    phi: 1.45,
    radius: 10.6,
    target: [-0.45, 2.06, 0],
    narrowTargetX: 0.0,
    narrowShiftY: 0.46,
    minHalfWidth: 2.78,
    minHalfWidthNarrow: 2.45,
  },
  profile: {
    theta: 0.05,
    phi: 1.47,
    radius: 9.8,
    target: [-0.06, 2.11, 0],
    narrowTargetX: -0.02,
    narrowShiftY: 0.3,
    minHalfWidth: 2.55,
    minHalfWidthNarrow: 2.25,
  },
  closeup: {
    theta: 0.44,
    phi: 1.36,
    radius: 4.2,
    target: [0.5, 3.25, 0],
    narrowTargetX: 0.42,
    narrowShiftY: 0.12,
    minHalfWidth: 1.25,
    minHalfWidthNarrow: 0.95,
  },
};

function waitFrame() {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

function sphericalToPosition(target, radius, theta, phi, out = new THREE.Vector3()) {
  const sinPhi = Math.sin(phi);
  out.set(
    target.x + radius * sinPhi * Math.sin(theta),
    target.y + radius * Math.cos(phi),
    target.z + radius * sinPhi * Math.cos(theta),
  );
  return out;
}

export async function createShow({
  container,
  onProgress = () => {},
  onOrbitChange = () => {},
  onInteract = () => {},
  reducedMotion = false,
  quality = 'high',
}) {
  // ---------- 贴图与渲染器 ----------
  onProgress(0.08);
  await waitFrame();
  const textures = {
    glow: createGlowTexture(),
    shadow: createShadowTexture(),
    halo: createHaloTexture(),
    dais: createDaisTexture(),
    scarf: createScarfTexture(),
  };
  onProgress(0.2);
  await waitFrame();

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    stencil: false,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x02070b, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.93;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  renderer.domElement.className = 'stage-canvas';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#02070b');

  const environment = createEnvironmentTexture(renderer);
  scene.environment = environment;
  scene.environmentIntensity = 0.86;

  const materials = createMaterials(textures, environment);
  const lights = createLights(scene);

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 120);
  camera.position.set(3.2, 3.05, 10.2);

  onProgress(0.34);
  await waitFrame();

  // ---------- 舞台、单车、鹈鹕 ----------
  const stage = buildStage(materials, textures);
  scene.add(stage.group);
  onProgress(0.5);
  await waitFrame();

  const bicycle = buildBicycle(materials, textures);
  const pelican = buildPelican(materials, textures);
  const hero = new THREE.Group();
  hero.add(bicycle.group, pelican.group);
  scene.add(hero);
  onProgress(0.76);
  await waitFrame();

  // ---------- 后期：MSAA 渲染目标 + 轻量辉光 ----------
  const drawingSize = renderer.getDrawingBufferSize(new THREE.Vector2());
  const renderTarget = new THREE.WebGLRenderTarget(
    Math.max(2, drawingSize.x),
    Math.max(2, drawingSize.y),
    {
      type: THREE.HalfFloatType,
      samples: quality === 'high' ? 4 : 2,
      depthBuffer: true,
      stencilBuffer: false,
    },
  );
  const composer = new EffectComposer(renderer, renderTarget);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(drawingSize.x, drawingSize.y), 0.2, 0.5, 0.88);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  // ---------- 交互 ----------
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.enablePan = false;
  controls.rotateSpeed = 0.55;
  controls.zoomSpeed = 0.65;
  controls.minDistance = 2.8;
  controls.maxDistance = 24;
  controls.minPolarAngle = 0.8;
  controls.maxPolarAngle = 1.65;
  controls.minAzimuthAngle = -1.12;
  controls.maxAzimuthAngle = 1.12;
  controls.target.set(...POSES.hero.target);
  controls.update();

  const state = {
    riding: !reducedMotion,
    speed: 1,
    autoOrbit: false,
    view: 'hero',
    transition: null,
    userInteracted: false,
    dragging: false,
    orbitBase: null,
    orbitTime: 0,
  };

  const spherical = new THREE.Spherical();
  const tmpVec = new THREE.Vector3();
  let phase = 0;
  let elapsed = 0;
  let lastTime = performance.now();
  let resizeRaf = 0;
  let disposed = false;

  const poseFor = (name) => {
    const def = POSES[name] ?? POSES.hero;
    const aspect = camera.aspect || 1;
    const tan = Math.tan(THREE.MathUtils.degToRad(FOV) / 2);
    const wide = smoothstep(0.72, 1.25, aspect);
    const target = new THREE.Vector3(
      THREE.MathUtils.lerp(def.narrowTargetX ?? def.target[0], def.target[0], wide),
      def.target[1] + (def.narrowShiftY ?? 0) * (1 - wide),
      def.target[2],
    );
    const minHalfWidth = aspect < 0.8 ? def.minHalfWidthNarrow : def.minHalfWidth;
    let radius = Math.max(def.radius, minHalfWidth / (tan * Math.max(0.25, aspect)));
    // 矮而宽的横屏：稍微拉远并上移视线，给底部控制台留出空间。
    if (window.innerHeight < 540 && aspect > 1.5 && name === 'hero') {
      radius *= 1.15;
      target.y -= 0.16;
    }
    return { target, radius, theta: def.theta, phi: def.phi };
  };

  const setOrbitInternal = (on, silent = false) => {
    if (state.autoOrbit === on) return;
    state.autoOrbit = on;
    if (on) {
      tmpVec.copy(camera.position).sub(controls.target);
      spherical.setFromVector3(tmpVec);
      state.orbitBase = {
        theta: THREE.MathUtils.clamp(spherical.theta, -1.05, 1.05),
        phi: THREE.MathUtils.clamp(spherical.phi, 0.9, 1.58),
        radius: spherical.radius,
      };
      state.orbitTime = 0;
    } else {
      state.orbitBase = null;
    }
    if (!silent) onOrbitChange(state.autoOrbit);
  };

  const applyPoseInstant = (name) => {
    const pose = poseFor(name);
    camera.position.copy(sphericalToPosition(pose.target, pose.radius, pose.theta, pose.phi));
    controls.target.copy(pose.target);
    camera.lookAt(pose.target);
    state.view = name;
    state.userInteracted = false;
    state.transition = null;
    controls.enabled = true;
    controls.update();
  };

  const finishTransition = () => {
    const transition = state.transition;
    if (!transition) return;
    camera.position.copy(transition.toPos);
    controls.target.copy(transition.toTarget);
    camera.lookAt(transition.toTarget);
    state.transition = null;
    controls.enabled = true;
    controls.update();
  };

  const goToView = (name, { instant = false } = {}) => {
    if (!POSES[name]) return;
    if (state.autoOrbit) setOrbitInternal(false);
    state.userInteracted = false;
    state.view = name;
    const pose = poseFor(name);
    const toPos = sphericalToPosition(pose.target, pose.radius, pose.theta, pose.phi);
    if (instant || reducedMotion) {
      camera.position.copy(toPos);
      controls.target.copy(pose.target);
      camera.lookAt(pose.target);
      state.transition = null;
      controls.enabled = true;
      controls.update();
      return;
    }
    state.transition = {
      elapsed: 0,
      duration: 1.05,
      fromPos: camera.position.clone(),
      fromTarget: controls.target.clone(),
      toPos,
      toTarget: pose.target.clone(),
    };
    controls.enabled = false;
  };

  const setOrbit = (on) => {
    if (state.transition) finishTransition();
    if (state.userInteracted) {
      state.userInteracted = false;
    }
    setOrbitInternal(Boolean(on));
  };

  controls.addEventListener('start', () => {
    state.dragging = true;
    state.userInteracted = true;
    if (state.autoOrbit) setOrbitInternal(false);
    state.view = null;
    onInteract('drag');
  });
  controls.addEventListener('end', () => {
    state.dragging = false;
  });

  const ringBell = () => {
    bicycle.ringBell();
  };

  const resize = () => {
    if (disposed) return;
    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);
    const isSmall = width < 800;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, isSmall ? 1.5 : 1.75);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    stage.setViewport(height, pixelRatio, FOV);
    if (!state.transition && !state.userInteracted && state.view && !state.autoOrbit) {
      applyPoseInstant(state.view);
    } else if (state.transition) {
      state.transition.toPos = sphericalToPosition(
        state.transition.toTarget,
        poseFor(state.view ?? 'hero').radius,
        poseFor(state.view ?? 'hero').theta,
        poseFor(state.view ?? 'hero').phi,
      );
    }
  };

  const onResize = () => {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      resize();
    });
  };
  window.addEventListener('resize', onResize);

  container.addEventListener('pointerdown', () => container.classList.add('is-grabbing'));
  const releasePointer = () => container.classList.remove('is-grabbing');
  window.addEventListener('pointerup', releasePointer);
  window.addEventListener('pointercancel', releasePointer);

  // ---------- 首帧 ----------
  resize();
  applyPoseInstant('hero');
  bicycle.setCrank(CRANK_START);
  bicycle.rearWheel.rotation.z = WHEEL_START;
  bicycle.frontWheel.rotation.z = WHEEL_START;
  pelican.update({ time: 0, crankAngle: CRANK_START, speed: 1, riding: state.riding });
  stage.update(0);
  try {
    renderer.compile(scene, camera);
  } catch (error) {
    // 预编译失败不影响实际渲染。
  }
  composer.render();
  onProgress(0.94);
  await waitFrame();

  // ---------- 主循环 ----------
  const tick = (now) => {
    if (disposed) return;
    // 物理与循环动画用封顶的 dt，镜头过渡与巡游用真实时间，低帧率下按钮仍然即时响应。
    const rawDt = Math.min(0.5, Math.max(0.001, (now - lastTime) / 1000));
    const dt = Math.min(0.05, rawDt);
    lastTime = now;
    elapsed += dt;

    if (state.riding) phase += dt * PHASE_RATE * state.speed;
    const crankAngle = CRANK_START - phase * CRANK_RATIO;
    bicycle.rearWheel.rotation.z = WHEEL_START - phase;
    bicycle.frontWheel.rotation.z = WHEEL_START - phase;
    bicycle.setCrank(crankAngle);

    // 角色整体随踩踏轻轻起伏；驻足时保留呼吸。
    hero.position.y =
      Math.sin(elapsed * 1.25) * 0.006 + (state.riding ? Math.sin(elapsed * 2.45) * 0.011 : 0);
    hero.rotation.z = state.riding
      ? Math.sin(elapsed * 2.45 + 0.7) * 0.004
      : Math.sin(elapsed * 1.25 + 0.7) * 0.002;

    bicycle.update({ time: elapsed, dt });
    pelican.update({
      time: elapsed,
      crankAngle,
      speed: state.speed,
      riding: state.riding,
    });
    stage.update(elapsed);

    if (state.transition) {
      const transition = state.transition;
      transition.elapsed += rawDt;
      const t = Math.min(1, transition.elapsed / transition.duration);
      const eased = easeInOutCubic(t);
      camera.position.lerpVectors(transition.fromPos, transition.toPos, eased);
      controls.target.lerpVectors(transition.fromTarget, transition.toTarget, eased);
      camera.lookAt(controls.target);
      if (t >= 1) {
        finishTransition();
      }
    } else if (state.autoOrbit && !state.dragging) {
      state.orbitTime += rawDt;
      const base = state.orbitBase;
      const theta = THREE.MathUtils.clamp(
        base.theta + Math.sin(state.orbitTime * 0.42) * 0.44,
        -1.08,
        1.08,
      );
      const radius = base.radius * (1 + Math.sin(state.orbitTime * 0.29 + 0.5) * 0.012);
      sphericalToPosition(controls.target, radius, theta, base.phi, tmpVec);
      camera.position.copy(tmpVec);
      camera.lookAt(controls.target);
      camera.updateMatrixWorld();
    } else {
      controls.update();
    }

    composer.render();
  };

  lastTime = performance.now();
  renderer.setAnimationLoop(tick);
  onProgress(1);

  const api = {
    setRiding(on) {
      state.riding = Boolean(on);
    },
    setSpeed(value) {
      const v = Number(value);
      if (Number.isFinite(v)) state.speed = THREE.MathUtils.clamp(v, 0.35, 2);
    },
    setOrbit,
    setView(name, instant = false) {
      goToView(name, { instant });
    },
    ringBell,
    getState() {
      return {
        riding: state.riding,
        speed: state.speed,
        autoOrbit: state.autoOrbit,
        view: state.view,
      };
    },
    dispose() {
      disposed = true;
      renderer.setAnimationLoop(null);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointerup', releasePointer);
      window.removeEventListener('pointercancel', releasePointer);
      controls.dispose();
      composer.dispose();
      renderTarget.dispose();
      scene.traverse((obj) => {
        if (obj.isMesh || obj.isPoints || obj.isSprite) {
          obj.geometry?.dispose?.();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => m?.dispose?.());
        }
      });
      Object.values(textures).forEach((t) => t.dispose?.());
      environment.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };

  return api;
}
