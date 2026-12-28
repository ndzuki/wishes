import * as THREE from 'three';
import { createPelicanBike } from './pelican.js';
import { ROAD_WIDTH } from './track.js';
import { ITEM_TYPES } from './items.js';

export class Racer {
  constructor(scene, options) {
    this.id = options.id;
    this.name = options.name;
    this.isPlayer = Boolean(options.isPlayer);
    this.colorHex = options.colorHex || '#ef4444';
    this.aiSkill = options.aiSkill || 0.92;
    this.aiLaneOffset = options.aiLaneOffset || 0;

    this.model = createPelicanBike(options.appearance);
    scene.add(this.model.root);

    this.reset(options.startPos, options.startYaw, options.startIndex || 0);
  }

  reset(startPos, startYaw, startIndex = 0) {
    this.pos = startPos.clone();
    this.yaw = startYaw;
    this.speed = 0;
    this.velY = 0;
    this.hopOffset = 0;

    // 漂移状态
    this.isDrifting = false;
    this.driftDir = 0; // -1 左漂, 1 右漂
    this.driftCharge = 0; // 0 ~ 2.6s -> 1档蓝火(0.6s), 2档橙火(1.4s), 3档紫火(2.2s)
    this.driftTier = 0;

    // 加速与受击状态
    this.boostTimer = 0;
    this.boostPower = 0;
    this.starTimer = 0;
    this.spinTimer = 0;
    this.steerVisual = 0;
    this.wheelAngle = 0;
    this.pedalAngle = 0;

    // 道具与金币
    this.coins = 0;
    this.item = null;
    this.itemRollTimer = 0;
    this.aiItemCooldown = 2.0 + Math.random() * 2.5;

    // 圈数与进度
    this.trackIndex = startIndex;
    this.lastT = 0;
    this.lap = 1;
    this.maxHalfway = false;
    this.totalProgress = 0;
    this.finished = false;
    this.finishTime = 0;
    this.lapStartTime = 0;
    this.bestLapTime = Infinity;
    this.wrongWay = false;

    this.model.root.position.copy(this.pos);
    this.model.root.rotation.set(0, this.yaw, 0);
  }

  giveBoost(duration, power = 24) {
    this.boostTimer = Math.max(this.boostTimer, duration);
    this.boostPower = Math.max(this.boostPower, power);
  }

  triggerSpinOut() {
    this.spinTimer = 1.1;
    this.speed *= 0.35;
    this.isDrifting = false;
    this.driftCharge = 0;
    this.driftTier = 0;
  }

  startItemRoll(rank, totalRacers) {
    if (this.item || this.itemRollTimer > 0) return;
    this.itemRollTimer = 1.25;
    // 经典马车保底机制：排名越靠后越容易抽到强力加速/无敌星
    const r = Math.random();
    if (rank === 1) {
      this._pendingItem = r < 0.55 ? ITEM_TYPES[1] : r < 0.85 ? ITEM_TYPES[0] : ITEM_TYPES[2];
    } else if (rank >= totalRacers) {
      this._pendingItem = r < 0.42 ? ITEM_TYPES[3] : r < 0.78 ? ITEM_TYPES[0] : ITEM_TYPES[2];
    } else {
      this._pendingItem = ITEM_TYPES[Math.floor(Math.random() * ITEM_TYPES.length)];
    }
  }

  useItem(itemManager, sound, onAnnounce) {
    if (!this.item || this.itemRollTimer > 0) return false;
    const used = this.item;
    this.item = null;

    if (used.id === 'fish') {
      this.giveBoost(1.9, 28);
      if (this.isPlayer) sound.playBoost();
      if (onAnnounce) onAnnounce(`${this.name} 吃下超级鱼干冲刺！`);
    } else if (used.id === 'banana') {
      const dropPos = this.pos.clone();
      dropPos.x -= Math.sin(this.yaw) * 2.5;
      dropPos.z -= Math.cos(this.yaw) * 2.5;
      itemManager.spawnBanana(dropPos, this);
      if (onAnnounce) onAnnounce(`${this.name} 丢出一根香蕉皮！`);
    } else if (used.id === 'shell') {
      const firePos = this.pos.clone();
      firePos.x += Math.sin(this.yaw) * 2.4;
      firePos.z += Math.cos(this.yaw) * 2.4;
      itemManager.spawnShell(firePos, this.yaw, this);
      if (this.isPlayer) sound.playBoost();
      if (onAnnounce) onAnnounce(`${this.name} 发射追踪贝壳！`);
    } else if (used.id === 'star') {
      this.starTimer = 6.5;
      this.giveBoost(6.5, 22);
      if (this.isPlayer) sound.playBoost();
      if (onAnnounce) onAnnounce(`${this.name} 发动彩虹无敌星！`);
    }
    return true;
  }

