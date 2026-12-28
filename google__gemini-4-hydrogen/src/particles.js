import * as THREE from 'three';

export class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.popupsEl = document.getElementById('popups');

    this.featherGeo = new THREE.BoxGeometry(0.24, 0.04, 0.12);
    this.sparkGeo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
  }

  emitFeathers(pos, count = 14, color = 0xffffff) {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.featherGeo, mat);
      mesh.position.copy(pos).add(new THREE.Vector3(
        (Math.random() - 0.5) * 0.8,
        0.8 + Math.random() * 0.8,
        (Math.random() - 0.5) * 0.8
      ));
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 9,
        3 + Math.random() * 6,
        (Math.random() - 0.5) * 9
      );
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel,
        rotVel: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8),
        life: 0.9 + Math.random() * 0.5,
        gravity: 9.5,
      });
    }
  }

  emitSparks(pos, count = 12, color = 0xffcc00) {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.copy(pos).add(new THREE.Vector3(0, 0.5, 0));
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 14,
        2 + Math.random() * 7,
        (Math.random() - 0.5) * 14
      );
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel,
        rotVel: new THREE.Vector3(0, 0, 0),
        life: 0.35 + Math.random() * 0.25,
        gravity: 18,
      });
    }
  }

  spawnPopup(text, worldPos, camera, color = '#ffea00') {
    if (!this.popupsEl) return;
    const v = worldPos.clone();
    v.y += 1.8;
    v.project(camera);
    if (v.z > 1) return;

    const x = (v.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-v.y * 0.5 + 0.5) * window.innerHeight;

    const el = document.createElement('div');
    el.className = 'popup';
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.color = color;
    this.popupsEl.appendChild(el);
    setTimeout(() => el.remove(), 750);
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.x += p.vel.x * dt;
      p.mesh.position.y += p.vel.y * dt;
      p.mesh.position.z += p.vel.z * dt;
      p.mesh.rotation.x += p.rotVel.x * dt;
      p.mesh.rotation.y += p.rotVel.y * dt;
      p.mesh.rotation.z += p.rotVel.z * dt;
      if (p.mesh.position.y < 0.05) {
        p.mesh.position.y = 0.05;
        p.vel.y *= -0.3;
      }
    }
  }
}
