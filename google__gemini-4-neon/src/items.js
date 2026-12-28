import * as THREE from 'three';

export const ITEM_TYPES = [
  { id: 'fish', name: '超级鱼干', icon: '🐟', desc: '强力涡轮加速' },
  { id: 'banana', name: '香蕉皮', icon: '🍌', desc: '向后丢出陷阱' },
  { id: 'shell', name: '追踪贝壳', icon: '🐚', desc: '锁定前方对手' },
  { id: 'star', name: '彩虹无敌星', icon: '⭐', desc: '无敌彩虹冲刺' },
];

/**
 * 赛道道具投射物与陷阱管理器（香蕉皮、追踪贝壳）
 */
export class ItemManager {
  constructor(scene) {
    this.scene = scene;
    this.hazards = []; // { type: 'banana'|'shell', mesh, pos, dir, speed, owner, life }
  }

  clear() {
    for (const h of this.hazards) {
      this.scene.remove(h.mesh);
    }
    this.hazards = [];
  }

  spawnBanana(pos, owner) {
    const mesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.65, 1.0, 10),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
    );
    mesh.position.set(pos.x, pos.y + 0.5, pos.z);
    mesh.castShadow = true;
    this.scene.add(mesh);

    this.hazards.push({
      type: 'banana',
      mesh,
      pos: mesh.position,
      owner,
      grace: 0.45, // 防止刚丢出就炸到自己
      life: 25,
    });
  }

  spawnShell(pos, yaw, owner) {
    const group = new THREE.Group();
    const shellBody = new THREE.Mesh(
      new THREE.SphereGeometry(0.75, 14, 12),
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0x991b1b,
        emissiveIntensity: 0.35,
        roughness: 0.25,
      })
    );
    shellBody.scale.set(1, 0.72, 1.15);
    group.add(shellBody);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.14, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xffffff })
    );
    rim.rotation.x = Math.PI / 2;
    group.add(rim);

    group.position.set(pos.x, pos.y + 0.75, pos.z);
    this.scene.add(group);

    this.hazards.push({
      type: 'shell',
      mesh: group,
      pos: group.position,
      yaw,
      speed: 74,
      owner,
      grace: 0.3,
      life: 7.5,
    });
  }

  update(dt, racers, track, onHit) {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.life -= dt;
      if (h.grace > 0) h.grace -= dt;

      if (h.type === 'shell') {
        // 自动追踪最近的前方对手
        let target = null;
        let minDist = 48;
        for (const r of racers) {
          if (r === h.owner) continue;
          const d = r.pos.distanceTo(h.pos);
          if (d < minDist) {
            minDist = d;
            target = r;
          }
        }
        if (target) {
          const desiredYaw = Math.atan2(target.pos.x - h.pos.x, target.pos.z - h.pos.z);
          let diff = desiredYaw - h.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          h.yaw += Math.max(-5.5 * dt, Math.min(5.5 * dt, diff));
        }
        h.pos.x += Math.sin(h.yaw) * h.speed * dt;
        h.pos.z += Math.cos(h.yaw) * h.speed * dt;
        const closest = track.findClosest(h.pos.x, h.pos.z);
        h.pos.y = closest.sample.pos.y + 0.75;
        h.mesh.rotation.y += dt * 10;
      } else {
        h.mesh.rotation.y += dt * 2;
      }

      // 碰撞检测
      let hit = false;
      for (const r of racers) {
        if (r === h.owner && h.grace > 0) continue;
        const dx = r.pos.x - h.pos.x;
        const dz = r.pos.z - h.pos.z;
        if (dx * dx + dz * dz < 2.2 * 2.2) {
          if (r.starTimer <= 0) {
            r.triggerSpinOut();
            if (onHit) onHit(r, h.type, h.owner);
          }
          hit = true;
          break;
        }
      }

      if (hit || h.life <= 0) {
        this.scene.remove(h.mesh);
        this.hazards.splice(i, 1);
      }
    }
  }
}
