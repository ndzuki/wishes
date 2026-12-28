import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

import { buildCyberCity, resolveBuildingCollision, CITY_HALF } from './city.js';
import {
  createPelicanModel,
  createCyberBikeModel,
  createCyberCarModel,
  createPoliceDroneModel
} from './models.js';
import { CyberAudio } from './audio.js';

const WEATHER_PRESETS = [
  { name: '赛博夜雨', bg: 0x060816, fog: 0x070a1c, fogDensity: 0.0055, rain: true, sunColor: 0x4cc9f0 },
  { name: '霓虹黄昏', bg: 0x1a0b2e, fog: 0x220c38, fogDensity: 0.0048, rain: false, sunColor: 0xff6b9d },
  { name: '酸性紫雾', bg: 0x090418, fog: 0x16082c, fogDensity: 0.0075, rain: true, sunColor: 0xb5179e }
];

const CAMERA_MODES = ['第三人称追踪', '电影低角度', 'GTA 经典俯视'];

export class NeonBeakGame {
  constructor(container) {
    this.container = container;
    this.audio = new CyberAudio();
    this.started = false;
    this.paused = false;

    // 玩家与状态
    this.credits = 0;
    this.shardsCollected = 0;
    this.hp = 100;
    this.nitro = 100;
    this.wantedLevel = 0;
    this.wantedHeat = 0;
    this.weatherIdx = 0;
    this.cameraMode = 0;

    // 连击/特技状态
    this.comboScore = 0;
    this.comboLabel = '';
    this.comboTimer = 0;

    // 自由任务状态
    this.mission = null;
    this.missionMarker = null;
    this.missionCycle = 0;

    // 输入状态
    this.keys = {};
    this.fireCooldown = 0;
    this.clock = new THREE.Clock();

    // 实体集合
    this.vehicles = [];
    this.drones = [];
    this.projectiles = [];
    this.particles = [];

    this._initScene();
    this._initWorld();
    // UI 必须先于玩家初始化：_mountVehicle 会更新 vehicleBadge。
    this._initUI();
    this._initPlayerAndTraffic();
    this._initRain();
    this._bindEvents();
    this._animate();
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(WEATHER_PRESETS[0].bg);
    this.scene.fog = new THREE.FogExp2(WEATHER_PRESETS[0].fog, WEATHER_PRESETS[0].fogDensity);

    this.camera = new THREE.PerspectiveCamera(
      65,
      window.innerWidth / window.innerHeight,
      0.2,
      500
    );
    this.camera.position.set(0, 12, -22);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.container.appendChild(this.renderer.domElement);

    // 赛博霓虹辉光后处理
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.75,
      0.4,
      0.72
    );
    this.composer.addPass(this.bloomPass);

    // 灯光系统
    const hemi = new THREE.HemisphereLight(0x4cc9f0, 0x160b2e, 0.9);
    this.scene.add(hemi);

    this.dirLight = new THREE.DirectionalLight(0x4cc9f0, 1.3);
    this.dirLight.position.set(60, 110, 40);
    this.scene.add(this.dirLight);

