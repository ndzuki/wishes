import * as THREE from 'three';

export const TAU = Math.PI * 2;

export function vec(x, y, z = 0) {
  return new THREE.Vector3(x, y, z);
}

export function createCurve(points, closed = false, tension = 0.5) {
  const pts = points.map((p) => (p.isVector3 ? p : new THREE.Vector3(p[0], p[1], p[2] ?? 0)));
  return new THREE.CatmullRomCurve3(pts, closed, 'catmullrom', tension);
}

export function mesh(geometry, material, { cast = true, receive = true } = {}) {
  const item = new THREE.Mesh(geometry, material);
  item.castShadow = cast;
  item.receiveShadow = receive;
  return item;
}

export function tubeMesh(points, radius, material, {
  closed = false,
  tubularSegments = 72,
  radialSegments = 8,
  tension = 0.5,
  cast = true,
} = {}) {
  const curve = createCurve(points, closed, tension);
  const geometry = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, closed);
  return mesh(geometry, material, { cast });
}

export function straightTube(a, b, radius, material, radialSegments = 12) {
  const start = a.isVector3 ? a : new THREE.Vector3(...a);
  const end = b.isVector3 ? b : new THREE.Vector3(...b);
  const dir = end.clone().sub(start);
  const length = dir.length();
  const geometry = new THREE.CylinderGeometry(radius, radius, length, radialSegments, 1, false);
  const item = mesh(geometry, material);
  item.position.copy(start).addScaledVector(dir, 0.5);
  item.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return item;
}

/**
 * 可变截面的管状几何：截面主轴沿法线 N（rN），副轴沿副法线 B（rB）。
 * 用于制作长颈、鸟喙与羽翼手臂，避免普通 TubeGeometry 只能等粗的问题。
 */
