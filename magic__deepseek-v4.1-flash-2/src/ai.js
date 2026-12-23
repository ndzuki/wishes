// 对手 AI：沿赛道规划线路、按曲率控速、卡位防守、伺机动手。
// 决策节奏：每 0.12s 重新评估一次，避免逐帧抖动。
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { clamp, rand, wrapAngle, wrapDelta } from './util.js';

const P = CONFIG.physics;

export class RacerAI {
  constructor(racer, { aggro = 0.5, skill = 0.85, speed = 0.95 } = {}) {
    this.racer = racer;
    this.aggro = aggro;
    this.skill = skill;
    this.speedFactor = speed;
    this.think = rand(0, 0.12);
    this.lane = racer.laneOffset;
    this.laneTarget = racer.laneOffset;
    this.laneTimer = 0;
    this.target = null;
    this.targetTimer = 0;
    this.holdNitro = 0;
    this.wander = rand(0, 100);
    this.finished = false;
    this.attackTimer = 0;
  }

  reset() {
    this.holdNitro = 0;
    this.target = null;
    this.targetTimer = 0;
    this.think = 0;
    this.attackTimer = 0;
    this.provokeCooldown = undefined;
  }

  /** 返回 input 对象给 racer */
  update(dt, track, racers, player, raceTime, opts = {}) {
    const r = this.racer;
    const input = r.input;
    if (r.crashed) {
      input.throttle = false;
      input.brake = true;
      input.steer = 0;
      input.boost = false;
      return;
    }
    const cruising = r.finished; // 完赛后仍继续沿赛道巡游

    this.think -= dt;
    this.targetTimer -= dt;
    this.laneTimer -= dt;
    this.attackTimer -= dt;
    this.provokeCooldown -= dt;
    this.holdNitro = Math.max(0, this.holdNitro - dt);

    if (this.think <= 0) {
      this.think = 0.1 + rand(0, 0.06);
      this._decide(track, racers, player, raceTime, opts);
    }

    // ---------- 转向：追踪目标横向位置 ----------
    const frame = track.frameAt(r.trackS);
    const lookAhead = clamp(r.speed * 0.42, 10, 34);
    const ahead = track.frameAt(r.trackS + lookAhead);
    const aim = new THREE.Vector3().copy(ahead.pos).addScaledVector(ahead.right, this.laneTarget);
    const to = aim.sub(r.position);
    const desiredYaw = Math.atan2(to.x, to.z);
    const err = wrapAngle(desiredYaw - r.yaw);
    input.steer = clamp(err * 2.4, -1, 1);

    // ---------- 油门/刹车：按前方曲率控速 ----------
    const curv = Math.abs(ahead.curvature) + Math.abs(frame.curvature) * 0.5;
    const vmax = P.maxSpeed * this.speedFactor * (opts.speedScale ?? 1);
    let targetSpeed = vmax;
    if (curv > 0.004) {
      targetSpeed = Math.min(targetSpeed, vmax * clamp(1.08 - curv * 14 * (1.25 - this.skill * 0.5), 0.42, 1));
    }
    // 落后/领先的橡皮筋：落后时稍快，领先玩家太多时不硬追
    if (opts.rubber) targetSpeed *= opts.rubber;

    input.throttle = r.speed < targetSpeed;
    input.brake = r.speed > targetSpeed * 1.14;
    // 氮气：直道上用，留一点给终点冲刺（完赛后不再用）
    const straight = curv < 0.0025;
    input.boost = !cruising && ((straight && r.nitro > 0.45 && r.speed > vmax * 0.6 && this.holdNitro <= 0) || (r.nitro > 0.8 && r.speed > vmax * 0.82));
    if (input.boost && r.nitro < 0.15) input.boost = false;
    if (cruising) {
      input.boost = false;
      targetSpeed = Math.min(targetSpeed, P.maxSpeed * 0.55);
      input.throttle = r.speed < targetSpeed;
      input.brake = r.speed > targetSpeed * 1.14;
    }

    // ---------- 攻击 ----------
    if (r.attack || cruising) return; // 正在挥击或已完赛巡游
    if (this.target && this.targetTimer > 0 && !this.target.crashed) {
      const d = r.position.distanceTo(this.target.position);
      const facing = new THREE.Vector3(Math.sin(r.yaw), 0, Math.cos(r.yaw)).dot(
        new THREE.Vector3().subVectors(this.target.position, r.position).setY(0).normalize(),
      );
      // 出手节奏：每次出手后强制冷却 1.1~2.4 秒，避免围殴时每秒连打
      if (this.attackTimer <= 0 && d < CONFIG.combat.kickRange + 0.4 && facing > 0.72) {
        r.wantAttack = facing > 0.86 && d < CONFIG.combat.punchRange ? 'punch' : 'kick';
        this.attackTimer = rand(1.1, 2.4) / (0.55 + this.aggro * 0.7);
      }
    }
  }

