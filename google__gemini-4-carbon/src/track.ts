import * as THREE from 'three';
import { BiomeTheme, StageSpec } from './types';

export const ROAD_HALF_WIDTH = 9.5;
export const SHOULDER_WIDTH = 3.5;

export interface RoadSample {
  x: number;
  y: number;
  z: number;
  dx: number; // dX / dS
  dy: number; // dY / dS
  heading: number; // 水平偏角 atan2(dx, 1)
}

export interface HazardObstacle {
  s: number;
  lateral: number; // 距道路中心偏移（米）
  radius: number;
  kind: 'cactus' | 'rock' | 'barrel' | 'palm' | 'sign';
  mesh: THREE.Object3D;
}

export class HighwayTrack {
  public readonly stage: StageSpec;
  public readonly root = new THREE.Group();
  public readonly obstacles: HazardObstacle[] = [];

  private readonly seedA: number;
  private readonly seedB: number;

  constructor(stage: StageSpec) {
    this.stage = stage;
    this.seedA = stage.theme === 'coast' ? 0.0021 : stage.theme === 'canyon' ? 0.0027 : 0.0032;
    this.seedB = stage.theme === 'coast' ? 0.0054 : stage.theme === 'canyon' ? 0.0068 : 0.0076;

    this.buildRoadSurface();
    this.buildSceneryAndHazards();
    this.buildFinishArch();
  }

  /**
   * 采样里程 s（米）处的道路中心世界坐标与切线方向。
   * 世界坐标系：道路沿 -Z 方向延伸（z = -s），X 为左右弯道，Y 为坡度起伏。
   */
  public sample(s: number): RoadSample {
    const ampX = this.stage.curveAmp;
    const ampY = this.stage.hillAmp;
    const a = this.seedA;
    const b = this.seedB;

    const x =
      Math.sin(s * a) * ampX +
      Math.sin(s * b + 1.3) * (ampX * 0.42) +
      Math.cos(s * a * 0.47) * (ampX * 0.25);

    const dx =
      Math.cos(s * a) * a * ampX +
      Math.cos(s * b + 1.3) * b * (ampX * 0.42) -
      Math.sin(s * a * 0.47) * (a * 0.47) * (ampX * 0.25);

    const y =
      Math.sin(s * 0.0039) * ampY +
      Math.cos(s * 0.0092 + 0.7) * (ampY * 0.36);

    const dy =
      Math.cos(s * 0.0039) * 0.0039 * ampY -
      Math.sin(s * 0.0092 + 0.7) * 0.0092 * (ampY * 0.36);

    // 车辆朝 -Z 行驶，当 dx > 0 时道路向右(+X)偏转
    const heading = Math.atan2(dx, 1);

    return { x, y, z: -s, dx, dy, heading };
  }

  /**
   * 将赛道坐标 (s, lateralOffset, heightOffset) 映射到 3D 世界坐标
   */
  public toWorld(s: number, lateral: number, up = 0, target = new THREE.Vector3()): THREE.Vector3 {
    const smp = this.sample(s);
    const cosH = Math.cos(smp.heading);
    const sinH = Math.sin(smp.heading);
    // 朝 -Z 前进时，右侧法向量为 (cosH, 0, sinH)
    target.set(
      smp.x + cosH * lateral,
      smp.y + up,
      smp.z + sinH * lateral
    );
    return target;
  }

