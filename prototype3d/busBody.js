/* The city bus: one rounded shell with real window openings, a furnished and lit interior, passengers and a driver.
   busParts() returns lists of [geometry, colour] sorted by material, like carParts, plus: shell (cream bodywork), inside (lit cabin) and board (destination displays with uv).
   The bus faces +z and stands on y = 0. Its left side (+x) is the kerb side, so the doors are there. */
import { BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute, Quaternion, SphereGeometry, TorusGeometry, Vector3 } from "three";
import { box } from "./carBody.js";

export var BUS = { length: 18, width: 4.4, base: 5.4, wheel: .86 };
var HX = BUS.width / 2, HZ = BUS.length / 2, LOW = .62, TOP = 5.55, R = .32, ARCH = BUS.wheel * 1.2;
var SLOTS = [[-8.2, -6.3], [-6.15, -3.95], [-3.8, -1.3], [-1.1, .9], [1.1, 3.5], [3.65, 6.3], [6.65, 8.2]];       // window openings along the side; on the kerb side 3 and 6 are doors

function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
function bend(x, y, z) {                            // a point on a plain box becomes a point on the bus
  var q = [clamp(x, R - HX, HX - R), clamp(y, LOW + R, TOP - R), clamp(z, R - HZ, HZ - R)], d = [x - q[0], y - q[1], z - q[2]], len = Math.hypot(d[0], d[1], d[2]) || 1;
  x = q[0] + d[0] / len * R; y = q[1] + d[1] / len * R; z = q[2] + d[2] / len * R;
  var way = z > 0 ? 1 : -1, end = smooth(.86, 1, Math.abs(z) / HZ);
  z -= way * end * ((way > 0 ? .3 : .14) * Math.pow(x / HX, 2) + (way > 0 ? .34 : .1) * Math.pow(Math.max(0, (y - 2.3) / 3.2), 1.5));       // the ends curve around, the windscreen leans back
  return [x * (1 - .03 * smooth(2.6, 5.5, y)), y + .05 * smooth(5.3, 5.55, y) * (1 - Math.pow(x / HX, 2)), z];
}
// face "x": the sides (a = z, b = y), "z": the ends (a = x, b = y), "y": the roof (a = x, b = z)
function point(face, way, a, b) { return face === "x" ? bend(way * HX, b, a) : face === "z" ? bend(a, b, way * HZ) : bend(a, TOP, b); }
function normal(face, way, a, b) {
  var e = .01, p = point(face, way, a + e, b), q = point(face, way, a - e, b), r = point(face, way, a, b + e), s = point(face, way, a, b - e);
  var n = new Vector3(p[0] - q[0], p[1] - q[1], p[2] - q[2]).cross(new Vector3(r[0] - s[0], r[1] - s[1], r[2] - s[2])).normalize();
  if ((face === "x" ? n.x : face === "z" ? n.z : n.y) * way < 0) n.negate(); return n;
}
// lays a grid on the shell; pick(a, b) names the bin of each cell. Returns a geometry per bin
function skin(face, way, as, bs, lift, pick) {
  var bins = {}, P = [], N = [], i, j;
  function wheelArch(a, b) { if (face === "x" && !lift) [-BUS.base, BUS.base].forEach(function (w) { var d = a - w; if (Math.abs(d) < ARCH) b = Math.max(b, BUS.wheel + Math.sqrt(ARCH * ARCH - d * d)); }); return b; }
  bs.forEach(function (b) { as.forEach(function (a) { var y = wheelArch(a, b), p = point(face, way, a, y), n = normal(face, way, a, y); P.push(new Vector3(p[0], p[1], p[2]).addScaledVector(n, lift)); N.push(n); }); });
  for (j = 0; j < bs.length - 1; j++) for (i = 0; i < as.length - 1; i++) {
    var k = j * as.length + i, name = pick ? pick((as[i] + as[i + 1]) / 2, (bs[j] + bs[j + 1]) / 2) : "all", bin = bins[name] = bins[name] || { p: [], n: [], t: [] };
    [[k, k + 1, k + as.length], [k + 1, k + as.length + 1, k + as.length]].forEach(function (t) {
      var flat = P[t[1]].clone().sub(P[t[0]]).cross(P[t[2]].clone().sub(P[t[0]])); if (flat.length() < 1e-7) return;
      if (flat.dot(N[t[0]]) < 0) t = [t[0], t[2], t[1]];
      t.forEach(function (v) {
        var u = (v % as.length) / (as.length - 1); if (face === "z" && way < 0) u = 1 - u;
        bin.p.push(P[v].x, P[v].y, P[v].z); bin.n.push(N[v].x, N[v].y, N[v].z); bin.t.push(u, Math.floor(v / as.length) / (bs.length - 1));
      });
    });
  }
  Object.keys(bins).forEach(function (name) {
    var g = new BufferGeometry(), b = bins[name];
    g.setAttribute("position", new Float32BufferAttribute(b.p, 3)); g.setAttribute("normal", new Float32BufferAttribute(b.n, 3)); g.setAttribute("uv", new Float32BufferAttribute(b.t, 2)); bins[name] = g;
  });
  return bins;
}
function cuts(list, step) {                         // sorted grid lines with no gap wider than step
  var out = []; list = list.slice().sort(function (a, b) { return a - b; });
  list.forEach(function (v, i) { if (i && v - list[i - 1] < 1e-6) return; if (i) for (var n = Math.ceil((v - list[i - 1]) / step - 1e-6), k = 1; k < n; k++) out.push(list[i - 1] + (v - list[i - 1]) * k / n); out.push(v); });
  return out;
}

