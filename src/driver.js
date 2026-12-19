// Chase and driver camera visualisation of the same chainage as the map. No external textures.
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
    uniform vec4 car;
    uniform vec2 carHalf;
    uniform float tail;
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

        if(material==1.&&carHalf.x>0.){
          vec2 v=p.xy-car.xy;
          vec2 q=vec2(dot(v,vec2(car.w,-car.z)),dot(v,car.zw));
          vec2 shadow=max(abs(q)-carHalf+vec2(.08,.22),vec2(0.));
          float occlusion=1.-smoothstep(.0,.68,length(shadow));
          c*=1.-.77*occlusion;
          vec2 sun=max(abs(q-vec2(.42,.03))-carHalf,vec2(0.));
          c*=1.-.20*(1.-smoothstep(.0,.54,length(sun)));
          if(tail>0.&&wet>.0){
            vec2 delta=vec2((abs(q.x)-.7)*4.,(q.y+carHalf.y+.37)*1.25);
            c+=vec3(.45,.035,.0)*exp(-dot(delta,delta))*(.4+.62*noise(8.*p.xy));
          }
        }
        if(material==6.||material==7.){
          vec3 n=normalize(cross(dFdx(p),dFdy(p)));
          if(dot(ray,n)>0.)n=-n;
          vec3 refl=reflect(ray,n);
          float sky=smoothstep(-.02,.45,refl.z);
          float sun=max(.0,dot(n,normalize(vec3(-.6,.55,1.))));
          if(material==7.){
            // Tinted glass, with broken tree and sky reflections.
            float branches=smoothstep(.31,.73,noise(refl.xy*6.+p.xy*.047));
            c=mix(c*.58,vec3(.37,.51,.56),sky*(.34+.34*branches));
            c+=.07*pow(1.-abs(dot(ray,n)),3.);
          }else{
            c*=.67+.21*max(0.,n.z)+.23*sun;
            c+=vec3(.035,.046,.05)*sky;
            c+=.25*pow(max(.0,dot(refl,normalize(vec3(-.6,.55,1.)))),40.);
          }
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
    ['eye', 'fwd', 'right', 'lens', 'wet', 'haze', 'limits', 'car', 'carHalf', 'tail'].map((name) => [
      name,
      uniform(name),
    ]),
  );
  function vertexStream() {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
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
    return { vao, buffer: buf };
  }
  const moving = vertexStream(),
    environment = vertexStream();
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
    if (s < 0) {
      const a = road.at(0),
        b = road.at(5);
      return [a[0] - anchor[0] + ((b[0] - a[0]) * s) / 5, a[1] - anchor[1] + ((b[1] - a[1]) * s) / 5, 0];
    }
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
  function build(c) {
    anchor = road.at(c.start);
    reference = c.start;
    let seed = 132875;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const rand = (a, b) => a + (b - a) * random();
    const start = Math.max(-17, reference - 560),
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
    // Thin guide across our lane marks the mapped start in this simulation.
    const paint = color(0x58ffdf);
    for (const end of [-0.27, 0.27]) {
      const s = reference + end;
      quad(
        lane(s, -3.34, 0.028),
        lane(s, -0.12, 0.028),
        lane(s + 0.122, -0.12, 0.028),
        lane(s + 0.122, -3.34, 0.028),
        paint,
        4,
      );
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

  // Local x = across the road, y = forward. The car's centre is the chainage
  // marker, as it is on the map. Rotate the tyres by distance, not frame count.
  function vehicle(s, bus, braking) {
    const { f, r } = axes(s);
    const origin = lane(s, -1.65);
    const point = (x, y, z) => [origin[0] + x * r[0] + y * f[0], origin[1] + x * r[1] + y * f[1], z];
    const paint = color(0xe5f2f2),
      trim = color(0x161f29),
      glass = color(0x1d3040),
      chrome = color(0xc1d1d7),
      lamp = color(braking ? 0xff2912 : 0x8b161d),
      rubber = color(0x12151a),
      bright = color(0xffc192);
    const box = (x, y, z, w, d, h, ink, k = 6) => {
      const p = (a, b) => point(x + (a * w) / 2, y + (b * d) / 2, z - h / 2);
      const [a, b, c, d1] = [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)];
      for (const [u, v] of [
        [a, b],
        [b, c],
        [c, d1],
        [d1, a],
      ])
        wall(u, v, h, ink, k);
      quad(up(a, h), up(b, h), up(c, h), up(d1, h), ink, k);
      quad(a, b, c, d1, ink, k);
    };
    // The body is lofted between chamfered horizontal cross sections.
    const ring = (z, w, back, front, chamfer = 0.14) => {
      const a = w - chamfer,
        b = back + chamfer,
        c = front - chamfer;
      return [
        [-a, back],
        [a, back],
        [w, b],
        [w, c],
        [a, front],
        [-a, front],
        [-w, c],
        [-w, b],
      ].map(([x, y]) => point(x, y, z));
    };
    function band(a, b, col, k = 6) {
      for (let i = 0; i < a.length; i++) {
        const j = (i + 1) % a.length;
        quad(a[i], a[j], b[j], b[i], col, k);
      }
    }
    function cap(v, col, k = 6) {
      for (let i = 1; i < v.length - 1; i++) triangle(v[0], v[i], v[i + 1], col, k);
    }
    const tyreRadius = bus ? 0.45 : 0.335;
    const spin = s / tyreRadius;
    function wheel(x, y, side) {
      const rim = (a, d, depth) => point(x + side * depth, y + Math.sin(a) * d, tyreRadius + Math.cos(a) * d);
      const R = tyreRadius;
      const hub = rim(0, 0, 0.125);
      for (let i = 0; i < 24; i++) {
        const a = spin + (tau * i) / 24,
          b = a + tau / 24;
        quad(rim(a, R, -0.125), rim(b, R, -0.125), rim(b, R, 0.075), rim(a, R, 0.075), rubber, 6);
        quad(rim(a, R, 0.075), rim(b, R, 0.075), rim(b, R * 0.93, 0.117), rim(a, R * 0.93, 0.117), trim, 6);
        quad(
          rim(a, 0.93 * R, 0.117),
          rim(b, 0.93 * R, 0.117),
          rim(b, 0.69 * R, 0.12),
          rim(a, 0.69 * R, 0.12),
          rubber,
          6,
        );
        quad(
          rim(a, 0.69 * R, 0.12),
          rim(b, 0.69 * R, 0.12),
          rim(b, 0.62 * R, 0.13),
          rim(a, 0.62 * R, 0.13),
          chrome,
          6,
        );
        triangle(rim(a, 0.62 * R, 0.13), rim(b, 0.62 * R, 0.13), hub, i % 4 === 0 ? chrome : trim, 6);
        triangle(rim(a, R * 0.2, 0.14), rim(b, R * 0.2, 0.14), rim(0, 0, 0.14), chrome, 6);
        triangle(rim(a, R, -0.125), rim(b, R, -0.125), rim(0, 0, -0.125), rubber, 6);
      }
    }
    if (bus) {
      const yellow = color(0xf3af37);
      box(0, 0, 1.92, 2.37, 9, 3, paint);
      box(0, 0, 3.48, 2.03, 8.68, 0.12, paint);
      box(0, 0.74, 3.59, 1.59, 2.8, 0.2, chrome);
      box(0, 0, 2.39, 2.4, 9.03, 1.27, glass, 7);
      box(0, 0, 1.48, 2.4, 9.04, 0.43, yellow);
      box(0, 0, 0.58, 2.38, 9.05, 0.32, trim);
      box(0, -4.54, 1.05, 0.52, 0.03, 0.16, yellow);
      for (const side of [-1, 1]) {
        for (let j = 0; j < 8; j++) box(side * 1.208, -4.0 + j * 1.14, 2.4, 0.03, 0.073, 1.28, trim);
        for (const y of [-2.8, 2.85]) wheel(side * 1.09, y, side);
        box(side * 0.97, -4.529, 1.02, 0.24, 0.045, 0.46, trim);
        box(side * 0.97, -4.56, 1.09, 0.18, 0.035, 0.24, lamp, 4);
        box(side * 1.13, -4.51, 2.39, 0.17, 0.08, 1.32, paint);
        box(side * 1.32, 4.42, 2.5, 0.17, 0.21, 0.45, trim);
      }
      box(0, -4.52, 3.17, 0.48, 0.06, 0.095, lamp, 4);
      return;
    }
    const lower = ring(0.19, 0.824, -1.94, 1.97);
    const bumper = ring(0.36, 0.9, -2.065, 2.057);
    const shoulder = ring(0.73, 0.925, -2.06, 2.062, 0.184);
    const belt = ring(0.94, 0.874, -1.968, 1.82, 0.163);
    cap(lower, trim);
    band(lower, bumper, trim);
    band(bumper, shoulder, paint);
    band(shoulder, belt, paint);
    cap(belt, paint);
    const sill = ring(0.946, 0.863, -1.966, 1.033, 0.133);
    const roof = ring(1.485, 0.686, -1.54, 0.382, 0.124);
    const top = ring(1.569, 0.656, -1.49, 0.338, 0.13);
    band(sill, roof, glass, 7);
    band(roof, top, trim);
    cap(top, trim);
    // Panoramic roof, rear spoiler and the high stop lamp.
    box(0, -0.6, 1.572, 1.08, 1.45, 0.009, glass, 7);
    box(0, -1.552, 1.514, 1.41, 0.24, 0.066, trim);
    box(0, -1.681, 1.506, 0.52, 0.022, 0.03, lamp, 4);
    box(0, -1.965, 0.949, 1.51, 0.049, 0.056, trim);
    box(0, -2.063, 0.727, 1.523, 0.032, 0.129, trim);
    box(0, -2.094, 0.772, 1.475, 0.015, 0.024, lamp, 4);
    box(0, -2.084, 0.35, 1.53, 0.036, 0.07, trim);
    box(0, -2.082, 0.529, 0.536, 0.028, 0.145, trim);
    box(0, -2.104, 0.529, 0.5, 0.022, 0.117, color(0xfbfbec));
    box(-0.223, -2.116, 0.529, 0.048, 0.007, 0.117, color(0x275fa1));
    for (let i = 0; i < 10; i++) {
      const x = -0.158 + i * 0.036 + (i >= 2 ? 0.017 : 0) + (i >= 6 ? 0.016 : 0);
      box(x, -2.119, 0.529, 0.018, 0.013, 0.054, trim);
    }
    box(0, -2.113, 0.72, 0.114, 0.03, 0.038, chrome);
    box(0, -2.119, 0.745, 0.046, 0.025, 0.025, chrome);
    for (const side of [-1, 1]) {
      for (const y of [-1.31, 1.34]) wheel(side * 0.825, y, side);
      box(side * 0.63, -2.09, 0.767, 0.303, 0.039, 0.115, lamp, 4);
      box(side * 0.724, -2.095, 0.703, 0.113, 0.026, 0.091, lamp, 4);
      if (braking) box(side * 0.63, -2.114, 0.779, 0.246, 0.013, 0.034, bright, 4);
      box(side * 0.65, -2.11, 0.393, 0.196, 0.038, 0.036, lamp, 4);
      box(side * 0.488, -2.045, 0.243, 0.236, 0.081, 0.075, chrome);
      box(side * 0.488, -2.094, 0.243, 0.219, 0.031, 0.055, rubber);
      box(side * 0.917, 0.703, 1.036, 0.26, 0.145, 0.1, trim);
      box(side * 0.983, 0.692, 1.085, 0.188, 0.142, 0.079, paint);
      box(side * 0.984, 0.611, 1.066, 0.137, 0.016, 0.063, glass, 7);
      box(side * 0.921, -0.039, 0.28, 0.045, 1.86, 0.107, trim);
      box(side * 0.893, -0.832, 0.883, 0.05, 0.168, 0.032, trim);
      box(side * 0.893, 0.128, 0.883, 0.05, 0.168, 0.032, trim);
      for (const [y, b, w] of [
        [-1.817, -1.416, 0.105],
        [-1.195, -1.11, 0.067],
        [-0.303, -0.355, 0.105],
        [0.905, 0.257, 0.057],
      ]) {
        const a = (shift, z) => point(side * (z ? 0.691 : 0.866), (z ? b : y) + shift, z ? 1.491 : 0.949);
        quad(a(-w / 2, 0), a(w / 2, 0), a(w / 2, 1), a(-w / 2, 1), trim, 6);
      }
      box(side * 0.602, -0.585, 1.608, 0.047, 1.59, 0.047, chrome);
      for (const y of [-1.28, 0.12]) box(side * 0.602, y, 1.588, 0.052, 0.155, 0.05, trim);
      // Rear lamps wrap around the chamfer of the tailgate.
      const a = point(side * 0.741, -2.068, 0.723),
        b = point(side * 0.931, -1.881, 0.723);
      quad(a, b, point(side * 0.912, -1.846, 0.824), point(side * 0.73, -2.019, 0.824), lamp, 4);
      box(side * 0.669, 2.042, 0.72, 0.32, 0.089, 0.096, color(0xffebba), 4);
    }
  }

  // An illustrative roadside panel near the entry, independent of the
  // in-vehicle alert distance. No number is drawn without a valid estimate.
  function board(c, result) {
    const at = c.start - Math.min(27, c.approach * 0.55);
    const { f, r } = axes(at - 1);
    const base = lane(at, -4.7);
    const p = (x, z, d = 0) => up(add(add(base, mul(r, x)), mul(f, -d)), z);
    const yellow = color(0xffce40),
      black = color(0x10191b);
    for (const side of [-1, 1]) post(p(0.77 * side, 0), 2.2, 0.052, color(0x99aaab));
    const rect = (x, z, w, h, col, d = 0.031) =>
      quad(p(x, z, d), p(x + w, z, d), p(x + w, z + h, d), p(x, z + h, d), col, 4);
    rect(-1.17, 1.472, 2.34, 1.51, yellow, 0);
    rect(-1.122, 1.518, 2.244, 1.417, black, 0.012);
    const turn = c.direction === 'Right' ? 1 : -1;
    function line(a, b) {
      const dx = b[0] - a[0],
        dz = b[1] - a[1],
        k = 0.063 / Math.hypot(dx, dz);
      const v = ([x, z], side) =>
        p((result.ok ? -0.619 : 0) + turn * (x + side * dz * k), 2.17 + z - side * dx * k, 0.029);
      quad(v(a, -1), v(a, 1), v(b, 1), v(b, -1), yellow, 4);
    }
    line([-0.28, -0.37], [-0.28, 0.229]);
    line([-0.34, 0.18], [0.31, 0.18]);
    line([0.034, 0.42], [0.31, 0.142]);
    line([0.032, -0.056], [0.31, 0.222]);
    if (!result.ok) return;
    const segments = [
      [0, 1],
      [0.49, 0.5],
      [0.49, 0],
      [0, 0],
      [0, 0],
      [0, 0.5],
      [0, 0.5],
    ];
    const mask = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];
    const digits = String(result.target),
      scale = digits.length > 2 ? 0.65 : 1;
    for (let i = 0; i < digits.length; i++) {
      const start = 0.53 + (i - digits.length / 2) * 0.685 * scale;
      for (let j = 0; j < 7; j++) {
        if (!(mask[+digits[i]] & (1 << j))) continue;
        const [x, y] = segments[j],
          horiz = j % 3 === 0;
        rect(
          start + x * scale,
          2.225 + (y - 0.55) * scale,
          (horiz ? 0.588 : 0.098) * scale,
          (horiz ? 0.098 : 0.51) * scale,
          yellow,
        );
      }
    }
  }

  function show(c, cfg, now, result, view = 'chase') {
    if (key !== c.id) {
      build(c);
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

    const s = reference - now.distance;
    const bus = cfg.vehicle === 'bus';
    const height = bus ? 2.48 : 1.48;
    const chase = view !== 'driver';
    const wide = w / h > 1.16;
    const { f, r } = axes(s);
    const position = lane(s, -1.65);
    // Look down the road from a damped tangent. Keep the camera clear of the
    // scenery and the whole vehicle visible above the playback controls.
    const back = bus ? 14.8 : 8.3;
    const camera = axes(s - 3.5);
    const tangent = unit(mix(f, camera.f, 0.65));
    const lateral = wide ? (bus ? 1.45 : 1.84) : 0.77;
    const above = view === 'above';
    const eye = above
      ? up(add(add(position, mul(tangent, -15)), mul(r, wide ? 9 : 3)), 28)
      : chase
        ? up(add(add(position, mul(tangent, -back)), mul(r, lateral)), bus ? 6.64 : 4.12)
        : lane(s, -1.65, height);
    const focus = above
      ? lane(s + 4, -0.45, 0)
      : chase
        ? lane(s + (bus ? 2.9 : 1.8), -1.59, bus ? 1.23 : 0.61)
        : lane(s + 10, -1.65, height - 1.03);
    const dir = unit(add(focus, mul(eye, -1)));
    const right = unit([dir[1], -dir[0], 0]);
    gl.uniform3fv(loc.eye, eye);
    gl.uniform3fv(loc.right, right);
    gl.uniform3fv(loc.fwd, dir);
    const focal = above
      ? Math.min(1.58, (1.95 * w) / h)
      : chase
        ? Math.min(bus ? 1.45 : 1.82, (1.91 * w) / h)
        : Math.min(1.88, (1.65 * w) / h);
    gl.uniform2f(loc.lens, (focal * h) / w, focal);
    gl.uniform1f(loc.wet, cfg.surface === 'dry' ? 0 : 1);
    gl.uniform1f(loc.haze, 0.002 + 1.02 / cfg.sight);
    const braking =
      now.phase === 'brake' || (now.phase === 'entry' && result.excess > 0 && now.speed < cfg.speed);
    gl.uniform4f(loc.car, position[0], position[1], f[0], f[1]);
    gl.uniform2f(loc.carHalf, chase ? (bus ? 1.16 : 0.87) : 0, bus ? 4.5 : 2.05);
    gl.uniform1f(loc.tail, braking ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, count);
    if (chase) vehicle(s, bus, braking);
    board(c, result);
    gl.bindVertexArray(moving.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, moving.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STREAM_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, verts.length / 7);
    verts.length = 0;
    gl.bindVertexArray(environment.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, environment.buffer);
  }
  return { show };
}
