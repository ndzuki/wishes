// 天气与氛围：雨、雾、蒸汽、飞舞的霓虹纸屑、闪电、路面积水反光。
// 全部使用 Points/InstancedMesh，GPU 友好；雨幕跟随相机循环。
import * as THREE from 'three';
import { makeRNG } from '../core/utils.js';

export class Weather {
  constructor(scene, textures, quality) {
    this.scene = scene;
    this.textures = textures;
    this.quality = quality;
    this.group = new THREE.Group();
    this.group.name = 'weather';
    scene.add(this.group);
    this.time = 0;
    this.rainIntensity = 1;
    this.lightning = 0;
    this.nextLightning = 8 + Math.random() * 12;

    this._buildRain();
    this._buildSteam();
    this._buildEmbers();
    this._buildRipples();
    this._buildFogVolumes();
  }

  _buildRain() {
    const count = this.quality.rain;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 6); // 每条雨丝两个顶点
    const speeds = new Float32Array(count);
    const rng = makeRNG(1234);
    this.rainData = [];
    for (let i = 0; i < count; i++) {
      const x = (rng.next() - 0.5) * 160;
      const y = rng.next() * 90;
      const z = (rng.next() - 0.5) * 160;
      const len = rng.range(1.1, 2.6);
      positions[i * 6] = x; positions[i * 6 + 1] = y; positions[i * 6 + 2] = z;
      positions[i * 6 + 3] = x + 0.12; positions[i * 6 + 4] = y + len; positions[i * 6 + 5] = z;
      speeds[i] = rng.range(48, 76);
      this.rainData.push({ x, y, z, len, speed: speeds[i] });
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0x9fd8ff, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.rain = new THREE.LineSegments(geo, mat);
    this.rain.frustumCulled = false;
    this.group.add(this.rain);

    // 近景大雨滴（Points，带径向贴图更亮）
    const dropCount = Math.floor(count * 0.35);
    const dgeo = new THREE.BufferGeometry();
    const dpos = new Float32Array(dropCount * 3);
    this.dropData = [];
    for (let i = 0; i < dropCount; i++) {
      const x = (rng.next() - 0.5) * 90;
      const y = rng.next() * 60;
      const z = (rng.next() - 0.5) * 90;
      dpos[i * 3] = x; dpos[i * 3 + 1] = y; dpos[i * 3 + 2] = z;
      this.dropData.push({ x, y, z, speed: rng.range(55, 90) });
    }
    dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
    const dmat = new THREE.PointsMaterial({
      color: 0xbfe9ff, size: 0.24, map: this.textures.getGlowSprite('#bfe9ff'),
      transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
    });
    this.drops = new THREE.Points(dgeo, dmat);
    this.drops.frustumCulled = false;
    this.group.add(this.drops);
  }

  _buildSteam() {
    // 路面蒸汽：使用 sprite instanced 的膨胀粒子
    const count = Math.floor(70 * this.quality.particles) + 20;
    this.steamPositions = [];
    const rng = makeRNG(909);
    for (let i = 0; i < count; i++) {
      this.steamPositions.push({
        x: (rng.next() - 0.5) * 260,
        z: (rng.next() - 0.5) * 260,
        y: rng.range(0.1, 3),
        scale: rng.range(2.5, 7),
        speed: rng.range(0.3, 1.1),
        phase: rng.next() * 10,
      });
    }
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({
      map: this.textures.getSmokePuff(), transparent: true, opacity: 0.1,
      depthWrite: false, blending: THREE.AdditiveBlending, color: 0x9ac8ff,
    });
    this.steam = new THREE.InstancedMesh(geo, mat, count);
    this.steam.frustumCulled = false;
    this.group.add(this.steam);
    this._steamMatrix = new THREE.Matrix4();
    this._steamQuat = new THREE.Quaternion();
    this._steamScale = new THREE.Vector3();
    this._steamPos = new THREE.Vector3();
  }

