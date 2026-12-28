import * as THREE from 'three';
import { buildTrack, SEGMENT_LENGTH } from './road.js';
import { createRider3D, createProp3D, toonMat } from './models3d.js';

const ROAD_HALF_WIDTH = 6.5;
const WORLD_SCALE = 0.032; // 将赛道单位映射到 Three.js 米制单位

export class Game {
  constructor(mountEl, sound, ui) {
    this.mountEl = mountEl;
    this.sound = sound;
    this.ui = ui;

    this.width = 960;
    this.height = 600;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(72, this.width / this.height, 0.5, 450);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    this.mountEl.innerHTML = '';
    this.mountEl.appendChild(this.renderer.domElement);

    // 灯光系统
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.75);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight(0xfff5e4, 1.5);
    this.dirLight.position.set(18, 35, 20);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 1;
    this.dirLight.shadow.camera.far = 120;
    const d = 28;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.keys = {};
    this.running = false;
    this.rafId = null;
    this.lastTime = 0;

    this.trackIndex = 0;
    this.track = null;
    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    this.player = null;
    this.playerMesh = null;
    this.enemies = [];
    this.particles = [];
    this.propMeshes = [];

    this.shakeTime = 0;
    this.hitStop = 0;
    this.calloutTimer = 0;
    this.policeFlash = 0;

