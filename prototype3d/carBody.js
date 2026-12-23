/* Car bodies: smooth shells computed from a few measurements per body type, built once when the page loads.
   carParts(type, taxi) returns lists of [geometry, colour] sorted by material: paint, glass, trim, front lamps, rear lamps, sign.
   A car faces +z and stands on y = 0; 1 unit is about 0.56 m. The wheels are separate (wheelParts), so they can turn. */
import { BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute, SphereGeometry, TorusGeometry } from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export var WHEEL = .58;
// top: height of hood, waistline and boot lid along the car [z, y]; cabin: z of windscreen foot, windscreen top, rear window top, rear window foot
export var CARS = {
  sedan: { length: 8.2, width: 3.15, base: 2.5, clear: .42, top: [[-4.1, 1.6], [-3.7, 1.78], [-2.6, 1.86], [1.5, 1.76], [3.1, 1.55], [3.8, 1.34], [4.1, 1.2]], cabin: [2.05, .3, -1.7, -3.2], roof: 2.62 },
  hatch: { length: 7.1, width: 3.05, base: 2.2, clear: .42, top: [[-3.55, 1.82], [-2.8, 1.9], [1.4, 1.78], [2.7, 1.58], [3.25, 1.38], [3.55, 1.22]], cabin: [2.1, .5, -2.55, -3.38], roof: 2.74 },
  suv: { length: 8.1, width: 3.3, base: 2.45, clear: .6, top: [[-4.05, 2], [-3.4, 2.1], [1.4, 2.02], [3.2, 1.88], [3.8, 1.66], [4.05, 1.5]], cabin: [1.95, .5, -3.1, -3.86], roof: 3.08 },
  kei: { length: 6.05, width: 2.64, base: 2.1, clear: .4, top: [[-3.02, 1.84], [-2.6, 1.92], [1.8, 1.86], [2.5, 1.68], [3.02, 1.42]], cabin: [2.6, 1.6, -2.55, -2.9], roof: 3.22 }
};

function smooth(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
function lerp(a, b, t) { return a + (b - a) * t; }
function along(points, z) {
  if (z <= points[0][0]) return points[0][1];
  for (var i = 1; i < points.length; i++) if (z <= points[i][0]) return lerp(points[i - 1][1], points[i][1], (z - points[i - 1][0]) / (points[i][0] - points[i - 1][0]));
  return points[points.length - 1][1];
}
function soft(points, z, r) { var s = 0; for (var k = -3; k <= 3; k++) s += along(points, z + k * r / 3); return s / 7; }      // the same line without its corners
export function box(w, h, d, x, y, z) { return new BoxGeometry(w, h, d).translate(x, y, z); }
function triangles(list) { var g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(list.p, 3)); g.setAttribute("normal", new Float32BufferAttribute(list.n, 3)); return g; }

/* The lower body starts as a box with rounded edges; shape() bends it: narrower toward both ends, rounded bumpers, hollow doors, wheel arches.
   tx, ty, tz run from -1 to 1 over the box, so lamps, grille and door gaps can be laid on the finished surface with the same function. */
