// 交通与行人：GTA 式的城市活力。车辆沿路网巡游、避让玩家；行人沿人行道穿行。
// 全部使用简单几何体实例化，性能优先。
import * as THREE from 'three';
import { CFG } from '../config.js';
import { makeRNG, clamp, dampAngle } from '../core/utils.js';

const B = CFG.world;

// 车流车辆：低多边形悬浮车（赛博风格，无轮悬浮）
function buildTrafficCar(rng) {
  const group = new THREE.Group();
  const palette = [0x2a2f3e, 0x3b2438, 0x1d3344, 0x46302a, 0x2b2b33, 0x33204a];
  const bodyColor = palette[Math.floor(rng() * palette.length)];
  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor, roughness: 0.3, metalness: 0.9, envMapIntensity: 1.2,
    emissive: 0x0a0a12, emissiveIntensity: 0.6,
  });
  // 车身：低趴楔形
  const shape = new THREE.Shape();
  shape.moveTo(-1.9, 0.2);
  shape.lineTo(-1.5, 0.75);
  shape.lineTo(0.3, 0.92);
  shape.lineTo(1.4, 0.7);
  shape.lineTo(1.85, 0.35);
  shape.lineTo(1.7, 0.16);
  shape.lineTo(-1.6, 0.14);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: 1.3, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.08, bevelSegments: 1 });
  g.center();
  g.rotateY(Math.PI / 2);
  const body = new THREE.Mesh(g, bodyMat);
  body.castShadow = true;
  group.add(body);

  // 车窗
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0a1a2a, roughness: 0.06, metalness: 1, emissive: 0x0d2f44, emissiveIntensity: 0.8,
  });
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.34, 1.8), glassMat);
  glass.position.set(0, 0.82, -0.05);
  group.add(glass);

  // 车灯：前白后红（发光）
  const headMat = new THREE.MeshBasicMaterial({ color: 0xdff4ff, toneMapped: false });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2f4a, toneMapped: false });
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.06), headMat);
    h.position.set(s * 0.42, 0.42, -1.62);
    group.add(h);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.05), tailMat);
    t.position.set(s * 0.42, 0.46, 1.62);
    group.add(t);
  }
  // 底部霓虹
  const neonColors = [0x5ee7ff, 0xff2fb3, 0xa86bff, 0x53ffb0, 0xffcf6b];
  const neon = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 3.6),
    new THREE.MeshBasicMaterial({
      color: neonColors[Math.floor(rng() * neonColors.length)], transparent: true, opacity: 0.45,
      blending: THREE.AdditiveBlending, depthWrite: false,
    })
  );
  neon.rotation.x = -Math.PI / 2;
  neon.position.y = 0.12;
  group.add(neon);
  return group;
}

// 行人和巡逻无人机
function buildPedestrian(rng) {
  const group = new THREE.Group();
  const clothColors = [0x2a2038, 0x1c2a3a, 0x3a2030, 0x203a32, 0x3a3420, 0x2b2b3a];
  const cloth = new THREE.MeshStandardMaterial({
    color: clothColors[Math.floor(rng() * clothColors.length)], roughness: 0.75, metalness: 0.25,
    emissive: 0x100818, emissiveIntensity: 0.6,
  });
  const skin = new THREE.MeshStandardMaterial({ color: 0xd8b090, roughness: 0.65 });
  // 身体
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.56, 4, 8), cloth);
  body.position.y = 1.0;
  body.castShadow = true;
  group.add(body);
  // 头（低多边形）
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 0), skin);
  head.position.y = 1.55;
  group.add(head);
  // 赛博配件：发光眼镜/耳麦
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.08), new THREE.MeshBasicMaterial({ color: 0x5ee7ff, toneMapped: false }));
  visor.position.set(0, 1.57, -0.13);
  group.add(visor);
  // 腿部
  const legMat = new THREE.MeshStandardMaterial({ color: 0x14141c, roughness: 0.8 });
  const legs = [];
  for (const s of [-1, 1]) {
    const legGeo = new THREE.CapsuleGeometry(0.08, 0.6, 4, 8);
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(s * 0.11, 0.5, 0);
    group.add(leg);
    legs.push(leg);
  }
  // 手臂
  const arms = [];
  for (const s of [-1, 1]) {
    const armGeo = new THREE.CapsuleGeometry(0.06, 0.44, 4, 6);
    const arm = new THREE.Mesh(armGeo, cloth);
    arm.position.set(s * 0.28, 1.12, 0);
    group.add(arm);
    arms.push(arm);
  }
  group.userData = { legs, arms };
  return group;
}

