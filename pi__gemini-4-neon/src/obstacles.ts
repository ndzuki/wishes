import * as THREE from 'three';
import { DifficultyProfile, LANE_X, PowerupKind, StageDefinition } from './config';

export type ObstacleKind =
  | 'low-hurdle'    // 低栏杆：必须跳跃越过
  | 'high-gantry'   // 悬空横梁：必须俯身滑行钻过（或极高顶越）
  | 'train-static'  // 停靠列车：可换道绕开，也可踏上斜坡或高跳登顶车厢！
  | 'train-moving'  // 迎面驶来的地铁列车：带高亮车头大灯，需提前变道避让
  | 'ramp-train';   // 带前部上坡斜板的列车：沿斜坡自动飞跃车顶并吃满高空鲜鱼币

export interface ObstacleEntity {
  id: number;
  kind: ObstacleKind;
  lane: number;
  mesh: THREE.Group;
  /** 实体中心 Z（沿 -Z 方向生成，向 +Z 移动） */
  z: number;
  /** 实体总长度 */
  length: number;
  /** 实体的垂直碰撞下界与上界 */
  minY: number;
  maxY: number;
  /** 是否允许骑手安全落脚在车厢顶部（地铁跑酷精髓！） */
  walkableTop: boolean;
  /** 如果是带斜坡的列车，前部斜坡长度 */
  rampLength: number;
  /** 额外向玩家驶来的相对速度（迎面列车 > 0） */
  extraSpeed: number;
  hitConsumed: boolean;
}

export interface CoinEntity {
  mesh: THREE.Group;
  lane: number;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  spinOffset: number;
}

export interface PowerupEntity {
  kind: PowerupKind;
  mesh: THREE.Group;
  lane: number;
  y: number;
  z: number;
  collected: boolean;
}

/**
 * 地铁跑酷障碍与收集物编排器：
 * - 按难度与当前关卡主题配色动态生成障碍段落（保证每段至少留出一条可通行路径，绝不出现无解死墙）
 * - 支持“车厢顶骑行”与“上坡飞跃”经典地铁跑酷玩法
 * - 包含鲜鱼金币弧线与磁铁/冲刺/护盾三类道具
 */
export class TrackDirector {
  public readonly root = new THREE.Group();
  public readonly obstacles: ObstacleEntity[] = [];
  public readonly coins: CoinEntity[] = [];
  public readonly powerups: PowerupEntity[] = [];

  private nextId = 1;
  private spawnCursorZ = -48;
  private patternCount = 0;

