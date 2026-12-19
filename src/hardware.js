// A software bench. The virtual GPS delivers speed and a map-matched position
// along the selected road, not live coordinates or readings from a device.
'use strict';
const Hardware = (() => {
  const engine = typeof module !== 'undefined' ? require('./model.js') : Model;
  const hz = 5,
    expiry = 0.6;
  // The replay is continuous. Sample it at 5 Hz, with an extra reading on
  // transitions so the panel and brake lamp change at the exact model event.
  function packet(curve, cfg, run, time) {
    if (cfg.stale) return null;
    let stamp = Math.floor(time * hz + 1e-9) / hz;
    if (run) {
      for (const event of [
        run.coast,
        run.coast + run.delay,
        run.coast + run.delay + run.braking,
        run.duration,
      ]) {
        if (event <= time) stamp = Math.max(stamp, event);
      }
    }
    const reading = run ? run.at(stamp) : cfg;
    return { stamp, speed: reading.speed, position: curve.start - reading.distance };
  }

  // Bad input must never leave a previous target or a latched buzzer behind.
  function read(curve, cfg, reading, time, run) {
    const off = { connected: false, display: null, warning: false, buzzer: false, reason: 'No GPS signal' };
    if (
      cfg.stale ||
      !reading ||
      ![time, reading.stamp, reading.speed, reading.position].every(Number.isFinite)
    )
      return off;
    const age = time - reading.stamp;
    if (
      reading.stamp < 0 ||
      age < -1e-7 ||
      age > expiry + 1e-7 ||
      reading.speed < 0 ||
      reading.speed > 180 ||
      reading.position < -1e-7 ||
      reading.position > curve.start + 1e-7
    )
      return off;
    const speed = reading.speed,
      distance = Math.max(0, curve.start - reading.position);
    const sample = run?.at(reading.stamp);
    const assessment = engine.assess(curve, { ...cfg, speed, distance }, sample?.remain);
    const data = { ...off, connected: true, speed, distance, stamp: reading.stamp };
    if (!assessment.ok) return { ...data, reason: assessment.reason };
    const warning =
      !!assessment.excess &&
      (run?.policy === 'fixed'
        ? distance <= 100 + 1e-7
        : run?.policy !== 'hold' &&
          ((run && reading.stamp >= run.coast) || distance <= assessment.warnAt + 1e-7));
    const since = time - (run?.coast ?? 0);
    const buzzer = warning && since >= 0 && since < 0.36 && sample?.phase !== 'entry';
    return {
      ...data,
      display: assessment.target,
      warning,
      buzzer,
      required: assessment.required,
      reason: '',
    };
  }
  return { packet, read, hz, expiry };
})();
if (typeof module !== 'undefined') module.exports = Hardware;

