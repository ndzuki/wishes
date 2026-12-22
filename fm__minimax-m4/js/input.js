/* 鹈鹕飙车 —— 输入：键盘 + 触屏虚拟按键 */
(function () {
  'use strict';
  const PP = window.PP;
  const I = (PP.Input = { virt: {}, events: [] });

  const MAP = {
    left: ['ArrowLeft', 'KeyA'],
    right: ['ArrowRight', 'KeyD'],
    gas: ['ArrowUp', 'KeyW'],
    brake: ['ArrowDown', 'KeyS'],
    peck: ['KeyJ', 'KeyZ', 'Space'],
    kick: ['KeyK', 'KeyX'],
    bell: ['KeyL', 'KeyC'],
    sprint: ['ShiftLeft', 'ShiftRight'],
  };
  const down = {};
  const pressed = {};
  const codeAction = {};
  for (const a in MAP) for (const c of MAP[a]) codeAction[c] = a;
  const SWALLOW = { ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1, Space: 1 };

  I.any = false; // 是否有任何输入（用来解锁音频）

  window.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (SWALLOW[e.code]) e.preventDefault();
    I.any = true;
    if (e.repeat) return;
    down[e.code] = true;
    const a = codeAction[e.code];
    if (a) pressed[a] = true;
    I.events.push({ code: e.code, action: a || null });
  });
  window.addEventListener('keyup', function (e) {
    down[e.code] = false;
  });
  window.addEventListener('blur', function () {
    for (const k in down) down[k] = false;
    for (const k in I.virt) I.virt[k] = false;
  });

  // 按住
  I.held = function (a) {
    if (I.virt[a]) return true;
    const codes = MAP[a];
    for (let i = 0; i < codes.length; i++) if (down[codes[i]]) return true;
    return false;
  };
  // 本帧刚按下
  I.hit = function (a) {
    return !!pressed[a] || !!I.virtHit[a];
  };
  I.virtHit = {};

  I.endFrame = function () {
    for (const k in pressed) pressed[k] = false;
    for (const k in I.virtHit) I.virtHit[k] = false;
    I.events.length = 0;
  };

  // 触屏虚拟按键：页面里带 data-act 的元素
  I.bindTouch = function () {
    const els = document.querySelectorAll('[data-act]');
    for (let i = 0; i < els.length; i++) {
      const el = els[i];
      const act = el.getAttribute('data-act');
      const on = function (e) {
        e.preventDefault();
        I.any = true;
        if (!I.virt[act]) I.virtHit[act] = true;
        I.virt[act] = true;
        el.classList.add('on');
      };
      const off = function (e) {
        e.preventDefault();
        I.virt[act] = false;
        el.classList.remove('on');
      };
      el.addEventListener('pointerdown', on);
      el.addEventListener('pointerup', off);
      el.addEventListener('pointercancel', off);
      el.addEventListener('pointerleave', off);
      el.addEventListener('contextmenu', function (e) {
        e.preventDefault();
      });
    }
  };
})();
