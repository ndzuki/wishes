// 核心战斗竞速引擎：物理、2.5D渲染管线、近战格斗、对手AI、警犬追击与粒子系统

import {
  CANVAS_W,
  CANVAS_H,
  ROAD_WIDTH,
  SEGMENT_LENGTH,
  CAMERA_HEIGHT,
  DRAW_DISTANCE,
  LANES,
  MAX_SPEED,
  NITRO_MAX_SPEED,
  ACCEL,
  BREAKING,
  DECEL,
  OFF_ROAD_DECEL,
  OFF_ROAD_LIMIT,
  CENTRIFUGAL,
  WEAPONS,
  RIVAL_TYPES,
} from './config.js';
import { buildRoad, projectPoint } from './road.js';
import {
  drawBackground,
  drawPolygon,
  drawRoadFeature,
  drawProp,
  drawTrafficCar,
  drawRivalBike,
  drawPelicanPlayer,
} from './sprites.js';

const HIT_WORDS = ['WHACK!', 'SMASH!', 'BONK!', 'CRUNCH!', 'HONK!', 'SPLAT!'];

export class GameEngine {
  constructor(canvas, sound, onFinish) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sound = sound;
    this.onFinish = onFinish;

    this.state = 'menu'; // 'menu' | 'playing' | 'paused' | 'finished'
    this.track = null;
    this.segments = [];
    this.trackLength = 0;

    this.time = 0;
    this.raceTime = 0;
    this.hitstop = 0;
    this.shake = 0;
    this.skyOffset = 0;
    this.hillOffset = 0;

    this.player = null;
    this.rivals = [];
    this.traffic = [];
    this.particles = [];
    this.popups = [];
    this.policeSpawned = false;
    this.policeActive = false;

