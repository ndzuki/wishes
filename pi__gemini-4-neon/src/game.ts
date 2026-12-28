import * as THREE from 'three';
import { SoundDeck } from './audio';
import {
  ActivePowerups,
  DIFFICULTIES,
  DifficultyId,
  DifficultyProfile,
  LANE_X,
  RunStats,
  STAGES,
  StageDefinition,
} from './config';
import { TrackDirector } from './obstacles';
import { PelicanRiderRig } from './pelican';
import { BiomeStageWorld } from './world';

export type GameModeState = 'menu' | 'playing' | 'paused' | 'stage-clear' | 'game-over' | 'campaign-victory';

export interface GameCallbacks {
  onHudUpdate: (stats: RunStats) => void;
  onStateChange: (state: GameModeState, stats: RunStats) => void;
  onBanner: (sub: string, title: string, desc: string) => void;
  onFlashEffect: (kind: 'hit' | 'boost' | 'clear') => void;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

/**
 * 鹈鹕飞轮 3D 主引擎：
 * 统筹 Three.js 场景、光照切换、鹈鹕骑手物理运动、车顶着陆与斜坡抬升、障碍碰撞、粒子反馈与多关卡流程。
 */
export class PelicanRunnerEngine {
  private readonly mountEl: HTMLElement;
  private readonly callbacks: GameCallbacks;
  public readonly sound = new SoundDeck();

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;

  private readonly ambientLight: THREE.AmbientLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunLight: THREE.DirectionalLight;

  private readonly world: BiomeStageWorld;
  private readonly director = new TrackDirector();
  private readonly rider = new PelicanRiderRig();

  private readonly bursts: BurstParticle[] = [];
  private readonly burstGeom = new THREE.SphereGeometry(0.16, 6, 6);

  // 玩法状态
  private state: GameModeState = 'menu';
  private diff: DifficultyProfile = DIFFICULTIES[1];
  private stageIndex = 0;
  private endless = false;

  // 骑手物理变量
  private targetLane = 1;
  private currentX = 0;
  private currentY = 0;
  private velocityY = 0;
  private jumpsUsed = 0;
  private duckTimer = 0;
  private invulnTimer = 0;
  private shieldVisualTimer = 0;
  private comboTimer = 0;
  private shakeTimer = 0;
  private shakeStrength = 0;
  private elapsed = 0;
  private lastFrameTs = 0;
  private rafId = 0;

  // 统计与道具
  private score = 0;
  private distance = 0;
  private stageDistance = 0;
  private coins = 0;
  private combo = 1;
  private maxCombo = 1;
  private hearts = 2;
  private maxHearts = 2;
  private powerups: ActivePowerups = { magnet: 0, boost: 0 };

