// 战斗系统：近战攻击判定、车与车碰撞、击倒计分。
// 与渲染/音效解耦：只产出结构化事件，由 game.js 转成音效、飘字与震动。
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { clamp, rand, wrapAngle, wrapDelta } from './util.js';

const C = CONFIG.combat;
const RADIUS = CONFIG.rider.radius;

/** 处理一次攻击是否打中附近的人（同一帧可打中多个？不：只打最近的一个） */
export function resolveAttacks(racers, events, raceTime) {
  for (const attacker of racers) {
    const atk = attacker.attack;
    if (!atk || atk.hitDone || atk.time < atk.hitAt) continue;
    if (attacker.crashed) continue;

    const forward = new THREE.Vector3(Math.sin(attacker.yaw), 0, Math.cos(attacker.yaw));
    let best = null;
    let bestScore = -Infinity;
    for (const target of racers) {
      if (target === attacker || target.crashed) continue;
      if (target.invuln > 0) continue;
      const to = new THREE.Vector3().subVectors(target.position, attacker.position);
      to.y = 0;
      const dist = to.length();
      // 车长方向略放宽：两车并排时前后错开半个车身也能打到
      const reach = atk.range + RADIUS * 0.85;
      if (dist > reach) continue;
      const cos = forward.dot(to.clone().normalize());
      if (cos < Math.cos(C.punchArc * (atk.type === 'kick' ? 1.15 : 1))) continue;
      // 评分：更近、更正面的优先
      const score = cos * 2 - dist * 0.3;
      if (score > bestScore) {
        bestScore = score;
        best = target;
      }
    }
    if (!best) continue;

    atk.hitDone = true;
    const [lo, hi] = atk.dmg;
    let dmg = rand(lo, hi);
    if (best.isPlayer) dmg *= C.damageToPlayer;
    const wasHealthy = best.health;
    const wasCrashed = best.crashed;
    const landed = best.takeHit({
      damage: dmg,
      from: attacker,
      knockback: atk.type === 'kick' ? C.knockback * 1.7 : C.knockback,
      stun: atk.type === 'kick' ? C.hitStun * 1.35 : C.hitStun,
      raceTime,
    });
    if (!landed) continue;
    best.lastHitTime = raceTime;
    best.lastHitType = atk.type;
    events.push({
      type: 'hit',
      attacker,
      target: best,
      damage: dmg,
      attack: atk.type,
      lethal: wasHealthy > 0 && best.health <= 0,
      knockedDown: !wasCrashed && best.crashed,
      position: best.position.clone(),
    });

    // 枪械/铁管击打会掉头盔（首次被踢中）
    if (atk.type === 'kick' && !best.helmetLost && best.health < 70) {
      best.helmetLost = true;
      events.push({ type: 'helmet', racer: best });
    }
  }
}

