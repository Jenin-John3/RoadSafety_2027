// Research simulator. Values below are declared assumptions, not road-design standards.
'use strict';
const Model = (() => {
  const g = 9.81,
    epsilon = 1e-8;
  const surfaces = {
    dry: { label: 'Dry', side: 0.17, brake: 2.6 },
    wet: { label: 'Wet', side: 0.12, brake: 2.0 },
    poor: { label: 'Low grip', side: 0.085, brake: 1.5 },
  };
  const base = Object.freeze({
    speed: 70,
    distance: 100,
    surface: 'wet',
    sight: 150,
    reaction: 2.5,
    grade: 0,
    bank: 0,
    cap: 80,
    reserve: 10,
    vehicle: 'car',
    stale: false,
    lead: 2,
  });
  const profiles = { car: { label: 'Car', side: 1, brake: 1 }, bus: { label: 'Bus', side: 0.8, brake: 0.8 } };
  function check(cfg) {
    const ranges = {
      speed: [0, 180],
      distance: [0, 30000],
      sight: [10, 1000],
      reaction: [0.5, 6],
      grade: [-10, 10],
      bank: [-5, 10],
      cap: [5, 130],
      reserve: [0, 100],
      lead: [0, 6],
    };
    if (cfg.side != null) ranges.side = [0.05, 0.22];
    if (cfg.brake != null) ranges.brake = [1, 4];
    for (const [key, [lo, hi]] of Object.entries(ranges)) {
      if (!Number.isFinite(cfg[key]) || cfg[key] < lo || cfg[key] > hi) {
        throw new RangeError(key + ' must be between ' + lo + ' and ' + hi);
      }
    }
    if (!Object.hasOwn(surfaces, cfg.surface) || !Object.hasOwn(profiles, cfg.vehicle))
      throw new TypeError('Select a known scenario profile.');
  }

  // The lateral demand factor is a scenario assumption, independent of longitudinal braking.
  function advisory(curve, cfg) {
    check(cfg);
    const suppressed = (reason) => ({ ok: false, reason, state: 'unavailable' });
    if (cfg.stale) return suppressed('Speed feed unavailable');
    if (!Number.isFinite(curve?.radius) || curve.radius <= 0 || curve.weak)
      return suppressed(curve?.issue || 'Geometry needs review');
    const surface = surfaces[cfg.surface],
      profile = profiles[cfg.vehicle];
    const f = (cfg.side ?? surface.side) * profile.side;
    const flat = (cfg.brake ?? surface.brake) * profile.brake;
    const a = flat + (g * cfg.grade) / 100; // small-angle approximation, uphill positive
    if (a < 0.5 || f + cfg.bank / 100 <= 0) return suppressed('Outside model range');
    const lateral = 3.6 * Math.sqrt(g * curve.radius * (f + cfg.bank / 100));
    // Speed at which the assumed stopping sight distance equals the sight input.
    const at = a * cfg.reaction;
    const visibility = 3.6 * (Math.sqrt(at * at + 2 * a * cfg.sight) - at);
    const cap = Math.min(cfg.cap, curve.limit ?? Infinity);
    const bound = Math.min(lateral, visibility, cap);
    const target = 5 * Math.floor(bound / 5);
    if (!Number.isFinite(target) || target < 5) return suppressed('Outside model range');
    const constraint = bound === cap ? 'Speed cap' : bound === visibility ? 'Sight distance' : 'Curve radius';
    return { ok: true, target, constraint, lateral, visibility, cap, a, f, flat };
  }

  function distances(speed, target, reaction, a) {
    const v = speed / 3.6,
      u = target / 3.6;
    if (speed - target <= epsilon) return { response: 0, braking: 0, required: 0 };
    const response = v * reaction;
    const braking = (v * v - u * u) / (2 * a);
    return { response, braking, required: response + braking };
  }

  function projected(speed, target, distance, response, a) {
    if (speed - target <= epsilon) return Math.min(speed, target);
    const v = speed / 3.6;
    return 3.6 * Math.sqrt(Math.max((target / 3.6) ** 2, v * v - 2 * a * Math.max(0, distance - response)));
  }

  function assess(curve, cfg, remaining = cfg.reaction) {
    const adv = advisory(curve, cfg);
    if (!adv.ok) return adv;
    if (!Number.isFinite(remaining) || remaining < 0 || remaining > cfg.reaction)
      throw new RangeError('Invalid remaining response time');
    const { target, a } = adv,
      { speed, distance, reserve, lead } = cfg;
    const v = speed / 3.6,
      u = target / 3.6;
    const d = distances(speed, target, remaining, a);
    const margin = distance - d.required;
    const excess = speed - target > epsilon ? speed - target : 0;
    const warnAt = excess ? d.required + reserve + lead * v : 0;
    const available = distance - d.response;
    const demand = !excess ? 0 : available > 0 ? (v * v - u * u) / (2 * available) : Infinity;
    const entry = projected(speed, target, distance, d.response, a);
    const state = !excess
      ? 'within'
      : margin < -1e-7
        ? 'short'
        : margin < reserve - 1e-7
          ? 'tight'
          : distance <= warnAt + 1e-7
            ? 'warn'
            : 'watch';
    return {
      ...adv,
      ...d,
      margin,
      warnAt,
      excess,
      entry,
      demand,
      state,
      feasible: margin >= -1e-7,
      time: v ? distance / v : null,
    };
  }

  // An exact piecewise constant-acceleration replay. Both policies share the same driver.
  // "actual" is optional and changes the simulated response, never the initial forecast.
  function replay(curve, cfg, policy = 'adaptive', actual = {}) {
    const initial = assess(curve, cfg);
    if (!initial.ok || !cfg.speed) return null;
    if (!['adaptive', 'fixed', 'hold'].includes(policy)) throw new TypeError('Unknown warning policy');
    const v = cfg.speed / 3.6,
      u = Math.min(v, initial.target / 3.6);
    const a = actual.a ?? initial.a,
      reaction = actual.reaction ?? cfg.reaction;
    if (!(a > 0) || !Number.isFinite(a) || !Number.isFinite(reaction) || reaction < 0)
      throw new RangeError('Invalid replay parameters');
    const trigger =
      !initial.excess || policy === 'hold'
        ? 0
        : Math.min(cfg.distance, policy === 'fixed' ? 100 : initial.warnAt);
    const coast = (cfg.distance - trigger) / v;
    const delay = Math.min(trigger / v, reaction);
    const room = Math.max(0, trigger - v * delay);
    const vEnd = Math.sqrt(Math.max(u * u, v * v - 2 * a * room));
    const braking = Math.max(0, (v - vEnd) / a);
    const cruise = Math.max(0, room - (v * v - vEnd * vEnd) / (2 * a)) / vEnd;
    const duration = coast + delay + braking + cruise;
    function at(t) {
      t = Math.max(0, Math.min(t, duration));
      const b = Math.max(0, Math.min(braking, t - coast - delay));
      const x =
        v * Math.min(t, coast + delay) +
        v * b -
        (a * b * b) / 2 +
        vEnd * Math.max(0, t - coast - delay - braking);
      const phase =
        t >= duration - 1e-8
          ? 'entry'
          : t < coast
            ? 'coast'
            : t < coast + delay
              ? 'response'
              : t < coast + delay + braking
                ? 'brake'
                : 'target';
      const distance = phase === 'entry' ? 0 : Math.max(0, cfg.distance - x);
      const raw = Math.min(cfg.speed, Math.max(u * 3.6, (v - a * b) * 3.6));
      const speed = Math.abs(raw - initial.target) < epsilon ? initial.target : raw;
      const left = Math.max(0, Math.min(cfg.reaction, coast + cfg.reaction - t));
      const remain = phase === 'coast' || policy === 'hold' ? cfg.reaction : left;
      return { speed, distance, phase, t, remain };
    }
    return {
      duration,
      at,
      policy,
      trigger,
      coast,
      delay,
      braking,
      entry: at(duration).speed,
      target: initial.target,
    };
  }

  // Compare alerts starting far enough upstream to see the trigger, within one approach.
  function compare(curve, cfg) {
    const start = Math.min(500, curve.approach);
    const setup = { ...cfg, distance: start };
    const result = assess(curve, setup);
    if (!result.ok || !cfg.speed) return null;
    const adaptive = replay(curve, setup),
      fixed = replay(curve, setup, 'fixed');
    const stress = { reaction: cfg.reaction + 0.5, a: result.a * 0.8 };
    return {
      start,
      result,
      adaptive,
      fixed,
      stressAdaptive: replay(curve, setup, 'adaptive', stress),
      stressFixed: replay(curve, setup, 'fixed', stress),
    };
  }
  // For a road engineer: how far before the previous exit would each phase have
  // to begin? These are distance deficits only. We never simulate braking across
  // the previous curve or assume its geometry, bank or combined loads are safe.
  function audit(route, cfg) {
    return route.curves
      .filter((c) => !c.weak)
      .map((c) => {
        const r = assess(c, { ...cfg, distance: c.approach });
        if (!r.ok) return { curve: c, reason: r.reason };
        const upstream = (d) => Math.max(0, d - c.approach);
        const stressed = distances(cfg.speed, r.target, cfg.reaction + 0.5, r.a * 0.8);
        return {
          curve: c,
          target: r.target,
          required: r.required,
          responseLead: upstream(r.required),
          brakeLead: upstream(r.braking),
          stressedLead: upstream(stressed.required),
        };
      })
      .sort((a, b) => (b.responseLead ?? -1) - (a.responseLead ?? -1));
  }
  return { advisory, assess, distances, projected, replay, compare, audit, surfaces, profiles, base };
})();
if (typeof module !== 'undefined') module.exports = Model;
