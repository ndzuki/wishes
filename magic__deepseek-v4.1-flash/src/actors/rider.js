// 骑手控制器：载具（摩托）与步行两套状态机，含赛博坡道跳跃、氮气、碰撞反馈。
// 输入抽象为 { throttle, brake, steer(-1..1), handbrake, nitro, jump, interact, horn }。
import * as THREE from 'three';
import { CFG } from '../config.js';
import { clamp, damp, dampAngle, forwardFromYaw } from '../core/utils.js';

const B = CFG.bike;

export class Rider {
  constructor(city) {
    this.city = city;
    // 性能参数（会被 game 里的改装等级覆盖，不再修改共享的 CFG 对象）
    this.engineLevel = 0;
    this.gripLevel = 0;
    this.nitroLevel = 0;
    this.armorLevel = 0;
    this.mode = 'bike'; // 'bike' | 'foot' | 'air'
    this.pos = new THREE.Vector3(0, 0, 74);
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.speed = 0;         // 沿朝向的标量速度（用于 HUD 与动画）
    this.lateral = 0;
    this.steer = 0;
    this.steerTarget = 0;
    this.accel = 0;
    this.nitro = 1;         // 0..1
    this.nitroActive = false;
    this.air = false;
    this.vy = 0;
    this.y = 0;
    this.grounded = true;
    this.leaning = 0;
    this.landShake = 0;
    this.crashShake = 0;
    this.wobble = 0;
    this.onRamp = false;
    this.speedKph = 0;
    this.boostCharge = 0;
    this.invuln = 0;
    this.lastCrash = 0;
    this.jumpCooldown = 0;
    this.animPhase = 0;
    this.walkPhase = 0;
    this.footVel = new THREE.Vector3();
    this.desiredYaw = 0;
    this.driftAmount = 0;
    this.skid = 0;
    this.events = [];       // 供主循环消费的事件（碰撞、落地、拾取范围等）
  }

  // 改装等级 → 物理参数。engine 提升极速与加速，grip 提升转向与侧向抓地，nitro 提升氮气极速与回充。
  setUpgrades(levels = {}) {
    this.engineLevel = Math.max(0, Math.min(4, levels.engine || 0));
    this.gripLevel = Math.max(0, Math.min(4, levels.grip || 0));
    this.nitroLevel = Math.max(0, Math.min(4, levels.nitro || 0));
    this.armorLevel = Math.max(0, Math.min(4, levels.armor || 0));
  }
  get engineBonus() { return 1 + this.engineLevel * 0.13; }
  get gripBonus() { return 1 + this.gripLevel * 0.17; }
  get nitroBonus() { return 1 + this.nitroLevel * 0.13; }

  emit(type, data = {}) { this.events.push({ type, ...data }); }
  consumeEvents() { const e = this.events; this.events = []; return e; }