  _buildEmbers() {
    // 霓虹尘埃/纸屑：漂浮的彩色小点，营造赛博氛围
    const count = Math.floor(420 * this.quality.particles) + 120;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const rng = makeRNG(555);
    const palette = [new THREE.Color(0x5ee7ff), new THREE.Color(0xff2fb3), new THREE.Color(0xa86bff), new THREE.Color(0xffcf6b)];
    this.emberData = [];
    for (let i = 0; i < count; i++) {
      const x = (rng.next() - 0.5) * 200;
      const y = rng.range(1, 46);
      const z = (rng.next() - 0.5) * 200;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      const c = palette[Math.floor(rng.next() * palette.length)];
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      this.emberData.push({ x, y, z, vx: rng.range(-0.6, 0.6), vy: rng.range(0.1, 0.7), vz: rng.range(-0.6, 0.6), phase: rng.next() * 6.28 });
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.55, map: this.textures.getGlowSprite('#ffffff'), vertexColors: true,
      transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
    });
    this.embers = new THREE.Points(geo, mat);
    this.embers.frustumCulled = false;
    this.group.add(this.embers);
  }

  _buildRipples() {
    const count = 14;
    this.ripples = [];
    const geo = new THREE.RingGeometry(0.3, 0.36, 18);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x9fd8ff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat.clone());
      m.visible = false;
      m.frustumCulled = false;
      this.group.add(m);
      this.ripples.push({ mesh: m, life: 0, max: 1 });
    }
    this.rippleIdx = 0;
  }

  _buildFogVolumes() {
    // 低空体积雾片（半透明大平面），只在视觉上增加层次
    const mat = new THREE.MeshBasicMaterial({
      map: this.textures.getSmokePuff(), color: 0x6a3c9e, transparent: true, opacity: 0.055,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const geo = new THREE.PlaneGeometry(150, 90);
    this.fogPlanes = [];
    for (let i = 0; i < 9; i++) {
      const m = new THREE.Mesh(geo, mat.clone());
      m.position.set((Math.random() - 0.5) * 220, 14 + Math.random() * 16, (Math.random() - 0.5) * 220);
      m.rotation.y = Math.random() * Math.PI;
      m.renderOrder = 3;
      this.group.add(m);
      this.fogPlanes.push({ mesh: m, speed: 0.2 + Math.random() * 0.4, phase: Math.random() * 6 });
    }
  }

  addRipple(x, y, z) {
    const r = this.ripples[this.rippleIdx++ % this.ripples.length];
    r.mesh.position.set(x, Math.max(0.05, y) + 0.03, z);
    r.mesh.visible = true;
    r.life = 0;
    r.max = 0.5 + Math.random() * 0.4;
    r.mesh.scale.setScalar(0.35);
  }

  update(dt, camera, playerPos, rider) {
    this.time += dt;
    const t = this.time;

    // --- 雨
    const p = this.rain.geometry.attributes.position;
    const arr = p.array;
    const cx = camera.position.x, cz = camera.position.z;
    const fall = dt;
    for (let i = 0; i < this.rainData.length; i++) {
      const d = this.rainData[i];
      d.y -= d.speed * fall;
      if (d.y < -1) {
        d.y = 80 + Math.random() * 12;
        d.x = (Math.random() - 0.5) * 160;
        d.z = (Math.random() - 0.5) * 160;
      }
      const wx = cx + d.x;
      const wz = cz + d.z;
      const slope = 0.1;
      arr[i * 6] = wx; arr[i * 6 + 1] = d.y; arr[i * 6 + 2] = wz;
      arr[i * 6 + 3] = wx + slope * d.len; arr[i * 6 + 4] = d.y + d.len; arr[i * 6 + 5] = wz;
    }
    p.needsUpdate = true;

    // 雨滴点
    const dp = this.drops.geometry.attributes.position;
    const darr = dp.array;
    for (let i = 0; i < this.dropData.length; i++) {
      const d = this.dropData[i];
      d.y -= d.speed * fall;
      if (d.y < 0) {
        d.y = 55 + Math.random() * 10;
        d.x = (Math.random() - 0.5) * 90;
        d.z = (Math.random() - 0.5) * 90;
      }
      darr[i * 3] = cx + d.x; darr[i * 3 + 1] = d.y; darr[i * 3 + 2] = cz + d.z;
    }
    dp.needsUpdate = true;

    // --- 蒸汽
    const m = this._steamMatrix;
    this.steamPositions.forEach((s, i) => {
      s.y += s.speed * dt;
      if (s.y > 9) s.y = 0.1;
      const pulse = 0.7 + Math.sin(t * 0.9 + s.phase) * 0.3;
      this._steamPos.set(playerPos.x + s.x * 0.55, s.y, playerPos.z + s.z * 0.55);
      this._steamScale.setScalar(s.scale * pulse);
      m.compose(this._steamPos, this._steamQuat, this._steamScale);
      this.steam.setMatrixAt(i, m);
    });
    this.steam.instanceMatrix.needsUpdate = true;

    // --- 霓虹尘埃
    const ep = this.embers.geometry.attributes.position;
    const earr = ep.array;
    for (let i = 0; i < this.emberData.length; i++) {
      const e = this.emberData[i];
      e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt;
      if (e.y > 60) e.y = 1;
      if (Math.abs(e.x) > 110) e.vx *= -1;
      if (Math.abs(e.z) > 110) e.vz *= -1;
      earr[i * 3] = playerPos.x + e.x * 0.9;
      earr[i * 3 + 1] = e.y;
      earr[i * 3 + 2] = playerPos.z + e.z * 0.9;
    }
    ep.needsUpdate = true;

    // --- 水花涟漪（骑车时在轮下溅起）
    if (rider && Math.random() < Math.min(0.3, Math.abs(rider.speed) * 0.035)) {
      this.addRipple(playerPos.x + (Math.random() - 0.5) * 2, playerPos.y, playerPos.z + (Math.random() - 0.5) * 3);
    }
    for (const r of this.ripples) {
      if (!r.mesh.visible) continue;
      r.life += dt;
      const k = r.life / r.max;
      if (k >= 1) { r.mesh.visible = false; continue; }
      r.mesh.scale.setScalar(0.3 + k * 1.5);
      r.mesh.material.opacity = 0.26 * (1 - k);
    }

    // --- 雾片缓慢漂流
    for (const f of this.fogPlanes) {
      f.mesh.rotation.y += dt * 0.02;
      f.mesh.position.x += Math.sin(t * 0.1 + f.phase) * dt * f.speed;
      f.mesh.material.opacity = 0.018 + Math.abs(Math.sin(t * 0.2 + f.phase)) * 0.022;
    }

    // --- 闪电
    this.nextLightning -= dt;
    if (this.nextLightning <= 0) {
      this.lightning = 1;
      this.nextLightning = 16 + Math.random() * 26;
      if (this._onLightning) this._onLightning();
    }
    if (this.lightning > 0) {
      this.lightning = Math.max(0, this.lightning - dt * 3.4);
      const flash = this.lightning * this.lightning;
      this.scene.fog.color.setRGB(0.07 + flash * 0.6, 0.04 + flash * 0.55, 0.11 + flash * 0.8);
    } else {
      this.scene.fog.color.setRGB(0.07, 0.04, 0.11);
    }
  }
}
