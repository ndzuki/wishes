/* ============================================================
 * 04-stage.js — 场景、环境反射、灯光、展台（描金大圆台 + 倒影地面）
 * 世界坐标：单位 ≈ 10cm 的抽象单位；展台顶面 y = 0；自行车朝 +X。
 * ============================================================ */

const STAGE = {};

// 用等距柱状投影 Canvas 生成“影棚”环境贴图，再交给 PMREM 做 IBL 反射
function buildEnvMap(renderer) {
  const W = 1024, H = 512;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  // 底色：深紫夜空，顶部略亮，底部近黑
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0.0, '#2a1a36');
  g.addColorStop(0.42, '#1a0f26');
  g.addColorStop(0.55, '#0c0814');
  g.addColorStop(1.0, '#050308');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  // 柔光箱（经纬度位置 → 像素）
  const blob = (lonDeg, latDeg, wDeg, hDeg, color, alpha = 1, soft = 0.5) => {
    const x = ((lonDeg + 180) / 360) * W, y = ((90 - latDeg) / 180) * H;
    const rx = (wDeg / 360) * W, ry = (hDeg / 180) * H;
    for (const ox of [-W, 0, W]) {
      ctx.save();
      ctx.translate(x + ox, y);
      ctx.scale(rx, ry);
      const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      rg.addColorStop(0, color); rg.addColorStop(soft, color); rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = alpha;
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
      ctx.restore();
    }
  };
  // 影棚布光（经纬度，度）：多条竖向灯带覆盖多个高度，金色在车架侧壁才有连续的亮带
  // 主灯：左前上方，暖白
  blob(-128, 46, 16, 34, 'rgba(255,240,214,1)', 1, 0.55);
  blob(-128, 18, 12, 22, 'rgba(255,228,190,0.9)', 0.85, 0.5);
  // 右侧主补光（镜头一侧）：暖金，给朝镜头的金件上色
  blob(-52, 34, 15, 36, 'rgba(255,214,150,0.95)', 0.95, 0.55);
  blob(-52, 6, 10, 18, 'rgba(255,190,120,0.8)', 0.8, 0.5);
  // 轮廓光：右后方冷青 + 一点粉
  blob(72, 40, 10, 30, 'rgba(140,200,255,0.95)', 0.9, 0.5);
  blob(104, 20, 7, 20, 'rgba(255,150,190,0.75)', 0.8, 0.45);
  // 另一侧暖灯带
  blob(150, 22, 8, 28, 'rgba(255,180,96,0.9)', 0.85, 0.5);
  blob(22, 54, 8, 18, 'rgba(190,160,255,0.85)', 0.85, 0.5);
  // 地平线附近一条连续的亮带（像展台灯槽的反光）
  const hb = ctx.createLinearGradient(0, H * 0.43, 0, H * 0.50);
  hb.addColorStop(0, 'rgba(255,200,130,0)'); hb.addColorStop(0.6, 'rgba(255,190,120,0.34)'); hb.addColorStop(1, 'rgba(255,170,90,0)');
  ctx.fillStyle = hb; ctx.fillRect(0, H * 0.43, W, H * 0.07);
  // 顶灯
  blob(0, 86, 40, 6, 'rgba(214,204,255,0.8)', 0.65, 0.5);
  // 地面反光
  blob(-90, -14, 16, 9, 'rgba(200,110,56,0.55)', 0.6, 0.3);
  blob(90, -14, 16, 9, 'rgba(70,130,220,0.5)', 0.6, 0.3);

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.encoding = THREE.sRGBEncoding;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(tex);
  tex.dispose(); pmrem.dispose();
  return rt.texture;
}

