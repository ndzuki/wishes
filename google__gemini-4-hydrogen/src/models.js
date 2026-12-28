import * as THREE from 'three';

export function buildPelicanRider(options = {}) {
  const {
    bikeColor = 0xd92323,
    featherColor = 0xfafafa,
    beakColor = 0xff9900,
    isPlayer = false,
  } = options;

  const root = new THREE.Group();

  // Bike group (leans on turns)
  const bike = new THREE.Group();
  root.add(bike);

  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x222228, roughness: 0.4, metalness: 0.7 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd0d5dd, roughness: 0.2, metalness: 0.9 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: bikeColor, roughness: 0.35, metalness: 0.4 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x151518, roughness: 0.9 });

  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.26, 16);
  wheelGeo.rotateZ(Math.PI / 2);

  const frontWheel = new THREE.Mesh(wheelGeo, tireMat);
  frontWheel.position.set(0, 0.42, -1.05);
  frontWheel.castShadow = true;
  bike.add(frontWheel);

  const rearWheel = new THREE.Mesh(wheelGeo, tireMat);
  rearWheel.position.set(0, 0.42, 0.95);
  rearWheel.castShadow = true;
  bike.add(rearWheel);

  // Chassis & tank
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 1.75), darkMetal);
  chassis.position.set(0, 0.65, -0.05);
  chassis.castShadow = true;
  bike.add(chassis);

  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.32, 0.85), bodyMat);
  tank.position.set(0, 0.95, -0.25);
  tank.castShadow = true;
  bike.add(tank);

  // Front fork & handlebars
  const fork = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.85, 0.16), chromeMat);
  fork.position.set(0, 0.85, -0.88);
  fork.rotation.x = 0.28;
  bike.add(fork);

  const handlebar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.08), chromeMat);
  handlebar.position.set(0, 1.25, -0.72);
  bike.add(handlebar);

  // Exhaust pipes
  const pipeGeo = new THREE.CylinderGeometry(0.07, 0.09, 1.1, 8);
  pipeGeo.rotateX(Math.PI / 2);
  const leftPipe = new THREE.Mesh(pipeGeo, chromeMat);
  leftPipe.position.set(-0.28, 0.48, 0.65);
  bike.add(leftPipe);

  const rightPipe = new THREE.Mesh(pipeGeo, chromeMat);
  rightPipe.position.set(0.28, 0.48, 0.65);
  bike.add(rightPipe);

  // Taillight
  const tailMat = new THREE.MeshBasicMaterial({ color: isPlayer ? 0xff2a00 : 0xffaa00 });
  const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.1), tailMat);
  tailLight.position.set(0, 0.88, 0.92);
  bike.add(tailLight);

  // --- PELICAN RIDER ---
  const rider = new THREE.Group();
  rider.position.set(0, 1.05, 0.12);
  bike.add(rider);

  const featherMat = new THREE.MeshStandardMaterial({ color: featherColor, roughness: 0.7 });
  const beakMat = new THREE.MeshStandardMaterial({ color: beakColor, roughness: 0.45 });
  const shadesMat = new THREE.MeshBasicMaterial({ color: 0x111111 });

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.52), featherMat);
  torso.position.set(0, 0.36, 0);
  torso.rotation.x = -0.22;
  torso.castShadow = true;
  rider.add(torso);

  // Wings (pivoted for flapping & melee)
  const wingGeo = new THREE.BoxGeometry(0.14, 0.42, 0.65);
  const leftWing = new THREE.Mesh(wingGeo, featherMat);
  leftWing.position.set(-0.36, 0.45, -0.08);
  leftWing.rotation.z = 0.25;
  rider.add(leftWing);

  const rightWing = new THREE.Mesh(wingGeo, featherMat);
  rightWing.position.set(0.36, 0.45, -0.08);
  rightWing.rotation.z = -0.25;
  rider.add(rightWing);

  // Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.88, -0.14);
  rider.add(headGroup);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), featherMat);
  head.castShadow = true;
  headGroup.add(head);

  // Cool sunglasses
  const shades = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.14), shadesMat);
  shades.position.set(0, 0.05, -0.16);
  headGroup.add(shades);

  // Iconic Pelican Beak + Pouch
  const upperBeak = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.68), beakMat);
  upperBeak.position.set(0, -0.01, -0.48);
  headGroup.add(upperBeak);

  const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.56), new THREE.MeshStandardMaterial({ color: 0xffb700, roughness: 0.5 }));
  pouch.position.set(0, -0.14, -0.43);
  headGroup.add(pouch);

  return {
    root,
    bike,
    rider,
    headGroup,
    leftWing,
    rightWing,
    frontWheel,
    rearWheel,
  };
}

export function createTrafficCar(color = 0x3b82f6) {
  const car = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.3 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15, metalness: 0.8 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.85, 4.4), bodyMat);
  base.position.y = 0.72;
  base.castShadow = true;
  base.receiveShadow = true;
  car.add(base);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.7, 2.2), glassMat);
  cabin.position.set(0, 1.45, 0.15);
  cabin.castShadow = true;
  car.add(cabin);

  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelPositions = [
    [-1.05, 0.38, -1.35],
    [1.05, 0.38, -1.35],
    [-1.05, 0.38, 1.35],
    [1.05, 0.38, 1.35],
  ];
  for (const [x, y, z] of wheelPositions) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(x, y, z);
    car.add(w);
  }

  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff1e00 });
  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.08), tailMat);
  tailL.position.set(-0.68, 0.8, 2.21);
  car.add(tailL);
  const tailR = tailL.clone();
  tailR.position.x = 0.68;
  car.add(tailR);

  return car;
}

export function createPickup(type) {
  const group = new THREE.Group();
  let color = 0x00d2ff;
  if (type === 'fishbat') color = 0xff9d00;
  else if (type === 'sardine') color = 0xffea00;

  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });

  const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), mat);
  mesh.position.y = 1.0;
  group.add(mesh);

  return group;
}

export function createRoadsideProp(type) {
  const group = new THREE.Group();
  if (type === 'cactus') {
    const mat = new THREE.MeshStandardMaterial({ color: 0x2d8a4e, roughness: 0.8 });
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.8, 0.5), mat);
    trunk.position.y = 1.4;
    trunk.castShadow = true;
    group.add(trunk);

    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.4, 0.4), mat);
    armL.position.set(-0.5, 1.7, 0);
    group.add(armL);
    const armLUp = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.9, 0.4), mat);
    armLUp.position.set(-0.7, 2.1, 0);
    group.add(armLUp);
  } else {
    // Highway sign / pole
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6 });
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.6, 0.18), poleMat);
    pole.position.y = 1.8;
    group.add(pole);

    const signMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.1, 0.12), signMat);
    sign.position.set(0, 3.1, 0);
    group.add(sign);
  }
  return group;
}
