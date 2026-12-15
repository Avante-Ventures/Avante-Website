/*!
 * AvanteDusk: a living dusk sky for a canvas background.
 *
 * Dependency-free WebGL1 (GLSL ES 1.00). Plain script, attaches window.AvanteDusk.
 * No network requests. Falls back to a CSS gradient when WebGL is unavailable.
 *
 *   var handle = window.AvanteDusk.mount(canvas, {
 *     horizon:   0.22,  // 0..1 from the bottom, where the warm glow sits
 *     intensity: 1.0,   // overall brightness, 0..2: below 1 night falls (0 is flat ink), above 1 the glow climbs
 *     speed:     1.0,   // time multiplier for the drift
 *     grain:     0.035, // film grain amount
 *     pointer:   true,  // glow drifts slightly toward the pointer
 *     // additions
 *     reach:     1.0,   // vertical extent of the sky above the horizon; below 1 leaves more ink on top
 *     scale:     0.5,   // drawing buffer size relative to CSS pixels (long side capped at 960)
 *     fps:       30,    // frame cap; the motion is slow, 30 is indistinguishable from 60
 *     seed:      1      // a different integer gives a different sky
 *   });
 *   handle.set({ horizon: 0.3, intensity: 0.8, speed: 1 }); // live, safe to call every scroll frame
 *   handle.destroy();
 *
 * The canvas must be sized by CSS (for example position:absolute; inset:0; width:100%; height:100%).
 * The module owns canvas.width and canvas.height.
 */
