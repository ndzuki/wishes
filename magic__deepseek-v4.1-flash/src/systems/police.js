// 警察与通缉系统：0-5 星通缉，无人机与拦截车追捕，脱离视线后逐渐降星。
import * as THREE from 'three';
import { CFG } from '../config.js';
import { clamp, damp, dampAngle, forwardFromYaw, makeRNG } from '../core/utils.js';

const B = CFG.world;

// 警用无人机：四旋翼 + 探照灯 + 警灯
function buildDrone() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.3, metalness: 0.9, emissive: 0x0a1520, emissiveIntensity: 0.6 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.7, 4, 10), bodyMat);
  body.rotation.z = Math.PI / 2;
  body.castShadow = true;
  g.add(body);
  // 四个旋翼
  const rotorMat = new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.4, metalness: 0.8 });
  const rotors = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.9), rotorMat);
    arm.position.set(sx * 0.55, 0, sz * 0.55);
    arm.rotation.y = Math.atan2(sx, sz);
    g.add(arm);
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.02, 12), new THREE.MeshStandardMaterial({ color: 0x6a7080, transparent: true, opacity: 0.35, metalness: 0.9, roughness: 0.2 }));
    rotor.position.set(sx * 0.85, 0.1, sz * 0.85);
    g.add(rotor);
    rotors.push(rotor);
  }
  // 警灯
  const red = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), new THREE.MeshBasicMaterial({ color: 0xff2f4a, toneMapped: false }));
  red.position.set(0, 0.34, 0);
  g.add(red);
  const blue = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), new THREE.MeshBasicMaterial({ color: 0x4a9bff, toneMapped: false }));
  blue.position.set(0, 0.18, 0.26);
  g.add(blue);
  // 探照灯锥
  const coneGeo = new THREE.ConeGeometry(2.2, 9, 14, 1, true);
  coneGeo.translate(0, -4.5, 0);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xbfe9ff, transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const cone = new THREE.Mesh(coneGeo, coneMat);
  cone.position.y = -0.4;
  g.add(cone);
  const light = new THREE.PointLight(0x9fd8ff, 5.5, 26, 2);
  light.position.y = -0.5;
  g.add(light);
  g.userData = { rotors, red, blue, cone, light };
  return g;
}

// 警用拦截车：悬浮黑车 + 红蓝警灯
function buildInterceptor() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x101420, roughness: 0.25, metalness: 0.95, emissive: 0x0a0f1a, emissiveIntensity: 0.7 });
  const shape = new THREE.Shape();
  shape.moveTo(-2.2, 0.25);
  shape.lineTo(-1.8, 0.8);
  shape.lineTo(0.4, 1.0);
  shape.lineTo(1.7, 0.78);
  shape.lineTo(2.1, 0.4);
  shape.lineTo(1.9, 0.2);
  shape.lineTo(-1.9, 0.18);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.5, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.1, bevelSegments: 1 });
  geo.center();
  geo.rotateY(Math.PI / 2);
  const body = new THREE.Mesh(geo, mat);
  body.castShadow = true;
  g.add(body);
  // 白色警用涂装条
  for (const s of [-1, 1]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 2.2), new THREE.MeshBasicMaterial({ color: 0xdff4ff, toneMapped: false }));
    stripe.position.set(s * 0.77, 0.42, 0);
    g.add(stripe);
  }
  // 警灯条
  const redMat = new THREE.MeshBasicMaterial({ color: 0xff2f4a, toneMapped: false });
  const blueMat = new THREE.MeshBasicMaterial({ color: 0x4a9bff, toneMapped: false });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.28), redMat);
  bar.position.set(0, 0.96, 0.35);
  g.add(bar);
  const bar2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.28), blueMat);
  bar2.position.set(0, 0.96, 0.02);
  g.add(bar2);
  const lightR = new THREE.PointLight(0xff2f4a, 6, 22, 2);
  lightR.position.set(-0.5, 1.1, 0.2);
  g.add(lightR);
  const lightB = new THREE.PointLight(0x4a9bff, 6, 22, 2);
  lightB.position.set(0.5, 1.1, 0.2);
  g.add(lightB);
  // 前灯
  const headMat = new THREE.MeshBasicMaterial({ color: 0xeaffff, toneMapped: false });
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.06), headMat);
    h.position.set(s * 0.5, 0.46, -1.86);
    g.add(h);
  }
  g.userData = { redMat, blueMat, lightR, lightB, bar, bar2 };
  return g;
}

