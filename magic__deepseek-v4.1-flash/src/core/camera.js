// 追焦相机：载具驾驶时动态拉伸/回正，步行时第三人称；支持碰撞回避、震动、氮气拉远。
import * as THREE from 'three';
import { CFG } from '../config.js';
import { clamp, damp, dampAngle } from '../core/utils.js';

export class ChaseCamera {
  constructor(camera, city) {
    this.camera = camera;
    this.city = city;
    this.yaw = 0;
    this.yawOffset = 0;
    this.distance = CFG.camera.distance;
    this.height = CFG.camera.height;
    this.target = new THREE.Vector3();
    this.lookAt = new THREE.Vector3();
    this.shake = 0;
    this.fovBase = CFG.camera.fov;
    this.fov = this.fovBase;
    this.pos = new THREE.Vector3(0, 6, 84);
    this.look = new THREE.Vector3(0, 1, 60);
    this.roll = 0;
    this.mode = 'bike';
    this.time = 0;
    this.freeLook = { x: 0, y: 0 };
    // 开场镜头：用真实时间控制，1.8s 内从高空推向车尾；不依赖帧率
    this.intro = 1;
    this._introEndsAt = 0;
  }

  addShake(v) { this.shake = Math.min(1.4, this.shake + v); }

  // 瞬移后立刻把相机吸附到目标位置（不经过阻尼），避免镜头滞后
  snapTo(rider, isBike = true) {
    const yaw = rider.yaw;
    const dist = isBike ? this.distance : 4.2;
    const height = isBike ? this.height : 2.2;
    const back = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    this.yaw = yaw;
    this.yawOffset = 0;
    this.pos.set(rider.pos.x + back.x * dist, rider.y + height, rider.pos.z + back.z * dist);
    this.look.set(rider.pos.x, rider.y + (isBike ? 1.15 : 1.4), rider.pos.z);
    this.intro = 0;
    this._introEndsAt = 0;
    this.shake = 0;
  }

  // 由外部在进入游戏时调用，开始一段真实时间 1.8s 的开场推进
  playIntro(duration = 1.8) {
    this.intro = 1;
    this._introEndsAt = performance.now() + duration * 1000;
    this._introDuration = duration * 1000;
  }

