// Offline screening for one short, ordered survey line. Accept geometry only.
// Properties and external URLs never enter the report or the page.
'use strict';
const Survey = (() => {
  function parse(raw, geometry) {
    let doc;
    try {
      doc = JSON.parse(raw);
    } catch {
      throw new Error('Choose a valid GeoJSON file.');
    }
    if (doc?.type === 'FeatureCollection' && doc.features?.length === 1) doc = doc.features[0];
    const line = doc?.type === 'Feature' ? doc.geometry : doc;
    if (line?.type !== 'LineString' || !Array.isArray(line.coordinates)) {
      throw new Error('Supply one LineString in travel order. Split separate roads first.');
    }
    if (line.coordinates.length < 4 || line.coordinates.length > 6000)
      throw new Error('Use 4 to 6,000 positions.');
    const coords = line.coordinates.map((p) => {
      if (
        !Array.isArray(p) ||
        p.length < 2 ||
        !Number.isFinite(p[0]) ||
        !Number.isFinite(p[1]) ||
        Math.abs(p[0]) > 180 ||
        Math.abs(p[1]) > 70
      )
        throw new Error('Use WGS84 longitude, latitude in degrees, within 70° of the equator.');
      return [p[0], p[1]];
    });
    const { xy } = geometry.projection(coords[0]);
    const { s, length } = geometry.line(coords.map(xy));
    if (length < 250 || length > 30000)
      throw new Error('Use a continuous section between 250 m and 30 km long.');
    if (s.some((x, i) => i > 0 && (x === s[i - 1] || x - s[i - 1] > 300)))
      throw new Error('Remove repeated points and gaps over 300 m.');
    return geometry.build({ coordinates: coords, parts: [[null, 0, null]] });
  }
  function screen(raw, geometry, model, cfg) {
    const route = parse(raw, geometry);
    const audit = model.audit(route, cfg);
    const scored = audit.filter((x) => !x.reason);
    const byId = new Map(audit.map((x) => [x.curve.id, x]));
    const p = model.profiles[cfg.vehicle],
      s = model.surfaces[cfg.surface];
    const csv = [
      'candidate,entry_lon,entry_lat,chainage_m,gap_m,turn,raw_radius_m,review_reason,vehicle,speed_kmh,surface,side_demand,level_decel_mps2,grade_pct,bank_pct,sight_m,scenario_cap_kmh,response_s,target_kmh,required_m,upstream_deficit_m,braking_deficit_m,stress_deficit_m',
    ];
    for (const c of route.curves) {
      const r = byId.get(c.id),
        coord = route.ll(route.at(c.start));
      csv.push(
        [
          c.id,
          ...coord.map((v) => v.toFixed(7)),
          c.start,
          c.approach,
          c.direction,
          c.radius.toFixed(2),
          c.issue || r?.reason,
          cfg.vehicle,
          cfg.speed,
          cfg.surface,
          (cfg.side ?? s.side) * p.side,
          (cfg.brake ?? s.brake) * p.brake,
          cfg.grade,
          cfg.bank,
          cfg.sight,
          cfg.cap,
          cfg.reaction,
          r?.target,
          r?.required?.toFixed(3),
          r?.responseLead?.toFixed(3),
          r?.brakeLead?.toFixed(3),
          r?.stressedLead?.toFixed(3),
        ].join(','),
      );
    }
    return {
      length: route.length,
      total: route.curves.length,
      scored: scored.length,
      short: scored.filter((r) => r.responseLead > 0).length,
      csv: csv.join('\n'),
    };
  }
  return { screen };
})();
if (typeof module !== 'undefined') module.exports = Survey;
