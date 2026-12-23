// 程序化音频：引擎声、风声、撞击/摔倒、倒计时提示、简短的合成音乐。
// 全部靠 WebAudio 即时合成，不加载任何音频文件。
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.muted = false;
    this.musicOn = false;
    this._musicTimer = null;
    this._step = 0;
    this.finalOutGain = null;
  }

  /** 必须在用户手势里调用（浏览器自动播放策略） */
  init() {
    if (this.ready) {
      this.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;

    this.finalOut = ctx.createGain();
    this.finalOut.gain.value = 0.55;
    this.finalOut.connect(ctx.destination);

    // 噪声缓冲（撞击、风声、鼓掌等共用）
    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    this._buildEngine();
    this._buildWind();
    this.ready = true;
    this.resume();
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(m) {
    this.muted = m;
    if (this.finalOut) this.finalOut.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.05);
  }

  _buildEngine() {
    const ctx = this.ctx;
    this.motorBus = ctx.createGain();
    this.motorBus.gain.value = 0;
    this.motorBus.connect(this.finalOut);

    this.mainSaw = ctx.createOscillator();
    this.mainSaw.type = 'sawtooth';
    this.mainSaw.frequency.value = 40;
    this.subSaw = ctx.createOscillator();
    this.subSaw.type = 'square';
    this.subSaw.frequency.value = 20;
    this.motorFilter = ctx.createBiquadFilter();
    this.motorFilter.type = 'lowpass';
    this.motorFilter.frequency.value = 320;
    this.motorFilter.Q.value = 3.5;

    const g2 = ctx.createGain();
    g2.gain.value = 0.5;
    this.mainSaw.connect(this.motorFilter);
    this.subSaw.connect(g2).connect(this.motorFilter);
    this.motorFilter.connect(this.motorBus);
    this.mainSaw.start();
    this.subSaw.start();

    // 引擎的「突突」脉冲：用低频 LFO 调制一级增益，再进总音量
    this.throbGain = ctx.createGain();
    this.throbGain.gain.value = 0.78;
    this.motorFilter.disconnect();
    this.motorFilter.connect(this.throbGain).connect(this.motorBus);
    this.throbOsc = ctx.createOscillator();
    this.throbOsc.type = 'triangle';
    this.throbOsc.frequency.value = 18;
    this.throbDepth = ctx.createGain();
    this.throbDepth.gain.value = 0.22;
    this.throbOsc.connect(this.throbDepth).connect(this.throbGain.gain);
    this.throbOsc.start();
  }

  _buildWind() {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    this.draftFilter = ctx.createBiquadFilter();
    this.draftFilter.type = 'bandpass';
    this.draftFilter.frequency.value = 600;
    this.draftFilter.Q.value = 0.7;
    this.draftGain = ctx.createGain();
    this.draftGain.gain.value = 0;
    src.connect(this.draftFilter).connect(this.draftGain).connect(this.finalOut);
    src.start();
    this.draftSrc = src;
  }

  /**
   * 每帧更新引擎声：speedRatio 0..1，throttle 是否在加油，boosting 是否氮气。
   */
  updateEngine(speedRatio, throttle, boosting) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const gear = (speedRatio * 4) % 1; // 模拟换挡
    const rpm = 0.32 + gear * 0.55 + speedRatio * 0.35 + (boosting ? 0.22 : 0);
    const freq = 42 + rpm * 96;
    this.mainSaw.frequency.setTargetAtTime(freq, t, 0.04);
    this.subSaw.frequency.setTargetAtTime(freq * 0.5, t, 0.04);
    this.motorFilter.frequency.setTargetAtTime(260 + speedRatio * 720 + (boosting ? 380 : 0), t, 0.06);
    this.throbOsc.frequency.setTargetAtTime(12 + rpm * 26, t, 0.05);
    const vol = 0.05 + (throttle ? 0.09 : 0.035) + speedRatio * 0.07;
    this.motorBus.gain.setTargetAtTime(vol, t, 0.08);
    this.draftGain.gain.setTargetAtTime(0.008 + speedRatio * 0.085, t, 0.1);
    this.draftFilter.frequency.setTargetAtTime(480 + speedRatio * 1500, t, 0.1);
  }

  silenceEngine() {
    if (!this.ready) return;
    this.motorBus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
    this.draftGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
  }

  _noiseBurst({ duration = 0.12, freq = 800, q = 1, gain = 0.4, type = 'lowpass', when = 0 }) {
    const ctx = this.ctx;
    const t = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = 1;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + duration);
    src.connect(f).connect(g).connect(this.finalOut);
    src.start(t, Math.random());
    src.stop(t + duration + 0.02);
  }

  _tone({ freq = 220, to = null, duration = 0.15, type = 'sine', gain = 0.25, when = 0 }) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + duration);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(g).connect(this.finalOut);
    osc.start(t);
    osc.stop(t + duration + 0.03);
  }

  /** 拳击命中 */
  punch(heavy = false) {
    if (!this.ready) return;
    this._noiseBurst({ duration: heavy ? 0.2 : 0.11, freq: heavy ? 380 : 700, q: 0.9, gain: heavy ? 0.6 : 0.42 });
    this._tone({ freq: heavy ? 120 : 170, to: 45, duration: heavy ? 0.2 : 0.12, type: 'sine', gain: heavy ? 0.55 : 0.35 });
  }

  /** 挥空 */
  whoosh() {
    if (!this.ready) return;
    this._noiseBurst({ duration: 0.16, freq: 1900, q: 1.8, gain: 0.12, type: 'bandpass' });
  }

  /** 金属刮擦/撞车 */
  bump(intensity = 0.6) {
    if (!this.ready) return;
    this._noiseBurst({ duration: 0.16, freq: 2300, q: 1.4, gain: 0.2 * intensity + 0.08, type: 'bandpass' });
    this._tone({ freq: 260 + intensity * 140, to: 90, duration: 0.14, type: 'square', gain: 0.12 * intensity });
  }

  /** 撞墙 */
  wall() {
    if (!this.ready) return;
    this._noiseBurst({ duration: 0.22, freq: 420, q: 0.7, gain: 0.45 });
    this._tone({ freq: 90, to: 40, duration: 0.24, type: 'triangle', gain: 0.35 });
  }

  /** 摔倒/大撞 */
  crash() {
    if (!this.ready) return;
    this._noiseBurst({ duration: 0.55, freq: 900, q: 0.5, gain: 0.7 });
    this._tone({ freq: 210, to: 38, duration: 0.6, type: 'sawtooth', gain: 0.32 });
    this._tone({ freq: 180, to: 900, duration: 0.5, type: 'triangle', gain: 0.1, when: 0.02 }); // 引擎空转的尖啸
    this._tone({ freq: 660, to: 180, duration: 0.18, type: 'square', gain: 0.1, when: 0.04 });
  }

  /** 头盔/铁片掉落 */
  clank() {
    if (!this.ready) return;
    this._tone({ freq: 880, to: 420, duration: 0.28, type: 'triangle', gain: 0.16 });
    this._tone({ freq: 1320, to: 760, duration: 0.22, type: 'sine', gain: 0.09, when: 0.02 });
  }

  /** 倒计时提示音 */
  beep(final = false) {
    if (!this.ready) return;
    this._tone({ freq: final ? 880 : 440, duration: final ? 0.5 : 0.16, type: 'square', gain: final ? 0.16 : 0.1 });
  }

  /** 压制成功 */
  takedown() {
    if (!this.ready) return;
    this._tone({ freq: 523, duration: 0.12, type: 'triangle', gain: 0.18 });
    this._tone({ freq: 659, duration: 0.12, type: 'triangle', gain: 0.18, when: 0.09 });
    this._tone({ freq: 784, duration: 0.26, type: 'triangle', gain: 0.2, when: 0.18 });
    this._noiseBurst({ duration: 0.3, freq: 3200, q: 0.8, gain: 0.12, type: 'bandpass', when: 0.18 });
  }

  /** 圈数提示 */
  lap() {
    if (!this.ready) return;
    this._tone({ freq: 660, duration: 0.14, type: 'square', gain: 0.12 });
    this._tone({ freq: 990, duration: 0.24, type: 'square', gain: 0.1, when: 0.12 });
  }

  /** 完赛号角 */
  finish() {
    if (!this.ready) return;
    const notes = [523, 659, 784, 1047, 784, 1047];
    notes.forEach((f, i) => {
      this._tone({ freq: f, duration: i === notes.length - 1 ? 0.7 : 0.18, type: 'triangle', gain: 0.18, when: i * 0.14 });
    });
  }

  /** 踩到加速带/拾取 */
  boostPad() {
    if (!this.ready) return;
    this._tone({ freq: 300, to: 1200, duration: 0.35, type: 'sawtooth', gain: 0.12 });
  }

  // ---------- 合成音乐：四拍鼓 + 低音线，营造公路片节奏 ----------
  startMusic() {
    if (!this.ready || this.musicOn) return;
    this.musicOn = true;
    this._step = 0;
    const bpm = 148;
    const stepDur = 60 / bpm / 2; // 八分音符
    const bass = [55, 0, 55, 0, 65, 0, 55, 0, 73, 0, 65, 0, 55, 0, 49, 0];
    const lead = [220, 0, 261, 0, 293, 0, 261, 0, 220, 0, 329, 0, 293, 0, 261, 0];
    const tick = () => {
      if (!this.musicOn) return;
      const i = this._step % 16;
      const when = 0;
      // 底鼓
      if (i % 4 === 0) this._tone({ freq: 120, to: 42, duration: 0.16, type: 'sine', gain: 0.3 });
      // 军鼓
      if (i % 8 === 4) this._noiseBurst({ duration: 0.12, freq: 1800, q: 0.8, gain: 0.16 });
      // 踩镲
      if (i % 2 === 1) this._noiseBurst({ duration: 0.04, freq: 7000, q: 0.7, gain: 0.05, type: 'highpass' });
      // 低音
      if (bass[i]) this._tone({ freq: bass[i], duration: stepDur * 0.9, type: 'sawtooth', gain: 0.11 });
      // 主旋律（克制一点）
      if (lead[i] && this._step % 64 >= 32) this._tone({ freq: lead[i], duration: stepDur * 0.7, type: 'square', gain: 0.035 });
      this._step++;
    };
    this._musicTimer = setInterval(tick, stepDur * 1000);
  }

  stopMusic() {
    this.musicOn = false;
    if (this._musicTimer) {
      clearInterval(this._musicTimer);
      this._musicTimer = null;
    }
  }
}
