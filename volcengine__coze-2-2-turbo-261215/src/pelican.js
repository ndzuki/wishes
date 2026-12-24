import {
  THREE,
  material,
  put,
  ball,
  box,
  rod,
  stretch,
  curveTube,
  damp,
} from "./kit.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function makeBeak() {
  const rings = [
    { z: -0.18, y: -0.02, w: 0.285, h: 0.17 },
    { z: -0.43, y: -0.025, w: 0.335, h: 0.155 },
    { z: -0.82, y: -0.055, w: 0.285, h: 0.115 },
    { z: -1.18, y: -0.095, w: 0.15, h: 0.072 },
    { z: -1.34, y: -0.125, w: 0.028, h: 0.032 },
  ];
  const sides = 12;
  const positions = [];
  const indices = [];

  for (const ring of rings) {
    for (let j = 0; j < sides; j += 1) {
      const angle = (j / sides) * Math.PI * 2;
      positions.push(
        Math.cos(angle) * ring.w,
        ring.y + Math.sin(angle) * ring.h,
        ring.z,
      );
    }
  }

  for (let i = 0; i < rings.length - 1; i += 1) {
    for (let j = 0; j < sides; j += 1) {
      const a = i * sides + j;
      const b = i * sides + ((j + 1) % sides);
      const c = (i + 1) * sides + j;
      const d = (i + 1) * sides + ((j + 1) % sides);
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function makeScarf(surface) {
  const segments = 14;
  const scarf = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 10, 7),
    surface,
    segments + 1,
  );
  scarf.castShadow = true;
  scarf.frustumCulled = false;
  scarf.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return { scarf, segments };
}

function makeWheel(tire, rim, spoke, sidewall) {
  const anchor = new THREE.Group();
  const spin = new THREE.Group();
  anchor.add(spin);

  const tyre = put(spin, new THREE.TorusGeometry(0.525, 0.066, 12, 40), tire);
  tyre.rotation.y = Math.PI / 2;

  const rimMesh = put(spin, new THREE.TorusGeometry(0.438, 0.019, 8, 36), rim);
  rimMesh.rotation.y = Math.PI / 2;

  for (const x of [-0.057, 0.057]) {
    const stripe = put(spin, new THREE.TorusGeometry(0.526, 0.011, 6, 36), sidewall);
    stripe.rotation.y = Math.PI / 2;
    stripe.position.x = x;
    stripe.castShadow = false;
  }

  const hub = put(spin, new THREE.CylinderGeometry(0.055, 0.055, 0.25, 12), rim);
  hub.rotation.z = Math.PI / 2;

  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2;
    const endpoint = V(0, Math.cos(angle) * 0.425, Math.sin(angle) * 0.425);
    stretch(rod(spin, spoke, 0.0055, 6), V(0, 0, 0), endpoint);
  }

  const valve = box(spin, rim, 0, 0.39, 0.045, 0.018, 0.075, 0.018);
  valve.rotation.x = 0.12;
  return { anchor, spin };
}

function makeFoot(surface) {
  const foot = new THREE.Group();
  ball(foot, surface, 0, 0, -0.08, 0.155, 0.047, 0.235, 14);
  for (let i = -1; i <= 1; i += 1) {
    const start = V(i * 0.035, 0.002, -0.12);
    const end = V(i * 0.105, -0.004, -0.31 + Math.abs(i) * 0.025);
    stretch(rod(foot, surface, 0.022, 7), start, end);
  }
  return foot;
}

