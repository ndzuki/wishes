import * as THREE from 'three';
import { createPelicanRider } from './pelican.js';

export class TrafficAndRivals {
  constructor(scene, soundSystem) {
    this.scene = scene;
    this.audio = soundSystem;
    this.rivals = [];
    this.hazardList = [];
    this.pickupList = [];

    this.rivalNames = ['暴躁海鸥', '狂飙鹈鹕二号', '野猪骑士', '码头恶霸', '飞毛腿企鹅'];
  }

  spawnInitial(playerZ) {
    for (let i = 0; i < 4; i++) {
      const riderObj = createPelicanRider(false, (i % 2) + 1);
      const startZ = playerZ + 8 + i * 16;
      const startX = (i % 2 === 0 ? 1 : -1) * (1.6 + (i * 0.4));
      riderObj.group.position.set(startX, 0, startZ);
      this.scene.add(riderObj.group);

      this.rivals.push({
        name: this.rivalNames[i] || `车手 ${i + 1}`,
        rider: riderObj,
        x: startX,
        z: startZ,
        speed: 35 + Math.random() * 15,
        targetSpeed: 42 + Math.random() * 10,
        hp: 100,
        maxHp: 100,
        isKnockedOut: false,
        knockoutTimer: 0,
        strikeWait: 1.5 + Math.random() * 2,
        swingClock: 0,
        colorVariant: (i % 2) + 1
      });
    }

    for (let i = 0; i < 8; i++) {
      this.spawnHazard(playerZ + 60 + i * 45);
      if (Math.random() > 0.4) {
        this.spawnPickup(playerZ + 40 + i * 50);
      }
    }
  }

