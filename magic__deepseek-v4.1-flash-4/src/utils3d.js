import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

/** 创建一个单位圆柱网格（高度 1、半径 1），通过 setSegment 摆放成任意线段 */
export function makeSegmentCylinder(radius, material, radialSegments = 10) {
  const geo = new THREE.CylinderGeometry(1, 1, 1, radialSegments, 1);
  const mesh = new THREE.Mesh(geo, material);
  mesh.userData.radius = radius;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** 将单位圆柱摆放到 a → b 之间 */
export function setSegment(mesh, a, b) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  if (len < 1e-6) return;
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, dir.divideScalar(len));
  const r = mesh.userData.radius;
  mesh.scale.set(r, len, r);
}

/** 固定线段圆柱（一次创建） */
export function segmentBetween(a, b, radius, material, radialSegments = 10) {
  const mesh = makeSegmentCylinder(radius, material, radialSegments);
  setSegment(mesh, a, b);
  return mesh;
}

/** 沿 Catmull-Rom 曲线生成圆管 */
export function curveTube(points, radius, material, tubularSegments = 32, radialSegments = 10, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points, closed, 'catmullrom', 0.5);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, closed);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** 扁平化的椭球（羽毛、叶片等常用） */
export function ellipsoid(rx, ry, rz, material, widthSegments = 20, heightSegments = 14) {
  const geo = new THREE.SphereGeometry(1, widthSegments, heightSegments);
  geo.scale(rx, ry, rz);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** 标准 PBR 材质快捷方式 */
export function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.62,
    metalness: 0.02,
    ...opts,
  });
}

/** 两骨骼 IK：返回膝盖位置，弯曲方向由 bendHint 控制 */
export function solveTwoBoneIK(hip, foot, upperLen, lowerLen, bendHint) {
  const dir = new THREE.Vector3().subVectors(foot, hip);
  const rawDist = dir.length();
  const maxReach = upperLen + lowerLen - 0.002;
  const minReach = Math.abs(upperLen - lowerLen) + 0.002;
  const dist = THREE.MathUtils.clamp(rawDist, minReach, maxReach);
  const u = dir.clone().normalize();
  const a = (upperLen * upperLen - lowerLen * lowerLen + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, upperLen * upperLen - a * a));
  const bend = bendHint.clone();
  bend.addScaledVector(u, -bend.dot(u));
  if (bend.lengthSq() < 1e-6) bend.set(1, 0, 0);
  bend.normalize();
  return hip.clone().addScaledVector(u, a).addScaledVector(bend, h);
}

/** 让一段网格由 a 指向 b（用于可变长度的腿与手臂） */
export function aimSegment(mesh, a, b, radius) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  if (len < 1e-6) return;
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
  mesh.scale.set(radius, len, radius);
}
