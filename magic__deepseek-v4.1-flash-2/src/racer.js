// 骑士（玩家/AI 共用）：物理、竞速状态机、近战判定、摔车与复位。
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { clamp, damp, lerp, rand, wrapAngle, wrapDelta } from './util.js';
import { createRiderVisual, createHelmet, createPipe } from './models.js';

const P = CONFIG.physics;
const C = CONFIG.combat;
const R = CONFIG.rider;

let uid = 0;

export class Racer {
  constructor({ name, isPlayer = false, paint, trim, number, jacket, pouch, helmet, difficulty, laneOffset = 0 }) {
    this.id = `racer-${++uid}`;
    this.name = name;
    this.isPlayer = isPlayer;
    this.difficulty = difficulty;
    this.laneOffset = laneOffset;

    this.mesh = createRiderVisual({ paint, trim, number, jacket, pouch, helmet });
    this.parts = this.mesh.userData;
    this.helmetColor = helmet;

    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.yaw = 0;
    this.speed = 0;
    this.lateral = 0;
    this.trackS = 0;
    this.trackIndex = 0;

    this.health = R.maxHealth;
    this.stamina = 1;
    this.nitro = 0.6;

    this.lean = 0;
    this.wheelSpin = 0;
    this.bodyPitch = 0;
    this.bodyRoll = 0;

    // 竞速
    this.lap = 0;
    this.completedLaps = 0;
    this.finished = false;
    this.finishTime = 0;
    this.place = 0;
    this.progress = 0; // 累计里程（用于名次）
    this.lastS = 0;
    this.bestLap = Infinity;
    this.lapStart = 0;

    // 战斗
    this.attack = null; // { type, time, hitDone }
    this.cooldown = 0;
    this.hitStun = 0;
    this.crashTimer = 0;
    this.crashed = false;
    this.invuln = 0;
    this.takedowns = 0;
    this.lastHitBy = null;

    // 视觉
    this.helmetLost = false;
    this.helmetMesh = null;
    this.cameraShake = 0;

    this.pipe = createPipe();
    this.pipe.visible = false;
    this.parts.rider.add(this.pipe);
    this.pipe.position.set(0.42, 0.42, -0.1);

    this.input = { steer: 0, throttle: false, brake: false, boost: false };
    this.wantAttack = null;
    this._yawRate = 0;
    this._wallClock = 0;
    this._effectiveYawRate = 0;

    this.collisionRadius = R.radius;
    this.mesh.visible = true;
  }

  resetAt(track, s, lateral) {
    const frame = track.frameAt(s);
    this.trackS = s;
    this.lastS = s;
    this.lateral = lateral;
    this.progress = s;
    this.position.copy(frame.pos).addScaledVector(frame.right, lateral);
    this.position.y += 0.02;
    this.velocity.set(0, 0, 0);
    this.yaw = Math.atan2(frame.tangent.x, frame.tangent.z);
    this.speed = 0;
    this.health = R.maxHealth;
    this.stamina = 1;
    this.nitro = 0.55;
    this.invuln = C.startInvuln;
    this.crashed = false;
    this.crashTimer = 0;
    this.attack = null;
    this.cooldown = 0;
    this.hitStun = 0;
    this.lap = -1; // 发车格在起跑线后方：越过起跑线时 lap 变为 0（进入第 1 圈）
    this.completedLaps = 0;
    this.finished = false;
    this.finishTime = 0;
    this.bestLap = Infinity;
    this.lapStart = 0;
    this.takedowns = 0;
    this._wasCrashed = false;
    this._lastBumpDamageAt = -99;
    this._respawnedAwaitingEvent = false;
    this.syncMesh(track);
  }

