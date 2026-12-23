import * as THREE from 'three';
import {
  TAU,
  cylinderBetween,
  createCanvasTexture,
  ellipsoid,
  markShadows,
  placeCylinder,
  tubeFromPoints,
} from './utils.js';

const WHEEL_RADIUS = 0.95;
const WHEEL_Y = 1.0;
const REAR_X = -1.45;
const FRONT_X = 1.45;
const CRANK_CENTER = new THREE.Vector3(0, 1.35, 0);
const CRANK_RADIUS = 0.27;
const LEG_UPPER = 0.78;
const LEG_LOWER = 0.8;

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PELICAN_X = -0.28;
const PELICAN_Y = 0.22;

function createScarfTexture() {
  return createCanvasTexture(
    256,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = '#d94f37';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f6e4c1';
      for (let i = 0; i < 3; i += 1) {
        ctx.fillRect(50 + i * 76, 0, 16, h);
      }
      ctx.fillStyle = 'rgba(72,22,14,0.16)';
      for (let y = 4; y < h; y += 8) {
        ctx.fillRect(0, y, w, 1);
      }
      ctx.fillStyle = 'rgba(255,238,206,0.12)';
      for (let y = 0; y < h; y += 8) {
        ctx.fillRect(0, y, w, 1);
      }
    },
    { repeat: [1, 1] },
  );
}

