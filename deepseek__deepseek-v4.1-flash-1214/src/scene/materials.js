import * as THREE from 'three';

/** 生成只给金属和瓷器「照镜子」用的高动态摄影棚环境。 */
export function createEnvironmentTexture(renderer) {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#03090d');

  const panel = (w, h, pos, target, rgb, intensity = 1) => {
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color().setRGB(rgb[0] * intensity, rgb[1] * intensity, rgb[2] * intensity),
      side: THREE.DoubleSide,
      toneMapped: false,
      fog: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    mesh.position.set(...pos);
    mesh.lookAt(new THREE.Vector3(...target));
    envScene.add(mesh);
  };

  // 主光：右上方一大块暖色柔光箱。
  panel(7, 10, [6, 7, 5], [0, 2, 0], [1.0, 0.82, 0.62], 4.4);
  // 正前方的柔和补光，让白色瓷器不至于死黑。
  panel(9, 6, [1, 3, 9], [0, 2, 0], [0.82, 0.92, 1.0], 1.1);
  // 冷青色侧条，给金属边缘镶一圈冷光。
  panel(2.8, 11, [-8, 3, 2], [0, 2, 0], [0.16, 0.56, 0.9], 4.4);
  // 顶部窄条，制造鎏金高光。
  panel(2.2, 8, [0, 10, 0], [0, 2, 0], [1.0, 0.9, 0.72], 6.6);
  // 背后逆光暖条。
  panel(1.4, 8, [2, 5, -7], [0, 2, 0], [1.0, 0.72, 0.4], 8);
  // 背后冷色窄条。
  panel(1.0, 8, [-3.2, 6, -5], [0, 2, 0], [0.45, 0.8, 1.0], 9.5);
  // 背后的青蓝天幕，让白色釉面也带上冷调反光。
  panel(12, 6, [0, 5, -9], [0, 2, 0], [0.14, 0.44, 0.62], 1.5);
  // 台面反射的琥珀色地面光。
  panel(11, 2.6, [0, -4, 2], [0, 2, 0], [1.0, 0.6, 0.28], 1.25);
  // 两点针尖般的白热高光。
  panel(0.55, 3.6, [4.5, 3.4, -2], [0, 2, 0], [1.0, 0.94, 0.84], 13);
  panel(0.5, 2.4, [-4.5, 4.5, 4], [0, 2, 0], [1.0, 0.78, 0.5], 7);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(envScene, 0.035, 0.1, 100);
  pmrem.dispose();
  envScene.traverse((obj) => {
    if (obj.isMesh) {
      obj.geometry.dispose();
      obj.material.dispose();
    }
  });
  return target.texture;
}