class DroneUnit {
  constructor(scene, rng) {
    this.mesh = buildDrone();
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.active = false;
    this.rng = rng;
    this.cooldown = 0;
    this.spotlight = this.mesh.userData.cone;
    this.phase = rng() * 10;
  }
  spawn(pos) {
    this.active = true;
    this.mesh.visible = true;
    this.pos.copy(pos);
    this.pos.y = 14 + this.rng() * 8;
    this.vel.set(0, 0, 0);
  }
  update(dt, target, t) {
    if (!this.active) return null;
    const toTarget = new THREE.Vector3(target.pos.x, this.pos.y, target.pos.z).sub(this.pos);
    const dist = toTarget.length();
    // 保持 10-18m 高度环伺
    const desiredY = 13 + Math.sin(t * 0.8 + this.phase) * 3;
    const seek = toTarget.clone().setY(0).normalize();
    const tangent = new THREE.Vector3(-seek.z, 0, seek.x);
    const orbit = tangent.multiplyScalar(dist < 26 ? 1 : 0.4);
    const desiredVel = seek.multiplyScalar(16).add(orbit.multiplyScalar(7));
    this.vel.x = damp(this.vel.x, desiredVel.x, 2.2, dt);
    this.vel.z = damp(this.vel.z, desiredVel.z, 2.2, dt);
    this.vel.y = damp(this.vel.y, (desiredY - this.pos.y) * 1.6, 2.5, dt);
    this.pos.addScaledVector(this.vel, dt);
    // 避免穿楼：简单抬高
    const near = target.city ? target.city.collidersNear(this.pos.x, this.pos.z, 2) : [];
    for (const c of near) {
      if (this.pos.x > c.x0 && this.pos.x < c.x1 && this.pos.z > c.z0 && this.pos.z < c.z1) {
        this.pos.y = Math.max(this.pos.y, c.h + 6);
      }
    }
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = Math.atan2(-this.vel.x, -this.vel.z);
    // 旋翼旋转
    for (const r of this.mesh.userData.rotors) r.rotation.y += dt * 38;
    // 警灯闪烁
    const blink = Math.sin(t * 9) > 0;
    this.mesh.userData.red.material.color.setHex(blink ? 0xff2f4a : 0x33070f);
    this.mesh.userData.blue.material.color.setHex(blink ? 0x103070 : 0x4a9bff);
    this.mesh.userData.light.intensity = 4.5 + Math.sin(t * 9) * 1.5;
    // 探照灯朝下
    this.spotlight.rotation.z = Math.sin(t * 2 + this.phase) * 0.1;
    // 投射到玩家附近
    return { dist: Math.hypot(target.pos.x - this.pos.x, target.pos.z - this.pos.z), pos: this.pos };
  }
  despawn() {
    this.active = false;
    this.mesh.visible = false;
  }
}

class InterceptorUnit {
  constructor(scene, rng) {
    this.mesh = buildInterceptor();
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.pos = new THREE.Vector3();
    this.yaw = 0;
    this.speed = 0;
    this.active = false;
    this.rng = rng;
    this.phase = rng() * 10;
    this.stuckTimer = 0;
  }
  spawn(pos, yaw) {
    this.active = true;
    this.mesh.visible = true;
    this.pos.copy(pos);
    this.yaw = yaw;
    this.speed = 12;
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = yaw;
  }
  update(dt, target, city, t) {
    if (!this.active) return null;
    // 目标点：玩家前方一点（拦截而不是撞）
    const toTarget = new THREE.Vector3(target.pos.x, 0, target.pos.z).sub(this.pos);
    const dist = toTarget.length();
    const targetYaw = Math.atan2(-toTarget.x, -toTarget.z);
    this.yaw = dampAngle(this.yaw, targetYaw, dist < 20 ? 4.5 : 2.6, dt);
    // 速度控制
    const desiredSpeed = dist > 40 ? 34 : dist > 12 ? 26 : 16;
    this.speed = damp(this.speed, desiredSpeed, 1.6, dt);
    const fwd = forwardFromYaw(this.yaw);
    const before = { x: this.pos.x, z: this.pos.z };
    this.pos.addScaledVector(fwd, this.speed * dt);
    // 碰撞处理
    const hit = city.resolveCollision(this.pos, 2.0);
    if (hit) {
      this.stuckTimer += dt;
      this.speed *= 0.5;
      if (this.stuckTimer > 1.2) {
        // 瞬移到玩家附近的道路上，避免卡死
        this.stuckTimer = 0;
        const ang = Math.random() * Math.PI * 2;
        const d = 55 + Math.random() * 30;
        this.pos.set(target.pos.x + Math.cos(ang) * d, 0, target.pos.z + Math.sin(ang) * d);
        city.resolveCollision(this.pos, 2);
      }
    } else {
      this.stuckTimer = Math.max(0, this.stuckTimer - dt * 0.5);
    }
    this.mesh.position.set(this.pos.x, 0, this.pos.z);
    this.mesh.rotation.y = this.yaw;
    // 侧倾
    this.mesh.rotation.z = -clamp(this.yaw - targetYaw, -0.5, 0.5) * 0.1;
    // 警灯交替闪烁
    const t9 = Math.sin(t * 11 + this.phase);
    const ud = this.mesh.userData;
    ud.redMat.color.setHex(t9 > 0 ? 0xff2f4a : 0x3a0a12);
    ud.blueMat.color.setHex(t9 > 0 ? 0x0e2a5a : 0x4a9bff);
    ud.lightR.intensity = t9 > 0 ? 7 : 0.6;
    ud.lightB.intensity = t9 > 0 ? 0.6 : 7;
    return { dist, speed: this.speed, pos: this.pos };
  }
  despawn() {
    this.active = false;
    this.mesh.visible = false;
  }
}