function shaper(T) {
  var hx = T.width / 2, hy = .62, hz = T.length / 2, r = .2, arch = WHEEL * 1.2;
  return function shape(tx, ty, tz, noArch) {
    var p = [tx * hx, ty * hy, tz * hz], q = [Math.max(r - hx, Math.min(hx - r, p[0])), Math.max(r - hy, Math.min(hy - r, p[1])), Math.max(r - hz, Math.min(hz - r, p[2]))];
    var d = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], len = Math.hypot(d[0], d[1], d[2]);
    if (len > 0) p = [q[0] + d[0] / len * r, q[1] + d[1] / len * r, q[2] + d[2] / len * r];
    var z = p[2], end = Math.abs(z) / hz, way = z > 0 ? 1 : -1, up = (p[1] / hy + 1) / 2, side = p[0] / hx, top = soft(T.top, z, .45), low = T.clear + .16 * smooth(.86, 1, end);
    if (!noArch) [-T.base, T.base].forEach(function (w) { var dz = z - w; if (Math.abs(dz) < arch) low = Math.max(low, WHEEL + Math.sqrt(arch * arch - dz * dz)); });
    var y = lerp(low, top, up), f = (y - T.clear) / (top - T.clear);
    var x = p[0] * (1 - .1 * Math.pow(smooth(.7, 1, end), 2)) * (1 - .05 * smooth(.62, 1, f)) * (1 - .035 * smooth(.3, 0, f));
    x -= Math.sign(p[0]) * .055 * Math.exp(-Math.pow((f - .42) / .17, 2)) * smooth(.9, 1, Math.abs(side)) * (1 - smooth(.35, .55, end));      // hollow along the doors
    y += .07 * (1 - side * side) * smooth(.9, 1, up);                                                                                      // the hood is slightly domed
    z -= way * (.36 * Math.pow(Math.abs(side), 2.6) * smooth(.72, 1, end) + (way > 0 ? .3 : .12) * Math.pow(Math.max(0, f - .42), 1.5) * smooth(.85, 1, end));
    return [x, y, z];
  };
}
function shell(T, shape) {
  var g = new BoxGeometry(2, 2, 2, 12, 8, 72), p = g.attributes.position;
  function edge(t, n) { return lerp(t, Math.sin(t * Math.PI / 2), n); }              // more rows near the edges, where the surface turns
  for (var i = 0; i < p.count; i++) { var s = shape(edge(p.getX(i), .9), edge(p.getY(i), .7), edge(p.getZ(i), .35)); p.setXYZ(i, s[0], s[1], s[2]); }
  g.deleteAttribute("uv"); g.deleteAttribute("normal"); g = mergeVertices(g, 1e-4); g.computeVertexNormals(); return g;
}
// a thin piece lying on the body; face "z" front (way 1) or back (way -1), face "x" a side. a..b and c..d are ranges in shape() coordinates
function patch(shape, face, way, a, b, c, d, lift) {
  var pos = [], idx = [], n = 8, m = 4, i, j, first = Math.min(a, b); b = Math.max(a, b); a = first;
  for (j = 0; j <= m; j++) for (i = 0; i <= n; i++) {
    var u = lerp(a, b, i / n), v = lerp(c, d, j / m), s = face === "z" ? shape(u, v, way, true) : shape(way, v, u, true);
    pos.push(s[0] + (face === "x" ? way * lift : Math.sign(u) * lift * smooth(.75, 1, Math.abs(u))), s[1], s[2] + (face === "z" ? way * lift : 0));
  }
  for (j = 0; j < m; j++) for (i = 0; i < n; i++) { var k = j * (n + 1) + i, flip = (face === "z") === (way > 0); idx.push.apply(idx, flip ? [k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1] : [k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2]); }
  var g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// the cabin is one curved skin; each cell becomes glass, painted pillar or roof, or black window rubber
function cabin(T, out) {
  var c = T.cabin, line = [[c[3], 0], [c[2], 1], [c[1], 1], [c[0], 0]], zs = [], rows = [], i, j, k;
  [[c[3], c[2], 7], [c[2], c[1], 14], [c[1], c[0], 9]].forEach(function (s) { for (i = 0; i < s[2]; i++) zs.push(lerp(s[0], s[1], i / s[2])); }); zs.push(c[0]);
  zs.forEach(function (z) {
    var belt = soft(T.top, z, .45) - .05, u = Math.max(0, soft(line, z, .16)), mid = (z - (c[1] + c[2]) / 2) / (c[1] - c[2]), h = Math.max(.02, (T.roof - belt) * u - .1 * mid * mid * smooth(.8, 1, u));
    var wide = T.width / 2 - .13 - .1 * smooth(c[2], c[3], z) - .1 * smooth(c[1], c[0], z), lean = .2 * (T.roof - belt), top = wide - lean * h / (T.roof - belt), r = Math.min(.26, h * .45), half = [];
    [0, .07, .36, .68, .95, 1].forEach(function (s) { half.push([lerp(wide, top + .02, s), belt + (h - r) * s]); });
    for (k = 1; k <= 4; k++) { var a = k / 4 * Math.PI / 2; half.push([top - r + r * Math.cos(a), belt + h - r + r * Math.sin(a)]); }
    for (k = 1; k <= 6; k++) { var x = (top - r) * (1 - k / 6); half.push([x, belt + h + .05 * (1 - Math.pow(x / top, 2))]); }
    rows.push(half.concat(half.slice(0, -1).reverse().map(function (q) { return [-q[0], q[1]]; })).map(function (q) { return [q[0], q[1], z - (z > c[1] ? .16 : z < c[2] ? -.1 : 0) * Math.pow(q[0] / wide, 2) * u]; }));      // screens curve around
  });
  var n = rows[0].length, pos = [], idx = [], cell = [];
  rows.forEach(function (r) { r.forEach(function (q) { pos.push(q[0], q[1], q[2]); }); });
  for (j = 0; j < rows.length - 1; j++) for (i = 0; i < n - 1; i++) { k = j * n + i; idx.push(k, k + 1, k + n, k + 1, k + n + 1, k + n); cell.push([j, i], [j, i]); }
  var g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  var nor = g.attributes.normal, flip = nor.getY(17 * n + (n - 1) / 2) < 0, bins = { paint: { p: [], n: [] }, glass: { p: [], n: [] }, trim: { p: [], n: [] } }, door = lerp(c[1], c[2], .42);
  cell.forEach(function (e, t) {
    var z = (zs[e[0]] + zs[e[0] + 1]) / 2, m = Math.min(e[1], n - 2 - e[1]), kind, screen = z > c[1] || z < c[2];
    if (m < 5) kind = m === 0 || m === 4 ? "trim" : z < c[2] + .1 ? "paint" : Math.abs(z - door) < .11 ? "trim" : z > c[1] + (c[0] - c[1]) * .55 ? "trim" : "glass";
    else if (m < 9) kind = "paint";
    else kind = screen && z < c[0] - .1 && z > c[3] + .06 ? "glass" : screen ? "trim" : "paint";
    var b = bins[kind], v = [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]]; if (flip) v.reverse();
    v.forEach(function (w) { b.p.push(pos[w * 3], pos[w * 3 + 1], pos[w * 3 + 2]); var s = flip ? -1 : 1; b.n.push(nor.getX(w) * s, nor.getY(w) * s, nor.getZ(w) * s); });
  });
  out.paint.push([triangles(bins.paint), 0xffffff]); out.glass.push([triangles(bins.glass), 0xffffff]); out.trim.push([triangles(bins.trim), 0x101114]);
}

