import * as THREE from "three";

const UP = new THREE.Vector3(0, 1, 0);

export function material(color, options = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.78,
    metalness: 0.02,
    ...options,
  });
}

export function put(parent, geometry, surface, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, surface);
  object.position.set(x, y, z);
  object.castShadow = true;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}

export function ball(parent, surface, x, y, z, sx, sy, sz, segments = 20) {
  const object = put(
    parent,
    new THREE.SphereGeometry(1, segments, Math.max(8, Math.round(segments * 0.65))),
    surface,
    x,
    y,
    z,
  );
  object.scale.set(sx, sy, sz);
  return object;
}

export function box(parent, surface, x, y, z, sx, sy, sz) {
  const object = put(parent, new THREE.BoxGeometry(sx, sy, sz), surface, x, y, z);
  return object;
}

export function rod(parent, surface, radius = 0.03, sides = 10) {
  return put(
    parent,
    new THREE.CylinderGeometry(radius * 0.9, radius, 1, sides),
    surface,
  );
}

const direction = new THREE.Vector3();
const midpoint = new THREE.Vector3();

export function stretch(object, start, end) {
  direction.subVectors(end, start);
  const length = Math.max(0.0001, direction.length());
  midpoint.addVectors(start, end).multiplyScalar(0.5);
  object.position.copy(midpoint);
  object.quaternion.setFromUnitVectors(UP, direction.multiplyScalar(1 / length));
  object.scale.set(1, length, 1);
  return object;
}

export function link(parent, object, start, end) {
  parent.add(object);
  stretch(object, start, end);
  return object;
}

export function curveTube(parent, surface, points, radius = 0.03, segments = 20) {
  const curve = new THREE.CatmullRomCurve3(points);
  return put(parent, new THREE.TubeGeometry(curve, segments, radius, 8, false), surface);
}

export function canvasTex(size, painter) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  painter(context, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function blobTexture() {
  return canvasTex(128, (context, size) => {
    const gradient = context.createRadialGradient(
      size / 2,
      size / 2,
      2,
      size / 2,
      size / 2,
      size / 2,
    );
    gradient.addColorStop(0, "rgba(23, 45, 43, 0.48)");
    gradient.addColorStop(0.45, "rgba(23, 45, 43, 0.22)");
    gradient.addColorStop(1, "rgba(23, 45, 43, 0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
  });
}

export function glowTexture() {
  return canvasTex(128, (context, size) => {
    const gradient = context.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    gradient.addColorStop(0, "rgba(255, 244, 202, 0.95)");
    gradient.addColorStop(0.22, "rgba(255, 214, 143, 0.48)");
    gradient.addColorStop(1, "rgba(255, 190, 116, 0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
  });
}

export function damp(current, target, lambda, dt) {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}

export function between(min, max) {
  return min + Math.random() * (max - min);
}

export function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

export { THREE };