/** 车与车的物理碰撞：并排挤压/追尾顶撞，返回事件 */
export function resolveBikeCollisions(racers, events, raceTime) {
  const n = racers.length;
  for (let i = 0; i < n; i++) {
    const a = racers[i];
    for (let j = i + 1; j < n; j++) {
      const b = racers[j];
      if (a.crashed || b.crashed) continue;
      const dx = b.position.x - a.position.x;
      const dz = b.position.z - a.position.z;
      const d2 = dx * dx + dz * dz;
      const minD = RADIUS * 1.85;
      if (d2 > minD * minD || d2 < 1e-6) continue;

      const d = Math.sqrt(d2);
      const nx = dx / d;
      const nz = dz / d;
      const overlap = minD - d;
      // 分离
      a.position.x -= nx * overlap * 0.5;
      a.position.z -= nz * overlap * 0.5;
      b.position.x += nx * overlap * 0.5;
      b.position.z += nz * overlap * 0.5;

      // 法向相对速度
      const van = a.velocity.x * nx + a.velocity.z * nz;
      const vbn = b.velocity.x * nx + b.velocity.z * nz;
      const rel = vbn - van;
      // 追尾（同向）时轻微顶撞；并排刮擦时双方掉血并被挤偏
      const lateralA = Math.abs((a.velocity.x * nz - a.velocity.z * nx));
      const lateralB = Math.abs((b.velocity.x * nz - b.velocity.z * nx));
      const scrape = lateralA + lateralB;
      const impact = Math.max(0, -rel) + scrape * 0.6;

      if (rel < -1.5) {
        // 追尾：撞人的减速少，被撞的提速并晃一下
        a.speed *= 1 - clamp(impact * 0.004, 0, 0.18);
        b.speed *= 1 + clamp(impact * 0.02, 0, 0.12);
      } else if (rel > 1.5) {
        b.speed *= 1 - clamp(impact * 0.004, 0, 0.18);
        a.speed *= 1 + clamp(impact * 0.02, 0, 0.12);
      }

      if (impact > 3 && a._scrapeClock === undefined) a._scrapeClock = 0;
      if (a._scrapeClock !== undefined) {
        a._scrapeClock = raceTime;
      }
      // 血量损伤：接触越猛掉得越多，但比挨拳轻；按 0.3s 节流，避免持续重叠时每帧扣血
      if (impact > 4) {
        const dmg = clamp(impact * 0.012, 0.15, 1.2);
        if (raceTime - (a._lastBumpDamageAt ?? -99) > 0.35) {
          a.health = Math.max(1, a.health - dmg);
          a._lastBumpDamageAt = raceTime;
        }
        if (raceTime - (b._lastBumpDamageAt ?? -99) > 0.35) {
          b.health = Math.max(1, b.health - dmg);
          b._lastBumpDamageAt = raceTime;
        }
        a.hitStun = Math.max(a.hitStun, 0.04);
        b.hitStun = Math.max(b.hitStun, 0.04);
        a.cameraShake = Math.min(1, a.cameraShake + 0.15);
        b.cameraShake = Math.min(1, b.cameraShake + 0.15);
      }
      // 挤压特效事件独立节流：同一次接触只报一次，避免每帧刷火花与音效
      if (impact > 6 && raceTime - (a._lastBumpEventAt ?? -99) > 0.35) {
        a._lastBumpEventAt = raceTime;
        b._lastBumpEventAt = raceTime;
        events.push({
          type: 'bump',
          a,
          b,
          intensity: clamp(impact / 20, 0.2, 1),
          position: new THREE.Vector3((a.position.x + b.position.x) / 2, (a.position.y + b.position.y) / 2 + 1, (a.position.z + b.position.z) / 2),
        });
      }
    }
  }
}

/**
 * 统计击倒：在给定时间窗内，摔倒者最后一次被谁打中，就把 TAKEDOWN 记给谁。
 * 返回本帧新摔倒的人列表（已去重）。
 */
export function collectCrashes(racers, events, raceTime) {
  for (const r of racers) {
    if (r.crashed && !r._wasCrashed) {
      r._wasCrashed = true;
      r.crashRaceTime = raceTime;
      const by = r.lastHitBy;
      const recent = by && raceTime - (r.lastHitTime ?? -99) < 3.5 && !by.crashed;
      if (recent) {
        by.takedowns += 1;
        events.push({
          type: 'takedown',
          by,
          victim: r,
          position: r.position.clone(),
        });
      }
      events.push({ type: 'crash', racer: r, by: recent ? by : null, position: r.position.clone() });
    } else if (!r.crashed && r._wasCrashed) {
      r._wasCrashed = false;
      events.push({ type: 'respawn', racer: r });
    }
  }
}

/**
 * 名次：完赛者按完赛时间排列；未完赛者之间按「先看圈数（lap），再看累计里程」。
 * 只按 progress 会在有人提前过线时出问题：早 0.2 秒到线的领先者 progress 从 2L 归 0，
 * 会瞬间掉到最后。
 */
export function placeRacers(racers) {
  const sorted = [...racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    if (a.lap !== b.lap) return b.lap - a.lap;
    return b.progress - a.progress;
  });
  sorted.forEach((r, i) => {
    r.place = i + 1;
  });
  return sorted;
}