function seats(T, trim) {                           // dark interior, seats, wheel and a driver (on the right, as in Japan)
  var c = T.cabin, belt = along(T.top, 0), z = c[1] - .55, high = T.roof - belt, x = -T.width * .22;
  trim.push([box(T.width - .5, .1, c[0] - c[3] - .7, 0, belt + .09, (c[0] + c[3]) / 2), 0x17181b], [box(T.width - .75, .16, .5, 0, belt + .13, c[0] - .75), 0x1d1f23]);
  [[-1, z - .35], [1, z - .35], [-1, z - 2], [1, z - 2]].forEach(function (s) { if (s[1] < c[2] - .2) return; trim.push([box(.72, high * .5, .22, s[0] * T.width * .22, belt + high * .25, s[1]), 0x2b2c30], [box(.36, .22, .16, s[0] * T.width * .22, belt + high * .62, s[1]), 0x2b2c30]); });
  trim.push([new SphereGeometry(.36, 10, 8).scale(1.05, .8, .62).translate(x, belt + high * .18, z), 0x39465c], [new SphereGeometry(.17, 10, 8).scale(.9, 1.15, 1).translate(x, belt + high * .57, z + .05), 0xb98a6a],
    [new SphereGeometry(.18, 10, 8).scale(.95, .95, 1).translate(x, belt + high * .63, z - .02), 0x1a1513], [new TorusGeometry(.27, .03, 6, 16).rotateX(-.4).translate(x, belt + .22, z + .62), 0x0e0f11]);
}

