// Horizontal geometry only. World coordinates are metres east and north of the first fix.
'use strict';
const Geometry = (() => {
  const rad = Math.PI / 180;
  const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const mix = ([x, y], [u, v], f) => [x + (u - x) * f, y + (v - y) * f];

  function projection([lon, lat]) {
    // First-order WGS84 local tangent plane. Appropriate only for a short corridor.
    const phi = lat * rad,
      e2 = 0.00669437999;
    const w = Math.sqrt(1 - e2 * Math.sin(phi) ** 2);
    const mx = (rad * 6378137 * Math.cos(phi)) / w;
    const my = (rad * 6378137 * (1 - e2)) / w ** 3;
    return {
      xy: ([u, v]) => [(u - lon) * mx, (v - lat) * my],
      ll: ([x, y]) => [lon + x / mx, lat + y / my],
      mx,
      my,
    };
  }

  function line(points) {
    if (
      points.length < 2 ||
      points.some((p) => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite))
    )
      throw new TypeError('A line needs at least two finite coordinate pairs.');
    const s = [0];
    for (let i = 1; i < points.length; i++) s.push(s[i - 1] + dist(points[i - 1], points[i]));
    const length = s[s.length - 1];
    if (!length) throw new RangeError('Zero-length path');
    function at(d) {
      if (d <= 0) return points[0];
      if (d >= length) return points[points.length - 1];
      let l = 0,
        r = points.length - 1;
      while (r - l > 1) {
        const m = (r + l) >> 1;
        if (s[m] > d) r = m;
        else l = m;
      }
      return mix(points[l], points[r], (d - s[l]) / (s[r] - s[l]));
    }
    // Orthogonal map matching, with an independent check for nearby nonlocal segments.
    function match([x, y]) {
      const candidates = [];
      for (let i = 1; i < points.length; ++i) {
        const [a, b] = points[i - 1],
          dx = points[i][0] - a,
          dy = points[i][1] - b;
        const len = s[i] - s[i - 1];
        if (!len) continue;
        const f = clamp(((x - a) * dx + (y - b) * dy) / (len * len), 0, 1);
        candidates.push({ s: s[i - 1] + len * f, error: Math.hypot(x - a - dx * f, y - b - dy * f) });
      }
      candidates.sort((a, b) => a.error - b.error);
      const first = candidates[0];
      return {
        ...first,
        ambiguous: candidates.some((p) => Math.abs(first.s - p.s) > 60 && p.error < first.error + 8),
      };
    }
    return { points, s, length, at, match };
  }

  function curvature(a, b, c) {
    const twiceArea = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const product = dist(a, b) * dist(b, c) * dist(a, c);
    return product > 1e-6 ? (2 * twiceArea) / product : 0;
  }

  // Algebraic circle fit on the original vertices, centred to keep the normal
  // equations well conditioned. The radial residual measures circularity only.
  function fitArc(pts) {
    if (pts.length < 4) return null;
    const n = pts.length;
    const mx = pts.reduce((s, p) => s + p[0], 0) / n;
    const my = pts.reduce((s, p) => s + p[1], 0) / n;
    let xx = 0,
      xy = 0,
      yy = 0,
      xq = 0,
      yq = 0;
    for (const [u, v] of pts) {
      const x = u - mx,
        y = v - my,
        q = x * x + y * y;
      xx += x * x;
      xy += x * y;
      yy += y * y;
      xq += x * q;
      yq += y * q;
    }
    const det = 2 * (xx * yy - xy * xy);
    if (det <= 1e-8 * (xx + yy) ** 2) return null;
    const cx = mx + (xq * yy - yq * xy) / det;
    const cy = my + (yq * xx - xq * xy) / det;
    const radii = pts.map(([x, y]) => Math.hypot(x - cx, y - cy));
    const radius = radii.reduce((s, r) => s + r, 0) / n;
    const error = Math.sqrt(radii.reduce((s, r) => s + (r - radius) ** 2, 0) / n);
    return { radius, error };
  }

  function detect(road, span = 16) {
    const step = 4,
      n = Math.floor(road.length / step);
    const smoothed = [];
    // Resample by chainage, then smooth positions with a short Gaussian kernel.
    const weights = Array.from({ length: 11 }, (_, i) => Math.exp(-0.5 * ((i - 5) / 2) ** 2));
    const sum = weights.reduce((a, b) => a + b, 0);
    for (let j = 0; j <= n; j++) {
      let x = 0,
        y = 0;
      weights.forEach((w, i) => {
        const p = road.at((j + i - 5) * step);
        x += (p[0] * w) / sum;
        y += (p[1] * w) / sum;
      });
      smoothed.push([x, y]);
    }
    const curves = [],
      h = Math.max(1, Math.round(span / step));
    let group = [];
    function flush() {
      if (!group.length) return;
      const values = group;
      group = [];
      const angle = values.reduce((a, b) => a + (Math.abs(b.k) * step) / rad, 0);
      if (angle < 18 || values.length < 7) return;
      const start = values[0].s - step / 2,
        end = values.at(-1).s + step / 2;
      const radii = values.map((p) => 1 / Math.abs(p.k)).sort((a, b) => a - b);
      const local = radii[Math.floor((radii.length - 1) * 0.2)];
      const trim = Math.min(12, (end - start) / 4);
      const fit = fitArc(road.points.filter((_, i) => road.s[i] >= start + trim && road.s[i] <= end - trim));
      // Tangent tails bias short arcs. Only accept a coherent circle, and keep
      // the tighter local estimate on compound alignments with a broad fit.
      const circular = Boolean(fit && fit.error <= Math.max(0.35, 0.05 * fit.radius));
      const radius = circular && fit.radius <= local * 1.25 ? fit.radius : local;
      const gaps = road.s.slice(1).map((s, i) => (s >= start && road.s[i] <= end ? s - road.s[i] : 0));
      curves.push({
        id: 'C' + String(curves.length + 1).padStart(2, '0'),
        start,
        end,
        radius,
        angle,
        local,
        fit,
        circular,
        direction: values[0].k > 0 ? 'Left' : 'Right',
        gap: Math.max(...gaps),
        support: road.s.filter((s) => s >= start && s <= end).length,
      });
    }
    for (let i = h + 3; i <= n - h - 3; i++) {
      const k = curvature(smoothed[i - h], smoothed[i], smoothed[i + h]);
      if (Math.abs(k) < 1 / 320) continue;
      if (group.length && (group.at(-1).k * k < 0 || i * step - group.at(-1).s > 12)) flush();
      group.push({ s: i * step, k });
    }
    flush();
    return curves;
  }

  function build(data) {
    const proj = projection(data.coordinates[0]);
    const road = line(data.coordinates.map(proj.xy));
    const curves = detect(road);
    const alternate = detect(road, 24);
    curves.forEach((c, i) => {
      const j = data.parts.findLastIndex(([, idx]) => road.s[idx] <= (c.start + c.end) / 2);
      const [way, , limit] = data.parts[j];
      const other = alternate.find(
        (t) =>
          t.direction === c.direction &&
          Math.min(t.end, c.end) - Math.max(t.start, c.start) > 0.5 * (c.end - c.start),
      );
      const approach = c.start - (i ? curves[i - 1].end : 0);
      const issue =
        c.support < 4 || c.gap > 55
          ? 'Sparse geometry'
          : c.angle > 210
            ? 'Complex alignment'
            : !other ||
                Math.abs(other.local / c.local - 1) > 0.25 ||
                (c.circular && c.fit.radius > c.local * 1.5)
              ? 'Unstable radius'
              : approach < 20
                ? 'Linked bends'
                : '';
      Object.assign(c, {
        way,
        limit,
        alternate: other?.local ?? null,
        approach,
        issue,
        weak: Boolean(issue),
      });
    });
    return { ...road, ...proj, curves };
  }
  return { clamp, projection, dist, line, curvature, fitArc, detect, build };
})();
if (typeof module !== 'undefined') module.exports = Geometry;