// 天空球：用同一张环境画布再画一份更暗、更平滑的版本，并加星点
function buildSkyDome(scene) {
  const W = 2048, H = 1024;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  // 以地平线为中段的渐变：顶部紫黑 → 地平线附近亮紫 → 底部近黑（与远处雾色一致）
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0.00, '#05040c');
  g.addColorStop(0.24, '#0c0719');
  g.addColorStop(0.42, '#180c2e');
  g.addColorStop(0.50, '#22103c');
  g.addColorStop(0.56, '#170c2a');
  g.addColorStop(0.66, '#100920');
  g.addColorStop(1.00, '#0b0716');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // 星云柔光团（集中在地平线上方，不越过 0.58H）
  const rnd = makeRng(20261228);
  const cloud = (x, y, rx, ry, col, a) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(rx, ry);
    const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    rg.addColorStop(0, col); rg.addColorStop(0.55, col); rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = a; ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill(); ctx.restore();
  };
  cloud(W * 0.20, H * 0.46, 380, 68, '#8a3a96', 0.36);
  cloud(W * 0.70, H * 0.47, 420, 64, '#3a3aa6', 0.26);
  cloud(W * 0.46, H * 0.42, 300, 50, '#c05a3a', 0.24);
  cloud(W * 0.92, H * 0.48, 240, 48, '#b07a2a', 0.26);
  cloud(W * 0.06, H * 0.48, 260, 46, '#b06a2a', 0.22);
  cloud(W * 0.33, H * 0.30, 260, 60, '#4a2a8a', 0.22);
  cloud(W * 0.82, H * 0.26, 240, 54, '#2a3a8a', 0.2);
  // 星点（只在地平线以上，越靠上越密）
  for (let i = 0; i < 2400; i++) {
    const x = rnd() * W, y = Math.pow(rnd(), 1.25) * H * 0.5;
    const r = Math.pow(rnd(), 3) * 1.9 + 0.3;
    const warm = rnd() < 0.4;
    ctx.fillStyle = warm ? `rgba(255,222,176,${0.3 + rnd() * 0.6})` : `rgba(205,222,255,${0.25 + rnd() * 0.55})`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  // 亮星带十字星芒
  for (let i = 0; i < 50; i++) {
    const x = rnd() * W, y = rnd() * H * 0.44 + H * 0.01, r = 3 + rnd() * 6;
    const col = rnd() < 0.55 ? '255,224,170' : '200,220,255';
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r * 2.8);
    rg.addColorStop(0, `rgba(${col},0.95)`); rg.addColorStop(0.22, `rgba(${col},0.35)`); rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, y, r * 2.8, 0, TAU); ctx.fill();
    ctx.strokeStyle = `rgba(${col},0.5)`; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(x - r * 2.3, y); ctx.lineTo(x + r * 2.3, y); ctx.moveTo(x, y - r * 2.3); ctx.lineTo(x, y + r * 2.3); ctx.stroke();
  }
  // 地平线附近的薄雾带：让远景自然融进地面雾色
  const hz = ctx.createLinearGradient(0, H * 0.44, 0, H * 0.56);
  hz.addColorStop(0, 'rgba(10,6,22,0)'); hz.addColorStop(0.5, 'rgba(40,20,72,0.30)'); hz.addColorStop(1, 'rgba(10,6,22,0)');
  ctx.fillStyle = hz; ctx.fillRect(0, H * 0.44, W, H * 0.12);
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false, fog: false });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(150, 48, 24), mat);
  dome.rotation.y = 1.2;
  dome.renderOrder = -10;
  scene.add(dome);
  return dome;
}

