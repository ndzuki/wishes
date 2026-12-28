import * as THREE from 'three';
import { sound } from './audio.js';
import { buildPelicanRider, createTrafficCar, createPickup } from './models.js';
import { RoadManager, ROAD_WIDTH, RACE_DISTANCE } from './road.js';
import { ParticleSystem } from './particles.js';

// --- Scene & Renderer ---
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xff7b3a);
scene.fog = new THREE.FogExp2(0xff8c42, 0.0055);

const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 350);

// Lighting
const hemiLight = new THREE.HemisphereLight(0xffe0b2, 0x3e2723, 0.85);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff3e0, 1.4);
sunLight.position.set(25, 45, 20);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 1024;
sunLight.shadow.mapSize.height = 1024;
scene.add(sunLight);

// --- Game State ---
let gameState = 'menu'; // menu | playing | ended
const keys = {};
let road = null;
let particles = null;

const player = {
  model: null,
  x: 0,
  z: 0,
  vx: 0,
  speed: 0,
  maxSpeed: 68,
  hp: 100,
  maxHp: 100,
  nitro: 100,
  weapon: 'BEAK PECK',
  weaponTimer: 0,
  strikeCooldown: 0,
  strikeAnim: 0,
  strikeSide: 1,
  squawkCooldown: 0,
  invulnTimer: 0,
  knockouts: 0,
  score: 0,
};

let rivals = [];
let traffic = [];
let pickups = [];
let shakeTime = 0;
let shakeIntensity = 0;

// --- HUD Elements ---
const hudEl = document.getElementById('hud');
const startScreen = document.getElementById('start-screen');
const endScreen = document.getElementById('end-screen');
const hpFill = document.getElementById('hp-fill');
const nitroFill = document.getElementById('nitro-fill');
const distFill = document.getElementById('dist-fill');
const posLabel = document.getElementById('pos-label');
const koCountEl = document.getElementById('ko-count');
const weaponNameEl = document.getElementById('weapon-name');
const speedValEl = document.getElementById('speed-val');

const RIVAL_PALETTES = [
  { bikeColor: 0x2563eb, featherColor: 0x1e293b, beakColor: 0x94a3b8 }, // Crow
  { bikeColor: 0xdb2777, featherColor: 0xf472b6, beakColor: 0x111111 }, // Flamingo
  { bikeColor: 0x16a34a, featherColor: 0xe2e8f0, beakColor: 0xfacc15 }, // Seagull
  { bikeColor: 0x9333ea, featherColor: 0x334155, beakColor: 0xf97316 }, // Toucan
  { bikeColor: 0x0891b2, featherColor: 0xf8fafc, beakColor: 0xfb923c }, // Albatross
  { bikeColor: 0xca8a04, featherColor: 0x78350f, beakColor: 0xfbbf24 }, // Hawk
  { bikeColor: 0x4f46e5, featherColor: 0xcbd5e1, beakColor: 0xf59e0b }, // Pigeon
];

function triggerShake(intensity = 0.45, duration = 0.22) {
  shakeIntensity = Math.max(shakeIntensity, intensity);
  shakeTime = Math.max(shakeTime, duration);
}

function clearWorld() {
  if (road) {
    road.segments.forEach((s) => scene.remove(s));
    scene.remove(road.finishArch);
  }
  if (player.model) scene.remove(player.model.root);
  rivals.forEach((r) => scene.remove(r.model.root));
  traffic.forEach((t) => scene.remove(t.mesh));
  pickups.forEach((p) => scene.remove(p.mesh));
  rivals = [];
  traffic = [];
  pickups = [];
}

function startGame() {
  sound.init();
  clearWorld();

  road = new RoadManager(scene);
  particles = new ParticleSystem(scene);

  player.model = buildPelicanRider({
    bikeColor: 0xe11d48,
    featherColor: 0xffffff,
    beakColor: 0xff9900,
    isPlayer: true,
  });
  scene.add(player.model.root);

  player.x = 0;
  player.z = 0;
  player.vx = 0;
  player.speed = 18;
  player.hp = 100;
  player.nitro = 100;
  player.weapon = 'BEAK PECK';
  player.weaponTimer = 0;
  player.strikeCooldown = 0;
  player.strikeAnim = 0;
  player.squawkCooldown = 0;
  player.invulnTimer = 0;
  player.knockouts = 0;
  player.score = 0;

  // Spawn 7 rival bird racers
  for (let i = 0; i < 7; i++) {
    const pal = RIVAL_PALETTES[i % RIVAL_PALETTES.length];
    const model = buildPelicanRider(pal);
    const rx = (Math.random() - 0.5) * (ROAD_WIDTH - 4);
    const rz = -18 - i * 16;
    model.root.position.set(rx, 0, rz);
    scene.add(model.root);
    rivals.push({
      model,
      x: rx,
      z: rz,
      vx: 0,
      speed: 44 + Math.random() * 14,
      baseSpeed: 44 + Math.random() * 14,
      hp: 60,
      downTimer: 0,
      attackCooldown: 1 + Math.random() * 2,
      featherColor: pal.featherColor,
      laneTarget: rx,
      laneTimer: 1 + Math.random() * 2,
    });
  }

  // Spawn initial traffic & pickups ahead
  for (let z = -80; z > -RACE_DISTANCE + 80; z -= 55) {
    spawnTrafficAt(z);
    if (Math.random() < 0.55) {
      spawnPickupAt(z - 25);
    }
  }

  startScreen.style.display = 'none';
  endScreen.style.display = 'none';
  hudEl.style.display = 'block';
  gameState = 'playing';
}