  private buildRoadSurface(): void {
    const totalLen = this.stage.length + 450;
    const step = 6;
    const count = Math.floor(totalLen / step);

    const roadPositions: number[] = [];
    const roadColors: number[] = [];
    const roadIndices: number[] = [];

    const terrainPositions: number[] = [];
    const terrainColors: number[] = [];
    const terrainIndices: number[] = [];

    const asphaltBase = new THREE.Color(this.stage.roadColor);
    const shoulderColor = new THREE.Color(this.stage.groundColor).lerp(new THREE.Color(0x55483c), 0.35);
    const groundBase = new THREE.Color(this.stage.groundColor);
    const edgeLineWhite = new THREE.Color(0xebe7dc);
    const centerYellow = new THREE.Color(0xffbe2e);

    // 路面横向切分节点：左路肩外、左路肩内、左路缘白红带外、左路缘内、左车道面外、中心双黄左外、双黄左、双黄右、双黄右外、右车道面外、右路缘内、右路缘外、右路肩内、右路肩外
    const profileOffsets = [
      -(ROAD_HALF_WIDTH + SHOULDER_WIDTH),
      -ROAD_HALF_WIDTH - 0.45,
      -ROAD_HALF_WIDTH - 0.42,
      -ROAD_HALF_WIDTH,
      -ROAD_HALF_WIDTH + 0.04,
      -0.24,
      -0.2,
      0.2,
      0.24,
      ROAD_HALF_WIDTH - 0.04,
      ROAD_HALF_WIDTH,
      ROAD_HALF_WIDTH + 0.42,
      ROAD_HALF_WIDTH + 0.45,
      ROAD_HALF_WIDTH + SHOULDER_WIDTH,
    ];
    const cols = profileOffsets.length;

    const tmp = new THREE.Vector3();

    for (let i = 0; i <= count; i++) {
      const s = -120 + i * step;
      const stripeAlt = Math.floor(i / 2) % 2 === 0;
      const dashOn = i % 4 < 2;

      for (let c = 0; c < cols; c++) {
        const off = profileOffsets[c];
        const yDrop = (c === 0 || c === cols - 1) ? -0.35 : 0;
        this.toWorld(s, off, yDrop, tmp);
        roadPositions.push(tmp.x, tmp.y, tmp.z);

        let col = asphaltBase;
        if (c <= 1 || c >= cols - 2) {
          col = shoulderColor;
        } else if (c === 2 || c === 3 || c === 10 || c === 11) {
          col = stripeAlt ? edgeLineWhite : new THREE.Color(0xd1422e);
        } else if (c === 6 || c === 7) {
          col = dashOn ? centerYellow : asphaltBase;
        } else {
          col = stripeAlt ? asphaltBase : asphaltBase.clone().multiplyScalar(1.06);
        }
        roadColors.push(col.r, col.g, col.b);
      }

      // 两侧宽广地貌（沙漠/海滩/炼厂荒地）
      const terrainOffsets = [-150, -(ROAD_HALF_WIDTH + SHOULDER_WIDTH - 0.3), ROAD_HALF_WIDTH + SHOULDER_WIDTH - 0.3, 150];
      for (let t = 0; t < 4; t++) {
        const tOff = terrainOffsets[t];
        let yExtra = -0.36;
        if (t === 0) {
          yExtra = this.stage.theme === 'coast' ? -3.8 : Math.sin(s * 0.025) * 8 + 7;
        } else if (t === 3) {
          yExtra = Math.cos(s * 0.021) * 9 + (this.stage.theme === 'canyon' ? 12 : 4);
        }
        this.toWorld(s, tOff, yExtra, tmp);
        terrainPositions.push(tmp.x, tmp.y, tmp.z);

        let tc = groundBase.clone();
        if (this.stage.theme === 'coast' && t === 0) {
          // 左侧蔚蓝海面
          tc = new THREE.Color(0x1378a8);
        } else if (t === 0 || t === 3) {
          tc.multiplyScalar(0.78 + 0.2 * Math.sin(i * 0.3));
        }
        terrainColors.push(tc.r, tc.g, tc.b);
      }
    }

    for (let i = 0; i < count; i++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = i * cols + c;
        const b = a + 1;
        const d = (i + 1) * cols + c;
        const e = d + 1;
        roadIndices.push(a, b, d, b, e, d);
      }

      // 左侧地面 strip (0-1) 与右侧地面 strip (2-3)
      for (const side of [0, 2]) {
        const a = i * 4 + side;
        const b = a + 1;
        const d = (i + 1) * 4 + side;
        const e = d + 1;
        terrainIndices.push(a, b, d, b, e, d);
      }
    }

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
    roadGeo.setAttribute('color', new THREE.Float32BufferAttribute(roadColors, 3));
    roadGeo.setIndex(roadIndices);
    roadGeo.computeVertexNormals();

