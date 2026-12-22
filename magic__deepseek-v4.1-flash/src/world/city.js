// 城市生成器：路网、楼群、霓虹招牌、全息广告、街灯、天空、碰撞体。
// 全部使用确定性随机，城市布局每次一致；几何体按材质变体合并以降低 draw call。
import * as THREE from 'three';
import { CFG } from '../config.js';
import { makeRNG, boxGeometryWithUV, clamp } from '../core/utils.js';

const B = CFG.world;

// 楼宇材质变体配置：不同街区有不同的窗色与自发光强度
const BUILDING_VARIANTS = [
  { tint: '#5ee7ff', emissive: 0x2a6f8a, metalness: 0.55, roughness: 0.42, density: 'high' },
  { tint: '#ff2fb3', emissive: 0x8a1a62, metalness: 0.5, roughness: 0.4, density: 'medium' },
  { tint: '#a86bff', emissive: 0x4b2b8a, metalness: 0.6, roughness: 0.38, density: 'high' },
  { tint: '#ffcf6b', emissive: 0x8a6420, metalness: 0.45, roughness: 0.5, density: 'low' },
  { tint: '#53ffb0', emissive: 0x1f7a58, metalness: 0.5, roughness: 0.45, density: 'medium' },
  { tint: '#3d7bff', emissive: 0x1d3d8a, metalness: 0.62, roughness: 0.36, density: 'high' },
];

export class City {
  constructor(scene, textures, quality, renderer) {
    this.scene = scene;
    this.textures = textures;
    this.quality = quality;
    this.renderer = renderer;
    this.group = new THREE.Group();
    this.group.name = 'city';
    scene.add(this.group);

    this.colliders = [];       // 建筑碰撞盒 {x0,x1,z0,z1,h}
    this.grid = new Map();     // 碰撞空间索引
    this.signs = [];           // 霓虹招牌（闪烁动画）
    this.billboards = [];      // 全息广告
    this.ramps = [];           // 跳台
    this.landmarks = [];       // 地标（用于小地图/任务点）
    this.holoObjects = [];
    this.beacons = [];
    this.clock = 0;
    this.crossings = [];       // 斑马线位置

    this.rng = makeRNG(0x5eaf00d);
    this._buildSky();
    this._buildGround();
    this._buildRoadMarkings();
    this._buildBlocks();
    this._buildStreetlights();
    this._buildSkyBridges();
    this._buildLandmark();
    this._buildBorder();
    this._buildGridIndex();
  }

  // ---------------------------------------------------------------- 天空
  _buildSky() {
    const skyGeo = new THREE.SphereGeometry(1400, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x05030f) },
        midColor: { value: new THREE.Color(0x1a0a3a) },
        botColor: { value: new THREE.Color(0x3a0f4a) },
        horizon: { value: new THREE.Color(0xff2fb3) },
        offset: { value: 60 },
        exponent: { value: 0.85 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorld;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vWorld;
        uniform vec3 topColor, midColor, botColor, horizon;
        uniform float offset, exponent;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          float h = normalize(vWorld + vec3(0.0, offset, 0.0)).y;
          vec3 col = mix(botColor, midColor, smoothstep(-0.1, 0.35, h));
          col = mix(col, topColor, smoothstep(0.3, 1.0, h));
          // 地平线霓虹辉光带
          float band = exp(-abs(h) * 14.0);
          col += horizon * band * 0.35;
          // 星点
          vec2 sp = floor(vWorld.xz * 0.12);
          float s = hash(sp);
          float star = smoothstep(0.9975, 1.0, s) * smoothstep(0.1, 0.5, h);
          col += vec3(0.8, 0.9, 1.0) * star * 1.6;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.sky = new THREE.Mesh(skyGeo, skyMat);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -100;
    this.group.add(this.sky);

    // 月亮（低多边形圆盘 + 辉光）
    const moon = new THREE.Mesh(
      new THREE.CircleGeometry(52, 32),
      new THREE.MeshBasicMaterial({ color: 0xdfe9ff, transparent: true, opacity: 0.85, fog: false, depthWrite: false })
    );
    moon.position.set(-680, 520, -900);
    moon.lookAt(0, 0, 0);
    this.group.add(moon);
    const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.textures.getGlowSprite('#b8d4ff'), transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    moonGlow.scale.setScalar(420);
    moonGlow.position.copy(moon.position);
    this.group.add(moonGlow);

    // 远景天际线背板（半圈）
    this._buildSkyline();

    // 体积雾 / 环境雾
    this.scene.fog = new THREE.FogExp2(0x120a1e, this.quality.fogDensity);
    this.scene.background = new THREE.Color(0x08050f);
  }