  constructor(mountEl: HTMLElement, callbacks: GameCallbacks) {
    this.mountEl = mountEl;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(mountEl.clientWidth || window.innerWidth, mountEl.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    mountEl.appendChild(this.renderer.domElement);

    const aspect = (mountEl.clientWidth || window.innerWidth) / Math.max(1, mountEl.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.2, 360);
    this.camera.position.set(0, 5.4, 10.2);

    // 三点光照系统（随关卡实时换色）
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    this.hemiLight = new THREE.HemisphereLight(0x87ceeb, 0x225544, 0.8);
    this.sunLight = new THREE.DirectionalLight(0xfff4d6, 1.4);
    this.sunLight.position.set(14, 28, 16);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 95;
    this.sunLight.shadow.camera.left = -22;
    this.sunLight.shadow.camera.right = 22;
    this.sunLight.shadow.camera.top = 24;
    this.sunLight.shadow.camera.bottom = -22;
    this.scene.add(this.ambientLight, this.hemiLight, this.sunLight);

    const initStage = STAGES[0];
    this.world = new BiomeStageWorld(initStage);
    this.scene.add(this.world.group);
    this.scene.add(this.director.root);
    this.scene.add(this.rider.root);

    this.applyStageLighting(initStage);
    window.addEventListener('resize', this.handleResize);

    this.lastFrameTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public getStage(): StageDefinition {
    return STAGES[this.stageIndex];
  }

  public getDifficulty(): DifficultyProfile {
    return this.diff;
  }

  public getState(): GameModeState {
    return this.state;
  }

  public getStats(): RunStats {
    const stage = this.getStage();
    const stageGoal = Math.round(stage.baseGoalMeters * this.diff.goalScale);
    return {
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      stageDistance: Math.floor(this.stageDistance),
      stageGoal,
      coins: this.coins,
      combo: this.combo,
      maxCombo: this.maxCombo,
      hearts: this.hearts,
      maxHearts: this.maxHearts,
      stageIndex: this.stageIndex,
      speed: this.computeSpeed(),
      endless: this.endless,
      powerups: { ...this.powerups },
    };
  }

  /** 在主菜单实时切换预览场景，让玩家即时感受五个完全不同的世界 */
  public previewStage(index: number): void {
    const clamped = ((index % STAGES.length) + STAGES.length) % STAGES.length;
    this.stageIndex = clamped;
    const stage = STAGES[clamped];
    this.world.applyStage(stage);
    this.applyStageLighting(stage);
    if (this.state === 'menu') {
      this.director.clearAll();
    }
  }

  public setDifficulty(id: DifficultyId): void {
    const found = DIFFICULTIES.find((d) => d.id === id);
    if (found) this.diff = found;
  }

  public startRun(options: { stageIndex: number; difficultyId: DifficultyId; endless: boolean }): void {
    this.setDifficulty(options.difficultyId);
    this.stageIndex = ((options.stageIndex % STAGES.length) + STAGES.length) % STAGES.length;
    this.endless = options.endless;

    const stage = this.getStage();
    this.world.applyStage(stage);
    this.applyStageLighting(stage);
    this.director.reset();
    this.clearBursts();

    this.targetLane = 1;
    this.currentX = 0;
    this.currentY = 0;
    this.velocityY = 0;
    this.jumpsUsed = 0;
    this.duckTimer = 0;
    this.invulnTimer = 0;
    this.shieldVisualTimer = 0;
    this.comboTimer = 0;
    this.shakeTimer = 0;

    this.score = 0;
    this.distance = 0;
    this.stageDistance = 0;
    this.coins = 0;
    this.combo = 1;
    this.maxCombo = 1;
    this.hearts = this.diff.hearts;
    this.maxHearts = this.diff.hearts;
    this.powerups = { magnet: 0, boost: 0 };

    this.state = 'playing';
    this.callbacks.onStateChange(this.state, this.getStats());
    this.callbacks.onBanner(
      `${stage.code} · ${this.diff.name}`,
      stage.name,
      this.endless ? '无尽巡游模式 · 跨越五境持续提速' : stage.subtitle,
    );
    this.callbacks.onHudUpdate(this.getStats());
  }

  /** 进入战役模式的下一关，保留累计得分和连击记录，补满护盾 */
  public startNextCampaignStage(): void {
    if (this.stageIndex + 1 >= STAGES.length) {
      this.returnToMenu();
      return;
    }
    this.stageIndex += 1;
    const stage = this.getStage();
    this.world.applyStage(stage);
    this.applyStageLighting(stage);
    this.director.reset();
    this.clearBursts();

    this.targetLane = 1;
    this.currentX = 0;
    this.currentY = 0;
    this.velocityY = 0;
    this.jumpsUsed = 0;
    this.duckTimer = 0;
    this.invulnTimer = 1.2;
    this.stageDistance = 0;
    this.hearts = this.diff.hearts;
    this.maxHearts = this.diff.hearts;
    this.powerups = { magnet: 0, boost: 0 };

    this.state = 'playing';
    this.callbacks.onStateChange(this.state, this.getStats());
    this.callbacks.onBanner(`${stage.code} · ${this.diff.name}`, stage.name, stage.subtitle);
    this.callbacks.onHudUpdate(this.getStats());
  }

  public togglePause(): void {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.callbacks.onStateChange(this.state, this.getStats());
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.lastFrameTs = performance.now();
      this.callbacks.onStateChange(this.state, this.getStats());
    }
  }

  public returnToMenu(): void {
    this.state = 'menu';
    this.director.clearAll();
    this.clearBursts();
    this.targetLane = 1;
    this.currentX = 0;
    this.currentY = 0;
    this.velocityY = 0;
    this.duckTimer = 0;
    this.invulnTimer = 0;
    this.powerups = { magnet: 0, boost: 0 };
    this.callbacks.onStateChange(this.state, this.getStats());
  }

  // ------------------ 玩家控制接口 ------------------

  public moveLane(delta: -1 | 1): void {
    if (this.state !== 'playing') return;
    const next = THREE.MathUtils.clamp(this.targetLane + delta, 0, 2);
    if (next !== this.targetLane) {
      this.targetLane = next;
      this.sound.playLaneShift();
    }
  }

  public jump(): void {
    if (this.state !== 'playing') return;
    if (this.jumpsUsed < 2) {
      const isDouble = this.jumpsUsed === 1;
      this.velocityY = isDouble ? 13.6 : 15.2;
      this.jumpsUsed += 1;
      this.duckTimer = 0;
      this.sound.playJump(isDouble);
      this.spawnBurst(new THREE.Vector3(this.currentX, this.currentY + 0.3, 0.3), isDouble ? 0x38bdf8 : 0xfef08a, 8);
    }
  }

  public duckOrSlam(): void {
    if (this.state !== 'playing') return;
    if (this.currentY > 0.2) {
      // 空中高速俯冲落地（地铁跑酷精髓操作）
      this.velocityY = Math.min(this.velocityY, -28);
    }
    this.duckTimer = 0.72;
    this.sound.playDuck();
  }

  // ------------------ 内部物理与循环 ------------------

  private applyStageLighting(stage: StageDefinition): void {
    this.scene.fog = new THREE.Fog(stage.fogColor, stage.fogNear, stage.fogFar);
    this.scene.background = new THREE.Color(stage.fogColor);
    this.ambientLight.color.setHex(stage.ambientColor);
    this.ambientLight.intensity = stage.ambientIntensity;
    this.hemiLight.color.setHex(stage.hemiSky);
    this.hemiLight.groundColor.setHex(stage.hemiGround);
    this.hemiLight.intensity = stage.hemiIntensity;
    this.sunLight.color.setHex(stage.sunColor);
    this.sunLight.intensity = stage.sunIntensity;
  }

  private computeSpeed(): number {
    const stage = this.getStage();
    const ramp = (this.distance / 100) * this.diff.speedRampPer100m;
    const base = Math.min(this.diff.maxSpeed + stage.speedOffset * 0.6, this.diff.baseSpeed + stage.speedOffset + ramp);
    return this.powerups.boost > 0 ? base * 1.48 : base;
  }

  private readonly loop = (now: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const rawDt = (now - this.lastFrameTs) / 1000;
    this.lastFrameTs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsed += dt;

    if (this.state === 'menu') {
      this.updateMenuShowcase(dt);
    } else if (this.state === 'playing') {
      this.updateGameplay(dt);
    } else {
      // 暂停或结算界面时只维持轻微动画与粒子收尾
      this.updateBursts(dt);
    }

    this.renderer.render(this.scene, this.camera);
  };

  private updateMenuShowcase(dt: number): void {
    const previewSpeed = 16;
    this.world.update(dt, previewSpeed, this.elapsed);

    // 鹈鹕在主菜单场景中悠闲左右巡游
    const cruiseX = Math.sin(this.elapsed * 0.55) * 1.6;
    const tilt = Math.cos(this.elapsed * 0.55) * 0.6;
    this.rider.root.position.set(cruiseX, 0, 0);
    this.rider.update({
      dt,
      speed: previewSpeed,
      laneTilt: tilt,
      isAirborne: false,
      vy: 0,
      isDucking: false,
      isBoosting: false,
      hasShieldGlow: false,
      invincibleFlash: false,
      elapsed: this.elapsed,
    });

    // 电影感斜前方环视机位，清晰展示鹈鹕正面/侧前造型与背后广阔地貌
    const camX = Math.sin(this.elapsed * 0.35) * 2.4 + cruiseX * 0.4;
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 56, dt * 4);
    this.camera.updateProjectionMatrix();
    this.camera.position.set(camX, 3.9 + Math.sin(this.elapsed * 0.6) * 0.25, 8.8);
    this.camera.lookAt(cruiseX * 0.5, 1.5, -14);
  }

