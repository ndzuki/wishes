// 游戏主装配：渲染、更新循环、状态管理、存档、UI 绑定。
// 这是唯一持有全局状态的模块，其余模块保持单一职责。
import * as THREE from 'three';
import { CFG, QUALITY, RADIO_UI } from './config.js';
import { clamp, damp, forwardFromYaw, fmtTime, fmtMoney } from './core/utils.js';
import { PostFX } from './core/postfx.js';
import { Input } from './core/input.js';
import { ChaseCamera } from './core/camera.js';
import { Effects } from './core/effects.js';
import { createTextureFactory } from './textures.js';
import { CyberAudio } from './audio.js';
import { City } from './world/city.js';
import { Weather } from './world/weather.js';
import { Traffic } from './world/traffic.js';
import { Pelican } from './actors/pelican.js';
import { CyberBike } from './actors/bike.js';
import { Rider } from './actors/rider.js';
import { Missions } from './systems/missions.js';
import { Police } from './systems/police.js';
import { HUD } from './ui/hud.js';

const SAVE_KEY = 'pelican-cyber-rider-save-v1';

export class Game {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.qualityId = options.quality || 'high';
    this.quality = QUALITY[this.qualityId] || QUALITY.high;
    this.state = 'boot'; // boot | menu | playing | paused | garage | result | map
    this.time = 0;
    this.clockMinutes = 22 * 60; // 夜之城 22:00 开始
    this.frame = 0;
    this.dt = 0;
    this.paused = false;
    this.ready = false;
    this.save = this._loadSave();
    this.waypoint = null;
    this.shake = 0;
    this.damage = 0;
    this.health = 100;
    this.cash = this.save.cash ?? CFG.economy.startCash;
    this.upgrades = this.save.upgrades || { engine: 0, grip: 0, nitro: 0, armor: 0 };
    this.collectedFish = new Set(this.save.fish || []);
    this.settings = Object.assign({ volume: 0.7, music: 0.65, sfx: 0.8, sensitivity: 1.0 }, this.save.settings || {});
    this.missionStats = { deliveries: 0, races: 0, escapes: 0 };
    this._bindUI();
  }

  // ------------------------------------------------------------ 初始化
  async init(progress = () => {}) {
    const step = async (label, pct) => {
      progress(label, pct);
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    };

    await step('创建渲染器…', 8);
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: this.quality.id !== 'low',
      powerPreference: 'high-performance',
      stencil: false,
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.quality.pixelRatioMax));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.45;
    this.renderer.shadowMap.enabled = this.quality.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.info.autoReset = false;

    await step('装载程序化贴图…', 18);
    this.textures = createTextureFactory(this.renderer);

    await step('搭建霓虹街景…', 30);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(CFG.camera.fov, window.innerWidth / window.innerHeight, 0.1, 1600);
    this.scene.add(this.camera);
    this.city = new City(this.scene, this.textures, this.quality, this.renderer);

    await step('点亮城市灯光…', 46);
    this._setupLights();

    await step('唤醒夜雨与尘埃…', 56);
    this.weather = new Weather(this.scene, this.textures, this.quality);
    this.traffic = new Traffic(this.scene, this.quality);

    await step('雕刻赛博鹈鹕…', 66);
    this.pelican = new Pelican();
    this.scene.add(this.pelican.root);
    this.bike = new CyberBike(this.quality);
    this.scene.add(this.bike.root);
    this.rider = new Rider(this.city);
    this.rider.reset(0, 78, 0);

    await step('注入任务网络…', 76);
    this.police = new Police(this.scene, this.city, this.quality);
    this.audio = new CyberAudio();
    this.missions = new Missions(this.scene, this.city, this.audio, {
      onMissionStart: (t) => this._onMissionStart(t),
      onMissionComplete: (d) => this._onMissionComplete(d),
      onMissionFail: (d) => this._onMissionFail(d),
      onMissionStep: (s) => this._onMissionStep(s),
      onCollectible: (d) => this._onCollectible(d),
      onCashPickup: (d) => this._onCashPickup(d),
      onEscapeTriggered: () => this._onEscapeTriggered(),
      onWantedPressure: (v) => this.police.addCrime(v, 'contract'),
    });

    await step('调校镜头与特效…', 86);
    this.chaseCam = new ChaseCamera(this.camera, this.city);
    this.effects = new Effects(this.scene, this.textures);
    this.postfx = new PostFX(this.renderer, this.quality);
    this.input = new Input(this.canvas);
    this.hud = new HUD(this);

    await step('校准霓虹后处理…', 94);
    // 给摩托的地面光斑贴上柔光贴图
    if (this.bike && this.bike.pool) {
      this.bike.poolMat.map = this.textures.getGlowSprite('#bfefff');
      this.bike.poolMat.needsUpdate = true;
      this.bike.pool.visible = false;
    }
    this._setupReflections();
    this._setupDynamicLights();
    this._resize();
    window.addEventListener('resize', () => this._resize());
    this._bindKeys();

    // 音频需要用户手势，先缓存设置
    this.audio.setMasterVolume(this.settings.volume);
    this.audio.setMusicVolume(this.settings.music);
    this.audio.setSfxVolume(this.settings.sfx);

    this.ready = true;
    await step('准备就绪', 100);
  }

  _setupLights() {
    // 环境光（冷色）
    this.hemi = new THREE.HemisphereLight(0x4a4a86, 0x161620, 0.95);
    this.scene.add(this.hemi);
    // 方向光（模拟城市上空的冷月光，带阴影）
    this.dirLight = new THREE.DirectionalLight(0xa8c0ff, 2.15);
    this.dirLight.position.set(-60, 120, 40);
    this.dirLight.castShadow = this.quality.shadows;
    if (this.quality.shadows) {
      this.dirLight.shadow.mapSize.set(this.quality.shadowSize, this.quality.shadowSize);
      this.dirLight.shadow.camera.near = 20;
      this.dirLight.shadow.camera.far = 260;
      const s = 34;
      this.dirLight.shadow.camera.left = -s;
      this.dirLight.shadow.camera.right = s;
      this.dirLight.shadow.camera.top = s;
      this.dirLight.shadow.camera.bottom = -s;
      this.dirLight.shadow.bias = -0.0004;
      this.dirLight.shadow.normalBias = 0.06;
    }
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);
    this.dirLightTarget = this.dirLight.target;

    // 补光：城市霓虹的紫粉边缘光，从反方向打
    this.rimLight = new THREE.DirectionalLight(0xff2fb3, 0.5);
    this.rimLight.position.set(70, 50, -60);
    this.scene.add(this.rimLight);

    // 玩家跟随光（让鹈鹕与车在暗处也清晰）
    this.followLight = new THREE.PointLight(0xbfeaff, 22, 34, 1.7);
    this.scene.add(this.followLight);

    // 跟随的粉色补光
    this.followLight2 = new THREE.PointLight(0xff7ad0, 3.2, 12, 2.0);
    this.scene.add(this.followLight2);
  }

  _setupReflections() {
    // 用城市霓虹生成一张环境贴图，赋予湿滑路面与金属车身的反射
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    // 构建一个简易的“赛博环境”场景：渐变天空 + 若干彩色发光球
    const envScene = new THREE.Scene();
    const geo = new THREE.SphereGeometry(50, 24, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {},
      vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        varying vec3 vP;
        void main(){
          float h = normalize(vP).y;
          vec3 top = vec3(0.02,0.015,0.05);
          vec3 mid = vec3(0.12,0.04,0.22);
          vec3 bot = vec3(0.35,0.08,0.28);
          vec3 col = mix(bot, mid, smoothstep(-0.6,0.1,h));
          col = mix(col, top, smoothstep(0.1,0.75,h));
          gl_FragColor = vec4(col,1.0);
        }`,
    });
    envScene.add(new THREE.Mesh(geo, mat));
    const colors = [0x5ee7ff, 0xff2fb3, 0xa86bff, 0xffcf6b, 0x53ffb0];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const r = 22 + Math.random() * 14;
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(1.6 + Math.random() * 3, 8, 6),
        new THREE.MeshBasicMaterial({ color: colors[i % colors.length] })
      );
      sphere.position.set(Math.cos(a) * r, -4 + Math.random() * 22, Math.sin(a) * r);
      envScene.add(sphere);
    }
    const envRT = pmrem.fromScene(envScene, 0.04);
    this.scene.environment = envRT.texture;
    this.envMap = envRT.texture;
    this.scene.environmentIntensity = 1.15;
    pmrem.dispose();
    // 释放临时几何
    envScene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.dispose) o.material.dispose(); });
  }

  _setupDynamicLights() {
    // 为赛博鹈鹕的背包/车身做一点跟随补光，已由 followLight 提供
  }

  // ------------------------------------------------------------ UI 绑定
  _bindUI() {
    const $ = (id) => document.getElementById(id);
    this.els = {
      boot: $('boot'), bootBar: $('bootBar'), bootText: $('bootText'), startBtn: $('startBtn'),
      volRange: $('volRange'), hit: $('hud'),
    };

    // 画质切换
    document.querySelectorAll('#qualitySeg button, #qualitySeg2 button').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setQuality(btn.dataset.q);
        document.querySelectorAll('#qualitySeg button, #qualitySeg2 button').forEach((b) => {
          b.classList.toggle('on', b.dataset.q === btn.dataset.q);
        });
      });
    });

    // 音量
    const volHandler = (v) => {
      this.settings.volume = v;
      this.audio?.setMasterVolume(v);
      this.saveSettings();
    };
    this.els.volRange?.addEventListener('input', (e) => volHandler(e.target.value / 100));
    $('volRange2')?.addEventListener('input', (e) => {
      volHandler(e.target.value / 100);
      if (this.els.volRange) this.els.volRange.value = e.target.value;
    });
    $('musicRange2')?.addEventListener('input', (e) => {
      this.settings.music = e.target.value / 100;
      this.audio?.setMusicVolume(this.settings.music);
      this.saveSettings();
    });
    $('sfxRange2')?.addEventListener('input', (e) => {
      this.settings.sfx = e.target.value / 100;
      this.audio?.setSfxVolume(this.settings.sfx);
      this.saveSettings();
    });
    $('sensRange')?.addEventListener('input', (e) => {
      this.settings.sensitivity = e.target.value / 100;
      this.saveSettings();
    });

    // 暂停
    $('btnPause')?.addEventListener('click', () => this.togglePause(true));
    $('resumeBtn')?.addEventListener('click', () => this.togglePause(false));
    $('restartBtn')?.addEventListener('click', () => { this.togglePause(false); this.restartRun(); });
    // 地图
    $('btnMap')?.addEventListener('click', () => this.hud.toggleMap());
    $('mapCanvas')?.addEventListener('click', (e) => {
      const w = this.hud.mapClickToWorld(e);
      this.waypoint = w;
      this.hud.toast('已设置导航点', 'good');
      this.audio?.playSfx('uiClick');
    });
    // 改装
    $('closeGarage')?.addEventListener('click', () => this.closeGarage());
    // 结算
    $('resClose')?.addEventListener('click', () => {
      this.hud.hideResult();
      this.hud.el.result.classList.add('hidden');
      this.state = 'playing';
    });
    $('resAgain')?.addEventListener('click', () => {
      this.hud.hideResult();
      this.hud.el.result.classList.add('hidden');
      this.state = 'playing';
      this.lastTime = performance.now();
      // 再开一单同类任务：清掉冷却，避免静默空转
      if (this._lastMissionType) {
        this.missions.cooldown = 0;
        this.missions.lastMissionEnd = -99;
        if (!this.missions.startMission(this._lastMissionType)) {
          this.hud.toast('需要先骑车到任务点', 'warn');
        }
      }
    });

    // 开始按钮
    this.els.startBtn?.addEventListener('click', () => this.start());
  }

  _bindKeys() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const code = e.code;
      if (code === 'Escape') {
        if (this.hud.mapOpen) { this.hud.toggleMap(false); return; }
        if (!this.hud.el.garage.classList.contains('hidden')) { this.closeGarage(); return; }
        if (this.state === 'playing' || this.state === 'paused') this.togglePause(this.state === 'playing');
      }
      if (code === 'KeyM' && (this.state === 'playing' || this.state === 'paused')) {
        this.hud.toggleMap();
        this.audio?.playSfx('uiClick');
      }
      if (code === 'KeyR' && this.state === 'playing') {
        const info = this.audio?.nextStation();
        if (info) { this.hud.setRadio(info); this.hud.toast(`电台：${info.name}`); }
      }
      if (code === 'KeyF' && this.state === 'playing') this.interact();
      if (code === 'KeyH' && this.state === 'playing') this.horn();
      if (code === 'KeyC' && this.state === 'playing') this.cameraCycle();
      if (code === 'Enter' && this.state === 'playing') this.interact();
      if (code === 'KeyP' && this.state === 'playing') {
        this.hud.toast('直接驾驶模式：随机传送', 'warn');
        this.teleportRandom();
      }
    });
  }

  // ------------------------------------------------------------ 画质
  setQuality(qid) {
    if (!QUALITY[qid] || qid === this.qualityId) return;
    this.qualityId = qid;
    this.quality = QUALITY[qid];
    this.saveSettings();
    // 需要重建场景的部分（阴影/雨量/粒子）—— 简化：提示刷新页面
    if (this.ready) {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.quality.pixelRatioMax));
      this.renderer.shadowMap.enabled = this.quality.shadows;
      this.postfx.setQuality(this.quality);
      this.pelican.root.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
      this.hud.toast('画质已切换为「' + this.quality.label + '」，建议刷新以获得完整效果', 'warn', 3.4);
    }
  }

  // ------------------------------------------------------------ 开始游戏
  start() {
    if (!this.ready) return;
    this.audio.init();
    this.audio.resume();
    this.audio.startMusic(0);
    this.audio.startEngine();
    this.audio.setMasterVolume(this.settings.volume);
    this.audio.setMusicVolume(this.settings.music);
    this.audio.setSfxVolume(this.settings.sfx);
    this.state = 'playing';
    this.els.boot.classList.add('hidden');
    this.els.boot.classList.remove('visible');
    this.hud.show();
    this.hud.setRadio(RADIO_UI[0]);
    this.hud.setCash(this.cash);
    this.hud.setFish(this.collectedFish.size, this.missions.totalCollectibles);
    this.hud.setClock(this.clockMinutes * 60);
    this.chaseCam.playIntro(1.8);
    this.hud.showBanner('WELCOME TO NIGHT CITY', '赛博鹈鹕 · 霓虹夜骑', '接下委托，赚钱，改装，成为夜之城传说', 4.2);
    if (this.input.mobile) {
      this.hud.toast('用左下 <b>◀ ▶</b> 转向 · 右下 <b>油门</b> 加速 · <b>氮</b> 冲刺', '', 6);
    } else {
      this.hud.toast('<b>WASD</b> 驾驶 · <b>Shift</b> 氮气 · <b>空格</b> 跳 · <b>F</b> 交互', '', 5);
    }
    if (this.input.mobile) document.getElementById('touch').classList.remove('hidden');
    this._bindTouch();
    this.lastTime = performance.now();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  _bindTouch() {
    if (this._touchBound) return;
    this._touchBound = true;
    const t = this.input.touch;
    const map = {
      left: () => { t.steer = -1; t.active = true; },
      right: () => { t.steer = 1; t.active = true; },
      gas: () => { t.throttle = 1; t.active = true; },
      brake: () => { t.brake = 1; t.active = true; },
      nitro: () => { t.nitro = true; t.active = true; },
      jump: () => { t.jump = true; t.active = true; },
      interact: () => this.interact(),
      map: () => this.hud.toggleMap(),
    };
    document.querySelectorAll('#touch [data-k]').forEach((btn) => {
      const k = btn.dataset.k;
      const down = (e) => { e.preventDefault(); btn.classList.add('down'); map[k]?.(); };
      const up = (e) => {
        e.preventDefault();
        btn.classList.remove('down');
        if (k === 'left' || k === 'right') t.steer = 0;
        if (k === 'gas') t.throttle = 0;
        if (k === 'brake') t.brake = 0;
        if (k === 'nitro') t.nitro = false;
        if (k === 'jump') t.jump = false;
        if (t.steer === 0 && t.throttle === 0 && t.brake === 0 && !t.nitro) t.active = false;
      };
      btn.addEventListener('touchstart', down, { passive: false });
      btn.addEventListener('touchend', up, { passive: false });
      btn.addEventListener('touchcancel', up, { passive: false });
      btn.addEventListener('mousedown', down);
      btn.addEventListener('mouseup', up);
      btn.addEventListener('mouseleave', up);
    });
  }

  // ------------------------------------------------------------ 主循环
  loop(now) {
    requestAnimationFrame(this.loop);
    const raw = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(0.05, Math.max(0.0005, raw));
    this.dt = dt;
    this.frame++;
    // FPS 滑动平均（供 stats() 与调试使用）
    const inst = 1 / Math.max(0.0001, raw);
    this.fps = this.fps ? this.fps * 0.92 + inst * 0.08 : inst;
    this.frameAcc = (this.frameAcc || 0) + raw;
    if (this.frameAcc > 0.5) {
      this.frameAcc = 0;
      this.lastFps = Math.round(this.fps);
    }

    if (this.state === 'playing') {
      this.time += dt;
      this.clockMinutes += dt * 0.55; // 游戏内时间流动（约 1 秒 = 0.55 游戏分钟）
      this.update(dt);
    } else if (this.state === 'paused') {
      // 暂停时冻结世界，仅保持渲染与相机
    } else if (this.state === 'menu') {
      this.time += dt;
      this.updateMenuCamera(dt);
    }

    this.render(dt);
    this.input.endFrame();
  }

  update(dt) {
    const input = this.input.read();
    const bikeMode = this.rider.mode === 'bike';

    // 改装等级同步到骑手物理（rider 内部按等级换算极速/加速/抓地/氮气）
    this.rider.setUpgrades(this.upgrades);

    this.rider.update(dt, input);

    // 瞬移（重生 / 随机传送 / 上车）后：镜头与模型立刻对齐，避免一帧的错位
    if (this.rider.teleported) {
      this.rider.teleported = false;
      this.chaseCam.snapTo(this.rider, this.rider.mode === 'bike');
      this._syncActorTransforms(0.016, input, this.rider.mode === 'bike');
    }

    // 事件消费
    for (const ev of this.rider.consumeEvents()) this._onRiderEvent(ev, bikeMode);

    // 碰撞：车流与建筑
    if (bikeMode && Math.abs(this.rider.speed) > 6) {
      const car = this.traffic.checkPlayerCollision(this.rider.pos, 1.6);
      if (car) {
        const impact = Math.abs(this.rider.speed);
        this.effects.impact(this.rider.pos, Math.min(1, impact / 26), 0xffcf6b);
        this.chaseCam.addShake(0.5);
        this.rider.speed *= 0.45;
        this._applyDamage(impact * 0.32, 'traffic');
        this.audio.playSfx('crash');
        this.police.addCrime(0.35, 'traffic');
      }
    }

    // 警察系统
    this.police.update(dt, this.rider, (dmg, src) => this._applyDamage(dmg, src), this.time);
    for (const ev of this.police.consumeEvents()) this._onPoliceEvent(ev);

    // 任务系统
    this.missions.update(dt, this.rider, this.time);

    // 城市/天气/交通
    this.city.update(dt, this.time, this.rider.pos);
    this.weather.update(dt, this.camera, this.rider.pos, this.rider);
    this.traffic.update(dt, this.rider);

    // 相机与模型同步
    this.chaseCam.update(dt, this.rider, { lookX: input.lookX * (this.settings.sensitivity || 1) }, {});
    this._syncActorTransforms(dt, input, bikeMode);

    // 特效
    const speedNorm = Math.abs(this.rider.speed) / CFG.bike.maxSpeed;
    this.effects.update(dt, this.camera, this.rider, speedNorm);
    // 氮气尾焰粒子
    if (bikeMode && this.rider.nitroActive) {
      const fwd = forwardFromYaw(this.rider.yaw);
      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? -0.2 : i === 1 ? 0.2 : 0;
        const px = this.rider.pos.x - fwd.x * 1.5 + Math.cos(this.rider.yaw) * side;
        const pz = this.rider.pos.z - fwd.z * 1.5 - Math.sin(this.rider.yaw) * side;
        this.effects.nitroSpray(px, this.rider.y + 0.5, pz, { x: -fwd.x, z: -fwd.z });
      }
    }
    // 漂移烟雾
    if (bikeMode && this.rider.skid > 0.35 && Math.abs(this.rider.speed) > 10 && this.frame % 2 === 0) {
      const fwd = forwardFromYaw(this.rider.yaw);
      const back = { x: -fwd.x, z: -fwd.z };
      this.effects.drift(this.rider.pos.x + back.x * 1.1, this.rider.pos.z + back.z * 1.1, back);
    }

    // 音频
    this.audio.update(dt, { speed: this.rider.speed / CFG.bike.maxSpeed, wanted: this.police.level });
    if (bikeMode) {
      this.audio.setEngineState({
        rpm: clamp(0.18 + Math.abs(this.rider.speed) / CFG.bike.maxSpeed * 0.9, 0, 1),
        throttle: input.throttle,
        speed: clamp(Math.abs(this.rider.speed) / CFG.bike.maxSpeed, 0, 1),
        active: true,
      });
    } else {
      this.audio.setEngineState({ rpm: 0, throttle: 0, speed: 0, active: false });
    }

    // 光照跟随
    this.followLight.position.set(this.rider.pos.x, this.rider.y + 3.4, this.rider.pos.z);
    this.followLight2.position.set(this.rider.pos.x - Math.sin(this.rider.yaw) * -2, this.rider.y + 1.8, this.rider.pos.z - Math.cos(this.rider.yaw) * -2);
    // 方向光跟随玩家，保证阴影范围覆盖
    this.dirLight.position.set(this.rider.pos.x - 60, 120, this.rider.pos.z + 40);
    this.dirLightTarget.position.set(this.rider.pos.x, 0, this.rider.pos.z);

    // 后续相机与晕影
    this.postfx.damage = clamp(this.damage * 0.7 + (this.health < 30 ? 0.35 : 0), 0, 1);
    this.postfx.speedBoost = this.rider.nitroActive ? 1 : clamp(speedNorm - 0.6, 0, 0.5);
    this.damage = Math.max(0, this.damage - dt * 0.6);
    if (this.health < 100) this.health = Math.min(100, this.health + dt * 1.1); // 缓慢恢复

    // HUD
    this._updateHUD(dt, input);
    // 通缉引发的音乐紧张
    // 任务超时与提示已由 missions 回调处理
  }

  _syncActorTransforms(dt, input, bikeMode) {
    const r = this.rider;
    const speedNorm = clamp(Math.abs(r.speed) / CFG.bike.maxSpeed, 0, 1.4);

    // 车与骑手
    const bike = this.bike.root;
    const pel = this.pelican.root;
    if (bikeMode) {
      bike.visible = true;
      bike.position.set(r.pos.x, r.y, r.pos.z);
      bike.rotation.y = r.yaw;
      this.bike.update(dt, this.time, {
        speed: r.speed, steer: r.steer, accel: r.accel, brake: input.brake > 0.1,
        nitro: r.nitroActive, active: true,
      });
      // 骑手坐在座垫上（微调以贴合车身）
      pel.visible = true;
      pel.position.set(r.pos.x, r.y + 0.9, r.pos.z);
      pel.rotation.y = r.yaw;
      pel.rotation.z = r.leaning * 0.35;
      pel.rotation.x = this.bike.bodyPivot.rotation.x * 0.5;
      this.pelican.setMode('ride');
      this.pelican.update(dt, {
        speedNorm, throttle: input.throttle, brake: input.brake > 0.2, steer: r.steer,
        air: r.air, grounded: !r.air,
      });
      // 空中姿态：整体抬头
      if (r.air) {
        bike.rotation.x = damp(bike.rotation.x, clamp(-r.vy * 0.015, -0.35, 0.35), 6, dt);
        pel.rotation.x = bike.rotation.x * 0.7;
      } else {
        bike.rotation.x = damp(bike.rotation.x, 0, 8, dt);
      }
    } else {
      // 步行：车停在旁边（保持最后位置）
      bike.visible = true;
      bike.position.set(this.parkedBike?.x ?? r.pos.x, 0, this.parkedBike?.z ?? r.pos.z);
      if (this.parkedBike) bike.rotation.y = this.parkedBike.yaw;
      this.bike.update(dt, this.time, { speed: 0, steer: 0, accel: 0, brake: false, nitro: false, active: false });
      pel.visible = true;
      pel.position.set(r.pos.x, r.y, r.pos.z);
      pel.rotation.set(0, r.yaw, 0);
      this.pelican.setMode('foot');
      this.pelican.update(dt, {
        speedNorm: 0, walkSpeed: r.speed, air: !r.grounded, grounded: r.grounded,
      });
    }
  }

  _updateHUD(dt, input) {
    const r = this.rider;
    const bikeMode = r.mode === 'bike';
    const a = this.missions.active;
    const prompt = this.missions.getNearbyPrompt(r);
    let promptText = '';
    if (!bikeMode) {
      // 步行时：永远可以按 F 上车（近处直接上，远处把车召来）
      const dCar = this.parkedBike ? Math.hypot(r.pos.x - this.parkedBike.x, r.pos.z - this.parkedBike.z) : 999;
      promptText = dCar < 4.5 ? '上车' : '呼叫摩托';
    } else if (bikeMode && prompt?.kind === 'mission') {
      promptText = `接取委托：${prompt.label}`;
    } else if (bikeMode && prompt?.kind === 'shop') {
      promptText = '进入改装工坊';
    } else if (!bikeMode && prompt?.kind === 'mission') {
      promptText = '需要骑车才能接单';
    } else if (bikeMode) {
      promptText = '下车';
    }

    // 任务卡内容
    let card;
    if (a) {
      const target = this.missions.getActiveTarget();
      const dist = target ? Math.hypot(r.pos.x - target.x, r.pos.z - target.z) : 0;
      const typeName = a.type === 'deliver' ? '外卖配送' : a.type === 'race' ? '地下竞速' : '逃亡委托';
      let hint = '';
      if (a.type === 'deliver') hint = a.stage === 0 ? `前往取货点 · 距离 ${Math.round(dist)}m` : `送往收货点 · 距离 ${Math.round(dist)}m`;
      else if (a.type === 'race') hint = `检查点 ${a.stage + 1}/${a.gates.length} · 距离 ${Math.round(dist)}m`;
      else hint = a.stage === 0 ? `前往接货点 · 距离 ${Math.round(dist)}m` : `抵达出口 · 距离 ${Math.round(dist)}m`;
      // 进度条用真实距离推算（不再写死 15%/70%）
      let progress;
      if (a.type === 'race') progress = a.stage / a.gates.length;
      else if (a.stage === 0) {
        const total = Math.max(1, a.startDist || 200);
        progress = clamp(1 - dist / total, 0, 0.9) * 0.45;
      } else {
        const total = Math.max(1, a.legDist || 200);
        progress = 0.45 + clamp(1 - dist / total, 0, 0.95) * 0.55;
      }
      card = { type: typeName, title: this._missionTitle(a), hint, progress, time: fmtTime(a.timer), state: 'active' };
    } else {
      card = {
        type: '自由探索', title: '夜色正浓，随意兜风',
        hint: '跟随雷达上的青色信标接取委托 · M 打开地图',
        progress: 0, time: '', state: '',
      };
    }

    this.hud.update(dt, {
      wanted: this.police.displayWanted,
      kph: Math.abs(r.speed) * 3.6,
      nitro: r.nitro,
      nitroActive: r.nitroActive,
      cash: this.cash,
      fish: this.missions.collectedCount,
      fishTotal: this.missions.totalCollectibles,
      clock: this.clockMinutes * 60,
      yaw: r.yaw,
      px: r.pos.x, pz: r.pos.z,
      markers: this.missions.getMapMarkers(),
      police: this.police.getRadarUnits(),
      waypoint: this.waypoint,
      missionCard: card,
      prompt: promptText && this.state === 'playing' ? promptText : '',
      health: this.health,
    });
  }

  _missionTitle(a) {
    if (a.type === 'deliver') return a.stage === 0 ? '去取一份神秘外卖' : '热乎的，别洒了';
    if (a.type === 'race') return '夜之城地下竞速';
    return a.stage === 0 ? '接货：安静地来' : '甩掉尾巴，抵达出口';
  }

  render(dt) {
    if (!this.renderer) return;
    this.renderer.info.reset();
    this.postfx.render(this.scene, this.camera, dt, this.time);
  }

  updateMenuCamera(dt) {
    // 菜单：环绕城市的地标镜头
    const t = this.time * 0.08;
    const r = 190;
    this.camera.position.set(Math.cos(t) * r, 62 + Math.sin(t * 0.7) * 14, Math.sin(t) * r);
    this.camera.lookAt(0, 30, 0);
    this.camera.fov = 55;
    this.camera.updateProjectionMatrix();
    this.city.update(dt, this.time, { x: 0, z: 0 });
    this.weather.update(dt, this.camera, { x: 0, z: 0 }, null);
  }

  // ------------------------------------------------------------ 事件
  _onRiderEvent(ev, bikeMode) {
    switch (ev.type) {
      case 'crash':
        this.effects.impact(ev.pos, Math.min(1, ev.speed / 26), 0x9fe8ff);
        this.chaseCam.addShake(Math.min(1, ev.speed / 26));
        this.audio.playSfx('crash');
        this._applyDamage(ev.speed * 0.55, 'wall');
        this.police.addCrime(0.15, 'wall');
        break;
      case 'land': {
        if (ev.impact > 8) {
          this.effects.impact(this.rider.pos, Math.min(0.8, ev.impact / 22), 0xbfe9ff);
          this.audio.playSfx('land');
          this.chaseCam.addShake(Math.min(0.7, ev.impact / 24));
          this._applyDamage(ev.impact * 0.4, 'land');
        }
        // 特技滞空结算：空中越久给得越多
        if (this.stunt) {
          const air = this.time - this.stunt.start;
          if (air > 0.55) {
            const airBonus = Math.round(air * 90);
            this.cash += airBonus;
            this.hud.setCash(this.cash, true);
            this.hud.toast(`<b>AIR ${air.toFixed(1)}s</b> +¥${airBonus}`, 'good');
            this.effects.pickup(this.rider.pos.x, 1.2, this.rider.pos.z, 0xffcf6b);
            this.audio.playSfx('cash');
          }
          this.stunt = null;
        }
        break;
      }
      case 'jump':
        this.audio.playSfx('jump');
        break;
      case 'rampJump': {
        // 特技跳跃：基础奖励 + 速度加成；落地时按滞空时间再结算一次"AIR"奖励
        this.audio.playSfx('boostPad');
        this.effects.burst(this.rider.pos.x, 1, this.rider.pos.z, 22, { color: 0xff2fb3, speed: 9, life: 0.6, spread: 0.8, up: 4 });
        const bonus = 20 + Math.round(ev.speed * 1.6);
        this.cash += bonus;
        this.stunt = { start: this.time, bonus };
        this.hud.toast(`<b>特技起跳</b> +¥${bonus}`, 'warn');
        this.hud.setCash(this.cash, true);
        this.effects.flashScreen(0.1, 0xff2fb3);
        break;
      }
      case 'nitroStart':
        this.audio.playSfx('nitro');
        this.effects.flashScreen(0.12, 0x9fefff);
        break;
      default: break;
    }
  }

  _onPoliceEvent(ev) {
    switch (ev.type) {
      case 'wantedUp':
        this.audio.playSfx('wantedUp');
        this.hud.showBanner('WANTED', `${'★'.repeat(ev.level)}${'☆'.repeat(Math.max(0, 5 - ev.level))}`, '通缉等级 ' + ev.level + ' · 警察正在追捕', 2.2, 'wanted');
        this.effects.flashScreen(0.18, 0xff3b5c);
        break;
      case 'wantedDown':
        this.hud.toast('通缉等级下降', 'good');
        break;
      case 'wantedLost':
        this.hud.showBanner('CLEAR', '甩掉追兵', '通缉解除', 2.2);
        this.hud.toast('通缉已解除', 'good');
        break;
      case 'siren':
        this.audio.playSfx('siren');
        break;
      case 'busted':
        this._onBusted();
        break;
      default: break;
    }
  }

  _onBusted() {
    if (this.bustedCooldown > this.time - 10) return;
    this.bustedCooldown = this.time;
    this.audio.playSfx('powerdown');
    this.police.clearWanted();
    this.cash = Math.max(0, this.cash - Math.min(600, Math.round(this.cash * 0.18)));
    if (this.missions.active) this.missions.cancelMission();
    this._teleportToSafe();
    this.hud.toast('你被逮捕了 · 罚金已扣除', 'bad', 3.2);
    this.health = 100;
    this.saveProgress();
  }

  _teleportToSafe() {
    // 传送到最近的道路点，避开建筑
    const p = this.city.randomRoadPoint(Math.random);
    this.rider.reset(p.x, p.z, p.dir);
    this.rider.mode = 'bike';
    this.chaseCam.intro = 0; this.chaseCam._introEndsAt = 0;
  }

  _onCollectible(d) {
    this.collectedFish.add(`${Math.round(d.x)}_${Math.round(d.z)}`);
    this.cash += CFG.economy.collectible;
    this.hud.setCash(this.cash, true);
    this.hud.setFish(d.count, d.total);
    this.audio.playSfx('collectible');
    this.effects.pickup(this.rider.pos.x, 1.6, this.rider.pos.z, 0xffcf6b);
    this.effects.flashScreen(0.1, 0xffcf6b);
    this.hud.toast(`<b>霓虹鱼</b> +¥${CFG.economy.collectible}（${d.count}/${d.total}）`, 'good');
    if (d.count >= d.total) {
      this.hud.showBanner('COLLECTOR', '全部霓虹鱼收集完成', '夜之城的传说', 3.4);
      this.cash += 5000;
    }
    this.saveProgress();
  }

  _onCashPickup(d) {
    this.cash += d.amount;
    this.hud.setCash(this.cash, true);
    this.audio.playSfx('cash');
    this.effects.pickup(this.rider.pos.x, 1.2, this.rider.pos.z, 0x53ffb0);
    this.hud.toast(`<b>+¥${d.amount}</b> 现金`, 'good');
    this.saveProgress();
  }

  _onMissionStart(type) {
    this.hud.showBanner('NEW CONTRACT', type === 'deliver' ? '外卖配送' : type === 'race' ? '地下竞速' : '逃亡委托', '跟随雷达指引', 2.8);
    this.audio.playSfx('missionStart');
    this._lastMissionType = type;
  }

  _onMissionStep(step) {
    this.audio.playSfx('pickup');
    if (step === 'deliver_pickup') this.hud.toast('取货成功，冲刺送单', 'good');
    if (step === 'race_gate') this.audio.playSfx('pickup');
  }

  _onEscapeTriggered() {
    this.police.addCrime(2.0, 'contract');
    this.audio.playSfx('wantedUp');
    this.effects.flashScreen(0.2, 0xff3b5c);
  }

  _onMissionComplete({ type, reward, elapsed, bonus }) {
    const statsKey = type === 'deliver' ? 'deliveries' : type === 'race' ? 'races' : 'escapes';
    this.missionStats[statsKey]++;
    this.cash += reward;
    this.hud.setCash(this.cash, true);
    this.audio.playSfx('missionComplete');
    this.hud.showBanner('CONTRACT COMPLETE', '委托完成', `+¥${fmtMoney(reward)}`, 3);
    this.hud.showResult({
      success: true, title: '委托完成', reward,
      kicker: 'CONTRACT COMPLETE',
      lines: [['用时', fmtTime(elapsed)], ['时间奖励', bonus ? '+¥' + fmtMoney(bonus) : '—'], ['总计', '¥' + fmtMoney(reward)]],
    });
    this.state = 'result';
    this.hud.setMissionCard({ type: '自由探索', title: '委托完成，继续自由探索', hint: '按 M 打开地图寻找下一个目标' });
    this.saveProgress();
  }

  _onMissionFail({ type, reason }) {
    this.audio.playSfx('missionFail');
    this.hud.showBanner('CONTRACT FAILED', '委托失败', reason, 2.6);
    this.hud.showResult({
      success: false, title: '委托失败', reward: 0, kicker: 'CONTRACT FAILED',
      lines: [['原因', reason], ['奖励', '—']],
    });
    this.state = 'result';
    this.saveProgress();
  }

  _applyDamage(amount, source) {
    if (amount <= 0) return;
    const armorBonus = 1 + this.upgrades.armor * 0.18;
    this.health -= amount / armorBonus;
    this.damage = Math.min(1, this.damage + amount / 40);
    this.chaseCam.addShake(Math.min(0.7, amount / 30));
    this.effects.flashScreen(Math.min(0.3, amount / 60), 0xff3b5c);
    if (this.health <= 0) this._onWasted();
  }

  _onWasted() {
    if (this.wastedCooldown > this.time - 8) return;
    this.wastedCooldown = this.time;
    this.health = 100;
    this.audio.playSfx('powerdown');
    this.hud.showBanner('WASTED', '在霓虹中湮灭', '医疗费已扣除', 3);
    this.effects.flashScreen(0.8, 0xff3b5c);
    const fee = Math.min(500, Math.round(this.cash * 0.1));
    this.cash = Math.max(0, this.cash - fee);
    this.hud.setCash(this.cash);
    if (this.missions.active) this.missions.cancelMission();
    this.police.clearWanted();
    setTimeout(() => {
      this._teleportToSafe();
    }, 900);
    this.saveProgress();
  }

  // ------------------------------------------------------------ 交互
  interact() {
    if (this.state !== 'playing') return;
    const prompt = this.missions.getNearbyPrompt(this.rider);
    if (this.rider.mode === 'bike' && prompt?.kind === 'shop') {
      this.openGarage();
      return;
    }
    if (this.rider.mode === 'bike' && prompt?.kind === 'mission') {
      if (this.missions.startMission(prompt.type)) {
        this.audio.playSfx('uiClick');
      } else if (this.missions.pending) {
        this.hud.toast(this.missions.pending.text, 'warn');
      }
      return;
    }
    if (this.rider.mode === 'bike') {
      // 下车
      this.parkedBike = { x: this.rider.pos.x, z: this.rider.pos.z, yaw: this.rider.yaw };
      this.rider.dismount();
      this.rider.reset(this.rider.pos.x, this.rider.pos.z, this.rider.yaw);
      this.rider.mode = 'foot';
      this.audio.playSfx('uiClick');
      this.hud.toast('已下车 · 按 F 回到车上');
      return;
    }
    // 步行中靠近车 → 上车；离太远 → 远程召唤摩托到身边（永不软锁）
    if (!this.parkedBike) this.parkedBike = { x: this.rider.pos.x, z: this.rider.pos.z, yaw: this.rider.yaw };
    const d = Math.hypot(this.rider.pos.x - this.parkedBike.x, this.rider.pos.z - this.parkedBike.z);
    if (d < 4.5) {
      this.rider.teleportToBike(this.parkedBike.x, this.parkedBike.z, this.parkedBike.yaw);
      this.audio.playSfx('uiClick');
      this.hud.toast('上车 · 出发！');
      return;
    }
    // 召唤：把车召到玩家身侧（带一小段冷却，避免连点刷位）
    if (this.summonCooldown > this.time - 1.5) {
      this.hud.toast('摩托正在赶来…', 'warn');
      return;
    }
    this.summonCooldown = this.time;
    const side = 2.2;
    const sx = Math.cos(this.rider.yaw) * side;
    const sz = -Math.sin(this.rider.yaw) * side;
    const spawn = { x: this.rider.pos.x + sx, z: this.rider.pos.z + sz };
    this.city.resolveCollision(spawn, 1.2);
    this.parkedBike = { x: spawn.x, z: spawn.z, yaw: this.rider.yaw };
    this.rider.teleportToBike(spawn.x, spawn.z, this.rider.yaw);
    this.audio.playSfx('engineStart');
    this.effects.burst(spawn.x, 1, spawn.z, 20, { color: 0x5ee7ff, speed: 6, life: 0.5, spread: 0.9 });
    this.hud.toast('摩托已召来 · 上车！', 'good');
  }

  horn() {
    this.audio.playSfx('horn');
    // 附近行人被惊动（视觉上：小范围涟漪）
    this.effects.burst(this.rider.pos.x, 1.5, this.rider.pos.z, 6, { color: 0x9fefff, speed: 2, life: 0.4 });
  }

  cameraCycle() {
    const cam = this.chaseCam;
    cam.distance = cam.distance > 10 ? 8.4 : cam.distance > 6 ? 12.5 : 8.4;
    this.hud.toast('镜头距离：' + cam.distance.toFixed(1) + 'm');
  }

  teleportRandom() {
    const p = this.city.randomRoadPoint(Math.random);
    this.rider.reset(p.x, p.z, p.dir);
    this.chaseCam.pos.set(p.x, 8, p.z + 10);
  }

  // ------------------------------------------------------------ 车库
  openGarage() {
    this.state = 'garage';
    this.hud.showGarage(this._upgradeList(), this.cash, (id) => this._buyUpgrade(id));
    this.audio.playSfx('uiClick');
    this.input.exitLock();
  }

  closeGarage() {
    this.hud.hideGarage();
    if (this.state === 'garage') this.state = 'playing';
    this.audio.playSfx('uiClick');
  }

  _upgradeList() {
    const defs = [
      { id: 'engine', icon: '⚡', name: '引擎核心', desc: '提高极速与加速', max: 4 },
      { id: 'grip', icon: '◈', name: '磁悬浮抓地', desc: '改善过弯与漂移控制', max: 4 },
      { id: 'nitro', icon: '⛽', name: '氮气增压', desc: '氮气更强、回充更快', max: 4 },
      { id: 'armor', icon: '❖', name: '装甲外壳', desc: '减少受到的伤害', max: 4 },
    ];
    return defs.map((d) => ({
      ...d, level: this.upgrades[d.id] || 0,
      cost: Math.round(260 * Math.pow(1.75, this.upgrades[d.id] || 0)),
    }));
  }

  _buyUpgrade(id) {
    const u = this._upgradeList().find((x) => x.id === id);
    if (!u || u.level >= u.max || this.cash < u.cost) return;
    this.cash -= u.cost;
    this.upgrades[id] = (this.upgrades[id] || 0) + 1;
    this.hud.setCash(this.cash);
    this.audio.playSfx('cash');
    this.hud.toast(`<b>${u.name}</b> 升级至 Lv.${this.upgrades[id]}`, 'good');
    this.hud.showGarage(this._upgradeList(), this.cash, (i) => this._buyUpgrade(i));
    this.saveProgress();
  }

  // ------------------------------------------------------------ 暂停/重开/存档
  togglePause(on) {
    if (on && this.state === 'playing') {
      this.state = 'paused';
      this.hud.showPause(true);
      this.audio.suspend();
      this.input.exitLock();
    } else if (!on && this.state === 'paused') {
      this.state = 'playing';
      this.hud.showPause(false);
      this.audio.resumeAll();
      this.lastTime = performance.now();
    }
  }

  restartRun() {
    this.cash = CFG.economy.startCash;
    this.health = 100;
    this.upgrades = { engine: 0, grip: 0, nitro: 0, armor: 0 };
    this.missionStats = { deliveries: 0, races: 0, escapes: 0 };
    this.missions.cancelMission();
    this.police.clearWanted();
    this.missions.collectedCount = 0;
    this.missions.collectibles.forEach((c) => { c.taken = false; c.mesh.visible = true; });
    this.missions.pickups.forEach((p) => { p.taken = false; p.mesh.visible = true; });
    this._teleportToSafe();
    this.hud.setCash(this.cash);
    this.hud.setFish(0, this.missions.totalCollectibles);
    this.state = 'playing';
    this.hud.showPause(false);
    this.audio.resumeAll();
    this.lastTime = performance.now();
    this.hud.toast('新的夜晚开始了', 'good');
  }

  _loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return {};
      return JSON.parse(raw) || {};
    } catch (e) { return {}; }
  }

  saveProgress() {
    try {
      const data = {
        cash: this.cash,
        upgrades: this.upgrades,
        fish: Array.from(this.collectedFish),
        settings: this.settings,
        stats: this.missionStats,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch (e) { /* 隐私模式忽略 */ }
  }

  saveSettings() { this.saveProgress(); }

  _resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const pr = Math.min(window.devicePixelRatio || 1, this.quality.pixelRatioMax);
    this.renderer.setPixelRatio(pr);
    this.postfx.setSize(w, h);
    if (this.hud) this.hud.resizeMap();
  }

  // FPS 与调试信息
  stats() {
    return {
      fps: this.lastFps || Math.round(this.fps || 0),
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      state: this.state,
      pos: { x: this.rider.pos.x.toFixed(1), z: this.rider.pos.z.toFixed(1) },
      speed: Math.round(Math.abs(this.rider.speed) * 3.6),
      wanted: this.police.level,
      cash: this.cash,
      mission: this.missions.active?.type || null,
      collectibles: `${this.missions.collectedCount}/${this.missions.totalCollectibles}`,
    };
  }
}
