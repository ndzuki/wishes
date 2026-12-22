/* 鹈鹕飙车 —— 声音：全部用 WebAudio 现场合成，没有任何音频文件 */
(function () {
  'use strict';
  const PP = window.PP;
  const A = (PP.Audio = { ctx: null, ready: false, on: true, musicOn: true, pending: null });
  let master;
  let sfxBus;
  let musicBus;
  let noiseBuf;
  let windF;
  let windG;
  let gritG;
  let eng;
  let engG;
  let sir;
  let sirG;

  A.init = function () {
    if (A.ctx) {
      if (A.ctx.state === 'suspended') A.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (A.ctx = new AC());
    master = ctx.createGain();
    master.gain.value = A.on ? 0.9 : 0;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp);
    comp.connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.85;
    sfxBus.connect(master);
    musicBus = ctx.createGain();
    musicBus.gain.value = A.musicOn ? 0.3 : 0;
    musicBus.connect(master);
    const len = Math.floor(ctx.sampleRate * 1.5);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    A.ready = true;
    startContinuous();
    if (A.pending) {
      const p = A.pending;
      A.pending = null;
      A.play(p);
    }
  };

  A.setSound = function (on) {
    A.on = on;
    if (master) master.gain.value = on ? 0.9 : 0;
  };
  A.setMusic = function (on) {
    A.musicOn = on;
    if (musicBus) musicBus.gain.value = on ? 0.3 : 0;
  };

  function startContinuous() {
    const ctx = A.ctx;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    windF = ctx.createBiquadFilter();
    windF.type = 'bandpass';
    windF.frequency.value = 500;
    windF.Q.value = 0.6;
    windG = ctx.createGain();
    windG.gain.value = 0;
    src.connect(windF);
    windF.connect(windG);
    windG.connect(sfxBus);
    src.start();

    const src2 = ctx.createBufferSource();
    src2.buffer = noiseBuf;
    src2.loop = true;
    const f2 = ctx.createBiquadFilter();
    f2.type = 'lowpass';
    f2.frequency.value = 340;
    gritG = ctx.createGain();
    gritG.gain.value = 0;
    src2.connect(f2);
    f2.connect(gritG);
    gritG.connect(sfxBus);
    src2.start(0, 0.5);

    eng = ctx.createOscillator();
    eng.type = 'sawtooth';
    eng.frequency.value = 80;
    const ef = ctx.createBiquadFilter();
    ef.type = 'lowpass';
    ef.frequency.value = 520;
    engG = ctx.createGain();
    engG.gain.value = 0;
    eng.connect(ef);
    ef.connect(engG);
    engG.connect(sfxBus);
    eng.start();

    sir = ctx.createOscillator();
    sir.type = 'square';
    sir.frequency.value = 660;
    const sf = ctx.createBiquadFilter();
    sf.type = 'lowpass';
    sf.frequency.value = 1700;
    sirG = ctx.createGain();
    sirG.gain.value = 0;
    sir.connect(sf);
    sf.connect(sirG);
    sirG.connect(sfxBus);
    sir.start();
  }

  // 每帧调用：s = { active, speed, offroad, engine, enginePitch, siren }
  A.frame = function (s) {
    if (!A.ready) return;
    const t = A.ctx.currentTime;
    const sp = s.speed / PP.REF;
    windG.gain.setTargetAtTime(s.active ? Math.min(0.45, sp * sp * 0.5) : 0, t, 0.08);
    windF.frequency.setTargetAtTime(350 + sp * 1500, t, 0.1);
    gritG.gain.setTargetAtTime(s.active && s.offroad ? Math.min(0.5, sp * 1.3) : 0, t, 0.05);
    engG.gain.setTargetAtTime(s.active ? s.engine * 0.15 : 0, t, 0.08);
    eng.frequency.setTargetAtTime(60 + s.enginePitch * 150, t, 0.06);
    if (s.siren > 0) {
      sirG.gain.setTargetAtTime(s.siren * 0.1, t, 0.05);
      sir.frequency.setValueAtTime(Math.floor(t * 2.2) % 2 ? 880 : 660, t);
    } else {
      sirG.gain.setTargetAtTime(0, t, 0.05);
    }
  };

  // ---------------------------------------------------------------- 一次性音效
  function tone(type, f0, f1, dur, vol, opt) {
    if (!A.ready) return;
    opt = opt || {};
    const ctx = A.ctx;
    const t = ctx.currentTime + (opt.delay || 0);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + (opt.att || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(opt.dest || sfxBus);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  function noise(dur, vol, f0, f1, q, opt) {
    if (!A.ready) return;
    opt = opt || {};
    const ctx = A.ctx;
    const t = ctx.currentTime + (opt.delay || 0);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const flt = ctx.createBiquadFilter();
    flt.type = opt.type || 'bandpass';
    flt.frequency.setValueAtTime(f0, t);
    flt.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    flt.Q.value = q || 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(opt.dest || sfxBus);
    src.start(t, Math.random());
    src.stop(t + dur + 0.03);
  }

  A.whoosh = function (type) {
    noise(0.1, 0.2, 700, type === 'kick' ? 1500 : 2600, 1.2);
  };
  A.hit = function (type) {
    if (type === 'kick') {
      tone('sine', 150, 48, 0.2, 0.8);
      noise(0.12, 0.5, 900, 200, 0.8, { type: 'lowpass' });
    } else {
      noise(0.09, 0.55, 2200, 500, 0.9);
      tone('square', 260, 90, 0.1, 0.3);
    }
  };
  A.hitQuiet = function () {
    noise(0.07, 0.14, 1800, 600, 0.9);
  };
  A.hurt = function (type) {
    tone('sawtooth', type === 'kick' ? 240 : 340, 110, 0.22, 0.4);
    noise(0.14, 0.5, 1500, 300, 0.8);
  };
  A.bump = function () {
    tone('sine', 120, 62, 0.12, 0.6);
    noise(0.06, 0.3, 700, 300, 0.8, { type: 'lowpass' });
  };
  A.crash = function () {
    noise(0.75, 0.85, 2600, 160, 0.7, { type: 'lowpass' });
    tone('sine', 130, 40, 0.35, 0.7);
    for (let i = 0; i < 6; i++) {
      tone('square', 300 + Math.random() * 700, 200, 0.05, 0.18, { delay: 0.08 + i * 0.09 + Math.random() * 0.04 });
    }
  };
  A.bell = function () {
    for (const d of [0, 0.17]) {
      tone('sine', 2093, 2093, 0.55, 0.3, { delay: d });
      tone('sine', 3136, 3136, 0.4, 0.14, { delay: d });
      tone('triangle', 4186, 4186, 0.2, 0.08, { delay: d });
    }
  };
  A.pickup = function () {
    tone('square', 880, 880, 0.07, 0.16);
    tone('square', 1108, 1108, 0.07, 0.16, { delay: 0.06 });
    tone('square', 1318, 1318, 0.12, 0.16, { delay: 0.12 });
  };
  A.soda = function () {
    tone('triangle', 400, 1400, 0.3, 0.3);
    noise(0.3, 0.15, 3000, 7000, 0.8, { type: 'highpass' });
  };
  A.near = function () {
    noise(0.22, 0.22, 500, 2400, 1.5);
  };
  A.count = function (go) {
    if (go) {
      tone('square', 880, 880, 0.5, 0.3);
      tone('square', 1320, 1320, 0.5, 0.12);
    } else {
      tone('square', 440, 440, 0.16, 0.26);
    }
  };
  A.honk = function () {
    tone('sawtooth', 370, 370, 0.32, 0.2);
    tone('sawtooth', 466, 466, 0.32, 0.18);
  };
  A.gull = function () {
    tone('sawtooth', 1500, 700, 0.16, 0.2);
    tone('sawtooth', 1400, 600, 0.2, 0.2, { delay: 0.14 });
    noise(0.1, 0.25, 2000, 800, 1);
  };
  A.tick = function (v) {
    tone('square', 1700 + Math.random() * 300, 1500, 0.012, v || 0.035);
  };
  A.siren = function () {};
  A.uiMove = function () {
    tone('square', 660, 660, 0.04, 0.1);
  };
  A.uiOk = function () {
    tone('square', 880, 1320, 0.09, 0.14);
  };
  A.uiNo = function () {
    tone('square', 220, 140, 0.14, 0.16);
  };
  A.cash = function () {
    tone('square', 1318, 1318, 0.06, 0.14);
    tone('square', 1760, 1760, 0.18, 0.14, { delay: 0.07 });
  };
  A.win = function () {
    const seq = ['C5', 'E5', 'G5', 'C6', 'G5', 'C6'];
    const f = [523, 659, 784, 1047, 784, 1047];
    for (let i = 0; i < seq.length; i++) {
      tone('square', f[i], f[i], i === seq.length - 1 ? 0.6 : 0.14, 0.2, { delay: i * 0.14 });
      tone('triangle', f[i] / 2, f[i] / 2, i === seq.length - 1 ? 0.6 : 0.14, 0.2, { delay: i * 0.14 });
    }
  };
  A.lose = function () {
    const f = [392, 349, 311, 262];
    for (let i = 0; i < f.length; i++) tone('triangle', f[i], f[i] * 0.97, 0.3, 0.25, { delay: i * 0.22 });
  };
  A.finish = function () {
    const f = [659, 784, 988, 1319];
    for (let i = 0; i < f.length; i++) tone('square', f[i], f[i], 0.16, 0.18, { delay: i * 0.09 });
  };

  // ---------------------------------------------------------------- 配乐（小型音序器）
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function freq(name) {
    const m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
    if (!m) return 0;
    const n = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (parseInt(m[3], 10) + 1) * 12;
    return 440 * Math.pow(2, (n - 69) / 12);
  }
  function parse(str, drum) {
    const out = [];
    const tok = str.trim().split(/\s+/);
    for (let i = 0; i < tok.length; i++) {
      const t = tok[i];
      if (t === '.') {
        out.push(null);
        continue;
      }
      let len = 1;
      while (i + 1 < tok.length && tok[i + 1] === '-') {
        len++;
        i++;
      }
      out.push(drum ? { d: t, len: len } : { f: freq(t), len: len });
    }
    return out;
  }
  function song(bpm, semi, parts) {
    const mul = Math.pow(2, semi / 12);
    const tracks = [];
    let len = 0;
    for (const p of parts) {
      const tok = parse(p.n, p.i === 'drum');
      len = Math.max(len, tok.length);
      tracks.push({ inst: p.i, vol: p.v || 1, tok: tok, mul: mul });
    }
    return { bpm: bpm, len: len, tracks: tracks };
  }

  const LEAD_A =
    'E5 - - - D5 - C5 - A4 - - - C5 - D5 - ' +
    'E5 - - - F5 - E5 - C5 - - - A4 - - - ' +
    'G5 - - - E5 - D5 - C5 - - - D5 - E5 - ' +
    'D5 - - - B4 - D5 - G5 - - - - - - -';
  const BASS_A =
    'A2 - A2 - A3 - A2 - A2 - A2 - G2 - A2 - ' +
    'F2 - F2 - F3 - F2 - F2 - F2 - E2 - F2 - ' +
    'C3 - C3 - C4 - C3 - C3 - C3 - B2 - C3 - ' +
    'G2 - G2 - G3 - G2 - G2 - G2 - D3 - G2 -';
  const LEAD_B =
    'D5 . . D5 . . F5 . A5 - - - G5 . F5 . ' +
    'G5 . . Bb5 . . A5 . G5 - - - F5 . D5 . ' +
    'E5 . . G5 . . C6 . Bb5 - - - A5 . G5 . ' +
    'F5 . . A5 . . D6 . A5 - - - - - - -';
  const BASS_B =
    'D2 . D2 D2 . D3 . D2 . D2 . D2 F2 . G2 . ' +
    'G2 . G2 G2 . G3 . G2 . G2 . G2 Bb2 . C3 . ' +
    'C2 . C2 C2 . C3 . C2 . C2 . C2 E2 . G2 . ' +
    'D2 . D2 D2 . D3 . D2 . A2 . A2 . C3 . D3 .';
  const LEAD_C =
    'C#5 . E5 . G#5 . E5 . C#5 . E5 . G#5 . B5 . ' +
    'C#5 . E5 . G#5 . E5 . C#6 - - - B5 - G#5 - ' +
    'A5 . C#5 . E5 . C#5 . A5 . C#5 . E5 . G#5 . ' +
    'B5 . D#5 . F#5 . D#5 . B5 . D#6 . F#6 - - -';
  const BASS_C =
    'C#2 - - C#2 - - C#2 - C#3 - - C#2 - - G#2 - ' +
    'C#2 - - C#2 - - C#2 - C#3 - - C#2 - - B2 - ' +
    'A2 - - A2 - - A2 - A3 - - A2 - - E2 - ' +
    'B2 - - B2 - - B2 - B3 - - B2 - - F#2 -';
  const LEAD_D =
    'E5 - - - G5 - E5 - C5 - - - D5 - E5 - ' +
    'A5 - - - G5 - E5 - C5 - - - A4 - - - ' +
    'F5 - - - A5 - F5 - C5 - - - D5 - F5 - ' +
    'G5 - - - B5 - D6 - B5 - - - G5 - - -';
  const BASS_D =
    'C3 - C3 - C4 - C3 - C3 - C3 - B2 - C3 - ' +
    'A2 - A2 - A3 - A2 - A2 - A2 - G2 - A2 - ' +
    'F2 - F2 - F3 - F2 - F2 - F2 - E2 - F2 - ' +
    'G2 - G2 - G3 - G2 - G2 - G2 - D3 - G2 -';
  const DR_ROCK = 'k h h h s h h h k h k h s h h o';
  const DR_FUNK = 'k . h h s . h k . k h s . h o';
  const DR_DRIVE = 'k h h k s h h k k h h k s h o h';
  const DR_SOFT = 'k . h . s . h . k . k h s . h .';

  const SONGS = {
    title: song(104, 0, [
      { i: 'lead', n: LEAD_D, v: 0.55 },
      { i: 'bass', n: BASS_D, v: 0.9 },
      { i: 'drum', n: DR_SOFT, v: 0.8 },
    ]),
    shop: song(92, 5, [
      { i: 'lead', n: LEAD_D, v: 0.5 },
      { i: 'bass', n: BASS_D, v: 0.9 },
      { i: 'drum', n: DR_SOFT, v: 0.7 },
    ]),
    race0: song(146, 0, [
      { i: 'lead', n: LEAD_A, v: 0.6 },
      { i: 'bass', n: BASS_A, v: 0.9 },
      { i: 'drum', n: DR_ROCK, v: 0.9 },
    ]),
    race1: song(150, 0, [
      { i: 'lead', n: LEAD_B, v: 0.6 },
      { i: 'bass', n: BASS_B, v: 0.9 },
      { i: 'drum', n: DR_FUNK, v: 0.9 },
    ]),
    race2: song(156, 7, [
      { i: 'lead', n: LEAD_A, v: 0.6 },
      { i: 'bass', n: BASS_A, v: 0.9 },
      { i: 'drum', n: DR_ROCK, v: 0.9 },
    ]),
    race3: song(162, 6, [
      { i: 'lead', n: LEAD_C, v: 0.6 },
      { i: 'bass', n: BASS_C, v: 0.9 },
      { i: 'drum', n: DR_DRIVE, v: 0.9 },
    ]),
    race4: song(172, 1, [
      { i: 'lead', n: LEAD_C, v: 0.62 },
      { i: 'bass', n: BASS_C, v: 0.95 },
      { i: 'drum', n: DR_DRIVE, v: 1 },
    ]),
  };

  const seq = { name: null, song: null, step: 0, next: 0, timer: null };

  A.play = function (name) {
    if (!A.ready) {
      A.pending = name;
      return;
    }
    if (seq.name === name) return;
    A.stop();
    const s = SONGS[name];
    if (!s) return;
    seq.name = name;
    seq.song = s;
    seq.step = 0;
    seq.next = A.ctx.currentTime + 0.08;
    seq.timer = setInterval(schedule, 30);
  };
  A.stop = function () {
    if (seq.timer) clearInterval(seq.timer);
    seq.timer = null;
    seq.name = null;
  };

  function schedule() {
    if (!seq.song || !A.ctx) return;
    const ctx = A.ctx;
    const sd = 60 / seq.song.bpm / 4;
    if (seq.next < ctx.currentTime - 0.3) seq.next = ctx.currentTime + 0.05;
    while (seq.next < ctx.currentTime + 0.15) {
      for (const tr of seq.song.tracks) playStep(tr, seq.step, seq.next, sd);
      seq.next += sd;
      seq.step = (seq.step + 1) % seq.song.len;
    }
  }

  function playStep(tr, step, time, sd) {
    const t = tr.tok[step % tr.tok.length];
    if (!t) return;
    if (tr.inst === 'drum') {
      const v = tr.vol;
      if (t.d === 'k') {
        tone('sine', 150, 45, 0.13, 0.8 * v, { delay: time - A.ctx.currentTime, dest: musicBus });
      } else if (t.d === 's') {
        noise(0.11, 0.4 * v, 1900, 1500, 0.8, { delay: time - A.ctx.currentTime, type: 'bandpass', dest: musicBus });
        tone('triangle', 190, 120, 0.07, 0.3 * v, { delay: time - A.ctx.currentTime, dest: musicBus });
      } else if (t.d === 'h') {
        noise(0.03, 0.12 * v, 7500, 7500, 0.7, { delay: time - A.ctx.currentTime, type: 'highpass', dest: musicBus });
      } else if (t.d === 'o') {
        noise(0.14, 0.13 * v, 7000, 7000, 0.7, { delay: time - A.ctx.currentTime, type: 'highpass', dest: musicBus });
      }
      return;
    }
    const f = t.f * tr.mul;
    if (!f) return;
    const dur = sd * t.len * 0.92;
    const type = tr.inst === 'lead' ? 'square' : 'triangle';
    const ctx = A.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = f;
    const peak = (tr.inst === 'lead' ? 0.2 : 0.42) * tr.vol;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(peak, time + 0.01);
    g.gain.exponentialRampToValueAtTime(peak * 0.45, time + dur);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.03);
    o.connect(g);
    g.connect(musicBus);
    o.start(time);
    o.stop(time + dur + 0.05);
  }
})();
