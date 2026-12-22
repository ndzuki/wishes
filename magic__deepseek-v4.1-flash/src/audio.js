// ============================================================================
// CyberAudio —— 赛博鹈鹕：霓虹夜骑 · 程序化音频引擎
// 全部声音由 OscillatorNode / AudioBufferSourceNode / BiquadFilter / Convolver /
// GainNode 实时合成：零外部依赖、零音频文件。
// 懒初始化：constructor 不建 AudioContext（浏览器要求用户手势），init() 之后才生效；
// 之前一切调用都是安全 no-op（音量先缓存住）。
// 调度基准：一律以 ctx.currentTime 为准，定时器只负责「提前 100ms 把未来音符塞进
// 音频线程」，因此切后台、掉帧都不会让节拍漂移。
// ============================================================================

// 音频频率安全边界：低于 30Hz 只是次声/直流，高于 12kHz 在游戏里纯属浪费。
const MIN_FREQ = 30;
const MAX_FREQ = 12000;
// 振荡器并发预算（规格约 64，留余量给引擎与警笛）。
const MAX_OSC = 60;
// 电台交叉淡入淡出时长（秒）。
const CROSSFADE = 0.6;
// 音序器：每 25ms 检查一次，提前 100ms 排期（WebAudio 经典 lookahead 方案）。
const LOOKAHEAD = 0.1;
const SCHED_INTERVAL = 25;

// ---------------------------------------------------------------- 基础工具
function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function clamp01(v) { const n = Number(v); return Number.isFinite(n) ? clamp(n, 0, 1) : 0; }
// 十二平均律：A4 = MIDI 69 = 440Hz
function midiToFreq(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }
// 所有发声音高都过一遍这个夹取，保证 30Hz..12000Hz。
function clampFreq(f) {
  const n = Number(f);
  return clamp(Number.isFinite(n) && n > 0 ? n : 440, MIN_FREQ, MAX_FREQ);
}
function safeDisconnect(node) { try { node.disconnect(); } catch (e) { /* 已断开 */ } }
function safeStop(node) { try { node.stop(); } catch (e) { /* 已停止/未启动 */ } }

// ------------------------------------------------------- 调式表（音级→半音）
// 数组每项是「主音之上第 n 个音级的半音数」，和弦天然取调内三度叠置。
//   minor（自然小调）     A B C D E F G —— 合成波/Darkwave 的底色
//   phrygian（弗里几亚）  带 b2 小二度，阴森压迫感，Darkwave 专用
//   majorPentatonic（五声）无半音冲突，芯片琶音随便跑都不会错
//   dorian（多利亚）      小三度 + 大六度，酸性 Techno 的「酸味」来源
const SCALES = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  majorPentatonic: [0, 2, 4, 7, 9],
  dorian: [0, 2, 3, 5, 7, 9, 10],
};
// 按音级取半音：支持任意整数（可跨八度、可为负）。minor 的第 7 级 = 12（高八度）。
function scaleNote(intervals, degree) {
  const n = intervals.length;
  const oct = Math.floor(degree / n);
  const idx = ((degree % n) + n) % n;
  return intervals[idx] + 12 * oct;
}

// ------------------------------------------------- 电台公共信息（UI 直接消费）
export const RADIO_STATIONS = [
  { id: 'synthwave', name: 'NEON DRIFT 98.6 FM', genre: 'SYNTHWAVE', color: '#5ee7ff',
    bpm: 104, scale: 'minor', tagline: '深夜高架上的复古合成器' },
  { id: 'darkwave', name: 'VOID SIGNAL 103.1 FM', genre: 'DARKWAVE', color: '#ff2fb3',
    bpm: 88, scale: 'phrygian', tagline: '来自旧城区的阴冷电波' },
  { id: 'chiptune', name: 'CHIPROOM 66.6 FM', genre: 'CHIPTUNE', color: '#53ffb0',
    bpm: 152, scale: 'majorPentatonic', tagline: '8-bit 街机的霓虹脉冲' },
  { id: 'acid-techno', name: 'ACID TIDE 121.4 FM', genre: 'ACID TECHNO', color: '#ffcf6b',
    bpm: 128, scale: 'dorian', tagline: '地下车库的 303 酸流' },
];

// ------------------------------------------------------ 内部编曲表（4 个电台）
// 记号约定：
//   kick/snare/hat/openHat：16 字符串，'x' 表示该 16 分音符触发。
//   prog：8 小节的「根音音级」（相对调式主音），8 小节一轮后回到开头。
//   bass/arp.pattern：相对当前和弦根音的音级偏移（0=根音 2=三音 4=五音），
//     因此和弦进行走到哪一级，音符都自动落在调内，不可能跑调。
//   root：MIDI 音高。33 = A1(55Hz)、38 = D2(73Hz)、48 = C3(130.8Hz)。
//   swing：奇数 16 分音符的延迟比例（0 = 直拍）。
const SONGS = [
  { // ① 合成波：A 自然小调，和声 i–VI–III–VII / i–VI–iv–v
    bpm: 104, scale: 'minor', root: 33, prog: [0, 5, 2, 6, 0, 5, 3, 4], swing: 0,
    kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.',
    hatLate: '..x.x.x...x.x.x.', openHat: '......x.......x.', drums: { kick: 1, snare: 0.9, hat: 0.7 },
    bass: { pattern: [0, null, 0, null, 7, null, 0, null, 0, null, 0, null, 7, null, 4, null],
      type: 'sawtooth', oct: 0, dur: 0.24, gain: 0.2, cutoff0: 1800, cutoff1: 260, q: 7 },
    arp: { pattern: [0, 2, 4, 7, 4, 2, 0, 2, 0, 2, 4, 7, 9, 7, 4, 2],
      late: [0, 2, 4, 9, 7, 4, 2, 0, 0, 4, 7, 9, 7, 4, 2, 4],
      type: 'triangle', oct: 24, dur: 0.24, gain: 0.075, cutoff0: 2400, cutoff1: 900, q: 1.2, send: 0.32 },
    pad: { every: 1, type: 'sawtooth', oct: 24, attack: 1.3, bars: 1.7, gain: 0.05, cutoff: 1200, q: 0.8 },
  },
  { // ② Darkwave：D 弗里几亚（含 b2），半速鼓点 + 长音贝斯
    bpm: 88, scale: 'phrygian', root: 38, prog: [0, 5, 3, 4, 1, 5, 3, 4], swing: 0.04,
    kick: 'x.......x.......', snare: '........x.......', hat: 'x.x.x.x.x.x.x.x.',
    hatLate: 'x.x.x.x.x.x.x.x.', openHat: '..x.......x.....', drums: { kick: 1.15, snare: 1, hat: 0.55 },
    bass: { pattern: [0, null, null, null, 0, null, null, null, 7, null, null, null, 4, null, null, null],
      type: 'sawtooth', oct: 0, dur: 0.55, gain: 0.22, cutoff0: 900, cutoff1: 180, q: 8 },
    arp: { pattern: [0, null, 2, null, 7, null, 4, null, 0, null, 2, null, 9, null, 7, null], late: null,
      type: 'square', oct: 24, dur: 0.34, gain: 0.055, cutoff0: 1100, cutoff1: 700, q: 2, send: 0.45 },
    pad: { every: 2, type: 'sawtooth', oct: 24, attack: 2, bars: 2.1, gain: 0.05, cutoff: 700, q: 0.9 },
  },
  { // ③ Chiptune：C 大调五声，五声音级叠和弦，琶音永不跑调
    bpm: 152, scale: 'majorPentatonic', root: 48, prog: [0, 3, 4, 2, 0, 3, 1, 4], swing: 0.05,
    kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
    hatLate: 'x.xxx.x.x.xxx.x.', openHat: '', drums: { kick: 0.85, snare: 0.8, hat: 0.5 },
    bass: { pattern: [0, null, 0, 0, 5, null, 0, 7, 0, 0, null, 0, 5, null, 0, null],
      type: 'square', oct: 0, dur: 0.11, gain: 0.16, cutoff0: 2600, cutoff1: 600, q: 3 },
    arp: { pattern: [0, 2, 4, 5, 7, 5, 4, 2, 0, 2, 4, 5, 7, 9, 5, 4],
      late: [0, 2, 4, 7, 5, 4, 2, 7, 0, 4, 7, 9, 5, 4, 2, 0],
      type: 'square', oct: 12, dur: 0.09, gain: 0.05, cutoff0: 6200, cutoff1: 3200, q: 0.7, send: 0.16 },
    pad: { every: 2, type: 'square', oct: 12, attack: 0.3, bars: 1.2, gain: 0.03, cutoff: 2800, q: 0.7 },
  },
  { // ④ Acid Techno：A 多利亚，303 式锯齿贝斯 + 高 Q 低通的「吱吱」酸味
    bpm: 128, scale: 'dorian', root: 33, prog: [0, 0, 3, 3, 0, 0, 4, 4], swing: 0.06,
    kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
    hatLate: 'x.x.x.x.x.x.x.x.', openHat: '..x...x...x...x.', drums: { kick: 1.05, snare: 0.85, hat: 0.45 },
    bass: { pattern: [0, 0, 7, 0, 2, 0, 7, 4, 0, 7, 0, 2, 7, 0, 4, 0],
      type: 'sawtooth', oct: 0, dur: 0.13, gain: 0.2, cutoff0: 2800, cutoff1: 220, q: 13 },
    arp: { pattern: [0, null, null, 2, null, null, 7, null, 0, null, 4, null, null, 2, null, 7], late: null,
      type: 'sawtooth', oct: 24, dur: 0.12, gain: 0.045, cutoff0: 2200, cutoff1: 1200, q: 4, send: 0.4 },
    pad: { every: 1, type: 'sawtooth', oct: 24, attack: 0.5, bars: 0.75, gain: 0.035, cutoff: 900, q: 7 },
  },
];