export class Police {
  constructor(scene, city, quality) {
    this.scene = scene;
    this.city = city;
    this.quality = quality;
    this.rng = makeRNG(90210);
    this.wanted = 0;          // 0..5 当前星级（可为小数累积）
    this.displayWanted = 0;
    this.heat = 0;            // 通缉热度（0..1，用于降星计时）
    this.sinceSeen = 0;
    this.drones = [];
    this.cars = [];
    this.events = [];
    this.unitsVisible = [];
    this.bustedTimer = 0;
    this.lastCrime = 0;
    this.spawnCooldown = 0;
    this.t = 0;
    this.onSiren = null;

    for (let i = 0; i < 5; i++) this.drones.push(new DroneUnit(scene, this.rng));
    for (let i = 0; i < 4; i++) this.cars.push(new InterceptorUnit(scene, this.rng));
  }

  get level() { return Math.floor(clamp(this.wanted, 0, 5) + 0.0001); }

  addCrime(amount, reason = '') {
    if (amount <= 0) return;
    const before = this.level;
    this.wanted = clamp(this.wanted + amount, 0, 5);
    this.heat = 1;
    this.sinceSeen = 0;
    if (this.t - this.lastCrime > 0.4) {
      this.lastCrime = this.t;
      if (this.level > before) this.events.push({ type: 'wantedUp', level: this.level, reason });
      else this.events.push({ type: 'crime', amount, reason });
    }
  }

  clearWanted() {
    if (this.wanted > 0) this.events.push({ type: 'wantedLost' });
    this.wanted = 0;
    this.heat = 0;
    this.sinceSeen = 0;
    for (const d of this.drones) d.despawn();
    for (const c of this.cars) c.despawn();
  }

