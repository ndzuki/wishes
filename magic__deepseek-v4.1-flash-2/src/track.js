// 赛道：一条闭合的海岸公路。
// 内部以「等弧长采样」形式保存中心线，向上提供位置/切线/右向量，
// 向下提供把任意世界坐标投影成 (里程 s, 横向偏移 lateral) 的能力。
import * as THREE from 'three';
import { clamp, mulberry32, TAU } from './util.js';

const SAMPLE_STEP = 1.6; // 期望采样间距（米）

export class Track {
  constructor() {
    this.samples = [];
    this.totalLength = 0;
    this.laps = 3;
    this._buildCenterline();
  }

  _buildCenterline() {
    // 用控制点画出大致轮廓：一圈不规则的海岸线，带缓坡。
    // 控制点手写，保证左右弯道交替、有两处长直道可以掰头。
    const control = [
      [0, 0, 330],
      [180, 1, 300],
      [300, 3, 190],
      [330, 5, 30],
      [268, 7, -140],
      [120, 8, -270],
      [-60, 7, -320],
      [-220, 5, -240],
      [-330, 3, -110],
      [-352, 1, 60],
      [-280, -1, 210],
      [-150, 0, 300],
    ];
    const pts = control.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);

    // 先粗采样拿到总长，再按目标间距重采样
    const rough = curve.getSpacedPoints(2000);
    let roughLen = 0;
    for (let i = 1; i < rough.length; i++) roughLen += rough[i].distanceTo(rough[i - 1]);
    const count = Math.max(200, Math.round(roughLen / SAMPLE_STEP));
    const spaced = curve.getSpacedPoints(count);

    // getSpacedPoints 对闭合曲线会重复首点，去掉最后一个
    const points = spaced.slice(0, count);

    const samples = [];
    let acc = 0;
    for (let i = 0; i < points.length; i++) {
      const pos = points[i].clone();
      const next = points[(i + 1) % points.length];
      const prev = points[(i - 1 + points.length) % points.length];
      const tangent = new THREE.Vector3().subVectors(next, prev).normalize();
      const right = new THREE.Vector3(tangent.z, 0, -tangent.x).normalize();
      const segLen = i === 0 ? pos.distanceTo(prev) : pos.distanceTo(points[i - 1]);
      acc += segLen;
      samples.push({
        pos,
        tangent,
        right,
        s: acc,
        // 宽度做轻微起伏，冲刺段更宽
        halfWidth: 8.2 + Math.sin(i * 0.021) * 1.2 + Math.cos(i * 0.0075) * 0.9,
      });
    }

    // 归一化：首点里程为 0
    const total = acc;
    for (const sm of samples) sm.s = (sm.s - samples[0].s + total) % total;
    samples.sort((a, b) => a.s - b.s);

    // 曲率：用切线转角 / 弧长，用于倾斜路面和 AI 减速
    for (let i = 0; i < samples.length; i++) {
      const a = samples[(i - 2 + samples.length) % samples.length].tangent;
      const b = samples[(i + 2) % samples.length].tangent;
      const cross = a.x * b.z - a.z * b.x;
      const dot = a.x * b.x + a.z * b.z;
      const angle = Math.atan2(cross, dot);
      samples[i].curvature = clamp(angle / (SAMPLE_STEP * 4), -0.05, 0.05);
    }
    // 曲率在相邻样本上做平滑，避免路面抖动
    for (let pass = 0; pass < 3; pass++) {
      const copy = samples.map((s) => s.curvature);
      for (let i = 0; i < samples.length; i++) {
        const l = (i - 1 + samples.length) % samples.length;
        const r = (i + 1) % samples.length;
        samples[i].curvature = (copy[l] + copy[i] * 2 + copy[r]) / 4;
      }
    }

