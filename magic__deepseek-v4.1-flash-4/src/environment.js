import * as THREE from 'three';
import { makeWoodTexture, makeGlowTexture, makeSoftDotTexture } from './textures.js';
import { curveTube, ellipsoid, mat } from './utils3d.js';

export const SUN_DIR = new THREE.Vector3(-0.62, 0.135, -0.77).normalize();

const PALETTE = {
  zenith: '#101a4f',
  mid: '#7c3a86',
  horizon: '#ff9a4b',
  fog: '#f0a06c',
  sun: '#ffcf90',
  deep: '#0a2638',
  shallow: '#1c6579',
};

function createSky() {
  const geo = new THREE.SphereGeometry(180, 48, 32);
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: SUN_DIR.clone() },
    uZenith: { value: new THREE.Color(PALETTE.zenith) },
    uMid: { value: new THREE.Color(PALETTE.mid) },
    uHorizon: { value: new THREE.Color(PALETTE.horizon) },
    uSunCol: { value: new THREE.Color(PALETTE.sun) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vDirection = worldPos.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunCol;
      varying vec3 vDirection;

      float hash31(vec3 p) {
        return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
      }

      void main() {
        vec3 dir = normalize(vDirection);
        float h = dir.y;
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
        col = mix(col, uZenith, smoothstep(0.14, 0.72, h));
        col = mix(uHorizon * 0.88, col, smoothstep(-0.10, 0.015, h));

        float sd = max(dot(dir, uSunDir), 0.0);
        float glow = pow(sd, 5.0) * 0.12 + pow(sd, 42.0) * 0.30 + pow(sd, 230.0) * 1.15;
        col += uSunCol * glow;

        float disc = smoothstep(0.99955, 0.99986, sd);
        col = mix(col, vec3(1.0, 0.88, 0.66) * 2.0, disc);

        // 黄昏的星星
        vec3 sp = dir * 240.0;
        float n = hash31(floor(sp));
        float twinkle = 0.55 + 0.45 * sin(uTime * 2.2 + n * 48.0);
        float starMask = smoothstep(0.30, 0.62, h) * step(0.9984, n);
        col += vec3(0.88, 0.92, 1.0) * starMask * twinkle * 0.85;

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

function createOcean() {
  const geo = new THREE.PlaneGeometry(340, 340, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: SUN_DIR.clone() },
    uDeep: { value: new THREE.Color(PALETTE.deep) },
    uShallow: { value: new THREE.Color(PALETTE.shallow) },
    uHorizon: { value: new THREE.Color(PALETTE.horizon) },
    uMid: { value: new THREE.Color(PALETTE.mid) },
    uSunCol: { value: new THREE.Color(PALETTE.sun) },
    uFogColor: { value: new THREE.Color(PALETTE.fog) },
    uFogNear: { value: 75.0 },
    uFogFar: { value: 310.0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uHorizon;
      uniform vec3 uMid;
      uniform vec3 uSunCol;
      uniform vec3 uFogColor;
      uniform float uFogNear;
      uniform float uFogFar;
      varying vec3 vWorldPos;

      float waveHeight(vec2 p, float t) {
        float h = 0.0;
        h += sin(p.x * 0.32 + t * 0.9) * 0.11;
        h += sin(p.x * 0.19 - p.y * 0.37 + t * 0.7) * 0.10;
        h += sin(p.y * 0.51 + t * 1.3) * 0.055;
        h += sin(p.x * 0.83 + p.y * 0.27 - t * 1.8) * 0.030;
        h += sin(p.x * 1.45 - p.y * 0.95 + t * 2.4) * 0.016;
        return h;
      }

      vec3 waveNormal(vec2 p, float t) {
        float e = 0.12;
        float h0 = waveHeight(p, t);
        float hx = waveHeight(p + vec2(e, 0.0), t);
        float hz = waveHeight(p + vec2(0.0, e), t);
        return normalize(vec3(h0 - hx, e * 1.6, h0 - hz));
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float t = uTime;
        float dist = length(cameraPosition - vWorldPos);
        float nearFade = 1.0 - smoothstep(35.0, 130.0, dist);

        // 近处加强波纹斜率，远处保持平滑，避免闪烁
        vec3 N0 = waveNormal(p, t);
        vec3 N = normalize(vec3(N0.x * (1.25 + 2.0 * nearFade), N0.y, N0.z * (1.25 + 2.0 * nearFade)));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = max(dot(N, V), 0.0);
        float fres = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);

        float swell = waveHeight(p, t) * 0.5 + 0.5;
        float crest = smoothstep(0.25, 0.85, swell + N.x * 0.45);
        vec3 water = mix(uDeep, uShallow, clamp(crest * 0.6 + 0.08, 0.0, 1.0));
        vec3 skyRef = mix(uHorizon, uMid, 0.46);
        vec3 col = mix(water, skyRef, clamp(fres * 0.44, 0.0, 0.55));

        // 迎着夕阳的细碎高光
        vec3 H = normalize(V + uSunDir);
        float ndh = max(dot(N, H), 0.0);
        float spec = pow(ndh, 110.0);
        float sheen = pow(ndh, 12.0);

        vec2 toPoint = normalize(vWorldPos.xz - cameraPosition.xz + vec2(0.0001));
        vec2 sunAz = normalize(uSunDir.xz);
        float az = pow(max(dot(toPoint, sunAz), 0.0), 14.0);

        float pathNoise = 0.5 + 0.5 * sin(p.x * 0.55 + t * 1.1) * sin(p.y * 0.6 - t * 0.9);

        col += uSunCol * (sheen * 0.07 + az * (0.10 + 0.14 * pathNoise) + spec * (0.35 + 1.7 * az) * (0.45 + 0.55 * nearFade));

        float fogF = smoothstep(uFogNear, uFogFar, dist);
        col = mix(col, uFogColor, fogF);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.y = -0.62;
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

function createClouds(skyGroup) {
  const clouds = [];
  const group = new THREE.Group();
  skyGroup.add(group);
  const colors = ['#ffb596', '#ff9c9a', '#e98cb0', '#ffc4a2', '#cf86b4'];

  const layout = [
    [-98, 17, -104, 0.58],
    [-32, 15, -128, 0.78],
    [14, 21, -138, 0.62],
    [56, 16, -118, 0.66],
    [106, 22, -92, 0.6],
    [-66, 26, -132, 0.5],
  ];

  for (let i = 0; i < layout.length; i++) {
    const [x, y, z, s] = layout[i];
    const cloud = new THREE.Group();
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colors[i % colors.length]).multiplyScalar(1.35),
      transparent: true,
      opacity: 0.62,
      fog: false,
      depthWrite: false,
    });
    const puffs = 4 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const t = p / (puffs - 1);
      const puff = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), material);
      const scale = 2.8 + Math.sin(t * Math.PI) * 2.4 + ((p * 37) % 5) * 0.28;
      puff.scale.set(scale * 1.7, scale * 0.56, scale * 0.8);
      puff.position.set((t - 0.5) * 17, Math.sin(t * Math.PI) * 1.5 - p * 0.25, (p % 2) * 1.2);
      cloud.add(puff);
    }
    cloud.position.set(x, y, z);
    cloud.scale.setScalar(s);
    cloud.userData.drift = 0.22 + (i % 3) * 0.10;
    cloud.userData.baseX = x;
    group.add(cloud);
    clouds.push(cloud);
  }
  return { group, clouds };
}