  private updateGameplay(dt: number): void {
    const stage = this.getStage();
    const speed = this.computeSpeed();

    // 道具与状态计时衰减
    if (this.powerups.magnet > 0) this.powerups.magnet = Math.max(0, this.powerups.magnet - dt);
    if (this.powerups.boost > 0) this.powerups.boost = Math.max(0, this.powerups.boost - dt);
    if (this.duckTimer > 0) this.duckTimer = Math.max(0, this.duckTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.shieldVisualTimer > 0) this.shieldVisualTimer = Math.max(0, this.shieldVisualTimer - dt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }

    // 推进里程与基础得分
    const deltaDist = speed * dt;
    this.distance += deltaDist;
    this.stageDistance += deltaDist;
    this.score += deltaDist * 2.4 * this.diff.scoreMultiplier * (1 + (this.combo - 1) * 0.12);

    // 推进场景与障碍物
    this.world.update(dt, speed, this.elapsed);
    this.director.update(dt, speed, stage, this.diff, this.elapsed);

    // 水平变道平滑插值
    const targetX = LANE_X[this.targetLane];
    const prevX = this.currentX;
    this.currentX = THREE.MathUtils.lerp(this.currentX, targetX, Math.min(1, dt * 15));
    const laneVel = (this.currentX - prevX) / dt;

    // 垂直重力与地面/车厢顶/斜坡支承计算
    const supportY = this.computeSupportHeight();
    const gravity = -38;
    this.velocityY += gravity * dt;
    this.currentY += this.velocityY * dt;

    if (this.currentY <= supportY) {
      this.currentY = supportY;
      this.velocityY = 0;
      this.jumpsUsed = 0;
    }

    // 同步鹈鹕姿态
    this.rider.root.position.set(this.currentX, this.currentY, 0);
    this.rider.update({
      dt,
      speed,
      laneTilt: laneVel * 0.12,
      isAirborne: this.currentY > supportY + 0.08,
      vy: this.velocityY,
      isDucking: this.duckTimer > 0,
      isBoosting: this.powerups.boost > 0,
      hasShieldGlow: this.shieldVisualTimer > 0,
      invincibleFlash: this.invulnTimer > 0,
      elapsed: this.elapsed,
    });

    // 碰撞、收集金币与道具检测
    this.checkCoins(dt);
    this.checkPowerups();
    this.checkObstacles();
    if (this.state !== 'playing') return;
    this.updateBursts(dt);

    // 追踪镜头：略微抬高并微斜视角，既让鹈鹕骑车姿态清晰立体，又能远眺三轨来车与风光
    const targetFov = this.powerups.boost > 0 ? 73 : 58 + Math.min(8, (speed - 24) * 0.22);
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 6));
    this.camera.updateProjectionMatrix();

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0) {
      const mag = (this.shakeTimer / 0.35) * this.shakeStrength;
      shakeX = (Math.random() - 0.5) * mag;
      shakeY = (Math.random() - 0.5) * mag;
    }
    const desiredCamX = this.currentX * 0.65 + 0.35 + shakeX;
    const desiredCamY = 4.55 + this.currentY * 0.68 + shakeY;
    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, desiredCamX, Math.min(1, dt * 8));
    this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, desiredCamY, Math.min(1, dt * 8));
    this.camera.position.z = 8.4;
    this.camera.lookAt(this.currentX * 0.45, this.currentY + 1.5, -18);

    // 关卡里程目标判定
    const stageGoal = Math.round(stage.baseGoalMeters * this.diff.goalScale);
    if (this.stageDistance >= stageGoal) {
      this.handleStageGoalReached();
    }

    this.callbacks.onHudUpdate(this.getStats());
  }

  /** 计算骑手脚下可站立的高度（地面 0，或正在行驶的斜坡 / 列车车顶） */
  private computeSupportHeight(): number {
    let support = 0;
    for (const o of this.director.obstacles) {
      if (o.hitConsumed || !o.walkableTop) continue;
      if (Math.abs(this.currentX - LANE_X[o.lane]) > 1.25) continue;

      const halfLen = o.length / 2;
      const frontZ = o.z + halfLen;
      const backZ = o.z - halfLen;

      // 情况 1：在引导斜坡范围内，平滑抬升至车厢顶（放宽高速/掉帧抬升容差，避免穿坡撞车）
      if (o.rampLength > 0) {
        const rampStartZ = frontZ + o.rampLength;
        if (0 <= rampStartZ + 0.6 && 0 >= frontZ - 0.35) {
          const t = THREE.MathUtils.clamp((rampStartZ - 0) / o.rampLength, 0, 1);
          const rampY = t * o.maxY;
          if (this.currentY >= rampY - 2.4 || rampY <= 2.2) {
            support = Math.max(support, rampY);
          }
        }
      }

      // 情况 2：已经在车厢顶范围且脚底高度接近车顶（Z/Y 容差覆盖碰撞盒边界，防止边缘误判撞车）
      if (0 <= frontZ + 0.85 && 0 >= backZ - 0.65) {
        if (this.currentY >= o.maxY - 0.85) {
          support = Math.max(support, o.maxY);
        }
      }
    }
    return support;
  }

  private checkCoins(dt: number): void {
    const magnetOn = this.powerups.magnet > 0;
    const riderCenter = new THREE.Vector3(this.currentX, this.currentY + 1.15, 0);

    for (const c of this.director.coins) {
      if (c.collected) continue;
      if (magnetOn && Math.abs(c.z) < 16) {
        c.x = THREE.MathUtils.lerp(c.x, riderCenter.x, Math.min(1, dt * 13));
        c.y = THREE.MathUtils.lerp(c.y, riderCenter.y, Math.min(1, dt * 13));
        c.z = THREE.MathUtils.lerp(c.z, 0, Math.min(1, dt * 10));
      }
      const dx = c.x - riderCenter.x;
      const dy = c.y - riderCenter.y;
      const dz = c.z;
      if (dx * dx + dy * dy + dz * dz < 1.85 * 1.85) {
        c.collected = true;
        this.coins += 1;
        this.combo = Math.min(15, this.combo + 1);
        this.maxCombo = Math.max(this.maxCombo, this.combo);
        this.comboTimer = 2.8;
        this.score += 18 * this.diff.scoreMultiplier * (1 + (this.combo - 1) * 0.15);
        this.sound.playCoin(this.combo - 1);
        this.spawnBurst(new THREE.Vector3(c.x, c.y, 0), 0xfacc15, 5);
      }
    }
  }

  private checkPowerups(): void {
    for (const p of this.director.powerups) {
      if (p.collected) continue;
      const dx = LANE_X[p.lane] - this.currentX;
      const dy = p.y - (this.currentY + 1.15);
      const dz = p.z;
      if (dx * dx + dy * dy + dz * dz < 2.0 * 2.0) {
        p.collected = true;
        this.sound.playPowerup();
        if (p.kind === 'magnet') {
          this.powerups.magnet = 9.0;
          this.callbacks.onBanner('POWER UP', '鲜鱼磁力场', '自动吸附三车道沿途鲜鱼金币');
        } else if (p.kind === 'boost') {
          this.powerups.boost = 5.2;
          this.callbacks.onFlashEffect('boost');
          this.callbacks.onBanner('TURBO BOOST', '火箭涡轮冲刺', '极速无敌撞飞前方障碍！');
        } else {
          this.hearts = Math.min(this.maxHearts + 1, this.hearts + 1);
          this.shieldVisualTimer = 3.2;
          this.callbacks.onBanner('SHIELD +1', '羽毛护盾充能', '获得额外一次碰撞抵挡机会');
        }
        this.spawnBurst(new THREE.Vector3(LANE_X[p.lane], p.y, 0), 0x38bdf8, 14);
      }
    }
  }

  private checkObstacles(): void {
    const riderHeight = this.duckTimer > 0 ? 1.25 : 2.15;
    const riderMinY = this.currentY + 0.08;
    const riderMaxY = this.currentY + riderHeight;
    const riderHalfZ = 0.72;

    for (let i = this.director.obstacles.length - 1; i >= 0; i--) {
      const o = this.director.obstacles[i];
      if (o.hitConsumed) continue;
      if (Math.abs(this.currentX - LANE_X[o.lane]) > 1.08) continue;

      const halfLen = o.length / 2;
      const frontZ = o.z + halfLen;
      const backZ = o.z - halfLen;
      if (frontZ < -riderHalfZ || backZ > riderHalfZ) continue;

      // 如果正在安全骑行在车顶或斜坡上，不算碰撞（与 computeSupportHeight 容差保持一致）
      if (o.walkableTop && this.currentY >= o.maxY - 0.85) continue;

      // 垂直方向重叠判断
      const verticalOverlap = riderMaxY > o.minY + 0.12 && riderMinY < o.maxY - 0.14;
      if (!verticalOverlap) continue;

      // 涡轮冲刺状态：直接撞飞障碍并加分！
      if (this.powerups.boost > 0) {
        o.hitConsumed = true;
        this.score += 120 * this.diff.scoreMultiplier;
        this.shakeTimer = 0.22;
        this.shakeStrength = 0.45;
        this.spawnBurst(new THREE.Vector3(LANE_X[o.lane], 1.4, o.z), 0xf97316, 18);
        o.mesh.visible = false;
        continue;
      }

      if (this.invulnTimer > 0) continue;

      // 正常撞击判定
      o.hitConsumed = true;
      this.hearts -= 1;
      this.combo = 1;
      this.shakeTimer = 0.35;
      this.shakeStrength = 0.85;
      this.callbacks.onFlashEffect('hit');
      this.spawnBurst(new THREE.Vector3(this.currentX, this.currentY + 1.2, 0), 0xef4444, 20);

      if (this.hearts <= 0) {
        this.sound.playHit(true);
        this.state = 'game-over';
        this.callbacks.onStateChange(this.state, this.getStats());
        return;
      } else {
        this.sound.playHit(false);
        this.invulnTimer = 1.85;
        o.mesh.visible = false;
      }
    }
  }

  private handleStageGoalReached(): void {
    this.sound.playStageClear();
    this.callbacks.onFlashEffect('clear');
    this.score += 500 * this.diff.scoreMultiplier;

    if (this.endless) {
      // 无尽巡游模式：直接无缝切换至下一风景地貌继续跑！
      this.stageIndex = (this.stageIndex + 1) % STAGES.length;
      this.stageDistance = 0;
      const nextStage = this.getStage();
      this.world.applyStage(nextStage);
      this.applyStageLighting(nextStage);
      this.director.reset();
      this.invulnTimer = 1.6;
      this.callbacks.onBanner(
        `NEXT BIOME · ${nextStage.code}`,
        nextStage.name,
        nextStage.subtitle,
      );
      return;
    }

    // 战役模式：第 5 关终点为全通，其余关卡弹出冲线结算可进下一站
    if (this.stageIndex >= STAGES.length - 1) {
      this.state = 'campaign-victory';
    } else {
      this.state = 'stage-clear';
    }
    this.callbacks.onStateChange(this.state, this.getStats());
  }

  private spawnBurst(origin: THREE.Vector3, colorHex: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.burstGeom, mat);
      mesh.position.copy(origin);
      this.scene.add(mesh);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 9,
        Math.random() * 7 + 1.5,
        (Math.random() - 0.5) * 9,
      );
      this.bursts.push({ mesh, vel, life: 0.45, maxLife: 0.45 });
    }
  }

  private updateBursts(dt: number): void {
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.life -= dt;
      b.vel.y -= 18 * dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      const ratio = Math.max(0, b.life / b.maxLife);
      b.mesh.scale.setScalar(ratio);
      (b.mesh.material as THREE.MeshBasicMaterial).opacity = ratio;
      if (b.life <= 0) {
        this.scene.remove(b.mesh);
        (b.mesh.material as THREE.MeshBasicMaterial).dispose();
        this.bursts.splice(i, 1);
      }
    }
  }

  private clearBursts(): void {
    for (const b of this.bursts) {
      this.scene.remove(b.mesh);
      (b.mesh.material as THREE.MeshBasicMaterial).dispose();
    }
    this.bursts.length = 0;
  }

  private readonly handleResize = (): void => {
    const w = this.mountEl.clientWidth || window.innerWidth;
    const h = Math.max(1, this.mountEl.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
  }
}
