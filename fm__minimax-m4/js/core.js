/* 鹈鹕飙车 —— 核心常量与通用工具
 * 所有脚本都是普通 <script>（不是 ES module），这样双击 index.html 就能玩。 */
(function () {
  'use strict';
  const PP = (window.PP = {});

  // 画面：逻辑分辨率固定 1280×720，真实画布按窗口等比放大
  PP.W = 1280;
  PP.H = 720;
  PP.HORIZON = 296;      // 地平线所在的 y

  // 世界单位：1 米 ≈ 230 单位
  PP.SEG = 200;          // 每段公路的长度
  PP.ROAD = 800;         // 公路半宽（x ∈ [-1,1] 是路面，±0.5 是两条车道的中线）
  PP.CAM_H = 560;        // 镜头离地高度
  PP.FOCAL = 1;          // 透视：缩放 = FOCAL / 距离
  PP.PROJ = 640;         // 世界单位 → 像素的系数
  PP.DRAW = 240;         // 往前画多少段
  PP.AHEAD = 1000;       // 玩家在镜头前方多远（正好 5 段）
  PP.KMH = 0.0072;       // 世界速度 → 表显 km/h
  PP.REF = 16000;        // 速度参考上限（冲刺时的极限）

  PP.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  PP.sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  PP.lerp = (a, b, t) => a + (b - a) * t;
  PP.easeIn = (t) => t * t;
  PP.easeOut = (t) => 1 - (1 - t) * (1 - t);
  PP.easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  PP.smooth = (t) => t * t * (3 - 2 * t);
  PP.approach = (v, target, rate) =>
    v < target ? Math.min(v + rate, target) : Math.max(v - rate, target);
  PP.turnToward = (v, target, rate) => {
    const d = target - v;
    return Math.abs(d) <= rate ? target : v + Math.sign(d) * rate;
  };

  // 可复现的随机数（mulberry32）：同一个赛段每次都是同一条路
  PP.rng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // ---- 颜色 ----
  function hexToRgb(hex) {
    let h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  PP.hexToRgb = hexToRgb;
  PP.rgb = (c, a) => {
    const [r, g, b] = hexToRgb(c);
    return a === undefined ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
  };
  PP.mix = (ca, cb, t) => {
    const a = hexToRgb(ca);
    const b = hexToRgb(cb);
    const r = Math.round(a[0] + (b[0] - a[0]) * t);
    const g = Math.round(a[1] + (b[1] - a[1]) * t);
    const bl = Math.round(a[2] + (b[2] - a[2]) * t);
    return `rgb(${r},${g},${bl})`;
  };
  PP.mixHex = (ca, cb, t) => {
    const a = hexToRgb(ca);
    const b = hexToRgb(cb);
    const h = (v) => v.toString(16).padStart(2, '0');
    return (
      '#' +
      h(Math.round(a[0] + (b[0] - a[0]) * t)) +
      h(Math.round(a[1] + (b[1] - a[1]) * t)) +
      h(Math.round(a[2] + (b[2] - a[2]) * t))
    );
  };

  PP.fmtTime = function (sec) {
    if (!isFinite(sec) || sec < 0) return '--:--';
    const m = Math.floor(sec / 60);
    const s = sec - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
  };

  PP.FONT =
    '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC","Source Han Sans SC","WenQuanYi Micro Hei",sans-serif';
})();