function spawnTrafficAt(z) {
  const colors = [0x3b82f6, 0x10b981, 0xf59e0b, 0x6366f1, 0xef4444];
  const mesh = createTrafficCar(colors[Math.floor(Math.random() * colors.length)]);
  const lane = (Math.floor(Math.random() * 4) - 1.5) * (ROAD_WIDTH / 4);
  mesh.position.set(lane, 0, z);
  scene.add(mesh);
  traffic.push({
    mesh,
    x: lane,
    z,
    speed: 18 + Math.random() * 14,
  });
}

function spawnPickupAt(z) {
  const types = ['nitro', 'fishbat', 'sardine'];
  const type = types[Math.floor(Math.random() * types.length)];
  const mesh = createPickup(type);
  const x = (Math.random() - 0.5) * (ROAD_WIDTH - 4);
  mesh.position.set(x, 0, z);
  scene.add(mesh);
  pickups.push({ mesh, x, z, type, collected: false });
}

function endGame(won) {
  gameState = 'ended';
  sound.updateEngine(0, false);
  hudEl.style.display = 'none';
  endScreen.style.display = 'flex';

  const pos = computeRaceRank();
  document.getElementById('end-title').textContent = won ? 'HIGHWAY KING!' : 'WIPEOUT!';
  document.getElementById('end-sub').textContent = won
    ? 'You ruled the open road and sent the rival flock packing!'
    : 'Your pelican bit the asphalt. Time to get back on the hog!';
  document.getElementById('end-pos').textContent = `${pos} / ${rivals.length + 1}`;
  document.getElementById('end-ko').textContent = player.knockouts;
  document.getElementById('end-score').textContent = Math.floor(player.score);
}

function computeRaceRank() {
  let pos = 1;
  for (const r of rivals) {
    if (r.z < player.z) pos++;
  }
  return pos;
}

function performStrike() {
  if (player.strikeCooldown > 0) return;
  player.strikeCooldown = 0.32;
  player.strikeAnim = 0.25;

  const isFishBat = player.weapon === 'FISH BAT';
  const damage = isFishBat ? 45 : 28;
  const reach = isFishBat ? 4.2 : 3.4;

  let hitAny = false;
  for (const r of rivals) {
    if (r.downTimer > 0) continue;
    const dx = r.x - player.x;
    const dz = r.z - player.z;
    if (Math.abs(dx) < reach && Math.abs(dz) < 3.4) {
      hitAny = true;
      player.strikeSide = dx >= 0 ? 1 : -1;
      r.hp -= damage;
      r.vx += player.strikeSide * 14;
      player.nitro = Math.min(100, player.nitro + 14);
      player.score += isFishBat ? 250 : 150;

      particles.emitFeathers(r.model.root.position, 14, r.featherColor);
      particles.emitSparks(r.model.root.position, 8, 0xffaa00);
      triggerShake(0.4, 0.18);

      if (r.hp <= 0) {
        r.downTimer = 3.5;
        r.speed = 5;
        player.knockouts++;
        player.score += 500;
        sound.playHit(true);
        particles.spawnPopup('WIPEOUT! +500', r.model.root.position, camera, '#ff4500');
      } else {
        sound.playHit(false);
        particles.spawnPopup(isFishBat ? 'FISH SMACK!' : 'BEAK PECK!', r.model.root.position, camera, '#ffea00');
      }
    }
  }

  if (!hitAny) {
    sound.playHit(false);
  }
}