(function (root) {
  'use strict';

  var VERSION = '1.0.0';

  var FALLBACK_BACKGROUND =
    'radial-gradient(120% 80% at 50% 100%, #F4A93A 0%, #EC5F72 22%, #A8429B 46%, #3A2F8F 70%, #06070D 100%)';

  var DEFAULTS = {
    horizon: 0.22,
    intensity: 1.0,
    speed: 1.0,
    grain: 0.035,
    pointer: true,
    reach: 1.0,
    scale: 0.5,
    fps: 30,
    seed: 1
  };

  var MAX_SIDE = 960;   // longest side of the drawing buffer, in pixels
  var NOISE_SIZE = 128; // random lattice texture, power of two so it can repeat
  var GRAIN_FPS = 12;   // film grain changes at film-ish cadence, not every frame
  var START_TIME = 118; // seconds; the composition shown on the first (and the static) frame

  /* ------------------------------------------------------------------ */
  /* Brand palette. Exact values, never altered, nothing else added.     */
  /* Every colour the shader can output is a convex blend of these five, */
  /* so green can never exceed red by more than the single 8-bit step    */
  /* that ink (#06070D) itself carries: no green or cyan is reachable.   */
  /* ------------------------------------------------------------------ */
  var AMBER = [244, 169, 58];
  var CORAL = [236, 95, 114];
  var MAUVE = [168, 66, 155];
  var INDIGO = [58, 47, 143];
  var INK = [6, 7, 13];

  /* Where each colour sits, as altitude above the horizon (1 is just under the top edge at reach 1). */
  var STOPS = [0.0, 0.14, 0.29, 0.5, 0.86];
  var KNEE = 0.2; // how much of each segment is spent rounding the corner at a stop

  /* Cloud octaves: scale, lattice rotation in degrees, weight (the last two are mixed into the fibre field). */
  var OCTAVES = [
    { scale: 1.9, angle: 31, weight: 1.0 },
    { scale: 4.1, angle: 67, weight: 0.6 },
    { scale: 8.3, angle: 12, weight: 0.4 }
  ];
  var FIBRE_STRETCH = 0.5; // the two fine octaves are stretched this much further along the horizon

  /* Drift of each streak octave in sky units per second (x to the right, y up). */
  var WIND = [
    [0.0120, 0.0008],
    [0.0170, -0.0007],
    [0.0240, 0.0010]
  ];

  var BASE_FREQUENCY = 2.2; // lattice cells across the geometric-mean side of the canvas
  var GROUND = 0.078;       // how far the gradient climbs back between the horizon and the bottom edge

  /* ------------------------------------------------------------------ */
  /* GLSL                                                                */
  /* ------------------------------------------------------------------ */

  function fl(n) {
    var s = (Math.round(n * 1e6) / 1e6).toFixed(6);
    return s === '-0.000000' ? '0.000000' : s;
  }

  function vec3(rgb) {
    return 'vec3(' + fl(rgb[0] / 255) + ', ' + fl(rgb[1] / 255) + ', ' + fl(rgb[2] / 255) + ')';
  }

  function octaveMatrix(o) {
    var r = (o.angle * Math.PI) / 180;
    var c = Math.cos(r) * o.scale;
    var s = Math.sin(r) * o.scale;
    return [c, s, -s, c]; // column-major, as GLSL mat2(a, b, c, d)
  }

  function mat2(m) {
    return 'mat2(' + fl(m[0]) + ', ' + fl(m[1]) + ', ' + fl(m[2]) + ', ' + fl(m[3]) + ')';
  }

  function mulMat(m, x, y) {
    return [m[0] * x + m[2] * y, m[1] * x + m[3] * y];
  }

  var MATRICES = [octaveMatrix(OCTAVES[0]), octaveMatrix(OCTAVES[1]), octaveMatrix(OCTAVES[2])];

  var VERTEX_SOURCE = [
    'attribute vec2 a_pos;',
    'varying vec2 v_uv;',
    'void main() {',
    '  v_uv = a_pos * 0.5 + 0.5;',
    '  gl_Position = vec4(a_pos, 0.0, 1.0);',
    '}'
  ].join('\n');

  function buildFragmentSource() {
    var seg = [];
    for (var i = 0; i < 4; i++) seg.push(1 / (STOPS[i + 1] - STOPS[i]));
    var bias = KNEE * (STOPS[1] - STOPS[0]); // puts pure amber exactly on the glow core

    return [
      '#ifdef GL_FRAGMENT_PRECISION_HIGH',
      '#define HP highp',
      '#else',
      '#define HP mediump',
      '#endif',
      'precision mediump float;',
      '',
      'varying HP vec2 v_uv;',
      '',
      'uniform HP sampler2D u_noise;',
      'uniform HP vec4 u_view;',  // x horizon, y 1 / sky span, z glow centre x, w dome curvature
      'uniform HP vec4 u_space;', // xy sky-space scale, z 1 / horizon
      'uniform HP vec4 u_look;',  // x gradient gain, y gradient shift, z grain amount
      'uniform HP vec4 u_flow0;', // xy warp field offset, zw light band offset
      'uniform HP vec4 u_flow1;', // xy streak octave 1 offset, zw octave 2 offset
      'uniform HP vec4 u_flow2;', // xy streak octave 3 offset, zw grain tile offset
      '',
      'const vec3 AMBER = ' + vec3(AMBER) + ';',
      'const vec3 CORAL = ' + vec3(CORAL) + ';',
      'const vec3 MAUVE = ' + vec3(MAUVE) + ';',
      'const vec3 INDIGO = ' + vec3(INDIGO) + ';',
      'const vec3 INK = ' + vec3(INK) + ';',
      '',
      'const mat2 M1 = ' + mat2(MATRICES[0]) + ';',
      'const mat2 M2 = ' + mat2(MATRICES[1]) + ';',
      'const mat2 M3 = ' + mat2(MATRICES[2]) + ';',
      '',
      'const float TEXEL = ' + String(1 / NOISE_SIZE) + ';', // power of two, so exact: 0.0078125
      'const float LSB = ' + fl(1 / 255) + ';',
      'const float KNEE = ' + fl(KNEE) + ';',
      '',
      // Smooth value noise from a random lattice texture: one fetch, three independent fields.
      'vec4 lattice(HP vec2 p) {',
      '  HP vec2 i = floor(p);',
      '  HP vec2 f = p - i;',
      '  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);',
      '  return texture2D(u_noise, (i + f + 0.5) * TEXEL);',
      '}',
      '',
      // clamp(x, 0, 1) with both corners rounded over a width of w: C1, stays inside 0..1.
      'float seg(float x, float w) {',
      '  float lo = clamp(x + w, 0.0, 2.0 * w);',
      '  float hi = clamp(x - 1.0 + w, 0.0, 2.0 * w);',
      '  return (lo * lo - hi * hi) / (4.0 * w) + clamp(x - w, 0.0, 1.0);',
      '}',
      '',
      // The Avante gradient. Only mix() with weights in 0..1, so the result is always
      // a convex blend of the five brand colours.
      'vec3 ramp(float t) {',
      '  vec3 c = mix(AMBER, CORAL, seg((t - ' + fl(STOPS[0]) + ') * ' + fl(seg[0]) + ', KNEE));',
      '  c = mix(c, MAUVE, seg((t - ' + fl(STOPS[1]) + ') * ' + fl(seg[1]) + ', KNEE));',
      '  c = mix(c, INDIGO, seg((t - ' + fl(STOPS[2]) + ') * ' + fl(seg[2]) + ', KNEE));',
      '  float k = seg((t - ' + fl(STOPS[3]) + ') * ' + fl(seg[3]) + ', KNEE);',
      '  k = mix(k, k * (2.0 - k), 0.55);', // long soft tail into ink, no visible edge
      '  return mix(c, INK, k);',
      '}',
      '',
      'void main() {',
      '  HP vec2 uv = v_uv;',
      '  float hor = u_view.x;',
      '  float a = (uv.y - hor) * u_view.y;',   // altitude: 0 on the horizon, 1 at the top of the sky
      '  float ux = (uv.x - u_view.z) * 2.0;',  // -1..1 across the frame, 0 on the glow centre
      '',
      // Sky space: isotropic, anchored on the horizon, with a gentle perspective so the
      // cloud deck tightens toward the horizon and opens overhead.
      '  float sa = sqrt(a * a + 0.02);',
      '  HP vec2 q = vec2((uv.x - 0.5) * u_space.x, (uv.y - hor) * u_space.y) / (0.75 + sa);',
      '',
      // Octave 1: slow field that bends everything else (domain warp) and sets cloud cover.
      '  vec3 base = lattice(q * 0.85 + u_flow0.xy).rgb;',
      '  HP vec2 warp = base.rg - 0.5;',
      '',
      // Octave 2: broad, very long bands of light.
      '  float band = lattice(vec2(q.x * 0.30, q.y * 2.1) + warp * 0.5 + u_flow0.zw).b;',
      '',
      // Octaves 3 to 5: thin high cloud, stretched along the horizon, each on a rotated lattice.
      '  HP vec2 s = vec2(q.x, q.y * 7.0) + warp * vec2(0.45, 0.9);',
      '  HP vec2 s2 = vec2(s.x * ' + fl(FIBRE_STRETCH) + ', s.y);',
      '  float v1 = lattice(M1 * s + u_flow1.xy).r;',
      '  float v2 = lattice(M2 * s2 + u_flow1.zw).g;',
      '  float v3 = lattice(M3 * s2 + u_flow2.xy).b;',
      // The first octave lays down long soft streaks; the finer two, stretched further,
      // comb them into parallel fibres.
      '  float streak = smoothstep(0.42, 0.74, v1);',
      '  float fibre = smoothstep(0.40, 0.72, ' + fl(OCTAVES[1].weight) + ' * v2 + ' + fl(OCTAVES[2].weight) + ' * v3);',
      '',
      '  float above = smoothstep(-0.02, 0.20, a);',
      '  float fade = 1.0 - smoothstep(0.34, 0.84, a);',
      '  float cover = 0.30 + 0.70 * smoothstep(0.20, 0.70, base.b);',
      '  float sky = above * fade;',
      '',
      // Position on the gradient. Above the horizon it is the altitude; below, it climbs back
      // only a little, so the lower frame stays luminous whatever the horizon is. The dome
      // term bows the bands around the glow. up and down are smooth max(x, 0).
      '  float b = (hor - uv.y) * u_space.z;', // 0 on the horizon, 1 at the bottom edge
      '  float up = 0.5 * (sqrt(a * a + 0.0025) + a);',
      '  float down = 0.5 * (sqrt(b * b + 0.0025) + b);',
      '  float dome = u_view.w * ux * ux / (1.0 + 1.7 * down);',
      '  float t = up + ' + fl(GROUND) + ' * down + dome - ' + fl(bias + 0.025 * (1 + GROUND)) + ';',
      '',
      // Light: the bands lift or settle the gradient, and cloud catches warmer light from below
      // (it takes the colour of the sky nearer the horizon).
      '  float wisp = streak * (0.30 + 0.70 * fibre) * cover * sky;',
      '  t += (band - 0.5) * 0.12 * (0.25 + 0.75 * above) * fade;',
      '  t -= wisp * 0.14;',
      // Inside the glow itself cloud cannot get brighter, so it reads as faint warmer bars.
      '  float low = smoothstep(-0.12, 0.0, a) * (1.0 - smoothstep(0.03, 0.18, a));',
      '  t += streak * cover * low * 0.035;',
      '',
      // Intensity never scales the colour (a darkened amber turns olive). It moves the whole
      // sky along the gradient instead: above 1 the glow climbs, below 1 night falls.
      // The gain fades out toward the ink end, so a brighter sky still closes at the same height.
      '  t = t * mix(u_look.x, 1.0, smoothstep(0.0, 0.93, t)) + u_look.y;',
      // Safety net: the top edge always lands on ink, again by walking the gradient, so the
      // canvas melts into the page above it. At default settings the sky is already ink here.
      '  float lid = clamp((uv.y - 0.80) * 5.0, 0.0, 1.0);',
      '  t += 1.2 * lid * lid * lid;',
      '',
      '  vec3 col = ramp(t);',
      '',
      // Film grain and dither: one monochrome triangular noise sample, so no hue can shift.
      '  vec2 g2 = texture2D(u_noise, fract(gl_FragCoord.xy * TEXEL) + u_flow2.zw).rg;',
      '  float g = g2.x + g2.y - 1.0;',
      '  float lum = max(col.r, max(col.g, col.b));',
      '  float body = (0.15 + 0.85 * smoothstep(0.03, 0.45, lum)) * (1.0 - 0.45 * smoothstep(0.60, 1.0, lum));',
      '  col += g * (u_look.z * 0.7 * body + LSB);',
      '',
      '  gl_FragColor = vec4(col, 1.0);',
      '}'
    ].join('\n');
  }

  var FRAGMENT_SOURCE = buildFragmentSource();

  /* ------------------------------------------------------------------ */
  /* Helpers                                                             */
  /* ------------------------------------------------------------------ */

  function prng(seed) {
    var s = (seed >>> 0) || 1;
    return function () {
      s = (s + 0x6d2b79f5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function wrap(v) {
    return ((v % NOISE_SIZE) + NOISE_SIZE) % NOISE_SIZE;
  }

  function num(v, fallback, lo, hi) {
    var n = typeof v === 'number' ? v : parseFloat(v);
    if (!isFinite(n)) return fallback;
    return clamp(n, lo, hi);
  }

  var warned = false;
  function warnOnce(message) {
    if (warned) return;
    warned = true;
    if (root.console && typeof root.console.warn === 'function') {
      root.console.warn('[AvanteDusk] ' + message);
    }
  }

  function applyFallback(canvas, gl, reason) {
    try {
      if (gl && !gl.isContextLost()) {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
    } catch (e) { /* nothing to clear */ }
    try {
      canvas.style.background = FALLBACK_BACKGROUND;
    } catch (e) { /* not a styled element */ }
    warnOnce('WebGL sky unavailable, showing the CSS gradient instead. ' + reason);
  }

  // Returned when the sky cannot run, so callers can keep calling set() and destroy().
  function inertHandle() {
    var handle = {
      set: function () { return handle; },
      destroy: function () {}
    };
    return handle;
  }

  function readOptions(target, source) {
    if (!source) return target;
    if (source.horizon !== undefined) target.horizon = num(source.horizon, target.horizon, -0.5, 1.5);
    if (source.intensity !== undefined) target.intensity = num(source.intensity, target.intensity, 0, 2);
    if (source.speed !== undefined) target.speed = num(source.speed, target.speed, -20, 20);
    if (source.grain !== undefined) target.grain = num(source.grain, target.grain, 0, 0.5);
    if (source.reach !== undefined) target.reach = num(source.reach, target.reach, 0.2, 1.5);
    if (source.fps !== undefined) target.fps = num(source.fps, target.fps, 1, 240);
    if (source.pointer !== undefined) target.pointer = !!source.pointer;
    return target;
  }

  /* ------------------------------------------------------------------ */
  /* mount                                                               */
  /* ------------------------------------------------------------------ */

  function create(canvas, options) {
    var opts = {};
    var key;
    for (key in DEFAULTS) {
      if (Object.prototype.hasOwnProperty.call(DEFAULTS, key)) opts[key] = DEFAULTS[key];
    }
    readOptions(opts, options);
    if (options && options.scale !== undefined) opts.scale = num(options.scale, opts.scale, 0.1, 2);
    if (options && options.seed !== undefined) opts.seed = Math.floor(num(options.seed, opts.seed, 0, 4294967295));

    var inert = inertHandle();

    if (!canvas || typeof canvas.getContext !== 'function') {
      warnOnce('mount() needs a canvas element.');
      return inert;
    }

    // One sky per canvas: mounting again replaces the previous instance.
    if (canvas.__avanteDusk && typeof canvas.__avanteDusk.destroy === 'function') {
      try { canvas.__avanteDusk.destroy(); } catch (e) { /* stale handle */ }
    }

    var doc = root.document;
    var raf = root.requestAnimationFrame
      ? function (fn) { return root.requestAnimationFrame(fn); }
      : function (fn) { return root.setTimeout(function () { fn(Date.now()); }, 16); };
    var caf = root.cancelAnimationFrame
      ? function (id) { root.cancelAnimationFrame(id); }
      : function (id) { root.clearTimeout(id); };

    var gl = null;
    try {
      var attributes = {
        alpha: true, // keeps the CSS fallback visible if the shader fails after the context exists
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: false,
        powerPreference: 'low-power'
      };
      gl = canvas.getContext('webgl', attributes) || canvas.getContext('experimental-webgl', attributes);
    } catch (e) {
      gl = null;
    }
    if (!gl) {
      applyFallback(canvas, null, 'No WebGL context.');
      return inert;
    }

    /* ---------------- state ---------------- */

    var program = null;
    var buffer = null;
    var texture = null;
    var uniforms = {};

    var destroyed = false;
    var failed = false;
    var lost = false;
    var onScreen = true;
    var reduced = false;
    var rafId = 0;
    var staticId = 0;

    var cssWidth = 0;
    var cssHeight = 0;

    var skyTime = START_TIME; // advances with speed
    var realTime = 0;         // advances with the clock, drives grain and pointer easing
    var lastTick = 0;         // 0 means "just resumed": the next frame adds no time
    var lastDraw = 0;

    var grainIndex = -1;
    var grainX = 0;
    var grainY = 0;

    var pointerSeen = false;
    var pointerClientX = 0;
    var pointerClientY = 0;
    var pointerTargetX = 0; // -0.5..0.5 across the canvas
    var pointerTargetY = 0; // -0.5..0.5 up the canvas
    var pointerX = 0;
    var pointerY = 0;

    var resizeObserver = null;
    var intersectionObserver = null;
    var motionQuery = null;
    var savedBackground = null; // the canvas background we replaced while the context was lost

    /* ---------------- GL setup ---------------- */

    function compile(type, source) {
      var shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        var log = gl.getShaderInfoLog(shader) || 'no compile log';
        gl.deleteShader(shader);
        throw new Error((type === gl.VERTEX_SHADER ? 'Vertex' : 'Fragment') + ' shader: ' + log);
      }
      return shader;
    }

    function releaseGL() {
      try {
        if (program) gl.deleteProgram(program);
        if (buffer) gl.deleteBuffer(buffer);
        if (texture) gl.deleteTexture(texture);
      } catch (e) { /* context already gone */ }
      program = null;
      buffer = null;
      texture = null;
    }

    function setupGL() {
      var vs = compile(gl.VERTEX_SHADER, VERTEX_SOURCE);
      var fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SOURCE);
      program = gl.createProgram();
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.bindAttribLocation(program, 0, 'a_pos');
      gl.linkProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error('Program link: ' + (gl.getProgramInfoLog(program) || 'no link log'));
      }
      gl.useProgram(program);

      uniforms.noise = gl.getUniformLocation(program, 'u_noise');
      uniforms.view = gl.getUniformLocation(program, 'u_view');
      uniforms.space = gl.getUniformLocation(program, 'u_space');
      uniforms.look = gl.getUniformLocation(program, 'u_look');
      uniforms.flow0 = gl.getUniformLocation(program, 'u_flow0');
      uniforms.flow1 = gl.getUniformLocation(program, 'u_flow1');
      uniforms.flow2 = gl.getUniformLocation(program, 'u_flow2');

      // One oversized triangle covers the viewport.
      buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      // Random lattice: R, G and B are independent uniform noise, alpha stays opaque.
      var random = prng(opts.seed * 7919 + 7936);
      var size = NOISE_SIZE * NOISE_SIZE * 4;
      var pixels = new Uint8Array(size);
      for (var i = 0; i < size; i += 4) {
        pixels[i] = (random() * 256) | 0;
        pixels[i + 1] = (random() * 256) | 0;
        pixels[i + 2] = (random() * 256) | 0;
        pixels[i + 3] = 255;
      }
      texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, NOISE_SIZE, NOISE_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.uniform1i(uniforms.noise, 0);

      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
    }

    /* ---------------- sizing ---------------- */

    function resize() {
      var w = canvas.clientWidth || 0;
      var h = canvas.clientHeight || 0;
      if ((!w || !h) && typeof canvas.getBoundingClientRect === 'function') {
        var rect = canvas.getBoundingClientRect();
        w = rect.width;
        h = rect.height;
      }
      if (!(w > 0) || !(h > 0)) return false; // not laid out yet

      cssWidth = w;
      cssHeight = h;

      var bw = w * opts.scale;
      var bh = h * opts.scale;
      var longest = Math.max(bw, bh);
      if (longest > MAX_SIDE) {
        bw *= MAX_SIDE / longest;
        bh *= MAX_SIDE / longest;
      }
      bw = Math.max(2, Math.round(bw));
      bh = Math.max(2, Math.round(bh));
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      if (!lost) gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      return true;
    }

    /* ---------------- drawing ---------------- */

    function draw() {
      if (destroyed || failed || lost || !program || !cssWidth || !cssHeight) return;

      var aspect = cssWidth / cssHeight;
      var horizon = opts.horizon + pointerY * 0.02;
      var span = Math.max(0.05, 0.95 - horizon) * opts.reach; // the sky closes to ink just under the top edge
      var glowX = 0.5 + pointerX * 0.16;
      var dome = 0.10 * Math.pow(Math.min(1, aspect), 0.8);

      // Isotropic sky units: the geometric mean of the two sides keeps the amount of
      // structure steady from a tall phone section to a wide desktop hero.
      var mean = Math.sqrt(cssWidth * cssHeight);
      var sx = (cssWidth / mean) * BASE_FREQUENCY;
      var sy = (cssHeight / mean) * BASE_FREQUENCY;

      // Intensity walks the gradient instead of scaling colour, so every pixel stays on brand.
      var gain = opts.intensity > 1 ? 1 / opts.intensity : 1;
      var shift = opts.intensity < 1 ? 1.2 * Math.pow(1 - opts.intensity, 2.5) : 0;

      var t = skyTime;

      // The warp field moves on a slow closed loop: it never travels far, so it stays precise.
      var w0x = 3.7 + 0.55 * Math.cos(t * 0.041);
      var w0y = 1.9 + 0.55 * Math.sin(t * 0.033);
      // Light bands drift with the wind, offsets wrapped to the lattice period.
      var bandX = wrap(11.3 - t * 0.003);
      var bandY = wrap(5.1 + t * 0.0012);

      var parallax = pointerX * 0.05; // a hint of depth in the cloud deck
      var o1 = mulMat(MATRICES[0], -WIND[0][0] * t - parallax, -WIND[0][1] * t);
      var o2 = mulMat(MATRICES[1], (-WIND[1][0] * t - parallax * 1.4) * FIBRE_STRETCH, -WIND[1][1] * t);
      var o3 = mulMat(MATRICES[2], (-WIND[2][0] * t - parallax * 1.9) * FIBRE_STRETCH, -WIND[2][1] * t);

      gl.uniform4f(uniforms.view, horizon, 1 / span, glowX, dome);
      gl.uniform4f(uniforms.space, sx, sy, 1 / Math.max(horizon, 0.05), 0);
      gl.uniform4f(uniforms.look, gain, shift, opts.grain, 0);
      gl.uniform4f(uniforms.flow0, w0x, w0y, bandX, bandY);
      gl.uniform4f(uniforms.flow1, wrap(17.3 + o1[0]), wrap(41.9 + o1[1]), wrap(71.1 + o2[0]), wrap(23.7 + o2[1]));
      gl.uniform4f(uniforms.flow2, wrap(97.4 + o3[0]), wrap(59.2 + o3[1]), grainX, grainY);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function updatePointerTarget() {
      if (!opts.pointer || !pointerSeen || typeof canvas.getBoundingClientRect !== 'function') {
        pointerTargetX = 0;
        pointerTargetY = 0;
        return;
      }
      var rect = canvas.getBoundingClientRect();
      if (!(rect.width > 0) || !(rect.height > 0)) return;
      pointerTargetX = clamp((pointerClientX - rect.left) / rect.width, 0, 1) - 0.5;
      pointerTargetY = 0.5 - clamp((pointerClientY - rect.top) / rect.height, 0, 1);
    }

    function frame(now) {
      rafId = 0;
      if (!shouldRun()) return;
      rafId = raf(frame);

      if (typeof now !== 'number') now = Date.now();
      if (lastTick === 0) {
        // First frame after a pause: restart the clock so nothing jumps.
        lastTick = now;
        lastDraw = now - 1000;
      }
      if (now - lastDraw < 1000 / opts.fps - 2) return;

      var dt = clamp((now - lastTick) / 1000, 0, 0.1);
      lastTick = now;
      lastDraw = now;

      skyTime += dt * opts.speed;
      realTime += dt;

      var index = Math.floor(realTime * GRAIN_FPS);
      if (index !== grainIndex) {
        grainIndex = index;
        grainX = Math.floor(Math.random() * NOISE_SIZE) / NOISE_SIZE;
        grainY = Math.floor(Math.random() * NOISE_SIZE) / NOISE_SIZE;
      }

      updatePointerTarget();
      var ease = 1 - Math.exp(-dt / 1.1);
      pointerX += (pointerTargetX - pointerX) * ease;
      pointerY += (pointerTargetY - pointerY) * ease;

      draw();
    }

    /* ---------------- run control ---------------- */

    function shouldRun() {
      return !destroyed && !failed && !lost && !reduced && onScreen && !(doc && doc.hidden);
    }

    function sync() {
      if (shouldRun()) {
        if (!rafId) {
          lastTick = 0;
          rafId = raf(frame);
        }
      } else if (rafId) {
        caf(rafId);
        rafId = 0;
      }
    }

    // One frame, outside the loop: used for reduced motion and for set() while paused.
    function requestStill() {
      if (destroyed || failed || lost || rafId || staticId) return;
      if (!onScreen || (doc && doc.hidden)) return;
      staticId = raf(function () {
        staticId = 0;
        draw();
      });
    }

    /* ---------------- events ---------------- */

    function onResize() {
      if (destroyed || failed) return;
      if (resize()) draw(); // same task as the resize, so the cleared buffer is never shown
    }

    function onVisibility() {
      sync();
      if (reduced) requestStill();
    }

    function onMotionChange() {
      reduced = !!(motionQuery && motionQuery.matches);
      sync();
      if (reduced) requestStill();
    }

    function onPointerMove(event) {
      if (event.pointerType === 'touch') return; // a finger has no resting hover position
      pointerSeen = true;
      pointerClientX = event.clientX;
      pointerClientY = event.clientY;
    }

    function onPointerLeave() {
      pointerSeen = false;
    }

    function onContextLost(event) {
      event.preventDefault(); // allows the context to be restored
      lost = true;
      sync();
      // A lost canvas is blank: stand the CSS gradient in until the context returns.
      if (savedBackground === null) {
        savedBackground = canvas.style.background || '';
        canvas.style.background = FALLBACK_BACKGROUND;
      }
    }

    function onContextRestored() {
      if (destroyed) return;
      lost = false;
      if (savedBackground !== null) {
        canvas.style.background = savedBackground;
        savedBackground = null;
      }
      program = null;
      buffer = null;
      texture = null;
      try {
        setupGL();
      } catch (error) {
        fail(error);
        return;
      }
      resize();
      draw();
      sync();
    }

    function fail(error) {
      if (gl.isContextLost()) {
        // Not a real failure: wait for webglcontextrestored and build again.
        lost = true;
        return;
      }
      failed = true;
      releaseGL();
      applyFallback(canvas, gl, error && error.message ? error.message : String(error));
    }

    /* ---------------- start ---------------- */

    canvas.addEventListener('webglcontextlost', onContextLost, false);
    canvas.addEventListener('webglcontextrestored', onContextRestored, false);

    try {
      setupGL();
    } catch (error) {
      fail(error);
    }

    var handle = {
      set: function (next) {
        if (destroyed || !next) return handle;
        readOptions(opts, next);
        requestStill(); // no-op while the loop is running; the next frame picks the values up
        return handle;
      },
      destroy: function () {
        if (destroyed) return;
        destroyed = true;
        if (rafId) caf(rafId);
        if (staticId) caf(staticId);
        rafId = 0;
        staticId = 0;
        if (resizeObserver) resizeObserver.disconnect();
        if (intersectionObserver) intersectionObserver.disconnect();
        if (motionQuery) {
          if (motionQuery.removeEventListener) motionQuery.removeEventListener('change', onMotionChange);
          else if (motionQuery.removeListener) motionQuery.removeListener(onMotionChange);
        }
        if (doc) doc.removeEventListener('visibilitychange', onVisibility);
        root.removeEventListener('resize', onResize);
        root.removeEventListener('pointermove', onPointerMove);
        root.removeEventListener('mousemove', onPointerMove);
        if (doc && doc.documentElement) {
          doc.documentElement.removeEventListener('pointerleave', onPointerLeave);
          doc.documentElement.removeEventListener('mouseleave', onPointerLeave);
        }
        canvas.removeEventListener('webglcontextlost', onContextLost, false);
        canvas.removeEventListener('webglcontextrestored', onContextRestored, false);
        releaseGL();
        if (savedBackground !== null) canvas.style.background = savedBackground;
        if (canvas.__avanteDusk === handle) canvas.__avanteDusk = null;
      }
    };

    if (failed) {
      canvas.removeEventListener('webglcontextlost', onContextLost, false);
      canvas.removeEventListener('webglcontextrestored', onContextRestored, false);
      return inert;
    }
    canvas.__avanteDusk = handle;

    if (typeof root.matchMedia === 'function') {
      motionQuery = root.matchMedia('(prefers-reduced-motion: reduce)');
      reduced = !!motionQuery.matches;
      if (motionQuery.addEventListener) motionQuery.addEventListener('change', onMotionChange);
      else if (motionQuery.addListener) motionQuery.addListener(onMotionChange);
    }

    if (typeof root.ResizeObserver === 'function') {
      resizeObserver = new root.ResizeObserver(onResize);
      resizeObserver.observe(canvas);
    } else {
      root.addEventListener('resize', onResize, false);
    }

    if (typeof root.IntersectionObserver === 'function') {
      intersectionObserver = new root.IntersectionObserver(function (entries) {
        onScreen = entries[entries.length - 1].isIntersecting;
        sync();
        if (reduced) requestStill();
      }, { rootMargin: '80px' });
      intersectionObserver.observe(canvas);
    }

    if (doc) doc.addEventListener('visibilitychange', onVisibility, false);

    var passive = { passive: true };
    root.addEventListener(root.PointerEvent ? 'pointermove' : 'mousemove', onPointerMove, passive);
    if (doc && doc.documentElement) {
      doc.documentElement.addEventListener(root.PointerEvent ? 'pointerleave' : 'mouseleave', onPointerLeave, passive);
    }

    // First frame right away, so the sky is there before the first paint. With reduced
    // motion this stays the only frame until the canvas is resized or set() is called.
    if (resize()) draw();
    sync();

    return handle;
  }

  // Public entry point. Never throws: anything unexpected ends on the CSS gradient.
  function mount(canvas, options) {
    try {
      return create(canvas, options);
    } catch (error) {
      if (canvas && canvas.style) {
        applyFallback(canvas, null, error && error.message ? error.message : String(error));
      }
      return inertHandle();
    }
  }

  root.AvanteDusk = {
    mount: mount,
    version: VERSION,
    defaults: DEFAULTS,
    fallbackBackground: FALLBACK_BACKGROUND
  };
})(typeof window !== 'undefined' ? window : this);