    this.samples = samples;
    this.totalLength = total;
    this.sampleStep = total / samples.length;
    this._tmp = new THREE.Vector3();
  }

  get length() {
    return this.totalLength;
  }

  sampleAt(index) {
    return this.samples[((index % this.samples.length) + this.samples.length) % this.samples.length];
  }

  /** 按里程取插值后的位置与朝向 */
  frameAt(s, out = {}) {
    const L = this.totalLength;
    s = ((s % L) + L) % L;
    const fi = s / this.sampleStep;
    const i0 = Math.floor(fi) % this.samples.length;
    const i1 = (i0 + 1) % this.samples.length;
    const t = fi - Math.floor(fi);
    const a = this.samples[i0];
    const b = this.samples[i1];

    out.pos = out.pos || new THREE.Vector3();
    out.tangent = out.tangent || new THREE.Vector3();
    out.right = out.right || new THREE.Vector3();
    out.pos.copy(a.pos).lerp(b.pos, t);
    out.tangent.copy(a.tangent).lerp(b.tangent, t).normalize();
    out.right.copy(a.right).lerp(b.right, t).normalize();
    out.halfWidth = a.halfWidth + (b.halfWidth - a.halfWidth) * t;
    out.curvature = a.curvature + (b.curvature - a.curvature) * t;
    out.index = i0;
    return out;
  }

  /**
   * 世界坐标 → 最近中心线样本。
   * hintIndex 是上一帧的样本序号，只在附近窗口搜索，保证每帧 O(1)。
   */
  project(worldPos, hintIndex = -1) {
    const n = this.samples.length;
    let bestI = 0;
    let bestD = Infinity;
    if (hintIndex >= 0) {
      const win = Math.max(12, Math.round(30 / this.sampleStep));
      for (let k = -win; k <= win; k++) {
        const i = (hintIndex + k + n) % n;
        const p = this.samples[i].pos;
        const dx = worldPos.x - p.x;
        const dz = worldPos.z - p.z;
        const d = dx * dx + dz * dz;
        if (d < bestD) {
          bestD = d;
          bestI = i;
        }
      }
      // 窗口搜索失败（被撞飞/瞬移）时退化为全量搜索
      if (bestD > 60 * 60) {
        bestD = Infinity;
        for (let i = 0; i < n; i += 2) {
          const p = this.samples[i].pos;
          const dx = worldPos.x - p.x;
          const dz = worldPos.z - p.z;
          const d = dx * dx + dz * dz;
          if (d < bestD) {
            bestD = d;
            bestI = i;
          }
        }
      }
    } else {
      for (let i = 0; i < n; i += 2) {
        const p = this.samples[i].pos;
        const dx = worldPos.x - p.x;
        const dz = worldPos.z - p.z;
        const d = dx * dx + dz * dz;
        if (d < bestD) {
          bestD = d;
          bestI = i;
        }
      }
    }

    // 用前后两段线段做精确投影，得到连续的 s 与横向偏移
    const sm = this.samples[bestI];
    const prev = this.samples[(bestI - 1 + n) % n];
    const next = this.samples[(bestI + 1) % n];
    let best = { s: sm.s, lateral: 0, index: bestI };
    let bestDist = Infinity;
    for (const [a, b] of [
      [prev, sm],
      [sm, next],
    ]) {
      const ax = a.pos.x;
      const az = a.pos.z;
      const bx = b.pos.x;
      const bz = b.pos.z;
      const abx = bx - ax;
      const abz = bz - az;
      const len2 = abx * abx + abz * abz || 1e-6;
      let t = ((worldPos.x - ax) * abx + (worldPos.z - az) * abz) / len2;
      t = clamp(t, 0, 1);
      const px = ax + abx * t;
      const pz = az + abz * t;
      const dx = worldPos.x - px;
      const dz = worldPos.z - pz;
      const d = dx * dx + dz * dz;
      if (d < bestDist) {
        bestDist = d;
        // 里程做环形插值
        let sa = a.s;
        let sb = b.s;
        let delta = sb - sa;
        if (delta > this.totalLength / 2) delta -= this.totalLength;
        if (delta < -this.totalLength / 2) delta += this.totalLength;
        const s = sa + delta * t;
        const right = new THREE.Vector3().copy(a.right).lerp(b.right, t).normalize();
        const lateral = dx * right.x + dz * right.z;
        best = {
          s: ((s % this.totalLength) + this.totalLength) % this.totalLength,
          lateral,
          index: bestI,
          halfWidth: a.halfWidth + (b.halfWidth - a.halfWidth) * t,
          pos: new THREE.Vector3(px, 0, pz),
        };
      }
    }
    return best;
  }
}

