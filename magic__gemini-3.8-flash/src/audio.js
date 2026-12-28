export class SoundFX {
  constructor() {
    this.actx = null;
    this.busGain = null;
    this.engineNode = null;
    this.engineGain = null;
    this.ready = false;
  }

  boot() {
    if (this.ready) return;
    const Cls = window.AudioContext || window.webkitAudioContext;
    if (!Cls) return;
    this.actx = new Cls();

    this.busGain = this.actx.createGain();
    this.busGain.gain.setValueAtTime(0.25, this.actx.currentTime);
    const dest = this.actx.destination;
    this.busGain.connect(dest);

    // 引擎排气管低鸣音
    this.engineNode = this.actx.createOscillator();
    this.engineNode.type = 'sawtooth';
    this.engineNode.frequency.setValueAtTime(45, this.actx.currentTime);

    this.engineGain = this.actx.createGain();
    this.engineGain.gain.setValueAtTime(0.08, this.actx.currentTime);

    this.mufflerLp = this.actx.createBiquadFilter();
    this.mufflerLp.type = 'lowpass';
    this.mufflerLp.frequency.setValueAtTime(320, this.actx.currentTime);

    this.engineNode.connect(this.mufflerLp);
    this.mufflerLp.connect(this.engineGain);
    this.engineGain.connect(this.busGain);

    this.engineNode.start();
    this.ready = true;
  }

  wake() {
    if (this.actx && this.actx.state === 'suspended') {
      this.actx.resume();
    }
  }

  setEngineRev(ratio, nitroActive = false) {
    if (!this.ready || !this.actx) return;
    const targetHz = 40 + ratio * (nitroActive ? 150 : 100);
    const targetCut = 280 + ratio * 850;
    const t = this.actx.currentTime;
    this.engineNode.frequency.setTargetAtTime(targetHz, t, 0.05);
    this.mufflerLp.frequency.setTargetAtTime(targetCut, t, 0.05);
  }

  triggerSmack() {
    if (!this.ready || !this.actx) return;
    const t = this.actx.currentTime;
    const osc = this.actx.createOscillator();
    const g = this.actx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.1);

    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.01, t + 0.1);

    osc.connect(g);
    g.connect(this.busGain);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  triggerShriek() {
    if (!this.ready || !this.actx) return;
    const t = this.actx.currentTime;
    const osc = this.actx.createOscillator();
    const g = this.actx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(360, t);
    osc.frequency.setValueAtTime(240, t + 0.08);
    osc.frequency.setValueAtTime(300, t + 0.18);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.26);

    g.gain.setValueAtTime(0.4, t);
    g.gain.exponentialRampToValueAtTime(0.01, t + 0.26);

    osc.connect(g);
    g.connect(this.busGain);
    osc.start(t);
    osc.stop(t + 0.28);
  }

  triggerWreck() {
    if (!this.ready || !this.actx) return;
    const t = this.actx.currentTime;
    const sampleRate = this.actx.sampleRate;
    const len = Math.floor(sampleRate * 0.4);
    const sBuf = this.actx.createBuffer(1, len, sampleRate);
    const chData = sBuf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      chData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
    }

    const nSrc = this.actx.createBufferSource();
    nSrc.buffer = sBuf;

    const lp = this.actx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(450, t);

    const g = this.actx.createGain();
    g.gain.setValueAtTime(0.8, t);
    g.gain.exponentialRampToValueAtTime(0.01, t + 0.4);

    nSrc.connect(lp);
    lp.connect(g);
    g.connect(this.busGain);
    nSrc.start(t);
  }

  triggerPickup() {
    if (!this.ready || !this.actx) return;
    const t = this.actx.currentTime;
    const osc = this.actx.createOscillator();
    const g = this.actx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, t);
    osc.frequency.setValueAtTime(1320, t + 0.08);

    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.01, t + 0.25);

    osc.connect(g);
    g.connect(this.busGain);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  triggerBoost() {
    if (!this.ready || !this.actx) return;
    const t = this.actx.currentTime;
    const osc = this.actx.createOscillator();
    const g = this.actx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, t);
    osc.frequency.exponentialRampToValueAtTime(820, t + 0.35);

    g.gain.setValueAtTime(0.3, t);
    g.gain.exponentialRampToValueAtTime(0.01, t + 0.38);

    osc.connect(g);
    g.connect(this.busGain);
    osc.start(t);
    osc.stop(t + 0.4);
  }
}
