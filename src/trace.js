// Recorded telemetry only. No GPS permission, file upload or external service.
'use strict';
const Trace = (() => {
  const header = 'time_s,lat,lon,speed_kmh,accuracy_m';
  const positions = 'time_s,lat,lon,accuracy_m';
  function parse(csv) {
    const lines = csv.trim().split(/\r?\n/);
    const columns = lines.shift()?.trim();
    if (![header, positions].includes(columns) || lines.length < 2 || lines.length > 5000)
      throw new Error('Use the sample header and 2 to 5,000 data rows.');
    let previous = -Infinity;
    return lines.map((s, i) => {
      const values = s.split(',').map((v) => (v.trim() === '' ? NaN : Number(v)));
      const [t, lat, lon] = values;
      const speed = columns === header ? values[3] : undefined,
        accuracy = values.at(-1);
      if (
        values.length !== (columns === header ? 5 : 4) ||
        !values.every(Number.isFinite) ||
        Math.abs(lat) > 90 ||
        Math.abs(lon) > 180 ||
        (speed != null && (speed < 0 || speed > 180)) ||
        accuracy < 0 ||
        t <= previous
      )
        throw new Error('Check numbers, units and increasing timestamps on row ' + (i + 2) + '.');
      previous = t;
      return { t, lat, lon, speed, accuracy };
    });
  }

  // A trailing estimate of along-road speed. Restrict the fit to recent,
  // contiguous fixes. Don't turn motion within the accuracy radii into speed.
  function estimate(window) {
    const first = window[0],
      last = window.at(-1);
    if (window.length < 3 || last.t - first.t < 2) return { reason: 'Collecting fixes' };
    if (last.s - first.s <= first.accuracy + last.accuracy) return { reason: 'Motion uncertain' };
    const mean = window.reduce((sum, p) => sum + (p.t - first.t), 0) / window.length;
    let num = 0,
      denom = 0;
    for (const p of window) {
      const dt = p.t - first.t - mean;
      num += dt * (p.s - first.s);
      denom += dt * dt;
    }
    const speed = (3.6 * num) / denom;
    return speed > 0 && speed <= 180 ? { speed } : { reason: 'Speed uncertain' };
  }

  function analyse(road, model, cfg, csv) {
    let prev = null,
      history = [];
    return parse(csv).map((row) => {
      const loc = road.match(road.xy([row.lon, row.lat]));
      const curve = road.curves.find((c) => c.start >= loc.s);
      const onCurve = road.curves.some((c) => c.start < loc.s && loc.s <= c.end);
      const dt = prev ? row.t - prev.t : null;
      let reason;
      if (row.accuracy > 15 || loc.error > 20) reason = 'Poor fix';
      else if (loc.ambiguous) reason = 'Ambiguous';
      else if (!prev) reason = 'First fix';
      else if (dt > 3) reason = 'Data gap';
      else if (loc.s - prev.s < -2) reason = 'Wrong direction';
      else if (loc.s - prev.s > dt * 50 + 15) reason = 'Position jump';
      prev = row.accuracy > 15 || loc.error > 20 || loc.ambiguous ? null : { ...loc, t: row.t };
      const result = {
        t: row.t,
        speed: row.speed,
        source: row.speed == null ? 'estimated' : 'recorded',
        s: loc.s,
        curve: curve?.id,
        error: loc.error,
      };
      if (row.speed == null) {
        if (reason) history = [];
        if (prev) history.push({ ...prev, accuracy: row.accuracy });
        while (history.length > 0 && row.t - history[0].t > 3) history.shift();
        if (!reason) {
          const derived = estimate(history);
          result.speed = derived.speed;
          reason = derived.reason;
        }
      }
      if (!reason && (!curve || onCurve)) reason = 'No approach';
      if (!reason && curve.weak) reason = 'Map review';
      if (reason) return { ...result, reason };
      const distance = curve.start - loc.s;
      const r = model.assess(curve, { ...cfg, distance, speed: result.speed });
      return r.ok
        ? { ...result, distance, margin: r.margin, advisory: r.target, state: r.state }
        : { ...result, reason: r.reason };
    });
  }

  function sample(road, curve) {
    const length = Math.min(300, curve.approach - 1);
    const n = Math.ceil(length / 15);
    const rows = [header];
    for (let i = 0; i < n; i++) {
      const [lon, lat] = road.ll(road.at(curve.start - ((n - i) * length) / n));
      rows.push([i, lat.toFixed(7), lon.toFixed(7), ((3.6 * length) / n).toFixed(1), 4].join(','));
    }
    return rows.join('\n') + '\n';
  }
  return { header, positions, parse, analyse, sample };
})();
if (typeof module !== 'undefined') module.exports = Trace;