/** 路面/路肩/护墙的几何构建：把采样点拼成带状三角面 */
export function buildRoadMesh(track, asphaltTexture) {
  const samples = track.samples;
  const n = samples.length;
  const groups = {
    asphalt: { pos: [], uv: [], index: [], color: [] },
    shoulder: { pos: [], uv: [], index: [], color: [] },
  };

  const halfW = (sm) => sm.halfWidth;
  const shoulderW = 3.4;

  const pushStrip = (g, leftFn, rightFn, matL, matR, vScale) => {
    const base = g.pos.length / 3;
    for (let i = 0; i < n; i++) {
      const sm = samples[i];
      const L = leftFn(sm);
      const R = rightFn(sm);
      g.pos.push(L.x, L.y + 0.02, L.z, R.x, R.y - 0.06, R.z);
      const v = (i / n) * vScale;
      g.uv.push(0, v, 1, v);
    }
    for (let i = 0; i < n; i++) {
      const a = base + i * 2;
      const b = base + ((i + 1) % n) * 2;
      const c = b + 1;
      const d = a + 1;
      g.index.push(a, b, d, b, c, d);
    }
  };

  const roadVec = new THREE.Vector3();
  // 主路面
  pushStrip(
    groups.asphalt,
    (sm) => new THREE.Vector3().copy(sm.pos).addScaledVector(sm.right, -halfW(sm)),
    (sm) => new THREE.Vector3().copy(sm.pos).addScaledVector(sm.right, halfW(sm)),
    0,
    0,
    Math.round(track.totalLength / 14),
  );
  // 两侧路肩（向下的斜坡）
  for (const dir of [-1, 1]) {
    pushStrip(
      groups.shoulder,
      (sm) =>
        new THREE.Vector3().copy(sm.pos).addScaledVector(sm.right, dir * halfW(sm)),
      (sm) =>
        new THREE.Vector3()
          .copy(sm.pos)
          .addScaledVector(sm.right, dir * (halfW(sm) + shoulderW))
          .add(new THREE.Vector3(0, -0.55, 0)),
      0,
      0,
      Math.round(track.totalLength / 20),
    );
  }
  roadVec.set(0, 0, 0);

  const make = (data, material) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(data.pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2));
    geo.setIndex(data.index);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return new THREE.Mesh(geo, material);
  };

  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltTexture,
    color: 0x8e8b86,
    roughness: 0.94,
    metalness: 0.03,
    side: THREE.DoubleSide,
  });
  const shoulderMat = new THREE.MeshStandardMaterial({
    color: 0x6b5a44,
    roughness: 1,
    side: THREE.DoubleSide,
    flatShading: true,
  });

  const road = make(groups.asphalt, asphaltMat);
  road.receiveShadow = true;
  road.name = 'road';
  const shoulder = make(groups.shoulder, shoulderMat);
  shoulder.receiveShadow = true;
  shoulder.name = 'shoulder';
  return { road, shoulder, asphaltMat };
}

/** 程序化沥青贴图：噪声底 + 中央虚线 + 两侧实线 */
export function makeAsphaltTexture() {
  const W = 256;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#585552';
  ctx.fillRect(0, 0, W, H);

  const rnd = mulberry32(20261222);
  // 骨料噪声
  for (let i = 0; i < 14000; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const g = 60 + Math.floor(rnd() * 70);
    ctx.fillStyle = `rgba(${g},${g - 2},${g - 5},${0.25 + rnd() * 0.5})`;
    const r = 0.6 + rnd() * 1.8;
    ctx.fillRect(x, y, r, r);
  }
  // 补丁与裂纹
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = `rgba(30,28,27,${0.08 + rnd() * 0.12})`;
    const w = 20 + rnd() * 60;
    const h = 12 + rnd() * 40;
    ctx.beginPath();
    ctx.ellipse(rnd() * W, rnd() * H, w, h, rnd() * Math.PI, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 10; i++) {
    ctx.strokeStyle = `rgba(26,24,23,${0.35 + rnd() * 0.3})`;
    ctx.lineWidth = 0.8 + rnd() * 1.2;
    ctx.beginPath();
    let x = rnd() * W;
    let y = rnd() * H;
    ctx.moveTo(x, y);
    for (let k = 0; k < 5; k++) {
      x += (rnd() - 0.5) * 34;
      y += rnd() * 40;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // 中央双黄虚线
  ctx.fillStyle = 'rgba(214,176,60,0.92)';
  const dashH = 54;
  const gap = 44;
  for (let y = 0; y < H; y += dashH + gap) {
    ctx.fillRect(W / 2 - 5, y, 4, dashH);
    ctx.fillRect(W / 2 + 1, y, 4, dashH);
  }
  // 两侧白色实线（边缘磨损）
  ctx.fillStyle = 'rgba(226,224,214,0.85)';
  ctx.fillRect(10, 0, 4, H);
  ctx.fillRect(W - 14, 0, 4, H);
  ctx.fillStyle = 'rgba(88,85,82,0.35)';
  for (let i = 0; i < 90; i++) {
    ctx.fillRect(9 + rnd() * 7, rnd() * H, 2 + rnd() * 4, 2 + rnd() * 8);
    ctx.fillRect(W - 15 + rnd() * 7, rnd() * H, 2 + rnd() * 4, 2 + rnd() * 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