function createLighthouse() {
  const g = new THREE.Group();
  const rockMat = mat('#463c5c', { roughness: 0.95, metalness: 0 });
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(5.2, 1), rockMat);
  rock.scale.set(1.5, 0.75, 1.3);
  rock.position.y = 2.2;
  rock.rotation.y = 0.5;
  g.add(rock);
  const rock2 = new THREE.Mesh(new THREE.DodecahedronGeometry(3.4, 0), rockMat);
  rock2.scale.set(1.3, 0.8, 1.1);
  rock2.position.set(5.5, 1.4, 1.8);
  g.add(rock2);

  const cream = mat('#f3ddbe', { roughness: 0.8, emissive: '#4a2a22', emissiveIntensity: 0.15 });
  const red = mat('#c7483f', { roughness: 0.72, emissive: '#4a1512', emissiveIntensity: 0.2 });
  const dark = mat('#332d3d', { roughness: 0.7 });

  const y0 = 4.2;
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 2.15, 14, 16), cream);
  tower.position.y = y0 + 7;
  g.add(tower);
  for (const [h, y] of [
    [2.4, y0 + 3.0],
    [1.8, y0 + 8.0],
  ]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(2.02 - (y - y0) * 0.05, 2.1 - (y - y0) * 0.05, h, 16), red);
    band.position.y = y;
    g.add(band);
  }
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.95, 0.5, 16), dark);
  gallery.position.y = y0 + 14.2;
  g.add(gallery);
  const lantern = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.15, 2.0, 12),
    new THREE.MeshStandardMaterial({
      color: '#ffe6b0',
      emissive: '#ffc76a',
      emissiveIntensity: 2.2,
      roughness: 0.4,
    }),
  );
  lantern.position.y = y0 + 15.4;
  g.add(lantern);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.2, 12), red);
  roof.position.y = y0 + 17.4;
  g.add(roof);

  const glowTex = makeGlowTexture();
  const spriteMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: '#ffd58a',
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const glow = new THREE.Sprite(spriteMat);
  glow.position.y = y0 + 15.4;
  glow.scale.setScalar(15);
  g.add(glow);
  g.userData.glow = glow;
  return g;
}

