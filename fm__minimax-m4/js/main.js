/* 鹈鹕飙车 —— 主程序：存档、状态机、主循环 */
(function () {
  'use strict';
  const PP = window.PP;
  const A = PP.Audio;
  const I = PP.Input;
  const UI = PP.UI;
  const Race = PP.Race;
  const FX = PP.FX;
  const LAST = PP.STAGES.length - 1;
  const KEY = 'pelican-pedal-rampage.save.v1';
  const Q = new URLSearchParams(location.search);

  const Game = (PP.Game = {
    state: 'boot', save: null, race: null, demo: null, result: null, t: 0, paused: false,
    scale: 1, auto: Q.has('auto'), fast: Math.max(1, parseInt(Q.get('fast') || '1', 10) || 1),
    stageSel: null, tickAcc: 0, demoMem: {}, autoMem: {}, toast: null, ctx: null,
  });

  // ---------------------------------------------------------------- 存档
  function fresh() {
    return {
      v: 1, fish: 0, bike: 'used', owned: ['used'], upgrades: { tire: 0, gear: 0, armor: 0 },
      stage: 0, cond: 100, races: 0, wins: 0, champion: false, sound: true, music: true, best: {},
    };
  }
  // 把任意输入夹成 [lo, hi] 里的整数；不是有限数字就返回 dflt
  function num(v, lo, hi, dflt) {
    const n = Number(v);
    if (!Number.isFinite(n)) return dflt;
    return PP.clamp(Math.floor(n), lo, hi);
  }
  // 存档可能来自旧版本，也可能被改坏：逐项清洗，任何一项不合法都退回默认值，绝不让坏数据进到游戏里
  function load() {
    const base = fresh();
    let s = null;
    if (!Q.has('nosave')) {
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) s = JSON.parse(raw);
      } catch (e) {
        s = null;
      }
    }
    if (s && typeof s === 'object' && !Array.isArray(s) && s.v === 1) {
      base.fish = num(s.fish, 0, 999999999, 0);
      base.cond = num(s.cond, 0, 100, 100);
      base.stage = num(s.stage, 0, LAST, 0);
      base.races = num(s.races, 0, 999999999, 0);
      base.wins = num(s.wins, 0, 999999999, 0);
      base.champion = s.champion === true;
      base.sound = s.sound !== false;
      base.music = s.music !== false;
      if (typeof s.bike === 'string' && PP.BIKES.some((b) => b.id === s.bike)) base.bike = s.bike;
      if (Array.isArray(s.owned)) {
        base.owned = s.owned.filter((id) => typeof id === 'string' && PP.BIKES.some((b) => b.id === id));
      }
      if (s.upgrades && typeof s.upgrades === 'object' && !Array.isArray(s.upgrades)) {
        for (const u of PP.UPGRADES) base.upgrades[u.id] = num(s.upgrades[u.id], 0, u.levels.length - 1, 0);
      }
      if (s.best && typeof s.best === 'object' && !Array.isArray(s.best)) {
        for (const id of Object.keys(s.best)) {
          const raw = Number(s.best[id]);
          if (Number.isFinite(raw) && raw >= 1 && raw <= 99) base.best[id] = Math.floor(raw);
        }
      }
    }
    if (base.owned.indexOf(base.bike) < 0) base.owned.push(base.bike);
    // 调试参数（?nosave=1 时不落盘）
    if (Q.has('fish')) base.fish = num(Q.get('fish'), 0, 999999999, 0);
    if (Q.has('stage')) base.stage = num(Q.get('stage'), 0, LAST, 0);
    if (Q.has('bike') && PP.BIKES.some((b) => b.id === Q.get('bike'))) {
      base.bike = Q.get('bike');
      if (base.owned.indexOf(base.bike) < 0) base.owned.push(base.bike);
    }
    if (Q.has('cond')) base.cond = num(Q.get('cond'), 0, 100, 100);
    if (Q.has('champ')) base.champion = true;
    return base;
  }
  Game.persist = function () {
    if (Q.has('nosave')) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(Game.save));
    } catch (e) {
      /* 隐私模式下存不了就算了 */
    }
  };

  Game.stageIndex = function () {
    return Game.stageSel === null ? Game.save.stage : Game.stageSel;
  };
  // 钱不够修车时，能修多少
  Game.patchUp = function () {
    const s = Game.save;
    const cost = Math.ceil((100 - s.cond) * 0.8);
    return s.fish < cost ? s.fish : 0;
  };
  function toast(s) {
    Game.toast = { s: s, t: 3.2 };
  }

  // ---------------------------------------------------------------- 状态切换
  function go(state) {
    Game.state = state;
    Game.paused = false;
    if (state !== 'shop') Game.stageSel = null; // 冠军临时选的关卡只在这一趟车铺里有效
    document.body.classList.remove('racing');
    UI.focus = 0;
    UI.confirmReset = false;
    // 刚换界面时忽略一小会儿按键，免得同一下按键既触发了上一个界面又确认了这个界面。
    // 结算界面锁得久一点：冲线瞬间很多人还在猛按「啄」（空格）。
    UI.lockUntil = performance.now() + (state === 'results' ? 900 : 350);
    if (state === 'title') {
      UI.focusId = 'start';
      A.play('title');
      if (!Game.demo || Game.demo.done) newDemo();
    } else if (state === 'shop') {
      UI.focusId = 'go';
      A.play('shop');
      const s = Game.save;
      if (s.fish < 5 && s.cond < 40) {
        s.cond = 40;
        Game.persist();
        toast('老海看你可怜，免费把车补到了 40%。');
      }
    } else if (state === 'results' || state === 'ending' || state === 'help') {
      A.stop();
      UI.focusId = state === 'results' ? (Game.result.qualify ? 'next' : 'retry') : state === 'ending' ? 'title' : 'back';
    }
  }
  function goShop() {
    go('shop');
  }

  function startRace() {
    const s = Game.save;
    Game.race = Race.create(Game.stageIndex(), s);
    FX.clear();
    Game.autoMem = {};
    Game.paused = false;
    Game.state = 'race';
    document.body.classList.add('racing');
    UI.focus = 0;
    UI.lockUntil = performance.now() + 350;
    A.play('race' + Game.stageIndex());
  }

  function applyResult(res) {
    const s = Game.save;
    const st = Game.race.stage;
    s.fish = Math.max(0, s.fish + res.prize + res.fish + res.bonus - res.fine);
    s.cond = res.cond;
    s.races++;
    if (res.finished) {
      if (res.place === 1) s.wins++;
      if (!s.best[st.id] || res.place < s.best[st.id]) s.best[st.id] = res.place;
    }
    // 只有「正好在打当前这一站」并晋级时才推进进度；冠军重跑旧站不会虚增
    const idx = Game.race.stageIndex;
    if (res.qualify && idx === s.stage) {
      if (st.final) s.champion = true;
      else if (s.stage < LAST) {
        s.stage++;
        Game.stageSel = null;
      }
    }
    s.fish = num(s.fish, 0, 999999999, 0);
    s.cond = num(s.cond, 0, 100, 0);
    Game.persist();
  }

  function endRace() {
    applyResult(Game.race.result);
    Game.result = Game.race.result;
    if (Game.result.qualify) A.win();
    else if (Game.result.finished) A.cash();
    go('results');
  }

  function newDemo() {
    const r = Race.create(0, { bike: 'road', cond: 100, fish: 0, upgrades: { tire: 1, gear: 1, armor: 1 } }, { demo: true });
    r.state = 'run';
    r.count = 0;
    r.racers.forEach((x, i) => {
      x.startDelay = 0;
      x.z = r.tr.startZ + 1100 + i * 520;
      x.x = i % 2 ? 0.5 : -0.5;
      x.speed = 7600;
    });
    r.player.z = r.tr.startZ + 2600;
    r.player.x = 0.42;
    r.player.speed = 8000;
    Game.demo = r;
    Game.demoMem = {};
    FX.clear();
  }

  function togglePause() {
    if (Game.state !== 'race') return;
    Game.paused = !Game.paused;
    document.body.classList.toggle('racing', !Game.paused);
    UI.focus = 0;
    UI.focusId = 'resume';
    A.uiOk();
  }

  // ---------------------------------------------------------------- 各界面的按钮动作
  const handlers = {
    title: function (id) {
      const s = Game.save;
      if (id === 'start') {
        A.uiOk();
        goShop();
      } else if (id === 'help') {
        A.uiOk();
        go('help');
      } else if (id === 'sound') {
        s.sound = !s.sound;
        A.setSound(s.sound);
        A.uiOk();
        Game.persist();
      } else if (id === 'music') {
        s.music = !s.music;
        A.setMusic(s.music);
        A.uiOk();
        Game.persist();
      } else if (id === 'reset') {
        if (!UI.confirmReset) {
          UI.confirmReset = true;
          A.uiMove();
        } else {
          const keep = { sound: s.sound, music: s.music };
          Game.save = Object.assign(fresh(), keep);
          Game.stageSel = null;
          Game.persist();
          A.uiOk();
          go('title');
        }
      } else if (id === 'ending') {
        A.uiOk();
        go('ending');
      }
    },
    help: function (id) {
      if (id === 'back') {
        A.uiOk();
        go('title');
      }
    },
    shop: function (id) {
      const s = Game.save;
      if (id === 'title') {
        A.uiOk();
        go('title');
      } else if (id === 'go') {
        A.uiOk();
        startRace();
      } else if (id === 'tab:bikes' || id === 'tab:up') {
        UI.tab = id === 'tab:bikes' ? 'bikes' : 'up';
        A.uiMove();
      } else if (id === 'repair') {
        const cost = Math.ceil((100 - s.cond) * 0.8);
        const pay = Math.min(s.fish, cost);
        if (cost <= 0 || pay <= 0) return A.uiNo();
        s.fish -= pay;
        s.cond = Math.min(100, s.cond + pay / 0.8);
        A.cash();
        Game.persist();
      } else if (id.indexOf('buy:') === 0) {
        const b = PP.BIKES.find((x) => x.id === id.slice(4));
        if (b && s.fish >= b.price && s.owned.indexOf(b.id) < 0) {
          s.fish -= b.price;
          s.owned.push(b.id);
          s.bike = b.id;
          A.cash();
          Game.persist();
        } else {
          A.uiNo();
        }
      } else if (id.indexOf('equip:') === 0) {
        const bid = id.slice(5);
        if (s.owned.indexOf(bid) >= 0) {
          s.bike = bid;
          A.uiOk();
          Game.persist();
        }
      } else if (id.indexOf('up:') === 0) {
        const u = PP.UPGRADES.find((x) => x.id === id.slice(3));
        const nx = u && u.levels[s.upgrades[u.id] + 1];
        if (nx && s.fish >= nx.price) {
          s.fish -= nx.price;
          s.upgrades[u.id]++;
          A.cash();
          Game.persist();
        } else {
          A.uiNo();
        }
      } else if (id === 'stage:prev' || id === 'stage:next') {
        const idx = Game.stageIndex();
        Game.stageSel = PP.clamp(idx + (id === 'stage:prev' ? -1 : 1), 0, LAST);
        A.uiMove();
      }
    },
    results: function (id) {
      A.uiOk();
      if (id === 'next') {
        if (Game.race.stage.final) go('ending');
        else goShop();
      } else if (id === 'retry') {
        startRace();
      } else if (id === 'shop') {
        goShop();
      }
    },
    ending: function (id) {
      if (id === 'title') {
        A.uiOk();
        go('title');
      }
    },
    race: function (id) {
      if (id === 'back') togglePause();
      else if (id === 'resume') togglePause();
      else if (id === 'retry') startRace();
      else if (id === 'quit') go('title');
    },
  };

  // ---------------------------------------------------------------- 每帧
  const playerInput = {
    get left() { return I.held('left'); },
    get right() { return I.held('right'); },
    get gas() { return I.held('gas'); },
    get brake() { return I.held('brake'); },
    get sprint() { return I.held('sprint'); },
    hit: function (a) { return I.hit(a); },
  };
  const SILENT = { active: false, speed: 0, offroad: false, engine: 0, enginePitch: 0, siren: 0 };

  function audioFrame(race, dt) {
    const p = race.player;
    let e = 0;
    let pitch = 0;
    let sir = 0;
    for (const r of race.rivals) {
      if (r.crash) continue;
      const d = Math.hypot(r.z - p.z, (r.x - p.x) * PP.ROAD);
      const k = PP.sat(1 - d / 1600);
      if (k > e) {
        e = k;
        pitch = r.speed / PP.REF;
      }
    }
    for (const c of race.cops) {
      if (c.siren) sir = Math.max(sir, PP.sat(1 - Math.abs(c.z - p.z) / 5000) * 0.9 + 0.1);
    }
    A.frame({ active: true, speed: p.speed, offroad: Math.abs(p.x) > 1.1 && p.speed > 300, engine: e, enginePitch: pitch, siren: sir });
    // 飞轮滴答声
    Game.tickAcc += (p.speed * dt) / 480;
    let n = 0;
    while (Game.tickAcc >= 1 && n < 3) {
      Game.tickAcc -= 1;
      n++;
      A.tick(0.02 + 0.03 * PP.sat(p.speed / PP.REF));
    }
    if (Game.tickAcc > 4) Game.tickAcc = 0;
  }

  function update(dt) {
    Game.t += dt;
    if (Game.toast) {
      Game.toast.t -= dt;
      if (Game.toast.t <= 0) Game.toast = null;
    }
    for (const e of I.events) {
      if (e.code === 'KeyM') {
        const s = Game.save;
        s.sound = !s.sound;
        A.setSound(s.sound);
        Game.persist();
        toast(s.sound ? '声音：开' : '声音：关');
      } else if (e.code === 'KeyP' && Game.state === 'race') {
        togglePause();
      }
    }
    if (I.any) A.init();

    switch (Game.state) {
      case 'title': {
        Race.setFrameDt(dt);
        Race.update(Game.demo, dt, Race.autopilot(Game.demo, dt, Game.demoMem));
        FX.update(dt);
        if (Game.demo.done) newDemo();
        A.frame(SILENT);
        break;
      }
      case 'race': {
        const race = Game.race;
        if (!Game.paused) {
          for (let i = 0; i < Game.fast; i++) {
            Race.setFrameDt(dt);
            Race.update(race, dt, Game.auto ? Race.autopilot(race, dt, Game.autoMem) : playerInput);
            FX.update(dt);
          }
          audioFrame(race, dt * Game.fast);
          if (race.done) endRace();
        } else {
          A.frame(SILENT);
        }
        break;
      }
      default:
        FX.update(dt);
        A.frame(SILENT);
    }
  }

  function render() {
    const ctx = Game.ctx;
    ctx.setTransform(Game.scale, 0, 0, Game.scale, 0, 0);
    UI.begin();
    UI.handler = handlers[Game.state] || null;
    switch (Game.state) {
      case 'title':
        Race.draw(ctx, Game.demo);
        UI.title(ctx, Game);
        break;
      case 'help':
        UI.help(ctx, Game);
        break;
      case 'shop':
        UI.shop(ctx, Game);
        break;
      case 'race':
        Race.draw(ctx, Game.race);
        Race.drawTags(ctx, Game.race);
        FX.draw(ctx);
        PP.HUD.draw(ctx, Game.race, Game.save);
        if (Game.paused) UI.pause(ctx, Game);
        break;
      case 'results':
        UI.results(ctx, Game);
        FX.draw(ctx);
        break;
      case 'ending':
        UI.ending(ctx, Game);
        break;
    }
    if (Game.toast) {
      const a = Math.min(1, Game.toast.t * 2);
      ctx.globalAlpha = a;
      ctx.font = '900 22px ' + PP.FONT;
      const w = ctx.measureText(Game.toast.s).width + 44;
      PP.G.rr(ctx, PP.W / 2 - w / 2, 6, w, 40, 20);
      PP.G.fill(ctx, 'rgba(0,0,0,0.78)');
      PP.G.text(ctx, Game.toast.s, PP.W / 2, 27, 22, '#ffe14d');
      ctx.globalAlpha = 1;
    }
    UI.finish(I.events);
  }

  // ---------------------------------------------------------------- 画布与启动
  function resize() {
    const cv = Game.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const k = Math.min(window.innerWidth / PP.W, window.innerHeight / PP.H);
    cv.style.width = Math.floor(PP.W * k) + 'px';
    cv.style.height = Math.floor(PP.H * k) + 'px';
    const s = Math.max(1, Math.min(2, k * dpr));
    cv.width = Math.round(PP.W * s);
    cv.height = Math.round(PP.H * s);
    Game.scale = s;
  }

  function pointerPos(e) {
    const r = Game.canvas.getBoundingClientRect();
    UI.pointer.x = ((e.clientX - r.left) / r.width) * PP.W;
    UI.pointer.y = ((e.clientY - r.top) / r.height) * PP.H;
  }

  let last = 0;
  let failed = false;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (!(dt > 0)) dt = 0;
    if (dt > 0.05) dt = 0.05;
    if (failed) return;
    try {
      update(dt);
      render();
    } catch (err) {
      failed = true;
      console.error(err);
      const ctx = Game.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#1b1b1b';
      ctx.fillRect(0, 0, Game.canvas.width, Game.canvas.height);
      ctx.fillStyle = '#ff6b6b';
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('出错了：' + (err && err.message ? err.message : err), 20, 40);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('按 R 清空存档并重新开始，或直接刷新页面。', 20, 70);
    }
    I.endFrame();
  }

  function bootOnce() {
    const cv = (Game.canvas = document.getElementById('game'));
    Game.ctx = cv.getContext('2d');
    // 触屏设备：HUD 的下方两块面板要让位给虚拟按键
    PP.touch = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    Game.save = load();
    A.on = Game.save.sound;
    A.musicOn = Game.save.music;
    resize();
    window.addEventListener('resize', resize);
    cv.addEventListener('pointermove', function (e) {
      pointerPos(e);
      UI.moved = true;
    });
    cv.addEventListener('pointerdown', function (e) {
      pointerPos(e);
      UI.clicked = true;
      I.any = true;
      A.init();
    });
    I.bindTouch();
    go('title');
    last = performance.now();
    requestAnimationFrame(frame);
  }

  function wipeSave() {
    try {
      localStorage.removeItem(KEY);
    } catch (e) {
      /* 存不了就算了 */
    }
  }

  function boot() {
    try {
      bootOnce();
    } catch (err) {
      // 启动失败：多半是存档有问题。清掉存档再试一次
      console.error(err);
      wipeSave();
      try {
        bootOnce();
      } catch (err2) {
        console.error(err2);
        const box = document.createElement('div');
        box.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font:18px sans-serif;text-align:center;padding:24px';
        box.textContent = '游戏没能启动：' + (err2 && err2.message ? err2.message : err2) + '。请刷新页面重试。';
        document.body.appendChild(box);
      }
    }
    // 出错画面上按 R：清空存档重新开始
    window.addEventListener('keydown', function (e) {
      if (failed && e.code === 'KeyR') {
        wipeSave();
        location.reload();
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  // 调试 / 自动化测试用的钩子
  PP.debug = {
    state: function () {
      const r = Game.race;
      const p = r && r.player;
      return {
        state: Game.state, paused: Game.paused, t: +Game.t.toFixed(2),
        save: Game.save,
        race: r && {
          state: r.state, t: +r.t.toFixed(2), done: r.done, fish: r.fish, bonus: r.bonus,
          z: Math.round(p.z), finishZ: r.tr.finishZ, x: +p.x.toFixed(2), speed: Math.round(p.speed),
          stamina: Math.round(p.stamina), cond: Math.round(p.cond), crash: p.crash ? p.crash.kind : null,
          place: Race.place(r), result: r.result,
        },
      };
    },
    // 让比赛立刻以指定名次冲线（只用于自动化测试）
    finish: function (place) {
      const r = Game.race;
      if (!r || r.state !== 'run') return;
      r.rivals.forEach(function (x, i) {
        x.finished = i < place - 1;
        x.finishT = x.finished ? r.t - 0.1 : 0;
        x.z = x.finished ? r.tr.finishZ + 200 : r.player.z - 800;
      });
      r.player.z = r.tr.finishZ;
    },
    // 让比赛立刻以「被交警拦下」结束（只用于自动化测试）
    bust: function () {
      const r = Game.race;
      if (!r || r.state !== 'run') return;
      r.state = 'over';
      r.overT = 0.3;
      r.reason = 'busted';
    },
  };
})();