  update(dt, rider, input, opts = {}) {
    this.time += dt;
    const isBike = rider.mode === 'bike';
    const speed = Math.abs(rider.speed);
    const speedNorm = clamp(speed / CFG.bike.maxSpeed, 0, 1.35);

    // 相机朝向跟随车头，但滞后一点（有“甩尾”感）
    const targetYaw = rider.yaw;
    this.yaw = dampAngle(this.yaw, targetYaw, isBike ? 3.6 + speedNorm * 3 : 7.5, dt);

    // 玩家用鼠标/右摇杆自由环视
    this.yawOffset = damp(this.yawOffset, input.lookX * 1.05, 10, dt);

    // 低速/静止时把镜头拉近，让鹈鹕与摩托成为画面主角；高速时再退回远景
    const nearFactor = isBike ? clamp(1 - speedNorm * 2.2, 0, 1) : 0.55;
    // 竖屏（宽高比 < 1）时视觉上更"挤"，把相机整体拉远，保证角色完整入画
    const aspect = this.camera.aspect || 1.6;
    const portraitBoost = aspect < 1.05 ? (1.05 - aspect) * 6.5 : 0;
    const dist = (isBike ? this.distance - nearFactor * 0.7 + speedNorm * 2.3 + portraitBoost : 4.2 + portraitBoost * 0.7)
      + (rider.nitroActive ? 1.2 : 0);
    const height = (isBike ? this.height - nearFactor * 0.15 + speedNorm * 0.45 + portraitBoost * 0.35 : 2.2);

    // 目标位置：车后方 + 上方
    const yawWithOffset = this.yaw + this.yawOffset;
    const back = new THREE.Vector3(Math.sin(yawWithOffset), 0, Math.cos(yawWithOffset));
    const desired = new THREE.Vector3(
      rider.pos.x + back.x * dist,
      rider.y + height,
      rider.pos.z + back.z * dist
    );
    // 看向车辆前方的点
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const lookTarget = new THREE.Vector3(
      rider.pos.x + forward.x * (isBike ? 4.2 : 1.8),
      rider.y + (isBike ? 1.15 : 1.4),
      rider.pos.z + forward.z * (isBike ? 4.2 : 1.8)
    );

    // 相机碰撞：如果前方有建筑遮挡，抬高并拉近
    this._avoidWalls(desired, rider, dist, height);

    // 平滑跟随（速度越快跟随越紧，减少拖影感）
    const follow = isBike ? 6.5 + speedNorm * 5 : 9;
    this.pos.x = damp(this.pos.x, desired.x, follow, dt);
    this.pos.y = damp(this.pos.y, desired.y, follow * 0.8, dt);
    this.pos.z = damp(this.pos.z, desired.z, follow, dt);

    // 视角目标平滑
    const lookLerp = isBike ? 8 + speedNorm * 4 : 10;
    this.look.x = damp(this.look.x, lookTarget.x, lookLerp, dt);
    this.look.y = damp(this.look.y, lookTarget.y, lookLerp, dt);
    this.look.z = damp(this.look.z, lookTarget.z, lookLerp, dt);

    // 震动：碰撞 + 落地 + 氮气抖动
    this.shake = Math.max(0, this.shake - dt * CFG.camera.shakeDecay);
    const nitroShake = rider.nitroActive ? 0.09 : 0;
    const shakeAmt = this.shake * 0.55 + nitroShake + rider.landShake * 0.35;
    const sx = (Math.sin(this.time * 61.7) + Math.sin(this.time * 37.3) * 0.5) * shakeAmt;
    const sy = (Math.sin(this.time * 53.1 + 1.7) + Math.sin(this.time * 29.9) * 0.5) * shakeAmt;
    const sz = (Math.sin(this.time * 47.3 + 3.1)) * shakeAmt * 0.5;

    // FOV：速度与氮气拉宽
    const targetFov = this.fovBase + speedNorm * 9 + (rider.nitroActive ? 8 : 0);
    this.fov = damp(this.fov, targetFov, 4, dt);

    // 摩托侧倾带来相机轻微滚转
    const targetRoll = isBike ? -rider.leaning * 0.22 : 0;
    this.roll = damp(this.roll, targetRoll, 5, dt);

    const cam = this.camera;
    cam.position.set(this.pos.x + sx, this.pos.y + sy, this.pos.z + sz);
    // 看向 target 并应用滚转
    cam.up.set(Math.sin(this.roll), Math.cos(this.roll), 0);
    cam.lookAt(this.look.x, this.look.y + sy * 0.4, this.look.z);
    cam.fov = this.fov;
    cam.updateProjectionMatrix();

    // 开场镜头推进（真实时间驱动，低帧率下也能按时结束）
    if (this._introEndsAt > 0) {
      const remain = this._introEndsAt - performance.now();
      this.intro = Math.max(0, remain / this._introDuration);
      const e = this.intro * this.intro;
      cam.position.y += e * 24;
      cam.position.z += e * 26;
      cam.lookAt(this.look.x, this.look.y + e * 6, this.look.z);
      if (this.intro <= 0) { this._introEndsAt = 0; this.intro = 0; }
    }
  }

  _avoidWalls(desired, rider, dist, height) {
    // 从角色到期望相机位置做一次粗射线：只在格子索引里查
    const dx = desired.x - rider.pos.x;
    const dz = desired.z - rider.pos.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.5) return;
    const steps = 4;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const px = rider.pos.x + dx * t;
      const pz = rider.pos.z + dz * t;
      if (this._blocked(px, pz)) {
        // 拉近并抬高
        const shrink = Math.max(0.35, t - 0.15);
        desired.x = rider.pos.x + dx * shrink;
        desired.z = rider.pos.z + dz * shrink;
        desired.y = Math.max(desired.y, height + 5.5);
        return;
      }
    }
  }

  _blocked(x, z) {
    const list = this.city.collidersNear(x, z, 2);
    for (const c of list) {
      if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1 && c.h > 6) return true;
    }
    return false;
  }
}
