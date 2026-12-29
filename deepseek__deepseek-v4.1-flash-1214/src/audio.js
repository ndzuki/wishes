let context = null;

/**
 * 用少量正弦分音合成一串清亮的车铃余韵，不加载任何音频文件。
 * 首次调用必须来自用户手势（点击车铃）。
 */
export function playBellChime() {
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  try {
    if (!context) context = new AudioCtor();
    if (context.state === 'suspended') context.resume();

    const now = context.currentTime + 0.02;
    const master = context.createGain();
    master.gain.value = 0.085;
    master.connect(context.destination);

    // 一条很轻的反馈延迟，让余音像在展厅里绕了一圈。
    const delay = context.createDelay(0.6);
    delay.delayTime.value = 0.19;
    const feedback = context.createGain();
    feedback.gain.value = 0.24;
    const wet = context.createGain();
    wet.gain.value = 0.3;
    master.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(wet);
    wet.connect(context.destination);

    const strikes = [
      { offset: 0, base: 1568, gain: 0.85, decay: 1.5 },
      { offset: 0.13, base: 1568, gain: 0.62, decay: 1.35 },
      { offset: 0.29, base: 2093, gain: 0.48, decay: 1.7 },
    ];
    const partialRatios = [1, 1.5, 2.02, 2.68, 3.36];
    const partialGains = [0.5, 0.28, 0.19, 0.1, 0.06];

    for (const strike of strikes) {
      partialRatios.forEach((ratio, index) => {
        const osc = context.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = strike.base * ratio * (1 + (Math.random() - 0.5) * 0.0015);
        const envelope = context.createGain();
        const start = now + strike.offset + index * 0.004;
        const peak = partialGains[index] * strike.gain;
        envelope.gain.setValueAtTime(0.0001, start);
        envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), start + 0.012);
        envelope.gain.exponentialRampToValueAtTime(0.0001, start + strike.decay);
        osc.connect(envelope);
        envelope.connect(master);
        osc.start(start);
        osc.stop(start + strike.decay + 0.08);
      });
    }

    window.setTimeout(() => {
      try {
        master.disconnect();
        delay.disconnect();
        feedback.disconnect();
        wet.disconnect();
      } catch (error) {
        // 音频节点已经断开时忽略。
      }
    }, 4600);
  } catch (error) {
    // 声音是额外的惊喜，不影响展品本身。
  }
}