// 自写平面镜：把场景从“对地面镜像的虚拟相机”渲染到 HDR 贴图，再用斜裁剪近平面去掉地面以下的东西
function makePlanarMirror(floorY, width, height, shader, samples = 4) {
  const geo = new THREE.CircleGeometry(60, 96);
  const rt = new THREE.WebGLRenderTarget(width, height, { samples, type: THREE.HalfFloatType, depthBuffer: true });
  rt.texture.encoding = THREE.LinearEncoding;
  const virtualCamera = new THREE.PerspectiveCamera();
  const textureMatrix = new THREE.Matrix4();
  const uniforms = {};
  for (const k in shader.uniforms) uniforms[k] = { value: shader.uniforms[k].value };
  uniforms.tDiffuse.value = rt.texture;
  uniforms.textureMatrix.value = textureMatrix;
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: shader.vertexShader, fragmentShader: shader.fragmentShader });
  const mesh = new THREE.Mesh(geo, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = floorY;
  const normal = new THREE.Vector3(), plane = new THREE.Plane(), clipPlane = new THREE.Vector4(), q = new THREE.Vector4();
  const camPos = new THREE.Vector3(), look = new THREE.Vector3(), view = new THREE.Vector3(), target = new THREE.Vector3();
  const rot = new THREE.Matrix4(), mpos = new THREE.Vector3();
  mesh.onBeforeRender = function (renderer, scene, camera) {
    mpos.setFromMatrixPosition(mesh.matrixWorld);
    rot.extractRotation(mesh.matrixWorld);
    normal.set(0, 0, 1).applyMatrix4(rot);
    camPos.setFromMatrixPosition(camera.matrixWorld);
    view.subVectors(mpos, camPos);
    if (view.dot(normal) > 0) return; // 相机在地面下方，不渲染
    view.reflect(normal).negate().add(mpos);            // 镜像相机位置
    rot.extractRotation(camera.matrixWorld);
    look.set(0, 0, -1).applyMatrix4(rot).add(camPos);   // 相机注视点
    target.subVectors(mpos, look).reflect(normal).negate().add(mpos);
    virtualCamera.position.copy(view);
    virtualCamera.up.set(0, 1, 0).applyMatrix4(rot).reflect(normal);
    virtualCamera.lookAt(target);
    virtualCamera.near = camera.near; virtualCamera.far = camera.far;
    virtualCamera.updateMatrixWorld();
    virtualCamera.projectionMatrix.copy(camera.projectionMatrix);
    // 投影贴图矩阵：世界坐标 → 镜像相机 NDC → [0,1]
    textureMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    textureMatrix.multiply(virtualCamera.projectionMatrix);
    textureMatrix.multiply(virtualCamera.matrixWorldInverse);
    textureMatrix.multiply(mesh.matrixWorld);
    // 斜裁剪近平面（Lengyel）：把近平面换到镜面，裁掉镜面下方
    plane.setFromNormalAndCoplanarPoint(normal, mpos).applyMatrix4(virtualCamera.matrixWorldInverse);
    clipPlane.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const pm = virtualCamera.projectionMatrix, e = pm.elements;
    q.x = (Math.sign(clipPlane.x) + e[8]) / e[0];
    q.y = (Math.sign(clipPlane.y) + e[9]) / e[5];
    q.z = -1.0;
    q.w = (1.0 + e[10]) / e[14];
    clipPlane.multiplyScalar(2.0 / clipPlane.dot(q));
    e[2] = clipPlane.x; e[6] = clipPlane.y; e[10] = clipPlane.z + 1.0 - 0.003; e[14] = clipPlane.w;
    // 渲染镜像
    mesh.visible = false;
    const prevRT = renderer.getRenderTarget();
    const prevShadow = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(rt);
    renderer.state.buffers.depth.setMask(true);
    renderer.clear();
    renderer.render(scene, virtualCamera);
    renderer.shadowMap.autoUpdate = prevShadow;
    renderer.setRenderTarget(prevRT);
    mesh.visible = true;
  };
  return { mesh, material, rt, virtualCamera, textureMatrix, uniforms };
}

