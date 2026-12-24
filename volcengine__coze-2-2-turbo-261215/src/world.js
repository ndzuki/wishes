import {
  THREE,
  material,
  put,
  ball,
  box,
  rod,
  stretch,
  between,
  pick,
  canvasTex,
  glowTexture,
} from "./kit.js";

function flatPlane(width, length, surface, x, y, z) {
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, length), surface);
  plane.position.set(x, y, z);
  plane.rotation.x = -Math.PI / 2;
  plane.castShadow = false;
  plane.receiveShadow = true;
  return plane;
}

function scaleAll(object, value) {
  object.scale.set(value, value, value);
}

function flushInstances(object) {
  object.instanceMatrix.needsUpdate = true;
}

function triSail(width, height) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [0, 0, 0, 0, height, 0, width, height * 0.16, 0],
      3,
    ),
  );
  geometry.setIndex([0, 1, 2]);
  geometry.computeVertexNormals();
  return geometry;
}

function makeOcean() {
  const uniforms = {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color("#277f8c") },
    uShallow: { value: new THREE.Color("#58b9b4") },
    uHorizon: { value: new THREE.Color("#f6cba9") },
  };
  const surface = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorld;
      varying float vCrest;

      void main() {
        vec3 p = position;
        float waveA = sin(p.x * 0.19 + uTime * 0.72) * 0.085;
        float waveB = sin(p.y * 0.27 - uTime * 0.48 + p.x * 0.075) * 0.055;
        float waveC = sin((p.x + p.y) * 0.11 + uTime * 0.34) * 0.04;
        p.z += waveA + waveB + waveC;
        vCrest = waveA + waveB + waveC;
        vec4 world = modelMatrix * vec4(p, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uHorizon;
      varying vec3 vWorld;
      varying float vCrest;

      void main() {
        float shore = smoothstep(-48.0, -12.5, vWorld.x);
        vec3 color = mix(uDeep, uShallow, shore * 0.82);
        float ripple = sin(vWorld.x * 1.45 + vWorld.z * 0.55 + uTime * 1.15);
        ripple *= sin(vWorld.z * 2.15 - vWorld.x * 0.32 - uTime * 0.8);
        float foam = smoothstep(0.72, 0.98, ripple) * (0.18 + shore * 0.32);
        foam += smoothstep(0.09, 0.16, vCrest) * 0.22;
        color = mix(color, vec3(0.91, 0.98, 0.91), foam);

        float glitterA = sin(vWorld.x * 2.7 + vWorld.z * 3.4 + uTime * 1.7);
        float glitterB = sin(vWorld.z * 5.2 - vWorld.x * 1.1 - uTime * 2.1);
        float glitter = pow(max(0.0, glitterA * glitterB), 12.0);
        glitter *= smoothstep(-70.0, -16.0, vWorld.x) * 0.32;
        color += vec3(1.0, 0.79, 0.49) * glitter;

        float viewDist = max(0.0, -vWorld.z);
        float haze = smoothstep(70.0, 185.0, viewDist);
        color = mix(color, uHorizon, haze * 0.82);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const ocean = flatPlane(142, 310, surface, -82, -0.12, -105);
  ocean.receiveShadow = false;
  return { ocean, uniforms };
}

function makeSky() {
  const geometry = new THREE.SphereGeometry(250, 32, 18);
  const surface = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color("#75c4d5") },
      uMiddle: { value: new THREE.Color("#b9dedb") },
      uHorizon: { value: new THREE.Color("#ffd2aa") },
      uSun: { value: new THREE.Color("#fff0bf") },
    },
    vertexShader: `
      varying vec3 vDirection;
      void main() {
        vDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMiddle;
      uniform vec3 uHorizon;
      uniform vec3 uSun;
      varying vec3 vDirection;

      void main() {
        vec3 direction = normalize(vDirection);
        float height = direction.y;
        vec3 color = mix(uHorizon, uMiddle, smoothstep(-0.06, 0.2, height));
        color = mix(color, uTop, smoothstep(0.16, 0.72, height));
        vec3 sunDir = normalize(vec3(-0.43, 0.2, -0.88));
        float sunAmount = max(dot(direction, sunDir), 0.0);
        color += uSun * pow(sunAmount, 42.0) * 0.24;
        color += uSun * pow(sunAmount, 420.0) * 0.8;
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  const sky = new THREE.Mesh(geometry, surface);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  return sky;
}

function makePalm(trunkMat, leafMats, coconutMat) {
  const tree = new THREE.Group();
  const height = between(4.2, 5.7);
  const lean = between(-0.55, 0.55);
  const points = [];
  for (let i = 0; i <= 5; i += 1) {
    const t = i / 5;
    points.push(new THREE.Vector3(lean * t * t, height * t, Math.sin(t * 2.2) * 0.12));
  }
  for (let i = 0; i < 5; i += 1) {
    stretch(
      rod(tree, trunkMat, 0.14 - i * 0.012, 8),
      points[i],
      points[i + 1],
    );
  }
  const top = points[points.length - 1];
  const crown = new THREE.Group();
  crown.position.copy(top);
  tree.add(crown);

  const leafGeo = new THREE.SphereGeometry(1, 9, 5);
  for (let i = 0; i < 8; i += 1) {
    const pivot = new THREE.Group();
    pivot.rotation.y = (i / 8) * Math.PI * 2 + between(-0.15, 0.15);
    pivot.rotation.z = between(-0.08, 0.08);
    crown.add(pivot);
    const leaf = put(
      pivot,
      leafGeo,
      pick(leafMats),
      0,
      between(-0.02, 0.08),
      1.05,
    );
    leaf.scale.set(between(0.19, 0.27), 0.035, between(1.25, 1.65));
    leaf.rotation.x = between(0.12, 0.34);
    leaf.castShadow = true;
  }
  for (let i = 0; i < 3; i += 1) {
    ball(
      crown,
      coconutMat,
      Math.cos(i * 2.1) * 0.18,
      -0.13,
      Math.sin(i * 2.1) * 0.18,
      0.12,
      0.13,
      0.12,
      10,
    );
  }
  return tree;
}

function buildShade(stripeTex, poleMat) {
  const umbrella = new THREE.Group();
  const pole = put(
    umbrella,
    new THREE.CylinderGeometry(0.025, 0.03, 2.25, 8),
    poleMat,
    0,
    1.1,
    0,
  );
  pole.castShadow = false;
  const canopyMat = new THREE.MeshStandardMaterial({
    map: stripeTex,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });
  const canopy = put(
    umbrella,
    new THREE.ConeGeometry(1.15, 0.52, 18, 1, true),
    canopyMat,
    0,
    2.18,
    0,
  );
  canopy.castShadow = true;
  ball(umbrella, poleMat, 0, 2.47, 0, 0.055, 0.055, 0.055, 10);
  const towelMat = material(pick(["#e9d7ac", "#d98568", "#77a6a0"]), {
    roughness: 1,
    side: THREE.DoubleSide,
  });
  const towel = flatPlane(0.85, 1.75, towelMat, 1.45, 0.015, 0.35);
  towel.rotation.z = between(-0.2, 0.2);
  umbrella.add(towel);
  return umbrella;
}

function buildBoat(hullMat, sailMat, mastMat) {
  const boat = new THREE.Group();
  ball(boat, hullMat, 0, 0.08, 0, 0.34, 0.18, 0.95, 14);
  const mast = put(
    boat,
    new THREE.CylinderGeometry(0.022, 0.028, 2.7, 7),
    mastMat,
    0,
    1.35,
    0,
  );
  mast.castShadow = false;
  const mainSail = put(boat, triSail(1.05, 2.15), sailMat, 0.03, 0.38, 0);
  mainSail.castShadow = false;
  const frontSail = put(
    boat,
    triSail(0.62, 1.55),
    sailMat,
    -0.02,
    0.55,
    0.08,
  );
  frontSail.rotation.y = Math.PI;
  frontSail.castShadow = false;
  return boat;
}

function buildLight() {
  const lighthouse = new THREE.Group();
  const stripeTex = canvasTex(64, (context, size) => {
    context.fillStyle = "#f7ead2";
    context.fillRect(0, 0, size, size);
    context.fillStyle = "#d85b46";
    for (let y = 0; y < size; y += 24) {
      context.fillRect(0, y, size, 12);
    }
  });
  stripeTex.wrapS = THREE.RepeatWrapping;
  stripeTex.wrapT = THREE.RepeatWrapping;
  const towerMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.8 });
  const tower = put(
    lighthouse,
    new THREE.CylinderGeometry(0.61, 0.91, 5.7, 20),
    towerMat,
    0,
    2.85,
    0,
  );
  tower.castShadow = true;
  const trim = material("#f4e5c7", { roughness: 0.7 });
  const roofMat = material("#244c52", { roughness: 0.5, metalness: 0.18 });
  put(lighthouse, new THREE.CylinderGeometry(1.0, 1.0, 0.18, 20), trim, 0, 5.72, 0);
  const glass = put(
    lighthouse,
    new THREE.CylinderGeometry(0.54, 0.54, 0.72, 16),
    new THREE.MeshStandardMaterial({
      color: "#ffd88b",
      emissive: "#f3a94d",
      emissiveIntensity: 0.65,
      roughness: 0.25,
    }),
    0,
    6.15,
    0,
  );
  glass.castShadow = false;
  put(lighthouse, new THREE.ConeGeometry(0.72, 0.62, 18), roofMat, 0, 6.82, 0);
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2;
    put(
      lighthouse,
      new THREE.CylinderGeometry(0.025, 0.025, 0.78, 6),
      roofMat,
      Math.cos(angle) * 0.57,
      6.14,
      Math.sin(angle) * 0.57,
    );
  }
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture(),
      color: "#ffd28a",
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  glow.position.set(0, 6.18, 0);
  glow.scale.set(5, 5, 1);
  lighthouse.add(glow);
  return lighthouse;
}

function makeFish(goldMat, finMaterial) {
  const fish = new THREE.Group();
  const body = ball(fish, goldMat, 0, 0, 0, 0.22, 0.16, 0.34, 18);
  body.castShadow = false;
  const tail = put(fish, new THREE.ConeGeometry(0.18, 0.34, 4), finMaterial, 0, 0, 0.4);
  tail.rotation.x = Math.PI / 2;
  tail.scale.x = 1.35;
  tail.castShadow = false;
  const fin = put(fish, new THREE.ConeGeometry(0.09, 0.2, 5), finMaterial, 0, 0.15, -0.02);
  fin.rotation.z = -0.2;
  fin.castShadow = false;
  for (const side of [-1, 1]) {
    const eye = ball(
      fish,
      new THREE.MeshBasicMaterial({ color: "#183c40" }),
      side * 0.177,
      0.045,
      -0.19,
      0.026,
      0.026,
      0.026,
      8,
    );
    eye.castShadow = false;
  }
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.43, 0.018, 6, 30),
    new THREE.MeshBasicMaterial({
      color: "#ffe29a",
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = -0.27;
  fish.add(halo);
  return fish;
}

export function createCoast(scene) {
  const sky = makeSky();
  scene.add(sky);

  const { ocean, uniforms: oceanVars } = makeOcean();
  const oceanClock = oceanVars.uTime;
  scene.add(ocean);

  const sand = material("#eac58f", { roughness: 1 });
  const sandLight = material("#f2d4a2", { roughness: 1 });
  const meadow = material("#91aa78", { roughness: 1 });
  const road = material("#667773", { roughness: 0.96 });
  const cream = material("#f4e7c9", { roughness: 0.82 });
  const wood = material("#f1e4c8", { roughness: 0.9 });
  const woodCap = material("#d7c49f", { roughness: 0.9 });

  scene.add(flatPlane(8.4, 280, sand, -8.55, -0.055, -105));
  scene.add(flatPlane(3.1, 280, sandLight, 5.85, -0.045, -105));
  scene.add(flatPlane(100, 280, meadow, 56, -0.07, -105));

  const roadTexture = canvasTex(256, (context, size) => {
    context.fillStyle = "#f4f4ee";
    context.fillRect(0, 0, size, size);
    for (let i = 0; i < 5200; i += 1) {
      const shade = Math.floor(between(120, 235));
      context.fillStyle = `rgba(${shade}, ${shade}, ${shade}, ${between(0.08, 0.3)})`;
      const radius = between(0.35, 1.35);
      context.beginPath();
      context.arc(between(0, size), between(0, size), radius, 0, Math.PI * 2);
      context.fill();
    }
  });
  roadTexture.wrapS = THREE.RepeatWrapping;
  roadTexture.wrapT = THREE.RepeatWrapping;
  roadTexture.repeat.set(2.2, 30);
  road.map = roadTexture;
  const roadMesh = flatPlane(8.8, 280, road, 0, 0, -105);
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  for (const side of [-1, 1]) {
    box(scene, cream, side * 3.92, 0.014, -105, 0.085, 0.018, 280).castShadow = false;
    box(scene, woodCap, side * 4.43, 0.035, -105, 0.18, 0.09, 280).castShadow = false;
  }

  const movers = [];
  function track(object, span = 200, resetZ = 25, onWrap = null) {
    movers.push({ object, span, resetZ, onWrap });
  }

  const dashGeometry = new THREE.PlaneGeometry(0.14, 2.7);
  for (let i = 0; i < 36; i += 1) {
    const dash = new THREE.Mesh(dashGeometry, cream);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(0, 0.018, 18 - i * 7.4);
    dash.receiveShadow = true;
    scene.add(dash);
    track(dash, 266.4, 25);
  }

  // The timber fence is one draw call per part, not one per slat.
  const dummy = new THREE.Object3D();
  const fenceCount = 46;
  const fenceSpan = fenceCount * 4.2;
  const fenceData = [];
  const fencePosts = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.12, 0.82, 0.12),
    wood,
    fenceCount,
  );
  const fenceCaps = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.11, 0.12, 4),
    woodCap,
    fenceCount,
  );
  const fenceRails = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.075, 0.095, 4.2),
    wood,
    fenceCount * 2,
  );
  fencePosts.castShadow = true;
  fenceCaps.castShadow = true;
  fenceRails.castShadow = false;
  for (const part of [fencePosts, fenceCaps, fenceRails]) {
    part.receiveShadow = true;
    part.frustumCulled = false;
    part.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(part);
  }

  function updateFence(index, z) {
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.position.set(-4.72, 0.41, z - 2.1);
    dummy.matrix.compose(dummy.position, dummy.quaternion, dummy.scale);
    fencePosts.setMatrixAt(index, dummy.matrix);

    dummy.position.set(-4.72, 0.88, z - 2.1);
    dummy.rotation.y = Math.PI / 4;
    dummy.matrix.compose(dummy.position, dummy.quaternion, dummy.scale);
    fenceCaps.setMatrixAt(index, dummy.matrix);

    dummy.rotation.y = 0;
    for (let level = 0; level < 2; level += 1) {
      dummy.position.set(-4.72, level === 0 ? 0.38 : 0.67, z);
      dummy.matrix.compose(dummy.position, dummy.quaternion, dummy.scale);
      fenceRails.setMatrixAt(index * 2 + level, dummy.matrix);
    }
  }

  for (let i = 0; i < fenceCount; i += 1) {
    const z = 18 - i * 4.2;
    fenceData.push({ z });
    updateFence(i, z);
  }
  flushInstances(fencePosts);
  flushInstances(fenceCaps);
  flushInstances(fenceRails);

  // Instanced meadow grass and tiny flowers keep the roadside rich but cheap.
  const grassCount = 430;
  const grassGeo = new THREE.ConeGeometry(0.12, 0.58, 5);
  grassGeo.translate(0, 0.29, 0);
  const grassMat = new THREE.MeshStandardMaterial({ color: "#789469", roughness: 1 });
  const grass = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  grass.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  grass.receiveShadow = true;
  grass.frustumCulled = false;
  scene.add(grass);
  const grassData = [];
  const grassColors = ["#718d63", "#88a373", "#9aae79", "#657f5d"].map((c) => new THREE.Color(c));
  for (let i = 0; i < grassCount; i += 1) {
    const data = {
      x: between(4.75, 23),
      z: between(-185, 24),
      scale: between(0.55, 1.45),
      angle: between(0, Math.PI * 2),
      phase: between(0, Math.PI * 2),
    };
    grassData.push(data);
    grass.setColorAt(i, pick(grassColors));
  }

  const bloomCount = 150;
  const bloomGeo = new THREE.IcosahedronGeometry(0.075, 0);
  const bloomMat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  const blooms = new THREE.InstancedMesh(bloomGeo, bloomMat, bloomCount);
  blooms.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  blooms.frustumCulled = false;
  scene.add(blooms);
  const bloomData = [];
  const bloomColors = ["#f6d270", "#f5eee0", "#e9876d", "#b7cad0"].map((c) => new THREE.Color(c));
  for (let i = 0; i < bloomCount; i += 1) {
    bloomData.push({
      x: between(4.9, 17),
      z: between(-180, 22),
      scale: between(0.7, 1.35),
      y: between(0.22, 0.48),
      phase: between(0, Math.PI * 2),
    });
    blooms.setColorAt(i, pick(bloomColors));
  }

  const trunkMat = material("#987057", { roughness: 1 });
  const leafMats = ["#3f876b", "#4d9370", "#5b9d76"].map((color) =>
    material(color, { roughness: 0.92 }),
  );
  const coconutMat = material("#76543d", { roughness: 1 });
  for (let i = 0; i < 12; i += 1) {
    const palm = makePalm(trunkMat, leafMats, coconutMat);
    palm.position.set(between(8.5, 20), 0, between(-180, 20));
    const scale = between(0.75, 1.22);
    scaleAll(palm, scale);
    palm.rotation.y = between(0, Math.PI * 2);
    scene.add(palm);
    track(palm, 205, 27, (object) => {
      object.position.x = between(8.5, 21);
      const nextScale = between(0.75, 1.25);
      scaleAll(object, nextScale);
    });
  }

  const rockCount = 30;
  const rockMat = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    roughness: 1,
    flatShading: true,
  });
  const rocks = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1, 0),
    rockMat,
    rockCount,
  );
  rocks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  rocks.frustumCulled = false;
  scene.add(rocks);
  const rockData = [];
  const rockColors = ["#bca98c", "#cfb995", "#9f9d8c"].map((color) => new THREE.Color(color));
  for (let i = 0; i < rockCount; i += 1) {
    const left = i % 3 !== 0;
    const base = between(0.16, left ? 0.62 : 0.46);
    const data = {
      x: left ? between(-11.8, -5.1) : between(4.8, 8.2),
      z: between(-175, 22),
      sx: base * between(1, 1.6),
      sy: base * 0.58,
      sz: base * between(0.9, 1.5),
      rx: between(0, 1),
      ry: between(0, Math.PI),
      rz: between(0, 1),
    };
    rockData.push(data);
    rocks.setColorAt(i, pick(rockColors));
  }

  function updateRock(index, data) {
    dummy.position.set(data.x, data.sy * 0.48, data.z);
    dummy.rotation.set(data.rx, data.ry, data.rz);
    dummy.scale.set(data.sx, data.sy, data.sz);
    dummy.matrix.compose(dummy.position, dummy.quaternion, dummy.scale);
    rocks.setMatrixAt(index, dummy.matrix);
  }
  for (let i = 0; i < rockCount; i += 1) updateRock(i, rockData[i]);
  flushInstances(rocks);

  const umbrellaTex = canvasTex(128, (context, size) => {
    const stripes = 8;
    for (let i = 0; i < stripes; i += 1) {
      context.fillStyle = i % 2 === 0 ? "#f7e7c8" : pick(["#d96950", "#4e9694"]);
      context.fillRect((i / stripes) * size, 0, size / stripes + 1, size);
    }
    context.fillStyle = "rgba(63,54,40,.08)";
    context.fillRect(0, 0, size, size);
  });
  const poleMat = material("#f2e4c8", { roughness: 0.65 });
  for (let i = 0; i < 6; i += 1) {
    const umbrella = buildShade(umbrellaTex, poleMat);
    umbrella.position.set(between(-10.8, -6.3), 0, 8 - i * 31 + between(-4, 4));
    umbrella.rotation.y = between(0, Math.PI * 2);
    const scale = between(0.8, 1.08);
    scaleAll(umbrella, scale);
    scene.add(umbrella);
    track(umbrella, 205, 26, (object) => {
      object.position.x = between(-10.8, -6.3);
    });
  }

  const boatHull = material("#f4ead6", { roughness: 0.55 });
  const sailMat = material("#fff2d7", {
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const mastMat = material("#765b48", { roughness: 0.8 });
  const boats = [];
  for (let i = 0; i < 6; i += 1) {
    const boat = buildBoat(boatHull, sailMat, mastMat);
    boat.position.set(between(-65, -17), 0.05, between(-150, -25));
    const scale = between(0.65, 1.3);
    scaleAll(boat, scale);
    boat.rotation.y = between(-0.5, 0.5);
    scene.add(boat);
    track(boat, 190, 30);
    boats.push({ object: boat, phase: between(0, Math.PI * 2) });
  }

  const lighthouse = buildLight();
  lighthouse.position.set(22, 0, -82);
  scaleAll(lighthouse, 1.05);
  scene.add(lighthouse);
  track(lighthouse, 220, 30, (object) => {
    object.position.x = between(19, 27);
  });

  // Distant headlands soften the horizon.
  const hillMats = ["#78958a", "#6f8e86", "#89a294"].map((color) =>
    material(color, { roughness: 1, flatShading: true }),
  );
  for (let i = 0; i < 8; i += 1) {
    const hill = put(
      scene,
      new THREE.DodecahedronGeometry(1, 1),
      pick(hillMats),
      i < 4 ? between(-125, -82) : between(45, 105),
      between(-3, 1),
      between(-190, -145),
    );
    hill.scale.set(between(16, 34), between(6, 15), between(12, 24));
    hill.rotation.y = between(0, Math.PI);
    hill.castShadow = false;
    hill.receiveShadow = false;
  }

  const cloudMat = new THREE.MeshStandardMaterial({
    color: "#ffeeda",
    emissive: "#ffd8bd",
    emissiveIntensity: 0.18,
    roughness: 1,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const clouds = [];
  for (let i = 0; i < 8; i += 1) {
    const cloud = new THREE.Group();
    for (let j = 0; j < 4; j += 1) {
      const puff = ball(
        cloud,
        cloudMat,
        j * 2.1 - 3,
        Math.sin(j * 1.7) * 0.65,
        0,
        between(2.4, 4.2),
        between(1.1, 2.1),
        between(1.4, 2.4),
        14,
      );
      puff.castShadow = false;
      puff.receiveShadow = false;
    }
    cloud.position.set(between(-85, 75), between(19, 34), between(-175, -105));
    scaleAll(cloud, between(0.8, 1.5));
    scene.add(cloud);
    clouds.push({ object: cloud, speed: between(0.08, 0.2) });
  }

  const birdMat = new THREE.MeshBasicMaterial({ color: "#315b60", side: THREE.DoubleSide });
  const birds = [];
  for (let i = 0; i < 7; i += 1) {
    const bird = new THREE.Group();
    const leftWing = put(bird, new THREE.BoxGeometry(0.72, 0.025, 0.13), birdMat, -0.34, 0, 0);
    const rightWing = put(bird, new THREE.BoxGeometry(0.72, 0.025, 0.13), birdMat, 0.34, 0, 0);
    leftWing.castShadow = false;
    rightWing.castShadow = false;
    scene.add(bird);
    birds.push({
      object: bird,
      leftWing,
      rightWing,
      phase: between(0, Math.PI * 2),
      radius: between(8, 18),
      centerX: between(-22, 4),
      centerZ: between(-72, -38),
      height: between(13, 20),
    });
  }

  const moteCount = 130;
  const motePos = new Float32Array(moteCount * 3);
  const moteData = [];
  for (let i = 0; i < moteCount; i += 1) {
    const data = {
      x: between(-5.5, 8),
      y: between(0.3, 5.5),
      z: between(-38, 16),
      drift: between(0.3, 1.1),
      phase: between(0, Math.PI * 2),
    };
    moteData.push(data);
    motePos[i * 3] = data.x;
    motePos[i * 3 + 1] = data.y;
    motePos[i * 3 + 2] = data.z;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({
      color: "#ffe7ad",
      size: 0.065,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    }),
  );
  motes.frustumCulled = false;
  scene.add(motes);

  const goldMat = material("#f3b947", {
    roughness: 0.32,
    metalness: 0.28,
    emissive: "#9a5b10",
    emissiveIntensity: 0.16,
  });
  const finMaterial = material("#ed8b42", { roughness: 0.55 });
  const fishes = [];
  for (let i = 0; i < 7; i += 1) {
    const fish = makeFish(goldMat, finMaterial);
    fish.position.set(between(-2.7, 2.7), 1.35, -12 - i * 19);
    scaleAll(fish, 1.05);
    scene.add(fish);
    fishes.push({
      object: fish,
      x: fish.position.x,
      z: fish.position.z,
      phase: between(0, Math.PI * 2),
    });
  }

  const bursts = [];
  for (let i = 0; i < 4; i += 1) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.025, 6, 30),
      new THREE.MeshBasicMaterial({
        color: "#ffe5a0",
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    ring.visible = false;
    scene.add(ring);
    bursts.push({ object: ring, life: 0 });
  }

  function resetFish(fish, z) {
    fish.z = z;
    fish.x = between(-2.85, 2.85);
    fish.object.position.x = fish.x;
    fish.object.position.z = z;
  }

  function update(dt, speed, distance, time, playerX) {
    oceanClock.value = time;

    const travel = speed * dt;

    for (let i = 0; i < fenceCount; i += 1) {
      const data = fenceData[i];
      data.z += travel;
      if (data.z > 25) data.z -= fenceSpan;
      updateFence(i, data.z);
    }
    flushInstances(fencePosts);
    flushInstances(fenceCaps);
    flushInstances(fenceRails);

    for (let i = 0; i < rockCount; i += 1) {
      const data = rockData[i];
      data.z += travel;
      if (data.z > 26) {
        data.z -= 205;
        data.x = Math.random() < 0.7 ? between(-11.8, -5.1) : between(4.8, 8.2);
      }
      updateRock(i, data);
    }
    flushInstances(rocks);

    for (const mover of movers) {
      mover.object.position.z += travel;
      if (mover.object.position.z > mover.resetZ) {
        mover.object.position.z -= mover.span;
        if (mover.onWrap) mover.onWrap(mover.object);
      }
    }

    for (let i = 0; i < grassCount; i += 1) {
      const data = grassData[i];
      data.z += travel;
      if (data.z > 25) data.z -= 208;
      dummy.position.set(data.x, 0, data.z);
      dummy.rotation.set(0, data.angle, Math.sin(time * 1.5 + data.phase) * 0.035);
      scaleAll(dummy, data.scale);
      dummy.matrix.compose(dummy.position, dummy.quaternion, dummy.scale);
      grass.setMatrixAt(i, dummy.matrix);
    }
    flushInstances(grass);

    for (let i = 0; i < bloomCount; i += 1) {
      const data = bloomData[i];
      data.z += travel;
      if (data.z > 25) data.z -= 205;
      dummy.position.set(data.x, data.y * data.scale, data.z);
      dummy.rotation.set(time * 0.2 + data.phase, data.phase, 0);
      scaleAll(dummy, data.scale);
      dummy.matrix.compose(dummy.position, dummy.quaternion, dummy.scale);
      blooms.setMatrixAt(i, dummy.matrix);
    }
    flushInstances(blooms);

    for (const boat of boats) {
      boat.object.position.y = 0.02 + Math.sin(time * 1.1 + boat.phase) * 0.055;
      boat.object.rotation.z = Math.sin(time * 0.8 + boat.phase) * 0.035;
    }
    for (const cloud of clouds) {
      cloud.object.position.x += cloud.speed * dt;
      if (cloud.object.position.x > 105) cloud.object.position.x = -105;
    }

    for (const bird of birds) {
      const angle = time * 0.13 + bird.phase;
      bird.object.position.set(
        bird.centerX + Math.cos(angle) * bird.radius,
        bird.height + Math.sin(time * 0.7 + bird.phase) * 1.1,
        bird.centerZ + Math.sin(angle) * bird.radius * 0.55,
      );
      bird.object.rotation.y = -angle;
      const flap = Math.sin(time * 4.8 + bird.phase) * 0.38;
      bird.leftWing.rotation.z = flap;
      bird.rightWing.rotation.z = -flap;
    }

    for (let i = 0; i < moteCount; i += 1) {
      const data = moteData[i];
      data.z += travel * 0.32;
      data.x += Math.sin(time * 0.7 + data.phase) * dt * 0.06;
      if (data.z > 18) {
        data.z = -42;
        data.x = between(-5.5, 8);
      }
      motePos[i * 3] = data.x;
      motePos[i * 3 + 1] = data.y + Math.sin(time + data.phase) * 0.08;
      motePos[i * 3 + 2] = data.z;
    }
    moteGeo.attributes.position.needsUpdate = true;

    let collected = 0;
    for (const fish of fishes) {
      const previousZ = fish.z;
      fish.z += travel;
      if (fish.z > 15) {
        const furthest = Math.min(...fishes.map((item) => item.z));
        resetFish(fish, furthest - between(17, 21));
      }
      fish.object.position.z = fish.z;
      fish.object.position.y = 1.34 + Math.sin(time * 2.1 + fish.phase) * 0.11;
      fish.object.rotation.y = Math.sin(time * 1.7 + fish.phase) * 0.55;
      fish.object.rotation.z = Math.sin(time * 1.4 + fish.phase) * 0.08;

      const crossed = previousZ < 1.15 && fish.z > -1.15;
      if (crossed && Math.abs(fish.x - playerX) < 0.92) {
        collected += 1;
        let burst = bursts.find((item) => item.life <= 0);
        if (burst) {
          burst.life = 0.62;
          burst.object.visible = true;
          burst.object.position.set(fish.x, fish.object.position.y, 0.1);
          scaleAll(burst.object, 0.45);
          burst.object.material.opacity = 0.9;
        }
        const furthest = Math.min(...fishes.map((item) => item.z));
        resetFish(fish, furthest - between(17, 21));
      }
    }

    for (const burst of bursts) {
      if (burst.life <= 0) continue;
      burst.life -= dt;
      const progress = 1 - Math.max(0, burst.life) / 0.62;
      scaleAll(burst.object, 0.45 + progress * 2.1);
      burst.object.material.opacity = (1 - progress) * 0.85;
      burst.object.rotation.z = progress * 0.8;
      if (burst.life <= 0) burst.object.visible = false;
    }

    return collected;
  }

  return { update };
}
