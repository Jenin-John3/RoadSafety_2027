'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Geo = require('../src/geometry');
const M = require('../src/model');
const Hardware = require('../src/hardware');
const Trace = require('../src/trace');
const Survey = require('../src/survey');
const Vision = require('../src/vision');
const camera = require('../data/camera');
const { arc, integrate, geometryBenchmark, timingBenchmark } = require('../scripts/benchmark');
const road = Geo.build(require('../data/nh181'));
const bend = road.curves.find((c) => c.id === 'C06');
const control = { ...M.base };
const assess = (cfg = {}, curve = bend) => M.assess(curve, { ...control, ...cfg });
function near(value, expected, eps = 1e-7) {
  assert.ok(Number.isFinite(value) && Math.abs(value - expected) < eps, value + ' vs ' + expected);
}

test('100 m example separates response, braking, speed and feasibility', () => {
  const r = assess();
  assert.equal(r.state, 'short');
  assert.equal(r.target, 15);
  near(r.response, 48.6111111111);
  near(r.braking, 90.1813271605);
  near(r.required, 138.792438272);
  near(r.warnAt, 187.6813271605);
  near(r.margin, -38.792438272);
  near(r.entry, 47.28636167);
  near(r.demand, 3.50975976);
  assert.equal(r.feasible, false);
});

test('exact boundary, reserve and upstream warning are different thresholds', () => {
  const r = assess();
  assert.equal(assess({ distance: r.required - 0.01 }).state, 'short');
  const limit = assess({ distance: r.required });
  assert.equal(limit.feasible, true);
  assert.equal(limit.state, 'tight');
  near(limit.entry, limit.target);
  assert.equal(assess({ distance: r.required + control.reserve }).state, 'warn');
  assert.equal(assess({ distance: r.warnAt }).state, 'warn');
  assert.equal(assess({ distance: r.warnAt + 0.01 }).state, 'watch');
  const changed = assess({ lead: 0, reserve: 0 });
  near(changed.required, r.required);
  near(changed.warnAt, r.required);
  near(changed.margin, r.margin);
});

test('distance consumed during response leaves no braking opportunity', () => {
  for (const d of [0, 10, 48.6]) {
    const r = assess({ distance: d });
    assert.equal(r.demand, Infinity);
    near(r.entry, 70);
    assert.equal(r.feasible, false);
  }
});

test('reaching a positive target is different from stopping', () => {
  const d = M.distances(72, 36, 2, 2.5);
  near(d.response, 40);
  near(d.braking, 60);
  near(d.required, 100);
  near(M.distances(72, 0, 2, 2.5).braking, 80);
});

test('no slowdown when stopped, below or at advisory, including floating point tolerance', () => {
  for (const speed of [0, 8, 15, 15 + 1e-14]) {
    const r = assess({ speed, distance: 0 });
    assert.equal(r.state, 'within');
    assert.equal(r.warnAt, 0);
    assert.equal(r.required, 0);
    near(r.entry, speed);
    assert.equal(r.feasible, true);
  }
  assert.equal(assess({ speed: 0 }).time, null);
  assert.equal(M.replay(bend, { ...control, speed: 0 }), null);
});

test('advisory takes the binding lateral, visibility or cap value, always rounds down', () => {
  const c = { radius: 1200 };
  const visibility = assess({ sight: 35 }, c);
  const v = visibility.visibility / 3.6;
  near(v * control.reaction + (v * v) / (2 * visibility.a), 35);
  assert.equal(visibility.constraint, 'Sight distance');
  assert.equal(assess({ cap: 41, sight: 300 }, c).target, 40);
  assert.equal(assess({ cap: 41, sight: 300 }, { ...c, limit: 30 }).target, 30);
  for (const radius of [10, 15, 16, 20, 35, 50, 75, 160, 230, 560, 1000]) {
    const r = assess({}, { radius });
    assert.ok(r.target <= Math.min(r.visibility, r.lateral, r.cap));
    assert.equal(r.target % 5, 0);
    assert.ok(r.target + 5 > Math.min(r.visibility, r.lateral, r.cap));
  }
});

