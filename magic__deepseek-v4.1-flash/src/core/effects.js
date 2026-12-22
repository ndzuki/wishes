// 视觉特效：撞击火花、氮气尾焰、拾取爆点、漂移烟雾、速度线、屏幕闪光。
// 使用对象池的 Points/Sprite，避免每帧分配。
import * as THREE from 'three';
import { makeRNG } from './utils.js';

const MAX_PARTICLES = 900;

export class Effects {
  constructor(scene, textures) {
    this.scene = scene;
    this.textures = textures;
    this.time = 0;

    // --- 通用粒子池
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(MAX_PARTICLES * 3);
    const col = new Float32Array(MAX_PARTICLES * 3);
    const size = new Float32Array(MAX_PARTICLES);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
    geo.setDrawRange(0, 0);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: textures.getGlowSprite('#ffffff') },
        uPixelRatio: { value: Math.min(2, window.devicePixelRatio || 1) },
      },
      vertexShader: /* glsl */`
        attribute float size;
        attribute vec3 color;
        uniform float uPixelRatio;
        varying vec3 vColor;
        void main() {
          vColor = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * uPixelRatio * (260.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */`
        uniform sampler2D uMap;
        varying vec3 vColor;
        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          if (tex.a < 0.02) discard;
          gl_FragColor = vec4(vColor * tex.rgb, tex.a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 8;
    scene.add(this.points);
    this.geo = geo;
    this.particles = [];
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({ alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 1, r: 1, g: 1, b: 1, gravity: 0, drag: 0.94, grow: 0 });
    }
    this.cursor = 0;
    this.rng = makeRNG(3131);

    // --- 速度线（驾驶加速时屏幕周边的流动线条）
    this._buildSpeedLines();

    // --- 屏幕闪光（全屏 Sprite）
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.getGlowSprite('#ffffff'), color: 0xffffff, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false,
    }));
    this.flash.scale.set(400, 400, 1);
    this.flash.renderOrder = 20;
    this.flash.frustumCulled = false;
    scene.add(this.flash);
    this.flashValue = 0;
    this.flashColor = new THREE.Color(0xffffff);

    // --- 漂移烟雾：复用粒子
  }

  _buildSpeedLines() {
    const count = 90;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 6);
    const rng = makeRNG(99);
    this.speedLineData = [];
    for (let i = 0; i < count; i++) {
      const ang = rng.next() * Math.PI * 2;
      const radius = 5 + rng.next() * 9;
      const z = -20 - rng.next() * 60;
      const len = 3 + rng.next() * 9;
      const x = Math.cos(ang) * radius;
      const y = Math.sin(ang) * radius * 0.6;
      pos[i * 6] = x; pos[i * 6 + 1] = y; pos[i * 6 + 2] = z;
      pos[i * 6 + 3] = x; pos[i * 6 + 4] = y; pos[i * 6 + 5] = z - len;
      this.speedLineData.push({ x, y, z, len, ang, radius });
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xbfe9ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false,
    });
    this.speedLines = new THREE.LineSegments(geo, mat);
    this.speedLines.frustumCulled = false;
    this.speedLines.renderOrder = 19;
    this.scene.add(this.speedLines);
  }

  // 通用发射
  emit(x, y, z, opts = {}) {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    p.alive = true;
    p.x = x; p.y = y; p.z = z;
    const spread = opts.spread ?? 0.6;
    const speed = opts.speed ?? 5;
    const dir = opts.dir || null;
    if (dir) {
      p.vx = dir.x + (this.rng.next() - 0.5) * spread * 2;
      p.vy = dir.y + (this.rng.next() - 0.5) * spread * 2;
      p.vz = dir.z + (this.rng.next() - 0.5) * spread * 2;
      p.vx *= speed; p.vy *= speed; p.vz *= speed;
    } else {
      p.vx = (this.rng.next() - 0.5) * spread * speed * 2;
      p.vy = (this.rng.next() - 0.5) * spread * speed * 2 + (opts.up || 0);
      p.vz = (this.rng.next() - 0.5) * spread * speed * 2;
    }
    p.life = 0;
    p.max = opts.life ?? 0.7;
    p.size = opts.size ?? 1.4;
    const c = opts.color || 0xffffff;
    const col = c.isColor ? c : new THREE.Color(c);
    p.r = col.r; p.g = col.g; p.b = col.b;
    p.gravity = opts.gravity ?? 0;
    p.drag = opts.drag ?? 0.92;
    p.grow = opts.grow ?? 0;
    return p;
  }

  burst(x, y, z, count, opts = {}) {
    for (let i = 0; i < count; i++) this.emit(x, y, z, opts);
  }

  // 撞击：火花
  impact(pos, intensity = 1, color = 0xffcf6b) {
    const n = Math.floor(10 + intensity * 26);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 4 + Math.random() * 12 * intensity;
      this.emit(pos.x, pos.y + 0.6, pos.z, {
        vx: Math.cos(a) * s, vy: 2 + Math.random() * 8 * intensity, vz: Math.sin(a) * s,
        life: 0.3 + Math.random() * 0.5, size: 0.6 + Math.random() * 1.4,
        color: Math.random() < 0.4 ? 0xffffff : color, gravity: -18, drag: 0.9, spread: 0, speed: 1,
      });
    }
    this.flashScreen(0.25 * intensity, 0xff8a6a);
  }

  nitroSpray(x, y, z, dir) {
    // 尾焰粒子：小、快、短寿命。不能靠巨大加色粒子堆叠，否则会糊成一团白光挡住镜头。
    const spread = 0.5;
    this.emit(x, y, z, {
      vx: dir.x * 3.2 + (Math.random() - 0.5) * spread,
      vy: 0.3 + Math.random() * 0.5,
      vz: dir.z * 3.2 + (Math.random() - 0.5) * spread,
      life: 0.14 + Math.random() * 0.12, size: 0.55 + Math.random() * 0.45,
      color: Math.random() < 0.5 ? 0xff2fb3 : 0x9fefff, drag: 0.72, grow: 1.4,
    });
  }

  pickup(x, y, z, color = 0xffcf6b) {
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      this.emit(x, y, z, {
        vx: Math.cos(a) * 4, vy: 1 + Math.random() * 3, vz: Math.sin(a) * 4,
        life: 0.55 + Math.random() * 0.3, size: 1.6, color, drag: 0.88, grow: 1.5,
      });
    }
    this.emit(x, y, z, { life: 0.5, size: 8, color, grow: 28, drag: 1, speed: 0 });
  }

  drift(x, z, dir) {
    this.emit(x, 0.3, z, {
      vx: (Math.random() - 0.5) * 1.6 + dir.x * 0.6, vy: 0.8 + Math.random(), vz: (Math.random() - 0.5) * 1.6 + dir.z * 0.6,
      life: 0.6 + Math.random() * 0.4, size: 1.1, color: 0x9aa8c8, drag: 0.9, grow: 2.4, gravity: 0.6,
    });
  }

  rainSplash(x, z) {
    this.emit(x, 0.2, z, {
      vx: (Math.random() - 0.5) * 2.4, vy: 1.5 + Math.random() * 2, vz: (Math.random() - 0.5) * 2.4,
      life: 0.3, size: 0.9, color: 0x9fd8ff, gravity: -14, drag: 0.92,
    });
  }

  flashScreen(v, color = 0xffffff) {
    this.flashValue = Math.max(this.flashValue, v);
    this.flashColor.set(color);
  }

  update(dt, camera, rider, speedNorm = 0) {
    this.time += dt;
    // 粒子
    const positions = this.geo.attributes.position.array;
    const colors = this.geo.attributes.color.array;
    const sizes = this.geo.attributes.size.array;
    let alive = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.alive) { sizes[i] = 0; continue; }
      p.life += dt;
      if (p.life >= p.max) { p.alive = false; sizes[i] = 0; continue; }
      p.vy += p.gravity * dt;
      const drag = Math.pow(p.drag, dt * 60);
      p.vx *= drag; p.vz *= drag;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const k = p.life / p.max;
      const alpha = 1 - k;
      const size = p.size * (1 + p.grow * k) * (0.5 + alpha * 0.9);
      positions[i * 3] = p.x; positions[i * 3 + 1] = p.y; positions[i * 3 + 2] = p.z;
      colors[i * 3] = p.r * alpha; colors[i * 3 + 1] = p.g * alpha; colors[i * 3 + 2] = p.b * alpha;
      sizes[i] = size;
      alive++;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
    this.geo.attributes.size.needsUpdate = true;
    this.geo.setDrawRange(0, MAX_PARTICLES);

    // 屏幕闪光
    if (this.flashValue > 0) {
      this.flashValue = Math.max(0, this.flashValue - dt * 3.2);
      this.flash.material.opacity = this.flashValue;
      this.flash.material.color.copy(this.flashColor);
      // 放在相机前方
      this.flash.position.copy(camera.position);
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      this.flash.position.addScaledVector(dir, 6);
    } else {
      this.flash.material.opacity = 0;
    }

    // 速度线：贴在相机前，速度越快越明显
    const s = Math.max(0, Math.min(1, (speedNorm - 0.45) / 0.55));
    this.speedLines.material.opacity = s * 0.22;
    this.speedLines.visible = s > 0.01;
    if (this.speedLines.visible) {
      this.speedLines.position.copy(camera.position);
      this.speedLines.quaternion.copy(camera.quaternion);
      const pos = this.speedLines.geometry.attributes.position;
      const arr = pos.array;
      for (let i = 0; i < this.speedLineData.length; i++) {
        const d = this.speedLineData[i];
        d.z += (40 + speedNorm * 260) * dt;
        if (d.z > 4) d.z = -80;
        const stretch = 1 + s * 2.2;
        arr[i * 6] = d.x; arr[i * 6 + 1] = d.y; arr[i * 6 + 2] = d.z;
        arr[i * 6 + 3] = d.x; arr[i * 6 + 4] = d.y; arr[i * 6 + 5] = d.z - d.len * stretch;
      }
      pos.needsUpdate = true;
    }
  }
}
