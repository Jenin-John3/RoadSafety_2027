'use strict';
const Geometry = require('../src/geometry');
const Model = require('../src/model');
const route = Geometry.build(require('../data/nh181'));

function arc(radius, degrees, step, sigma = 0, seed = 1) {
  // A straight 300 m run-in, a constant-radius arc and a tangent exit.
  const angle = (degrees * Math.PI) / 180;
  const length = radius * Math.abs(angle),
    sign = Math.sign(angle);
  function random() {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function noise() {
    return sigma * Math.sqrt(-2 * Math.log(Math.max(1e-7, random()))) * Math.sin(2 * Math.PI * random());
  }
  function point(d) {
    if (d < 0) return [d, 0];
    const theta = Math.min(d, length) / radius,
      extra = Math.max(0, d - length);
    return [
      radius * Math.sin(theta) + extra * Math.cos(theta),
      sign * (radius * (1 - Math.cos(theta)) + extra * Math.sin(theta)),
    ];
  }
  const pts = [];
  for (let s = -300; s < length + 200; s += step) {
    const [x, y] = point(s);
    pts.push([x + noise(), y + noise()]);
  }
  return Geometry.line(pts);
}

function geometryBenchmark() {
  const report = [];
  for (const [step, sigma] of [
    [4, 0],
    [12, 0.5],
    [20, 1.5],
  ]) {
    const errors = [],
      entries = [];
    let cases = 0,
      extra = 0;
    for (const radius of [15, 20, 30, 45, 60, 90, 120, 180])
      for (const angle of [45, 90, 150, -45, -90, -150])
        for (let seed = 1; seed <= (sigma ? 10 : 1); seed++) {
          cases++;
          const curves = Geometry.detect(arc(radius, angle, step, sigma, seed));
          const match = curves.find(
            (c) => c.direction === (angle > 0 ? 'Left' : 'Right') && Math.abs(c.start - 300) <= 40,
          );
          extra += curves.length - Number(Boolean(match));
          if (match) {
            errors.push(Math.abs(radius - match.radius));
            entries.push(Math.abs(match.start - 300));
          }
        }
    const avg = (a) => +(a.reduce((s, x) => s + x, 0) / a.length).toFixed(2);
    report.push({
      spacing_m: step,
      noise_sd_m: sigma,
      cases,
      matched: errors.length,
      extra_detections: extra,
      radius_mae_m: avg(errors),
      entry_mae_m: avg(entries),
    });
  }
  return report;
}

const { integrate, timingBenchmark: run } = require('../src/evaluation');
const timingBenchmark = (csv) => run(route, Model, csv);

if (require.main === module) {
  if (process.argv.includes('--csv')) {
    const rows = timingBenchmark(true);
    console.log(Object.keys(rows[0]).join(','));
    for (const row of rows) console.log(Object.values(row).join(','));
  } else {
    console.log(
      'Map candidates',
      route.curves.length,
      '| Geometry review',
      route.curves.filter((c) => c.weak).length,
      '| Isolated replays',
      route.curves.filter((c) => !c.weak).length,
    );
    console.log('Synthetic geometry, before quality filters. Errors for matches only.');
    console.table(geometryBenchmark());
    console.log('Above-target approaches. Miss = entry more than 0.01 km/h above target.');
    console.table(timingBenchmark());
  }
}
module.exports = { arc, geometryBenchmark, timingBenchmark, integrate };