export function busParts() {
  var out = { paint: [], shell: [], glass: [], trim: [], front: [], rear: [], sign: [], inside: [], board: [] }, BLACK = 0x101114, i;
  var round = [0, .05, .11, .18, .25, R], xs = [-1.95, -1.55, 0, 1.55, 1.95], ys = [.95, 1.1, 1.35, 2.1, 2.2, 2.3, 2.4, 2.65, 2.75, 3.2, 4.5, 4.65, 4.75, 5.3], zs = [-8.3, 8.3];
  round.forEach(function (r) { xs.push(r - HX, HX - r); ys.push(LOW + r, TOP - r); zs.push(r - HZ, HZ - r); });
  SLOTS.forEach(function (s) { zs.push(s[0], s[1]); });
  [-BUS.base, BUS.base].forEach(function (w) { for (var k = 0; k <= 14; k++) zs.push(w - Math.cos(k / 14 * Math.PI) * ARCH); });
  xs = cuts(xs, .55); ys = cuts(ys, .9); zs = cuts(zs, 1.3);
  function add(bins) { Object.keys(bins).forEach(function (name) { out[name].push([bins[name], name === "trim" ? BLACK : 0xffffff]); }); }
  function livery(y) { return y > 1.35 && y < 2.1 || y > 2.2 && y < 2.3 ? "paint" : "shell"; }
  [-1, 1].forEach(function (way) {
    add(skin("x", way, zs, ys, 0, function (z, y) {
      var n = -1; SLOTS.forEach(function (s, k) { if (z > s[0] && z < s[1]) n = k; });
      if (way > 0 && (n === 3 || n === 6) && y > .95 && y < 4.75) return y > 1.1 && y < 4.65 ? "glass" : "trim";
      if (n >= 0 && y < 4.65 && y > (n === 6 ? 2.4 : 2.75)) return "glass";
      if (z < -8.3 && y > 1.35) return "paint";
      return y > (n === 6 ? 2.3 : 2.65) && y < 4.75 && z < 8.3 ? "trim" : livery(y);
    }));
  });
  add(skin("z", 1, xs, ys, 0, function (x, y) { x = Math.abs(x); return x < 1.95 && y > 2.4 && y < 4.5 ? "glass" : y > 2.3 && y < 5.3 ? "trim" : livery(y); }));
  add(skin("z", -1, xs, ys, 0, function (x, y) { x = Math.abs(x); return x < 1.55 && y > 3.2 && y < 4.5 ? "glass" : x < 1.95 && y > 2.75 && y < 5.3 ? "trim" : y < 1.1 || y > 5.3 ? "shell" : "paint"; }));
  add(skin("y", 1, xs, zs, 0, function () { return "shell"; }));

  function strip(list, colour, face, way, a0, a1, b0, b1, lift) { out[list].push([skin(face, way, cuts([Math.min(a0, a1), Math.max(a0, a1)], .4), cuts([b0, b1], .4), lift).all, colour]); }
  function disc(list, colour, face, way, a, b, r, lift) {
    var p = point(face, way, a, b), n = normal(face, way, a, b);
    out[list].push([new CylinderGeometry(r, r * 1.05, .05, 18).applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), n)).translate(p[0] + n.x * lift, p[1] + n.y * lift, p[2] + n.z * lift), colour]);
  }
  // front: destination board, lamp clusters, bumper, plate (green: a commercial vehicle), wipers
  strip("board", 0xffffff, "z", 1, -1.55, 1.55, 4.6, 5.2, .02);
  strip("trim", 0x2a2c30, "z", 1, -2.05, 2.05, .7, .98, .03); strip("trim", 0xc9ccd0, "z", 1, -.5, .5, 1.62, 1.68, .03); strip("trim", 0x2f7d4f, "z", 1, -.36, .36, 1.05, 1.32, .05);
  [-1, 1].forEach(function (s) {
    strip("trim", 0x15161a, "z", 1, s * 1.02, s * 2.08, 1.16, 1.72, .02);
    disc("trim", 0x8f9398, "z", 1, s * 1.3, 1.45, .23, .025); disc("front", 0xffffff, "z", 1, s * 1.3, 1.45, .19, .05); disc("trim", 0x8f9398, "z", 1, s * 1.76, 1.45, .23, .025); disc("front", 0xffffff, "z", 1, s * 1.76, 1.45, .19, .05);
    strip("trim", 0xd08a2c, "z", 1, s * 1.1, s * 2, 1.78, 1.88, .03); disc("front", 0xffffff, "z", 1, s * 1.5, .84, .1, .04);
    // back: round lamps one above the other, reflectors
    strip("trim", 0x15161a, "z", -1, s * 1.62, s * 2.06, 1.3, 2.62, .02); disc("rear", 0xffffff, "z", -1, s * 1.83, 2.4, .17, .04); disc("rear", 0xffffff, "z", -1, s * 1.83, 1.54, .17, .04); disc("trim", 0xd08a2c, "z", -1, s * 1.83, 1.97, .17, .04);
    strip("trim", 0x7d1f1a, "z", -1, s * 1.3, s * 1.8, .98, 1.08, .035);
    // sides: skirt line, panel joints, marker lamps, the bar of the sliding windows, wheel housings
    strip("trim", 0x2a2c30, "x", s, -4.2, 4.2, .66, .8, .012); strip("trim", 0xb6b8ba, "x", s, -8.2, 8.2, 2.42, 2.46, .015);
    [-7.4, -3.2, -1.2, 1.1, 3.4].forEach(function (z) { strip("trim", 0x8b8a84, "x", s, z - .012, z + .012, .85, 2.35, .006); });
    [-8.4, -2.4, 3.8, 8.4].forEach(function (z) { strip("trim", 0xd08a2c, "x", s, z - .1, z + .1, 1.18, 1.27, .03); });
    SLOTS.forEach(function (w, k) { if (k !== 6 && !(s > 0 && k === 3)) { strip("trim", 0x26282c, "x", s, w[0], w[1], 4.08, 4.14, .02); strip("trim", 0x26282c, "x", s, (w[0] + w[1]) / 2 - .025, (w[0] + w[1]) / 2 + .025, 4.14, 4.65, .02); } });
    [-BUS.base, BUS.base].forEach(function (z) {
      out.trim.push([new CylinderGeometry(ARCH * .99, ARCH * .99, 1, 26, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(s * (HX - .62), BUS.wheel, z), 0x08090a], [new TorusGeometry(ARCH, .045, 6, 26, Math.PI).rotateY(Math.PI / 2).translate(s * (HX - .02), BUS.wheel, z), 0x1a1b1e]);
    });
    // arm mirrors reaching forward
    out.trim.push([box(.07, .07, .75, s * (HX - .05), 5.02, HZ - .1), BLACK], [box(.07, .42, .07, s * (HX - .02), 4.84, HZ + .26), BLACK], [new SphereGeometry(.5, 12, 8).scale(.42, .72, .2).translate(s * (HX - .02), 4.38, HZ + .27), BLACK], [box(.3, .52, .02, s * (HX - .02), 4.38, HZ + .17), 0x74818b]);
  });
  // kerb side: folding doors and a small route display
  [SLOTS[3], SLOTS[6]].forEach(function (d) { var m = (d[0] + d[1]) / 2; strip("trim", BLACK, "x", 1, m - .05, m + .05, 1, 4.7, .02); [-.16, .16].forEach(function (o) { strip("trim", 0xb9bcc0, "x", 1, m + o - .02, m + o + .02, 2, 3.6, .05); }); });
  // back: board, engine cover with louvres, plate, high brake light, exhaust
  strip("board", 0xffffff, "z", -1, -1.1, 1.1, 4.68, 5.12, .02); strip("trim", 0x1d1f23, "z", -1, -1.3, 1.3, 1.42, 2.5, .015); strip("trim", 0x2f7d4f, "z", -1, -.36, .36, 1.12, 1.38, .04); strip("trim", 0x2a2c30, "z", -1, -2.05, 2.05, .7, .96, .03); strip("rear", 0xffffff, "z", -1, -.5, .5, 2.86, 2.94, .03);
  for (i = 0; i < 7; i++) strip("trim", 0x44474c, "z", -1, -1.2, 1.2, 1.5 + i * .14, 1.55 + i * .14, .045);
  out.trim.push([new CylinderGeometry(.1, .1, .3, 10).rotateX(Math.PI / 2).translate(-1.4, .72, -HZ + .12), 0x77797d]);
  [[-.75, .9, .35], [.85, 1.2, -.3]].forEach(function (w) { out.trim.push([box(.05, w[1], .04, 0, 0, 0).rotateZ(w[2] * 2.6).rotateX(-.1).translate(w[0], 2.72, HZ + .02), 0x0c0d0f]); });
  // roof: rounded cooler, hatch, aerial
  out.shell.push([new SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.35, .42, 2.3).translate(0, 5.52, -2.6), 0xffffff]); out.trim.push([box(1.5, .1, 1.1, 0, 5.63, 3.2), 0xd8d7d1], [box(.03, .7, .03, .9, 5.9, 6.9), 0x202226]);
  for (i = 0; i < 4; i++) out.trim.push([box(.9, .03, .06, 0, 5.94, -3.05 + i * .3), 0x8d8f92]);

  // interior: floor, lining, ceiling lights, seats, poles, people. It is drawn with its own light, so it glows at night
  var cloth = [0x3a4660, 0x7b7466, 0x5e2f33, 0xb9b3a4, 0x2c3b36, 0x26282f], lock = [0x17120f, 0x241a15, 0x6c665f];
  function seated(x, y, z, k) {
    out.inside.push([new SphereGeometry(.34, 8, 6).scale(1, 1.25, .65).translate(x, y - .72, z), cloth[k % 6]], [new SphereGeometry(.18, 8, 6).scale(.9, 1.15, 1).translate(x, y, z + .03), 0xb98a6a], [new SphereGeometry(.195, 8, 6).scale(.95, .95, 1).translate(x, y + .07, z - .03), lock[k % 3]]);
  }
  out.inside.push([box(HX * 2 - .3, .1, HZ * 2 - .8, 0, 1.08, -.1), 0x4a4d50], [box(HX * 2 - .5, .06, HZ * 2 - 1, 0, 5.3, -.2), 0xb9b7ae], [box(HX * 2 - .5, 1.9, .08, 0, 2, -HZ + .5), 0x6a6c6d]);
  [-1, 1].forEach(function (s) {
    out.inside.push([box(.06, 1.6, 12.2, s * (HX - .16), 1.9, -2), 0x77787a]);
    out.sign.push([box(.26, .05, 14.5, s * .95, 5.24, -.6), 0xffffff]);
    out.inside.push([box(.05, .05, 14.5, s * .62, 4.75, -.8), 0xc9ccd0]);
    for (var r = 0; r < 10; r++) {
      var z = -7.4 + r * 1.32; if (s > 0 && z > -1.6 && z < 1.3 || z > 5) continue;
      out.inside.push([box(1.25, .3, .85, s * 1.32, 1.85, z), 0x2d4a7c], [box(1.25, 1.35, .18, s * 1.32, 2.5, z - .42), 0x35568e], [box(1.05, .2, .2, s * 1.32, 3.2, z - .42), 0xd8d6cc], [box(.05, 3.7, .05, s * .66, 3, z - .42), 0xd98a2b]);
      if ((r * 7 + (s > 0 ? 3 : 0)) % 5 < 2) seated(s * 1.5, 3.42, z - .1, r + (s > 0 ? 2 : 0));
    }
  });
  [[.3, .3, 1], [-.25, 4.4, 4], [.35, -2.6, 2]].forEach(function (p) { out.inside.push([new CylinderGeometry(.22, .26, 1.6, 8).translate(p[0], 1.9, p[1]), 0x24262d]); seated(p[0], 3.95, p[1], p[2]); });       // standing in the aisle
  out.inside.push([box(1.1, 1.7, .2, -1.1, 2.3, 6.55), 0x2b2d31], [box(3.6, .5, .5, 0, 2.05, 8.25), 0x1d1f23], [box(.08, 2.2, 1.2, -.35, 2.2, 7), 0x55585c]); seated(-1.1, 3.5, 7, 0);
  out.inside.push([new CylinderGeometry(.21, .21, .1, 10).translate(-1.1, 3.68, 7), 0x22304c], [new TorusGeometry(.4, .035, 6, 18).rotateX(-1.1).translate(-1.1, 2.62, 7.7), 0x0e0f11]);
  return out;
}
export function busWheelParts() {                   // wide tyre, dished steel disc with hand holes, hub and ten nuts; the axle runs along x
  var r = BUS.wheel, w = .52, p = [[new CylinderGeometry(r, r, w * .74, 30).rotateZ(Math.PI / 2), 0x141518]], k, a;
  [-1, 1].forEach(function (s) {
    p.push([new TorusGeometry(r - .11, .11, 8, 30).rotateY(Math.PI / 2).translate(s * w * .36, 0, 0), 0x1a1b1e], [new CylinderGeometry(r * .62, r * .62, .02, 26).rotateZ(Math.PI / 2).translate(s * w * .4, 0, 0), 0x8f9295], [new TorusGeometry(r * .62, .04, 6, 28).rotateY(Math.PI / 2).translate(s * w * .48, 0, 0), 0xc5c8cb], [new CylinderGeometry(r * .24, r * .27, .16, 14).rotateZ(Math.PI / 2).translate(s * w * .52, 0, 0), 0x6f7276]);
    for (k = 0; k < 10; k++) { a = k / 10 * Math.PI * 2; p.push([new CylinderGeometry(.03, .03, .08, 6).rotateZ(Math.PI / 2).translate(s * w * .47, Math.cos(a) * r * .35, Math.sin(a) * r * .35), 0xd5d7d9]); if (k % 2) p.push([new BoxGeometry(.02, .1, .15).translate(0, r * .5, 0).rotateX(a).translate(s * w * .43, 0, 0), 0x1c1d20]); }
  });
  return p;
}
// destination displays: amber dots on black, one texture for the whole fleet
export function paintBoard(canvas) {
  var g = canvas.getContext("2d"), W = canvas.width, H = canvas.height, x, y;
  g.fillStyle = "#070707"; g.fillRect(0, 0, W, H); g.fillStyle = "#ffb02e"; g.textBaseline = "middle"; g.textAlign = "left";
  g.font = "700 " + H * .74 + "px Helvetica, Arial, sans-serif"; g.fillText("12", W * .035, H * .54);
  g.font = "700 " + H * .66 + "px \"FujiKanji\", serif"; g.textAlign = "center"; Array.from("富士駅前").forEach(function (c, i) { g.fillText(c, W * (.38 + i * .165), H * .52); });
  g.fillStyle = "rgba(0,0,0,.45)"; for (x = 0; x < W; x += 4) g.fillRect(x, 0, 1, H); for (y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
}
