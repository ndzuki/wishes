/* 鹈鹕飙车 —— 绘图小工具与「预烤」精灵
 * 路旁景物、车辆、道具都先画进离屏画布，比赛中只做缩放贴图；骑手则每帧矢量绘制。 */
(function () {
  'use strict';
  const PP = window.PP;
  const G = (PP.G = {});

  // 圆角矩形路径
  G.rr = function (ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  G.ell = function (ctx, x, y, rx, ry, rot) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, Math.PI * 2);
  };

  G.fill = function (ctx, c) {
    ctx.fillStyle = c;
    ctx.fill();
  };

  G.stroke = function (ctx, c, w) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.stroke();
  };

  // 多边形：pts = [x0,y0,x1,y1,...]
  G.poly = function (ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
  };

  G.text = function (ctx, str, x, y, size, color, opt) {
    opt = opt || {};
    ctx.font = (opt.weight || '900') + ' ' + size + 'px ' + PP.FONT;
    ctx.textAlign = opt.align || 'center';
    ctx.textBaseline = opt.base || 'middle';
    if (opt.stroke) {
      ctx.lineJoin = 'round';
      ctx.strokeStyle = opt.stroke;
      ctx.lineWidth = opt.lw || size * 0.18;
      ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  };

  // 把 def 画成精灵。def: { w, h（世界单位）, res（像素/单位）, ax, ay（锚点，默认底部居中）, draw(ctx) }
  G.bake = function (d) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(d.w * d.res));
    c.height = Math.max(1, Math.ceil(d.h * d.res));
    const x = c.getContext('2d');
    x.scale(d.res, d.res);
    x.lineJoin = 'round';
    x.lineCap = 'round';
    d.draw(x);
    return {
      name: d.name, c: c, w: d.w, h: d.h, ax: d.ax, ay: d.ay,
      solid: d.solid || 0, soft: !!d.soft, flat: d.flat || 0, glow: !!d.glow,
    };
  };

  // 夜景：把画上去的颜色整体压暗、偏蓝。返回一个用法与 ctx 相同的代理对象
  function nightColor(v) {
    if (typeof v !== 'string') return v;
    let r;
    let g;
    let b;
    if (v[0] === '#') {
      const c = PP.hexToRgb(v);
      r = c[0];
      g = c[1];
      b = c[2];
    } else if (v.indexOf('rgb(') === 0) {
      const m = v.match(/\d+(\.\d+)?/g);
      if (!m || m.length < 3) return v;
      r = +m[0];
      g = +m[1];
      b = +m[2];
    } else {
      return v;
    }
    const t = 0.44;
    return 'rgb(' + Math.round(r + (10 - r) * t) + ',' + Math.round(g + (16 - g) * t) + ',' + Math.round(b + (58 - b) * t) + ')';
  }
  G.nightColor = nightColor;
  G.nightCtx = function (ctx) {
    return new Proxy(ctx, {
      get: function (t, p) {
        if (p === 'fillStyle' || p === 'strokeStyle') return nightColor(t[p]);
        if (p === 'createLinearGradient' || p === 'createRadialGradient') {
          return function () {
            const gr = t[p].apply(t, arguments);
            const orig = gr.addColorStop.bind(gr);
            gr.addColorStop = function (o, c) {
              orig(o, nightColor(c));
            };
            return gr;
          };
        }
        const v = t[p];
        return typeof v === 'function' ? v.bind(t) : v;
      },
      set: function (t, p, v) {
        if (p === 'fillStyle' || p === 'strokeStyle') t[p] = nightColor(v);
        else t[p] = v;
        return true;
      },
    });
  };

  // 把精灵贴到屏幕上：sx,sy 是锚点（通常是底部中心）的屏幕坐标，k 是 像素/世界单位
  G.draw = function (ctx, s, sx, sy, k, ky) {
    if (ky === undefined) ky = k;
    ctx.drawImage(s.c, sx - s.ax * k, sy - s.ay * ky, s.w * k, s.h * ky);
  };
})();