export function buildRig() {
  const root = new THREE.Group();
  const rider = new THREE.Group();
  root.add(rider);

  const feather = material("#fff5df", { roughness: 0.92 });
  const featherDim = material("#e7e5d5", { roughness: 0.95 });
  const orange = material("#ef9245", { roughness: 0.72 });
  const beakGold = material("#f4aa3f", { roughness: 0.62, side: THREE.DoubleSide });
  const pouch = material("#ec7f45", { roughness: 0.78 });
  const eye = material("#142d32", { roughness: 0.25 });
  const glint = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  const helmet = material("#1c7078", { roughness: 0.48, metalness: 0.08 });
  const helmetLine = material("#f6e6c4", { roughness: 0.7 });
  const scarfMat = material("#197b83", {
    roughness: 0.9,
    side: THREE.DoubleSide,
  });

  const framePaint = material("#dc553e", { roughness: 0.38, metalness: 0.22 });
  const frameLight = material("#ef7154", { roughness: 0.42, metalness: 0.16 });
  const tyreMaterial = material("#23383d", { roughness: 0.88 });
  const sidewall = material("#f2e5c9", { roughness: 0.8 });
  const chrome = material("#d8d9cb", { roughness: 0.28, metalness: 0.72 });
  const brass = material("#d9a752", { roughness: 0.32, metalness: 0.65 });
  const leather = material("#754936", { roughness: 0.82 });
  const fenderPaint = material("#f3e3c1", { roughness: 0.5, metalness: 0.08 });
  const blanketMat = material("#2d7c78", { roughness: 0.95 });

  // Bicycle wheels and cream fenders.
  const rearWheel = makeWheel(tyreMaterial, chrome, chrome, sidewall);
  rearWheel.anchor.position.set(0, 0.64, 0.88);
  root.add(rearWheel.anchor);

  const frontSteer = new THREE.Group();
  frontSteer.position.set(0, 0.64, -0.98);
  root.add(frontSteer);
  const frontWheel = makeWheel(tyreMaterial, chrome, chrome, sidewall);
  frontSteer.add(frontWheel.anchor);

  function addFender(parent, z = 0) {
    const turn = new THREE.Group();
    turn.position.z = z;
    turn.rotation.y = Math.PI / 2;
    parent.add(turn);
    const arc = Math.PI * 0.76;
    const fender = put(
      turn,
      new THREE.TorusGeometry(0.594, 0.036, 8, 30, arc),
      fenderPaint,
    );
    fender.rotation.z = (Math.PI - arc) / 2;
    fender.castShadow = false;
    for (const edge of [-1, 1]) {
      const stay = rod(parent, chrome, 0.009, 6);
      stretch(
        stay,
        V(edge * 0.07, 0, z),
        V(edge * 0.07, 0.4, z - 0.31),
      );
    }
  }
  addFender(rearWheel.anchor);
  addFender(frontSteer);

  const rearHub = V(0, 0.64, 0.88);
  const frontHub = V(0, 0.64, -0.98);
  const crankCenter = V(0, 0.66, 0.12);
  const seatJoint = V(0, 1.28, 0.34);
  const headTop = V(0, 1.34, -0.7);
  const headBottom = V(0, 1.08, -0.82);

  function tube(start, end, radius = 0.043, surface = framePaint) {
    return stretch(rod(root, surface, radius, 12), start, end);
  }

  tube(crankCenter, seatJoint, 0.047);
  tube(crankCenter, headBottom, 0.052);
  tube(seatJoint, headTop, 0.041);
  tube(headBottom, headTop, 0.055, frameLight);
  tube(rearHub, crankCenter, 0.028);
  tube(rearHub, seatJoint, 0.027);
  for (const side of [-1, 1]) {
    tube(V(side * 0.085, 0.64, -0.98), V(side * 0.085, 1.11, -0.8), 0.032, framePaint);
    tube(V(side * 0.07, 0.64, 0.88), V(side * 0.07, 1.28, 0.34), 0.024);
  }
  tube(headTop, V(0, 1.58, -0.82), 0.031, chrome);

  // Chain, chainring and rear cog.
  const chainMat = material("#3c4644", { roughness: 0.5, metalness: 0.55 });
  tube(V(-0.19, 0.8, 0.12), V(-0.19, 0.73, 0.88), 0.011, chainMat);
  tube(V(-0.19, 0.52, 0.12), V(-0.19, 0.55, 0.88), 0.011, chainMat);
  const chainring = put(
    root,
    new THREE.CylinderGeometry(0.185, 0.185, 0.032, 28),
    brass,
    -0.19,
    0.66,
    0.12,
  );
  chainring.rotation.z = Math.PI / 2;
  const cog = put(
    root,
    new THREE.CylinderGeometry(0.082, 0.082, 0.04, 18),
    chainMat,
    -0.19,
    0.64,
    0.88,
  );
  cog.rotation.z = Math.PI / 2;

  // Saddle and a small rolled blanket on the rear rack.
  ball(root, leather, 0, 1.35, 0.35, 0.245, 0.085, 0.32, 18);
  ball(root, leather, 0, 1.325, 0.1, 0.12, 0.052, 0.22, 16);
  tube(V(0, 1.26, 0.34), V(0, 1.32, 0.34), 0.026, chrome);

  for (const x of [-0.18, 0.18]) {
    tube(V(x, 1.27, 0.58), V(x, 1.27, 1.08), 0.018, chrome);
    tube(V(x, 1.27, 1.04), V(x, 0.72, 0.9), 0.014, chrome);
  }
  const blanket = put(
    root,
    new THREE.CylinderGeometry(0.145, 0.145, 0.59, 18),
    blanketMat,
    0,
    1.42,
    0.86,
  );
  blanket.rotation.z = Math.PI / 2;
  for (const x of [-0.18, 0.18]) {
    const strap = put(
      root,
      new THREE.TorusGeometry(0.148, 0.018, 6, 20),
      leather,
      x,
      1.42,
      0.86,
    );
    strap.rotation.y = Math.PI / 2;
    strap.castShadow = false;
  }

  // Handlebar and bell.
  const bar = new THREE.Group();
  bar.position.set(0, 1.58, -0.84);
  root.add(bar);
  curveTube(
    bar,
    chrome,
    [
      V(-0.5, -0.015, -0.1),
      V(-0.28, 0.035, -0.025),
      V(0, 0.025, 0),
      V(0.28, 0.035, -0.025),
      V(0.5, -0.015, -0.1),
    ],
    0.025,
    24,
  );
  for (const side of [-1, 1]) {
    stretch(
      rod(bar, leather, 0.043, 10),
      V(side * 0.4, 0.012, -0.055),
      V(side * 0.55, -0.02, -0.13),
    );
    const brake = curveTube(
      bar,
      chrome,
      [
        V(side * 0.37, 0.015, -0.05),
        V(side * 0.39, -0.07, -0.1),
        V(side * 0.36, -0.13, -0.12),
      ],
      0.01,
      8,
    );
    brake.castShadow = false;
  }

  const bell = new THREE.Group();
  bell.position.set(0.24, 0.075, -0.025);
  bar.add(bell);
  const bellBase = put(bell, new THREE.CylinderGeometry(0.075, 0.085, 0.035, 18), brass);
  bellBase.position.y = 0.005;
  const bellDome = put(
    bell,
    new THREE.SphereGeometry(0.075, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2),
    brass,
    0,
    0.02,
    0,
  );
  bellDome.scale.y = 0.78;
  ball(bell, chrome, 0, 0.083, 0, 0.018, 0.018, 0.018, 10);

  // Pelican body, tail and neck.
  ball(rider, feather, 0, 1.7, 0.18, 0.61, 0.67, 0.8, 26);
  ball(rider, feather, 0, 1.78, -0.28, 0.49, 0.55, 0.5, 22);
  ball(rider, featherDim, 0, 1.54, 0.48, 0.45, 0.4, 0.43, 18);

  for (let i = -1; i <= 1; i += 1) {
    const tail = put(
      rider,
      new THREE.ConeGeometry(0.115, 0.58, 8),
      i === 0 ? feather : featherDim,
      i * 0.14,
      1.68 + Math.abs(i) * 0.025,
      0.84,
    );
    tail.rotation.x = Math.PI / 2 + 0.16;
    tail.rotation.z = i * 0.18;
  }

  curveTube(
    rider,
    feather,
    [
      V(0, 1.9, -0.28),
      V(0, 2.13, -0.43),
      V(0, 2.34, -0.72),
      V(0, 2.45, -1.0),
    ],
    0.225,
    22,
  );

  // Head group includes eyes, beak and helmet, so it can look into a turn.
  const head = new THREE.Group();
  head.position.set(0, 2.47, -1.03);
  rider.add(head);
  ball(head, feather, 0, 0, 0, 0.34, 0.35, 0.38, 24);

  const upperBeak = put(head, makeBeak(), beakGold);
  upperBeak.castShadow = true;
  ball(head, pouch, 0, -0.17, -0.72, 0.265, 0.175, 0.61, 22);
  const hook = put(head, new THREE.ConeGeometry(0.052, 0.16, 8), pouch, 0, -0.13, -1.37);
  hook.rotation.x = -Math.PI / 2.35;

  for (const side of [-1, 1]) {
    ball(head, eye, side * 0.267, 0.095, -0.225, 0.073, 0.082, 0.06, 16);
    ball(head, glint, side * 0.309, 0.124, -0.258, 0.022, 0.025, 0.018, 10);
    const mouth = curveTube(
      head,
      pouch,
      [
        V(side * 0.286, -0.055, -0.3),
        V(side * 0.31, -0.075, -0.55),
        V(side * 0.245, -0.105, -0.93),
        V(side * 0.11, -0.125, -1.23),
      ],
      0.012,
      14,
    );
    mouth.castShadow = false;
  }

  const helmetCap = put(
    head,
    new THREE.SphereGeometry(0.382, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    helmet,
    0,
    0.13,
    0.015,
  );
  helmetCap.scale.set(1, 0.86, 1.06);
  curveTube(
    head,
    helmetLine,
    [
      V(0, 0.15, -0.37),
      V(0, 0.39, -0.25),
      V(0, 0.47, 0),
      V(0, 0.39, 0.27),
      V(0, 0.15, 0.39),
    ],
    0.022,
    18,
  );
  const brim = ball(head, helmet, 0, 0.12, -0.32, 0.31, 0.035, 0.19, 18);
  brim.rotation.x = -0.08;
  for (const side of [-1, 1]) {
    for (const z of [-0.11, 0.08]) {
      const vent = ball(head, eye, side * 0.19, 0.395, z, 0.055, 0.018, 0.09, 10);
      vent.rotation.z = side * 0.2;
      vent.castShadow = false;
    }
  }

  // Wings reach the handlebar rather than floating beside the body.
  for (const side of [-1, 1]) {
    const shoulder = V(side * 0.47, 1.86, -0.12);
    const elbow = V(side * 0.64, 1.66, -0.47);
    const grip = V(side * 0.45, 1.59, -0.89);
    stretch(rod(rider, feather, 0.145, 14), shoulder, elbow);
    stretch(rod(rider, feather, 0.105, 12), elbow, grip);
    ball(rider, feather, shoulder.x, shoulder.y, shoulder.z, 0.18, 0.19, 0.2, 16);
    ball(rider, feather, elbow.x, elbow.y, elbow.z, 0.12, 0.12, 0.14, 14);
    ball(rider, feather, grip.x, grip.y, grip.z, 0.105, 0.085, 0.13, 14);
    for (let i = 0; i < 3; i += 1) {
      const featherTip = put(
        rider,
        new THREE.ConeGeometry(0.055, 0.36, 7),
        i === 1 ? featherDim : feather,
        side * (0.61 + i * 0.035),
        1.62 - i * 0.025,
        -0.31 + i * 0.035,
      );
      featherTip.rotation.x = Math.PI / 2 + 0.28;
      featherTip.rotation.z = side * (0.12 + i * 0.08);
    }
  }

  const scarfBand = put(
    rider,
    new THREE.TorusGeometry(0.235, 0.052, 8, 22),
    scarfMat,
    0,
    2.27,
    -0.72,
  );
  scarfBand.rotation.x = Math.PI / 2;
  scarfBand.scale.set(1.03, 1.12, 1);
  const { scarf, segments } = makeScarf(scarfMat);
  rider.add(scarf);
  const scarfPoints = Array.from({ length: segments + 1 }, () => V(0, 0, 0));
  const scarfDummy = new THREE.Object3D();
  const scarfAxis = V(0, 0, 1);
  const scarfDir = V(0, 0, 1);

  // Two legs are solved against the moving pedals.
  const legs = [];
  for (const side of [-1, 1]) {
    const thigh = rod(root, feather, 0.145, 12);
    const shin = rod(root, orange, 0.061, 10);
    const hipJoint = ball(root, feather, 0, 0, 0, 0.18, 0.18, 0.18, 14);
    const knee = ball(root, orange, 0, 0, 0, 0.083, 0.083, 0.083, 12);
    const foot = makeFoot(orange);
    root.add(foot);
    const pedal = box(root, tyreMaterial, 0, 0, 0, 0.2, 0.045, 0.12);
    const crank = rod(root, chrome, 0.022, 8);
    legs.push({ side, thigh, shin, hipJoint, knee, foot, pedal, crank });
  }

  const tempDelta = V(0, 0, 0);
  const tempDir = V(0, 0, 0);
  const tempBase = V(0, 0, 0);
  const tempPole = V(0, 0, 0);
  const tempBend = V(0, 0, 0);
  const tempKnee = V(0, 0, 0);

  function solveLeg(data, hip, ankle) {
    const upperLength = 0.47;
    const lowerLength = 0.54;
    tempDelta.subVectors(ankle, hip);
    const distance = THREE.MathUtils.clamp(
      tempDelta.length(),
      0.18,
      upperLength + lowerLength - 0.015,
    );
    tempDir.copy(tempDelta).multiplyScalar(1 / Math.max(0.001, tempDelta.length()));
    const along = (upperLength * upperLength - lowerLength * lowerLength + distance * distance) / (2 * distance);
    const height = Math.sqrt(Math.max(0, upperLength * upperLength - along * along));
    tempBase.copy(hip).addScaledVector(tempDir, along);
    tempPole.set(data.side * 0.22, 0.05, -1);
    tempBend.copy(tempPole).addScaledVector(tempDir, -tempPole.dot(tempDir));
    if (tempBend.lengthSq() < 0.001) tempBend.set(0, 0, -1);
    tempBend.normalize();
    tempKnee.copy(tempBase).addScaledVector(tempBend, height);

    stretch(data.thigh, hip, tempKnee);
    stretch(data.shin, tempKnee, ankle);
    data.hipJoint.position.copy(hip);
    data.knee.position.copy(tempKnee);
    data.foot.position.set(ankle.x, ankle.y - 0.075, ankle.z - 0.035);
    data.foot.rotation.x = -0.06;
  }

  let bellTimer = 0;

  function ringBell() {
    bellTimer = 0.55;
  }

  function update(time, distance, speed, steer, dt) {
    const bob = Math.sin(distance * 2.3) * 0.014 * THREE.MathUtils.clamp(speed / 3, 0, 1);
    rider.position.y = bob;
    rider.rotation.x = -0.025 - THREE.MathUtils.clamp(speed / 18, 0, 1) * 0.035;
    head.rotation.y = damp(head.rotation.y, -0.13 - steer * 0.1 + Math.sin(time * 0.55) * 0.018, 5, dt);
    head.rotation.z = Math.sin(time * 1.1) * 0.008;

    const wheelAngle = -distance / 0.525;
    rearWheel.spin.rotation.x = wheelAngle;
    frontWheel.spin.rotation.x = wheelAngle;
    frontSteer.rotation.y = damp(frontSteer.rotation.y, -steer * 0.27, 9, dt);
    bar.rotation.y = damp(bar.rotation.y, -steer * 0.32, 9, dt);
    root.rotation.y = damp(root.rotation.y, -steer * 0.16, 7, dt);
    root.rotation.z = damp(root.rotation.z, -steer * 0.095, 7, dt);

    const crankAngle = -distance * 0.78;
    for (let i = 0; i < legs.length; i += 1) {
      const data = legs[i];
      const phase = crankAngle + (i === 1 ? Math.PI : 0);
      const pedalY = 0.66 + Math.cos(phase) * 0.245;
      const pedalZ = 0.12 + Math.sin(phase) * 0.245;
      const pedalX = data.side * 0.245;
      const pedalPos = V(pedalX, pedalY, pedalZ);
      data.pedal.position.copy(pedalPos);
      data.pedal.rotation.x = 0.08;
      stretch(data.crank, V(data.side * 0.19, 0.66, 0.12), pedalPos);
      const hip = V(data.side * 0.3, 1.43 + bob, 0.3);
      const ankle = V(data.side * 0.29, pedalY + 0.1, pedalZ);
      solveLeg(data, hip, ankle);
    }

    const scarfLength = 1.42 + THREE.MathUtils.clamp(speed * 0.04, 0, 0.55);
    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments;
      const flutter = Math.sin(t * 7.4 - time * 9.2) * 0.075 * t;
      const x = Math.sin(t * 5.1 - time * 6.4) * 0.09 * t + t * 0.035 + t * t * 0.42;
      const y = 2.36 + Math.sin(t * Math.PI) * 0.28 - t * 0.08 + flutter + bob;
      const z = -0.72 + t * scarfLength;
      scarfPoints[i].set(x, y, z);
    }
    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments;
      scarfDummy.position.copy(scarfPoints[i]);
      if (i < segments) {
        scarfDir.subVectors(scarfPoints[i + 1], scarfPoints[i]);
      } else {
        scarfDir.subVectors(scarfPoints[i], scarfPoints[i - 1]);
      }
      scarfDummy.quaternion.setFromUnitVectors(scarfAxis, scarfDir.normalize());
      const width = 0.125 * (1 - t * 0.28);
      scarfDummy.scale.set(width, 0.048, 0.145);
      scarfDummy.matrix.compose(scarfDummy.position, scarfDummy.quaternion, scarfDummy.scale);
      scarf.setMatrixAt(i, scarfDummy.matrix);
    }
    scarf.instanceMatrix.needsUpdate = true;

    if (bellTimer > 0) {
      bellTimer = Math.max(0, bellTimer - dt);
      const pulse = Math.sin((0.55 - bellTimer) * 42) * (bellTimer / 0.55);
      bellDome.rotation.z = pulse * 0.16;
      bell.rotation.z = pulse * 0.08;
    } else {
      bellDome.rotation.z = 0;
      bell.rotation.z = 0;
    }
  }

  return { root, update, ringBell };
}
