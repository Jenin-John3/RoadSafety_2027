'use strict';
const Evaluation = (() => {
  // Independent driver trajectory integration. The trigger is the only value taken
  // from the prediction policy. Per-step acceleration is clipped at the target.
  function integrate(speed, target, space, reaction, a, dt = 0.01) {
    const u = target / 3.6;
    let v = speed / 3.6;
    space -= v * reaction;
    while (space > 1e-8 && v > u + 1e-8) {
      const h = Math.min(dt, (v - u) / a);
      const x = v * h - (a * h * h) / 2;
      if (x > space) {
        // A final fractional step, solved by bisection in time.
        let low = 0,
          high = h;
        for (let k = 0; k < 32; k++) {
          const t = (low + high) / 2;
          if (v * t - (a * t * t) / 2 > space) high = t;
          else low = t;
        }
        v -= a * low;
        break;
      }
      space -= x;
      v -= a * h;
    }
    return v * 3.6;
  }

  function timingBenchmark(route, Model, rows = false) {
    const bends = route.curves.filter((c) => !c.weak);
    const results = [];
    for (const c of bends)
      for (const speed of [30, 40, 50, 60, 70, 80])
        for (const surface of ['dry', 'wet', 'poor'])
          for (const grade of [-4, 0, 4]) {
            const cfg = { ...Model.base, speed, surface, grade };
            const scenario = Model.compare(c, cfg);
            if (!scenario) continue;
            const { target, a, excess } = scenario.result;
            if (!excess) continue;
            for (const [condition, delay, factor] of [
              ['matched', 0, 1],
              ['stress', 0.5, 0.8],
            ]) {
              const fixed = integrate(
                speed,
                target,
                scenario.fixed.trigger,
                cfg.reaction + delay,
                a * factor,
              );
              const dynamic = integrate(
                speed,
                target,
                scenario.adaptive.trigger,
                cfg.reaction + delay,
                a * factor,
              );
              const error = Math.max(
                Math.abs(
                  dynamic - (condition === 'matched' ? scenario.adaptive : scenario.stressAdaptive).entry,
                ),
                Math.abs(fixed - (condition === 'matched' ? scenario.fixed : scenario.stressFixed).entry),
              );
              results.push({
                curve: c.id,
                surface,
                speed,
                grade,
                start: scenario.start,
                target,
                condition,
                fixed,
                dynamic,
                fixedAlert: scenario.fixed.trigger,
                dynamicAlert: scenario.adaptive.trigger,
                error,
              });
            }
          }
    if (rows) return results;
    return ['matched', 'stress'].flatMap((condition) =>
      ['all', 'over 100 m', '100 m or less'].map((approach) => {
        const sample = results.filter(
          (r) =>
            r.condition === condition &&
            (approach === 'all' || (approach === 'over 100 m' ? r.start > 100 : r.start <= 100)),
        );
        const misses = (method) => sample.filter((r) => r[method] - r.target > 0.01).length;
        return {
          condition,
          approach,
          bends: new Set(sample.map((r) => r.curve)).size,
          trials: sample.length,
          fixed_misses: misses('fixed'),
          dynamic_misses: misses('dynamic'),
          lower_entry: sample.filter((r) => r.fixed - r.dynamic > 0.01).length,
          higher_entry: sample.filter((r) => r.dynamic - r.fixed > 0.01).length,
          max_error_kmh: Math.max(...sample.map((r) => r.error)).toExponential(1),
        };
      }),
    );
  }
  return { integrate, timingBenchmark };
})();
if (typeof module !== 'undefined') module.exports = Evaluation;
