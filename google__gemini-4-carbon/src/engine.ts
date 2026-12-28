import * as THREE from 'three';
import {
  BikeSpec,
  BIKES,
  COP_PROFILE,
  RIVAL_ROSTER,
  RivalProfile,
  StageSpec,
  STAGES,
  WeaponKind,
  WEAPONS,
} from './types';
import { HighwayTrack, ROAD_HALF_WIDTH } from './track';
import {
  createFishPickupMesh,
  createPelicanBikeRig,
  createTrafficVehicle,
  PelicanBikeRig,
} from './models';
import { RoadSoundSynth } from './audio';

interface RiderActor {
  isPlayer: boolean;
  isCop: boolean;
  name: string;
  rig: PelicanBikeRig;
  s: number;
  lateral: number;
  lateralVel: number;
  speed: number;
  leanAngle: number;
  hp: number;
  maxHp: number;
  weapon: WeaponKind;
  weaponUses: number;
  weaponHand: -1 | 1;
  swingSide: -1 | 0 | 1;
  swingTimer: number;
  swingHitDone: boolean;
  kickSide: -1 | 0 | 1;
  kickTimer: number;
  kickHitDone: boolean;
  attackCooldown: number;
  crashTimer: number;
  crashJumpY: number;
  nitro: number; // 0 ~ 100
  nitroActive: boolean;
  aiTargetLat: number;
  aiAggro: number;
  aiSkill: number;
  finished: boolean;
}

interface TrafficCar {
  mesh: THREE.Group;
  s: number;
  lateral: number;
  speed: number; // 正为同向，负为逆向迎面来车
  halfLen: number;
  halfWid: number;
}

interface FishPickup {
  mesh: THREE.Group;
  s: number;
  lateral: number;
  collected: boolean;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  spin: number;
}

export interface RaceFinishSummary {
  rank: number;
  totalRiders: number;
  koCount: number;
  stealCount: number;
  bountyEarned: number;
  bustedByCop: boolean;
  stageName: string;
}

