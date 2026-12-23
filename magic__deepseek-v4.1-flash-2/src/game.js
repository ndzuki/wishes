// 游戏主控：状态机、主循环、镜头、HUD 与结算。
import * as THREE from 'three';
import { CONFIG, DIFFICULTY } from './config.js';
import { Input } from './input.js';
import { Track, buildRoadMesh, makeAsphaltTexture } from './track.js';
import { buildWorld } from './world.js';
import { Racer } from './racer.js';
import { RacerAI } from './ai.js';
import { resolveAttacks, resolveBikeCollisions, collectCrashes, placeRacers } from './combat.js';
import { AudioEngine } from './audio.js';
import { ParticleSystem, SwingArcs } from './fx.js';
import { clamp, damp, formatTime, formatTimeShort, lerp, kmh, rand, wrapAngle } from './util.js';

const ROSTER = [
  {
    name: '鱼叉·老黑',
    paint: 0x23242b,
    trim: 0xd23c3c,
    number: 13,
    jacket: 0x1b1c22,
    pouch: 0xcf8a80,
    helmet: 0xff4d4d,
    laneOffset: -3.2,
  },
  {
    name: '咸鱼王',
    paint: 0x2f8f4e,
    trim: 0xf2e14c,
    number: 22,
    jacket: 0x27301f,
    pouch: 0xe2a98e,
    helmet: 0x9be86f,
    laneOffset: 2.8,
  },
  {
    name: '红鳍·罗莎',
    paint: 0xb32c5e,
    trim: 0xffd0e0,
    number: 5,
    jacket: 0x3a2030,
    pouch: 0xf2b0a8,
    helmet: 0xff8fb3,
    laneOffset: -1.0,
  },
  {
    name: '海鸥克星',
    paint: 0x6b4bd6,
    trim: 0x8be0ff,
    number: 31,
    jacket: 0x262a3a,
    pouch: 0xdba6b8,
    helmet: 0xb38cff,
    laneOffset: 4.0,
  },
  {
    name: '铁喙·杜克',
    paint: 0xc9862a,
    trim: 0x2b2b2b,
    number: 88,
    jacket: 0x2d2418,
    pouch: 0xdd9a86,
    helmet: 0xffe066,
    laneOffset: -4.4,
  },
];

const PLAYER = {
  name: '你',
  paint: 0x2e6fd8,
  trim: 0xf0c033,
  number: 7,
  jacket: 0x22252f,
  pouch: 0xf0a8a0,
  helmet: 0x66e0ff,
  laneOffset: 0,
};

