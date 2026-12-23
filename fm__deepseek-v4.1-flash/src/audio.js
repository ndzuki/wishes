/**
 * 五声音阶生成式声景。
 * 全部由 WebAudio 实时生成：拨弦旋律、低音长音、空气底噪与换乘时的清磬。
 * 仅在用户点击后启动（符合浏览器自动播放策略）。
 */
const SCALES = [
  { notes: [62, 65, 67, 69, 72, 74, 77], root: 50, bpm: 62, bright: 0.4, bell: 1 },
  { notes: [55, 58, 60, 62, 65, 67, 70], root: 43, bpm: 54, bright: 0.2, bell: 0.62 },
  { notes: [57, 60, 62, 64, 67, 69, 72], root: 45, bpm: 66, bright: 0.42, bell: 0.85 },
  { notes: [62, 64, 66, 69, 71, 74, 76], root: 50, bpm: 72, bright: 0.62, bell: 1.06 },
  { notes: [60, 62, 65, 67, 69, 72, 74], root: 48, bpm: 64, bright: 0.48, bell: 0.95 },
  { notes: [50, 53, 55, 57, 60, 62, 65], root: 38, bpm: 58, bright: 0.3, bell: 0.7 },
  { notes: [60, 62, 64, 67, 69, 72, 74], root: 48, bpm: 78, bright: 0.66, bell: 1.08 },
];