export function taperedTubeGeometry(curve, radiusN, radiusB, tubularSegments = 64, radialSegments = 16) {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i += 1) {
    const t = i / tubularSegments;
    curve.getPointAt(t, P);
    N.copy(frames.normals[i]);
    B.copy(frames.binormals[i]);
    const nRad = typeof radiusN === 'function' ? radiusN(t) : radiusN;
    const bRad = typeof radiusB === 'function' ? radiusB(t) : radiusB;

    for (let j = 0; j <= radialSegments; j += 1) {
      const v = (j / radialSegments) * TAU;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);
      // 椭圆截面的法线方向。
      let nn = cos / Math.max(nRad, 1e-5);
      let nb = sin / Math.max(bRad, 1e-5);
      const len = Math.hypot(nn, nb) || 1;
      nn /= len;
      nb /= len;

      const nx = N.x * nn + B.x * nb;
      const ny = N.y * nn + B.y * nb;
      const nz = N.z * nn + B.z * nb;
      normals.push(nx, ny, nz);
      positions.push(
        P.x + N.x * cos * nRad + B.x * sin * bRad,
        P.y + N.y * cos * nRad + B.y * sin * bRad,
        P.z + N.z * cos * nRad + B.z * sin * bRad,
      );
      uvs.push(i / tubularSegments, j / radialSegments);
    }
  }

  for (let i = 0; i < tubularSegments; i += 1) {
    for (let j = 0; j < radialSegments; j += 1) {
      const a = (radialSegments + 1) * i + j;
      const b = (radialSegments + 1) * (i + 1) + j;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

export function taperedTube(points, radiusN, radiusB, material, options = {}) {
  const curve = createCurve(points, options.closed ?? false, options.tension ?? 0.5);
  const geometry = taperedTubeGeometry(
    curve,
    radiusN,
    radiusB,
    options.tubularSegments ?? 64,
    options.radialSegments ?? 16,
  );
  return mesh(geometry, material, { cast: options.cast ?? true });
}

/** 平面螺线，返回一组 [x, y] 点，可映射到车架、月轮或鹈鹕身体表面。 */
export function spiralPoints({
  cx = 0,
  cy = 0,
  rStart = 0.04,
  rEnd = 0.3,
  turns = 1.6,
  phase = 0,
  direction = 1,
  segments = 56,
} = {}) {
  const pts = [];
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const angle = phase + direction * t * turns * TAU;
    const r = rStart + (rEnd - rStart) * Math.pow(t, 0.82);
    pts.push([cx + Math.cos(angle) * r, cy + Math.sin(angle) * r]);
  }
  return pts;
}

/** 单个花瓣/卷叶的闭合轮廓，根部收束、顶端圆润。 */
export function petalPoints({
  cx = 0,
  cy = 0,
  angle = 0,
  radius = 0.2,
  width = 0.45,
  segments = 28,
} = {}) {
  const pts = [];
  for (let i = 0; i < segments; i += 1) {
    const t = i / (segments - 1);
    const r = radius * Math.sin(Math.PI * t);
    const a = angle + width * Math.sin(TAU * t) * 0.5;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

/** 沿折线生成环形珠饰或铆钉的摆放数据。 */
export function scatterAlong(points, count) {
  const curve = createCurve(points);
  return Array.from({ length: count }, (_, i) => curve.getPointAt(i / count));
}

// ---------- 羽毛 ----------

const featherGeometryCache = new Map();

function featherOutline(halfWidth, length) {
  const w = halfWidth;
  const s = new THREE.Shape();
  s.moveTo(0.015, 0);
  s.bezierCurveTo(0.02, w * 0.55, 0.14, w * 0.94, 0.37, w * 0.86);
  s.bezierCurveTo(0.6, w * 0.79, 0.84, w * 0.5, length, w * 0.06);
  s.bezierCurveTo(0.86, -w * 0.16, 0.68, -w * 0.55, 0.42, -w * 0.78);
  s.bezierCurveTo(0.26, -w * 0.9, 0.1, -w * 0.82, 0.015, -w * 0.34);
  s.lineTo(0.015, 0);
  return s;
}

function featherGeometries() {
  if (featherGeometryCache.size) return featherGeometryCache;
  const outer = new THREE.ExtrudeGeometry(featherOutline(0.57, 1.035), {
    depth: 0.008,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.007,
    bevelSegments: 2,
    curveSegments: 14,
  });
  const inner = new THREE.ExtrudeGeometry(featherOutline(0.5, 0.995), {
    depth: 0.014,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 14,
  });
  featherGeometryCache.set('outer', outer);
  featherGeometryCache.set('inner', inner);
  return featherGeometryCache;
}

/**
 * 象牙白羽片 + 略大一圈的金属金边 + 中央金色羽轴。
 * 返回 Group，羽毛根部位于原点，沿 +X 方向伸展，便于直接旋转排布。
 */
export function createFeather({ length = 0.6, width = 0.16, materials, ridge = true, cast = true } = {}) {
  const group = new THREE.Group();
  const geos = featherGeometries();

  const border = mesh(geos.get('outer'), materials.gold, { cast });
  border.scale.set(length, width, 1);
  border.position.z = -0.012;
  group.add(border);

  const plume = mesh(geos.get('inner'), materials.feather, { cast });
  plume.scale.set(length, width, 1);
  plume.position.z = 0.002;
  group.add(plume);

  if (ridge) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(length * 0.09, 0, 0.03),
      new THREE.Vector3(length * 0.38, 0.004, 0.032),
      new THREE.Vector3(length * 0.7, 0.004, 0.03),
      new THREE.Vector3(length * 0.9, 0, 0.024),
    ]);
    const shaft = mesh(
      new THREE.TubeGeometry(curve, 18, Math.max(0.0038, width * 0.028), 5, false),
      materials.goldBright,
      { cast: false },
    );
    group.add(shaft);
  }
  return group;
}

/** 重新计算每帧变化的带子几何时使用；避免依赖 UV 展开。 */
export function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function clamp01(v) {
  return Math.min(1, Math.max(0, v));
}

export function smoothstep(edge0, edge1, x) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
