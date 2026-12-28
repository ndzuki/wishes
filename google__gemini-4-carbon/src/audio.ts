import { WeaponKind } from './types';

type AudioCtor = typeof AudioContext;

export class RoadSoundSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  private engineOscA: OscillatorNode | null = null;
  private engineOscB: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;

  public enabled = true;
  private riffTimer = 0;
  private riffStep = 0;
  private sirenPhase = 0;

  // 硬摇滚 E 小调公路 riff 音阶频率 (Hz)
  private readonly riffNotes = [
    82.41, 82.41, 98.0, 110.0, 82.41, 123.47, 116.54, 110.0,
    82.41, 82.41, 146.83, 123.47, 110.0, 98.0, 82.41, 98.0,
  ];

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const Ctor: AudioCtor | undefined =
      window.AudioContext || (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
    if (!Ctor) return;

    const ctx = new Ctor();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.enabled ? 0.34 : 0;
    master.connect(ctx.destination);
    this.masterGain = master;

    // V-Twin 双振荡器重机轰鸣
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;

    const engGain = ctx.createGain();
    engGain.gain.value = 0.0;

    const oscA = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.value = 45;

    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.value = 90;

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(engGain);
    engGain.connect(master);

    oscA.start();
    oscB.start();

    this.engineOscA = oscA;
    this.engineOscB = oscB;
    this.engineFilter = filter;
    this.engineGain = engGain;

    // 巡警警笛通道
    const sOsc = ctx.createOscillator();
    sOsc.type = 'square';
    sOsc.frequency.value = 640;
    const sGain = ctx.createGain();
    sGain.gain.value = 0;
    sOsc.connect(sGain);
    sGain.connect(master);
    sOsc.start();

    this.sirenOsc = sOsc;
    this.sirenGain = sGain;
  }

  public toggle(): boolean {
    this.enabled = !this.enabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.enabled ? 0.34 : 0, this.ctx.currentTime, 0.04);
    }
    return this.enabled;
  }

  public updateLoop(dt: number, racing: boolean, speedRatio: number, nitroOn: boolean, copDistance: number | null): void {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;

    if (!racing) {
      this.engineGain?.gain.setTargetAtTime(0.0, now, 0.08);
      this.sirenGain?.gain.setTargetAtTime(0.0, now, 0.08);
      return;
    }

    // 引擎声随档位转速爬升
    const gearMod = (speedRatio * 4.2) % 1;
    const baseHz = 38 + speedRatio * 55 + gearMod * 26 + (nitroOn ? 24 : 0);
    this.engineOscA?.frequency.setTargetAtTime(baseHz, now, 0.05);
    this.engineOscB?.frequency.setTargetAtTime(baseHz * 1.98, now, 0.05);
    this.engineFilter?.frequency.setTargetAtTime(240 + speedRatio * 620 + (nitroOn ? 380 : 0), now, 0.06);
    this.engineGain?.gain.setTargetAtTime(0.2 + speedRatio * 0.14, now, 0.06);

    // 巡警靠近时的双音警笛
    if (copDistance !== null && copDistance < 65) {
      this.sirenPhase += dt * 7.5;
      const proximity = Math.max(0, 1 - copDistance / 65);
      const freq = 660 + Math.sin(this.sirenPhase) * 210;
      this.sirenOsc?.frequency.setTargetAtTime(freq, now, 0.03);
      this.sirenGain?.gain.setTargetAtTime(proximity * 0.11, now, 0.05);
    } else {
      this.sirenGain?.gain.setTargetAtTime(0, now, 0.08);
    }

    // 16 分音符公路摇滚 Bass Riff
    this.riffTimer += dt;
    const stepDur = nitroOn ? 0.135 : 0.16;
    if (this.riffTimer >= stepDur) {
      this.riffTimer -= stepDur;
      const note = this.riffNotes[this.riffStep % this.riffNotes.length];
      this.playRiffPluck(note, stepDur * 0.85);
      if (this.riffStep % 4 === 0) {
        this.playDrumKick();
      } else if (this.riffStep % 4 === 2) {
        this.playDrumSnare();
      }
      this.riffStep++;
    }
  }

  private playRiffPluck(freq: number, dur: number): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);

    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(920, t);
    flt.frequency.exponentialRampToValueAtTime(210, t + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.13, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(flt);
    flt.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + dur);
  }

  private playDrumKick(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, t);
    osc.frequency.exponentialRampToValueAtTime(36, t + 0.11);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  private playDrumSnare(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.09);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  public playSwing(): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.13);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  public playMeleeHit(weapon: WeaponKind): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();

    if (weapon === 'marlin') {
      // 湿润响亮的咸鱼拍脸声
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(95, t + 0.16);
    } else if (weapon === 'baton') {
      // 高压电击滋啦声
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(980, t);
      osc.frequency.linearRampToValueAtTime(280, t + 0.18);
    } else {
      // 管钳/铁链金属重击声
      osc.type = 'square';
      osc.frequency.setValueAtTime(310, t);
      osc.frequency.exponentialRampToValueAtTime(64, t + 0.19);
    }

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  public playKickImpact(): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.22);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.42, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.23);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.23);
  }

  public playPelicanSquawk( triumphant = false ): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    if (triumphant) {
      osc.frequency.setValueAtTime(420, t);
      osc.frequency.linearRampToValueAtTime(690, t + 0.12);
      osc.frequency.linearRampToValueAtTime(540, t + 0.28);
    } else {
      osc.frequency.setValueAtTime(580, t);
      osc.frequency.exponentialRampToValueAtTime(195, t + 0.26);
    }

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.29);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.29);
  }

  public playGulpFish(): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, t);
    osc.frequency.exponentialRampToValueAtTime(780, t + 0.15);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.26, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.16);
  }
}