  update(dt, ctx) {
    const {
      track,
      input,
      raceActive,
      raceTime,
      totalLaps,
      itemManager,
      sound,
      racers,
      onAnnounce,
      onLapComplete,
      onFinish,
    } = ctx;

    // 道具抽奖倒计时
    if (this.itemRollTimer > 0) {
      this.itemRollTimer -= dt;
      if (this.itemRollTimer <= 0) {
        this.item = this._pendingItem;
        this._pendingItem = null;
        if (this.isPlayer) sound.playItemGot();
      }
    }

    if (this.boostTimer > 0) this.boostTimer -= dt;
    if (this.starTimer > 0) this.starTimer -= dt;
    if (this.spinTimer > 0) this.spinTimer -= dt;

    // 计算输入（玩家或 AI）
    let throttle = 0;
    let steer = 0;
    let driftPressed = false;
    let wantUseItem = false;

    if (raceActive && !this.finished) {
      if (this.isPlayer) {
        throttle = (input.up ? 1 : 0) - (input.down ? 1 : 0);
        steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
        driftPressed = input.drift;
        wantUseItem = input.useItem;
      } else {
        // AI 沿着前方 12 个采样点自动寻路
        const lookAheadIdx = (this.trackIndex + 12) % track.samples.length;
        const targetSample = track.samples[lookAheadIdx];
        const targetPos = targetSample.pos.clone().addScaledVector(targetSample.right, this.aiLaneOffset);
        const desiredYaw = Math.atan2(targetPos.x - this.pos.x, targetPos.z - this.pos.z);
        let diff = desiredYaw - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;

        throttle = 1;
        steer = Math.max(-1, Math.min(1, diff * 2.2));
        driftPressed = Math.abs(diff) > 0.42 && this.speed > 28;

        if (this.item) {
          this.aiItemCooldown -= dt;
          if (this.aiItemCooldown <= 0) {
            wantUseItem = true;
            this.aiItemCooldown = 2.5 + Math.random() * 2.5;
          }
        }
      }
    } else if (this.finished) {
      // 冲线后自动巡航减速
      const lookAheadIdx = (this.trackIndex + 10) % track.samples.length;
      const targetSample = track.samples[lookAheadIdx];
      const desiredYaw = Math.atan2(targetSample.pos.x - this.pos.x, targetSample.pos.z - this.pos.z);
      let diff = desiredYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      throttle = 0.45;
      steer = Math.max(-1, Math.min(1, diff * 2.0));
    }

    if (wantUseItem) {
      this.useItem(itemManager, sound, onAnnounce);
    }

    // 赛道位置查询
    const closest = track.findClosest(this.pos.x, this.pos.z, this.trackIndex);
    this.trackIndex = closest.index;

    const halfRoad = ROAD_WIDTH / 2;
    const offRoad = Math.abs(closest.lateral) > halfRoad + 1.2;

    // 速度上限（含金币加成、无敌星、加速与 AI 橡胶带平衡）
    let maxSpeed = 48 + this.coins * 0.65;
    if (!this.isPlayer) {
      maxSpeed *= this.aiSkill;
    }
    if (offRoad && this.starTimer <= 0 && this.boostTimer <= 0) {
      maxSpeed *= 0.62;
    }
    if (this.boostTimer > 0) {
      maxSpeed += this.boostPower;
    }

    // 纵向加减速
    if (this.spinTimer > 0) {
      this.speed *= Math.max(0, 1 - dt * 2.5);
    } else if (throttle > 0) {
      const accel = this.boostTimer > 0 ? 52 : 28;
      this.speed += accel * throttle * dt;
    } else if (throttle < 0) {
      this.speed += 34 * throttle * dt;
    } else {
      // 自然滑行阻力
      this.speed *= Math.max(0, 1 - dt * 1.4);
    }

    if (this.speed > maxSpeed) {
      this.speed += (maxSpeed - this.speed) * Math.min(1, dt * 4.5);
    }
    if (this.speed < -14) this.speed = -14;

    // 跳跃与三段漂移蓄力（Mini-Turbo）
    if (raceActive && !this.finished && this.spinTimer <= 0) {
      if (driftPressed && !this.isDrifting && this.speed > 20 && Math.abs(steer) > 0.15) {
        this.isDrifting = true;
        this.driftDir = steer > 0 ? 1 : -1;
        this.driftCharge = 0;
        this.driftTier = 0;
        this.velY = 6.2; // 经典马车起漂小跳
        if (this.isPlayer) sound.playJump();
      } else if (this.isDrifting) {
        if (!driftPressed || this.speed < 14) {
          // 释放漂移涡轮！
          if (this.driftTier === 1) this.giveBoost(0.75, 16);
          else if (this.driftTier === 2) this.giveBoost(1.25, 22);
          else if (this.driftTier === 3) this.giveBoost(1.85, 28);
          if (this.driftTier > 0 && this.isPlayer) sound.playBoost();
          this.isDrifting = false;
          this.driftCharge = 0;
          this.driftTier = 0;
        } else {
          // 漂移蓄力累积
          const chargeRate = steer * this.driftDir > 0 ? 1.25 : 0.7;
          this.driftCharge += dt * chargeRate;
          if (this.driftCharge >= 2.2) this.driftTier = 3;
          else if (this.driftCharge >= 1.35) this.driftTier = 2;
          else if (this.driftCharge >= 0.55) this.driftTier = 1;
        }
      }
    }

    // 转向角速度
    const speedFactor = Math.min(1, Math.abs(this.speed) / 16);
    const reverseSign = this.speed >= -0.5 ? 1 : -1;
    let turnRate = 0;
    if (this.isDrifting) {
      // 漂移时保持内切角，可微调内外线
      turnRate = (this.driftDir * 1.15 + steer * 0.65) * 1.55;
    } else {
      turnRate = steer * 2.05 * speedFactor * reverseSign;
    }
    if (this.spinTimer <= 0) {
      this.yaw += turnRate * dt;
    }

    // 位置积分
    this.pos.x += Math.sin(this.yaw) * this.speed * dt;
    this.pos.z += Math.cos(this.yaw) * this.speed * dt;

    // 防止冲出岛屿太远（软边界弹性回推）
    const maxLateral = halfRoad + 6.5;
    const afterClosest = track.findClosest(this.pos.x, this.pos.z, this.trackIndex);
    if (Math.abs(afterClosest.lateral) > maxLateral) {
      const clamped = Math.sign(afterClosest.lateral) * maxLateral;
      this.pos.x = afterClosest.sample.pos.x + afterClosest.sample.right.x * clamped;
      this.pos.z = afterClosest.sample.pos.z + afterClosest.sample.right.z * clamped;
      this.speed *= 0.85;
    }

    // 垂直跳跃与贴合起伏路面
    this.velY -= 24 * dt;
    this.hopOffset += this.velY * dt;
    if (this.hopOffset < 0) {
      this.hopOffset = 0;
      this.velY = 0;
    }
    this.pos.y = afterClosest.sample.pos.y + this.hopOffset;

    // 逆行检测
    const forwardDot =
      Math.sin(this.yaw) * afterClosest.sample.tangent.x +
      Math.cos(this.yaw) * afterClosest.sample.tangent.z;
    this.wrongWay = raceActive && !this.finished && forwardDot < -0.35 && this.speed > 5;

    // 圈数与进度计算（通过半程检查点防倒车刷圈）
    const curT = afterClosest.t;
    if (curT > 0.35 && curT < 0.7) {
      this.maxHalfway = true;
    }
    if (this.lastT > 0.85 && curT < 0.15 && this.maxHalfway && raceActive && !this.finished) {
      const lapDuration = raceTime - this.lapStartTime;
      if (lapDuration < this.bestLapTime) this.bestLapTime = lapDuration;
      this.lapStartTime = raceTime;
      this.maxHalfway = false;

      if (this.lap >= totalLaps) {
        this.finished = true;
        this.finishTime = raceTime;
        if (onFinish) onFinish(this);
      } else {
        this.lap += 1;
        if (onLapComplete) onLapComplete(this, this.lap);
      }
    }
    this.lastT = curT;
    this.totalProgress = (this.lap - 1) + curT;

    // ==================== 赛道互动元素碰撞 ====================
    // 1. 加速板
    for (const pad of track.boostPads) {
      const dx = this.pos.x - pad.pos.x;
      const dz = this.pos.z - pad.pos.z;
      if (dx * dx + dz * dz < pad.radius * pad.radius) {
        if (this.boostTimer < 0.8) {
          this.giveBoost(1.2, 26);
          if (this.isPlayer) sound.playBoost();
        }
      }
    }

    // 2. 问号道具箱
    for (const box of track.itemBoxes) {
      if (!box.active) continue;
      const dx = this.pos.x - box.pos.x;
      const dz = this.pos.z - box.pos.z;
      if (dx * dx + dz * dz < 2.4 * 2.4) {
        box.active = false;
        box.mesh.visible = false;
        box.respawnTimer = 3.2;
        const myRank = racers.filter((r) => r.totalProgress > this.totalProgress).length + 1;
        this.startItemRoll(myRank, racers.length);
      }
    }

    // 3. 金币
    for (const coin of track.coins) {
      if (!coin.active) continue;
      const dx = this.pos.x - coin.pos.x;
      const dz = this.pos.z - coin.pos.z;
      if (dx * dx + dz * dz < 2.0 * 2.0) {
        coin.active = false;
        coin.mesh.visible = false;
        coin.respawnTimer = 10;
        if (this.coins < 10) this.coins++;
        if (this.isPlayer) sound.playCoin();
      }
    }

    // 4. 车手之间碰撞（无敌星可撞飞对手）
    for (const other of racers) {
      if (other === this) continue;
      const dx = this.pos.x - other.pos.x;
      const dz = this.pos.z - other.pos.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < 2.1 * 2.1 && distSq > 0.001) {
        const dist = Math.sqrt(distSq);
        const push = (2.1 - dist) * 0.5;
        this.pos.x += (dx / dist) * push;
        this.pos.z += (dz / dist) * push;
        if (this.starTimer > 0 && other.starTimer <= 0 && other.spinTimer <= 0) {
          other.triggerSpinOut();
          if (onAnnounce) onAnnounce(`${this.name} 无敌撞飞了 ${other.name}！`);
        }
      }
    }

