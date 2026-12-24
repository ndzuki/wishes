import { THREE, blobTexture, damp } from "./kit.js";
import { buildRig } from "./pelican.js";
import { createCoast } from "./world.js";
import { bikeSound } from "./sound.js";

const canvas = document.querySelector("#webgl");
const loader = document.querySelector("#loader");
const errorPanel = document.querySelector("#webglError");

function showError(error) {
  console.error(error);
  loader.classList.add("hidden");
  errorPanel.hidden = false;
}

async function start() {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog("#f1c9a7", 62, 178);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 330);
  const hemisphere = new THREE.HemisphereLight("#c9edf0", "#bd9169", 2.15);
  scene.add(hemisphere);

  const sunlight = new THREE.DirectionalLight("#ffd0a0", 3.25);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(1024, 1024);
  sunlight.shadow.camera.left = -10;
  sunlight.shadow.camera.right = 10;
  sunlight.shadow.camera.top = 12;
  sunlight.shadow.camera.bottom = -8;
  sunlight.shadow.camera.near = 1;
  sunlight.shadow.camera.far = 42;
  sunlight.shadow.bias = -0.00035;
  sunlight.shadow.normalBias = 0.025;
  sunlight.shadow.intensity = 0.58;
  sunlight.position.set(-10, 16, -8);
  sunlight.target.position.set(0, 0, 0);
  scene.add(sunlight, sunlight.target);

  const fill = new THREE.DirectionalLight("#a8d8df", 0.72);
  fill.position.set(9, 8, 11);
  scene.add(fill);

  const coast = createCoast(scene);
  const pelican = buildRig();
  scene.add(pelican.root);

  const blobMap = blobTexture();
  const blobShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.65, 3.5),
    new THREE.MeshBasicMaterial({
      map: blobMap,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
  );
  blobShadow.rotation.x = -Math.PI / 2;
  blobShadow.position.set(0, 0.024, 0.15);
  blobShadow.renderOrder = 2;
  scene.add(blobShadow);

  const sound = bikeSound();
  const speedValue = document.querySelector("#speedValue");
  const distEl = document.querySelector("#distEl");
  const fishValue = document.querySelector("#fishValue");
  const stateText = document.querySelector("#stateText");
  const rideState = document.querySelector(".ride-state");
  const notice = document.querySelector("#notice");
  const noticeText = document.querySelector("#noticeText");
  const bellButton = document.querySelector("#bellButton");
  const camBtn = document.querySelector("#camBtn");
  const cameraLabel = document.querySelector("#cameraLabel");
  const soundButton = document.querySelector("#soundButton");
  const soundLabel = document.querySelector("#soundLabel");

  const views = [
    { name: "侧影", offset: new THREE.Vector3(5.35, 2.95, 6.25), target: new THREE.Vector3(0, 1.46, -0.55), fov: 39 },
    { name: "追风", offset: new THREE.Vector3(0.05, 3.15, 7.55), target: new THREE.Vector3(0, 1.55, -1.8), fov: 42 },
    { name: "低飞", offset: new THREE.Vector3(3.15, 1.85, 4.85), target: new THREE.Vector3(0, 1.35, -0.72), fov: 40 },
  ];
  let cameraIndex = 0;
  const cameraLook = new THREE.Vector3();
  const camGoal = new THREE.Vector3();
  const desiredLook = new THREE.Vector3();
  const reduceFx = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let speed = 6.4;
  let distance = 0;
  let playerX = 0;
  let steer = 0;
  let fishCount = 0;
  let elapsed = 0;
  let uiTimer = 0;
  let noticeTimer = 0;
  let milestones = 0;

  const keys = new Set();
  const touch = { left: false, right: false, gas: false, brake: false };

  function showNotice(message, duration = 2800) {
    window.clearTimeout(noticeTimer);
    noticeText.textContent = message;
    notice.classList.add("show");
    noticeTimer = window.setTimeout(() => notice.classList.remove("show"), duration);
  }

  function cycleCamera() {
    cameraIndex = (cameraIndex + 1) % views.length;
    cameraLabel.textContent = views[cameraIndex].name;
    showNotice(`换到「${views[cameraIndex].name}」视角`, 1500);
  }

  function ringBell() {
    pelican.ringBell();
    sound.bell();
    bellButton.classList.remove("ringing");
    void bellButton.offsetWidth;
    bellButton.classList.add("ringing");
    window.setTimeout(() => bellButton.classList.remove("ringing"), 580);
  }

  function toggleSound() {
    const muted = sound.toggle();
    soundButton.setAttribute("aria-pressed", String(muted));
    soundLabel.textContent = muted ? "声音关" : "声音开";
    showNotice(muted ? "声音：关" : "声音：开", 1500);
  }

  function toggleHud() {
    document.body.classList.toggle("ui-hidden");
  }

  const blockedKeys = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Space",
    "KeyW",
    "KeyA",
    "KeyS",
    "KeyD",
  ]);

  window.addEventListener("keydown", (event) => {
    if (blockedKeys.has(event.code)) event.preventDefault();
    sound.unlock();
    keys.add(event.code);
    if (event.repeat) return;
    if (event.code === "Space") ringBell();
    if (event.code === "KeyC") cycleCamera();
    if (event.code === "KeyM") toggleSound();
    if (event.code === "KeyH") toggleHud();
    if (event.code === "Escape" && document.body.classList.contains("ui-hidden")) {
      document.body.classList.remove("ui-hidden");
    }
  });

  window.addEventListener("keyup", (event) => {
    keys.delete(event.code);
  });

  function clearTouchButtons() {
    for (const control of Object.keys(touch)) touch[control] = false;
    document.querySelectorAll(".touch-button.is-down").forEach((button) => {
      button.classList.remove("is-down");
    });
  }

  window.addEventListener("blur", () => {
    keys.clear();
    clearTouchButtons();
  });
  window.addEventListener("pointerup", clearTouchButtons);
  window.addEventListener("pointercancel", clearTouchButtons);

  document.querySelectorAll("[data-control]").forEach((button) => {
    const control = button.dataset.control;
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      sound.unlock();
      touch[control] = true;
      button.classList.add("is-down");
    });
    button.addEventListener("pointerup", clearTouchButtons);
    button.addEventListener("pointercancel", clearTouchButtons);
    button.addEventListener("contextmenu", (event) => event.preventDefault());
  });

  bellButton.addEventListener("pointerdown", () => sound.unlock());
  bellButton.addEventListener("click", ringBell);
  camBtn.addEventListener("click", cycleCamera);
  soundButton.addEventListener("click", toggleSound);

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setSize(width, height, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 720 ? 1.75 : 2));
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);
  resize();

  function cameraFrame(dt) {
    const preset = views[cameraIndex];
    const portrait = camera.aspect < 0.82;
    const small = window.innerWidth < 720;
    const spread = portrait ? 1.34 : small ? 1.12 : 1;
    const heightAdd = portrait ? 0.58 : 0;
    const followX = cameraIndex === 1 ? 0.82 : 0.58;

    camGoal.set(
      playerX * followX + preset.offset.x * spread,
      preset.offset.y + heightAdd,
      preset.offset.z * spread,
    );
    desiredLook.set(
      playerX * 0.76 + preset.target.x,
      preset.target.y + heightAdd * 0.25,
      preset.target.z,
    );

    const responsiveness = 1 - Math.exp(-dt * 4.6);
    camera.position.lerp(camGoal, responsiveness);
    cameraLook.lerp(desiredLook, responsiveness);

    if (!reduceFx) {
      const vibration = Math.min(speed / 16, 1) * 0.009;
      camera.position.x += Math.sin(elapsed * 18.7) * vibration;
      camera.position.y += Math.sin(elapsed * 23.1) * vibration * 0.65;
    }
    camera.lookAt(cameraLook);

    const targetFov = preset.fov + Math.min(speed * 0.2, 2.8);
    if (Math.abs(camera.fov - targetFov) > 0.005) {
      camera.fov = damp(camera.fov, targetFov, 4, dt);
      camera.updateProjectionMatrix();
    }
  }

  function updateHud(dt) {
    uiTimer += dt;
    if (uiTimer < 0.08) return;
    uiTimer = 0;
    const kph = Math.round(speed * 3.6);
    speedValue.textContent = String(kph);
    distEl.textContent = Math.floor(distance).toLocaleString("zh-CN");
    fishValue.textContent = String(fishCount);
    sound.setSpeed(speed);

    const braking = keys.has("KeyS") || keys.has("ArrowDown") || touch.brake;
    const sprinting = keys.has("KeyW") || keys.has("ArrowUp") || touch.gas;
    rideState.classList.toggle("braking", braking && speed > 0.4);
    rideState.classList.toggle("sprinting", sprinting && !braking);
    if (speed < 0.35) stateText.textContent = "歇会儿";
    else if (braking) stateText.textContent = "慢一点";
    else if (sprinting) stateText.textContent = "踩快些";
    else stateText.textContent = "巡航中";
  }

  const clock = new THREE.Clock();
  let firstFrame = true;

  function animate() {
    const rawDt = clock.getDelta();
    const dt = Math.min(rawDt, 0.1);
    elapsed += dt;

    const left = keys.has("KeyA") || keys.has("ArrowLeft") || touch.left;
    const right = keys.has("KeyD") || keys.has("ArrowRight") || touch.right;
    const braking = keys.has("KeyS") || keys.has("ArrowDown") || touch.brake;
    const sprinting = keys.has("KeyW") || keys.has("ArrowUp") || touch.gas;
    const turnInput = (right ? 1 : 0) - (left ? 1 : 0);
    steer = damp(steer, turnInput, 8.5, dt);

    if (braking) {
      speed = Math.max(0, speed - 9.5 * dt);
    } else if (sprinting) {
      speed = Math.min(16.5, speed + 4.8 * dt);
    } else {
      speed = damp(speed, 6.4, 0.48, dt);
    }

    const gripFactor = THREE.MathUtils.clamp(speed / 1.4, 0, 1);
    playerX += steer * (1.25 + speed * 0.17) * gripFactor * dt;
    if (playerX < -3.52) {
      playerX = -3.52;
      speed = Math.max(0, speed - dt * 1.4);
    } else if (playerX > 3.52) {
      playerX = 3.52;
      speed = Math.max(0, speed - dt * 1.4);
    }

    distance += speed * dt;
    pelican.root.position.x = playerX;
    pelican.update(elapsed, distance, speed, steer, dt);
    const collected = coast.update(dt, speed, distance, elapsed, playerX);
    if (collected > 0) {
      fishCount += collected;
      sound.collect();
      showNotice(`小鱼 +${collected} · 橙香风`, 2300);
      if (fishCount >= milestones + 5) {
        milestones += 5;
        window.setTimeout(() => showNotice(`已有 ${fishCount} 条 · 再出发`, 2800), 2350);
      }
    }

    blobShadow.position.x = playerX;
    blobShadow.material.opacity = 0.34 + Math.min(speed / 16, 1) * 0.06;
    sunlight.position.x = playerX - 10;
    sunlight.target.position.x = playerX;
    sunlight.target.updateMatrixWorld();

    cameraFrame(dt);
    updateHud(dt);
    renderer.render(scene, camera);

    if (firstFrame) {
      firstFrame = false;
      window.setTimeout(() => loader.classList.add("hidden"), 280);
      window.setTimeout(() => showNotice("沿海岸 · 拾小鱼", 3600), 650);
    }
    requestAnimationFrame(animate);
  }

  // Start with the composed camera instead of flying in from the origin.
  camera.position.copy(views[0].offset);
  cameraLook.copy(views[0].target);
  camera.lookAt(cameraLook);

  requestAnimationFrame(animate);
}

try {
  start().catch(showError);
} catch (error) {
  showError(error);
}