// ============================================================================
// 主类
// ============================================================================
export class CyberAudio {
  constructor() {
    // 可缓存的设置：init 之前设置也不会丢
    this._masterVol = 0.8;
    this._musicVol = 0.65;
    this._sfxVol = 0.8;
    this._muted = false;
    // 运行时状态
    this.ready = false;
    this.ctx = null;
    this.master = null;
    this.limiter = null;
    this.analyser = null;
    this.musicBus = null;
    this.sfxBus = null;
    this.radioFilter = null;
    this.staticGain = null;
    this.reverbIn = null;
    this._levelBuf = null;
    this._noiseBuf = null;
    this._timer = null;
    // 电台状态
    this.stationIndex = 0;
    this._wantMusic = false;
    this._song = null;
    this._activeGroup = null;
    this._step = 0;
    this._nextStepTime = 0;
    this._radioUser = 1;   // setRadioTuning 的 0..1
    this._sweepUntil = 0;  // 切台扫频期间不做逐帧覆盖
    this._speedBright = 0; // 车速亮度 0..1
    this._lastToneSpeed = -1;
    // 引擎 / 警笛
    this._wantEngine = false;
    this._engine = null;
    this._engineState = { rpm: 0, throttle: 0, speed: 0 };
    this._siren = null;
    // 振荡器预算
    this._oscCount = 0;
    // 音效分发表：键不存在 → 静默忽略，不抛异常
    this._sfxTable = {
      engineStart: (o) => this._sfxEngineStart(o), nitro: (o) => this._sfxNitro(o),
      boostPad: (o) => this._sfxBoostPad(o), pickup: (o) => this._sfxPickup(o),
      collectible: (o) => this._sfxCollectible(o), // 清脆三连音上行
      cash: (o) => this._sfxCash(o),               // 收银机式
      crash: (o) => this._sfxCrash(o),             // 金属撞击 + 低频冲击
      horn: (o) => this._sfxHorn(o), siren: (o) => this._sfxSiren(o), // 警笛短啸
      missionComplete: (o) => this._sfxMissionComplete(o),           // 上行琶音
      missionFail: (o) => this._sfxMissionFail(o),                   // 下行
      missionStart: (o) => this._sfxMissionStart(o),                 // 游戏内额外用到
      wantedUp: (o) => this._sfxWantedUp(o),         // 警告双音
      uiClick: (o) => this._sfxUiClick(o), uiHover: (o) => this._sfxUiHover(o),
      jump: (o) => this._sfxJump(o), land: (o) => this._sfxLand(o),
      powerdown: (o) => this._sfxPowerdown(o), splash: (o) => this._sfxSplash(o),
      laser: (o) => this._sfxLaser(o),
    };
  }

  // ------------------------------------------------------------ 生命周期
  // 用户点击「开始游戏」后调用；幂等。
  init() {
    if (this.ready) return;
    if (typeof window === 'undefined') return; // 非浏览器环境静默跳过
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    let ctx;
    try { ctx = new AC({ latencyHint: 'interactive' }); }
    catch (e) { try { ctx = new AC(); } catch (e2) { return; } }
    this.ctx = ctx;

    // 主输出链：master → 压缩器（软限制）→ analyser → 扬声器。
    // 阈值 -6dB、比率 12:1，让鼓/爆炸峰值大致压在 -3dB，避免破音。
    this.master = ctx.createGain();
    this.master.gain.value = 0.0001;
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -6;
    this.limiter.knee.value = 4;
    this.limiter.ratio.value = 12;
    this.limiter.attack.value = 0.004;
    this.limiter.release.value = 0.22;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.75;
    this._levelBuf = new Uint8Array(this.analyser.fftSize);
    this.master.connect(this.limiter);
    this.limiter.connect(this.analyser).connect(ctx.destination);

    // 音乐 / 音效分总线；电台调谐低通只挂在音乐总线上
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.0001;
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.0001;
    this.radioFilter = ctx.createBiquadFilter();
    this.radioFilter.type = 'lowpass';
    this.radioFilter.frequency.value = 18000;
    this.radioFilter.Q.value = 0.7;
    this.musicBus.connect(this.radioFilter).connect(this.master);
    this.sfxBus.connect(this.master);

    this._noiseBuf = this._buildNoiseBuffer(ctx);
    this._buildReverb(ctx);
    // 常驻电台底噪（调谐沙沙声），默认静音
    this.staticGain = ctx.createGain();
    this.staticGain.gain.value = 0;
    this._staticSrc = ctx.createBufferSource();
    this._staticSrc.buffer = this._noiseBuf;
    this._staticSrc.loop = true;
    this._staticSrc.connect(this.staticGain).connect(this.musicBus);
    this._staticSrc.start();

    this.ready = true;
    this._applyVolumes();
    // 若 init 之前就调用过 startMusic/startEngine（UI 预置），这里补启动
    if (this._wantMusic) this.startMusic(this.stationIndex);
    if (this._wantEngine) this.startEngine();

    // 音序器驱动：提前量调度，不依赖帧率
    this._timer = setInterval(() => {
      try { this._schedule(); } catch (e) { /* 调度异常不能打断游戏主循环 */ }
    }, SCHED_INTERVAL);

    // init 通常发生在点击事件里，顺手唤醒一次
    if (ctx.state === 'suspended' && ctx.resume) {
      try { ctx.resume(); } catch (e) { /* 等下次手势 */ }
    }
    console.info('[CyberAudio] WebAudio 合成器已启动 · 4 个电台');
  }