test('speed, grade and deceleration do not enter the lateral equation', () => {
  const f = assess();
  for (const cfg of [{ speed: 120 }, { brake: 1.3 }, { grade: 7 }, { reaction: 4 }]) {
    near(assess(cfg).lateral, f.lateral);
  }
  assert.ok(assess({ brake: 1.3 }).braking > f.braking);
  assert.ok(assess({ bank: 5 }).lateral > f.lateral);
  assert.ok(assess({ bank: -3 }).lateral < f.lateral);
  assert.ok(assess({ side: 0.08 }).lateral < f.lateral);
  near(assess({ side: 0.08 }).a, f.a);
});

test('downhill, wet, low-grip and bus cases use explicit assumptions', () => {
  assert.ok(assess({ grade: -4 }).required > assess().required);
  assert.ok(assess({ grade: 4 }).required < assess().required);
  assert.ok(assess({ surface: 'dry' }).required < assess().required);
  assert.ok(assess({ surface: 'poor' }).required > assess().required);
  assert.ok(assess({ vehicle: 'bus' }).required > assess().required);
  assert.equal(assess({ brake: 1, grade: -8 }).ok, false);
});

test('bad settings, invalid radii, stale speed and weak geometry do not produce advice', () => {
  for (const cfg of [
    { speed: NaN },
    { speed: -1 },
    { speed: 300 },
    { grade: 11 },
    { distance: -1 },
    { reaction: 0 },
    { sight: Infinity },
    { surface: '__proto__' },
    { vehicle: 'truck' },
    { brake: 0 },
    { side: -0.1 },
  ]) {
    assert.throws(() => assess(cfg));
  }
  for (const radius of [-3, 0, NaN, Infinity]) assert.equal(assess({}, { radius }).ok, false);
  for (const bad of [assess({ stale: true }), assess({}, road.curves[0])]) {
    assert.equal(bad.ok, false);
    assert.equal(bad.target, undefined);
  }
  assert.equal(M.replay(bend, { ...control, stale: true }), null);
  assert.equal(M.compare(road.curves[0], control), null);
  assert.throws(() => M.replay(bend, control, 'unknown'));
});

test('the same vehicle can reach target with an earlier alert', () => {
  const c = M.compare(bend, control);
  assert.equal(c.fixed.trigger, 100);
  near(c.adaptive.trigger, 187.68132716);
  near(c.adaptive.entry, 15);
  near(c.fixed.entry, 47.28636167);
  near(c.stressFixed.entry, 56.32051136);
  assert.ok(c.stressAdaptive.entry <= c.stressFixed.entry);
  near(M.replay(bend, control, 'hold').entry, 70);
  const short = M.compare({ ...bend, approach: 60 }, control);
  assert.equal(short.adaptive.trigger, 60);
  near(short.fixed.entry, short.adaptive.entry);
});

test('no artificial reset of reaction distance or low-reserve flicker during slowdown', () => {
  const cfg = { ...control, distance: 300 };
  const run = M.replay(bend, cfg);
  let savedMargin;
  for (const d of [0, 1, 2.4, 2.5, 3, 5, 9]) {
    const at = run.at(run.coast + d);
    const r = M.assess(bend, { ...cfg, ...at }, at.remain);
    if (savedMargin === undefined) savedMargin = r.margin;
    near(r.margin, savedMargin);
    near(at.remain, Math.max(0, 2.5 - d));
  }
  const target = run.at(run.duration - 2);
  assert.equal(target.phase, 'target');
  assert.equal(M.assess(bend, { ...cfg, ...target }, target.remain).state, 'within');
  assert.equal(run.at(run.duration + 1).phase, 'entry');
  near(run.at(run.duration).distance, 0);
});

test('a grid of replays conserves distance and never accelerates', () => {
  for (const distance of [1, 25, 80, 155, 330, 500]) {
    for (const policy of ['adaptive', 'fixed', 'hold'])
      for (const speed of [5, 15, 16, 30, 70, 115]) {
        const run = M.replay(bend, { ...control, distance, speed }, policy);
        let prior = run.at(0);
        near(prior.distance, distance);
        near(prior.speed, speed);
        for (let i = 1; i <= 40; i++) {
          const p = run.at((run.duration * i) / 40);
          assert.ok(p.distance >= 0 && p.distance <= prior.distance + 1e-8);
          assert.ok(p.speed > 0 && p.speed <= prior.speed + 1e-8);
          assert.ok(p.distance >= prior.distance - ((prior.speed / 3.6) * run.duration) / 40 - 1e-5);
          prior = p;
        }
        near(prior.distance, 0);
        near(prior.speed, run.entry);
      }
  }
});

