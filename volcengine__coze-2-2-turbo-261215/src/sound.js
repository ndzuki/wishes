export function bikeSound() {
  let context = null;
  let master = null;
  let windGain = null;
  let muted = false;
  let unlocked = false;

  function noiseBuffer(ctx) {
    const length = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let previous = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      previous = previous * 0.94 + white * 0.06;
      data[i] = previous * 2.4 + white * 0.16;
    }
    return buffer;
  }

  function unlock() {
    if (!context) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return false;
      try {
        context = new AudioContextClass();
        master = context.createGain();
        master.gain.value = muted ? 0 : 0.72;
        master.connect(context.destination);

        const noiseBuffer = noiseBuffer(context);
        const ocean = context.createBufferSource();
        ocean.buffer = noiseBuffer;
        ocean.loop = true;
        const oceanFilter = context.createBiquadFilter();
        oceanFilter.type = "lowpass";
        oceanFilter.frequency.value = 520;
        oceanFilter.Q.value = 0.35;
        const oceanGain = context.createGain();
        oceanGain.gain.value = 0.11;
        ocean.connect(oceanFilter).connect(oceanGain).connect(master);

        const tide = context.createOscillator();
        tide.frequency.value = 0.09;
        const tideDepth = context.createGain();
        tideDepth.gain.value = 0.035;
        tide.connect(tideDepth).connect(oceanGain.gain);
        tide.start();
        ocean.start();

        const wind = context.createBufferSource();
        wind.buffer = noiseBuffer;
        wind.loop = true;
        wind.playbackRate.value = 1.37;
        const windFilter = context.createBiquadFilter();
        windFilter.type = "bandpass";
        windFilter.frequency.value = 1050;
        windFilter.Q.value = 0.55;
        windGain = context.createGain();
        windGain.gain.value = 0.008;
        wind.connect(windFilter).connect(windGain).connect(master);
        wind.start();
        unlocked = true;
      } catch {
        context = null;
        return false;
      }
    }
    if (context.state === "suspended") context.resume().catch(() => {});
    return true;
  }

  function applyMute() {
    if (!context || !master) return;
    master.gain.setTargetAtTime(muted ? 0 : 0.72, context.currentTime, 0.035);
  }

  function toggle() {
    muted = !muted;
    if (!muted) unlock();
    applyMute();
    return muted;
  }

  function setSpeed(speed) {
    if (!context || !windGain || muted) return;
    const target = 0.004 + Math.min(speed / 16, 1) * 0.024;
    windGain.gain.setTargetAtTime(target, context.currentTime, 0.18);
  }

  function bellStrike(at, volume) {
    if (!context || !master) return;
    const partials = [1567.98, 2093, 2637];
    partials.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(frequency, at);
      const level = volume * (index === 0 ? 1 : 0.34 / (index * 0.7));
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(level, at + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.15 - index * 0.18);
      oscillator.connect(gain).connect(master);
      oscillator.start(at);
      oscillator.stop(at + 1.2);
    });
  }

  function bell() {
    if (muted || !unlock()) return;
    const now = context.currentTime + 0.01;
    bellStrike(now, 0.16);
    bellStrike(now + 0.17, 0.1);
  }

  function collect() {
    if (muted || !unlock() || !context || !master) return;
    const now = context.currentTime;
    [
      { start: 0, from: 660, to: 920, duration: 0.13 },
      { start: 0.1, from: 990, to: 1320, duration: 0.16 },
    ].forEach((note) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "triangle";
      oscillator.frequency.setValueAtTime(note.from, now + note.start);
      oscillator.frequency.exponentialRampToValueAtTime(note.to, now + note.start + note.duration);
      gain.gain.setValueAtTime(0.0001, now + note.start);
      gain.gain.exponentialRampToValueAtTime(0.075, now + note.start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.duration);
      oscillator.connect(gain).connect(master);
      oscillator.start(now + note.start);
      oscillator.stop(now + note.start + note.duration + 0.03);
    });
  }

  return { unlock, toggle, setSpeed, bell, collect };
}