class TrafficCar {
  constructor(scene, rng) {
    this.mesh = buildTrafficCar(rng);
    scene.add(this.mesh);
    this.active = false;
    this.pos = new THREE.Vector3();
    this.dir = 0;
    this.speed = 0;
    this.targetSpeed = 0;
    this.lane = 0;
    this.axis = 'x';
    this.honkCooldown = 0;
  }
  spawn(x, z, dir, lane, axis) {
    this.pos.set(x, 0, z);
    this.dir = dir;
    this.lane = lane;
    this.axis = axis;
    this.speed = 10 + Math.random() * 8;
    this.targetSpeed = this.speed;
    this.active = true;
    this.mesh.visible = true;
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = dir;
  }
  update(dt, player) {
    if (!this.active) return;
    const fwd = new THREE.Vector3(-Math.sin(this.dir), 0, -Math.cos(this.dir));
    // 玩家在前方时减速避让
    const toPlayer = new THREE.Vector3().subVectors(player.pos, this.pos);
    const dist = toPlayer.length();
    const dot = toPlayer.clone().normalize().dot(fwd);
    if (dist < 16 && dot > 0.6 && Math.abs(player.y) < 4) {
      this.targetSpeed = Math.max(0, dist * 0.9 - 2);
      if (dist < 9 && this.honkCooldown <= 0) {
        this.honkCooldown = 3;
        if (this.onHonk) this.onHonk(this.pos);
      }
    } else {
      this.targetSpeed = 11 + Math.sin(this.pos.x * 0.01 + this.pos.z * 0.013) * 3;
    }
    this.speed = this.speed + (this.targetSpeed - this.speed) * Math.min(1, dt * 2.2);
    this.pos.addScaledVector(fwd, this.speed * dt);

    // 到路口随机转向
    const modX = ((this.pos.x % B.block) + B.block) % B.block;
    const modZ = ((this.pos.z % B.block) + B.block) % B.block;
    const nearInt = (modX < 3 || modX > B.block - 3) && (modZ < 3 || modZ > B.block - 3);
    if (nearInt && Math.random() < dt * 1.2) {
      this.dir += (Math.random() < 0.5 ? -1 : 1) * Math.PI / 2;
    }
    // 世界边界
    const half = B.size / 2 - 10;
    if (Math.abs(this.pos.x) > half || Math.abs(this.pos.z) > half) {
      this.dir += Math.PI;
      this.pos.x = clamp(this.pos.x, -half, half);
      this.pos.z = clamp(this.pos.z, -half, half);
    }
    this.mesh.position.set(this.pos.x, 0, this.pos.z);
    this.mesh.rotation.y = dampAngle(this.mesh.rotation.y, this.dir, 5, dt);
    this.honkCooldown = Math.max(0, this.honkCooldown - dt);
  }
}

class Pedestrian {
  constructor(scene, rng) {
    this.mesh = buildPedestrian(rng);
    scene.add(this.mesh);
    this.active = false;
    this.pos = new THREE.Vector3();
    this.dir = new THREE.Vector3(1, 0, 0);
    this.speed = 1.4;
    this.phase = Math.random() * 10;
  }
  spawn(x, z, axis) {
    this.pos.set(x, 0, z);
    this.active = true;
    this.mesh.visible = true;
    this.axis = axis;
    this.dir.set(axis === 'x' ? (Math.random() < 0.5 ? 1 : -1) : 0, 0, axis === 'z' ? (Math.random() < 0.5 ? 1 : -1) : 0);
    this.mesh.position.copy(this.pos);
  }
  update(dt, player) {
    if (!this.active) return;
    this.phase += dt * 7;
    // 靠近玩家时略微躲避（简单反应）
    const toPlayer = new THREE.Vector3().subVectors(player.pos, this.pos);
    const dist = toPlayer.length();
    let speed = this.speed;
    if (dist < 5 && Math.abs(player.speed) > 4) {
      // 慌张逃跑
      this.dir.set(player.pos.x - this.pos.x, 0, player.pos.z - this.pos.z).normalize().negate();
      speed = 3.4;
    }
    this.pos.addScaledVector(this.dir, speed * dt);
    // 保持在道路边界内（沿轴巡游）
    const half = B.size / 2 - 14;
    if (Math.abs(this.pos.x) > half) { this.pos.x = clamp(this.pos.x, -half, half); this.dir.x *= -1; }
    if (Math.abs(this.pos.z) > half) { this.pos.z = clamp(this.pos.z, -half, half); this.dir.z *= -1; }
    this.mesh.position.set(this.pos.x, 0, this.pos.z);
    const targetYaw = Math.atan2(-this.dir.x, -this.dir.z);
    this.mesh.rotation.y = dampAngle(this.mesh.rotation.y, targetYaw, 6, dt);
    // 走路动画
    const { legs, arms } = this.mesh.userData;
    const swing = Math.sin(this.phase) * 0.5;
    legs[0].rotation.x = swing;
    legs[1].rotation.x = -swing;
    arms[0].rotation.x = -swing * 0.7;
    arms[1].rotation.x = swing * 0.7;
    this.mesh.position.y = Math.abs(Math.sin(this.phase)) * 0.05;
  }
}

