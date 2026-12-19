// Offline terrain renderer. The DEM is a visual layer only. It never sets road grade.
'use strict';
function createMap(canvas, road, data, terrain, pick) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const bg = document.createElement('canvas');
  // Delta-coded, zigzag varints, row-major. No runtime downloads or native endianness assumption.
  const z = new Int16Array(terrain.width * terrain.height);
  {
    const bytes = atob(terrain.grid);
    for (let i = 0, j = 0, k = 0; i < z.length; i++) {
      let byte,
        shift = 0,
        v = 0;
      do {
        byte = bytes.charCodeAt(j++);
        v |= (byte & 127) << shift;
        shift += 7;
      } while (byte & 128);
      k += (v >>> 1) ^ -(v & 1);
      z[i] = k;
    }
  }
  const origin = road.xy([terrain.lon, terrain.lat]);
  const [mx, my] = [road.mx / 3600, road.my / 3600];
  const { clamp } = Geometry;
  const mint = '#58f5d1',
    coral = '#ff725f',
    gold = '#ffce74',
    white = '#f5fafb';
  const font = 'Manrope, sans-serif',
    mono = 'Plex, monospace';
  const paths = data.paths.map(([kind, pts]) => {
    const p = pts.map(road.xy),
      x = p.map((v) => v[0]),
      y = p.map((v) => v[1]);
    return { kind, p, box: [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)] };
  });
  const places = data.places.map(([lon, lat, name]) => [road.xy([lon, lat]), name]);
  const marks = road.curves.map((c) => [road.at((c.start + c.end) / 2), c]);
  let w = 0,
    h = 0,
    dpr = 1,
    cx = 0,
    cy = 0,
    zoom = 1,
    dirty = true,
    shown,
    drag = null,
    scheduled = false;
  const screen = ([x, y]) => [(x - cx) * zoom + w / 2, (cy - y) * zoom + h / 2];
  const world = ([x, y]) => [(x - w / 2) / zoom + cx, cy - (y - h / 2) / zoom];

  function terrainLayer(g) {
    // Sample the terrain once per camera move. Bicubic interpolation keeps contours continuous.
    const W = Math.ceil(w),
      H = Math.ceil(h);
    const image = g.createImageData(W, H),
      bytes = image.data;
    const grid = new Float32Array((W + 2) * (H + 2));
    const stride = W + 2;
    const cubic = (a, b, c, d, t) =>
      b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
    const cols = new Float32Array(terrain.width);
    for (let y = -1; y <= H; y++) {
      const v = clamp((origin[1] - cy + (y - h / 2) / zoom) / my, 1, terrain.height - 2.001);
      const j = Math.floor(v),
        f = v - j,
        n = terrain.width;
      for (let x = 0; x < n; x++) {
        const k = j * n + x;
        cols[x] = cubic(z[k - n], z[k], z[k + n], z[k + 2 * n], f);
      }
      for (let x = -1; x <= W; x++) {
        const u = clamp((cx - origin[0] + (x - w / 2) / zoom) / mx, 1, n - 2.001),
          i = Math.floor(u);
        grid[(y + 1) * stride + x + 1] = cubic(cols[i - 1], cols[i], cols[i + 1], cols[i + 2], u - i);
      }
    }
    const interval = zoom > 1.4 ? 5 : zoom > 0.55 ? 10 : zoom > 0.16 ? 25 : zoom > 0.09 ? 50 : 100;
    let seed = 130048;
    for (let y = 0, k = 0; y < H; y++)
      for (let x = 0; x < W; x++, k += 4) {
        const i = (y + 1) * stride + x + 1,
          alt = grid[i];
        const dx = (grid[i + 1] - grid[i - 1]) / 2,
          dy = (grid[i + stride] - grid[i - stride]) / 2;
        const slope = Math.sqrt(dx * dx + dy * dy),
          light = (0.52 + (dx + dy) * zoom * 1.35) / Math.sqrt(1 + 4 * slope * slope * zoom * zoom);
        const step = Math.round(alt / interval);
        const stripe = Math.max(0, 1 - Math.abs(alt - step * interval) / Math.max(0.0001, slope * 1.04));
        const line = stripe * (step % 5 === 0 ? 24 : 12);
        seed = (1664525 * seed + 1013904223) >>> 0;
        const a = clamp((light + 0.7) / 1.75, 0, 1),
          noise = (seed / 4294967296 - 0.5) * 8;
        const u = (cx - origin[0] + (x - w / 2) / zoom) / mx,
          v = (origin[1] - cy + (y - h / 2) / zoom) / my;
        const fade = clamp(Math.min(u, v, terrain.width - u, terrain.height - v) / 55, 0, 1);
        bytes[k] = 12 + (24 * a + line - 2) * fade + noise;
        bytes[k + 1] = 31 + (39 * a + line * 1.35 - 3) * fade + noise;
        bytes[k + 2] = 39 + (34 * a + line * 1.32 - 4) * fade + noise;
        bytes[k + 3] = 255;
      }
    const raster = document.createElement('canvas');
    raster.width = W;
    raster.height = H;
    raster.getContext('2d').putImageData(image, 0, 0);
    g.drawImage(raster, 0, 0, w, h);
    const shade = g.createRadialGradient(w * 0.47, h * 0.46, 0, w * 0.47, h * 0.46, Math.max(w, h) * 0.72);
    shade.addColorStop(0, '#00000000');
    shade.addColorStop(1, '#0410159c');
    g.fillStyle = shade;
    g.fillRect(0, 0, w, h);
  }

  function path(points, smooth = false) {
    const p = new Path2D();
    if (!points.length) return p;
    p.moveTo(...points[0]);
    for (let i = 1; i < points.length - 1; i++) {
      const [x, y] = points[i],
        [u, v] = points[i + 1];
      if (smooth) p.quadraticCurveTo(x, y, (x + u) / 2, (y + v) / 2);
      else p.lineTo(x, y);
    }
    p.lineTo(...points.at(-1));
    return p;
  }
  function stroke(g, p, color, size, dash = []) {
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = color;
    g.lineWidth = size;
    g.setLineDash(dash);
    g.stroke(p);
    g.setLineDash([]);
  }
  function disk(g, x, y, r, color, line, width = 1) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = color;
    g.fill();
    if (line) {
      g.strokeStyle = line;
      g.lineWidth = width;
      g.stroke();
    }
  }
  function text(g, value, x, y, style, color, align = 'left') {
    g.fillStyle = color;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.font = style;
    g.fillText(value, x, y);
  }
  // A visual-only moving average softens digitised corners without changing chainage.
  const point = (d) => {
    const a = road.at(d - 5),
      b = road.at(d - 2.5),
      c = road.at(d),
      e = road.at(d + 2.5),
      f = road.at(d + 5);
    return screen([
      (a[0] + 2 * b[0] + 3 * c[0] + 2 * e[0] + f[0]) / 9,
      (a[1] + 2 * b[1] + 3 * c[1] + 2 * e[1] + f[1]) / 9,
    ]);
  };
  function section(a, b) {
    const pts = [point(a)],
      step = clamp(5 / zoom, 1, 12);
    for (let s = a + step; s < b; s += step) pts.push(point(s));
    pts.push(point(b));
    return path(pts, true);
  }
  function direction(s) {
    const a = point(s - 1),
      b = point(s + 1);
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  }
  function baseLayer() {
    bg.width = canvas.width;
    bg.height = canvas.height;
    const g = bg.getContext('2d', { alpha: false });
    g.scale(dpr, dpr);
    terrainLayer(g);
    const [l, t] = world([-15, -15]),
      [r, b] = world([w + 15, h + 15]);
    for (const {
      kind,
      p,
      box: [x1, y1, x2, y2],
    } of paths) {
      if (x1 > r || x2 < l || y1 > t || y2 < b) continue;
      const track = path(p.map(screen), true);
      if (kind === 'water') stroke(g, track, '#538da69a', clamp(zoom * 3, 1.4, 12));
      else if (kind === 'rail') {
        stroke(g, track, '#0e2028aa', 3.3);
        stroke(g, track, '#82959a88', 1.8, [4, 5]);
      } else stroke(g, track, '#7b92945c', clamp(zoom * 1.5, 0.6, 4));
    }
    // Small surveying crosses and the names from the local OSM extract.
    const space = 10 ** Math.round(Math.log10(140 / zoom));
    const jump = space * zoom < 85 ? space * 2 : space * zoom > 245 ? space / 2 : space;
    for (let x = Math.ceil(l / jump) * jump; x < r; x += jump)
      for (let y = Math.ceil(b / jump) * jump; y < t; y += jump) {
        const [u, v] = screen([x, y]);
        g.fillStyle = '#cbf2fa3b';
        g.fillRect(u - 4, v, 9, 1);
        g.fillRect(u, v - 4, 1, 9);
      }
    const corridor = shown.mode === 'corridor';
    const route = zoom < 0.4 ? path(road.points.map(screen)) : section(0, road.length);
    const size = clamp(zoom * 8, 5, 27);
    g.shadowColor = '#001013bb';
    g.shadowBlur = 10;
    stroke(g, route, '#10191e', size + 5);
    g.shadowBlur = 0;
    stroke(g, route, '#aab8bb', size + 1.5);
    stroke(g, route, '#43515a', size);
    if (size > 9) stroke(g, route, '#c2cbd0', 1.2, [7, 10]);
    for (const [p, name] of places) {
      const [x, y] = screen(p);
      if (x < 10 || x > w - 10 || y < 28 || y > h - 20) continue;
      g.shadowColor = '#071018';
      g.shadowBlur = 5;
      if (zoom > 0.1 || ['Burliar', 'Kallar', 'Marapalam', 'Mettupalayam'].includes(name)) {
        disk(g, x, y, 2.8, '#c0d0d2');
        text(g, name, x, y - 15, '700 12px ' + font, '#d6e2e3', 'center');
      }
      g.shadowBlur = 0;
    }
    if (corridor) {
      for (const [p, c] of [...marks].sort((a, b) => Number(b[1].weak) - Number(a[1].weak))) {
        const [x, y] = screen(p);
        const color = c.weak ? '#86929c' : c.radius < 30 ? coral : mint;
        disk(g, x, y, clamp(2.8 + zoom * 9, 3.4, 8), color, '#0a161acc', 1);
      }
    }
    const dist =
      [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000].filter((x) => x * zoom <= 100).at(-1) ||
      1;
    const scale = document.querySelector('#scale');
    scale.style.width = dist * zoom + 'px';
    scale.innerHTML = '<span>' + (dist >= 1000 ? dist / 1000 + ' km' : dist + ' m') + '</span>';
    dirty = false;
  }

  function rect(g, x, y, width, height, fill, border, radius = 9) {
    g.beginPath();
    g.roundRect(x, y, width, height, radius);
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = border;
    g.lineWidth = 1;
    g.stroke();
  }
  function label(x, y, value, color = white) {
    const g = ctx;
    g.font = '600 12px ' + mono;
    const len = g.measureText(value).width + 20;
    x = clamp(x, len / 2 + 6, w - len / 2 - 6);
    rect(g, x - len / 2, y - 14, len, 28, '#0a151ef2', '#ffffff30', 7);
    text(g, value, x, y, '500 12px ' + mono, color, 'center');
  }
  function pin(c, color) {
    const g = ctx,
      compact = w < 590;
    const mid = (c.start + c.end) / 2,
      [x, y] = point(mid);
    const dx = compact ? 24 : 44,
      dy = compact ? 48 : 66;
    const width = compact ? 136 : 158,
      left = clamp(x - dx - width, 10, w - width - 10);
    let top = y - dy - 43;
    if (left < 262 && top < 155) top = y + dy;
    if (top > h - 178 || top < 10) top = y - dy - 43;
    if (x < -20 || x > w + 20 || y < -20 || y > h + 20) return;
    const sign = document.getElementById('sign');
    const signBottom = sign.hidden
      ? 0
      : sign.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top;
    const controls = document.querySelector('.map-head').getBoundingClientRect();
    const overlay = document.getElementById(shown.mode === 'compare' ? 'plot' : 'player');
    const limit = overlay.hidden ? h - 34 : overlay.offsetTop - 12;
    if (top > y && top + 54 > limit && limit - y >= 80) top = limit - 54;
    const conflict =
      (left < 222 && top < signBottom + 8) ||
      (left < controls.width + 32 && top < controls.bottom - canvas.getBoundingClientRect().top + 8);
    if (
      (compact && shown.mode === 'compare') ||
      conflict ||
      top + 54 > limit ||
      top < 0
    ) {
      disk(g, x, y, 5, color, '#17262b', 2);
      return;
    }
    let px = left + width - 16;
    if (left < x && x < left + width) px = x;
    const py = top < y ? top + 54 : top;
    stroke(
      g,
      path([
        [x, y],
        [x + (px - x) * 0.6, y + (py - y) * 0.76],
        [px, py],
      ]),
      color,
      1.4,
    );
    disk(g, x, y, 5, color, '#17262b', 2);
    rect(g, left, top, width, 54, '#0b161df7', '#ffffff40', 10);
    text(g, c.id + '  ' + c.direction + ' turn', left + 13, top + 17, '800 13px ' + font, white);
    text(
      g,
      'R ' + c.radius.toFixed(1) + ' m  ·  ' + Math.round(c.angle) + '°',
      left + 13,
      top + 37,
      '500 11px ' + mono,
      color,
    );
  }

  function vehicle(s) {
    const g = ctx,
      [x, y] = point(s);
    g.save();
    g.translate(x, y);
    g.rotate(direction(s) + Math.PI / 2);
    disk(g, 0, 0, 35, '#3fe7dd18', '#65fce844');
    disk(g, 0, 0, 26, '#4af6dd22');
    g.shadowBlur = 14;
    g.shadowColor = '#000c';
    disk(g, 0, 0, 19, '#113a3f', '#f0fffc', 2.5);
    g.shadowBlur = 0;
    g.fillStyle = mint;
    g.fill(new Path2D('M0 -13 L10 10 L0 6 L-10 10 Z'));
    g.restore();
  }
  function tick(s, color, width = 3) {
    const [x, y] = point(s);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(direction(s));
    stroke(
      ctx,
      path([
        [0, -14],
        [0, 14],
      ]),
      '#071923',
      width + 3,
    );
    stroke(
      ctx,
      path([
        [0, -14],
        [0, 14],
      ]),
      color,
      width,
    );
    ctx.restore();
  }
  function draw() {
    if (!shown || !w || !h) return;
    if (dirty) baseLayer();
    const g = ctx;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.drawImage(bg, 0, 0, w, h);
    const { curve: c, mode, now, result, comparison, config } = shown;
    const danger = !result.ok
      ? '#9caaba'
      : result.state === 'short'
        ? coral
        : ['tight', 'warn'].includes(result.state)
          ? gold
          : mint;
    if (mode === 'corridor') {
      const [x, y] = point((c.start + c.end) / 2);
      disk(g, x, y, 12, '#ffffff08', white, 2);
      label(x, y - 35, c.id);
      return;
    }
    const compare = mode === 'compare' && comparison;
    const d = compare ? comparison.start : now.distance,
      s = c.start - d;
    const thick = clamp(zoom * 5.5, 6, 18);
    const color = !result.ok ? '#a1a8af' : compare ? gold : danger === mint ? gold : danger;
    const curve = section(c.start, c.end);
    g.shadowBlur = 22;
    g.shadowColor = color + '70';
    stroke(g, curve, color, thick + 2);
    g.shadowBlur = 0;
    const approach = section(s, c.start);
    if (d > 0.5) {
      stroke(g, approach, mint, thick);
      for (let i = s + 37 / zoom; i < c.start - 20 / zoom; i += 42 / zoom) {
        const [x, y] = point(i);
        g.save();
        g.translate(x, y);
        g.rotate(direction(i));
        stroke(
          g,
          path([
            [-2, -2.6],
            [1, 0],
            [-2, 2.6],
          ]),
          '#164c48a0',
          1.8,
        );
        g.restore();
      }
    }
    tick(c.start, white);
    if (compare && result.excess) {
      [
        ['Dynamic', comparison.adaptive.trigger, mint, -1],
        ['Fixed', comparison.fixed.trigger, coral, 1],
      ].forEach(([name, dist, col, side]) => {
        const pos = c.start - dist;
        tick(pos, col, 4);
        const [x, y] = point(pos);
        label(x, y + side * 38, name + ' ' + Math.round(dist) + ' m', col);
      });
    } else if (!compare && d * zoom > 132) {
      const [x, y] = point(c.start - d / 2),
        angle = direction(c.start - d / 2);
      const sign = Math.cos(angle) < 0 ? -1 : 1;
      label(x - Math.sin(angle) * sign * 33, y + Math.cos(angle) * sign * 33, Math.round(d) + ' m');
    }
    vehicle(s);
    pin(c, color);
    if (!compare) {
      const [x, y] = point(s),
        small = w < 580;
      if (x > 0 && x < w && y > 0 && y < h && d * zoom > 55 && !config.stale)
        label(x, y + (small ? 44 : 49), Math.round(now.speed) + ' km/h', mint);
    }
  }

  function fit() {
    if (!shown || !w || !h) return;
    const { mode, curve: c, config, comparison } = shown;
    const top = mode === 'corridor' ? 115 : mode === 'compare' && w < 590 ? 112 : 80;
    const bottom = mode === 'compare' && comparison ? (w < 600 ? 230 : 316) : mode === 'corridor' ? 115 : 159;
    const left = w < 590 ? 38 : Math.min(w * 0.21, 194),
      right = w < 590 ? 75 : 100;
    const points = [];
    if (mode === 'corridor') points.push(...road.points);
    else {
      const distance = mode === 'compare' && comparison ? comparison.start : config.distance;
      const from = c.start - Math.max(distance + 23, 115);
      const to = c.end + Math.min(125, 32 + distance * 0.37);
      for (let s = from; s <= to; s += 4) points.push(road.at(s));
    }
    const xs = points.map((p) => p[0]),
      ys = points.map((p) => p[1]);
    const minX = Math.min(...xs),
      maxX = Math.max(...xs),
      minY = Math.min(...ys),
      maxY = Math.max(...ys);
    const needX = Math.max(1, maxX - minX),
      needY = Math.max(1, maxY - minY);
    const ww = Math.max(w - left - right, w * 0.58),
      hh = Math.max(h - top - bottom, h * 0.29);
    zoom = Math.max(0.01, Math.min(ww / needX, hh / needY, 4.25) * 0.88);
    cx = (minX + maxX) / 2 + (mode === 'corridor' ? 0 : (right - left) / (2 * zoom));
    cy = (minY + maxY) / 2 + (top - bottom) / (2 * zoom);
    dirty = true;
    request();
  }

  function request() {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        draw();
      });
    }
  }
  function resize() {
    const scale = Math.min(2, window.devicePixelRatio || 1);
    // Setting the backing size clears the canvas even if its size is unchanged.
    if (canvas.clientWidth === w && canvas.clientHeight === h && dpr === scale) return;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    dpr = scale;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    fit();
    if (shown) draw();
  }
  function magnify(ratio, x = w / 2, y = h / 2) {
    const a = world([x, y]);
    zoom = clamp(zoom * ratio, 0.01, 10);
    const b = world([x, y]);
    cx += a[0] - b[0];
    cy += a[1] - b[1];
    dirty = true;
    request();
  }
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (w < 590 && !e.ctrlKey) return;
      e.preventDefault();
      magnify(e.deltaY > 0 ? 0.81 : 1.23, e.offsetX, e.offsetY);
    },
    { passive: false },
  );
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, cx, cy };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    cx = drag.cx - (e.clientX - drag.x) / zoom;
    cy = drag.cy + (e.clientY - drag.y) / zoom;
    dirty = true;
    request();
  });
  canvas.addEventListener('pointerup', (e) => {
    if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6 && shown.mode === 'corridor') {
      const nearest = marks
        .map(([p, c]) => [Geometry.dist(screen(p), [e.offsetX, e.offsetY]), c])
        .sort((a, b) => a[0] - b[0])[0];
      if (nearest[0] <= 22) pick(nearest[1]);
    }
    drag = null;
  });
  canvas.addEventListener('pointercancel', () => {
    drag = null;
  });
  document.querySelector('#in').onclick = () => magnify(1.35);
  document.querySelector('#out').onclick = () => magnify(1 / 1.35);
  document.querySelector('#fit').onclick = fit;
  new ResizeObserver(resize).observe(canvas);
  resize();
  return {
    show(state, reset = false) {
      if (!shown || state.mode !== shown.mode || state.curve !== shown.curve) reset = true;
      shown = state;
      if (reset) fit();
      else request();
    },
    draw,
  };
}