  spawnHazard(z) {
    const obsGroup = new THREE.Group();
    const isOil = Math.random() > 0.5;

    if (isOil) {
      const oilGeo = new THREE.CylinderGeometry(1.2, 1.2, 0.05, 12);
      const oilMat = new THREE.MeshStandardMaterial({
        color: 0x111111,
        roughness: 0.1,
        metalness: 0.9
      });
      const oilMesh = new THREE.Mesh(oilGeo, oilMat);
      obsGroup.add(oilMesh);
      obsGroup.userData = { type: 'oil', radius: 1.2 };
    } else {
      const coneMat = new THREE.MeshStandardMaterial({ color: 0xff6b6b });
      const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.9, 10), coneMat);
      cone.position.y = 0.45;
      obsGroup.add(cone);

      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.2, 10), whiteMat);
      ring.position.y = 0.4;
      obsGroup.add(ring);
      obsGroup.userData = { type: 'barrier', radius: 0.8 };
    }

    const x = (Math.random() - 0.5) * 9.5;
    obsGroup.position.set(x, 0, z);
    this.scene.add(obsGroup);
    this.hazardList.push(obsGroup);
  }

  spawnPickup(z) {
    const itemGroup = new THREE.Group();
    const isNitro = Math.random() > 0.5;

    if (isNitro) {
      const bottleMat = new THREE.MeshStandardMaterial({
        color: 0x00d2d3,
        metalness: 0.8,
        roughness: 0.2
      });
      const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.6, 10), bottleMat);
      bottle.position.y = 0.6;
      itemGroup.add(bottle);
      itemGroup.userData = { type: 'nitro', radius: 1.2 };
    } else {
      const fishMat = new THREE.MeshStandardMaterial({
        color: 0xff9f43,
        metalness: 0.5,
        roughness: 0.3
      });
      const fish = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.7, 8), fishMat);
      fish.rotation.z = Math.PI / 2;
      fish.position.y = 0.6;
      itemGroup.add(fish);
      itemGroup.userData = { type: 'fish', radius: 1.2 };
    }

    const x = (Math.random() - 0.5) * 8.5;
    itemGroup.position.set(x, 0, z);
    this.scene.add(itemGroup);
    this.pickupList.push(itemGroup);
  }

  update(delta, player, showFloatText) {
    for (const rival of this.rivals) {
      if (rival.isKnockedOut) {
        rival.knockoutTimer += delta;
        rival.rider.group.rotation.x += delta * 4;
        rival.rider.group.rotation.z += delta * 6;
        rival.rider.group.position.y = Math.max(0.1, rival.rider.group.position.y - delta * 0.5);
        rival.speed = Math.max(0, rival.speed - delta * 30);
        rival.rider.group.position.z += rival.speed * delta;

        if (rival.knockoutTimer > 4.0) {
          rival.isKnockedOut = false;
          rival.knockoutTimer = 0;
          rival.hp = rival.maxHp;
          rival.z = player.z - 40;
          rival.x = (Math.random() - 0.5) * 8;
          rival.speed = player.speed * 0.9;
          rival.rider.group.rotation.set(0, 0, 0);
          rival.rider.group.position.set(rival.x, 0, rival.z);
        }
        continue;
      }

      rival.speed = THREE.MathUtils.lerp(rival.speed, rival.targetSpeed, 0.05);
      rival.z += rival.speed * delta;
      rival.rider.animateWheels(rival.speed * delta);

      const distZ = rival.z - player.z;
      if (Math.abs(distZ) < 25) {
        if (Math.abs(distZ) < 8) {
          const side = Math.sign(player.x - rival.x);
          rival.x += side * delta * 2.2;
        }
      } else {
        rival.x += Math.sin(rival.z * 0.05) * delta * 1.5;
      }
      rival.x = THREE.MathUtils.clamp(rival.x, -5.5, 5.5);

      rival.rider.group.position.set(rival.x, 0, rival.z);
      rival.rider.setLean((rival.x - rival.rider.group.position.x) * 0.5);

      rival.strikeWait -= delta;
      if (rival.strikeWait <= 0) {
        const dx = Math.abs(rival.x - player.x);
        const dz = Math.abs(rival.z - player.z);
        if (dx < 2.0 && dz < 2.2) {
          rival.swingClock = 0.5;
          rival.strikeWait = 2.5 + Math.random() * 2;
          this.audio.triggerSmack();

          player.hp = Math.max(0, player.hp - 18);
          player.x += Math.sign(player.x - rival.x) * 1.2;
          this.audio.triggerShriek();
          showFloatText('被对手抽了一咸鱼！ -18 HP', '#ff4757');
        }
      }

      if (rival.swingClock > 0) {
        rival.swingClock -= delta;
        rival.rider.playAttackAnim(1.0 - rival.swingClock / 0.5);
      }

      if (rival.z < player.z - 80) {
        rival.z = player.z + 60 + Math.random() * 50;
        rival.x = (Math.random() - 0.5) * 8;
        rival.speed = player.speed + (Math.random() * 8 - 4);
      } else if (rival.z > player.z + 200) {
        rival.z = player.z + 80;
      }
    }

    for (let i = this.pickupList.length - 1; i >= 0; i--) {
      const it = this.pickupList[i];
      it.rotation.y += delta * 2.5;

      const dx = it.position.x - player.x;
      const dz = it.position.z - player.z;
      if (Math.abs(dx) < 1.4 && Math.abs(dz) < 1.4) {
        if (it.userData.type === 'nitro') {
          player.nitro = Math.min(100, player.nitro + 45);
          this.audio.triggerBoost();
          showFloatText('⚡ 氮气喷射充能 +45%！', '#00d2d3');
        } else {
          player.hp = Math.min(100, player.hp + 25);
          player.score += 200;
          this.audio.triggerPickup();
          showFloatText('🐟 新鲜大肥鱼！HP+25 & 分数+200', '#ff9f43');
        }

        this.scene.remove(it);
        this.pickupList.splice(i, 1);
        continue;
      }

      if (it.position.z < player.z - 30) {
        it.position.z = player.z + 180 + Math.random() * 50;
        it.position.x = (Math.random() - 0.5) * 8.5;
      }
    }

    for (const obs of this.hazardList) {
      const dx = obs.position.x - player.x;
      const dz = obs.position.z - player.z;
      if (Math.abs(dx) < 1.2 && Math.abs(dz) < 1.1) {
        if (obs.userData.type === 'oil') {
          player.x += (Math.random() > 0.5 ? 1 : -1) * 2.5;
          player.speed *= 0.65;
          this.audio.triggerSmack();
          showFloatText('踩到香蕉皮机油！打滑减速！', '#ffa502');
        } else {
          player.hp = Math.max(0, player.hp - 20);
          player.speed *= 0.4;
          this.audio.triggerWreck();
          showFloatText('💥 猛烈撞击路障！-20 HP', '#ff4757');
        }
        obs.position.z = player.z + 200 + Math.random() * 50;
        obs.position.x = (Math.random() - 0.5) * 9.5;
      }

      if (obs.position.z < player.z - 30) {
        obs.position.z = player.z + 180 + Math.random() * 60;
        obs.position.x = (Math.random() - 0.5) * 9.5;
      }
    }
  }

  checkPlayerAttack(player, showFloatText) {
    let hitCount = 0;
    for (const rival of this.rivals) {
      if (rival.isKnockedOut) continue;
      const dx = rival.x - player.x;
      const dz = rival.z - player.z;

      if (Math.abs(dz) < 2.2 && dx > -0.5 && dx < 2.5) {
        hitCount++;
        rival.hp -= 40;
        rival.x += 1.8;
        this.audio.triggerSmack();
        this.audio.triggerShriek();

        if (rival.hp <= 0) {
          rival.isKnockedOut = true;
          rival.knockoutTimer = 0;
          player.score += 500;
          this.audio.triggerWreck();
          showFloatText(`💥 咸鱼暴击！击飞【${rival.name}】！+500分`, '#2ed573');
        } else {
          showFloatText(`击中【${rival.name}】！HP -40`, '#eccc68');
        }
      }
    }
    return hitCount > 0;
  }
}
