import * as THREE from 'three';
import {
  TAU,
  clamp,
  createCanvasTexture,
  createGlowTexture,
  createRng,
  createWaterBumpTexture,
  damp,
  ellipsoid,
} from './utils.js';

export const MOODS = [
  {
    id: 'sunset',
    label: '黄昏',
    clock: '18:42',
    weather: '海风 3 级 · 能见度 12 km',
    skyTop: '#304d86',
    skyHorizon: '#ffb37b',
    skyBottom: '#b9645f',
    sun: '#ffd18a',
    sunDir: [-0.7, 0.17, -0.3],
    glowStrength: 1.0,
    sunSize: 4.4,
    glowScale: 34,
    fog: '#f0a37c',
    fogDensity: 0.0066,
    ocean: '#1e6b7c',
    oceanEmissive: '#082c36',
    oceanEmissiveIntensity: 0.18,
    hemiSky: '#ffd3ac',
    hemiGround: '#405c68',
    hemiIntensity: 1.12,
    dirColor: '#ffd0a0',
    dirIntensity: 2.45,
    lightPos: [10, 13, 9],
    exposure: 1.03,
    starOpacity: 0.04,
    night: 0.18,
    cloud: '#fff0df',
    cloudOpacity: 0.72,
    cloudEmissive: 0.24,
    glowOpacity: 0.7,
  },
  {
    id: 'day',
    label: '晴昼',
    clock: '14:20',
    weather: '海风 2 级 · 能见度 20 km',
    skyTop: '#3a8fdd',
    skyHorizon: '#a9e4ff',
    skyBottom: '#6fc3dc',
    sun: '#fff8de',
    sunDir: [0.28, 0.8, 0.2],
    glowStrength: 0.8,
    sunSize: 3.8,
    glowScale: 30,
    fog: '#b8e6f4',
    fogDensity: 0.0048,
    ocean: '#197b9d',
    oceanEmissive: '#0b3b4c',
    oceanEmissiveIntensity: 0.1,
    hemiSky: '#c4e3ff',
    hemiGround: '#6d8b76',
    hemiIntensity: 1.2,
    dirColor: '#fff5dd',
    dirIntensity: 2.95,
    lightPos: [8, 18, 10],
    exposure: 1.0,
    starOpacity: 0,
    night: 0,
    cloud: '#ffffff',
    cloudOpacity: 0.8,
    cloudEmissive: 0.18,
    glowOpacity: 0.55,
  },
  {
    id: 'night',
    label: '星夜',
    clock: '22:10',
    weather: '海风 2 级 · 灯塔已点亮',
    skyTop: '#04081c',
    skyHorizon: '#19265c',
    skyBottom: '#07122c',
    sun: '#dbe7ff',
    sunDir: [-0.28, 0.5, -0.32],
    glowStrength: 0.55,
    sunSize: 2.7,
    glowScale: 14,
    fog: '#0a1430',
    fogDensity: 0.0082,
    ocean: '#0c3054',
    oceanEmissive: '#071a36',
    oceanEmissiveIntensity: 0.28,
    hemiSky: '#5a73bd',
    hemiGround: '#1c2748',
    hemiIntensity: 0.86,
    dirColor: '#bfd0ff',
    dirIntensity: 1.6,
    lightPos: [7, 14, 8],
    exposure: 1.2,
    starOpacity: 0.95,
    night: 1,
    cloud: '#2a3767',
    cloudOpacity: 0.4,
    cloudEmissive: 0.05,
    glowOpacity: 0.35,
  },
];

const COLOR_KEYS = [
  'skyTop',
  'skyHorizon',
  'skyBottom',
  'sun',
  'fog',
  'ocean',
  'oceanEmissive',
  'hemiSky',
  'hemiGround',
  'dirColor',
  'cloud',
];

const NUMBER_KEYS = [
  'glowStrength',
  'sunSize',
  'glowScale',
  'fogDensity',
  'oceanEmissiveIntensity',
  'hemiIntensity',
  'dirIntensity',
  'exposure',
  'starOpacity',
  'night',
  'cloudOpacity',
  'cloudEmissive',
  'glowOpacity',
];

