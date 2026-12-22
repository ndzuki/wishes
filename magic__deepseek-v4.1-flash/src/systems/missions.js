// 任务系统：送货、竞速、逃脱三类 GTA 式任务 + 收集品与路障。
// 任务点用发光信标 + 地面光柱 + 全息箭头提示。
import * as THREE from 'three';
import { CFG } from '../config.js';
import { makeRNG } from '../core/utils.js';

// 通用信标：极细光柱 + 地面光环 + 悬浮菱形标记。
// 设计原则：远景提供指引，近景主动淡出并用“光环 + 半透明全息柱”避免遮挡视线。
function buildBeacon(color = 0x5ee7ff, scale = 1) {
  const g = new THREE.Group();
  const c = new THREE.Color(color);
  // 光柱：细长、极淡，只做“远处可见”的指引
  const colGeo = new THREE.CylinderGeometry(0.14 * scale, 0.42 * scale, 26 * scale, 12, 1, true);
  const colMat = new THREE.MeshBasicMaterial({
    color: c, transparent: true, opacity: 0.04, side: THREE.DoubleSide, depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const column = new THREE.Mesh(colGeo, colMat);
  column.position.y = 13 * scale;
  g.add(column);

  // 地面双层光环：用发光贴图做“地面投影”，而不是贴在地面的实体圆盘
  const ringMat = new THREE.MeshBasicMaterial({
    color: c, transparent: true, opacity: 0.72, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.9 * scale, 2.12 * scale, 40), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  g.add(ring);
  const ring2 = new THREE.Mesh(new THREE.RingGeometry(0.8 * scale, 0.9 * scale, 32), ringMat);
  ring2.rotation.x = -Math.PI / 2;
  ring2.position.y = 0.08;
  g.add(ring2);
  // 向外扩散的刻度环（旋转）
  const ticks = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const tick = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.34 * scale), ringMat);
    tick.rotation.x = -Math.PI / 2;
    tick.rotation.z = -a;
    tick.position.set(Math.cos(a) * 2.45 * scale, 0.07, Math.sin(a) * 2.45 * scale);
    ticks.add(tick);
  }
  g.add(ticks);

  // 悬浮菱形（任务标记）：缩小并降低高度，避免占据画面中心
  const gemMat = new THREE.MeshBasicMaterial({ color: c, toneMapped: false, transparent: true, opacity: 0.95 });
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.26 * scale, 0), gemMat);
  gem.scale.y = 1.5;
  gem.position.y = 2.4 * scale;
  g.add(gem);
  // 菱形外发光圈
  const haloMat = new THREE.MeshBasicMaterial({
    color: c, transparent: true, opacity: 0.5, toneMapped: false,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.42 * scale, 0.56 * scale, 22), haloMat);
  halo.position.y = 2.4 * scale;
  g.add(halo);

  g.userData = { column, ring, ring2, gem, colMat, ringMat, gemMat, ticks, halo, haloMat };
  return g;
}

// 收集品：霓虹小鱼（鹈鹕的爱）
function buildFishCollectible() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0x5ee7ff, emissive: 0x1fa8c8, emissiveIntensity: 2.6, metalness: 0.9, roughness: 0.15,
    toneMapped: false,
  });
  const bodyGeo = new THREE.SphereGeometry(0.35, 12, 8);
  bodyGeo.scale(1.8, 0.9, 0.5);
  const body = new THREE.Mesh(bodyGeo, mat);
  g.add(body);
  const tailGeo = new THREE.ConeGeometry(0.22, 0.38, 4);
  tailGeo.rotateX(Math.PI / 2);
  tailGeo.scale(1, 1, 0.4);
  const tail = new THREE.Mesh(tailGeo, mat);
  tail.position.x = 0.75;
  tail.rotation.z = Math.PI / 2;
  g.add(tail);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
  eye.position.set(-0.45, 0.08, 0.12);
  g.add(eye);
  // 光环
  const haloMat = new THREE.MeshBasicMaterial({ color: 0xffcf6b, transparent: true, opacity: 0.7, toneMapped: false });
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.03, 5, 22), haloMat);
  halo.rotation.x = Math.PI / 2;
  g.add(halo);
  g.userData = { halo, mat };
  return g;
}