  /** 每帧物理推进；返回本帧发生的战斗事件供上层处理音效/飘字 */
  update(dt, track, raceTime, events = []) {
    if (this.crashed) {
      this._updateCrash(dt, track, events);
      this.syncMesh(track);
      return events;
    }

    const frame = track.frameAt(this.trackS);
    const onRoad = Math.abs(this.lateral) < frame.halfWidth + 0.6;
    const throttle = this.input.throttle ? 1 : 0;
    const brake = this.input.brake ? 1 : 0;
    const boosting = this.input.boost && this.nitro > 0.02;

    // ---------- 速度 ----------
    const maxSpeed = boosting ? P.boostSpeed : P.maxSpeed;
    if (boosting) {
      this.nitro = clamp(this.nitro - P.nitroDrain * dt, 0, 1);
    } else {
      this.nitro = clamp(this.nitro + P.nitroRegen * dt, 0, 1);
    }

    if (this.hitStun > 0) {
      // 被击中时短暂失控：只能滑行
      this.hitStun -= dt;
      this.speed -= (P.coastDrag * 1.6 + 6) * dt;
    } else if (brake > 0) {
      this.speed -= P.brakeDecel * dt;
    } else if (throttle > 0) {
      let accel = boosting ? P.boostAcceleration : P.acceleration;
      // 追赶补偿：落后领先者较多时给一点额外推力（只对玩家，温和幅度）
      if (this.isPlayer && this.catchUp) accel *= this.catchUp;
      // 高速段加速度衰减，制造「拉到极限」的手感
      const ratio = clamp(this.speed / maxSpeed, 0, 1);
      this.speed += accel * (1 - ratio * 0.72) * dt;
    } else {
      this.speed -= P.coastDrag * dt;
    }

    if (!onRoad) {
      this.speed -= P.offroadDrag * dt;
      // 越野阻力与抖动
      this.bodyRoll = damp(this.bodyRoll, rand(-0.12, 0.12), 22, dt);
    }

    this.speed = clamp(this.speed, 0, P.boostSpeed);

    // ---------- 转向 ----------
    // 低速灵活、高速迟钝；被击中时转向权重大幅降低
    const speedRatio = clamp(this.speed / P.maxSpeed, 0, 1);
    const yawRate = lerp(P.maxYawRate, P.minYawRate, speedRatio);
    const controlScale = this.hitStun > 0 ? 0.18 : 1;
    const steerInput = clamp(this.input.steer, -1, 1) * controlScale;
    // 前进方向为 (sin yaw, 0, cos yaw)，yaw += (+rate)，则 d(forward)/dt = (cos yaw, 0, -sin yaw)·rate
    // 而 right 向量 = (cos yaw, 0, -sin yaw)，所以 steer > 0（右转）对应 yaw 增大
    const targetYawRate = steerInput * yawRate * (0.35 + speedRatio * 0.75);
    this._yawRate = damp(this._yawRate ?? 0, targetYawRate, P.yawResponse, dt);

    if (this.hitStun <= 0) {
      this.yaw += this._yawRate * dt;
    }

    // 实际生效的偏航角速度（被硬直压住时视觉不应压弯）
    this._effectiveYawRate = this.hitStun > 0 ? 0 : this._yawRate;
    // 车身视觉压弯：右转（+yawRate）时车手向弯心（世界右侧 +x）倾。
    // 模型内车头朝 -z、右为 +x；绕 z 轴负角度使车顶向 +x 倒，因此取负号。
    const targetLean = clamp(this._effectiveYawRate * 0.55 * (0.4 + speedRatio), -P.leanMax, P.leanMax);
    this.lean = damp(this.lean, targetLean, 8, dt);

    // ---------- 位移 ----------
    const forward = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    this.velocity.copy(forward).multiplyScalar(this.speed);
    // 侧向漂移：只有高速大幅转向时轻微外滑
    const slip = clamp(-this._yawRate * this.speed * 0.012, -2.6, 2.6);
    const right = new THREE.Vector3(forward.z, 0, -forward.x);
    this.velocity.addScaledVector(right, slip);

    this.position.addScaledVector(this.velocity, dt);
    this.position.y = track.frameAt(this.trackS).pos.y + 0.02;

    // ---------- 赛道投影 ----------
    const proj = track.project(this.position, this.trackIndex);
    this.trackIndex = proj.index;
    this.trackS = proj.s;
    this.lateral = proj.lateral;

    // 路面高度对齐
    const groundFrame = track.frameAt(this.trackS);
    this.position.y = groundFrame.pos.y + 0.02;

    // 硬性边界：路肩外就是护栏/山体，撞上去减速并被推回
    const wall = proj.halfWidth + 5.2;
    if (Math.abs(this.lateral) > wall) {
      const sign = Math.sign(this.lateral);
      this.lateral = sign * (wall - 0.4); // 稍微弹离护栏，避免贴墙连续触发
      this.position.copy(groundFrame.pos).addScaledVector(groundFrame.right, this.lateral);
      this.position.y = groundFrame.pos.y + 0.02;
      const impact = Math.abs(this._yawRate) * 2 + this.speed * 0.02;
      // 撞墙：速度按入射角削减
      this.speed = Math.max(this.speed * 0.55, 4);
      this.cameraShake = Math.min(1, this.cameraShake + 0.35 + impact * 0.2);
      // 扣血 0.7s 节流，防止贴墙每帧扣血
      if ((this._wallClock ?? 0) <= 0) {
        this.health -= 2.0;
        this._wallClock = 0.7;
      }
      events.push({ type: 'wall', racer: this, intensity: impact });
      // 车头被推回赛道切线方向，避免下一帧继续扎进护栏
      const tangentYaw = Math.atan2(groundFrame.tangent.x, groundFrame.tangent.z);
      this.yaw = tangentYaw + wrapAngle(this.yaw - tangentYaw) * 0.45;
      this._yawRate *= 0.4;
    }
    if (this._wallClock > 0) this._wallClock -= dt;

    // 出界擦碰：轻微伤害
    if (Math.abs(this.lateral) > proj.halfWidth + 1.2 && this.speed > 24) {
      this.health -= 1.6 * dt;
    }

    // ---------- 圈数 ----------
    const prevS = this.lastS;
    // 跨线判定：从接近终点直接跳到起点附近
    const crossingDelta = prevS > track.length * 0.75 && this.trackS < track.length * 0.25;
    if (crossingDelta && !this.finished) {
      this.lap += 1;
      if (this.lap > 0) {
        // lap = 已完成的整圈数
        const lapTime = raceTime - this.lapStart;
        this.lapStart = raceTime;
        if (lapTime > 5) this.bestLap = Math.min(this.bestLap, lapTime);
        if (this.lap >= CONFIG.laps) {
          this.finished = true;
          this.finishTime = raceTime;
          events.push({ type: 'finish', racer: this });
        } else {
          events.push({ type: 'lap', racer: this, lap: this.lap, lapTime });
        }
      }
    }
    // 累计里程：跨线时 lap 同时 +1，保证连续单调
    this.progress = this.lap * track.length + this.trackS;
    this.lastS = this.trackS;

    // ---------- 恢复 ----------
    this.stamina = clamp(this.stamina + P.staminaRegen * dt, 0, 1);
    if (this.cooldown > 0) this.cooldown -= dt;
    if (this.invuln > 0) this.invuln -= dt;
    if (this.health <= 0 && !this.crashed) {
      this.startCrash(events, {
        reason: 'wrecked',
      });
    }

    // ---------- 攻击动作推进 ----------
    if (this.attack) {
      this.attack.time += dt;
      if (this.attack.time >= this.attack.duration) {
        this.attack = null;
        this.pipe.visible = false;
      }
    }

    this.syncMesh(track);
    return events;
  }