function performSquawk() {
  if (player.squawkCooldown > 0) return;
  player.squawkCooldown = 3.0;
  sound.playSquawk();
  triggerShake(0.3, 0.2);
  particles.spawnPopup('SQUAWK!!', player.model.root.position, camera, '#00e5ff');

  for (const r of rivals) {
    if (r.downTimer > 0) continue;
    const dist = Math.hypot(r.x - player.x, r.z - player.z);
    if (dist < 10) {
      const pushDir = r.x >= player.x ? 1 : -1;
      r.vx += pushDir * 16;
      r.speed *= 0.82;
      particles.emitFeathers(r.model.root.position, 8, r.featherColor);
    }
  }
}

// --- Input ---
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (gameState === 'playing') {
    if (e.code === 'Space') {
      e.preventDefault();
      performStrike();
    } else if (e.code === 'KeyE') {
      performSquawk();
    }
  }
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('restart-btn').addEventListener('click', startGame);

// --- Main Loop ---
let lastTime = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  if (gameState === 'playing') {
    updatePlaying(dt, now * 0.001);
  } else {
    // Gentle idle camera on menu
    camera.position.set(0, 4.2, 8);
    camera.lookAt(0, 1.2, -12);
  }

  renderer.render(scene, camera);
}

function updatePlaying(dt, t) {
  // Timers
  player.strikeCooldown = Math.max(0, player.strikeCooldown - dt);
  player.strikeAnim = Math.max(0, player.strikeAnim - dt);
  player.squawkCooldown = Math.max(0, player.squawkCooldown - dt);
  player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  if (player.weaponTimer > 0) {
    player.weaponTimer -= dt;
    if (player.weaponTimer <= 0) player.weapon = 'BEAK PECK';
  }

  // Throttle & Nitro
  const throttle = keys['KeyW'] || keys['ArrowUp'];
  const brake = keys['KeyS'] || keys['ArrowDown'];
  const boosting = (keys['ShiftLeft'] || keys['ShiftRight']) && player.nitro > 2 && throttle;

  const targetMax = boosting ? player.maxSpeed * 1.35 : player.maxSpeed;
  if (boosting) {
    if (player.nitro > 95) sound.playBoost();
    player.nitro = Math.max(0, player.nitro - 28 * dt);
    player.speed = Math.min(targetMax, player.speed + 55 * dt);
  } else {
    player.nitro = Math.min(100, player.nitro + 5 * dt);
    if (throttle) {
      player.speed = Math.min(targetMax, player.speed + 32 * dt);
    } else if (brake) {
      player.speed = Math.max(8, player.speed - 45 * dt);
    } else {
      player.speed = Math.max(18, player.speed - 12 * dt);
    }
  }

  // Steering
  let steer = 0;
  if (keys['KeyA'] || keys['ArrowLeft']) steer -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) steer += 1;
  player.vx += (steer * 14 - player.vx) * 10 * dt;
  player.x += player.vx * dt;

  // Road boundaries
  const halfRoad = ROAD_WIDTH / 2 - 1.1;
  if (player.x < -halfRoad) {
    player.x = -halfRoad;
    player.vx = 0;
  } else if (player.x > halfRoad) {
    player.x = halfRoad;
    player.vx = 0;
  }

  player.z -= player.speed * dt;
  player.score += player.speed * dt * 0.5;

  // Update player model & animations
  player.model.root.position.set(player.x, 0, player.z);
  player.model.bike.rotation.z = THREE.MathUtils.lerp(player.model.bike.rotation.z, -steer * 0.35, 10 * dt);
  player.model.frontWheel.rotation.x -= player.speed * dt * 1.2;
  player.model.rearWheel.rotation.x -= player.speed * dt * 1.2;

  // Wing flap on boost or strike
  const flap = boosting ? Math.sin(t * 28) * 0.65 : Math.sin(t * 6) * 0.08;
  player.model.leftWing.rotation.z = 0.25 + flap;
  player.model.rightWing.rotation.z = -0.25 - flap;

  if (player.strikeAnim > 0) {
    player.model.headGroup.rotation.y = player.strikeSide * -0.7;
    player.model.headGroup.position.z = -0.35;
  } else {
    player.model.headGroup.rotation.y = 0;
    player.model.headGroup.position.z = -0.14;
  }

  // Update Rivals
  for (const r of rivals) {
    if (r.downTimer > 0) {
      r.downTimer -= dt;
      r.model.bike.rotation.z = 1.3;
      r.z -= r.speed * dt;
      r.model.root.position.set(r.x, 0, r.z);
      if (r.downTimer <= 0) {
        r.hp = 60;
        r.speed = r.baseSpeed;
        r.model.bike.rotation.z = 0;
        r.z = player.z - 50 - Math.random() * 40;
      }
      continue;
    }

    // Rubber-banding & lane weaving
    r.laneTimer -= dt;
    if (r.laneTimer <= 0) {
      r.laneTarget = (Math.random() - 0.5) * (ROAD_WIDTH - 4);
      r.laneTimer = 1.5 + Math.random() * 2.5;
    }
    const dxLane = r.laneTarget - r.x;
    r.vx += (Math.sign(dxLane) * Math.min(Math.abs(dxLane) * 2, 6) - r.vx) * 3 * dt;
    r.x = THREE.MathUtils.clamp(r.x + r.vx * dt, -halfRoad, halfRoad);

    const distToPlayer = r.z - player.z;
    if (distToPlayer > 35) r.speed = player.speed + 16;
    else if (distToPlayer < -90) r.speed = r.baseSpeed * 0.85;
    else r.speed = THREE.MathUtils.lerp(r.speed, r.baseSpeed, 2 * dt);

    r.z -= r.speed * dt;
    r.model.root.position.set(r.x, 0, r.z);
    r.model.bike.rotation.z = -r.vx * 0.04;

    // Rival melee attack if close
    r.attackCooldown -= dt;
    if (r.attackCooldown <= 0 && Math.abs(r.x - player.x) < 2.2 && Math.abs(r.z - player.z) < 2.6) {
      r.attackCooldown = 2.2 + Math.random() * 1.5;
      if (player.invulnTimer <= 0) {
        player.hp -= 10;
        player.invulnTimer = 0.5;
        sound.playHit(false);
        particles.emitFeathers(player.model.root.position, 8, 0xffffff);
        triggerShake(0.35, 0.2);
      }
    }
  }

  // Update Traffic
  for (const car of traffic) {
    car.z -= car.speed * dt;
    car.mesh.position.z = car.z;

    if (Math.abs(car.x - player.x) < 1.85 && Math.abs(car.z - player.z) < 3.1) {
      if (player.invulnTimer <= 0) {
        player.hp -= 24;
        player.speed *= 0.45;
        player.invulnTimer = 1.0;
        player.vx = (player.x >= car.x ? 1 : -1) * 14;
        sound.playCrash();
        particles.emitSparks(player.model.root.position, 18, 0xff3300);
        particles.emitFeathers(player.model.root.position, 16, 0xffffff);
        particles.spawnPopup('CRASH!', player.model.root.position, camera, '#ff2a55');
        triggerShake(0.75, 0.35);
      }
    }
  }

  // Update Pickups
  for (const p of pickups) {
    if (p.collected) continue;
    p.mesh.rotation.y += 2.8 * dt;
    if (Math.abs(p.x - player.x) < 1.8 && Math.abs(p.z - player.z) < 2.4) {
      p.collected = true;
      p.mesh.visible = false;
      sound.playPickup();
      if (p.type === 'nitro') {
        player.nitro = 100;
        particles.spawnPopup('FULL NITRO!', player.model.root.position, camera, '#00d2ff');
      } else if (p.type === 'fishbat') {
        player.weapon = 'FISH BAT';
        player.weaponTimer = 12;
        particles.spawnPopup('FISH BAT!', player.model.root.position, camera, '#ff9d00');
      } else {
        player.hp = Math.min(player.maxHp, player.hp + 25);
        player.score += 300;
        particles.spawnPopup('+25 HP!', player.model.root.position, camera, '#ffea00');
      }
    }
  }

  // Road, Particles & Audio
  road.update(player.z);
  particles.update(dt);
  sound.updateEngine(player.speed / (player.maxSpeed * 1.35), true);

  // Camera follow + shake
  let camX = player.x * 0.65;
  let camY = 3.4 + (boosting ? 0.25 : 0);
  let camZ = player.z + 6.8;
  if (shakeTime > 0) {
    shakeTime -= dt;
    camX += (Math.random() - 0.5) * shakeIntensity;
    camY += (Math.random() - 0.5) * shakeIntensity;
  } else {
    shakeIntensity = 0;
  }
  camera.position.set(camX, camY, camZ);
  camera.lookAt(player.x * 0.4, 1.4, player.z - 16);

  // Update HUD
  hpFill.style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;
  nitroFill.style.width = `${Math.max(0, player.nitro)}%`;
  const progress = Math.min(100, (-player.z / RACE_DISTANCE) * 100);
  distFill.style.width = `${progress}%`;
  posLabel.textContent = `POS: ${computeRaceRank()} / ${rivals.length + 1}  •  CHAOS: ${Math.floor(player.score)}`;
  koCountEl.textContent = player.knockouts;
  weaponNameEl.textContent = player.weapon;
  speedValEl.textContent = Math.round(player.speed * 2.1);

  // Check win/lose
  if (player.hp <= 0) {
    endGame(false);
  } else if (-player.z >= RACE_DISTANCE) {
    endGame(true);
  }
}

requestAnimationFrame(animate);