export function createMaterials(textures, envMap) {
  const P = (params) => new THREE.MeshPhysicalMaterial({ envMap, ...params });

  return {
    gold: P({
      color: 0xdba850,
      metalness: 1,
      roughness: 0.19,
      clearcoat: 0.35,
      clearcoatRoughness: 0.16,
      envMapIntensity: 1.45,
    }),
    goldBright: P({
      color: 0xf0c878,
      metalness: 1,
      roughness: 0.1,
      clearcoat: 0.4,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.65,
      emissive: 0x2e1a05,
      emissiveIntensity: 0.22,
    }),
    goldSatin: P({
      color: 0xc08a3d,
      metalness: 0.95,
      roughness: 0.35,
      clearcoat: 0.25,
      clearcoatRoughness: 0.3,
      envMapIntensity: 1.2,
    }),
    goldDark: P({
      color: 0x7c5124,
      metalness: 0.92,
      roughness: 0.44,
      envMapIntensity: 0.9,
    }),
    bronze: P({
      color: 0x694423,
      metalness: 0.88,
      roughness: 0.4,
      envMapIntensity: 0.85,
    }),
    porcelain: P({
      color: 0xf2e7d2,
      metalness: 0,
      roughness: 0.28,
      clearcoat: 0.85,
      clearcoatRoughness: 0.18,
      sheen: 0.8,
      sheenColor: new THREE.Color(0xffd8a3),
      sheenRoughness: 0.45,
      envMapIntensity: 0.58,
    }),
    feather: P({
      color: 0xf1e2c9,
      metalness: 0,
      roughness: 0.46,
      clearcoat: 0.34,
      clearcoatRoughness: 0.38,
      sheen: 1,
      sheenColor: new THREE.Color(0xffd0a0),
      sheenRoughness: 0.5,
      envMapIntensity: 0.47,
    }),
    beak: P({
      color: 0xd79b42,
      metalness: 0.55,
      roughness: 0.24,
      clearcoat: 0.72,
      clearcoatRoughness: 0.18,
      envMapIntensity: 1.08,
    }),
    beakDeep: P({
      color: 0xb2752a,
      metalness: 0.62,
      roughness: 0.3,
      clearcoat: 0.55,
      clearcoatRoughness: 0.25,
      envMapIntensity: 0.95,
    }),
    pouch: P({
      color: 0xd08533,
      metalness: 0.3,
      roughness: 0.37,
      clearcoat: 0.45,
      clearcoatRoughness: 0.35,
      sheen: 1,
      sheenColor: new THREE.Color(0xffc06a),
      sheenRoughness: 0.35,
      envMapIntensity: 0.9,
      side: THREE.DoubleSide,
    }),
    enamel: P({
      color: 0x07343b,
      metalness: 0.62,
      roughness: 0.15,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.3,
    }),
    enamelDark: P({
      color: 0x03171c,
      metalness: 0.62,
      roughness: 0.2,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.05,
    }),
    cream: P({
      color: 0xebdfc8,
      metalness: 0.05,
      roughness: 0.24,
      clearcoat: 0.82,
      clearcoatRoughness: 0.16,
      sheen: 0.35,
      sheenColor: new THREE.Color(0xffe1b5),
      envMapIntensity: 0.82,
    }),
    rubber: P({
      color: 0x07090b,
      metalness: 0,
      roughness: 0.78,
      clearcoat: 0.16,
      clearcoatRoughness: 0.6,
      envMapIntensity: 0.42,
    }),
    leather: P({
      color: 0x3b130c,
      metalness: 0,
      roughness: 0.48,
      clearcoat: 0.42,
      clearcoatRoughness: 0.36,
      sheen: 0.8,
      sheenColor: new THREE.Color(0xa84626),
      envMapIntensity: 0.55,
    }),
    leatherLight: P({
      color: 0x6e2b19,
      metalness: 0,
      roughness: 0.44,
      clearcoat: 0.42,
      clearcoatRoughness: 0.34,
      sheen: 0.7,
      sheenColor: new THREE.Color(0xd17446),
      envMapIntensity: 0.55,
    }),
    eye: P({
      color: 0x020304,
      metalness: 0,
      roughness: 0.05,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.2,
    }),
    eyeGlint: P({
      color: 0xffffff,
      metalness: 0,
      roughness: 0.08,
      clearcoat: 1,
      emissive: 0xfff5e0,
      emissiveIntensity: 1.2,
      envMapIntensity: 1.2,
    }),
    ruby: P({
      color: 0x8f1122,
      metalness: 0.1,
      roughness: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      emissive: 0x4a0410,
      emissiveIntensity: 0.85,
      envMapIntensity: 1.3,
    }),
    pearl: P({
      color: 0xf6ecdb,
      metalness: 0.12,
      roughness: 0.14,
      clearcoat: 1,
      clearcoatRoughness: 0.07,
      iridescence: 0.7,
      iridescenceIOR: 1.35,
      iridescenceThicknessRange: [120, 380],
      envMapIntensity: 1.05,
    }),
    scarf: P({
      map: textures.scarf,
      color: 0xffffff,
      metalness: 0.12,
      roughness: 0.48,
      clearcoat: 0.28,
      clearcoatRoughness: 0.4,
      sheen: 1,
      sheenColor: new THREE.Color(0xffd38a),
      sheenRoughness: 0.35,
      envMapIntensity: 0.62,
      side: THREE.DoubleSide,
    }),
    lanternGlass: P({
      color: 0xffad4a,
      metalness: 0,
      roughness: 0.2,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      emissive: 0xff922e,
      emissiveIntensity: 1.35,
      envMapIntensity: 0.7,
    }),
    haloEnamel: P({
      map: textures.halo,
      color: 0xffffff,
      metalness: 0.4,
      roughness: 0.3,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
      emissive: 0xffc36b,
      emissiveMap: textures.halo,
      emissiveIntensity: 0.2,
      envMapIntensity: 0.4,
    }),
    daisTop: P({
      map: textures.dais,
      color: 0xffffff,
      metalness: 0.45,
      roughness: 0.3,
      clearcoat: 0.7,
      clearcoatRoughness: 0.14,
      envMapIntensity: 0.8,
    }),
  };
}

export function createLights(scene) {
  const hemi = new THREE.HemisphereLight(0x5e9fbb, 0x1a100a, 0.8);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xffe8cc, 2.15);
  key.position.set(4.6, 7.6, 6.4);
  key.target.position.set(0.1, 2.0, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 24;
  key.shadow.camera.left = -4.2;
  key.shadow.camera.right = 4.2;
  key.shadow.camera.top = 5.2;
  key.shadow.camera.bottom = -1.4;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.028;
  key.shadow.radius = 3;
  scene.add(key, key.target);

  const rim = new THREE.DirectionalLight(0xffc98c, 2.5);
  rim.position.set(-4.2, 5.4, -5.2);
  rim.target.position.set(0, 2.3, 0);
  scene.add(rim, rim.target);

  const cool = new THREE.DirectionalLight(0x469bbb, 2.1);
  cool.position.set(-5.5, 3.2, 5.2);
  cool.target.position.set(0, 2.1, 0);
  scene.add(cool, cool.target);

  const warmFront = new THREE.DirectionalLight(0xffd2a0, 0.28);
  warmFront.position.set(1.8, 1.2, 7.5);
  warmFront.target.position.set(0.2, 2.2, 0);
  scene.add(warmFront, warmFront.target);

  const coolRim = new THREE.DirectionalLight(0x6bb6cf, 1.25);
  coolRim.position.set(4.2, 2.4, -5.5);
  coolRim.target.position.set(0.2, 2.2, 0);
  scene.add(coolRim, coolRim.target);

  return { hemi, key, rim, cool, warmFront, coolRim };
}