  // 恢复 AudioContext（若 suspended）。返回 Promise，方便调用方 await。
  async resume() {
    if (!this.ctx) return;
    try {
      if (this.ctx.state !== 'running' && this.ctx.resume) await this.ctx.resume();
      // 重置调度基准，防止把挂起期间「欠下」的音符一次性补齐
      this._nextStepTime = this.ctx.currentTime + 0.06;
    } catch (e) { /* 自动播放策略未满足时静默失败 */ }
  }

  // ---------------------------------------------------------------- 音量
  setMasterVolume(v) { this._masterVol = clamp01(v); this._applyVolumes(); }
  setMusicVolume(v) { this._musicVol = clamp01(v); this._applyVolumes(); }
  setSfxVolume(v) { this._sfxVol = clamp01(v); this._applyVolumes(); }
  setMuted(bool) { this._muted = !!bool; this._applyVolumes(); }

  // 平滑写入各总线（setTargetAtTime 避免音量跳变时的咔哒声）
  _applyVolumes() {
    if (!this.ctx || !this.ready) return;
    const now = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this._muted ? 0.0001 : this._masterVol, now, 0.05);
    this.musicBus.gain.setTargetAtTime(this._musicVol, now, 0.05);
    this.sfxBus.gain.setTargetAtTime(this._sfxVol, now, 0.05);
  }

  // ---------------------------------------------------------------- 电台
  // 开始/切换电台 BGM；切换带 0.6s 交叉淡入淡出 + 调谐扫频。
  startMusic(stationIndex = 0) {
    this._wantMusic = true;
    const count = RADIO_STATIONS.length;
    const idx = ((Math.round(Number(stationIndex) || 0) % count) + count) % count;
    this.stationIndex = idx;
    if (!this.ready || !this.ctx) return;
    const song = SONGS[idx];
    if (!song) return;
    // 新电台从第 0 步重新起拍
    this._song = song;
    this._step = 0;
    this._nextStepTime = this.ctx.currentTime + 0.06;
    this._tuneSweep();
    const group = this._createGroup();
    const old = this._activeGroup;
    this._activeGroup = group;
    if (old && old.alive) this._fadeOutGroup(old, CROSSFADE);
    // 立即排一小段，避免等 25ms 定时器造成开头空拍
    this._schedule();
  }

  // 切到下一个电台，返回新电台信息（name/genre/color 供 HUD 使用）。
  nextStation() {
    this.startMusic((this.stationIndex + 1) % RADIO_STATIONS.length);
    return this.getStationInfo();
  }

  // 返回当前电台信息副本（外部改不坏内部数据）。
  getStationInfo() {
    const s = RADIO_STATIONS[this.stationIndex] || RADIO_STATIONS[0];
    return { ...s };
  }

  // 电台调谐：t=0 闷在低通里，t=1 全开。切台自动扫频，也可由车速驱动。
  setRadioTuning(t) {
    this._radioUser = clamp01(t);
    if (!this.ready || !this.radioFilter) return;
    this._sweepUntil = 0;
    this._applyRadioTone();
  }

  // 切台瞬间：低通从 420Hz 扫到开放频段，同时喷一下沙沙底噪
  _tuneSweep() {
    if (!this.ctx || !this.radioFilter || !this.staticGain) return;
    const now = this.ctx.currentTime;
    this._sweepUntil = now + 0.7;
    const open = this._openCutoff();
    try {
      this.radioFilter.frequency.cancelScheduledValues(now);
      this.radioFilter.frequency.setValueAtTime(420, now);
      this.radioFilter.frequency.exponentialRampToValueAtTime(open, now + 0.65);
      this.staticGain.gain.cancelScheduledValues(now);
      this.staticGain.gain.setValueAtTime(0.055, now);
      this.staticGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
    } catch (e) {
      this.radioFilter.frequency.value = open; // 自动化异常时退回直接赋值
    }
  }

  // 当前调谐 + 车速亮度对应的低通截止频率（对数扫频，听感才均匀）
  _openCutoff() {
    const eff = clamp01(this._radioUser);
    const bright = 0.9 + 0.1 * clamp01(this._speedBright);
    return clamp(320 * Math.pow(18000 / 320, eff) * bright, 200, 20000);
  }

  _applyRadioTone() {
    if (!this.ctx || !this.radioFilter) return;
    const now = this.ctx.currentTime;
    const eff = clamp01(this._radioUser);
    this.radioFilter.frequency.setTargetAtTime(this._openCutoff(), now, 0.12);
    if (this.staticGain) this.staticGain.gain.setTargetAtTime(Math.pow(1 - eff, 2) * 0.05, now, 0.1);
  }

  // ------------------------------------------------------------ 音效分发
  playSfx(name, opts = {}) {
    if (!this.ready || !this.ctx) return;
    if (this.ctx.state !== 'running') return; // 挂起时不堆积音效，避免恢复后一次性炸开
    // hasOwnProperty：即使传 'toString' 之类的原型键也不会误命中
    const fn = Object.prototype.hasOwnProperty.call(this._sfxTable, name) ? this._sfxTable[name] : null;
    if (typeof fn !== 'function') return; // 未知音效静默忽略
    const t0 = this.ctx.currentTime + 0.005;
    const v = clamp(opts && opts.volume != null ? opts.volume : 1, 0, 2);
    const r = clamp(opts && opts.rate != null ? opts.rate : 1, 0.4, 3);
    const p = clamp(opts && opts.pan != null ? opts.pan : 0, -1, 1);
    // 统一注入起播时间 / 声像 / 音量，并按 rate 缩放频率和滤波中心：
    // 这样下面每个音效体只描述「音色本身」，不用重复 t0/pan/乘法。
    const shape = (cfg) => {
      const c = { ...cfg };
      c.t0 = t0 + (cfg.at || 0);
      c.pan = p;
      if (v !== 1) c.peak = (cfg.peak != null ? cfg.peak : 0.1) * v;
      if (r !== 1) {
        if (c.f0) c.f0 *= r;
        if (c.f1) c.f1 *= r;
        if (c.freq) c.freq *= r;
        if (c.filter) c.filter = { ...cfg.filter, freq: (cfg.filter.freq || 2000) * r, f1: cfg.filter.f1 ? cfg.filter.f1 * r : undefined };
      }
      delete c.at;
      return c;
    };
    const h = { t: t0, T: (c) => this._tone(shape(c)), N: (c) => this._noise(shape(c)) };
    try { fn(h); } catch (e) { /* 单个音效失败绝不能影响主循环 */ }
  }

  // —— 以下每个 _sfxXxx 都是一次性合成；at = 相对起播的延迟，peak = 峰值增益 ——

  // 引擎点火：起动机噪声 + 低频锯齿上扫 + 点火确认音
  _sfxEngineStart({ T, N }) {
    N({ type: 'bandpass', freq: 380, f1: 1400, q: 0.8, dur: 0.55, peak: 0.05, attack: 0.03 });
    T({ type: 'sawtooth', f0: 44, f1: 168, dur: 0.8, peak: 0.16, attack: 0.05, filter: { type: 'lowpass', freq: 320, f1: 2400, q: 6 } });
    T({ type: 'square', f0: 220, f1: 415, at: 0.3, dur: 0.2, peak: 0.045, attack: 0.01 });
  }

  // 氮气：带通噪声呼啸 + 上扫锯齿 + 低频推力
  _sfxNitro({ T, N }) {
    N({ type: 'bandpass', freq: 300, f1: 5200, q: 1, dur: 0.9, peak: 0.1, attack: 0.05 });
    T({ type: 'sawtooth', f0: 140, f1: 660, dur: 0.75, peak: 0.1, attack: 0.06, filter: { type: 'lowpass', freq: 500, f1: 3600, q: 4 } });
    T({ type: 'sine', f0: 78, f1: 38, dur: 0.45, peak: 0.13, attack: 0.01 });
  }

  // 加速带：短促的电子「滋」声
  _sfxBoostPad({ T, N }) {
    T({ type: 'square', f0: 320, f1: 1500, dur: 0.28, peak: 0.085, attack: 0.004, filter: { type: 'bandpass', freq: 900, f1: 4200, q: 2 } });
    N({ type: 'highpass', freq: 2600, dur: 0.22, peak: 0.05, attack: 0.005 });
    T({ type: 'triangle', f0: 760, f1: 1900, at: 0.02, dur: 0.2, peak: 0.06, attack: 0.005 });
  }

  // 拾取：两段上行三角波
  _sfxPickup({ T }) {
    T({ type: 'triangle', f0: 880, dur: 0.11, peak: 0.1, attack: 0.003 });
    T({ type: 'triangle', f0: 1318.5, at: 0.085, dur: 0.16, peak: 0.09, attack: 0.003 });
  }

  // 收集品：清脆三连音上行 C6–E6–G6 + 高频闪光
  _sfxCollectible({ T, N }) {
    [1046.5, 1318.5, 1568.0].forEach((f, i) => {
      T({ type: 'triangle', f0: f, at: i * 0.09, dur: 0.2, peak: 0.085, attack: 0.004 });
      T({ type: 'sine', f0: f * 2, at: i * 0.09, dur: 0.14, peak: 0.03, attack: 0.003 });
    });
    N({ type: 'highpass', freq: 6500, dur: 0.3, peak: 0.025, attack: 0.01 });
  }

  // 收银机：高频硬币声 + 两声「叮」+ 抽屉低频闷响
  _sfxCash({ T, N }) {
    N({ type: 'highpass', freq: 3200, dur: 0.09, peak: 0.07, attack: 0.001 });
    T({ type: 'square', f0: 1568, dur: 0.09, peak: 0.05, attack: 0.002, filter: { type: 'bandpass', freq: 2600, q: 3 } });
    T({ type: 'square', f0: 2093, at: 0.055, dur: 0.26, peak: 0.045, attack: 0.002, filter: { type: 'bandpass', freq: 3200, q: 3 } });
    T({ type: 'triangle', f0: 392, at: 0.05, dur: 0.4, peak: 0.04, attack: 0.005 });
    T({ type: 'sine', f0: 110, f1: 70, at: 0.16, dur: 0.2, peak: 0.09, attack: 0.003 });
  }

  // 碰撞：非谐波金属 partials（方波倍频）+ 带通噪声 + 低频冲击
  _sfxCrash({ T, N }) {
    N({ type: 'bandpass', freq: 2400, q: 1.2, dur: 0.45, peak: 0.13, attack: 0.001 });
    [[1, 0.1, 0.55], [1.83, 0.07, 0.42], [2.71, 0.05, 0.3], [4.1, 0.035, 0.2]].forEach(([mul, amp, dur]) => {
      T({ type: 'square', f0: 170 * mul, dur, peak: amp, attack: 0.001, filter: { type: 'lowpass', freq: 4200, q: 1 } });
    });
    T({ type: 'sine', f0: 68, f1: 32, dur: 0.5, peak: 0.16, attack: 0.002 });
  }

  // 喇叭：A4 + C#5 大三度双音（双锯齿 + 低八度方波）
  _sfxHorn({ T }) {
    const f = 440;
    T({ type: 'sawtooth', f0: f, dur: 0.55, peak: 0.07, attack: 0.02, filter: { type: 'lowpass', freq: 1500, q: 3 } });
    T({ type: 'sawtooth', f0: f * 1.26, dur: 0.55, peak: 0.05, attack: 0.02, filter: { type: 'lowpass', freq: 1600, q: 3 } });
    T({ type: 'square', f0: f * 0.5, dur: 0.55, peak: 0.04, attack: 0.02 });
  }

  // 警笛短啸：上扫 + 下扫两段（循环氛围在 update 里）
  _sfxSiren({ T }) {
    T({ type: 'sawtooth', f0: 640, f1: 1180, dur: 0.32, peak: 0.07, attack: 0.02, filter: { type: 'bandpass', freq: 1600, q: 3 } });
    T({ type: 'sawtooth', f0: 1180, f1: 620, at: 0.3, dur: 0.4, peak: 0.06, attack: 0.01, filter: { type: 'bandpass', freq: 1600, q: 3 } });
  }

  // 任务完成：C5–E5–G5–C6 上行琶音 + 长音收尾
  _sfxMissionComplete({ T }) {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      T({ type: 'triangle', f0: f, at: i * 0.13, dur: 0.35, peak: 0.085, attack: 0.008 });
      T({ type: 'square', f0: f, at: i * 0.13, dur: 0.26, peak: 0.03, attack: 0.008, filter: { type: 'lowpass', freq: 3200, q: 1 } });
    });
    T({ type: 'sine', f0: 1046.5, at: 0.52, dur: 0.7, peak: 0.05, attack: 0.02 });
  }

  // 任务失败：A4–F4–D4 下行 + 低频下沉
  _sfxMissionFail({ T }) {
    [440, 349.23, 293.66].forEach((f, i) => {
      T({ type: 'sawtooth', f0: f, at: i * 0.17, dur: 0.4, peak: 0.08, attack: 0.01, filter: { type: 'lowpass', freq: 1200, q: 2 } });
      T({ type: 'triangle', f0: f * 0.5, at: i * 0.17, dur: 0.42, peak: 0.05, attack: 0.01 });
    });
    T({ type: 'sine', f0: 110, f1: 55, at: 0.34, dur: 0.7, peak: 0.1, attack: 0.02 });
  }

  // 任务开始：三音短号（游戏额外用到）
  _sfxMissionStart({ T, N }) {
    [392, 523.25, 659.25].forEach((f, i) => {
      T({ type: 'square', f0: f, at: i * 0.09, dur: 0.22, peak: 0.06, attack: 0.005, filter: { type: 'lowpass', freq: 2400, q: 2 } });
    });
    N({ type: 'highpass', freq: 5000, dur: 0.2, peak: 0.02, attack: 0.01 });
  }

  // 通缉上升：警告双音（880 → 660）+ 低频压迫
  _sfxWantedUp({ T }) {
    T({ type: 'square', f0: 880, dur: 0.13, peak: 0.075, attack: 0.005, filter: { type: 'bandpass', freq: 2000, q: 2 } });
    T({ type: 'square', f0: 660, at: 0.17, dur: 0.18, peak: 0.075, attack: 0.005, filter: { type: 'bandpass', freq: 1800, q: 2 } });
    T({ type: 'sine', f0: 96, f1: 70, dur: 0.3, peak: 0.11, attack: 0.005 });
  }

  // UI 点击：极短高频方波
  _sfxUiClick({ T }) {
    T({ type: 'square', f0: 1500, f1: 2100, dur: 0.05, peak: 0.045, attack: 0.002, filter: { type: 'highpass', freq: 900, q: 0.7 } });
  }

  // UI 悬停：更轻更软的短音
  _sfxUiHover({ T }) {
    T({ type: 'triangle', f0: 1200, f1: 1500, dur: 0.045, peak: 0.022, attack: 0.002 });
  }

  // 跳跃：上滑正弦 + 衣料噪声
  _sfxJump({ T, N }) {
    T({ type: 'sine', f0: 240, f1: 560, dur: 0.24, peak: 0.085, attack: 0.004 });
    N({ type: 'highpass', freq: 3000, dur: 0.06, peak: 0.02, attack: 0.002 });
  }

  // 落地：低频闷响 + 轮胎/灰尘噪声
  _sfxLand({ T, N }) {
    T({ type: 'sine', f0: 130, f1: 48, dur: 0.24, peak: 0.17, attack: 0.002 });
    N({ type: 'lowpass', freq: 900, q: 1, dur: 0.14, peak: 0.08, attack: 0.002 });
  }

  // 断电/熄火：锯齿下坠 + 低通关闭 + 电流噪声衰减
  _sfxPowerdown({ T, N }) {
    T({ type: 'sawtooth', f0: 620, f1: 62, dur: 0.95, peak: 0.08, attack: 0.01, filter: { type: 'lowpass', freq: 2400, f1: 160, q: 5 } });
    N({ type: 'bandpass', freq: 1800, f1: 300, q: 0.8, dur: 0.8, peak: 0.03, attack: 0.05 });
  }

  // 落水：水花噪声 + 低沉气泡
  _sfxSplash({ T, N }) {
    N({ type: 'bandpass', freq: 700, f1: 2800, q: 0.8, dur: 0.5, peak: 0.09, attack: 0.005 });
    T({ type: 'triangle', f0: 320, f1: 90, dur: 0.32, peak: 0.06, attack: 0.005 });
    N({ type: 'lowpass', freq: 500, at: 0.08, dur: 0.35, peak: 0.05, attack: 0.01 });
  }

  // 激光：高频方波急坠（武器/陷阱）
  _sfxLaser({ T }) {
    T({ type: 'square', f0: 2400, f1: 420, dur: 0.16, peak: 0.08, attack: 0.001, filter: { type: 'bandpass', freq: 2600, f1: 900, q: 2 } });
    T({ type: 'sawtooth', f0: 1800, f1: 300, at: 0.01, dur: 0.14, peak: 0.045, attack: 0.001 });
  }

  // -------------------------------------------------------- 引擎（持续声）
  // 小工具：建振荡器（类型 + 频率 + 可选 detune），统一收敛重复代码
  _osc(ctx, type, freq, detune = 0) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    if (detune) o.detune.value = detune;
    return o;
  }

  startEngine() {
    this._wantEngine = true;
    if (!this.ready || !this.ctx || this._engine) return;
    if (!this._allocOsc(4)) return; // 2 锯齿 + 1 正弦 + 1 LFO
    const ctx = this.ctx;
    const out = ctx.createGain();
    out.gain.value = 0.0001;
    out.connect(this.sfxBus);
    // 低通共振：Q≈6，转速越高截止越开，形成摩托轰鸣
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    lp.Q.value = 6;
    lp.connect(out);
    const mix = ctx.createGain();
    mix.gain.value = 0.5;
    mix.connect(lp);
    // 双锯齿（基频 + 五度）制造机械感，低八度正弦垫底
    const o1 = this._osc(ctx, 'sawtooth', 55, -4);
    const o2 = this._osc(ctx, 'sawtooth', 82.5, 6);
    const sub = this._osc(ctx, 'sine', 30);
    o1.connect(mix);
    o2.connect(mix);
    sub.connect(mix);
    // 噪声层：进气/路噪，随车速增大
    const nz = ctx.createBufferSource();
    nz.buffer = this._noiseBuf;
    nz.loop = true;
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 900;
    nf.Q.value = 1.1;
    const ng = ctx.createGain();
    ng.gain.value = 0.0001;
    nz.connect(nf).connect(ng).connect(mix);
    // 低频 LFO 抖动音高，模拟怠速不稳
    const lfo = this._osc(ctx, 'sine', 7);
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 60;
    lfo.connect(lfoGain);
    lfoGain.connect(o1.frequency); // connect(AudioParam) 返回 undefined，不能链式
    o1.start();
    o2.start();
    sub.start();
    nz.start(0, Math.random() * 1.5);
    lfo.start();
    this._engine = { out, lp, mix, o1, o2, sub, nz, nf, ng, lfo, lfoGain };
  }

  // 平滑更新引擎音高/响度/滤波；active=false 时淡出。
  setEngineState(state = {}) {
    // 容错：外部传 null/undefined 时退回空状态而不是抛错
    const src = state && typeof state === 'object' ? state : {};
    const next = { rpm: clamp01(src.rpm), throttle: clamp01(src.throttle), speed: clamp01(src.speed) };
    this._engineState = next;
    if (!this.ready || !this.ctx) return;
    if (src.active === true && !this._engine) this.startEngine();
    const e = this._engine;
    if (!e) return;
    const now = this.ctx.currentTime;
    // 基频 48Hz（怠速）→ 198Hz（红线），0.85 次幂让低转速段变化更细腻
    const base = 48 + Math.pow(next.rpm, 0.85) * 150;
    const cutoff = 240 + next.rpm * 1500 + next.throttle * 700;
    const targetGain = src.active !== false ? 0.045 + next.rpm * 0.075 + next.throttle * 0.05 : 0.0001;
    const t = 0.06; // setTargetAtTime 时间常数：避免爆音
    try {
      e.o1.frequency.setTargetAtTime(clampFreq(base), now, t);
      e.o2.frequency.setTargetAtTime(clampFreq(base * 1.5), now, t);
      e.sub.frequency.setTargetAtTime(clampFreq(base * 0.5), now, t);
      e.lp.frequency.setTargetAtTime(clampFreq(cutoff), now, t);
      e.lp.Q.setTargetAtTime(5 + next.rpm * 5, now, t);
      e.lfo.frequency.setTargetAtTime(4 + next.rpm * 9, now, t);
      e.lfoGain.gain.setTargetAtTime(25 + next.throttle * 45, now, t);
      e.ng.gain.setTargetAtTime(0.0001 + next.speed * 0.07, now, t);
      e.out.gain.setTargetAtTime(targetGain, now, t);
    } catch (err) { /* 引擎节点销毁竞态：忽略这一帧 */ }
  }

  stopEngine() {
    this._wantEngine = false;
    const e = this._engine;
    this._engine = null;
    if (!e || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      e.out.gain.cancelScheduledValues(now);
      e.out.gain.setTargetAtTime(0.0001, now, 0.08);
    } catch (err) { /* 节点可能已断开 */ }
    setTimeout(() => {
      [e.o1, e.o2, e.sub, e.lfo, e.nz].forEach(safeStop);
      [e.out, e.lp, e.mix, e.o1, e.o2, e.sub, e.nz, e.nf, e.ng, e.lfo, e.lfoGain].forEach(safeDisconnect);
      this._freeOsc(4);
    }, 420);
  }

  // --------------------------------------------------------------- 每帧更新
  update(dt, opts = {}) {
    if (!this.ready || !this.ctx) return;
    // 后台标签里 setInterval 会被节流，这里每帧兜底推进（按时间排期，天然幂等）
    this._schedule();
    const wanted = Math.max(0, Math.round(Number(opts && opts.wanted) || 0));
    if (wanted > 0) this._updateSiren(wanted); else this._stopSiren();
    const speed = opts && opts.speed != null ? clamp01(opts.speed) : 0;
    this._speedBright = speed;
    // 车速越高音色越亮；切台扫频期间跳过，避免覆盖扫频自动化
    if (this.ctx.currentTime > this._sweepUntil && Math.abs(speed - this._lastToneSpeed) > 0.06) {
      this._lastToneSpeed = speed;
      this._applyRadioTone();
    }
  }

  // 通缉氛围：低频 LFO 扫频锯齿，音量很低，只做压迫感
  _updateSiren(wanted) {
    if (!this._siren) this._startSiren();
    const s = this._siren;
    if (!s) return;
    const now = this.ctx.currentTime;
    try {
      s.out.gain.setTargetAtTime(0.008 + wanted * 0.006, now, 0.25);
      s.lfo.frequency.setTargetAtTime(0.35 + wanted * 0.15, now, 0.3);
    } catch (e) { /* 忽略 */ }
  }

  _startSiren() {
    if (!this.ready || !this.ctx || this._siren) return;
    if (!this._allocOsc(3)) return; // 2 音源 + 1 LFO
    const ctx = this.ctx;
    const out = ctx.createGain();
    out.gain.value = 0.0001;
    out.connect(this.sfxBus);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    bp.Q.value = 2.5;
    bp.connect(out);
    const o1 = this._osc(ctx, 'sawtooth', 680);
    o1.connect(bp);
    const o2 = this._osc(ctx, 'square', 1020);
    const g2 = ctx.createGain();
    g2.gain.value = 0.25;
    o2.connect(g2);
    g2.connect(bp);
    const lfo = this._osc(ctx, 'sine', 0.5);
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 90;
    lfo.connect(lfoGain);
    lfoGain.connect(o1.frequency);
    lfoGain.connect(o2.frequency);
    o1.start();
    o2.start();
    lfo.start();
    this._siren = { out, bp, o1, o2, g2, lfo, lfoGain };
  }

  _stopSiren() {
    const s = this._siren;
    if (!s) return;
    this._siren = null;
    const now = this.ctx.currentTime;
    try {
      s.out.gain.cancelScheduledValues(now);
      s.out.gain.setTargetAtTime(0.0001, now, 0.12);
    } catch (e) { /* 忽略 */ }
    setTimeout(() => {
      [s.o1, s.o2, s.lfo].forEach(safeStop);
      [s.out, s.bp, s.o1, s.o2, s.g2, s.lfo, s.lfoGain].forEach(safeDisconnect);
      this._freeOsc(3);
    }, 600);
  }

  // ------------------------------------------------------------ 暂停 / 恢复
  suspend() {
    if (!this.ctx) return;
    if (this.ctx.state === 'running') {
      const p = this.ctx.suspend();
      if (p && p.catch) p.catch(() => {});
    }
  }

  resumeAll() {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      const p = this.ctx.resume();
      if (p && p.then) {
        p.then(() => { this._nextStepTime = this.ctx.currentTime + 0.06; }) // 从「现在」起拍
          .catch(() => {});
      }
    }
  }

  // ------------------------------------------------- 音序器（16 步 × 8 小节）
  // 提前量调度：每 25ms 把 [now, now+100ms) 内的音符排进音频线程，节拍只由
  // currentTime 决定，因此帧率抖动、setInterval 节流都不会让节奏漂移。
  _schedule() {
    if (!this.ready || !this.ctx || !this._activeGroup || !this._song) return;
    const ctx = this.ctx;
    if (ctx.state !== 'running') return;
    const stepDur = 60 / (this._song.bpm || 100) / 4; // 16 分音符时值
    const now = ctx.currentTime;
    // 切后台回来落后太多时直接跳到当前时间，避免一次性补一大堆音符
    if (this._nextStepTime < now - 0.3) this._nextStepTime = now + 0.03;
    let guard = 0;
    while (this._nextStepTime < now + LOOKAHEAD && guard++ < 64) {
      this._playStep(this._step, this._nextStepTime, stepDur);
      this._step += 1;
      this._nextStepTime += stepDur;
    }
  }

  _playStep(step, time, stepDur) {
    const song = this._song;
    const group = this._activeGroup;
    if (!song || !group || !group.alive) return;
    const bar = Math.floor(step / 16) % 8; // 8 小节一轮
    const s = step % 16;
    const scale = SCALES[song.scale] || SCALES.minor;
    const chordDeg = song.prog[bar % song.prog.length];
    const chordRoot = song.root + scaleNote(scale, chordDeg);
    // swing：奇数 16 分音符往后挪一点，制造摇摆律动
    const t = time + (s % 2 === 1 ? stepDur * (song.swing || 0) : 0);
    const barDur = stepDur * 16;
    const fill = bar === 7; // 每轮最后一小节加 fill
    const drums = song.drums;

    // 鼓组
    if (song.kick[s] === 'x' || (fill && s === 14 && song.kick[14] !== 'x')) this._kick(group, t, drums.kick * (s === 0 ? 1.05 : 0.92));
    if (song.snare[s] === 'x' || (fill && s >= 12 && s % 2 === 0)) this._snare(group, t, drums.snare);
    if (fill && s >= 13) this._snare(group, t, drums.snare * 0.5);
    const hatPat = bar >= 4 && song.hatLate ? song.hatLate : song.hat;
    if (hatPat[s] === 'x') this._hat(group, t, drums.hat);
    if (song.openHat && song.openHat[s] === 'x') this._hat(group, t, drums.hat * 0.9, true);
    // 每 8 小节开头一记轻镲，作为段落分界
    if (bar === 0 && s === 0) this._noise({ type: 'highpass', freq: 6000, q: 0.7, t0: t, dur: 0.7, peak: 0.018, attack: 0.02, dest: group.input });

    // 贝斯：跟随当前和弦根音，低通包络决定「拨弦感」
    const bd = song.bass.pattern[s];
    if (bd != null) {
      const midi = chordRoot + (song.bass.oct || 0) + scaleNote(scale, bd);
      this._bass(group, t, midiToFreq(midi), song.bass);
    }

    // 琶音/lead：和弦音级 + 附点八分延迟
    const arpPat = bar >= 4 && song.arp.late ? song.arp.late : song.arp.pattern;
    const ad = arpPat[s];
    if (ad != null) {
      const midi = chordRoot + song.arp.oct + scaleNote(scale, ad);
      this._arp(group, t, midiToFreq(midi), song.arp, s);
    }

    // Pad 和弦：小节强拍铺底（部分电台两小节一次）
    if (s === 0 && bar % song.pad.every === 0) {
      const tones = [0, 2, 4].map((d) => midiToFreq(chordRoot + song.pad.oct + scaleNote(scale, d)));
      this._pad(group, t, tones, song.pad, barDur);
    }
  }

  // ---------------------------------------------------------------- 乐器音色
  _kick(group, t, vol = 1) {
    // 120Hz → 44Hz 正弦下滑，808/909 底鼓的经典做法
    this._tone({ type: 'sine', f0: 120, f1: 44, t0: t, dur: 0.32, peak: 0.42 * vol, attack: 0.002, dest: group.input });
    this._noise({ type: 'lowpass', freq: 220, q: 0.8, t0: t, dur: 0.045, peak: 0.08 * vol, attack: 0.001, dest: group.input });
  }

  _snare(group, t, vol = 1) {
    // 带通噪声（~1.9kHz）+ 190Hz 三角波鼓腔
    this._noise({ type: 'bandpass', freq: 1900, q: 0.9, t0: t, dur: 0.16, peak: 0.17 * vol, attack: 0.001, dest: group.input });
    this._tone({ type: 'triangle', f0: 190, f1: 140, t0: t, dur: 0.09, peak: 0.085 * vol, attack: 0.002, dest: group.input });
  }

  _hat(group, t, vol = 1, open = false) {
    // 高通噪声当镲片；open=true 尾巴更长
    this._noise({ type: 'highpass', freq: 7800, q: 0.7, t0: t, dur: open ? 0.16 : 0.045, peak: (open ? 0.055 : 0.042) * vol, attack: 0.001, dest: group.input });
  }

  // 锯齿/方波 + 低通包络（截止从 cutoff0 扫到 cutoff1），Q 越高越「酸」
  _bass(group, t, freq, cfg) {
    this._tone({ type: cfg.type, f0: freq, t0: t, dur: cfg.dur, peak: cfg.gain, attack: 0.005, dest: group.input, filter: { type: 'lowpass', freq: cfg.cutoff0, f1: cfg.cutoff1, q: cfg.q } });
  }

  _arp(group, t, freq, cfg, step) {
    const accent = step % 4 === 0 ? 1 : 0.72; // 强拍重音
    this._tone({ type: cfg.type, f0: freq, t0: t, dur: cfg.dur, peak: cfg.gain * accent, attack: 0.004, dest: group.input, send: group.delay, sendGain: cfg.send, filter: { type: 'lowpass', freq: cfg.cutoff0, f1: cfg.cutoff1, q: cfg.q } });
  }

  _pad(group, t, freqs, cfg, barDur) {
    const dur = Math.max(0.4, barDur * cfg.bars);
    this._chord(group.input, t, freqs, cfg.type, Math.min(cfg.attack, dur * 0.7), dur, cfg.gain, cfg.cutoff, cfg.q);
  }

  // ------------------------------------------- 电台分组（淡入淡出/延迟/混响）
  _createGroup() {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const input = ctx.createGain();
    input.gain.setValueAtTime(0.0001, now);
    input.gain.linearRampToValueAtTime(1, now + CROSSFADE); // 交叉淡入
    input.connect(this.musicBus);
    const nodes = [input];
    let reverbSend = null;
    if (this.reverbIn) {
      reverbSend = ctx.createGain();
      reverbSend.gain.value = 0.16;
      input.connect(reverbSend);
      reverbSend.connect(this.reverbIn);
      nodes.push(reverbSend);
    }
    // 附点八分音符延迟（dotted 8th），合成波/暗潮最常用的空间感手法
    const delay = ctx.createDelay(1.5);
    const bpm = this._song && this._song.bpm ? this._song.bpm : 100;
    delay.delayTime.value = clamp((60 / bpm) * 0.75, 0.05, 1.4);
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const wet = ctx.createGain();
    wet.gain.value = 0.26;
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(wet);
    wet.connect(input);
    nodes.push(delay, fb, wet);
    return { input, delay, reverbSend, nodes, alive: true };
  }

  _fadeOutGroup(group, dur) {
    if (!group || !group.alive) return;
    group.alive = false;
    const now = this.ctx ? this.ctx.currentTime : 0;
    try {
      const g = group.input.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(Math.max(g.value, 0.0002), now);
      g.exponentialRampToValueAtTime(0.0001, now + dur);
    } catch (e) { /* 忽略自动化异常 */ }
    setTimeout(() => this._disposeGroup(group), (dur + 0.2) * 1000);
  }

  _disposeGroup(group) {
    if (!group) return;
    group.alive = false;
    (group.nodes || []).forEach(safeDisconnect);
    if (this._activeGroup === group) this._activeGroup = null;
  }

  // 停止音乐（内部/测试用）
  stopMusic() {
    this._wantMusic = false;
    this._song = null;
    const g = this._activeGroup;
    this._activeGroup = null;
    if (g && g.alive) this._fadeOutGroup(g, 0.3);
  }

  // ------------------------------------- 通用一次性发声器（生命周期与预算）
  _allocOsc(n = 1) {
    if (this._oscCount + n > MAX_OSC) return false;
    this._oscCount += n;
    return true;
  }

  _freeOsc(n = 1) { this._oscCount = Math.max(0, this._oscCount - n); }

  // 所有一次性声音共用的「滤波器 → 包络 → 声像 → 发送」尾链。
  // 返回 { head, nodes }：head 是待接入的输入点，nodes 收进清理清单。
  _voiceChain(ctx, opts, t0, dur, peak, atk) {
    const nodes = [];
    let head = null;
    if (opts.filter) {
      const bq = ctx.createBiquadFilter();
      bq.type = opts.filter.type || 'lowpass';
      bq.frequency.setValueAtTime(clampFreq(opts.filter.freq != null ? opts.filter.freq : 2000), t0);
      if (opts.filter.f1) bq.frequency.exponentialRampToValueAtTime(clampFreq(opts.filter.f1), t0 + dur);
      bq.Q.setValueAtTime(clamp(opts.filter.q != null ? opts.filter.q : 1, 0.0001, 30), t0);
      head = bq;
      nodes.push(bq);
    }
    // 包络：线性起音 + 指数衰减（更接近真实乐器，且不会衰减到 0）
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(clamp(peak, 0.0002, 0.9), t0 + atk);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    if (head) head.connect(env);
    nodes.push(env);
    let tail = env;
    if (opts.pan && ctx.createStereoPanner) {
      const sp = ctx.createStereoPanner();
      sp.pan.setValueAtTime(clamp(opts.pan, -1, 1), t0);
      env.connect(sp);
      tail = sp;
      nodes.push(sp);
    }
    tail.connect(opts.dest || this.sfxBus);
    if (opts.send && opts.sendGain) {
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(clamp(opts.sendGain, 0, 1), t0);
      env.connect(sg);
      sg.connect(opts.send);
      nodes.push(sg);
    }
    return { head, env, nodes };
  }

  // 振荡器单音：可选滤波包络/声像/延迟发送，结束后自动断开并归还预算
  _tone(opts = {}) {
    const ctx = this.ctx;
    if (!ctx || !(opts.dest || this.sfxBus)) return;
    if (!this._allocOsc(1)) return;
    const now = ctx.currentTime;
    const t0 = Math.max(opts.t0 != null ? opts.t0 : now, now);
    const dur = clamp(opts.dur != null ? opts.dur : 0.2, 0.02, 8);
    const peak = opts.peak != null ? opts.peak : 0.1;
    const atk = clamp(opts.attack != null ? opts.attack : 0.005, 0.001, dur * 0.6);
    const chain = this._voiceChain(ctx, opts, t0, dur, peak, atk);
    const osc = ctx.createOscillator();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(clampFreq(opts.f0 != null ? opts.f0 : 440), t0);
    if (opts.f1) osc.frequency.exponentialRampToValueAtTime(clampFreq(opts.f1), t0 + dur);
    if (opts.detune) osc.detune.setValueAtTime(clamp(opts.detune, -100, 100), t0);
    osc.connect(chain.head || chain.env);
    // onended 是唯一可靠的清理点：stop 触发后立刻断开并归还预算
    osc.onended = () => { chain.nodes.forEach(safeDisconnect); safeDisconnect(osc); this._freeOsc(1); };
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  // 噪声单音：带通/高通滤波 + 包络；随机起始偏移让每一下噪声都不同
  _noise(opts = {}) {
    const ctx = this.ctx;
    if (!ctx || !this._noiseBuf || !(opts.dest || this.sfxBus)) return;
    const now = ctx.currentTime;
    const t0 = Math.max(opts.t0 != null ? opts.t0 : now, now);
    const dur = clamp(opts.dur != null ? opts.dur : 0.2, 0.01, 8);
    const peak = opts.peak != null ? opts.peak : 0.08;
    const atk = clamp(opts.attack != null ? opts.attack : 0.004, 0.0005, dur * 0.6);
    const chain = this._voiceChain(ctx, opts, t0, dur, peak, atk);
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    src.loop = true;
    if (opts.rate) src.playbackRate.setValueAtTime(clamp(opts.rate, 0.25, 4), t0);
    src.connect(chain.head || chain.env);
    src.onended = () => { chain.nodes.forEach(safeDisconnect); safeDisconnect(src); };
    src.start(t0, Math.random() * Math.max(0.001, this._noiseBuf.duration - 0.01));
    src.stop(t0 + dur + 0.03);
  }

  // 多振荡器和弦（Pad）：慢起音 + 低通 + 轻微失谐（三个振荡器错开 detune）
  _chord(dest, t, freqs, type, attack, dur, gain, cutoff, q) {
    const ctx = this.ctx;
    if (!ctx || !dest || !freqs || !freqs.length) return;
    if (!this._allocOsc(freqs.length)) return;
    const chain = this._voiceChain(ctx, {
      dest, filter: { type: 'lowpass', freq: cutoff, q: q || 0.8 },
    }, t, dur, gain, Math.max(0.02, attack));
    const nodes = chain.nodes;
    const oscs = [];
    const detunes = [-7, 4, 9];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = type || 'sawtooth';
      osc.frequency.setValueAtTime(clampFreq(f), t);
      osc.detune.setValueAtTime(detunes[i % detunes.length], t);
      osc.connect(chain.head || chain.env);
      oscs.push(osc);
      nodes.push(osc);
    });
    // 以第一个振荡器作为「整组生命周期」的哨兵
    oscs[0].onended = () => {
      nodes.forEach(safeDisconnect);
      this._freeOsc(freqs.length);
    };
    oscs.forEach((o) => { o.start(t); o.stop(t + dur + 0.05); });
  }

  // ------------------------------------- 混响与噪声素材（全部程序生成）
  _buildNoiseBuffer(ctx) {
    const len = Math.floor(ctx.sampleRate * 2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  _buildReverb(ctx) {
    try {
      if (!ctx.createConvolver) return;
      const len = Math.floor(ctx.sampleRate * 1.6);
      const buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          // 指数衰减噪声 ≈ 简易房间脉冲响应
          const k = 1 - i / len;
          data[i] = (Math.random() * 2 - 1) * Math.pow(k, 2.6) * 0.7;
        }
      }
      const conv = ctx.createConvolver();
      conv.buffer = buf;
      const wet = ctx.createGain();
      wet.gain.value = 0.5;
      const input = ctx.createGain();
      input.connect(conv);
      conv.connect(wet);
      wet.connect(this.musicBus);
      this.reverbIn = input;
    } catch (e) {
      this.reverbIn = null; // 不支持时退化为纯干声
    }
  }

  // ------------------------------------------------------------ 分析 / 释放
  // 输出峰值 0..1，供 HUD 做 VU 或画面律动
  getLevel() {
    if (!this.analyser || !this._levelBuf) return 0;
    this.analyser.getByteTimeDomainData(this._levelBuf);
    let peak = 0;
    for (let i = 0; i < this._levelBuf.length; i++) {
      const v = Math.abs(this._levelBuf[i] - 128) / 128;
      if (v > peak) peak = v;
    }
    return peak;
  }

  // 彻底释放（页面卸载/重开游戏时调用；非规格 API，但避免泄漏）
  dispose() {
    if (this._timer) { clearInterval(this._timer); this._timer = null; }
    this._wantMusic = false;
    this._song = null;
    this._activeGroup = null;
    this.stopEngine();
    this._stopSiren();
    if (this.staticGain) safeDisconnect(this.staticGain);
    if (this._staticSrc) {
      safeStop(this._staticSrc);
      safeDisconnect(this._staticSrc);
      this._staticSrc = null;
    }
    if (this.ctx && this.ctx.close) {
      const p = this.ctx.close();
      if (p && p.catch) p.catch(() => {});
    }
    this.ctx = null;
    this.ready = false;
    this._oscCount = 0;
  }
}
