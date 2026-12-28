// Web Audio API 程序化音效与马里奥赛车风格欢快合成器

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.bgmTimer = null;
    this.bgmStep = 0;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();

    // 持续引擎/链条运转低频合成
    this.engineOsc = this.ctx.createOscillator();
    this.engineGain = this.ctx.createGain();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 65;
    this.engineGain.gain.value = 0;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 280;

    this.engineOsc.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.ctx.destination);
    this.engineOsc.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
  }

  updateEngine(speedRatio, isDrifting, isBoosting) {
    if (!this.ctx || !this.engineOsc || !this.engineGain) return;
    const now = this.ctx.currentTime;
    if (this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }
    const baseFreq = 60 + Math.abs(speedRatio) * 115 + (isBoosting ? 45 : 0) + (isDrifting ? 18 : 0);
    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.06);
    const vol = 0.02 + Math.min(0.045, Math.abs(speedRatio) * 0.04);
    this.engineGain.gain.setTargetAtTime(vol, now, 0.08);
  }

  playTone(freq, duration, type = 'triangle', volume = 0.12, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playCountdown(isGo = false) {
    if (isGo) {
      this.playTone(880, 0.42, 'square', 0.14);
      setTimeout(() => this.playTone(1320, 0.35, 'triangle', 0.12), 60);
    } else {
      this.playTone(440, 0.18, 'square', 0.11);
    }
  }

  playCoin() {
    this.playTone(988, 0.08, 'square', 0.09);
    setTimeout(() => this.playTone(1318, 0.18, 'square', 0.09), 70);
  }

  playBoost() {
    this.playTone(260, 0.38, 'sawtooth', 0.13, 860);
    setTimeout(() => this.playTone(520, 0.28, 'triangle', 0.11, 1180), 60);
  }

  playJump() {
    this.playTone(240, 0.14, 'sine', 0.12, 520);
  }

  playItemTick() {
    this.playTone(660 + Math.random() * 240, 0.05, 'square', 0.05);
  }

  playItemGot() {
    this.playTone(523, 0.09, 'triangle', 0.12);
    setTimeout(() => this.playTone(659, 0.09, 'triangle', 0.12), 80);
    setTimeout(() => this.playTone(1046, 0.22, 'triangle', 0.14), 160);
  }

  playHit() {
    this.playTone(320, 0.28, 'sawtooth', 0.16, 75);
  }

  playLap() {
    [523, 659, 784, 1046].forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.16, 'triangle', 0.13), idx * 85);
    });
  }

  playFinish() {
    const notes = [523, 659, 784, 1046, 784, 1046];
    const times = [0, 110, 220, 330, 500, 620];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.24, 'triangle', 0.15), times[idx]);
    });
  }

  startBgm() {
    if (this.bgmTimer) return;
    // 欢快明朗的海滨马车循环旋律（C 大调）
    const melody = [
      523, 659, 784, 659, 880, 784, 659, 587,
      523, 659, 784, 1046, 880, 784, 659, 0,
      698, 880, 1046, 880, 784, 659, 587, 523,
      587, 659, 784, 659, 587, 494, 523, 0,
    ];
    this.bgmStep = 0;
    this.bgmTimer = setInterval(() => {
      if (!this.ctx || this.muted) return;
      const note = melody[this.bgmStep % melody.length];
      if (note > 0) {
        this.playTone(note, 0.14, 'triangle', 0.038);
      }
      // 轻快低音伴奏
      if (this.bgmStep % 2 === 0) {
        const bass = this.bgmStep % 16 < 8 ? 130.8 : 174.6;
        this.playTone(bass, 0.12, 'sine', 0.035);
      }
      this.bgmStep++;
    }, 175);
  }

  stopBgm() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
  }
}