  /** 发起一次近战攻击：返回 true 表示真的挥出去了 */
  startAttack(type) {
    if (this.crashed || this.attack || this.cooldown > 0 || this.hitStun > 0) return false;
    const cfg = type === 'kick' ? { duration: 0.52, hitAt: 0.16, range: C.kickRange, dmg: C.kickDamage, cost: P.staminaDrain.kick, cd: C.kickCooldown } : { duration: 0.36, hitAt: 0.1, range: C.punchRange, dmg: C.punchDamage, cost: P.staminaDrain.punch, cd: C.punchCooldown };
    if (this.stamina < cfg.cost) return false;
    this.stamina -= cfg.cost;
    this.attack = { type, time: 0, duration: cfg.duration, hitAt: cfg.hitAt, range: cfg.range, dmg: cfg.dmg, hitDone: false, cd: cfg.cd };
    this.cooldown = cfg.cd;
    this.pipe.visible = type === 'kick';
    return true;
  }

  /** 判定是否命中目标；命中返回伤害值 */
  takeHit({ damage, from, knockback = C.knockback, stun = C.hitStun }) {
    if (this.crashed) return false;
    // 统一在入口处做无敌帧判定：resolveAttacks 已过滤，但撞击等其它路径也可能调用
    if (this.invuln > 0) return false;
    this.health -= damage;
    this.hitStun = Math.max(this.hitStun, stun);
    this.invuln = C.hitInvuln;
    this.lastHitBy = from ?? null;
    this.cameraShake = Math.min(1.2, this.cameraShake + 0.4);
    // 被撞歪：朝侧向推一段
    const push = new THREE.Vector3().subVectors(this.position, from?.position ?? this.position);
    push.y = 0;
    if (push.lengthSq() < 1e-4) push.set(rand(-1, 1), 0, rand(-1, 1));
    push.normalize();
    this.position.addScaledVector(push, knockback * 0.32);
    // 速度损失与朝向扰动
    this.speed *= 0.78;
    this.yaw += rand(-0.16, 0.16);
    if (this.health <= 0) {
      this.startCrash(null, { reason: 'ko', by: from, silent: true });
    }
    return true;
  }

