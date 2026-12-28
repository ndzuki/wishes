import * as THREE from 'three';

export class RoadTrack {
  constructor(scene) {
    this.scene = scene;
    this.roadSegments = [];
    this.props = [];
    this.segmentLength = 40;
    this.segmentCount = 18;
    this.roadWidth = 14;

    // 材质
    this.roadMat = new THREE.MeshStandardMaterial({
      color: 0x222f3e,
      roughness: 0.8
    });
    this.shoulderMat = new THREE.MeshStandardMaterial({
      color: 0x10ac84, // 沿海热带草坪与沙滩绿地
      roughness: 0.9
    });
    this.kerbWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
    this.kerbRedMat = new THREE.MeshStandardMaterial({ color: 0xee5253 });
    this.lineMat = new THREE.MeshBasicMaterial({ color: 0xfeca57 });

    this.initTrack();
  }

  initTrack() {
    for (let i = 0; i < this.segmentCount; i++) {
      const seg = this.createSegment(i * this.segmentLength);
      this.roadSegments.push(seg);
      this.scene.add(seg.group);
    }
  }

  createSegment(zPos) {
    const group = new THREE.Group();
    group.position.z = zPos;

    // 1. 主路面
    const roadGeo = new THREE.PlaneGeometry(this.roadWidth, this.segmentLength);
    roadGeo.rotateX(-Math.PI / 2);
    const roadMesh = new THREE.Mesh(roadGeo, this.roadMat);
    roadMesh.receiveShadow = true;
    group.add(roadMesh);

    // 2. 双黄虚线 / 道路中心线
    const lineGeo = new THREE.PlaneGeometry(0.3, this.segmentLength * 0.5);
    lineGeo.rotateX(-Math.PI / 2);
    const centerLine = new THREE.Mesh(lineGeo, this.lineMat);
    centerLine.position.y = 0.02;
    group.add(centerLine);

    // 3. 两侧路肩与警示路缘石 (Kerbs)
    const kerbGeo = new THREE.BoxGeometry(0.6, 0.2, this.segmentLength);
    const kerbL = new THREE.Mesh(kerbGeo, this.kerbRedMat);
    kerbL.position.set(-this.roadWidth / 2 - 0.3, 0.08, 0);
    group.add(kerbL);

    const kerbR = new THREE.Mesh(kerbGeo, this.kerbWhiteMat);
    kerbR.position.set(this.roadWidth / 2 + 0.3, 0.08, 0);
    group.add(kerbR);

    // 4. 路侧地形（沙滩海滨野外）
    const groundGeo = new THREE.PlaneGeometry(80, this.segmentLength);
    groundGeo.rotateX(-Math.PI / 2);
    const groundL = new THREE.Mesh(groundGeo, this.shoulderMat);
    groundL.position.set(-this.roadWidth / 2 - 40, -0.05, 0);
    group.add(groundL);

    const groundR = new THREE.Mesh(groundGeo, this.shoulderMat);
    groundR.position.set(this.roadWidth / 2 + 40, -0.05, 0);
    group.add(groundR);

    // 5. 沿路景观物件 (椰子树、路灯、广告牌)
    this.addTrackDecors(group, zPos);

    return {
      group,
      z: zPos
    };
  }

  addTrackDecors(segGroup, z) {
    const sides = [-1, 1];
    for (const side of sides) {
      const posX = (this.roadWidth / 2 + 3.0 + Math.random() * 5) * side;
      const r = Math.random();

      if (r < 0.6) {
        // 椰子树
        const palm = new THREE.Group();
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x795548, roughness: 0.9 });
        const leafMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.6 });

        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.45, 6, 6), trunkMat);
        trunk.position.y = 3;
        trunk.rotation.z = side * 0.12;
        palm.add(trunk);

        // 树冠
        for (let j = 0; j < 6; j++) {
          const leaf = new THREE.Mesh(new THREE.ConeGeometry(1.0, 4.0, 4), leafMat);
          leaf.rotation.x = 0.9;
          leaf.rotation.y = (j * Math.PI * 2) / 6;
          leaf.position.set(0, 6, 0);
          palm.add(leaf);
        }
        palm.position.set(posX, 0, (Math.random() - 0.5) * 20);
        segGroup.add(palm);
      } else {
        // 暴力摩托经典警示路牌 / 广告牌
        const signGroup = new THREE.Group();
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 4.0, 6),
          new THREE.MeshStandardMaterial({ color: 0xbdc3c7, metalness: 0.7 })
        );
        pole.position.y = 2.0;
        signGroup.add(pole);

        const boardMat = new THREE.MeshStandardMaterial({
          color: Math.random() > 0.5 ? 0xf39c12 : 0xee5253,
          roughness: 0.4
        });
        const board = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.4, 0.15), boardMat);
        board.position.set(0, 3.6, 0);
        signGroup.add(board);

        signGroup.position.set(posX, 0, (Math.random() - 0.5) * 20);
        segGroup.add(signGroup);
      }
    }
  }

  update(playerZ) {
    const totalSpan = this.segmentLength * this.segmentCount;
    for (const seg of this.roadSegments) {
      // 当路段落后于玩家一定距离，瞬移到前方循环复用
      if (seg.group.position.z < playerZ - this.segmentLength * 2) {
        seg.group.position.z += totalSpan;
      }
    }
  }
}
