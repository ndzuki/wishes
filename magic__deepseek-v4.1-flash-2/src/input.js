// 输入层：键盘 + 触屏的屏幕按键 + 手柄统一成同一组动作名。
// 上层只关心 state.throttle 之类的布尔值和 pressed('punch') 这种「这一帧刚按下」。

const ACTIONS = {
  ArrowUp: 'throttle',
  KeyW: 'throttle',
  ArrowDown: 'brake',
  KeyS: 'brake',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  KeyJ: 'punch',
  KeyK: 'kick',
  ShiftLeft: 'boost',
  ShiftRight: 'boost',
  KeyL: 'boost',
  KeyM: 'mute',
  KeyP: 'pause',
  Escape: 'pause',
  Enter: 'confirm',
  Space: 'confirm',
  KeyR: 'restart',
  Digit1: 'diff1',
  Digit2: 'diff2',
  Digit3: 'diff3',
};

export class Input {
  constructor(target = window) {
    this.actions = new Set();
    this.edges = new Set();
    this.touch = new Set();
    this.enabled = true;
    this.state = { steer: 0, throttle: false, brake: false, boost: false };

    this._onKeyDown = (e) => {
      if (e.repeat) return;
      const action = ACTIONS[e.code];
      if (!action) return;
      // 空格/方向键会滚动页面，阻止默认行为
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      this.actions.add(action);
      this.edges.add(action);
    };
    this._onKeyUp = (e) => {
      const action = ACTIONS[e.code];
      if (!action) return;
      this.actions.delete(action);
    };
    this._onBlur = () => {
      this.actions.clear();
      this.touch.clear();
    };

    target.addEventListener('keydown', this._onKeyDown, { passive: false });
    target.addEventListener('keyup', this._onKeyUp);
    target.addEventListener('blur', this._onBlur);
  }

  /** 触屏按钮绑定：data-action 标注动作名，按住即生效 */
  bindTouch(root) {
    const buttons = root.querySelectorAll('[data-action]');
    const down = (action) => () => {
      this.touch.add(action);
      this.edges.add(action);
      if (navigator.vibrate) navigator.vibrate(8);
    };
    const up = (action) => () => this.touch.delete(action);
    for (const btn of buttons) {
      const action = btn.dataset.action;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        down(action)();
      });
      btn.addEventListener('pointerup', up(action));
      btn.addEventListener('pointercancel', up(action));
      btn.addEventListener('pointerleave', up(action));
    }
  }

  pollGamepad() {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    for (const pad of pads) {
      if (!pad) continue;
      const ax = pad.axes[0] || 0;
      if (ax < -0.18) this.actions.add('left');
      else if (ax > 0.18) this.actions.add('right');
      const b = (i) => pad.buttons[i] && pad.buttons[i].pressed;
      if (b(0)) this.actions.add('punch');
      if (b(1)) this.actions.add('kick');
      if (b(2)) this.actions.add('boost');
      if (b(7) || b(5)) this.actions.add('throttle');
      if (b(6)) this.actions.add('brake');
      if (b(9)) {
        this.actions.add('pause');
        this.edges.add('pause');
      }
      break;
    }
  }

  has(action) {
    return this.enabled && (this.actions.has(action) || this.touch.has(action));
  }

  pressed(action) {
    return this.enabled && this.edges.has(action);
  }

  /** 每帧末调用：清掉「刚按下」边沿，避免重复触发 */
  endFrame() {
    this.edges.clear();
  }

  update() {
    this.pollGamepad();
    const steerLeft = this.has('left');
    const steerRight = this.has('right');
    this.state.steer = (steerRight ? 1 : 0) - (steerLeft ? 1 : 0);
    this.state.throttle = this.has('throttle');
    this.state.brake = this.has('brake');
    this.state.boost = this.has('boost');
    return this.state;
  }
}
