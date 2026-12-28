import * as THREE from 'three';
import { createRoadsideProp } from './models.js';

export const ROAD_WIDTH = 16;
export const RACE_DISTANCE = 2200; // meters to finish line

export class RoadManager {
  constructor(scene) {
    this.scene = scene;
    this.segments = [];
    this.props = [];
    this.segLength = 40;
    this.numSegments = 16;

    const roadMat = new THREE.MeshStandardMaterial({ color: 0x2a2a32, roughness: 0.88 });
    const groundMat = new THREE.MeshStandardMaterial({ color: 0xc27d48, roughness: 0.95 });
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xffd54f });
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const roadGeo = new THREE.PlaneGeometry(ROAD_WIDTH, this.segLength);
    roadGeo.rotateX(-Math.PI / 2);

    const groundGeo = new THREE.PlaneGeometry(180, this.segLength);
    groundGeo.rotateX(-Math.PI / 2);

    const dashGeo = new THREE.PlaneGeometry(0.32, 6);
    dashGeo.rotateX(-Math.PI / 2);

    const edgeGeo = new THREE.PlaneGeometry(0.35, this.segLength);
    edgeGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < this.numSegments; i++) {
      const seg = new THREE.Group();
      const zPos = -i * this.segLength;

      const ground = new THREE.Mesh(groundGeo, groundMat);
      ground.position.y = -0.05;
      ground.receiveShadow = true;
      seg.add(ground);

      const road = new THREE.Mesh(roadGeo, roadMat);
      road.receiveShadow = true;
      seg.add(road);

      // Edge lines
      const leftEdge = new THREE.Mesh(edgeGeo, edgeMat);
      leftEdge.position.set(-ROAD_WIDTH / 2 + 0.4, 0.01, 0);
      seg.add(leftEdge);

      const rightEdge = new THREE.Mesh(edgeGeo, edgeMat);
      rightEdge.position.set(ROAD_WIDTH / 2 - 0.4, 0.01, 0);
      seg.add(rightEdge);

      // Dashed lane dividers
      for (const laneX of [-ROAD_WIDTH / 4, 0, ROAD_WIDTH / 4]) {
        for (let d = -12; d <= 12; d += 12) {
          const dash = new THREE.Mesh(dashGeo, lineMat);
          dash.position.set(laneX, 0.015, d);
          seg.add(dash);
        }
      }

      // Roadside props
      for (let side of [-1, 1]) {
        if (Math.random() < 0.85) {
          const prop = createRoadsideProp(Math.random() < 0.75 ? 'cactus' : 'sign');
          prop.position.set(side * (ROAD_WIDTH / 2 + 3.5 + Math.random() * 8), 0, (Math.random() - 0.5) * this.segLength);
          seg.add(prop);
        }
      }

      seg.position.z = zPos;
      this.scene.add(seg);
      this.segments.push(seg);
    }

    // Finish Line Arch
    this.finishArch = new THREE.Group();
    const pillarGeo = new THREE.BoxGeometry(0.8, 7, 0.8);
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xff4500 });
    const pL = new THREE.Mesh(pillarGeo, pillarMat);
    pL.position.set(-ROAD_WIDTH / 2 - 0.5, 3.5, 0);
    const pR = new THREE.Mesh(pillarGeo, pillarMat);
    pR.position.set(ROAD_WIDTH / 2 + 0.5, 3.5, 0);
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(ROAD_WIDTH + 2, 1.8, 0.6),
      new THREE.MeshBasicMaterial({ color: 0xffea00 })
    );
    banner.position.set(0, 6.5, 0);
    this.finishArch.add(pL, pR, banner);
    this.finishArch.position.z = -RACE_DISTANCE;
    this.scene.add(this.finishArch);
  }

  update(playerZ) {
    const totalLen = this.numSegments * this.segLength;
    for (const seg of this.segments) {
      if (seg.position.z > playerZ + this.segLength * 1.5) {
        seg.position.z -= totalLen;
      }
    }
  }
}