function prepareMood(mood) {
  const prepared = { ...mood, colors: {}, sunDir: new THREE.Vector3(...mood.sunDir).normalize() };
  for (const key of COLOR_KEYS) prepared.colors[key] = new THREE.Color(mood[key]);
  return prepared;
}

export function createAtmosphere(scene, renderer) {
  const rng = createRng(7319);
  const prepared = MOODS.map(prepareMood);
  let targetIndex = 0;
  let target = prepared[0];

  const current = {
    colors: {},
    sunDir: prepared[0].sunDir.clone(),
    numbers: {},
    lightPos: new THREE.Vector3(...prepared[0].lightPos),
  };
  for (const key of COLOR_KEYS) current.colors[key] = prepared[0].colors[key].clone();
  for (const key of NUMBER_KEYS) current.numbers[key] = prepared[0][key];

  // ------------------------------------------------------------------ 天空穹顶

  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    uniforms: {
      topColor: { value: current.colors.skyTop },
      horizonColor: { value: current.colors.skyHorizon },
      bottomColor: { value: current.colors.skyBottom },
      sunColor: { value: current.colors.sun },
      sunDir: { value: current.sunDir },
      glowStrength: { value: current.numbers.glowStrength },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDirection;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldDirection = normalize(worldPosition.xyz - cameraPosition);
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 bottomColor;
      uniform vec3 sunColor;
      uniform vec3 sunDir;
      uniform float glowStrength;
      varying vec3 vWorldDirection;

      void main() {
        vec3 dir = normalize(vWorldDirection);
        float h = dir.y;
        vec3 color = mix(horizonColor, topColor, smoothstep(0.0, 0.55, h));
        color = mix(bottomColor, color, smoothstep(-0.22, 0.04, h));
        float sunDot = max(dot(dir, normalize(sunDir)), 0.0);
        color += sunColor * pow(sunDot, 220.0) * 2.8 * glowStrength;
        color += sunColor * pow(sunDot, 9.0) * 0.32 * glowStrength;
        color = mix(color, horizonColor, exp(-abs(h) * 16.0) * 0.2);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(240, 48, 32), skyMaterial);
  sky.renderOrder = -100;
  sky.frustumCulled = false;
  scene.add(sky);

  // ------------------------------------------------------------------ 星星

  const starCount = 1500;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const starColor = new THREE.Color();
  for (let i = 0; i < starCount; i += 1) {
    const theta = rng() * TAU;
    const phi = Math.acos(1 - rng() * 0.96);
    const radius = 220;
    const x = Math.sin(phi) * Math.cos(theta) * radius;
    const y = Math.cos(phi) * radius;
    const z = Math.sin(phi) * Math.sin(theta) * radius;
    starPositions[i * 3] = x;
    starPositions[i * 3 + 1] = Math.abs(y) + 6;
    starPositions[i * 3 + 2] = z;
    const brightness = 0.55 + rng() * 0.45;
    const tint = rng();
    starColor.setRGB(
      brightness * (tint > 0.8 ? 1.0 : 0.88),
      brightness * 0.94,
      brightness * (tint < 0.25 ? 1.0 : 0.9),
    );
    starColors[i * 3] = starColor.r;
    starColors[i * 3 + 1] = starColor.g;
    starColors[i * 3 + 2] = starColor.b;
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeometry.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  const starMaterial = new THREE.PointsMaterial({
    size: 1.6,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0,
    vertexColors: true,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const stars = new THREE.Points(starGeometry, starMaterial);
  stars.renderOrder = -90;
  scene.add(stars);

  // ------------------------------------------------------------------ 太阳与光晕

  const sunMaterial = new THREE.MeshBasicMaterial({ color: current.colors.sun, fog: false, toneMapped: false });
  const sun = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), sunMaterial);
  sun.scale.setScalar(current.numbers.sunSize);
  sun.renderOrder = -80;
  scene.add(sun);

  const glowTexture = createGlowTexture();
  const sunGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture,
      color: current.colors.sun,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      fog: false,
      toneMapped: false,
    }),
  );
  sunGlow.scale.setScalar(current.numbers.glowScale);
  sunGlow.renderOrder = -79;
  scene.add(sunGlow);

  // ------------------------------------------------------------------ 云

  const cloudMaterial = new THREE.MeshStandardMaterial({
    color: current.colors.cloud,
    emissive: current.colors.cloud,
    emissiveIntensity: current.numbers.cloudEmissive,
    roughness: 1,
    transparent: false,
    depthWrite: true,
    fog: false,
  });
  const cloudGroup = new THREE.Group();
  scene.add(cloudGroup);
  const cloudGeometry = new THREE.SphereGeometry(1, 18, 12);
  for (let i = 0; i < 9; i += 1) {
    const cloud = new THREE.Group();
    const angle = (i / 9) * TAU + rng() * 0.3;
    const radius = 46 + rng() * 36;
    const height = 22 + rng() * 12;
    cloud.position.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
    const puffCount = 4 + Math.floor(rng() * 3);
    for (let j = 0; j < puffCount; j += 1) {
      const puff = new THREE.Mesh(cloudGeometry, cloudMaterial);
      const scale = 1.9 + rng() * 1.9;
      puff.position.set((j - puffCount / 2) * 2.5 + rng() * 1.4, (rng() - 0.5) * 1.1, (rng() - 0.5) * 2.1);
      puff.scale.set(scale * 1.6, scale * 0.66, scale);
      cloud.add(puff);
    }
    cloud.rotation.y = rng() * TAU;
    cloudGroup.add(cloud);
  }

  // ------------------------------------------------------------------ 海鸥

  const gullMaterial = new THREE.MeshBasicMaterial({ color: 0x49515d, toneMapped: true });
  const gullWingGeometry = new THREE.SphereGeometry(1, 14, 8);
  const gulls = [];
  for (let i = 0; i < 6; i += 1) {
    const gull = new THREE.Group();
    const body = new THREE.Mesh(gullWingGeometry, gullMaterial);
    body.scale.set(0.24, 0.07, 0.1);
    gull.add(body);
    const leftWing = new THREE.Group();
    const rightWing = new THREE.Group();
    const leftMesh = new THREE.Mesh(gullWingGeometry, gullMaterial);
    leftMesh.scale.set(0.16, 0.035, 0.62);
    leftMesh.position.z = -0.52;
    const rightMesh = new THREE.Mesh(gullWingGeometry, gullMaterial);
    rightMesh.scale.set(0.16, 0.035, 0.62);
    rightMesh.position.z = 0.52;
    leftWing.add(leftMesh);
    rightWing.add(rightMesh);
    gull.add(leftWing, rightWing);
    gull.userData = {
      radius: 18 + rng() * 14,
      height: 8.5 + rng() * 6,
      speed: 0.18 + rng() * 0.12,
      phase: rng() * TAU,
      flap: 5.2 + rng() * 2.4,
      wingAngle: 0.25 + rng() * 0.2,
      leftWing,
      rightWing,
    };
    gull.scale.setScalar(0.9 + rng() * 0.6);
    scene.add(gull);
    gulls.push(gull);
  }

  // ------------------------------------------------------------------ 海洋

  const waterBump = createWaterBumpTexture(4);
  const oceanMaterial = new THREE.MeshStandardMaterial({
    color: current.colors.ocean,
    roughness: 0.27,
    metalness: 0.2,
    bumpMap: waterBump,
    bumpScale: 0.55,
    emissive: current.colors.oceanEmissive,
    emissiveIntensity: current.numbers.oceanEmissiveIntensity,
  });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(460, 460, 1, 1), oceanMaterial);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -1.55;
  ocean.receiveShadow = false;
  scene.add(ocean);

  const foamMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const foamA = new THREE.Mesh(new THREE.RingGeometry(10.45, 11.15, 128), foamMaterial);
  foamA.rotation.x = -Math.PI / 2;
  foamA.position.y = -1.51;
  scene.add(foamA);
  const foamB = new THREE.Mesh(
    new THREE.RingGeometry(11.4, 11.82, 128),
    foamMaterial.clone(),
  );
  foamB.material.opacity = 0.14;
  foamB.rotation.x = -Math.PI / 2;
  foamB.position.y = -1.5;
  scene.add(foamB);

  // 海面礁石
  const seaRockGeometry = new THREE.DodecahedronGeometry(1, 0);
  const seaRockMaterial = new THREE.MeshStandardMaterial({ color: 0x5e5c63, roughness: 0.98 });
  const seaRocks = [
    { angle: 0.4, radius: 15.5, scale: 1.1 },
    { angle: 1.8, radius: 19, scale: 1.7 },
    { angle: 3.0, radius: 16.5, scale: 0.9 },
    { angle: 4.4, radius: 21, scale: 1.4 },
    { angle: 5.5, radius: 17.2, scale: 1.0 },
  ];
  for (const rock of seaRocks) {
    const mesh = new THREE.Mesh(seaRockGeometry, seaRockMaterial);
    mesh.position.set(
      Math.cos(rock.angle) * rock.radius,
      -1.25,
      Math.sin(rock.angle) * rock.radius,
    );
    mesh.scale.set(rock.scale * 1.3, rock.scale * 0.9, rock.scale);
    mesh.rotation.set(rng() * 1.2, rng() * TAU, rng() * 0.7);
    scene.add(mesh);
  }

  // ------------------------------------------------------------------ 帆船

  function createSailboat(scale = 1) {
    const boat = new THREE.Group();
    const hull = ellipsoid(1.35, 0.36, 0.56, new THREE.MeshStandardMaterial({ color: 0xf3e6cc, roughness: 0.72 }), 22, 14);
    hull.position.y = 0.18;
    boat.add(hull);
    const deck = ellipsoid(1.05, 0.12, 0.44, new THREE.MeshStandardMaterial({ color: 0x9c6a3d, roughness: 0.82 }), 20, 12);
    deck.position.y = 0.46;
    boat.add(deck);
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.065, 3.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x6a462c, roughness: 0.8 }),
    );
    mast.position.set(0.1, 2.0, 0);
    boat.add(mast);
    const sailShape = new THREE.Shape();
    sailShape.moveTo(0, 0);
    sailShape.lineTo(0, 2.7);
    sailShape.lineTo(1.55, 0);
    sailShape.closePath();
    const sail = new THREE.Mesh(
      new THREE.ShapeGeometry(sailShape),
      new THREE.MeshStandardMaterial({ color: 0xfbf0d8, roughness: 0.86, side: THREE.DoubleSide }),
    );
    sail.position.set(0.16, 0.55, 0);
    boat.add(sail);
    const jibShape = new THREE.Shape();
    jibShape.moveTo(0, 0);
    jibShape.lineTo(0, 1.9);
    jibShape.lineTo(-0.95, 0);
    jibShape.closePath();
    const jib = new THREE.Mesh(
      new THREE.ShapeGeometry(jibShape),
      new THREE.MeshStandardMaterial({ color: 0xf4e3c2, roughness: 0.88, side: THREE.DoubleSide }),
    );
    jib.position.set(0.05, 0.6, 0.01);
    boat.add(jib);
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(0.45, 0.22),
      new THREE.MeshStandardMaterial({ color: 0xd65343, side: THREE.DoubleSide, roughness: 0.9 }),
    );
    flag.position.set(0.34, 3.35, 0);
    boat.add(flag);
    boat.scale.setScalar(scale);
    return boat;
  }

  const boats = [
    { group: createSailboat(1.0), angle: 0.8, radius: 27, phase: 0.2, speed: 0.025 },
    { group: createSailboat(0.76), angle: 3.6, radius: 34, phase: 1.8, speed: 0.018 },
  ];
  for (const boat of boats) scene.add(boat.group);

  // ------------------------------------------------------------------ 灯光与雾

  const fog = new THREE.FogExp2(current.colors.fog, current.numbers.fogDensity);
  scene.fog = fog;
  scene.background = null;

  const hemi = new THREE.HemisphereLight(current.colors.hemiSky, current.colors.hemiGround, current.numbers.hemiIntensity);
  scene.add(hemi);

  const sunLight = new THREE.DirectionalLight(current.colors.dirColor, current.numbers.dirIntensity);
  sunLight.position.copy(current.lightPos);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = -16;
  sunLight.shadow.camera.right = 16;
  sunLight.shadow.camera.top = 16;
  sunLight.shadow.camera.bottom = -16;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 70;
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.035;
  sunLight.target.position.set(0, 0, 0);
  scene.add(sunLight);
  scene.add(sunLight.target);

  // ------------------------------------------------------------------ 更新

  function setMood(index) {
    targetIndex = ((index % prepared.length) + prepared.length) % prepared.length;
    target = prepared[targetIndex];
    return target;
  }

  function update(dt, time, speed = 4) {
    const blend = 1 - Math.exp(-dt * 1.55);
    for (const key of COLOR_KEYS) {
      current.colors[key].lerp(target.colors[key], blend);
    }
    for (const key of NUMBER_KEYS) {
      current.numbers[key] = damp(current.numbers[key], target[key], 1.55, dt);
    }
    current.sunDir.lerp(target.sunDir, blend).normalize();
    current.lightPos.lerp(new THREE.Vector3(...target.lightPos), blend);

    skyMaterial.uniforms.glowStrength.value = current.numbers.glowStrength;
    skyMaterial.uniforms.sunDir.value.copy(current.sunDir);
    sunMaterial.color.copy(current.colors.sun);
    sun.position.copy(current.sunDir).multiplyScalar(205);
    sun.scale.setScalar(current.numbers.sunSize);
    sunGlow.position.copy(sun.position);
    sunGlow.material.color.copy(current.colors.sun);
    sunGlow.material.opacity = current.numbers.glowOpacity;
    sunGlow.scale.setScalar(current.numbers.glowScale + Math.sin(time * 0.6) * 0.8);

    starMaterial.opacity = current.numbers.starOpacity;
    stars.visible = current.numbers.starOpacity > 0.01;

    cloudMaterial.color.copy(current.colors.cloud);
    cloudMaterial.emissive.copy(current.colors.cloud);
    cloudMaterial.emissiveIntensity = current.numbers.cloudEmissive;
    cloudGroup.rotation.y += dt * 0.0035;

    oceanMaterial.color.copy(current.colors.ocean);
    oceanMaterial.emissive.copy(current.colors.oceanEmissive);
    oceanMaterial.emissiveIntensity = current.numbers.oceanEmissiveIntensity;
    waterBump.offset.x = (waterBump.offset.x + dt * (0.004 + speed * 0.0012)) % 1;
    waterBump.offset.y = (waterBump.offset.y + dt * (0.003 + speed * 0.0009)) % 1;

    const foamPulse = 1 + Math.sin(time * 1.1) * 0.012;
    foamA.scale.setScalar(foamPulse);
    foamA.material.opacity = 0.2 + Math.sin(time * 1.3) * 0.04;
    foamB.scale.setScalar(1 + Math.sin(time * 0.8 + 1.4) * 0.015);
    foamB.material.opacity = 0.1 + Math.sin(time * 0.9 + 0.8) * 0.025;

    for (const gull of gulls) {
      const data = gull.userData;
      const angle = data.phase + time * data.speed;
      gull.position.set(
        Math.cos(angle) * data.radius,
        data.height + Math.sin(time * 0.8 + data.phase) * 0.55,
        Math.sin(angle) * data.radius,
      );
      gull.rotation.y = -angle - Math.PI / 2;
      const flap = Math.sin(time * data.flap + data.phase) * 0.55;
      data.leftWing.rotation.x = data.wingAngle + flap;
      data.rightWing.rotation.x = -data.wingAngle - flap;
      gull.visible = current.numbers.night < 0.82;
    }

    for (const boat of boats) {
      const angle = boat.angle + time * boat.speed;
      boat.group.position.set(
        Math.cos(angle) * boat.radius,
        -1.5 + Math.sin(time * 1.1 + boat.phase) * 0.14,
        Math.sin(angle) * boat.radius,
      );
      boat.group.rotation.y = -angle - Math.PI / 2;
      boat.group.rotation.z = Math.sin(time * 0.9 + boat.phase) * 0.045;
    }

    hemi.color.copy(current.colors.hemiSky);
    hemi.groundColor.copy(current.colors.hemiGround);
    hemi.intensity = current.numbers.hemiIntensity;
    sunLight.color.copy(current.colors.dirColor);
    sunLight.intensity = current.numbers.dirIntensity;
    sunLight.position.copy(current.lightPos);
    fog.color.copy(current.colors.fog);
    fog.density = current.numbers.fogDensity;
    renderer.toneMappingExposure = current.numbers.exposure;

    return {
      night: current.numbers.night,
      starOpacity: current.numbers.starOpacity,
    };
  }

  return {
    update,
    setMood,
    moods: prepared,
    get targetIndex() {
      return targetIndex;
    },
    get night() {
      return current.numbers.night;
    },
  };
}