export class BeakRashEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly mainCam = new THREE.PerspectiveCamera(62, 16 / 9, 0.4, 520);
  private readonly rearCam = new THREE.PerspectiveCamera(58, 3.2, 0.4, 240);

  public readonly audio = new RoadSoundSynth();

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;

  private track: HighwayTrack | null = null;
  private player: RiderActor | null = null;
  private rivals: RiderActor[] = [];
  private cop: RiderActor | null = null;
  private traffic: TrafficCar[] = [];
  private fishPickups: FishPickup[] = [];
  private particles: BurstParticle[] = [];

  private currentStage: StageSpec = STAGES[0];
  private currentBike: BikeSpec = BIKES[0];

  public state: 'menu' | 'racing' | 'finished' = 'menu';
  public cash = 300;
  public ownedBikes = new Set<string>(['rust-anchor']);

  private koCount = 0;
  private stealCount = 0;
  private bonusCash = 0;
  private copSpawnCooldown = 9;
  private screenShake = 0;
  private bannerTimer = 0;

  private readonly keys = new Set<string>();
  private touchSteer = 0;
  private touchNitro = false;

  private onFinishCallback?: (summary: RaceFinishSummary) => void;

  // HUD DOM 引用缓存
  private readonly dom = {
    hudTop: document.getElementById('hud-top')!,
    arcadeDash: document.getElementById('arcade-dash')!,
    mirrorFrame: document.getElementById('mirror-frame')!,
    copLamp: document.getElementById('cop-alert-lamp')!,
    stageName: document.getElementById('hud-stage-name')!,
    rank: document.getElementById('hud-rank')!,
    dist: document.getElementById('hud-dist')!,
    cash: document.getElementById('hud-cash')!,
    banner: document.getElementById('center-banner')!,
    dmgFlash: document.getElementById('damage-flash')!,
    bikeName: document.getElementById('hud-bike-name')!,
    playerHp: document.getElementById('hud-player-hp')!,
    playerNitro: document.getElementById('hud-player-nitros')!,
    pouchHint: document.getElementById('hud-pouch-hint')!,
    speedNum: document.getElementById('hud-speed-num')!,
    gear: document.getElementById('hud-gear')!,
    progFill: document.getElementById('hud-progress-fill')!,
    progPin: document.getElementById('hud-progress-pin')!,
    weaponIcon: document.getElementById('hud-weapon-icon')!,
    weaponName: document.getElementById('hud-weapon-name')!,
    weaponDur: document.getElementById('hud-weapon-dur')!,
    rivalName: document.getElementById('hud-rival-name')!,
    rivalTag: document.getElementById('hud-rival-tag')!,
    rivalHp: document.getElementById('hud-rival-hp')!,
  };

  constructor(canvas: HTMLCanvasElement, onFinish: (summary: RaceFinishSummary) => void) {
    this.canvas = canvas;
    this.onFinishCallback = onFinish;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.autoClear = false;

    this.setupLighting();
    this.bindInputs();
    this.loadShowroomPreview(STAGES[0], BIKES[0]);

    window.addEventListener('resize', () => this.handleResize());
  }

  private setupLighting(): void {
    this.hemiLight = new THREE.HemisphereLight(0xffe7c2, 0x3a2b22, 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff0d4, 1.55);
    this.sunLight.position.set(40, 75, 35);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.scene.add(this.sunLight);
  }

  public loadShowroomPreview(stage: StageSpec, bike: BikeSpec): void {
    this.currentStage = stage;
    this.currentBike = bike;
    if (this.state === 'racing') return;

    this.clearWorldEntities();
    this.applyAtmosphere(stage);

    this.track = new HighwayTrack(stage);
    this.scene.add(this.track.root);

    // 菜单背景展示一辆动态怠速呼吸的暴走鹈鹕机车
    this.player = this.spawnRider(
      {
        name: '铁喙玩家',
        species: 'pelican',
        jacketColor: 0x1c2029,
        beakColor: 0xff9d1c,
        featherColor: 0xf7f3ea,
        bikeColor: bike.paintHex,
        weapon: 'marlin',
        aggression: 1,
        skill: 1,
      },
      true,
      false,
      28,
      0
    );
    this.player.rig.setWeaponVisual('marlin', 1);
    this.syncActorTransform(this.player);
  }

  public startRace(stage: StageSpec, bike: BikeSpec): void {
    this.audio.unlock();
    this.currentStage = stage;
    this.currentBike = bike;

    this.clearWorldEntities();
    this.applyAtmosphere(stage);

    this.track = new HighwayTrack(stage);
    this.scene.add(this.track.root);

    this.koCount = 0;
    this.stealCount = 0;
    this.bonusCash = 0;
    this.copSpawnCooldown = 10 / stage.copAggro;
    this.screenShake = 0;

    // 生成玩家鹈鹕（发车排在第 8 位最后排，一路打上去！）
    this.player = this.spawnRider(
      {
        name: '暴走鹈鹕本尊',
        species: 'pelican',
        jacketColor: 0x1e222b,
        beakColor: 0xff9914,
        featherColor: 0xf9f5ec,
        bikeColor: bike.paintHex,
        weapon: 'wing',
        aggression: 1,
        skill: 1,
      },
      true,
      false,
      12,
      -1.8
    );
    this.player.maxHp = bike.armor;
    this.player.hp = bike.armor;
    this.player.nitro = 45;

    // 生成 7 名恶棍飞鸟对手
    this.rivals = [];
    RIVAL_ROSTER.forEach((prof, idx) => {
      const startS = 26 + idx * 18;
      const startLat = ((idx % 3) - 1) * 3.4;
      const rival = this.spawnRider(prof, false, false, startS, startLat);
      this.rivals.push(rival);
    });

    this.spawnTrafficAndFish(stage);

    this.state = 'racing';
    this.dom.hudTop.classList.remove('hidden');
    this.dom.arcadeDash.classList.remove('hidden');
    this.dom.stageName.textContent = stage.name;
    this.dom.bikeName.textContent = bike.name;

    this.showBanner(`⚡ ${stage.name} · 铁喙开战！ ⚡`, 2.2);
    this.audio.playPelicanSquawk(true);
  }

  private spawnRider(
    prof: RivalProfile,
    isPlayer: boolean,
    isCop: boolean,
    s: number,
    lateral: number
  ): RiderActor {
    const rig = createPelicanBikeRig({
      featherColor: prof.featherColor,
      jacketColor: prof.jacketColor,
      beakColor: prof.beakColor,
      bikeColor: prof.bikeColor,
      trimColor: isPlayer ? this.currentBike.trimHex : 0xd8b45c,
      isCop,
      isPlayer,
    });
    rig.setWeaponVisual(prof.weapon, 1);
    this.scene.add(rig.root);

    const maxHp = isCop ? 155 : isPlayer ? this.currentBike.armor : 95;
    return {
      isPlayer,
      isCop,
      name: prof.name,
      rig,
      s,
      lateral,
      lateralVel: 0,
      speed: 14,
      leanAngle: 0,
      hp: maxHp,
      maxHp,
      weapon: prof.weapon,
      weaponUses: WEAPONS[prof.weapon].maxUses,
      weaponHand: 1,
      swingSide: 0,
      swingTimer: 0,
      swingHitDone: false,
      kickSide: 0,
      kickTimer: 0,
      kickHitDone: false,
      attackCooldown: 0,
      crashTimer: 0,
      crashJumpY: 0,
      nitro: isPlayer ? 45 : 30,
      nitroActive: false,
      aiTargetLat: lateral,
      aiAggro: prof.aggression,
      aiSkill: prof.skill,
      finished: false,
    };
  }

  private spawnTrafficAndFish(stage: StageSpec): void {
    this.traffic = [];
    this.fishPickups = [];

    const paintPalette = [0xd95338, 0x3b78b8, 0xe0a938, 0x4d8c57, 0x8b5b3c, 0xc7ccd4];
    const spacing = Math.max(58, Math.floor(95 / stage.trafficDensity));

    for (let s = 140; s < stage.length - 120; s += spacing) {
      const oncoming = Math.random() < 0.45;
      const isTruck = Math.random() < 0.36;
      const laneCenter = oncoming ? -4.6 : 4.6;
      const jitter = (Math.random() - 0.5) * 2.2;
      const color = paintPalette[Math.floor(Math.random() * paintPalette.length)];

      const mesh = createTrafficVehicle(isTruck, color, oncoming);
      this.scene.add(mesh);

      this.traffic.push({
        mesh,
        s,
        lateral: laneCenter + jitter,
        speed: oncoming ? -(22 + Math.random() * 10) : 24 + Math.random() * 12,
        halfLen: isTruck ? 3.5 : 2.2,
        halfWid: isTruck ? 1.25 : 1.05,
      });
    }

    // 公路上散落的鲜活银飞鱼（张大喉囊吞食补充氮气与体力）
    for (let s = 110; s < stage.length - 100; s += 135) {
      const lat = (Math.random() - 0.5) * (ROAD_HALF_WIDTH * 1.45);
      const mesh = createFishPickupMesh();
      this.scene.add(mesh);
      this.fishPickups.push({ mesh, s, lateral: lat, collected: false });
    }
  }

  private skyDome: THREE.Mesh | null = null;

  private applyAtmosphere(stage: StageSpec): void {
    this.scene.background = new THREE.Color(stage.skyHorizon);
    this.scene.fog = new THREE.FogExp2(stage.fogColor, 0.0029);
    this.hemiLight.color.setHex(stage.skyTop);
    this.hemiLight.groundColor.setHex(stage.groundColor);

    if (this.skyDome) {
      this.scene.remove(this.skyDome);
    }
    const skyGeo = new THREE.SphereGeometry(460, 20, 14);
    const pos = skyGeo.attributes.position;
    const cols: number[] = [];
    const topC = new THREE.Color(stage.skyTop);
    const horC = new THREE.Color(stage.skyHorizon);
    const tmpC = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const yRatio = THREE.MathUtils.clamp(pos.getY(i) / 260, 0, 1);
      tmpC.copy(horC).lerp(topC, Math.pow(yRatio, 0.65));
      cols.push(tmpC.r, tmpC.g, tmpC.b);
    }
    skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    this.skyDome = new THREE.Mesh(
      skyGeo,
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })
    );
    this.scene.add(this.skyDome);
  }

  private clearWorldEntities(): void {
    if (this.track) {
      this.scene.remove(this.track.root);
      this.track = null;
    }
    if (this.player) {
      this.scene.remove(this.player.rig.root);
      this.player = null;
    }
    for (const r of this.rivals) this.scene.remove(r.rig.root);
    this.rivals = [];
    if (this.cop) {
      this.scene.remove(this.cop.rig.root);
      this.cop = null;
    }
    for (const t of this.traffic) this.scene.remove(t.mesh);
    this.traffic = [];
    for (const f of this.fishPickups) this.scene.remove(f.mesh);
    this.fishPickups = [];
    for (const p of this.particles) this.scene.remove(p.mesh);
    this.particles = [];
  }

  public tick(dt: number): void {
    const clampedDt = Math.min(dt, 0.05);

    if (this.state === 'menu' || this.state === 'finished') {
      this.updateShowroomCamera(clampedDt);
      this.audio.updateLoop(clampedDt, false, 0, false, null);
      this.renderFrame(false);
      return;
    }

    this.updateRaceSimulation(clampedDt);
    this.renderFrame(true);
  }

  private updateShowroomCamera(dt: number): void {
    const t = performance.now() * 0.0007;
    if (this.player && this.track) {
      this.player.rig.updateAnimation(dt, 18, Math.sin(t * 2) * 0.12, 0.6, true, 0, 0, 0, 0, 0);
      const focus = this.player.rig.root.position;
      this.mainCam.position.set(
        focus.x + Math.sin(t) * 4.8,
        focus.y + 2.35,
        focus.z + Math.cos(t) * 4.8
      );
      this.mainCam.lookAt(focus.x, focus.y + 1.25, focus.z);
    }
  }

  private updateRaceSimulation(dt: number): void {
    const player = this.player!;
    const track = this.track!;

    // 横幅计时器
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.dom.banner.classList.add('hidden');
    }

    // 1. 玩家输入与机车动力学
    this.updatePlayerControl(player, dt);

    // 2. AI 恶棍骑手与铁喙巡警逻辑
    for (const rival of this.rivals) {
      this.updateAiRider(rival, player, dt);
    }
    this.updateCopSystem(player, dt);

    // 3. 全体骑手推进、武器攻击判定、障碍物碰撞
    const allRiders: RiderActor[] = [player, ...this.rivals];
    if (this.cop) allRiders.push(this.cop);

    for (const actor of allRiders) {
      this.advanceRiderPhysics(actor, allRiders, dt);
      this.syncActorTransform(actor);
    }

    // 4. 公路车流移动与碰撞
    this.updateTraffic(allRiders, dt);

    // 5. 飞鱼氮气道具拾取
    this.updateFishPickups(player, dt);

    // 6. 羽毛与金属火花粒子更新
    this.updateParticles(dt);

    // 7. 追尾动态摄像机 + 后视镜摄像机更新
    this.updateRaceCameras(player, track, dt);

    // 8. 引擎轰鸣与摇滚合成器更新
    const copDist = this.cop ? Math.abs(this.cop.s - player.s) : null;
    this.audio.updateLoop(
      dt,
      true,
      Math.min(1.2, player.speed / this.currentBike.topSpeed),
      player.nitroActive,
      copDist
    );

    // 9. 刷新街机仪表盘 HUD
    this.refreshHud(player, allRiders);

    // 10. 冲线判定
    if (player.s >= this.currentStage.length) {
      this.finishRace(false);
    }
  }

  private updatePlayerControl(p: RiderActor, dt: number): void {
    if (p.crashTimer > 0) {
      p.nitroActive = false;
      return;
    }

    const throttle =
      this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchSteer !== 0 || true
        ? !(this.keys.has('KeyS') || this.keys.has('ArrowDown'))
        : false;
    const braking = this.keys.has('KeyS') || this.keys.has('ArrowDown');

    let steer = this.touchSteer;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer += 1;
    steer = THREE.MathUtils.clamp(steer, -1, 1);

    // 喉囊喷氮冲刺
    const wantNitro = this.keys.has('Space') || this.keys.has('ShiftLeft') || this.touchNitro;
    if (wantNitro && p.nitro > 4) {
      p.nitroActive = true;
      p.nitro = Math.max(0, p.nitro - dt * 24);
    } else {
      p.nitroActive = false;
      p.nitro = Math.min(100, p.nitro + dt * 3.2);
    }

    // 路肩沙石减速惩罚
    const offRoad = Math.abs(p.lateral) > ROAD_HALF_WIDTH;
    let maxSpd = this.currentBike.topSpeed * (p.nitroActive ? 1.28 : 1.0);
    if (offRoad) maxSpd *= 0.66;

    if (braking) {
      p.speed = Math.max(12, p.speed - 52 * dt);
    } else if (throttle && p.speed < maxSpd) {
      const boost = p.nitroActive ? this.currentBike.accel * 1.75 : this.currentBike.accel;
      p.speed = Math.min(maxSpd, p.speed + boost * dt);
    } else if (p.speed > maxSpd) {
      p.speed = Math.max(maxSpd, p.speed - 28 * dt);
    }

    // 弯道离心外推力 + 转向压弯
    const smp = this.track!.sample(p.s);
    const nextSmp = this.track!.sample(p.s + 12);
    const curvature = (nextSmp.heading - smp.heading) / 12;
    const centrifugal = -curvature * p.speed * p.speed * 0.22;

    const targetLatVel = steer * this.currentBike.handling + centrifugal;
    p.lateralVel = THREE.MathUtils.lerp(p.lateralVel, targetLatVel, Math.min(1, dt * 8.5));
    p.leanAngle = THREE.MathUtils.lerp(p.leanAngle, -steer * 0.46, Math.min(1, dt * 10));
  }

  private updateAiRider(ai: RiderActor, player: RiderActor, dt: number): void {
    if (ai.crashTimer > 0) return;

    // 橡皮筋竞争平衡：落后玩家太多时提速追赶，领先太多时略微压速等待肉搏
    const deltaS = ai.s - player.s;
    let rubberBand = 1.0;
    if (deltaS < -65) rubberBand = 1.15;
    else if (deltaS > 95) rubberBand = 0.89;

    const targetTop = 67 * ai.aiSkill * rubberBand;
    if (ai.speed < targetTop) {
      ai.speed = Math.min(targetTop, ai.speed + 28 * dt);
    } else {
      ai.speed = Math.max(targetTop, ai.speed - 16 * dt);
    }

    // 靠近玩家且好战度高时，主动贴靠过来挥棒或飞踹！
    if (Math.abs(deltaS) < 16 && player.crashTimer <= 0) {
      const desiredGap = ai.lateral >= player.lateral ? 1.55 : -1.55;
      ai.aiTargetLat = THREE.MathUtils.clamp(
        player.lateral + desiredGap,
        -ROAD_HALF_WIDTH + 1.2,
        ROAD_HALF_WIDTH - 1.2
      );

      if (Math.abs(deltaS) < 3.0 && Math.abs(ai.lateral - player.lateral) < 3.1 && ai.attackCooldown <= 0) {
        if (Math.random() < ai.aiAggro * dt * 3.4) {
          const side: -1 | 1 = player.lateral < ai.lateral ? -1 : 1;
          if (Math.random() < 0.28) {
            this.triggerKick(ai, side);
          } else {
            this.triggerSwing(ai, side);
          }
        }
      }
    } else {
      // 躲避前方同车道慢车
      for (const car of this.traffic) {
        const dCar = car.s - ai.s;
        if (dCar > 0 && dCar < 36 && Math.abs(car.lateral - ai.lateral) < 2.4) {
          ai.aiTargetLat = car.lateral > 0 ? -4.5 : 4.5;
          break;
        }
      }
      ai.aiTargetLat = THREE.MathUtils.clamp(ai.aiTargetLat, -ROAD_HALF_WIDTH + 1.5, ROAD_HALF_WIDTH - 1.5);
    }

    const diff = ai.aiTargetLat - ai.lateral;
    ai.lateralVel = THREE.MathUtils.clamp(diff * 3.2, -16, 16);
    ai.leanAngle = THREE.MathUtils.lerp(ai.leanAngle, THREE.MathUtils.clamp(-ai.lateralVel * 0.03, -0.38, 0.38), dt * 7);
  }

  private updateCopSystem(player: RiderActor, dt: number): void {
    if (!this.cop) {
      this.copSpawnCooldown -= dt;
      if (this.copSpawnCooldown <= 0 && player.s > 260 && player.s < this.currentStage.length - 380) {
        // 从玩家后方 55 米拉响警笛高速杀出！
        this.cop = this.spawnRider(
          COP_PROFILE,
          false,
          true,
          Math.max(0, player.s - 55),
          THREE.MathUtils.clamp(-player.lateral * 0.6, -6, 6)
        );
        this.cop.speed = player.speed + 16;
        this.dom.copLamp.classList.remove('hidden');
        this.showBanner('🚨 铁喙巡警追缉！当心高压电警棍！ 🚨', 2.1);
      }
      return;
    }

    const cop = this.cop;
    if (cop.crashTimer > 0) return;

    // 巡警紧咬玩家并企图用电警棍把玩家抽下车
    const deltaS = cop.s - player.s;
    let targetSpd = this.currentBike.topSpeed * 1.04;
    if (deltaS < -4) targetSpd = Math.max(targetSpd, player.speed + 11);
    else if (deltaS > 5) targetSpd = Math.max(25, player.speed - 6);

    cop.speed = THREE.MathUtils.lerp(cop.speed, targetSpd, dt * 3.5);

    const sideSign = cop.lateral >= player.lateral ? 1 : -1;
    const targetLat = THREE.MathUtils.clamp(player.lateral + sideSign * 1.6, -ROAD_HALF_WIDTH + 1, ROAD_HALF_WIDTH - 1);
    cop.lateralVel = THREE.MathUtils.clamp((targetLat - cop.lateral) * 4.5, -20, 20);
    cop.leanAngle = THREE.MathUtils.clamp(-cop.lateralVel * 0.028, -0.42, 0.42);

    if (Math.abs(deltaS) < 2.8 && Math.abs(cop.lateral - player.lateral) < 2.9 && cop.attackCooldown <= 0) {
      const atkSide: -1 | 1 = player.lateral < cop.lateral ? -1 : 1;
      this.triggerSwing(cop, atkSide);
    }

    // 如果被玩家甩开超过 140 米，巡警放弃追击
    if (player.s - cop.s > 140) {
      this.scene.remove(cop.rig.root);
      this.cop = null;
      this.copSpawnCooldown = 16 / this.currentStage.copAggro;
      this.dom.copLamp.classList.add('hidden');
      this.bonusCash += 150;
      this.showBanner('💨 成功甩脱铁喙巡警！赏金 +$150', 1.8);
    }
  }

  private advanceRiderPhysics(actor: RiderActor, allRiders: RiderActor[], dt: number): void {
    if (actor.attackCooldown > 0) actor.attackCooldown -= dt;

    // 摔车翻滚与自动重回赛道状态
    if (actor.crashTimer > 0) {
      actor.crashTimer -= dt;
      actor.speed = Math.max(0, actor.speed - 45 * dt);
      actor.s += actor.speed * dt;
      actor.lateral += actor.lateralVel * dt;
      actor.lateralVel *= 0.92;
      actor.crashJumpY = Math.max(0, Math.sin((actor.crashTimer / 1.35) * Math.PI) * 2.1);

      if (actor.crashTimer <= 0) {
        actor.crashJumpY = 0;
        actor.hp = actor.maxHp;
        actor.lateral = THREE.MathUtils.clamp(actor.lateral, -ROAD_HALF_WIDTH + 2, ROAD_HALF_WIDTH - 2);
        actor.lateralVel = 0;
        actor.speed = 24;
      }
      return;
    }

    actor.s += actor.speed * dt;
    actor.lateral += actor.lateralVel * dt;
    actor.lateral = THREE.MathUtils.clamp(
      actor.lateral,
      -(ROAD_HALF_WIDTH + 3.2),
      ROAD_HALF_WIDTH + 3.2
    );

    // 挥击动作与打击判定帧
    if (actor.swingTimer > 0) {
      actor.swingTimer -= dt;
      const progress = 1 - actor.swingTimer / 0.34;
      if (!actor.swingHitDone && progress >= 0.42) {
        actor.swingHitDone = true;
        this.resolveMeleeStrike(actor, actor.swingSide as -1 | 1, allRiders);
      }
      if (actor.swingTimer <= 0) {
        actor.swingSide = 0;
      }
    }

    // 大蹼脚侧踹动作与碰撞帧
    if (actor.kickTimer > 0) {
      actor.kickTimer -= dt;
      const progress = 1 - actor.kickTimer / 0.32;
      if (!actor.kickHitDone && progress >= 0.38) {
        actor.kickHitDone = true;
        this.resolveSideKick(actor, actor.kickSide as -1 | 1, allRiders);
      }
      if (actor.kickTimer <= 0) {
        actor.kickSide = 0;
      }
    }

    // 车身并排挤压物理
    for (const other of allRiders) {
      if (other === actor || other.crashTimer > 0) continue;
      if (Math.abs(other.s - actor.s) < 2.1) {
        const latGap = actor.lateral - other.lateral;
        if (Math.abs(latGap) < 1.25) {
          const push = (latGap >= 0 ? 1 : -1) * (1.25 - Math.abs(latGap)) * 0.5;
          actor.lateral += push;
          other.lateral -= push;
        }
      }
    }

    // 路边仙人掌 / 巨石 / 油桶撞击判定（把对手踹上去可直接秒杀！）
    for (const obs of this.track!.obstacles) {
      if (Math.abs(obs.s - actor.s) < 1.65 && Math.abs(obs.lateral - actor.lateral) < obs.radius + 0.65) {
        this.triggerRiderWreck(actor, !actor.isPlayer, `撞碎在路旁障碍上！`);
        break;
      }
    }
  }

  private triggerSwing(actor: RiderActor, side: -1 | 1): void {
    if (actor.crashTimer > 0 || actor.attackCooldown > 0) return;
    const spec = WEAPONS[actor.weapon];
    actor.weaponHand = side;
    actor.rig.setWeaponVisual(actor.weapon, side);
    actor.swingSide = side;
    actor.swingTimer = 0.34;
    actor.swingHitDone = false;
    actor.attackCooldown = spec.cooldown;
    if (actor.isPlayer) this.audio.playSwing();
  }

  private triggerKick(actor: RiderActor, side: -1 | 1): void {
    if (actor.crashTimer > 0 || actor.attackCooldown > 0) return;
    actor.kickSide = side;
    actor.kickTimer = 0.32;
    actor.kickHitDone = false;
    actor.attackCooldown = 0.45;
    if (actor.isPlayer) this.audio.playSwing();
  }

  private resolveMeleeStrike(attacker: RiderActor, side: -1 | 1, allRiders: RiderActor[]): void {
    const wSpec = WEAPONS[attacker.weapon];

    for (const victim of allRiders) {
      if (victim === attacker || victim.crashTimer > 0) continue;
      const ds = Math.abs(victim.s - attacker.s);
      const dLat = (victim.lateral - attacker.lateral) * side;

      if (ds < 3.1 && dLat > -0.25 && dLat <= wSpec.reach + 0.45) {
        // 命中！爆出羽毛和火花
        victim.hp -= wSpec.damage;
        victim.lateralVel += side * wSpec.knockback;
        this.spawnImpactFeathers(victim, WEAPONS[attacker.weapon].color, 14);
        this.audio.playMeleeHit(attacker.weapon);

        if (attacker.isPlayer) {
          this.screenShake = 0.28;
          // 空手夺刃机制：玩家铁翼肉搏命中持械敌人时，有高概率一把夺过对方武器塞进喉囊！
          if (attacker.weapon === 'wing' && victim.weapon !== 'wing') {
            const stolen = victim.weapon;
            attacker.weapon = stolen;
            attacker.weaponUses = WEAPONS[stolen].maxUses;
            attacker.rig.setWeaponVisual(stolen, side);

            victim.weapon = 'wing';
            victim.rig.setWeaponVisual('wing', 1);

            this.stealCount++;
            this.bonusCash += 120;
            this.audio.playGulpFish();
            this.showBanner(`🦅 空手夺白刃！抢走【${WEAPONS[stolen].name}】+$120`, 1.9);
          }

          // 武器耐久消耗
          if (attacker.weapon !== 'wing' && attacker.weaponUses > 0) {
            attacker.weaponUses--;
            if (attacker.weaponUses <= 0) {
              attacker.weapon = 'wing';
              attacker.rig.setWeaponVisual('wing', side);
              this.showBanner('💥 兵器砸断了！切换铁翼掌击', 1.3);
            }
          }
        } else if (victim.isPlayer) {
          this.flashPlayerDamage();
        }

        if (victim.hp <= 0) {
          this.triggerRiderWreck(
            victim,
            attacker.isPlayer,
            attacker.isCop ? '🚨 被铁喙巡警电翻扣押！' : `💀 重击干翻【${victim.name}】！`
          );
        }
        break;
      }
    }
  }

  private resolveSideKick(attacker: RiderActor, side: -1 | 1, allRiders: RiderActor[]): void {
    const bikeKickBonus = attacker.isPlayer && this.currentBike.id === 'chrome-gull' ? 1.25 : 1.0;

    for (const victim of allRiders) {
      if (victim === attacker || victim.crashTimer > 0) continue;
      const ds = Math.abs(victim.s - attacker.s);
      const dLat = (victim.lateral - attacker.lateral) * side;

      if (ds < 2.95 && dLat > -0.2 && dLat <= 2.95) {
        victim.hp -= 22 * bikeKickBonus;
        // 暴力飞踹把对手横向猛踢滑向路肩仙人掌或逆向卡车！
        victim.lateralVel += side * 17.5 * bikeKickBonus;
        attacker.lateralVel -= side * 3.8;

        this.spawnImpactFeathers(victim, 0xffaa22, 16);
        this.audio.playKickImpact();

        if (attacker.isPlayer) {
          this.screenShake = 0.34;
          this.showBanner(`🥾 大蹼飞踹【${victim.name}】！`, 1.1);
        } else if (victim.isPlayer) {
          this.flashPlayerDamage();
        }

        if (victim.hp <= 0) {
          this.triggerRiderWreck(victim, attacker.isPlayer, `🥾 一脚踹飞【${victim.name}】！`);
        }
        break;
      }
    }
  }

  private triggerRiderWreck(victim: RiderActor, creditedToPlayer: boolean, bannerMsg: string): void {
    if (victim.crashTimer > 0) return;
    victim.crashTimer = 1.35;
    victim.hp = 0;
    victim.swingSide = 0;
    victim.kickSide = 0;

    this.spawnImpactFeathers(victim, 0xffffff, 26);
    this.audio.playPelicanSquawk(false);

    if (victim.isPlayer) {
      this.screenShake = 0.55;
      this.flashPlayerDamage();
      // 如果摔车时巡警就在身旁，判定被巡警开罚单扣赏金
      if (this.cop && Math.abs(this.cop.s - victim.s) < 15) {
        const fine = Math.min(this.cash, 120);
        this.cash -= fine;
        this.showBanner(`🚨 遭巡警击倒罚款 -$${fine}！挣脱继续冲！`, 2.0);
      } else {
        this.showBanner('💥 人仰鸟翻！抖落羽毛重返公路！', 1.7);
      }
    } else if (creditedToPlayer) {
      this.koCount++;
      const reward = victim.isCop ? 300 : 160;
      this.bonusCash += reward;
      if (this.player) {
        this.player.nitro = Math.min(100, this.player.nitro + 28);
      }
      this.showBanner(`${bannerMsg} 赏金 +$${reward}`, 1.9);

      if (victim.isCop) {
        // 干翻巡警后警车暂时退场
        setTimeout(() => {
          if (this.cop === victim) {
            this.scene.remove(victim.rig.root);
            this.cop = null;
            this.copSpawnCooldown = 18;
            this.dom.copLamp.classList.add('hidden');
          }
        }, 1200);
      }
    }
  }

  private updateTraffic(allRiders: RiderActor[], dt: number): void {
    const track = this.track!;
    for (const car of this.traffic) {
      car.s += car.speed * dt;
      if (car.s < 20) car.s += this.currentStage.length - 180;
      if (car.s > this.currentStage.length - 40) car.s = 90;

      const smp = track.sample(car.s);
      track.toWorld(car.s, car.lateral, 0, car.mesh.position);
      car.mesh.rotation.y = -smp.heading + (car.speed < 0 ? Math.PI : 0);
      car.mesh.rotation.x = smp.dy * (car.speed < 0 ? -1 : 1);

      for (const r of allRiders) {
        if (r.crashTimer > 0) continue;
        if (
          Math.abs(r.s - car.s) < car.halfLen + 1.05 &&
          Math.abs(r.lateral - car.lateral) < car.halfWid + 0.65
        ) {
          this.triggerRiderWreck(
            r,
            !r.isPlayer && this.player !== null && Math.abs(r.s - this.player.s) < 22,
            `🚚 【${r.name}】一头撞上公路货车！`
          );
        }
      }
    }
  }

  private updateFishPickups(player: RiderActor, dt: number): void {
    const track = this.track!;
    const spin = performance.now() * 0.004;

    for (const f of this.fishPickups) {
      if (f.collected) continue;
      track.toWorld(f.s, f.lateral, 0.85 + Math.sin(spin + f.s) * 0.2, f.mesh.position);
      f.mesh.rotation.y = spin;

      if (player.crashTimer <= 0 && Math.abs(f.s - player.s) < 2.5 && Math.abs(f.lateral - player.lateral) < 1.95) {
        f.collected = true;
        f.mesh.visible = false;
        player.nitro = Math.min(100, player.nitro + 38);
        player.hp = Math.min(player.maxHp, player.hp + 20);
        this.bonusCash += 45;
        this.audio.playGulpFish();
        this.showBanner('🐟 大喉囊生吞银鱼！氮气暴涨 +38%', 1.3);
      }
    }
    void dt;
  }

  private spawnImpactFeathers(target: RiderActor, sparkColor: number, count: number): void {
    const origin = target.rig.root.position.clone();
    origin.y += 1.25;

    const featherGeo = new THREE.BoxGeometry(0.18, 0.05, 0.32);
    const featherMat = new THREE.MeshBasicMaterial({ color: 0xfaf6ed });
    const sparkMat = new THREE.MeshBasicMaterial({ color: sparkColor });

    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(featherGeo, i % 3 === 0 ? sparkMat : featherMat);
      mesh.position.copy(origin);
      this.scene.add(mesh);

      this.particles.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 14,
          3 + Math.random() * 9,
          (Math.random() - 0.5) * 14
        ),
        life: 0.65 + Math.random() * 0.35,
        maxLife: 1.0,
        spin: (Math.random() - 0.5) * 15,
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= 18 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.spin * dt;
      p.mesh.rotation.z += p.spin * dt;
      p.mesh.scale.setScalar(Math.max(0.1, p.life / p.maxLife));
    }
  }

  private syncActorTransform(actor: RiderActor): void {
    const track = this.track!;
    const smp = track.sample(actor.s);
    track.toWorld(actor.s, actor.lateral, actor.crashJumpY, actor.rig.root.position);
    actor.rig.root.rotation.y = -smp.heading;
    actor.rig.root.rotation.x = smp.dy;

    const swingProg = actor.swingTimer > 0 ? 1 - actor.swingTimer / 0.34 : 0;
    const kickProg = actor.kickTimer > 0 ? 1 - actor.kickTimer / 0.32 : 0;
    const crashProg = actor.crashTimer > 0 ? 1 - actor.crashTimer / 1.35 : 0;

    actor.rig.updateAnimation(
      0.016,
      actor.speed,
      actor.leanAngle,
      actor.nitro / 100,
      actor.nitroActive,
      actor.swingSide,
      swingProg,
      actor.kickSide,
      kickProg,
      crashProg
    );
  }

  private updateRaceCameras(player: RiderActor, track: HighwayTrack, dt: number): void {
    // 追尾主镜头（氮气冲刺时自动拉大广角 FOV 增强速度冲击感）
    const targetFov = player.nitroActive ? 76 : 62 + (player.speed / 90) * 7;
    this.mainCam.fov = THREE.MathUtils.lerp(this.mainCam.fov, targetFov, dt * 6);
    this.mainCam.updateProjectionMatrix();

    const camS = player.s - 6.4;
    const camPos = track.toWorld(camS, player.lateral * 0.78, 2.75);

    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt * 1.4);
      camPos.x += (Math.random() - 0.5) * this.screenShake * 1.6;
      camPos.y += (Math.random() - 0.5) * this.screenShake * 1.2;
    }

    this.mainCam.position.lerp(camPos, Math.min(1, dt * 14));
    const lookTarget = track.toWorld(player.s + 14, player.lateral * 0.55, 1.35);
    this.mainCam.lookAt(lookTarget);

    if (this.skyDome) {
      this.skyDome.position.set(this.mainCam.position.x, 0, this.mainCam.position.z);
    }

    // 顶部真实 3D 后视镜镜头（看向玩家正后方追兵与警车！）
    const rearOrigin = track.toWorld(player.s - 0.6, player.lateral, 2.15);
    const rearLook = track.toWorld(player.s - 35, player.lateral * 0.7, 1.2);
    this.rearCam.position.copy(rearOrigin);
    this.rearCam.lookAt(rearLook);
  }

  private refreshHud(player: RiderActor, allRiders: RiderActor[]): void {
    // 计算实时名次（不含巡警）
    const racers = [player, ...this.rivals];
    let rank = 1;
    for (const r of this.rivals) {
      if (r.s > player.s) rank++;
    }
    this.dom.rank.textContent = String(rank);

    const remainKm = Math.max(0, (this.currentStage.length - player.s) / 1000);
    this.dom.dist.textContent = remainKm.toFixed(2);
    this.dom.cash.textContent = String(this.cash + this.bonusCash);

    const kmh = Math.round(player.speed * 3.8);
    this.dom.speedNum.textContent = String(kmh).padStart(3, '0');
    this.dom.gear.textContent = String(Math.min(6, Math.max(1, Math.ceil(kmh / 55))));

    const pct = THREE.MathUtils.clamp((player.s / this.currentStage.length) * 100, 0, 100);
    this.dom.progFill.style.width = `${pct.toFixed(1)}%`;
    this.dom.progPin.style.left = `${pct.toFixed(1)}%`;

    this.dom.playerHp.style.width = `${Math.max(0, (player.hp / player.maxHp) * 100).toFixed(1)}%`;
    this.dom.playerNitro.style.width = `${player.nitro.toFixed(1)}%`;
    this.dom.pouchHint.textContent = player.nitroActive
      ? '🔥 喉囊氮气全开喷射中！'
      : `喉囊蓄压 ${Math.round(player.nitro)}% · 空格喷射 / 空手抢夺兵器`;

    const wSpec = WEAPONS[player.weapon];
    this.dom.weaponIcon.textContent = wSpec.icon;
    this.dom.weaponName.textContent = wSpec.name;
    this.dom.weaponDur.textContent =
      wSpec.maxUses < 0 ? '无限耐久 · 命中持械者可夺刃' : `剩余重击耐久：${player.weaponUses} / ${wSpec.maxUses}`;

    // 寻找距离玩家最近的一名宿敌或巡警显示在右侧血条上
    let nearest: RiderActor | null = null;
    let bestDist = 42;
    for (const r of allRiders) {
      if (r === player) continue;
      const d = Math.hypot(r.s - player.s, (r.lateral - player.lateral) * 2.2);
      if (d < bestDist) {
        bestDist = d;
        nearest = r;
      }
    }

    if (nearest) {
      const sideLabel = nearest.lateral < player.lateral ? '◀ 左侧贴靠' : '右侧贴靠 ▶';
      this.dom.rivalName.textContent = `${WEAPONS[nearest.weapon].icon} ${nearest.name}`;
      this.dom.rivalTag.textContent = sideLabel;
      this.dom.rivalHp.style.width = `${Math.max(0, (nearest.hp / nearest.maxHp) * 100).toFixed(0)}%`;
    } else {
      this.dom.rivalName.textContent = '附近无贴靠宿敌';
      this.dom.rivalTag.textContent = `${racers.length} 鸟竞逐中`;
      this.dom.rivalHp.style.width = '0%';
    }
  }

  private finishRace(bustedByCop: boolean): void {
    this.state = 'finished';
    this.dom.hudTop.classList.add('hidden');
    this.dom.arcadeDash.classList.add('hidden');
    this.dom.copLamp.classList.add('hidden');

    let rank = 1;
    if (this.player) {
      for (const r of this.rivals) {
        if (r.s > this.player.s) rank++;
      }
    }

    const rankFactor = [1.5, 1.1, 0.85, 0.6, 0.45, 0.35, 0.25, 0.2][rank - 1] ?? 0.2;
    const prize = Math.round(this.currentStage.basePrize * rankFactor) + this.bonusCash;
    this.cash += prize;

    this.audio.playPelicanSquawk(rank <= 3);

    this.onFinishCallback?.({
      rank,
      totalRiders: this.rivals.length + 1,
      koCount: this.koCount,
      stealCount: this.stealCount,
      bountyEarned: prize,
      bustedByCop,
      stageName: this.currentStage.name,
    });
  }

  private renderFrame(withMirror: boolean): void {
    const w = window.innerWidth;
    const h = window.innerHeight;

    this.renderer.setViewport(0, 0, w, h);
    this.renderer.setScissorTest(false);
    this.renderer.clear();
    this.renderer.render(this.scene, this.mainCam);

    // 在顶部 #mirror-frame 矩形位置渲染真实 3D 后视镜画面！
    if (withMirror && !this.dom.hudTop.classList.contains('hidden')) {
      const rect = this.dom.mirrorFrame.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) {
        const vx = Math.floor(rect.left);
        const vy = Math.floor(h - rect.bottom);
        const vw = Math.floor(rect.width);
        const vh = Math.floor(rect.height);

        this.rearCam.aspect = vw / vh;
        this.rearCam.updateProjectionMatrix();

        this.renderer.setViewport(vx, vy, vw, vh);
        this.renderer.setScissor(vx, vy, vw, vh);
        this.renderer.setScissorTest(true);
        this.renderer.clearDepth();
        this.renderer.render(this.scene, this.rearCam);
        this.renderer.setScissorTest(false);
      }
    }
  }

  private showBanner(msg: string, duration = 1.6): void {
    this.dom.banner.textContent = msg;
    this.dom.banner.classList.remove('hidden');
    this.bannerTimer = duration;
  }

  private flashPlayerDamage(): void {
    this.dom.dmgFlash.style.opacity = '1';
    setTimeout(() => {
      this.dom.dmgFlash.style.opacity = '0';
    }, 150);
  }

  private handleResize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.mainCam.aspect = w / h;
    this.mainCam.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private bindInputs(): void {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (this.state !== 'racing' || !this.player) return;

      if (e.code === 'KeyJ' || e.code === 'KeyQ') {
        this.triggerSwing(this.player, -1);
      } else if (e.code === 'KeyL' || e.code === 'KeyE') {
        this.triggerSwing(this.player, 1);
      } else if (e.code === 'KeyK' || e.code === 'KeyF') {
        // 自动朝最近对手所在的一侧猛踹！
        const side = this.pickNearestTargetSide(this.player);
        this.triggerKick(this.player, side);
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    // 鼠标左右键快捷挥击支持
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== 'racing' || !this.player) return;
      this.audio.unlock();
      if (e.button === 0) {
        const side: -1 | 1 = e.clientX < window.innerWidth * 0.5 ? -1 : 1;
        this.triggerSwing(this.player, side);
      } else if (e.button === 2) {
        this.triggerKick(this.player, this.pickNearestTargetSide(this.player));
      }
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // 触屏控制绑定
    const bindHold = (id: string, onDown: () => void, onUp: () => void) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        onDown();
      });
      el.addEventListener('pointerup', onUp);
      el.addEventListener('pointercancel', onUp);
      el.addEventListener('pointerleave', onUp);
    };

    bindHold('btn-left', () => (this.touchSteer = -1), () => (this.touchSteer = 0));
    bindHold('btn-right', () => (this.touchSteer = 1), () => (this.touchSteer = 0));
    bindHold('btn-nitro', () => (this.touchNitro = true), () => (this.touchNitro = false));

    document.getElementById('btn-hit-l')?.addEventListener('click', () => {
      if (this.player) this.triggerSwing(this.player, -1);
    });
    document.getElementById('btn-hit-r')?.addEventListener('click', () => {
      if (this.player) this.triggerSwing(this.player, 1);
    });
    document.getElementById('btn-kick')?.addEventListener('click', () => {
      if (this.player) this.triggerKick(this.player, this.pickNearestTargetSide(this.player));
    });
  }

  private pickNearestTargetSide(player: RiderActor): -1 | 1 {
    let best: RiderActor | null = null;
    let minD = 999;
    const candidates = [...this.rivals, ...(this.cop ? [this.cop] : [])];
    for (const c of candidates) {
      if (c.crashTimer > 0) continue;
      const d = Math.hypot(c.s - player.s, c.lateral - player.lateral);
      if (d < minD) {
        minD = d;
        best = c;
      }
    }
    if (!best) return 1;
    return best.lateral < player.lateral ? -1 : 1;
  }
}
