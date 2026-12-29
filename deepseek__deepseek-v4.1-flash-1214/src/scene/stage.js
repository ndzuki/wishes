import * as THREE from 'three';
import {
  TAU,
  spiralPoints,
  petalPoints,
  tubeMesh,
  mesh,
} from './utils.js';

/** 深青色天幕：自定义着色器，避免依赖外部 HDR 贴图。 */
function buildBackdrop() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color('#0b3540') },
      uMid: { value: new THREE.Color('#051a23') },
      uBottom: { value: new THREE.Color('#010406') },
      uGlow: { value: new THREE.Color('#a0652d').multiplyScalar(0.3) },
      uTeal: { value: new THREE.Color('#1a6570') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uBottom;
      uniform vec3 uGlow;
      uniform vec3 uTeal;
      varying vec3 vDir;

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(uBottom, uMid, smoothstep(-0.42, 0.22, h));
        col = mix(col, uTop, smoothstep(0.08, 0.78, h));

        vec3 glowDir = normalize(vec3(-0.12, 0.28, -0.95));
        float angle = acos(clamp(dot(d, glowDir), -1.0, 1.0));
        col += uGlow * exp(-angle * angle * 8.0) * 0.62;

        float horizon = exp(-abs(h + 0.01) * 9.0);
        col += uTeal * horizon * 0.13;

        // 左上角一抹冷光，平衡月轮背后的暖雾。
        vec3 coolDir = normalize(vec3(-0.72, 0.42, -0.3));
        float coolAngle = acos(clamp(dot(d, coolDir), -1.0, 1.0));
        col += vec3(0.015, 0.06, 0.085) * exp(-coolAngle * coolAngle * 3.4);

        // 轻微抖动，压制大面积渐变中的色带。
        col += (hash(gl_FragCoord.xy) - 0.5) * 0.0075;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const backdrop = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 32), material);
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -20;
  return backdrop;
}