function createSailboat(glowTex) {
  const g = new THREE.Group();
  const hullMat = mat('#3a3147', { roughness: 0.7 });
  const sailMat = new THREE.MeshStandardMaterial({
    color: '#ffe3c4',
    roughness: 0.85,
    emissive: '#b4503c',
    emissiveIntensity: 0.4,
    side: THREE.DoubleSide,
  });
  const hull = ellipsoid(2.3, 0.5, 0.65, hullMat, 18, 10);
  hull.position.y = 0.25;
  g.add(hull);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.6, 8), hullMat);
  mast.position.set(0.2, 2.6, 0);
  g.add(mast);
  // 主帆
  const sailShape = new THREE.Shape();
  sailShape.moveTo(0, 0);
  sailShape.quadraticCurveTo(1.45, 1.2, 2.0, 3.7);
  sailShape.lineTo(0, 3.7);
  sailShape.lineTo(0, 0);
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape, 12), sailMat);
  sail.position.set(0.28, 0.85, 0);
  g.add(sail);
  // 前帆
  const jibShape = new THREE.Shape();
  jibShape.moveTo(0, 0);
  jibShape.quadraticCurveTo(-0.75, 1.2, -0.35, 2.9);
  jibShape.lineTo(0, 2.9);
  jibShape.lineTo(0, 0);
  const jib = new THREE.Mesh(new THREE.ShapeGeometry(jibShape, 10), sailMat);
  jib.position.set(0.12, 0.95, 0.04);
  g.add(jib);
  // 小灯
  const lamp = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: '#ffd38a',
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );
  lamp.position.set(0.2, 4.6, 0);
  lamp.scale.setScalar(1.8);
  g.add(lamp);
  return g;
}