  // -------------------------------------------------- 上/下车
  mount(pos) {
    this.mode = 'bike';
    if (pos) this.pos.copy(pos);
    this.y = 0; this.air = false; this.vy = 0;
  }
  dismount() {
    this.mode = 'foot';
    this.speed = 0;
    this.vel.set(0, 0, 0);
    // 站到车侧
    const side = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).multiplyScalar(1.6);
    this.pos.add(side);
  }

  reset(x, z, yaw = 0) {
    // 标记本次是瞬移：主循环会把相机与模型位置立刻对齐，避免出现"镜头留在原地"的观感
    this.teleported = true;
    this.pos.set(x, 0, z);
    this.vel.set(0, 0, 0);
    this.yaw = yaw;
    this.speed = 0;
    this.y = 0;
    this.vy = 0;
    this.air = false;
    this.leaning = 0;
    this.nitro = 1;
    this.driftAmount = 0;
  }

  // -------------------------------------------------- 主更新
  update(dt, input) {
    if (dt > 0.1) dt = 0.1;
    this.invuln = Math.max(0, this.invuln - dt);
    this.jumpCooldown = Math.max(0, this.jumpCooldown - dt);
    // 转向平滑：键盘输入 → 转向量
    this.steerTarget = input.steer;
    const turnLambda = this.mode === 'bike' ? 7.5 : 12;
    this.steer = damp(this.steer, this.steerTarget, turnLambda, dt);

    if (this.mode === 'bike') this._updateBike(dt, input);
    else this._updateFoot(dt, input);

    this.speedKph = Math.abs(this.speed) * 3.6;
    if (this.crashShake > 0) this.crashShake = Math.max(0, this.crashShake - dt * 2.4);
    if (this.landShake > 0) this.landShake = Math.max(0, this.landShake - dt * 3.5);
  }

  _updateBike(dt, input) {
    const forward = forwardFromYaw(this.yaw);
    const right = new THREE.Vector3(-forward.z, 0, forward.x);

    // --- 氮气
    // 氮气升级：消耗更慢、回充更快、极速更高
    const wantNitro = input.nitro && this.nitro > 0.05 && !this.air;
    const drainRate = B.boostDrain / (1 + this.nitroLevel * 0.18);
    const regenRate = B.boostRegen * (1 + this.nitroLevel * 0.35);
    if (wantNitro) {
      this.nitro = Math.max(0, this.nitro - drainRate * dt);
      if (!this.nitroActive) this.emit('nitroStart');
    } else {
      this.nitro = Math.min(1, this.nitro + regenRate * dt);
      if (this.nitroActive) this.emit('nitroEnd');
    }
    this.nitroActive = wantNitro;

    // 极速：引擎升级 → 常规极速；氮气升级 → 氮气极速
    const maxSpeed = wantNitro
      ? B.boostSpeed * this.nitroBonus * this.engineBonus
      : B.maxSpeed * this.engineBonus;
    // --- 纵向动力
    let accelForce = 0;
    if (input.throttle > 0) accelForce += B.accel * this.engineBonus * input.throttle * (wantNitro ? 1.65 : 1);
    if (input.brake > 0) {
      if (this.speed > 0.5) accelForce -= B.brake * input.brake;
      else accelForce -= B.accel * 0.55 * input.brake;
    }
    // 阻力：氮气时整流罩收拢、风阻显著下降（否则极速被阻力锁死，升级无感）
    const dragScale = wantNitro ? 0.6 : 1.0;
    const drag = (B.drag * this.speed * Math.abs(this.speed) * 0.035 + B.drag * this.speed * 0.35) * dragScale;
    accelForce -= drag;
    // 离地时不能加速太多
    if (this.air) accelForce *= 0.25;
    this.accel = accelForce;
    this.speed += accelForce * dt;
    if (this.speed > maxSpeed) this.speed = damp(this.speed, maxSpeed, 2.2, dt);
    if (this.speed < -B.reverseMax) this.speed = -B.reverseMax;

    // --- 转向（速度越快转向幅度越小，但有最小可转向量）
    const speedFactor = clamp(Math.abs(this.speed) / 9, 0, 1);
    // 抓地升级 → 转向更灵敏（高速时尤其明显）
    const steerAuthority = B.steerRate * this.gripBonus * (0.35 + 0.65 * speedFactor) * (this.speed < 0 ? -1 : 1);
    const directionSign = this.speed >= 0 ? 1 : -1;
    const turnRate = this.steer * steerAuthority * directionSign * (this.air ? 0.35 : 1);
    this.yaw += turnRate * dt;

    // --- 漂移：刹车+转向时产生侧滑与角度偏移
    const drifting = input.handbrake || (input.brake > 0.5 && Math.abs(this.speed) > 12 && Math.abs(this.steer) > 0.4);
    this.driftAmount = damp(this.driftAmount, drifting ? 1 : 0, 5, dt);
    this.skid = Math.min(1, this.skid + (drifting ? dt * 2.2 : -dt * 3));
    // 抓地越高，漂移时车头与行进方向的角度差越小（更贴地、更可控）
    const driftYawOffset = this.driftAmount * this.steer * 0.55 / this.gripBonus;
    const travelYaw = this.yaw + driftYawOffset;
    const travel = forwardFromYaw(travelYaw);

    // --- 位移
    this.pos.x += travel.x * this.speed * dt;
    this.pos.z += travel.z * this.speed * dt;

    // --- 跳跃 / 坡道
    const rampH = this.city.rampHeightAt(this.pos.x, this.pos.z);
    if (rampH > 0.2 && this.speed > 8) {
      this.onRamp = true;
      this.y = Math.max(this.y, rampH);
      if (this.y > 1.2 && !this.air) {
        this.air = true;
        this.vy = Math.min(14, this.speed * 0.38 + rampH * 0.55) + 2.2;
        this.emit('rampJump', { height: rampH, speed: this.speed });
      }
    } else {
      this.onRamp = false;
    }
    // 手动跳跃（摩托特技跳跃，配合空中姿态）
    if (input.jump && !this.air && this.jumpCooldown <= 0 && Math.abs(this.speed) > 3) {
      this.air = true;
      this.vy = 6.4;
      this.jumpCooldown = 0.8;
      this.emit('jump');
    }

    if (this.air) {
      this.vy -= 24 * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) {
        const impact = Math.abs(this.vy);
        this.y = 0; this.vy = 0; this.air = false;
        this.landShake = Math.min(1, impact / 18);
        this.emit('land', { impact });
        // 硬着陆掉速
        this.speed *= 0.86;
      }
    } else {
      // 贴地（平滑）
      this.y = damp(this.y, 0, 12, dt);
    }

    // --- 碰撞（建筑）
    const before = { x: this.pos.x, z: this.pos.z };
    const collided = this.city.resolveCollision(this.pos, B.radius + 0.35);
    if (collided) {
      const moved = Math.hypot(this.pos.x - before.x, this.pos.z - before.z);
      const impactSpeed = Math.abs(this.speed);
      if (impactSpeed > 7 && this.lastCrash <= 0) {
        this.emit('crash', { speed: impactSpeed, x: this.pos.x, z: this.pos.z, pos: this.pos.clone() });
        this.lastCrash = 0.5;
        this.crashShake = Math.min(1, impactSpeed / 30);
      }
      this.speed *= 0.42;
      // 沿墙滑动：把速度矢量投影到墙面切线
      const n = new THREE.Vector3(this.pos.x - before.x, 0, this.pos.z - before.z).normalize();
      if (n.lengthSq() > 0.001) {
        const fwd = forwardFromYaw(this.yaw);
        const dot = fwd.dot(n);
        if (dot < -0.2) {
          // 正面撞击：稍微回弹
          this.speed = -Math.abs(this.speed) * 0.18;
        }
      }
    }
    this.lastCrash = Math.max(0, this.lastCrash - dt);

    // --- 车身视觉姿态
    this.leaning = damp(this.leaning, -this.steer * clamp(Math.abs(this.speed) / 20, 0, 1) * 0.5, 6, dt);
    this.wobble = damp(this.wobble, this.air ? Math.sin(this.yaw * 3) * 0.2 : 0, 4, dt);

    // --- 世界边界
    // 相对速度矢量（用于外部系统判断）
    this.vel.copy(travel).multiplyScalar(this.speed);
    this.vel.y = this.vy;
  }

  _updateFoot(dt, input) {
    const forward = forwardFromYaw(this.yaw);
    const right = new THREE.Vector3(-forward.z, 0, forward.x);
    const targetSpeed = input.sprint ? CFG.onFoot.runSpeed : CFG.onFoot.walkSpeed;
    // 移动方向：由输入组合
    const moveZ = input.throttle - input.brake; // 前后
    const moveX = input.steer;
    let move = new THREE.Vector3(
      forward.x * moveZ + right.x * moveX,
      0,
      forward.z * moveZ + right.z * moveX
    );
    const len = move.length();
    if (len > 1) move.normalize();
    const wantVel = move.multiplyScalar(targetSpeed);
    this.footVel.lerp(wantVel, 1 - Math.exp(-9 * dt));
    this.pos.x += this.footVel.x * dt;
    this.pos.z += this.footVel.z * dt;
    // 朝向：面向移动方向（平滑）
    if (len > 0.1) {
      const targetYaw = Math.atan2(-this.footVel.x, -this.footVel.z);
      this.yaw = dampAngle(this.yaw, targetYaw, 12, dt);
    }
    this.speed = this.footVel.length();
    this.accel = 0;

    // 跳跃 / 重力
    if (input.jump && this.grounded && this.jumpCooldown <= 0) {
      this.vy = CFG.onFoot.jump;
      this.grounded = false;
      this.jumpCooldown = 0.45;
      this.emit('jump');
    }
    if (!this.grounded) {
      this.vy -= 26 * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0; this.vy = 0; this.grounded = true;
        this.landShake = 0.25;
        this.emit('land', { impact: 4 });
      }
    } else {
      this.y = damp(this.y, 0, 16, dt);
    }
    this.vel.copy(this.footVel);

    // 碰撞
    const before = { x: this.pos.x, z: this.pos.z };
    if (this.city.resolveCollision(this.pos, CFG.onFoot.radius + 0.3)) {
      // 被挡住时清空该方向速度，避免抖动
      this.footVel.multiplyScalar(0.2);
    }
    this.leaning = damp(this.leaning, 0, 8, dt);
  }

  // 传送到车旁并挂上
  teleportToBike(x, z, yaw) { this.mode = 'bike'; this.reset(x, z, yaw); }
}
