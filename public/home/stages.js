/*!
 * AvanteStages
 * Six animated line illustrations, one per stage of how Avante builds a company.
 * Canvas 2D, no dependencies, no network. Plain script: attaches window.AvanteStages.
 *
 *   var g = AvanteStages.mount(el, index, { color: '#F4A93A', dim: 0.28, autoplay: false });
 *   g.play(); g.pause(); g.restart(); g.setProgress(p); g.destroy();
 *
 * Every glyph is a pure function of time, draw(ctx, size, t, color, dim), working in a
 * normalised 0..1 square. t in 0..1 is the build-up and t = 1 is the resting frame.
 * Values above 1 only advance ambient motion (the pulse in "Revenue").
 */
(function (root) {
  'use strict';

  var PI = Math.PI;
  var TAU = PI * 2;
  var NAMES = ['Research', 'Partner', 'Build', 'Traction', 'Revenue', 'Compound'];

  /* ------------------------------------------------------------------ math */

  function clamp01(x) { return x < 0 ? 0 : (x > 1 ? 1 : x); }
  function seg(t, a, b) { return clamp01((t - a) / (b - a)); }
  function lerp(a, b, p) { return a + (b - a) * p; }
  function outCubic(p) { var q = 1 - p; return 1 - q * q * q; }
  function inOutCubic(p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(2 - 2 * p, 3) / 2; }
  function inOutSine(p) { return 0.5 - 0.5 * Math.cos(PI * p); }

  /* Small seeded PRNG (mulberry32) so every composition is identical on every load. */
  function prng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ------------------------------------------------------------------- pen
   * Module-level drawing state, set by begin() at the top of every draw call.
   * All coordinates passed to the primitives are normalised (0..1). */

  var c = null;      // current 2D context
  var S = 1;         // side of the square, CSS px
  var W = 1.5;       // base stroke width, CSS px
  var DIM = 0.28;    // opacity multiplier for secondary linework
  var A = 1;         // current alpha
  var MIN_A = 0.004;
  var NO_DASH = [];

  function begin(ctx, size, color, dim) {
    c = ctx; S = size; DIM = dim;
    W = size * 0.0047;
    if (W < 1.1) W = 1.1;
    if (W > 2) W = 2;
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.setLineDash(NO_DASH);
    c.lineDashOffset = 0;
    c.lineWidth = W;
    c.globalAlpha = 1;
    A = 1;
  }

  function ink(alpha, weight) {
    A = alpha < 0 ? 0 : (alpha > 1 ? 1 : alpha);
    c.globalAlpha = A;
    c.lineWidth = W * (weight || 1);
  }

  function dash(pattern) {
    if (!pattern) { c.setLineDash(NO_DASH); c.lineCap = 'round'; return; }
    var out = [], i;
    for (i = 0; i < pattern.length; i++) out.push(pattern[i] * S);
    c.setLineDash(out);
    c.lineCap = 'butt';
  }

  function mv(x, y) { c.moveTo(x * S, y * S); }
  function ln(x, y) { c.lineTo(x * S, y * S); }

  function line(x0, y0, x1, y1, p) {
    if (p === undefined) p = 1;
    if (p <= 0 || A < MIN_A) return;
    c.beginPath();
    c.moveTo(x0 * S, y0 * S);
    c.lineTo((x0 + (x1 - x0) * p) * S, (y0 + (y1 - y0) * p) * S);
    c.stroke();
  }

  function arc(cx, cy, r, a0, a1) {
    if (r <= 0 || a0 === a1 || A < MIN_A) return;
    c.beginPath();
    c.arc(cx * S, cy * S, r * S, a0, a1, a1 < a0);
    c.stroke();
  }

  function ring(cx, cy, r) {
    if (r <= 0 || A < MIN_A) return;
    c.beginPath();
    c.arc(cx * S, cy * S, r * S, 0, TAU, false);
    c.stroke();
  }

  function dot(cx, cy, r) {
    if (r <= 0 || A < MIN_A) return;
    c.beginPath();
    c.arc(cx * S, cy * S, r * S, 0, TAU, false);
    c.fill();
  }

  /* An expanding ring that fades: the mark a node leaves when it lights. */
  function ping(x, y, p, r0, r1) {
    if (p <= 0 || p >= 1) return;
    ink(0.5 * (1 - p) * (1 - p) * (p < 0.12 ? p / 0.12 : 1), 0.8);
    ring(x, y, lerp(r0, r1, outCubic(p)));
  }

  /* The one emphasised node each drawing has: solid dot, thin ring, soft halo. */
  var NODE_R = 0.0112;
  var KEY_R = 0.0165;

  function keyNode(x, y, p, fromR) {
    if (p <= 0) return;
    var e = outCubic(p);
    ink(0.085 * e); dot(x, y, 0.072 * e);
    ink(0.55 * e, 0.8); ring(x, y, lerp(0.02, 0.04, e));
    ink(1); dot(x, y, lerp(fromR || 0, KEY_R, e));
  }

  // A path of straight runs (k 0), arcs (k 1) and hidden runs (k 2, inside a symbol).
  function makePath(segs) {
    var i, g, s = 0;
    for (i = 0; i < segs.length; i++) {
      g = segs[i];
      g.len = g.k === 1 ? g.r * Math.abs(g.a1 - g.a0)
                        : Math.sqrt((g.bx - g.ax) * (g.bx - g.ax) + (g.by - g.ay) * (g.by - g.ay));
      g.s0 = s;
      s += g.len;
    }
    var total = s;

    function at(q, out) {
      var j, h, f, a;
      q = q % total; if (q < 0) q += total;
      for (j = 0; j < segs.length; j++) {
        h = segs[j];
        if (q <= h.s0 + h.len || j === segs.length - 1) {
          f = clamp01((q - h.s0) / h.len);
          if (h.k === 1) {
            a = lerp(h.a0, h.a1, f);
            out.x = h.cx + h.r * Math.cos(a); out.y = h.cy + h.r * Math.sin(a);
          } else {
            out.x = lerp(h.ax, h.bx, f); out.y = lerp(h.ay, h.by, f);
          }
          out.hidden = h.k === 2;
          return out;
        }
      }
      return out;
    }

    // Append the visible parts of q0..q1 (0 <= q0 < q1 <= total) to the current path.
    function trace(q0, q1) {
      var j, h, lo, hi, f0, f1, a, b, pen = false;
      for (j = 0; j < segs.length; j++) {
        h = segs[j];
        lo = q0 > h.s0 ? q0 : h.s0;
        hi = q1 < h.s0 + h.len ? q1 : h.s0 + h.len;
        if (hi <= lo) continue;
        if (h.k === 2) { pen = false; continue; }
        f0 = (lo - h.s0) / h.len; f1 = (hi - h.s0) / h.len;
        if (h.k === 0) {
          if (!pen) c.moveTo(lerp(h.ax, h.bx, f0) * S, lerp(h.ay, h.by, f0) * S);
          c.lineTo(lerp(h.ax, h.bx, f1) * S, lerp(h.ay, h.by, f1) * S);
        } else {
          a = lerp(h.a0, h.a1, f0); b = lerp(h.a0, h.a1, f1);
          if (!pen) c.moveTo((h.cx + h.r * Math.cos(a)) * S, (h.cy + h.r * Math.sin(a)) * S);
          c.arc(h.cx * S, h.cy * S, h.r * S, a, b, b < a);
        }
        pen = true;
      }
    }
    return { segs: segs, total: total, at: at, trace: trace };
  }

  /* ============================================================ 0 RESEARCH
   * A field of faint points. A scan line crosses it; a few points light,
   * connect, and a structure that was always there becomes visible. */

  var RS = (function () {
    var nodes = [
      [0.23, 0.60], [0.35, 0.33], [0.46, 0.54], [0.39, 0.75],
      [0.62, 0.31], [0.69, 0.63], [0.82, 0.42]
    ];
    var hub = 2;
    var pairs = [[0, 1], [0, 2], [1, 2], [2, 3], [2, 4], [2, 5], [4, 6], [5, 6]];
    var X0 = 0.09, X1 = 0.91, T0 = 0.05, T1 = 0.60;
    var i, j, a, b, s;

    // Moment the scan line (inOutSine between T0 and T1) crosses a given x.
    function tAt(x) {
      var p = clamp01((x - X0) / (X1 - X0));
      return T0 + (T1 - T0) * Math.acos(1 - 2 * p) / PI;
    }
    var lit = [];
    for (i = 0; i < nodes.length; i++) lit.push(tAt(nodes[i][0]));

    // Each edge grows from the node that lit first to the one that lit last.
    var edges = [];
    for (i = 0; i < pairs.length; i++) {
      a = pairs[i][0]; b = pairs[i][1];
      if (lit[a] > lit[b]) { s = a; a = b; b = s; }
      edges.push({ a: a, b: b, t: lit[b] + 0.012 });
    }

    // The market: blue-noise scatter by seeded dart throwing.
    var rnd = prng(11), field = [], tries = 0, x, y, ok, dx, dy;
    while (tries++ < 4000 && field.length < 96) {
      x = 0.12 + rnd() * 0.76;
      y = 0.12 + rnd() * 0.76;
      ok = true;
      for (j = 0; ok && j < nodes.length; j++) {
        dx = x - nodes[j][0]; dy = y - nodes[j][1];
        if (dx * dx + dy * dy < 0.078 * 0.078) ok = false;
      }
      for (j = 0; ok && j < field.length; j++) {
        dx = x - field[j][0]; dy = y - field[j][1];
        if (dx * dx + dy * dy < 0.070 * 0.070) ok = false;
      }
      if (ok) field.push([x, y]);
    }
    return { nodes: nodes, hub: hub, edges: edges, lit: lit, field: field, X0: X0, X1: X1, T0: T0, T1: T1 };
  })();

  function drawResearch(t) {
    var i, n, e, d, p, boost, scanned, na, nb, x;
    var intro = outCubic(seg(t, 0, 0.10));
    var u = seg(t, RS.T0, RS.T1);
    var xs = lerp(RS.X0, RS.X1, inOutSine(u));
    var speed = Math.sin(PI * u);
    var after = seg(t, RS.T1, RS.T1 + 0.14);
    var live = seg(t, 0.02, 0.07) * (1 - after);

    // the instrument: two graduated rails the scan line travels along
    if (intro > 0) {
      ink(DIM * 0.85 * intro, 0.8);
      line(0.5, 0.10, 0.5 - 0.41 * intro, 0.10); line(0.5, 0.10, 0.5 + 0.41 * intro, 0.10);
      line(0.5, 0.90, 0.5 - 0.41 * intro, 0.90); line(0.5, 0.90, 0.5 + 0.41 * intro, 0.90);
      ink(DIM * 0.85 * outCubic(seg(t, 0.04, 0.14)), 0.8);
      for (i = 0; i <= 20; i++) {
        x = 0.09 + i * 0.041;
        d = i % 5 === 0 ? 0.02 : 0.009;
        line(x, 0.10, x, 0.10 - d);
        line(x, 0.90, x, 0.90 + d);
      }
    }

    // the field: each point brightens as the line passes, then relaxes
    for (i = 0; i < RS.field.length; i++) {
      n = RS.field[i];
      d = xs - n[0];
      scanned = clamp01(d / 0.03);
      boost = d > 0 ? Math.exp(-d / 0.085) * live : 0;
      ink(DIM * intro * lerp(0.55, 1, scanned) + (0.92 - DIM) * boost);
      dot(n[0], n[1], 0.0042 * (1 + 0.7 * boost));
    }

    // the scan line, with a short echo while it moves
    var sa = seg(t, 0.02, 0.07) * lerp(0.9, DIM, after);
    if (sa > 0) {
      for (i = 3; i >= 1; i--) {
        x = xs - i * 0.013 * speed;
        ink(sa * 0.2 * speed * (1 - i / 4), 0.9);
        line(x, 0.10, x, 0.90);
      }
      ink(sa, 0.9);
      line(xs, 0.10, xs, 0.90);
      line(xs - 0.013, 0.10, xs + 0.013, 0.10);
      line(xs - 0.013, 0.90, xs + 0.013, 0.90);
    }

    // the structure
    for (i = 0; i < RS.edges.length; i++) {
      e = RS.edges[i];
      p = outCubic(seg(t, e.t, e.t + 0.12));
      if (p <= 0) continue;
      na = RS.nodes[e.a]; nb = RS.nodes[e.b];
      ink(0.95);
      line(na[0], na[1], nb[0], nb[1], p);
    }
    for (i = 0; i < RS.nodes.length; i++) {
      n = RS.nodes[i];
      p = seg(t, RS.lit[i], RS.lit[i] + 0.06);
      if (p < 1) { ink(DIM * intro * 0.55); dot(n[0], n[1], 0.0042); }
      if (p <= 0) continue;
      ping(n[0], n[1], seg(t, RS.lit[i], RS.lit[i] + 0.15), 0.01, 0.05);
      if (i !== RS.hub) { ink(1); dot(n[0], n[1], NODE_R * outCubic(p)); }
    }

    // the hub, and the reticle that settles on it
    n = RS.nodes[RS.hub];
    p = seg(t, RS.lit[RS.hub], RS.lit[RS.hub] + 0.06);
    if (p > 0) {
      var k = seg(t, 0.66, 0.90), ke = outCubic(k);
      var rr = 0.047, tk = outCubic(seg(k, 0.45, 1));
      ink(0.085 * ke); dot(n[0], n[1], 0.075 * ke);
      if (k > 0) {
        ink(0.6, 0.8);
        arc(n[0], n[1], rr, -PI / 2, -PI / 2 + TAU * outCubic(seg(k, 0, 0.75)));
        if (tk > 0) {
          ink(0.6 * tk, 0.8);
          line(n[0] + rr + 0.012, n[1], n[0] + rr + 0.012 + 0.02 * tk, n[1]);
          line(n[0] - rr - 0.012, n[1], n[0] - rr - 0.012 - 0.02 * tk, n[1]);
          line(n[0], n[1] + rr + 0.012, n[0], n[1] + rr + 0.012 + 0.02 * tk);
          line(n[0], n[1] - rr - 0.012, n[0], n[1] - rr - 0.012 - 0.02 * tk);
        }
      }
      ink(1); dot(n[0], n[1], lerp(NODE_R, KEY_R, ke) * outCubic(p));
    }
  }

  /* ============================================================= 1 PARTNER
   * Two circles approach along a shared axis until each passes through the
   * other's centre. The lens they share is hatched; one node sits at the join. */

  function hatchStroke(o, lo, hi, p, ex) {
    // One 45-degree hatch line at perpendicular offset o, drawn from s = lo to
    // lo + (hi - lo) * p, skipping the disc of radius ex around the centre.
    var K = 0.70710678, head = lo + (hi - lo) * p, cut = 0;
    if (Math.abs(o) < ex) cut = Math.sqrt(ex * ex - o * o);
    function span(s0, s1) {
      if (s1 - s0 < 0.004) return;
      line(0.5 + K * (o + s0), 0.5 + K * (o - s0), 0.5 + K * (o + s1), 0.5 + K * (o - s1));
    }
    if (cut > 0) {
      span(lo, Math.min(head, -cut));
      span(Math.max(lo, cut), head);
    } else {
      span(lo, head);
    }
  }

  function drawPartner(t) {
    var R = 0.22, CY = 0.5, K = 0.70710678;
    var off = lerp(0.24, R / 2, inOutCubic(seg(t, 0.16, 0.60)));
    var xl = 0.5 - off, xr = 0.5 + off;
    var i, o, b, q2, dsc, lo, hi, root2, p, f;

    // shared axis (centre line)
    var ax = outCubic(seg(t, 0, 0.20));
    if (ax > 0) {
      ink(DIM * 0.75 * ax, 0.8);
      dash([0.034, 0.011, 0.006, 0.011]);
      line(0.5, CY, 0.5 - 0.44 * ax, CY);
      line(0.5, CY, 0.5 + 0.44 * ax, CY);
      dash(null);
    }

    var lens = outCubic(seg(t, 0.58, 0.82));

    // section hatch across the shared region
    var hp = seg(t, 0.62, 0.92);
    if (hp > 0) {
      var Rh = R - 0.017, ho = R / 2, NH = 7;
      ink(DIM * 0.85, 0.7);
      for (i = -NH; i <= NH; i++) {
        o = i * 0.027;
        b = K * ho;
        q2 = (ho + K * o) * (ho + K * o) + K * o * K * o;        // left disc
        dsc = b * b - (q2 - Rh * Rh);
        if (dsc <= 0) continue;
        root2 = Math.sqrt(dsc);
        lo = -b - root2; hi = -b + root2;
        q2 = (K * o - ho) * (K * o - ho) + K * o * K * o;        // right disc
        dsc = b * b - (q2 - Rh * Rh);
        if (dsc <= 0) continue;
        root2 = Math.sqrt(dsc);
        if (b - root2 > lo) lo = b - root2;
        if (b + root2 < hi) hi = b + root2;
        if (hi - lo < 0.012) continue;
        f = (i + NH) / (2 * NH) * 0.55;
        p = outCubic(seg(hp, f, f + 0.45));
        if (p > 0) hatchStroke(o, lo, hi, p, 0.058);
      }
    }

    // the two circles
    var cd = outCubic(seg(t, 0.02, 0.26));
    if (cd > 0) {
      ink(lerp(0.92, 0.62, lens));
      arc(xl, CY, R, PI, PI + TAU * cd);
      arc(xr, CY, R, 0, -TAU * cd);
    }

    // the lens outline, drawn heavier
    if (lens > 0) {
      var half = Math.acos(clamp01(off / R)) * lens;
      ink(1, 1.55);
      arc(xl, CY, R, -half, half);
      arc(xr, CY, R, PI - half, PI + half);
    }

    // centre marks become nodes; a bond joins them
    var cm = outCubic(seg(t, 0.08, 0.22));
    var cn = outCubic(seg(t, 0.50, 0.62));
    var bond = outCubic(seg(t, 0.56, 0.74));
    if (cm > 0 && cn < 1) {
      ink(DIM * 1.5 * cm * (1 - cn), 0.8);
      line(xl - 0.013, CY, xl + 0.013, CY); line(xl, CY - 0.013, xl, CY + 0.013);
      line(xr - 0.013, CY, xr + 0.013, CY); line(xr, CY - 0.013, xr, CY + 0.013);
    }
    if (bond > 0) {
      ink(1);
      line(xl, CY, 0.5, CY, bond);
      line(xr, CY, 0.5, CY, bond);
    }
    if (cn > 0) {
      ink(1);
      dot(xl, CY, 0.0095 * cn);
      dot(xr, CY, 0.0095 * cn);
    }
    keyNode(0.5, CY, seg(t, 0.70, 0.92), 0);
  }

  /* =============================================================== 2 BUILD
   * A cable-stayed bridge in elevation: an X mast, a deck, stays fanning out.
   * The dashed plan appears first, then each member is drawn over it. */

  var BD = (function () {
    var GY = 0.86, DY = 0.72, TY = 0.12;
    var A0 = [0.33, GY], A1 = [0.46, TY], B0 = [0.51, GY], B1 = [0.38, TY];
    var sx = (B0[0] - A0[0]) / ((A1[0] - A0[0]) - (B1[0] - B0[0]));
    var X = [A0[0] + (A1[0] - A0[0]) * sx, GY + (TY - GY) * sx];
    var stays = [], i, f;
    for (i = 0; i < 6; i++) {
      f = 0.30 + 0.13 * i;
      stays.push({ ax: X[0] + (A1[0] - X[0]) * f, ay: X[1] + (A1[1] - X[1]) * f, bx: 0.55 + 0.066 * i, by: DY, t: 0 });
    }
    for (i = 0; i < 3; i++) {
      f = 0.30 + 0.32 * i;
      stays.push({ ax: X[0] + (B1[0] - X[0]) * f, ay: X[1] + (B1[1] - X[1]) * f, bx: 0.29 - 0.066 * i, by: DY, t: 0 });
    }
    var order = [0, 6, 1, 7, 2, 8, 3, 4, 5];   // inner stays first, alternating sides
    for (i = 0; i < order.length; i++) stays[order[i]].t = 0.44 + i * 0.042;
    return { GY: GY, DY: DY, A0: A0, A1: A1, B0: B0, B1: B1, X: X, stays: stays, CX: X[0] };
  })();

  function drawBuild(t) {
    var GY = BD.GY, DY = BD.DY, CX = BD.CX, A0 = BD.A0, A1 = BD.A1, B0 = BD.B0, B1 = BD.B1;
    var i, s, p, x;
    var D0 = 0.085, D1 = 0.915;

    // ground line and earth hatch
    var gr = outCubic(seg(t, 0, 0.16));
    if (gr > 0) {
      ink(DIM * gr, 0.9);
      line(CX, GY, CX - 0.175 * gr, GY);
      line(CX, GY, CX + 0.175 * gr, GY);
      ink(DIM * 0.8 * outCubic(seg(t, 0.06, 0.2)), 0.8);
      for (i = 0; i < 9; i++) {
        x = 0.276 + i * 0.036;
        line(x, GY + 0.006, x - 0.014, GY + 0.022);
      }
    }

    // centre line of the mast
    var cl = outCubic(seg(t, 0.02, 0.22));
    if (cl > 0) {
      ink(DIM * 0.75, 0.8);
      dash([0.034, 0.011, 0.006, 0.011]);
      line(CX, 0.935, CX, lerp(0.935, 0.05, cl));
      dash(null);
    }

    // the plan: every member as a dashed ghost, fading as the real one is drawn
    var gp = seg(t, 0.05, 0.20);
    if (gp > 0) {
      dash([0.011, 0.011]);
      ink(DIM * 0.85 * gp * (1 - seg(t, 0.16, 0.42)), 0.8);
      line(A0[0], A0[1], A1[0], A1[1]);
      line(B0[0], B0[1], B1[0], B1[1]);
      ink(DIM * 0.85 * gp * (1 - seg(t, 0.30, 0.52)), 0.8);
      line(D0, DY, D1, DY);
      for (i = 0; i < BD.stays.length; i++) {
        s = BD.stays[i];
        ink(DIM * 0.85 * gp * (1 - seg(t, s.t, s.t + 0.14)), 0.8);
        line(s.ax, s.ay, s.bx, s.by);
      }
      dash(null);
      // setting-out ticks under each anchor
      ink(DIM * gp, 0.8);
      for (i = 0; i < BD.stays.length; i++) {
        s = BD.stays[i];
        line(s.bx, DY + 0.034, s.bx, DY + 0.05);
      }
    }

    // stays, one by one, from the mast down to the deck
    for (i = 0; i < BD.stays.length; i++) {
      s = BD.stays[i];
      p = outCubic(seg(t, s.t, s.t + 0.14));
      if (p <= 0) continue;
      ink(0.9, 0.85);
      line(s.ax, s.ay, s.bx, s.by, p);
    }

    // deck, growing outward from the mast
    var dk = outCubic(seg(t, 0.30, 0.52));
    if (dk > 0) {
      ink(DIM * 1.6, 0.8);
      line(CX, DY + 0.018, lerp(CX, D0, dk), DY + 0.018);
      line(CX, DY + 0.018, lerp(CX, D1, dk), DY + 0.018);
      ink(1, 1.3);
      line(CX, DY, lerp(CX, D0, dk), DY);
      line(CX, DY, lerp(CX, D1, dk), DY);
    }

    // mast legs rising from their footings
    var bp = outCubic(seg(t, 0.14, 0.24));
    var lg = outCubic(seg(t, 0.16, 0.42));
    if (bp > 0) {
      ink(1, 1.3);
      line(A0[0] - 0.022 * bp, GY, A0[0] + 0.022 * bp, GY);
      line(B0[0] - 0.022 * bp, GY, B0[0] + 0.022 * bp, GY);
    }
    if (lg > 0) {
      ink(1, 1.3);
      line(A0[0], A0[1], A1[0], A1[1], lg);
      line(B0[0], B0[1], B1[0], B1[1], lg);
    }

    // nodes: anchors, mast heads, and the joint where the legs cross
    for (i = 0; i < BD.stays.length; i++) {
      s = BD.stays[i];
      p = outCubic(seg(t, s.t + 0.10, s.t + 0.16));
      if (p <= 0) continue;
      ink(1); dot(s.bx, s.by, 0.0085 * p);
    }
    p = outCubic(seg(t, 0.40, 0.48));
    if (p > 0) {
      ink(1);
      dot(A1[0], A1[1], 0.0085 * p);
      dot(B1[0], B1[1], 0.0085 * p);
    }
    keyNode(BD.X[0], BD.X[1], seg(t, 0.38, 0.60), 0);
  }

  /* ============================================================ 3 TRACTION
   * A route settling onto its line, like a damped oscillation. It swings wide
   * at first; every swing is smaller and longer than the last, until it runs
   * straight at the target, gathering speed the whole way. */

  var TR = (function () {
    var P0 = [0.15, 0.82], P1 = [0.85, 0.18];
    var dx = P1[0] - P0[0], dy = P1[1] - P0[1], len = Math.sqrt(dx * dx + dy * dy);
    var ux = dx / len, uy = dy / len, nx = uy, ny = -ux;   // axis direction, and its normal (up-left)
    var TA = 0.10, TB = 0.78;
    var LOCK = 0.74;        // fraction of the axis where the route has settled onto it
    var HALF = 3;           // number of swings before that
    var AMP = 0.14, DECAY = 1.3, STRETCH = 1.0;
    var NP = 240;
    var pts = [], cum = [0], i, k, u, g, o, lo, hi, mid, target;

    // swings completed by axis fraction u: each one longer than the last
    function phase(u) { return HALF * Math.log(1 + STRETCH * u) / Math.log(1 + STRETCH * LOCK); }
    function unphase(g) { return (Math.pow(1 + STRETCH * LOCK, g / HALF) - 1) / STRETCH; }
    function offset(u) {
      if (u >= LOCK) return 0;
      return AMP * Math.pow(1 - u / LOCK, DECAY) * Math.sin(PI * phase(u));
    }
    for (i = 0; i <= NP; i++) {
      u = i / NP; o = offset(u);
      pts.push([P0[0] + dx * u + nx * o, P0[1] + dy * u + ny * o]);
    }
    var n = pts.length;
    for (i = 1; i < n; i++) {
      cum.push(cum[i - 1] + Math.sqrt((pts[i][0] - pts[i - 1][0]) * (pts[i][0] - pts[i - 1][0]) +
                                      (pts[i][1] - pts[i - 1][1]) * (pts[i][1] - pts[i - 1][1])));
    }
    var total = cum[n - 1];

    function ease(p) { return p * p * (1.6 - 0.6 * p); }   // accelerating, still moving on arrival

    // arc length at axis fraction u (u falls between two samples)
    function lengthAt(u) {
      var f = u * NP, j = Math.floor(f);
      if (j >= NP) return total;
      return lerp(cum[j], cum[j + 1], f - j);
    }

    // waypoints: the crest of each swing, then the point where the route locks on
    var way = [];
    for (k = 0; k <= HALF; k++) {
      u = k < HALF ? unphase(k + 0.5) : LOCK;
      o = offset(u);
      g = lengthAt(u);
      target = g / total; lo = 0; hi = 1;
      for (i = 0; i < 40; i++) { mid = (lo + hi) / 2; if (ease(mid) < target) lo = mid; else hi = mid; }
      way.push({
        s: g, x: P0[0] + dx * u + nx * o, y: P0[1] + dy * u + ny * o,
        fx: P0[0] + dx * u, fy: P0[1] + dy * u, off: o,
        t: TA + (TB - TA) * (lo + hi) / 2
      });
    }

    // Point at arc length q.
    function at(q, out) {
      var j = 1, f;
      if (q <= 0) { out.x = pts[0][0]; out.y = pts[0][1]; return out; }
      if (q >= total) { out.x = pts[n - 1][0]; out.y = pts[n - 1][1]; return out; }
      while (j < n - 1 && cum[j] < q) j++;
      f = (q - cum[j - 1]) / (cum[j] - cum[j - 1]);
      out.x = lerp(pts[j - 1][0], pts[j][0], f); out.y = lerp(pts[j - 1][1], pts[j][1], f);
      return out;
    }

    // Append the stretch q0..q1 of the route to the current path.
    function trace(q0, q1) {
      var j = 1, f;
      if (q1 > total) q1 = total;
      if (q1 <= q0) return;
      while (j < n - 1 && cum[j] <= q0) j++;
      f = (q0 - cum[j - 1]) / (cum[j] - cum[j - 1]);
      c.moveTo(lerp(pts[j - 1][0], pts[j][0], f) * S, lerp(pts[j - 1][1], pts[j][1], f) * S);
      while (j < n - 1 && cum[j] < q1) { c.lineTo(pts[j][0] * S, pts[j][1] * S); j++; }
      f = (q1 - cum[j - 1]) / (cum[j] - cum[j - 1]);
      c.lineTo(lerp(pts[j - 1][0], pts[j][0], f) * S, lerp(pts[j - 1][1], pts[j][1], f) * S);
    }

    return { P0: P0, P1: P1, way: way, path: { at: at, trace: trace }, total: total, ease: ease, TA: TA, TB: TB };
  })();

  var trPt = {};

  function drawTraction(t) {
    var Wp = TR.way, n = Wp.length, P0 = TR.P0, P1 = TR.P1;
    var i, a, p, f, q0, q1;
    var intro = outCubic(seg(t, 0, 0.14));

    // the axis: where the route is heading
    if (intro > 0) {
      ink(DIM * 0.85 * intro, 0.8);
      dash([0.012, 0.012]);
      line(P0[0], P0[1], P1[0], P1[1], intro);
      dash(null);
    }

    // offsets: how far each swing strayed from the axis
    for (i = 0; i < n; i++) {
      a = Wp[i];
      if (Math.abs(a.off) < 0.008) continue;
      p = outCubic(seg(t, a.t, a.t + 0.09));
      if (p <= 0) continue;
      ink(DIM, 0.8);
      line(a.x, a.y, a.fx, a.fy, p);
      ink(DIM * 1.7 * seg(p, 0.7, 1));
      dot(a.fx, a.fy, 0.0052);
    }

    // the route, leg by leg, gaining weight as it straightens
    var head = TR.total * TR.ease(seg(t, TR.TA, TR.TB));
    for (i = 0; i <= n; i++) {
      q0 = i === 0 ? 0.0155 : Wp[i - 1].s;             // leave the origin ring open
      q1 = i === n ? TR.total : Wp[i].s;
      if (head < q1) q1 = head;
      if (q1 <= q0) break;
      f = i / n;
      ink(lerp(0.62, 1, f), lerp(1, 1.3, f));
      c.beginPath();
      TR.path.trace(q0, q1);
      c.stroke();
    }

    // origin (open) and target (open until reached)
    var og = outCubic(seg(t, 0.02, 0.12));
    if (og > 0) { ink(og, 0.9); ring(P0[0], P0[1], 0.0155 * og); }
    var tg = outCubic(seg(t, 0.08, 0.2));
    var arrive = seg(t, TR.TB - 0.02, TR.TB + 0.18);
    if (tg > 0 && arrive < 1) { ink(0.6 * tg * (1 - arrive), 0.8); ring(P1[0], P1[1], 0.0165); }

    // waypoints light as the route reaches them
    for (i = 0; i < n; i++) {
      a = Wp[i];
      p = seg(t, a.t, a.t + 0.05);
      if (p <= 0) continue;
      ping(a.x, a.y, seg(t, a.t, a.t + 0.14), 0.01, 0.046);
      ink(1); dot(a.x, a.y, 0.0105 * outCubic(p));
    }

    // the travelling head, absorbed by the target on arrival
    var moving = seg(t, TR.TA, TR.TA + 0.03) * (1 - seg(t, TR.TB - 0.01, TR.TB + 0.03));
    if (moving > 0) {
      TR.path.at(head, trPt);
      ink(0.14 * moving); dot(trPt.x, trPt.y, 0.028);
      ink(moving); dot(trPt.x, trPt.y, 0.0095);
    }
    ping(P1[0], P1[1], seg(t, TR.TB, TR.TB + 0.2), 0.02, 0.085);
    keyNode(P1[0], P1[1], arrive, 0);
  }

  /* ============================================================= 4 REVENUE
   * A closed loop, as an engineer draws one. The product enters on the left,
   * passes through the business and leaves as output; then the return path is
   * drawn back to the junction. Once it closes, a pulse circulates steadily
   * and every lap sends a beat out along the output. */

  var RV = (function () {
    var YM = 0.36, YF = 0.73, RJ = 0.04, RC = 0.11, H = PI / 2;
    var J = [0.25, YM], B = [0.79, YM];
    var BX0 = 0.42, BX1 = 0.64, BY0 = 0.275, BY1 = 0.445, BR = 0.016;

    // Clockwise from the junction: through the block, to the branch, and back round.
    var loop = makePath([
      { k: 0, ax: J[0] + RJ, ay: YM, bx: BX0, by: YM },
      { k: 2, ax: BX0, ay: YM, bx: BX1, by: YM },
      { k: 0, ax: BX1, ay: YM, bx: B[0], by: YM },
      { k: 0, ax: B[0], ay: YM, bx: B[0], by: YF - RC },
      { k: 1, cx: B[0] - RC, cy: YF - RC, r: RC, a0: 0, a1: H },
      { k: 0, ax: B[0] - RC, ay: YF, bx: J[0] + RC, by: YF },
      { k: 1, cx: J[0] + RC, cy: YF - RC, r: RC, a0: H, a1: 2 * H },
      { k: 0, ax: J[0], ay: YF - RC, bx: J[0], by: YM + RJ },
      { k: 2, ax: J[0], ay: YM + RJ, bx: J[0] + RJ, by: YM }
    ]);
    var S_ = loop.segs;

    // The block outline as two halves that grow from where the line enters.
    var top = makePath([
      { k: 0, ax: BX0, ay: YM, bx: BX0, by: BY0 + BR },
      { k: 1, cx: BX0 + BR, cy: BY0 + BR, r: BR, a0: PI, a1: 3 * H },
      { k: 0, ax: BX0 + BR, ay: BY0, bx: BX1 - BR, by: BY0 },
      { k: 1, cx: BX1 - BR, cy: BY0 + BR, r: BR, a0: -H, a1: 0 },
      { k: 0, ax: BX1, ay: BY0 + BR, bx: BX1, by: YM }
    ]);
    var bottom = makePath([
      { k: 0, ax: BX0, ay: YM, bx: BX0, by: BY1 - BR },
      { k: 1, cx: BX0 + BR, cy: BY1 - BR, r: BR, a0: PI, a1: H },
      { k: 0, ax: BX0 + BR, ay: BY1, bx: BX1 - BR, by: BY1 },
      { k: 1, cx: BX1 - BR, cy: BY1 - BR, r: BR, a0: H, a1: 0 },
      { k: 0, ax: BX1, ay: BY1 - BR, bx: BX1, by: YM }
    ]);

    var TC = 0.40;                                   // the moment the loop closes
    var REST = S_[5].s0 + S_[5].len * 0.30;          // where the pulse sits at t = 1
    return {
      YM: YM, YF: YF, RJ: RJ, J: J, B: B, BX0: BX0, BX1: BX1, BY0: BY0, BY1: BY1,
      loop: loop, top: top, bottom: bottom, total: loop.total,
      fwd: S_[3].s0,                                 // junction to branch
      back: S_[8].s0,                                // ... and round to the junction again
      sBlock: S_[1].s0, lBlock: S_[1].len,
      sBranch: S_[3].s0,
      sMid: S_[5].s0 + S_[5].len / 2, mid: [(B[0] + J[0]) / 2, YF],
      IN: 0.075, OUT: 0.935,
      TC: TC, speed: (loop.total + REST) / (1 - TC)
    };
  })();

  var rvPt = {};

  function arrowHead(x, y, dir, p) {
    if (p <= 0 || A < MIN_A) return;
    var L = 0.024 * p, sp = 0.44;
    c.beginPath();
    mv(x - L * Math.cos(dir - sp), y - L * Math.sin(dir - sp));
    ln(x, y);
    ln(x - L * Math.cos(dir + sp), y - L * Math.sin(dir + sp));
    c.stroke();
  }

  // 1 while the pulse is inside the span that starts at s0, then an easing wake.
  function wake(run, total, s0, span, decay) {
    if (run < s0) return 0;
    var d = (run - s0) % total;
    return d <= span ? 1 : Math.exp(-(d - span) / decay);
  }

  function drawRevenue(t) {
    var k, p, d, w, a0, a1;
    var YM = RV.YM, J = RV.J, B = RV.B, RJ = RV.RJ, TC = RV.TC, total = RV.total;
    var run = t > TC ? (t - TC) * RV.speed : -1;      // distance travelled by the pulse
    var head = run >= 0 ? run % total : -1;
    var closed = seg(t, TC - 0.01, TC + 0.14);

    // input: the product arrives
    p = outCubic(seg(t, 0.02, 0.12));
    if (p > 0) {
      ink(0.9);
      line(RV.IN, YM, J[0] - RJ, YM, p);
      arrowHead(J[0] - RJ, YM, 0, seg(p, 0.85, 1));
      ink(1); dot(RV.IN, YM, 0.0095 * outCubic(seg(t, 0.02, 0.08)));
    }

    // forward path and return path
    var fw = outCubic(seg(t, 0.11, 0.24));
    var fb = inOutSine(seg(t, 0.24, 0.39));
    if (fw > 0) {
      ink(0.9);
      c.beginPath();
      RV.loop.trace(0, RV.fwd * fw);
      if (fb > 0) RV.loop.trace(RV.fwd, lerp(RV.fwd, RV.back, fb));
      c.stroke();
      arrowHead(J[0], YM + RJ, -PI / 2, seg(t, 0.375, 0.405));
    }

    // output
    var ob = run >= RV.sBranch ? ((run - RV.sBranch) % total) / 0.5 : -1;   // beat leaving along the output
    p = outCubic(seg(t, 0.22, 0.31));
    if (p > 0) {
      ink(0.9);
      line(B[0], YM, RV.OUT, YM, p);
      arrowHead(RV.OUT, YM, 0, seg(p, 0.8, 1));
    }

    // the block: lit while the pulse is inside it
    p = outCubic(seg(t, 0.13, 0.25));
    if (p > 0) {
      w = run >= 0 ? wake(run, total, RV.sBlock, RV.lBlock, 0.10) : 0;
      if (w > 0) {
        ink(0.13 * w);
        c.beginPath();
        RV.top.trace(0, RV.top.total);
        c.fill();
        c.beginPath();
        RV.bottom.trace(0, RV.bottom.total);
        c.fill();
      }
      ink(lerp(0.92, 1, w), lerp(1, 1.3, w));
      c.beginPath();
      RV.top.trace(0, RV.top.total * p);
      RV.bottom.trace(0, RV.bottom.total * p);
      c.stroke();
      // inner face of the block
      d = 0.02;
      ink(lerp(DIM, 0.8, w) * seg(p, 0.6, 1), 0.8);
      c.beginPath();
      mv(RV.BX0 + d, RV.BY0 + d); ln(RV.BX1 - d, RV.BY0 + d); ln(RV.BX1 - d, RV.BY1 - d); ln(RV.BX0 + d, RV.BY1 - d);
      c.closePath();
      c.stroke();
    }

    // the pulse: a tapering wake behind a bright head
    if (run >= 0) {
      var TAIL = 0.34, NS = 16;
      var tail = run < TAIL ? run : TAIL;
      c.lineCap = 'butt';
      for (k = 0; k < NS; k++) {
        a1 = head - tail * (k / NS);
        a0 = head - tail * ((k + 1) / NS);
        w = 1 - (k + 0.5) / NS;
        ink(w * w, lerp(1, 2.1, w));
        c.beginPath();
        if (a0 >= 0) {
          RV.loop.trace(a0, a1);
        } else if (a1 <= 0) {
          RV.loop.trace(a0 + total, a1 + total);
        } else {
          RV.loop.trace(a0 + total, total);
          RV.loop.trace(0, a1);
        }
        c.stroke();
      }
      c.lineCap = 'round';
    }

    // the beat that leaves along the output, once per lap
    if (ob >= 0 && ob < 1) {
      d = lerp(B[0], RV.OUT - 0.012, outCubic(ob));
      ink(0.9 * (1 - ob) * (1 - ob), 1.9);
      line(lerp(B[0], d, 0.55), YM, d, YM);
      ink(1 - ob); dot(d, YM, 0.0085);
    }

    // branch point and the station on the return path
    p = outCubic(seg(t, 0.21, 0.27));
    if (p > 0) {
      if (run >= RV.sBranch) ping(B[0], YM, ((run - RV.sBranch) % total) / 0.5, 0.012, 0.05);
      ink(1); dot(B[0], YM, 0.0105 * p);
    }
    p = outCubic(seg(fb, 0.5, 0.62));
    if (p > 0) {
      w = run >= RV.sMid ? clamp01((run - RV.sMid) / 0.07) : 0;
      if (run >= RV.sMid) ping(RV.mid[0], RV.mid[1], ((run - RV.sMid) % total) / 0.5, 0.012, 0.05);
      ink(lerp(0.6, 1, w));
      dot(RV.mid[0], RV.mid[1], lerp(0.0078, 0.0105, outCubic(w)) * p);
    }

    // the junction: an open ring until the loop closes, then the key node
    p = outCubic(seg(t, 0.08, 0.17));
    if (p > 0) {
      ink(0.085 * closed); dot(J[0], YM, 0.075 * outCubic(closed));
      if (run >= 0) ping(J[0], YM, ((run + total - RV.back) % total) / 0.55, RJ, 0.082);
      ink(0.92);
      arc(J[0], YM, RJ, PI, PI + TAU * p);
      ink(1); dot(J[0], YM, KEY_R * outCubic(closed));
    }

    // head of the pulse
    if (run >= 0) {
      RV.loop.at(head, rvPt);
      if (!rvPt.hidden) {
        p = seg(t, TC, TC + 0.03);
        ink(0.16 * p); dot(rvPt.x, rvPt.y, 0.03);
        ink(p); dot(rvPt.x, rvPt.y, 0.0105);
      }
    }
  }

  /* ============================================================ 5 COMPOUND
   * One origin. Each generation doubles the last and reaches further out,
   * and each arrives sooner than the one before. */

  var CP = (function () {
    var rad = [0, 0.075, 0.16, 0.27, 0.42];
    var start = [0, 0.10, 0.30, 0.47, 0.61];
    var dur = [0, 0.22, 0.19, 0.16, 0.15];
    var spread = [0, 0, PI / 6, PI / 12, PI / 24];
    var gens = [[{ a: 0, pa: 0 }]], g, i, list, prev;
    list = [];
    for (i = 0; i < 3; i++) list.push({ a: -PI / 2 + i * TAU / 3, pa: 0 });
    gens.push(list);
    for (g = 2; g <= 4; g++) {
      prev = gens[g - 1]; list = [];
      for (i = 0; i < prev.length; i++) {
        list.push({ a: prev[i].a - spread[g], pa: prev[i].a });
        list.push({ a: prev[i].a + spread[g], pa: prev[i].a });
      }
      gens.push(list);
    }
    return { rad: rad, start: start, dur: dur, gens: gens };
  })();

  function drawCompound(t) {
    var CX = 0.5, CY = 0.5;
    var g, i, q, r0, r1, list, pa, a, nr, x0, y0, x1, y1;

    // growth rings: each ripples out from the last and settles
    for (g = 1; g <= 4; g++) {
      q = outCubic(seg(t, CP.start[g], CP.start[g] + CP.dur[g]));
      if (q <= 0) continue;
      ink(DIM * 0.6 * q, 0.8);
      ring(CX, CY, lerp(CP.rad[g - 1], CP.rad[g], q));
    }

    // branches: each parent reaches out to its two children
    for (g = 1; g <= 4; g++) {
      q = outCubic(seg(t, CP.start[g], CP.start[g] + CP.dur[g]));
      if (q <= 0) continue;
      r0 = CP.rad[g - 1]; r1 = CP.rad[g]; list = CP.gens[g];
      ink(g === 4 ? 0.5 : 0.95, g === 4 ? 0.85 : 1);
      c.beginPath();
      for (i = 0; i < list.length; i++) {
        pa = list[i].pa; a = list[i].a;
        if (g === 1) {
          mv(CX, CY); ln(CX + r1 * q * Math.cos(a), CY + r1 * q * Math.sin(a));
          continue;
        }
        x0 = CX + r0 * Math.cos(pa); y0 = CY + r0 * Math.sin(pa);
        x1 = CX + r1 * Math.cos(a);  y1 = CY + r1 * Math.sin(a);
        mv(x0, y0); ln(lerp(x0, x1, q), lerp(y0, y1, q));
      }
      c.stroke();
    }

    // nodes
    var NR = [0, 0.0105, 0.0098, 0.009, 0.0072];
    for (g = 1; g <= 4; g++) {
      q = outCubic(seg(t, CP.start[g] + CP.dur[g] * 0.72, CP.start[g] + CP.dur[g] + 0.03));
      if (q <= 0) continue;
      r1 = CP.rad[g]; list = CP.gens[g]; nr = NR[g] * q;
      ink(g === 4 ? 0.72 : 1);
      for (i = 0; i < list.length; i++) dot(CX + r1 * Math.cos(list[i].a), CY + r1 * Math.sin(list[i].a), nr);
    }

    ping(CX, CY, seg(t, 0.74, 0.96), 0.42, 0.452);
    keyNode(CX, CY, seg(t, 0, 0.16), 0);
  }

  /* --------------------------------------------------------------- glyphs */

  function glyph(name, fn, build) {
    return {
      name: name,
      build: build,
      draw: function (ctx, size, t, color, dim) {
        if (!(t > 0)) t = 0;
        begin(ctx, size, color, dim);
        fn(t);
      }
    };
  }

  var GLYPHS = [
    glyph(NAMES[0], drawResearch, 4600),
    glyph(NAMES[1], drawPartner, 4400),
    glyph(NAMES[2], drawBuild, 4800),
    glyph(NAMES[3], drawTraction, 4400),
    glyph(NAMES[4], drawRevenue, 5400),
    glyph(NAMES[5], drawCompound, 4600)
  ];

  var DEFAULT_COLOR = '#F4A93A';
  var DEFAULT_DIM = 0.28;
  var HOLD = 1500;
  var FADE = 450;

  function resolveIndex(index) {
    var i;
    if (typeof index === 'string') {
      for (i = 0; i < NAMES.length; i++) if (NAMES[i].toLowerCase() === index.toLowerCase()) return i;
      if (/^\d+$/.test(index)) index = parseInt(index, 10);
    }
    if (typeof index !== 'number' || index !== Math.floor(index) || index < 0 || index >= GLYPHS.length) {
      throw new RangeError('AvanteStages: stage index must be 0..' + (GLYPHS.length - 1) + ' or one of ' + NAMES.join(', '));
    }
    return index;
  }

  function cleanDim(d) {
    d = +d;
    if (!(d >= 0)) return DEFAULT_DIM;
    return d > 1 ? 1 : d;
  }

  /* Static, side-effect-free render of one frame into any 2D context. */
  function drawStatic(index, ctx, size, t, color, dim) {
    GLYPHS[resolveIndex(index)].draw(ctx, size, t, color || DEFAULT_COLOR, dim === undefined ? DEFAULT_DIM : cleanDim(dim));
  }

  /* -------------------------------------------------------------- runtime
   * One shared requestAnimationFrame loop drives every playing instance.
   * It stops when nothing is playing and while the document is hidden. */

  var doc = root.document;
  var live = [];
  var all = [];
  var rafId = 0;
  var ready = false;
  var reduceQuery = null;
  var registry = typeof WeakMap === 'function' ? new WeakMap() : null;

  function reducedMotion() { return !!(reduceQuery && reduceQuery.matches); }

  function schedule() {
    if (rafId || !live.length) return;
    if (doc && doc.hidden) return;
    rafId = root.requestAnimationFrame(frame);
  }

  function unschedule() {
    if (rafId) { root.cancelAnimationFrame(rafId); rafId = 0; }
  }

  function frame(ts) {
    var i;
    rafId = 0;
    for (i = live.length - 1; i >= 0; i--) live[i].step(ts);
    schedule();
  }

  function setup() {
    if (ready) return;
    ready = true;
    if (doc && doc.addEventListener) {
      doc.addEventListener('visibilitychange', function () {
        var i;
        if (doc.hidden) { unschedule(); return; }
        for (i = 0; i < live.length; i++) live[i].resync();
        schedule();
      });
    }
    if (root.matchMedia) {
      reduceQuery = root.matchMedia('(prefers-reduced-motion: reduce)');
      var onChange = function () {
        var i, list;
        if (!reduceQuery.matches) return;
        list = live.slice();
        for (i = 0; i < list.length; i++) list[i].settle();
      };
      if (reduceQuery.addEventListener) reduceQuery.addEventListener('change', onChange);
      else if (reduceQuery.addListener) reduceQuery.addListener(onChange);
    }
  }

  function mount(container, index, options) {
    if (!container || container.nodeType !== 1) {
      throw new TypeError('AvanteStages.mount: container must be an element');
    }
    var idx = resolveIndex(index);
    var o = options || {};
    var G = GLYPHS[idx];
    setup();

    var previous = registry && registry.get(container);
    if (previous) previous.destroy();

    var color = o.color || DEFAULT_COLOR;
    var dim = o.dim === undefined ? DEFAULT_DIM : cleanDim(o.dim);
    var build = o.duration > 0 ? +o.duration : G.build;
    var hold = o.hold >= 0 ? +o.hold : HOLD;
    var loop = o.loop !== false;

    var canvas = doc.createElement('canvas');
    canvas.width = 2;
    canvas.height = 2;                       // square intrinsic ratio before first layout
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'display:block;width:100%;height:100%;';
    container.appendChild(canvas);
    var ctx = canvas.getContext('2d');

    var elapsed = 0;      // ms into the cycle: build, then hold, then fade
    var last = 0;
    var playing = false;
    var dead = false;
    var onScreen = true;
    var size = 0, dpr = 1, ox = 0, oy = 0;
    var opacity = 1;
    var ro = null, io = null;

    function pixelRatio() {
      var r = root.devicePixelRatio || 1;
      return r > 2 ? 2 : (r < 1 ? 1 : r);
    }

    function setOpacity(v) {
      if (v === opacity) return;
      opacity = v;
      canvas.style.opacity = v >= 1 ? '' : String(Math.round(v * 1000) / 1000);
    }

    function render() {
      if (dead || !ctx) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (size < 8) return;
      ctx.setTransform(dpr, 0, 0, dpr, Math.round(ox * dpr), Math.round(oy * dpr));
      G.draw(ctx, size, elapsed / build, color, dim);
    }

    function resize() {
      if (dead) return;
      var w = canvas.clientWidth, h = canvas.clientHeight;
      dpr = pixelRatio();
      var pw = Math.max(1, Math.round(w * dpr)), ph = Math.max(1, Math.round(h * dpr));
      if (canvas.width !== pw) canvas.width = pw;
      if (canvas.height !== ph) canvas.height = ph;
      size = Math.min(w, h);
      ox = (w - size) / 2;
      oy = (h - size) / 2;
      render();
    }

    function halt() {
      var i;
      if (!playing) return;
      playing = false;
      i = live.indexOf(inst);
      if (i >= 0) live.splice(i, 1);
      if (!live.length) unschedule();
    }

    function showRest() {
      halt();
      elapsed = build;
      setOpacity(1);
      render();
    }

    var inst = {
      step: function (ts) {
        var dt, f, total = build + hold + FADE;
        if (!last) last = ts;
        dt = ts - last;
        last = ts;
        if (dt > 100) dt = 100;              // never jump after a stall
        if (dt < 0) dt = 0;
        elapsed += dt;
        if (!loop && elapsed >= build) { showRest(); return; }
        if (elapsed >= total) elapsed = elapsed % total;
        f = elapsed - build - hold;
        setOpacity(f > 0 ? 1 - inOutSine(clamp01(f / FADE)) : 1);
        if (pixelRatio() !== dpr) { resize(); return; }
        if (onScreen) render();
      },
      resync: function () { last = 0; },
      settle: showRest,
      destroy: null
    };

    var api = {
      index: idx,
      name: G.name,
      canvas: canvas,
      play: function () {
        if (dead) return api;
        if (reducedMotion()) { showRest(); return api; }
        if (!loop && elapsed >= build) elapsed = 0;
        if (!playing) {
          playing = true;
          last = 0;
          live.push(inst);
        }
        schedule();
        return api;
      },
      pause: function () {
        halt();
        return api;
      },
      restart: function () {
        if (dead) return api;
        elapsed = 0;
        last = 0;
        setOpacity(1);
        if (reducedMotion()) { showRest(); return api; }
        render();
        return api.play();
      },
      setProgress: function (p) {
        if (dead) return api;
        halt();
        p = +p;
        elapsed = clamp01(p === p ? p : 0) * build;
        setOpacity(1);
        render();
        return api;
      },
      update: function (next) {
        if (dead || !next) return api;
        if (next.color) color = next.color;
        if (next.dim !== undefined) dim = cleanDim(next.dim);
        render();
        return api;
      },
      isPlaying: function () { return playing; },
      destroy: function () {
        var i;
        if (dead) return;
        halt();
        dead = true;
        if (ro) ro.disconnect();
        if (io) io.disconnect();
        if (!ro && root.removeEventListener) root.removeEventListener('resize', resize);
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
        i = all.indexOf(inst);
        if (i >= 0) all.splice(i, 1);
        if (registry && registry.get(container) === api) registry['delete'](container);
        ctx = null;
      }
    };
    inst.destroy = api.destroy;

    all.push(inst);
    if (registry) registry.set(container, api);

    if (typeof root.ResizeObserver === 'function') {
      ro = new root.ResizeObserver(resize);
      ro.observe(container);
      ro.observe(canvas);
    } else if (root.addEventListener) {
      root.addEventListener('resize', resize);
    }
    if (typeof root.IntersectionObserver === 'function') {
      io = new root.IntersectionObserver(function (entries) {
        var was = onScreen;
        onScreen = entries[entries.length - 1].isIntersecting;
        if (onScreen && !was) render();
      }, { rootMargin: '120px' });
      io.observe(canvas);
    }

    resize();
    if (o.autoplay) api.play();
    return api;
  }

  root.AvanteStages = {
    version: '1.0.0',
    count: GLYPHS.length,
    names: NAMES.slice(),
    mount: mount,
    draw: drawStatic,
    prefersReducedMotion: function () { setup(); return reducedMotion(); }
  };
})(typeof window !== 'undefined' ? window : this);