// 圆形描金展台
function buildStage(scene, mats, Q = {}) {
  // 地面：倒影镜面（自写平面镜像相机 + 磨砂模糊 + 径向暗角 + 描金地线）
  const mirror = makePlanarMirror(-0.36, Q.mirror || 1024, Q.mirror || 1024, {
    uniforms: {
      tDiffuse: { value: null },
      textureMatrix: { value: null },
      uTime: { value: 0 },
      uRadius: { value: 7.2 },
    },
    vertexShader: /* glsl */`
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      varying vec2 vWorld;
      void main() {
        vUv = textureMatrix * vec4( position, 1.0 );
        vec4 wp = modelMatrix * vec4( position, 1.0 );
        vWorld = wp.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tDiffuse;
      uniform float uRadius;
      varying vec4 vUv;
      varying vec2 vWorld;
      float hash21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
      float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x), mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x), f.y); }
      void main() {
        vec2 uv = vUv.xy / vUv.w;
        float r = length(vWorld);
        // 模糊量随距离增大：螺旋采样模拟磨砂倒影
        float blur = 0.0012 + 0.0042 * smoothstep(1.0, 9.0, r);
        vec3 acc = vec3(0.0); float wsum = 0.0;
        for (int i = 0; i < 14; i++) {
          float fi = float(i);
          float a = fi * 2.399963; float rr = sqrt(fi / 14.0) * blur;
          vec2 off = vec2(cos(a), sin(a)) * rr;
          float w = 1.0 - fi / 15.0 * 0.6;
          acc += texture2D(tDiffuse, uv + off).rgb * w; wsum += w;
        }
        vec3 refl = acc / wsum;
        // 磨砂地砖的细微起伏 + 微闪
        float n = vnoise(vWorld * 2.2) * 0.5 + vnoise(vWorld * 7.0) * 0.25;
        float sparkle = pow(vnoise(vWorld * 90.0), 5.0) * 0.6;
        vec3 base = vec3(0.012, 0.008, 0.024) * (0.75 + n * 0.5) + vec3(0.05, 0.035, 0.08) * sparkle;
        // 反射强度：靠近展台最强，远处衰减
        float k = (0.20 + 0.08 * n) * mix(1.3, 0.2, smoothstep(uRadius * 0.9, 13.0, r));
        vec3 col = base + refl * k;
        // 地面上的金色同心线与刻度环（展台外）
        float ring1 = smoothstep(0.035, 0.0, abs(r - (uRadius + 1.1)));
        float ring2 = smoothstep(0.02, 0.0, abs(r - (uRadius + 1.35)));
        float ring3 = smoothstep(0.022, 0.0, abs(r - (uRadius + 2.6)));
        float ang = atan(vWorld.y, vWorld.x);
        float dash = step(0.35, fract(ang * 24.0 / 6.2831853));
        col += vec3(0.9, 0.52, 0.16) * (ring1 * 0.9 + ring2 * 0.5 + ring3 * dash * 0.45) * (0.6 + 0.4 * n);
        // 远处压暗成雾色
        float fade = smoothstep(10.0, 40.0, r);
        col = mix(col, vec3(0.004, 0.002, 0.009), fade);
        gl_FragColor = vec4(col, 1.0);
      }`,
  }, Q.mirrorSamples ?? 4);
  scene.add(mirror.mesh);
  STAGE.reflector = mirror.mesh;
  STAGE.mirror = mirror;

  // 展台（半径 7.2，顶面 y=0，高 0.36），带多层线脚
  const R = 7.2, H = 0.36;
  const profile = [];
  // 从中心向外构造旋转截面（Lathe 轴为 Y）
  const P = (r, y) => profile.push(new THREE.Vector2(r, y));
  P(0.001, 0.0); P(R - 0.55, 0.0); P(R - 0.5, -0.012); P(R - 0.42, -0.012);
  P(R - 0.36, -0.035); P(R - 0.3, -0.04); P(R - 0.24, -0.085); P(R - 0.16, -0.1);
  P(R - 0.12, -0.16); P(R - 0.05, -0.2); P(R - 0.03, -0.27); P(R, -0.31); P(R + 0.03, -0.34); P(R + 0.03, -H);
  // 底面往回
  P(R - 0.02, -H); P(0.001, -H);
  const lathe = new THREE.LatheGeometry(profile, 160);
  lathe.computeVertexNormals();
  const top = new THREE.Mesh(lathe, mats.stageEnamel);
  scene.add(top);
  // top 的几何没细分：顶部平面只有一个大扇形，贴图 UV 是按截面分布，改用独立的圆盘顶面
  // 顶面圆盘（带极坐标团花/同心金线贴图）
  const topDisc = new THREE.Mesh(new THREE.CircleGeometry(R - 0.56, 128), mats.stageTop);
  topDisc.rotation.x = -Math.PI / 2; topDisc.position.y = 0.0015;
  scene.add(topDisc);

  // 金环装饰（几圈凸起的描金带）
  const goldRing = (r, tube, y) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 16, 220), mats.goldPolished);
    m.rotation.x = Math.PI / 2; m.position.y = y; scene.add(m); return m;
  };
  goldRing(R - 0.54, 0.024, -0.004);
  goldRing(R - 0.27, 0.03, -0.06);
  goldRing(R - 0.09, 0.036, -0.19);
  goldRing(R + 0.02, 0.024, -0.335);
  // 侧面中段：红金相间的螺旋饰带
  const bandGeo = new THREE.TorusGeometry(R - 0.115, 0.022, 10, 180);
  for (let i = 0; i < 48; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), i % 2 ? mats.goldPolished : mats.rubyCrystal);
    const a = (i / 48) * TAU;
    m.position.set(Math.cos(a) * (R - 0.115), -0.115 - 0.015, Math.sin(a) * (R - 0.115));
    scene.add(m);
  }
  // 十二根竖向描金棱条
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + Math.PI / 12;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.255, 0.03), mats.goldSatin);
    rib.position.set(Math.cos(a) * (R + 0.005), -0.225, Math.sin(a) * (R + 0.005));
    rib.rotation.y = -a + Math.PI / 2;
    scene.add(rib);
  }
  STAGE.radius = R;
}

