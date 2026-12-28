// 纯 Web Audio API 赛博朋克合成器电台与动态音效系统

const RADIO_STATIONS = [
  {
    name: 'FM 107.7 · SYNTHWAVE',
    bpm: 118,
    bassNotes: [55, 55, 65.4, 73.4, 55, 55, 82.4, 73.4],
    leadNotes: [220, 261.6, 329.6, 293.7, 261.6, 329.6, 392.0, 329.6],
    wave: 'sawtooth'
  },
  {
    name: 'FM 99.9 · CYBER BASS',
    bpm: 132,
    bassNotes: [49, 49, 58.3, 49, 65.4, 49, 73.4, 58.3],
    leadNotes: [196, 233.1, 293.7, 233.1, 329.6, 293.7, 233.1, 196],
    wave: 'square'
  },
  {
    name: 'FM 88.3 · NIGHT LO-FI',
    bpm: 92,
    bassNotes: [65.4, 65.4, 73.4, 73.4, 55, 55, 61.7, 61.7],
    leadNotes: [261.6, 329.6, 392.0, 440, 392.0, 329.6, 293.7, 261.6],
    wave: 'triangle'
  },
  {
    name: 'RADIO OFF',
    bpm: 0,
    bassNotes: [],
    leadNotes: [],
    wave: 'sine'
  }
];

export class CyberAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.stationIndex = 0;
    this.step = 0;
    this.radioTimer = null;
    this.initialized = false;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.28;
    this.masterGain.connect(this.ctx.destination);

    // 引擎声持续振荡器
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;

    const engineFilter = this.ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 260;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;

    this.engineOsc.connect(engineFilter);
    engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);
    this.engineOsc.start();

    this.initialized = true;
    this.startRadioLoop();
  }

  getStationName() {
    return RADIO_STATIONS[this.stationIndex].name;
  }

  nextStation() {
    this.stationIndex = (this.stationIndex + 1) % RADIO_STATIONS.length;
    this.step = 0;
    this.startRadioLoop();
    return this.getStationName();
  }

  startRadioLoop() {
    if (this.radioTimer) {
      clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    const st = RADIO_STATIONS[this.stationIndex];
    if (!this.initialized || !st.bpm) return;

    const intervalMs = (60 / st.bpm / 2) * 1000;
    this.radioTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const idx = this.step % st.bassNotes.length;

      // 低音贝斯
      const bass = this.ctx.createOscillator();
      const bassGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      bass.type = st.wave;
      bass.frequency.setValueAtTime(st.bassNotes[idx], now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now);
      bassGain.gain.setValueAtTime(0.14, now);
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      bass.connect(filter);
      filter.connect(bassGain);
      bassGain.connect(this.masterGain);
      bass.start(now);
      bass.stop(now + 0.23);

      // 主旋律琶音（隔拍触发）
      if (this.step % 2 === 0) {
        const lead = this.ctx.createOscillator();
        const leadGain = this.ctx.createGain();
        lead.type = 'triangle';
        lead.frequency.setValueAtTime(st.leadNotes[(this.step / 2) % st.leadNotes.length], now);
        leadGain.gain.setValueAtTime(0.08, now);
        leadGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        lead.connect(leadGain);
        leadGain.connect(this.masterGain);
        lead.start(now);
        lead.stop(now + 0.35);
      }

      // 简单底鼓
      if (this.step % 4 === 0) {
        const kick = this.ctx.createOscillator();
        const kickGain = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(125, now);
        kick.frequency.exponentialRampToValueAtTime(38, now + 0.12);
        kickGain.gain.setValueAtTime(0.24, now);
        kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        kick.connect(kickGain);
        kickGain.connect(this.masterGain);
        kick.start(now);
        kick.stop(now + 0.15);
      }

      this.step++;
    }, intervalMs);
  }

  updateEngine(speedRatio, isDriving, isNitro) {
    if (!this.initialized || !this.engineOsc || !this.engineGain) return;
    const now = this.ctx.currentTime;
    if (!isDriving) {
      this.engineGain.gain.setTargetAtTime(0.0, now, 0.08);
      return;
    }
    const baseFreq = 48 + Math.min(speedRatio, 1.5) * 145 + (isNitro ? 42 : 0);
    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.05);
    this.engineGain.gain.setTargetAtTime(0.05 + Math.min(speedRatio, 1) * 0.09, now, 0.06);
  }

  playPulseShot() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.16);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playExplosion() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.35);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  playPickup() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.045);
      gain.gain.setValueAtTime(0.14, now + i * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.14);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.15);
    });
  }

  playJump() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.18);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }
}