function createGulls() {
  const group = new THREE.Group();
  const gulls = [];
  const wingMat = new THREE.MeshBasicMaterial({
    color: '#3b3242',
    side: THREE.DoubleSide,
    fog: false,
  });
  const wingGeo = new THREE.ShapeGeometry(
    new THREE.Shape([
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.28, 0.62),
      new THREE.Vector2(0.10, 0.78),
      new THREE.Vector2(-0.12, 0.24),
      new THREE.Vector2(0, 0),
    ]),
  );
  wingGeo.rotateX(-Math.PI / 2);

  const defs = [
    [-9, 8.6, -12, 15, 0.16, 0.3],
    [-4, 11.2, -20, 20, 0.12, 2.1],
    [6, 9.4, -16, 12, 0.2, 4.0],
    [-16, 12.5, -8, 18, 0.13, 1.2],
    [2, 13.5, -30, 24, 0.1, 3.3],
  ];
  for (let i = 0; i < defs.length; i++) {
    const [cx, cy, cz, radius, speed, phase] = defs[i];
    const gull = new THREE.Group();
    gull.scale.setScalar(1.3 + (i % 2) * 0.35);
    const leftPivot = new THREE.Group();
    const leftWing = new THREE.Mesh(wingGeo, wingMat);
    leftWing.scale.z = -1; // 翅膀朝 +Z 展开
    leftPivot.add(leftWing);
    const rightPivot = new THREE.Group();
    const rightWing = new THREE.Mesh(wingGeo, wingMat);
    rightPivot.add(rightWing);
    gull.add(leftPivot, rightPivot);
    const body = ellipsoid(0.16, 0.07, 0.07, wingMat, 8, 6);
    body.position.x = -0.04;
    gull.add(body);
    group.add(gull);
    gulls.push({ gull, leftPivot, rightPivot, cx, cy, cz, radius, speed, phase });
  }
  return { group, gulls };
}

function createMotes() {
  const count = 110;
  const positions = new Float32Array(count * 3);
  const seeds = [];
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 11;
    positions[i * 3 + 1] = 0.25 + Math.random() * 4.4;
    positions[i * 3 + 2] = -3.5 + Math.random() * 8;
    seeds.push({
      phase: Math.random() * Math.PI * 2,
      speed: 0.15 + Math.random() * 0.35,
      drift: 0.15 + Math.random() * 0.35,
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    size: 0.085,
    map: makeSoftDotTexture(),
    color: '#ffd49a',
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
    fog: false,
  });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  return { points, positions, seeds, count };
}