// 展台顶面的极坐标描金贴图（深紫珐琅 + 金色同心环、放射扇贝、星点）
function makeStageTopTextures() {
  const size = 2048;
  const c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d');
  const C = size / 2;
  ctx.fillStyle = '#0d0716'; ctx.fillRect(0, 0, size, size);
  // 底色径向渐变
  const rg = ctx.createRadialGradient(C, C, 40, C, C, C);
  rg.addColorStop(0, '#221230'); rg.addColorStop(0.45, '#140b22'); rg.addColorStop(0.85, '#0c0716'); rg.addColorStop(1, '#0a0512');
  ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(C, C, C, 0, TAU); ctx.fill();

  const gold = '#ffdc94', goldDim = '#7a5a2a';
  const R = C * 0.965; // 有效半径（留边）
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // 画布 y 向下；“中心在原点、y 向上”的辅助函数
  const withPolar = (fn) => { ctx.save(); ctx.translate(C, C); ctx.scale(1, -1); fn(); ctx.restore(); };
  withPolar(() => {
    const ring = (r, w, col = gold) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); };
    const dotRing = (r, n, sz, col = gold, a0 = 0) => { ctx.fillStyle = col; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU; ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r, sz, 0, TAU); ctx.fill(); } };
    // 外缘多道金环
    ring(R * 0.998, 18); ring(R * 0.972, 5); ring(R * 0.94, 10); ring(R * 0.918, 3);
    dotRing(R * 0.956, 180, 4.5);
    // 外圈 36 片扇贝花瓣
    const petalBand = (r0, r1, n, fan = true, off = 0) => {
      for (let i = 0; i < n; i++) {
        ctx.save(); ctx.rotate(off + (i / n) * TAU);
        ctx.strokeStyle = gold; ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(0, -r0);
        ctx.bezierCurveTo(-R * 0.02, -(r0 + r1) * 0.5, -R * 0.012, -r1, 0, -r1);
        ctx.bezierCurveTo(R * 0.012, -r1, R * 0.02, -(r0 + r1) * 0.5, 0, -r0);
        ctx.stroke();
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(0, -(r0 + (r1 - r0) * 0.12)); ctx.lineTo(0, -(r1 - (r1 - r0) * 0.12)); ctx.stroke();
        if (fan) {
          for (const sx of [-1, 1]) {
            ctx.save(); ctx.scale(sx, 1);
            ctx.beginPath(); ctx.moveTo(R * 0.012, -(r0 + (r1 - r0) * 0.18)); ctx.quadraticCurveTo(R * 0.024, -(r0 + (r1 - r0) * 0.45), R * 0.006, -(r1 - (r1 - r0) * 0.16)); ctx.stroke();
            ctx.restore();
          }
        }
        ctx.fillStyle = gold; ctx.beginPath(); ctx.arc(0, -(r0 + (r1 - r0) * 0.06), 7, 0, TAU); ctx.fill();
        ctx.restore();
      }
    };
    petalBand(R * 0.915, R * 0.79, 36, true);
    ring(R * 0.782, 6); ring(R * 0.76, 2.5);
    // 中圈：卷草 + 菱形星
    for (let i = 0; i < 24; i++) {
      ctx.save(); ctx.rotate((i / 24) * TAU + Math.PI / 24);
      ctx.translate(0, -R * 0.665); ctx.scale(R * 0.085, R * 0.085);
      ctx.strokeStyle = gold; ctx.fillStyle = gold;
      drawScroll(ctx, -0.9, 0.55, 0.95, 1, 1, 0.78, 7);
      drawScroll(ctx, 0.9, 0.55, 0.95, 1, -1, 0.78, 7);
      ctx.restore();
      ctx.save(); ctx.rotate((i / 24) * TAU);
      ctx.fillStyle = gold;
      ctx.beginPath(); ctx.arc(0, -R * 0.672, 7, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ring(R * 0.58, 5); ring(R * 0.556, 2.5);
    dotRing(R * 0.535, 96, 5);
    ring(R * 0.512, 3);
    // 内圈：48 枚细长光芒（罗盘星芒）
    for (let i = 0; i < 96; i++) {
      ctx.save(); ctx.rotate((i / 96) * TAU);
      const big = i % 4 === 0, mid = i % 2 === 0;
      const len = big ? R * 0.16 : mid ? R * 0.1 : R * 0.055;
      ctx.fillStyle = gold;
      ctx.globalAlpha = big ? 0.95 : mid ? 0.7 : 0.5;
      ctx.beginPath(); ctx.moveTo(-3.5, -R * 0.35); ctx.lineTo(0, -(R * 0.35 + len)); ctx.lineTo(3.5, -R * 0.35); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ring(R * 0.35, 6); ring(R * 0.325, 2.5);
    // 中心小团花
    ctx.strokeStyle = gold; ctx.fillStyle = gold; ctx.lineWidth = 5;
    drawRosette(ctx, 0, 0, R * 0.13, 12, false);
    ctx.beginPath(); ctx.arc(0, 0, R * 0.045, 0, TAU); ctx.fill();
    // 放射分格细线（从外环到花瓣带）
    ctx.strokeStyle = gold; ctx.globalAlpha = 0.55; ctx.lineWidth = 2.5;
    for (let i = 0; i < 36; i++) { ctx.save(); ctx.rotate((i / 36) * TAU + Math.PI / 36); ctx.beginPath(); ctx.moveTo(0, -R * 0.94); ctx.lineTo(0, -R * 0.785); ctx.stroke(); ctx.restore(); }
    ctx.globalAlpha = 1;
  });
  // 细微颗粒，避免大面积太平
  const id = ctx.getImageData(0, 0, size, size); const d = id.data; const rnd = makeRng(77);
  for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * 10; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  ctx.putImageData(id, 0, 0);

  const colorTex = new THREE.CanvasTexture(c);
  colorTex.encoding = THREE.sRGBEncoding; colorTex.anisotropy = 8;
  // 金属/粗糙度贴图：金线亮金属滑，其余暗哑
  const s2 = 512; const c2 = document.createElement('canvas'); c2.width = c2.height = s2;
  const x2 = c2.getContext('2d'); x2.drawImage(c, 0, 0, s2, s2);
  const d2 = x2.getImageData(0, 0, s2, s2).data;
  const mc = document.createElement('canvas'); mc.width = mc.height = s2; const mx = mc.getContext('2d'); const mi = mx.createImageData(s2, s2);
  for (let i = 0; i < d2.length; i += 4) {
    const lum = (d2[i] * 0.3 + d2[i + 1] * 0.59 + d2[i + 2] * 0.11) / 255;
    const g = smoothstep(0.28, 0.6, lum);
    mi.data[i] = 255; mi.data[i + 1] = lerp(0.5, 0.2, g) * 255; mi.data[i + 2] = g * 255; mi.data[i + 3] = 255;
  }
  mx.putImageData(mi, 0, 0);
  const mrTex = new THREE.CanvasTexture(mc); mrTex.anisotropy = 4;
  return { colorTex, mrTex };
}
