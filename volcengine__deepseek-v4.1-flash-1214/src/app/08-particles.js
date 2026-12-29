/* ============================================================
 * 08-particles.js — 金色星尘、萤光、带金边的浮空微粒
 * ============================================================ */
function buildSparkles(scene) {
  const rnd = makeRng(424242);
  const N = 220;
  // 柔光圆点贴图
  const sprite = canvasTexture(64, 64, (ctx, W) => {
    const g = ctx.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,240,210,0.85)'); g.addColorStop(0.6, 'rgba(255,200,120,0.25)'); g.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, W);
  }, { linear: true });
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), phase = new Float32Array(N);
  const base = [];
  for (let i = 0; i < N; i++) {
    // 环形分布：围绕自行车螺旋上升
    const a = rnd() * TAU, r = 2.9 + Math.pow(rnd(), 0.7) * 6.2, y = 0.25 + rnd() * 7.8;
    base.push({ a, r, y, spin: (rnd() - 0.5) * 0.12, rise: 0.05 + rnd() * 0.16, wob: rnd() * TAU });
    const warm = rnd();
    col[i * 3] = 1.0; col[i * 3 + 1] = 0.72 + warm * 0.2; col[i * 3 + 2] = 0.38 + warm * 0.3;
    size[i] = 0.06 + Math.pow(rnd(), 2.6) * 0.34;
    phase[i] = rnd() * TAU;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uMap: { value: sprite }, uPix: { value: 1 } },
    vertexShader: /* glsl */`
      attribute float aSize; attribute float aPhase; attribute vec3 aColor;
      uniform float uTime; uniform float uPix;
      varying vec3 vCol; varying float vTw;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.55 + 0.45 * sin(uTime * 2.2 + aPhase * 3.0);
        vTw = tw; vCol = aColor;
        gl_PointSize = aSize * uPix * 340.0 / max(0.5, -mv.z) * (0.7 + 0.3 * tw);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; varying vec3 vCol; varying float vTw;
      void main() {
        vec4 t = texture2D(uMap, gl_PointCoord);
        gl_FragColor = vec4(vCol * (0.9 + 0.7 * vTw), 1.0) * t * (0.55 + 0.45 * vTw);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 5;
  scene.add(pts);
  return {
    points: pts,
    update(t, dt) {
      mat.uniforms.uTime.value = t;
      for (let i = 0; i < N; i++) {
        const b = base[i];
        b.y += b.rise * dt;
        if (b.y > 8.2) b.y = 0.15;
        const a = b.a + t * b.spin;
        const rr = b.r + Math.sin(t * 0.4 + b.wob) * 0.35;
        pos[i * 3] = Math.cos(a) * rr; pos[i * 3 + 1] = b.y + Math.sin(t * 0.7 + b.wob) * 0.15; pos[i * 3 + 2] = Math.sin(a) * rr;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

// 光晕（给前灯加一个很淡的镜头光斑）
function makeGlowSprite(color, size) {
  const tex = canvasTexture(128, 128, (ctx, W) => {
    const g = ctx.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.2, 'rgba(255,220,160,0.5)'); g.addColorStop(0.5, 'rgba(255,170,80,0.14)'); g.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, W);
  }, { linear: true });
  const mat = new THREE.SpriteMaterial({ map: tex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 });
  const sp = new THREE.Sprite(mat); sp.scale.set(size, size, 1);
  return sp;
}