  // 共享几何体缓存，减少 GC
  private readonly coinGeom = new THREE.CylinderGeometry(0.42, 0.42, 0.14, 16);
  private readonly coinFinGeom = new THREE.ConeGeometry(0.22, 0.36, 4);
  private readonly coinMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.72,
  });

  public reset(): void {
    this.clearAll();
    this.spawnCursorZ = -62;
    this.patternCount = 0;
  }

  public clearAll(): void {
    for (const o of this.obstacles) this.disposeGroup(o.mesh);
    for (const c of this.coins) this.root.remove(c.mesh);
    for (const p of this.powerups) this.disposeGroup(p.mesh);
    this.obstacles.length = 0;
    this.coins.length = 0;
    this.powerups.length = 0;
  }

  private disposeGroup(group: THREE.Group): void {
    this.root.remove(group);
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry !== this.coinGeom && obj.geometry !== this.coinFinGeom) {
          obj.geometry.dispose();
        }
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => {
            if (m !== this.coinMat) m.dispose();
          });
        } else if (obj.material !== this.coinMat) {
          obj.material.dispose();
        }
      }
    });
  }

  public update(
    dt: number,
    worldSpeed: number,
    stage: StageDefinition,
    diff: DifficultyProfile,
    elapsed: number,
  ): void {
    // 推进已存在障碍物（对迎面列车做防追尾穿模检查）
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      let effectiveExtra = o.extraSpeed;
      if (effectiveExtra > 0) {
        // 仅在进入中远视野后加速，且若同车道前方有其他障碍则匹配基础车速避免穿模重叠
        if (o.z < -95) {
          effectiveExtra = 0;
        } else {
          const myFront = o.z + o.length / 2;
          for (const other of this.obstacles) {
            if (other === o || other.lane !== o.lane || other.hitConsumed) continue;
            const otherBack = other.z - other.length / 2;
            if (otherBack >= myFront - 1.5 && otherBack - myFront < 14) {
              effectiveExtra = 0;
              break;
            }
          }
        }
      }
      o.z += (worldSpeed + effectiveExtra) * dt;
      o.mesh.position.z = o.z;
      if (o.z - o.length / 2 > 18) {
        this.disposeGroup(o.mesh);
        this.obstacles.splice(i, 1);
      }
    }

    // 推进金币与自转动画
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.z += worldSpeed * dt;
      c.mesh.position.set(c.x, c.y + Math.sin(elapsed * 4.5 + c.spinOffset) * 0.12, c.z);
      c.mesh.rotation.y = elapsed * 3.4 + c.spinOffset;
      if (c.collected || c.z > 16) {
        this.root.remove(c.mesh);
        this.coins.splice(i, 1);
      }
    }

    // 推进道具
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const p = this.powerups[i];
      p.z += worldSpeed * dt;
      p.mesh.position.set(LANE_X[p.lane], p.y + Math.sin(elapsed * 3.8) * 0.2, p.z);
      p.mesh.rotation.y = elapsed * 2.4;
      if (p.collected || p.z > 16) {
        this.disposeGroup(p.mesh);
        this.powerups.splice(i, 1);
      }
    }

    // 推进生成游标，并按本段实际尾部位置 + 安全间隙铺设下一段，杜绝前后重叠
    this.spawnCursorZ += worldSpeed * dt;
    while (this.spawnCursorZ > -185) {
      const gap = THREE.MathUtils.lerp(diff.minPatternGap, diff.maxPatternGap, Math.random());
      // 为下一段可能前伸 6.6m 的斜坡预留缓冲，防止贴到上一段车尾
      const patternEntryZ = this.spawnCursorZ - gap;
      const tailZ = this.spawnPattern(patternEntryZ, stage, diff);
      this.spawnCursorZ = tailZ;
    }
  }

  /**
   * 生成一段完整且必定存在可通行路径的障碍编排，并返回本段最远尾部 Z 坐标。
   */
  private spawnPattern(entryZ: number, stage: StageDefinition, diff: DifficultyProfile): number {
    this.patternCount++;
    const roll = Math.random();
    const lanes = this.shuffledLanes();
    let openLane = lanes[2];
    let minTailZ = entryZ - 14;

    if (roll < 0.26) {
      // 模式 A：一轨斜坡车顶冲刺 + 另一轨普通列车/低栏 + 第三轨畅通鲜鱼币
      // 斜坡前伸 6.6m + 半车身 6.5m = 13.1m，因此列车中心设在 entryZ - 13.2，确保斜坡起点不越过 entryZ
      const trainCenterZ = entryZ - 13.2;
      this.spawnTrain(lanes[0], trainCenterZ, stage, 'ramp-train');
      this.spawnCoinLine(lanes[0], trainCenterZ + 3.5, 6, 3.85, 2.1);

      if (Math.random() < 0.65) {
        this.spawnTrain(lanes[1], trainCenterZ - 1.5, stage, 'train-static');
        minTailZ = trainCenterZ - 1.5 - 6.5;
      } else {
        this.spawnLowHurdle(lanes[1], entryZ - 4, stage);
        minTailZ = trainCenterZ - 6.5;
      }
      this.spawnCoinLine(lanes[2], entryZ - 3, 5, 1.0, 2.2);
      openLane = lanes[2];
    } else if (roll < 0.50) {
      // 模式 B：单道迎面地铁列车 + 邻道低栏/龙门 + 第三道绝对畅通
      const trainCenterZ = entryZ - 8.5;
      const useMoving = Math.random() < diff.movingTrainChance + 0.18;
      this.spawnTrain(lanes[0], trainCenterZ, stage, useMoving ? 'train-moving' : 'train-static');
      if (Math.random() < 0.5) {
        this.spawnLowHurdle(lanes[1], entryZ - 4, stage);
        this.spawnJumpCoinArc(lanes[1], entryZ - 4);
      } else {
        this.spawnHighGantry(lanes[1], entryZ - 4, stage);
        this.spawnCoinLine(lanes[1], entryZ - 1, 4, 0.72, 1.9);
      }
      this.spawnCoinLine(lanes[2], entryZ - 3, 4, 1.0, 2.2);
      openLane = lanes[2];
      minTailZ = trainCenterZ - 7.5;
    } else if (roll < 0.76) {
      // 模式 C：双道高低组合障碍（一道跳、一道钻、一道通）
      this.spawnLowHurdle(lanes[0], entryZ - 4, stage);
      this.spawnJumpCoinArc(lanes[0], entryZ - 4);
      this.spawnHighGantry(lanes[1], entryZ - 5.5, stage);
      this.spawnCoinLine(lanes[1], entryZ - 2, 4, 0.7, 1.9);
      this.spawnCoinLine(lanes[2], entryZ - 3, 5, 1.0, 2.0);
      openLane = lanes[2];
      minTailZ = entryZ - 12;
    } else {
      // 模式 D：双列并排车站编组（一列斜坡可登顶，第三轨绝对畅通或仅放可钻龙门）
      const trainCenterZ = entryZ - 13.2;
      this.spawnTrain(lanes[0], trainCenterZ, stage, 'train-static');
      this.spawnTrain(lanes[1], trainCenterZ, stage, 'ramp-train');
      this.spawnCoinLine(lanes[1], trainCenterZ + 3.2, 6, 3.85, 2.1);
      if (Math.random() < 0.45) {
        this.spawnHighGantry(lanes[2], trainCenterZ + 2, stage);
      }
      this.spawnCoinLine(lanes[2], entryZ - 2, 6, 0.9, 2.1);
      openLane = lanes[2];
      minTailZ = trainCenterZ - 7.0;
    }

    // 每隔若干段在开放车道的入口清晰位置投放强化道具（永不埋入斜坡或车厢内）
    if (this.patternCount % 4 === 0) {
      const kinds: PowerupKind[] = ['magnet', 'boost', 'shield'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      this.spawnPowerup(openLane, entryZ + 3.5, 1.35, kind);
    }

    return minTailZ;
  }

  private shuffledLanes(): [number, number, number] {
    const arr: [number, number, number] = [0, 1, 2];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  private spawnLowHurdle(lane: number, z: number, stage: StageDefinition): void {
    const group = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.55 });
    const barMat = new THREE.MeshStandardMaterial({
      color: stage.barrierColor,
      roughness: 0.35,
      emissive: stage.isNight ? stage.barrierColor : 0x000000,
      emissiveIntensity: stage.isNight ? 0.55 : 0,
    });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.4 });

    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.15, 0.24), postMat);
      leg.position.set(side * 1.12, 0.58, 0);
      leg.castShadow = true;
      group.add(leg);
    }
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.48, 0.18), barMat);
    board.position.set(0, 0.88, 0);
    board.castShadow = true;
    group.add(board);

    for (let s = -1; s <= 1; s++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.5, 0.2), stripeMat);
      stripe.position.set(s * 0.72, 0.88, 0);
      group.add(stripe);
    }

    group.position.set(LANE_X[lane], 0, z);
    this.root.add(group);
    this.obstacles.push({
      id: this.nextId++,
      kind: 'low-hurdle',
      lane,
      mesh: group,
      z,
      length: 0.75,
      minY: 0,
      maxY: 1.12,
      walkableTop: false,
      rampLength: 0,
      extraSpeed: 0,
      hitConsumed: false,
    });
  }

  private spawnHighGantry(lane: number, z: number, stage: StageDefinition): void {
    const group = new THREE.Group();
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.65 });
    const signMat = new THREE.MeshStandardMaterial({
      color: stage.barrierColor,
      emissive: stage.accentLightColor,
      emissiveIntensity: stage.isNight ? 0.75 : 0.2,
      roughness: 0.35,
    });
    const cautionMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });

    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.6, 0.28), metalMat);
      post.position.set(side * 1.24, 1.8, 0);
      post.castShadow = true;
      group.add(post);
    }
    // 悬空挡板位于 y = 1.6 ~ 3.25，正常站立骑行(高约2.25m)会撞到，下蹲(高约1.28m)可丝滑钻过
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.68, 1.55, 0.42), signMat);
    panel.position.set(0, 2.42, 0);
    panel.castShadow = true;
    group.add(panel);

    const bottomTrim = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.16, 0.46), cautionMat);
    bottomTrim.position.set(0, 1.66, 0);
    group.add(bottomTrim);

    group.position.set(LANE_X[lane], 0, z);
    this.root.add(group);
    this.obstacles.push({
      id: this.nextId++,
      kind: 'high-gantry',
      lane,
      mesh: group,
      z,
      length: 0.9,
      minY: 1.58,
      maxY: 3.3,
      walkableTop: false,
      rampLength: 0,
      extraSpeed: 0,
      hitConsumed: false,
    });
  }

  private spawnTrain(
    lane: number,
    z: number,
    stage: StageDefinition,
    kind: 'train-static' | 'train-moving' | 'ramp-train',
  ): void {
    const group = new THREE.Group();
    const length = kind === 'train-moving' ? 14.5 : 13.0;
    const height = 3.15;
    const width = 2.46;

    const bodyMat = new THREE.MeshStandardMaterial({
      color: stage.trainBodyColor,
      roughness: 0.34,
      metalness: 0.38,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: stage.trainStripeColor,
      emissive: stage.isNight ? stage.trainStripeColor : 0x000000,
      emissiveIntensity: stage.isNight ? 0.8 : 0,
      roughness: 0.3,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: stage.trainRoofColor,
      roughness: 0.48,
    });
    const windowMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: stage.isNight ? 0x38bdf8 : 0x1e293b,
      emissiveIntensity: stage.isNight ? 0.55 : 0.15,
      roughness: 0.12,
      metalness: 0.85,
    });
    const headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: kind === 'train-moving' ? 0xfef08a : 0xfb923c,
      emissiveIntensity: kind === 'train-moving' ? 2.6 : 0.9,
    });

    // 车厢主体
    const body = new THREE.Mesh(new THREE.BoxGeometry(width, height - 0.35, length), bodyMat);
    body.position.set(0, (height - 0.35) / 2 + 0.25, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // 顶棚与空调箱
    const roof = new THREE.Mesh(new THREE.BoxGeometry(width - 0.14, 0.24, length - 0.2), roofMat);
    roof.position.set(0, height - 0.02, 0);
    roof.receiveShadow = true;
    group.add(roof);

    // 侧面腰线涂装
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(width + 0.06, 0.34, length + 0.04), stripeMat);
    stripe.position.set(0, 1.38, 0);
    group.add(stripe);

    // 车头驾驶窗（朝向玩家 +Z）
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(width - 0.42, 0.95, 0.12), windowMat);
    windshield.position.set(0, 2.25, length / 2 + 0.02);
    group.add(windshield);

    // 两侧车窗
    for (const side of [-1, 1]) {
      for (let w = -2; w <= 2; w++) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.82, 1.75), windowMat);
        win.position.set(side * (width / 2 + 0.01), 2.15, w * 2.35);
        group.add(win);
      }
    }

    // 车头双大灯
    for (const side of [-1, 1]) {
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 12), headlightMat);
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(side * 0.72, 0.98, length / 2 + 0.04);
      group.add(lamp);
    }

    // 如果是斜坡列车，在朝向玩家的 +Z 端加装黄色引导上坡斜板
    const rampLength = kind === 'ramp-train' ? 6.6 : 0;
    if (kind === 'ramp-train') {
      const rampGeom = new THREE.BoxGeometry(width - 0.12, 0.22, Math.hypot(rampLength, height));
      const rampMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.3,
        roughness: 0.4,
      });
      const ramp = new THREE.Mesh(rampGeom, rampMat);
      ramp.position.set(0, height / 2, length / 2 + rampLength / 2);
      ramp.rotation.x = Math.atan2(height, rampLength);
      ramp.receiveShadow = true;
      group.add(ramp);
    }

    group.position.set(LANE_X[lane], 0, z);
    this.root.add(group);
    this.obstacles.push({
      id: this.nextId++,
      kind,
      lane,
      mesh: group,
      z,
      length,
      minY: 0,
      maxY: height,
      walkableTop: true,
      rampLength,
      extraSpeed: kind === 'train-moving' ? 17 : 0,
      hitConsumed: false,
    });
  }

  private spawnCoinLine(lane: number, startZ: number, count: number, y: number, stepZ: number): void {
    for (let i = 0; i < count; i++) {
      this.addCoin(lane, y, startZ - i * stepZ, i * 0.35);
    }
  }

  private spawnJumpCoinArc(lane: number, centerZ: number): void {
    const offsets = [-3.6, -1.8, 0, 1.8, 3.6];
    const heights = [1.1, 2.15, 2.75, 2.15, 1.1];
    offsets.forEach((dz, idx) => {
      this.addCoin(lane, heights[idx], centerZ + dz, idx * 0.4);
    });
  }

  private addCoin(lane: number, y: number, z: number, spinOffset: number): void {
    const group = new THREE.Group();
    const disc = new THREE.Mesh(this.coinGeom, this.coinMat);
    disc.rotation.z = Math.PI / 2;
    const fin = new THREE.Mesh(this.coinFinGeom, this.coinMat);
    fin.rotation.x = Math.PI / 2;
    fin.position.z = 0.46;
    group.add(disc, fin);
    const x = LANE_X[lane];
    group.position.set(x, y, z);
    this.root.add(group);

    this.coins.push({
      mesh: group,
      lane,
      x,
      y,
      z,
      collected: false,
      spinOffset,
    });
  }

  private spawnPowerup(lane: number, z: number, y: number, kind: PowerupKind): void {
    const group = new THREE.Group();
    const colorMap: Record<PowerupKind, number> = {
      magnet: 0xec4899,
      boost: 0xf97316,
      shield: 0x38bdf8,
    };
    const col = colorMap[kind];
    const coreMat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.5,
    });
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78 });

    const core =
      kind === 'boost'
        ? new THREE.Mesh(new THREE.OctahedronGeometry(0.54, 0), coreMat)
        : kind === 'magnet'
          ? new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.16, 10, 18, Math.PI * 1.45), coreMat)
          : new THREE.Mesh(new THREE.IcosahedronGeometry(0.52, 0), coreMat);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.05, 8, 22), ringMat);
    halo.rotation.x = Math.PI / 3;
    group.add(core, halo);
    group.position.set(LANE_X[lane], y, z);
    this.root.add(group);

    this.powerups.push({
      kind,
      mesh: group,
      lane,
      y,
      z,
      collected: false,
    });
  }
}
