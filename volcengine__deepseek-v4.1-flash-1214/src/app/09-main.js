/* ============================================================
 * 09-main.js — 装配：渲染器、相机、灯光、后期（泛光 + 色调映射）、交互、主循环
 * ============================================================ */

(function main() {
  const T0 = performance.now(); const marks = []; const mark = (n) => { marks.push([n, Math.round(performance.now() - T0)]); };
  mark('start');
  const canvas = document.getElementById('stage');
  const loading = document.getElementById('loading');
  const failBox = document.getElementById('fail');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
  } catch (e) {
    showFail('这个浏览器没有开启 WebGL，无法渲染 3D 展台。请换用桌面版 Chrome、Edge、Firefox 或 Safari。');
    return;
  }
  function showFail(msg) {
    if (loading) loading.hidden = true;
    if (failBox) { failBox.hidden = false; failBox.querySelector('p').textContent = msg; }
  }

  // 识别软件渲染器（SwiftShader / llvmpipe 等）：自动降低阴影与多重采样，否则一帧要几十秒
  let SOFT = false;
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rname = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    SOFT = /swiftshader|llvmpipe|software|basic render/i.test(rname);
  } catch (e) {}
  const Q = { dprMax: SOFT ? 1 : 2, shadow: SOFT ? 512 : 2048, samples: SOFT ? 0 : 4, mirror: SOFT ? 384 : 1024, mirrorSamples: SOFT ? 0 : 4 };
  const DPR = Math.min(window.devicePixelRatio || 1, Q.dprMax);
  renderer.setPixelRatio(DPR);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputEncoding = THREE.LinearEncoding; // 色调映射与 sRGB 由后期 OutputPass 完成
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.physicallyCorrectLights = false;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04030a);
  scene.fog = new THREE.FogExp2(0x080514, 0.0105);

  // ---------- 相机 ----------
  const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 400);
  const controls = new THREE.OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 3.2; controls.maxDistance = 26;
  controls.minPolarAngle = 0.18; controls.maxPolarAngle = Math.PI / 2 - 0.035;
  controls.target.set(0.0, 2.75, 0);
  controls.rotateSpeed = 0.7; controls.zoomSpeed = 0.8;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.42;
  // 初始机位：左前方 3/4 视角（能同时看到鹈鹕正脸、整个车架与传动侧）
  const startPos = new THREE.Vector3(7.4, 4.35, 9.6);
  camera.position.copy(startPos);
  controls.update();

  // 预设机位
  const VIEWS = {
    hero: { pos: [7.4, 4.35, 9.6], tgt: [0.0, 2.75, 0] },
    side: { pos: [1.2, 3.5, 12.5], tgt: [0.0, 2.7, 0] },
    face: { pos: [6.2, 5.0, 2.6], tgt: [-0.1, 3.75, 0] },
    wheel: { pos: [3.3, 1.35, 4.0], tgt: [1.2, 1.15, 0] },
    back: { pos: [-8.2, 4.4, -6.4], tgt: [0.0, 2.75, 0] },
  };
  let camAnim = null;
  // 竖屏/窄屏时把相机沿视线方向拉远，保证整组雕塑入镜
  function portraitScale() { const asp = window.innerWidth / Math.max(1, window.innerHeight); return clamp(0.9 / asp, 1, 1.5); }
  function viewPos(name) {
    const v = VIEWS[name]; const t = new THREE.Vector3(...v.tgt); const p = new THREE.Vector3(...v.pos);
    p.sub(t).multiplyScalar(portraitScale()).add(t);
    return { p, t };
  }
  function flyTo(name, instant = false) {
    const v = VIEWS[name]; if (!v) return;
    const { p: p1, t: t1 } = viewPos(name);
    if (instant) { camera.position.copy(p1); controls.target.copy(t1); controls.update(); camAnim = null; return; }
    camAnim = { p0: camera.position.clone(), t0: controls.target.clone(), p1, t1, k: 0, dur: 1.25 };
  }
  // 开场：从稍远、稍高的位置缓缓推近
  {
    const { p, t } = viewPos('hero');
    camera.position.copy(p).sub(t).multiplyScalar(1.35).add(t);
    controls.target.copy(t);
    flyTo('hero');
    camAnim.k = -0.1; // 稍微停顿一拍再推进
  }

  // ---------- 环境反射与天空 ----------
  mark('renderer+controls');
  const env = buildEnvMap(renderer);
  mark('env');
  scene.environment = env;

  // ---------- 材质与灯光 ----------
  const M = buildMaterials();
  mark('materials');
  M.eyeBlack = new THREE.MeshPhysicalMaterial({ color: 0x0b0912, metalness: 0.2, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6 });

  const key = new THREE.DirectionalLight(0xfff0d8, 1.25);
  key.position.set(5.5, 9.5, 6.5);
  key.castShadow = true;
  key.shadow.mapSize.set(Q.shadow, Q.shadow);
  key.shadow.camera.left = -5; key.shadow.camera.right = 5; key.shadow.camera.top = 6.5; key.shadow.camera.bottom = -2;
  key.shadow.camera.near = 2; key.shadow.camera.far = 26;
  key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 3;
  scene.add(key);
  scene.add(key.target);
  key.target.position.set(0, 2.4, 0);

  const rim = new THREE.DirectionalLight(0x7fb8ff, 0.85);
  rim.position.set(-7, 6, -7); scene.add(rim);

  const fill = new THREE.DirectionalLight(0xff9a66, 0.42);
  fill.position.set(-5.5, 2.6, 6.0); scene.add(fill);

  const topPurple = new THREE.PointLight(0xb06bff, 0.55, 22, 2);
  topPurple.position.set(0, 9.5, -2); scene.add(topPurple);
  const warmFront = new THREE.PointLight(0xffb060, 0.32, 16, 2);
  warmFront.position.set(5.5, 4.8, 4.2); scene.add(warmFront);
  scene.add(new THREE.HemisphereLight(0x5a4a8a, 0x1a0e16, 0.28));

  // ---------- 展台、星尘、车、鹈鹕 ----------
  buildSkyDome(scene);
  buildStage(scene, M, Q);
  mark('stage');
  const sparks = buildSparkles(scene);
  const bike = buildBike(M);
  scene.add(bike.group);
  mark('bike');
  const pelican = buildPelican(M);
  scene.add(pelican.group);
  mark('pelican');
  // 前灯光晕
  const glow = makeGlowSprite(0xffc070, 0.9);
  glow.position.set(1.5, 1.96, 0);
  bike.group.add(glow);
  // 给灯补一个真实的暖色点光
  const lampLight = new THREE.PointLight(0xffb050, 0.7, 6, 2);
  lampLight.position.set(1.55, 1.96, 0); bike.group.add(lampLight);

  // 展台边缘的可拾取？不需要 —— 简化交互。

  // ---------- 后期：MSAA HDR 渲染目标 → 泛光 → 色调映射/调色 ----------
  const size = new THREE.Vector2(window.innerWidth, window.innerHeight);
  const rt = new THREE.WebGLRenderTarget(size.x * DPR, size.y * DPR, { samples: Q.samples, type: THREE.HalfFloatType });
  rt.texture.encoding = THREE.LinearEncoding;
  const composer = new THREE.EffectComposer(renderer, rt);
  composer.setPixelRatio(DPR);
  composer.setSize(size.x, size.y);
  composer.addPass(new THREE.RenderPass(scene, camera));
  const bloom = new THREE.UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.34, 0.5, 1.15);
  composer.addPass(bloom);
  const GradeShader = {
    uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uExposure: { value: 1.0 }, uRes: { value: new THREE.Vector2(size.x, size.y) } },
    vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tDiffuse; uniform float uTime; uniform float uExposure; uniform vec2 uRes;
      varying vec2 vUv;
      // ACES 电影级色调映射（与 three 的 ACESFilmic 同款拟合）
      vec3 RRTAndODTFit(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
      vec3 aces(vec3 color) {
        const mat3 inM = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
        const mat3 outM = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
        color *= uExposure / 0.6;
        color = inM * color; color = RRTAndODTFit(color); color = outM * color;
        return clamp(color, 0.0, 1.0);
      }
      vec3 toSRGB(vec3 c) { return mix(pow(max(c, 0.0), vec3(1.0 / 2.4)) * 1.055 - 0.055, c * 12.92, step(c, vec3(0.0031308))); }
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        // 非常轻微的色散（边缘才有，画质保持锐利）
        vec2 d = vUv - 0.5; float r2 = dot(d, d);
        vec2 off = d * r2 * 0.006;
        vec3 col;
        col.r = texture2D(tDiffuse, vUv + off).r;
        col.g = texture2D(tDiffuse, vUv).g;
        col.b = texture2D(tDiffuse, vUv - off).b;
        col = aces(col);
        // 调色：暗部偏紫、亮部偏暖金
        float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
        col = mix(col, col * vec3(0.94, 0.92, 1.08) + vec3(0.004, 0.0, 0.012), (1.0 - l) * 0.5);
        col = mix(col, col * vec3(1.04, 1.0, 0.94), smoothstep(0.55, 1.0, l) * 0.5);
        // 轻微 S 曲线提升对比
        col = mix(col, col * col * (3.0 - 2.0 * col), 0.22);
        // 暗角
        float vig = smoothstep(0.95, 0.28, length(d * vec2(1.0, 0.92)));
        col *= mix(0.58, 1.0, vig);
        // 细颗粒（防止暗部色带）
        col += (hash(vUv * uRes + fract(uTime) * 91.7) - 0.5) * 0.016;
        col = toSRGB(clamp(col, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }`,
  };
  const grade = new THREE.ShaderPass(GradeShader);
  grade.renderToScreen = true;
  grade.uniforms.uExposure.value = 1.08;
  composer.addPass(grade);

  // ---------- 主循环 ----------
  const state = {
    t: 0, crankAngle: 0,
    speed: 5.4,           // 踩踏角速度 rad/s
    targetSpeed: 5.4,
    paused: false,
    reduced: false,
  };
  try { state.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  if (state.reduced) state.targetSpeed = 1.6;

  function applySize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // 竖屏/窄屏：拉宽视角并拉远，保证整组雕塑入镜
    const portrait = w / h < 0.85;
    camera.fov = portrait ? 44 : 34;
    camera.updateProjectionMatrix();
    composer.setSize(w, h);
    bloom.resolution.set(w, h);
    grade.uniforms.uRes.value.set(w * DPR, h * DPR);
    sparks.points.material.uniforms.uPix.value = DPR;
  }
  window.addEventListener('resize', applySize);
  applySize();

  // ---------- UI 绑定 ----------
  const btnAuto = document.getElementById('btn-auto');
  const btnPlay = document.getElementById('btn-play');
  const speedInput = document.getElementById('speed');
  const viewBtns = Array.from(document.querySelectorAll('[data-view]'));
  function setAuto(on) {
    controls.autoRotate = on;
    if (btnAuto) { btnAuto.setAttribute('aria-pressed', String(on)); btnAuto.textContent = on ? '自动环绕 · 开' : '自动环绕 · 关'; }
  }
  function setPlay(on) {
    state.paused = !on;
    if (btnPlay) { btnPlay.setAttribute('aria-pressed', String(on)); btnPlay.textContent = on ? '暂停踩踏' : '继续踩踏'; }
  }
  if (btnAuto) btnAuto.addEventListener('click', () => setAuto(!controls.autoRotate));
  if (btnPlay) btnPlay.addEventListener('click', () => setPlay(state.paused));
  if (speedInput) {
    speedInput.value = String(state.targetSpeed);
    speedInput.addEventListener('input', () => { state.targetSpeed = parseFloat(speedInput.value); });
  }
  viewBtns.forEach((b) => b.addEventListener('click', () => {
    flyTo(b.dataset.view);
    viewBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  }));
  // 用户手动拖动时，取消预设机位动画
  controls.addEventListener('start', () => { camAnim = null; if (controls.autoRotate) setAuto(false); viewBtns.forEach((x) => x.setAttribute('aria-pressed', 'false')); });

  // ---------- 测试/调试钩子（无害，方便自动截图与后续维护） ----------
  window.__gold = {
    setView(name) { flyTo(name, true); setAuto(false); if (btnPlay) setPlay(false); viewBtns.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.view === name))); },
    setCamera(px, py, pz, tx, ty, tz) { camAnim = null; camera.position.set(px, py, pz); controls.target.set(tx, ty, tz); controls.update(); },
    setAuto, setPlay, state, controls, camera, scene, renderer, composer,
    setTime(t) { state.t = t; },
  };

  const clock = new THREE.Clock();
  let frames = 0;
  function frame() {
    const dt = Math.min(0.05, clock.getDelta());
    state.t += dt;
    state.speed += (state.targetSpeed - state.speed) * Math.min(1, dt * 4);
    if (!state.paused) state.crankAngle += dt * state.speed;

    bike.update(dt, state);
    pelican.update(dt, state);
    sparks.update(state.t, dt);
    if (STAGE.reflector) STAGE.reflector.material.uniforms.uTime.value = state.t;
    grade.uniforms.uTime.value = state.t;
    // 灯光微微呼吸
    const breathe = 0.5 + 0.5 * Math.sin(state.t * 0.8);
    lampLight.intensity = 0.55 + breathe * 0.25;
    glow.material.opacity = 0.5 + breathe * 0.2;

    if (camAnim) {
      camAnim.k += dt / camAnim.dur;
      if (camAnim.k >= 1) { camera.position.copy(camAnim.p1); controls.target.copy(camAnim.t1); camAnim = null; }
      else if (camAnim.k > 0) {
        const k = camAnim.k, e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        camera.position.lerpVectors(camAnim.p0, camAnim.p1, e);
        controls.target.lerpVectors(camAnim.t0, camAnim.t1, e);
      }
    }
    controls.update();
    composer.render();
    if (frames === 0) mark('first-frame');
    frames++;
    if (frames === 2 && loading) loading.hidden = true;
    requestAnimationFrame(frame);
  }
  window.__marks = marks; window.__mark = mark; window.__markTick = mark;
  mark('compiled');
  requestAnimationFrame(frame);
})();