    this.input = {
      up: false,
      down: false,
      left: false,
      right: false,
      nitro: false,
    };
  }

  loadTrack(track) {
    this.track = track;
    const built = buildRoad(track);
    this.segments = built.segments;
    this.trackLength = built.trackLength;

    this.time = 0;
    this.raceTime = 0;
    this.hitstop = 0;
    this.shake = 0;
    this.skyOffset = 0;
    this.hillOffset = 0;
    this.particles = [];
    this.popups = [];
    this.policeSpawned = false;
    this.policeActive = false;

    this.player = {
      x: 0,
      z: 0,
      speed: 0,
      hp: 100,
      maxHp: 100,
      nitro: 100,
      nitroActive: false,
      lean: 0,
      visualOffsetX: 0,
      braking: false,
      weaponIndex: 0,
      weapon: WEAPONS[0],
      attackTimer: 0,
      attackDuration: 0.22,
      attackCooldown: 0,
      attackDir: 1,
      attackHitDone: false,
      oilSpinTimer: 0,
      invulnTimer: 0,
      koCount: 0,
      bounty: 0,
    };

    // 生成对手车手
    this.rivals = [];
    for (let i = 0; i < track.rivalCount; i++) {
      const type = RIVAL_TYPES[i % RIVAL_TYPES.length];
      const startZ = (28 + i * 24 + Math.random() * 14) * SEGMENT_LENGTH;
      const laneX = -0.68 + ((i % 4) / 3) * 1.36;
      this.rivals.push({
        id: `rival-${i}`,
        type,
        isPolice: false,
        x: laneX,
        targetX: laneX,
        z: startZ,
        speed: MAX_SPEED * (type.speedFactor + (Math.random() - 0.5) * 0.08),
        hp: type.hp,
        maxHp: type.hp,
        lean: 0,
        state: 'racing', // 'racing' | 'wrecked'
        wreckTimer: 0,
        spinAngle: 0,
        vx: 0,
        attackTimer: 0,
        attackCooldown: 1.2 + Math.random() * 1.2,
        attackDir: 1,
        aiTimer: 0.6 + Math.random() * 1.5,
      });
    }

    // 生成民用交通车辆
    this.traffic = [];
    const carColors = ['#e63946', '#457b9d', '#f4a261', '#2a9d8f', '#e9c46a', '#a8dadc'];
    for (let i = 0; i < track.trafficCount; i++) {
      const z = (55 + (i / track.trafficCount) * (track.segments - 110)) * SEGMENT_LENGTH;
      const lane = [-0.66, -0.22, 0.22, 0.66][i % 4];
      const isTruck = i % 4 === 0;
      this.traffic.push({
        x: lane,
        z,
        speed: MAX_SPEED * (isTruck ? 0.34 : 0.44 + Math.random() * 0.12),
        widthFactor: isTruck ? 0.92 : 0.72,
        heightRatio: isTruck ? 0.82 : 0.6,
        color: carColors[i % carColors.length],
        roofColor: isTruck ? '#f1faee' : '#2b2d42',
      });
    }
  }

  start() {
    this.state = 'playing';
  }

  pause() {
    if (this.state === 'playing') this.state = 'paused';
  }

  resume() {
    if (this.state === 'paused') this.state = 'playing';
  }

  triggerAttack(dir) {
    if (this.state !== 'playing') return;
    const p = this.player;
    if (p.attackCooldown > 0) return;

    p.attackDir = dir;
    p.attackDuration = 0.22;
    p.attackTimer = p.attackDuration;
    p.attackCooldown = p.weapon.cooldown;
    p.attackHitDone = false;
    this.sound.playSwing();
  }

  spawnParticles(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 120 + Math.random() * 340;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 90,
        size: 4 + Math.random() * 7,
        color,
        life: 0.32 + Math.random() * 0.28,
        maxLife: 0.6,
      });
    }
  }

  spawnPopup(text, x, y, color = '#ffc43d') {
    this.popups.push({
      text,
      x,
      y,
      vy: -95,
      color,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  spawnPolice() {
    if (this.policeSpawned) return;
    this.policeSpawned = true;
    this.policeActive = true;
    this.rivals.push({
      id: 'officer-hound',
      type: {
        id: 'police',
        name: 'OFFICER HOUND',
        hp: 150,
        speedFactor: 0.96,
        aggression: 0.95,
        jacketColor: '#0f172a',
        bikeColor: '#1e293b',
        accentColor: '#d4a373',
        bounty: 750,
      },
      isPolice: true,
      x: 0,
      targetX: 0,
      z: Math.max(0, this.player.z - 18 * SEGMENT_LENGTH),
      speed: MAX_SPEED * 0.98,
      hp: 150,
      maxHp: 150,
      lean: 0,
      state: 'racing',
      wreckTimer: 0,
      spinAngle: 0,
      vx: 0,
      attackTimer: 0,
      attackCooldown: 0.9,
      attackDir: 1,
      aiTimer: 0.4,
    });
    this.spawnPopup('OFFICER HOUND!', CANVAS_W * 0.5, CANVAS_H * 0.32, '#2de2e6');
  }

  update(dt) {
    this.time += dt;

    if (this.state !== 'playing') {
      this.sound.updateEngine(0, false, false);
      this.sound.updateSiren(false, this.time);
      return;
    }

    if (this.hitstop > 0) {
      this.hitstop -= dt;
      return;
    }

    this.raceTime += dt;
    this.shake = Math.max(0, this.shake - dt * 36);

    const p = this.player;
    const segIndex = Math.floor(p.z / SEGMENT_LENGTH) % this.segments.length;
    const currentSeg = this.segments[Math.min(segIndex, this.segments.length - 1)];

    // 氮气控制
    p.nitroActive = this.input.nitro && p.nitro > 4 && this.input.up;
    if (p.nitroActive) {
      p.nitro = Math.max(0, p.nitro - dt * 30);
    } else {
      p.nitro = Math.min(100, p.nitro + dt * 8);
    }

    // 速度控制
    const topSpeed = p.nitroActive ? NITRO_MAX_SPEED : MAX_SPEED;
    p.braking = this.input.down;
    if (this.input.up) {
      p.speed += (p.nitroActive ? ACCEL * 1.65 : ACCEL) * dt;
    } else if (this.input.down) {
      p.speed += BREAKING * dt;
    } else {
      p.speed += DECEL * dt;
    }

    // 偏离路面减速
    if (Math.abs(p.x) > 1.05 && p.speed > OFF_ROAD_LIMIT) {
      p.speed += OFF_ROAD_DECEL * dt;
      this.shake = Math.max(this.shake, 3.5);
    }

    p.speed = Math.max(0, Math.min(topSpeed, p.speed));
    const speedRatio = p.speed / MAX_SPEED;

    // 转向与弯道离心力
    const steerInput = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    const oilWobble = p.oilSpinTimer > 0 ? Math.sin(this.time * 30) * 1.6 : 0;
    if (p.oilSpinTimer > 0) p.oilSpinTimer -= dt;
    if (p.invulnTimer > 0) p.invulnTimer -= dt;

    const dx = dt * 2.15 * Math.min(1, speedRatio + 0.25);
    p.x += (steerInput + oilWobble) * dx;
    p.x -= dx * speedRatio * speedRatio * currentSeg.curve * CENTRIFUGAL;
    p.x = Math.max(-1.65, Math.min(1.65, p.x));

    // 视觉压弯
    const targetLean = steerInput * 0.85 + oilWobble * 0.3;
    p.lean += (targetLean - p.lean) * Math.min(1, dt * 11);
    p.visualOffsetX += (steerInput * 26 - p.visualOffsetX) * Math.min(1, dt * 9);

    // 推进里程
    p.z += p.speed * dt;
    this.skyOffset += currentSeg.curve * speedRatio * dt * 0.35;
    this.hillOffset += currentSeg.curve * speedRatio * dt * 0.6;

    // 路面功能区触发（加速带 / 油污 / 武器箱）
    if (currentSeg.feature && !currentSeg.featureUsed && Math.abs(p.x - currentSeg.featureX) < 0.26) {
      currentSeg.featureUsed = true;
      if (currentSeg.feature === 'nitro') {
        p.nitro = Math.min(100, p.nitro + 38);
        p.speed = Math.min(NITRO_MAX_SPEED, p.speed + 2600);
        this.sound.playPickup();
        this.spawnPopup('NITRO BOOST!', CANVAS_W * 0.5, CANVAS_H * 0.62, '#2de2e6');
      } else if (currentSeg.feature === 'oil') {
        p.oilSpinTimer = 0.75;
        p.speed *= 0.84;
        this.shake = 9;
        this.spawnPopup('OIL SLICK!', CANVAS_W * 0.5, CANVAS_H * 0.62, '#ff2e55');
      } else if (currentSeg.feature === 'crate') {
        p.weaponIndex = (p.weaponIndex + 1) % WEAPONS.length;
        p.weapon = WEAPONS[p.weaponIndex];
        p.hp = Math.min(p.maxHp, p.hp + 15);
        this.sound.playPickup();
        this.spawnPopup(`EQUIPPED: ${p.weapon.name}`, CANVAS_W * 0.5, CANVAS_H * 0.6, '#ffc43d');
      }
    }

    // 玩家攻击判定
    if (p.attackCooldown > 0) p.attackCooldown -= dt;
    if (p.attackTimer > 0) {
      p.attackTimer -= dt;
      if (!p.attackHitDone && p.attackTimer < p.attackDuration * 0.7) {
        this.resolvePlayerAttack();
      }
    }

    // 触发警犬追击（击倒 2 名对手或进入后半程）
    if (!this.policeSpawned && (p.koCount >= 2 || p.z > this.trackLength * 0.52)) {
      this.spawnPolice();
    }

    // 更新民用交通车流
    for (const car of this.traffic) {
      car.z += car.speed * dt;
      if (car.z > this.trackLength - 600) {
        car.z = 1200;
      }
      // 玩家与民用车辆碰撞
      if (Math.abs(car.z - p.z) < 260 && Math.abs(car.x - p.x) < 0.28) {
        if (p.invulnTimer <= 0) {
          p.speed *= 0.42;
          p.hp = Math.max(0, p.hp - 18);
          p.invulnTimer = 0.75;
          this.shake = 16;
          this.hitstop = 0.055;
          this.sound.playCrash();
          this.spawnParticles(CANVAS_W * 0.5, CANVAS_H * 0.72, '#ff5a1f', 22);
          this.spawnPopup('CRASH!', CANVAS_W * 0.5, CANVAS_H * 0.56, '#ff2e55');
          // 轻微弹开
          p.x += p.x < car.x ? -0.35 : 0.35;
        }
      }
    }

    // 更新对手与警犬 AI
    let policeNearby = false;
    for (const r of this.rivals) {
      if (r.state === 'wrecked') {
        r.wreckTimer += dt;
        r.spinAngle += dt * 11;
        r.x += r.vx * dt;
        r.z += r.speed * dt;
        r.speed = Math.max(0, r.speed - 5200 * dt);
        if (r.wreckTimer > 3.2 && !r.isPolice) {
          // 摔车对手在后方重新复活继续混战
          r.state = 'racing';
          r.hp = r.maxHp;
          r.wreckTimer = 0;
          r.spinAngle = 0;
          r.z = Math.max(0, p.z - 25 * SEGMENT_LENGTH);
          r.x = (Math.random() - 0.5) * 1.2;
          r.speed = MAX_SPEED * r.type.speedFactor;
        }
        continue;
      }

      // 橡皮筋竞速 + 主动贴身骚扰
      const dz = r.z - p.z;
      const desiredSpeed = r.isPolice
        ? (dz < -400 ? MAX_SPEED * 1.12 : dz > 450 ? MAX_SPEED * 0.78 : Math.max(p.speed * 1.02, MAX_SPEED * 0.85))
        : MAX_SPEED * r.type.speedFactor + (dz < -2600 ? 1800 : dz > 4200 ? -1200 : 0);

      r.speed += (desiredSpeed - r.speed) * Math.min(1, dt * 2.5);
      r.z += r.speed * dt;

      if (r.isPolice && Math.abs(dz) < 3500) {
        policeNearby = true;
      }

      r.aiTimer -= dt;
      if (r.aiTimer <= 0) {
        r.aiTimer = 0.5 + Math.random() * 1.1;
        if (Math.abs(dz) < 1600 && Math.random() < r.type.aggression) {
          // 靠近玩家准备肉搏
          const side = r.x < p.x ? -0.24 : 0.24;
          r.targetX = Math.max(-0.85, Math.min(0.85, p.x + side));
        } else {
          r.targetX = (Math.random() - 0.5) * 1.5;
        }
      }

      const prevX = r.x;
      r.x += (r.targetX - r.x) * Math.min(1, dt * 2.6);
      r.lean = (r.x - prevX) * 12;

      // 对手近战反击
      if (r.attackTimer > 0) r.attackTimer -= dt;
      if (r.attackCooldown > 0) r.attackCooldown -= dt;

      if (Math.abs(dz) < 320 && Math.abs(r.x - p.x) < 0.34 && r.attackCooldown <= 0) {
        r.attackTimer = 0.24;
        r.attackCooldown = r.isPolice ? 1.1 : 1.7 + Math.random();
        r.attackDir = p.x >= r.x ? 1 : -1;
        if (p.invulnTimer <= 0) {
          const dmg = r.isPolice ? 14 : 9;
          p.hp = Math.max(0, p.hp - dmg);
          p.invulnTimer = 0.45;
          p.x += r.attackDir * 0.22;
          this.shake = 10;
          this.sound.playHit(false);
          this.spawnParticles(CANVAS_W * 0.5, CANVAS_H * 0.72, '#ffffff', 10);
          this.spawnPopup(r.isPolice ? 'BATON!' : 'OUCH!', CANVAS_W * 0.5, CANVAS_H * 0.58, '#ff2e55');
        }
      }

      // 对手撞上民用车辆（被玩家踹进去也会爆！）
      for (const car of this.traffic) {
        if (Math.abs(car.z - r.z) < 240 && Math.abs(car.x - r.x) < 0.26) {
          this.wreckRival(r, r.x < car.x ? -1.4 : 1.4, true);
          break;
        }
      }
    }

    this.policeActive = policeNearby;

    // 更新粒子与漫画文字
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 620 * dt;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.y += pop.vy * dt;
      pop.life -= dt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }

    // 音频同步
    this.sound.updateEngine(speedRatio, p.nitroActive, true);
    this.sound.updateSiren(this.policeActive, this.time);

    // 胜负判定：冲线或生命归零
    if (p.z >= this.trackLength - 400) {
      this.finishRace(false);
    } else if (p.hp <= 0) {
      this.finishRace(true);
    }
  }

  resolvePlayerAttack() {
    const p = this.player;
    const weapon = p.weapon;

    for (const r of this.rivals) {
      if (r.state !== 'racing') continue;
      const dz = r.z - p.z;
      const dx = r.x - p.x;
      const onCorrectSide = (p.attackDir > 0 && dx >= -0.05 && dx <= weapon.reach) ||
        (p.attackDir < 0 && dx <= 0.05 && dx >= -weapon.reach);

      if (Math.abs(dz) < 420 && onCorrectSide) {
        p.attackHitDone = true;
        r.hp -= weapon.damage;
        r.x += p.attackDir * weapon.knockback * 0.36;
        r.targetX = r.x + p.attackDir * 0.4;
        p.nitro = Math.min(100, p.nitro + 18);

        this.hitstop = 0.045;
        this.shake = 12;
        this.sound.playHit(r.hp <= 0);

        const fxX = CANVAS_W * 0.5 + p.attackDir * 110;
        const fxY = CANVAS_H * 0.68;
        this.spawnParticles(fxX, fxY, weapon.color, 18);

        if (r.hp <= 0) {
          this.wreckRival(r, p.attackDir * 1.9, false);
        } else {
          const word = HIT_WORDS[Math.floor(Math.random() * HIT_WORDS.length)];
          this.spawnPopup(word, fxX, fxY - 40, '#ffc43d');
        }
        break;
      }
    }
  }

  wreckRival(r, vx, byTraffic) {
    if (r.state === 'wrecked') return;
    r.state = 'wrecked';
    r.wreckTimer = 0;
    r.vx = vx;
    this.player.koCount += 1;
    const reward = r.type.bounty + this.player.weapon.bountyBonus;
    this.player.bounty += reward;
    this.player.nitro = Math.min(100, this.player.nitro + 30);
    this.sound.playSquawk();
    this.spawnParticles(CANVAS_W * 0.5, CANVAS_H * 0.64, '#ff5a1f', 26);
    this.spawnPopup(
      byTraffic ? `TRAFFIC K.O.! +$${reward}` : `K.O.! +$${reward}`,
      CANVAS_W * 0.5,
      CANVAS_H * 0.46,
      '#5cff9d'
    );
  }

  getPlayerPosition() {
    let pos = 1;
    for (const r of this.rivals) {
      if (!r.isPolice && r.z > this.player.z) pos++;
    }
    return pos;
  }

  hasRearThreat() {
    for (const r of this.rivals) {
      if (r.state === 'racing' && r.z < this.player.z && this.player.z - r.z < 950) {
        return true;
      }
    }
    return false;
  }

  finishRace(wrecked) {
    this.state = 'finished';
    this.sound.updateEngine(0, false, false);
    this.sound.updateSiren(false, this.time);

    const pos = this.getPlayerPosition();
    const posBonus = wrecked ? 0 : Math.max(100, (13 - pos) * 180);
    const totalBounty = this.player.bounty + posBonus;

    let grade = 'C';
    if (!wrecked && pos === 1 && this.player.koCount >= 3) grade = 'S';
    else if (!wrecked && pos <= 3) grade = 'A';
    else if (!wrecked && pos <= 6) grade = 'B';

    if (this.onFinish) {
      this.onFinish({
        wrecked,
        position: pos,
        totalRacers: this.track.rivalCount + 1,
        raceTime: this.raceTime,
        koCount: this.player.koCount,
        totalBounty,
        grade,
      });
    }
  }

  render() {
    const ctx = this.ctx;
    if (!this.track) return;

    ctx.save();
    if (this.shake > 0.2) {
      const sx = (Math.random() - 0.5) * this.shake;
      const sy = (Math.random() - 0.5) * this.shake;
      ctx.translate(sx, sy);
    }

    // 1. 视差天空与远山
    drawBackground(ctx, this.track, this.skyOffset, this.hillOffset);

    // 2. 透视投影公路分段
    const p = this.player;
    const baseIndex = Math.floor(p.z / SEGMENT_LENGTH);
    const basePercent = (p.z % SEGMENT_LENGTH) / SEGMENT_LENGTH;
    const baseSeg = this.segments[Math.min(baseIndex, this.segments.length - 1)];
    const camY = baseSeg.p1.world.y + (baseSeg.p2.world.y - baseSeg.p1.world.y) * basePercent + CAMERA_HEIGHT;

    let maxY = CANVAS_H;
    let x = 0;
    let dx = -(baseSeg.curve * basePercent);

    const visibleSegments = [];

    for (let n = 0; n < DRAW_DISTANCE; n++) {
      const idx = baseIndex + n;
      if (idx >= this.segments.length) break;
      const seg = this.segments[idx];

      projectPoint(seg.p1, p.x * ROAD_WIDTH - x, camY, p.z);
      projectPoint(seg.p2, p.x * ROAD_WIDTH - x - dx, camY, p.z);

      x += dx;
      dx += seg.curve;

      seg.clip = maxY;

      if (seg.p1.camera.z <= 0 || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) {
        continue;
      }

      const x1 = seg.p1.screen.x;
      const y1 = seg.p1.screen.y;
      const w1 = seg.p1.screen.w;
      const x2 = seg.p2.screen.x;
      const y2 = seg.p2.screen.y;
      const w2 = seg.p2.screen.w;

      // 草地/沙地背景条
      ctx.fillStyle = seg.color.grass;
      ctx.fillRect(0, y2, CANVAS_W, y1 - y2 + 1);

      // 路肩红白警戒条
      const r1 = w1 * 0.16;
      const r2 = w2 * 0.16;
      drawPolygon(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, seg.color.rumble);
      drawPolygon(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, seg.color.rumble);

      // 沥青主路面
      drawPolygon(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, seg.color.road);

      // 终点黑白棋盘线
      if (idx >= this.segments.length - 6 && idx <= this.segments.length - 3) {
        const checks = 8;
        for (let c = 0; c < checks; c++) {
          const cx1 = x1 - w1 + (2 * w1 * c) / checks;
          const cx2 = x1 - w1 + (2 * w1 * (c + 1)) / checks;
          const cx3 = x2 - w2 + (2 * w2 * (c + 1)) / checks;
          const cx4 = x2 - w2 + (2 * w2 * c) / checks;
          drawPolygon(ctx, cx1, y1, cx2, y1, cx3, y2, cx4, y2, (c + idx) % 2 === 0 ? '#ffffff' : '#111111');
        }
      } else if (seg.color.lane) {
        // 车道标线
        const lw1 = Math.max(1, w1 * 0.025);
        const lw2 = Math.max(1, w2 * 0.025);
        for (let l = 1; l < LANES; l++) {
          const lx1 = x1 - w1 + (2 * w1 * l) / LANES;
          const lx2 = x2 - w2 + (2 * w2 * l) / LANES;
          drawPolygon(ctx, lx1 - lw1, y1, lx1 + lw1, y1, lx2 + lw2, y2, lx2 - lw2, y2, seg.color.lane);
        }
      }

      visibleSegments.push(seg);
      maxY = y2;
    }

    // 3. 从远到近绘制路边景物、路面道具、民用车辆与对手车手
    for (let i = visibleSegments.length - 1; i >= 0; i--) {
      const seg = visibleSegments[i];
      const scale = seg.p1.screen.scale;
      const roadW = seg.p1.screen.w;
      const sx = seg.p1.screen.x;
      const sy = seg.p1.screen.y;

      if (seg.feature && !seg.featureUsed) {
        drawRoadFeature(ctx, seg.feature, sx + seg.featureX * roadW, sy, roadW, seg.clip);
      }

      for (const prop of seg.props) {
        drawProp(ctx, prop, sx + prop.offset * roadW, sy, scale, seg.clip);
      }

      // 该段上的民用车辆
      for (const car of this.traffic) {
        if (Math.floor(car.z / SEGMENT_LENGTH) === seg.index) {
          drawTrafficCar(ctx, car, sx + car.x * roadW, sy, scale, seg.clip);
        }
      }

      // 该段上的对手摩托
      for (const rival of this.rivals) {
        if (Math.floor(rival.z / SEGMENT_LENGTH) === seg.index) {
          drawRivalBike(ctx, rival, sx + rival.x * roadW, sy, scale, seg.clip, this.time);
        }
      }
    }

    // 4. 高速氮气速度线
    if (p.nitroActive || p.speed > MAX_SPEED * 0.92) {
      ctx.strokeStyle = p.nitroActive ? 'rgba(45, 226, 230, 0.35)' : 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2 + this.time * 2;
        const r1 = 360;
        const r2 = 680;
        ctx.beginPath();
        ctx.moveTo(CANVAS_W * 0.5 + Math.cos(angle) * r1, CANVAS_H * 0.5 + Math.sin(angle) * r1 * 0.6);
        ctx.lineTo(CANVAS_W * 0.5 + Math.cos(angle) * r2, CANVAS_H * 0.5 + Math.sin(angle) * r2 * 0.6);
        ctx.stroke();
      }
    }

    // 5. 暴走鹈鹕主角
    drawPelicanPlayer(ctx, p, this.time);

    // 6. 打击粒子
    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // 7. 漫画风打击浮空文字
    for (const pop of this.popups) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.font = '900 34px Impact, Arial Black, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#0c0a12';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    ctx.restore();
  }
}