export function carParts(name, taxi) {
  var T = CARS[name], shape = shaper(T), out = { paint: [], glass: [], trim: [], front: [], rear: [], sign: [] }, end = T.length / 2, c = T.cabin, belt = along(T.top, 0), tall = name === "kei" || name === "suv";
  function on(list, colour, face, way, a, b, lo, hi, lift) { out[list].push([patch(shape, face, way, a, b, lo, hi, lift), colour]); }
  out.paint.push([shell(T, shape), 0xffffff]); cabin(T, out); seats(T, out.trim);
  // front: slim grille, lower intake, lamps that wrap around the corners
  on("trim", 0x121316, "z", 1, -.5, .5, -.16, .4, .02); on("trim", 0x9da1a6, "z", 1, -.5, .5, .06, .11, .035); on("trim", 0x9da1a6, "z", 1, -.07, .07, .02, .24, .045);
  on("trim", 0x121316, "z", 1, -.68, .68, -.8, -.4, .02); on("trim", 0x33363b, "z", 1, -.68, .68, -.62, -.57, .03);
  [-1, 1].forEach(function (s) {
    on("trim", 0x1a1c20, "z", 1, s * .53, s * .985, -.02, .56, .02); on("front", 0xffffff, "z", 1, s * .6, s * .95, .1, .46, .035); on("trim", 0xc98a3a, "z", 1, s * .7, s * .9, -.62, -.5, .035);
    // back: lamps with a dark surround, reflectors low in the bumper
    if (tall) { on("trim", 0x1a1c20, "z", -1, s * .7, s * .985, -.05, .85, .02); on("rear", 0xffffff, "z", -1, s * .74, s * .97, .05, .78, .035); on("trim", 0xd9d4cc, "z", -1, s * .75, s * .96, .22, .36, .045); }
    else { on("trim", 0x1a1c20, "z", -1, s * .46, s * .985, .12, .66, .02); on("rear", 0xffffff, "z", -1, s * .52, s * .97, .2, .58, .035); on("trim", 0xd9d4cc, "z", -1, s * .52, s * .66, .28, .46, .045); }
    on("trim", 0x7d1f1a, "z", -1, s * .66, s * .86, -.55, -.42, .03);
    // sides: door gaps, handles, sill
    [c[1] + .55, lerp(c[1], c[2], .42), Math.max(c[2] + .1, -T.base + .85)].forEach(function (z, k) { on("trim", 0x17181b, "x", s, (z - .016) / end, (z + .016) / end, -.72, .9, .006); if (k) on("trim", 0xa9acb0, "x", s, (z + .12) / end, (z + .5) / end, .5, .6, .035); });
    on("trim", 0x1b1d20, "x", s, (-T.base + .8) / end, (T.base - .8) / end, -.98, -.78, .02);
    // mirrors on short stalks
    var mz = c[0] - .75, mx = s * (T.width / 2 + .06);
    out.paint.push([new SphereGeometry(.16, 12, 8).scale(1.05, .8, .62).translate(mx, belt + .2, mz), 0xffffff]); out.trim.push([box(.24, .07, .1, s * (T.width / 2 - .05), belt + .09, mz), 0x17181b], [box(.24, .18, .02, mx, belt + .2, mz - .095), 0x5f6b74]);
    [-T.base, T.base].forEach(function (z) {        // dark wheel housings and the rolled edge of the arch
      out.trim.push([new CylinderGeometry(WHEEL * 1.19, WHEEL * 1.19, .8, 24, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(s * (T.width / 2 - .56), WHEEL, z), 0x08090a]);
      out[name === "suv" ? "trim" : "paint"].push([new TorusGeometry(WHEEL * 1.2, name === "suv" ? .075 : .035, 6, 22, Math.PI).rotateY(Math.PI / 2).translate(s * (T.width / 2 - .045), WHEEL, z), name === "suv" ? 0x202226 : 0xffffff]);
    });
  });
  on("trim", 0x1c1e22, "z", -1, -.8, .8, -.98, -.66, .03); on("trim", 0x17181b, "z", -1, -.24, .24, -.28, .1, .018);
  var fz = shape(0, -.5, 1, true), bz = shape(0, -.08, -1, true), plate = taxi ? 0x2f7d4f : name === "kei" ? 0xe8c53a : 0xf4f3ee;            // green: taxis, yellow: kei cars
  out.trim.push([box(.6, .3, .03, 0, fz[1], fz[2] + .05), plate], [box(.6, .3, .03, 0, bz[1], bz[2] - .05), plate]);
  out.rear.push([box(.5, .05, .06, 0, tall ? T.roof - .1 : soft(T.top, c[3] + .3, .3) + .2, tall ? c[2] - .16 : c[3] + .42), 0xffffff]);                         // high brake light
  out.trim.push([new CylinderGeometry(.055, .055, .2, 8).rotateX(Math.PI / 2).translate(-T.width * .28, T.clear + .06, -end + .16), 0x8a8d91]);                  // exhaust
  [-.45, .35].forEach(function (x) { out.trim.push([box(.75, .03, .04, x, along(T.top, c[0] - .12) + .1, c[0] - .16).rotateY(0), 0x0c0d0f]); });                 // wipers
  if (name === "suv") [-1, 1].forEach(function (s) { out.trim.push([box(.07, .07, c[1] - c[2] - .5, s * (T.width / 2 - .55), T.roof + .1, (c[1] + c[2]) / 2), 0x9a9da1]); });
  else out.trim.push([new SphereGeometry(.07, 8, 6).scale(.45, .8, 1.7).translate(0, T.roof + .06, c[2] + .25), 0x15161a]);                                        // aerial
  if (taxi) {
    out.sign.push([new SphereGeometry(.42, 14, 10).scale(1.25, .5, .6).translate(0, T.roof + .22, -.35), 0xffffff]); out.trim.push([box(1, .07, .5, 0, T.roof + .07, -.35), 0x202226]);
    [-1, 1].forEach(function (s) { on("trim", 0x2c6b3f, "x", s, -.42, .42, .14, .3, .012); });
  }
  return out;
}
export function wheelParts() {                      // tyre with a tread shoulder, alloy rim with five double spokes, brake disc; the axle runs along x
  var p = [], k, w = .4;
  p.push([new CylinderGeometry(WHEEL, WHEEL, w * .72, 26).rotateZ(Math.PI / 2), 0x141518], [new TorusGeometry(WHEEL - .085, .085, 8, 26).rotateY(Math.PI / 2).translate(w * .36, 0, 0), 0x1a1b1e], [new TorusGeometry(WHEEL - .085, .085, 8, 26).rotateY(Math.PI / 2).translate(-w * .36, 0, 0), 0x1a1b1e]);
  [-1, 1].forEach(function (s) {
    p.push([new CylinderGeometry(WHEEL * .7, WHEEL * .7, .02, 22).rotateZ(Math.PI / 2).translate(s * w * .37, 0, 0), 0x25272a], [new TorusGeometry(WHEEL * .69, .032, 6, 26).rotateY(Math.PI / 2).translate(s * w * .43, 0, 0), 0xc3c6ca], [new CylinderGeometry(.1, .12, .08, 10).rotateZ(Math.PI / 2).translate(s * w * .46, 0, 0), 0xb2b5b9]);
    for (k = 0; k < 10; k++) { var a = Math.floor(k / 2) / 5 * Math.PI * 2 + (k % 2 ? .13 : -.13); p.push([box(.05, WHEEL * .62, .055, 0, WHEEL * .36, 0).rotateX(a).translate(s * w * .44, 0, 0), 0xc3c6ca]); }
  });
  return p;
}