export function createEnvironment(scene, renderer) {
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  scene.fog = new THREE.Fog(PALETTE.fog, 55, 320);

  // ---------------------------------------------------------------- 光照
  const hemi = new THREE.HemisphereLight('#ffb488', '#2b4a63', 0.95);
  scene.add(hemi);

  const sunLight = new THREE.DirectionalLight('#ffb066', 3.3);
  sunLight.position.copy(SUN_DIR).multiplyScalar(22);
  sunLight.target.position.set(0, 1.1, 0);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 50;
  sunLight.shadow.camera.left = -5.5;
  sunLight.shadow.camera.right = 5.5;
  sunLight.shadow.camera.top = 6;
  sunLight.shadow.camera.bottom = -4;
  sunLight.shadow.bias = -0.0006;
  sunLight.shadow.normalBias = 0.035;
  scene.add(sunLight, sunLight.target);

  const fill = new THREE.DirectionalLight('#ffe1cb', 1.65);
  fill.position.set(6, 6, 9);
  scene.add(fill);

  // ---------------------------------------------------------------- 天空与太阳光晕
  const sky = createSky();
  scene.add(sky.mesh);

  const glowTex = makeGlowTexture();
  const sunGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: '#ffb46e',
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );
  sunGlow.position.copy(SUN_DIR).multiplyScalar(150);
  sunGlow.scale.setScalar(48);
  sunGlow.renderOrder = -9;
  scene.add(sunGlow);

  // ---------------------------------------------------------------- 海洋
  const ocean = createOcean();
  scene.add(ocean.mesh);

  // ---------------------------------------------------------------- 远景
  const clouds = createClouds(scene);
  const lighthouse = createLighthouse();
  lighthouse.position.set(-96, -0.6, -138);
  lighthouse.scale.setScalar(0.95);
  scene.add(lighthouse);

  const rockGroup = new THREE.Group();
  const rockMat = mat('#42395a', { roughness: 0.95 });
  for (const [x, z, s] of [
    [-42, -150, 6],
    [48, -138, 5],
    [104, -92, 4],
    [-128, -72, 5],
  ]) {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 1), rockMat);
    r.scale.set(1.7, 0.7, 1.2);
    r.position.set(x, s * 0.18, z);
    rockGroup.add(r);
  }
  scene.add(rockGroup);

  const boat = createSailboat(glowTex);
  boat.position.set(22, -0.55, -36);
  boat.rotation.y = -0.55;
  scene.add(boat);

  const gulls = createGulls();
  scene.add(gulls.group);

  // ---------------------------------------------------------------- 栈道
  const woodTex = makeWoodTexture(anisotropy);
  woodTex.repeat.set(35, 1);
  const deckMat = mat('#ffffff', {
    map: woodTex,
    roughness: 0.84,
    metalness: 0.02,
  });
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(70, 5.1), deckMat);
  deck.rotation.x = -Math.PI / 2;
  deck.position.y = 0;
  deck.receiveShadow = true;
  scene.add(deck);

  // 栈道边缘的深色木梁
  const trimMat = mat('#5e3d26', { roughness: 0.82 });
  for (const side of [-1, 1]) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(70, 0.18, 0.16), trimMat);
    trim.position.set(0, -0.1, side * 2.56);
    trim.receiveShadow = true;
    scene.add(trim);
  }

  // 连续的扶手横杆
  const railMat = mat('#7a5233', { roughness: 0.78 });
  for (const side of [-1, 1]) {
    for (const y of [0.62, 0.98]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(70, 0.075, 0.075), railMat);
      rail.position.set(0, y, side * 2.47);
      rail.castShadow = side === -1;
      scene.add(rail);
    }
  }

  // 来回滚动的立柱、灯柱与木桩
  const props = [];
  const propCount = 14;
  const span = 70;
  const postMat = mat('#6b472b', { roughness: 0.8 });
  const postCapMat = mat('#8a6039', { roughness: 0.7 });
  const ironMat = mat('#2b343b', { roughness: 0.45, metalness: 0.55 });
  const pileMat = mat('#4a3222', { roughness: 0.9 });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: '#ffe2a8',
    emissive: '#ffbf66',
    emissiveIntensity: 2.4,
    roughness: 0.35,
  });

  for (let i = 0; i < propCount; i++) {
    const baseX = -span / 2 + (i + 0.5) * (span / propCount);
    const prop = new THREE.Group();
    prop.position.x = baseX;

    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.08, 0.13), postMat);
      post.position.set(0, 0.54, side * 2.47);
      post.castShadow = true;
      post.receiveShadow = true;
      prop.add(post);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.055, 0.19), postCapMat);
      cap.position.set(0, 1.11, side * 2.47);
      cap.castShadow = true;
      prop.add(cap);

      // 木桩延伸进水里
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 1.7, 8), pileMat);
      pile.position.set(0, -0.72, side * 2.3);
      prop.add(pile);
    }

    // 救生圈挂在近侧栏杆上
    if (i % 3 === 0) {
      const buoy = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.052, 10, 24), mat('#f4ead6', { roughness: 0.65 }));
      ring.castShadow = true;
      buoy.add(ring);
      for (let k = 0; k < 4; k++) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.056, 8, 4, 0.55), mat('#d2453a', { roughness: 0.65 }));
        band.rotation.z = (k * Math.PI) / 2 + 0.4;
        buoy.add(band);
      }
      buoy.position.set(0, 0.76, 2.59);
      prop.add(buoy);
    }

    // 远侧灯柱
    if (i % 3 === 1) {
      const lamp = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.062, 2.65, 8), ironMat);
      pole.position.set(0, 1.3, -2.47);
      pole.castShadow = true;
      lamp.add(pole);

      const arm = curveTube(
        [
          new THREE.Vector3(0, 2.55, -2.47),
          new THREE.Vector3(0, 2.75, -2.35),
          new THREE.Vector3(0, 2.78, -2.14),
          new THREE.Vector3(0, 2.68, -2.05),
        ],
        0.035,
        ironMat,
        16,
        8,
      );
      lamp.add(arm);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.14, 10), ironMat);
      cap.position.set(0, 2.64, -2.03);
      lamp.add(cap);
      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.085, 0.24, 8), lanternMat);
      lantern.position.set(0, 2.45, -2.03);
      lamp.add(lantern);
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: '#ffc174',
          transparent: true,
          opacity: 0.75,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false,
        }),
      );
      glow.position.set(0, 2.45, -2.03);
      glow.scale.setScalar(2.4);
      lamp.add(glow);
      prop.add(lamp);
    }

    // 偶尔出现的木箱，增加栈道细节
    if (i % 5 === 2) {
      const crate = new THREE.Group();
      const boxMat = mat('#a27649', { roughness: 0.85 });
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.46), boxMat);
      box.position.y = 0.21;
      box.castShadow = true;
      box.receiveShadow = true;
      crate.add(box);
      for (const [sx, sy, sz, w, h, d] of [
        [0, 0.21, 0.235, 0.54, 0.06, 0.03],
        [0, 0.21, -0.235, 0.54, 0.06, 0.03],
        [0.235, 0.21, 0, 0.06, 0.54, 0.03],
        [-0.235, 0.21, 0, 0.06, 0.54, 0.03],
      ]) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat('#6f4b2b', { roughness: 0.82 }));
        slat.position.set(sx, sy, sz);
        crate.add(slat);
      }
      crate.position.set(0, 0, -1.85);
      crate.rotation.y = 0.25;
      prop.add(crate);
    }

    scene.add(prop);
    props.push({ group: prop, baseX });
  }

  // ---------------------------------------------------------------- 漂浮光尘
  const motes = createMotes();
  scene.add(motes.points);

  // ---------------------------------------------------------------- 每帧更新
  function update(dt, travel, camera, t) {

    sky.mesh.position.copy(camera.position);
    sky.uniforms.uTime.value = t;
    ocean.uniforms.uTime.value = t;

    woodTex.offset.x = (travel / 2) % 1;

    for (const p of props) {
      p.group.position.x = THREE.MathUtils.euclideanModulo(p.baseX - travel + span / 2, span) - span / 2;
    }

    // 云朵顺风缓慢漂移
    for (const cloud of clouds.clouds) {
      cloud.userData.baseX += cloud.userData.drift * dt;
      if (cloud.userData.baseX > 110) cloud.userData.baseX = -110;
      cloud.position.x = cloud.userData.baseX;
    }
    // 灯塔灯光呼吸
    const lhGlow = lighthouse.userData.glow;
    const pulse = 0.75 + 0.25 * Math.sin(t * 1.3);
    lhGlow.material.opacity = 0.5 + pulse * 0.3;
    lhGlow.scale.setScalar(9 + pulse * 3);

    // 小帆船随波起伏
    boat.position.y = -0.55 + Math.sin(t * 0.85) * 0.09;
    boat.rotation.z = Math.sin(t * 0.65 + 0.5) * 0.045;
    boat.rotation.y = -0.55 + Math.sin(t * 0.18) * 0.06;

    // 海鸥盘旋
    for (const g of gulls.gulls) {
      const a = g.phase + t * g.speed;
      g.gull.position.set(
        g.cx + Math.cos(a) * g.radius,
        g.cy + Math.sin(a * 2.3) * 0.7,
        g.cz + Math.sin(a) * g.radius * 0.65,
      );
      g.gull.rotation.y = -(a + Math.PI / 2) + 0.35;
      const flap = Math.sin(t * 5.2 + g.phase * 3) * 0.55;
      g.leftPivot.rotation.x = -flap;
      g.rightPivot.rotation.x = flap;
    }

    // 光尘缓慢上浮
    for (let i = 0; i < motes.count; i++) {
      const s = motes.seeds[i];
      let x = motes.positions[i * 3] - dt * s.drift;
      let y = motes.positions[i * 3 + 1] + dt * s.speed * 0.35;
      if (x < -5.5) x += 11;
      if (y > 4.8) y = 0.2;
      motes.positions[i * 3] = x;
      motes.positions[i * 3 + 1] = y;
    }
    motes.points.geometry.attributes.position.needsUpdate = true;
  }

  return { update, sunLight, hemi, fill, sky, ocean };
}