  _buildSkyline() {
    const tex = this.textures.getSkyline();
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, color: 0x8fa7ff });
    const geo = new THREE.CylinderGeometry(1150, 1150, 300, 64, 1, true);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 60;
    mesh.renderOrder = -90;
    this.group.add(mesh);
  }

  // ---------------------------------------------------------------- 地面
  _buildGround() {
    const asphalt = this.textures.getAsphalt();
    asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping;
    asphalt.repeat.set(B.size / 14, B.size / 14);
    // 路面：深灰沥青为主，只在低洼处靠小水洼做镜面反射（避免整条路变成紫色镜面）
    const groundMat = new THREE.MeshStandardMaterial({
      map: asphalt,
      color: 0x8b8b9e,
      roughness: 0.5,
      metalness: 0.45,
      envMapIntensity: 0.5,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(B.size + 260, B.size + 260, 1, 1), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    ground.receiveShadow = true;
    this.group.add(ground);
    this.ground = ground;

    // 人行道：每个街区内部的抬高平台
    const sw = this.textures.getSidewalk();
    sw.wrapS = sw.wrapT = THREE.RepeatWrapping;
    const swMat = new THREE.MeshStandardMaterial({
      map: sw, color: 0xa8a8ba, roughness: 0.68, metalness: 0.28, envMapIntensity: 0.45,
    });
    const half = B.size / 2 - B.block / 2;
    const step = B.block;
    const inset = B.roadWidth / 2 + 0.4;
    const geoms = [];
    for (let ix = -Math.floor(B.size / (2 * step)); ix < Math.ceil(B.size / (2 * step)); ix++) {
      for (let iz = -Math.floor(B.size / (2 * step)); iz < Math.ceil(B.size / (2 * step)); iz++) {
        const cx = ix * step + step / 2;
        const cz = iz * step + step / 2;
        if (Math.abs(cx) > half + step || Math.abs(cz) > half + step) continue;
        const sizeX = step - B.roadWidth - 0.8;
        const sizeZ = step - B.roadWidth - 0.8;
        const g = new THREE.BoxGeometry(sizeX, 0.22, sizeZ);
        const uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sizeX / 4, uv.getY(i) * sizeZ / 4);
        g.translate(cx, 0.11, cz);
        geoms.push(g);
        this._sidewalkRects = this._sidewalkRects || [];
        this._sidewalkRects.push({
          x0: cx - sizeX / 2, x1: cx + sizeX / 2, z0: cz - sizeZ / 2, z1: cz + sizeZ / 2,
        });
      }
    }
    const merged = this._merge(geoms);
    const sidewalks = new THREE.Mesh(merged, swMat);
    sidewalks.receiveShadow = true;
    this.group.add(sidewalks);

    // 人行道霓虹边条（发光贴边，赛博味）
    const edgeGeoms = [];
    for (const r of this._sidewalkRects) {
      const w = r.x1 - r.x0, d = r.z1 - r.z0;
      const t = 0.18;
      // 只画贴路的两条边（x 方向两端 + z 方向两端），保持轻盈
      const add = (cx, cz, sx, sz) => {
        const g = new THREE.BoxGeometry(sx, 0.06, sz);
        g.translate(cx, 0.245, cz);
        edgeGeoms.push(g);
      };
      add((r.x0 + r.x1) / 2, r.z0 + 0.1, w, t);
      add((r.x0 + r.x1) / 2, r.z1 - 0.1, w, t);
      add(r.x0 + 0.1, (r.z0 + r.z1) / 2, t, d);
      add(r.x1 - 0.1, (r.z0 + r.z1) / 2, t, d);
    }
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0x1b6d86, transparent: true, opacity: 0.9 });
    const edges = new THREE.Mesh(this._merge(edgeGeoms), edgeMat);
    this.group.add(edges);
    this.sidewalkEdgeMat = edgeMat;
  }

  // 合并几何（简易实现，处理 position/normal/uv）
  _merge(geoms) {
    let total = 0;
    const prepared = [];
    for (const g of geoms) {
      const geo = g.index ? g.toNonIndexed() : g;
      prepared.push(geo);
      total += geo.attributes.position.count;
    }
    const pos = new Float32Array(total * 3);
    const nor = new Float32Array(total * 3);
    const uv = new Float32Array(total * 2);
    let o = 0;
    for (const geo of prepared) {
      const p = geo.attributes.position, n = geo.attributes.normal, u = geo.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        pos[(o + i) * 3] = p.getX(i); pos[(o + i) * 3 + 1] = p.getY(i); pos[(o + i) * 3 + 2] = p.getZ(i);
        if (n) { nor[(o + i) * 3] = n.getX(i); nor[(o + i) * 3 + 1] = n.getY(i); nor[(o + i) * 3 + 2] = n.getZ(i); }
        if (u) { uv[(o + i) * 2] = u.getX(i); uv[(o + i) * 2 + 1] = u.getY(i); }
      }
      o += p.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.computeBoundingSphere();
    out.computeBoundingBox();
    return out;
  }

  // ---------------------------------------------------------------- 道路标线
  _buildRoadMarkings() {
    const lineMat = new THREE.MeshBasicMaterial({
      color: 0xd8f7ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const amberMat = new THREE.MeshBasicMaterial({
      color: 0xffb347, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const dashes = [];
    const solids = [];
    const half = B.size / 2;
    const roadCenters = [];
    for (let i = -Math.ceil(half / B.block); i <= Math.ceil(half / B.block); i++) roadCenters.push(i * B.block);

    const dashGeo = new THREE.PlaneGeometry(0.45, 3.2);
    dashGeo.rotateX(-Math.PI / 2);
    const solidGeos = [];

    for (const c of roadCenters) {
      if (Math.abs(c) > half) continue;
      // 沿 Z 方向的道路（在 x=c 处）
      for (let d = -half; d < half; d += 8) {
        let x = c, z = d + 4;
        if (Math.abs(((z + half) % B.block) - B.block / 2) < 1.6) continue; // 避开路口
        const nearIntersection = roadCenters.some((rc) => Math.abs(z - rc) < B.roadWidth / 2);
        if (nearIntersection) continue;
        for (const off of [-3.2, 3.2]) {
          const g = dashGeo.clone();
          g.translate(x + off, 0.03, z);
          dashes.push(g);
        }
      }
      // 沿 X 方向的道路（在 z=c 处）
      for (let d = -half; d < half; d += 8) {
        let z = c, x = d + 4;
        const nearIntersection = roadCenters.some((rc) => Math.abs(x - rc) < B.roadWidth / 2);
        if (nearIntersection) continue;
        for (const off of [-3.2, 3.2]) {
          const g = dashGeo.clone();
          g.rotateY(Math.PI / 2);
          g.translate(x, 0.03, z + off);
          dashes.push(g);
        }
      }
      // 中心双黄线（沿整条路）
      if (Math.abs(c) % (B.block * 2) === 0) {
        const g1 = new THREE.PlaneGeometry(0.22, B.size);
        g1.rotateX(-Math.PI / 2);
        g1.translate(c - 0.6, 0.028, 0);
        const g2 = new THREE.PlaneGeometry(0.22, B.size);
        g2.rotateX(-Math.PI / 2);
        g2.translate(c + 0.6, 0.028, 0);
        solidGeos.push(g1, g2);
        const g3 = new THREE.PlaneGeometry(B.size, 0.22);
        g3.rotateX(-Math.PI / 2);
        g3.translate(0, 0.028, c - 0.6);
        const g4 = new THREE.PlaneGeometry(B.size, 0.22);
        g4.rotateX(-Math.PI / 2);
        g4.translate(0, 0.028, c + 0.6);
        solidGeos.push(g3, g4);
      }
    }

    // 斑马线：每个路口四条
    const crossGeos = [];
    for (const cx of roadCenters) {
      for (const cz of roadCenters) {
        if (Math.abs(cx) > half - 10 || Math.abs(cz) > half - 10) continue;
        this.crossings.push({ x: cx, z: cz });
        for (let s = 0; s < 4; s++) {
          const dir = s % 2 === 0 ? 1 : -1;
          const axis = s < 2 ? 'z' : 'x';
          for (let k = -5; k <= 5; k++) {
            const g = new THREE.PlaneGeometry(axis === 'z' ? 2.2 : 1.1, axis === 'z' ? 1.1 : 2.2);
            g.rotateX(-Math.PI / 2);
            const off = k * 2.3;
            if (axis === 'z') {
              g.translate(cx + off, 0.032, cz + dir * (B.roadWidth / 2 - 2.2));
            } else {
              g.translate(cx + dir * (B.roadWidth / 2 - 2.2), 0.032, cz + off);
            }
            crossGeos.push(g);
          }
        }
      }
    }

    if (dashes.length) {
      const m = new THREE.Mesh(this._merge(dashes), lineMat);
      m.renderOrder = 1;
      this.group.add(m);
    }
    if (solidGeos.length) {
      const m = new THREE.Mesh(this._merge(solidGeos), amberMat);
      m.renderOrder = 1;
      this.group.add(m);
    }
    if (crossGeos.length) {
      const crossMat = new THREE.MeshBasicMaterial({
        color: 0xbfe9ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const m = new THREE.Mesh(this._merge(crossGeos), crossMat);
      m.renderOrder = 1;
      this.group.add(m);
    }

    // 湿滑水洼：高反光薄片，反射环境贴图
    // 小水洼：低反差镜面（颜色不要压到纯黑，否则夜里会变成一滩黑斑）
    const puddleMat = new THREE.MeshStandardMaterial({
      color: 0x35384a, roughness: 0.16, metalness: 0.7, transparent: true, opacity: 0.42,
      envMapIntensity: 1.25, depthWrite: false,
    });
    const puddles = [];
    const rng = makeRNG(991);
    for (let i = 0; i < 84; i++) {
      const onX = rng.next() < 0.5;
      const line = (Math.floor(rng.next() * 9) - 4) * B.block;
      const along = (rng.next() - 0.5) * B.size * 0.95;
      const g = new THREE.CircleGeometry(rng.range(1.1, 3.4), 14);
      g.rotateX(-Math.PI / 2);
      g.scale(1, 1, rng.range(0.5, 1.3));
      const px = onX ? line + rng.range(-9, 9) : along;
      const pz = onX ? along : line + rng.range(-9, 9);
      g.translate(px, 0.024, pz);
      puddles.push(g);
    }
    const puddleMesh = new THREE.Mesh(this._merge(puddles), puddleMat);
    puddleMesh.name = 'puddles';
    puddleMesh.renderOrder = 2;
    this.group.add(puddleMesh);
  }

  // ---------------------------------------------------------------- 街区建筑
  _buildBlocks() {
    const step = B.block;
    const half = B.size / 2 - step;
    const margin = B.roadWidth / 2 + B.sidewalk;
    const rng = this.rng;

    // 按材质变体收集合并几何
    const shellGeoms = BUILDING_VARIANTS.map(() => []);
    const roofGeoms = [];
    const neonEdgeGeoms = [];
    const roofNeonGeoms = [];
    const roofNeonColors = [];
    const roofLightPositions = [];

    const blockCount = Math.floor(B.size / step);
    const start = -Math.floor(blockCount / 2);
    const placed = [];

    for (let ix = start; ix < start + blockCount; ix++) {
      for (let iz = start; iz < start + blockCount; iz++) {
        const bx0 = ix * step + margin;
        const bx1 = (ix + 1) * step - margin;
        const bz0 = iz * step + margin;
        const bz1 = (iz + 1) * step - margin;
        if (bx0 > half || bz0 > half || bx1 < -half || bz1 < -half) continue;
        const cx = (bx0 + bx1) / 2;
        const cz = (bz0 + bz1) / 2;
        const centerDist = Math.hypot(cx, cz) / (B.size * 0.5);
        const roll = rng.next();

        if (roll < 0.06) {
          this._buildPlaza(bx0, bx1, bz0, bz1, cx, cz);
          continue;
        }
        if (roll < 0.1) {
          this._buildParking(bx0, bx1, bz0, bz1, cx, cz);
          continue;
        }

        // 建筑切分：中心区更密
        const cols = rng.int(1, 2);
        const rows = rng.int(1, 2);
        const gap = rng.range(3, 7);
        const w = (bx1 - bx0 - gap * (cols - 1)) / cols;
        const d = (bz1 - bz0 - gap * (rows - 1)) / rows;
        for (let c = 0; c < cols; c++) {
          for (let r = 0; r < rows; r++) {
            const footX0 = bx0 + c * (w + gap);
            const footZ0 = bz0 + r * (d + gap);
            // 少量随机退缩，打破整齐感
            const shrinkX = rng.range(0, Math.min(3.5, w * 0.16));
            const shrinkZ = rng.range(0, Math.min(3.5, d * 0.16));
            const fw = Math.max(7, w - shrinkX * 2);
            const fd = Math.max(7, d - shrinkZ * 2);
            const fx = footX0 + shrinkX + fw / 2;
            const fz = footZ0 + shrinkZ + fd / 2;

            // 高度：越靠近城市中心越高
            const centerBoost = Math.pow(1 - clamp(centerDist, 0, 1), 1.7);
            let h = 12 + rng.range(0, 26) + centerBoost * rng.range(24, 130);
            if (rng.chance(0.06)) h *= rng.range(1.3, 1.9); // 偶发摩天楼
            h = clamp(h, 10, 210);

            const variantIdx = rng.int(0, BUILDING_VARIANTS.length - 1);
            const variant = BUILDING_VARIANTS[variantIdx];
            const g = boxGeometryWithUV(fw, h, fd, 1 / 15.5);
            g.translate(fx, h / 2 + 0.22, fz);
            shellGeoms[variantIdx].push(g);

            this.colliders.push({ x0: fx - fw / 2, x1: fx + fw / 2, z0: fz - fd / 2, z1: fz + fd / 2, h });
            placed.push({ fx, fz, fw, fd, h, variant: variantIdx });

            // 楼顶霓虹灯带（沿楼体顶边一圈），让天际线有层次
            if (h > 18 && this.rng.chance(0.55)) {
              const edgeColor = this.rng.pick([0x5ee7ff, 0xff2fb3, 0xa86bff, 0x53ffb0, 0xffcf6b]);
              const t = 0.16;
              const y = h + 0.25;
              const band = (cx, cz, sx, sz) => {
                const g = new THREE.BoxGeometry(sx, t, sz);
                g.translate(cx, y, cz);
                roofNeonGeoms.push(g);
                roofNeonColors.push(edgeColor);
              };
              band(fx, fz - fd / 2, fw, t * 1.2);
              band(fx, fz + fd / 2, fw, t * 1.2);
              band(fx - fw / 2, fz, t * 1.2, fd);
              band(fx + fw / 2, fz, t * 1.2, fd);
            }

            // 屋顶设备间
            if (h > 24 && rng.chance(0.75)) {
              const pw = fw * rng.range(0.25, 0.5);
              const pd = fd * rng.range(0.25, 0.5);
              const ph = rng.range(2, 6);
              const rg = new THREE.BoxGeometry(pw, ph, pd);
              rg.translate(fx + rng.range(-fw * 0.2, fw * 0.2), h + 0.22 + ph / 2, fz + rng.range(-fd * 0.2, fd * 0.2));
              roofGeoms.push(rg);
              // 屋顶霓虹边
              if (rng.chance(0.5)) {
                const eg = new THREE.BoxGeometry(fw * 0.92, 0.22, 0.22);
                eg.translate(fx, h + 0.25, fz - fd * 0.46);
                neonEdgeGeoms.push(eg);
                const eg2 = eg.clone(); eg2.translate(0, 0, fd * 0.92); neonEdgeGeoms.push(eg2);
              }
            }
            // 天线 + 航空灯
            if (h > 55 && rng.chance(0.6)) {
              const ah = rng.range(6, 22);
              const ag = new THREE.CylinderGeometry(0.14, 0.22, ah, 5);
              ag.translate(fx, h + ah / 2 + 0.3, fz);
              roofGeoms.push(ag);
              roofLightPositions.push(new THREE.Vector3(fx, h + ah + 0.3, fz));
            }

            // 侧面招牌
            if (rng.chance(0.42) && h > 16) {
              this._addSign(fx, fz, fw, fd, h, variant, centerDist);
            }
            // 楼顶大型全息广告
            if (h > 60 && rng.chance(0.3)) {
              this._addBillboard(fx, fz, fw, fd, h, variant);
            }
            // 飞跃跳台（沿街道的坡道）
            if (rng.chance(0.06)) {
              this._addRampAt(fx, fz, fw, fd, h);
            }
          }
        }
      }
    }

    // 生成合并网格
    for (let i = 0; i < BUILDING_VARIANTS.length; i++) {
      if (!shellGeoms[i].length) continue;
      const variant = BUILDING_VARIANTS[i];
      const winTex = this.textures.getBuildingWindows({ variant: i, tint: variant.tint });
      winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping;
      const emiTex = this.textures.getBuildingWindowsEmissive({ variant: i, tint: variant.tint });
      emiTex.wrapS = emiTex.wrapT = THREE.RepeatWrapping;
      const mat = new THREE.MeshStandardMaterial({
        map: winTex,
        emissiveMap: emiTex,
        emissive: new THREE.Color(variant.emissive),
        emissiveIntensity: 0.85,
        color: 0x9c9cb0,
        metalness: variant.metalness,
        roughness: variant.roughness,
        envMapIntensity: 0.9,
      });
      const mesh = new THREE.Mesh(this._merge(shellGeoms[i]), mat);
      mesh.castShadow = this.quality.shadows;
      mesh.receiveShadow = true;
      mesh.name = 'buildings-' + i;
      this.group.add(mesh);
    }

    if (roofGeoms.length) {
      const roofMat = new THREE.MeshStandardMaterial({
        map: this.textures.getRoofDetails(), color: 0x6a6a78, roughness: 0.8, metalness: 0.45,
      });
      const roofTex = this.textures.getRoofDetails();
      roofTex.wrapS = roofTex.wrapT = THREE.RepeatWrapping;
      const roofMesh = new THREE.Mesh(this._merge(roofGeoms), roofMat);
      roofMesh.castShadow = this.quality.shadows;
      this.group.add(roofMesh);
    }

    if (neonEdgeGeoms.length) {
      const neonMat = new THREE.MeshBasicMaterial({ color: 0x51d8ff, transparent: true, opacity: 0.95 });
      const neonMesh = new THREE.Mesh(this._merge(neonEdgeGeoms), neonMat);
      this.group.add(neonMesh);
      this.roofNeonMat = neonMat;
    }

    // 楼顶霓虹灯带（顶点色，一次 draw call 画完所有楼顶）
    if (roofNeonGeoms.length) {
      const merged = this._merge(roofNeonGeoms);
      const count = merged.attributes.position.count;
      const colors = new Float32Array(count * 3);
      const c = new THREE.Color();
      let vi = 0;
      // 每个 Box 26 个顶点（非索引化后为 36）；按几何顺序逐块填色
      const perBox = count / roofNeonColors.length;
      for (let b = 0; b < roofNeonColors.length; b++) {
        c.setHex(roofNeonColors[b]);
        const start = Math.round(b * perBox);
        const end = Math.round((b + 1) * perBox);
        for (let i = start; i < end; i++) {
          colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
        }
        vi = end;
      }
      merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, toneMapped: false });
      const mesh = new THREE.Mesh(merged, mat);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.roofBandMat = mat;
    }

    // 航空障碍灯（闪烁）
    if (roofLightPositions.length) {
      const geo = new THREE.SphereGeometry(0.55, 6, 5);
      const mat = new THREE.MeshBasicMaterial({ color: 0xff2f4a });
      const inst = new THREE.InstancedMesh(geo, mat, roofLightPositions.length);
      const m = new THREE.Matrix4();
      roofLightPositions.forEach((p, i) => {
        m.makeTranslation(p.x, p.y, p.z);
        inst.setMatrixAt(i, m);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      this.group.add(inst);
      this.beaconMesh = inst;
      this.beaconMat = mat;
    }

    this.buildingCount = placed.length;
    this.placed = placed;

    // 建筑窗光照亮地面：用少量点光在玩家附近
    this._initDynamicLights();
  }

  _initDynamicLights() {
    this.dynLights = [];
    const count = this.quality.id === 'low' ? 2 : 4;
    for (let i = 0; i < count; i++) {
      const l = new THREE.PointLight(0x5ee7ff, 3.2, 46, 2.0);
      l.visible = false;
      this.group.add(l);
      this.dynLights.push(l);
    }
  }

  _addSign(x, z, w, d, h, variant, centerDist) {
    const words = ['HOTEL', 'CYBER', 'RAMEN', 'TATTOO', 'NEON', 'VOID', 'JUICE', 'IDOL', 'PELLY', 'GIGA', 'NOODLE', 'ARCADE', 'KIOSK', 'BIOHAZ', 'SKY', 'DREAM', 'FEATHER', 'FISH', 'WING', 'BAIT'];
    const word = this.rng.pick(words);
    const vertical = this.rng.chance(0.4);
    const color = this.rng.pick(['#5ee7ff', '#ff2fb3', '#a86bff', '#53ffb0', '#ffcf6b']);
    const color2 = this.rng.pick(['#5ee7ff', '#ff2fb3', '#a86bff', '#53ffb0', '#ffcf6b']);
    const tex = this.textures.getNeonSign(word, { color, color2, vertical });
    const signH = vertical ? 14 : 5.5;
    const signW = vertical ? 7 : 16;
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false,
      blending: THREE.AdditiveBlending, opacity: 0.95, toneMapped: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), mat);
    // 贴在楼体外侧，面向街道
    const face = this.rng.int(0, 3);
    const y = this.rng.range(Math.min(8, h * 0.3), Math.max(9, h - 8));
    if (face === 0) { mesh.position.set(x, y, z - d / 2 - 0.35); }
    else if (face === 1) { mesh.position.set(x, y, z + d / 2 + 0.35); mesh.rotation.y = Math.PI; }
    else if (face === 2) { mesh.position.set(x - w / 2 - 0.35, y, z); mesh.rotation.y = -Math.PI / 2; }
    else { mesh.position.set(x + w / 2 + 0.35, y, z); mesh.rotation.y = Math.PI / 2; }
    // 让招牌稍微外倾，避免与楼面 z-fighting
    mesh.renderOrder = 5;
    this.group.add(mesh);
    this.signs.push({ mesh, mat, base: 0.95, phase: this.rng.range(0, 10), speed: this.rng.range(0.6, 2.4), flicker: this.rng.chance(0.35) });

    // 招牌光照贴片（把霓虹颜色投到墙面）
    const glowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color), transparent: true, opacity: 0.18,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(signW * 1.9, signH * 1.9), glowMat);
    glow.position.copy(mesh.position);
    glow.rotation.copy(mesh.rotation);
    glow.translateZ(-0.1);
    glow.renderOrder = 4;
    this.group.add(glow);
  }

  _addBillboard(x, z, w, d, h, variant) {
    const ads = [
      { title: 'PELLY COLA', subtitle: 'TASTE THE CURRENT', lines: ['ZERO SUGAR', 'INFINITE WINGS'], color: '#ff2fb3', color2: '#5ee7ff', style: 'brand' },
      { title: 'CYBERNETICS', subtitle: 'UPGRADE YOUR WINGS', lines: ['WING AUG MK-IV', 'FLIGHT READY'], color: '#5ee7ff', color2: '#a86bff', style: 'holo' },
      { title: 'NEO-KOWLOON', subtitle: 'ALWAYS OPEN', lines: ['NO SLEEP', 'NO EXIT'], color: '#ffcf6b', color2: '#ff2fb3', style: 'glitch' },
      { title: 'FISH BANK', subtitle: 'YOUR CATCH, SECURED', lines: ['0.02% FEES', 'CRYPTO-SAFE'], color: '#53ffb0', color2: '#5ee7ff', style: 'holo' },
      { title: 'WARNING', subtitle: 'RESTRICTED SECTOR', lines: ['DRONES ACTIVE', 'DRIVE FAST'], color: '#ff3b5c', color2: '#ffcf6b', style: 'warning' },
      { title: 'PELICAN', subtitle: 'RIDE THE NIGHT', lines: ['NIGHT CITY', 'EST. 2099'], color: '#a86bff', color2: '#5ee7ff', style: 'pelican' },
    ];
    const ad = this.rng.pick(ads);
    const tex = this.textures.getBillboard(ad);
    const bw = this.rng.range(26, 40);
    const bh = bw * 0.5;
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.95, toneMapped: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), mat);
    const face = this.rng.int(0, 3);
    const y = h + bh * 0.6 + this.rng.range(2, 12);
    if (face === 0) mesh.position.set(x, y, z - d / 2 - 2);
    else if (face === 1) { mesh.position.set(x, y, z + d / 2 + 2); mesh.rotation.y = Math.PI; }
    else if (face === 2) { mesh.position.set(x - w / 2 - 2, y, z); mesh.rotation.y = -Math.PI / 2; }
    else { mesh.position.set(x + w / 2 + 2, y, z); mesh.rotation.y = Math.PI / 2; }
    mesh.renderOrder = 6;
    this.group.add(mesh);
    this.billboards.push({ mesh, mat, tex, base: 0.9, phase: this.rng.range(0, 20), glitch: this.rng.range(0,
      1) });

    // 广告牌结构支架
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x15151d, roughness: 0.6, metalness: 0.7 });
    const pole = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.8, 0.8), frameMat);
    pole.position.copy(mesh.position);
    pole.position.y += bh / 2 + 0.4;
    pole.quaternion.copy(mesh.quaternion);
    this.group.add(pole);
  }

  _buildPlaza(x0, x1, z0, z1, cx, cz) {
    // 广场：发光地砖 + 全息雕塑 + 跳台
    const w = x1 - x0, d = z1 - z0;
    const holoTex = this.textures.getHoloGrid();
    holoTex.wrapS = holoTex.wrapT = THREE.RepeatWrapping;
    holoTex.repeat.set(w / 6, d / 6);
    const floorMat = new THREE.MeshStandardMaterial({
      map: holoTex, color: 0x2b2b3a, emissive: 0x1a4a5a, emissiveIntensity: 0.45,
      roughness: 0.35, metalness: 0.6, transparent: true, opacity: 0.95,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w - 2, d - 2), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0.24, cz);
    floor.receiveShadow = true;
    this.group.add(floor);
    this.landmarks.push({ x: cx, z: cz, type: 'plaza', radius: Math.min(w, d) / 2 });

    // 全息雕塑：漂浮旋转的几何体
    const geoChoice = this.rng.int(0, 2);
    let geo;
    if (geoChoice === 0) geo = new THREE.IcosahedronGeometry(6, 1);
    else if (geoChoice === 1) geo = new THREE.TorusKnotGeometry(4.2, 1.2, 96, 12);
    else geo = new THREE.OctahedronGeometry(6, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: this.rng.pick([0x5ee7ff, 0xff2fb3, 0xa86bff]), wireframe: true, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const holo = new THREE.Mesh(geo, mat);
    holo.position.set(cx, 10, cz);
    this.group.add(holo);
    this.holoObjects.push({ mesh: holo, spin: this.rng.range(0.2, 0.7), bob: this.rng.range(0.6, 1.6), baseY: 10, t: 0 });

    // 广场跳台
    this._addRamp(cx + w * 0.24, cz, 0, w * 0.36, 5.5, 3.2);
  }

  _buildParking(x0, x1, z0, z1, cx, cz) {
    const w = x1 - x0, d = z1 - z0;
    const mat = new THREE.MeshStandardMaterial({ color: 0x111119, roughness: 0.3, metalness: 0.7 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w - 2, d - 2), mat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0.24, cz);
    floor.receiveShadow = true;
    this.group.add(floor);
    // 停车位标线
    const geos = [];
    const cols = 4, rows = 3;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const px = cx - w / 2 + 5 + (i + 0.5) * ((w - 10) / cols);
        const pz = cz - d / 2 + 5 + (j + 0.5) * ((d - 10) / rows);
        const g = new THREE.PlaneGeometry(1.0, 0.14);
        g.rotateX(-Math.PI / 2);
        g.translate(px, 0.26, pz - 2.4);
        geos.push(g);
        const g2 = g.clone();
        g2.translate(0, 0, 4.8);
        geos.push(g2);
      }
    }
    const lineMat = new THREE.MeshBasicMaterial({ color: 0x5ee7ff, transparent: true, opacity: 0.35, depthWrite: false });
    this.group.add(new THREE.Mesh(this._merge(geos), lineMat));
    // 翻倒的货箱/加油站
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x2a2230, roughness: 0.75, metalness: 0.3 });
    const crates = [];
    for (let i = 0; i < 6; i++) {
      const s = this.rng.range(1.2, 2.4);
      const g = new THREE.BoxGeometry(s, s, s);
      g.rotateY(this.rng.range(0, 3));
      g.rotateX(this.rng.range(-0.2, 0.2));
      g.translate(cx + this.rng.range(-w / 3, w / 3), s / 2 + 0.25, cz + this.rng.range(-d / 3, d / 3));
      crates.push(g);
    }
    this.group.add(new THREE.Mesh(this._merge(crates), crateMat));
    this.landmarks.push({ x: cx, z: cz, type: 'parking', radius: 6 });
  }

  _addRampAt(fx, fz, fw, fd, h) {
    const angle = this.rng.int(0, 3) * (Math.PI / 2);
    const dist = Math.max(fw, fd) / 2 + 8;
    const rx = fx + Math.sin(angle) * dist;
    const rz = fz + Math.cos(angle) * dist;
    this._addRamp(rx, rz, angle, 8, 3.4, 5.5);
  }

  _addRamp(x, z, angle, width = 8, height = 3.2, length = 6) {
    // 楔形跳台：用 BufferGeometry 手工构建横截面为直角三角形的棱柱
    const w = width / 2, L = length;
    const verts = [
      // 前面（斜面）
      -w, 0, L, w, 0, L, w, height, -L, -w, 0, L, w, height, -L, -w, height, -L,
      // 底面
      -w, 0, -L, w, 0, -L, w, 0, L, -w, 0, -L, w, 0, L, -w, 0, L,
      // 背面
      -w, 0, -L, -w, height, -L, w, height, -L, -w, 0, -L, w, height, -L, w, 0, -L,
      // 左右侧面
      -w, 0, -L, -w, 0, L, -w, height, -L, w, 0, -L, w, height, -L, w, 0, L,
      // 顶面（薄）
      -w, height, -L, w, height, -L, w, height, -L + 0.1, -w, height, -L, w, height, -L + 0.1, -w, height, -L + 0.1,
    ];
    const uvs = [];
    for (let i = 0; i < verts.length / 3; i++) uvs.push((verts[i * 3] + w) / width, (verts[i * 3 + 2] + L) / (2 * L));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      color: 0x241a3a, roughness: 0.4, metalness: 0.8,
      emissive: 0x2a1050, emissiveIntensity: 0.6,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 0.22, z);
    mesh.rotation.y = angle;
    mesh.castShadow = this.quality.shadows;
    mesh.receiveShadow = true;
    this.group.add(mesh);

    // 跳台霓虹边（沿斜面）
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0xff2fb3, transparent: true, opacity: 0.9 });
    const edge = new THREE.Mesh(new THREE.BoxGeometry(width, 0.16, 0.16), edgeMat);
    edge.position.set(x, height + 0.05, z);
    edge.rotation.y = angle;
    this.group.add(edge);

    this.ramps.push({
      x, z, angle, width, height, length: L,
      // 局部坐标判定：斜面朝向 +Z（局部）
      cos: Math.cos(angle), sin: Math.sin(angle),
    });
  }

  _buildStreetlights() {
    const poleGeoms = [];
    const headGeoms = [];
    const glowPositions = [];
    const rng = makeRNG(4242);
    const half = B.size / 2;
    const roadCenters = [];
    for (let i = -4; i <= 4; i++) roadCenters.push(i * B.block);

    for (const c of roadCenters) {
      for (let d = -half + 20; d < half - 20; d += 34) {
        for (const side of [-1, 1]) {
          // 沿 Z 路：灯杆在 x = c ± (road/2+2)
          const px = c + side * (B.roadWidth / 2 + 2.2);
          const pz = d + rng.range(-4, 4);
          const pole = new THREE.CylinderGeometry(0.12, 0.18, 7.5, 6);
          pole.translate(px, 3.85, pz);
          poleGeoms.push(pole);
          const arm = new THREE.BoxGeometry(1.8, 0.12, 0.12);
          arm.translate(px - side * 0.9, 7.5, pz);
          poleGeoms.push(arm);
          const head = new THREE.BoxGeometry(1.2, 0.18, 0.5);
          head.translate(px - side * 1.7, 7.4, pz);
          headGeoms.push(head);
          if (glowPositions.length < 420) glowPositions.push({ x: px - side * 1.7, z: pz, c: side > 0 ? 0x5ee7ff : 0xffb36b });
          // 沿 X 路
          const pz2 = c + side * (B.roadWidth / 2 + 2.2);
          const px2 = d + rng.range(-4, 4);
          const pole2 = new THREE.CylinderGeometry(0.12, 0.18, 7.5, 6);
          pole2.translate(px2, 3.85, pz2);
          poleGeoms.push(pole2);
          const arm2 = new THREE.BoxGeometry(0.12, 0.12, 1.8);
          arm2.translate(px2, 7.5, pz2 - side * 0.9);
          poleGeoms.push(arm2);
          const head2 = new THREE.BoxGeometry(0.5, 0.18, 1.2);
          head2.translate(px2, 7.4, pz2 - side * 1.7);
          headGeoms.push(head2);
          if (glowPositions.length < 420) glowPositions.push({ x: px2, z: pz2 - side * 1.7, c: side > 0 ? 0x5ee7ff : 0xffb36b });
        }
      }
    }

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1a1a24, roughness: 0.5, metalness: 0.85 });
    const poles = new THREE.Mesh(this._merge(poleGeoms), poleMat);
    poles.castShadow = this.quality.shadows && this.quality.id === 'high';
    this.group.add(poles);

    const headMat = new THREE.MeshBasicMaterial({ color: 0xcdefff, toneMapped: false });
    this.group.add(new THREE.Mesh(this._merge(headGeoms), headMat));

    // 地面光斑（实例化，加色混合）
    const glowTex = this.textures.getGlowSprite('#ffffff');
    const spots = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
        opacity: 0.5,
      }),
      glowPositions.length
    );
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    const col = new THREE.Color();
    glowPositions.forEach((p, i) => {
      const s = 13;
      m.compose(new THREE.Vector3(p.x, 0.05, p.z), q, new THREE.Vector3(s, s, s));
      spots.setMatrixAt(i, m);
      col.setHex(p.c).multiplyScalar(0.55);
      spots.setColorAt(i, col);
    });
    spots.instanceMatrix.needsUpdate = true;
    if (spots.instanceColor) spots.instanceColor.needsUpdate = true;
    spots.frustumCulled = false;
    this.group.add(spots);

    // 街灯数量受画质影响的真实点光由动态灯池提供，此处不再加真实光源
    this.streetlightCount = glowPositions.length;
  }

  _buildSkyBridges() {
    const step = B.block;
    const rng = makeRNG(777123);
    const geoms = [];
    const neon = [];
    for (let i = 0; i < 16; i++) {
      const useX = rng.chance(0.5);
      const kx = rng.int(-3, 3) * step;
      const kz = rng.int(-3, 3) * step;
      const y = rng.range(24, 46);
      const span = 18;
      if (useX) {
        const g = new THREE.BoxGeometry(span, 2.6, 6);
        g.translate(kx, y, kz + step / 2);
        geoms.push(g);
        const n = new THREE.BoxGeometry(span, 0.18, 0.18);
        n.translate(kx, y - 1.4, kz + step / 2 - 3);
        neon.push(n);
        const n2 = n.clone(); n2.translate(0, 0, 6); neon.push(n2);
      } else {
        const g = new THREE.BoxGeometry(6, 2.6, span);
        g.translate(kx + step / 2, y, kz);
        geoms.push(g);
        const n = new THREE.BoxGeometry(0.18, 0.18, span);
        n.translate(kx + step / 2 - 3, y - 1.4, kz);
        neon.push(n);
        const n2 = n.clone(); n2.translate(6, 0, 0); neon.push(n2);
      }
    }
    if (!geoms.length) return;
    const mat = new THREE.MeshStandardMaterial({ color: 0x2a2436, roughness: 0.45, metalness: 0.8, emissive: 0x110a1e, emissiveIntensity: 0.5 });
    const bridges = new THREE.Mesh(this._merge(geoms), mat);
    bridges.castShadow = this.quality.shadows;
    this.group.add(bridges);
    const neonMat = new THREE.MeshBasicMaterial({ color: 0xff2fb3, transparent: true, opacity: 0.9 });
    this.group.add(new THREE.Mesh(this._merge(neon), neonMat));
  }

  _buildLandmark() {
    // 中央巨塔：城市地标，带巨型环状全息
    const x = 0, z = 0;
    const tower = new THREE.Group();
    const shaftMat = new THREE.MeshStandardMaterial({ color: 0x1a1626, roughness: 0.25, metalness: 0.92, emissive: 0x2a0a44, emissiveIntensity: 0.55 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(9, 14, 190, 8, 1), shaftMat);
    shaft.position.y = 95;
    shaft.castShadow = this.quality.shadows;
    tower.add(shaft);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(11, 30, 8), shaftMat);
    crown.position.y = 205;
    tower.add(crown);
    // 环状霓虹
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x5ee7ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    for (let i = 0; i < 5; i++) {
      const r = 17 - i * 1.4;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.28, 6, 48), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 40 + i * 26;
      tower.add(ring);
    }
    tower.position.set(x, 0.22, z);
    this.group.add(tower);
    this.colliders.push({ x0: x - 12, x1: x + 12, z0: z - 12, z1: z + 12, h: 210 });
    this.landmarks.push({ x, z, type: 'tower', radius: 30 });
    this.tower = tower;

    // 巨塔周围的环形高架：抬高到车无法撞到的位置，做成"天桥"而不是地面障碍。
    // （早期版本放在 y=2.2，玩家会直接穿模进黑环里，视觉上也像一块大黑斑。）
    const rampMat = new THREE.MeshStandardMaterial({
      color: 0x2a2338, roughness: 0.4, metalness: 0.8,
      emissive: 0x1a0a2e, emissiveIntensity: 0.5, transparent: true, opacity: 0.72,
    });
    const bridge = new THREE.Group();
    bridge.position.set(0, 26, 0);
    this.group.add(bridge);
    const road = new THREE.Mesh(new THREE.TorusGeometry(26, 1.9, 8, 64), rampMat);
    road.rotation.x = Math.PI / 2;
    bridge.add(road);
    // 上下两道霓虹描边，强化"高架天桥"的层次
    const edgeTop = new THREE.Mesh(new THREE.TorusGeometry(26, 0.12, 4, 64), ringMat);
    edgeTop.rotation.x = Math.PI / 2;
    edgeTop.position.y = 2.0;
    bridge.add(edgeTop);
    const edgeBot = new THREE.Mesh(new THREE.TorusGeometry(26, 0.1, 4, 64),
      new THREE.MeshBasicMaterial({ color: 0xff2fb3, transparent: true, opacity: 0.75 }));
    edgeBot.rotation.x = Math.PI / 2;
    edgeBot.position.y = -2.0;
    bridge.add(edgeBot);
    this.skyRing = bridge;

    // 悬浮巨型鹈鹕全息（游戏品牌）
    const ad = { title: 'PELICAN', subtitle: 'RIDE THE NIGHT', lines: ['NIGHT CITY', 'EST. 2099'], color: '#a86bff', color2: '#5ee7ff', style: 'pelican' };
    const tex = this.textures.getBillboard(ad);
    const holoMat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const holo = new THREE.Mesh(new THREE.PlaneGeometry(52, 26), holoMat);
    holo.position.set(0, 120, 0);
    this.group.add(holo);
    this.holoBillboard = holo;
    this.holoMat = holoMat;
  }

  _buildBorder() {
    // 世界边界：不可见墙体 + 发光护墙
    const half = B.size / 2;
    const wallMat = new THREE.MeshBasicMaterial({ color: 0x5ee7ff, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false });
    const walls = [];
    const dims = [[half * 2, 30, 1, 0, 15, -half], [half * 2, 30, 1, 0, 15, half], [1, 30, half * 2, -half, 15, 0], [1, 30, half * 2, half, 15, 0]];
    for (const [w, h, d, x, y, z] of dims) {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(x, y, z);
      walls.push(g);
    }
    this.group.add(new THREE.Mesh(this._merge(walls), wallMat));
    this.bounds = half - 8;
  }

  // ---------------------------------------------------------------- 空间索引与查询
  _buildGridIndex() {
    const cell = 60;
    this.gridCell = cell;
    this.grid.clear();
    this.colliders.forEach((c, idx) => {
      const i0 = Math.floor(c.x0 / cell), i1 = Math.floor(c.x1 / cell);
      const j0 = Math.floor(c.z0 / cell), j1 = Math.floor(c.z1 / cell);
      for (let i = i0; i <= i1; i++) {
        for (let j = j0; j <= j1; j++) {
          const key = i + ',' + j;
          if (!this.grid.has(key)) this.grid.set(key, []);
          this.grid.get(key).push(idx);
        }
      }
    });
  }

  collidersNear(x, z, radius = 12) {
    const cell = this.gridCell;
    const out = [];
    const seen = new Set();
    const i0 = Math.floor((x - radius) / cell), i1 = Math.floor((x + radius) / cell);
    const j0 = Math.floor((z - radius) / cell), j1 = Math.floor((z + radius) / cell);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const arr = this.grid.get(i + ',' + j);
        if (!arr) continue;
        for (const idx of arr) {
          if (seen.has(idx)) continue;
          seen.add(idx);
          out.push(this.colliders[idx]);
        }
      }
    }
    return out;
  }

  // 把圆形碰撞体从建筑中推出，返回是否发生碰撞
  resolveCollision(pos, radius) {
    let hit = false;
    const list = this.collidersNear(pos.x, pos.z, radius + 4);
    for (const c of list) {
      const cx = clamp(pos.x, c.x0, c.x1);
      const cz = clamp(pos.z, c.z0, c.z1);
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < radius * radius) {
        const d = Math.sqrt(d2) || 0.0001;
        if (d2 > 0.000001) {
          const push = (radius - d) / d;
          pos.x += dx * push;
          pos.z += dz * push;
        } else {
          // 圆心在盒内：沿最近边推出
          const dl = pos.x - c.x0, dr = c.x1 - pos.x, dn = pos.z - c.z0, df = c.z1 - pos.z;
          const m = Math.min(dl, dr, dn, df);
          if (m === dl) pos.x = c.x0 - radius;
          else if (m === dr) pos.x = c.x1 + radius;
          else if (m === dn) pos.z = c.z0 - radius;
          else pos.z = c.z1 + radius;
        }
        hit = true;
      }
    }
    // 世界边界
    const b = this.bounds;
    if (pos.x < -b) { pos.x = -b; hit = true; }
    if (pos.x > b) { pos.x = b; hit = true; }
    if (pos.z < -b) { pos.z = -b; hit = true; }
    if (pos.z > b) { pos.z = b; hit = true; }
    return hit;
  }

  isOnRoad(x, z) {
    const m = ((x % B.block) + B.block) % B.block;
    const n = ((z % B.block) + B.block) % B.block;
    return m < B.roadWidth / 2 || m > B.block - B.roadWidth / 2 || n < B.roadWidth / 2 || n > B.block - B.roadWidth / 2;
  }

  isOnSidewalk(x, z) {
    if (this.isOnRoad(x, z)) return false;
    return this._sidewalkRects && this._sidewalkRects.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
  }

  // 随机道路点（用于车辆、任务生成）
  randomRoadPoint(rng = Math.random) {
    const useX = rng() < 0.5;
    const line = (Math.floor(rng() * 9) - 4) * B.block;
    const along = (rng() - 0.5) * B.size * 0.9;
    if (useX) {
      return { x: line + (rng() < 0.5 ? -3.2 : 3.2), z: along, dir: rng() < 0.5 ? 0 : Math.PI };
    }
    return { x: along, z: line + (rng() < 0.5 ? -3.2 : 3.2), dir: rng() < 0.5 ? Math.PI / 2 : -Math.PI / 2 };
  }

  // 跳到最近的道路中心，用于任务点
  snapToRoad(x, z) {
    const modX = ((x % B.block) + B.block) % B.block;
    const modZ = ((z % B.block) + B.block) % B.block;
    const distX = Math.min(modX, B.block - modX);
    const distZ = Math.min(modZ, B.block - modZ);
    if (distX < distZ) {
      const line = Math.round(x / B.block) * B.block;
      return { x: line, z, axis: 'z' };
    }
    const line = Math.round(z / B.block) * B.block;
    return { x, z: line, axis: 'x' };
  }

  // 检查点是否在斜坡上，返回高度（用于跳跃）
  rampHeightAt(x, z) {
    for (const r of this.ramps) {
      const dx = x - r.x;
      const dz = z - r.z;
      const lx = dx * r.cos - dz * r.sin;
      const lz = dx * r.sin + dz * r.cos;
      if (Math.abs(lx) <= r.width / 2 && Math.abs(lz) <= r.length) {
        const t = (r.length - lz) / (2 * r.length);
        return r.height * clamp(t, 0, 1);
      }
    }
    return 0;
  }

  // ---------------------------------------------------------------- 每帧更新
  update(dt, elapsed, playerPos) {
    this.clock = elapsed;
    // 霓虹招牌闪烁
    for (const s of this.signs) {
      const t = elapsed * s.speed + s.phase;
      let v = s.base * (0.82 + 0.18 * Math.sin(t * 3.1) * Math.sin(t * 1.7));
      if (s.flicker) {
        const f = Math.sin(t * 23.0) * Math.sin(t * 11.0);
        if (f > 0.82) v *= 0.45;
      }
      s.mat.opacity = v;
    }
    // 全息广告故障抖动
    for (const b of this.billboards) {
      const t = elapsed * 0.8 + b.phase;
      let op = b.base * (0.86 + 0.1 * Math.sin(t * 2.0));
      if (Math.sin(t * 7.3) > 0.96) op *= 0.35;
      b.mat.opacity = op;
      b.mesh.position.x += Math.sin(t * 30) * 0.012;
    }
    // 全息雕塑旋转
    for (const h of this.holoObjects) {
      h.t += dt;
      h.mesh.rotation.y += h.spin * dt;
      h.mesh.rotation.x += h.spin * 0.4 * dt;
      h.mesh.position.y = h.baseY + Math.sin(h.t * h.bob) * 1.6;
    }
    // 巨塔全息
    if (this.holoBillboard) {
      this.holoMat.opacity = 0.42 + 0.16 * Math.sin(elapsed * 1.5) + (Math.sin(elapsed * 17) > 0.93 ? -0.3 : 0);
      this.holoBillboard.rotation.y = Math.sin(elapsed * 0.18) * 0.5 + Math.PI * 0.12;
    }
    // 航空灯闪烁
    if (this.beaconMat) {
      const on = (Math.sin(elapsed * 2.4) > 0.2);
      this.beaconMat.color.setHex(on ? 0xff2f4a : 0x33070f);
    }
    // 动态点光：跟随玩家附近最近的几个招牌颜色
    if (playerPos && this.dynLights) {
      const list = this.signs;
      if (list.length) {
        const step = Math.max(1, Math.floor(list.length / this.dynLights.length));
        for (let i = 0; i < this.dynLights.length; i++) {
          const s = list[(i * step + Math.floor(elapsed * 0.05)) % list.length];
          const pos = s.mesh.position;
          const d = Math.hypot(pos.x - playerPos.x, pos.z - playerPos.z);
          const l = this.dynLights[i];
          if (d < 80) {
            l.visible = true;
            l.position.set(pos.x, Math.min(pos.y, 22), pos.z);
            l.color.copy(s.mat.color);
            l.intensity = 5.5 * (1 - d / 80);
          } else {
            l.visible = false;
          }
        }
      }
    }
  }
}
