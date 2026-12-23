/* 页面状态、导航、自动播放与 Canvas 调度。 */
(function () {
  'use strict';

  var CHAPTERS = window.CHAPTERS || [];
  var SCENES = window.PelicanScenes;
  var TOTAL = CHAPTERS.length;
  var FADE_MS = 700;
  var AUTO_MS = 5400;

  var $ = function (id) {
    return document.getElementById(id);
  };

  var stage = $('stage');
  var canvas = $('sceneCanvas');
  var panelInner = $('panelInner');
  var routeEl = $('route');
  var routeStops = $('routeStops');
  var routeProgress = $('routeProgress');
  var playBtn = $('playBtn');
  var playLabel = $('playLabel');
  var sourceDialog = $('sourceDialog');
  var nextStopBtn = $('nextStopBtn');
  var nextKicker = document.querySelector('.next-kicker');
  var a11yStatus = $('a11yStatus');

  var ctx = canvas.getContext('2d');
  var motionOff = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var index = 0;
  var previousIndex = null;
  var fadeStart = 0;
  var playing = false;
  var playTimer = null;
  var bellAudio = null;

  var view = { w: 0, h: 0, dpr: 1 };
  var t0 = performance.now();
  var rafId = 0;
  var stopButtons = [];
  var wheelAcc = 0;
  var wheelLock = 0;
  var swipeStart = null;

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  function easeInOut(p) {
    return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  }

  /* ---------- 画布尺寸与绘制循环 ---------- */

  function resizeCanvas() {
    var rect = stage.getBoundingClientRect();
    var w = Math.max(1, Math.round(rect.width));
    var h = Math.max(1, Math.round(rect.height));
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.w = w;
    view.h = h;
    view.dpr = dpr;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    if (motionOff) drawFrame(performance.now());
  }

  function drawFrame(now) {
    if (!ctx || !SCENES) return;
    var t = motionOff ? 0 : (now - t0) / 1000;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.w, view.h);

    var scale = Math.max(view.w / SCENES.WIDTH, view.h / SCENES.HEIGHT);
    var tx = (view.w - SCENES.WIDTH * scale) / 2;
    var ty = (view.h - SCENES.HEIGHT * scale) / 2;

    ctx.save();
    ctx.translate(tx, ty);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.rect(0, 0, SCENES.WIDTH, SCENES.HEIGHT);
    ctx.clip();

    if (previousIndex !== null && !motionOff) {
      var p = clamp01((now - fadeStart) / FADE_MS);
      var e = easeInOut(p);
      SCENES.drawScene(ctx, previousIndex, t);
      ctx.globalAlpha = e;
      SCENES.drawScene(ctx, index, t);
      ctx.globalAlpha = 1;
      if (p >= 1) previousIndex = null;
    } else {
      previousIndex = null;
      SCENES.drawScene(ctx, index, t);
    }

    ctx.restore();

    if (!motionOff) rafId = window.requestAnimationFrame(drawFrame);
  }

  function startLoop() {
    if (motionOff) {
      drawFrame(performance.now());
      return;
    }
    if (!rafId) rafId = window.requestAnimationFrame(drawFrame);
  }

  /* ---------- 文案与控件更新 ---------- */

  function buildRoute() {
    CHAPTERS.forEach(function (ch, i) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'stop-btn';
      btn.dataset.index = String(i);
      btn.setAttribute('aria-label', '第 ' + ch.no + ' 站：' + ch.title + '（' + ch.span + '）');
      var dot = document.createElement('span');
      dot.className = 'stop-dot';
      dot.setAttribute('aria-hidden', 'true');
      var label = document.createElement('span');
      label.className = 'stop-label';
      label.textContent = ch.short;
      btn.appendChild(dot);
      btn.appendChild(label);
      btn.addEventListener('click', function () {
        manualGo(i);
      });
      routeStops.appendChild(btn);
      stopButtons.push(btn);
    });
  }

  function renderFacts(facts) {
    var frag = document.createDocumentFragment();
    facts.forEach(function (f) {
      var row = document.createElement('div');
      row.className = 'fact';
      var dt = document.createElement('dt');
      dt.textContent = f.label;
      var dd = document.createElement('dd');
      dd.textContent = f.text;
      row.appendChild(dt);
      row.appendChild(dd);
      frag.appendChild(row);
    });
    var old = $('facts');
    old.textContent = '';
    old.appendChild(frag);
  }

  function updateRoute() {
    stopButtons.forEach(function (btn, i) {
      btn.classList.toggle('is-active', i === index);
      btn.classList.toggle('is-past', i < index);
      if (i === index) btn.setAttribute('aria-current', 'step');
      else btn.removeAttribute('aria-current');
    });
    routeProgress.style.width = TOTAL > 1 ? (index / (TOTAL - 1)) * 100 + '%' : '0%';

    if (routeEl.scrollWidth > routeEl.clientWidth + 2) {
      var btn = stopButtons[index];
      var target = btn.offsetLeft - routeEl.clientWidth / 2 + btn.offsetWidth / 2;
      var max = routeEl.scrollWidth - routeEl.clientWidth;
      routeEl.scrollTo({
        left: Math.max(0, Math.min(max, target)),
        behavior: motionOff ? 'auto' : 'smooth'
      });
    }
  }

  function applyChapter(nextIndex, announce) {
    var ch = CHAPTERS[nextIndex];
    $('stopIndex').textContent = '第 ' + ch.no + ' 站 / ' + TOTAL;
    $('edgeNo').textContent = 'NO. ' + ch.no;
    $('eraLabel').textContent = ch.era;
    $('bigYear').textContent = ch.bigYear;
    $('spanLabel').textContent = ch.span;
    $('chapterTitle').textContent = ch.title;
    $('chapterEn').textContent = ch.en;
    $('lede').textContent = ch.lede;
    renderFacts(ch.facts);
    $('stageChip').textContent = '长卷 · 第 ' + ch.no + ' 幕';
    canvas.setAttribute('aria-label', ch.alt);
    document.documentElement.style.setProperty('--accent', ch.accent);
    document.title = '第 ' + ch.no + ' 站 · ' + ch.title + ' — 鹈鹕千里';

    panelInner.classList.remove('is-entering');
    // 强制重排，让入场动画在每次换站时重新播放
    void panelInner.offsetWidth;
    panelInner.classList.add('is-entering');
    panelInner.scrollTop = 0;

    updateRoute();

    var next = CHAPTERS[(nextIndex + 1) % TOTAL];
    var isLast = nextIndex === TOTAL - 1;
    $('nextTitle').textContent = next.title;
    nextStopBtn.setAttribute('aria-label', (isLast ? '回到卷首：' : '前往下一站：') + next.title);
    if (nextKicker) nextKicker.textContent = isLast ? '回到卷首 · AGAIN' : '下一站 · NEXT';

    if (announce !== false) {
      a11yStatus.textContent = '第 ' + ch.no + ' 站，' + ch.title + '，' + ch.span + '。' + ch.lede;
      if (window.matchMedia('(max-width: 980px)').matches && window.scrollY > 2) {
        window.scrollTo({ top: 0, behavior: motionOff ? 'auto' : 'smooth' });
      }
    }

    try {
      if (window.location.hash !== '#' + ch.id) {
        history.replaceState(null, '', '#' + ch.id);
      }
    } catch (e) {
      // 某些受限环境不允许改写地址，不影响浏览
    }
  }

  function goTo(target, announce) {
    var len = TOTAL;
    if (!len) return;
    var next = ((target % len) + len) % len;
    if (next === index) return;
    previousIndex = motionOff ? null : index;
    fadeStart = performance.now();
    index = next;
    applyChapter(index, announce);
    if (motionOff) drawFrame(performance.now());
  }

  function manualGo(target) {
    stopAuto();
    goTo(target);
  }

  /* ---------- 自动播放 ---------- */

  function setPlayUI() {
    playBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    playBtn.setAttribute('aria-label', playing ? '暂停自动骑行' : '自动骑行');
    playLabel.textContent = playing ? '暂停骑行' : '自动骑行';
  }

  function stopAuto() {
    if (playTimer) {
      window.clearInterval(playTimer);
      playTimer = null;
    }
    if (playing) {
      playing = false;
      setPlayUI();
    }
  }

  function startAuto() {
    if (playing) return;
    playing = true;
    setPlayUI();
    if (index === TOTAL - 1) {
      goTo(0, true);
    }
    playTimer = window.setInterval(function () {
      if (document.hidden) return;
      goTo(index + 1, true);
    }, AUTO_MS);
  }

  function toggleAuto() {
    if (playing) stopAuto();
    else startAuto();
  }

  /* ---------- 交互：滚轮、触摸、键盘 ---------- */

  function onWheel(e) {
    if (window.matchMedia('(max-width: 980px)').matches) return;
    e.preventDefault();
    var now = performance.now();
    if (now < wheelLock) return;
    var delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    wheelAcc += delta;
    if (Math.abs(wheelAcc) > 42) {
      manualGo(index + (wheelAcc > 0 ? 1 : -1));
      wheelAcc = 0;
      wheelLock = now + 820;
    }
  }

  function onPointerDown(e) {
    if (e.pointerType === 'mouse') return;
    if (e.target && e.target.closest && e.target.closest('button')) return;
    swipeStart = { x: e.clientX, y: e.clientY, id: e.pointerId };
  }

  function onPointerUp(e) {
    if (!swipeStart || e.pointerId !== swipeStart.id) return;
    var dx = e.clientX - swipeStart.x;
    var dy = e.clientY - swipeStart.y;
    swipeStart = null;
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      manualGo(index + (dx < 0 ? 1 : -1));
    }
  }

  function onPointerCancel() {
    swipeStart = null;
  }

  function onKeyDown(e) {
    if (sourceDialog && sourceDialog.open) return;
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown') {
      e.preventDefault();
      manualGo(index + 1);
      return;
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
      e.preventDefault();
      manualGo(index - 1);
      return;
    }
    if (e.key === 'Home') {
      e.preventDefault();
      manualGo(0);
      return;
    }
    if (e.key === 'End') {
      e.preventDefault();
      manualGo(TOTAL - 1);
      return;
    }
    if (e.key === ' ' && tag !== 'BUTTON' && tag !== 'A') {
      e.preventDefault();
      toggleAuto();
    }
  }

  /* ---------- 史料注记 ---------- */

  function openSources() {
    stopAuto();
    if (!sourceDialog) return;
    if (typeof sourceDialog.showModal === 'function') {
      if (!sourceDialog.open) sourceDialog.showModal();
    } else {
      sourceDialog.setAttribute('open', '');
    }
  }

  function closeSources() {
    if (!sourceDialog) return;
    if (typeof sourceDialog.close === 'function') {
      if (sourceDialog.open) sourceDialog.close();
    } else {
      sourceDialog.removeAttribute('open');
    }
  }

  /* ---------- 车铃 ---------- */

  function ringBell() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!bellAudio) bellAudio = new AC();
      if (bellAudio.state === 'suspended') bellAudio.resume();
      var now = bellAudio.currentTime;
      [0, 0.16].forEach(function (delay, i) {
        var osc = bellAudio.createOscillator();
        var gain = bellAudio.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(i === 0 ? 2093 : 2637, now + delay);
        gain.gain.setValueAtTime(0.0001, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.11, now + delay + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.46);
        osc.connect(gain);
        gain.connect(bellAudio.destination);
        osc.start(now + delay);
        osc.stop(now + delay + 0.5);
      });
    } catch (e) {
      // 音频不可用时静默降级，不影响叙事
    }
    var btn = $('bellBtn');
    if (btn) {
      btn.classList.remove('is-ringing');
      void btn.offsetWidth;
      btn.classList.add('is-ringing');
      window.setTimeout(function () {
        btn.classList.remove('is-ringing');
      }, 620);
    }
  }

  /* ---------- 初始化 ---------- */

  function readHash() {
    var raw = (window.location.hash || '').replace(/^#/, '');
    if (!raw) return 0;
    for (var i = 0; i < TOTAL; i++) {
      if (CHAPTERS[i].id === raw || raw === 'stop-' + (i + 1)) return i;
    }
    return 0;
  }

  function init() {
    if (!TOTAL || !SCENES) return;

    buildRoute();
    index = readHash();
    applyChapter(index, false);

    resizeCanvas();
    startLoop();

    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () {
        resizeCanvas();
      });
      ro.observe(stage);
    } else {
      window.addEventListener('resize', resizeCanvas);
    }

    $('prevBtn').addEventListener('click', function () {
      manualGo(index - 1);
    });
    $('nextBtn').addEventListener('click', function () {
      manualGo(index + 1);
    });
    nextStopBtn.addEventListener('click', function () {
      manualGo(index + 1);
    });
    playBtn.addEventListener('click', toggleAuto);

    stage.addEventListener('wheel', onWheel, { passive: false });
    stage.addEventListener('pointerdown', onPointerDown);
    stage.addEventListener('pointerup', onPointerUp);
    stage.addEventListener('pointercancel', onPointerCancel);

    window.addEventListener('keydown', onKeyDown);

    $('sourceBtn').addEventListener('click', openSources);
    $('footSource').addEventListener('click', openSources);
    $('dialogClose').addEventListener('click', closeSources);
    sourceDialog.addEventListener('click', function (e) {
      if (e.target === sourceDialog) closeSources();
    });

    $('bellBtn').addEventListener('click', ringBell);

    window.addEventListener('hashchange', function () {
      var h = readHash();
      if (h !== index) manualGo(h);
    });

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && !motionOff) {
        t0 = performance.now();
        previousIndex = null;
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