    this.bindEvents();
  }

  bindEvents() {
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (this.running) {
        if (e.code === 'KeyJ' || e.code === 'KeyZ') this.triggerAttack(-1);
        if (e.code === 'KeyK' || e.code === 'KeyX') this.triggerAttack(1);
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });
  }

  // 根据赛道进度 z 计算 3D 世界坐标与切线方向
  getTrackPoint(z) {
    const segLen = SEGMENT_LENGTH;
    const totalSegs = this.track.segments.length;
    const rawIdx = Math.floor(z / segLen);
    const idx = Math.max(0, Math.min(totalSegs - 1, rawIdx));
    const seg = this.track.segments[idx];
    const t = (z - rawIdx * segLen) / segLen;

    const worldZ = -z * WORLD_SCALE;
    const worldY = (seg.p1.world.y + (seg.p2.world.y - seg.p1.world.y) * t) * WORLD_SCALE * 0.45;
    const worldX = seg.worldX || 0;
    return { x: worldX, y: worldY, z: worldZ, curve: seg.curve };
  }

  build3DWorld() {
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.propMeshes = [];

    const theme = this.track.theme;
    this.scene.background = new THREE.Color(theme.skyMid);
    this.scene.fog = new THREE.Fog(theme.skyBottom, 60, 260);

    // 远景太阳
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(24, 24, 24),
      new THREE.MeshBasicMaterial({ color: theme.sunColor, fog: false })
    );
    sun.position.set(0, 38, -280);
    this.worldGroup.add(sun);
    this.sunMesh = sun;

    // 预计算每段赛道的中心 X 坐标
    let cx = 0;
    let dx = 0;
    const segs = this.track.segments;
    for (let i = 0; i < segs.length; i++) {
      segs[i].worldX = cx;
      dx += segs[i].curve * 0.16;
      cx += dx;
    }

    // 批量构建 3D 路面、路肩、地面
    const roadGeo = new THREE.BufferGeometry();
    const positions = [];
    const colors = [];
    const cRoadLight = new THREE.Color(theme.roadLight);
    const cRoadDark = new THREE.Color(theme.roadDark);
    const cGrassLight = new THREE.Color(theme.grassLight);
    const cGrassDark = new THREE.Color(theme.grassDark);
    const cRumbleL = new THREE.Color(theme.rumbleLight);
    const cRumbleD = new THREE.Color(theme.rumbleDark);

    const segStep = 2; // 每 2 段合并为一个 3D 面片，保证高帧率
    for (let i = 0; i < segs.length - segStep; i += segStep) {
      const s1 = segs[i];
      const s2 = segs[i + segStep];
      const z1 = -i * SEGMENT_LENGTH * WORLD_SCALE;
      const z2 = -(i + segStep) * SEGMENT_LENGTH * WORLD_SCALE;
      const y1 = s1.p1.world.y * WORLD_SCALE * 0.45;
      const y2 = s2.p1.world.y * WORLD_SCALE * 0.45;
      const x1 = s1.worldX;
      const x2 = s2.worldX;

      const pushQuad = (ax, ay, az, bx, by, bz, cxp, cyp, czp, dxp, dyp, dzp, col) => {
        positions.push(ax, ay, az, bx, by, bz, cxp, cyp, czp);
        positions.push(ax, ay, az, cxp, cyp, czp, dxp, dyp, dzp);
        for (let k = 0; k < 6; k++) colors.push(col.r, col.g, col.b);
      };

      const dark = s1.dark;
      // 路面
      pushQuad(
        x1 - ROAD_HALF_WIDTH, y1, z1,
        x1 + ROAD_HALF_WIDTH, y1, z1,
        x2 + ROAD_HALF_WIDTH, y2, z2,
        x2 - ROAD_HALF_WIDTH, y2, z2,
        dark ? cRoadDark : cRoadLight
      );
      // 左右路肩
      const rw = 1.0;
      pushQuad(
        x1 - ROAD_HALF_WIDTH - rw, y1 + 0.02, z1,
        x1 - ROAD_HALF_WIDTH, y1 + 0.02, z1,
        x2 - ROAD_HALF_WIDTH, y2 + 0.02, z2,
        x2 - ROAD_HALF_WIDTH - rw, y2 + 0.02, z2,
        dark ? cRumbleD : cRumbleL
      );
      pushQuad(
        x1 + ROAD_HALF_WIDTH, y1 + 0.02, z1,
        x1 + ROAD_HALF_WIDTH + rw, y1 + 0.02, z1,
        x2 + ROAD_HALF_WIDTH + rw, y2 + 0.02, z2,
        x2 + ROAD_HALF_WIDTH, y2 + 0.02, z2,
        dark ? cRumbleD : cRumbleL
      );
      // 两侧草地/沙地
      const gw = 120;
      pushQuad(
        x1 - gw, y1 - 0.05, z1,
        x1 - ROAD_HALF_WIDTH - rw, y1 - 0.05, z1,
        x2 - ROAD_HALF_WIDTH - rw, y2 - 0.05, z2,
        x2 - gw, y2 - 0.05, z2,
        dark ? cGrassDark : cGrassLight
      );
      pushQuad(
        x1 + ROAD_HALF_WIDTH + rw, y1 - 0.05, z1,
        x1 + gw, y1 - 0.05, z1,
        x2 + gw, y2 - 0.05, z2,
        x2 + ROAD_HALF_WIDTH + rw, y2 - 0.05, z2,
        dark ? cGrassDark : cGrassLight
      );

      // 车道虚线
      if (!dark) {
        const lw = 0.16;
        pushQuad(
          x1 - lw, y1 + 0.03, z1,
          x1 + lw, y1 + 0.03, z1,
          x2 + lw, y2 + 0.03, z2,
          x2 - lw, y2 + 0.03, z2,
          new THREE.Color(theme.laneColor)
        );
      }

      // 放置路边景物与道具
      for (let j = i; j < i + segStep; j++) {
        const seg = segs[j];
        const sz = -j * SEGMENT_LENGTH * WORLD_SCALE;
        const sy = seg.p1.world.y * WORLD_SCALE * 0.45;
        for (const prop of seg.props) {
          const mesh = createProp3D(prop);
          mesh.position.set(seg.worldX + prop.offset * ROAD_HALF_WIDTH, sy, sz);
          this.worldGroup.add(mesh);
          if (prop.collectible || prop.hazard) {
            this.propMeshes.push({ prop, mesh });
          }
        }
      }
    }

    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    roadGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    roadGeo.computeVertexNormals();

    const roadMesh = new THREE.Mesh(
      roadGeo,
      new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonMat(0xffffff).gradientMap })
    );
    roadMesh.receiveShadow = true;
    this.worldGroup.add(roadMesh);
  }

  start(trackIndex) {
    this.trackIndex = trackIndex;
    this.track = buildTrack(trackIndex);
    this.build3DWorld();
    this.particles = [];
    this.shakeTime = 0;
    this.hitStop = 0;

    this.player = {
      z: 0,
      x: 0, // -1..1 归一化车道位置
      speed: 0,
      maxSpeed: 13500,
      hp: 100,
      nitro: 100,
      koCount: 0,
      score: 0,
      maxRecordedSpeed: 0,
      weapon: 'fist',
      attackSide: 0,
      attackTimer: 0,
      attackDuration: 0.28,
      crashed: false,
      crashTimer: 0,
      invulnTimer: 0,
      lean: 0,
    };

    if (this.playerMesh) this.scene.remove(this.playerMesh.root);
    this.playerMesh = createRider3D('pelican');
    this.scene.add(this.playerMesh.root);

    // 清理旧敌人
    for (const e of this.enemies) {
      if (e.mesh) this.scene.remove(e.mesh.root);
    }
    this.enemies = [];
    const count = this.track.theme.enemyCount;
    for (let i = 0; i < count; i++) {
      const kind = i % 5 === 4 ? 'police' : i % 2 === 0 ? 'seagull' : 'crow';
      const mesh = createRider3D(kind);
      this.scene.add(mesh.root);
      this.enemies.push({
        id: i,
        kind,
        mesh,
        z: (i + 1) * 3800 + Math.random() * 1200,
        x: Math.random() * 1.4 - 0.7,
        speed: 8200 + Math.random() * 3400 * this.track.theme.difficulty,
        baseSpeed: 8200 + Math.random() * 3400 * this.track.theme.difficulty,
        hp: kind === 'police' ? 75 : 50,
        maxHp: kind === 'police' ? 75 : 50,
        attackSide: 0,
        attackTimer: 0,
        attackCooldown: 1.5 + Math.random() * 2,
        knocked: false,
        knockTimer: 0,
        knockVx: 0,
        knockVy: 0,
      });
    }

    this.running = true;
    this.lastTime = performance.now();
    this.sound.init();
    this.showCallout('出发！干翻海鸥帮！', 1.6);

    if (this.rafId) cancelAnimationFrame(this.rafId);
    const loop = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.sound.updateEngine(0, false, false);
  }

  triggerAttack(side) {
    const p = this.player;
    if (!p || p.crashed || p.attackTimer > 0) return;
    p.attackSide = side;
    p.attackTimer = p.attackDuration;
    this.sound.playSwing();

    const reachX = p.weapon === 'chain' ? 0.58 : p.weapon === 'fishbat' ? 0.48 : 0.38;
    const damage = p.weapon === 'chain' ? 35 : p.weapon === 'fishbat' ? 30 : 20;

    for (const e of this.enemies) {
      if (e.knocked) continue;
      const dz = e.z - p.z;
      if (Math.abs(dz) < 420) {
        const dx = e.x - p.x;
        if ((side < 0 && dx < 0.08 && dx > -reachX) || (side > 0 && dx > -0.08 && dx < reachX)) {
          e.hp -= damage;
          this.hitStop = 0.055;
          this.shakeTime = 0.2;
          this.spawn3DParticles(e.mesh.root.position, 0xfacc15, 14);
          this.spawn3DParticles(e.mesh.root.position, 0xffffff, 10);

          if (e.hp <= 0) {
            e.knocked = true;
            e.knockTimer = 1.6;
            e.knockVx = side * 3.2;
            e.knockVy = 9.5;
            p.koCount += 1;
            p.score += 500;
            p.nitro = Math.min(100, p.nitro + 25);
            this.sound.playHit(true);
            this.sound.playPelicanSquawk();
            this.showCallout(`K.O.! +500`, 1.1);
          } else {
            e.x += side * 0.25;
            this.sound.playHit(false);
          }
          break;
        }
      }
    }
  }

  spawn3DParticles(pos, color, count) {
    const mat = new THREE.MeshBasicMaterial({ color });
    const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos).add(new THREE.Vector3(0, 1.0, 0));
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 14,
        vy: 4 + Math.random() * 8,
        vz: (Math.random() - 0.5) * 14,
        life: 0.45 + Math.random() * 0.35,
      });
    }
  }

  showCallout(text, duration = 1.2) {
    this.ui.callout.textContent = text;
    this.ui.callout.classList.remove('hidden');
    this.calloutTimer = duration;
  }

  update(dt) {
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      return;
    }

    this.policeFlash += dt * 10;
    if (this.shakeTime > 0) this.shakeTime -= dt;
    if (this.calloutTimer > 0) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) this.ui.callout.classList.add('hidden');
    }

    const p = this.player;
    if (p.attackTimer > 0) {
      p.attackTimer -= dt;
      if (p.attackTimer <= 0) p.attackSide = 0;
    }
    if (p.invulnTimer > 0) p.invulnTimer -= dt;

    const boostInput = this.keys['Space'] && p.nitro > 2 && !p.crashed;

    if (p.crashed) {
      p.crashTimer -= dt;
      p.speed = Math.max(0, p.speed - 9000 * dt);
      p.z += p.speed * dt;
      if (p.crashTimer <= 0) {
        p.crashed = false;
        p.hp = Math.max(35, p.hp);
        p.x = 0;
        p.invulnTimer = 2.0;
      }
    } else {
      const accelInput = this.keys['KeyW'] || this.keys['ArrowUp'];
      const brakeInput = this.keys['KeyS'] || this.keys['ArrowDown'];
      const leftInput = this.keys['KeyA'] || this.keys['ArrowLeft'];
      const rightInput = this.keys['KeyD'] || this.keys['ArrowRight'];

      const topSpeed = boostInput ? p.maxSpeed * 1.32 : p.maxSpeed;
      if (boostInput) {
        p.nitro = Math.max(0, p.nitro - 28 * dt);
        p.speed += 12000 * dt;
      } else {
        p.nitro = Math.min(100, p.nitro + 5 * dt);
      }

      if (accelInput) p.speed += 6800 * dt;
      else if (brakeInput) p.speed -= 11000 * dt;
      else p.speed -= 2800 * dt;

      p.speed = Math.max(0, Math.min(topSpeed, p.speed));
      p.z += p.speed * dt;

      const speedRatio = p.speed / p.maxSpeed;
      const steerSpeed = 1.9 * Math.min(1, speedRatio + 0.25);
      let targetLean = 0;
      if (leftInput) {
        p.x -= steerSpeed * dt;
        targetLean = 1;
      }
      if (rightInput) {
        p.x += steerSpeed * dt;
        targetLean = -1;
      }
      p.lean += (targetLean - p.lean) * Math.min(1, dt * 12);

      const segIdx = Math.floor(p.z / SEGMENT_LENGTH) % this.track.segments.length;
      const currentSeg = this.track.segments[segIdx];
      if (currentSeg) {
        p.x -= currentSeg.curve * speedRatio * 0.42 * dt;
      }

      if (Math.abs(p.x) > 1.05) {
        p.speed *= 1 - 1.4 * dt;
        if (Math.random() < 0.35) this.shakeTime = Math.max(this.shakeTime, 0.05);
      }
      p.x = Math.max(-2.1, Math.min(2.1, p.x));

      const kmh = Math.round((p.speed / p.maxSpeed) * 260);
      if (kmh > p.maxRecordedSpeed) p.maxRecordedSpeed = kmh;
      p.score += Math.round(speedRatio * 120 * dt);
      this.sound.updateEngine(speedRatio, boostInput, true);

      if (currentSeg) {
        for (const prop of currentSeg.props) {
          if (prop.collectible && !prop.collected && Math.abs(p.x - prop.offset) < 0.28) {
            prop.collected = true;
            this.sound.playPickup();
            if (prop.type === 'fish') {
              p.hp = Math.min(100, p.hp + 25);
              p.nitro = Math.min(100, p.nitro + 35);
              p.score += 150;
              this.showCallout('美味鱼干！HP+25', 0.9);
            } else if (prop.type === 'weapon') {
              p.weapon = prop.weaponKind;
              p.score += 200;
              this.showCallout(prop.weaponKind === 'chain' ? '获得：重型铁链！' : '获得：咸鱼大棒！', 1.1);
            }
          } else if (prop.hazard && !prop.hit && Math.abs(p.x - prop.offset) < 0.24 && p.invulnTimer <= 0) {
            prop.hit = true;
            this.damagePlayer(30, '撞到路障！');
          }
        }
      }
    }

    // 更新道具 3D 旋转与隐藏
    for (const item of this.propMeshes) {
      if (item.prop.collected || item.prop.hit) {
        item.mesh.visible = false;
      } else if (item.prop.collectible) {
        item.mesh.rotation.y += dt * 2.5;
      }
    }

    // 更新主角 3D 位置与动作
    const pPt = this.getTrackPoint(p.z);
    this.playerMesh.root.position.set(pPt.x + p.x * ROAD_HALF_WIDTH, pPt.y, pPt.z);
    this.playerMesh.root.rotation.z = p.crashed ? 1.1 : p.lean * 0.28;
    this.playerMesh.flameGroup.visible = boostInput;
    this.playerMesh.rearWheel.rotation.x -= p.speed * dt * 0.002;
    this.playerMesh.frontWheel.rotation.x -= p.speed * dt * 0.002;

    if (this.playerMesh.beakPouch) {
      this.playerMesh.beakPouch.scale.y = 0.9 + Math.sin(performance.now() * 0.02) * (p.speed / p.maxSpeed) * 0.25;
    }

    // 武器显示与挥击动画
    const showBat = p.weapon === 'fishbat';
    const showChain = p.weapon === 'chain';
    this.playerMesh.leftArm.fishBat.visible = showBat;
    this.playerMesh.rightArm.fishBat.visible = showBat;
    this.playerMesh.leftArm.chain.visible = showChain;
    this.playerMesh.rightArm.chain.visible = showChain;

    const atkProg = p.attackTimer > 0 ? Math.sin((1 - p.attackTimer / p.attackDuration) * Math.PI) : 0;
    this.playerMesh.leftArm.armPivot.rotation.y = p.attackSide < 0 ? atkProg * 1.4 : 0;
    this.playerMesh.rightArm.armPivot.rotation.y = p.attackSide > 0 ? -atkProg * 1.4 : 0;

    // 敌对骑手更新
    let warnLeft = false;
    let warnRight = false;

    for (const e of this.enemies) {
      if (e.knocked) {
        e.knockTimer -= dt;
        e.x += e.knockVx * dt;
        e.z += e.speed * 0.5 * dt;
        e.knockVy -= 24 * dt;
        e.mesh.root.position.y += e.knockVy * dt;
        e.mesh.root.rotation.z += dt * 8;
        e.mesh.root.rotation.x += dt * 5;
        if (e.knockTimer <= 0) {
          e.knocked = false;
          e.hp = e.maxHp;
          e.z = p.z + 4500 + Math.random() * 2500;
          e.x = Math.random() * 1.4 - 0.7;
          e.mesh.root.rotation.set(0, 0, 0);
        }
        continue;
      }

      const dz = e.z - p.z;
      if (dz < -1200) e.speed = e.baseSpeed * 1.35;
      else if (dz > 5500) e.speed = e.baseSpeed * 0.85;
      else e.speed = e.baseSpeed;
      e.z += e.speed * dt;

      if (Math.abs(dz) < 350 && !p.crashed) {
        const dx = p.x - e.x;
        e.x += Math.sign(dx) * 0.45 * dt;
        e.attackCooldown -= dt;
        if (Math.abs(dx) < 0.32 && e.attackCooldown <= 0 && p.invulnTimer <= 0) {
          e.attackSide = dx > 0 ? 1 : -1;
          e.attackTimer = 0.25;
          e.attackCooldown = 2.0 + Math.random() * 1.5;
          this.damagePlayer(14, '被海鸥帮偷袭！');
        }
      }

      if (e.attackTimer > 0) {
        e.attackTimer -= dt;
        if (e.attackTimer <= 0) e.attackSide = 0;
      }

      const ePt = this.getTrackPoint(e.z);
      e.mesh.root.position.set(ePt.x + e.x * ROAD_HALF_WIDTH, ePt.y, ePt.z);
      e.mesh.rearWheel.rotation.x -= e.speed * dt * 0.002;
      e.mesh.frontWheel.rotation.x -= e.speed * dt * 0.002;

      if (e.mesh.policeLights) {
        const flash = Math.floor(this.policeFlash) % 2 === 0;
        e.mesh.policeLights.children[0].visible = flash;
        e.mesh.policeLights.children[1].visible = !flash;
      }

      if (dz < -150 && dz > -1600) {
        if (e.x < p.x - 0.1) warnLeft = true;
        else warnRight = true;
      }
    }

    this.ui.warnLeft.classList.toggle('hidden', !warnLeft);
    this.ui.warnRight.classList.toggle('hidden', !warnRight);

    // 3D 粒子更新
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      pt.vy -= 22 * dt;
      pt.life -= dt;
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
      }
    }

    // 动态摄像机跟随 + FOV 速度感
    const targetFov = boostInput ? 88 : 72 + (p.speed / p.maxSpeed) * 8;
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 8);
    this.camera.updateProjectionMatrix();

    const shakeX = this.shakeTime > 0 ? (Math.random() - 0.5) * 0.35 : 0;
    const shakeY = this.shakeTime > 0 ? (Math.random() - 0.5) * 0.35 : 0;

    this.camera.position.set(
      pPt.x + p.x * ROAD_HALF_WIDTH * 0.72 + shakeX,
      pPt.y + 3.4 + shakeY,
      pPt.z + 6.8
    );
    this.camera.lookAt(pPt.x + p.x * ROAD_HALF_WIDTH * 0.85, pPt.y + 1.4, pPt.z - 14);

    // 太阳与平行光跟随
    if (this.sunMesh) {
      this.sunMesh.position.z = pPt.z - 280;
      this.sunMesh.position.x = pPt.x;
    }
    this.dirLight.position.set(pPt.x + 18, pPt.y + 35, pPt.z + 20);
    this.dirLight.target.position.set(pPt.x, pPt.y, pPt.z - 10);

    this.updateHUD();
    if (p.z >= this.track.totalLength) {
      this.finishRace();
    }
  }

  damagePlayer(amount, reason) {
    const p = this.player;
    p.hp = Math.max(0, p.hp - amount);
    this.shakeTime = 0.25;
    this.sound.playCrash();
    this.spawn3DParticles(this.playerMesh.root.position, 0xef4444, 14);

    if (p.hp <= 0) {
      p.crashed = true;
      p.crashTimer = 1.4;
      p.weapon = 'fist';
      this.showCallout('翻车了！紧急扶起中...', 1.3);
    } else {
      this.showCallout(reason, 0.8);
    }
  }

  getPlayerRank() {
    let rank = 1;
    for (const e of this.enemies) {
      if (!e.knocked && e.z > this.player.z) rank++;
    }
    return rank;
  }

  updateHUD() {
    const p = this.player;
    const rank = this.getPlayerRank();
    const total = this.enemies.length + 1;
    const pct = Math.min(100, Math.floor((p.z / this.track.totalLength) * 100));
    const kmh = Math.round((p.speed / p.maxSpeed) * 260);

    this.ui.pos.textContent = `${rank}/${total}`;
    this.ui.ko.textContent = `${p.koCount}`;
    this.ui.dist.textContent = `${pct}%`;
    this.ui.progress.style.width = `${pct}%`;
    this.ui.hp.style.width = `${p.hp}%`;
    this.ui.nitro.style.width = `${p.nitro}%`;
    this.ui.speed.textContent = `${kmh}`;

    const weaponNames = { fist: '铁拳', fishbat: '咸鱼棒', chain: '重铁链' };
    this.ui.weapon.textContent = weaponNames[p.weapon] || '铁拳';
  }

  finishRace() {
    const rank = this.getPlayerRank();
    const p = this.player;
    this.stop();
    this.ui.onFinish({
      rank,
      ko: p.koCount,
      maxSpeed: p.maxRecordedSpeed,
      score: p.score + Math.max(0, (12 - rank) * 300),
    });
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
