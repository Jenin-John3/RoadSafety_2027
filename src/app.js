'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  const icons = {
    camera: 'M4 6h4l2-3h4l2 3h4q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V8q0-2 2-2Z M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    route: 'M7 17a3 3 0 1 1-3-3h13a4 4 0 0 0 0-8h-3 M8 6a3 3 0 1 1 0 .01 M4 14v-1',
    chart: 'M3 3v18h18 M6 15l5-6 4 4 6-8 M6 19l5-4 4 2 6-5',
    layers: 'M12 3 2 8l10 5 10-5-10-5Z M2 12l10 5 10-5 M2 16l10 5 10-5',
    info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 11v6 M12 7h.01',
    down: 'm6 9 6 6 6-6',
    next: 'm9 6 6 6-6 6',
    close: 'M6 6l12 12 M18 6 6 18',
    plus: 'M5 12h14 M12 5v14',
    minus: 'M5 12h14',
    focus: 'M4 8V4h4 M16 4h4v4 M20 16v4h-4 M8 20H4v-4 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    chip: 'M5 5h14v14H5z M9 9h6v6H9z M9 2v3 M15 2v3 M9 19v3 M15 19v3 M2 9h3 M2 15h3 M19 9h3 M19 15h3',
    arrow: 'M3 12h17 M14 6l6 6-6 6',
    play: 'M7 4v16l13-8z',
    pause: 'M6 4h4v16H6z M14 4h4v16h-4z',
    muted: 'M3 9h4l5-5v16l-5-5H3z M16 9l6 6 M16 15l6-6',
    sound: 'M3 9h4l5-5v16l-5-5H3z M16 8a6 6 0 0 1 0 8 M19 5a10 10 0 0 1 0 14',
    reset: 'M4 11a8 8 0 1 1 2 7 M4 5v6h6',
    flag: 'M5 22V4q3-2 7 0t8 0v10q-4 2-8 0t-7 0',
    calc: 'M6 2h12q2 0 2 2v16q0 2-2 2H6q-2 0-2-2V4q0-2 2-2z M8 6h8 M8 11h.1 M12 11h.1 M16 11h.1 M8 15h.1 M12 15h.1 M16 15v3 M8 18h.1 M12 18h.1',
    sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1 1 M18 18l1 1 M5 19l1-1 M18 6l1-1',
    rain: 'M6 15A4.5 4.5 0 0 1 6 6a6 6 0 0 1 11.5 1A4 4 0 1 1 19 15 M9 14l-1 3 M13 14l-1 3 M17 14l-1 3 M9 20l-.5 1 M14 20l-.5 1',
    slip: 'M7 11h10l-1-5H8z M5 11h14v4H5z M7 15v1 M17 15v1 M8 19q-4 1-1 3 M17 19q-4 1-1 3 M3 6l2 2 M20 4l-1 3',
    sliders: 'M3 6h4 M11 6h10 M3 12h10 M17 12h4 M3 18h4 M11 18h10 M7 4h4v4H7z M13 10h4v4h-4z M7 16h4v4H7z',
    alert: 'M10.3 4a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3Z M12 9v5 M12 17h.01',
    check: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M7.5 12l3 3 6-6',
    download: 'M12 3v12 M7 10l5 5 5-5 M4 16v5h16v-5',
    upload: 'M12 15V3 M7 8l5-5 5 5 M4 16v5h16v-5',
  };
  const icon = (name) =>
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="' +
    (['play', 'pause'].includes(name) ? 'currentColor' : 'none') +
    '" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8"><path d="' +
    icons[name] +
    '"/></svg>';
  document.querySelectorAll('[data-icon]').forEach((i) => (i.innerHTML = icon(i.dataset.icon)));
  const road = Geometry.build(NH181);
  const repository = 'https://github.com/Jenin-John3/RoadSafety_2027';
  const release = repository + '/releases/download/v1.0.0/CURVEWISE-';
  const site = 'https://jenin-john3.github.io/RoadSafety_2027/';
  const map = createMap($('map'), road, CONTEXT, TERRAIN, selectCurve);
  const names = {
    C02: 'Foothill bend',
    C06: 'Kallar hairpin',
    C11: 'Kallar switchback',
    C55: 'Burliar bend',
    C62: 'Burliar hairpin',
    C91: 'Kurumbadi bend',
    C144: 'Marapalam bend',
  };
  const curveName = (c) => names[c.id] || c.id + ' · ' + c.direction + ' bend';
  const km = (c) => (c.start / 1000).toFixed(2) + ' km';
  const fmt = (x) => (Number.isFinite(x) ? x.toFixed(1) : '—');
  const met = (x) => fmt(x) + ' m';
  const num = (x) => String(Number(x.toFixed(1)));
  const states = {
    within: 'Within advisory',
    short: 'Shortfall',
    tight: 'Low reserve',
    warn: 'Alert',
    watch: 'Approaching',
    unavailable: 'Unavailable',
  };
  const phases = {
    coast: 'Driving',
    response: 'Reacting',
    brake: 'Braking',
    entry: 'At the bend',
    target: 'At target',
  };
  let curve = road.curves[5],
    config = { ...Model.base },
    mode = 'approach';
  let replay,
    now,
    result,
    comparison,
    playing = false,
    t = 0,
    last = 0,
    rate = 1,
    sound = false,
    context,
    raf;
  let filter = 'all',
    query = '';

  const roadView = document.querySelector('.map');
  const bench = createBench($('electronics'));
  let scene = null,
    driver = false,
    hardware = false,
    view = 'chase',
    post = 0,
    preview = false;
  const currentView = () => (mode === 'approach' && !hardware ? view : 'map');
  function showView(value, explicit = false) {
    if (value !== 'map' && !scene) {
      try {
        scene = driverScene($('driver'), road);
      } catch (error) {
        console.warn(error);
      }
      if (!scene) {
        value = view = 'map';
        if (explicit)
          modal(
            '3D view unavailable',
            '<p>Enable WebGL 2 to view the 3D car. You can still try the replay on the map and test the simulated hardware.</p>',
          );
      }
    }
    driver = value !== 'map';
    roadView.classList.toggle('driving', driver);
    roadView.classList.toggle('testing', hardware);
    $('hardware').hidden = !hardware;
    $('driver').hidden = $('hud').hidden = !driver;
    document.querySelector('.map-head').hidden = hardware;
    document.querySelector('.views').hidden = mode !== 'approach';
    for (const button of document.querySelectorAll('[data-view]'))
      button.setAttribute('aria-pressed', String(button.dataset.view === value));
  }
  for (const button of document.querySelectorAll('[data-view]')) {
    button.onclick = () => {
      view = button.dataset.view;
      if (view === 'map' && preview) endPreview();
      showView(view, true);
      paint(true);
    };
  }
  $('driver').addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    scene = null;
    if (driver) {
      endPreview();
      view = 'map';
      showView(view);
      paint(true);
    }
  });
  const turnPath = () =>
    curve.angle >= 135
      ? 'M8 39V17A13 13 0 0 1 34 17V34M26 26L34 35L42 26'
      : 'M9 39V20Q9 11 18 11H37M29 3L37 11L29 19';
  let arrowCurve;
  function updateArrow() {
    if (arrowCurve === curve) return;
    arrowCurve = curve;
    const turn = curve.direction === 'Left' ? -1 : 1;
    $('hudArrow').innerHTML =
      '<svg viewBox="-2 -2 48 48" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round" style="transform:scaleX(' +
      turn +
      ')"><path d="' +
      turnPath() +
      '"/></svg>';
  }
  function driveStatus() {
    if (!result.ok) return 'No speed advice';
    if (!playing && !t && result.state === 'short') return 'Too little road';
    if (preview) return 'Turn preview';
    if (now.phase === 'entry') return result.excess > 0.01 ? 'Above target' : 'At the bend';
    if (replay?.policy === 'hold') return 'Holding speed';
    if (now.phase === 'brake') return 'Braking';
    if (now.phase === 'target' || !result.excess) return 'On target';
    if (now.phase === 'response')
      return replay.coast > 0 ? 'Warned at ' + Math.round(replay.trigger) + ' m' : 'Driver reacting';
    return 'Bend ahead';
  }
  function driverDisplay() {
    updateArrow();
    setText('hudDist', preview ? 'Turn' : config.stale ? '—' : Math.round(now.distance) + ' m');
    setText('hudSpeed', config.stale ? '—' : Math.round(now.speed));
    setText('hudTarget', result.ok ? result.target : '—');
    setText('hudStatus', driveStatus());
    $('hud').style.setProperty(
      '--tone',
      'var(--' +
        (!result.ok
          ? 'dim'
          : result.state === 'short'
            ? 'red'
            : result.state === 'within' || now.phase === 'coast'
              ? 'mint'
              : 'yellow') +
        ')',
    );
    const frame = preview ? { ...now, distance: (-post * now.speed) / 3.6, phase: 'turn' } : now;
    scene.show(curve, config, frame, result, view);
  }
  // A successful approach can be followed into the turn for illustration.
  // This never extends the measured approach or alters the entry result.
  const previewDuration = () => Math.min(12, ((curve.end - curve.start) * 3.6) / now.speed);
  function endPreview() {
    if (preview) pause();
    preview = false;
    post = 0;
  }
  $('followTurn').onclick = () => {
    if (preview) {
      endPreview();
      paint();
      return;
    }
    preview = true;
    post = 0;
    play();
  };
  function slider(el) {
    el.style.setProperty('--pct', (100 * (el.value - el.min)) / Math.max(0.001, el.max - el.min) + '%');
  }
  function setText(id, v) {
    if ($(id).textContent !== String(v)) $(id).textContent = v;
  }
  function download(name, text, type = 'text/csv;charset=utf-8') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  let dialogHash = '';
  function modal(title, html) {
    pause();
    stopVideo();
    dialogHash = location.hash;
    $('dialog').classList.remove('cinema');
    setText('dialogTitle', title);
    $('dialogBody').innerHTML = html;
    $('dialog').showModal();
    $('dialog').scrollTop = 0;
  }
  $('close').onclick = () => $('dialog').close();
  function stopVideo() {
    const player = $('walkthrough');
    if (player && player.hasAttribute('src')) {
      player.pause();
      player.removeAttribute('src');
      player.load();
    }
  }
  $('dialog').addEventListener('close', () => {
    if ($('dialog').open) return;
    stopVideo();
    // A queued close event may arrive after the user has followed a new link.
    if (location.hash === dialogHash && Object.hasOwn(deepLinks, dialogHash.slice(1))) {
      history.replaceState(null, '', '#' + mode);
    }
  });
  $('dialog').onclick = (e) => {
    if (
      e.target === $('dialog') &&
      (e.offsetX < 0 ||
        e.offsetX > $('dialog').offsetWidth ||
        e.offsetY < 0 ||
        e.offsetY > $('dialog').offsetHeight)
    )
      $('dialog').close();
  };
  function selectCurve(c) {
    curve = c;
    config.distance = Math.min(config.distance || 100, curve.approach, 500);
    $('dialog').close();
    if (mode === 'corridor') {
      location.hash = 'approach';
      return;
    }
    refresh(true);
  }
  $('choose').onclick = () => {
    const choices = ['C06', 'C02', 'C25', 'C91', 'C144', 'C11', 'C55'].map((id) =>
      road.curves.find((c) => c.id === id),
    );
    modal(
      'Select a bend',
      '<p>NH 181 towards Coonoor. Distances start at the first mapped point of this extract. Names describe the local area.</p>' +
        choices
          .map(
            (c) =>
              '<button class="choice ' +
              (c === curve ? 'active' : '') +
              '" data-id="' +
              c.id +
              '"><span>' +
              curveName(c) +
              '<small>' +
              c.id +
              ' · ' +
              km(c) +
              ' · ' +
              c.direction +
              ' turn</small></span><span>' +
              (c.weak ? 'Review geometry' : 'R ' + met(c.radius)) +
              '</span></button>',
          )
          .join('') +
        '<button class="outline" id="allBends">Browse all ' +
        road.curves.length +
        ' candidates</button>',
    );
    document
      .querySelectorAll('.choice')
      .forEach((b) => (b.onclick = () => selectCurve(choices.find((c) => c.id === b.dataset.id))));
    $('allBends').onclick = () => {
      $('dialog').close();
      location.hash = 'corridor';
    };
  };

  $('connection').onclick = () => {
    config.stale = !config.stale;
    refresh(false);
  };
  $('hwAbout').onclick = () =>
    modal(
      'Inside the simulation',
      '<h3>1. Where is the car?</h3><p>A simulated GPS sends speed and position five times a second. The saved map tells us how far the next bend is along the road.</p>' +
        '<h3>2. Is there time to slow down?</h3><p>The controller estimates a target speed for the bend, then adds the distance to react and the distance to brake. The early warning allows a little more room.</p>' +
        '<h3>3. What does the driver get?</h3><p>The display shows the target. Turn on sound beside Play to hear the two-tone alert. Disconnect GPS to see the number disappear and the buzzer fall silent. Reconnecting restarts the replay.</p>' +
        '<p class="note">All parts are simulated in the browser. No hardware, live GPS or automatic braking is connected. The diagram shows the flow of information.</p>',
    );
  function hardwareDisplay() {
    const reading = Hardware.packet(curve, config, replay, t);
    const state = Hardware.read(curve, config, reading, t, replay);
    bench.draw(state, t, curve, playing);
    setText('hwLabel', curveName(curve) + ' · ' + (state.connected ? 'GPS connected' : 'GPS offline'));
    setText('connection', config.stale ? 'Reconnect GPS' : 'Disconnect GPS');
    $('connection').setAttribute('aria-pressed', String(!config.stale));
    setText(
      'hwMessage',
      !state.connected
        ? 'Signal lost. Display cleared and buzzer off.'
        : state.display == null
          ? 'No target for this bend. Check the model inputs.'
          : now.phase === 'entry'
            ? 'Replay complete. The car has reached the bend.'
            : !sound
              ? 'Turn on sound, then press play to hear the alert.'
              : playing
                ? state.warning
                  ? 'Warning sent to the driver.'
                  : 'Checking the road ahead.'
                : 'Press play to run the simulation with sound.',
    );
  }
  $('tryAgain').onclick = () => {
    config.distance = Number($('tryAgain').dataset.distance);
    $('policy').value = 'adaptive';
    refresh(true);
    play();
  };
  function controls() {
    $('distance').min = curve.approach ? 1 : 0;
    $('distance').max = Math.min(500, curve.approach);
    $('distance').disabled = curve.approach < 2;
    for (const key of ['distance', 'speed']) {
      $(key).value = config[key];
      slider($(key));
      setText(key + 'Value', config[key] + (key === 'speed' ? ' km/h' : ' m'));
    }
    document
      .querySelectorAll('[data-surface]')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.surface === config.surface)));
    setText(
      'tuneLabel',
      config.stale ? 'GPS off · Settings' : config.side || config.brake ? 'Custom settings' : 'Settings',
    );
    const initial = Model.assess(curve, config);
    const farther = Math.min(
      500,
      curve.approach,
      Math.max(200, Math.ceil(((initial.warnAt || 0) + 5) / 10) * 10),
    );
    const distance = config.distance >= farther ? 100 : farther;
    $('tryAgain').hidden = !replay || farther <= 100 || config.speed <= initial.target;
    $('tryAgain').dataset.distance = distance;
    setText('tryText', 'Replay from ' + distance + ' m');
    setText('place', mode === 'corridor' ? 'Mettupalayam sector' : curveName(curve));
    setText(
      'mapReadout',
      mode === 'corridor'
        ? (road.length / 1000).toFixed(2) + ' km  /  NH 181'
        : road
            .ll(road.at(curve.start))
            .reverse()
            .map((x, i) => x.toFixed(5) + '° ' + (i ? 'E' : 'N'))
            .join('   '),
    );
  }
  function forecast() {
    const r = result,
      ok = r.ok;
    setText('speedNow', config.stale ? '—' : Math.round(now.speed));
    setText('advisory', ok ? r.target : '—');
    const tone = {
      short: 'red',
      tight: 'yellow',
      warn: 'yellow',
      watch: 'blue',
      within: 'mint',
      unavailable: 'dim',
    }[r.state];
    $('alert').style.setProperty('--tone', 'var(--' + tone + ')');
    const glyph = r.state === 'within' ? 'check' : r.state === 'watch' ? 'info' : 'alert';
    if ($('alertIcon').dataset.glyph !== glyph) {
      $('alertIcon').dataset.glyph = glyph;
      $('alertIcon').innerHTML = icon(glyph);
    }
    const finished = now.phase === 'entry';
    // Keep the cost of reacting and braking visible at the end. Re-evaluate
    // with the full reaction time at the alert point, not at zero metres.
    const recap = finished && replay?.trigger > 0;
    const space = recap ? replay.trigger : now.distance;
    const budget = recap ? Model.assess(curve, { ...config, distance: space }) : r;

    const metres = (x) => (Math.abs(x) > 0.01 && Math.abs(x) < 1 ? met(x) : Math.round(x) + ' m');
    let title, detail;
    if (!ok) {
      title = config.stale ? 'GPS disconnected' : r.reason;
      detail = config.stale
        ? hardware
          ? 'Reconnect GPS to see a new speed target.'
          : 'Turn the speed feed on in Settings to try again.'
        : curve.issue === 'Linked bends'
          ? 'These bends are too close for a single turn estimate.'
          : curve.weak
            ? 'Check the shape of this bend before suggesting a speed.'
            : 'Try a gentler slope or increase visibility.';
    } else if (finished) {
      title =
        r.excess > 0.01
          ? recap
            ? 'No, we needed ' + metres(-budget.margin) + ' more'
            : 'Too fast at the bend'
          : recap && budget.margin >= 1
            ? 'Yes, with ' + metres(budget.margin) + ' to spare'
            : 'Target met at the bend';
      detail = 'Entry speed was ' + fmt(now.speed) + ' km/h. The target was ' + r.target + ' km/h.';
    } else if (!r.excess) {
      title = 'Already at or below target';
      detail = 'No more slowing needed in this simulation.';
    } else {
      title =
        r.state === 'short'
          ? 'No, we’re ' + metres(-r.margin) + ' short'
          : r.state === 'tight'
            ? 'Just ' + metres(r.margin) + ' to spare'
            : 'Yes, with ' + metres(r.margin) + ' to spare';
      if (replay?.policy === 'hold') {
        title = 'Driving at a steady speed';
        detail = 'Without braking, we enter at ' + fmt(now.speed) + ' km/h.';
      } else if (replay?.policy === 'fixed' && now.phase === 'coast') {
        title =
          replay.entry > r.target + 0.01
            ? 'The 100 m alert comes too late'
            : 'The 100 m alert gives enough time';
        detail = 'Waiting for that warning gives an entry speed of ' + fmt(replay.entry) + ' km/h.';
      } else if (r.state === 'short') {
        detail = 'We’ll reach the bend at about ' + Math.round(r.entry) + ' km/h.';
      } else if (now.phase === 'brake') {
        detail = 'Alert at ' + metres(replay.trigger) + '. Slowing to ' + r.target + ' km/h.';
      } else if (now.phase === 'response') {
        detail =
          !playing && !t
            ? 'The warning starts as soon as you press play.'
            : 'Alert at ' + metres(replay.trigger) + '. Braking starts in ' + fmt(now.remain) + ' s.';
      } else {
        detail = 'The warning will come ' + metres(replay.trigger) + ' before the bend.';
      }
    }
    setText('status', title);
    setText('detail', detail);
    setText('leftLabel', recap ? 'Road left at alert' : 'Road left');
    setText('needLabel', recap ? 'Road needed at alert' : 'Road needed');
    setText('available', config.stale ? '—' : metres(space));
    setText('needed', ok ? metres(budget.required) : '—');
    setText('response', ok ? metres(budget.response) : '—');
    setText('braking', ok ? metres(budget.braking) : '—');
    const scale = Math.max(space, budget.required || 0, 1);
    for (const [key, x] of [
      ['available', config.stale ? 0 : space],
      ['response', budget.response || 0],
      ['brake', budget.braking || 0],
    ])
      $(key + 'Bar').style.width = (100 * x) / scale + '%';
  }
  function paint(fit = false) {
    now = replay
      ? replay.at(t)
      : { speed: config.speed, distance: config.distance, phase: 'coast', remain: config.reaction };
    result = Model.assess(curve, { ...config, speed: now.speed, distance: now.distance }, now.remain);
    if (mode === 'approach') {
      forecast();
      $('scrub').disabled = $('play').disabled = !replay;
      $('scrub').value = replay && replay.duration ? (1000 * t) / replay.duration : 0;
      slider($('scrub'));
      setText(
        'phase',
        !replay ? 'Replay unavailable' : t === 0 && !playing ? 'Press play' : phases[now.phase],
      );
      setText(
        'travelled',
        t > 0 && !preview ? Math.round(config.distance - now.distance) + ' m travelled' : '',
      );
      setText('clock', replay ? fmt(t) + ' / ' + fmt(replay.duration) + ' s' : '');
    }
    $('followTurn').hidden = !(driver && now.phase === 'entry' && result.ok && result.excess <= 0.01);
    if (!$('followTurn').hidden && $('followTurn').dataset.preview !== String(preview)) {
      $('followTurn').dataset.preview = String(preview);
      $('followTurn').innerHTML = preview ? icon('reset') + 'Back to entry' : icon('play') + 'See the turn';
    }
    if (preview) {
      setText('phase', 'Turn preview');
      setText('clock', fmt(post) + ' / ' + fmt(previewDuration()) + ' s');
    }
    if (hardware) hardwareDisplay();
    if (driver) driverDisplay();
    if (!hardware && !driver) map.show({ curve, mode, config, now, result, comparison }, fit);
  }
  function pause(redraw = true) {
    if (playing) muteTones();
    playing = false;
    cancelAnimationFrame(raf);
    $('play').innerHTML = icon('play');
    $('play').setAttribute('aria-label', 'Play approach');
    $('play').title = 'Play approach';
    if (redraw && hardware && now) hardwareDisplay();
  }
  const tones = new Set();
  function muteTones() {
    for (const oscillator of tones) oscillator.disconnect();
    tones.clear();
  }
  function chirp() {
    if (!sound || !context || config.stale || !result?.ok) return;
    const stamp = replay.coast;
    const reading = Hardware.packet(curve, config, replay, stamp);
    if (!Hardware.read(curve, config, reading, stamp, replay).buzzer) return;
    for (const offset of [0, 0.19]) {
      const osc = context.createOscillator(),
        gain = context.createGain();
      const start = context.currentTime + offset;
      osc.frequency.value = offset ? 720 : 540;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.09, start + 0.016);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
      osc.connect(gain).connect(context.destination);
      tones.add(osc);
      osc.onended = () => tones.delete(osc);
      osc.start(start);
      osc.stop(start + 0.17);
    }
  }

  function tick(stamp) {
    if (!playing || !replay) return;
    const dt = Math.max(0, Math.min(0.125, (stamp - last) / 1000)) * rate;
    last = stamp;
    if (preview) {
      post = Math.min(previewDuration(), post + dt);
    } else {
      if (t < replay.coast && t + dt >= replay.coast && replay.trigger > 0) chirp();
      t = Math.min(replay.duration, t + dt);
    }
    paint();
    if (preview ? post >= previewDuration() : t >= replay.duration) pause();
    else raf = requestAnimationFrame(tick);
  }
  function play() {
    if (!replay) return;
    if (preview && post >= previewDuration()) endPreview();
    if (!preview && t >= replay.duration) t = 0;
    playing = true;
    last = performance.now();
    if (!t && !replay.coast && replay.trigger > 0) chirp();
    $('play').innerHTML = icon('pause');
    $('play').setAttribute('aria-label', 'Pause replay');
    $('play').title = 'Pause replay';
    raf = requestAnimationFrame(tick);
  }
  $('play').onclick = () => (playing ? pause() : play());
  $('reset').onclick = () => {
    endPreview();
    pause();
    t = 0;
    paint(true);
  };
  $('scrub').oninput = () => {
    endPreview();
    pause();
    t = (replay.duration * Number($('scrub').value)) / 1000;
    paint();
  };
  $('rate').onclick = () => {
    rate = rate === 4 ? 0.5 : rate * 2;
    setText('rate', rate + '×');
  };
  $('audio').onclick = () => {
    if (!context) context = new AudioContext();
    context.resume();
    sound = !sound;
    if (!sound) muteTones();
    $('audio').innerHTML = icon(sound ? 'sound' : 'muted');
    $('audio').setAttribute('aria-pressed', String(sound));
    $('audio').title = 'Turn ' + (sound ? 'off' : 'on') + ' alert sound';
    $('audio').setAttribute('aria-label', $('audio').title);
    if (hardware) hardwareDisplay();
  };
  $('policy').onchange = () => refresh(false);
  $('defaults').onclick = () => {
    config = { ...Model.base, distance: Math.min(100, curve.approach) };
    $('policy').value = 'adaptive';
    rate = 1;
    setText('rate', '1×');
    refresh(true);
  };
  for (const id of ['speed', 'distance'])
    $(id).oninput = () => {
      config[id] = Number($(id).value);
      refresh(id === 'distance');
    };
  document.querySelectorAll('[data-surface]').forEach(
    (b) =>
      (b.onclick = () => {
        config.surface = b.dataset.surface;
        delete config.brake;
        delete config.side;
        refresh(false);
      }),
  );

  const settings = [
    ['side', 'Side friction demand factor', 0.05, 0.22, 0.005, ''],
    ['brake', 'Level-road deceleration', 1, 4, 0.1, 'm/s²'],
    ['reaction', 'Response time', 1, 5, 0.1, 's'],
    ['sight', 'Sight distance', 15, 300, 5, 'm'],
    ['grade', 'Grade (uphill positive)', -8, 8, 0.5, '%'],
    ['bank', 'Bank (inward positive)', -4, 8, 0.5, '%'],
    ['cap', 'Scenario speed cap', 10, 120, 5, 'km/h'],
    ['reserve', 'Extra distance reserve', 0, 50, 1, 'm'],
    ['lead', 'Extra alert lead', 0, 5, 0.5, 's'],
  ];
  $('tune').onclick = () => {
    const surface = Model.surfaces[config.surface];
    modal(
      'Settings',
      '<p>Adjust cornering and braking separately. Choosing a surface reloads both defaults. The bus profile scales both by 0.8.</p>' +
        '<label class="setting">Vehicle profile<select id="vehicle"><option value="car">Car</option><option value="bus">Bus</option></select></label>' +
        settings
          .map(
            ([key, label, min, max, step]) =>
              '<label class="setting">' +
              label +
              '<output id="out-' +
              key +
              '"></output><input id="set-' +
              key +
              '" type="range" min="' +
              min +
              '" max="' +
              max +
              '" step="' +
              step +
              '" value="' +
              (config[key] ?? surface[key]) +
              '"></label>',
          )
          .join('') +
        '<label class="setting">Disconnect simulated GPS<input type="checkbox" id="stale"></label>' +
        '<span class="note">A mapped speed tag, where present, further limits the advisory. Only the warning threshold uses the reserve and extra lead.</span><button class="primary" id="apply">Apply changes</button>',
    );
    $('vehicle').value = config.vehicle;
    $('stale').checked = config.stale;
    for (const [key, , , , , unit] of settings) {
      const el = $('set-' + key);
      el.oninput = () => {
        slider(el);
        setText('out-' + key, el.value + ' ' + unit);
      };
      el.oninput();
    }
    $('apply').onclick = () => {
      for (const [key] of settings) config[key] = Number($('set-' + key).value);
      for (const k of ['side', 'brake']) if (config[k] === surface[k]) delete config[k];
      config.vehicle = $('vehicle').value;
      config.stale = $('stale').checked;
      $('dialog').close();
      refresh(true);
    };
  };
  $('math').onclick = () => {
    const r = result,
      c = config;
    let html =
      '<h3>' +
      curve.id +
      ' · ' +
      curveName(curve) +
      '</h3><p>' +
      curve.support +
      ' mapped vertices within the bend. The local radius is ' +
      met(curve.local) +
      (curve.alternate
        ? ', compared with ' + met(curve.alternate) + ' using a wider window.'
        : '. The wider window could not confirm this bend.') +
      (curve.fit && curve.fit.radius === curve.radius
        ? ' A fitted circle gives ' +
          met(curve.radius) +
          ' with ' +
          met(curve.fit.error) +
          ' RMS radial error.'
        : '') +
      '</p>';
    if (r.ok) {
      html +=
        '<h3>1. Entry speed</h3><p>For a ' +
        fmt(curve.radius) +
        ' m radius, bank of ' +
        c.bank +
        '% and assumed side friction demand factor of ' +
        r.f.toFixed(3) +
        ', the lateral model gives</p>' +
        '<code class="eq">3.6 × √[gR(f + e)] = ' +
        fmt(r.lateral) +
        ' km/h</code><p>Sight distance limits speed to ' +
        fmt(r.visibility) +
        ' km/h. The scenario' +
        (curve.limit ? ' and map' : '') +
        ' cap is ' +
        r.cap +
        ' km/h. ' +
        r.constraint +
        ' governs. Rounding down to a multiple of 5 gives ' +
        r.target +
        ' km/h.</p>' +
        '<h3>2. Distance to slow down</h3><p>The level-road assumption is ' +
        fmt(r.flat) +
        ' m/s². At ' +
        c.grade +
        '% grade, net deceleration is ' +
        r.a.toFixed(2) +
        ' m/s². Speeds in this calculation use m/s.</p>';
      if (r.excess) {
        html +=
          '<code class="eq">Response = v × ' +
          fmt(now.remain) +
          ' s = ' +
          met(r.response) +
          '<br>Braking = (v² − u²) / 2a = ' +
          met(r.braking) +
          '<br>Total = ' +
          met(r.required) +
          '</code>' +
          '<p>Reaching the target would require ' +
          (Number.isFinite(r.demand)
            ? r.demand.toFixed(2) + ' m/s² after response.'
            : 'more time than remains before entry.') +
          ' The model forecasts ' +
          fmt(r.entry) +
          ' km/h at entry if the response starts now or continues as shown.</p>' +
          '<h3>3. Warning timing</h3><p>At the initial speed the dynamic threshold is ' +
          met(Model.assess(curve, c).warnAt) +
          '. It adds a ' +
          c.reserve +
          ' m reserve and ' +
          c.lead +
          ' seconds of travel to the required distance. The physical shortfall excludes both extras.</p>';
      } else html += '<p>Speed is already at or below target. The model requires no braking distance.</p>';
    } else
      html +=
        '<h3>' +
        r.reason +
        '</h3><p>Withholding the speed estimate also disables the replay and numeric sign.</p>';
    modal(
      'Calculation',
      html +
        '<h3>Limits</h3><p>Surface values are assumptions. The calculation treats one bend at a time, assumes constant deceleration and omits traffic, brake fade and combined cornering loads. No road use.</p>',
    );
  };
  $('info').onclick = () =>
    modal(
      'About CURVEWISE',
      '<h3>Can the vehicle slow down in time?</h3><p>Team Heisenet built this offline research simulator for safer speeds on rural roads and highways. A negative distance margin means the model cannot reach the target at the assumed rate. It does not predict a crash.</p>' +
        '<p class="resources"><a href="' +
        site +
        '#demo" target="_blank" rel="noopener">Watch demo</a><a href="' +
        release +
        'Pitch.pdf" target="_blank" rel="noopener">Pitch PDF</a><a href="' +
        repository +
        '" target="_blank" rel="noopener">Source code</a></p>' +
        '<h3>How to explore</h3><p>Press play, then replay from 200 m. Turn on sound and try disconnecting the GPS in Hardware. Compare tests two warning times on the same bend. Road review lets you check other bends or load a GPS file locally.</p>' +
        '<h3>What the map represents</h3><p>The NH 181 centreline and context come from <a href="https://www.openstreetmap.org/copyright" rel="noopener" target="_blank">OpenStreetMap contributors</a> under ODbL 1.0. <a href="https://registry.opendata.aws/terrain-tiles/" rel="noopener" target="_blank">Mapzen terrain</a> is for orientation. The measured drive ends at the estimated start of a bend. The optional turn preview continues at the entry speed to show the shape of the road.</p>' +
        '<h3>Simulation only</h3><p>Example speeds include deliberate overspeed tests. Road conditions and vehicle response are hypothetical. Use official signs and road authority guidance. This prototype has no vehicle connection or brake control.</p>' +
        '<h3>Heisenet</h3><p>Jenin John S, Monish R, Jeethesh M and Madhanraj S P</p>',
    );

  function renderCompare() {
    const u = comparison;
    $('plot').hidden = !u;
    if (!u) {
      $('compare').innerHTML =
        '<h1>Comparison unavailable</h1><p>' +
        result.reason +
        '. Choose another bend or adjust the model inputs.</p>';
      return;
    }
    const { adaptive: a, fixed: f, result: r, stressAdaptive: sa, stressFixed: sf } = u;
    const diff = a.trigger - f.trigger;
    const title = !r.excess
      ? 'No alert needed'
      : Math.abs(diff) < 0.05
        ? 'Alerts coincide'
        : met(Math.abs(diff)) + (diff > 0 ? ' earlier' : ' later');
    const summary = !r.excess
      ? 'The vehicle already meets the advisory.'
      : r.required > u.start
        ? 'Even an immediate alert leaves ' + met(r.required - u.start) + ' too little road.'
        : diff === 0
          ? 'Both alerts trigger at the start of this short approach.'
          : 'CURVEWISE gives ' +
            fmt(Math.abs(diff) / (config.speed / 3.6)) +
            ' seconds ' +
            (diff > 0 ? 'more' : 'less') +
            ' to react at ' +
            config.speed +
            ' km/h.';
    const val = (x) => '<td class="' + (x > r.target + 0.01 ? 'coral' : 'teal') + '">' + fmt(x) + '</td>';
    $('compare').innerHTML =
      '<div class="section-title"><h1>Alert timing</h1><button id="pairDownload" class="link"><i>' +
      icon('download') +
      '</i>CSV</button></div>' +
      '<p>Both runs start ' +
      u.start +
      ' m before ' +
      curve.id +
      ' with the same speed and response. We test a fixed warning at 100 m against CURVEWISE.</p>' +
      '<div class="alert" style="--tone:var(--' +
      (r.required > u.start ? 'red' : 'mint') +
      ')"><i>' +
      icon('chart') +
      '</i><div><h2>' +
      title +
      '</h2><p>' +
      summary +
      '</p></div></div>' +
      '<table><thead><tr><th>Simulation</th><th>Fixed</th><th>Dynamic</th></tr></thead><tbody>' +
      '<tr><td>Alert distance (m)</td><td>' +
      (r.excess ? fmt(f.trigger) : '—') +
      '</td><td>' +
      (r.excess ? fmt(a.trigger) : '—') +
      '</td></tr>' +
      '<tr><td>At bend (km/h)</td>' +
      val(f.entry) +
      val(a.entry) +
      '</tr>' +
      '<tr><td>Slower response (km/h)</td>' +
      val(sf.entry) +
      val(sa.entry) +
      '</tr></tbody></table>' +
      '<p>In the last row the driver takes half a second longer to react and brakes 20% more gently. Both warnings stay in the same places.</p>' +
      '<button class="outline" id="tryPair"><i>' +
      icon('play') +
      '</i>Try this drive</button>';
    $('tryPair').onclick = () => {
      config.distance = u.start;
      $('policy').value = 'adaptive';
      location.hash = 'approach';
    };
    $('pairDownload').onclick = () => {
      const rows = [
        'curve,vehicle,surface,speed_kmh,grade_pct,bank_pct,sight_m,cap_kmh,start_m,target_kmh,response_s,decel_mps2,policy,alert_m,entry_kmh,side_demand,reserve_m,lead_s,case',
      ];
      for (const [i, run] of [f, a, sf, sa].entries()) {
        rows.push(
          [
            curve.id,
            config.vehicle,
            config.surface,
            config.speed,
            config.grade,
            config.bank,
            config.sight,
            config.cap,
            u.start,
            r.target,
            config.reaction + (i >= 2 ? 0.5 : 0),
            r.a * (i >= 2 ? 0.8 : 1),
            run.policy,
            r.excess ? run.trigger.toFixed(3) : '',
            run.entry.toFixed(3),
            r.f,
            config.reserve,
            config.lead,
            i >= 2 ? 'stress' : 'nominal',
          ].join(','),
        );
      }
      download('curvewise-' + curve.id + '-comparison.csv', rows.join('\n'));
    };
    plotCompare(u);
  }

  function plotCompare(u) {
    const plot = $('plot'),
      dim = plot.clientWidth < 460;
    const width = Math.max(280, plot.clientWidth - 42),
      height = dim ? 138 : 170;
    const hi = Math.max(config.speed + 4, u.result.target + 4);
    const start = Math.min(
      u.start,
      Math.max(120, Math.ceil((Math.max(u.adaptive.trigger, u.fixed.trigger) * 1.15) / 20) * 20),
    );
    const X = (d) => 35 + (width - 91) * (1 - d / start),
      Y = (v) => 10 + (height - 40) * (1 - v / hi);
    let svg =
      '<svg role="img" aria-label="Modelled speed by distance remaining" viewBox="0 0 ' +
      width +
      ' ' +
      height +
      '" preserveAspectRatio="none" style="font:11px Plex;fill:#b7c7d2">';
    for (let i = 0; i <= 4; i++) {
      const d = start * (1 - i / 4),
        x = X(d);
      svg +=
        '<path d="M' +
        x +
        ' 6V' +
        Y(0) +
        '" stroke="#334551" stroke-dasharray="3 6"/>' +
        '<text x="' +
        x +
        '" y="' +
        (height - 8) +
        '" text-anchor="middle">' +
        (d === 0 ? 'Entry' : Math.round(d) + ' m') +
        '</text>';
    }
    svg +=
      '<path d="M' +
      X(start) +
      ' ' +
      Y(u.result.target) +
      'H' +
      X(0) +
      '" stroke="#a7bcc5" stroke-dasharray="5 5"/>' +
      '<text x="2" y="' +
      (Y(config.speed) + 3) +
      '">' +
      config.speed +
      '</text>';
    if (Math.abs(Y(config.speed) - Y(u.result.target)) > 16)
      svg += '<text x="2" y="' + (Y(u.result.target) + 3) + '">' + u.result.target + '</text>';
    for (const [i, run] of [u.adaptive, u.fixed].entries()) {
      const color = i ? '#ff897b' : '#56eed0';
      const points = [];
      for (let j = 0; j <= 240; j++) {
        const d = start * (1 - j / 240),
          braked = Math.max(0, run.trigger - d - (config.speed / 3.6) * config.reaction);
        const v = Model.projected(config.speed, u.result.target, braked, 0, u.result.a);
        points.push(X(d).toFixed(2) + ',' + Y(v).toFixed(2));
      }
      const coincident = Math.abs(u.fixed.entry - u.adaptive.entry) < 0.05;
      svg +=
        '<polyline points="' +
        points.join(' ') +
        '" fill="none" stroke="' +
        color +
        '" stroke-width="3" ' +
        (i ? 'stroke-dasharray="7 5"' : '') +
        '/>';
      if (run.trigger > 0)
        svg +=
          '<circle cx="' +
          X(run.trigger) +
          '" cy="' +
          Y(config.speed) +
          '" r="4.5" fill="' +
          color +
          '" stroke="#0a161e"/>';
      if (!i || !coincident)
        svg +=
          '<circle cx="' +
          X(0) +
          '" cy="' +
          Y(run.entry) +
          '" r="4" fill="' +
          color +
          '"/><text x="' +
          (X(0) + 8) +
          '" y="' +
          (Y(run.entry) +
            4 +
            (i && !coincident && Math.abs(Y(u.fixed.entry) - Y(u.adaptive.entry)) < 15 ? -14 : 0)) +
          '" fill="' +
          color +
          '">' +
          fmt(run.entry) +
          '</text>';
    }
    plot.innerHTML =
      '<div class="between"><b>Approach speed (km/h)</b><span class="metric">Target ' +
      u.result.target +
      ' km/h</span></div>' +
      svg +
      '</svg>' +
      '<div class="legend"><span><em class="mint"></em>Dynamic</span><span><em class="rose"></em>Fixed at 100 m</span><span>Distance to entry</span></div>';
  }

  $('cameraBtn').onclick = () => {
    modal(
      'Camera trial',
      '<p>A small image classifier checks whether a road looks wet or dry. Each example comes from a camera excluded from its training set.</p>' +
        '<div class="segment" id="samples">' +
        ['Wet', 'Dry', 'Missed wet', 'False wet']
          .map((s, i) => '<button data-sample="' + i + '">' + s + '</button>')
          .join('') +
        '</div>' +
        '<div class="imagebox"><canvas width="426" height="320" id="frame"></canvas></div>' +
        '<div id="verdict" role="status"></div>' +
        '<p id="imageCredit"></p><p>Across four cameras, the model identified 28 of 38 wet scenes and 25 of 31 dry scenes. A wrong result here never changes the advisory.</p>' +
        '<p class="note">The wet score uses a 0.50 threshold. It cannot measure grip. This experiment excludes snow, blocked views and poor visibility.</p>' +
        '<label class="filepick">Try a local road image<input type="file" accept="image/jpeg,image/png,image/webp" id="ownFrame"></label>' +
        '<button id="applyWet" class="outline">Try the wet preset in the simulator</button>',
    );
    let seq = 0;
    async function run(sample, url) {
      const n = ++seq;
      const img = new Image();
      img.src = url || 'data:image/jpeg;base64,' + sample.jpeg;
      try {
        await img.decode();
        if (n !== seq || !$('frame')) return;
        const model = sample ? CAMERA.models[sample.camera] : CAMERA.all;
        const score = Vision.classify($('frame'), img, model, Boolean(sample));
        const wet = score >= 0.5,
          correct = sample && Boolean(sample.wet) === wet;
        const label = sample ? (sample.wet ? 'Wet' : 'Dry') + ' (' + sample.votes + '/6)' : 'Unknown';
        $('verdict').innerHTML =
          '<div><small>Model output</small><b class="' +
          (sample && !correct ? 'coral' : 'teal') +
          '">' +
          (wet ? 'Wet' : 'Dry') +
          '</b></div><div><small>Wet score</small><b>' +
          score.toFixed(2) +
          '</b></div><div><small>Human label</small><b>' +
          label +
          '</b></div>';
        $('imageCredit').innerHTML = sample
          ? '<a href="https://doi.org/10.5281/zenodo.8370665" rel="noopener" target="_blank">Sutter et al. (2023), NYSDOT</a> · Camera ' +
            sample.camera +
            ' · Cropped, CC BY 4.0'
          : 'Local image, processed on device. The model trained on all 69 US frames has no local validation.';
      } catch (e) {
        if (n === seq && $('verdict')) {
          $('frame').getContext('2d').clearRect(0, 0, 426, 320);
          setText('verdict', e.message);
          setText('imageCredit', '');
        }
      } finally {
        if (url) URL.revokeObjectURL(url);
      }
    }
    const buttons = document.querySelectorAll('[data-sample]');
    buttons.forEach(
      (b, i) =>
        (b.onclick = () => {
          buttons.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          $('ownFrame').value = '';
          run(CAMERA.samples[i]);
        }),
    );
    $('ownFrame').onchange = (e) => {
      const f = e.target.files[0];
      if (!f) return;
      buttons.forEach((x) => x.setAttribute('aria-pressed', 'false'));
      if (f.size > 10000000 || !['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) {
        setText('verdict', 'Choose a JPEG, PNG or WebP image under 10 MB.');
        return;
      }
      run(null, URL.createObjectURL(f));
    };
    $('applyWet').onclick = () => {
      $('dialog').close();
      document.querySelector('[data-surface=wet]').click();
    };
    buttons[0].click();
  };
  function showTrace() {
    modal(
      'Analyse a GPS trace',
      '<p>Use a recorded, increasing-time CSV travelling towards Coonoor on this extract. Data stays in this browser. The first fix establishes position.</p>' +
        '<code class="eq">' +
        Trace.header +
        '</code><p class="note">Or omit the speed column, including its header, to estimate speed from 2–3 seconds of consecutive positions.</p>' +
        '<input id="traceFile" type="file" accept=".csv,text/csv" aria-label="Recorded GPS CSV" style="width:100%">' +
        '<div id="traceExamples"><button id="sample" class="outline">Sample with speed</button><button id="positions" class="outline">GPS positions only</button></div>' +
        '<button id="downloadSample" class="link" style="margin-top:14px">Download sample CSV</button>' +
        '<div id="traceResult"></div><div id="traceAction"></div>',
    );
    const sample = Trace.sample(road, road.curves[5]);
    $('downloadSample').onclick = () => download('curvewise-sample.csv', sample);
    const run = (csv) => {
      $('traceAction').replaceChildren();
      try {
        const rows = Trace.analyse(road, Model, config, csv);
        const valid = rows.filter((r) => r.state),
          short = valid.filter((r) => r.state === 'short');
        const first = valid.find((r) => ['warn', 'tight', 'short'].includes(r.state));
        const text =
          valid.length +
          ' of ' +
          rows.length +
          ' fixes assessed. ' +
          short.length +
          ' with a distance shortfall.' +
          (first ? ' First warning at ' + met(first.distance) + ' from ' + first.curve + '.' : '');
        $('traceResult').innerHTML =
          '<p>' +
          text +
          ' Speed ' +
          (rows[0].source === 'estimated' ? 'estimated along the road.' : 'from the file.') +
          '</p><table class="data"><thead><tr><th>Time</th><th>Bend</th><th>km/h</th><th>Margin</th><th>Result</th></tr></thead><tbody>' +
          rows
            .slice(0, 100)
            .map(
              (r) =>
                '<tr><td>' +
                num(r.t) +
                ' s</td><td>' +
                (r.curve || '—') +
                '</td><td>' +
                fmt(r.speed) +
                '</td><td>' +
                (r.state ? met(r.margin) : '—') +
                '</td><td class="' +
                (r.state === 'short' ? 'coral' : r.state === 'warn' ? 'teal' : '') +
                '">' +
                (r.reason || states[r.state]) +
                '</td></tr>',
            )
            .join('') +
          '</tbody></table>';
        $('traceResult').scrollTop = 0;
        $('traceAction').innerHTML =
          (rows.length > 100 ? '<small>Preview shows the first 100 fixes.</small>' : '') +
          '<button class="primary" id="traceCSV">Export trace results</button>';
        $('traceCSV').onclick = () =>
          download(
            'curvewise-trace.csv',
            [
              'time_s,speed_kmh,speed_source,match_error_m,curve,distance_m,advisory_kmh,margin_m,state,reason',
              ...rows.map((r) =>
                [
                  r.t,
                  r.speed?.toFixed(3),
                  r.source,
                  fmt(r.error),
                  r.curve,
                  r.distance?.toFixed(2),
                  r.advisory,
                  r.margin?.toFixed(2),
                  r.state,
                  r.reason,
                ].join(','),
              ),
            ].join('\n'),
          );
      } catch (e) {
        setText('traceResult', e.message);
      }
    };
    $('sample').onclick = () => {
      $('traceFile').value = '';
      run(sample);
    };
    $('positions').onclick = () => {
      $('traceFile').value = '';
      run(
        sample
          .trim()
          .split('\n')
          .map((line) =>
            line
              .split(',')
              .filter((_, i) => i !== 3)
              .join(','),
          )
          .join('\n'),
      );
    };
    $('traceFile').onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      $('traceAction').replaceChildren();
      if (file.size > 1048576) return setText('traceResult', 'Use a file under 1 MB.');
      try {
        const text = await file.text();
        if ($('traceResult')) run(text);
      } catch {
        if ($('traceResult')) setText('traceResult', 'Unable to read file.');
      }
    };
  }
  function showEvaluation() {
    const data = Evaluation.timingBenchmark(road, Model);
    const counts = (x) => x.toLocaleString('en-US');
    const group = (title, group) => {
      const [all, long, short] = group;
      return (
        '<h3>' +
        title +
        '</h3><table class="data"><thead><tr><th>Approach</th><th>Trials</th><th>Fixed misses</th><th>Dynamic misses</th></tr></thead><tbody>' +
        [long, short, all]
          .map(
            (r, i) =>
              '<tr><td>' +
              ['Over 100 m', 'Up to 100 m', 'All'][i] +
              '</td><td>' +
              counts(r.trials) +
              '</td><td>' +
              counts(r.fixed_misses) +
              '</td><td class="teal">' +
              counts(r.dynamic_misses) +
              '</td></tr>',
          )
          .join('') +
        '</tbody></table>'
      );
    };

    modal(
      'Did the warning help?',
      '<p>We replayed ' +
        counts(data[0].trials) +
        ' approaches twice. The car and road stayed the same. Only the warning time changed.</p>' +
        '<div id="trialGroups" class="segment" aria-label="Filter by distance from the previous bend" role="group">' +
        ['All ' + data[0].bends + ' bends', data[1].bends + ' longer gaps', data[2].bends + ' short gaps']
          .map((label, i) => '<button data-group="' + i + '">' + label + '</button>')
          .join('') +
        '</div><section id="outcomes" aria-live="polite"></section>' +
        '<details id="protocol"><summary>How we ran the tests</summary>' +
        '<p>Each run starts above the target speed. We count an entry as too fast if it exceeds the model target by more than 0.01 km/h. These are simulated speeds. We cannot infer a reduction in crashes.</p>' +
        group('Expected response', data.slice(0, 3)) +
        group('0.5 s slower response, 20% less deceleration', data.slice(3)) +
        '<p>Each car starts just after the previous bend or 500 m out, whichever is closer. The fixed warning starts at 100 m or as soon as the run begins if closer.</p>' +
        '<p class="note">These tests run independently of the sliders. Car speeds span 30–80 km/h in steps of 10, with three surface profiles and grades of −4%, 0% and +4%.</p></details>' +
        '<button class="primary" id="gridDownload">Download paired trials</button>',
    );
    const buttons = document.querySelectorAll('#trialGroups button');
    function select(i) {
      buttons.forEach((el, j) => el.setAttribute('aria-pressed', String(i === j)));
      const r = data[i],
        avoided = r.fixed_misses - r.dynamic_misses;
      const bar = (label, count, color) =>
        '<div class="between"><span>' +
        label +
        '</span><b>' +
        counts(count) +
        '</b></div>' +
        '<div class="track"><div style="width:' +
        (100 * count) / r.trials +
        '%;background:var(--' +
        color +
        ')"></div></div>';
      $('outcomes').innerHTML =
        '<h3>' +
        (avoided ? counts(avoided) + ' fewer entries above target' : 'Both warnings gave the same result') +
        '</h3>' +
        '<p>Runs above target out of ' +
        counts(r.trials) +
        ' simulations per warning</p>' +
        bar('Fixed warning at 100 m', r.fixed_misses, 'red') +
        bar('CURVEWISE', r.dynamic_misses, 'mint') +
        '<p>' +
        [
          'The difference came from just ' +
            data[1].bends +
            ' bends with more than 100 m of road after the previous bend.',
          'On these ' +
            r.bends +
            ' bends, there was room to warn earlier. Some drivers would still arrive above the target.',
          'The previous bend was at most 100 m away. Both warnings had too little room in many runs. We need to consider several bends together.',
        ][i] +
        '</p>';
    }
    buttons.forEach((button, i) => (button.onclick = () => select(i)));
    select(0);
    $('gridDownload').onclick = () => {
      const rows = Evaluation.timingBenchmark(road, Model, true);
      download(
        'curvewise-benchmark.csv',
        [Object.keys(rows[0]).join(','), ...rows.map((row) => Object.values(row).join(','))].join('\n'),
      );
    };
  }
  function showAudit() {
    const rows = Model.audit(road, config);
    const scored = rows.filter((x) => !x.reason);
    const count = scored.filter((x) => x.responseLead > 0).length;
    const braking = scored.filter((x) => x.brakeLead > 0).length;
    const p = Model.profiles[config.vehicle],
      s = Model.surfaces[config.surface];
    const cell = (d) => '<td class="' + (d > 0 ? 'coral' : '') + '">' + (d > 0 ? fmt(d) : '0') + '</td>';
    modal(
      'Approach audit',
      '<p>' +
        p.label +
        ' at ' +
        config.speed +
        ' km/h · ' +
        s.label +
        ' preset' +
        (config.side || config.brake ? ' with overrides' : '') +
        ' · ' +
        config.grade +
        '% grade. Change these inputs in Approach.</p>' +
        (scored.length
          ? '<h3>Response must start earlier on ' +
            count +
            ' of ' +
            scored.length +
            ' approaches</h3>' +
            '<p>We check the full gap after the previous bend. For ' +
            braking +
            ' approaches, even the braking phase would need to begin before that bend ends. These locations need a joint review of both bends.</p>' +
            '<p class="note">Distances in metres. “Earlier” is the shortfall at the previous exit, without extra lead or reserve. Stress adds 0.5 s of response and cuts deceleration by 20%. Select a bend to inspect it.</p>' +
            '<div id="auditTable"><table class="data"><thead><tr><th>Bend</th><th>Gap</th><th>Need</th><th>Earlier</th><th>Stress</th></tr></thead><tbody>' +
            scored
              .map(
                (x) =>
                  '<tr><td><button class="link" data-audit="' +
                  x.curve.id +
                  '">' +
                  x.curve.id +
                  '</button></td><td>' +
                  x.curve.approach +
                  '</td><td>' +
                  fmt(x.required) +
                  '</td>' +
                  cell(x.responseLead) +
                  cell(x.stressedLead) +
                  '</tr>',
              )
              .join('') +
            '</tbody></table></div>'
          : '<h3>Audit unavailable</h3>') +
        (rows.length > scored.length
          ? '<p>Guidance withheld for ' +
            (rows.length - scored.length) +
            ' bends. Check the speed feed and model inputs.</p>'
          : '') +
        '<p class="note">This test assumes a constant approach speed until response. A shortfall flags a planning constraint. It cannot establish how to brake while turning.</p>' +
        (scored.length ? '<button id="auditDownload" class="primary">Export approach audit</button>' : ''),
    );
    for (const b of document.querySelectorAll('[data-audit]')) {
      b.onclick = () => {
        const c = rows.find((x) => x.curve.id === b.dataset.audit).curve;
        config.distance = Math.min(500, c.approach);
        $('policy').value = 'adaptive';
        selectCurve(c);
      };
    }
    if (scored.length)
      $('auditDownload').onclick = () =>
        download(
          'curvewise-approach-audit.csv',
          [
            'curve,gap_m,vehicle,speed_kmh,surface,grade_pct,bank_pct,sight_m,scenario_cap_kmh,side_demand,level_decel_mps2,response_s,target_kmh,required_m,response_deficit_m,braking_deficit_m,stress_deficit_m,withheld_reason',
            ...rows.map((x) =>
              [
                x.curve.id,
                x.curve.approach,
                config.vehicle,
                config.speed,
                config.surface,
                config.grade,
                config.bank,
                config.sight,
                config.cap,
                (config.side ?? s.side) * p.side,
                (config.brake ?? s.brake) * p.brake,
                config.reaction,
                x.target,
                x.required?.toFixed(3),
                x.responseLead?.toFixed(3),
                x.brakeLead?.toFixed(3),
                x.stressedLead?.toFixed(3),
                x.reason,
              ].join(','),
            ),
          ].join('\n'),
        );
  }
  function showSurvey() {
    modal(
      'Screen another road',
      '<p>Select a GeoJSON centreline to run the same bend detection and approach audit locally. The map stays on NH 181.</p>' +
        '<h3>One LineString in travel order</h3><p>Use WGS84 longitude and latitude, 250 m to 30 km and up to 6,000 positions. Elevation and properties are ignored. Use data you have permission to analyse.</p>' +
        '<label class="filepick">Choose a GeoJSON file<input type="file" accept=".geojson,.json,application/geo+json" id="surveyFile"></label>' +
        '<button class="link" id="surveyExample">Download the NH 181 example</button>' +
        '<div id="surveyResults" aria-live="polite"></div>' +
        '<p class="note">The current scenario applies to the whole road. No mapped limits are imported. Check the geometry, signs and local conditions independently. This screening test cannot set road speeds.</p>',
    );
    $('surveyExample').onclick = () =>
      download(
        'curvewise-nh181.geojson',
        JSON.stringify({
          type: 'Feature',
          properties: {
            attribution: '© OpenStreetMap contributors, ODbL 1.0, https://www.openstreetmap.org/copyright',
          },
          geometry: { type: 'LineString', coordinates: NH181.coordinates },
        }),
        'application/geo+json',
      );
    const resultBox = $('surveyResults');
    $('surveyFile').onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      resultBox.textContent = 'Checking geometry…';
      if (file.size > 2097152) {
        resultBox.textContent = 'Use a file under 2 MB.';
        return;
      }
      try {
        const raw = await file.text();
        if (!resultBox.isConnected || file !== e.target.files[0]) return;
        const r = Survey.screen(raw, Geometry, Model, config);
        resultBox.innerHTML =
          '<h3>' +
          fmt(r.length / 1000) +
          ' km · ' +
          r.total +
          ' candidate bends</h3>' +
          '<p>' +
          r.scored +
          ' assessed at ' +
          config.speed +
          ' km/h, ' +
          r.total +
          ' total. ' +
          r.short +
          ' approaches have too little room to slow down under these assumptions. ' +
          (r.total - r.scored) +
          ' withheld.</p>' +
          (r.total ? '<button id="surveyDownload" class="primary">Export screening results</button>' : '');
        if (r.total) $('surveyDownload').onclick = () => download('curvewise-screening.csv', r.csv);
      } catch (error) {
        resultBox.textContent = error.message;
      }
    };
  }
  function renderCorridor() {
    const count = road.curves.filter((c) => !c.weak).length;
    $('corridor').innerHTML =
      '<div class="section-title"><h1>Bends on NH 181</h1><button class="link" id="screenInfo"><i>' +
      icon('info') +
      '</i>Method</button></div>' +
      '<div class="numbers"><div><b>' +
      road.curves.length +
      '</b><span>Candidate bends</span></div><div><b class="teal">' +
      count +
      '</b><span>Replay ready</span></div><div><b>' +
      (road.curves.length - count) +
      '</b><span>Need review</span></div></div>' +
      '<div class="actions"><button class="outline" id="benchmark"><i>' +
      icon('chart') +
      '</i>Test results</button><button class="outline" id="audit"><i>' +
      icon('route') +
      '</i>Approach audit</button></div>' +
      '<p>Select a bend to inspect the approach, or <button class="link" id="survey">screen another road</button> from a GeoJSON file.</p>' +
      '<div id="filters"><input class="field" id="query" placeholder="Find bend" aria-label="Find bend"><select class="field" id="filter" aria-label="Filter bends"><option value="all">All bends</option><option value="ready">Replay ready</option><option value="weak">Needs review</option><option value="sharp">Radius under 30 m</option></select></div>' +
      '<div id="curves"></div><div class="actions"><button class="outline" id="importTrace"><i>' +
      icon('upload') +
      '</i>GPS trace</button><button class="outline" id="export"><i>' +
      icon('download') +
      '</i>Export CSV</button></div>';
    $('screenInfo').onclick = () =>
      modal(
        'Screening method',
        '<h3>' +
          fmt(road.length / 1000) +
          ' km of NH 181</h3><p>Resample the centreline every 4 m, smooth the points, then compute signed curvature. Group turns of at least 18° with seven or more qualifying samples. Compare a local 20th-percentile radius to a fitted circle where the geometry permits.</p>' +
          '<h3>When to withhold guidance</h3><p>Require four mapped vertices, no gap above 55 m, agreement within 25% between radius windows and at least 20 m after the last bend. Excessive turn angles and inconsistent circle fits also need review. Surveyors must confirm the geometry.</p>' +
          '<h3>Why some bends have little room</h3><p>We start each independent approach after the previous detected bend, up to 500 m away. Closely spaced curves require a continuous speed plan. A short approach is a reason for engineering review.</p>',
      );
    $('importTrace').onclick = showTrace;
    $('benchmark').onclick = showEvaluation;
    $('audit').onclick = showAudit;
    $('survey').onclick = showSurvey;
    $('query').value = query;
    $('filter').value = filter;
    function list() {
      const matches = road.curves.filter(
        (c) =>
          (c.id + ' ' + curveName(c) + ' ' + c.direction + ' ' + c.issue)
            .toLowerCase()
            .includes(query.trim().toLowerCase()) &&
          (filter === 'all' ||
            (filter === 'weak' && c.weak) ||
            (filter === 'ready' && !c.weak) ||
            (filter === 'sharp' && !c.weak && c.radius < 30)),
      );
      $('curves').innerHTML =
        matches
          .map(
            (c) =>
              '<button class="curve-row ' +
              (curve === c ? 'active' : '') +
              '" data-number="' +
              c.id +
              '"><span>' +
              c.id +
              ' · ' +
              (names[c.id] || c.direction + ' bend') +
              '<small>' +
              km(c) +
              ' · ' +
              (c.issue || c.direction + ' turn') +
              '</small></span><span class="' +
              (c.weak ? '' : c.radius < 30 ? 'coral' : 'teal') +
              '">' +
              (c.weak ? 'Review' : 'R ' + met(c.radius)) +
              '</span><i>' +
              icon('next') +
              '</i></button>',
          )
          .join('') || '<p>No bends match. Try another name or filter.</p>';
      $('curves').scrollTop = 0;
      document
        .querySelectorAll('.curve-row')
        .forEach((b) => (b.onclick = () => selectCurve(matches.find((c) => c.id === b.dataset.number))));
      $('export').disabled = !matches.length;
      $('export').onclick = () =>
        download(
          'curvewise-corridor.csv',
          [
            'id,osm_way,lat,lon,start_m,end_m,direction,radius_m,second_estimate_m,angle_deg,approach_m,support,review_reason',
            ...matches.map((c) =>
              [
                c.id,
                c.way,
                ...road
                  .ll(road.at(c.start))
                  .reverse()
                  .map((v) => v.toFixed(7)),
                c.start,
                c.end,
                c.direction,
                fmt(c.radius),
                c.alternate?.toFixed(1),
                fmt(c.angle),
                c.approach,
                c.support,
                c.issue,
              ].join(','),
            ),
          ].join('\n'),
        );
    }
    $('query').oninput = (e) => {
      query = e.target.value;
      list();
    };
    $('filter').onchange = (e) => {
      filter = e.target.value;
      list();
    };
    list();
  }
  function refresh(fit) {
    endPreview();
    pause(false);
    t = 0;
    replay = Model.replay(curve, config, $('policy').value);
    comparison = mode === 'compare' ? Model.compare(curve, config) : null;
    controls();
    paint(fit);
    if (mode === 'compare') renderCompare();
    if (mode === 'corridor') renderCorridor();
  }
  // Direct links from the pitch land on the same controls a reviewer can open
  // manually. Only an explicit demo request loads media from the release.
  function showDemo() {
    const file = release + 'Demo.mp4';
    modal(
      'CURVEWISE demo',
      '<video id="walkthrough" controls playsinline preload="metadata" aria-label="Narrated CURVEWISE simulator walkthrough with open captions" src="' +
        file +
        '"></video>' +
        '<p>Team Heisenet · Recorded simulation with captions and synthetic narration.</p>' +
        '<p class="resources"><a href="' +
        file +
        '">Download MP4</a><a href="' +
        release +
        'Pitch.pdf">Pitch PDF</a><a href="' +
        repository +
        '">Source code</a></p>' +
        '<button id="explore" class="primary">Try the simulator</button>',
    );
    $('dialog').classList.add('cinema');
    $('explore').onclick = () => $('dialog').close();
  }
  const deepLinks = {
    calculation: ['approach', () => $('math').click()],
    camera: [
      'approach',
      () => {
        $('cameraBtn').click();
        document.querySelector('[data-sample="2"]').click();
      },
    ],
    benchmark: ['corridor', showEvaluation],
    audit: ['corridor', showAudit],
    trace: ['corridor', showTrace],
    survey: ['corridor', showSurvey],
    demo: ['approach', showDemo],
  };
  function navigate() {
    const tabs = ['approach', 'compare', 'corridor'];
    const hash = location.hash.slice(1);
    const panel = Object.hasOwn(deepLinks, hash) ? deepLinks[hash] : null;
    if ($('dialog').open) $('dialog').close();

    const selected = panel ? panel[0] : hash === 'hardware' || tabs.includes(hash) ? hash : 'approach';
    const sameRun =
      mode === 'approach' && (selected === 'approach' || selected === 'hardware') && replay && !panel;
    hardware = selected === 'hardware';
    mode = hardware ? 'approach' : selected;
    showView(currentView());
    document.querySelectorAll('[data-tab]').forEach((a) => {
      const active = a.dataset.tab === selected;
      a.classList.toggle('active', active);
      if (active) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    for (const id of tabs) $(id).hidden = id !== mode;
    $('player').hidden = $('distanceControl').hidden = mode !== 'approach';
    $('scenario').hidden = mode === 'corridor';
    $('plot').hidden = mode !== 'compare';
    $('mapKey').hidden = mode !== 'corridor';
    if (sameRun) {
      endPreview();
      controls();
      paint(true);
    } else refresh(true);
    document.querySelector('aside').scrollTop = 0;
    window.scrollTo(0, 0);
    if (panel) panel[1]();
  }
  window.addEventListener('hashchange', navigate);
  window.addEventListener('resize', () => {
    if (hardware) hardwareDisplay();
    if (comparison) plotCompare(comparison);
    if (driver) driverDisplay();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) pause();
  });
  document.fonts.ready.then(() => {
    if (hardware) hardwareDisplay();
    else if (!driver) map.draw();
  });
  navigate();
})();