function buildHalo(materials, textures) {
  const group = new THREE.Group();
  group.position.set(0.05, 2.08, -2.05);

  // 珐琅背板的柔光外晕。
  const aura = new THREE.Mesh(
    new THREE.PlaneGeometry(8.6, 8.6),
    new THREE.MeshBasicMaterial({
      map: textures.glow,
      color: 0xd59345,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  aura.position.z = -0.16;
  group.add(aura);

  const disc = mesh(
    new THREE.CircleGeometry(2.2, 160),
    materials.haloEnamel,
    { cast: false, receive: false },
  );
  group.add(disc);

  // 两道细内环，让月轮有层层嵌套的实体感。
  for (const [radius, tube, material] of [
    [1.54, 0.013, materials.goldSatin],
    [1.1, 0.008, materials.goldDark],
    [2.07, 0.012, materials.goldSatin],
  ]) {
    const ring = mesh(new THREE.TorusGeometry(radius, tube, 8, 160), material, {
      cast: false,
      receive: false,
    });
    ring.position.z = 0.018;
    group.add(ring);
  }

  // 外框与珠边。
  const outerRing = mesh(
    new THREE.TorusGeometry(2.24, 0.05, 18, 220),
    materials.gold,
    { cast: false, receive: false },
  );
  outerRing.position.z = 0.035;
  group.add(outerRing);

  const outerThin = mesh(
    new THREE.TorusGeometry(2.34, 0.012, 8, 200),
    materials.goldBright,
    { cast: false, receive: false },
  );
  outerThin.position.z = 0.03;
  group.add(outerThin);

  const glowRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.25, 0.014, 8, 200),
    new THREE.MeshBasicMaterial({
      color: 0xffc56d,
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  glowRing.position.z = 0.08;
  group.add(glowRing);

  // 一圈交替大小的珍珠与金珠。
  const beadGeo = new THREE.SphereGeometry(1, 14, 10);
  const pearlInstances = new THREE.InstancedMesh(beadGeo, materials.pearl, 40);
  const goldInstances = new THREE.InstancedMesh(beadGeo, materials.gold, 40);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 80; i += 1) {
    const a = (i / 80) * TAU + Math.PI / 80;
    const isPearl = i % 2 === 0;
    const radius = 2.24;
    dummy.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0.065);
    dummy.rotation.set(0, 0, 0);
    const s = isPearl ? 0.034 : 0.024;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    if (isPearl) pearlInstances.setMatrixAt(i / 2, dummy.matrix);
    else goldInstances.setMatrixAt((i - 1) / 2, dummy.matrix);
  }
  pearlInstances.castShadow = false;
  goldInstances.castShadow = false;
  group.add(pearlInstances, goldInstances);

  // 可缓慢自转的日芒。
  const rays = new THREE.Group();
  rays.position.z = 0.012;
  const rayGeoShort = new THREE.BoxGeometry(0.14, 0.018, 0.024);
  const rayGeoLong = new THREE.BoxGeometry(0.24, 0.022, 0.028);
  const gemGeo = new THREE.OctahedronGeometry(0.04, 0);
  for (let i = 0; i < 56; i += 1) {
    const a = (i / 56) * TAU;
    const long = i % 2 === 0;
    const len = long ? 0.17 : 0.09;
    const ray = mesh(long ? rayGeoLong : rayGeoShort, long ? materials.goldBright : materials.gold, {
      cast: false,
      receive: false,
    });
    const r = 2.34 + len / 2;
    ray.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
    ray.rotation.z = a;
    ray.scale.x = long ? 1 : 0.86;
    rays.add(ray);
    if (i % 4 === 0) {
      const gem = mesh(gemGeo, materials.goldBright, { cast: false, receive: false });
      gem.position.set(Math.cos(a) * (2.52 + len), Math.sin(a) * (2.52 + len), 0);
      gem.rotation.z = a + Math.PI / 4;
      gem.scale.set(0.8, 1.5, 0.7);
      rays.add(gem);
    }
  }
  group.add(rays);

  // 顶端的巴洛克花冠装饰。
  const crest = new THREE.Group();
  crest.position.z = 0.07;

  const scrollCurve = (side) =>
    spiralPoints({
      cx: side * 0.38,
      cy: 2.38,
      rStart: 0.035,
      rEnd: 0.3,
      turns: 1.35,
      phase: side > 0 ? Math.PI * 0.95 : Math.PI * 0.05,
      direction: side,
      segments: 64,
    }).map(([x, y]) => [x, y]);

  for (const side of [-1, 1]) {
    const pts = scrollCurve(side).map(([x, y]) => new THREE.Vector3(x, y, side * 0.008));
    const scroll = tubeMesh(pts, 0.025, materials.gold, {
      tubularSegments: 72,
      radialSegments: 10,
      cast: false,
    });
    crest.add(scroll);
    // 卷草外端的一片金叶。
    const leafPts = petalPoints({
      cx: side * 0.69,
      cy: 2.44,
      angle: side > 0 ? 0.34 : Math.PI - 0.34,
      radius: 0.19,
      width: 0.55,
    }).map(([x, y]) => new THREE.Vector3(x, y, 0.012));
    crest.add(
      tubeMesh(leafPts, 0.02, materials.goldBright, {
        closed: true,
        tubularSegments: 48,
        radialSegments: 8,
        cast: false,
      }),
    );
    const pearl = mesh(new THREE.SphereGeometry(0.045, 18, 12), materials.pearl, {
      cast: false,
      receive: false,
    });
    pearl.position.set(side * 0.84, 2.44, 0.04);
    crest.add(pearl);
  }

  // 中央的三瓣鸢尾花与红宝石。
  for (const [angle, radius, width, tubeRadius, material] of [
    [Math.PI / 2, 0.34, 0.4, 0.03, materials.gold],
    [Math.PI / 2 + 0.62, 0.26, 0.42, 0.024, materials.goldBright],
    [Math.PI / 2 - 0.62, 0.26, 0.42, 0.024, materials.goldBright],
  ]) {
    const pts = petalPoints({ cx: 0, cy: 2.4, angle, radius, width }).map(
      ([x, y]) => new THREE.Vector3(x, y, 0.014),
    );
    crest.add(
      tubeMesh(pts, tubeRadius, material, {
        closed: false,
        tubularSegments: 48,
        radialSegments: 8,
        cast: false,
      }),
    );
  }
  const crestDisc = mesh(new THREE.TorusGeometry(0.145, 0.03, 12, 48), materials.gold, {
    cast: false,
    receive: false,
  });
  crestDisc.position.set(0, 2.4, 0.045);
  crest.add(crestDisc);
  const jewel = mesh(new THREE.SphereGeometry(0.095, 24, 16), materials.ruby, {
    cast: false,
    receive: false,
  });
  jewel.position.set(0, 2.4, 0.065);
  jewel.scale.z = 0.6;
  crest.add(jewel);
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * TAU + Math.PI / 4;
    const dot = mesh(new THREE.SphereGeometry(0.03, 12, 8), materials.pearl, {
      cast: false,
      receive: false,
    });
    dot.position.set(Math.cos(a) * 0.145, 2.4 + Math.sin(a) * 0.145, 0.055);
    crest.add(dot);
  }
  group.add(crest);

  return { group, rays, aura, glowRing, disc };
}

function buildDais(materials, textures) {
  const group = new THREE.Group();

  // 台座主体与台面。
  const body = mesh(new THREE.CylinderGeometry(2.24, 2.46, 0.21, 128, 1, false), materials.enamelDark, {
    cast: false,
    receive: false,
  });
  body.position.y = -0.108;
  group.add(body);

  const top = mesh(new THREE.CircleGeometry(2.29, 160), materials.daisTop, {
    cast: false,
    receive: true,
  });
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.004;
  group.add(top);

  const rims = [
    [2.29, 0.036, 0.015, materials.gold],
    [2.4, 0.02, 0.01, materials.goldSatin],
    [2.45, 0.028, -0.195, materials.gold],
    [2.35, 0.01, -0.12, materials.goldSatin],
  ];
  for (const [radius, tube, y, material] of rims) {
    const rim = mesh(new THREE.TorusGeometry(radius, tube, 16, 220), material, {
      cast: false,
      receive: false,
    });
    rim.rotation.x = Math.PI / 2;
    rim.position.y = y;
    group.add(rim);
  }

  // 台沿的珍珠与金珠。
  const beadGeo = new THREE.SphereGeometry(1, 14, 10);
  const pearls = new THREE.InstancedMesh(beadGeo, materials.pearl, 48);
  const goldBeads = new THREE.InstancedMesh(beadGeo, materials.gold, 48);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 96; i += 1) {
    const a = (i / 96) * TAU + Math.PI / 96;
    const pearl = i % 2 === 0;
    dummy.position.set(Math.cos(a) * 2.265, 0.035, Math.sin(a) * 2.265);
    dummy.rotation.set(0, 0, 0);
    const s = pearl ? 0.027 : 0.018;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    if (pearl) pearls.setMatrixAt(i / 2, dummy.matrix);
    else goldBeads.setMatrixAt((i - 1) / 2, dummy.matrix);
  }
  pearls.castShadow = false;
  goldBeads.castShadow = false;
  group.add(pearls, goldBeads);

  // 侧壁的浮雕金花与竖棱。
  const medallionGeo = new THREE.SphereGeometry(1, 16, 12);
  const medallions = new THREE.InstancedMesh(medallionGeo, materials.gold, 56);
  const ribs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.13, 0.02), materials.goldSatin, 96);
  for (let i = 0; i < 96; i += 1) {
    const a = (i / 96) * TAU;
    dummy.position.set(Math.cos(a) * 2.365, -0.09, Math.sin(a) * 2.365);
    dummy.rotation.set(0, -a + Math.PI / 2, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    ribs.setMatrixAt(i, dummy.matrix);
  }
  for (let i = 0; i < 56; i += 1) {
    const a = (i / 56) * TAU + Math.PI / 56;
    dummy.position.set(Math.cos(a) * 2.385, -0.112, Math.sin(a) * 2.385);
    dummy.rotation.set(0, -a + Math.PI / 2, 0);
    dummy.scale.set(0.035, 0.062, 0.013);
    dummy.updateMatrix();
    medallions.setMatrixAt(i, dummy.matrix);
  }
  medallions.castShadow = false;
  ribs.castShadow = false;
  group.add(medallions, ribs);

  // 台底柔和的接触阴影与环形光。
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(3.3, 96),
    new THREE.MeshBasicMaterial({
      map: textures.shadow,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.205;
  shadow.renderOrder = -4;
  group.add(shadow);

  const underGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(8.5, 8.5),
    new THREE.MeshBasicMaterial({
      map: textures.glow,
      color: 0xc68a3e,
      transparent: true,
      opacity: 0.13,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  underGlow.rotation.x = -Math.PI / 2;
  underGlow.position.y = -0.2;
  underGlow.renderOrder = -3;
  group.add(underGlow);

  // 底部投影到台面的脚灯细环。
  const footGlow = new THREE.Mesh(
    new THREE.TorusGeometry(2.1, 0.012, 6, 200),
    new THREE.MeshBasicMaterial({
      color: 0xffbe63,
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  footGlow.rotation.x = Math.PI / 2;
  footGlow.position.y = -0.2;
  group.add(footGlow);

  return { group, underGlow, shadow };
}

function createStarField({ count, bounds, sizeRange, seed = 1, warmRatio = 0.65 }) {
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const tints = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = bounds.x[0] + rand() * (bounds.x[1] - bounds.x[0]);
    positions[i * 3 + 1] = bounds.y[0] + rand() * (bounds.y[1] - bounds.y[0]);
    positions[i * 3 + 2] = bounds.z[0] + rand() * (bounds.z[1] - bounds.z[0]);
    sizes[i] = sizeRange[0] + Math.pow(rand(), 2.2) * (sizeRange[1] - sizeRange[0]);
    phases[i] = rand() * TAU;
    tints[i] = rand() < warmRatio ? rand() : rand() * 0.15;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aTint', new THREE.BufferAttribute(tints, 1));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uScale: { value: 1800 },
      uWarm: { value: new THREE.Color('#ffd79a').multiplyScalar(1.35) },
      uCool: { value: new THREE.Color('#bfe6ff').multiplyScalar(1.1) },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      attribute float aTint;
      uniform float uTime;
      uniform float uScale;
      varying float vAlpha;
      varying float vTint;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float twinkle = 0.6 + 0.4 * sin(uTime * (0.55 + aTint * 1.1) + aPhase);
        gl_PointSize = clamp(aSize * uScale / max(0.25, -mv.z), 1.0, 18.0);
        vAlpha = twinkle;
        vTint = aTint;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uWarm;
      uniform vec3 uCool;
      varying float vAlpha;
      varying float vTint;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float r = length(p);
        if (r > 0.5) discard;
        float halo = smoothstep(0.5, 0.04, r);
        float core = smoothstep(0.12, 0.0, r);
        vec3 col = mix(uCool, uWarm, vTint) * (0.8 + core * 1.3);
        gl_FragColor = vec4(col, halo * vAlpha);
      }
    `,
  });

  return new THREE.Points(geometry, material);
}

function buildAtmosphere(textures) {
  const group = new THREE.Group();

  const farStars = createStarField({
    count: 460,
    bounds: { x: [-8.5, 8.5], y: [-2, 9], z: [-9, -0.8] },
    sizeRange: [0.014, 0.075],
    seed: 11,
  });
  farStars.frustumCulled = false;
  group.add(farStars);

  const moteGroup = new THREE.Group();
  const motes = createStarField({
    count: 90,
    bounds: { x: [-3.6, 4.3], y: [-0.1, 5.1], z: [-1.2, 2.2] },
    sizeRange: [0.007, 0.03],
    seed: 37,
    warmRatio: 0.82,
  });
  motes.frustumCulled = false;
  moteGroup.add(motes);
  group.add(moteGroup);

  // 不抢主体的柔焦光斑，用来撑开背景的景深。
  const bokeh = new THREE.Group();
  const spots = [
    [-3.5, 4.5, -2.2, 1.5, 0.13],
    [3.7, 4.0, -2.8, 2.0, 0.1],
    [-4.1, 1.5, -1.6, 1.1, 0.11],
    [4.2, 1.9, -1.9, 1.35, 0.1],
    [2.9, 5.4, -3.3, 2.3, 0.08],
    [-2.0, 5.6, -3.0, 1.8, 0.07],
    [1.6, -0.5, 0.2, 1.1, 0.07],
  ];
  for (const [x, y, z, scale, opacity] of spots) {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.glow,
        color: 0xe0a254,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    sprite.position.set(x, y, z);
    sprite.scale.set(scale, scale, 1);
    sprite.userData.baseOpacity = opacity;
    sprite.userData.phase = (x + y) * 0.7;
    bokeh.add(sprite);
  }
  group.add(bokeh);

  return { group, farStars, motes, moteGroup, bokeh };
}

export function buildStage(materials, textures) {
  const group = new THREE.Group();

  const backdrop = buildBackdrop();
  group.add(backdrop);

  const halo = buildHalo(materials, textures);
  group.add(halo.group);

  const dais = buildDais(materials, textures);
  group.add(dais.group);

  const atmosphere = buildAtmosphere(textures);
  group.add(atmosphere.group);

  const update = (time) => {
    halo.rays.rotation.z = time * 0.022;
    halo.aura.material.opacity = 0.19 + 0.025 * Math.sin(time * 0.8);
    halo.group.position.y = 2.08 + Math.sin(time * 0.55) * 0.012;
    halo.group.rotation.y = Math.sin(time * 0.22) * 0.018;

    atmosphere.farStars.rotation.y = time * 0.006;
    atmosphere.moteGroup.rotation.y = time * 0.018;
    atmosphere.moteGroup.position.y = Math.sin(time * 0.35) * 0.08;

    for (const mat of [atmosphere.farStars.material, atmosphere.motes.material]) {
      mat.uniforms.uTime.value = time;
    }
    atmosphere.bokeh.children.forEach((sprite) => {
      sprite.material.opacity =
        sprite.userData.baseOpacity * (0.82 + 0.18 * Math.sin(time * 0.6 + sprite.userData.phase));
    });
    dais.underGlow.material.opacity = 0.12 + 0.015 * Math.sin(time * 0.7);
  };

  const setViewport = (heightPx, pixelRatio, fov) => {
    const scale = (heightPx * pixelRatio) / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2));
    atmosphere.farStars.material.uniforms.uScale.value = scale;
    atmosphere.motes.material.uniforms.uScale.value = scale;
  };

  return { group, halo, dais, atmosphere, update, setViewport };
}
