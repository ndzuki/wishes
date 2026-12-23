// 粒子与特效：尘土、火花、拳风弧、飘字（3D 空间内用 Sprite 承载）。
import * as THREE from 'three';
import { glowTexture } from './textures.js';
import { rand, TAU } from './util.js';
import { formatTime } from './util.js';

export class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'fx';
    scene.add(this.group);

    this.max = 220;
    this.pool = [];
    const geo = new THREE.PlaneGeometry(1, 1);
    // 共享径向渐变贴图：白底，靠 material.color 着色，软边避免正方形
    const sparkTex = glowTexture('255,255,255');
    for (let i = 0; i < this.max; i++) {
      const m = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({ map: sparkTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      m.visible = false;
      m.frustumCulled = false;
      this.group.add(m);
      this.pool.push({ mesh: m, life: 0, maxLife: 0, vel: new THREE.Vector3(), size: 1, spin: 0, rot: 0 });
    }
    this.cursor = 0;
  }

  _spawn(color, pos, vel, size, life, opts = {}) {
    const p = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % this.max;
    p.mesh.visible = true;
    p.mesh.position.copy(pos);
    p.mesh.scale.setScalar(size);
    p.mesh.material.color.setHex(color);
    p.mesh.material.blending = opts.additive === false ? THREE.NormalBlending : THREE.AdditiveBlending;
    p.mesh.material.opacity = opts.opacity ?? 0.9;
    p.mesh.rotation.z = Math.random() * TAU;
    p.life = life;
    p.maxLife = life;
    p.size = size;
    p.grow = opts.grow ?? 1.6;
    p.vel.copy(vel);
    p.gravity = opts.gravity ?? 0;
    p.drag = opts.drag ?? 2.4;
    p.rot = p.mesh.rotation.z;
    p.spin = opts.spin ?? rand(-3, 3);
    p.fade = opts.fade ?? 1;
    return p;
  }

  /** 尘土：车后轮/漂移 */
  dust(pos, dir, amount = 1) {
    for (let i = 0; i < amount; i++) {
      const v = new THREE.Vector3(rand(-1.4, 1.4), rand(0.6, 2.2), rand(-1.4, 1.4)).addScaledVector(dir, -rand(1, 4));
      this._spawn(0xcbb896, pos, v, rand(0.5, 1.1), rand(0.4, 0.9), { grow: 2.2, opacity: 0.5, gravity: -0.4, additive: false });
    }
  }

  /** 碰撞火花 */
  sparks(pos, amount = 10, color = 0xffc24d) {
    for (let i = 0; i < amount; i++) {
      const v = new THREE.Vector3(rand(-7, 7), rand(1.5, 7), rand(-7, 7));
      this._spawn(color, pos, v, rand(0.1, 0.24), rand(0.25, 0.6), { grow: 0.5, gravity: 14, drag: 1.2 });
    }
  }

  /** 命中爆闪 */
  impact(pos, color = 0xffe0a0) {
    const flash = this._spawn(color, pos, new THREE.Vector3(0, 1, 0), 2.4, 0.16, { grow: 2.8, drag: 0 });
    flash.fade = 1;
    this.sparks(pos, 12, color);
    // 冲击波环
    this.sparks(pos, 6, 0xffffff);
  }

  /** 加速带/氮气喷流 */
  boostFlame(pos, dir) {
    const v = new THREE.Vector3(rand(-1, 1), rand(-0.2, 0.6), rand(-1, 1)).addScaledVector(dir, -rand(3, 8));
    this._spawn(0xff7a2a, pos, v, rand(0.25, 0.6), rand(0.16, 0.34), { grow: 0.6, drag: 3 });
  }

  /** 3D 飘字：+350 / TAKEDOWN! / 圈速 */
  popup(text, pos, color = '#ffe066', big = false) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const fontSize = big ? 72 : 52;
    ctx.font = `900 ${fontSize}px "Arial Black", "Microsoft YaHei", system-ui, sans-serif`;
    const w = Math.ceil(ctx.measureText(text).width) + 48;
    canvas.width = w;
    canvas.height = fontSize + 40;
    ctx.font = `900 ${fontSize}px "Arial Black", "Microsoft YaHei", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(20,10,0,0.85)';
    ctx.strokeText(text, canvas.width / 2, canvas.height / 2);
    ctx.fillStyle = color;
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    // 以世界高度定尺寸（普通 0.55m，大号 1.0m），再按画布宽高比推宽度
    const worldH = big ? 1.0 : 0.55;
    sprite.scale.set(worldH * (canvas.width / canvas.height), worldH, 1);
    sprite.position.copy(pos);
    sprite.userData.baseScale = worldH;
    sprite.renderOrder = 999;
    this.group.add(sprite);
    this.popups = this.popups || [];
    this.popups.push({ sprite, life: 0, maxLife: big ? 1.25 : 0.85, vy: 2.6, tex });
  }

  update(dt, camera) {
    for (const p of this.pool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.vel.multiplyScalar(Math.max(0, 1 - p.drag * dt));
      p.mesh.position.addScaledVector(p.vel, dt);
      const t = p.life / p.maxLife;
      p.mesh.material.opacity = Math.pow(t, p.fade) * 0.9;
      const s = p.size * (1 + (1 - t) * (p.grow - 1));
      p.mesh.scale.setScalar(s);
      p.mesh.rotation.z += p.spin * dt;
      if (camera) {
        // billboard：相机朝向
        p.mesh.quaternion.copy(camera.quaternion);
      }
    }
    if (this.popups) {
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pop = this.popups[i];
        pop.life += dt;
        const t = pop.life / pop.maxLife;
        if (t >= 1) {
          this.group.remove(pop.sprite);
          pop.sprite.material.dispose();
          pop.tex.dispose();
          this.popups.splice(i, 1);
          continue;
        }
        pop.sprite.position.y += pop.vy * dt * (1 - t * 0.8);
        pop.sprite.material.opacity = t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35;
        const worldH = pop.sprite.userData.baseScale * (t < 0.2 ? 0.7 + t * 1.5 : 1) * (t > 0.75 ? 1 + (t - 0.75) * 0.6 : 1);
        const aspect = pop.aspect ?? (pop.aspect = pop.sprite.scale.x / pop.sprite.scale.y);
        pop.sprite.scale.set(worldH * aspect, worldH, 1);
      }
    }
  }
}

/** 攻击挥击弧：贴在车手身侧的一段环形光带，随攻击进度展开/淡出 */
export class SwingArcs {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.name = 'arcs';
    scene.add(this.group);
    this.pool = [];
    const geo = new THREE.RingGeometry(0.7, 1.05, 18, 1, -0.9, 1.8);
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfff2c8,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      m.rotation.x = -Math.PI / 2;
      this.group.add(m);
      this.pool.push({ mesh: m, life: 0, maxLife: 0.2, startScale: 1 });
    }
    this.cursor = 0;
  }

  spawn(racer, type = 'punch') {
    const p = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % this.pool.length;
    p.mesh.visible = true;
    p.mesh.position.copy(racer.position);
    p.mesh.position.y += 0.6;
    p.mesh.rotation.set(-Math.PI / 2, 0, -racer.yaw + (type === 'kick' ? 1.2 : 0));
    p.life = 0.18;
    p.maxLife = 0.18;
    p.mesh.material.opacity = 0.85;
    p.mesh.material.color.setHex(type === 'kick' ? 0xffb066 : 0xfff2c8);
    p.mesh.scale.setScalar(type === 'kick' ? 1.5 : 1.1);
  }

  update(dt) {
    for (const p of this.pool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      const t = p.life / p.maxLife;
      p.mesh.material.opacity = t * 0.85;
      p.mesh.scale.multiplyScalar(1 + dt * 5);
      p.mesh.rotation.z += dt * 6;
    }
  }
}

// re-export 方便其他模块只从 fx 拿
export { glowTexture, formatTime };
