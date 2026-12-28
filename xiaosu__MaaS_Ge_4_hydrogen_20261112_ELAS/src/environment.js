import * as THREE from 'three';

/**
 * 构建无限循环的海滨木栈道长堤（Coastal Boardwalk）+ 动态海浪 + 暖光路灯 + 远景帆船与海鸥
 * 采用分段循环跑道（Segment Loop）：角色停在 Z ≈ 0 附近，栈道、护栏、灯柱、远景小舟按速度向 -Z 滚动并无缝回绕
 */
export function buildCoastalBoardwalk(scene) {
  const envGroup = new THREE.Group();
  scene.add(envGroup);

  // 1. 程序化天空穹顶（Gradient Sky + Sun Disc）
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(0x1f3b68) },
    uHorizonColor: { value: new THREE.Color(0xf6a972) },
    uSunColor: { value: new THREE.Color(0xffe7b8) },
    uSunDir: { value: new THREE.Vector3(-0.55, 0.24, 0.80).normalize() },
  };

  const skyGeo = new THREE.SphereGeometry(260, 32, 24);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.52));

        float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
        // 太阳外晕
        col += uSunColor * pow(sunAmt, 14.0) * 0.42;
        // 太阳本体柔和边缘
        col += uSunColor * smoothstep(0.9965, 0.9992, sunAmt) * 1.45;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  envGroup.add(skyDome);

  // 2. 动态波光海面（带日落太阳高光反射）
  const oceanUniforms = {
    uTime: { value: 0 },
    uDeepColor: { value: new THREE.Color(0x11455d) },
    uShallowColor: { value: new THREE.Color(0x287c8a) },
    uSunColor: { value: new THREE.Color(0xffcfa0) },
    uSunDir: skyUniforms.uSunDir,
  };

  const oceanGeo = new THREE.PlaneGeometry(340, 340, 96, 96);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.ShaderMaterial({
    uniforms: oceanUniforms,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec3 pos = position;
        float w1 = sin(pos.x * 0.18 + uTime * 1.4) * cos(pos.z * 0.14 + uTime * 1.1) * 0.16;
        float w2 = sin(pos.x * 0.42 - uTime * 1.9 + pos.z * 0.25) * 0.07;
        pos.y += w1 + w2;
        vWave = w1 + w2;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;
      varying float vWave;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        // 近似波面法线
        float nx = cos(vWorldPos.x * 0.35 + uTime * 1.6) * 0.12 + sin(vWorldPos.z * 0.28 - uTime * 1.2) * 0.08;
        float nz = sin(vWorldPos.z * 0.33 + uTime * 1.3) * 0.12;
        vec3 normal = normalize(vec3(nx, 1.0, nz));

        float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.2);
        vec3 baseCol = mix(uDeepColor, uShallowColor, clamp(vWave * 2.5 + 0.5, 0.0, 1.0));
        baseCol = mix(baseCol, uSunColor * 0.7, fresnel * 0.55);

        vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(dot(normal, halfVec), 0.0), 120.0);
        vec3 col = baseCol + uSunColor * spec * 1.8;

        // 远景大气雾化
        float dist = length(vWorldPos.xz);
        float fogFactor = smoothstep(55.0, 165.0, dist);
        col = mix(col, uSunColor * 0.65 + uShallowColor * 0.35, fogFactor);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.set(-36, -1.15, 0);
  envGroup.add(ocean);

  // 3. 海岸沙滩与礁石边缘（在栈道右侧）
  const sandMat = new THREE.MeshStandardMaterial({
    color: 0xd9be93,
    roughness: 0.94,
    metalness: 0.0,
  });
  const sandShore = new THREE.Mesh(new THREE.PlaneGeometry(180, 320), sandMat);
  sandShore.rotation.x = -Math.PI / 2;
  sandShore.position.set(91, -0.78, 0);
  sandShore.receiveShadow = true;
  envGroup.add(sandShore);

  // 4. 循环木栈道长堤（共 18 段，每段长 8m，总长 144m）
  const segLen = 8.0;
  const segCount = 18;
  const totalLen = segLen * segCount;
  const trackWidth = 4.6;

  const matWoodA = new THREE.MeshStandardMaterial({ color: 0x9c724c, roughness: 0.86, metalness: 0.02 });
  const matWoodB = new THREE.MeshStandardMaterial({ color: 0x87603e, roughness: 0.88, metalness: 0.02 });
  const matBeam = new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.90, metalness: 0.03 });
  const matPost = new THREE.MeshStandardMaterial({ color: 0xebe4d6, roughness: 0.62, metalness: 0.08 });
  const matRope = new THREE.MeshStandardMaterial({ color: 0xc2a373, roughness: 0.92 });
  const matLampIron = new THREE.MeshStandardMaterial({ color: 0x26323b, roughness: 0.42, metalness: 0.72 });
  const matLampGlow = new THREE.MeshStandardMaterial({
    color: 0xffe4a8,
    emissive: 0xffb347,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const matStone = new THREE.MeshStandardMaterial({ color: 0x6f7578, roughness: 0.92 });
  const matGrass = new THREE.MeshStandardMaterial({ color: 0x5a7e4a, roughness: 0.88 });

  const segments = [];
  const lampGlowMaterials = [matLampGlow];
  const lampLights = [];

  for (let s = 0; s < segCount; s++) {
    const seg = new THREE.Group();
    seg.position.z = (s - segCount / 2) * segLen;

    // 栈道纵梁
    for (const bx of [-2.05, 0, 2.05]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, segLen + 0.02), matBeam);
      beam.position.set(bx, -0.14, 0);
      beam.receiveShadow = true;
      seg.add(beam);
    }

    // 下方木桩（伸入海水/沙滩）
    for (const px of [-2.05, 2.05]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 1.5, 10), matBeam);
      piling.position.set(px, -0.82, 0);
      seg.add(piling);
    }

    // 横向木板（每段 16 块，交替色差形成真实木栈道节奏感）
    const plankCount = 16;
    const plankStep = segLen / plankCount;
    for (let p = 0; p < plankCount; p++) {
      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(trackWidth, 0.08, plankStep - 0.035),
        (p + s) % 3 === 0 ? matWoodB : matWoodA
      );
      plank.position.set(0, -0.04, -segLen / 2 + plankStep * (p + 0.5));
      plank.receiveShadow = true;
      seg.add(plank);
    }

    // 左侧临海白色木柱与麻绳护栏
    for (const pz of [-segLen / 4, segLen / 4]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.84, 0.11), matPost);
      post.position.set(-trackWidth / 2 + 0.12, 0.40, pz);
      post.castShadow = true;
      post.receiveShadow = true;
      seg.add(post);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.14), matPost);
      cap.position.set(-trackWidth / 2 + 0.12, 0.83, pz);
      seg.add(cap);
    }

    // 护栏横梁与下垂麻绳
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, segLen), matPost);
    railTop.position.set(-trackWidth / 2 + 0.12, 0.72, 0);
    railTop.castShadow = true;
    seg.add(railTop);

    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, segLen, 8).rotateX(Math.PI / 2), matRope);
    rope.position.set(-trackWidth / 2 + 0.12, 0.40, 0);
    seg.add(rope);

    // 右侧装饰：每隔 2 段立一盏暖光海岸复古路灯 + 礁石/海草簇
    if (s % 2 === 0) {
      const lampPost = new THREE.Group();
      lampPost.position.set(trackWidth / 2 - 0.18, 0, 0);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.35, 10), matLampIron);
      base.position.y = 0.17;
      base.castShadow = true;
      lampPost.add(base);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.055, 2.75, 10), matLampIron);
      pole.position.y = 1.55;
      pole.castShadow = true;
      lampPost.add(pole);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.045, 0.045), matLampIron);
      arm.position.set(-0.20, 2.86, 0);
      lampPost.add(arm);

      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.24, 8), matLampGlow);
      lantern.position.set(-0.40, 2.72, 0);
      lampPost.add(lantern);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.10, 8), matLampIron);
      roof.position.set(-0.40, 2.88, 0);
      lampPost.add(roof);

      // 少量真实点光源（仅保留 3 盏动态光源保证性能与画面通透）
      if (s % 6 === 0) {
        const pt = new THREE.PointLight(0xffb866, 2.2, 12, 1.8);
        pt.position.set(-0.40, 2.60, 0);
        lampPost.add(pt);
        lampLights.push(pt);
      }

      seg.add(lampPost);
    } else {
      // 右侧沙滩低矮木凳或海边礁石与海草
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 + (s % 3) * 0.14, 1), matStone);
      rock.position.set(trackWidth / 2 + 1.4 + (s % 2) * 0.6, -0.58, 0.8);
      rock.scale.set(1.3, 0.72, 1.1);
      rock.rotation.y = s * 1.1;
      rock.receiveShadow = true;
      seg.add(rock);

      for (let g = 0; g < 4; g++) {
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.55, 5), matGrass);
        blade.position.set(trackWidth / 2 + 0.8 + g * 0.15, -0.52, -1.2 + (g % 2) * 0.25);
        blade.rotation.z = -0.15 + g * 0.1;
        blade.rotation.x = 0.08 * (g - 1.5);
        seg.add(blade);
      }
    }

    envGroup.add(seg);
    segments.push(seg);
  }

  // 5. 远景海面上的三艘小帆船（随时间轻柔摇曳）
  const sailboats = [];
  const matSail = new THREE.MeshStandardMaterial({ color: 0xfbf6ee, roughness: 0.65, side: THREE.DoubleSide });
  const matHull = new THREE.MeshStandardMaterial({ color: 0x355c7d, roughness: 0.6 });

  const boatConfigs = [
    { x: -28, z: 32, scale: 1.1 },
    { x: -46, z: -18, scale: 0.85 },
    { x: -64, z: 54, scale: 1.3 },
  ];

  for (const cfg of boatConfigs) {
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.ConeGeometry(0.65, 2.6, 6), matHull);
    hull.rotation.x = Math.PI / 2;
    hull.scale.set(1, 1, 0.45);
    boat.add(hull);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 2.8, 6), matPost);
    mast.position.y = 1.4;
    boat.add(mast);

    const sailShape = new THREE.BufferGeometry();
    const verts = new Float32Array([0, 0.35, 0, 0, 2.7, 0, 0, 0.45, -1.35]);
    sailShape.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    sailShape.computeVertexNormals();
    const sail = new THREE.Mesh(sailShape, matSail);
    boat.add(sail);

    boat.position.set(cfg.x, -0.92, cfg.z);
    const s = cfg.scale;
    boat.scale.set(s, s, s);
    envGroup.add(boat);
    sailboats.push(boat);
  }

  // 6. 远空滑翔的剪影海鸥群
  const gulls = [];
  const matGull = new THREE.MeshStandardMaterial({ color: 0xfff4e6, roughness: 0.7 });
  for (let i = 0; i < 6; i++) {
    const gull = new THREE.Group();
    const leftW = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.02, 0.14), matGull);
    leftW.position.x = -0.22;
    const rightW = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.02, 0.14), matGull);
    rightW.position.x = 0.22;
    gull.add(leftW, rightW);
    gull.position.set(-14 - i * 6, 8 + (i % 3) * 2.5, 24 - i * 11);
    envGroup.add(gull);
    gulls.push({ group: gull, leftW, rightW, phase: i * 1.15, basePos: gull.position.clone() });
  }

  // 7. 氛围预设（黄金日落 / 清晨薄雾 / 蓝调暮色）
  const presets = {
    golden: {
      topColor: 0x203b66,
      skyHorizonTint: 0xf4a068,
      sunColor: 0xffe4b3,
      deepOcean: 0x12475f,
      shallowOcean: 0x2d7e8d,
      sunDir: new THREE.Vector3(-0.58, 0.20, 0.79).normalize(),
      fogColor: 0xd99672,
      fogDensity: 0.0115,
      lampIntensity: 2.0,
      lampEmissive: 1.4,
    },
    morning: {
      topColor: 0x4b87b8,
      skyHorizonTint: 0xdcebf2,
      sunColor: 0xfff6e0,
      deepOcean: 0x1b637d,
      shallowOcean: 0x4aa3b0,
      sunDir: new THREE.Vector3(-0.42, 0.45, 0.78).normalize(),
      fogColor: 0xcbe0eb,
      fogDensity: 0.010,
      lampIntensity: 0.3,
      lampEmissive: 0.25,
    },
    dusk: {
      topColor: 0x0d1730,
      skyHorizonTint: 0x5c4d7d,
      sunColor: 0xff9f7c,
      deepOcean: 0x092036,
      shallowOcean: 0x1d4363,
      sunDir: new THREE.Vector3(-0.65, 0.07, 0.75).normalize(),
      fogColor: 0x3b3556,
      fogDensity: 0.0135,
      lampIntensity: 4.5,
      lampEmissive: 2.6,
    },
  };

  function applyAtmosphere(mode) {
    const p = presets[mode] || presets.golden;
    skyUniforms.uTopColor.value.setHex(p.topColor);
    skyUniforms.uHorizonColor.value.setHex(p.skyHorizonTint);
    skyUniforms.uSunColor.value.setHex(p.sunColor);
    skyUniforms.uSunDir.value.copy(p.sunDir);
    oceanUniforms.uDeepColor.value.setHex(p.deepOcean);
    oceanUniforms.uShallowColor.value.setHex(p.shallowOcean);
    oceanUniforms.uSunColor.value.setHex(p.sunColor);
    scene.fog = new THREE.FogExp2(p.fogColor, p.fogDensity);
    for (const l of lampLights) l.intensity = p.lampIntensity;
    for (const m of lampGlowMaterials) m.emissiveIntensity = p.lampEmissive;
    return p;
  }

  function update(dt, elapsed, travelSpeed) {
    oceanUniforms.uTime.value = elapsed;

    // 栈道向 -Z 滚动并无缝回绕
    const halfLen = totalLen / 2;
    for (const seg of segments) {
      seg.position.z -= travelSpeed * dt;
      if (seg.position.z < -halfLen) {
        seg.position.z += totalLen;
      }
    }

    // 帆船随海浪轻晃
    for (let i = 0; i < sailboats.length; i++) {
      const b = sailboats[i];
      b.rotation.z = Math.sin(elapsed * 1.1 + i * 1.7) * 0.05;
      b.position.y = -0.92 + Math.sin(elapsed * 1.5 + i) * 0.06;
    }

    // 海鸥扇翅滑翔
    for (const g of gulls) {
      const flap = Math.sin(elapsed * 4.5 + g.phase) * 0.35;
      g.leftW.rotation.z = flap;
      g.rightW.rotation.z = -flap;
      g.group.position.y = g.basePos.y + Math.sin(elapsed * 1.2 + g.phase) * 0.45;
      g.group.position.z = g.basePos.z + Math.sin(elapsed * 0.25 + g.phase) * 6.0;
    }
  }

  return {
    envGroup,
    applyAtmosphere,
    update,
  };
}
