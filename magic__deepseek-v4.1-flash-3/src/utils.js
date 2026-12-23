import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const UP = new THREE.Vector3(0, 1, 0);

/** 固定种子的随机数生成器，让花草与岩石的布局每次一致。 */
export function createRng(seed = 1) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const damp = (current, target, lambda, dt) =>
  current + (target - current) * (1 - Math.exp(-lambda * dt));

export function createCanvasTexture(width, height, draw, options = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = options.colorSpace ?? THREE.SRGBColorSpace;
  texture.wrapS = options.wrapS ?? THREE.RepeatWrapping;
  texture.wrapT = options.wrapT ?? THREE.RepeatWrapping;
  texture.anisotropy = options.anisotropy ?? 4;
  if (options.repeat) texture.repeat.set(options.repeat[0], options.repeat[1]);
  texture.needsUpdate = true;
  return texture;
}

/** 将一根单位圆柱摆放到 a、b 两点之间。 */
export function placeCylinder(mesh, a, b, radius = 1) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const length = dir.length();
  if (length < 1e-6) return;
  mesh.position.addVectors(a, b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
  mesh.scale.set(radius, length, radius);
}

export function cylinderBetween(a, b, radius, material, radialSegments = 10) {
  const geometry = new THREE.CylinderGeometry(1, 1, 1, radialSegments, 1);
  const mesh = new THREE.Mesh(geometry, material);
  placeCylinder(mesh, a, b, radius);
  return mesh;
}

export function ellipsoid(rx, ry, rz, material, widthSegments = 28, heightSegments = 20) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(1, widthSegments, heightSegments),
    material,
  );
  mesh.scale.set(rx, ry, rz);
  return mesh;
}

export function tubeFromPoints(points, radius, material, tubularSegments = 32, radialSegments = 8, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points, closed, 'catmullrom', 0.5);
  const geometry = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, closed);
  return new THREE.Mesh(geometry, material);
}

export function markShadows(object, { cast = true, receive = true } = {}) {
  object.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = cast;
    child.receiveShadow = receive;
  });
  return object;
}

/** 柔和的径向光晕贴图，用于太阳、灯泡与灯塔。 */
export function createGlowTexture() {
  return createCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      const gradient = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gradient.addColorStop(0, 'rgba(255,255,255,1)');
      gradient.addColorStop(0.18, 'rgba(255,255,255,0.92)');
      gradient.addColorStop(0.42, 'rgba(255,255,255,0.36)');
      gradient.addColorStop(0.72, 'rgba(255,255,255,0.08)');
      gradient.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);
    },
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping },
  );
}

export function createRoadTexture(anisotropy = 4) {
  return createCanvasTexture(
    1024,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#3d444d';
      ctx.fillRect(0, 0, w, h);

      // 细碎的沥青颗粒
      const rng = createRng(17);
      for (let i = 0; i < 9000; i += 1) {
        const x = rng() * w;
        const y = rng() * h;
        const shade = 45 + Math.floor(rng() * 65);
        ctx.fillStyle = `rgba(${shade},${shade + 4},${shade + 8},${0.12 + rng() * 0.2})`;
        ctx.fillRect(x, y, 1 + rng() * 2.2, 1 + rng() * 1.6);
      }

      // 两条淡色车辙
      const track = ctx.createLinearGradient(0, 0, 0, h);
      track.addColorStop(0, 'rgba(18,22,26,0)');
      track.addColorStop(0.28, 'rgba(18,22,26,0.2)');
      track.addColorStop(0.5, 'rgba(18,22,26,0)');
      track.addColorStop(0.72, 'rgba(18,22,26,0.2)');
      track.addColorStop(1, 'rgba(18,22,26,0)');
      ctx.fillStyle = track;
      ctx.fillRect(0, 0, w, h);

      // 路缘线
      ctx.fillStyle = '#f1e2c0';
      ctx.globalAlpha = 0.85;
      ctx.fillRect(0, 13, w, 7);
      ctx.fillRect(0, h - 20, w, 7);
      ctx.globalAlpha = 1;

      // 道路中线的虚线标记
      ctx.fillStyle = '#f6dfa4';
      ctx.fillRect(150, h / 2 - 6, 640, 12);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(150, h / 2 - 6, 640, 3);

      // 轻微的边缘暗角，让圆环接缝更自然
      const edge = ctx.createLinearGradient(0, 0, w, 0);
      edge.addColorStop(0, 'rgba(0,0,0,0.12)');
      edge.addColorStop(0.08, 'rgba(0,0,0,0)');
      edge.addColorStop(0.92, 'rgba(0,0,0,0)');
      edge.addColorStop(1, 'rgba(0,0,0,0.12)');
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, w, h);
    },
    { anisotropy, repeat: [1, 1] },
  );
}

