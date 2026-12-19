// Driver's-eye visualisation of the same chainage as the map. No external textures.
// Metres, local east/north/up, left-hand travel. The setting is illustrative.
'use strict';
function driverScene(canvas, road) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const program = gl.createProgram();
  function attach(type, src) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, '#version 300 es\n' + src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  attach(
    gl.VERTEX_SHADER,
    String.raw`
    precision highp float;
    in vec3 position;
    in vec3 albedo;
    in float kind;
    out vec3 p;
    out vec3 rgb;
    flat out float material;
    uniform vec3 eye;
    uniform vec3 fwd;
    uniform vec3 right;
    uniform vec2 lens;
    void main(){
      p=(kind==3.||kind==5.)?position+eye:position; rgb=albedo;material=kind;
      vec3 delta=p-eye;
      float dist=dot(delta,fwd);
      gl_Position=vec4(dot(delta,right)*lens.x,dot(delta,cross(right,fwd))*lens.y,dist*1.00016-0.16001,dist);
      if(kind==3.)gl_Position.z=dist*.99999;
      else if(kind==5.)gl_Position.z=dist*(.99987+length(position.xy)*.0000003);
    }
  `,
  );
  attach(
    gl.FRAGMENT_SHADER,
    String.raw`
    precision highp float;
    in vec3 p;
    in vec3 rgb;
    flat in float material;
    uniform vec3 eye;
    uniform float wet;
    uniform float haze;
    uniform highp sampler2DShadow depthMap;
    uniform vec4 limits;
    out vec4 frag;
    float hash(vec2 q) {
      vec3 p3=fract(vec3(q.xyx)*vec3(.1031,.1030,.0973));
      p3+=dot(p3,p3.yzx+33.33);
      return fract((p3.x+p3.y)*p3.z);
    }
    float noise(vec2 x) {
      vec2 a=floor(x);vec2 f=fract(x);f=f*f*(3.-2.*f);
      return mix(mix(hash(a),hash(a+vec2(1.,0.)),f.x),
                 mix(hash(a+vec2(0.,1.)),hash(a+vec2(1.)),f.x),f.y);
    }
    void main(){
      vec3 d=p-eye;float len=length(d);
      vec3 ray=normalize(d);
      vec3 c=rgb;
      vec3 fog=mix(vec3(.84,.884,.87),vec3(.655,.75,.77),wet);
      if(material==3.){
        // Cloud cover over a pale horizon.
        float height=max(.001,ray.z);
        vec2 uv=ray.xy/(height+.12);
        float cloud=.54*noise(uv*1.75)+.29*noise(uv*3.5)+.17*noise(uv*7.);
        vec3 zenith=mix(vec3(.23,.53,.71),vec3(.28,.40,.50),wet);
        c=mix(fog,zenith,smoothstep(.0,.65,height));
        c=mix(c,vec3(.94,.94,.9),smoothstep(.39,.74,cloud)*smoothstep(.05,.24,height)*.72);
      }else{
        if(material==1.){
          float rough=(hash(floor(p.xy*92.))-.5)*.071*clamp(13./len,.12,1.);
          float surfaceNoise=noise(p.xy*.32);
          float reflection=pow(1.-abs(ray.z),5.) *(.09+.3*wet);
          c+=rough+.08*(surfaceNoise-.5)-wet*.085;
          c=mix(c,fog,reflection*(.34+.93*surfaceNoise));
          c+=.015*noise(p.xy*6.);
        }else if(material==2.){
          c*=.9+.13*noise(p.xy*3.3);
        }
        if(material<3.){
          vec2 uv=(p.xy+p.z*vec2(.52,-.57)-limits.xy)*limits.zw;
          float depth=.5-(p.z+.14)*.006;
          vec2 ds=vec2(1./2048.);
          float shade=0.;
          for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
            shade+=texture(depthMap,vec3(uv+ds*vec2(i,j),depth));
          }
          c*=mix(vec3(.55,.62,.7)+wet*.18,vec3(1.12,1.05,.97),shade/9.);
        }
        float attenuation=exp(-len*haze);
        if(material==5.)attenuation=exp(-len*(.0025+.60*haze));
        if(material==4.)attenuation=sqrt(attenuation);
        c=mix(fog,c,attenuation);
      }
      frag=vec4(c,1.);
    }
  `,
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const uniform = (name) => gl.getUniformLocation(program, name);
  const loc = Object.fromEntries(
    ['eye', 'fwd', 'right', 'lens', 'wet', 'haze', 'limits'].map((name) => [name, uniform(name)]),
  );
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  for (const [key, n, offset] of [
    ['position', 3, 0],
    ['albedo', 3, 12],
    ['kind', 1, 24],
  ]) {
    const index = gl.getAttribLocation(program, key);
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index, n, gl.FLOAT, false, 28, offset);
  }
  gl.enable(gl.DEPTH_TEST);
  // The forest and barriers never move. Bake an orthographic shadow map once per bend.
  const depth = gl.createProgram(),
    shadow = gl.createTexture(),
    target = gl.createFramebuffer();
  for (const [type, body] of [
    [
      gl.VERTEX_SHADER,
      'in vec3 position;in float kind;uniform vec4 limits;void main(){vec2 q=(position.xy+position.z*vec2(.52,-.57)-limits.xy)*limits.zw;gl_Position=vec4(q*2.-1.,kind>=3.?2.:-position.z*.012,1.);}',
    ],
    [gl.FRAGMENT_SHADER, 'precision highp float;void main(){}'],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, '#version 300 es\n' + body);
    gl.compileShader(shader);
    gl.attachShader(depth, shader);
    gl.deleteShader(shader);
  }
  for (const name of ['position', 'kind'])
    gl.bindAttribLocation(depth, gl.getAttribLocation(program, name), name);
  gl.linkProgram(depth);
  if (!gl.getProgramParameter(depth, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(depth));
  gl.bindTexture(gl.TEXTURE_2D, shadow);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 2048, 2048);
  for (const [key, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, key, value);
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadow, 0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  function cacheShadow(bounds) {
    gl.useProgram(depth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, 2048, 2048);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.uniform4fv(gl.getUniformLocation(depth, 'limits'), bounds);
    gl.drawArrays(gl.TRIANGLES, 0, count);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(program);
    gl.uniform4fv(loc.limits, bounds);
  }
  const tau = Math.PI * 2;
  const mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const mul = (a, f) => a.map((v) => v * f);
  const unit = (a) => mul(a, 1 / Math.hypot(...a));
  const color = (hex) => [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
  const offset = (p, x = 0, y = 0, z = 0) => [p[0] + x, p[1] + y, p[2] + z];
  const up = (p, h) => offset(p, 0, 0, h);
  let verts = [],
    count = 0,
    key = '',
    anchor,
    reference,
    ground,
    side;
  function triangle(a, b, c, col, kind = 0) {
    for (const v of [a, b, c]) verts.push(v[0], v[1], v[2], col[0], col[1], col[2], kind);
  }
  function quad(a, b, c, d, col, kind = 0) {
    triangle(a, b, c, col, kind);
    triangle(a, c, d, col, kind);
  }
  function wall(a, b, h, col, kind = 0) {
    quad(a, b, up(b, h), up(a, h), col, kind);
  }
  function post(p, height, r, col) {
    for (let i = 0; i < 5; ++i) {
      const at = (t) => offset(p, Math.cos((t * tau) / 5) * r, Math.sin((t * tau) / 5) * r);
      wall(at(i), at(i + 1), height, mul(col, 0.74 + 0.26 * Math.sin(i + 1)));
    }
  }
  // Short symmetric smoothing for the visual lane, never for the distance calculation.
  function centre(s) {
    const a = road.at(s - 5),
      b = road.at(s - 2.5),
      c = road.at(s),
      d = road.at(s + 2.5),
      e = road.at(s + 5);
    return [
      (a[0] + 2 * b[0] + 3 * c[0] + 2 * d[0] + e[0]) / 9 - anchor[0],
      (a[1] + 2 * b[1] + 3 * c[1] + 2 * d[1] + e[1]) / 9 - anchor[1],
      0,
    ];
  }
  function axes(s) {
    const a = centre(s - 1.5),
      b = centre(s + 1.5),
      v = unit([b[0] - a[0], b[1] - a[1], 0]);
    return { f: v, r: [v[1], -v[0], 0], p: centre(s) };
  }
  function lane(s, x, z = 0) {
    const { r, p } = axes(s);
    return up(add(p, mul(r, x)), z);
  }
  function build(c, cfg, result) {
    anchor = road.at(c.start);
    reference = c.start;
    let seed = 132875;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const rand = (a, b) => a + (b - a) * random();
    const start = Math.max(8, reference - 560),
      end = Math.min(road.length - 9, c.end + 195);
    const atlas = [];
    for (let s = start; s <= end; s += 4) atlas.push(centre(s));
    // Set dressing stays outside the carriageway, including on adjacent hairpins.
    function nearest(x, y) {
      let d = Infinity;
      for (let i = 0; i < atlas.length; i++) {
        const dx = x - atlas[i][0],
          dy = y - atlas[i][1];
        if (Math.abs(dx) < d && Math.abs(dy) < d) d = Math.min(d, Math.sqrt(dx * dx + dy * dy));
      }
      return d;
    }
    const direction = axes(c.start - 12);
    side = c.direction === 'Right' ? -1 : 1;
    ground = (x, y) => {
      const d = nearest(x, y),
        q = (x * direction.r[0] + y * direction.r[1]) * side;
      const height =
        2.1 * Math.sin(x * 0.061) + 1.5 * Math.cos(y * 0.113) + 1.7 * Math.sin(x * 0.099 - y * 0.04);
      const out = q < 0 ? 1 : -1;
      return -0.16 + Math.max(0, d - 9) * (0.42 * out + Math.min(0.24, Math.max(-0.24, height * 0.067)));
    };
    // Soil, green slopes and distant ridges.
    const x0 = Math.min(...atlas.map((p) => p[0])) - 118,
      x1 = Math.max(...atlas.map((p) => p[0])) + 118;
    const y0 = Math.min(...atlas.map((p) => p[1])) - 118,
      y1 = Math.max(...atlas.map((p) => p[1])) + 118;
    const xStep = 4,
      grid = [];
    for (let x = x0; x <= x1; x += xStep) {
      let row = [];
      grid.push(row);
      for (let y = y0; y <= y1; y += xStep) {
        const a = [x + rand(-0.52, 0.52), y + rand(-0.52, 0.52), 0];
        a[2] = ground(a[0], a[1]);
        row.push(a);
        const j = grid.length - 1,
          k = row.length - 1;
        if (!j || !k) continue;
        const l = grid[j - 1][k - 1],
          b = grid[j - 1][k],
          d = row[k - 1];
        const tone = mul(color(0x718248), rand(0.68, 1.03));
        triangle(l, b, a, tone, 2);
        triangle(l, d, a, mul(tone, rand(0.87, 1.03)), 2);
      }
    }
    for (let i = 0; i < 48; i++) {
      const at = (a, z) => [Math.cos((a * tau) / 48) * 500, Math.sin((a * tau) / 48) * 500, z];
      const ring = at;
      quad(ring(i, -240), ring(i + 1, -240), ring(i + 1, 630), ring(i, 630), [1, 1, 1], 3);
    }
    for (let layer = 0; layer < 3; layer++) {
      const radius = 190 + layer * 62,
        base = [0, 0, 0];
      const ridge = [];
      for (let j = 0; j <= 120; j++) {
        const a = (tau * j) / 120,
          r = radius + rand(-18, 18);
        ridge.push(
          add(base, [
            r * Math.cos(a),
            r * Math.sin(a),
            42 + layer * 30 + Math.sin(4 * a + layer) * 25 + Math.cos(a * 11 + layer) * 12 + rand(-5, 5),
          ]),
        );
      }
      ridge[ridge.length - 1] = ridge[0];
      for (let j = 0; j < 120; j++) {
        const a = ridge[j],
          b = ridge[j + 1];
        quad(a, b, up(b, -280), up(a, -280), mul(color(0x274b4c), rand(0.83, 1.13)), 5);
      }
    }
    const white = color(0xf7f6e9),
      gold = color(0xecad32),
      dark = color(0x222b2b),
      steel = color(0x9aa5a3);
    for (let s = start; s < end; s += 1) {
      const next = s + 1;
      const strip = (l, r, z, col, k = 0) =>
        quad(lane(s, l, z), lane(next, l, z), lane(next, r, z), lane(s, r, z), col, k);
      strip(-5, 5, -0.022, color(0x8a785b), 2);
      strip(-3.85, 3.85, 0, color(0x444a4c), 1);
      for (const a of [-1, 1]) {
        strip(a * 3.4, a * 3.51, 0.012, white);
        if (s % 4 === 0)
          quad(
            lane(s, a * 3.62, 0.02),
            lane(s + 0.14, a * 3.62, 0.02),
            lane(s + 0.14, a * 3.76, 0.02),
            lane(s, a * 3.76, 0.02),
            gold,
            4,
          );
        if (s % 5 === 0) {
          const p = lane(s, 4.35 * a);
          post(p, 0.9, 0.075, steel);
          wall(lane(s, 4.18 * a, 0.55), lane(s + 0.2, 4.18 * a, 0.55), 0.27, gold, 4);
        }
        wall(lane(s, a * 4.24, 0.52), lane(next, a * 4.24, 0.52), 0.28, steel);
        wall(lane(s, a * 4.23, 0.58), lane(next, a * 4.23, 0.58), 0.076, color(0x58686b));
        strip(a * 4.21, a * 4.38, 0.8, white);
      }
      if (s % 9 < 3 || s > reference - 45) strip(-0.067, 0.067, 0.017, white);
      if (s % 9 === 0) strip(-0.1, 0.1, 0.032, gold, 4);
    }
    // Reflective chevrons point into the selected bend.
    for (let s = c.start + 12; s < c.end - 4; s += 13) {
      const edge = lane(s, side * 4.65, 0.01),
        { r, f } = axes(s - 6);
      post(add(edge, mul(f, 0.09)), 2.46, 0.054, steel);
      const at = (x, z, depth = 0) => up(add(add(edge, mul(r, x)), mul(f, -depth)), z);
      quad(at(-0.47, 1.32), at(0.47, 1.32), at(0.47, 2.5), at(-0.47, 2.5), gold, 4);
      const u = (x, z) => at(x * -side, z, 0.03);
      quad(u(-0.37, 2.39), u(-0.03, 2.39), u(0.38, 1.91), u(0.03, 1.91), dark);
      quad(u(-0.37, 1.43), u(-0.03, 1.43), u(0.38, 1.91), u(0.03, 1.91), dark);
    }
    function crown(p, r, base, height) {
      const bottom = up(p, -height * 0.54),
        top = offset(p, r * 0.18, r * 0.09, height * 0.59);
      const vertices = [];
      for (let i = 0; i < 7; i++) {
        const angle = (i * tau) / 7;
        vertices.push(
          offset(
            p,
            Math.cos(angle) * r * rand(0.86, 1.13),
            Math.sin(angle) * r * rand(0.8, 1.15),
            rand(-0.2, 0.23) * height,
          ),
        );
      }
      for (let i = 0; i < 7; i++) {
        const a = vertices[i],
          b = vertices[(i + 1) % 7];
        triangle(top, a, b, mul(base, rand(0.83, 1.24)));
        triangle(bottom, a, b, mul(base, rand(0.5, 0.78)));
      }
    }
    const leaves = [0x28543d, 0x426244, 0x516c3b, 0x2e5134, 0x406a49, 0x56713b, 0x254c39].map(color);
    for (let i = 0; i < 2250; i++) {
      const s = rand(start, end),
        a = random() > 0.5 ? 1 : -1;
      const x = rand(6.8, i < 750 ? 16 : 85) * a;
      const p = lane(s, x),
        d = nearest(p[0], p[1]);
      if (d < 6.4) continue;
      const stem = up(p, ground(p[0], p[1]) - 0.92);
      const base = leaves[Math.floor(random() * leaves.length)];
      const high = rand(5.7, 15);
      if (i % 4 === 0) {
        crown(up(stem, 1.2), rand(1.5, 3), base, rand(1.7, 3));
        continue;
      }
      post(stem, high, 0.1 + high * 0.009, color(0x635844));
      for (let k = 0; k < 3; k++) {
        const dx = rand(-1.65, 1.65),
          dy = rand(-1.65, 1.65);
        crown(
          offset(stem, dx, dy, high - k * 0.9),
          Math.min(high * 0.32, d - 3.2),
          mul(base, 1 - k * 0.085),
          high * 0.32,
        );
      }
    }
    count = verts.length / 7;
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    verts = [];
    cacheShadow([x0 + 88, y0 + 88, 1 / (x1 - x0 - 176), 1 / (y1 - y0 - 176)]);
  }

  function show(c, cfg, now, result) {
    if (key !== c.id) {
      build(c, cfg, result);
      key = c.id;
    }
    const scale = Math.min(1.65, window.devicePixelRatio || 1);
    const w = Math.round(canvas.clientWidth * scale),
      h = Math.round(canvas.clientHeight * scale);
    if (!w || !h) return;
    if (w !== canvas.width || h !== canvas.height) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0.63, 0.72, 0.76, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const s = reference - now.distance,
      v = cfg.vehicle === 'car' ? 1.48 : 2.48;
    const eye = lane(s, -1.55, v),
      dir = unit(add(lane(s + 10, -1.55, v - 1.03), mul(eye, -1)));
    const right = unit([dir[1], -dir[0], 0]);
    gl.uniform3fv(loc.eye, eye);
    gl.uniform3fv(loc.right, right);
    gl.uniform3fv(loc.fwd, dir);
    const focal = Math.min(1.88, (1.54 * w) / h);
    gl.uniform2f(loc.lens, (focal * h) / w, focal);
    gl.uniform1f(loc.wet, cfg.surface === 'dry' ? 0 : 1);
    gl.uniform1f(loc.haze, 0.0025 + 1.32 / cfg.sight);
    gl.drawArrays(gl.TRIANGLES, 0, count);
  }
  return { show };
}