// 竞速检查点环形门
function buildRaceGate(color = 0xff2fb3) {
  const g = new THREE.Group();
  const c = new THREE.Color(color);
  const mat = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.95, toneMapped: false });
  const torus = new THREE.Mesh(new THREE.TorusGeometry(7, 0.35, 8, 32), mat);
  torus.position.y = 7;
  g.add(torus);
  const torus2 = new THREE.Mesh(new THREE.TorusGeometry(7.4, 0.12, 6, 32), mat);
  torus2.position.y = 7;
  g.add(torus2);
  // 两侧立柱
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 7, 6), mat);
    p.position.set(s * 7, 3.5, 0);
    g.add(p);
  }
  // 地面箭头
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(0, 2.4);
  arrowShape.lineTo(1.8, 0);
  arrowShape.lineTo(0.6, 0);
  arrowShape.lineTo(0.6, -2.4);
  arrowShape.lineTo(-0.6, -2.4);
  arrowShape.lineTo(-0.6, 0);
  arrowShape.lineTo(-1.8, 0);
  arrowShape.closePath();
  const arrowGeo = new THREE.ShapeGeometry(arrowShape);
  const arrowMat = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.8, side: THREE.DoubleSide, toneMapped: false });
  const arrow = new THREE.Mesh(arrowGeo, arrowMat);
  arrow.rotation.x = -Math.PI / 2;
  arrow.position.y = 0.05;
  g.add(arrow);
  g.userData = { torus, arrow, mat };
  return g;
}

export class Missions {
  constructor(scene, city, audio, callbacks = {}) {
    this.scene = scene;
    this.city = city;
    this.audio = audio;
    this.cb = callbacks;
    this.rng = makeRNG(2027);
    this.group = new THREE.Group();
    this.group.name = 'missions';
    scene.add(this.group);

    this.active = null;        // { type, id, ... }
    this.available = [];       // 场景上的任务标记
    this.collectibles = [];
    this.pickups = [];
    this.raceGates = [];
    this.time = 0;
    this.completed = 0;
    this.collectedCount = 0;
    this.totalCollectibles = 0;
    this.pending = null;       // 提示队列
    this.lastMissionEnd = -99;
    this.cooldown = 4;

    this._spawnCollectibles();
    this._spawnPickups();
    this._recipeMarkers();
    this._buildShop();
  }

  // -------------------------------------------------------- 内容布置
  _spawnCollectibles() {
    const count = 26;
    const rng = makeRNG(777);
    for (let i = 0; i < count; i++) {
      // 找一个不在建筑内的位置
      let x, z, ok = false, tries = 0;
      while (!ok && tries < 60) {
        tries++;
        const ang = rng.next() * Math.PI * 2;
        const r = 30 + rng.next() * (B_SIZE / 2 - 60);
        x = Math.cos(ang) * r;
        z = Math.sin(ang) * r;
        ok = !this.city.isOnRoad(x, z) && !this._insideBuilding(x, z);
      }
      if (!ok) { x = 20; z = 20; }
      const mesh = buildFishCollectible();
      mesh.position.set(x, 1.6, z);
      mesh.scale.setScalar(1.1);
      this.group.add(mesh);
      this.collectibles.push({ mesh, x, z, taken: false, phase: rng.next() * 6 });
    }
    this.totalCollectibles = this.collectibles.length;
  }