  startCrash(events, info = {}) {
    if (this.crashed) return;
    this.crashed = true;
    this.crashTimer = R.crashTime;
    this.speed *= 0.35;
    this.attack = null;
    this.pipe.visible = false;
    this.hitStun = 0;
    this.crashInfo = info;
    // 掉头盔
    if (!this.helmetMesh) {
      this.helmetMesh = createHelmet(this.helmetColor);
      this.helmetMesh.position.copy(this.position).add(new THREE.Vector3(0, 1.7, 0));
      this.helmetMesh.visible = false;
      this.mesh.parent?.add(this.helmetMesh);
    }
    this.helmetMesh.visible = true;
    const headWorld = new THREE.Vector3();
    this.parts.headPivot.getWorldPosition(headWorld);
    this.helmetMesh.position.copy(headWorld);
    this.helmetMesh.userData.vel = new THREE.Vector3(rand(-4, 4), rand(4, 7), rand(-4, 4));
    this.helmetMesh.userData.spin = new THREE.Vector3(rand(-8, 8), rand(-8, 8), rand(-8, 8));
    this.helmetMesh.userData.life = 2.6;
    this.helmetMesh.userData.groundY = this.position.y + 0.18;
    this._respawnedAwaitingEvent = false;
  }

  _updateCrash(dt, track, events) {
    this.crashTimer -= dt;
    // 滑行摩擦
    this.speed = Math.max(0, this.speed - 16 * dt);
    const forward = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    this.position.addScaledVector(forward, this.speed * dt);
    this.lateral = track.project(this.position, this.trackIndex).lateral;
    this.trackS = track.project(this.position, this.trackIndex).s;
    this.lean = damp(this.lean, 1.25, 4, dt);
    this.bodyPitch = damp(this.bodyPitch, -0.5, 3, dt);

    // 头盔滚动
    if (this.helmetMesh && this.helmetMesh.visible) {
      const u = this.helmetMesh.userData;
      u.life -= dt;
      u.vel.y -= 20 * dt;
      this.helmetMesh.position.addScaledVector(u.vel, dt);
      this.helmetMesh.rotation.x += u.spin.x * dt;
      this.helmetMesh.rotation.y += u.spin.y * dt;
      this.helmetMesh.rotation.z += u.spin.z * dt;
      if (this.helmetMesh.position.y < u.groundY) {
        this.helmetMesh.position.y = u.groundY;
        u.vel.y *= -0.35;
        u.vel.x *= 0.7;
        u.vel.z *= 0.7;
        u.spin.multiplyScalar(0.6);
      }
      if (u.life <= 0) this.helmetMesh.visible = false;
    }

    if (this.crashTimer <= 0) {
      // 复位：回到赛道中心附近，恢复部分体力
      this.crashed = false;
      const frame = track.frameAt(this.trackS);
      this.lateral = clamp(this.lateral, -frame.halfWidth + 2, frame.halfWidth - 2);
      this.position.copy(frame.pos).addScaledVector(frame.right, this.lateral);
      this.position.y = frame.pos.y + 0.02;
      this.yaw = Math.atan2(frame.tangent.x, frame.tangent.z);
      this.speed = 8;
      this.health = R.respawnHealth;
      this.stamina = 0.6;
      this.invuln = R.respawnInvuln;
      this.bodyPitch = 0;
      this.lean = 0;
      this._yawRate = 0;
    }
  }

