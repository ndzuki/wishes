import * as THREE from 'three';
import { LANE_X, StageDefinition } from './config';

/**
 * 无限循环场景构建器：
 * 为 5 个关卡生成截然不同的天空穹顶、天体/极光、三轨地铁跑酷桥面、两侧独特地景物体以及动态天气粒子。
 */
export class BiomeStageWorld {
  public readonly group = new THREE.Group();
  private readonly chunkRoot = new THREE.Group();
  private readonly skyRoot = new THREE.Group();
  private readonly chunks: THREE.Group[] = [];
  private readonly animatedProps: Array<{
    obj: THREE.Object3D;
    kind: 'spinZ' | 'bobY' | 'swayZ' | 'pulse';
    phase: number;
    baseY: number;
  }> = [];

  private weatherPoints: THREE.Points | null = null;
  private weatherVelocities: Float32Array | null = null;
  private auroraRibbon: THREE.Mesh | null = null;
  private currentStage: StageDefinition;

  private readonly chunkLength = 26;
  private readonly chunkCount = 11;

  constructor(initialStage: StageDefinition) {
    this.currentStage = initialStage;
    this.group.add(this.skyRoot, this.chunkRoot);
    this.applyStage(initialStage);
  }

  public applyStage(stage: StageDefinition): void {
    this.currentStage = stage;
    this.disposeChildren(this.skyRoot);
    this.disposeChildren(this.chunkRoot);
    this.chunks.length = 0;
    this.animatedProps.length = 0;
    this.weatherPoints = null;
    this.weatherVelocities = null;
    this.auroraRibbon = null;

    this.buildSkyAndBackdrop(stage);
    this.buildTrackChunks(stage);
    this.buildWeatherSystem(stage);
  }

  private disposeChildren(parent: THREE.Group): void {
    while (parent.children.length > 0) {
      const child = parent.children[0];
      parent.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
    }
  }