function makeRibbonGeometry(segments) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices = [];
  for (let i = 0; i <= segments; i += 1) {
    const u = i / segments;
    uvs[i * 4] = u;
    uvs[i * 4 + 1] = 0;
    uvs[i * 4 + 2] = u;
    uvs[i * 4 + 3] = 1;
    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

export function createPelicanRig() {
  const root = new THREE.Group();
  root.name = 'pelican-bicycle';

  const materials = {
    frame: new THREE.MeshStandardMaterial({ color: 0x2d9592, roughness: 0.42, metalness: 0.34 }),
    frameDark: new THREE.MeshStandardMaterial({ color: 0x206f70, roughness: 0.5, metalness: 0.25 }),
    cream: new THREE.MeshStandardMaterial({ color: 0xf2e3c2, roughness: 0.64, metalness: 0.04 }),
    tire: new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.94 }),
    rim: new THREE.MeshStandardMaterial({ color: 0xd9c18c, roughness: 0.28, metalness: 0.82 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xa8adb2, roughness: 0.3, metalness: 0.85 }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.48, metalness: 0.65 }),
    leather: new THREE.MeshStandardMaterial({ color: 0x7d4c2e, roughness: 0.8 }),
    leatherDark: new THREE.MeshStandardMaterial({ color: 0x59341f, roughness: 0.82 }),
    wicker: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 }),
    glass: new THREE.MeshStandardMaterial({
      color: 0xfff1c8,
      emissive: 0xffbd61,
      emissiveIntensity: 0.65,
      roughness: 0.2,
      metalness: 0.1,
    }),
    fish: new THREE.MeshStandardMaterial({ color: 0x7eb5c6, roughness: 0.34, metalness: 0.38 }),
    fishBelly: new THREE.MeshStandardMaterial({ color: 0xeadfce, roughness: 0.55 }),
    feather: new THREE.MeshStandardMaterial({ color: 0xf7f3e9, roughness: 0.88 }),
    featherCream: new THREE.MeshStandardMaterial({ color: 0xf0e3c9, roughness: 0.9 }),
    featherDark: new THREE.MeshStandardMaterial({ color: 0x4b5560, roughness: 0.86 }),
    beak: new THREE.MeshStandardMaterial({ color: 0xef8f2f, roughness: 0.58 }),
    beakDark: new THREE.MeshStandardMaterial({ color: 0xc96f20, roughness: 0.62 }),
    pouch: new THREE.MeshStandardMaterial({ color: 0xf6c37f, roughness: 0.78 }),
    leg: new THREE.MeshStandardMaterial({ color: 0xe7893a, roughness: 0.72 }),
    eye: new THREE.MeshStandardMaterial({ color: 0x161c22, roughness: 0.18, metalness: 0.1 }),
    eyeGlint: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    cap: new THREE.MeshStandardMaterial({ color: 0x28465e, roughness: 0.74 }),
    capBand: new THREE.MeshStandardMaterial({ color: 0xf0ddba, roughness: 0.72 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xe6b45a, roughness: 0.24, metalness: 0.88 }),
    bellRing: new THREE.MeshBasicMaterial({
      color: 0xffdd94,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  };

  const wickerTexture = createCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#b47c4b';
      ctx.fillRect(0, 0, w, h);
      const step = 16;
      for (let y = 0; y < h; y += step) {
        ctx.fillStyle = 'rgba(66,38,20,0.34)';
        ctx.fillRect(0, y, w, 2);
        ctx.fillStyle = 'rgba(255,220,168,0.28)';
        ctx.fillRect(0, y + 3, w, 3);
      }
      for (let x = 0; x < w; x += step) {
        ctx.fillStyle = 'rgba(66,38,20,0.28)';
        ctx.fillRect(x, 0, 2, h);
        ctx.fillStyle = 'rgba(255,220,168,0.2)';
        ctx.fillRect(x + 3, 0, 3, h);
      }
      ctx.strokeStyle = 'rgba(255,236,190,0.22)';
      ctx.lineWidth = 2;
      for (let x = -h; x < w; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + h, h);
        ctx.stroke();
      }
    },
    { repeat: [2.2, 1.6] },
  );
  materials.wicker.map = wickerTexture;

  const scarfTexture = createScarfTexture();
  const scarfMaterial = new THREE.MeshStandardMaterial({
    map: scarfTexture,
    color: 0xffffff,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });

  // ------------------------------------------------------------------ 自行车

  const bike = new THREE.Group();
  bike.name = 'bicycle';
  root.add(bike);

  function createWheel(x, isRear = false) {
    const wheel = new THREE.Group();
    wheel.position.set(x, WHEEL_Y, 0);

    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.085, 10, 48), materials.tire);
    wheel.add(tire);

    const whitewall = new THREE.Mesh(new THREE.TorusGeometry(0.865, 0.032, 8, 48), materials.cream);
    wheel.add(whitewall);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.034, 8, 48), materials.rim);
    wheel.add(rim);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.32, 16), materials.steel);
    hub.rotation.x = Math.PI / 2;
    wheel.add(hub);

    for (let i = 0; i < 16; i += 1) {
      const angle = (i / 16) * TAU;
      const inner = V(Math.cos(angle) * 0.11, Math.sin(angle) * 0.11, i % 2 === 0 ? 0.035 : -0.035);
      const outer = V(Math.cos(angle) * 0.79, Math.sin(angle) * 0.79, 0);
      wheel.add(cylinderBetween(inner, outer, 0.012, materials.steel, 6));
    }

    const reflector = ellipsoid(0.07, 0.12, 0.035, materials.brass, 12, 8);
    reflector.position.set(0.3, -0.38, 0.045);
    reflector.rotation.z = -0.65;
    wheel.add(reflector);

    if (isRear) {
      const cog = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 8, 24), materials.darkSteel);
      cog.position.z = 0.18;
      wheel.add(cog);
    }

    bike.add(wheel);
    return wheel;
  }

  const rearWheel = createWheel(REAR_X, true);
  const frontWheel = createWheel(FRONT_X, false);

  function addFender(x) {
    const fender = new THREE.Mesh(
      new THREE.TorusGeometry(1.025, 0.055, 8, 48, Math.PI * 0.78),
      materials.cream,
    );
    fender.position.set(x, WHEEL_Y, 0);
    fender.rotation.z = Math.PI * 0.11;
    bike.add(fender);
  }
  addFender(REAR_X);
  addFender(FRONT_X);

  const rearHub = V(REAR_X, WHEEL_Y, 0);
  const frontHub = V(FRONT_X, WHEEL_Y, 0);
  const bottomBracket = V(0, 1.35, 0);
  const seatTop = V(-0.48, 2.38, 0);
  const headTop = V(0.98, 2.42, 0);
  const headBottom = V(1.12, 1.86, 0);

  const frameTubes = [
    [rearHub, bottomBracket, 0.068, materials.frame],
    [rearHub, seatTop, 0.06, materials.frame],
    [bottomBracket, seatTop, 0.072, materials.frame],
    [seatTop, headTop, 0.068, materials.frame],
    [bottomBracket, headBottom, 0.075, materials.frame],
    [headTop, headBottom, 0.088, materials.frameDark],
  ];
  for (const [a, b, radius, material] of frameTubes) {
    bike.add(cylinderBetween(a, b, radius, material, 12));
  }

  for (const point of [rearHub, bottomBracket, seatTop, headTop, headBottom, frontHub]) {
    const lug = ellipsoid(0.095, 0.095, 0.095, materials.brass, 16, 12);
    lug.position.copy(point);
    bike.add(lug);
  }

  // 前叉
  for (const side of [-1, 1]) {
    bike.add(
      cylinderBetween(
        V(1.12, 1.86, side * 0.075),
        V(FRONT_X, WHEEL_Y, side * 0.075),
        0.04,
        materials.frameDark,
        10,
      ),
    );
  }
  bike.add(cylinderBetween(V(1.1, 1.88, -0.1), V(1.1, 1.88, 0.1), 0.045, materials.frameDark, 8));

  // 座管与车座
  bike.add(cylinderBetween(seatTop, V(-0.52, 2.6, 0), 0.045, materials.steel, 10));
  const saddleMain = ellipsoid(0.42, 0.14, 0.3, materials.leather);
  saddleMain.position.set(-0.55, 2.65, 0);
  bike.add(saddleMain);
  const saddleNose = ellipsoid(0.3, 0.09, 0.12, materials.leather);
  saddleNose.position.set(-0.24, 2.66, 0);
  bike.add(saddleNose);

  // 车把
  bike.add(cylinderBetween(headTop, V(1.0, 2.94, 0), 0.05, materials.steel, 10));
  const barCurve = new THREE.CatmullRomCurve3(
    [
      V(0.98, 2.94, -0.6),
      V(1.02, 2.99, -0.34),
      V(1.09, 3.0, 0),
      V(1.02, 2.99, 0.34),
      V(0.98, 2.94, 0.6),
    ],
    false,
    'catmullrom',
    0.5,
  );
  bike.add(
    new THREE.Mesh(new THREE.TubeGeometry(barCurve, 28, 0.042, 10, false), materials.steel),
  );
  for (const side of [-1, 1]) {
    bike.add(
      cylinderBetween(
        V(0.985, 2.95, side * 0.47),
        V(0.97, 2.93, side * 0.68),
        0.072,
        materials.leather,
        12,
      ),
    );
    const cap = ellipsoid(0.078, 0.078, 0.05, materials.brass, 12, 8);
    cap.position.set(0.97, 2.93, side * 0.69);
    bike.add(cap);
  }

  // 车铃
  const bellGroup = new THREE.Group();
  bellGroup.position.set(1.02, 3.02, 0.3);
  const bellDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.105, 18, 10, 0, TAU, 0, Math.PI / 2),
    materials.brass,
  );
  bellDome.position.y = 0.025;
  bellGroup.add(bellDome);
  const bellBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 16), materials.darkSteel);
  bellGroup.add(bellBase);
  const bellLever = cylinderBetween(V(0.05, 0.02, 0.02), V(0.16, 0.02, 0.08), 0.014, materials.brass, 6);
  bellGroup.add(bellLever);
  bike.add(bellGroup);

  const bellRing = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.17, 36), materials.bellRing);
  bellRing.position.set(1.02, 3.14, 0.3);
  root.add(bellRing);

  // 车篮
  const basket = new THREE.Group();
  basket.position.set(1.63, 2.28, 0);
  const basketW = 0.78;
  const basketH = 0.5;
  const basketD = 0.72;
  const panel = 0.035;
  const basketParts = [
    [basketW, panel, basketD, 0, -basketH / 2, 0],
    [panel, basketH, basketD, basketW / 2, 0, 0],
    [panel, basketH, basketD, -basketW / 2, 0, 0],
    [basketW, basketH, panel, 0, 0, basketD / 2],
    [basketW, basketH, panel, 0, 0, -basketD / 2],
  ];
  for (const [w, h, d, x, y, z] of basketParts) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), materials.wicker);
    mesh.position.set(x, y, z);
    basket.add(mesh);
  }
  const rimY = basketH / 2;
  for (const z of [-basketD / 2, basketD / 2]) {
    basket.add(
      cylinderBetween(
        V(-basketW / 2, rimY, z),
        V(basketW / 2, rimY, z),
        0.034,
        materials.leatherDark,
        8,
      ),
    );
  }
  for (const x of [-basketW / 2, basketW / 2]) {
    basket.add(
      cylinderBetween(
        V(x, rimY, -basketD / 2),
        V(x, rimY, basketD / 2),
        0.034,
        materials.leatherDark,
        8,
      ),
    );
  }
  bike.add(basket);
  bike.add(
    cylinderBetween(V(1.24, 2.03, 0.36), V(1.08, 1.92, 0.12), 0.024, materials.steel, 8),
  );
  bike.add(
    cylinderBetween(V(1.24, 2.03, -0.36), V(1.08, 1.92, -0.12), 0.024, materials.steel, 8),
  );

  // 车篮里的鱼
  const fishGroup = new THREE.Group();
  function createFish(x, y, z, tilt, scale = 1) {
    const fish = new THREE.Group();
    fish.position.set(x, y, z);
    fish.rotation.z = tilt;
    fish.scale.setScalar(scale);
    const body = ellipsoid(0.13, 0.3, 0.095, materials.fish, 18, 14);
    fish.add(body);
    const belly = ellipsoid(0.1, 0.25, 0.055, materials.fishBelly, 16, 12);
    belly.position.set(0.02, -0.02, 0.05);
    fish.add(belly);
    const tailTop = ellipsoid(0.11, 0.15, 0.035, materials.fish, 14, 10);
    tailTop.position.set(0.02, -0.37, 0);
    tailTop.rotation.z = 0.35;
    fish.add(tailTop);
    const tailBottom = ellipsoid(0.11, 0.15, 0.035, materials.fish, 14, 10);
    tailBottom.position.set(0.02, -0.37, 0);
    tailBottom.rotation.z = -0.35;
    fish.add(tailBottom);
    const eye = ellipsoid(0.025, 0.025, 0.025, materials.eye, 10, 8);
    eye.position.set(0.085, 0.16, 0.075);
    fish.add(eye);
    return fish;
  }
  const fishA = createFish(-0.13, 0.37, 0.15, 0.18, 1.0);
  const fishB = createFish(0.13, 0.33, -0.13, -0.32, 0.88);
  fishGroup.add(fishA, fishB);
  fishGroup.position.set(1.63, 2.28, 0);
  bike.add(fishGroup);

  // 车头灯
  const lampBody = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.13, 0.19, 20), materials.brass);
  lampBody.rotation.z = Math.PI / 2;
  lampBody.position.set(1.32, 2.26, 0);
  bike.add(lampBody);
  const lampLens = new THREE.Mesh(new THREE.CircleGeometry(0.105, 24), materials.glass);
  lampLens.rotation.y = Math.PI / 2;
  lampLens.position.set(1.42, 2.26, 0);
  bike.add(lampLens);
  const lampRing = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.018, 8, 24), materials.brass);
  lampRing.rotation.y = Math.PI / 2;
  lampRing.position.set(1.42, 2.26, 0);
  bike.add(lampRing);
  bike.add(cylinderBetween(V(1.12, 2.02, 0), V(1.28, 2.2, 0), 0.025, materials.darkSteel, 8));

  const headlampBeamMaterial = new THREE.MeshBasicMaterial({
    color: 0xffe3a3,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const headlampBeamGeometry = new THREE.ConeGeometry(0.85, 4.6, 20, 1, true);
  headlampBeamGeometry.translate(0, -2.3, 0);
  headlampBeamGeometry.rotateZ(Math.PI / 2);
  const headlampBeam = new THREE.Mesh(headlampBeamGeometry, headlampBeamMaterial);
  headlampBeam.position.set(1.43, 2.26, 0);
  bike.add(headlampBeam);
  const headlampLight = new THREE.PointLight(0xffd18a, 0, 7, 2);
  headlampLight.position.set(1.58, 2.26, 0);
  bike.add(headlampLight);

  // 链条与牙盘
  const chainring = new THREE.Group();
  chainring.position.set(0, 1.35, 0.18);
  const chainringRing = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.032, 8, 32), materials.darkSteel);
  chainring.add(chainringRing);
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * TAU;
    chainring.add(
      cylinderBetween(
        V(0, 0, 0),
        V(Math.cos(angle) * 0.24, Math.sin(angle) * 0.24, 0),
        0.02,
        materials.steel,
        6,
      ),
    );
  }
  const chainringHub = ellipsoid(0.075, 0.075, 0.075, materials.steel, 14, 10);
  chainring.add(chainringHub);
  bike.add(chainring);
  bike.add(
    cylinderBetween(V(0, 1.61, 0.18), V(-1.45, 1.14, 0.18), 0.022, materials.darkSteel, 6),
  );
  bike.add(
    cylinderBetween(V(0, 1.09, 0.18), V(-1.45, 0.86, 0.18), 0.022, materials.darkSteel, 6),
  );

  // 曲柄与脚踏
  const unitCylinder = new THREE.CylinderGeometry(1, 1, 1, 10);
  const crankArms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(unitCylinder, materials.darkSteel);
    bike.add(arm);
    crankArms.push({ mesh: arm, side });
  }

  const pedals = [];
  for (const side of [-1, 1]) {
    const group = new THREE.Group();
    const platform = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.045, 0.18), materials.darkSteel);
    group.add(platform);
    const reflector = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, 0.19), materials.brass);
    reflector.position.x = 0.09;
    group.add(reflector);
    bike.add(group);
    pedals.push({ group, side });
  }

  // ------------------------------------------------------------------ 鹈鹕

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'pelican-body';
  bodyGroup.position.set(PELICAN_X, PELICAN_Y, 0);
  root.add(bodyGroup);

  const torso = ellipsoid(1.28, 0.98, 0.86, materials.feather, 36, 28);
  torso.position.set(-0.15, 3.12, 0);
  torso.rotation.z = -0.04;
  bodyGroup.add(torso);

  const breast = ellipsoid(0.68, 0.74, 0.8, materials.feather, 28, 22);
  breast.position.set(0.5, 3.0, 0);
  bodyGroup.add(breast);

  const belly = ellipsoid(0.85, 0.6, 0.76, materials.featherCream, 28, 20);
  belly.position.set(-0.05, 2.82, 0);
  bodyGroup.add(belly);

  const neckRuff = ellipsoid(0.46, 0.3, 0.46, materials.featherCream, 22, 16);
  neckRuff.position.set(0.7, 3.57, 0);
  neckRuff.rotation.z = -0.25;
  bodyGroup.add(neckRuff);

  // 尾羽
  const tailGroup = new THREE.Group();
  tailGroup.position.set(-1.15, 3.12, 0);
  bodyGroup.add(tailGroup);
  for (let i = 0; i < 5; i += 1) {
    const fan = i - 2;
    const feather = ellipsoid(0.55, 0.085, 0.13, i % 2 === 0 ? materials.feather : materials.featherCream, 18, 12);
    feather.position.set(-0.42, 0.05 + Math.abs(fan) * 0.02, fan * 0.16);
    feather.rotation.z = 0.22 + Math.abs(fan) * 0.025;
    feather.rotation.y = fan * 0.13;
    tailGroup.add(feather);
    const tip = ellipsoid(0.18, 0.055, 0.095, materials.featherDark, 14, 10);
    tip.position.set(-0.88, 0.2 + Math.abs(fan) * 0.02, fan * 0.16 * 1.18);
    tip.rotation.z = 0.3 + Math.abs(fan) * 0.025;
    tip.rotation.y = fan * 0.13;
    tailGroup.add(tip);
  }

  // 两侧翅膀：靠后的羽片 + 伸向车把的“手臂”
  for (const side of [-1, 1]) {
    const plate = ellipsoid(0.92, 0.55, 0.12, materials.feather, 24, 16);
    plate.position.set(-0.1, 3.33, side * 0.82);
    plate.rotation.z = -0.12;
    bodyGroup.add(plate);

    for (let i = 0; i < 4; i += 1) {
      const feather = ellipsoid(0.42, 0.075, 0.09, materials.featherCream, 16, 10);
      feather.position.set(-0.68 - i * 0.06, 3.45 - i * 0.1, side * 0.87);
      feather.rotation.z = -0.25 - i * 0.06;
      bodyGroup.add(feather);
      const tip = ellipsoid(0.13, 0.045, 0.07, materials.featherDark, 12, 8);
      tip.position.set(-1.0 - i * 0.06, 3.31 - i * 0.1, side * 0.87);
      tip.rotation.z = -0.3 - i * 0.06;
      bodyGroup.add(tip);
    }

    const armPoints = [
      V(0.3, 3.58, side * 0.75),
      V(0.64, 3.34, side * 0.85),
      V(0.98, 3.02, side * 0.65),
      V(1.26, 2.74, side * 0.54),
    ];
    const arm = tubeFromPoints(armPoints, 0.15, materials.feather, 28, 12, false);
    bodyGroup.add(arm);
    const elbowFeather = ellipsoid(0.22, 0.14, 0.12, materials.featherCream, 16, 10);
    elbowFeather.position.set(0.64, 3.36, side * 0.88);
    elbowFeather.rotation.z = -0.4;
    bodyGroup.add(elbowFeather);

    for (let i = 0; i < 3; i += 1) {
      const finger = ellipsoid(0.15, 0.055, 0.085, i === 1 ? materials.featherDark : materials.feather, 12, 8);
      finger.position.set(1.27 + i * 0.015, 2.74 - i * 0.035, side * (0.5 + i * 0.045));
      finger.rotation.z = -0.3 + i * 0.12;
      finger.rotation.y = side * 0.12;
      bodyGroup.add(finger);
    }
  }

  // 脖子
  const neck = tubeFromPoints(
    [
      V(0.68, 3.5, 0),
      V(0.8, 3.9, 0.02),
      V(0.9, 4.24, 0),
      V(1.13, 4.55, 0),
      V(1.32, 4.72, 0),
    ],
    0.265,
    materials.feather,
    36,
    14,
    false,
  );
  bodyGroup.add(neck);

  // 头部
  const headGroup = new THREE.Group();
  headGroup.position.set(1.32, 4.72, 0);
  bodyGroup.add(headGroup);

  const head = ellipsoid(0.41, 0.4, 0.38, materials.feather, 30, 24);
  head.position.set(0.13, 0.22, 0);
  headGroup.add(head);

  const crest = ellipsoid(0.2, 0.13, 0.25, materials.featherCream, 18, 12);
  crest.position.set(-0.18, 0.4, 0);
  crest.rotation.z = 0.4;
  headGroup.add(crest);

  for (const side of [-1, 1]) {
    const eye = ellipsoid(0.096, 0.105, 0.07, materials.eye, 16, 12);
    eye.position.set(0.34, 0.275, side * 0.335);
    headGroup.add(eye);
    const glint = ellipsoid(0.026, 0.028, 0.02, materials.eyeGlint, 10, 8);
    glint.position.set(0.382, 0.31, side * 0.397);
    headGroup.add(glint);
  }

  // 大嘴
  const upperBeakGeometry = new THREE.CylinderGeometry(0.035, 0.16, 1.35, 14, 1);
  upperBeakGeometry.rotateZ(-Math.PI / 2);
  upperBeakGeometry.scale(1, 0.55, 0.78);
  const upperBeak = new THREE.Mesh(upperBeakGeometry, materials.beak);
  upperBeak.position.set(1.2, 0.27, 0);
  upperBeak.rotation.z = -0.15;
  headGroup.add(upperBeak);

  const beakTip = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.17, 10), materials.beakDark);
  beakTip.position.set(1.885, 0.115, 0);
  beakTip.rotation.z = -Math.PI / 2 - 0.35;
  headGroup.add(beakTip);

  const pouch = ellipsoid(0.78, 0.35, 0.32, materials.pouch, 30, 20);
  pouch.position.set(1.0, -0.17, 0);
  pouch.rotation.z = -0.07;
  headGroup.add(pouch);

  const throatPouch = ellipsoid(0.36, 0.28, 0.28, materials.pouch, 22, 16);
  throatPouch.position.set(0.4, -0.07, 0);
  headGroup.add(throatPouch);

  const mouthLine = ellipsoid(0.66, 0.02, 0.21, materials.beakDark, 18, 8);
  mouthLine.position.set(1.1, 0.19, 0);
  mouthLine.rotation.z = -0.15;
  headGroup.add(mouthLine);

  // 骑行帽
  const capDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.44, 28, 14, 0, TAU, 0, Math.PI / 2),
    materials.cap,
  );
  capDome.scale.set(1, 0.58, 1);
  capDome.position.set(0.1, 0.52, 0);
  headGroup.add(capDome);
  const capBand = new THREE.Mesh(new THREE.TorusGeometry(0.432, 0.035, 8, 32), materials.capBand);
  capBand.rotation.x = Math.PI / 2;
  capBand.position.set(0.1, 0.535, 0);
  headGroup.add(capBand);
  const capBrim = ellipsoid(0.28, 0.035, 0.32, materials.cap, 20, 10);
  capBrim.position.set(0.48, 0.54, 0);
  capBrim.rotation.z = -0.08;
  headGroup.add(capBrim);
  const capButton = ellipsoid(0.055, 0.045, 0.055, materials.brass, 12, 8);
  capButton.position.set(0.1, 0.78, 0);
  headGroup.add(capButton);

  // 围巾
  const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.115, 12, 30), scarfMaterial);
  scarfRing.rotation.x = Math.PI / 2;
  scarfRing.position.set(0.84, 4.0, 0);
  bodyGroup.add(scarfRing);
  const scarfKnot = ellipsoid(0.15, 0.15, 0.13, scarfMaterial, 16, 12);
  scarfKnot.position.set(0.8, 3.98, 0.27);
  bodyGroup.add(scarfKnot);

  const ribbonSegments = 30;
  const ribbons = [
    {
      geometry: makeRibbonGeometry(ribbonSegments),
      start: V(0.82, 4.02, 0.31),
      length: 1.95,
      width: 0.32,
      phase: 0.2,
      wave: 1.0,
    },
    {
      geometry: makeRibbonGeometry(ribbonSegments),
      start: V(0.8, 3.92, 0.35),
      length: 1.55,
      width: 0.28,
      phase: 2.0,
      wave: 0.85,
    },
  ];
  for (const ribbon of ribbons) {
    const mesh = new THREE.Mesh(ribbon.geometry, scarfMaterial);
    mesh.frustumCulled = false;
    bodyGroup.add(mesh);
    ribbon.mesh = mesh;
  }

  function updateRibbon(ribbon, time, speedFactor) {
    const positions = ribbon.geometry.attributes.position.array;
    const segments = ribbonSegments;
    const flow = time * (3.2 + speedFactor * 1.5) + ribbon.phase;
    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments;
      const x = ribbon.start.x - t * ribbon.length;
      const y =
        ribbon.start.y +
        t * 0.14 +
        Math.sin(t * 5.2 + flow) * 0.2 * t * ribbon.wave +
        Math.sin(t * 11.0 + flow * 0.7) * 0.04 * t;
      const z =
        ribbon.start.z +
        Math.sin(t * 3.9 + flow * 0.8) * 0.17 * t * ribbon.wave +
        t * 0.08;
      const twist = Math.sin(t * 3.3 + flow * 0.7) * 0.6;
      const halfWidth = ribbon.width * 0.5 * (1 - 0.3 * t);
      const vy = Math.cos(twist) * halfWidth;
      const vz = Math.sin(twist) * halfWidth;
      const index = i * 6;
      positions[index] = x;
      positions[index + 1] = y + vy;
      positions[index + 2] = z + vz;
      positions[index + 3] = x;
      positions[index + 4] = y - vy;
      positions[index + 5] = z - vz;
    }
    ribbon.geometry.attributes.position.needsUpdate = true;
    ribbon.geometry.computeVertexNormals();
  }

  // 腿与脚蹼
  const hipBase = [V(-0.2, 2.55, 0.35), V(-0.2, 2.55, -0.35)];
  const legs = [];
  for (const side of [-1, 1]) {
    const thigh = new THREE.Mesh(unitCylinder, materials.leg);
    const shin = new THREE.Mesh(unitCylinder, materials.leg);
    const knee = ellipsoid(0.12, 0.12, 0.12, materials.leg, 16, 12);
    const ankle = ellipsoid(0.095, 0.095, 0.095, materials.leg, 14, 10);
    const cuff = ellipsoid(0.2, 0.16, 0.17, materials.featherCream, 16, 12);
    root.add(thigh, shin, knee, ankle, cuff);

    const foot = new THREE.Group();
    const footShape = new THREE.Shape();
    footShape.moveTo(-0.07, 0.15);
    footShape.quadraticCurveTo(0.17, 0.2, 0.32, 0.08);
    footShape.quadraticCurveTo(0.38, 0, 0.32, -0.08);
    footShape.quadraticCurveTo(0.17, -0.2, -0.07, -0.15);
    footShape.closePath();
    const webbing = new THREE.Mesh(new THREE.ShapeGeometry(footShape, 16), materials.leg);
    webbing.rotation.x = -Math.PI / 2;
    webbing.position.y = 0.055;
    webbing.material.side = THREE.DoubleSide;
    foot.add(webbing);
    for (let i = -1; i <= 1; i += 1) {
      const toe = cylinderBetween(
        V(0.02, 0.085, i * 0.075),
        V(0.3, 0.07, i * 0.105),
        0.025,
        materials.beakDark,
        6,
      );
      foot.add(toe);
    }
    root.add(foot);

    legs.push({ side, thigh, shin, knee, ankle, cuff, foot });
  }

  // 围巾尾端在身体坐标系里更新；其余动画在根坐标系里。
  function updateLeg(leg, hip, ankleTarget) {
    const target = ankleTarget.clone();
    const delta = new THREE.Vector3().subVectors(target, hip);
    let distance = delta.length();
    const maxReach = LEG_UPPER + LEG_LOWER - 0.002;
    if (distance > maxReach) {
      delta.multiplyScalar(maxReach / distance);
      target.copy(hip).add(delta);
      distance = maxReach;
    }
    const direction = delta.clone().normalize();
    const along = (LEG_UPPER * LEG_UPPER - LEG_LOWER * LEG_LOWER + distance * distance) / (2 * distance);
    const height = Math.sqrt(Math.max(0, LEG_UPPER * LEG_UPPER - along * along));
    // 膝盖朝车头方向弯曲
    const perp = new THREE.Vector3(-direction.y, direction.x, 0);
    if (perp.x < 0) perp.multiplyScalar(-1);
    const kneePosition = hip
      .clone()
      .addScaledVector(direction, along)
      .addScaledVector(perp, height);

    placeCylinder(leg.thigh, hip, kneePosition, 0.11);
    placeCylinder(leg.shin, kneePosition, target, 0.082);
    leg.knee.position.copy(kneePosition);
    leg.ankle.position.copy(target);
    leg.cuff.position.copy(hip);
    leg.foot.position.set(target.x, target.y - 0.14, target.z);
  }

  let wheelAngle = 0;
  let crankAngle = 0;
  let clock = 0;
  let bellEnergy = 0;
  let nightAmount = 0;
  let speedFactor = 0.5;

  function triggerBell() {
    bellEnergy = 1;
  }

  function setNight(amount) {
    nightAmount = amount;
    materials.glass.emissiveIntensity = 0.35 + nightAmount * 2.3;
    headlampBeamMaterial.opacity = nightAmount * 0.13;
    headlampLight.intensity = nightAmount * 6.5;
  }

  function update(dt, speed) {
    clock += dt;
    speedFactor = THREE.MathUtils.clamp(speed / 5.0, 0.2, 1.8);
    wheelAngle += (speed * dt) / WHEEL_RADIUS;
    crankAngle += speed * dt * 1.02;

    rearWheel.rotation.z = -wheelAngle;
    frontWheel.rotation.z = -wheelAngle;
    chainring.rotation.z = -crankAngle;

    const angleRight = -crankAngle;
    const angleLeft = angleRight + Math.PI;
    const pedalPositions = [
      V(CRANK_CENTER.x + Math.cos(angleRight) * CRANK_RADIUS, CRANK_CENTER.y + Math.sin(angleRight) * CRANK_RADIUS, 0.34),
      V(CRANK_CENTER.x + Math.cos(angleLeft) * CRANK_RADIUS, CRANK_CENTER.y + Math.sin(angleLeft) * CRANK_RADIUS, -0.34),
    ];
    for (const pedal of pedals) {
      const position = pedal.side === 1 ? pedalPositions[0] : pedalPositions[1];
      pedal.group.position.copy(position);
    }
    for (const arm of crankArms) {
      const position = arm.side === 1 ? pedalPositions[0] : pedalPositions[1];
      placeCylinder(arm.mesh, V(CRANK_CENTER.x, CRANK_CENTER.y, arm.side * 0.34), position, 0.036);
    }

    const bob = Math.sin(crankAngle * 2) * 0.024;
    bodyGroup.position.y = PELICAN_Y + bob;
    bodyGroup.rotation.z = Math.sin(crankAngle) * 0.012;
    tailGroup.rotation.z = 0.04 + Math.sin(clock * 1.7 + crankAngle) * 0.055;
    tailGroup.rotation.y = Math.sin(clock * 0.9) * 0.04;

    headGroup.rotation.z = -0.025 + Math.sin(crankAngle * 2 + 0.5) * 0.032;
    headGroup.rotation.y = Math.sin(clock * 0.62) * 0.075;
    headGroup.rotation.x = Math.sin(clock * 0.47 + 1.2) * 0.022;

    for (const leg of legs) {
      const hipIndex = leg.side === 1 ? 0 : 1;
      const hip = hipBase[hipIndex].clone();
      hip.y += bob;
      const pedalPosition = leg.side === 1 ? pedalPositions[0] : pedalPositions[1];
      const ankleTarget = V(pedalPosition.x, pedalPosition.y + 0.16, pedalPosition.z);
      updateLeg(leg, hip, ankleTarget);
    }

    for (const ribbon of ribbons) {
      updateRibbon(ribbon, clock, speedFactor);
    }

    fishA.rotation.z = 0.18 + Math.sin(clock * 4.2) * 0.055;
    fishB.rotation.z = -0.32 + Math.sin(clock * 3.7 + 1.4) * 0.06;
    fishA.rotation.x = Math.sin(clock * 2.8) * 0.04;
    fishB.rotation.x = Math.sin(clock * 3.1 + 0.8) * 0.04;

    bellEnergy = Math.max(0, bellEnergy - dt * 2.3);
    const ring = bellEnergy > 0 ? bellEnergy : 0;
    bellGroup.rotation.z = Math.sin(clock * 58) * 0.3 * ring;
    bellGroup.scale.setScalar(1 + Math.sin(clock * 74) * 0.08 * ring);
    const ringProgress = 1 - bellEnergy;
    bellRing.scale.setScalar(1 + ringProgress * 3.6);
    bellRing.material.opacity = bellEnergy * 0.72;
    bellRing.visible = bellEnergy > 0.01;
    bellRing.rotation.z = clock * 0.6;

    // 让车灯在夜晚稍微更醒目
    materials.glass.emissiveIntensity = 0.35 + nightAmount * 2.3 + ring * 0.1;
  }

  markShadows(root);
  headlampBeam.castShadow = false;
  headlampBeam.receiveShadow = false;
  bellRing.castShadow = false;
  bellRing.receiveShadow = false;
  bellRing.visible = false;

  return {
    group: root,
    update,
    triggerBell,
    setNight,
    parts: { bike, bodyGroup, headGroup, rearWheel, frontWheel },
  };
}