export function createGrassTexture(anisotropy = 4) {
  return createCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#5c995b';
      ctx.fillRect(0, 0, w, h);
      const rng = createRng(29);
      for (let i = 0; i < 2600; i += 1) {
        const x = rng() * w;
        const y = rng() * h;
        const light = rng() > 0.55;
        ctx.strokeStyle = light
          ? `rgba(155,196,104,${0.14 + rng() * 0.24})`
          : `rgba(42,102,58,${0.14 + rng() * 0.26})`;
        ctx.lineWidth = 0.8 + rng() * 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rng() - 0.5) * 4, y - 4 - rng() * 7);
        ctx.stroke();
      }
    },
    { anisotropy, repeat: [4, 4] },
  );
}

export function createWickerTexture(anisotropy = 4) {
  return createCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#b57f4f';
      ctx.fillRect(0, 0, w, h);
      const step = 16;
      for (let y = 0; y < h; y += step) {
        ctx.fillStyle = 'rgba(72,43,24,0.32)';
        ctx.fillRect(0, y, w, 2);
        ctx.fillStyle = 'rgba(255,220,166,0.26)';
        ctx.fillRect(0, y + 3, w, 3);
      }
      for (let x = 0; x < w; x += step) {
        ctx.fillStyle = 'rgba(72,43,24,0.28)';
        ctx.fillRect(x, 0, 2, h);
        ctx.fillStyle = 'rgba(255,220,166,0.18)';
        ctx.fillRect(x + 3, 0, 3, h);
      }
      ctx.strokeStyle = 'rgba(255,236,190,0.24)';
      ctx.lineWidth = 2;
      for (let x = -h; x < w; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + h, h);
        ctx.stroke();
      }
    },
    { anisotropy, repeat: [2.2, 1.6] },
  );
}

export function createWaterBumpTexture(anisotropy = 4) {
  const size = 256;
  return createCanvasTexture(
    size,
    size,
    (ctx) => {
      const image = ctx.createImageData(size, size);
      const twoPi = Math.PI * 2;
      for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
          const u = x / size;
          const v = y / size;
          const wave =
            Math.sin(twoPi * (3 * u + 1 * v)) * 0.42 +
            Math.sin(twoPi * (5 * u - 2 * v)) * 0.26 +
            Math.sin(twoPi * (7 * u + 3 * v)) * 0.16 +
            Math.sin(twoPi * (2 * u - 6 * v)) * 0.16;
          const value = Math.round(128 + wave * 78);
          const idx = (y * size + x) * 4;
          image.data[idx] = value;
          image.data[idx + 1] = value;
          image.data[idx + 2] = value;
          image.data[idx + 3] = 255;
        }
      }
      ctx.putImageData(image, 0, 0);
    },
    { anisotropy, colorSpace: THREE.NoColorSpace, repeat: [26, 26] },
  );
}

export function createSignTexture(anisotropy = 4) {
  return createCanvasTexture(
    512,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#6e4b31';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(245,229,196,0.5)';
      ctx.lineWidth = 6;
      ctx.strokeRect(12, 12, w - 24, h - 24);
      ctx.fillStyle = '#f7e8c8';
      ctx.textAlign = 'center';
      ctx.font = '700 78px Georgia, "Times New Roman", serif';
      ctx.fillText('PELICAN BAY', w / 2, 112);
      ctx.font = '600 38px "Noto Serif CJK SC", "Songti SC", Georgia, serif';
      ctx.fillStyle = 'rgba(247,232,200,0.86)';
      ctx.fillText('鹈鹕湾 · 慢行', w / 2, 176);
      ctx.font = '500 22px Georgia, serif';
      ctx.fillStyle = 'rgba(247,232,200,0.56)';
      ctx.fillText('SCENIC ROUTE  ·  NO. 07', w / 2, 220);
    },
    { anisotropy, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping },
  );
}
