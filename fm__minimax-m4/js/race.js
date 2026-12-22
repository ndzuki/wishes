/* 鹈鹕飙车 —— 一场比赛的全部规则：骑行、对手 AI、车流、啄踢、交警、道具、摔车 */
(function () {
  'use strict';
  const PP = window.PP;
  const G = PP.G;
  const SC = PP.Scenery;
  const RD = PP.Riders;
  const Road = PP.Road;
  const FX = PP.FX;
  const A = PP.Audio;
  const Race = (PP.Race = {});

  // 车辆外形 → 碰撞尺寸（w: 半宽，单位是半路宽；len: 半长，世界单位）
  const CAR = {
    taxiR: { w: 0.29, len: 230, big: false }, vanR: { w: 0.31, len: 280, big: false }, truckR: { w: 0.345, len: 340, big: true },
    busR: { w: 0.33, len: 380, big: true }, buggyR: { w: 0.325, len: 230, big: false },
    carF: { w: 0.29, len: 230, big: false }, truckF: { w: 0.345, len: 340, big: true }, buggyF: { w: 0.325, len: 230, big: false },
  };
  const SAME = ['taxiR', 'vanR', 'truckR', 'busR', 'buggyR'];
  const ONC = ['carF', 'truckF', 'buggyF'];
  const LIMIT = 60 / PP.KMH; // 限速 60 km/h
  const DRIFT = 3.0e-9; // 弯道把车往外甩的力度（乘以弯度与速度的平方）
  const VEH_COL = {
    gull: ['#e84a3c'], duck: ['#ffd166'], parrot: ['#ff7b00'], penguin: ['#3a86ff'],
    flamingo: ['#ff5d8f', '#ffc2d1'], ostrich: ['#7b2cbf'], owl: ['#0b7285'], crow: ['#111111', '#e63946'],
  };
  const BODY_COL = {
    gull: '#f8f9fa', duck: '#a98467', parrot: '#2ecc71', penguin: '#3a3f5c',
    flamingo: '#ff8fab', ostrich: '#5a4a3c', owl: '#a1887f', crow: '#343a40', heron: '#e9ecef',
  };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const clamp = PP.clamp;
  const TMP = { x: 0, y: 0, k: 0 };

  function makeRacer(o) {
    return Object.assign(
      {
        isRacer: true, z: 0, x: 0, vx: 0, speed: 0, lean: 0, pedal: 0, look: 0.4, t: 0,
        maxStamina: 100, stamina: 100, cond: 100, top: 8000, accel: 5000, grip: 1, tough: 1, offroad: 0.45,
        guard: 0, dmgMul: 1, attack: null, hurt: 0, crash: null, finished: false, finishT: 0, bubble: null,
        drawS: 1.5, st: { pedal: 0, lean: 0, look: 0.4, attack: null, hurt: 0, t: 0 },
      },
      o
    );
  }

  function segAt(tr, z) {
    return tr.segs[clamp(Math.floor(z / PP.SEG), 0, tr.segs.length - 1)];
  }

  // ================================================================ 创建一场比赛
  Race.create = function (stageIndex, save, opts) {
    opts = opts || {};
    const stage = PP.STAGES[stageIndex];
    const tr = Road.build(stage, stageIndex);
    const bike = PP.BIKES.find((b) => b.id === save.bike) || PP.BIKES[0];
    const up = save.upgrades || {};
    const grip = bike.grip + PP.UPGRADES[0].levels[up.tire || 0].grip;
    const accel = bike.accel * (1 + PP.UPGRADES[1].levels[up.gear || 0].accel);
    const guard = PP.UPGRADES[2].levels[up.armor || 0].guard;
    const player = makeRacer({
      isPlayer: true, name: '大嘴', x: 0.42,
      top: bike.top, accel: accel, grip: grip, tough: bike.tough, offroad: bike.offroad, guard: guard,
      cond: save.cond === undefined ? 100 : save.cond, bikeColor: bike.color, drawS: 400 / 240,
      winded: false,
    });
    const race = {
      tr: tr, stage: stage, stageIndex: stageIndex, player: player,
      racers: [player], rivals: [], cars: [], cops: [],
      pickups: tr.pickups.map((p) => Object.assign({}, p)),
      gulls: tr.gulls.map((g) => ({ z: g.z, ph: g.ph, dir: g.dir, scared: 0, gone: false, x: Math.sin(g.ph) * 1.25, h: 120 })),
      state: 'count', t: 0, count: 3.2, lastBeep: 4, goT: 0, finishT: 0, overT: 0, done: false, result: null,
      fish: 0, bonus: 0, fine: 0, bellT: 0, bellCd: 0, msg: null, saveFish: save.fish || 0, copWarn: 0, bumpCd: 0, honkCd: 0,
      stats: { hits: 0, kos: 0, crashes: 0, nearMiss: 0, topSpeed: 0, crashKinds: {}, crashLog: [] },
      nextSame: tr.startZ + 7000 + Math.random() * 6000,
      nextOnc: tr.startZ + 12000 + Math.random() * 8000,
      demo: !!opts.demo,
    };

    const list = stage.rivals.map((id) => ({ id: id, def: PP.RIVALS[id] })).sort((a, b) => b.def.speed - a.def.speed);
    let slot = 0;
    for (const it of list) {
      const row = Math.floor(slot / 2);
      const col = slot % 2;
      const r = makeRacer({
        id: it.id, def: it.def, name: it.def.name,
        spec: { species: it.def.species, bike: it.def.bike, veh: VEH_COL[it.id][0], veh2: VEH_COL[it.id][1] },
        top: stage.par * it.def.speed, accel: 5200, maxStamina: it.def.hp, stamina: it.def.hp,
        dmgMul: it.def.dmg || 1, aggro: it.def.aggro, laneX: 0.5,
        atkCd: 2.5 + Math.random() * 3, startDelay: Math.random() * 0.4, seed: Math.random() * 100,
        z: tr.startZ - 260 - row * 300, x: col === 0 ? -0.42 : 0.42,
      });
      race.racers.push(r);
      race.rivals.push(r);
      slot++;
    }
    player.z = tr.startZ - 260 - Math.floor(slot / 2) * 300;
    player.x = slot % 2 === 0 ? -0.42 : 0.42;
    for (const c of tr.cops) {
      race.cops.push(makeRacer({
        isCop: true, name: '鹭鸶交警', spec: { species: 'heron', bike: 'police', veh: '#f8f9fa' },
        z: c.z, x: c.x, top: 15600 + stageIndex * 500, accel: 7000, maxStamina: 110, stamina: 110,
        state: 'patrol', chaseT: 0, bust: 0, laneX: c.x, seed: Math.random() * 100,
      }));
    }
    return race;
  };

  function say(r, s) {
    r.bubble = { s: s, t: 1.7 };
  }
  function msg(race, s, col, dur) {
    race.msg = { s: s, c: col || '#ffffff', t: dur || 1.6, life: dur || 1.6 };
  }

  // ================================================================ 主更新
  Race.update = function (race, dt, inp) {
    race.t += dt;
    race.tr.time = race.t;
    const p = race.player;
    if (race.msg) {
      race.msg.t -= dt;
      if (race.msg.t <= 0) race.msg = null;
    }
    if (race.bellT > 0) race.bellT -= dt;
    if (race.bellCd > 0) race.bellCd -= dt;
    if (race.bumpCd > 0) race.bumpCd -= dt;
    if (race.honkCd > 0) race.honkCd -= dt;
    if (race.goT > 0) race.goT -= dt;
    if (race.copWarn > 0) race.copWarn -= dt;

    if (race.state === 'count') {
      race.count -= dt;
      const n = Math.ceil(race.count);
      if (n !== race.lastBeep && n >= 1 && n <= 3) {
        race.lastBeep = n;
        A.count(false);
      }
      if (race.count <= 0) {
        race.state = 'run';
        race.goT = 1.3;
        A.count(true);
      }
      for (const r of race.racers) r.t += dt;
      return;
    }

    updatePlayer(race, p, dt, inp);
    for (const r of race.rivals) updateRival(race, r, dt);
    for (const c of race.cops) updateCop(race, c, dt);
    updateCars(race, dt);
    updateGulls(race, dt);
    updatePickups(race, dt);
    collideRacers(race);
    collideScenery(race, p);
    if (p.speed > race.stats.topSpeed) race.stats.topSpeed = p.speed;

    // 冲线
    if (race.state === 'run') {
      if (!p.finished && p.z >= race.tr.finishZ) {
        p.finished = true;
        p.finishT = race.t;
        race.state = 'finish';
        race.finishT = 3.4;
        const place = 1 + race.rivals.filter((r) => r.finished && r.finishT <= p.finishT).length;
        race.place = place;
        msg(race, PP.TXT.finish + ' 第 ' + place + ' 名', '#ffe14d', 3);
        A.finish();
      } else if (p.cond <= 0) {
        p.cond = 0;
        race.state = 'over';
        race.overT = 2.4;
        race.reason = 'wrecked';
        msg(race, PP.TXT.wrecked + '……', '#ff6b6b', 2.4);
        if (!p.crash) startCrash(race, p, 'wreck', 99);
      }
    } else if (race.state === 'finish') {
      race.finishT -= dt;
      if (race.finishT <= 0) finishRace(race, 'finish');
    } else if (race.state === 'over') {
      race.overT -= dt;
      if (race.overT <= 0) finishRace(race, race.reason);
    }
    // 对手冲线
    for (const r of race.rivals) {
      if (!r.finished && r.z >= race.tr.finishZ) {
        r.finished = true;
        r.finishT = race.t;
      }
    }
  };

  function finishRace(race, reason) {
    if (race.done) return;
    race.done = true;
    const p = race.player;
    const order = race.racers.slice().sort((a, b) => {
      if (a.finished && b.finished) return a.finishT - b.finishT;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.z - a.z;
    });
    const place = order.indexOf(p) + 1;
    const stage = race.stage;
    let prize = 0;
    if (p.finished) prize = Math.round(PP.PRIZES[place - 1] * stage.prizeMul);
    const have = race.saveFish + race.fish + race.bonus + prize;
    let fine = 0;
    if (reason === 'busted') fine = Math.min(have, 60 + race.stageIndex * 40);
    race.result = {
      reason: reason, finished: p.finished, place: place, total: race.racers.length,
      qualify: p.finished && place <= stage.qualify,
      prize: prize, fish: race.fish, bonus: race.bonus, fine: fine,
      time: p.finished ? p.finishT : race.t, cond: Math.max(0, Math.round(p.cond)),
      order: order.map((r) => ({ name: r.name, finished: r.finished, isPlayer: !!r.isPlayer })),
      stats: race.stats,
    };
  }

  // ================================================================ 玩家
  function updatePlayer(race, p, dt, inp) {
    p.t += dt;
    if (p.hurt > 0) p.hurt = Math.max(0, p.hurt - dt * 3.2);
    if (p.crash) {
      updateCrash(race, p, dt);
      return;
    }
    if (race.state !== 'run') {
      // 冲线后自动收车（慢慢滑行）
      p.speed = PP.approach(p.speed, 2400, 4200 * dt);
      p.z += p.speed * dt;
      p.pedal += p.speed * 0.0017 * dt;
      p.lean = PP.approach(p.lean, 0, 5 * dt);
      return;
    }
    const steer = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    if (p.winded && p.stamina >= 30) p.winded = false;
    const sprint = inp.sprint && !p.winded && p.stamina > 1 && p.speed > 1500;
    let top = p.top * (0.7 + 0.3 * Math.min(1, p.cond / 45));
    if (sprint) top *= 1.2;
    const off = Math.abs(p.x) > 1.1;
    if (off) top = Math.min(top, p.top * p.offroad + (sprint ? 500 : 0));
    if (inp.gas) {
      if (p.speed < top) p.speed = Math.min(top, p.speed + p.accel * (1 - 0.7 * (p.speed / top)) * dt);
    } else {
      p.speed = Math.max(0, p.speed - 1500 * dt);
    }
    if (inp.brake) p.speed = Math.max(0, p.speed - 9500 * dt);
    if (p.speed > top) p.speed = Math.max(top, p.speed - 6500 * dt);
    if (sprint) {
      p.stamina = Math.max(0, p.stamina - 13 * dt);
      if (p.stamina <= 0) p.winded = true;
    } else {
      p.stamina = Math.min(p.maxStamina, p.stamina + 3.2 * dt);
    }
    p.sprinting = sprint;

    // 转向
    const sp = p.speed / PP.REF;
    p.x += steer * 2.2 * Math.min(1, sp * 2.4) * dt;
    p.x += p.vx * dt;
    p.vx *= Math.exp(-5 * dt);
    const seg = segAt(race.tr, p.z);
    p.x -= (seg.curve * DRIFT * p.speed * p.speed * dt) / p.grip;
    if (seg.water && p.x < -(seg.shore - 0.12)) {
      crashPlayer(race, p, 'water');
      return;
    }
    p.x = clamp(p.x, -3.4, 3.4);
    p.lean = PP.approach(p.lean, steer * 0.85 * Math.min(1, sp * 2), 7 * dt);
    p.pedal += p.speed * 0.0017 * dt;
    p.z += p.speed * dt;

    // 沙地扬尘 / 冲刺
    if (off && p.speed > 800 && Math.random() < dt * 30) {
      if (Road.locate(race.tr, p.z, p.x, TMP)) FX.dust(TMP.x, TMP.y, 1, 'rgba(214,190,140,0.75)', 1.3);
    }

    // 头朝哪边：旁边有人就盯着他
    let near = null;
    let nd = 1e9;
    for (const o of race.racers) {
      if (o === p) continue;
      const dz = o.z - p.z;
      const dx = o.x - p.x;
      if (dz > -300 && dz < 1100 && Math.abs(dx) < 1.0 && Math.abs(dz) < nd) {
        nd = Math.abs(dz);
        near = o;
      }
    }
    const wantLook = near ? (near.x > p.x ? 0.9 : -0.9) : 0.35 + Math.sin(p.t * 0.8) * 0.3;
    p.look = PP.turnToward(p.look, wantLook, 5 * dt);

    // 出招
    if (!p.attack) {
      if (inp.hit('peck')) startAttack(race, p, 'peck', chooseSide(race, p, steer));
      else if (inp.hit('kick')) startAttack(race, p, 'kick', chooseSide(race, p, steer));
      if (inp.hit('bell')) ringBell(race, p);
    }
    if (p.attack) stepAttack(race, p, dt);
  }

  function chooseSide(race, p, steer) {
    let best = null;
    let bd = 1e9;
    for (const o of race.racers.concat(race.cops)) {
      if (o === p || o.crash) continue;
      const dz = Math.abs(o.z - p.z);
      const dx = o.x - p.x;
      if (dz < 260 && Math.abs(dx) > 0.03 && Math.abs(dx) < 1.0 && Math.abs(dx) < bd) {
        bd = Math.abs(dx);
        best = o;
      }
    }
    if (best) return best.x > p.x ? 1 : -1;
    if (steer) return steer;
    return p.x > 0 ? -1 : 1;
  }

  function startAttack(race, r, type, side) {
    const dur = type === 'peck' ? (r.isPlayer ? 0.42 : 0.5) : r.isPlayer ? 0.56 : 0.62;
    r.attack = { type: type, side: side, t: 0, dur: dur, hitAt: dur * 0.34, done: false };
    r.look = side * 0.95;
    if (r.isPlayer) {
      const cost = type === 'peck' ? 2.5 : 5;
      r.stamina = Math.max(0, r.stamina - cost);
    }
  }

  function stepAttack(race, r, dt) {
    const a = r.attack;
    a.t += dt;
    if (!a.done && a.t >= a.hitAt) {
      a.done = true;
      resolveAttack(race, r, a.type, a.side);
    }
    if (a.t >= a.dur) r.attack = null;
  }

  function resolveAttack(race, att, type, side) {
    const rx = type === 'peck' ? (att.isPlayer ? 0.68 : 0.6) : att.isPlayer ? 0.92 : 0.82;
    const rz = type === 'peck' ? 210 : 250;
    let best = null;
    let bd = 1e9;
    const scan = (t) => {
      if (t === att || t.crash || t.finished) return;
      const dz = t.z - att.z;
      const dx = (t.x - att.x) * side;
      if (Math.abs(dz) < rz && dx > 0.03 && dx < rx && dx < bd) {
        best = t;
        bd = dx;
      }
    };
    race.racers.forEach(scan);
    race.cops.forEach(scan);
    if (!best) {
      if (att.isPlayer) A.whoosh(type);
      return false;
    }
    let base = type === 'peck' ? 14 : 24;
    if (!att.isPlayer) base = type === 'peck' ? 10 : 17;
    applyHit(race, best, att, base * (att.dmgMul || 1), type, side);
    return true;
  }

  function applyHit(race, tgt, att, dmg, type, side) {
    const p = race.player;
    if (tgt.guard) dmg *= 1 - tgt.guard;
    tgt.stamina -= dmg;
    tgt.vx += side * (type === 'peck' ? 1.5 : 2.9);
    tgt.speed *= type === 'peck' ? 0.94 : 0.84;
    tgt.hurt = 1;
    const col = tgt.isPlayer ? '#ffffff' : BODY_COL[tgt.spec.species];
    if (Road.locate(race.tr, tgt.z, tgt.x, TMP, 420)) FX.feathers(TMP.x, TMP.y, type === 'peck' ? 7 : 13, col, clamp(TMP.k * 1.6, 0.3, 2.2));
    if (tgt === p) {
      A.hurt(type);
      FX.shake = type === 'peck' ? 8 : 13;
      if (att.def && Math.random() < 0.6) say(att, pick(att.def.taunt));
    } else if (att === p) {
      A.hit(type);
      FX.shake = Math.max(FX.shake, 5);
      race.stats.hits++;
      if (Road.locate(race.tr, tgt.z, tgt.x, TMP, 560)) {
        FX.text(type === 'peck' ? pick(PP.TXT.hit) : pick(PP.TXT.kickHit), TMP.x, TMP.y - 20, '#ffe14d', 28);
      }
      if (tgt.isCop) startChase(race, tgt);
    } else if (Math.abs(tgt.z - p.z) < 2500) {
      A.hitQuiet();
    }
    if (tgt.stamina <= 0) knockOut(race, tgt, att);
    else if (tgt.def && !tgt.isCop && tgt !== p) say(tgt, pick(tgt.def.hurt));
  }

  function knockOut(race, tgt, att) {
    const p = race.player;
    tgt.stamina = 0;
    startCrash(race, tgt, 'ko');
    if (tgt === p) {
      msg(race, '被打下车了！', '#ff6b6b', 1.6);
    } else if (tgt.isCop) {
      msg(race, PP.TXT.copDown + ' +15', '#ffe14d', 2);
      race.bonus += 15;
      tgt.state = 'down';
      tgt.siren = false;
    } else {
      say(tgt, '啊——！');
      // 被击倒的对手会掉鱼
      for (let i = 0; i < 3; i++) {
        race.pickups.push({
          z: tgt.z + 520 + i * 280, x: clamp(tgt.x + (i - 1) * 0.28, -0.9, 0.9), kind: 'fish', taken: false, dropped: true,
        });
      }
      if (att === p) {
        race.stats.kos++;
        msg(race, '击倒 ' + tgt.name + '！', '#ffe14d', 1.6);
      }
    }
  }

  // ================================================================ 摔车
  function startCrash(race, r, kind, dur) {
    r.crash = { t: 0, dur: dur || (r.isPlayer ? 2.3 : 3.0), kind: kind };
    r.attack = null;
    r.sprinting = false;
    if (Road.locate(race.tr, r.z, r.x, TMP, 300)) {
      FX.feathers(TMP.x, TMP.y, 16, r.isPlayer ? '#ffffff' : BODY_COL[r.spec.species], clamp(TMP.k * 1.6, 0.3, 2.2));
      FX.stars(TMP.x, TMP.y, 5);
    }
  }

  function crashPlayer(race, p, kind, extra) {
    let dmg = 3;
    if (kind === 'car') dmg = Math.min(16, 8 + (extra || 0) * 0.0006);
    else if (kind === 'obj') dmg = 8;
    else if (kind === 'water') dmg = 5;
    p.cond -= dmg / p.tough;
    race.stats.crashes++;
    race.stats.crashKinds[kind] = (race.stats.crashKinds[kind] || 0) + 1;
    if (race.stats.crashLog) race.stats.crashLog.push({ t: +race.t.toFixed(1), kind: kind, x: +p.x.toFixed(2), v: Math.round(p.speed), extra: Math.round(extra || 0) });
    startCrash(race, p, kind);
    A.crash();
    FX.shake = 20;
    if (kind === 'water') {
      if (Road.locate(race.tr, p.z, p.x, TMP)) FX.splash(TMP.x, TMP.y, 26);
      msg(race, '冲进海里了！', '#7fd1e8', 1.6);
    } else if (kind === 'car') {
      msg(race, '撞车！', '#ff6b6b', 1.4);
    } else if (kind === 'obj') {
      msg(race, '撞上了！', '#ff6b6b', 1.4);
    }
  }

  function updateCrash(race, r, dt) {
    const c = r.crash;
    c.t += dt;
    r.speed = Math.max(0, r.speed - 9000 * dt);
    r.z += r.speed * dt;
    r.x += r.vx * dt;
    r.vx *= Math.exp(-3 * dt);
    const seg = segAt(race.tr, r.z);
    const lim = seg.water ? -(seg.shore - 0.3) : -3.2;
    r.x = clamp(r.x, lim, 3.2);
    if (c.kind === 'water' && Math.random() < dt * 20 && Road.locate(race.tr, r.z, r.x, TMP)) FX.splash(TMP.x, TMP.y, 2);
    if (c.t >= c.dur) {
      r.crash = null;
      r.stamina = Math.max(r.stamina, r.maxStamina * 0.65);
      r.speed = 0;
      r.vx = 0;
      if (Math.abs(r.x) > 0.85 || (seg.water && r.x < -(seg.shore - 0.6))) r.x = r.x > 0 ? 0.8 : -0.8;
    }
  }

  // ================================================================ 对手 AI
  function updateRival(race, r, dt) {
    r.t += dt;
    if (r.hurt > 0) r.hurt = Math.max(0, r.hurt - dt * 3.2);
    if (r.bubble) {
      r.bubble.t -= dt;
      if (r.bubble.t <= 0) r.bubble = null;
    }
    if (r.crash) {
      updateCrash(race, r, dt);
      return;
    }
    if (race.t < r.startDelay) return;
    const p = race.player;
    const tr = race.tr;
    const gap = p.z - r.z;
    let top = r.top * (1 + clamp(gap / 14000, -0.09, 0.09));
    if (r.finished) top = 2500;
    if (r.recover > 0) {
      r.recover -= dt;
      top *= 0.82;
    }

    // 想走哪条线
    let tx = r.laneX + Math.sin(r.t * (r.def.erratic ? 1.3 : 0.5) + r.seed) * (r.def.erratic ? 0.5 : 0.12);
    let blocked = false;
    const look = 700 + r.speed * 0.55;
    for (const c of race.cars) {
      const dz = c.z - r.z;
      if (dz < -120 || dz > look) continue;
      if (r.speed - c.v <= 0) continue;
      if (Math.abs(c.x - r.x) < c.w + 0.36) {
        tx = r.x <= c.x ? c.x - c.w - 0.46 : c.x + c.w + 0.46;
        blocked = true;
        if (dz < 520) top = Math.min(top, Math.max(0, c.v) + 1800);
      }
    }
    if (!blocked) {
      for (const o of race.racers) {
        if (o === r || o.crash) continue;
        const dz = o.z - r.z;
        if (dz > 0 && dz < 620 && Math.abs(o.x - r.x) < 0.34 && o.speed < r.speed) {
          const left = o.x - 0.5;
          const right = o.x + 0.5;
          tx = left < -0.9 ? right : right > 0.9 ? left : r.x >= o.x ? right : left;
          break;
        }
      }
    }
    // 好斗的会贴到玩家身边
    if (!blocked && r.aggro > 0.5 && !p.crash && !p.finished && Math.abs(gap) < 520 && Math.abs(p.x - r.x) < 1.2 && !r.finished) {
      const want = p.x + (r.x > p.x ? 0.42 : -0.42);
      if (Math.abs(want) < 0.95) tx = want;
    }
    tx = clamp(tx, -1.15, 1.15);

    // 转向
    r.vx = PP.approach(r.vx, clamp((tx - r.x) * 5, -1.8, 1.8), 10 * dt);
    r.x += r.vx * dt;
    const seg = segAt(tr, r.z);
    r.x -= seg.curve * DRIFT * r.speed * r.speed * 0.6 * dt;
    r.x = clamp(r.x, -1.3, 1.3);
    r.lean = PP.approach(r.lean, clamp(r.vx * 0.6, -1, 1), 6 * dt);
    r.speed = PP.approach(r.speed, top, (r.speed < top ? r.accel : 6500) * dt);
    r.pedal += r.speed * 0.0012 * dt;
    r.z += r.speed * dt;

    // 盯人
    let lookT = 0.5 + Math.sin(r.t * 0.7 + r.seed) * 0.3;
    if (Math.abs(gap) < 900 && Math.abs(p.x - r.x) < 1.3) lookT = p.x > r.x ? 0.9 : -0.9;
    r.look = PP.turnToward(r.look, lookT, 4 * dt);

    // 出招
    r.atkCd -= dt;
    if (!r.attack && r.atkCd <= 0 && !r.finished) {
      let tg = null;
      let tdx = 0;
      for (const o of race.racers) {
        if (o === r || o.crash || o.finished) continue;
        const dz = o.z - r.z;
        const dx = o.x - r.x;
        if (Math.abs(dz) < 190 && Math.abs(dx) > 0.12 && Math.abs(dx) < 0.72) {
          if (!tg || Math.abs(dx) < Math.abs(tdx) || o === p) {
            tg = o;
            tdx = dx;
          }
        }
      }
      if (tg && Math.random() < (r.aggro * 1.1 + (tg === p ? 0.35 : 0)) * dt) {
        startAttack(race, r, r.def.kicker && Math.random() < 0.6 ? 'kick' : 'peck', tdx > 0 ? 1 : -1);
        r.atkCd = (1.3 + Math.random() * 1.6) / (0.5 + r.aggro);
        if (tg === p && Math.random() < 0.5) say(r, pick(r.def.taunt));
      }
    }
    if (r.attack) stepAttack(race, r, dt);
  }

  // ================================================================ 交警
  function startChase(race, c) {
    if (c.state !== 'patrol' || c.crash) return;
    c.state = 'chase';
    c.chaseT = 0;
    c.bust = 0;
    c.siren = true;
    msg(race, PP.TXT.copChase, '#ff6b6b', 2);
    A.siren(true);
  }

  function updateCop(race, c, dt) {
    const p = race.player;
    c.t += dt;
    if (c.hurt > 0) c.hurt = Math.max(0, c.hurt - dt * 3.2);
    if (c.crash) {
      updateCrash(race, c, dt);
      if (!c.crash && c.state === 'down') {
        c.state = 'patrol';
        c.stamina = c.maxStamina;
        c.recover = 6;
      }
      return;
    }
    const dz = p.z - c.z;
    let top = race.stage.par * 0.36;
    let tx = c.laneX;
    if (c.recover > 0) c.recover -= dt;
    if (c.state === 'chase') {
      c.chaseT += dt;
      top = clamp(Math.max(p.speed * 1.12, 9000), 0, c.top);
      tx = p.x;
      if (c.chaseT > 22 || dz > 5200) {
        c.state = 'patrol';
        c.siren = false;
        c.bust = 0;
        A.siren(false);
        msg(race, '甩掉交警了！+10', '#ffe14d', 2);
        race.bonus += 10;
      }
      // 逮捕进度
      if (Math.abs(dz) < 240 && Math.abs(p.x - c.x) < 0.52 && !p.crash) {
        c.bust += dt / (p.speed < p.top * 0.45 ? 1.1 : 2.4);
        p.speed *= Math.exp(-0.9 * dt);
        if (c.bust >= 1 && race.state === 'run') {
          race.state = 'over';
          race.overT = 2.4;
          race.reason = 'busted';
          msg(race, PP.TXT.copBust, '#ff6b6b', 2.4);
          A.siren(false);
          A.lose();
        }
      } else {
        c.bust = Math.max(0, c.bust - dt / 3);
      }
      // 拦停后撞一下
      if (dz < -60 && dz > -260 && Math.abs(p.x - c.x) < 0.5 && p.speed > c.speed) {
        p.speed = c.speed;
      }
    } else if (c.state === 'patrol') {
      // 玩家超速掠过 → 追
      if (!p.finished && race.state === 'run' && !p.crash && dz > 0 && dz < 400 && p.speed > LIMIT && Math.abs(p.x - c.x) < 1.7) {
        startChase(race, c);
      }
      // 看见前面有人摔车 → 追
      if (p.crash && dz > 0 && dz < 3200) startChase(race, c);
    }
    // 躲车（交警开车比较莽）
    const look = 600 + c.speed * 0.4;
    for (const car of race.cars) {
      const d = car.z - c.z;
      if (d < -120 || d > look || c.speed - car.v <= 0) continue;
      if (Math.abs(car.x - c.x) < car.w + 0.34) tx = c.x <= car.x ? car.x - car.w - 0.46 : car.x + car.w + 0.46;
    }
    c.vx = PP.approach(c.vx, clamp((tx - c.x) * 4, c.state === 'chase' ? -2.2 : -1.2, c.state === 'chase' ? 2.2 : 1.2), 8 * dt);
    c.x = clamp(c.x + c.vx * dt, -1.25, 1.25);
    c.lean = PP.approach(c.lean, clamp(c.vx * 0.6, -1, 1), 6 * dt);
    c.speed = PP.approach(c.speed, top, (c.speed < top ? c.accel : 5000) * dt);
    c.pedal += c.speed * 0.0012 * dt;
    c.z += c.speed * dt;
    c.look = PP.turnToward(c.look, c.state === 'chase' ? (p.x > c.x ? 0.9 : -0.9) : 0.5, 4 * dt);
    // 警告牌：前面有巡逻的交警（dz = 玩家位置 − 交警位置，为负说明交警在前面）
    if (c.state === 'patrol' && dz < -300 && dz > -4200) race.copWarn = 0.3;
    // 玩家撞上交警
    if (Math.abs(dz) < 130 && Math.abs(p.x - c.x) < 0.27 && !p.crash) {
      const push = (0.27 - Math.abs(p.x - c.x)) * 0.5 * (p.x >= c.x ? 1 : -1);
      p.x += push;
      c.x -= push;
      p.vx += push * 6;
      if (dz > 0 && p.speed > c.speed) p.speed = c.speed + (p.speed - c.speed) * 0.4;
      if (race.bumpCd <= 0) {
        A.bump();
        race.bumpCd = 0.4;
      }
      startChase(race, c);
    }
  }

  // ================================================================ 车流
  function updateCars(race, dt) {
    const p = race.player;
    const st = race.stage;
    const horizon = p.z + PP.DRAW * PP.SEG + 6000;
    while (race.nextSame < horizon) {
      const type = pick(SAME);
      race.cars.push({
        car: true, type: type, z: race.nextSame, x: 0.5 + rnd(-0.07, 0.07), v: st.par * rnd(0.3, 0.42),
        w: CAR[type].w, len: CAR[type].len, passed: false, honked: false,
      });
      race.nextSame += (9000 + Math.random() * 11000) / st.traffic;
    }
    while (race.nextOnc < horizon) {
      const type = pick(ONC);
      race.cars.push({
        car: true, type: type, z: race.nextOnc, x: -0.5 + rnd(-0.07, 0.07), v: -st.par * rnd(0.28, 0.4),
        w: CAR[type].w, len: CAR[type].len, passed: false, honked: false,
      });
      race.nextOnc += (20000 + Math.random() * 22000) / st.traffic;
    }
    const camZ = p.z - PP.AHEAD;
    for (let i = race.cars.length - 1; i >= 0; i--) {
      const c = race.cars[i];
      c.z += c.v * dt;
      if (c.z < camZ - 4000 || c.z > p.z + 90000) {
        race.cars.splice(i, 1);
        continue;
      }
      const dz = c.z - p.z;
      const dx = p.x - c.x;
      // 对手没躲开车：撞得狠就摔，撞得轻就被顶开
      for (const r of race.rivals) {
        if (r.crash || r.finished) continue;
        const rz = c.z - r.z;
        if (Math.abs(rz) > c.len + 60) continue;
        const rx = r.x - c.x;
        if (Math.abs(rx) > c.w + 0.12) continue;
        if (c.v < 0 ? r.speed - c.v > 3000 && r.speed > 2500 : r.speed - c.v > 8500) {
          startCrash(race, r, 'car');
          if (Math.abs(rz) < 2500) A.hitQuiet();
        } else {
          r.speed = Math.max(0, c.v + 200);
          r.vx += (rx >= 0 ? 1 : -1) * 1.6;
          r.x += (rx >= 0 ? 1 : -1) * 0.06;
        }
      }
      // 鸣笛
      if (!c.honked && dz > 0 && dz < 1700 && Math.abs(dx) < c.w + 0.25 && p.speed > c.v + 1500) {
        c.honked = true;
        if (race.honkCd <= 0) {
          A.honk();
          race.honkCd = 0.7;
        }
      }
      if (!p.crash && race.state === 'run') {
        if (Math.abs(dz) < c.len + 60 && Math.abs(dx) < c.w + 0.1) {
          const rel = p.speed - c.v;
          // 迎面撞上必摔；追尾只有在冲得很快时才摔，否则只是被顶一下
          if (c.v < 0 ? rel > 3000 && p.speed > 2500 : rel > 8500) {
            crashPlayer(race, p, 'car', rel);
          } else {
            p.speed = Math.max(0, c.v + 200);
            p.vx += (dx >= 0 ? 1 : -1) * 1.3;
            p.x += (dx >= 0 ? 1 : -1) * 0.05;
            // 贴着车磨会持续掉车况，但同一辆车每 0.5 秒只算一次
            if (race.t - (c.lastBump || -9) > 0.5) {
              c.lastBump = race.t;
              p.cond -= Math.min(4, 1 + rel / 2500) / p.tough;
            }
            if (race.bumpCd <= 0) {
              A.bump();
              race.bumpCd = 0.4;
              FX.shake = Math.max(FX.shake, 7);
              if (Road.locate(race.tr, p.z, p.x, TMP, 200)) FX.sparks(TMP.x, TMP.y, 8);
            }
          }
          c.passed = true;
        } else if (!c.passed && dz < -c.len && Math.abs(dx) < c.w + 0.45 && p.speed > p.top * 0.5) {
          c.passed = true;
          race.stats.nearMiss++;
          race.fish += 1;
          A.near();
          if (Road.locate(race.tr, p.z, p.x, TMP, 520)) FX.text(PP.TXT.nearMiss + ' +1', TMP.x, TMP.y - 40, '#9bf6ff', 24);
        }
      }
    }
  }

  // ================================================================ 海鸥、道具、车铃
  function updateGulls(race, dt) {
    const p = race.player;
    for (const g of race.gulls) {
      if (g.gone) continue;
      const dz = g.z - p.z;
      if (dz < -3000 || dz > 30000) continue;
      if (g.scared > 0) {
        g.scared += dt;
        if (g.scared > 2.5) g.gone = true;
        continue;
      }
      g.x = Math.sin(g.ph + race.t * 0.8) * 1.25;
      g.h = 120 + Math.sin(race.t * 2 + g.ph) * 24;
      if (race.bellT > 0 && dz > -200 && dz < 5200) {
        g.scared = 0.001;
        continue;
      }
      if (!p.crash && Math.abs(dz) < 90 && Math.abs(p.x - g.x) < 0.26) {
        g.scared = 0.001;
        p.speed *= 0.72;
        p.stamina = Math.max(1, p.stamina - 6);
        p.hurt = 1;
        A.gull();
        FX.shake = Math.max(FX.shake, 8);
        if (Road.locate(race.tr, p.z, p.x, TMP, 300)) {
          FX.feathers(TMP.x, TMP.y, 10, '#ffffff', 1.2);
          FX.text(PP.TXT.gull, TMP.x, TMP.y - 60, '#ffffff', 22);
        }
      }
    }
  }

  function ringBell(race, p) {
    if (race.bellCd > 0) return;
    race.bellT = 1.0;
    race.bellCd = 0.9;
    A.bell();
    if (Road.locate(race.tr, p.z, p.x, TMP, 620)) FX.text(PP.TXT.bell, TMP.x, TMP.y - 30, '#ffe14d', 24);
  }

  function updatePickups(race, dt) {
    const p = race.player;
    if (p.crash) return;
    for (const k of race.pickups) {
      if (k.taken) continue;
      const dz = k.z - p.z;
      if (dz < -200 || dz > 300) continue;
      if (Math.abs(dz) < 130 && Math.abs(k.x - p.x) < 0.36) {
        k.taken = true;
        if (k.kind === 'fish') {
          race.fish += 2;
          p.stamina = Math.min(p.maxStamina, p.stamina + 6);
          A.pickup();
          if (Road.locate(race.tr, k.z, k.x, TMP, 200)) {
            FX.ring(TMP.x, TMP.y, '#ffe14d');
            FX.text('+2', TMP.x, TMP.y - 30, '#ffe14d', 26);
          }
        } else {
          p.stamina = Math.min(p.maxStamina, p.stamina + 40);
          p.winded = false;
          A.soda();
          if (Road.locate(race.tr, k.z, k.x, TMP, 200)) {
            FX.ring(TMP.x, TMP.y, '#8ce99a');
            FX.text('汽水！体力 +40', TMP.x, TMP.y - 30, '#8ce99a', 24);
          }
        }
      }
    }
  }

  // ================================================================ 碰撞
  function collideRacers(race) {
    const rs = race.racers;
    const p = race.player;
    for (let i = 0; i < rs.length; i++) {
      for (let j = i + 1; j < rs.length; j++) {
        const a = rs[i];
        const b = rs[j];
        if (a.crash || b.crash) continue;
        const dz = b.z - a.z;
        const dx = b.x - a.x;
        if (Math.abs(dz) < 130 && Math.abs(dx) < 0.27) {
          const push = (0.27 - Math.abs(dx)) * 0.5 * (dx >= 0 ? 1 : -1);
          a.x -= push;
          b.x += push;
          a.vx -= push * 6;
          b.vx += push * 6;
          const rear = dz > 0 ? a : b;
          const front = dz > 0 ? b : a;
          if (rear.speed > front.speed) rear.speed = front.speed + (rear.speed - front.speed) * 0.5;
          if ((a === p || b === p) && race.bumpCd <= 0) {
            A.bump();
            race.bumpCd = 0.35;
            FX.shake = Math.max(FX.shake, 4);
          }
        }
      }
    }
  }

  function collideScenery(race, p) {
    if (p.crash || race.state !== 'run') return;
    const segs = race.tr.segs;
    const night = race.tr.theme.night;
    const i0 = Math.max(0, Math.floor((p.z - 220) / PP.SEG));
    const i1 = Math.min(segs.length - 1, Math.floor((p.z + 80) / PP.SEG));
    for (let i = i0; i <= i1; i++) {
      const sprs = segs[i].sprites;
      for (let k = 0; k < sprs.length; k++) {
        const sp = sprs[k];
        if (sp.gone || sp.puddle) continue;
        const d = SC.get(sp.s, night);
        if (!d.solid && !d.parts) continue;
        if (Math.abs((i + sp.t) * PP.SEG - p.z) > 80) continue;
        let hw = 0;
        if (d.parts) {
          for (const part of d.parts) {
            if (Math.abs(p.x - (sp.x + part.x)) < part.hw + 0.1) hw = part.hw;
          }
        } else if (Math.abs(p.x - sp.x) < d.solid + 0.1) {
          hw = d.solid;
        }
        if (!hw) continue;
        if (d.soft) {
          sp.gone = true;
          p.speed *= 0.86;
          A.bump();
          if (Road.locate(race.tr, p.z, p.x, TMP, 120)) FX.sparks(TMP.x, TMP.y, 10);
          continue;
        }
        if (p.speed > p.top * 0.34) {
          crashPlayer(race, p, 'obj');
        } else {
          p.speed = 0;
          p.x = sp.x + (p.x >= sp.x ? 1 : -1) * (hw + 0.13);
          if (race.bumpCd <= 0) {
            A.bump();
            race.bumpCd = 0.4;
          }
        }
        return;
      }
    }
  }

  // ================================================================ 自动驾驶（标题画面的演示，也用于自动化测试）
  // 规则式：先看前面最快要撞上的同向车和对向来车，再决定走哪边、要不要刹车。
  Race.autopilot = function (race, dt, mem) {
    const p = race.player;
    const inp = { left: false, right: false, gas: true, brake: false, sprint: false, hit: () => false };
    if (p.crash || race.state !== 'run') return inp;
    const seg = segAt(race.tr, p.z);
    const overlap = (x, c, m) => Math.abs(x - c.x) < c.w + m;
    let same = null;
    let sameT = 9;
    let onc = null;
    let oncT = 9;
    let oncAny = false;
    for (const c of race.cars) {
      const dz = c.z - p.z;
      if (dz < -c.len - 80 || dz > 15000) continue;
      const closing = p.speed - c.v;
      if (closing <= 0) continue;
      const t = Math.max(0, (dz - c.len - 60) / closing);
      if (c.v < 0) {
        oncAny = true;
        if (t < oncT && overlap(p.x, c, 0.4)) {
          onc = c;
          oncT = t;
        }
      } else if (t < sameT && overlap(p.x, c, 0.36)) {
        same = c;
        sameT = t;
      }
    }
    const leftFree = !oncAny; // 左边逆行道此刻没有来车
    let tx = 0.45;
    let brake = false;
    let hurry = false;
    if (onc && oncT < 1.5) {
      // 对面来车：回右道。右边并排有车就先把超车做完，来不及再刹
      tx = Math.min(0.95, onc.x + onc.w + 0.5);
      let blocked = false;
      for (const c of race.cars) {
        if (c.v >= 0 && Math.abs(c.z - p.z) < c.len + 170 && overlap(tx, c, 0.25)) blocked = true;
      }
      if (blocked) {
        if (oncT > 0.4) {
          tx = p.x;
          hurry = true;
        } else {
          brake = true;
        }
      }
    } else if (same && sameT < 1.5) {
      // 前面有慢车：左边没来车就走左边，否则从右边挤过去，都不行就跟着
      const r = same.x + same.w + 0.44;
      const l = same.x - same.w - 0.44;
      if (leftFree && l > -0.95) tx = l;
      else if (r < 1.0) tx = r;
      else {
        tx = p.x;
        brake = sameT < 0.7;
      }
    } else {
      // 超过前面的慢速对手
      for (const o of race.racers) {
        if (o === p || o.crash) continue;
        const dz = o.z - p.z;
        if (dz > 0 && dz < 620 && Math.abs(o.x - p.x) < 0.38 && o.speed < p.speed) {
          const r = o.x + 0.5;
          const l = o.x - 0.5;
          if (leftFree && l > -0.9) tx = l;
          else if (r < 0.95) tx = r;
          else tx = Math.max(-0.9, l);
          break;
        }
      }
      // 顺路吃鱼
      for (const k of race.pickups) {
        if (k.taken) continue;
        const dz = k.z - p.z;
        if (dz > 250 && dz < 1300 && Math.abs(k.x - tx) < 0.6) {
          tx = k.x;
          break;
        }
      }
      // 海鸥挡路就按铃
      for (const g of race.gulls) {
        if (!g.gone && g.scared <= 0 && g.z - p.z > 0 && g.z - p.z < 2600) inp.hit = (a) => a === 'bell';
      }
    }
    const dx = tx - p.x;
    if (dx > 0.04) inp.right = true;
    else if (dx < -0.04) inp.left = true;
    if (brake) {
      inp.gas = false;
      inp.brake = true;
    }
    const chased = race.cops.some((c) => c.state === 'chase' && !c.crash);
    // 急弯里甩得太厉害就收油
    const push = (Math.abs(seg.curve) * DRIFT * p.speed * p.speed) / p.grip;
    if (push > 1.5) inp.gas = false;
    if (push > 1.9) inp.brake = true;
    inp.sprint =
      !p.winded && !brake && push < 1.0 &&
      (hurry || chased ? p.stamina > 10 : p.stamina > 55 && Math.abs(dx) < 0.2);
    // 旁边有人就啄（交警只在追捕时才啄）
    mem.atk = (mem.atk || 0) - dt;
    if (!p.attack && mem.atk <= 0 && !inp.hit('bell')) {
      for (const o of race.racers.concat(race.cops)) {
        if (o.crash || (o.isCop && o.state !== 'chase')) continue;
        if (Math.abs(o.z - p.z) < 190 && Math.abs(o.x - p.x) > 0.1 && Math.abs(o.x - p.x) < 0.6) {
          inp.hit = (a) => a === 'peck';
          mem.atk = 0.7;
          break;
        }
      }
    }
    return inp;
  };

  // ================================================================ 绘制
  function syncSt(r) {
    const st = r.st;
    st.pedal = r.pedal;
    st.lean = r.lean;
    st.look = r.look;
    st.hurt = r.hurt;
    st.t = r.t;
    st.bikeColor = r.bikeColor;
    st.attack = r.attack ? { type: r.attack.type, side: r.attack.side, k: r.attack.t / r.attack.dur } : null;
  }

  function drawRider(ctx, r, sx, sy) {
    if (r.isPlayer) RD.drawPelican(ctx, sx, sy, TMP.k * r.drawS, r.st);
    else RD.drawRival(ctx, sx, sy, TMP.k * r.drawS, r.spec, r.st);
  }

  function drawEnt(ctx, race, e, sx, sy, k) {
    const night = race.tr.theme.night;
    TMP.k = k;
    // 落在镜头和玩家之间的东西会贴脸出现，逐渐淡出
    const back = race.player.z - e.z;
    if (back > 140) {
      ctx.globalAlpha = clamp(1 - (back - 140) / 330, 0, 1);
      if (ctx.globalAlpha < 0.03) return;
    }
    if (e.isRacer) {
      const c = night ? G.nightCtx(ctx) : ctx;
      if (e.crash) {
        RD.drawCrash(c, sx, sy, k * e.drawS, e.crash.t / e.crash.dur, e.t, (cc) => drawRider(cc, e, 0, 0));
      } else {
        drawRider(c, e, sx, sy);
        if (e.isCop && e.siren) RD.copGlow(ctx, sx, sy - 262 * k * e.drawS, k * e.drawS, race.t);
      }
    } else if (e.car) {
      G.draw(ctx, SC.get(e.type, night), sx, sy, CAR[e.type].big ? k * 0.92 : k);
    } else if (e.pickup) {
      const bob = Math.sin(race.t * 5 + e.z * 0.01) * 22 * k;
      G.ell(ctx, sx, sy, 44 * k, 10 * k);
      G.fill(ctx, 'rgba(0,0,0,0.2)');
      G.draw(ctx, SC.get(e.kind, false), sx, sy - 120 * k + bob, k * 0.62);
    } else if (e.gull) {
      const fr = Math.floor(race.t * 8 + e.gull.ph * 3) % 2;
      G.draw(ctx, SC.get(fr ? 'gullA' : 'gullB', night), sx, sy - e.gull.h * k, k);
    }
    ctx.globalAlpha = 1;
  }

  Race.draw = function (ctx, race) {
    const tr = race.tr;
    const p = race.player;
    const camZ = p.z - PP.AHEAD;
    const sh = FX.shake;
    ctx.save();
    if (sh > 0.2) ctx.translate(rnd(-sh, sh) * 0.6, rnd(-sh, sh) * 0.6);
    Road.project(tr, camZ, p.x * PP.ROAD * 0.8, PP.CAM_H);
    const seg = segAt(tr, p.z);
    tr.skyX += seg.curve * p.speed * dtGuess * 0.0014;
    const zMin = camZ + 30;
    const zMax = camZ + PP.DRAW * PP.SEG;
    for (const r of race.racers) {
      syncSt(r);
      if (r.z > zMin && r.z < zMax) Road.bucket(tr, r);
    }
    for (const c of race.cops) {
      syncSt(c);
      if (c.z > zMin && c.z < zMax) Road.bucket(tr, c);
    }
    for (const c of race.cars) if (c.z > zMin && c.z < zMax) Road.bucket(tr, c);
    for (const k of race.pickups) {
      if (!k.taken && k.z > zMin && k.z < zMax) {
        k.pickup = true;
        Road.bucket(tr, k);
      }
    }
    for (const g of race.gulls) {
      if (g.gone || g.z < zMin || g.z > zMax) continue;
      const lift = g.scared > 0 ? g.scared * g.scared * 900 : 0;
      const side = g.scared > 0 ? g.dir * g.scared * 2.2 : 0;
      for (let i = 0; i < 3; i++) {
        Road.bucket(tr, {
          gull: g, ph: i, z: g.z + i * 110,
          x: g.x + (i - 1) * 0.34 + side, h: g.h + i * 30 + lift,
        });
      }
    }
    Road.render(ctx, tr, (c, e, sx, sy, k) => drawEnt(c, race, e, sx, sy, k));
    ctx.restore();
  };
  let dtGuess = 1 / 60;
  Race.setFrameDt = function (dt) {
    dtGuess = dt;
  };

  // 名字牌、体力条、对话气泡（画在场景之上）
  Race.drawTags = function (ctx, race) {
    const tr = race.tr;
    const p = race.player;
    // 近的先画名字牌；和已经画过的牌子叠在一起时往上挪，挪不开就不画名字
    const all = race.rivals.concat(race.cops).sort((a, b) => Math.abs(a.z - p.z) - Math.abs(b.z - p.z));
    const placed = [];
    for (const r of all) {
      const dz = r.z - p.z;
      if (dz < -600 || dz > 2600 || r.crash) continue;
      if (!Road.locate(tr, r.z, r.x, TMP, 560)) continue;
      const x = TMP.x;
      const y = TMP.y;
      const k = TMP.k * 1.5;
      if (k < 0.12) continue;
      const w = 86 * Math.max(0.7, Math.min(1.5, k * 2.2));
      const name = r.name;
      ctx.globalAlpha = Math.min(1, k * 4);
      const size = Math.max(13, 15 * Math.min(1.4, k * 2));
      const tw = name.length * size * 0.95 + 10;
      let ny = y - 14 * Math.max(0.7, k);
      const hits = (yy) => placed.some((q) => Math.abs(q.x - x) < (q.w + tw) / 2 && Math.abs(q.y - yy) < size + 4);
      let showName = true;
      if (hits(ny)) {
        ny -= size + 8;
        if (hits(ny)) showName = false;
      }
      if (showName) {
        placed.push({ x: x, y: ny, w: tw });
        G.text(ctx, name, x, ny, size, r.isCop ? '#9bf6ff' : '#ffffff', { stroke: 'rgba(0,0,0,0.7)', lw: 4 });
      }
      if (r.stamina < r.maxStamina) {
        const bw = w;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(x - bw / 2 - 2, y + 2, bw + 4, 9);
        ctx.fillStyle = r.stamina / r.maxStamina > 0.4 ? '#8ce99a' : '#ff6b6b';
        ctx.fillRect(x - bw / 2, y + 4, bw * clamp(r.stamina / r.maxStamina, 0, 1), 5);
      }
      if (r.bubble) {
        const s = r.bubble.s;
        const size = 20;
        ctx.font = '900 ' + size + 'px ' + PP.FONT;
        const tw = ctx.measureText(s).width + 26;
        let by = y - 62 - Math.max(0, (1.7 - r.bubble.t) * 30);
        if (placed.some((q) => Math.abs(q.x - x) < (q.w + tw) / 2 && Math.abs(q.y - (by - 20)) < size + 22)) by -= 34;
        G.rr(ctx, x - tw / 2, by - 20, tw, 40, 14);
        G.fill(ctx, 'rgba(255,255,255,0.94)');
        G.poly(ctx, [x - 8, by + 19, x + 8, by + 19, x, by + 30]);
        ctx.fill();
        G.text(ctx, s, x, by + 1, size, '#1b1b1b');
      }
      ctx.globalAlpha = 1;
    }
  };

  Race.message = msg;

  Race.place = function (race) {
    const p = race.player;
    if (p.finished) return race.place || 1;
    let n = 1;
    for (const r of race.rivals) if (r.finished || r.z > p.z) n++;
    return n;
  };

  Race.kmh = (speed) => Math.round(speed * PP.KMH);
})();
