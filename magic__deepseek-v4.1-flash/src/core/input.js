// 输入：键盘 + 鼠标（指针锁定/拖拽环视）+ 手柄 + 移动端触控。输出统一控制快照。
import { clamp } from './utils.js';

export class Input {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();   // 本帧新按下
    this.released = new Set();
    this.mouse = { dx: 0, dy: 0, down: false, locked: false, wheel: 0, x: 0, y: 0 };
    this.lookX = 0;             // -1..1 环视（键盘/触控）
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.touch = { active: false, steer: 0, throttle: 0, brake: 0, nitro: false, jump: false, look: 0 };
    this.pad = null;
    this.onKeyDown = null;
    this.enabled = true;
    this.mobile = this._isMobile();
    this._bind();
  }

  _isMobile() {
    return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
      (navigator.maxTouchPoints > 1 && window.innerWidth < 1024);
  }

  _bind() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) { return; }
      // 避免空格滚动页面
      if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.key)) e.preventDefault();
      this.keys.add(e.code);
      this.pressed.add(e.code);
      if (this.onKeyDown) this.onKeyDown(e.code, e);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      this.released.add(e.code);
    });
    window.addEventListener('blur', () => { this.keys.clear(); this.mouse.down = false; });

    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) { this.mouse.down = true; }
    });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
    window.addEventListener('mousemove', (e) => {
      if (this.mouse.locked || this.mouse.down) {
        this.mouse.dx += e.movementX || 0;
        this.mouse.dy += e.movementY || 0;
      }
      this.mouse.x = e.clientX; this.mouse.y = e.clientY;
    });
    this.canvas.addEventListener('wheel', (e) => {
      this.mouse.wheel += Math.sign(e.deltaY);
      e.preventDefault();
    }, { passive: false });

    // 指针锁定（点击画面进入，Esc 退出）
    this.canvas.addEventListener('click', () => {
      if (!this.mobile && this.wantLock) this.requestLock();
    });
    document.addEventListener('pointerlockchange', () => {
      this.mouse.locked = document.pointerLockElement === this.canvas;
    });

    // 触控：左右半屏虚拟按键在 UI 层处理，此处仅记录环视拖动
    this._touchState = { steering: null, lastX: 0 };
    window.addEventListener('gamepadconnected', (e) => { this.pad = e.gamepad; });
    window.addEventListener('gamepaddisconnected', () => { this.pad = null; });
  }

  requestLock() {
    if (document.pointerLockElement !== this.canvas) {
      const p = this.canvas.requestPointerLock?.();
      if (p && p.catch) p.catch(() => {});
    }
  }
  exitLock() {
    if (document.pointerLockElement) document.exitPointerLock?.();
  }

  isDown(...codes) {
    for (const c of codes) if (this.keys.has(c)) return true;
    return false;
  }
  justPressed(...codes) {
    for (const c of codes) if (this.pressed.has(c)) return true;
    return false;
  }

  // 生成当前控制快照
  read() {
    const k = this.keys;
    let steer = 0;
    let throttle = 0;
    let brake = 0;
    let handbrake = false;
    let nitro = false;
    let jump = false;
    let sprint = false;
    let horn = false;

    const a = this.isDown('KeyA', 'ArrowLeft');
    const d = this.isDown('KeyD', 'ArrowRight');
    const w = this.isDown('KeyW', 'ArrowUp');
    const s = this.isDown('KeyS', 'ArrowDown');
    if (a) steer -= 1;
    if (d) steer += 1;
    if (w) throttle += 1;
    if (s) brake += 1;
    handbrake = this.isDown('Space');
    nitro = this.isDown('ShiftLeft', 'ShiftRight');
    jump = this.isDown('Space');
    sprint = this.isDown('ShiftLeft', 'ShiftRight');
    horn = this.isDown('KeyH');

    // 触控叠加
    if (this.touch.active) {
      steer += this.touch.steer;
      throttle = Math.max(throttle, this.touch.throttle);
      brake = Math.max(brake, this.touch.brake);
      nitro = nitro || this.touch.nitro;
      jump = jump || this.touch.jump;
    }

    // 手柄
    if (this.pad) {
      const gp = this.pad;
      const ax = gp.axes[0] || 0;
      const rt = gp.buttons[7]?.value || 0;
      const lt = gp.buttons[6]?.value || 0;
      if (Math.abs(ax) > 0.12) steer = ax;
      if (rt > 0.08) throttle = Math.max(throttle, rt);
      if (lt > 0.08) brake = Math.max(brake, lt);
      if (gp.buttons[0]?.pressed) jump = true;
      if (gp.buttons[1]?.pressed) handbrake = true;
      if (gp.buttons[2]?.pressed) nitro = true;
      // 右摇杆环视
      const rx = gp.axes[2] || 0;
      if (Math.abs(rx) > 0.15) this.lookX = rx;
    }

    // 鼠标环视（指针锁定或拖拽）
    const mouseLook = clamp(this.mouse.dx * 0.0022, -1, 1);
    if (this.mouse.dx !== 0 || this.mouse.dy !== 0) {
      this.lookYaw -= this.mouse.dx * 0.0026;
      this.lookPitch = clamp(this.lookPitch - this.mouse.dy * 0.002, -0.35, 0.45);
    }
    // 键盘环视：Q/E 或方向键不等同（方向键已用于移动），用鼠标为主
    if (k.has('KeyQ')) this.lookYaw += 1.8 * (1 / 60);
    if (k.has('KeyE')) this.lookYaw -= 1.8 * (1 / 60);
    // 回正
    if (!this.mouse.down && !this.mouse.locked) {
      this.mouse.dx = 0; this.mouse.dy = 0;
    }
    this.mouse.dx = 0; this.mouse.dy = 0;

    // lookX 供相机使用：把累计 lookYaw 映射到 ±1 附近，但为了简单直接用累积角
    const lookX = clamp(this.lookYaw * 0.9 + this.lookX * 0.5, -1.15, 1.15);
    this.lookX = this.lookX * 0.9;

    return {
      steer: clamp(steer, -1, 1),
      throttle: clamp(throttle, 0, 1),
      brake: clamp(brake, 0, 1),
      handbrake,
      nitro,
      jump,
      sprint,
      horn,
      lookX,
    };
  }

  endFrame() {
    this.pressed.clear();
    this.released.clear();
  }
}