export class Traffic {
  constructor(scene, quality) {
    this.scene = scene;
    this.quality = quality;
    const rng = makeRNG(31337);
    this.rng = rng;
    // 建模函数需要一个可直接调用的随机函数；makeRNG 返回的是带便捷方法的对象
    const rand = () => rng.next();
    this.cars = [];
    this.peds = [];
    this.onHonk = null;

    const carCount = quality.traffic;
    for (let i = 0; i < carCount; i++) {
      const car = new TrafficCar(scene, rand);
      car.onHonk = (pos) => { if (this.onHonk) this.onHonk(pos); };
      this.cars.push(car);
    }
    const pedCount = quality.pedestrians;
    for (let i = 0; i < pedCount; i++) {
      this.peds.push(new Pedestrian(scene, rand));
    }
    this._spawnInitial();
  }

  _spawnInitial() {
    for (const car of this.cars) {
      const axis = Math.random() < 0.5 ? 'x' : 'z';
      const line = (Math.floor(Math.random() * 9) - 4) * B.block;
      const along = (Math.random() - 0.5) * B.size * 0.85;
      const laneOff = (Math.random() < 0.5 ? -1 : 1) * 3.2;
      if (axis === 'x') {
        car.spawn(along, line + laneOff, laneOff > 0 ? Math.PI / 2 : -Math.PI / 2, laneOff, 'x');
      } else {
        car.spawn(line + laneOff, along, laneOff > 0 ? 0 : Math.PI, laneOff, 'z');
      }
    }
    for (const ped of this.peds) {
      const axis = Math.random() < 0.5 ? 'x' : 'z';
      const line = (Math.floor(Math.random() * 9) - 4) * B.block;
      const along = (Math.random() - 0.5) * B.size * 0.9;
      const off = B.roadWidth / 2 + 2.8;
      if (axis === 'x') ped.spawn(along, line + (Math.random() < 0.5 ? -off : off), 'x');
      else ped.spawn(line + (Math.random() < 0.5 ? -off : off), along, 'z');
    }
  }

  // 远离玩家的实体循环复用（保持玩家附近热闹，远处休眠）
  update(dt, player) {
    for (const car of this.cars) {
      if (!car.active) continue;
      const d = Math.hypot(car.pos.x - player.pos.x, car.pos.z - player.pos.z);
      if (d > 190) {
        // 重新投放到玩家前方附近的道路上
        const point = this._roadPointNear(player.pos);
        car.spawn(point.x, point.z, point.dir, 0, point.axis);
        continue;
      }
      car.mesh.visible = d < 150;
      if (car.mesh.visible) car.update(dt, player);
    }
    for (const ped of this.peds) {
      if (!ped.active) continue;
      const d = Math.hypot(ped.pos.x - player.pos.x, ped.pos.z - player.pos.z);
      if (d > 130) {
        const point = this._roadPointNear(player.pos);
        ped.spawn(point.x, point.z, point.axis);
        continue;
      }
      ped.mesh.visible = d < 110;
      if (ped.mesh.visible) ped.update(dt, player);
    }
  }

  _roadPointNear(pos) {
    const axis = Math.random() < 0.5 ? 'x' : 'z';
    // 在玩家前方 60~160 米的道路上
    const ang = Math.random() * Math.PI * 2;
    const dist = 70 + Math.random() * 90;
    let x = pos.x + Math.cos(ang) * dist;
    let z = pos.z + Math.sin(ang) * dist;
    const half = B.size / 2 - 20;
    x = clamp(x, -half, half);
    z = clamp(z, -half, half);
    const line = Math.round((axis === 'x' ? z : x) / B.block) * B.block;
    const laneOff = (Math.random() < 0.5 ? -1 : 1) * 3.2;
    if (axis === 'x') {
      return { x, z: line + laneOff, dir: laneOff > 0 ? Math.PI / 2 : -Math.PI / 2, axis };
    }
    return { x: line + laneOff, z, dir: laneOff > 0 ? 0 : Math.PI, axis };
  }

  // 圆形碰撞检测：返回最近撞击的车辆（用于撞击反馈与通缉）
  checkPlayerCollision(pos, radius) {
    for (const car of this.cars) {
      if (!car.active || !car.mesh.visible) continue;
      const d = Math.hypot(car.pos.x - pos.x, car.pos.z - pos.z);
      if (d < radius + 2.2) return car;
    }
    return null;
  }
}