    // 跟随玩家的赛博霓虹补光
    this.playerLight = new THREE.PointLight(0x00f3ff, 12, 26);
    this.scene.add(this.playerLight);
  }

  _initWorld() {
    this.world = buildCyberCity(this.scene);

    // 任务目标全息光柱（默认隐藏）
    const markerGeo = new THREE.CylinderGeometry(3.2, 3.2, 48, 20, 1, true);
    const markerMat = new THREE.MeshBasicMaterial({
      color: 0xffe600,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide
    });
    this.missionMarker = new THREE.Mesh(markerGeo, markerMat);
    this.missionMarker.visible = false;
    this.scene.add(this.missionMarker);
  }

  _initPlayerAndTraffic() {
    // 玩家赛博鹈鹕
    this.pelican = createPelicanModel();
    this.scene.add(this.pelican);

    // 玩家专属赛博霓虹重机车
    const bikeMesh = createCyberBikeModel();
    bikeMesh.position.set(0, 0, -10);
    this.scene.add(bikeMesh);

    const playerBike = {
      mesh: bikeMesh,
      speed: 0,
      vy: 0,
      yaw: 0,
      roll: 0,
      isAI: false,
      isPolice: false,
      radius: 1.4,
      aiAxis: 'z',
      aiDir: 1
    };
    this.vehicles.push(playerBike);

    // 玩家状态对象（默认骑在重机车上）
    this.player = {
      inVehicle: playerBike,
      x: 0,
      y: 0,
      z: -10,
      vy: 0,
      yaw: 0,
      grounded: true
    };
    this._mountVehicle(playerBike);

    // 街头 AI 赛博车辆（跑车 + 警车，均可按 F 抢车驾驶！）
    const carColors = [0x00f3ff, 0xff00aa, 0xffe600, 0x00ff88, 0xb5179e];
    const roadCoords = this.world.roadCoords;
    for (let i = 0; i < 14; i++) {
      const isPolice = i % 5 === 0;
      const carMesh = createCyberCarModel(isPolice ? 'police' : 'sport', carColors[i % carColors.length]);
      const axis = i % 2 === 0 ? 'z' : 'x';
      const dir = i % 4 < 2 ? 1 : -1;
      const lane = roadCoords[i % roadCoords.length] + dir * 4.2;
      const along = -140 + (i * 25) % 280;

      const x = axis === 'z' ? lane : along;
      const z = axis === 'z' ? along : lane;
      const yaw = axis === 'z' ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2);

      carMesh.position.set(x, 0, z);
      carMesh.rotation.y = yaw;
      this.scene.add(carMesh);

      this.vehicles.push({
        mesh: carMesh,
        speed: 14 + (i % 4) * 4,
        vy: 0,
        yaw,
        roll: 0,
        isAI: true,
        isPolice,
        radius: 2.2,
        aiAxis: axis,
        aiDir: dir
      });
    }
  }

  _initRain() {
    const count = 900;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 140;
      pos[i * 3 + 1] = Math.random() * 55;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 140;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0x70e4ff,
      size: 0.28,
      transparent: true,
      opacity: 0.55
    });
    this.rainPoints = new THREE.Points(geo, mat);
    this.scene.add(this.rainPoints);
  }

  _initUI() {
    this.ui = {
      startScreen: document.getElementById('start-screen'),
      btnStart: document.getElementById('btn-start'),
      helpModal: document.getElementById('help-modal'),
      btnCloseHelp: document.getElementById('btn-close-help'),
      hudPanels: document.querySelectorAll('.hud-panel'),
      crosshair: document.getElementById('crosshair'),
      speedVal: document.getElementById('speed-val'),
      nitroFill: document.getElementById('nitro-fill'),
      hpFill: document.getElementById('hp-fill'),
      creditsVal: document.getElementById('credits-val'),
      shardsVal: document.getElementById('shards-val'),
      vehicleBadge: document.getElementById('vehicle-badge'),
      interactPrompt: document.getElementById('interact-prompt'),
      wantedStars: document.querySelectorAll('#wanted-bar .star'),
      radioLabel: document.querySelector('.radio-label'),
      missionTag: document.querySelector('.mission-tag'),
      missionTimer: document.getElementById('mission-timer'),
      missionDesc: document.getElementById('mission-desc'),
      missionProgress: document.getElementById('mission-progress-fill'),
      zoneName: document.getElementById('zone-name'),
      comboBox: document.getElementById('combo-box'),
      comboTitle: document.getElementById('combo-title'),
      comboPts: document.getElementById('combo-pts'),
      bannerFeed: document.getElementById('banner-feed'),
      minimapCtx: document.getElementById('minimap').getContext('2d')
    };

    this.ui.btnStart.addEventListener('click', () => this.startGame());
    this.ui.btnCloseHelp.addEventListener('click', () => this.toggleHelp(false));
  }

  startGame() {
    if (this.started) return;
    this.started = true;
    this.audio.init();
    this.ui.startScreen.classList.add('hidden');
    this.ui.hudPanels.forEach((el) => el.classList.remove('hidden'));
    this.ui.crosshair.classList.remove('hidden');
    this.pushBanner('欢迎来到新鹈鹕城 · 按 [M] 接取任务或自由狂飙！');
  }

  toggleHelp(force) {
    this.paused = typeof force === 'boolean' ? force : !this.paused;
    this.ui.helpModal.classList.toggle('hidden', !this.paused);
  }

  pushBanner(text) {
    const item = document.createElement('div');
    item.className = 'banner-item';
    item.textContent = text;
    this.ui.bannerFeed.appendChild(item);
    setTimeout(() => item.remove(), 2900);
  }

  _bindEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.composer.setSize(window.innerWidth, window.innerHeight);
    });

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      this.keys[code] = true;

      if (!this.started) {
        if (code === 'Enter' || code === 'Space') this.startGame();
        return;
      }

      if (code === 'KeyH' || code === 'Escape') {
        this.toggleHelp();
        return;
      }
      if (this.paused) return;

      if (code === 'KeyF') this._handleVehicleToggle();
      if (code === 'KeyE') this._firePulseCannon();
      if (code === 'KeyR') {
        const name = this.audio.nextStation();
        this.ui.radioLabel.textContent = name;
        this.pushBanner(`电台切换: ${name}`);
      }
      if (code === 'KeyC') {
        this.cameraMode = (this.cameraMode + 1) % CAMERA_MODES.length;
        this.pushBanner(`视角模式: ${CAMERA_MODES[this.cameraMode]}`);
      }
      if (code === 'KeyT') {
        this.weatherIdx = (this.weatherIdx + 1) % WEATHER_PRESETS.length;
        const w = WEATHER_PRESETS[this.weatherIdx];
        this.scene.background.setHex(w.bg);
        this.scene.fog.color.setHex(w.fog);
        this.scene.fog.density = w.fogDensity;
        this.dirLight.color.setHex(w.sunColor);
        this.rainPoints.visible = w.rain;
        this.pushBanner(`天气氛围: ${w.name}`);
      }
      if (code === 'KeyM') {
        this._startNextMission();
      }
      if (code === 'KeyX') {
        this._resetPosition();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    window.addEventListener('mousedown', (e) => {
      if (e.button === 0 && this.started && !this.paused) {
        this._firePulseCannon();
      }
    });
  }

  _mountVehicle(v) {
    this.player.inVehicle = v;
    v.isAI = false;
    v.mesh.userData.seatAnchor.add(this.pelican);
    this.pelican.position.set(0, 0, 0);
    this.pelican.rotation.set(0, 0, 0);
    this.ui.vehicleBadge.textContent = v.mesh.userData.type;
  }

  _dismountVehicle() {
    const v = this.player.inVehicle;
    if (!v) return;
    this.scene.add(this.pelican);
    const sideX = Math.cos(v.yaw) * 2.4;
    const sideZ = -Math.sin(v.yaw) * 2.4;
    this.player.x = v.mesh.position.x + sideX;
    this.player.y = Math.max(0, v.mesh.position.y);
    this.player.z = v.mesh.position.z + sideZ;
    this.player.yaw = v.yaw;
    this.player.vy = 0;
    this.player.inVehicle = null;
    this.pelican.position.set(this.player.x, this.player.y, this.player.z);
    this.pelican.rotation.set(0, this.player.yaw, 0);
    this.ui.vehicleBadge.textContent = 'PELICAN ON FOOT // GLIDE';
    this.pushBanner('已下车 · 按 [SPACE] 跳跃并在空中长按滑翔');
  }

  _handleVehicleToggle() {
    if (this.player.inVehicle) {
      this._dismountVehicle();
      return;
    }
    // 寻找附近可上车/抢夺的载具
    let nearest = null;
    let minDist = 6.5;
    for (const v of this.vehicles) {
      const dx = v.mesh.position.x - this.player.x;
      const dz = v.mesh.position.z - this.player.z;
      const dist = Math.hypot(dx, dz);
      if (dist < minDist) {
        minDist = dist;
        nearest = v;
      }
    }
    if (nearest) {
      const wasPolice = nearest.isPolice;
      const wasAI = nearest.isAI;
      this._mountVehicle(nearest);
      if (wasAI) {
        this.pushBanner(`街头抢车成功！驾驶 ${nearest.mesh.userData.type}`);
        this._addWantedHeat(wasPolice ? 45 : 22);
      } else {
        this.pushBanner(`已上车: ${nearest.mesh.userData.type}`);
      }
    }
  }

  _resetPosition() {
    if (this.player.inVehicle) {
      const v = this.player.inVehicle;
      v.mesh.position.set(0, 0.5, 0);
      v.speed = 0;
      v.vy = 0;
      v.yaw = 0;
    } else {
      this.player.x = 0;
      this.player.y = 0.5;
      this.player.z = 0;
      this.player.vy = 0;
    }
    this.pushBanner('已紧急复位至中央大道');
  }

  _addWantedHeat(amount) {
    this.wantedHeat = Math.min(100, this.wantedHeat + amount);
    const newLevel = Math.min(5, Math.ceil(this.wantedHeat / 20));
    if (newLevel > this.wantedLevel) {
      this.wantedLevel = newLevel;
      this.pushBanner(`★ 通缉等级提升至 ${this.wantedLevel} 星！警用无人机出动！`);
      this._spawnPoliceDrone();
    }
  }

  _clearWanted() {
    if (this.wantedLevel > 0 || this.hp < 100) {
      this.wantedLevel = 0;
      this.wantedHeat = 0;
      this.hp = 100;
      for (const d of this.drones) {
        this.scene.remove(d.mesh);
      }
      this.drones = [];
      this.audio.playPickup();
      this.pushBanner('SPRAY & CLEAR · 通缉已清除，护盾 100% 恢复！');
    }
  }

  _spawnPoliceDrone() {
    if (this.drones.length >= 6) return;
    const mesh = createPoliceDroneModel();
    const angle = Math.random() * Math.PI * 2;
    const px = this.player.inVehicle ? this.player.inVehicle.mesh.position.x : this.player.x;
    const pz = this.player.inVehicle ? this.player.inVehicle.mesh.position.z : this.player.z;
    mesh.position.set(px + Math.cos(angle) * 35, 4.5, pz + Math.sin(angle) * 35);
    this.scene.add(mesh);
    this.drones.push({ mesh, hp: 2, fireTimer: 1.5 });
  }

  _firePulseCannon() {
    if (this.fireCooldown > 0) return;
    this.fireCooldown = 0.24;
    this.audio.playPulseShot();

    const origin = new THREE.Vector3();
    let yaw = this.player.yaw;
    if (this.player.inVehicle) {
      origin.copy(this.player.inVehicle.mesh.position);
      origin.y += 1.4;
      yaw = this.player.inVehicle.yaw;
    } else {
      origin.set(this.player.x, this.player.y + 1.3, this.player.z);
    }

    const dir = new THREE.Vector3(Math.sin(yaw), 0.04, Math.cos(yaw)).normalize();
    origin.addScaledVector(dir, 2.2);

    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x00f3ff })
    );
    mesh.position.copy(origin);
    this.scene.add(mesh);

    this.projectiles.push({
      mesh,
      vx: dir.x * 95,
      vy: dir.y * 95,
      vz: dir.z * 95,
      life: 1.4
    });
  }

  _spawnBurst(x, y, z, colorHex, count = 14) {
    const geo = new THREE.BoxGeometry(0.26, 0.26, 0.26);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 18,
        vy: Math.random() * 12 + 2,
        vz: (Math.random() - 0.5) * 18,
        life: 0.45 + Math.random() * 0.35
      });
    }
  }

  _addCombo(label, pts) {
    this.comboLabel = label;
    this.comboScore += pts;
    this.comboTimer = 2.0;
    this.credits += pts;
    if (this.mission && this.mission.type === 'stunt') {
      this.mission.progress += pts;
    }
  }

  _startNextMission() {
    const types = ['delivery', 'stunt', 'takedown'];
    const type = types[this.missionCycle % types.length];
    this.missionCycle++;

    if (type === 'delivery') {
      const checkpoints = [
        { x: 70, z: 70 },
        { x: -70, z: 70 },
        { x: -70, z: -70 },
        { x: 70, z: -70 }
      ];
      this.mission = {
        type: 'delivery',
        title: 'CYBER DELIVERY',
        desc: '限时穿过 4 个黄色全息检查点',
        timer: 65,
        checkpoints,
        current: 0,
        goal: checkpoints.length,
        progress: 0,
        reward: 2500
      };
      this.missionMarker.visible = true;
      this.missionMarker.position.set(checkpoints[0].x, 24, checkpoints[0].z);
      this.pushBanner('新任务：极速赛博快递 · 跟随黄色光柱！');
    } else if (type === 'stunt') {
      this.mission = {
        type: 'stunt',
        title: 'STUNT FRENZY',
        desc: '限时通过漂移、跳台腾空或破坏赚取 1500 分',
        timer: 50,
        goal: 1500,
        progress: 0,
        reward: 2200
      };
      this.missionMarker.visible = false;
      this.pushBanner('新任务：全城特技狂欢 · 漂移/飞跃赚取 1500 分！');
    } else {
      this.mission = {
        type: 'takedown',
        title: 'DRONE TAKEDOWN',
        desc: '用脉冲炮 [E/左键] 击毁 3 架警用无人机',
        timer: 60,
        goal: 3,
        progress: 0,
        reward: 3000
      };
      this.missionMarker.visible = false;
      this._addWantedHeat(40);
      this._spawnPoliceDrone();
      this._spawnPoliceDrone();
      this.pushBanner('新任务：无人机清道夫 · 击毁 3 架警用无人机！');
    }
  }

  _updateMission(dt, px, pz) {
    if (!this.mission) {
      this.ui.missionTag.textContent = 'FREE ROAM';
      this.ui.missionTimer.textContent = '';
      this.ui.missionDesc.textContent = '自由探索新鹈鹕城 · 按 [M] 接取赛博任务';
      this.ui.missionProgress.style.width = '0%';
      return;
    }

    this.mission.timer -= dt;
    this.ui.missionTag.textContent = this.mission.title;
    this.ui.missionTimer.textContent = `${Math.max(0, this.mission.timer).toFixed(1)}s`;
    this.ui.missionDesc.textContent = `${this.mission.desc} (${Math.min(Math.floor(this.mission.progress), this.mission.goal)}/${this.mission.goal})`;
    this.ui.missionProgress.style.width = `${Math.min(100, (this.mission.progress / this.mission.goal) * 100)}%`;

    if (this.mission.type === 'delivery') {
      const cp = this.mission.checkpoints[this.mission.current];
      if (Math.hypot(px - cp.x, pz - cp.z) < 8.5) {
        this.audio.playPickup();
        this.mission.current++;
        this.mission.progress = this.mission.current;
        if (this.mission.current < this.mission.checkpoints.length) {
          const next = this.mission.checkpoints[this.mission.current];
          this.missionMarker.position.set(next.x, 24, next.z);
          this.pushBanner(`检查点通过！(${this.mission.current}/${this.mission.goal})`);
        }
      }
    }

    if (this.mission.progress >= this.mission.goal) {
      this.credits += this.mission.reward;
      this.audio.playPickup();
      this.pushBanner(`任务完成！获得奖励 ¥ ${this.mission.reward}`);
      this.mission = null;
      this.missionMarker.visible = false;
      return;
    }

    if (this.mission.timer <= 0) {
      this.pushBanner('任务超时失败 · 按 [M] 可重新接取');
      this.mission = null;
      this.missionMarker.visible = false;
    }
  }

  _updatePlayer(dt, elapsed) {
    const forward = (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
                    (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
    const turn = (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0) -
                 (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0);
    const boost = !!(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
    const space = !!this.keys['Space'];

    if (this.player.inVehicle) {
      const v = this.player.inVehicle;
      const spec = v.mesh.userData;
      const isNitro = boost && this.nitro > 2 && forward > 0;
      if (isNitro) {
        this.nitro = Math.max(0, this.nitro - dt * 28);
      } else {
        this.nitro = Math.min(100, this.nitro + dt * 14);
      }

      const maxSpd = spec.maxSpeed * (isNitro ? 1.48 : 1.0);
      if (forward > 0) {
        v.speed += spec.accel * (isNitro ? 1.8 : 1.0) * dt;
      } else if (forward < 0) {
        v.speed -= spec.accel * 1.1 * dt;
      } else {
        v.speed *= Math.pow(0.25, dt);
      }
      v.speed = THREE.MathUtils.clamp(v.speed, -18, maxSpd);

      // 转向与漂移
      const isDrifting = space && Math.abs(v.speed) > 16;
      const turnMult = isDrifting ? 1.55 : 1.0;
      if (Math.abs(v.speed) > 0.6) {
        const dirSign = v.speed >= 0 ? 1 : -1;
        v.yaw += turn * spec.turnSpeed * turnMult * dirSign * dt;
      }

      if (isDrifting && Math.abs(turn) > 0) {
        v.speed *= Math.pow(0.75, dt);
        this._addCombo('CYBER DRIFT', Math.round(dt * 120));
        if (Math.random() < 0.45) {
          this._spawnBurst(v.mesh.position.x, 0.3, v.mesh.position.z, 0xff00aa, 1);
        }
      }

      // 氮气尾焰粒子
      if (isNitro && Math.random() < 0.7) {
        const bx = v.mesh.position.x - Math.sin(v.yaw) * 1.6;
        const bz = v.mesh.position.z - Math.cos(v.yaw) * 1.6;
        this._spawnBurst(bx, 0.7, bz, 0x00f3ff, 1);
      }

      // 移动与建筑碰撞
      const nx = v.mesh.position.x + Math.sin(v.yaw) * v.speed * dt;
      const nz = v.mesh.position.z + Math.cos(v.yaw) * v.speed * dt;
      const col = resolveBuildingCollision(nx, nz, v.radius, this.world.buildings);
      v.mesh.position.x = col.x;
      v.mesh.position.z = col.z;
      if (col.hit && Math.abs(v.speed) > 10) {
        v.speed *= -0.35;
        this._spawnBurst(col.x, 1.0, col.z, 0xffe600, 6);
      }

      // 跳台检测与重力
      if (v.mesh.position.y <= 0.05) {
        for (const r of this.world.ramps) {
          if (Math.hypot(v.mesh.position.x - r.x, v.mesh.position.z - r.z) < r.radius && Math.abs(v.speed) > 18) {
            v.vy = r.boostY + Math.abs(v.speed) * 0.14;
            this.audio.playJump();
            this._addCombo('MEGA JUMP', 350);
          }
        }
      }

      v.vy -= 32 * dt;
      v.mesh.position.y += v.vy * dt;
      if (v.mesh.position.y <= 0) {
        v.mesh.position.y = 0;
        v.vy = 0;
      } else if (v.mesh.position.y > 2.2) {
        this._addCombo('AIR TIME', Math.round(dt * 180));
      }

      // 车身压弯姿态 & 车轮动画
      const targetRoll = -turn * Math.min(Math.abs(v.speed) / 35, 1) * (spec.frontWheel ? 0.36 : 0.1);
      v.roll = THREE.MathUtils.lerp(v.roll, targetRoll, dt * 8);
      v.mesh.rotation.set(v.vy > 1 ? -0.18 : 0, v.yaw, v.roll);

      if (spec.frontWheel) {
        spec.frontWheel.rotation.x += v.speed * dt * 1.4;
        spec.rearWheel.rotation.x += v.speed * dt * 1.4;
        spec.handlebar.rotation.y = turn * 0.42;
      }

      // 鹈鹕骑行时翅膀随速度微展
      const pd = this.pelican.userData;
      const wingAngle = v.mesh.position.y > 1.2 ? 0.45 : 0.12 + Math.sin(elapsed * 8) * 0.04;
      pd.leftWing.rotation.z = wingAngle;
      pd.rightWing.rotation.z = -wingAngle;

      this.player.x = v.mesh.position.x;
      this.player.y = v.mesh.position.y;
      this.player.z = v.mesh.position.z;
      this.player.yaw = v.yaw;

      // 动态 FOV 速度感
      const targetFov = 64 + Math.min(Math.abs(v.speed) / 45, 1.3) * (isNitro ? 18 : 10);
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, dt * 5);
      this.camera.updateProjectionMatrix();

      this.audio.updateEngine(Math.abs(v.speed) / 55, true, isNitro);
      this.ui.speedVal.textContent = Math.round(Math.abs(v.speed) * 3.4);
    } else {
      // 鹈鹕步行 + 跳跃 + 振翅滑翔模式
      const moveSpd = boost ? 20 : 12;
      this.player.yaw += turn * 2.8 * dt;
      const nx = this.player.x + Math.sin(this.player.yaw) * forward * moveSpd * dt;
      const nz = this.player.z + Math.cos(this.player.yaw) * forward * moveSpd * dt;
      const col = resolveBuildingCollision(nx, nz, 0.8, this.world.buildings);
      this.player.x = col.x;
      this.player.z = col.z;

      if (space && this.player.grounded) {
        this.player.vy = 13.5;
        this.player.grounded = false;
        this.audio.playJump();
      }

      // 空中长按空格滑翔
      const isGliding = !this.player.grounded && space && this.player.vy < 0;
      const gravity = isGliding ? 6.5 : 28;
      this.player.vy -= gravity * dt;
      this.player.y += this.player.vy * dt;
      if (this.player.y <= 0) {
        this.player.y = 0;
        this.player.vy = 0;
        this.player.grounded = true;
      }

      this.pelican.position.set(this.player.x, this.player.y, this.player.z);
      this.pelican.rotation.set(0, this.player.yaw, 0);

      // 步行/滑翔动画
      const pd = this.pelican.userData;
      if (!this.player.grounded) {
        const flap = isGliding ? 0.15 + Math.sin(elapsed * 14) * 0.12 : Math.sin(elapsed * 18) * 0.45;
        pd.leftWing.rotation.z = flap;
        pd.rightWing.rotation.z = -flap;
      } else {
        const walk = Math.abs(forward) > 0 ? Math.sin(elapsed * 14) * 0.5 : 0;
        pd.leftLeg.rotation.x = walk;
        pd.rightLeg.rotation.x = -walk;
        pd.leftWing.rotation.z = 0.85;
        pd.rightWing.rotation.z = -0.85;
      }

      this.audio.updateEngine(0, false, false);
      this.ui.speedVal.textContent = Math.round(Math.abs(forward) * moveSpd * 2.2);
    }

    // 检查附近是否有可上车/抢夺的载具
    if (!this.player.inVehicle) {
      let near = null;
      for (const v of this.vehicles) {
        if (Math.hypot(v.mesh.position.x - this.player.x, v.mesh.position.z - this.player.z) < 6.5) {
          near = v;
          break;
        }
      }
      if (near) {
        this.ui.interactPrompt.textContent = `按 [F] ${near.isAI ? '抢夺' : '驾驶'} ${near.mesh.userData.type}`;
        this.ui.interactPrompt.classList.remove('hidden');
      } else {
        this.ui.interactPrompt.classList.add('hidden');
      }
    } else {
      this.ui.interactPrompt.classList.add('hidden');
    }
  }

  _updateWorldEntities(dt, elapsed) {
    const px = this.player.x;
    const pz = this.player.z;

    // 1. AI 交通车辆巡航与碰撞
    for (const v of this.vehicles) {
      if (v === this.player.inVehicle) continue;

      if (v.isPolice && v.mesh.userData.sirenL) {
        const flash = Math.floor(elapsed * 8) % 2 === 0;
        v.mesh.userData.sirenL.material.emissiveIntensity = flash ? 3.5 : 0.4;
        v.mesh.userData.sirenR.material.emissiveIntensity = flash ? 0.4 : 3.5;
      }

      if (v.isAI) {
        const step = v.speed * dt;
        if (v.aiAxis === 'z') {
          v.mesh.position.z += v.aiDir * step;
          if (v.mesh.position.z > CITY_HALF - 10) v.mesh.position.z = -CITY_HALF + 10;
          if (v.mesh.position.z < -CITY_HALF + 10) v.mesh.position.z = CITY_HALF - 10;
        } else {
          v.mesh.position.x += v.aiDir * step;
          if (v.mesh.position.x > CITY_HALF - 10) v.mesh.position.x = -CITY_HALF + 10;
          if (v.mesh.position.x < -CITY_HALF + 10) v.mesh.position.x = CITY_HALF - 10;
        }

        // 与玩家载具碰撞检测
        if (this.player.inVehicle) {
          const dist = Math.hypot(v.mesh.position.x - px, v.mesh.position.z - pz);
          if (dist < v.radius + this.player.inVehicle.radius) {
            this.audio.playExplosion();
            this._spawnBurst(v.mesh.position.x, 1.2, v.mesh.position.z, 0xff00aa, 12);
            this.player.inVehicle.speed *= -0.3;
            this._addWantedHeat(v.isPolice ? 35 : 18);
            this._addCombo('TRAFFIC SMASH', 150);
          }
        }
      }
    }

    // 2. 涂装消星站检测
    for (const sz of this.world.sprayZones) {
      sz.ringMesh.rotation.y += dt * 1.4;
      if (Math.hypot(px - sz.x, pz - sz.z) < sz.radius) {
        this._clearWanted();
      }
    }

    // 3. 数据核心收集
    for (const sh of this.world.shards) {
      if (sh.collected) continue;
      sh.mesh.rotation.y += dt * 2.2;
      sh.mesh.position.y = sh.y + Math.sin(elapsed * 3 + sh.x) * 0.35;
      if (Math.hypot(px - sh.x, pz - sh.z) < 3.2) {
        sh.collected = true;
        sh.mesh.visible = false;
        this.shardsCollected++;
        this.credits += 500;
        this.audio.playPickup();
        this._spawnBurst(sh.x, 1.8, sh.z, 0x00f3ff, 12);
        this.pushBanner(`收集数据核心 (${this.shardsCollected}/24) +¥500`);
      }
    }

    // 4. 可破坏路障/能量桶
    for (const p of this.world.props) {
      if (!p.broken) {
        if (Math.hypot(px - p.mesh.position.x, pz - p.mesh.position.z) < 2.4) {
          p.broken = true;
          p.vx = (Math.random() - 0.5) * 16;
          p.vy = 11;
          p.vz = (Math.random() - 0.5) * 16;
          this.audio.playExplosion();
          this._spawnBurst(p.mesh.position.x, 1.0, p.mesh.position.z, 0xff2a55, 14);
          this._addCombo('DESTRUCTION', 120);
          this._addWantedHeat(8);
        }
      } else if (p.mesh.visible) {
        p.vy -= 26 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += dt * 6;
        p.mesh.rotation.z += dt * 5;
        if (p.mesh.position.y < -2) p.mesh.visible = false;
      }
    }

    // 5. 警用无人机追捕
    for (let i = this.drones.length - 1; i >= 0; i--) {
      const d = this.drones[i];
      d.mesh.userData.ring.rotation.z += dt * 6;
      const dx = px - d.mesh.position.x;
      const dz = pz - d.mesh.position.z;
      const dist = Math.hypot(dx, dz) || 1;
      const desiredDist = 14;
      const spd = 22 + this.wantedLevel * 3;
      if (dist > desiredDist) {
        d.mesh.position.x += (dx / dist) * spd * dt;
        d.mesh.position.z += (dz / dist) * spd * dt;
      }
      // 低空逼近：脉冲炮近似水平弹道，高度过高会让清道夫任务无法完成。
      d.mesh.position.y = 3.2 + Math.sin(elapsed * 3 + i) * 0.8;
      d.mesh.lookAt(px, this.player.y + 1.2, pz);

      // 近距离轻微干扰护盾
      d.fireTimer -= dt;
      if (d.fireTimer <= 0 && dist < 26) {
        d.fireTimer = 2.6;
        this.hp = Math.max(10, this.hp - 4);
        this._spawnBurst(px, this.player.y + 1.2, pz, 0xff1144, 5);
      }
    }

    // 6. 脉冲炮弹丸更新与命中检测
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.mesh.position.x += pr.vx * dt;
      pr.mesh.position.y += pr.vy * dt;
      pr.mesh.position.z += pr.vz * dt;

      let hit = false;
      // 命中无人机
      for (let j = this.drones.length - 1; j >= 0; j--) {
        const d = this.drones[j];
        if (pr.mesh.position.distanceTo(d.mesh.position) < 2.8) {
          hit = true;
          d.hp--;
          this._spawnBurst(d.mesh.position.x, d.mesh.position.y, d.mesh.position.z, 0x00f3ff, 10);
          if (d.hp <= 0) {
            this.scene.remove(d.mesh);
            this.drones.splice(j, 1);
            this.audio.playExplosion();
            this._spawnBurst(d.mesh.position.x, d.mesh.position.y, d.mesh.position.z, 0xff00aa, 22);
            this._addCombo('DRONE DESTROYED', 400);
            if (this.mission && this.mission.type === 'takedown') {
              this.mission.progress++;
            }
          }
          break;
        }
      }

      // 命中可破坏桶
      if (!hit) {
        for (const p of this.world.props) {
          if (!p.broken && pr.mesh.position.distanceTo(p.mesh.position) < 2.2) {
            hit = true;
            p.broken = true;
            p.vy = 14;
            this.audio.playExplosion();
            this._spawnBurst(p.mesh.position.x, 1.0, p.mesh.position.z, 0xff2a55, 16);
            this._addCombo('PULSE BLAST', 150);
            break;
          }
        }
      }

      if (hit || pr.life <= 0) {
        this.scene.remove(pr.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // 7. 高空飞车流
    for (const fc of this.world.flyingCars) {
      if (fc.axis === 'z') {
        fc.mesh.position.z += fc.dir * fc.speed * dt;
        if (fc.mesh.position.z > 220) fc.mesh.position.z = -220;
        if (fc.mesh.position.z < -220) fc.mesh.position.z = 220;
      } else {
        fc.mesh.position.x += fc.dir * fc.speed * dt;
        if (fc.mesh.position.x > 220) fc.mesh.position.x = -220;
        if (fc.mesh.position.x < -220) fc.mesh.position.x = 220;
      }
    }

    // 8. 粒子更新
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vy -= 20 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.scale.setScalar(Math.max(0.01, pt.life * 1.5));
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
      }
    }

    // 9. 雨幕跟随玩家
    if (this.rainPoints.visible) {
      this.rainPoints.position.set(px, 0, pz);
      const posAttr = this.rainPoints.geometry.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        let y = posAttr.getY(i) - 42 * dt;
        if (y < 0) y = 55;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
    }
  }

  _updateCamera(dt, elapsed) {
    if (!this.started) {
      // 开始界面电影环绕运镜
      const angle = elapsed * 0.28;
      this.camera.position.set(Math.sin(angle) * 14, 6.5, -10 + Math.cos(angle) * 14);
      this.camera.lookAt(0, 1.5, -10);
      return;
    }

    const px = this.player.x;
    const py = this.player.y;
    const pz = this.player.z;
    const yaw = this.player.yaw;

    let targetPos = new THREE.Vector3();
    let lookAtPos = new THREE.Vector3(px, py + 1.5, pz);

    if (this.cameraMode === 0) {
      // 第三人称追踪
      const dist = this.player.inVehicle ? 9.5 : 6.8;
      const height = this.player.inVehicle ? 4.4 : 3.4;
      targetPos.set(px - Math.sin(yaw) * dist, py + height, pz - Math.cos(yaw) * dist);
      lookAtPos.set(px + Math.sin(yaw) * 6, py + 1.5, pz + Math.cos(yaw) * 6);
    } else if (this.cameraMode === 1) {
      // 电影低角度
      targetPos.set(px - Math.sin(yaw) * 6.2, py + 1.9, pz - Math.cos(yaw) * 6.2);
      lookAtPos.set(px + Math.sin(yaw) * 12, py + 1.6, pz + Math.cos(yaw) * 12);
    } else {
      // GTA 经典俯视
      targetPos.set(px, py + 34, pz - 14);
      lookAtPos.set(px, py, pz);
    }

    this.camera.position.lerp(targetPos, Math.min(1, dt * 7));
    this.camera.lookAt(lookAtPos);
    this.playerLight.position.set(px, py + 4.5, pz);
  }

  _updateHUD(dt) {
    this.ui.creditsVal.textContent = `¥ ${this.credits.toLocaleString()}`;
    this.ui.shardsVal.textContent = `${this.shardsCollected} / 24`;
    this.ui.nitroFill.style.width = `${this.nitro}%`;
    this.ui.hpFill.style.width = `${this.hp}%`;

    this.ui.wantedStars.forEach((star, idx) => {
      star.classList.toggle('active', idx < this.wantedLevel);
    });

    // 区域名称
    const distCenter = Math.hypot(this.player.x, this.player.z);
    if (distCenter < 65) this.ui.zoneName.textContent = 'NEO-PELICA DOWNTOWN';
    else if (this.player.x > 65) this.ui.zoneName.textContent = 'CYBER DOCKS // SECTOR E';
    else if (this.player.x < -65) this.ui.zoneName.textContent = 'INDUSTRIAL REACTOR // SECTOR W';
    else this.ui.zoneName.textContent = 'NEON HIGHWAY RING';

    // 连击条
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      this.ui.comboBox.classList.remove('hidden');
      this.ui.comboTitle.textContent = this.comboLabel;
      this.ui.comboPts.textContent = `+${this.comboScore}`;
    } else {
      this.comboScore = 0;
      this.ui.comboBox.classList.add('hidden');
    }

    this._drawMinimap();
  }

  _drawMinimap() {
    const ctx = this.ui.minimapCtx;
    const size = 180;
    const half = size / 2;
    const scale = 0.42;

    ctx.fillStyle = '#060a16';
    ctx.fillRect(0, 0, size, size);

    const px = this.player.x;
    const pz = this.player.z;

    // 绘制道路网格
    ctx.strokeStyle = 'rgba(0, 243, 255, 0.25)';
    ctx.lineWidth = 6;
    for (const c of this.world.roadCoords) {
      const rx = half + (c - px) * scale;
      const rz = half + (c - pz) * scale;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, rz);
      ctx.lineTo(size, rz);
      ctx.stroke();
    }

    // 绘制消星站（绿色）
    ctx.fillStyle = '#00ff88';
    for (const sz of this.world.sprayZones) {
      const x = half + (sz.x - px) * scale;
      const y = half + (sz.z - pz) * scale;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // 绘制任务点（黄色）
    if (this.mission && this.mission.type === 'delivery' && this.mission.current < this.mission.checkpoints.length) {
      const cp = this.mission.checkpoints[this.mission.current];
      const x = half + (cp.x - px) * scale;
      const y = half + (cp.z - pz) * scale;
      ctx.fillStyle = '#ffe600';
      ctx.beginPath();
      ctx.arc(x, y, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 绘制警用无人机（红色）
    ctx.fillStyle = '#ff2a55';
    for (const d of this.drones) {
      const x = half + (d.mesh.position.x - px) * scale;
      const y = half + (d.mesh.position.z - pz) * scale;
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 绘制玩家朝向箭头（青色中心）
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(-this.player.yaw + Math.PI);
    ctx.fillStyle = '#00f3ff';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    if (this.fireCooldown > 0) this.fireCooldown -= dt;

    if (this.started && !this.paused) {
      this._updatePlayer(dt, elapsed);
      this._updateWorldEntities(dt, elapsed);
      this._updateMission(dt, this.player.x, this.player.z);
      this._updateHUD(dt);
    }

    this._updateCamera(dt, elapsed);
    this.composer.render();
  }
}