const FIXED_STEP = 1 / 60;

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.state = 'menu'; // menu | countdown | race | paused | finish (自由巡游+等待结算) | results
    this.clock = new THREE.Clock();
    this.input = new Input(window);
    this.audio = new AudioEngine();
    this.difficultyKey = 'street';
    this.time = 0; // 全局视觉时间
    this.raceTime = 0; // 比赛计时（从 0 开始）
    this.accumulator = 0;
    this.frameCount = 0;
    this.fps = 60;
    this._fpsAcc = 0;
    this._fpsFrames = 0;

    this.popupBag = { count: 0, lastTime: 0 };
    this.combo = { count: 0, timer: 0 };
    this.finishDelay = 0;
    this.resultsShown = false;
    this.cash = 0;
    this.hurtFlashTimer = 0;
    this.centerMsgTimer = 0;
    this.countdownShown = null;
    this.bestLapAll = Infinity;
    this._camYaw = 0;
    this._camPos = new THREE.Vector3();
    this._shake = 0;
    this._lastRankingUpdate = 0;
    this._domCache = {};

    this._initRenderer();
    this._initScene();
    this._initRacers();
    this._initInputUI();
    this._initDOM();

    this._resize = () => this._onResize();
    window.addEventListener('resize', this._resize);
    this._onResize();

    this._loop = this._loop.bind(this);
    this._last = performance.now();
    requestAnimationFrame(this._loop);
  }

  // ------------------------------------------------------------------ 初始化

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(CONFIG.camera.fovBase, 16 / 9, 0.3, 3600);
    this.camera = this.camera;
  }

  _initScene() {
    this.track = new Track();
    this.track.laps = CONFIG.laps;

    const { road, shoulder, asphaltMat } = buildRoadMesh(this.track, makeAsphaltTexture());
    this.scene.add(road, shoulder);
    this.scene.add(this.roadLightTarget = new THREE.Object3D());

    this.world = buildWorld(this.scene, this.track);

    this.fx = new ParticleSystem(this.scene);
    this.arcs = new SwingArcs(this.scene);

    // 加速带：直道上的发光箭头，压过即回氮气
    this._buildBoostPads();
  }

  _buildBoostPads() {
    this.boostPads = [];
    const samples = this.track.samples;
    const list = [];
    for (let i = 200; i < samples.length - 60; i += 1) {
      if (Math.abs(samples[i].curvature) < 0.0016 && Math.abs(samples[(i + 16) % samples.length].curvature) < 0.0016) {
        if (list.length === 0 || i - list[list.length - 1] > 60) list.push(i);
      }
    }
    const geo = new THREE.PlaneGeometry(4.6, 2.4);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xff8a2a,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (const idx of list.slice(0, 6)) {
      const sm = samples[idx];
      const mesh = new THREE.Mesh(geo, mat);
      const frame = this.track.frameAt(sm.s);
      mesh.position.copy(frame.pos);
      mesh.position.y += 0.06;
      mesh.rotation.order = 'YXZ';
      mesh.rotation.y = Math.atan2(frame.tangent.x, frame.tangent.z);
      mesh.rotation.x = -Math.PI / 2;
      this.scene.add(mesh);
      // 箭头纹理由 canvas 生成（V 形）
      if (!this.padTexture) this.padTexture = makePadTexture();
      mat.map = this.padTexture;
      this.boostPads.push({ s: sm.s, mesh, cooldown: 0 });
    }
  }

  _initRacers() {
    this.racers = [];
    this.ais = [];

    const playerRacer = new Racer({ ...PLAYER, isPlayer: true });
    this.player = playerRacer;
    this.scene.add(playerRacer.mesh);
    this.racers.push(playerRacer);

    for (const r of ROSTER) {
      const racer = new Racer({ ...r, isPlayer: false });
      this.scene.add(racer.mesh);
      this.racers.push(racer);
    }
    this._applyDifficulty(this.difficultyKey);
    this._setupGrid();
  }

  _applyDifficulty(key) {
    this.difficultyKey = key;
    const d = DIFFICULTY[key] || DIFFICULTY.street;
    this.difficulty = d;
    this.ais = [];
    for (const r of this.racers) {
      if (r.isPlayer) continue;
      const seed = 0.94 + ((r.mesh.id * 37) % 17) / 100; // 0.94..1.10 的固定差异
      const variant = ROSTER.find((x) => x.name === r.name) || ROSTER[0];
      const idx = ROSTER.indexOf(variant);
      const speedFactor = d.aiSpeed * (0.955 + (idx % 4) * 0.022);
      const ai = new RacerAI(r, {
        aggro: d.aiAggro * (0.75 + (idx % 3) * 0.16),
        skill: d.aiSkill * (0.95 + (idx % 2) * 0.05),
        speed: speedFactor + (seed - 1) * 0.1,
      });
      this.ais.push(ai);
      r.ai = ai;
    }
  }

  /** 发车网格：两列交错，玩家在最后一位（第 6 位） */
  _setupGrid() {
    const n = this.racers.length;
    const grid = [
      [ROSTER[4], 5.0], // 杆位：铁喙·杜克
      [ROSTER[2], -5.0],
      [ROSTER[0], 5.0],
      [ROSTER[3], -5.0],
      [ROSTER[1], 5.0],
      [null, -5.0], // 玩家
    ];
    // 让 racers 中每个对象按名字放到对应发车位
    for (const r of this.racers) {
      const idx = grid.findIndex(([roster]) =>
        r.isPlayer ? roster === null : roster && roster.name === r.name,
      );
      const slot = idx >= 0 ? idx : 0;
      const row = Math.floor(slot / 2);
      const back = 9 + row * 6.2 + (r.isPlayer ? 2.2 : 0);
      const lateral = grid[slot][1] * 0.62;
      const s = ((this.track.length - back) % this.track.length + this.track.length) % this.track.length;
      r.resetAt(this.track, s, lateral);
      r.gridSlot = slot;
      r.laneOffset = lateral;
      r.ai?.reset();
      r.lapStart = 0;
    }
    // 初始化名次
    placeRacers(this.racers, this.track);

    // 镜头对准玩家
    this._camYaw = this.player.yaw;
    const fwd = new THREE.Vector3(Math.sin(this.player.yaw), 0, Math.cos(this.player.yaw));
    this._camPos.copy(this.player.position).addScaledVector(fwd, -CONFIG.camera.distance);
    this._camPos.y += CONFIG.camera.height;
    this.camera.position.copy(this._camPos);
    this.camera.lookAt(this.player.position.x, this.player.position.y + 1.4, this.player.position.z);
  }

  _initInputUI() {
    // 触屏检测
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
      document.body.classList.add('touch');
    }
    this.input.bindTouch(document.getElementById('touch-controls'));
  }

  _initDOM() {
    const $ = (id) => document.getElementById(id);
    this.dom = {
      hud: $('hud'),
      menu: $('menu'),
      results: $('results'),
      pause: $('pause'),
      loading: $('loading'),
      rankNum: $('rank-num'),
      rankTotal: $('rank-total'),
      lapCurrent: $('lap-current'),
      lapTotal: $('lap-total'),
      raceTime: $('race-time'),
      bestLap: $('best-lap'),
      speed: $('speed'),
      speedFill: $('speed-fill'),
      speedo: document.querySelector('.speedo'),
      healthNum: $('health-num'),
      healthFill: $('health-fill'),
      staminaFill: $('stamina-fill'),
      nitroFill: $('nitro-fill'),
      healthBlock: document.querySelector('.vital.health'),
      countdown: $('countdown'),
      centerMsg: $('center-msg'),
      popups: $('popups'),
      combo: $('combo'),
      standings: $('standings'),
      finishBanner: $('finish-banner'),
      hurtFlash: $('hurt-flash'),
      muteBtn: $('mute-btn'),
      pauseBtn: $('pause-btn'),
      resultsKicker: $('results-kicker'),
      resultsTitle: $('results-title'),
      resultsSub: $('results-sub'),
      podium: $('podium'),
      resultsTable: $('results-table'),
      resultsStats: $('results-stats'),
      difficulty: $('difficulty'),
    };

    this.dom.rankTotal.textContent = String(this.racers.length);
    this.dom.lapTotal.textContent = String(CONFIG.laps);

    // 难度选择
    this.dom.difficulty.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-diff]');
      if (!btn) return;
      this._applyDifficulty(btn.dataset.diff);
      for (const b of this.dom.difficulty.querySelectorAll('[data-diff]')) {
        b.classList.toggle('active', b === btn);
      }
    });

    $('start-btn').addEventListener('click', () => this.startRace());
    $('again-btn').addEventListener('click', () => this.startRace());
    $('menu-btn').addEventListener('click', () => this.toMenu());
    $('resume-btn').addEventListener('click', () => this.setPaused(false));
    $('pause-restart-btn').addEventListener('click', () => {
      this.setPaused(false);
      this.startRace();
    });
    $('pause-menu-btn').addEventListener('click', () => {
      this.setPaused(false);
      this.toMenu();
    });
    this.dom.pauseBtn.addEventListener('click', () => this.togglePause());
    this.dom.muteBtn.addEventListener('click', () => this.toggleMute());

    // 触屏设备打开即「点任意处」解锁音频
    const unlock = () => {
      this.audio.init();
      window.removeEventListener('pointerdown', unlock);
    };
    window.addEventListener('pointerdown', unlock);

    // 加载遮罩淡出
    requestAnimationFrame(() => {
      this.dom.loading.classList.add('done');
      setTimeout(() => this.dom.loading.remove(), 500);
    });
  }

  // ------------------------------------------------------------------ 对外操作

  startRace() {
    this.audio.init();
    this._applyDifficulty(this.difficultyKey);
    this._setupGrid();
    this.raceTime = 0;
    this.finishDelay = 0;
    this.resultsShown = false;
    this.cash = 0;
    this.combo.count = 0;
    this.centerMsgTimer = 0;
    this.countdownShown = null;
    this._resumeState = 'countdown';
    this.state = 'countdown';
    this.countdownLeft = CONFIG.race.countdown;
    this.countdownGoTimer = 0;
    this.accumulator = 0;
    this.dom.menu.classList.add('hidden');
    this.dom.results.classList.add('hidden');
    this.dom.pause.classList.add('hidden');
    this.dom.hud.classList.remove('hidden');
    this.dom.finishBanner.classList.add('hidden');
    this.dom.countdown.textContent = '3';
    this.dom.countdown.classList.remove('pop');
    this.dom.standings.innerHTML = '';
    this._lastRankingUpdate = -1;
    this.audio.startMusic();
    this.audio.beep(false);
  }

  toMenu() {
    this.audio.stopMusic();
    this.audio.silenceEngine();
    this.state = 'menu';
    this.dom.results.classList.add('hidden');
    this.dom.pause.classList.add('hidden');
    this.dom.hud.classList.add('hidden');
    this.dom.menu.classList.remove('hidden');
    this._setupGrid();
  }

  setPaused(p) {
    if (p && (this.state === 'race' || this.state === 'countdown' || this.state === 'finish')) {
      this.state = 'paused';
      this.dom.pause.classList.remove('hidden');
      this.audio.silenceEngine();
    } else if (!p && this.state === 'paused') {
      this.state = this._resumeState || 'race';
      this.dom.pause.classList.add('hidden');
      this.audio.resume();
    }
  }

  togglePause() {
    if (this.state === 'paused') {
      this.setPaused(false);
    } else if (this.state === 'race' || this.state === 'countdown' || this.state === 'finish') {
      this._resumeState = this.state;
      this.setPaused(true);
    }
  }

  toggleMute() {
    this.audio.init();
    this.audio.setMuted(!this.audio.muted);
    this.dom.muteBtn.classList.toggle('off', this.audio.muted);
  }

  // ------------------------------------------------------------------ 主循环

  _loop(now) {
    requestAnimationFrame(this._loop);
    let dt = (now - this._last) / 1000;
    this._last = now;
    if (dt > 0.1) dt = 0.1; // 切后台回来不要让物理爆炸
    if (dt <= 0) return;
    this.time += dt;

    // FPS 统计
    this._fpsAcc += dt;
    this._fpsFrames++;
    if (this._fpsAcc > 0.5) {
      this.fps = this._fpsFrames / this._fpsAcc;
      this._fpsFrames = 0;
      this._fpsAcc = 0;
    }

    this._handleGlobalInput();

    if (this.state === 'paused' || this.state === 'menu') {
      if (this.state === 'menu') this._updateMenu(dt);
      this.world.update(dt, this.camera, this.player.position);
      this.arcs.update(dt);
      this.fx.update(dt, this.camera);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // 固定步长推进比赛逻辑
    this.accumulator += dt;
    let steps = 0;
    while (this.accumulator >= FIXED_STEP && steps < 5) {
      this._step(FIXED_STEP);
      this.accumulator -= FIXED_STEP;
      steps++;
    }
    if (steps === 5) this.accumulator = 0; // 卡顿时丢弃积压

    this.arcs.update(dt);
    this.fx.update(dt, this.camera);
    this.world.clouds.update(dt);
    this._updateCamera(dt);
    this.world.update(dt, this.camera, this.player.position);
    this._updateHUD(dt);
    this._updateAudio(dt);
    this.renderer.render(this.scene, this.camera);
    this.frameCount++;
  }

  _handleGlobalInput() {
    if (this.input.pressed('pause')) {
      this.togglePause();
    }
    if (this.input.pressed('mute')) {
      this.toggleMute();
    }
    if (this.state === 'menu') {
      if (this.input.pressed('confirm')) this.startRace();
      if (this.input.pressed('diff1')) this._pickDiff('rookie');
      if (this.input.pressed('diff2')) this._pickDiff('street');
      if (this.input.pressed('diff3')) this._pickDiff('outlaw');
    } else if (this.state === 'results') {
      if (this.input.pressed('confirm') || this.input.pressed('restart')) this.startRace();
    } else if (this.state === 'race' || this.state === 'countdown' || this.state === 'finish') {
      if (this.input.pressed('restart')) {
        this.startRace();
      }
    }
    this.input.endFrame();
  }

  _pickDiff(key) {
    this._applyDifficulty(key);
    for (const b of this.dom.difficulty.querySelectorAll('[data-diff]')) {
      b.classList.toggle('active', b.dataset.diff === key);
    }
  }

  _updateMenu(dt) {
    // 菜单背景：围绕玩家慢速环绕
    const p = this.player;
    const a = this.time * 0.22 + 0.6;
    const radius = 9.2;
    const targetX = p.position.x + Math.sin(a) * radius;
    const targetZ = p.position.z + Math.cos(a) * radius;
    this.camera.position.x = damp(this.camera.position.x, targetX, 1.6, dt);
    this.camera.position.z = damp(this.camera.position.z, targetZ, 1.6, dt);
    this.camera.position.y = damp(this.camera.position.y, p.position.y + 3.0, 1.6, dt);
    this.camera.lookAt(p.position.x, p.position.y + 1.5, p.position.z);
    this.camera.fov = damp(this.camera.fov, 50, 2, dt);
    this.camera.updateProjectionMatrix();
    // 让所有车手在地面静止但车轮空转？不转，保持安静
    for (const r of this.racers) r.syncMesh(this.track);
  }

  // ------------------------------------------------------------------ 每步逻辑

  _step(dt) {
    const state = this.state;

    if (state === 'countdown') {
      this.countdownLeft -= dt;
      const remaining = this.countdownLeft;
      const goAt = CONFIG.race.letGoAt;
      // 显示 3 / 2 / 1 / GO!
      if (remaining > goAt) {
        const num = Math.min(3, Math.max(1, Math.ceil(remaining - goAt - 0.0001)));
        const label = String(num);
        if (this.countdownShown !== label) {
          this.countdownShown = label;
          this._showCountdown(label);
          this.audio.beep(false);
        }
      } else {
        // 放行
        this.state = 'race';
        this.raceTime = 0;
        for (const r of this.racers) r.lapStart = 0;
        this._showCountdown('GO!');
        this.audio.beep(true);
        this.countdownGoTimer = 0.9;
      }
    } else if (state === 'race' || state === 'finish') {
      this.raceTime += dt;
      if (this.countdownGoTimer > 0) {
        this.countdownGoTimer -= dt;
        if (this.countdownGoTimer <= 0) {
          this.dom.countdown.textContent = '';
          this.dom.countdown.classList.remove('pop');
        }
      }
    }

    const racing = this.state === 'race' || this.state === 'countdown' || this.state === 'finish';
    if (!racing) return;

    // ---------- 玩家输入 ----------
    const inp = this.input.update();
    const player = this.player;
    const canDrive = this.state !== 'countdown';
    if (this.state === 'countdown') {
      // 倒计时最后一拍允许踩油门起步（抢跑只给声浪，不移动）
      player.input.steer = inp.steer;
      player.input.throttle = false;
      player.input.brake = true;
      player.input.boost = false;
    } else {
      player.input.steer = inp.steer;
      player.input.throttle = inp.throttle;
      player.input.brake = inp.brake;
      player.input.boost = inp.boost && this.state === 'race';
    }

    if (canDrive && this.state === 'race' && !player.crashed) {
      if (this.input.pressed('punch')) this._playerAttack('punch');
      if (this.input.pressed('kick')) this._playerAttack('kick');
    }

    // ---------- AI 输入 ----------
    for (let i = 0; i < this.ais.length; i++) {
      const r = this.ais[i].racer;
      const ai = this.ais[i];
      if (this.state === 'countdown') {
        r.input.steer = 0;
        r.input.throttle = false;
        r.input.brake = true;
        r.input.boost = false;
        continue;
      }
      // 橡皮筋：让比赛保持胶着但不作弊过头
      const gap = player.progress - r.progress;
      let rubber = 1;
      if (!player.finished) {
        if (gap > 35 && r.place > 1) rubber = 1 + clamp(gap / 900, 0, 0.07);
        else if (gap < -70 && r.place <= 2) rubber = 1 - clamp(-gap / 1200, 0, 0.06);
      }
      ai.update(dt, this.track, this.racers, player, this.raceTime, { speedScale: 1, rubber });
      if (r.wantAttack && this.state === 'race') {
        const type = r.wantAttack;
        if (r.startAttack(type)) {
          r.wantAttack = null;
          this.arcs.spawn(r, type);
        }
      }
    }

    // ---------- 物理推进 ----------
    const events = [];
    if (this.state === 'finish') {
      // 玩家冲线后自动松油、刹车；其余人继续正常跑，能在结算前跑完拿到成绩
      player.input.throttle = false;
      player.input.brake = true;
      player.input.steer = 0;
      player.input.boost = false;
    }
    // 玩家追赶补偿：与目标（第 3 名或领先者）差距越大，加速度最多 +14%，避免半场即失去悬念
    player.catchUp = 1;
    if (racing && !player.finished) {
      const sortedByProgress = [...this.racers].sort((a, b) => b.progress - a.progress);
      const target = sortedByProgress[Math.min(2, sortedByProgress.length - 1)];
      const gap = Math.max(0, target.progress - player.progress);
      player.catchUp = 1 + clamp(gap / 600, 0, 0.14);
    }
    for (const r of this.racers) {
      if (this.state === 'countdown') {
        // 倒计时：原地待命，但保留操控姿态与站立
        r.crashed = false;
        r.syncMesh(this.track);
      } else {
        r.update(dt, this.track, this.raceTime, events);
      }
    }

    // 完赛阶段倒计时结算
    if (this.state === 'finish') {
      this.finishDelay -= dt;
      if (this.finishDelay <= 0 && !this.resultsShown) {
        this.resultsShown = true;
        this._showResults();
      }
    }

    // ---------- 战斗与碰撞 ----------
    if (this.state === 'race' || this.state === 'finish') {
      resolveAttacks(this.racers, events, this.raceTime);
      resolveBikeCollisions(this.racers, events, this.raceTime);
      collectCrashes(this.racers, events, this.raceTime);
    }

    // ---------- 加速带 ----------
    for (const pad of this.boostPads) {
      pad.cooldown = Math.max(0, pad.cooldown - dt);
      const ds = Math.abs(((player.trackS - pad.s + this.track.length * 1.5) % this.track.length) - this.track.length / 2);
      if (ds < 2.2 && Math.abs(player.lateral) < 3.2 && pad.cooldown <= 0 && !player.crashed && this.state === 'race') {
        pad.cooldown = 2;
        player.nitro = clamp(player.nitro + 0.45, 0, 1);
        player.speed = Math.min(player.speed + 7, CONFIG.physics.boostSpeed);
        this.audio.boostPad();
        this._popup('氮气 +45%', 'hot');
        this.fx.sparks(player.position.clone().setY(player.position.y + 0.7), 14, 0xff9a3c);
      }
    }

    // ---------- 事件消化 ----------
    this._consumeEvents(events);

    // ---------- 名次 ----------
    placeRacers(this.racers, this.track);

    // 连击衰减
    if (this.combo.timer > 0) {
      this.combo.timer -= dt;
      if (this.combo.timer <= 0) {
        this.combo.count = 0;
        this.comboDomDirty = true;
      }
    }
    if (this.centerMsgTimer > 0) {
      this.centerMsgTimer -= dt;
      if (this.centerMsgTimer <= 0) this.dom.centerMsg.classList.remove('show');
    }
  }

  _playerAttack(type) {
    const r = this.player;
    if (r.startAttack(type)) {
      this.arcs.spawn(r, type);
      this.audio.whoosh();
    } else if (type === 'kick' && r.stamina < CONFIG.physics.staminaDrain.kick) {
      this._popup('力气不够', 'bad');
    }
  }

  _consumeEvents(events) {
    const player = this.player;
    for (const ev of events) {
      switch (ev.type) {
        case 'hit': {
          const { attacker, target, damage, attack, knockedDown } = ev;
          if (attacker === player) {
            this.audio.punch(attack === 'kick');
            this.fx.impact(ev.position.clone().setY(ev.position.y + 1.2));
            this._popup(`-${Math.round(damage)}`, attack === 'kick' ? 'hot' : '');
            this._shake = Math.min(1.3, this._shake + (attack === 'kick' ? 0.5 : 0.3));
            if (knockedDown) {
              // 击倒给钱在 takedown 事件里算
            }
          } else if (target === player) {
            this.audio.punch(attack === 'kick');
            this.fx.impact(ev.position.clone().setY(ev.position.y + 1.2), 0xff6a4a);
            this._shake = Math.min(1.6, this._shake + (attack === 'kick' ? 0.75 : 0.45));
            this._hurtFlash();
          } else {
            // 远处互殴：小音量
            this.audio.punch(attack === 'kick');
          }
          break;
        }
        case 'bump': {
          this.audio.bump(ev.intensity);
          this.fx.sparks(ev.position, Math.round(4 + ev.intensity * 10));
          if (ev.a === player || ev.b === player) {
            this._shake = Math.min(1.2, this._shake + ev.intensity * 0.45);
          }
          break;
        }
        case 'wall': {
          if (ev.racer === player) {
            this.audio.wall();
            this.fx.sparks(ev.racer.position.clone().setY(ev.racer.position.y + 0.6), 10);
          }
          break;
        }
        case 'crash': {
          const cpos = ev.position || ev.racer.position;
          this.audio.crash();
          this.fx.sparks(cpos.clone().setY(cpos.y + 0.7), 26, 0xffb04d);
          this.fx.dust(cpos, new THREE.Vector3(0, 0, 0), 8);
          if (ev.racer === player) {
            this._popup('摔车！', 'bad');
            this._shake = 1.5;
            this._hurtFlash();
          } else if (ev.by !== player) {
            this.fx.popup('摔车!', cpos.clone().setY(cpos.y + 2.6), '#ff9b6a', false);
          }
          break;
        }
        case 'respawn': {
          if (ev.racer === player) {
            this._popup('重新上车', '');
            this.audio.boostPad();
          }
          break;
        }
        case 'takedown': {
          if (ev.by === player) {
            const bonus = CONFIG.race.takedownBonus;
            this.cash += bonus;
            this.combo.count += 1;
            this.combo.timer = 4.0;
            this.comboDomDirty = true;
            this.audio.takedown();
            this.fx.popup('TAKEDOWN!', ev.position.clone().setY(ev.position.y + 3.2), '#ffd23f', true);
            this._popup(`击倒 ${ev.victim.name}  +$${bonus}`, 'hot');
            this._shake = Math.min(1.6, this._shake + 0.6);
          } else {
            this.fx.popup('TAKEDOWN', ev.position.clone().setY(ev.position.y + 3.0), '#ffb347', false);
          }
          break;
        }
        case 'helmet': {
          this.audio.clank();
          this.fx.sparks(ev.racer.position.clone().setY(ev.racer.position.y + 1.8), 8, 0x9fe6ff);
          break;
        }
        case 'lap': {
          if (ev.racer === player) {
            this.audio.lap();
            const msg =
              ev.lap === CONFIG.laps - 1
                ? `最后一圈！ 上圈 ${formatTime(ev.lapTime)}`
                : `完成第 ${ev.lap} 圈 · ${formatTime(ev.lapTime)}`;
            this._centerMsg(msg, 2.2);
          }
          break;
        }
        case 'finish': {
          if (ev.racer === player) {
            this._onPlayerFinish();
          } else {
            // 对手完赛，继续在赛道上跑但不再计圈（保持画面充实）
            this.fx.popup('FINISH', ev.racer.position.clone().setY(ev.racer.position.y + 3), '#9fe6ff', false);
          }
          break;
        }
      }
    }
  }

  /** 玩家冲线（只处理一次）：冻结结算倒计时，记录冲线名次并提示 */
  _onPlayerFinish() {
    if (this.state === 'finish') return;
    this.state = 'finish';
    this.finishDelay = CONFIG.race.finishDelay;
    this.audio.finish();
    this.audio.stopMusic();
    // 冲线瞬间按严格规则算一次名次并记录
    placeRacers(this.racers, this.track);
    this._playerFinishPlace = this.player.place;
    this.playerFinished = true;
    this._centerMsg(`冲线！${this.player.place === 1 ? '冠军！' : `第 ${this.player.place} 名`}`, 2.6);
  }

  // ------------------------------------------------------------------ 镜头

  _updateCamera(dt) {
    const p = this.player;
    const cam = this.camera;

    if (this.state === 'finish' || this.state === 'results') {
      // 冲线后镜头缓慢环绕玩家
      const a = this.time * 0.32;
      const radius = 9.5;
      const target = new THREE.Vector3(p.position.x + Math.sin(a) * radius, p.position.y + 3.2, p.position.z + Math.cos(a) * radius);
      cam.position.x = damp(cam.position.x, target.x, 2.2, dt);
      cam.position.y = damp(cam.position.y, target.y, 2.2, dt);
      cam.position.z = damp(cam.position.z, target.z, 2.2, dt);
      cam.lookAt(p.position.x, p.position.y + 1.3, p.position.z);
      cam.fov = damp(cam.fov, 54, 2, dt);
      cam.updateProjectionMatrix();
      return;
    }

    // 跟随：平滑偏航角
    const targetYaw = p.yaw;
    const diff = wrapAngle(targetYaw - this._camYaw);
    this._camYaw += diff * (1 - Math.exp(-4.2 * dt));

    const dist = CONFIG.camera.distance + (p.crashed ? 2.5 : 0) + clamp(p.speed / CONFIG.physics.maxSpeed, 0, 1) * 1.2;
    const height = CONFIG.camera.height + (p.crashed ? 1.2 : 0);

    const fwd = new THREE.Vector3(Math.sin(this._camYaw), 0, Math.cos(this._camYaw));
    const desired = new THREE.Vector3().copy(p.position).addScaledVector(fwd, -dist);
    desired.y = p.position.y + height;

    // 平滑位置（垂直更紧，避免路面起伏时镜头抖）
    cam.position.x = damp(cam.position.x, desired.x, 9, dt);
    cam.position.z = damp(cam.position.z, desired.z, 9, dt);
    cam.position.y = damp(cam.position.y, desired.y, 5, dt);

    // 震动
    this._shake = Math.max(0, this._shake - dt * 3.2);
    const shakeAmt = this._shake * this._shake * 0.55;
    const sx = (Math.random() - 0.5) * shakeAmt;
    const sy = (Math.random() - 0.5) * shakeAmt;
    cam.position.x += sx;
    cam.position.y += sy;

    const look = new THREE.Vector3().copy(p.position).addScaledVector(fwd, CONFIG.camera.lookAhead * 0.4);
    look.y += 1.45;
    cam.lookAt(look);

    // 速度感：FOV 随速度扩张
    const speedRatio = clamp(p.speed / CONFIG.physics.maxSpeed, 0, 1.25);
    const boosting = p.input.boost && p.nitro > 0.02 ? 6 : 0;
    const targetFov = CONFIG.camera.fovBase + speedRatio * CONFIG.camera.fovSpeed + boosting;
    cam.fov = damp(cam.fov, targetFov, 4, dt);
    cam.updateProjectionMatrix();

    // 玩家压弯时的轻微相机侧倾（用 after 阶段叠加，避免覆盖 lookAt 的四元数）
    cam.rotateZ(-p.lean * 0.08);
  }

  // ------------------------------------------------------------------ HUD

  _setText(el, key, value) {
    if (this._domCache[key] === value) return;
    this._domCache[key] = value;
    el.textContent = value;
  }

  _updateHUD(dt) {
    const p = this.player;
    const d = this.dom;

    this._setText(d.rankNum, 'rank', String(p.place || 1));
    // lap：-1=还在发车格（第 1 圈未开始），0=已过线进入第 1 圈，1=完成第 1 圈…（至多显示 3）
    this._setText(d.lapCurrent, 'lap', String(clamp(p.lap + 1, 1, CONFIG.laps)));
    this._setText(d.raceTime, 'time', formatTime(this.raceTime));

    this._setText(d.bestLap, 'best', p.bestLap === Infinity ? '--:--.--' : formatTime(p.bestLap));

    const kmhVal = Math.round(p.speed * 3.6);
    this._setText(d.speed, 'speed', String(kmhVal));
    const speedPct = clamp(p.speed / CONFIG.physics.boostSpeed, 0, 1) * 100;
    d.speedFill.style.width = `${speedPct.toFixed(1)}%`;

    const hp = Math.max(0, Math.ceil(p.health));
    this._setText(d.healthNum, 'hp', String(hp));
    d.healthFill.style.width = `${clamp(p.health / CONFIG.rider.maxHealth, 0, 1) * 100}%`;
    d.healthBlock.classList.toggle('low', p.health < 35);
    d.staminaFill.style.width = `${clamp(p.stamina, 0, 1) * 100}%`;
    d.nitroFill.style.width = `${clamp(p.nitro, 0, 1) * 100}%`;
    d.nitroFill.style.filter = p.input.boost && p.nitro > 0.02 ? 'brightness(1.5)' : 'none';

    // 名次榜：每 0.25s 刷新
    if (this.time - this._lastRankingUpdate > 0.25) {
      this._lastRankingUpdate = this.time;
      this._renderStandings();
    }

    // 事件飘字（DOM）
    if (this._pendingPopups && this._pendingPopups.length) {
      for (const item of this._pendingPopups.splice(0)) this._spawnPopup(item.text, item.cls);
    }

    // 连击
    if (this.comboDomDirty) {
      this.comboDomDirty = false;
      if (this.combo.count >= 2) {
        d.combo.textContent = `${this.combo.count} 连击！`;
        d.combo.classList.add('show');
      } else {
        d.combo.classList.remove('show');
      }
    } else if (this.combo.count >= 2 && this.combo.timer <= 0) {
      d.combo.classList.remove('show');
    }

    // 受伤红屏
    if (this.hurtFlashTimer > 0) {
      this.hurtFlashTimer -= dt;
      if (this.hurtFlashTimer <= 0) d.hurtFlash.classList.remove('on');
    }
  }

  _renderStandings() {
    const d = this.dom;
    const sorted = [...this.racers].sort((a, b) => a.place - b.place);
    let html = '';
    const lead = sorted[0];
    for (const r of sorted) {
      let gap = '';
      if (r.finished) {
        gap = formatTime(r.finishTime);
      } else if (r !== lead) {
        const dist = Math.max(1, Math.round(lead.progress - r.progress));
        gap = `-${dist}m`;
      } else {
        gap = 'LEAD';
      }
      const color = '#' + new THREE.Color(r.mesh.userData.materials.paintMat.color).getHexString();
      html += `<div class="standing-row${r.isPlayer ? ' me' : ''}${r.crashed ? ' down' : ''}">
        <span class="pos">${r.place}</span>
        <span class="dot" style="background:${color}"></span>
        <span class="nm">${r.name}${r.crashed ? ' · 摔车' : ''}</span>
        <span class="gap">${gap}</span>
      </div>`;
    }
    if (this._standingsHtml !== html) {
      this._standingsHtml = html;
      d.standings.innerHTML = html;
    }
  }

  _popup(text, cls = '') {
    if (!this._pendingPopups) this._pendingPopups = [];
    this._pendingPopups.push({ text, cls });
  }

  _spawnPopup(text, cls) {
    const el = document.createElement('div');
    el.className = `popup-item ${cls}`;
    el.textContent = text;
    this.dom.popups.appendChild(el);
    // 控制条数，避免刷屏
    while (this.dom.popups.children.length > 4) {
      this.dom.popups.firstChild.remove();
    }
    setTimeout(() => el.remove(), 1000);
  }

  _showCountdown(label) {
    const el = this.dom.countdown;
    el.textContent = label;
    el.classList.remove('pop');
    // 强制重排触发动画
    void el.offsetWidth;
    el.classList.add('pop');
    // 文案配色：GO 用金黄，倒计时用默认纸色
    el.setAttribute('style', label === 'GO!' ? 'color:#ffd23f' : '');
  }

  _centerMsg(text, seconds = 2) {
    this.dom.centerMsg.textContent = text;
    this.dom.centerMsg.classList.add('show');
    this.centerMsgTimer = seconds;
  }

  _hurtFlash() {
    this.dom.hurtFlash.classList.add('on');
    this.hurtFlashTimer = 0.18;
  }

  _updateAudio(dt) {
    if (!this.audio.ready) return;
    const p = this.player;
    if (this.state === 'countdown') {
      // 倒计时：油门节奏的空转声
      const rev = 0.35 + 0.12 * Math.sin(this.time * 6) + (this.input.state.throttle ? 0.25 : 0);
      this.audio.updateEngine(rev, this.input.state.throttle, false);
    } else if (this.state === 'paused') {
      this.audio.silenceEngine();
    } else {
      const ratio = clamp(p.speed / CONFIG.physics.maxSpeed, 0, 1.2);
      const boosting = p.input.boost && p.nitro > 0.02;
      this.audio.updateEngine(ratio, p.input.throttle || boosting, boosting);
    }
  }

  // ------------------------------------------------------------------ 结算

  _showResults() {
    this.state = 'results';
    this.dom.results.classList.remove('hidden');
    this.dom.hud.classList.add('hidden');
    const p = this.player;
    const ranking = [...this.racers].sort((a, b) => a.place - b.place);
    const place = p.place;
    const base = CONFIG.race.cashPerPlace[place - 1] ?? 250;
    let fastest = Infinity;
    let fastestRacer = null;
    for (const r of this.racers) {
      if (r.bestLap < fastest) {
        fastest = r.bestLap;
        fastestRacer = r;
      }
    }
    const fastestBonus = fastestRacer === p ? 500 : 0;
    const total = base + this.cash + fastestBonus;

    const d = this.dom;
    d.resultsKicker.textContent = place === 1 ? 'CHAMPION OF THE COAST' : 'RACE COMPLETE';
    d.resultsTitle.textContent = place === 1 ? '海岸之王！' : place <= 3 ? '登台了！' : '下次再踹回来';
    d.resultsTitle.classList.toggle('win', place === 1);
    d.resultsSub.textContent = `难度：${this.difficulty.label} · 完赛用时 ${formatTime(p.finishTime)} · 你的最快圈 ${formatTimeShort(p.bestLap)}`;

    // 领奖台
    const pod = ranking.slice(0, 3);
    const order = [pod[1], pod[0], pod[2]].filter(Boolean);
    d.podium.innerHTML = order
      .map((r) => {
        const medal = r.place === 1 ? '1' : r.place === 2 ? '2' : '3';
        return `<div class="podium-slot p${medal}"><div class="medal">${medal === '1' ? '🏆' : medal}</div><div class="who">${r.name}</div></div>`;
      })
      .join('');

    // 表格
    let rows = '';
    for (const r of ranking) {
      const color = '#' + new THREE.Color(r.mesh.userData.materials.paintMat.color).getHexString();
      const time = r.finished ? formatTime(r.finishTime) : '未完赛';
      const best = r.bestLap !== Infinity ? formatTime(r.bestLap) : '—';
      rows += `<tr class="${r === p ? 'me' : ''}">
        <td class="pl">${r.place}</td>
        <td><span class="dot" style="background:${color}"></span>${r.name}</td>
        <td class="mono">${time}</td>
        <td class="mono">${best}</td>
        <td class="mono">${r.takedowns}</td>
      </tr>`;
    }
    d.resultsTable.innerHTML = `<thead><tr><th>名次</th><th>车手</th><th>总用时</th><th>最快圈</th><th>击倒</th></tr></thead><tbody>${rows}</tbody>`;

    d.resultsStats.innerHTML = [
      ['名次奖', `$${base}`],
      ['击倒 ×' + p.takedowns, `$${this.cash}`],
      ['最快圈奖励', fastestBonus ? '+$500' : '—'],
      ['本场总收入', `$${total}`],
      ['你的最快圈', formatTimeShort(p.bestLap)],
    ]
      .map(([k, v]) => `<div class="result-chip">${k}<b>${v}</b></div>`)
      .join('');
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}

/** 加速带箭头贴图 */
function makePadTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = '#fff0c0';
  ctx.lineWidth = 12;
  ctx.lineJoin = 'miter';
  for (let i = 0; i < 3; i++) {
    const y = 26 + i * 34;
    ctx.beginPath();
    ctx.moveTo(14, y + 22);
    ctx.lineTo(64, y);
    ctx.lineTo(114, y + 22);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