  update(dt, rider, onDamage, t) {
    this.t = t;
    this.heat = Math.max(0, this.heat - dt * 0.035);
    this.displayWanted = damp(this.displayWanted, this.wanted, 3.5, dt);

    // 当前需要多少单位（0 星全部撤离）
    const level = this.level;
    const wantDrones = level <= 0 ? 0 : Math.min(5, level + (level >= 3 ? 1 : 0));
    const wantCars = level <= 1 ? 0 : Math.min(4, level - 1 + (level >= 4 ? 1 : 0));

    // 无人机调度
    let activeDrones = 0;
    for (const d of this.drones) {
      if (!d.active && activeDrones < wantDrones) {
        // 在玩家周围一定距离生成
        const ang = this.rng() * Math.PI * 2;
        const dist = 60 + this.rng() * 50;
        const px = clamp(rider.pos.x + Math.cos(ang) * dist, -B.size / 2 + 20, B.size / 2 - 20);
        const pz = clamp(rider.pos.z + Math.sin(ang) * dist, -B.size / 2 + 20, B.size / 2 - 20);
        d.spawn(new THREE.Vector3(px, 0, pz));
      }
      if (d.active) {
        activeDrones++;
        const info = d.update(dt, rider.mode === 'bike' ? rider : { pos: rider.pos, city: this.city }, t);
        if (info && info.dist < 12) {
          // 无人机贴近时持续伤害与通缉保持
          this.heat = Math.max(this.heat, 0.6);
        }
        if (activeDrones > wantDrones) d.despawn();
      }
    }
    // 车辆调度
    let activeCars = 0;
    for (const c of this.cars) {
      if (!c.active && activeCars < wantCars) {
        const ang = this.rng() * Math.PI * 2;
        const dist = 55 + this.rng() * 40;
        const px = clamp(rider.pos.x + Math.cos(ang) * dist, -B.size / 2 + 20, B.size / 2 - 20);
        const pz = clamp(rider.pos.z + Math.sin(ang) * dist, -B.size / 2 + 20, B.size / 2 - 20);
        const point = this.city.snapToRoad(px, pz);
        c.spawn(new THREE.Vector3(point.x, 0, point.z), Math.atan2(-(rider.pos.x - point.x), -(rider.pos.z - point.z)));
      }
      if (c.active) {
        activeCars++;
        const info = c.update(dt, { pos: rider.pos }, this.city, t + c.phase);
        if (info) {
          if (info.dist < 3.4) {
            // 撞击玩家
            if (rider.speed !== undefined) {
              const rel = Math.abs(c.speed - (rider.speed || 0));
              if (rel > 6 || Math.hypot(c.pos.x - rider.pos.x, c.pos.z - rider.pos.z) < 2.4) {
                onDamage(clamp(rel * 0.9, 3, 22), 'police');
                c.speed *= 0.6;
                // 撞警车 → 通缉加重
                this.addCrime(0.25, 'ram');
              }
            }
            // 玩家几乎静止且警察就在旁边 → 被逮捕
            if ((rider.speed || 0) < 2.4 && info.dist < 4.2) {
              this.bustedTimer += dt;
            } else {
              this.bustedTimer = Math.max(0, this.bustedTimer - dt * 2);
            }
          } else {
            this.bustedTimer = Math.max(0, this.bustedTimer - dt * 0.5);
          }
        }
        if (activeCars > wantCars) c.despawn();
      }
    }

    // 逮捕
    if (this.bustedTimer > 1.4) {
      this.bustedTimer = 0;
      this.events.push({ type: 'busted' });
    }

    // 视线判定：最近的警察单位距离
    let nearest = Infinity;
    for (const d of this.drones) if (d.active) nearest = Math.min(nearest, Math.hypot(d.pos.x - rider.pos.x, d.pos.z - rider.pos.z));
    for (const c of this.cars) if (c.active) nearest = Math.min(nearest, Math.hypot(c.pos.x - rider.pos.x, c.pos.z - rider.pos.z));

    if (nearest < 120) {
      this.sinceSeen = 0;
      this.heat = Math.max(this.heat, 0.25);
    } else {
      this.sinceSeen += dt;
      if (this.sinceSeen > CFG.police.loseSightTime && this.wanted > 0) {
        const before = this.level;
        this.wanted = Math.max(0, this.wanted - dt * 0.22);
        this.heat = Math.max(0, this.heat - dt * 0.1);
        if (this.level < before) this.events.push({ type: 'wantedDown', level: this.level });
        if (this.wanted <= 0.01) this.clearWanted();
      }
    }

    // 警笛声触发（由主循环消费）
    if (level > 0 && nearest < 70 && Math.random() < dt * 0.45) {
      this.events.push({ type: 'siren' });
    }
  }

  consumeEvents() { const e = this.events; this.events = []; return e; }

  // 供雷达绘制
  getRadarUnits() {
    const out = [];
    for (const d of this.drones) if (d.active) out.push({ x: d.pos.x, z: d.pos.z, kind: 'drone' });
    for (const c of this.cars) if (c.active) out.push({ x: c.pos.x, z: c.pos.z, kind: 'car' });
    return out;
  }

  // 是否有警察在附近（用于任务判定/音乐紧张度）
  getNearbyDistance(pos) {
    let n = Infinity;
    for (const d of this.drones) if (d.active) n = Math.min(n, Math.hypot(d.pos.x - pos.x, d.pos.z - pos.z));
    for (const c of this.cars) if (c.active) n = Math.min(n, Math.hypot(c.pos.x - pos.x, c.pos.z - pos.z));
    return n;
  }
}