    // ==================== 更新 3D 模型动画 ====================
    this.updateVisuals(dt, steer);
  }

  updateVisuals(dt, steer) {
    const m = this.model;
    m.root.position.copy(this.pos);
    m.root.rotation.y = this.yaw;

    // 转向与压弯倾侧
    this.steerVisual += (steer - this.steerVisual) * Math.min(1, dt * 10);
    m.frontSteerGroup.rotation.y = this.steerVisual * 0.45;

    const driftVisualYaw = this.isDrifting ? this.driftDir * 0.34 : 0;
    const spinYaw = this.spinTimer > 0 ? this.spinTimer * 14 : 0;
    m.tiltGroup.rotation.y = driftVisualYaw + spinYaw;
    m.tiltGroup.rotation.z = -this.steerVisual * 0.22 - (this.isDrifting ? this.driftDir * 0.16 : 0);

    // 车轮与脚踏高速旋转
    this.wheelAngle += this.speed * dt * 1.4;
    this.pedalAngle += this.speed * dt * 0.85;
    m.frontWheel.rotation.x = this.wheelAngle;
    m.rearWheelL.rotation.x = this.wheelAngle;
    m.rearWheelR.rotation.x = this.wheelAngle;
    m.pedalGroup.rotation.x = this.pedalAngle;

    // 鹈鹕喉囊与翅膀动态（加速时鼓大喉囊并微微拍打翅膀）
    const boostScale = this.boostTimer > 0 ? 1.32 : 1.0;
    m.pouch.scale.set(0.68 * boostScale, 0.82 * boostScale, 1.75 * boostScale);
    const flap = Math.sin(this.pedalAngle * 1.5) * (this.boostTimer > 0 ? 0.28 : 0.08);
    m.wingL.rotation.z = flap;
    m.wingR.rotation.z = -flap;

    // 排气管加速火焰
    const showFlame = this.boostTimer > 0;
    m.flames.forEach((f) => {
      f.visible = showFlame;
      if (showFlame) {
        f.scale.setScalar(0.85 + Math.random() * 0.45);
      }
    });
    if (showFlame) {
      m.flameMat.color.setHex(this.starTimer > 0 ? 0xfacc15 : 0x38bdf8);
    }

    // 漂移三档火花
    const showSpark = this.isDrifting && this.driftTier > 0;
    const tierColors = [0x38bdf8, 0x38bdf8, 0xf97316, 0xc084fc];
    m.sparkMat.color.setHex(tierColors[this.driftTier]);
    m.sparks.forEach((s) => {
      s.visible = showSpark;
      if (showSpark) {
        s.rotation.y += dt * 12;
        s.scale.setScalar(0.6 + this.driftTier * 0.35 + Math.random() * 0.25);
      }
    });

    // 彩虹无敌星变色
    if (this.starTimer > 0) {
      m.bodyMat.color.setHSL((performance.now() * 0.004) % 1, 0.9, 0.65);
    } else {
      m.bodyMat.color.setHex(m.baseFeatherColor);
    }
  }
}