test('synthetic arcs, handedness, translation invariance and tangent geometry', () => {
  assert.equal(Geo.curvature([0, 0], [1, 0], [2, 0]), 0);
  assert.equal(Geo.curvature([0, 0], [0, 0], [1, 1]), 0);
  assert.equal(
    Geo.fitArc([
      [0, 0],
      [0, 1],
      [0, 2],
      [0, 3],
    ]),
    null,
  );
  near(
    Geo.fitArc([
      [15, 10],
      [10, 15],
      [5, 10],
      [10, 5],
    ]).radius,
    5,
  );
  assert.deepEqual(
    Geo.detect(
      Geo.line([
        [0, 0],
        [500, 0],
      ]),
    ),
    [],
  );
  const c = Geo.detect(arc(90, -90, 4))[0];
  assert.equal(c.direction, 'Right');
  near(c.radius, 90, 0.1);
  assert.equal(Geo.detect(arc(90, 90, 4))[0].direction, 'Left');
  assert.throws(() =>
    Geo.line([
      [1, 1],
      [1, 1],
    ]),
  );
  assert.throws(() =>
    Geo.line([
      [1, 1],
      [NaN, 1],
    ]),
  );
});

test('NH 181 map data and quality screens are reproducible', () => {
  near(road.length, 23907.89, 0.02);
  assert.equal(road.curves.length, 167);
  assert.equal(road.curves.filter((c) => !c.weak).length, 24);
  assert.equal(bend.start, 7582);
  assert.equal(bend.direction, 'Right');
  near(bend.radius, 16.6151, 0.001);
  const named = road.curves.filter((c) => c.issue === 'Linked bends');
  assert.ok(named.every((c) => c.approach < 20 && assess({}, c).ok === false));
  assert.ok(
    road.curves.filter((c) => !c.weak).every((c) => c.gap <= 55 && c.approach >= 20 && c.support >= 4),
  );
});

test('map matching follows chainage and detects nonlocal competition', () => {
  const hairpin = Geo.line([
    [0, 0],
    [120, 0],
    [120, 5],
    [0, 5],
  ]);
  assert.ok(hairpin.match([10, 1]).ambiguous);
  const round = road.ll(road.xy([76.87, 11.33]));
  near(round[0], 76.87);
  near(round[1], 11.33);
  const p = road.at(bend.start - 100);
  near(road.match(p).s, bend.start - 100);
});

test('CSV trace sample transitions from approaching to alert and shortfall', () => {
  const rows = Trace.analyse(road, M, control, Trace.sample(road, bend));
  assert.equal(rows.length, 20);
  assert.equal(rows[0].reason, 'First fix');
  assert.equal(rows.filter((t) => t.state === 'short').length, 5);
  near(rows.find((t) => t.state === 'warn').distance, 120, 0.01);
});

test('position-only trace estimates speed along the road without future fixes', () => {
  const csv = Trace.sample(road, bend)
    .trim()
    .split('\n')
    .map((s) =>
      s
        .split(',')
        .filter((_, i) => i !== 3)
        .join(','),
    );
  const rows = Trace.analyse(road, M, control, csv.join('\n'));
  assert.equal(rows[0].reason, 'First fix');
  assert.equal(rows[1].reason, 'Collecting fixes');
  for (const r of rows.slice(2)) {
    near(r.speed, 54, 0.04);
    assert.equal(r.source, 'estimated');
    assert.ok(r.state);
  }
  assert.deepEqual(Trace.analyse(road, M, control, csv.slice(0, 8).join('\n')), rows.slice(0, 7));
  const xy = road.ll(road.at(bend.start - 80)).reverse();
  const stopped = [Trace.positions, ...[0, 1, 2, 7, 8, 9].map((i) => [i, ...xy, 4].join(','))];
  const idle = Trace.analyse(road, M, control, stopped.join('\n'));
  assert.deepEqual(
    idle.map((r) => r.reason),
    ['First fix', 'Collecting fixes', 'Motion uncertain', 'Data gap', 'Collecting fixes', 'Motion uncertain'],
  );
  assert.equal(idle.filter((r) => r.state).length, 0);
});