  syncMesh(track) {
    this.mesh.position.copy(this.position);
    // 模型坐标系里车头朝向 -z，而前进方向为 (sin yaw, 0, cos yaw)，故加 PI 对齐
    this.mesh.rotation.y = this.yaw + Math.PI;

    const speedRatio = clamp(this.speed / P.maxSpeed, 0, 1);
    // 车身侧倾与前后俯仰
    // rotation.z 取负：lean>0（右转）时车顶倒向世界右侧 +x
    this.parts.bike.rotation.z = -this.lean * (this.crashed ? 1 : 0.55);
    const targetPitch = this.crashed ? this.bodyPitch : (-this.input.brake ? 0.06 : -this.input.throttle ? 0.04 : 0) * (0.4 + speedRatio);
    this.parts.bike.rotation.x = damp(this.parts.bike.rotation.x, targetPitch, 8, 1 / 60);

    // 车手随车倾斜（上身反向稳定一点，看起来更自然）
    this.parts.rider.rotation.z = -this.lean * (this.crashed ? 1 : 0.28);
    this.parts.rider.rotation.x = this.crashed ? -0.9 : 0.06 + speedRatio * 0.12;

    // 头部朝向：轻微朝弯内
    // 弯内看向车头方向：先取反再限制范围（范围必须低→高）
    this.parts.headPivot.rotation.y = clamp(this.lean * 0.5, -0.4, 0.4);
    this.parts.headPivot.rotation.x = this.crashed ? 0.8 : 0;

    // 车轮旋转
    this.wheelSpin += this.speed * 1.9;
    this.parts.wheelFront.rotation.x = this.wheelSpin;
    this.parts.wheelRear.rotation.x = this.wheelSpin;

    // 前后轮转向
    this.parts.wheelFront.rotation.y = Math.PI / 2;

    // 手臂：骑行姿势 + 攻击动画
    this._poseArms(track);

    // 车灯亮度：氮气时更亮
    const glow = this.parts.headGlow.material;
    glow.opacity = 0.35 + (this.input.boost ? 0.4 : 0) + (this.crashed ? -0.2 : 0);

    // 摔倒后整车翻转
    if (this.crashed) {
      this.parts.bike.rotation.z = 1.35;
      this.parts.rider.position.y = 0.62;
    } else {
      this.parts.rider.position.y = 0.98;
    }
  }

  _poseArms() {
    const a = this.attack;
    // 基础骑行姿势：双手前伸扶把
    const baseArmR = 0;
    const armR = this.parts.armR;
    const armL = this.parts.armL;
    if (!a) {
      armR.pivot.rotation.x = damp(armR.pivot.rotation.x, baseArmR, 12, 1 / 60);
      armR.pivot.rotation.z = damp(armR.pivot.rotation.z, -0.15, 12, 1 / 60);
      armR.elbow.rotation.x = damp(armR.elbow.rotation.x, -0.95, 12, 1 / 60);
      armL.pivot.rotation.x = damp(armL.pivot.rotation.x, baseArmR, 12, 1 / 60);
      armL.pivot.rotation.z = damp(armL.pivot.rotation.z, 0.15, 12, 1 / 60);
      armL.elbow.rotation.x = damp(armL.elbow.rotation.x, -0.95, 12, 1 / 60);
      return;
    }
    const t = clamp(a.time / a.duration, 0, 1);
    // 0→0.35 抬手，0.35→0.6 挥出，之后收回
    const swing = t < 0.35 ? t / 0.35 : t < 0.62 ? 1 - (t - 0.35) / 0.27 * 0.15 : 1 - (t - 0.62) / 0.38;
    if (a.type === 'kick') {
      // 踢腿：右腿向侧前方扫出
      const legR = this.parts.legR;
      legR.hip.rotation.y = -swing * 1.35;
      legR.hip.rotation.x = -swing * 0.65;
      legR.knee.rotation.x = swing * 0.5;
      // 身体前倾
      armR.pivot.rotation.x = swing * 0.5;
      armL.pivot.rotation.x = swing * 0.3;
    } else {
      armR.pivot.rotation.x = -swing * 2.1;
      armR.pivot.rotation.z = -0.15 - swing * 0.6;
      armR.elbow.rotation.x = -0.95 + swing * 1.4;
      armL.pivot.rotation.x = swing * 0.35;
      armL.elbow.rotation.x = -0.95 - swing * 0.2;
      // 轻微转腰
      this.parts.rider.rotation.y = -swing * 0.35;
      return;
    }
    this.parts.rider.rotation.y = 0;
  }

  /** 供 AI 或调试读取的瞬时速度（km/h） */
  get kmh() {
    return this.speed * 3.6;
  }

  get healthRatio() {
    return clamp(this.health / R.maxHealth, 0, 1);
  }

  dispose() {
    this.mesh.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
        else o.material.dispose();
      }
    });
  }
}