    const roadMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      metalness: 0.08,
    });
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.receiveShadow = true;
    this.root.add(roadMesh);

    const terrainGeo = new THREE.BufferGeometry();
    terrainGeo.setAttribute('position', new THREE.Float32BufferAttribute(terrainPositions, 3));
    terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(terrainColors, 3));
    terrainGeo.setIndex(terrainIndices);
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.05,
      flatShading: true,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    this.root.add(terrainMesh);
  }

  private buildSceneryAndHazards(): void {
    const theme: BiomeTheme = this.stage.theme;
    const propGroup = new THREE.Group();

    // 路肩撞击物与路旁景观每 38 米布置一组
    let rng = 1337 + this.stage.length;
    const rand = () => {
      rng = (rng * 1664525 + 1013904223) >>> 0;
      return rng / 4294967296;
    };

    for (let s = 90; s < this.stage.length - 80; s += 34) {
      for (const side of [-1, 1]) {
        if (theme === 'coast' && side === -1 && rand() < 0.45) {
          // 海侧护栏木桩
          const post = this.makeGuardPost();
          const lat = side * (ROAD_HALF_WIDTH + 1.2);
          this.placeOnTrack(post, s, lat);
          propGroup.add(post);
          this.obstacles.push({ s, lateral: lat, radius: 0.85, kind: 'sign', mesh: post });
          continue;
        }

        const lat = side * (ROAD_HALF_WIDTH + 1.6 + rand() * 3.8);
        const r = rand();
        let mesh: THREE.Object3D;
        let kind: HazardObstacle['kind'] = 'rock';
        let radius = 1.25;

        if (theme === 'coast') {
          if (r < 0.55) {
            mesh = this.makePalmTree(0.9 + rand() * 0.4);
            kind = 'palm';
            radius = 1.0;
          } else if (r < 0.82) {
            mesh = this.makeBoulder(0x88847c, 1.2 + rand() * 0.7);
            kind = 'rock';
            radius = 1.35;
          } else {
            mesh = this.makeHighwayBillboard();
            kind = 'sign';
            radius = 1.3;
          }
        } else if (theme === 'canyon') {
          if (r < 0.52) {
            mesh = this.makeSaguaroCactus(0.95 + rand() * 0.45);
            kind = 'cactus';
            radius = 1.05;
          } else if (r < 0.85) {
            mesh = this.makeBoulder(0x9e3f24, 1.5 + rand() * 0.9);
            kind = 'rock';
            radius = 1.55;
          } else {
            mesh = this.makeOilBarrelCluster();
            kind = 'barrel';
            radius = 1.3;
          }
        } else {
          if (r < 0.5) {
            mesh = this.makeRefineryTower();
            kind = 'barrel';
            radius = 1.6;
          } else if (r < 0.82) {
            mesh = this.makeOilBarrelCluster();
            kind = 'barrel';
            radius = 1.3;
          } else {
            mesh = this.makeStreetLamp();
            kind = 'sign';
            radius = 0.85;
          }
        }

        this.placeOnTrack(mesh, s, lat);
        propGroup.add(mesh);

        // 在靠近路肩的范围内加入可把敌人踹上去撞飞的障碍碰撞表
        if (Math.abs(lat) < ROAD_HALF_WIDTH + 3.6) {
          this.obstacles.push({ s, lateral: lat, radius, kind, mesh });
        }
      }
    }

    this.root.add(propGroup);
  }

  private buildFinishArch(): void {
    const s = this.stage.length;
    const arch = new THREE.Group();

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xe34524, metalness: 0.4, roughness: 0.4 });
    const bannerMat = new THREE.MeshStandardMaterial({
      color: 0xffc836,
      emissive: 0x553300,
      roughness: 0.3,
    });

    const leftP = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 8.5, 10), pillarMat);
    leftP.position.set(-ROAD_HALF_WIDTH - 0.8, 4.2, 0);
    const rightP = leftP.clone();
    rightP.position.x = ROAD_HALF_WIDTH + 0.8;

    const beam = new THREE.Mesh(new THREE.BoxGeometry((ROAD_HALF_WIDTH + 1.2) * 2, 1.7, 0.9), bannerMat);
    beam.position.set(0, 8.0, 0);

    // 黑白格旗装饰块
    const checkerMatDark = new THREE.MeshBasicMaterial({ color: 0x111111 });
    const checkerMatLight = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = -9; i <= 9; i++) {
      const tile = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.75, 0.96),
        Math.abs(i) % 2 === 0 ? checkerMatDark : checkerMatLight
      );
      tile.position.set(i * 1.0, 8.0, 0);
      arch.add(tile);
    }

    arch.add(leftP, rightP, beam);
    this.placeOnTrack(arch, s, 0);
    this.root.add(arch);
  }

  private placeOnTrack(obj: THREE.Object3D, s: number, lateral: number): void {
    const smp = this.sample(s);
    this.toWorld(s, lateral, -0.2, obj.position);
    obj.rotation.y = -smp.heading;
  }

  private makePalmTree(scale: number): THREE.Object3D {
    const g = new THREE.Group();
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7d5333, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d8a3e, roughness: 0.7, flatShading: true });

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 6.2, 7), trunkMat);
    trunk.position.y = 3.1;
    trunk.rotation.z = 0.08;
    g.add(trunk);

    for (let i = 0; i < 6; i++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.65, 2.8, 5), leafMat);
      const ang = (i / 6) * Math.PI * 2;
      leaf.position.set(Math.cos(ang) * 1.1, 6.1, Math.sin(ang) * 1.1);
      leaf.rotation.z = -Math.cos(ang) * 1.15;
      leaf.rotation.x = Math.sin(ang) * 1.15;
      g.add(leaf);
    }
    g.scale.setScalar(scale);
    return g;
  }

  private makeSaguaroCactus(scale: number): THREE.Object3D {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0x2f7d36, roughness: 0.8 });
    const main = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 4.2, 5, 8), mat);
    main.position.y = 2.4;

    const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 1.5, 4, 6), mat);
    armL.position.set(-0.75, 2.7, 0);
    armL.rotation.z = 0.35;

    const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 1.3, 4, 6), mat);
    armR.position.set(0.75, 3.2, 0);
    armR.rotation.z = -0.35;

    g.add(main, armL, armR);
    g.scale.setScalar(scale);
    return g;
  }

  private makeBoulder(hex: number, scale: number): THREE.Object3D {
    const mat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.92, flatShading: true });
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1, 0), mat);
    rock.scale.set(scale * 1.2, scale * 0.85, scale);
    rock.position.y = scale * 0.65;
    return rock;
  }

  private makeOilBarrelCluster(): THREE.Object3D {
    const g = new THREE.Group();
    const redMat = new THREE.MeshStandardMaterial({ color: 0xc93524, metalness: 0.45, roughness: 0.5 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xe39e21, metalness: 0.4, roughness: 0.5 });

    for (let i = 0; i < 3; i++) {
      const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 1.25, 10),
        i === 1 ? yellowMat : redMat
      );
      drum.position.set((i - 1) * 0.65, 0.62, (i % 2) * 0.45);
      g.add(drum);
    }
    return g;
  }

  private makeRefineryTower(): THREE.Object3D {
    const g = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x4b5361, metalness: 0.65, roughness: 0.4 });
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 7.5, 10), steelMat);
    tank.position.y = 3.75;

    const flareMat = new THREE.MeshBasicMaterial({ color: 0xff6a14 });
    const flare = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.6, 7), flareMat);
    flare.position.y = 8.3;

    g.add(tank, flare);
    return g;
  }

  private makeHighwayBillboard(): THREE.Object3D {
    const g = new THREE.Group();
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x5c6470, metalness: 0.5 });
    const boardMat = new THREE.MeshStandardMaterial({ color: 0xf2b134, roughness: 0.6 });

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 4.5, 7), poleMat);
    pole.position.y = 2.25;

    const board = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.6, 0.22), boardMat);
    board.position.y = 4.5;

    g.add(pole, board);
    return g;
  }

  private makeGuardPost(): THREE.Object3D {
    const g = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0x8b623b, roughness: 0.85 });
    const refl = new THREE.MeshBasicMaterial({ color: 0xff4422 });
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.25, 0.32), wood);
    post.position.y = 0.62;
    const tag = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.34), refl);
    tag.position.y = 1.02;
    g.add(post, tag);
    return g;
  }

  private makeStreetLamp(): THREE.Object3D {
    const g = new THREE.Group();
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b424f, metalness: 0.6 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffcc66 });

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 6.4, 7), poleMat);
    pole.position.y = 3.2;

    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.14), poleMat);
    arm.position.set(-0.65, 6.3, 0);

    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.28), bulbMat);
    bulb.position.set(-1.25, 6.2, 0);

    g.add(pole, arm, bulb);
    return g;
  }
}