test('corridor audit separates response and braking deficits from added alert lead', () => {
  const rows = M.audit(road, control);
  assert.equal(rows.length, 24);
  assert.equal(rows.filter((x) => x.responseLead > 0).length, 22);
  assert.equal(rows.filter((x) => x.brakeLead > 0).length, 20);
  assert.ok(rows.every((x) => x.stressedLead >= x.responseLead && x.responseLead >= x.brakeLead));
  const c25 = rows.find((x) => x.curve.id === 'C25');
  near(c25.responseLead, 74.79243827);
  near(c25.brakeLead, 26.18132716);
  assert.deepEqual(M.audit(road, { ...control, lead: 0, reserve: 0 }), rows);
  assert.ok(M.audit(road, { ...control, speed: 5 }).every((x) => x.responseLead === 0));
  assert.ok(M.audit(road, { ...control, stale: true }).every((x) => x.reason && !x.target));
});

test('reject malformed or stale telemetry, jumps, poor fixes and reverse travel', () => {
  for (const s of [
    'bad csv',
    Trace.header + '\n0,1,1,,3\n1,1,2,9,3',
    Trace.header + '\n0,1,1,3,3\n0,1,1,3,3',
  ])
    assert.throws(() => Trace.parse(s));
  const row = (time, d, acc = 5) => [time, ...road.ll(road.at(bend.start - d)).reverse(), 50, acc].join(',');
  const data = [
    Trace.header,
    row(0, 200),
    row(1, 220),
    row(5, 205),
    row(6, 100),
    row(7, 80, 40),
    row(8, 70),
    row(9, 55),
  ];
  const samples = Trace.analyse(road, M, control, data.join('\n'));
  assert.deepEqual(
    samples.map((x) => x.reason),
    ['First fix', 'Wrong direction', 'Data gap', 'Position jump', 'Poor fix', 'First fix', undefined],
  );
});

test('reported simulation grid is independently integrated to the stated tolerance', () => {
  const rows = timingBenchmark(true);
  assert.equal(rows.length, 2496);
  assert.ok(rows.every((row) => row.error < 1e-6));
  const [all, long, short] = timingBenchmark();
  assert.equal(all.trials, 1248);
  assert.equal(long.bends, 4);
  assert.equal(long.fixed_misses, 96);
  assert.equal(long.dynamic_misses, 36);
  assert.equal(short.fixed_misses, short.dynamic_misses);
  near(integrate(72, 36, 100, 2, 2.5), 36);
});

test('screening a new GeoJSON road needs no identifiers, server or embedded route', () => {
  const coords = arc(60, 90, 6).points.map(Geo.projection([80, 13]).ll);
  const line = { type: 'LineString', coordinates: coords };
  const test = (o) => Survey.screen(JSON.stringify(o), Geo, M, control);
  const feature = { type: 'Feature', properties: { name: '=ignore', maxspeed: 10 }, geometry: line };
  const report = test(line);
  assert.equal(report.total, 1);
  assert.equal(report.scored, 1);
  assert.equal(report.short, 0);
  assert.equal(report.csv.split('\n').length, 2);
  assert.deepEqual(test({ type: 'FeatureCollection', features: [feature] }), report);
  assert.doesNotMatch(report.csv, /ignore|NaN|undefined/);
  assert.equal(test({ type: 'LineString', coordinates: require('../data/nh181').coordinates }).total, 167);
  for (const bad of [
    null,
    {},
    [],
    {
      ...line,
      coordinates: [
        [1, 2],
        [1, 2],
        [1, 2],
        [1, 3],
      ],
    },
    {
      ...line,
      coordinates: [
        [1, 2],
        [1, 2.001],
        [1, 2.005],
        [1, 2.006],
      ],
    },
    {
      ...line,
      coordinates: [
        [1, 90],
        [1, 90],
        [1, 90],
        [1, 90],
      ],
    },
    { type: 'FeatureCollection', features: [feature, feature] },
  ]) {
    assert.throws(() => test(bad));
  }
});

test('synthetic geometry study includes noise, extra detections and held units', () => {
  const [dense, medium, coarse] = geometryBenchmark();
  assert.equal(dense.matched, 48);
  assert.equal(dense.extra_detections, 0);
  assert.ok(dense.radius_mae_m < 1);
  assert.ok(medium.matched < medium.cases && coarse.extra_detections > 0);
});