  _spawnPickups() {
    // 现金拾取：散布在城市各处的小额奖励
    const rng = makeRNG(4242);
    for (let i = 0; i < 34; i++) {
      let x, z, ok = false, tries = 0;
      while (!ok && tries < 40) {
        tries++;
        const ang = rng.next() * Math.PI * 2;
        const r = 20 + rng.next() * (B_SIZE / 2 - 40);
        x = Math.cos(ang) * r;
        z = Math.sin(ang) * r;
        ok = !this._insideBuilding(x, z);
      }
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffcf6b, emissive: 0xff9a1f, emissiveIntensity: 1.8, metalness: 0.95, roughness: 0.2,
      });
      const gem = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 0), mat);
      g.add(gem);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xffcf6b, transparent: true, opacity: 0.7, toneMapped: false });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.03, 5, 18), ringMat);
      ring.rotation.x = Math.PI / 2;
      g.add(ring);
      g.position.set(x, 1.2, z);
      this.group.add(g);
      const amount = 40 + Math.floor(rng.next() * 8) * 20;
      this.pickups.push({ mesh: g, x, z, amount, taken: false, phase: rng.next() * 6, gem });
    }
  }

  _insideBuilding(x, z) {
    const list = this.city.collidersNear(x, z, 3);
    for (const c of list) if (x > c.x0 - 1.5 && x < c.x1 + 1.5 && z > c.z0 - 1.5 && z < c.z1 + 1.5) return true;
    return false;
  }

  _recipeMarkers() {
    // 三个任务接取点：快递总部、竞速起点、逃脱热线
    const defs = [
      { type: 'deliver', label: '外卖配送', color: 0x5ee7ff, x: -60, z: 60 },
      { type: 'race', label: '地下竞速', color: 0xff2fb3, x: 60, z: 60 },
      { type: 'escape', label: '逃亡委托', color: 0xffcf6b, x: 0, z: -60 },
    ];
    for (const d of defs) {
      const point = this.city.snapToRoad(d.x, d.z);
      const beacon = buildBeacon(d.color, 1.0);
      beacon.position.set(point.x, 0.2, point.z);
      this.group.add(beacon);
      const marker = { ...d, x: point.x, z: point.z, beacon, cooldown: 0 };
      this.available.push(marker);
    }
  }

  _buildShop() {
    // 改装店：位置在某个街区附近
    const point = this.city.snapToRoad(-60, -60);
    const g = new THREE.Group();
    g.position.set(point.x, 0, point.z);
    const neonMat = new THREE.MeshBasicMaterial({ color: 0x53ffb0, transparent: true, opacity: 0.95, toneMapped: false });
    // 地台
    const padMat = new THREE.MeshStandardMaterial({ color: 0x1a2a24, roughness: 0.3, metalness: 0.8, emissive: 0x0d3a2a, emissiveIntensity: 0.8 });
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(6, 6.4, 0.4, 20), padMat);
    pad.position.y = 0.2;
    g.add(pad);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(6, 0.12, 6, 32), neonMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.45;
    g.add(ring);
    // 悬浮工具臂
    for (let i = 0; i < 3; i++) {
      const arm = new THREE.Group();
      const ang = (i / 3) * Math.PI * 2;
      arm.position.set(Math.cos(ang) * 4.4, 0.5, Math.sin(ang) * 4.4);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 5, 6), new THREE.MeshStandardMaterial({ color: 0x222a2a, metalness: 0.9, roughness: 0.4 }));
      pole.position.y = 2.5;
      arm.add(pole);
      const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), neonMat);
      tip.position.y = 5.2;
      arm.add(tip);
      g.add(arm);
    }
    // 招牌
    const signMat = new THREE.MeshBasicMaterial({ color: 0x53ffb0, transparent: true, opacity: 0.9, side: THREE.DoubleSide, toneMapped: false });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.2), signMat);
    sign.position.set(0, 6.2, 0);
    sign.rotation.y = 0.6;
    g.add(sign);
    this.group.add(g);
    this.shop = { x: point.x, z: point.z, mesh: g, ring, sign };
  }

  // -------------------------------------------------------- 任务流程
  startMission(type) {
    if (this.active) return false;
    if (this.time - this.lastMissionEnd < this.cooldown) {
      this.pending = { text: '任务冷却中，稍等片刻…', kind: 'info' };
      return false;
    }
    if (type === 'deliver') this._startDeliver();
    else if (type === 'race') this._startRace();
    else if (type === 'escape') this._startEscape();
    return true;
  }

  _startDeliver() {
    const pick = this._randomDestination();
    const drop = this._randomDestination();
    const beaconA = buildBeacon(0x5ee7ff, 0.7);
    beaconA.position.set(pick.x, 0.2, pick.z);
    this.group.add(beaconA);
    const beaconB = buildBeacon(0xff2fb3, 0.7);
    beaconB.position.set(drop.x, 0.2, drop.z);
    this.group.add(beaconB);
    const dist = Math.hypot(drop.x - pick.x, drop.z - pick.z);
    this.active = {
      type: 'deliver', stage: 0,
      pick, drop, beaconA, beaconB,
      startDist: Math.hypot(pick.x - this._lastRiderPos().x, pick.z - this._lastRiderPos().z) || 150,
      legDist: dist || 150,
      timer: 45 + dist * 0.55,
      maxTimer: 45 + dist * 0.55,
      reward: Math.round(CFG.economy.deliverBase + dist * 3.2),
    };
    this.pending = { text: '新委托：取货点已标记，前往蓝色信标', kind: 'mission' };
    this.cb.onMissionStart?.('deliver');
  }

  _startRace() {
    const gates = [];
    const start = this.city.randomRoadPoint(this.rng.next.bind(this.rng));
    // 生成环形赛道：围绕城市中心的外圈或内圈
    const centerR = this.rng.next() < 0.5 ? 220 : 340;
    const segments = 7;
    const startAng = Math.atan2(start.z, start.x);
    for (let i = 0; i < segments; i++) {
      const ang = startAng + (i / segments) * Math.PI * 2;
      const r = centerR + Math.sin(i * 2.1) * 40;
      const x = Math.cos(ang) * r;
      const z = Math.sin(ang) * r;
      const snap = this.city.snapToRoad(x, z);
      gates.push({ x: snap.x, z: snap.z });
    }
    const meshes = gates.map((g) => {
      const m = buildRaceGate(0xff2fb3);
      m.position.set(g.x, 0, g.z);
      this.group.add(m);
      return m;
    });
    this.active = {
      type: 'race', stage: 0, gates, meshes,
      timer: gates.length * 9.5,
      maxTimer: gates.length * 9.5,
      reward: CFG.economy.raceBase + gates.length * 60,
    };
    this.pending = { text: '地下竞速：穿过所有粉色光环，限时完成！', kind: 'mission' };
    this.cb.onMissionStart?.('race');
  }

  _startEscape() {
    // 逃脱：从一个点出发，在通缉下到达出口
    const from = this._randomDestination();
    const to = this._randomDestination();
    const beaconA = buildBeacon(0xff3b5c, 0.8);
    beaconA.position.set(from.x, 0.2, from.z);
    this.group.add(beaconA);
    const beaconB = buildBeacon(0x53ffb0, 0.8);
    beaconB.position.set(to.x, 0.2, to.z);
    this.group.add(beaconB);
    this.active = {
      type: 'escape', stage: 0,
      from, to, beaconA, beaconB,
      startDist: Math.hypot(from.x - this._lastRiderPos().x, from.z - this._lastRiderPos().z) || 150,
      legDist: Math.hypot(to.x - from.x, to.z - from.z) || 150,
      timer: 120, maxTimer: 120,
      reward: CFG.economy.escapeBase,
    };
    this.pending = { text: '逃亡委托：先去红色点接货，再甩掉追兵抵达绿色出口', kind: 'mission' };
    this.cb.onMissionStart?.('escape');
  }

  _randomDestination() {
    let x = 0, z = 0, tries = 0;
    do {
      const ang = this.rng.next() * Math.PI * 2;
      const r = 60 + this.rng.next() * (B_SIZE / 2 - 90);
      x = Math.cos(ang) * r;
      z = Math.sin(ang) * r;
      tries++;
    } while (this._insideBuilding(x, z) && tries < 40);
    return this.city.snapToRoad(x, z);
  }

  _endMission(success, reason = '') {
    const a = this.active;
    if (!a) return;
    // 清理临时物体
    if (a.beaconA) this._removeGroup(a.beaconA);
    if (a.beaconB) this._removeGroup(a.beaconB);
    if (a.meshes) a.meshes.forEach((m) => this._removeGroup(m));
    if (a.pickupMesh) this._removeGroup(a.pickupMesh);
    const elapsed = a.maxTimer - a.timer;
    this.active = null;
    this.lastMissionEnd = this.time;
    this.cooldown = 3;
    if (success) {
      this.completed++;
      const timeBonus = a.type === 'race' ? Math.floor(a.timer * 12) : 0;
      const total = Math.round(a.reward + timeBonus);
      this.cb.onMissionComplete?.({ type: a.type, reward: total, elapsed, bonus: timeBonus });
      this.pending = { text: `任务完成 +¥${total}`, kind: 'success' };
    } else {
      this.cb.onMissionFail?.({ type: a.type, reason });
      this.pending = { text: `任务失败：${reason}`, kind: 'fail' };
    }
  }

  _removeGroup(g) {
    this.group.remove(g);
    g.traverse((o) => {
      if (o.geometry) o.geometry.dispose?.();
    });
  }

  cancelMission() {
    if (this.active) this._endMission(false, '已取消');
  }

  // -------------------------------------------------------- 更新与检测
  // 记录骑手位置，供任务开始时估算距离（进度条用）
  _lastRiderPos() { return this._riderPos || { x: 0, z: 0 }; }

  update(dt, rider, t) {
    this.time = t;
    this._riderPos = { x: rider.pos.x, z: rider.pos.z };
    if (this.pending && this.time - (this.pending.at || 0) > 0.1) {
      this.pending.at = this.time;
    }

    // 收集品动画与拾取
    for (const c of this.collectibles) {
      if (c.taken) continue;
      c.mesh.rotation.y += dt * 1.6;
      c.mesh.position.y = 1.5 + Math.sin(t * 2 + c.phase) * 0.28;
      c.mesh.userData.halo.rotation.z += dt * 0.8;
      const d = Math.hypot(rider.pos.x - c.x, rider.pos.z - c.z);
      if (d < (rider.mode === 'bike' ? 3.6 : 2.4) && Math.abs(rider.pos.y - c.mesh.position.y) < 5) {
        c.taken = true;
        c.mesh.visible = false;
        this.collectedCount++;
        this.cb.onCollectible?.({ count: this.collectedCount, total: this.totalCollectibles, x: c.x, z: c.z });
      }
    }
    // 现金拾取
    for (const p of this.pickups) {
      if (p.taken) continue;
      p.mesh.rotation.y += dt * 2.2;
      p.gem.rotation.x += dt * 1.4;
      p.mesh.position.y = 1.15 + Math.sin(t * 2.8 + p.phase) * 0.22;
      const d = Math.hypot(rider.pos.x - p.x, rider.pos.z - p.z);
      if (d < (rider.mode === 'bike' ? 3.6 : 2.2)) {
        p.taken = true;
        p.mesh.visible = false;
        this.cb.onCashPickup?.({ amount: p.amount, x: p.x, z: p.z });
      }
    }

    // 任务标记冷却
    for (const m of this.available) {
      if (m.cooldown > 0) m.cooldown -= dt;
      const b = m.beacon;
      const pulse = 0.6 + Math.sin(t * 2 + m.x) * 0.12;
      // 近处淡出，远处才明显（避免贴脸时光柱糊住画面）
      const distToCam = rider ? Math.hypot(rider.pos.x - m.x, rider.pos.z - m.z) : 999;
      const fade = Math.min(1, Math.max(0, (distToCam - 14) / 34));
      b.userData.colMat.opacity = (0.03 + pulse * 0.04) * fade;
      b.userData.ring.scale.setScalar(1 + Math.sin(t * 2.4 + m.z) * 0.06);
      b.userData.ticks.rotation.y += dt * 0.5;
      b.userData.gem.rotation.y += dt * 1.4;
      b.userData.gem.position.y = 2.4 + Math.sin(t * 1.8 + m.x) * 0.2;
      b.userData.halo.position.y = b.userData.gem.position.y;
      b.userData.halo.scale.setScalar(1 + Math.sin(t * 3 + m.x) * 0.16);
    }

    // 改装店光环
    if (this.shop) {
      this.shop.ring.rotation.z += dt * 0.6;
      this.shop.sign.position.y = 6.2 + Math.sin(t * 1.6) * 0.15;
    }

    // 当前任务
    const a = this.active;
    if (!a) return;
    a.timer -= dt;

    if (a.type === 'deliver') this._updateDeliver(dt, rider, t);
    else if (a.type === 'race') this._updateRace(dt, rider, t);
    else if (a.type === 'escape') this._updateEscape(dt, rider, t);

    if (a.timer <= 0) this._endMission(false, '时间耗尽');

    // 信标脉冲
    for (const b of [a.beaconA, a.beaconB]) {
      if (!b) continue;
      b.userData.gem.rotation.y += dt * 2;
      b.userData.ring.scale.setScalar(1 + Math.sin(t * 3.2) * 0.1);
      const d = Math.hypot(rider.pos.x - b.position.x, rider.pos.z - b.position.z);
      const fade = Math.min(1, Math.max(0, (d - 12) / 26));
      b.userData.colMat.opacity = (0.04 + Math.sin(t * 3) * 0.03) * fade;
      b.userData.gem.position.y = 2.4 + Math.sin(t * 2 + d) * 0.2;
      b.userData.halo.position.y = b.userData.gem.position.y;
      b.userData.ticks.rotation.y += dt * 0.6;
    }
  }

  _updateDeliver(dt, rider, t) {
    const a = this.active;
    const target = a.stage === 0 ? a.pick : a.drop;
    const d = Math.hypot(rider.pos.x - target.x, rider.pos.z - target.z);
    if (d < 6.5) {
      if (a.stage === 0) {
        a.stage = 1;
        a.pickupMesh = null;
        this.pending = { text: '取货完成！火速送到粉色信标', kind: 'mission' };
        this.cb.onMissionStep?.('deliver_pickup');
      } else {
        this._endMission(true);
      }
    }
  }

  _updateRace(dt, rider, t) {
    const a = this.active;
    const gate = a.gates[a.stage];
    const mesh = a.meshes[a.stage];
    if (mesh) {
      mesh.userData.torus.rotation.z += dt * 1.4;
      mesh.userData.arrow.material.opacity = 0.5 + Math.sin(t * 4) * 0.3;
    }
    if (!gate) return;
    const d = Math.hypot(rider.pos.x - gate.x, rider.pos.z - gate.z);
    if (d < 9.5) {
      // 通过 → 下一关
      if (mesh) { mesh.visible = false; }
      a.stage++;
      if (a.stage >= a.gates.length) {
        this._endMission(true);
      } else {
        this.pending = { text: `检查点 ${a.stage}/${a.gates.length}`, kind: 'race' };
        this.cb.onMissionStep?.('race_gate');
      }
    }
  }

  _updateEscape(dt, rider, t) {
    const a = this.active;
    const target = a.stage === 0 ? a.from : a.to;
    const d = Math.hypot(rider.pos.x - target.x, rider.pos.z - target.z);
    if (d < 7) {
      if (a.stage === 0) {
        a.stage = 1;
        this.pending = { text: '拿到货了！警察已被惊动，甩掉他们！', kind: 'warn' };
        this.cb.onEscapeTriggered?.();
      } else {
        this._endMission(true);
      }
    }
    // 逃脱任务过程中持续增加通缉（由主循环通过 cb 处理）
    if (a.stage === 1 && Math.random() < dt * 0.5) {
      this.cb.onWantedPressure?.(0.12);
    }
  }

  getActiveTarget() {
    const a = this.active;
    if (!a) return null;
    if (a.type === 'deliver') return a.stage === 0 ? a.pick : a.drop;
    if (a.type === 'race') return a.gates[a.stage] || null;
    if (a.type === 'escape') return a.stage === 0 ? a.from : a.to;
    return null;
  }

  // 供小地图使用
  getMapMarkers() {
    const out = [];
    for (const m of this.available) out.push({ x: m.x, z: m.z, kind: 'mission', color: m.color, type: m.type });
    for (const c of this.collectibles) if (!c.taken) out.push({ x: c.x, z: c.z, kind: 'collectible' });
    for (const p of this.pickups) if (!p.taken) out.push({ x: p.x, z: p.z, kind: 'cash' });
    const t = this.getActiveTarget();
    if (t) out.push({ x: t.x, z: t.z, kind: 'target' });
    if (this.shop) out.push({ x: this.shop.x, z: this.shop.z, kind: 'shop' });
    return out;
  }

  // 检查是否站在任务接取点/改装店
  getNearbyPrompt(rider) {
    for (const m of this.available) {
      const d = Math.hypot(rider.pos.x - m.x, rider.pos.z - m.z);
      if (d < 8 && m.cooldown <= 0 && !this.active) {
        return { kind: 'mission', type: m.type, label: m.label, dist: d };
      }
    }
    if (this.shop) {
      const d = Math.hypot(rider.pos.x - this.shop.x, rider.pos.z - this.shop.z);
      if (d < 7) return { kind: 'shop', label: '改装工坊', dist: d };
    }
    return null;
  }
}

// 世界尺寸（避免循环依赖 config：与 CFG.world.size 保持一致）
const B_SIZE = CFG.world.size;
