// 渲染器 + 后处理管线：Bloom、色差、扫描线、暗角、颗粒，营造赛博朋克霓虹质感。
// 采用 EffectComposer 手写轻量版，避免额外依赖：Scene -> RT -> 多级降采样 Bloom -> 合成 Shader。
import * as THREE from 'three';

const FS_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// 亮度阈值 + 软膝盖的预滤波
const BRIGHT_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tInput;
uniform float threshold;
uniform float knee;
void main() {
  vec3 c = texture2D(tInput, vUv).rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float w = smoothstep(threshold, threshold + knee, l);
  gl_FragColor = vec4(c * w, 1.0);
}
`;

// 模糊：可分离高斯（水平/垂直共用，由 direction 控制）
const BLUR_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tInput;
uniform vec2 direction;
uniform float radius;
void main() {
  vec2 texel = direction * radius;
  vec3 sum = vec3(0.0);
  float wsum = 0.0;
  // 9 抽样高斯核
  for (int i = -4; i <= 4; i++) {
    float fi = float(i);
    float w = exp(-fi * fi / 10.0);
    sum += texture2D(tInput, vUv + texel * fi * 0.5).rgb * w;
    wsum += w;
  }
  gl_FragColor = vec4(sum / wsum, 1.0);
}
`;

// 最终合成：Bloom 叠加 + 色差 + 扫描线 + 暗角 + 颗粒 + 轻微色调映射
const COMPOSITE_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tScene;
uniform sampler2D tBloom1;
uniform sampler2D tBloom2;
uniform sampler2D tBloom3;
uniform float bloomStrength;
uniform float bloomMix1;
uniform float bloomMix2;
uniform float bloomMix3;
uniform float aberration;
uniform float vignette;
uniform float scanline;
uniform float grain;
uniform float time;
uniform float damage;
uniform float exposure;
uniform float saturation;
uniform vec3 tint;
uniform vec2 resolution;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec2 uv = vUv;
  vec2 centered = uv - 0.5;
  float r2 = dot(centered, centered);

  // 色差：屏幕边缘更强
  float ab = aberration * (0.3 + r2 * 1.1);
  vec2 dir = normalize(centered + 1e-6);
  vec2 uvR = uv + dir * ab * 0.0013;
  vec2 uvB = uv - dir * ab * 0.0013;

  vec3 col;
  col.r = texture2D(tScene, uvR).r;
  col.g = texture2D(tScene, uv).g;
  col.b = texture2D(tScene, uvB).b;

  vec3 bloom =
      texture2D(tBloom1, uv).rgb * bloomMix1 +
      texture2D(tBloom2, uv).rgb * bloomMix2 +
      texture2D(tBloom3, uv).rgb * bloomMix3;
  col += bloom * bloomStrength;

  // 受击/通缉时的红色脉冲
  float dv = damage * (0.55 + 0.45 * sin(time * 9.0));
  col = mix(col, vec3(0.85, 0.06, 0.14), clamp(dv * 0.55, 0.0, 0.8));

  // 曝光与轻微色调映射（近似 ACES）
  col *= exposure;
  col = clamp((col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14), 0.0, 1.0);

  // 饱和度增强
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(lum), col, saturation);
  col *= tint;

  // 扫描线（只在高画质明显）
  float scan = sin(uv.y * resolution.y * 1.6 + time * 2.0) * 0.5 + 0.5;
  col *= 1.0 - scanline * scan * 0.14;

  // 暗角
  float vig = smoothstep(0.92, 0.28, r2 * 1.9);
  col *= mix(1.0, vig, vignette);

  // 颗粒
  float g = hash(uv * resolution + fract(time) * 100.0) - 0.5;
  col += g * grain;

  gl_FragColor = vec4(col, 1.0);
}
`;

function makeRenderTarget(w, h, opts = {}) {
  const rt = new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    depthBuffer: opts.depth ?? false,
    stencilBuffer: false,
  });
  rt.texture.colorSpace = THREE.LinearSRGBColorSpace;
  return rt;
}

function fullscreenTriangle(material) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return { scene, cam, mesh };
}

export class PostFX {
  constructor(renderer, quality) {
    this.renderer = renderer;
    this.quality = quality;
    const gl = renderer.getContext();
    this.hdr = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
    this.width = 1; this.height = 1;

    // 场景渲染目标
    this.sceneRT = new THREE.WebGLRenderTarget(1, 1, {
      type: this.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      samples: 0,
      depthBuffer: true,
      stencilBuffer: false,
    });
    this.sceneRT.texture.colorSpace = THREE.LinearSRGBColorSpace;

    // 三级 Bloom
    this.brightMat = new THREE.ShaderMaterial({
      vertexShader: FS_VERT, fragmentShader: BRIGHT_FRAG,
      uniforms: { tInput: { value: null }, threshold: { value: 0.5 }, knee: { value: 0.4 } },
      depthTest: false, depthWrite: false,
    });
    this.blurMat = new THREE.ShaderMaterial({
      vertexShader: FS_VERT, fragmentShader: BLUR_FRAG,
      uniforms: { tInput: { value: null }, direction: { value: new THREE.Vector2(1, 0) }, radius: { value: 1 } },
      depthTest: false, depthWrite: false,
    });
    this.bright = fullscreenTriangle(this.brightMat);
    this.blur = fullscreenTriangle(this.blurMat);

    this.compositeMat = new THREE.ShaderMaterial({
      vertexShader: FS_VERT, fragmentShader: COMPOSITE_FRAG,
      uniforms: {
        tScene: { value: null }, tBloom1: { value: null }, tBloom2: { value: null }, tBloom3: { value: null },
        bloomStrength: { value: quality.bloom }, bloomMix1: { value: 0.42 }, bloomMix2: { value: 0.32 }, bloomMix3: { value: 0.2 },
        aberration: { value: 1.0 }, vignette: { value: 0.9 }, scanline: { value: 0.45 }, grain: { value: 0.035 },
        time: { value: 0 }, damage: { value: 0 }, exposure: { value: 1.3 }, saturation: { value: 1.26 },
        tint: { value: new THREE.Color(1.0, 0.98, 1.04) },
        resolution: { value: new THREE.Vector2(1, 1) },
      },
      depthTest: false, depthWrite: false,
    });
    this.composite = fullscreenTriangle(this.compositeMat);

    this.bloomRTs = [];
    this.bloomSmallX = [];
    this.bloomSmallY = [];
    for (let i = 0; i < 3; i++) {
      this.bloomRTs.push(makeRenderTarget(1, 1));
      this.bloomSmallX.push(makeRenderTarget(1, 1));
      this.bloomSmallY.push(makeRenderTarget(1, 1));
    }
    this.enabled = true;
    this.bloomScale = [0.5, 0.25, 0.125];
  }

  setSize(w, h) {
    this.width = Math.max(1, Math.floor(w));
    this.height = Math.max(1, Math.floor(h));
    this.sceneRT.setSize(this.width, this.height);
    for (let i = 0; i < 3; i++) {
      const s = this.bloomScale[i];
      const bw = Math.max(1, Math.floor(this.width * s));
      const bh = Math.max(1, Math.floor(this.height * s));
      this.bloomRTs[i].setSize(bw, bh);
      this.bloomSmallX[i].setSize(bw, bh);
      this.bloomSmallY[i].setSize(bw, bh);
    }
    this.compositeMat.uniforms.resolution.value.set(this.width, this.height);
  }

  setQuality(q) { this.quality = q; this.compositeMat.uniforms.bloomStrength.value = q.bloom; }

  render(scene, camera, dt, elapsed) {
    const r = this.renderer;
    if (!this.enabled) {
      r.setRenderTarget(null);
      r.render(scene, camera);
      return;
    }
    // 1. 场景到 RT
    r.setRenderTarget(this.sceneRT);
    r.clear(true, true, true);
    r.render(scene, camera);

    // 2. 亮度提取（降到 1/2）
    let src = this.sceneRT.texture;
    for (let i = 0; i < 3; i++) {
      const rt = this.bloomRTs[i];
      this.brightMat.uniforms.tInput.value = src;
      this.brightMat.uniforms.threshold.value = i === 0 ? 0.42 : 0.24;
      this.brightMat.uniforms.knee.value = 0.5;
      r.setRenderTarget(rt);
      r.render(this.bright.scene, this.bright.cam);

      // 横向模糊
      this.blurMat.uniforms.tInput.value = rt.texture;
      this.blurMat.uniforms.direction.value.set(1, 0);
      this.blurMat.uniforms.radius.value = 1.0 + i * 0.8;
      r.setRenderTarget(this.bloomSmallX[i]);
      r.render(this.blur.scene, this.blur.cam);

      // 纵向模糊
      this.blurMat.uniforms.tInput.value = this.bloomSmallX[i].texture;
      this.blurMat.uniforms.direction.value.set(0, 1);
      r.setRenderTarget(this.bloomSmallY[i]);
      r.render(this.blur.scene, this.blur.cam);
      src = this.bloomSmallY[i].texture;
    }

    // 3. 合成到屏幕
    const u = this.compositeMat.uniforms;
    u.tScene.value = this.sceneRT.texture;
    u.tBloom1.value = this.bloomSmallY[0].texture;
    u.tBloom2.value = this.bloomSmallY[1].texture;
    u.tBloom3.value = this.bloomSmallY[2].texture;
    u.time.value = elapsed;
    u.damage.value = this.damage || 0;
    u.aberration.value = 0.85 + (this.speedBoost || 0) * 0.55;
    u.scanline.value = this.quality.id === 'low' ? 0.2 : 0.45;
    u.grain.value = this.quality.id === 'low' ? 0.02 : 0.035;
    r.setRenderTarget(null);
    r.render(this.composite.scene, this.composite.cam);
  }
}
