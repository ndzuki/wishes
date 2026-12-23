/**
 * 一枚轻巧的自行车铃：不依赖任何音频文件，用 WebAudio 合成清脆的金属泛音。
 * 浏览器要求用户手势后才能播放声音，因此 AudioContext 在第一次按铃时才创建。
 */
export function createBellAudio() {
  let context = null;

  function ensureContext() {
    if (!context) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      context = new AudioContextClass();
    }
    if (context.state === 'suspended') {
      context.resume().catch(() => {});
    }
    return context;
  }

  function ring() {
    const ctx = ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.005;
    const partials = [
      { frequency: 2093, gain: 0.055, decay: 0.95 },
      { frequency: 2637, gain: 0.04, decay: 0.8 },
      { frequency: 3520, gain: 0.028, decay: 0.62 },
      { frequency: 4186, gain: 0.016, decay: 0.48 },
    ];

    for (const partial of partials) {
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(partial.frequency, now);
      oscillator.frequency.exponentialRampToValueAtTime(partial.frequency * 0.997, now + partial.decay);
      gainNode.gain.setValueAtTime(0.0001, now);
      gainNode.gain.exponentialRampToValueAtTime(partial.gain, now + 0.008);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + partial.decay);
      oscillator.connect(gainNode).connect(ctx.destination);
      oscillator.start(now);
      oscillator.stop(now + partial.decay + 0.05);
    }
  }

  return { ring };
}