test('camera experiment uses distinct folds and cannot supply grip to the model', () => {
  const x = Vision.features(new Uint8ClampedArray(384 * 279 * 4).fill(120));
  assert.equal(x.length, 96);
  assert.ok(x.every(Number.isFinite));
  const before = assess();
  assert.deepEqual(camera.matrix, [
    [25, 6],
    [10, 28],
  ]);
  assert.equal(Object.keys(camera.models).length, 4);
  for (const model of [camera.all, ...Object.values(camera.models)]) {
    const score = Vision.score(x, model);
    assert.ok(score >= 0 && score <= 1);
  }
  assert.deepEqual(before, assess());
  assert.throws(() => Vision.features([]));
  assert.throws(() => Vision.score([NaN], camera.all));
});

test('the simulated GPS sends map positions every 200 ms and samples alert transitions', () => {
  const cfg = { ...control, distance: 200 };
  const run = M.replay(bend, cfg);
  const before = Hardware.packet(bend, cfg, run, 0.59);
  near(before.stamp, 0.4);
  near(bend.start - before.position, run.at(0.4).distance);
  assert.equal(Hardware.read(bend, cfg, before, 0.59, run).warning, false);
  const arrival = Hardware.packet(bend, cfg, run, run.coast);
  near(arrival.stamp, run.coast);
  near(arrival.speed, 70);
  near(bend.start - arrival.position, 187.6813271605);
  const advice = Hardware.read(bend, cfg, arrival, run.coast, run);
  assert.equal(advice.display, 15);
  assert.equal(advice.buzzer, true);
  near(advice.required, 138.792438272);
});

test('invalid, expired or disconnected GPS clears both number and buzzer, including after a valid warning', () => {
  const run = M.replay(bend, control);
  const signal = Hardware.packet(bend, control, run, 0);
  assert.equal(Hardware.read(bend, control, signal, 0, run).buzzer, true);
  for (const reading of [
    null,
    {},
    { ...signal, stamp: 0.1 },
    { ...signal, position: -1 },
    { ...signal, position: bend.start + 1 },
    { ...signal, speed: NaN },
    { ...signal, speed: 181 },
    { ...signal, stamp: -2 },
  ]) {
    const off = Hardware.read(bend, control, reading, 0, run);
    assert.equal(off.display, null);
    assert.equal(off.buzzer, false);
    assert.equal(off.connected, false);
  }
  assert.equal(Hardware.read(bend, control, signal, Hardware.expiry + 0.01, run).display, null);
  const lost = { ...control, stale: true };
  assert.equal(Hardware.packet(bend, lost, run, 0.2), null);
  assert.equal(Hardware.read(bend, lost, signal, 0.2, run).warning, false);
  assert.equal(Hardware.read(bend, control, signal, 0.2, run).display, 15);
});

test('the controller respects fixed, early and no-warning policies, and clears the warning at target', () => {
  const cfg = { ...control, distance: 200 };
  for (const policy of ['adaptive', 'fixed', 'hold']) {
    const run = M.replay(bend, cfg, policy);
    const read = (t) => Hardware.read(bend, cfg, Hardware.packet(bend, cfg, run, t), t, run);
    assert.equal(read(0).buzzer, false);
    assert.equal(read(run.coast).buzzer, policy !== 'hold');
    assert.equal(read(run.coast + 0.38).buzzer, false);
    assert.equal(read(run.coast + 3.4).warning, policy !== 'hold');
    assert.equal(read(run.duration).buzzer, false);
    near(read(run.duration).speed, run.entry);
    if (policy === 'adaptive') {
      const atTarget = read(run.coast + run.delay + run.braking);
      assert.equal(atTarget.warning, false);
      near(atTarget.distance, 48.888888889);
    }
  }
});

test('valid GPS cannot override a rejected bend or model boundary', () => {
  const sample = Hardware.packet(bend, control, null, 0);
  for (const [c, config] of [
    [{ ...bend, weak: true }, control],
    [bend, { ...control, brake: 1, grade: -8 }],
  ]) {
    const rejected = Hardware.read(c, config, sample, 0, null);
    assert.equal(rejected.connected, true);
    assert.equal(rejected.display, null);
    assert.equal(rejected.warning, false);
    assert.equal(rejected.buzzer, false);
  }
});