// Draw a virtual workbench at device resolution. The board shapes show the
// signal path and are deliberately illustrative, never a pinout for wiring.
function createBench(canvas) {
  const g = canvas.getContext('2d');
  const mint = '#56eed0',
    blue = '#8eb3ff',
    gold = '#ffca6a',
    red = '#ff8374',
    pale = '#f0f5f9',
    dim = '#b6c6d4';
  const metal = ['#8094a3', '#f6f7f1', '#bfced2', '#758493'],
    black = ['#414d55', '#222f38', '#111921'];
  function gradient(x, y, w, h, stops) {
    const c = g.createLinearGradient(x, y, x + w, y + h);
    stops.forEach((ink, i) => c.addColorStop(i / (stops.length - 1), ink));
    return c;
  }
  function rect(x, y, w, h, r, col, edge) {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fillStyle = Array.isArray(col) ? gradient(x, y, w, h, col) : col;
    g.fill();
    if (edge) {
      g.lineWidth = 1;
      g.strokeStyle = edge;
      g.stroke();
    }
  }
  function circle(x, y, r, ink, stroke) {
    g.beginPath();
    g.arc(x, y, r, 0, 2 * Math.PI);
    g.fillStyle = ink;
    g.fill();
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = 1;
      g.stroke();
    }
  }
  function mark(text, x, y, size, color = pale, weight = 700, mono = false, align = 'center') {
    g.font = weight + ' ' + size + 'px ' + (mono ? 'Plex, monospace' : 'Manrope, sans-serif');
    g.fillStyle = color;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillText(text, x, y);
  }
  function line(points, color, width = 1) {
    g.beginPath();
    g.moveTo(...points[0]);
    for (const p of points.slice(1)) g.lineTo(...p);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  }
  function glow(x, y, r, color, on = true) {
    circle(x, y, r + 2, '#070e12');
    if (on) {
      g.save();
      g.shadowBlur = 16;
      g.shadowColor = color;
      circle(x, y, r, color);
      circle(x, y, r * 0.6, '#fff9');
      g.restore();
    } else circle(x, y, r, '#596068');
  }
  function raised(x, y, w, h, r, d, top, side = '#0a1116', edge = '#ffffff28') {
    g.save();
    g.shadowColor = '#000b';
    g.shadowOffsetY = d + 4;
    g.shadowBlur = 2 * d + 8;
    rect(x, y + d, w, h, r, side);
    g.restore();
    for (let k = d; k > 0; k -= 1) rect(x, y + k, w, h, r, side);
    rect(x, y, w, h, r, top, edge);
  }
  function screw(x, y) {
    circle(x, y, 6, '#0e1b22', '#8c9988');
    circle(x, y, 4, gradient(x - 4, y - 3, 8, 6, metal));
    line(
      [
        [x - 2, y + 1.6],
        [x + 2, y - 1.6],
      ],
      '#233845',
      1.35,
    );
  }
  function resistor(x, y, rot = false) {
    g.save();
    g.translate(x, y);
    if (rot) g.rotate(Math.PI / 2);
    rect(-6, -3, 12, 6, 1, metal);
    rect(-3.4, -3.1, 6.8, 6.1, 0.5, '#272c36');
    g.restore();
  }
  function gps(x, y, connected) {
    g.save();
    g.translate(x, y);
    g.transform(0.986, -0.092, 0.092, 0.918, 0, 0);
    raised(-77, -85, 154, 170, 8, 6, ['#3269a6', '#144e80', '#173757'], '#112a41', '#6595bb');
    for (const i of [-1, 1]) for (const j of [-1, 1]) screw(i * 66, j * 74);
    for (let i = 0; i < 7; i++) {
      const v = 40 - i * 4;
      line(
        [
          [-70, 27 + i * 3],
          [-56, 27 + i * 3],
          [-v, 24 + i * 3],
          [-v, 60],
          [52 - i * 6, 60],
        ],
        '#4081aa',
        1.1,
      );
      line(
        [
          [64 - i * 4, -22],
          [64 - i * 4, -59 + i * 2],
          [42, -69 + i * 2],
        ],
        '#4081aa',
        0.9,
      );
    }
    raised(-55, -68, 110, 105, 9, 8, ['#f2e2bc', '#baa479'], '#8c764e');
    raised(-48, -61, 96, 91, 6, 4, ['#e2dcb8', '#dfc999', '#f0e1bc'], '#c5b185');
    rect(-42, -55, 84, 79, 4, ['#c9b091', '#e8d6bc', '#ebd4ad', '#bf9e81'], '#faf4d4');
    circle(0, -16, 7, '#c9ae83');
    circle(0, -16, 5, gradient(-5, -21, 10, 12, metal));
    for (let i = 0; i < 3; i++) resistor(-63, -22 + i * 21, true);
    raised(-45, 52, 48, 16, 2, 2, black);
    mark('GPS', -21, 60, 11, '#ccd9dd', 500, true);
    glow(45, 59, 5, mint, connected);
    for (let i = 0; i < 3; i++) resistor(i * 10 + 11, 59, true);
    for (let i = -1; i <= 1; i++) rect(66, -12 + i * 13, 19, 8, 1, ['#af8b45', '#ffdc8b']);
    rect(69, -28, 13, 41, 2, black);
    g.restore();
  }
  function controller(x, y, active, blink) {
    g.save();
    g.translate(x, y);
    g.transform(0.996, -0.057, 0.059, 0.938, 0, 0);
    raised(-82, -124, 164, 248, 8, 8, ['#206660', '#0b4747', '#063333'], '#082625', '#40837f');
    for (const side of [-1, 1]) {
      screw(side * 69, -111);
      screw(side * 69, 111);
      for (let j = -1; j <= 1; j++)
        line(
          [
            [side * 45, 80 + j * 5],
            [side * 45, 61 + j * 4],
            [side * 28, 42 + j * 4],
            [side * 28, 0],
          ],
          '#20817a',
        );
      rect(side * 68 - 7, -98, 14, 196, 3, black);
      for (let i = 0; i < 15; i++) {
        const cy = -91 + i * 13;
        rect(side * 68 - 4, cy - 3, 8, 9, 1, '#0d151c', '#5d6874');
        rect(side * 68 - 2, cy - 4, 4.5, 9, 1, metal);
        rect(side * 68 - 2, cy - 4, 4.5, 4.5, 0.5, '#ffdb87');
        if (i % 3 === 0) resistor(side * 52, cy, true);
      }
      for (let i = 0; i < 11; i++) rect(side * 43 - 5, -57 + i * 8, 10, 5, 1, metal);
      for (let i = 0; i < 3; i++) resistor(side * (17 + i * 13), 42, true);
      raised(side * 40 - 9, 86, 17, 17, 2, 2, metal);
      circle(side * 40, 94, 6, '#20272b');
    }
    raised(-44, -117, 88, 146, 2, 3, ['#112029', '#151a20']);
    const antenna = [];
    for (let i = 0; i <= 8; i++) {
      const x = -35 + 8 * i;
      const y = i % 2 ? -83 : -106;
      antenna.push([x, y], [x + 8, y]);
    }
    line(antenna, '#c1a06b', 3.6);
    raised(-42, -71, 84, 92, 4, 4, ['#84949b', '#e7ece8', '#dcded8', '#849093'], '#55636b');
    rect(-39, -68, 78, 86, 3, '#ffffff0a', '#687c7c');
    mark('ESP32', 0, -35, 19, '#30414b', 500, true);
    mark('SIM', 0, -12, 11, '#3e5455', 500, true);
    for (let i = 0; i < 6; i++) resistor(-30 + i * 12, 57, true);
    raised(-15, 70, 30, 24, 2, 3, black);
    glow(-45, 71, 4, mint);
    glow(45, 71, 4, active ? blue : red, !active || blink);
    raised(-21, 105, 42, 23, 5, 4, metal, '#4f5f64');
    rect(-16, 121, 32, 8, 4, '#172128');
    rect(-10, 124, 20, 2, 1, '#91a0a5');
    g.restore();
  }

  function display(x, y, state, curve) {
    const col = state.display == null ? dim : state.warning ? gold : mint;
    g.save();
    g.translate(x, y);
    raised(-131, -77, 262, 154, 12, 9, ['#4b5864', '#24323e', '#101a21'], '#060d11', '#6a7983');
    rect(-117, -63, 234, 126, 7, '#040d10', '#526471');
    for (const side of [-1, 1]) for (const end of [-1, 1]) screw(side * 122, end * 68);
    for (let i = -22; i <= 22; i++) for (let j = -11; j <= 11; j++) circle(i * 5, j * 5, 0.83, '#253337');
    if (state.display != null) {
      const dir = curve.direction === 'Right' ? 1 : -1;
      g.save();
      g.shadowBlur = 10;
      g.shadowColor = col + '66';
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.save();
      g.translate(-76, -10);
      g.scale(dir, 1);
      line(
        [
          [-18, 24],
          [-18, -14],
          [-13, -19],
          [22, -19],
        ],
        col,
        7,
      );
      line(
        [
          [7, -34],
          [22, -19],
          [7, -4],
        ],
        col,
        7,
      );
      g.restore();
      mark(
        String(state.display),
        state.display >= 100 ? 15 : 11,
        -13,
        state.display >= 100 ? 51 : 69,
        col,
        800,
        true,
      );
      mark('km/h', 82, 1, 16, col);
      g.restore();
    }
    const label =
      state.display == null
        ? state.connected
          ? 'NO TARGET'
          : 'NO SIGNAL'
        : state.warning
          ? 'SLOW DOWN'
          : state.speed <= state.display
            ? 'ON TARGET'
            : 'BEND AHEAD';
    mark(label, 0, state.display == null ? 0 : 39, state.display == null ? 23 : 17, col, 500, true);
    g.restore();
  }
  function buzzer(x, y, active) {
    g.save();
    g.translate(x, y);
    g.scale(1, 0.86);
    raised(-43, -34, 86, 68, 6, 6, ['#227674', '#104241']);
    screw(-34, 25);
    screw(34, -25);
    circle(0, 3, 30, '#071015');
    for (let i = 0; i < 14; i++) circle(0, -i, 30, gradient(-28, 1, 56, 3, black));
    circle(0, -14, 30, gradient(-20, -37, 30, 60, ['#505b63', '#222e36']), '#939ca2');
    circle(0, -14, 8, '#060e16', '#7a8a94');
    glow(-33, -23, 3, gold, active);
    if (active)
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.arc(0, -12, 41 + i * 9, -0.54, 0.54);
        g.strokeStyle = gold;
        g.lineWidth = 3;
        g.stroke();
      }
    g.restore();
  }
  // Animation shows the direction of information flow, not transport latency.
  function cable(points, col, t, enabled) {
    const [a, b, c, d] = points;
    const path = () => {
      g.beginPath();
      g.moveTo(...a);
      g.bezierCurveTo(...b, ...c, ...d);
    };
    path();
    g.lineWidth = 8;
    g.strokeStyle = '#071118';
    g.stroke();
    path();
    g.lineWidth = 4;
    g.strokeStyle = enabled ? col : '#42505b';
    g.stroke();
    if (!enabled) return;
    const u = (t * 1.4 + 0.43) % 1,
      v = 1 - u;
    const dot = a.map((n, i) => n * v ** 3 + 3 * b[i] * v * v * u + 3 * c[i] * u * u * v + d[i] * u ** 3);
    g.save();
    g.shadowColor = col;
    g.shadowBlur = 13;
    circle(...dot, 4.4, '#f4fffc');
    g.restore();
  }
  function label(x, y, n, title, value, ink) {
    const size = 20;
    g.font = '800 ' + size + 'px Manrope, sans-serif';
    const b = x - g.measureText(title).width / 2;
    circle(b - 5, y, 12, '#263e47', '#48616e');
    mark(n, b - 5, y, 14, pale, 800);
    mark(title, x + 13, y, size, pale, 800);
    mark(value, x, y + 30, 18, ink);
  }
  function draw(state, time, curve, playing) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const compact = w / h < 1.25;
    const width = compact ? 484 : 904,
      height = compact ? 590 : 372;
    const scale = Math.min(w / width, h / height);
    g.translate((w - width * scale) / 2, (h - height * scale) / 2);
    g.scale(scale, scale);
    const online = state.connected,
      valid = state.display != null;
    const speed = online ? Math.round(state.speed) + ' km/h' : 'Disconnected';
    const gap = online ? Math.round(state.distance) + ' m left' : 'Waiting for GPS';
    const need = valid ? Math.round(state.required) + ' m needed' : 'Waiting for data';
    const pulse = playing && state.buzzer;
    const buzzerLabel = pulse ? 'Beeping' : state.warning ? (time > 0 ? 'Alert sent' : 'Ready') : 'Silent';
    const lit = Math.floor(time * Hardware.hz) % 2 === 0;
    if (compact) {
      cable(
        [
          [162, 187],
          [197, 162],
          [239, 165],
          [305, 190],
        ],
        mint,
        time,
        online,
      );
      cable(
        [
          [340, 240],
          [331, 332],
          [267, 304],
          [245, 418],
        ],
        blue,
        time,
        valid,
      );
      cable(
        [
          [396, 240],
          [445, 328],
          [471, 352],
          [406, 445],
        ],
        gold,
        time,
        state.warning,
      );
      gps(93, 177, online);
      controller(359, 183, online, lit);
      display(159, 452, state, curve);
      buzzer(394, 452, pulse);
      label(96, 19, '1', 'GPS', speed, online ? mint : red);
      mark(gap, 94, 293, 17, dim);
      label(355, 19, '2', 'Controller', need, valid ? mint : dim);
      mark('3   Driver display', 112, 342, 20, pale, 800);
      mark('Buzzer', 374, 342, 20, pale, 800);
      mark(buzzerLabel, 391, 517, 17, pulse ? gold : dim);
    } else {
      cable(
        [
          [160, 202],
          [247, 207],
          [253, 143],
          [360, 154],
        ],
        mint,
        time,
        online,
      );
      cable(
        [
          [443, 145],
          [562, 154],
          [543, 203],
          [655, 186],
        ],
        blue,
        time,
        valid,
      );
      cable(
        [
          [462, 246],
          [550, 213],
          [558, 346],
          [665, 306],
        ],
        gold,
        time,
        state.warning,
      );
      gps(123, 202, online);
      controller(409, 206, online, lit);
      display(746, 158, state, curve);
      buzzer(681, 308, pulse);
      label(121, 21, '1', 'GPS sensor', speed, online ? mint : red);
      mark(gap, 120, 329, 18, online ? mint : dim);
      label(407, 21, '2', 'Controller', need, valid ? blue : dim);
      label(745, 21, '3', 'Driver display', valid ? 'Target speed' : 'Guidance off', valid ? gold : dim);
      mark('Buzzer', 812, 291, 19, pale, 800);
      mark(buzzerLabel, 812, 320, 17, pulse ? gold : dim);
    }
    canvas.setAttribute(
      'aria-label',
      'Simulated hardware. GPS ' +
        speed +
        '. ' +
        gap +
        '. Controller ' +
        need +
        '. ' +
        (valid ? 'Display ' + state.display + ' km/h. ' : 'Display off. ') +
        (pulse ? 'Buzzer active.' : 'Buzzer silent.'),
    );
  }
  return { draw };
}
