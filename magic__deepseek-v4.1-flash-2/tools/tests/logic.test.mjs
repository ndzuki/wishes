// 纯逻辑单元测试：不启动浏览器，直接导入 src 里的非 DOM 模块
import assert from 'node:assert/strict';
const { Track } = await import('../../src/track.js');
const { placeRacers } = await import('../../src/combat.js');
const { wrapAngle, wrapDelta, clamp, formatTime } = await import('../../src/util.js');

const track = new Track();
assert.ok(track.length > 1800 && track.length < 2600, '赛道长度合理: ' + track.length);
assert.ok(track.samples.length > 800, '采样密度');
// 闭合性：末点到首点距离 ≈ 采样步长
const first = track.samples[0].pos, last = track.samples[track.samples.length - 1].pos;
const gap = first.distanceTo(last);
assert.ok(gap > 0 && gap < 4, '首尾衔接 gap=' + gap);
// frameAt 插值与归一化
const f0 = track.frameAt(0), fHalf = track.frameAt(track.length / 2), fWrap = track.frameAt(track.length + 10), fNeg = track.frameAt(-5);
assert.ok(Math.abs(f0.pos.x - first.x) < 0.01);
assert.ok(Math.abs(fWrap.pos.distanceTo(track.frameAt(10).pos)) < 0.01, '里程取模一致');
assert.ok(Math.abs(fNeg.pos.distanceTo(track.frameAt(track.length - 5).pos)) < 0.01, '负里程取模一致');
assert.ok(Number.isFinite(fHalf.pos.x) && Number.isFinite(fHalf.curvature));
// 切向单位长度
for (const s of [0, 100, 500, 1200, -40]) {
  const f = track.frameAt(s);
  assert.ok(Math.abs(f.tangent.length() - 1) < 1e-6);
  // right 与 tangent 水平垂直
  assert.ok(Math.abs(f.tangent.x * f.right.x + f.tangent.z * f.right.z) < 1e-6);
}
// project：取赛道上的点应还原到同一里程与横向偏移
for (const s of [10, 250, 900, 1500]) {
  const f = track.frameAt(s);
  for (const lat of [-4, 0, 4.5]) {
    const p = { x: f.pos.x + f.right.x * lat, y: f.pos.y, z: f.pos.z + f.right.z * lat };
    const proj = track.project(p, f.index);
    const wrapErr = Math.abs(wrapDelta(proj.s - s, track.length));
    assert.ok(wrapErr < 1.5, `s=${s} lat=${lat} 投影误差 ${wrapErr}`);
    assert.ok(Math.abs(proj.lateral - lat) < 0.25, `lateral ${lat} -> ${proj.lateral}`);
  }
}
// 名次：完赛按时间；未完赛按圈数再按里程
const mk = (o) => ({ name: o.name, finished: !!o.finished, finishTime: o.finishTime ?? 0, lap: o.lap, progress: o.progress, place: 0 });
const racers = [
  mk({ name: 'earlyLeader', lap: 0, progress: 5 }),        // 刚过线（progress 小）但 lap=0；相对 lap=-1 的领先
  mk({ name: 'player', lap: -1, progress: 2080 }),         // 还没过线
  mk({ name: 'finished1', finished: true, finishTime: 80, lap: 3, progress: 100 }),
  mk({ name: 'finished2', finished: true, finishTime: 79, lap: 3, progress: 50 }),
];
const sorted = placeRacers(racers);
assert.deepEqual(sorted.map((r) => r.name), ['finished2', 'finished1', 'earlyLeader', 'player']);
assert.equal(racers.find((r) => r.name === 'finished2').place, 1);
assert.equal(racers.find((r) => r.name === 'finished1').place, 2);
assert.equal(racers.find((r) => r.name === 'player').place, 4);
assert.equal(racers.find((r) => r.name === 'earlyLeader').place, 3, 'lap 高者排前，不能被 progress 归零骗掉');
// 工具函数
assert.ok(Math.abs(wrapAngle(Math.PI * 2 + 0.1) - 0.1) < 1e-9);
assert.equal(formatTime(79.5), '1:19.50');
assert.equal(clamp(5, 0, 3), 3);
console.log('✓ 单元断言全部通过：track 闭合/投影、名次规则、工具函数');
