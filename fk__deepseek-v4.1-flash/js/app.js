(function () {
  'use strict';

  const data = window.LongScroll;
  const Art = window.LongScrollArt;
  const eras = data.eras;
  const N = eras.length;

  const $ = function (id) {
    return document.getElementById(id);
  };

  const canvas = $('stage');
  const ctx = canvas.getContext('2d');
  const intro = $('intro');
  const aboutModal = $('aboutModal');
  const aboutBtn = $('aboutBtn');
  const aboutClose = $('aboutClose');
  const todayPanel = $('todayPanel');
  const todayClose = $('todayClose');
  const mobileTodayBtn = $('mobileTodayBtn');
  const arrival = $('arrival');
  const playBtn = $('playBtn');
  const playLabel = $('playLabel');
  const prevBtn = $('prevBtn');
  const nextBtn = $('nextBtn');
  const speedBtn = $('speedBtn');
  const soundBtn = $('soundBtn');
  const timelineTrack = $('timelineTrack');
  const timelineFill = $('timelineFill');
  const timelineKnob = $('timelineKnob');
  const timelineStops = $('timelineStops');
  const liveRegion = $('liveRegion');
  const chapterCard = $('chapterCard');

  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const state = {
    started: false,
    playing: false,
    progress: 0,
    speed: 1,
    time: 0,
    lastTs: 0,
    w: 1,
    h: 1,
    dpr: 1,
    index: 0,
    local: 0,
    prevIndex: 0,
    tween: null,
    drag: null,
    canvasDrag: null,
    skipWipeForIndex: null,
    riderMix: 0,
    targetRiderX: 0.37,
    introTimer: null,
    arrived: false,
    aboutOpen: false,
    soundOn: false,
    todayOpen: false
  };

  const SPEEDS = [1, 1.5, 2];
  const ERA_MS = 5600;

  /* ------------------------------------------------------------------ */
  /* helpers                                                            */
  /* ------------------------------------------------------------------ */

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function makeEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text != null) el.textContent = text;
    return el;
  }

  function isMobile() {
    return state.w <= 760;
  }

  function riderRatio(w) {
    if (w <= 760) return 0.5;
    if (w < 1420) return 0.5;
    return 0.382;
  }

  function sceneAt(progress) {
    if (progress >= 1) {
      return { index: N - 1, local: 1, prevIndex: N - 1 };
    }
    const p = clamp(progress, 0, 1) * N;
    let idx = Math.floor(p);
    if (idx >= N) idx = N - 1;
    const local = p - idx;
    return { index: idx, local: local, prevIndex: idx > 0 ? idx - 1 : 0 };
  }

  function announce(text) {
    liveRegion.textContent = '';
    window.setTimeout(function () {
      liveRegion.textContent = text;
    }, 30);
  }

  /* ------------------------------------------------------------------ */
  /* audio                                                              */
  /* ------------------------------------------------------------------ */

  const Sound = {
    ctx: null,
    master: null,
    windGain: null,
    stopped: false,

    init: function () {
      if (this.ctx) return;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ac = new Ctx();
      this.ctx = ac;
      const master = ac.createGain();
      master.gain.value = 0;
      master.connect(ac.destination);
      this.master = master;

      // soft wind: filtered noise
      const seconds = 2;
      const buffer = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
      const channel = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < channel.length; i++) {
        const white = Math.random() * 2 - 1;
        last = last * 0.965 + white * 0.035;
        channel[i] = last * 2.6;
      }
      const src = ac.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      filter.Q.setValueAtTime(0.4, ac.currentTime);
      const windGain = ac.createGain();
      windGain.gain.value = 0.06;
      src.connect(filter);
      filter.connect(windGain);
      windGain.connect(master);
      src.start();
      this.windGain = windGain;

      // slow breathing of the wind
      const lfo = ac.createOscillator();
      lfo.frequency.value = 0.08;
      const lfoGain = ac.createGain();
      lfoGain.gain.value = 0.025;
      lfo.connect(lfoGain);
      lfoGain.connect(windGain.gain);
      lfo.start();

      // quiet pentatonic pad
      [130.81, 196.0, 261.63].forEach(function (freq, i) {
        const osc = ac.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const g = ac.createGain();
        g.gain.value = i === 2 ? 0.008 : 0.016;
        osc.connect(g);
        g.connect(master);
        osc.start();
      });
    },

    setOn: function (on) {
      state.soundOn = on;
      soundBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      soundBtn.setAttribute('aria-label', on ? '关闭环境音' : '开启环境音');
      if (on) {
        this.init();
        if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume();
        const t = this.ctx.currentTime;
        this.master.gain.setTargetAtTime(0.72, t, 0.25);
        this.chime(state.index, 0.55);
        this.bell();
      } else if (this.ctx) {
        const t = this.ctx.currentTime;
        this.master.gain.setTargetAtTime(0, t, 0.14);
      }
    },

    chime: function (index, volume) {
      if (!this.ctx || !state.soundOn) return;
      const ac = this.ctx;
      const master = this.master;
      const notes = [196, 220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99];
      const freq = notes[index % notes.length];
      const t = ac.currentTime + 0.02;
      [1, 1.5].forEach(function (ratio, i) {
        const osc = ac.createOscillator();
        osc.type = i ? 'sine' : 'triangle';
        osc.frequency.value = freq * ratio;
        const g = ac.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime((i ? 0.016 : 0.04) * (volume == null ? 1 : volume), t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 2.1);
        osc.connect(g);
        g.connect(master);
        osc.start(t);
        osc.stop(t + 2.2);
      });
    },

    bell: function () {
      if (!this.ctx || !state.soundOn) return;
      const ac = this.ctx;
      const master = this.master;
      const t = ac.currentTime + 0.02;
      [1320, 1980].forEach(function (freq, i) {
        const osc = ac.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const g = ac.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(i ? 0.018 : 0.032, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
        osc.connect(g);
        g.connect(master);
        osc.start(t);
        osc.stop(t + 0.9);
      });
    }
  };

  /* ------------------------------------------------------------------ */
  /* canvas sizing                                                      */
  /* ------------------------------------------------------------------ */

  function resize() {
    state.w = window.innerWidth;
    state.h = window.innerHeight;
    state.dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 760 ? 2 : 1.5);
    canvas.width = Math.round(state.w * state.dpr);
    canvas.height = Math.round(state.h * state.dpr);
    state.targetRiderX = riderRatio(state.w);
  }

  /* ------------------------------------------------------------------ */
  /* era UI                                                             */
  /* ------------------------------------------------------------------ */

  function buildAnnotations(era) {
    const host = $('annotations');
    host.textContent = '';
    era.annotations.forEach(function (item, i) {
      const node = makeEl('div', 'annotation');
      node.style.setProperty('--x', item.x + '%');
      node.style.setProperty('--y', item.y + '%');
      node.style.setProperty('--i', String(i));
      node.dataset.side = item.side;
      const dot = makeEl('span', 'ann-dot');
      const line = makeEl('span', 'ann-line');
      const card = makeEl('span', 'ann-card');
      card.appendChild(makeEl('span', 'ann-title', item.title));
      card.appendChild(makeEl('span', 'ann-note', item.note));
      node.appendChild(dot);
      node.appendChild(line);
      node.appendChild(card);
      host.appendChild(node);
    });
  }

  function updateCard(era) {
    $('cardEyebrow').textContent = era.chapter + ' · ' + era.name;
    $('cardNo').textContent = era.no;
    $('cardTitle').textContent = era.name;
    $('cardSub').textContent = era.subtitle;
    $('cardPeriod').textContent = era.period;
    $('cardDesc').textContent = era.desc;
    $('cardChange').textContent = era.change;
    const tags = $('cardTags');
    tags.textContent = '';
    era.tags.forEach(function (tag) {
      tags.appendChild(makeEl('span', 'card-tag', tag));
    });
    chapterCard.classList.remove('is-flashing');
    void chapterCard.offsetWidth;
    chapterCard.classList.add('is-flashing');
  }

  function updateTimelineActive(index) {
    const stops = timelineStops.children;
    for (let i = 0; i < stops.length; i++) {
      stops[i].classList.toggle('is-active', i === index);
      stops[i].classList.toggle('is-past', i < index);
      stops[i].setAttribute('aria-current', i === index ? 'true' : 'false');
    }
    timelineTrack.setAttribute('aria-valuenow', String(index));
    timelineTrack.setAttribute('aria-valuetext', eras[index].chapter + ' ' + eras[index].name);
  }

  function applyEra(index, opts) {
    const era = eras[index];
    const options = opts || {};
    state.index = index;
    document.title = state.started ? era.name + ' · 骑行五千年' : '骑行五千年 · 鹈鹕与中华文明';
    document.body.dataset.eraId = era.id;
    document.body.style.setProperty('--era-accent', era.palette.accent);
    updateCard(era);
    buildAnnotations(era);
    updateTimelineActive(index);
    const final = index === N - 1;
    mobileTodayBtn.hidden = !final;
    if (!final) {
      closeToday();
    } else if (!isMobile()) {
      openToday();
    }
    if (final && isMobile() && state.todayAutoOpened !== true) {
      // Keep the panel available from the card; don't cover the scene immediately.
      state.todayAutoOpened = true;
    }
    if (options.announce) {
      announce(era.chapter + '，' + era.name + '，' + era.period);
    }
    if (Sound.ctx && state.soundOn) {
      Sound.chime(index, 0.72);
    }
  }

  function updateProgressUI() {
    const p = clamp(state.progress, 0, 1);
    timelineFill.style.width = (p * 100).toFixed(3) + '%';
    timelineKnob.style.left = (p * 100).toFixed(3) + '%';
    playBtn.classList.toggle('is-playing', state.playing);
    if (state.progress >= 1) {
      playLabel.textContent = '再骑一程';
      playBtn.setAttribute('aria-label', '重新骑行');
    } else if (state.playing) {
      playLabel.textContent = '暂停';
      playBtn.setAttribute('aria-label', '暂停自动骑行');
    } else if (state.progress > 0) {
      playLabel.textContent = '继续前行';
      playBtn.setAttribute('aria-label', '继续自动骑行');
    } else {
      playLabel.textContent = '自动骑行';
      playBtn.setAttribute('aria-label', '开始自动骑行');
    }
    prevBtn.disabled = state.progress <= 0.0005;
    nextBtn.disabled = state.progress >= 0.9995;
    if (state.progress >= 1) {
      if (!state.arrived) {
        state.arrived = true;
        arrival.classList.add('is-visible');
      }
    } else if (state.arrived) {
      state.arrived = false;
      arrival.classList.remove('is-visible');
    }
  }

  function openToday() {
    state.todayOpen = true;
    todayPanel.classList.add('is-visible');
    todayPanel.setAttribute('aria-hidden', 'false');
  }

  function closeToday() {
    state.todayOpen = false;
    todayPanel.classList.remove('is-visible');
    todayPanel.setAttribute('aria-hidden', 'true');
  }

  function buildToday() {
    const final = eras[N - 1];
    const stats = $('todayStats');
    stats.textContent = '';
    final.stats.forEach(function (s) {
      const card = makeEl('div', 'stat');
      const value = makeEl('div', 'stat-value');
      value.appendChild(makeEl('span', '', s.value));
      value.appendChild(makeEl('span', 'unit', s.unit));
      card.appendChild(value);
      card.appendChild(makeEl('div', 'stat-label', s.label));
      card.appendChild(makeEl('div', 'stat-note', s.note));
      stats.appendChild(card);
    });
    const shifts = $('todayShifts');
    shifts.textContent = '';
    final.shifts.forEach(function (s) {
      const row = makeEl('div', 'shift-row');
      row.appendChild(makeEl('span', 'shift-from', s.from));
      row.appendChild(makeEl('span', 'shift-arrow', '→'));
      row.appendChild(makeEl('span', 'shift-to', s.to));
      row.appendChild(makeEl('span', 'shift-detail', s.detail));
      shifts.appendChild(row);
    });
  }

  function buildTimeline() {
    timelineStops.textContent = '';
    eras.forEach(function (era, i) {
      const stop = makeEl('button', 'tl-stop');
      stop.type = 'button';
      stop.style.left = (((i + 0.5) / N) * 100).toFixed(4) + '%';
      stop.setAttribute('aria-label', '第 ' + (i + 1) + ' 章 ' + era.name + '，' + era.period);
      stop.dataset.index = String(i);
      const dot = makeEl('span', 'tl-dot');
      const label = makeEl('span', 'tl-label', era.short);
      stop.appendChild(dot);
      stop.appendChild(label);
      stop.addEventListener('pointerdown', function (event) {
        event.stopPropagation();
      });
      stop.addEventListener('click', function (event) {
        event.stopPropagation();
        jumpToChapter(i, true);
      });
      timelineStops.appendChild(stop);
    });
  }

  /* ------------------------------------------------------------------ */
  /* playback                                                           */
  /* ------------------------------------------------------------------ */

  function startJourney() {
    if (state.started) return;
    state.started = true;
    state.riderMix = 0;
    state.targetRiderX = riderRatio(state.w);
    state.playing = !reduceMotion;
    state.lastTs = 0;
    state.progress = 0;
    state.skipWipeForIndex = null;
    state.todayAutoOpened = false;
    document.body.classList.remove('intro-active');
    intro.classList.add('is-leaving');
    window.clearTimeout(state.introTimer);
    state.introTimer = window.setTimeout(function () {
      intro.hidden = true;
    }, 900);
    applyEra(0, { announce: false });
    updateProgressUI();
    updateControls();
    if (state.soundOn) Sound.chime(0, 0.8);
    announce('开始骑行，第一章，文明初曙');
  }

  function enterFinal() {
    if (!state.started) {
      state.started = true;
      state.targetRiderX = riderRatio(state.w);
      state.riderMix = 1;
      document.body.classList.remove('intro-active');
      intro.classList.add('is-leaving');
      window.clearTimeout(state.introTimer);
      state.introTimer = window.setTimeout(function () {
        intro.hidden = true;
      }, 900);
    }
    state.playing = false;
    state.tween = null;
    state.progress = 1;
    state.skipWipeForIndex = null;
    const sc = sceneAt(1);
    applyEra(sc.index, { announce: false });
    updateProgressUI();
    updateControls();
    updateProgressUI();
    if (isMobile()) openToday();
    announce('已抵达今天，今日中国');
  }

  function updateControls() {
    updateProgressUI();
    prevBtn.disabled = state.progress <= 0.0005;
    nextBtn.disabled = state.progress >= 0.9995;
    playBtn.classList.toggle('is-playing', state.playing);
  }

  function togglePlay() {
    if (!state.started) return;
    if (state.tween) {
      state.tween = null;
    }
    if (state.progress >= 1) {
      replay();
      return;
    }
    state.playing = !state.playing;
    state.lastTs = 0;
    updateControls();
    if (state.playing && state.soundOn) Sound.chime(state.index, 0.5);
  }

  function replay() {
    state.playing = true;
    state.progress = 0;
    state.tween = null;
    state.skipWipeForIndex = 0;
    state.arrived = false;
    arrival.classList.remove('is-visible');
    closeToday();
    applyEra(0, { announce: true });
    updateProgressUI();
    updateControls();
    state.lastTs = 0;
  }

  function jumpToChapter(index, announceIt) {
    if (!state.started) return;
    const target = index >= N - 1 ? 1 : index / N;
    tweenTo(target, { announce: announceIt !== false, skip: true });
  }

  function tweenTo(target, options) {
    const opts = options || {};
    const clamped = clamp(target, 0, 1);
    if (Math.abs(clamped - state.progress) < 0.0005) {
      state.playing = false;
      if (clamped >= 1) updateProgressUI();
      return;
    }
    const wasPlaying = state.playing;
    const sc = sceneAt(clamped);
    state.tween = {
      from: state.progress,
      to: clamped,
      start: performance.now(),
      dur: opts.duration || 780,
      resume: opts.resume == null ? wasPlaying : opts.resume,
      announce: opts.announce !== false
    };
    state.playing = false;
    if (opts.skip !== false) state.skipWipeForIndex = sc.index;
    updateControls();
  }

  /* ------------------------------------------------------------------ */
  /* intro and modal                                                    */
  /* ------------------------------------------------------------------ */

  function fillIntro() {
    $('introKicker').textContent = data.intro.kicker;
    $('introSub').textContent = data.intro.subtitle;
    $('introCopy').textContent = data.intro.copy;
    $('introNote').textContent = data.intro.note;
    $('aboutTitle').textContent = data.about.title;
    const body = $('aboutBody');
    body.textContent = '';
    data.about.paragraphs.forEach(function (p) {
      body.appendChild(makeEl('p', '', p));
    });
    $('aboutFooter').textContent = data.about.footer;
  }

  function returnToIntro() {
    state.started = false;
    state.playing = false;
    state.tween = null;
    state.progress = 0;
    state.riderMix = 0;
    state.arrived = false;
    state.aboutOpen = false;
    aboutModal.hidden = true;
    closeToday();
    arrival.classList.remove('is-visible');
    window.clearTimeout(state.introTimer);
    intro.hidden = false;
    intro.classList.remove('is-leaving');
    document.body.classList.add('intro-active');
    applyEra(0, { announce: false });
    updateProgressUI();
    updateControls();
    state.lastTs = 0;
  }

  function openAbout() {
    state.aboutOpen = true;
    aboutModal.hidden = false;
    aboutClose.focus();
  }

  function closeAbout() {
    state.aboutOpen = false;
    aboutModal.hidden = true;
    aboutBtn.focus();
  }

  /* ------------------------------------------------------------------ */
  /* frame loop                                                         */
  /* ------------------------------------------------------------------ */

  function frame(ts) {
    if (!state.lastTs) state.lastTs = ts;
    let dt = ts - state.lastTs;
    state.lastTs = ts;
    if (dt > 80) dt = 80;
    state.time += dt / 1000;

    // animate rider into position after intro
    if (state.started) {
      state.riderMix = Math.min(1, state.riderMix + dt / 900);
    }

    if (state.tween) {
      const tw = state.tween;
      const k = clamp((ts - tw.start) / tw.dur, 0, 1);
      const e = easeInOutCubic(k);
      state.progress = lerp(tw.from, tw.to, e);
      if (k >= 1) {
        state.progress = tw.to;
        state.tween = null;
        if (tw.resume && state.progress < 1) state.playing = true;
        state.lastTs = ts;
        if (state.progress >= 1) {
          state.playing = false;
          if (isMobile()) openToday();
          updateProgressUI();
        }
        updateControls();
      }
    } else if (state.playing && state.started && !state.drag && !state.canvasDrag) {
      state.progress += (dt / (ERA_MS * N)) * state.speed;
      if (state.progress >= 1) {
        state.progress = 1;
        state.playing = false;
        if (isMobile()) openToday();
        updateControls();
      }
    }

    const sc = sceneAt(state.progress);
    if (sc.index !== state.index) {
      applyEra(sc.index, { announce: false });
    }
    if (state.skipWipeForIndex === sc.index && sc.local > 0.24) {
      state.skipWipeForIndex = null;
    }

    updateProgressUI();

    const targetX = state.started ? state.targetRiderX : 0.66;
    const riderX = state.started ? lerp(0.66, targetX, state.riderMix) : 0.66;

    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    Art.render(ctx, state.w, state.h, {
      eras: eras,
      index: sc.index,
      local: sc.local,
      prevIndex: state.skipWipeForIndex === sc.index ? -1 : sc.prevIndex,
      time: state.time,
      riderX: riderX,
      rideSpeed: 8 + state.speed * 2,
      showRider: true
    });

    window.requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------------ */
  /* events                                                             */
  /* ------------------------------------------------------------------ */

  function onTrackPointerDown(event) {
    if (!state.started) return;
    if (event.target.closest && event.target.closest('.tl-stop')) return;
    event.preventDefault();
    state.tween = null;
    state.drag = {
      id: event.pointerId,
      wasPlaying: state.playing,
      rect: timelineTrack.getBoundingClientRect()
    };
    state.playing = false;
    state.skipWipeForIndex = null;
    timelineTrack.setPointerCapture(event.pointerId);
    setProgressFromClientX(event.clientX);
    updateControls();
  }

  function setProgressFromClientX(clientX) {
    const rect = state.drag ? state.drag.rect : timelineTrack.getBoundingClientRect();
    const p = clamp((clientX - rect.left) / rect.width, 0, 1);
    state.progress = p;
    updateProgressUI();
  }

  function onTrackPointerMove(event) {
    if (!state.drag || event.pointerId !== state.drag.id) return;
    setProgressFromClientX(event.clientX);
  }

  function endTrackDrag(event) {
    if (!state.drag || (event && event.pointerId !== state.drag.id)) return;
    const wasPlaying = state.drag.wasPlaying;
    state.drag = null;
    if (state.progress >= 1) {
      state.playing = false;
      if (isMobile()) openToday();
    } else if (wasPlaying) {
      state.playing = true;
    }
    state.lastTs = 0;
    updateControls();
  }

  function onCanvasPointerDown(event) {
    if (!state.started || state.aboutOpen) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    state.tween = null;
    state.canvasDrag = {
      id: event.pointerId,
      startX: event.clientX,
      startProgress: state.progress,
      wasPlaying: state.playing,
      moved: false
    };
    state.playing = false;
    state.skipWipeForIndex = null;
    canvas.setPointerCapture(event.pointerId);
  }

  function onCanvasPointerMove(event) {
    if (!state.canvasDrag || event.pointerId !== state.canvasDrag.id) return;
    const dx = event.clientX - state.canvasDrag.startX;
    if (Math.abs(dx) > 3) state.canvasDrag.moved = true;
    if (!state.canvasDrag.moved) return;
    state.progress = clamp(state.canvasDrag.startProgress + (dx / state.w) * 0.55, 0, 1);
    updateProgressUI();
  }

  function onCanvasPointerUp(event) {
    if (!state.canvasDrag || event.pointerId !== state.canvasDrag.id) return;
    const wasPlaying = state.canvasDrag.wasPlaying;
    state.canvasDrag = null;
    if (state.progress >= 1) {
      state.playing = false;
      if (isMobile()) openToday();
    } else if (wasPlaying) {
      state.playing = true;
    }
    state.lastTs = 0;
    updateControls();
  }

  function onWheel(event) {
    if (!state.started || state.aboutOpen) return;
    if (!event.ctrlKey) {
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      if (delta !== 0) {
        event.preventDefault();
        state.tween = null;
        state.progress = clamp(state.progress + delta * 0.00022, 0, 1);
        state.skipWipeForIndex = null;
        if (state.progress >= 1) state.playing = false;
        updateProgressUI();
        updateControls();
      }
    }
  }

  function onKeyDown(event) {
    if (state.aboutOpen) {
      if (event.key === 'Escape') closeAbout();
      if (event.key === 'Tab') {
        event.preventDefault();
        aboutClose.focus();
      }
      return;
    }
    const target = event.target;
    const onButton = !!(target && target.closest && target.closest('button'));
    if (!state.started) {
      if (event.key === 'Enter' || event.key === ' ') {
        // let focused controls handle themselves, otherwise start
        if (!onButton) {
          event.preventDefault();
          startJourney();
        }
      }
      return;
    }
    if (target && target.closest && target.closest('input, textarea')) return;
    if (event.key === ' ' || event.code === 'Space') {
      if (onButton) return;
      event.preventDefault();
      togglePlay();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const local = sceneAt(state.progress);
      if (local.index > 0) jumpToChapter(local.index - 1, true);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      const local = sceneAt(state.progress);
      if (local.index < N - 1) jumpToChapter(local.index + 1, true);
      else tweenTo(1, { announce: true, skip: true });
    } else if (event.key === 'Home') {
      event.preventDefault();
      tweenTo(0, { announce: true, skip: true });
    } else if (event.key === 'End') {
      event.preventDefault();
      tweenTo(1, { announce: true, skip: true });
    } else if (event.key === 'm' || event.key === 'M') {
      event.preventDefault();
      Sound.setOn(!state.soundOn);
    } else if (event.key === 'Escape') {
      if (state.todayOpen && isMobile()) closeToday();
    }
  }

  function bind() {
    $('startBtn').addEventListener('click', startJourney);
    $('jumpTodayBtn').addEventListener('click', function () {
      enterFinal();
    });
    $('todayBtn').addEventListener('click', function () {
      if (!state.started) return;
      tweenTo(1, { announce: true, skip: true, resume: false });
      if (isMobile()) openToday();
    });
    $('brandBtn').addEventListener('click', function () {
      returnToIntro();
    });
    $('aboutBtn').addEventListener('click', openAbout);
    aboutClose.addEventListener('click', closeAbout);
    aboutModal.addEventListener('click', function (event) {
      if (event.target && event.target.dataset && event.target.dataset.close) closeAbout();
    });
    $('replayBtn').addEventListener('click', replay);
    mobileTodayBtn.addEventListener('click', openToday);
    todayClose.addEventListener('click', closeToday);

    playBtn.addEventListener('click', togglePlay);
    prevBtn.addEventListener('click', function () {
      if (!state.started) return;
      const local = sceneAt(state.progress);
      tweenTo(Math.max(0, local.index - 1) / N, { announce: true, skip: true });
    });
    nextBtn.addEventListener('click', function () {
      if (!state.started) return;
      const local = sceneAt(state.progress);
      if (local.index >= N - 1) {
        tweenTo(1, { announce: true, skip: true, resume: false });
      } else {
        tweenTo((local.index + 1) / N, { announce: true, skip: true });
      }
    });
    speedBtn.addEventListener('click', function () {
      const idx = SPEEDS.indexOf(state.speed);
      state.speed = SPEEDS[(idx + 1) % SPEEDS.length];
      speedBtn.textContent = state.speed + '×';
      speedBtn.setAttribute('aria-label', '切换骑行速度，当前 ' + state.speed + ' 倍');
    });
    soundBtn.addEventListener('click', function () {
      Sound.setOn(!state.soundOn);
    });

    timelineTrack.addEventListener('pointerdown', onTrackPointerDown);
    timelineTrack.addEventListener('pointermove', onTrackPointerMove);
    timelineTrack.addEventListener('pointerup', endTrackDrag);
    timelineTrack.addEventListener('pointercancel', endTrackDrag);
    timelineTrack.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        const local = sceneAt(state.progress);
        const target = event.key === 'ArrowLeft' ? Math.max(0, local.index - 1) : Math.min(N - 1, local.index + 1);
        jumpToChapter(target, true);
      } else if (event.key === 'Home') {
        event.preventDefault();
        tweenTo(0, { announce: true, skip: true });
      } else if (event.key === 'End') {
        event.preventDefault();
        tweenTo(1, { announce: true, skip: true, resume: false });
      }
    });

    canvas.addEventListener('pointerdown', onCanvasPointerDown);
    canvas.addEventListener('pointermove', onCanvasPointerMove);
    canvas.addEventListener('pointerup', onCanvasPointerUp);
    canvas.addEventListener('pointercancel', onCanvasPointerUp);

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) state.lastTs = 0;
    });
  }

  function init() {
    fillIntro();
    resize();
    buildTimeline();
    buildToday();
    bind();
    applyEra(0, { announce: false });
    updateProgressUI();
    updateControls();
    window.requestAnimationFrame(frame);
  }

  init();
})();
