/* 鹈鹕飙车 —— 伪 3D 公路：赛道生成、投影、由远及近的绘制
 * 思路：公路被切成等长小段，每段记下弯曲度和高度；每帧从镜头所在段往前累积横向偏移，
 * 把每段的两个端点投影到屏幕，再由远及近一层层画（近的盖住远的）。 */
(function () {
  'use strict';
  const PP = window.PP;
  const G = PP.G;
  const SC = PP.Scenery;
  const Road = (PP.Road = {});
  const W = PP.W;
  const H = PP.H;
  const HOR = PP.HORIZON;
  const N = PP.DRAW;
  const FOG_LV = 16;

  // ================================================================ 赛道生成
  Road.build = function (stage, stageIndex) {
    const R = PP.rng(20240 + stageIndex * 977);
    const segs = [];
    let y = 0;
    for (const sec of stage.sections) {
      const enter = sec[0];
      const hold = sec[1];
      const leave = sec[2];
      const curve = sec[3];
      const hill = sec[4];
      const scn = sec[5];
      const total = enter + hold + leave;
      const y0 = y;
      for (let i = 0; i < total; i++) {
        let c;
        if (i < enter) c = curve * PP.easeIn(i / enter);
        else if (i < enter + hold) c = curve;
        else c = curve * PP.easeOut(1 - (i - enter - hold) / leave);
        const t1 = PP.easeInOut(i / total);
        const t2 = PP.easeInOut((i + 1) / total);
        segs.push({
          curve: c,
          y1: y0 + hill * t1,
          y2: y0 + hill * t2,
          scn: scn,
          sprites: [],
          water: 0,
          shore: 0,
          mark: 0, // 1 = 起点方格线，2 = 终点方格线
        });
      }
      y += hill;
    }
    const finSeg = segs.length;
    for (let i = 0; i < 420; i++) {
      segs.push({ curve: 0, y1: y, y2: y, scn: segs[segs.length - 1].scn, sprites: [], water: 0, shore: 0, mark: 0 });
    }
    const startSeg = 44;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      s.i = i;
      s.z1 = i * PP.SEG;
      s.z2 = (i + 1) * PP.SEG;
      s.band = Math.floor(i / 3) % 2;
    }
    segs[startSeg].mark = 1;
    segs[finSeg].mark = 2;

    const tr = {
      stage: stage,
      stageIndex: stageIndex,
      theme: PP.THEMES[stage.theme],
      segs: segs,
      startZ: startSeg * PP.SEG,
      finishZ: finSeg * PP.SEG,
      finSeg: finSeg,
      skyX: 0,
      pickups: [],
      puddles: [],
      gulls: [],
      time: 0,
      cops: [],
      pal: null,
      view: null,
    };
    decorate(tr, R);
    tr.view = makeView();
    return tr;
  };

  function decorate(tr, R) {
    const segs = tr.segs;
    const stage = tr.stage;
    const fin = tr.finSeg;
    const pick = (arr) => arr[Math.floor(R() * arr.length)];
    const put = (i, name, x, t) => {
      if (i < 2 || i > fin + 380) return;
      segs[i].sprites.push({ s: name, x: x, t: t === undefined ? 0.5 : t });
    };
    const palms = ['palm', 'palm2', 'palm3'];
    const boards = ['bbFish', 'bbBike', 'bbCan', 'bbIce'];
    const huts = ['hutA', 'hutB', 'hutC'];
    const signName = ['signB', 'signA', 'signC', 'signD', 'signE'][tr.stageIndex] || 'signA';

    put(14, signName, 1.45);
    put(30, 'signLimit', -1.45);
    put(fin - 575, 'signKm', 1.45);
    put(tr.startZ / PP.SEG, 'gateStart', 0, 0);
    put(fin, 'gateFinish', 0, 0);

    // 弯道警示牌
    let idx = 0;
    for (const sec of stage.sections) {
      if (Math.abs(sec[3]) >= 3) {
        const begin = idx - (sec[0] + sec[1] + sec[2]) + sec[0];
        put(begin - 34, 'signWarn', sec[3] > 0 ? -1.4 : 1.4);
        put(begin - 12, 'signWarn', sec[3] > 0 ? -1.4 : 1.4);
      }
      idx += sec[0] + sec[1] + sec[2];
    }

    let nextBoard = 150;
    let nextHut = 60;
    let nextBoat = 120;
    let fenceUntil = -1;
    let fenceSide = 1;
    let coneAt = 300;
    for (let i = 60; i < fin - 20; i++) {
      const s = segs[i];
      const scn = s.scn;
      const side = R() < 0.5 ? -1 : 1;
      if (scn === 'beach' || scn === 'cliff') {
        s.water = -1;
        s.shore = scn === 'beach' ? 2.7 : 2.45;
      }
      // 广告牌
      if (i >= nextBoard) {
        if (scn !== 'cliff') put(i, pick(boards), side * (2.05 + R() * 0.4));
        nextBoard = i + 70 + Math.floor(R() * 60);
      }
      if (i >= nextBoat && s.water) {
        put(i, 'boat', -(s.shore + 1.4 + R() * 2.2));
        nextBoat = i + 90 + Math.floor(R() * 90);
      }
      if (scn === 'beach') {
        if (R() < 0.2) put(i, pick(palms), 1.7 + R() * 1.9);
        if (R() < 0.05) put(i, pick(['bush', 'rock2', 'umbrella', 'surf']), 1.6 + R() * 1.2);
        if (R() < 0.045) put(i, pick(['umbrella', 'surf', 'rock2', 'starfish']), -(1.55 + R() * 0.8));
        if (R() < 0.12) put(i, 'grass', (R() < 0.5 ? -1 : 1) * (1.35 + R() * 1.9));
      } else if (scn === 'village') {
        if (i % 10 === 0) {
          put(i, 'lamp', 1.34);
          put(i + 5, 'lamp', -1.34);
        }
        if (i >= nextHut) {
          put(i, pick(huts), side * (2.4 + R() * 0.7));
          nextHut = i + 16 + Math.floor(R() * 12);
        }
        if (R() < 0.12) put(i, pick(palms), (R() < 0.5 ? -1 : 1) * (1.7 + R() * 1.8));
        if (i > fenceUntil && R() < 0.02) {
          fenceUntil = i + 20;
          fenceSide = R() < 0.5 ? -1 : 1;
        }
        if (i <= fenceUntil && i % 5 === 0) put(i, 'fence', fenceSide * 1.7);
        if (R() < 0.08) put(i, pick(['grass', 'bush', 'starfish', 'rock2']), (R() < 0.5 ? -1 : 1) * (1.4 + R() * 1.6));
      } else if (scn === 'grove') {
        if (R() < 0.42) put(i, pick(palms), side * (1.5 + R() * 2.4));
        if (R() < 0.3) put(i, pick(palms), -side * (1.6 + R() * 2.6));
        if (R() < 0.1) put(i, pick(['bush', 'grass', 'rock2']), (R() < 0.5 ? -1 : 1) * (1.35 + R() * 1.6));
      } else if (scn === 'cliff') {
        if (i % 5 === 0) {
          // 护栏宽 1.25 个半路宽，放在路缘外侧
          put(i, 'rail', 1.78);
          put(i, 'rail', -1.78);
        }
        if (R() < 0.26) put(i, pick(['rock', 'rock2', 'rock2']), 1.8 + R() * 1.8);
        if (R() < 0.06) put(i, 'deadtree', 1.7 + R() * 1.4);
        if (R() < 0.06) put(i, pick(['rock2', 'grass']), -(1.7 + R() * 0.6));
      } else if (scn === 'town') {
        if (i % 8 === 0) {
          put(i, 'lamp', 1.32);
          put(i, 'lamp', -1.32);
        }
        if (i >= nextHut) {
          put(i, pick(huts), side * (2.4 + R() * 0.6));
          nextHut = i + 20 + Math.floor(R() * 14);
        }
        if (R() < 0.14) put(i, pick(palms), (R() < 0.5 ? -1 : 1) * (1.7 + R() * 1.6));
        if (R() < 0.06) put(i, pick(['bush', 'rock2']), (R() < 0.5 ? -1 : 1) * (1.5 + R() * 1.5));
      }
      // 路边一串雪糕筒（撞到只会弹开）
      if (i >= coneAt) {
        if (scn === 'town' || scn === 'village') {
          const cx = side * 1.2;
          for (let k = 0; k < 3; k++) put(i + k, 'cone', cx, 0.3);
        }
        coneAt = i + 90 + Math.floor(R() * 120);
      }
    }
    // 灯塔：每条靠海的赛段放一座
    for (let i = 200; i < fin - 200; i += 900) {
      for (let k = i; k < i + 400 && k < fin; k++) {
        if (segs[k].water) {
          put(k, 'lighthouse', -(segs[k].shore + 3.2));
          break;
        }
      }
    }

    // 鱼、汽水、水洼、海鸥群、交警
    const dens = 0.55 + stage.traffic * 0.35;
    let z = tr.startZ + 9000;
    while (z < tr.finishZ - 1500) {
      const lane = pick([-0.5, 0.5, 0.5, 0]);
      const n = 1 + Math.floor(R() * 3);
      const kind = R() < 0.16 ? 'soda' : 'fish';
      for (let k = 0; k < n; k++) {
        tr.pickups.push({ z: z + k * 260, x: PP.clamp(lane + (R() - 0.5) * 0.25, -0.85, 0.85), kind: kind, taken: false });
      }
      z += (60 + R() * 90) * PP.SEG * (1.25 - dens * 0.4);
    }
    let pz = tr.startZ + 30000;
    while (pz < tr.finishZ - 3000) {
      tr.puddles.push({ z: pz, x: pick([-0.55, 0.45, 0.1]), hit: false });
      pz += (160 + R() * 260) * PP.SEG;
    }
    let gz = tr.startZ + 24000;
    while (gz < tr.finishZ - 6000) {
      tr.gulls.push({ z: gz, ph: R() * 6.28, dir: R() < 0.5 ? -1 : 1, scared: 0 });
      gz += (280 + R() * 380) * PP.SEG;
    }
    if (stage.copEvery > 0) {
      for (let c = 520; c < fin - 300; c += stage.copEvery) {
        const j = c + Math.floor(R() * 200);
        tr.cops.push({ z: j * PP.SEG, x: 0.5 + (R() - 0.5) * 0.2 });
      }
    }
    // 水洼直接放进景物列表（平贴路面）
    for (const p of tr.puddles) {
      const si = Math.floor(p.z / PP.SEG);
      if (si > 1 && si < segs.length - 1) segs[si].sprites.push({ s: 'puddle', x: p.x, t: p.z / PP.SEG - si, puddle: p });
    }
  }

  // ================================================================ 投影
  function makeView() {
    return {
      base: 0, bp: 0, camZ: 0, camX: 0, camY: 0, roadX: 0,
      ax: new Float64Array(N + 2), ay: new Float64Array(N + 2), az: new Float64Array(N + 2),
      sx: new Float64Array(N + 2), sy: new Float64Array(N + 2), sc: new Float64Array(N + 2),
      buckets: Array.from({ length: N + 1 }, () => []),
    };
  }

  Road.heightAt = function (tr, z) {
    const fi = z / PP.SEG;
    const i = Math.floor(fi);
    const s = tr.segs[i];
    if (!s) return 0;
    return PP.lerp(s.y1, s.y2, fi - i);
  };
  Road.segIndex = (z) => Math.floor(z / PP.SEG);

  // camZ：镜头位置；latX：镜头相对路面的横向偏移（世界单位）
  Road.project = function (tr, camZ, latX, camH) {
    const segs = tr.segs;
    const v = tr.view;
    const fi = camZ / PP.SEG;
    const base = Math.max(0, Math.floor(fi));
    const bp = fi - base;
    const s0 = segs[base] || segs[segs.length - 1];
    const c0 = s0.curve;
    let x = c0 * bp * bp * 0.5;
    let dx = c0 * (0.5 - bp);
    for (let n = 0; n <= N + 1; n++) {
      const s = segs[base + n];
      v.ax[n] = x;
      v.ay[n] = s ? s.y1 : y_last(segs);
      v.az[n] = (base + n) * PP.SEG;
      x += dx;
      dx += s ? s.curve : 0;
    }
    const p = PP.AHEAD / PP.SEG;
    const pn = Math.floor(p);
    v.roadX = PP.lerp(v.ax[pn], v.ax[pn + 1], bp);
    v.base = base;
    v.bp = bp;
    v.camZ = camZ;
    v.camX = v.roadX + latX;
    v.camY = PP.lerp(s0.y1, s0.y2, bp) + camH;
    for (let n = 0; n <= N + 1; n++) {
      let dz = v.az[n] - camZ;
      if (dz < 4) dz = 4;
      const sc = PP.FOCAL / dz;
      v.sc[n] = sc;
      v.sx[n] = W / 2 + sc * (v.ax[n] - v.camX) * PP.PROJ;
      v.sy[n] = HOR - sc * (v.ay[n] - v.camY) * PP.PROJ;
    }
  };
  function y_last(segs) {
    const s = segs[segs.length - 1];
    return s.y2;
  }

  // 世界坐标 → 屏幕坐标。out: {x, y, k}，k = 像素/世界单位。看不见时返回 false
  Road.locate = function (tr, z, x, out, h) {
    const v = tr.view;
    const fi = z / PP.SEG;
    const n = Math.floor(fi) - v.base;
    if (n < 0 || n >= N) return false;
    const t = fi - Math.floor(fi);
    const roadX = PP.lerp(v.ax[n], v.ax[n + 1], t);
    const roadY = PP.lerp(v.ay[n], v.ay[n + 1], t);
    let dz = z - v.camZ;
    if (dz < 4) dz = 4;
    const sc = PP.FOCAL / dz;
    out.k = sc * PP.PROJ;
    out.x = W / 2 + sc * (roadX + x * PP.ROAD - v.camX) * PP.PROJ;
    out.y = HOR - sc * (roadY + (h || 0) - v.camY) * PP.PROJ;
    return true;
  };

  // ================================================================ 配色（带距离雾）
  function palette(tr) {
    const th = tr.theme;
    const pal = [];
    for (let l = 0; l < FOG_LV; l++) {
      const t = (l / (FOG_LV - 1)) * 0.94;
      pal.push({
        sand: [PP.mix(th.sand[0], th.fog, t), PP.mix(th.sand[1], th.fog, t)],
        road: [PP.mix(th.road[0], th.fog, t), PP.mix(th.road[1], th.fog, t)],
        rumble: [PP.mix(th.rumble[0], th.fog, t), PP.mix(th.rumble[1], th.fog, t)],
        lane: PP.mix(th.lane, th.fog, t),
        water: [PP.mix(th.water[0], th.fog, t), PP.mix(th.water[1], th.fog, t)],
        foam: PP.mix('#ffffff', th.fog, t),
      });
    }
    return pal;
  }

  // ================================================================ 天空
  let cloudSeed = null;
  function drawSky(ctx, tr) {
    const th = tr.theme;
    const g = ctx.createLinearGradient(0, 0, 0, HOR + 4);
    const st = th.sky;
    for (let i = 0; i < st.length; i++) g.addColorStop(i / (st.length - 1), st[i]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, HOR + 6);

    if (th.night) {
      if (!cloudSeed) {
        const R = PP.rng(99);
        cloudSeed = [];
        for (let i = 0; i < 70; i++) cloudSeed.push([R() * W, R() * (HOR - 40), 0.6 + R() * 1.4, R() * 6.28]);
      }
      for (const s of cloudSeed) {
        ctx.globalAlpha = 0.45 + 0.4 * Math.sin(s[3] + tr.time * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(s[0], s[1], s[2], s[2]);
      }
      ctx.globalAlpha = 1;
    }

    // 太阳 / 月亮
    const sun = th.sun;
    const gg = ctx.createRadialGradient(sun.x, sun.y, sun.r * 0.6, sun.x, sun.y, sun.r * 4.2);
    gg.addColorStop(0, PP.rgb(sun.glow, 0.85));
    gg.addColorStop(1, PP.rgb(sun.glow, 0));
    ctx.fillStyle = gg;
    ctx.fillRect(sun.x - sun.r * 4.2, sun.y - sun.r * 4.2, sun.r * 8.4, sun.r * 8.4);
    G.ell(ctx, sun.x, sun.y, sun.r, sun.r);
    G.fill(ctx, sun.c);
    if (sun.moon) {
      G.ell(ctx, sun.x + sun.r * 0.42, sun.y - sun.r * 0.2, sun.r * 0.86, sun.r * 0.86);
      G.fill(ctx, PP.mix(th.sky[0], th.sky[1], 0.35));
    }

    // 云
    if (!tr.clouds) {
      const R = PP.rng(7 + tr.stageIndex * 13);
      tr.clouds = [];
      for (let i = 0; i < 9; i++) {
        tr.clouds.push({ x: R() * (W + 500), y: 30 + R() * 150, w: 90 + R() * 120, sp: 0.5 + R() * 0.8 });
      }
    }
    ctx.fillStyle = th.cloud;
    const span = W + 500;
    for (const c of tr.clouds) {
      let x = (c.x - tr.skyX * c.sp) % span;
      if (x < 0) x += span;
      x -= 250;
      const w = c.w;
      G.ell(ctx, x, c.y, w, w * 0.26);
      ctx.fill();
      G.ell(ctx, x - w * 0.45, c.y + w * 0.06, w * 0.55, w * 0.2);
      ctx.fill();
      G.ell(ctx, x + w * 0.5, c.y + w * 0.08, w * 0.6, w * 0.2);
      ctx.fill();
      G.ell(ctx, x + w * 0.1, c.y - w * 0.14, w * 0.5, w * 0.22);
      ctx.fill();
    }

    // 远山 / 岛屿（两层视差）
    const span2 = 1920;
    for (let layer = 0; layer < 2; layer++) {
      const off = ((tr.skyX * (layer === 0 ? 0.25 : 0.5)) % span2 + span2) % span2;
      const baseH = layer === 0 ? 46 : 30;
      ctx.fillStyle = th.far[layer];
      ctx.beginPath();
      ctx.moveTo(0, HOR + 2);
      for (let i = 0; i <= span2 / 40 + 1; i++) {
        const k = (i + Math.floor(off / 40)) % (span2 / 40);
        const h = baseH * (0.35 + 0.65 * hillNoise(k + layer * 101));
        ctx.lineTo(i * 40 - (off % 40), HOR - h);
      }
      ctx.lineTo(W + 40, HOR + 2);
      ctx.closePath();
      ctx.fill();
    }
    // 地平线到最远一段路面之间的缝
    ctx.fillStyle = th.fog;
    ctx.fillRect(0, HOR, W, 18);
  }
  // 周期为 48 个点的起伏（这样左右循环滚动时接缝处不会突然断开）
  function hillNoise(i) {
    const a = (i / 48) * Math.PI * 2;
    return 0.5 + 0.3 * Math.sin(a * 3 + 1.3) + 0.2 * Math.sin(a * 7 + 4.1);
  }

  // ================================================================ 绘制
  function quad(ctx, x1, y1, w1, x2, y2, w2, a, b) {
    ctx.beginPath();
    ctx.moveTo(x1 + w1 * a, y1);
    ctx.lineTo(x1 + w1 * b, y1);
    ctx.lineTo(x2 + w2 * b, y2);
    ctx.lineTo(x2 + w2 * a, y2);
    ctx.closePath();
    ctx.fill();
  }

  // drawEnt(ctx, e, sx, sy, k)：由比赛逻辑提供，画一个骑手/车辆/道具
  Road.render = function (ctx, tr, drawEnt) {
    if (!tr.pal) tr.pal = palette(tr);
    const th = tr.theme;
    const v = tr.view;
    const segs = tr.segs;
    const base = v.base;
    const night = th.night;
    drawSky(ctx, tr);

    // 由远及近：每段先画地面，再画这一段上的景物和骑手。更近的地面后画，自然盖住远处的东西，
    // 所以坡顶后面的路不用单独裁剪。
    for (let n = N - 1; n >= 0; n--) {
      const s = segs[base + n];
      if (!s) continue;
      const x1 = v.sx[n];
      const y1 = v.sy[n];
      const w1 = v.sc[n] * PP.ROAD * PP.PROJ;
      const x2 = v.sx[n + 1];
      const y2 = v.sy[n + 1];
      const w2 = v.sc[n + 1] * PP.ROAD * PP.PROJ;

      // 朝向镜头的段（近端比远端靠下），且近端在画面内
      if (y2 < y1 && y1 > 0) {
        const p = tr.pal[Math.min(FOG_LV - 1, ((n * FOG_LV) / N) | 0)];
        const b = s.band;
        const ya = y1 + 1;
        // 地面
        ctx.fillStyle = p.sand[b];
        ctx.fillRect(0, y2, W, ya - y2);
        if (s.water) {
          const edge = -s.shore;
          ctx.fillStyle = p.water[b];
          quad(ctx, x1, ya, w1, x2, y2, w2, -40, edge);
          ctx.fillStyle = p.foam;
          quad(ctx, x1, ya, w1, x2, y2, w2, edge, edge + 0.1);
        }
        // 路缘
        if (w2 > 24) {
          ctx.fillStyle = p.rumble[b];
          quad(ctx, x1, ya, w1, x2, y2, w2, -1.13, -1);
          quad(ctx, x1, ya, w1, x2, y2, w2, 1, 1.13);
        }
        // 路面
        ctx.fillStyle = p.road[b];
        quad(ctx, x1, ya, w1, x2, y2, w2, -1, 1);
        // 中央双黄线
        if (w2 > 40) {
          ctx.fillStyle = p.lane;
          quad(ctx, x1, ya, w1, x2, y2, w2, -0.055, -0.018);
          quad(ctx, x1, ya, w1, x2, y2, w2, 0.018, 0.055);
        }
        // 起终点方格线
        if (s.mark) {
          const xm = (x1 + x2) / 2;
          const ym = (y1 + y2) / 2;
          const wm = (w1 + w2) / 2;
          const cols = 10;
          for (let r = 0; r < 2; r++) {
            const ra = r === 0 ? [x2, y2, w2, xm, ym, wm] : [xm, ym, wm, x1, y1, w1];
            for (let c = 0; c < cols; c++) {
              ctx.fillStyle = (r + c) % 2 ? '#f8f9fa' : '#1b1b1b';
              quad(ctx, ra[0], ra[1], ra[2], ra[3], ra[4], ra[5], -1 + (c * 2) / cols, -1 + ((c + 1) * 2) / cols);
            }
          }
        }
      }

      // 路旁景物
      const sprs = s.sprites;
      if (sprs.length) {
        for (let i = 0; i < sprs.length; i++) {
          const sp = sprs[i];
          if (sp.gone) continue;
          const t = sp.t;
          const sc = PP.lerp(v.sc[n], v.sc[n + 1], t);
          const k = sc * PP.PROJ;
          const d = SC.get(sp.s, night);
          if (d.h * k < 2) continue;
          const px = W / 2 + sc * (PP.lerp(v.ax[n], v.ax[n + 1], t) + sp.x * PP.ROAD - v.camX) * PP.PROJ;
          const py = HOR - sc * (PP.lerp(v.ay[n], v.ay[n + 1], t) - v.camY) * PP.PROJ;
          const half = d.w * k * 0.5;
          if (px + half < 0 || px - half > W) continue;
          if (n > 130) ctx.globalAlpha = 1 - ((n - 130) / (N - 130)) * 0.75;
          if (d.flat) G.draw(ctx, d, px, py, k, k * d.flat);
          else G.draw(ctx, d, px, py, k);
          if (night && sp.s === 'lamp') {
            ctx.globalCompositeOperation = 'lighter';
            G.draw(ctx, SC.get('lampGlow'), px + 180 * k, py - 1370 * k, k);
            ctx.globalCompositeOperation = 'source-over';
          }
          ctx.globalAlpha = 1;
        }
      }

      // 这一段上的骑手、车辆、道具
      const bk = v.buckets[n];
      if (bk.length) {
        if (bk.length > 1) bk.sort((a, c) => c.z - a.z);
        for (let i = 0; i < bk.length; i++) {
          const e = bk[i];
          if (Road.locate(tr, e.z, e.x, TMP, 0)) drawEnt(ctx, e, TMP.x, TMP.y, TMP.k);
        }
        bk.length = 0;
      }
    }
  };
  const TMP = { x: 0, y: 0, k: 0 };

  // 把实体放进它所在的那一段，渲染时按远近画
  Road.bucket = function (tr, e) {
    const n = Math.floor(e.z / PP.SEG) - tr.view.base;
    if (n >= 0 && n < N) tr.view.buckets[n].push(e);
  };
})();