  _decide(track, racers, player, raceTime, opts) {
    const r = this.racer;

    // 横向走线：正常贴内线过弯，直道散开
    const frame = track.frameAt(r.trackS + 20);
    const curvSigned = frame.curvature;
    // 弯道内线方向随曲率符号变化（右侧为正）
    let baseLane = clamp(curvSigned * 120, -1, 1) * (frame.halfWidth - 2.4) * (0.45 + this.skill * 0.5);
    // 主线路 + 个人偏移，避免所有 AI 挤在同一条线
    baseLane = baseLane * 0.85 + r.laneOffset * 0.55;

    if (this.laneTimer <= 0) {
      this.laneTimer = rand(1.6, 3.4);
      let lane = baseLane;
      // 挑衅窗口：每 4~7 秒尝试一次贴身；候选人是 45m 内、横向 4.5m 内的车（优先玩家）
      if (this.provokeCooldown === undefined) this.provokeCooldown = rand(2.5, 6);
      if (this.provokeCooldown <= 0) {
        const candidates = racers.filter((o) => {
          if (o === r || o.crashed || o.finished) return false;
          const ds = wrapDelta(o.trackS - r.trackS, track.length);
          return Math.abs(ds) < 45 && Math.abs(o.lateral - r.lateral) < 4.5;
        });
        const rival =
          candidates.find((o) => o.isPlayer) || candidates[Math.floor(Math.random() * candidates.length)] || null;
        if (rival) {
          this.provokeCooldown = rand(4, 7);
          // 并入对方车道并贴到侧面 0.95m：靠近后进入攻击窗口
          const side = r.lateral >= rival.lateral ? 1 : -1;
          lane = rival.lateral + side * 0.95;
          if (this.targetTimer <= 0) {
            this.target = rival;
            this.targetTimer = rand(2.2, 3.8);
          }
        } else {
          this.provokeCooldown = 1.2; // 没人可挑衅，稍后再看
        }
      }
      const maxLat = frame.halfWidth - 1.6;
      this.laneTarget = clamp(lane, -maxLat, maxLat);
    }

    // 目标选择：并排或前后 6m 内、且未被摔车/无敌保护的人
    if (this.targetTimer <= 0 || !this.target || this.target.crashed) {
      this.target = null;
      let best = null;
      let bestD = 9;
      for (const o of racers) {
        if (o === r || o.crashed || o.invuln > 0) continue;
        const ds = wrapDelta(o.trackS - r.trackS, track.length);
        if (ds < -2.5 || ds > 6) continue;
        if (Math.abs(o.lateral - r.lateral) > 3.2) continue;
        const d = r.position.distanceTo(o.position);
        if (d < bestD) {
          bestD = d;
          best = o;
        }
      }
      this.target = best;
      this.targetTimer = best ? rand(1.0, 2.0) : 0;
    }
  }
}

/**
 * 简单的玩家辅助：玩家摔倒后 AI 也不欺负到底（避免复活即围殴）。
 * 由 game 层统一判断，这里只提供工具函数。
 */
export function nearestRacer(from, racers, maxDist, filter = () => true) {
  let best = null;
  let bestD = maxDist;
  for (const o of racers) {
    if (o === from || !filter(o)) continue;
    const d = from.position.distanceTo(o.position);
    if (d < bestD) {
      bestD = d;
      best = o;
    }
  }
  return best;
}