  private buildSkyAndBackdrop(stage: StageDefinition): void {
    // 1. 渐变天空穹顶 Shader
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color(stage.skyTop) },
        uHorizon: { value: new THREE.Color(stage.skyHorizon) },
        uBottom: { value: new THREE.Color(stage.skyBottom) },
      },
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uHorizon;
        uniform vec3 uBottom;
        varying vec3 vPos;
        void main() {
          float h = vPos.y;
          vec3 col = h >= 0.0
            ? mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), 0.58))
            : mix(uHorizon, uBottom, clamp(-h * 2.2, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(280, 24, 16), skyMat);
    this.skyRoot.add(skyDome);

    // 2. 天体（太阳 / 落日 / 寒月 / 赛博巨月）
    const sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(stage.id === 'desert-canyon' ? 14 : 9.5, 24, 24),
      new THREE.MeshBasicMaterial({ color: stage.celestialColor, fog: false }),
    );
    sunDisc.position.set(stage.celestialX, stage.celestialY, -185);
    this.skyRoot.add(sunDisc);

    const halo = new THREE.Mesh(
      new THREE.RingGeometry(11, 21, 32),
      new THREE.MeshBasicMaterial({
        color: stage.celestialGlow,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        fog: false,
      }),
    );
    halo.position.copy(sunDisc.position);
    halo.position.z += 0.5;
    this.skyRoot.add(halo);

    // 3. 关卡专属远景天幕元素
    if (stage.id === 'coral-coast') {
      // 晴空白云朵与远方海岛轮廓
      const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, fog: false });
      for (let i = 0; i < 9; i++) {
        const cloud = new THREE.Group();
        for (let b = 0; b < 3; b++) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(4 + b * 1.4, 12, 10), cloudMat);
          puff.position.set((b - 1) * 4.5, b === 1 ? 1.8 : 0, 0);
          puff.scale.set(1.4, 0.75, 0.9);
          cloud.add(puff);
        }
        cloud.position.set(-90 + i * 24, 28 + (i % 3) * 8, -140 - (i % 2) * 30);
        this.skyRoot.add(cloud);
      }
    } else if (stage.id === 'bamboo-valley') {
      // 远山青黛剪影层
      const mtMat = new THREE.MeshBasicMaterial({ color: 0x3b6e5c, transparent: true, opacity: 0.65, fog: true });
      for (let i = 0; i < 8; i++) {
        const peak = new THREE.Mesh(new THREE.ConeGeometry(28 + (i % 3) * 14, 48 + (i % 2) * 18, 6), mtMat);
        peak.position.set(-110 + i * 32, 12, -165 - (i % 2) * 20);
        this.skyRoot.add(peak);
      }
    } else if (stage.id === 'desert-canyon') {
      // 远方平顶红岩桌山
      const mesaMat = new THREE.MeshBasicMaterial({ color: 0x7c2d12, fog: true });
      for (let i = 0; i < 7; i++) {
        const mesa = new THREE.Mesh(new THREE.CylinderGeometry(16, 26, 30 + (i % 3) * 10, 7), mesaMat);
        mesa.position.set(-105 + i * 35, 8, -160 - (i % 2) * 22);
        this.skyRoot.add(mesa);
      }
    } else if (stage.id === 'aurora-glacier') {
      // 璀璨星空 + 波动翡翠极光带
      const starPositions = new Float32Array(260 * 3);
      for (let i = 0; i < 260; i++) {
        starPositions[i * 3] = (Math.random() - 0.5) * 320;
        starPositions[i * 3 + 1] = 18 + Math.random() * 90;
        starPositions[i * 3 + 2] = -90 - Math.random() * 140;
      }
      const starGeom = new THREE.BufferGeometry();
      starGeom.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
      const stars = new THREE.Points(
        starGeom,
        new THREE.PointsMaterial({ color: 0xe0f2fe, size: 1.2, fog: false }),
      );
      this.skyRoot.add(stars);

      const auroraGeom = new THREE.PlaneGeometry(170, 26, 28, 4);
      const auroraMat = new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        fog: false,
      });
      this.auroraRibbon = new THREE.Mesh(auroraGeom, auroraMat);
      this.auroraRibbon.position.set(0, 44, -145);
      this.auroraRibbon.rotation.x = 0.22;
      this.skyRoot.add(this.auroraRibbon);
    } else if (stage.id === 'cyber-harbor') {
      // 赛博城市远景天际线 + 巨型发光网格太阳
      const skylineMat = new THREE.MeshBasicMaterial({ color: 0x130a2b, fog: true });
      const neonTrimMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, fog: false });
      for (let i = 0; i < 15; i++) {
        const h = 34 + ((i * 19) % 48);
        const w = 10 + (i % 3) * 4;
        const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, 10), skylineMat);
        tower.position.set(-120 + i * 17, h / 2 - 8, -162 - (i % 3) * 14);
        this.skyRoot.add(tower);

        const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.8, 10.4), neonTrimMat);
        cap.position.set(tower.position.x, tower.position.y + h / 2, tower.position.z);
        this.skyRoot.add(cap);
      }
    }

    // 4. 宽广的地平地面 / 海面 / 冰面
    const groundMat = new THREE.MeshStandardMaterial({
      color: stage.groundColor,
      roughness: stage.id === 'coral-coast' || stage.id === 'aurora-glacier' ? 0.25 : 0.88,
      metalness: stage.id === 'coral-coast' ? 0.32 : stage.id === 'cyber-harbor' ? 0.55 : 0.05,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(360, 420), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -1.35, -110);
    ground.receiveShadow = true;
    this.skyRoot.add(ground);
  }

  private buildTrackChunks(stage: StageDefinition): void {
    const deckMat = new THREE.MeshStandardMaterial({
      color: stage.trackDeckColor,
      roughness: stage.id === 'aurora-glacier' ? 0.24 : 0.78,
      metalness: stage.id === 'cyber-harbor' ? 0.48 : 0.08,
    });
    const railMat = new THREE.MeshStandardMaterial({
      color: stage.railColor,
      roughness: 0.25,
      metalness: 0.78,
      emissive: stage.isNight ? stage.railColor : 0x000000,
      emissiveIntensity: stage.isNight ? 0.45 : 0,
    });
    const sleeperMat = new THREE.MeshStandardMaterial({
      color: stage.sleeperColor,
      roughness: 0.75,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: stage.trimColor,
      roughness: 0.35,
      emissive: stage.isNight ? stage.trimColor : 0x000000,
      emissiveIntensity: stage.isNight ? 0.65 : 0,
    });

    for (let i = 0; i < this.chunkCount; i++) {
      const chunk = new THREE.Group();
      chunk.position.z = 22 - i * this.chunkLength;

      // 主路基甲板（宽 11.4m，覆盖三条 3.2m 车道与两侧护沿）
      const deck = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.55, this.chunkLength), deckMat);
      deck.position.set(0, -0.28, 0);
      deck.receiveShadow = true;
      chunk.add(deck);

      // 左右护沿发光条/护栏基座
      for (const side of [-1, 1]) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, this.chunkLength), trimMat);
        curb.position.set(side * 5.75, 0.12, 0);
        curb.castShadow = true;
        chunk.add(curb);
      }

      // 三条地铁跑酷轨道（每条车道双钢轨 + 枕木）
      for (const laneX of LANE_X) {
        for (const railOffset of [-0.62, 0.62]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, this.chunkLength), railMat);
          rail.position.set(laneX + railOffset, 0.04, 0);
          chunk.add(rail);
        }
        const sleeperCount = 9;
        for (let s = 0; s < sleeperCount; s++) {
          const z = -this.chunkLength / 2 + (s + 0.5) * (this.chunkLength / sleeperCount);
          const sleeper = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.06, 0.28), sleeperMat);
          sleeper.position.set(laneX, 0.015, z);
          chunk.add(sleeper);
        }
      }

      // 根据关卡填充截然不同的周边环境地标与装饰
      this.populateChunkScenery(chunk, stage, i);

      this.chunks.push(chunk);
      this.chunkRoot.add(chunk);
    }
  }

  private populateChunkScenery(chunk: THREE.Group, stage: StageDefinition, idx: number): void {
    switch (stage.id) {
      case 'coral-coast':
        this.decorateCoralCoast(chunk, idx);
        break;
      case 'bamboo-valley':
        this.decorateBambooValley(chunk, idx);
        break;
      case 'desert-canyon':
        this.decorateDesertCanyon(chunk, idx);
        break;
      case 'aurora-glacier':
        this.decorateAuroraGlacier(chunk, idx);
        break;
      case 'cyber-harbor':
        this.decorateCyberHarbor(chunk, idx);
        break;
    }
  }

  /** 关卡 1：碧海珊瑚栈桥 —— 跨海木桩、沙滩礁石、倾斜椰子树、红白条纹灯塔、海面帆船 */
  private decorateCoralCoast(chunk: THREE.Group, idx: number): void {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8d5b32, roughness: 0.85 });
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xf4d38c, roughness: 0.92 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65 });
    const coralMat = new THREE.MeshStandardMaterial({ color: idx % 2 === 0 ? 0xfb7185 : 0xf59e0b, roughness: 0.55 });

    // 栈桥立柱 + 绳缆护桩
    for (const side of [-1, 1]) {
      for (const z of [-9, 0, 9]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 2.5, 8), woodMat);
        post.position.set(side * 6.05, -0.3, z);
        chunk.add(post);
      }

      // 沙洲小岛 + 倾斜椰子树
      const island = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 5.2, 1.3, 9), sandMat);
      island.position.set(side * (12.5 + (idx % 2) * 3.2), -0.95, side * 3);
      chunk.add(island);

      const palm = new THREE.Group();
      palm.position.set(island.position.x, -0.35, island.position.z);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 6.2, 8), woodMat);
      trunk.position.y = 3.0;
      trunk.rotation.z = -side * 0.16;
      palm.add(trunk);
      for (let f = 0; f < 5; f++) {
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.65, 3.2, 5), leafMat);
        frond.position.set(-side * 0.45, 5.95, 0);
        frond.rotation.y = (f * Math.PI * 2) / 5;
        frond.rotation.z = 1.15;
        palm.add(frond);
      }
      chunk.add(palm);

      // 彩色珊瑚丛
      const coral = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1, 0), coralMat);
      coral.position.set(side * 9.2, -0.85, -8 + side * 2);
      chunk.add(coral);
    }

    // 每隔两段：一侧海面帆船，另一侧红白灯塔
    if (idx % 2 === 0) {
      const boat = new THREE.Group();
      const hull = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 0.75, 4.4),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }),
      );
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.2, 6), woodMat);
      mast.position.y = 2.2;
      const sail = new THREE.Mesh(
        new THREE.ConeGeometry(1.4, 3.4, 3),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.5 }),
      );
      sail.position.set(0, 2.3, 0.4);
      boat.add(hull, mast, sail);
      const side = idx % 4 === 0 ? 1 : -1;
      boat.position.set(side * 19.5, -0.85, -4);
      chunk.add(boat);
      this.animatedProps.push({ obj: boat, kind: 'bobY', phase: idx * 1.1, baseY: -0.85 });
    } else {
      const lh = new THREE.Group();
      const side = idx % 4 === 1 ? -1 : 1;
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.3, 2.0, 9.5, 12),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }),
      );
      base.position.y = 4.2;
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(1.52, 1.72, 2.4, 12),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 }),
      );
      band.position.y = 5.2;
      const lantern = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 0.95, 1.3, 10),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.3 }),
      );
      lantern.position.y = 9.5;
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(1.25, 1.5, 10),
        new THREE.MeshStandardMaterial({ color: 0xdc2626 }),
      );
      roof.position.y = 10.9;
      lh.add(base, band, lantern, roof);
      lh.position.set(side * 22, -1.2, 2);
      chunk.add(lh);
    }
  }

  /** 关卡 2：樱雾竹林山谷 —— 参天翠竹丛、盛开樱花树、跨轨绯红鸟居与石灯笼 */
  private decorateBambooValley(chunk: THREE.Group, idx: number): void {
    const bambooMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.52 });
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });
    const sakuraMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.62 });
    const toriiRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 });

    for (const side of [-1, 1]) {
      // 翠竹丛（多竿高矮错落）
      for (let b = 0; b < 5; b++) {
        const h = 8 + ((idx + b) % 4) * 2.5;
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, h, 7), bambooMat);
        stalk.position.set(side * (8.2 + (b % 3) * 1.9), h / 2 - 1.2, -10 + b * 4.8);
        stalk.rotation.z = side * (0.04 * (b % 2 === 0 ? 1 : -1));
        chunk.add(stalk);
      }

      // 粉白樱花树
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 4.4, 8), barkMat);
      trunk.position.y = 2.0;
      const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4, 1), sakuraMat);
      crown1.position.set(0, 4.8, 0);
      const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.7, 1), sakuraMat);
      crown2.position.set(-side * 1.3, 4.1, 0.9);
      tree.add(trunk, crown1, crown2);
      tree.position.set(side * (14.5 + (idx % 2) * 3), -1.1, side * 5);
      chunk.add(tree);

      // 路旁石灯笼
      const lantern = new THREE.Group();
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 1.7, 6), stoneMat);
      pillar.position.y = 0.85;
      const firebox = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.55, 0.55),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.9 }),
      );
      firebox.position.y = 1.9;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.55, 4), stoneMat);
      cap.position.y = 2.45;
      cap.rotation.y = Math.PI / 4;
      lantern.add(pillar, firebox, cap);
      lantern.position.set(side * 6.5, -0.1, -6);
      chunk.add(lantern);
    }

    // 每隔 2 个区块横跨整条三车道的宏伟红色鸟居
    if (idx % 2 === 0) {
      const torii = new THREE.Group();
      for (const side of [-1, 1]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 9.8, 10), toriiRed);
        col.position.set(side * 6.4, 4.6, 0);
        torii.add(col);
      }
      const topBeam = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.75, 0.95), toriiRed);
      topBeam.position.set(0, 9.6, 0);
      const subBeam = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.46, 0.6), toriiRed);
      subBeam.position.set(0, 8.1, 0);
      torii.add(topBeam, subBeam);
      torii.position.z = 4;
      chunk.add(torii);
    }
  }

  /** 关卡 3：赤霞峡谷铁路 —— 红岩巨崖、高大柱状仙人掌、西部风车水塔与跨越石拱桥 */
  private decorateDesertCanyon(chunk: THREE.Group, idx: number): void {
    const rockMat = new THREE.MeshStandardMaterial({ color: 0xa34321, roughness: 0.95 });
    const rockDarkMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.95 });
    const cactusMat = new THREE.MeshStandardMaterial({ color: 0x3f7d3a, roughness: 0.72 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.88 });

    for (const side of [-1, 1]) {
      // 阶梯状红岩峡谷壁
      const cliffH = 8 + ((idx * 3 + (side > 0 ? 2 : 0)) % 9);
      const cliff = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 6.2, cliffH, 7), rockMat);
      cliff.position.set(side * (16 + (idx % 2) * 4), cliffH / 2 - 1.4, -4 * side);
      chunk.add(cliff);

      const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1, 0), rockDarkMat);
      boulder.position.set(side * 9.4, -0.2, 7 * side);
      chunk.add(boulder);

      // 经典双臂仙人掌
      const cactus = new THREE.Group();
      const mainStem = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 3.8, 8), cactusMat);
      mainStem.position.y = 1.9;
      const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 1.5, 7), cactusMat);
      armL.position.set(-0.62, 2.3, 0);
      const armLJoint = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.36, 0.36), cactusMat);
      armLJoint.position.set(-0.35, 1.75, 0);
      const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 1.25, 7), cactusMat);
      armR.position.set(0.58, 2.65, 0);
      const armRJoint = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.34, 0.34), cactusMat);
      armRJoint.position.set(0.32, 2.15, 0);
      cactus.add(mainStem, armL, armLJoint, armR, armRJoint);
      cactus.position.set(side * 8.4, -1.2, -7 + side * 2);
      chunk.add(cactus);
    }

    // 每隔两段：旋转西部木风车；奇数段：峡谷铁木桁架拱门
    if (idx % 2 === 0) {
      const side = idx % 4 === 0 ? -1 : 1;
      const mill = new THREE.Group();
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.4, 9.5, 4), woodMat);
      tower.position.y = 4.2;
      const rotor = new THREE.Group();
      rotor.position.set(0, 8.6, 0.9);
      const bladeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.4 });
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.35, 10), woodMat);
      hub.rotation.x = Math.PI / 2;
      rotor.add(hub);
      for (let b = 0; b < 6; b++) {
        const spokePivot = new THREE.Group();
        spokePivot.rotation.z = (b * Math.PI) / 3;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.6, 0.08), bladeMat);
        blade.position.y = 1.45;
        spokePivot.add(blade);
        rotor.add(spokePivot);
      }
      mill.add(tower, rotor);
      mill.position.set(side * 9.8, -1.2, 6);
      chunk.add(mill);
      this.animatedProps.push({ obj: rotor, kind: 'spinZ', phase: idx, baseY: 8.6 });
    } else {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(8.4, 0.72, 7, 16, Math.PI), rockDarkMat);
      arch.position.set(0, 0.2, 2);
      chunk.add(arch);
    }
  }

  /** 关卡 4：极光冰川秘境 —— 半透明冰晶尖塔、覆雪冷杉、悬浮极光能量环 */
  private decorateAuroraGlacier(chunk: THREE.Group, idx: number): void {
    const iceMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0369a1,
      emissiveIntensity: 0.35,
      roughness: 0.14,
      metalness: 0.2,
      transparent: true,
      opacity: 0.86,
    });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf0f9ff, roughness: 0.7 });
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.82 });
    const auroraRingMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 1.4,
    });

    for (const side of [-1, 1]) {
      // 冰晶尖塔群
      const spireH = 7.5 + ((idx * 2 + (side > 0 ? 1 : 0)) % 6) * 1.8;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(2.2, spireH, 6), iceMat);
      spire.position.set(side * (12.8 + (idx % 2) * 3.5), spireH / 2 - 1.3, -5 * side);
      chunk.add(spire);

      // 覆雪冷杉树
      const pine = new THREE.Group();
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.32, 1.8, 6),
        new THREE.MeshStandardMaterial({ color: 0x475569 }),
      );
      trunk.position.y = 0.8;
      const tier1 = new THREE.Mesh(new THREE.ConeGeometry(2.1, 3.2, 7), pineMat);
      tier1.position.y = 2.8;
      const tier2 = new THREE.Mesh(new THREE.ConeGeometry(1.55, 2.7, 7), pineMat);
      tier2.position.y = 4.6;
      const snowCap = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.6, 7), snowMat);
      snowCap.position.y = 5.65;
      pine.add(trunk, tier1, tier2, snowCap);
      pine.position.set(side * 8.6, -1.2, 6 * side);
      chunk.add(pine);
    }

    // 每隔两段：悬浮翡翠极光拱环 + 冰晶路灯
    if (idx % 2 === 0) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(7.6, 0.24, 10, 28, Math.PI), auroraRingMat);
      ring.position.set(0, 0.4, 0);
      chunk.add(ring);
      this.animatedProps.push({ obj: ring, kind: 'pulse', phase: idx * 0.9, baseY: 0.4 });
    }
  }

  /** 关卡 5：霓虹赛博港湾 —— 发光摩天玻璃塔、悬空全息广告牌、品红/青色磁悬浮光门 */
  private decorateCyberHarbor(chunk: THREE.Group, idx: number): void {
    const towerMat = new THREE.MeshStandardMaterial({
      color: 0x161b33,
      roughness: 0.32,
      metalness: 0.65,
    });
    const windowGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.9,
    });
    const cyanNeon = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.8,
    });
    const pinkNeon = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xec4899,
      emissiveIntensity: 1.8,
    });

    for (const side of [-1, 1]) {
      const h = 15 + ((idx * 5 + (side > 0 ? 3 : 0)) % 14);
      const bldg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(6.4, h, 7.6), towerMat);
      body.position.y = h / 2 - 1.4;
      bldg.add(body);

      // 楼体横向发光窗带（面向赛道 +Z 侧和内侧，增强赛博都市层次）
      for (let floorY = 2.2; floorY < h - 2.4; floorY += 2.6) {
        const winBand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 5.4), windowGlowMat);
        winBand.position.set(-side * 3.24, floorY, 0);
        bldg.add(winBand);
        const frontBand = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.48, 0.12), windowGlowMat);
        frontBand.position.set(0, floorY, 3.84);
        bldg.add(frontBand);
      }

      // 竖向霓虹灯带
      const neonMat = (idx + (side > 0 ? 1 : 0)) % 2 === 0 ? cyanNeon : pinkNeon;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.28, h - 1.2, 0.35), neonMat);
      strip.position.set(-side * 3.22, h / 2 - 1.2, 3.6);
      bldg.add(strip);

      // 悬挑全息发光牌
      const holo = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.2, 4.4), side > 0 ? pinkNeon : cyanNeon);
      holo.position.set(-side * 4.3, 5.2 + (idx % 3) * 1.4, 0);
      bldg.add(holo);

      bldg.position.set(side * 12.6, 0, -2 * side);
      chunk.add(bldg);
    }

    // 赛博霓虹斜角光门
    if (idx % 2 === 0) {
      const gate = new THREE.Group();
      const mat = idx % 4 === 0 ? cyanNeon : pinkNeon;
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.38, 8.6, 0.42), mat);
        leg.position.set(side * 6.3, 4.2, 0);
        leg.rotation.z = side * 0.08;
        gate.add(leg);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.36, 0.45), mat);
      beam.position.set(0, 8.4, 0);
      gate.add(beam);
      chunk.add(gate);
    }
  }

  private buildWeatherSystem(stage: StageDefinition): void {
    const count = 240;
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 44;
      positions[i * 3 + 1] = Math.random() * 18 + 0.5;
      positions[i * 3 + 2] = -Math.random() * 140 + 18;

      if (stage.weatherKind === 'petals') {
        velocities[i * 3] = (Math.random() - 0.5) * 2.4;
        velocities[i * 3 + 1] = -1.6 - Math.random() * 1.6;
        velocities[i * 3 + 2] = 2.0;
      } else if (stage.weatherKind === 'snow') {
        velocities[i * 3] = (Math.random() - 0.5) * 1.5;
        velocities[i * 3 + 1] = -2.2 - Math.random() * 1.5;
        velocities[i * 3 + 2] = 1.5;
      } else if (stage.weatherKind === 'sparks') {
        velocities[i * 3] = (Math.random() - 0.5) * 1.8;
        velocities[i * 3 + 1] = 1.8 + Math.random() * 2.6;
        velocities[i * 3 + 2] = 0;
      } else {
        // spray / dust
        velocities[i * 3] = (Math.random() - 0.5) * 3.0;
        velocities[i * 3 + 1] = (Math.random() - 0.5) * 1.2;
        velocities[i * 3 + 2] = 4.0;
      }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: stage.weatherColor,
      size: stage.weatherKind === 'petals' ? 0.42 : stage.weatherKind === 'snow' ? 0.34 : 0.28,
      transparent: true,
      opacity: 0.85,
      fog: true,
    });
    this.weatherPoints = new THREE.Points(geom, mat);
    this.weatherVelocities = velocities;
    this.skyRoot.add(this.weatherPoints);
  }

  public update(dt: number, speed: number, elapsed: number): void {
    const totalSpan = this.chunkLength * this.chunkCount;
    for (const chunk of this.chunks) {
      chunk.position.z += speed * dt;
      if (chunk.position.z > 30) {
        chunk.position.z -= totalSpan;
      }
    }

    for (const item of this.animatedProps) {
      if (item.kind === 'spinZ') {
        item.obj.rotation.z += dt * 1.6;
      } else if (item.kind === 'bobY') {
        item.obj.position.y = item.baseY + Math.sin(elapsed * 2.2 + item.phase) * 0.26;
        item.obj.rotation.z = Math.sin(elapsed * 1.7 + item.phase) * 0.08;
      } else if (item.kind === 'pulse') {
        const s = 1.0 + Math.sin(elapsed * 3.0 + item.phase) * 0.04;
        item.obj.scale.set(s, s, 1);
      }
    }

    if (this.auroraRibbon) {
      const pos = this.auroraRibbon.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const wave = Math.sin(x * 0.06 + elapsed * 1.4) * 4.5 + Math.cos(x * 0.03 - elapsed * 0.8) * 2.4;
        pos.setZ(i, wave);
      }
      pos.needsUpdate = true;
    }

    if (this.weatherPoints && this.weatherVelocities) {
      const pos = this.weatherPoints.geometry.attributes.position as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      const v = this.weatherVelocities;
      const zPush = speed * 0.65;
      for (let i = 0; i < pos.count; i++) {
        arr[i * 3] += v[i * 3] * dt;
        arr[i * 3 + 1] += v[i * 3 + 1] * dt;
        arr[i * 3 + 2] += (v[i * 3 + 2] + zPush) * dt;

        if (arr[i * 3 + 2] > 20 || arr[i * 3 + 1] < 0 || arr[i * 3 + 1] > 22) {
          arr[i * 3] = (Math.random() - 0.5) * 44;
          const wk = this.currentStage.weatherKind;
          arr[i * 3 + 1] =
            wk === 'sparks'
              ? 0.6
              : wk === 'spray' || wk === 'dust'
                ? 0.6 + Math.random() * 15.4
                : 16 + Math.random() * 4;
          arr[i * 3 + 2] = -110 - Math.random() * 40;
        }
      }
      pos.needsUpdate = true;
    }
  }
}