const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class Soundscape {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.bus = null;
    this.delay = null;
    this.feedback = null;
    this.drone = [];
    this.droneGain = null;
    this.noise = null;
    this.noiseGain = null;
    this.timer = null;
    this.nextTime = 0;
    this.step = 0;
    this.noteIdx = 3;
    this.scaleIndex = 0;
    this.enabled = false;
    this.session = 0;
  }

  async enable(eraIndex = 0) {
    if (this.enabled && this.ctx) {
      this.setEra(eraIndex, false);
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) throw new Error('WebAudio not supported');
    this.session += 1;
    const ctx = new AudioCtor();
    this.ctx = ctx;
    this.scaleIndex = eraIndex;

    // 主链路：压缩 → 输出
    const master = ctx.createGain();
    master.gain.setValueAtTime(0, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.62, ctx.currentTime + 0.9);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 20;
    comp.ratio.value = 3;
    comp.attack.value = 0.01;
    comp.release.value = 0.25;
    master.connect(comp);
    comp.connect(ctx.destination);
    this.master = master;

    // 带反馈的短延迟，给拨弦一点空间
    const bus = ctx.createGain();
    bus.gain.value = 1;
    bus.connect(master);
    const delay = ctx.createDelay(1.2);
    delay.delayTime.value = 0.34;
    const fb = ctx.createGain();
    fb.gain.value = 0.3;
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 1700;
    bus.connect(delay);
    delay.connect(damp);
    damp.connect(fb);
    fb.connect(delay);
    damp.connect(master);
    this.bus = bus;
    this.delay = delay;
    this.feedback = fb;

    // 低音长音
    const dg = ctx.createGain();
    dg.gain.setValueAtTime(0, ctx.currentTime);
    dg.gain.linearRampToValueAtTime(0.06, ctx.currentTime + 2.2);
    dg.connect(master);
    const dlp = ctx.createBiquadFilter();
    dlp.type = 'lowpass';
    dlp.frequency.value = 420;
    dlp.connect(dg);
    this.droneGain = dg;
    const root = SCALES[this.scaleIndex].root;
    const specs = [
      ['sine', root],
      ['triangle', root + 7],
      ['sine', root + 12],
    ];
    this.drone = specs.map(([type, midi], i) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = midiToFreq(midi);
      const g = ctx.createGain();
      g.gain.value = [0.55, 0.2, 0.12][i];
      osc.connect(g);
      g.connect(dlp);
      osc.start();
      return { osc, g };
    });

    // 空气底噪
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 520;
    nf.Q.value = 0.45;
    const ng = ctx.createGain();
    ng.gain.value = 0.03;
    noise.connect(nf);
    nf.connect(ng);
    ng.connect(master);
    noise.start();
    this.noise = noise;
    this.noiseGain = ng;

    this.enabled = true;
    this.nextTime = ctx.currentTime + 0.25;
    this.step = 0;
    this.noteIdx = 3;
    this.timer = window.setInterval(() => this.schedule(), 110);
    this.schedule();
    this.chime(1, 0.09);
    if (ctx.state === 'suspended') await ctx.resume();
  }

  setEra(eraIndex, ring = true) {
    const idx = Math.max(0, Math.min(SCALES.length - 1, eraIndex));
    const prevRoot = SCALES[this.scaleIndex].root;
    this.scaleIndex = idx;
    const scale = SCALES[idx];
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    if (this.drone.length) {
      const root = scale.root;
      const target = [root, root + 7, root + 12];
      this.drone.forEach((voice, i) => {
        if (i === 0 && root === prevRoot && ring === false) return;
        voice.osc.frequency.setTargetAtTime(midiToFreq(target[i]), now, 0.35);
      });
    }
    this.noteIdx = 3;
    if (ring) this.chime(scale.bell, 0.085);
  }

  chime(timbre = 1, level = 0.08) {
    const ctx = this.ctx;
    if (!ctx || !this.bus) return;
    const t = ctx.currentTime + 0.02;
    const base = 880 * (0.82 + timbre * 0.3);
    if (!Number.isFinite(base)) return;
    const partials = [
      [1, 1, 0.9],
      [2.01, 0.42, 0.65],
      [2.99, 0.2, 0.42],
      [4.23, 0.1, 0.28],
    ];
    for (const [ratio, amp, dur] of partials) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * ratio, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, level * amp), t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur * timbre);
      osc.connect(g);
      g.connect(this.bus);
      osc.start(t);
      osc.stop(t + dur * timbre + 0.08);
    }
  }

  pluck(time, freq, level, duration, bright) {
    const ctx = this.ctx;
    if (!ctx || !this.bus) return;
    if (![time, freq, level, duration, bright].every(Number.isFinite)) return;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2.004, time);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900 + bright * 2800, time);
    filter.frequency.exponentialRampToValueAtTime(420, time + duration);
    filter.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    const g2 = ctx.createGain();
    g2.gain.value = 0.22;
    osc.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(g);
    g.connect(this.bus);
    osc.start(time);
    osc2.start(time);
    osc.stop(time + duration + 0.06);
    osc2.stop(time + duration + 0.06);
  }

  schedule() {
    const ctx = this.ctx;
    if (!ctx || !this.enabled) return;
    const scale = SCALES[this.scaleIndex];
    const stepDur = 60 / scale.bpm / 2;
    if (this.nextTime < ctx.currentTime - 0.2) this.nextTime = ctx.currentTime + 0.08;
    let guard = 0;
    while (this.nextTime < ctx.currentTime + 0.34 && guard < 8) {
      guard += 1;
      const t = this.nextTime;
      const barStep = this.step % 16;
      const rest = barStep === 3 || barStep === 7 || barStep === 12 || (barStep === 15 && Math.random() < 0.55);
      if (!rest) {
        const delta = [-2, -1, -1, 0, 1, 1, 2, 3][Math.floor(Math.random() * 8)];
        this.noteIdx = Math.max(0, Math.min(scale.notes.length - 1, this.noteIdx + delta));
        if (this.noteIdx === 0) this.noteIdx = 1;
        else if (this.noteIdx === scale.notes.length - 1) this.noteIdx = scale.notes.length - 2;
        const midi = scale.notes[this.noteIdx];
        if (Number.isFinite(midi)) {
          const accent = barStep === 0 ? 1.15 : 1;
          this.pluck(t, midiToFreq(midi), (0.055 + Math.random() * 0.035) * accent, 1.9, scale.bright);
          if (Math.random() < 0.18) {
            this.pluck(t + stepDur * 0.5, midiToFreq(midi + 12), 0.022, 1.3, scale.bright * 0.8);
          }
          if (barStep === 0) {
            this.pluck(t, midiToFreq(scale.root + 12), 0.04, 3.2, 0.25);
          }
        }
      }
      this.nextTime += stepDur;
      this.step += 1;
    }
  }

  async suspend() {
    if (this.ctx && this.ctx.state === 'running') {
      try {
        await this.ctx.suspend();
      } catch {
        /* 忽略：页面不可见时挂起失败不影响播放 */
      }
    }
  }

  async resume() {
    if (this.ctx && this.enabled && this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        /* 忽略：用户再次点击时会重新尝试 */
      }
    }
  }

  disable() {
    this.enabled = false;
    this.session += 1;
    if (this.timer) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    const ctx = this.ctx;
    if (!ctx) return;
    // 先摘掉旧会话的引用，再延迟关掉旧上下文；
    // 这样即使用户在淡出期间再次开启声景，也只会清理旧节点，不会误关新会话。
    const master = this.master;
    const oldDrone = this.drone;
    const oldNoise = this.noise;
    this.ctx = null;
    this.master = null;
    this.bus = null;
    this.delay = null;
    this.feedback = null;
    this.drone = [];
    this.droneGain = null;
    this.noise = null;
    this.noiseGain = null;
    try {
      const now = ctx.currentTime;
      if (master) {
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
        master.gain.linearRampToValueAtTime(0.0001, now + 0.35);
      }
      window.setTimeout(() => {
        try {
          oldDrone.forEach((d) => d.osc.stop());
          if (oldNoise) oldNoise.stop();
        } catch {
          /* 已停止的节点忽略 */
        }
        ctx.close().catch(() => {});
      }, 460);
    } catch {
      try {
        ctx.close();
      } catch {
        /* 关闭失败不阻塞用户操作 */
      }
    }
  }

  async toggle(eraIndex) {
    if (this.enabled) {
      this.disable();
      return false;
    }
    await this.enable(eraIndex);
    return true;
  }
}

export const SOUNDSCAPE_SCALES = SCALES.length;
