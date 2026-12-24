/* People and cyclists: jointed figures animated in the vertex shader, and the simple rules that move them.
   createPeople(ctx) returns { step(dt, t), settle(t), look(sunVector, daylight, night), stats(), agents, riders }.
   One figure is about 3 units tall (1 unit is roughly 0.56 m). Figures face +z; a walk cycle covers STRIDE units, so feet do not slide. */
import {
  BoxGeometry, BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute,
  InstancedMesh, MeshBasicMaterial, MeshLambertMaterial, DoubleSide, Object3D, PlaneGeometry, Quaternion, SphereGeometry, TorusGeometry, Vector3
} from "three";
import { createRoutes } from "./routes.js";

var STRIDE = 2.7, WHEEL = .59, FAR = -425, NEAR = -31;
var SKIN = 0, TOP = 1, BOTTOM = 2, HAIR = 3, SHOE = 4, EXTRA = 5, LAMP = 6, METAL = 7, STRAW = 8, PALE = 9, DARK = 10, LIP = 11;
// limbs: 0 trunk and head | 1, 2 left thigh, shin | 3, 4 right | 5, 6 left upper arm, forearm | 7, 8 right | 9, 10 wheels | 11 cranks | 12, 13 feet
var HIP_Y = 1.55, THIGH = .73, SHIN = .7;

/* ---------------- figures ---------------- */
function merge(parts) {                            // parts: [geometry, limb, colour slot]
  var pos = [], nor = [], part = [];
  parts.forEach(function (p) {
    var g = p[0].index ? p[0].toNonIndexed() : p[0], a = g.attributes.position, n = g.attributes.normal;
    for (var i = 0; i < a.count; i++) { pos.push(a.getX(i), a.getY(i), a.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); part.push(p[1], p[2]); }
  });
  var geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new Float32BufferAttribute(nor, 3));
  geo.setAttribute("part", new Float32BufferAttribute(part, 2));
  return geo;
}
// a smooth body part: a skin stretched over elliptical rings [y, half width, half depth, centre x, centre z], listed from bottom to top
export function loft(rings, seg) {
  var pos = [], idx = [], n = seg || 10, i, j;
  rings.forEach(function (r) { for (i = 0; i < n; i++) { var a = i / n * Math.PI * 2; pos.push((r[3] || 0) + Math.sin(a) * r[1], r[0], (r[4] || 0) + Math.cos(a) * r[2]); } });
  for (j = 0; j < rings.length - 1; j++) for (i = 0; i < n; i++) {
    var k = j * n + i, k2 = j * n + (i + 1) % n; idx.push(k, k2, k + n, k2, k2 + n, k + n);
  }
  var g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function rod(a, b, r, r2, seg) {                   // a round bar between two points
  var d = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length();
  return new CylinderGeometry(r2 || r, r, len, seg || 6).applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()))
    .translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}
function ball(r, sx, sy, sz, x, y, z, fine) { return new SphereGeometry(r, fine ? 10 : 6, fine ? 8 : 5).scale(sx, sy, sz).translate(x, y, z); }
function block(w, h, d, x, y, z) { return new BoxGeometry(w, h, d).translate(x, y, z); }

function legs(parts, hipY, hipZ, slot, cloth, under) {     // cloth 0: bare or stockings, 1: trousers
  var knee = hipY - THIGH, ankle = knee - SHIN, w = cloth ? 1.18 : 1;
  [-1, 1].forEach(function (sd, i) {
    var x = sd * .125, t = 1 + i * 2;
    parts.push([loft([[knee - .09, .02, .02, x, hipZ], [knee - .05, .078 * w, .085 * w, x, hipZ], [knee + .12, .093 * w, .1 * w, x, hipZ], [hipY - .28, .122 * w, .135 * w, x, hipZ], [hipY - .02, .125 * w, .15 * w, x * .95, hipZ], [hipY + .07, .04, .05, x * .9, hipZ]], 9), t, under === undefined ? slot : under]);
    parts.push([loft(cloth ? [[ankle + .01, .1, .115, x, hipZ + .01], [ankle + .06, .102, .118, x, hipZ + .01], [ankle + .3, .098, .112, x, hipZ - .01], [knee - .15, .098, .108, x, hipZ - .015], [knee + .03, .09, .1, x, hipZ], [knee + .08, .02, .02, x, hipZ]]
      : [[ankle - .02, .046, .052, x, hipZ], [ankle + .1, .046, .054, x, hipZ - .005], [ankle + .34, .07, .083, x, hipZ - .025], [knee - .16, .08, .092, x, hipZ - .02], [knee + .02, .074, .082, x, hipZ], [knee + .07, .02, .02, x, hipZ]], 9), t + 1, slot]);
    var sole = ankle - .12;                        // shoe: heel, arch and a rounded toe over a thin sole
    parts.push([loft([[sole + .035, .075, .18, x, hipZ + .075], [sole + .07, .078, .182, x, hipZ + .075], [sole + .12, .066, .13, x, hipZ + .04], [sole + .19, .05, .06, x, hipZ - .005], [sole + .2, .01, .01, x, hipZ]], 9), 12 + i, SHOE],
      [loft([[sole, .072, .178, x, hipZ + .075], [sole + .04, .08, .188, x, hipZ + .075], [sole + .042, .01, .01, x, hipZ + .075]], 9), 12 + i, cloth ? DARK : PALE]);
  });
}
function hand(parts, x, y, z, id) { parts.push([loft([[y - .19, .018, .03, x, z + .02], [y - .15, .03, .05, x, z + .015], [y - .06, .036, .052, x, z], [y + .03, .03, .034, x, z]], 7), id, SKIN], [ball(.02, 1, 2.1, 1, x * .965, y - .06, z + .05), id, SKIN]); }
function arms(parts, w, sleeve) {                   // w: thickness; sleeve 1: wide kimono sleeves
  [-1, 1].forEach(function (sd, i) {
    var id = 5 + i * 2, a = sd * .315, b = sd * .35, c = sd * .355;
    parts.push([loft([[1.8, .02, .02, b, 0], [1.84, .058 * w, .064 * w, b, 0], [2.02, .066 * w, .074 * w, (a + b) / 2, 0], [2.2, .074 * w, .088 * w, a, 0], [2.3, .07 * w, .088 * w, a * .97, 0], [2.37, .045 * w, .06 * w, a * .9, 0], [2.4, .01, .01, a * .82, 0]], 9), id, TOP]);
    parts.push([loft(sleeve ? [[1.5, .085, .18, c, -.03], [1.52, .09, .19, c, -.03], [1.72, .085, .14, b, -.01], [1.86, .062, .07, b, 0], [1.91, .02, .02, b, 0]] : [[1.45, .038 * w, .043 * w, c, .01], [1.49, .043 * w, .048 * w, c, .01], [1.7, .055 * w, .06 * w, b, 0], [1.86, .058 * w, .063 * w, b, 0], [1.91, .02, .02, b, 0]], 9), id + 1, TOP]);
    hand(parts, c, 1.42, .01, id + 1);
  });
}
// face with jaw, cheeks, nose, ears, eyes and mouth; hair by style: 0 short, 1 long, 2 bob, 3 bun, 4 shaved sides with topknot, 5 helmet
function head(parts, style) { var own = []; headParts(own, style); own.forEach(function (q, k) { parts.push(k ? [q[0].translate(0, -.055, .008), q[1], q[2]] : q); }); }
function headParts(parts, style) {
  parts.push([loft([[2.36, .1, .095, 0, -.02], [2.46, .068, .072, 0, -.015], [2.6, .066, .075, 0, -.01]], 9), 0, SKIN]);
  parts.push([loft([[2.545, .03, .03, 0, .075], [2.56, .06, .06, 0, .06], [2.6, .094, .108, 0, .035], [2.67, .118, .146, 0, .014], [2.74, .128, .16, 0, .003], [2.81, .132, .166, 0, -.004], [2.88, .126, .16, 0, -.012], [2.94, .098, .125, 0, -.02], [2.975, .03, .04, 0, -.02]], 14), 0, SKIN]);
  parts.push([loft([[2.675, .022, .02, 0, .158], [2.69, .024, .034, 0, .158], [2.73, .014, .022, 0, .158], [2.775, .008, .008, 0, .158]], 6), 0, SKIN]);
  [-1, 1].forEach(function (sd) {
    parts.push([ball(.03, .5, 1.25, .8, sd * .134, 2.73, -.005), 0, SKIN], [ball(.0125, 1.45, .62, .5, sd * .049, 2.762, .1505), 0, PALE], [ball(.0085, 1.05, .95, .6, sd * .049, 2.762, .1555), 0, DARK], [ball(.026, 1.2, .22, .4, sd * .052, 2.8, .15), 0, HAIR]);
  });
  parts.push([ball(.03, 1.05, .28, .5, 0, 2.638, .14), 0, LIP]);
  if (style === 5) {
    parts.push([loft([[2.8, .165, .2, 0, -.015], [2.83, .172, .21, 0, -.015], [2.92, .155, .195, 0, -.02], [3, .1, .13, 0, -.025], [3.03, .03, .04, 0, -.025]], 14), 0, EXTRA], [rod([-.15, 2.8, 0], [0, 2.55, .06], .009), 0, DARK], [rod([.15, 2.8, 0], [0, 2.55, .06], .009), 0, DARK],
      [loft([[2.62, .1, .06, 0, -.11], [2.8, .14, .1, 0, -.085]], 10), 0, HAIR]);
    return;
  }
  // the cap of hair sits back from the forehead and comes down behind the ears
  parts.push([loft([[2.63, .085, .05, 0, -.1], [2.7, .13, .1, 0, -.075], [2.78, .146, .13, 0, -.055], [2.84, .15, .165, 0, -.03], [2.9, .143, .178, 0, -.02], [2.96, .112, .145, 0, -.024], [3.005, .06, .08, 0, -.025], [3.015, .01, .01, 0, -.025]], 14), 0, HAIR]);
  if (style < 3) for (var i = -2; i < 3; i++) parts.push([ball(.05, .75, 1.05, .5, i * .046, 2.862 - Math.abs(i) * .012 + (i % 2 ? .008 : 0), .142 - Math.abs(i) * .014), 0, HAIR]);        // fringe
  if (style === 1) parts.push([loft([[2.18, .1, .022, 0, -.185], [2.24, .135, .035, 0, -.175], [2.45, .148, .055, 0, -.145], [2.65, .15, .085, 0, -.105], [2.82, .148, .1, 0, -.07]], 12), 0, HAIR],
    [loft([[2.42, .012, .03, -.128, .03], [2.6, .024, .05, -.137, .035], [2.84, .024, .06, -.125, .045]], 6), 0, HAIR], [loft([[2.42, .012, .03, .128, .03], [2.6, .024, .05, .137, .035], [2.84, .024, .06, .125, .045]], 6), 0, HAIR]);
  if (style === 2) parts.push([loft([[2.55, .13, .09, 0, -.07], [2.57, .158, .115, 0, -.065], [2.72, .163, .13, 0, -.055], [2.86, .15, .14, 0, -.045]], 12), 0, HAIR]);
  if (style === 3) parts.push([ball(.075, 1.1, .9, 1, 0, 2.98, -.15, true), 0, HAIR], [rod([-.13, 3, -.15], [.13, 2.96, -.15], .009), 0, LIP]);
  if (style === 4) parts.push([rod([0, 3.02, -.12], [0, 3.05, .04], .028, .02), 0, HAIR]);
}
function manParts() {                               // open jacket over a pale shirt, trousers, backpack
  var p = []; legs(p, HIP_Y, 0, BOTTOM, 1); arms(p, 1.18); head(p, 0);
  p.push([loft([[1.4, .255, .175], [1.42, .262, .185], [1.65, .25, .17], [1.9, .272, .175], [2.12, .312, .19, 0, .005], [2.28, .33, .165], [2.37, .27, .135, 0, -.01], [2.43, .13, .1, 0, -.015], [2.46, .09, .08, 0, -.015]], 14), 0, TOP]);
  p.push([loft([[1.45, .06, .02, 0, .168], [1.9, .066, .02, 0, .165], [2.15, .072, .02, 0, .181], [2.34, .062, .03, 0, .13], [2.42, .04, .04, 0, .07]], 6), 0, PALE], [new TorusGeometry(.095, .03, 5, 12).rotateX(Math.PI / 2 - .25).translate(0, 2.43, -.01), 0, TOP]);
  p.push([loft([[1.72, .14, .05, 0, -.24], [1.76, .175, .1, 0, -.25], [2.1, .178, .115, 0, -.255], [2.28, .15, .09, 0, -.235], [2.34, .07, .04, 0, -.21]], 10), 0, EXTRA], [loft([[1.8, .13, .02, 0, -.355], [1.84, .14, .045, 0, -.355], [2, .14, .045, 0, -.36], [2.03, .12, .02, 0, -.355]], 8), 0, DARK]);
  [-1, 1].forEach(function (sd) { p.push([rod([sd * .17, 2.36, -.13], [sd * .19, 2.33, .13], .024), 0, EXTRA], [rod([sd * .19, 2.33, .13], [sd * .21, 1.85, .155], .02), 0, EXTRA]); });
  return p;
}
function suitParts() {                              // business suit, white shirt, tie, briefcase
  var p = []; legs(p, HIP_Y, 0, BOTTOM, 1); arms(p, 1.12); head(p, 0);
  p.push([loft([[1.3, .262, .18], [1.32, .268, .188], [1.6, .25, .172], [1.85, .245, .16], [2.12, .31, .185, 0, .005], [2.29, .342, .16], [2.36, .3, .13, 0, -.01], [2.43, .12, .095, 0, -.015], [2.45, .09, .08, 0, -.015]], 14), 0, BOTTOM]);
  p.push([loft([[1.88, .008, .015, 0, .152], [2.1, .05, .02, 0, .176], [2.3, .078, .025, 0, .142], [2.42, .065, .05, 0, .06]], 6), 0, PALE], [loft([[1.9, .012, .01, 0, .172], [1.95, .026, .012, 0, .176], [2.2, .02, .012, 0, .188], [2.34, .014, .012, 0, .148]], 5), 0, LIP], [new TorusGeometry(.078, .022, 5, 12).rotateX(Math.PI / 2 - .2).translate(0, 2.46, -.005), 0, PALE]);
  [-1, 1].forEach(function (sd) { p.push([rod([sd * .09, 2.38, .1], [sd * .03, 1.92, .172], .02, .03), 0, BOTTOM], [ball(.012, 1, 1, .6, 0, 1.6 + sd * .1, .182), 0, DARK]); });
  p.push([block(.1, .38, .56, .36, 1, .02), 8, EXTRA], [rod([.36, 1.2, -.08], [.36, 1.2, .12], .02), 8, DARK]);
  return p.map(function (q) { return q[1] >= 5 && q[1] <= 8 && q[2] === TOP ? [q[0], q[1], BOTTOM] : q; });
}
function womanParts() {                             // belted coat to the knee, long hair, shoulder bag
  var p = []; legs(p, HIP_Y, 0, SKIN, 0, TOP); arms(p, 1); head(p, 1);
  p.push([loft([[.88, .27, .215], [.9, .285, .228], [1.2, .262, .2], [1.5, .243, .18], [1.75, .188, .14], [1.95, .22, .155], [2.1, .245, .185, 0, .015], [2.26, .285, .15], [2.35, .235, .125, 0, -.01], [2.42, .11, .09, 0, -.015], [2.45, .08, .075, 0, -.015]], 14), 0, TOP]);
  p.push([loft([[1.7, .2, .152], [1.72, .206, .158], [1.79, .206, .158], [1.81, .2, .152]], 14), 0, EXTRA], [new TorusGeometry(.1, .034, 5, 12).rotateX(Math.PI / 2 - .3).translate(0, 2.42, 0), 0, BOTTOM], [loft([[2, .035, .03, .05, .2], [2.2, .045, .035, .04, .185], [2.4, .05, .04, .03, .1]], 6), 0, BOTTOM]);        // belt, scarf
  p.push([loft([[1.3, .05, .19, .33, .02], [1.33, .065, .21, .33, .02], [1.55, .06, .19, .325, .02], [1.6, .03, .16, .32, .02]], 9), 0, EXTRA], [rod([.32, 1.58, .13], [.2, 2.38, .03], .014), 0, EXTRA], [rod([.32, 1.58, -.1], [.2, 2.38, -.06], .014), 0, EXTRA]);
  return p;
}
function sweaterParts() {                           // loose sweater, trousers, bob, tote bag in the hand
  var p = []; legs(p, HIP_Y, 0, BOTTOM, 1); arms(p, 1.1); head(p, 2);
  p.push([loft([[1.42, .225, .165], [1.44, .25, .185], [1.6, .25, .185], [1.9, .235, .172], [2.1, .262, .19, 0, .012], [2.27, .295, .155], [2.36, .235, .13, 0, -.01], [2.42, .11, .09, 0, -.015], [2.48, .088, .084, 0, -.012]], 14), 0, TOP]);
  p.push([block(.09, .42, .42, -.37, .92, .02), 6, PALE], [rod([-.37, 1.12, -.12], [-.36, 1.3, 0], .012), 6, PALE], [rod([-.37, 1.12, .16], [-.36, 1.3, .03], .012), 6, PALE]);
  return p;
}
function villagerParts(kind) {                      // kimono and sandals. 0: straw hat, 1: carrying pole with baskets, 2: woman with apron and a cloth bundle
  var p = [], wide = kind === 2 ? .94 : 1; legs(p, HIP_Y, 0, SKIN, 0, TOP); arms(p, 1.12, 1); head(p, kind === 2 ? 3 : 4);
  var hem = kind === 2 ? .3 : .55;
  p.push([loft([[hem, .2, .19], [hem + .02, .215, .2], [1, .232, .2], [1.45, .248 * wide, .19], [1.75, .225 * wide, .165], [2, .262 * wide, .18], [2.26, .325 * wide, .165], [2.36, .26 * wide, .135, 0, -.01], [2.43, .12, .1, 0, -.02]], 14), 0, TOP]);
  p.push([loft([[1.6, .24, .182], [1.62, .25, .19], [kind === 2 ? 1.92 : 1.76, .24, .185], [kind === 2 ? 1.94 : 1.78, .22, .17]], 14), 0, BOTTOM], [ball(.09, 1.3, .8, .7, 0, 1.76, -.21), 0, BOTTOM]);          // sash and its knot
  p.push([rod([-.1, 2.43, .06], [-.045, 2.26, .172], .022), 0, PALE], [rod([-.045, 2.26, .172], [.07, 1.97, .186], .022, .018), 0, PALE], [rod([.1, 2.43, .06], [.045, 2.26, .168], .022), 0, PALE], [rod([.045, 2.26, .168], [0, 2.14, .182], .02), 0, PALE]);                                                                                  // crossed collar
  if (kind === 0) p.push([new ConeGeometry(.5, .27, 18, 2, true).translate(0, 2.98, 0), 0, STRAW], [rod([-.14, 2.95, .02], [0, 2.55, .08], .008), 0, DARK], [rod([.14, 2.95, .02], [0, 2.55, .08], .008), 0, DARK]);
  if (kind === 1) {
    p.push([loft([[2.83, .15, .18, 0, -.018], [2.88, .152, .182, 0, -.018], [2.9, .145, .175, 0, -.018]], 12).translate(0, -.055, .008), 0, PALE], [rod([.24, 2.47, -1.6], [.24, 2.47, 1.6], .035), 0, STRAW]);
    [-1.5, 1.5].forEach(function (z) {
      p.push([loft([[.72, .24, .24, .24, z], [.75, .27, .27, .24, z], [1.02, .35, .35, .24, z], [1.06, .37, .37, .24, z], [1.08, .33, .33, .24, z]], 12), 0, STRAW]);
      for (var i = 0; i < 6; i++) p.push([ball(.11, 1, .9, 1, .24 + Math.sin(i * 1.05) * .19, 1.1, z + Math.cos(i * 1.05) * .19), 0, i % 2 ? LIP : EXTRA]);
      [[.55, 0], [-.07, 0], [.24, .3], [.24, -.3]].forEach(function (c) { p.push([rod([.24, 2.45, z], [c[0], 1.05, z + c[1]], .009), 0, STRAW]); });
    });
  }
  if (kind === 2) p.push([loft([[.62, .15, .02, 0, .2], [.64, .17, .03, 0, .2], [1.3, .17, .03, 0, .197], [1.62, .15, .03, 0, .175]], 8), 0, PALE], [ball(.24, 1.05, .8, .7, 0, 2.1, -.3, true), 0, EXTRA], [rod([-.2, 2.2, -.22], [.12, 2.3, .15], .025), 0, EXTRA]);
  return p;
}
var SEAT = [1.78, -.45];
function wheel(p, z, id) {
  p.push([new TorusGeometry(WHEEL - .035, .036, 7, 28).rotateY(Math.PI / 2).translate(0, WHEEL, z), id, DARK], [new TorusGeometry(WHEEL - .08, .018, 5, 28).rotateY(Math.PI / 2).translate(0, WHEEL, z), id, METAL], [rod([-.07, WHEEL, z], [.07, WHEEL, z], .045, .045, 8), id, METAL], [block(.03, .05, .1, 0, WHEEL + .34, z), id, LAMP]);
  for (var k = 0; k < 14; k++) { var a = k / 14 * Math.PI * 2; p.push([rod([k % 2 ? .04 : -.04, WHEEL, z], [0, WHEEL + Math.sin(a) * .5, z + Math.cos(a) * .5], .006, .006, 3), id, METAL]); }
}
function riderParts(woman) {                        // a town bicycle: mudguards, chain guard, rack, front basket, lamp, bell
  var p = [], up = [], i;
  wheel(p, -.95, 9); wheel(p, .95, 10);
  [[-.95, 1.05, 2.3], [.95, .7, 1.75]].forEach(function (m) { p.push([new TorusGeometry(WHEEL + .035, .035, 4, 16, m[2]).rotateY(-Math.PI / 2).rotateX(-m[1] + .55).translate(0, WHEEL, m[0]), 0, EXTRA]); });
  [[[0, .6, .05], [0, 1.5, -.37], .04], [[0, .6, .05], [0, 1.22, .72], .046], [[0, 1.1, -.18], [0, 1.45, .66], .036], [[0, 1.68, .6], [0, 1.12, .76], .048]].forEach(function (r) { p.push([rod(r[0], r[1], r[2], 0, 8), 0, EXTRA]); });
  [-1, 1].forEach(function (sd) {
    p.push([rod([sd * .03, 1.35, -.32], [sd * .07, WHEEL, -.95], .018), 0, EXTRA], [rod([sd * .04, .6, .05], [sd * .07, WHEEL, -.95], .022), 0, EXTRA], [rod([sd * .05, 1.12, .76], [sd * .07, WHEEL, .95], .026), 0, EXTRA],
      [rod([0, 1.84, .56], [sd * .24, 1.9, .56], .02), 0, METAL], [rod([sd * .24, 1.9, .56], [sd * .33, 1.88, .3], .02), 0, METAL], [rod([sd * .3, 1.885, .39], [sd * .335, 1.875, .26], .032), 0, DARK], [rod([sd * .29, 1.86, .47], [sd * .32, 1.83, .32], .01), 0, METAL],
      [rod([sd * .15, 1.24, -1.25], [sd * .15, 1.24, -.55], .016), 0, METAL], [rod([sd * .13, 1.24, -1.1], [sd * .08, WHEEL, -.95], .012), 0, METAL],
      [rod([sd * .1, .6, .05], [sd * .13, .6 - sd * .3, .05], .024), 11, METAL], [block(.13, .035, .15, sd * .2, .6 - sd * .3, .05), 11, DARK]);
  });
  p.push([rod([0, 1.4, -.34], [0, 1.66, -.41], .025), 0, METAL], [rod([0, 1.6, .62], [0, 1.86, .56], .026), 0, METAL], [loft([[1.62, .04, .12, 0, -.4], [1.66, .115, .19, 0, -.47], [1.71, .12, .2, 0, -.48], [1.735, .05, .12, 0, -.46]], 10), 0, DARK], [rod([0, 1.665, -.4], [0, 1.69, -.14], .035, .02), 0, DARK]);
  p.push([block(.045, .15, 1, .075, .62, -.42), 0, EXTRA], [new CylinderGeometry(.13, .13, .02, 14).rotateZ(Math.PI / 2).translate(.06, .6, .05), 11, METAL], [ball(.07, 1, 1, .9, 0, 1.2, .9), 0, LAMP], [block(.09, .06, .04, 0, 1.17, -1.27), 0, LIP], [rod([-.08, .52, -.85], [-.3, .33, -1.05], .016), 0, METAL]);
  for (i = 0; i < 4; i++) {                         // wire basket
    var y = 1.36 + i * .14, w = .2 + i * .022, d = .15 + i * .02, c = 1;
    [[[-w, y, c - d], [w, y, c - d]], [[-w, y, c + d], [w, y, c + d]], [[-w, y, c - d], [-w, y, c + d]], [[w, y, c - d], [w, y, c + d]]].forEach(function (e) { p.push([rod(e[0], e[1], .01, .01, 4), 0, METAL]); });
  }
  for (i = 0; i < 7; i++) { var u = -1 + i / 3; [[-1], [1]].forEach(function (e) { p.push([rod([u * .2, 1.36, 1 + e[0] * .15], [u * .266, 1.78, 1 + e[0] * .21], .008, .008, 4), 0, METAL]); }); }
  p.push([block(.38, .02, .28, 0, 1.36, 1), 0, METAL], [block(.26, .3, .2, .02, 1.56, 1), 0, woman ? PALE : EXTRA]);
  legs(p, SEAT[0], SEAT[1], BOTTOM, 1);
  up.push([loft([[1.38, .22, .18], [1.45, .25, .2], [1.65, .235, .168], [1.9, .25, .17], [2.12, woman ? .265 : .305, .188, 0, .005], [2.28, woman ? .29 : .33, .16], [2.36, .25, .132, 0, -.01], [2.43, .12, .1, 0, -.015], [2.46, .09, .08, 0, -.015]], 14), 0, TOP]);
  var top = []; head(top, woman ? 1 : 5);
  top.forEach(function (q, k) { if (k) q[0].translate(0, -2.45, 0).rotateX(-.17).translate(0, 2.45, 0); up.push(q); });
  if (!woman) up.push([loft([[1.8, .15, .07, 0, -.24], [2.1, .17, .1, 0, -.25], [2.28, .13, .07, 0, -.22]], 9), 0, DARK]);
  up.forEach(function (q) { p.push([q[0].translate(0, -HIP_Y, 0).rotateX(.24).translate(0, SEAT[0], SEAT[1]), q[1], q[2]]); });
  [-1, 1].forEach(function (sd) {
    var sh = [sd * .33, 2.5, -.27], el = [sd * .4, 2.13, .02], wr = [sd * .325, 1.93, .27];
    p.push([ball(.1, 1, 1, 1, sh[0], sh[1], sh[2], true), 0, TOP], [rod(sh, el, .092, .072, 8), 0, TOP], [ball(.074, 1, 1, 1, el[0], el[1], el[2]), 0, TOP], [rod(el, wr, .07, .048, 8), 0, TOP], [ball(.05, .9, .75, 1.35, sd * .32, 1.905, .33), 0, SKIN]);
  });
  return p;
}
// ---- the pose, computed per vertex. d is 1 for points and 0 for directions, so normals bend with the limbs
var POSE = [
  "attribute vec2 part; attribute vec3 cTop, cBottom, cHair; attribute vec4 anim; varying vec3 vCol, vRest; varying vec3 vInfo;",
  "vec3 rx(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); }",
  "vec3 ry(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s); }",
  "vec3 about(vec3 p, vec3 o, float a, float d) { return rx(p - o * d, a) + o * d; }",
  "vec3 pose(vec3 p, float d) {",
  "  int L = int(part.x + .5); float right = (L == 3 || L == 4 || L == 7 || L == 8 || L == 13) ? 3.14159 : 0.0; bool foot = L == 12 || L == 13;",
  "  const float A = .73, B = .70;",
  "  #ifdef RIDER",
  "    vec3 hip = vec3(0.0, 1.78, -.45), crank = vec3(0.0, .6, .05);",
  "    if (L == 9) return about(p, vec3(0.0, .59, -.95), anim.z, d); if (L == 10) return about(p, vec3(0.0, .59, .95), anim.z, d); if (L == 11) return about(p, crank, anim.x, d);",
  "    if (foot || (L >= 1 && L <= 4)) {",                                                         // two-bone leg that keeps the foot on its pedal
  "      float a = anim.x + right; vec2 ankle = vec2(.6 + .3 * cos(a) + .14, .05 + .3 * sin(a) - .1), v = ankle - hip.yz; float dist = clamp(length(v), .2, 1.425);",
  "      if (foot) { vec3 rest = vec3(0.0, hip.y - A - B, hip.z); return rx(p - rest * d, .1 + .22 * sin(a + .6)) + vec3(0.0, ankle) * d; }",
  "      float lift = acos(clamp((A * A + dist * dist - B * B) / (2.0 * A * dist), -1.0, 1.0)), bendK = 3.14159 - acos(clamp((A * A + B * B - dist * dist) / (2.0 * A * B), -1.0, 1.0));",
  "      if (L == 2 || L == 4) p = about(p, vec3(0.0, hip.y - A, hip.z), bendK, d);",
  "      return about(p, hip, -(atan(v.y, -v.x) + lift), d);",
  "    }",
  "    p.x += d * .02 * sin(anim.x) * smoothstep(1.9, 2.6, p.y) * step(p.z, .25);",                // shoulders rock a little with the pedals
  "    return p;",
  "  #else",
  "    float ph = anim.x + right, amp = anim.y, go = amp / .44, sn = sin(ph);",
  "    float twist = -.2 * go * sin(anim.x);",                                                     // shoulders turn against the hips
  "    if (foot || (L >= 1 && L <= 4)) {",
  "      if (foot) p = about(p, vec3(0.0, .12, 0.0), go * (.5 * pow(max(0.0, -sn), 2.0) - .3 * pow(max(0.0, sn), 2.0)), d);",
  "      if (foot || L == 2 || L == 4) p = about(p, vec3(0.0, 1.55 - A, 0.0), .05 + go * (.14 * max(0.0, -sn) + .95 * pow(max(0.0, cos(ph + .3)), 1.7)), d);",
  "      p = about(p, vec3(0.0, 1.55, 0.0), -amp * sn, d);",
  "    } else if (L >= 5) {",
  "      if (L == 6 || L == 8) p = about(p, vec3(0.0, 1.86, 0.0), -(.2 + go * (.2 - .22 * sn)), d);",
  "      p = ry(about(p, vec3(0.0, 2.3, 0.0), .03 + amp * .75 * sn, d), twist);",
  "    } else {",
  "      float w = d > .5 ? p.y : position.y; p = ry(p, twist * smoothstep(1.5, 2.25, w) * (1.0 - smoothstep(2.42, 2.56, w)) + .08 * go * sin(anim.x) * (1.0 - smoothstep(1.3, 1.7, w)));",
  "      p = about(p, vec3(0.0, 1.5, 0.0), .02 + amp * .08, d);",
  "      #ifdef ROBE",
  "        p.z += d * go * .09 * sin(anim.x * 2.0) * (1.0 - smoothstep(.5, 1.3, w)); p.x *= 1.0 + d * go * .1 * abs(sin(anim.x)) * (1.0 - smoothstep(.5, 1.3, w)); p.z *= 1.0 + d * go * .75 * abs(sin(anim.x)) * (1.0 - smoothstep(.45, 1.5, w));",     // cloth gives way to the stride
  "      #endif",
  "    }",
  "    p.y += d * go * .022 * (cos(2.0 * anim.x) - 1.0); p.x += d * go * .03 * cos(anim.x);",      // rise and fall, weight over the standing leg
  "    return p;",
  "  #endif",
  "}"
].join("\n");
var COLOUR = [
  "vec3 skin = mix(vec3(.74, .48, .34), vec3(.5, .29, .18), anim.w * anim.w);",
  "vec3 pal[12] = vec3[12](skin, cTop, cBottom, cHair, mix(vec3(.03), vec3(.16, .08, .04), step(.6, anim.w)), cBottom.brg * .5 + cTop * .35 + .02, vec3(.8), vec3(.36, .37, .38), vec3(.5, .37, .17), vec3(.74, .72, .67), vec3(.02), vec3(.42, .1, .08));",
  "vCol = pal[int(part.y + .5)]; vRest = position; vInfo = vec3(part.y, anim.w, part.x);"
].join("\n");
var CLOTH = [                                       // folds, seams, simple woven patterns and soft shading in the creases
  "{ float sl = vInfo.x, seed = vInfo.y; vec3 q = vRest; float ang = atan(q.x, q.z + .001);",
  "  if (sl > .5 && sl < 2.5) {",
  "    float fold = vn(vec2(ang * 2.6 + seed * 9.0, q.y * 2.3)) * .6 + vn(vec2(q.x * 16.0 + seed * 5.0, q.y * 7.0 + q.z * 5.0)) * .4; diffuseColor.rgb *= .72 + .5 * fold;",
  "    #ifdef ROBE",
  "      if (sl < 1.5) { float m = seed < .3 ? step(.72, fract(q.x * 13.0)) : seed < .5 ? step(.5, fract(q.x * 9.0)) * step(.5, fract(q.y * 9.0)) : seed < .7 ? 1.0 - smoothstep(.12, .2, length(fract(vec2(q.x * 8.0 + floor(q.y * 8.0) * .5, q.y * 8.0)) - .5)) : 0.0; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.7 + .06, m * .55); }",
  "    #else",
  "      if (sl < 1.5 && vInfo.z < .5 && q.z > 0.0) diffuseColor.rgb *= 1.0 - .45 * (1.0 - smoothstep(.006, .016, abs(abs(q.x) - .075))) * step(q.y, 2.3);",
  "    #endif",
  "    if (sl > 1.5) diffuseColor.rgb *= .8 + .3 * smoothstep(0.0, .12, abs(q.x));",               // darker between the legs
  "  }",
  "  if (sl > 2.5 && sl < 3.5) diffuseColor.rgb *= .6 + .9 * vn(vec2(ang * 14.0, q.y * 2.0));",    // strands
  "  if (sl < .5) diffuseColor.rgb *= vec3(1.0, .95, .93) * (.93 + .1 * smoothstep(2.55, 2.75, q.y));",
  "  if (sl > 7.5 && sl < 8.5) diffuseColor.rgb *= .7 + .5 * step(.5, fract(length(q.xz) * 14.0 + q.y * 9.0));",
  "}"
].join("\n");
var lampOn = { value: 0 };
function figureMaterial(kind) {                     // "RIDER", "ROBE" or "" (modern walker)
  var m = new MeshLambertMaterial({ side: DoubleSide });
  if (kind) { m.defines = {}; m.defines[kind] = 1; }
  m.customProgramCacheKey = function () { return "figure" + kind; };
  m.onBeforeCompile = function (sh) {
    sh.uniforms.lampOn = lampOn;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + POSE)
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal = pose(normal, 0.0);\n" + COLOUR).replace("#include <begin_vertex>", "vec3 transformed = pose(position, 1.0);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vCol, vRest, vInfo; uniform float lampOn;\nfloat vh(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }\nfloat vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(vh(i), vh(i + vec2(1, 0)), f.x), mix(vh(i + vec2(0, 1)), vh(i + vec2(1, 1)), f.x), f.y); }")
      .replace("#include <color_fragment>", "diffuseColor.rgb *= vCol;\n" + CLOTH).replace("#include <emissivemap_fragment>", "if (vInfo.x > 5.5 && vInfo.x < 6.5) totalEmissiveRadiance += lampOn * vec3(1.0, .93, .75);");
  };
  return m;
}

/* ---------------- crowd ---------------- */
export function createPeople(ctx) {
  var scene = ctx.scene, hash = ctx.hash, WAYS = ctx.ways, doors = ctx.doors, TOWN_AT = ctx.townAt, CITY_AT = ctx.cityAt;
  var count = 0, seed = 0, visit = 2, still = new Object3D(), agents = [], riders = [], clock = 0;
  function rand() { seed++; return hash(seed % 9973, 777 + Math.floor(seed / 9973)); }
  var KIMONO = [0x2c3a5c, 0x5a3a2e, 0x4c5a44, 0x6d4a5a, 0x3d3f45, 0x8a5a3a], SASH = [0xb08a4a, 0x7c2f2b, 0xd0c8b4, 0x2f3b38];
  var COATS = [0x23262e, 0x3b4658, 0x8d8a82, 0x5b2f2c, 0xc9c2b2, 0x2f4a42, 0x7a5a3c, 0xb9474a, 0x41618c, 0xe4e0d6], TROUSERS = [0x1c1f27, 0x2e3a52, 0x4a4540, 0x6c675d, 0x24282a], LOCKS = [0x14100e, 0x1d1613, 0x17120f, 0x3a261a, 0x5a3a22, 0x8d8a86];
  function crowd(parts, n, kind, tops, bottoms) {
    var rider = kind === "RIDER", geo = merge(parts), mesh = new InstancedMesh(geo, figureMaterial(kind), n), c = new Color(), cols = [[], [], []], i;
    for (i = 0; i < n; i++) [tops, bottoms, LOCKS].forEach(function (list, k) { c.set(list[Math.floor(rand() * list.length)]).multiplyScalar(.8 + .4 * rand()); cols[k].push(c.r, c.g, c.b); });
    ["cTop", "cBottom", "cHair"].forEach(function (name, k) { geo.setAttribute(name, new InstancedBufferAttribute(new Float32Array(cols[k]), 3)); });
    var anim = new InstancedBufferAttribute(new Float32Array(n * 4), 4); anim.setUsage(DynamicDrawUsage); geo.setAttribute("anim", anim);
    for (i = 0; i < n; i++) anim.setW(i, rand());
    mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.frustumCulled = false; mesh.receiveShadow = true; scene.add(mesh);
    for (i = 0; i < n; i++) {
      var a = { mesh: mesh, i: i, id: count++, on: false, x: 0, z: 0, dir: 1, side: 1, spot: 0, cruise: 0, speed: 0, phase: rand() * 6, yaw: 0, size: .9 + rand() * .12, wide: .93 + rand() * .17, y: 0, pause: 0, state: "walk", door: null, cross: null };
      if (rider) riders.push(a); else { a.old = tops === KIMONO; agents.push(a); }
    }
  }
  crowd(villagerParts(0), 11, "ROBE", KIMONO, SASH); crowd(villagerParts(1), 6, "ROBE", KIMONO, SASH); crowd(villagerParts(2), 9, "ROBE", KIMONO, SASH);
  crowd(manParts(), 17, "", COATS, TROUSERS); crowd(suitParts(), 14, "", COATS, [0x1b1e27, 0x232a3a, 0x33343a, 0x3b3530]); crowd(womanParts(), 14, "", COATS, COATS); crowd(sweaterParts(), 13, "", COATS, TROUSERS);
  crowd(riderParts(false), 6, "RIDER", COATS, TROUSERS); crowd(riderParts(true), 6, "RIDER", COATS, TROUSERS);
  agents.sort(function (a, b) { return hash(a.id, 51) - hash(b.id, 51); });

  // soft shadows on the ground, stretched away from the sun: far cheaper than drawing every figure into the shadow map
  var shade = document.createElement("canvas"); shade.width = 32; shade.height = 64;
  (function (g) {
    for (var i = 0; i < 26; i++) { var y = 60 - i * 2.1, r = 7 + i * .16, grad = g.createRadialGradient(16, y, 0, 16, y, r); grad.addColorStop(0, "rgba(0,0,0," + .26 * (1 - i / 27) + ")"); grad.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = grad; g.fillRect(0, 0, 32, 64); }
  })(shade.getContext("2d"));
  var shadows = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -.5), new MeshBasicMaterial({ map: new CanvasTexture(shade), transparent: true, depthWrite: false, opacity: .5 }), count);
  shadows.frustumCulled = false; shadows.renderOrder = 1; scene.add(shadows);
  var sunYaw = 0, sunLen = 1;

  function between(a, b, v) { return Math.min(b, Math.max(a, v)); }
  function wantOld(t) { return t < 3 ? 0 : t < TOWN_AT + 4 ? 13 : t < CITY_AT + 1 ? 22 : 0; }
  function doorway(a) { return a.door && (a.state === "out" || a.state === "home") ? a.door : null; }
  function wantNew(t) { return Math.round(between(0, 58, (t - CITY_AT - 6) * 4)); }
  function paved(z) { return z > ctx.paveFront(); }
  function laneX(a, t) {                            // where this person likes to walk: anywhere on the track, later on the pavement, keeping left
    if (t > CITY_AT - 8) return a.side * (a.dir < 0 === a.side < 0 ? 15.35 : 16.3);
    return a.side * (1.6 + a.spot * (t > TOWN_AT + 6 ? 11 : 6.5));
  }
  function choose(a) {                              // a fresh walk
    a.dir = rand() < .5 ? -1 : 1; a.side = rand() < .5 ? -1 : 1; a.spot = rand(); a.cruise = (a.old ? 1.9 : 2.2) + rand() * .8; a.cross = null; a.state = "walk"; plan(a);
  }
  function plan(a) { a.cross = !a.old && rand() < .4 ? [-85.4, -90.6, -96, -101.2][Math.floor(rand() * 4)] + (rand() - .5) : null; }
  var route = createRoutes({ houses: ctx.houses, townAt: TOWN_AT, cityAt: CITY_AT });
  function openDoors(t, side) {                     // doors nobody else is using: two people never share a doorway
    var used = agents.filter(function (a) { return a.on && a.door; }).map(function (a) { return a.door; });
    return doors().filter(function (d) { return used.indexOf(d) < 0 && d.from < t && d.to > t + 2 && d.z < -44 && (!side || d.x * side > 0) && route(d, t); });
  }
  function enter(a, t) {                            // step out of a door
    var list = openDoors(t); if (!list.length) return;
    var front = list.filter(function (d) { return Math.abs(d.x) < 34; }); if (front.length && rand() < .6) list = front;      // more life where it can be seen
    choose(a); a.door = list[Math.floor(rand() * list.length)]; a.route = route(a.door, t); a.clear = false; a.leg = 0; a.side = a.door.x > 0 ? 1 : -1; a.x = a.door.inside; a.z = a.door.z; a.y = a.door.level(a.x); a.yaw = -a.side * Math.PI / 2; a.state = "out"; a.speed = 0; a.on = true;
  }
  function settle(t) {                              // after a jump in time: put everyone straight where they would be
    var nOld = wantOld(t), nNew = wantNew(t);
    agents.forEach(function (a) {
      a.on = a.old ? nOld-- > 0 : nNew-- > 0; if (!a.on) return;
      choose(a); a.z = NEAR - 12 - Math.pow(rand(), 1.5) * 370; a.x = laneX(a, t); a.yaw = a.dir > 0 ? 0 : Math.PI; a.speed = a.cruise; a.door = null; a.y = WAYS.height(a.x, a.z);
    });
    for (var k = 0; k < 30; k++) agents.forEach(function (a) { agents.forEach(function (b) { if (a.on && b.on && a.id < b.id && Math.abs(a.x - b.x) < 1 && Math.abs(a.z - b.z) < 1.8) a.z = between(FAR, NEAR, a.z - 2.2); }); });
    riders.forEach(function (r, i) {
      r.on = t > CITY_AT + 17; r.side = i % 2 ? 1 : -1; r.cruise = 5.5 + rand() * 2.5; r.speed = r.cruise; r.z = -40 - (i + rand() * .5) * 30; r.x = r.side * 9.85; r.yaw = r.side > 0 ? 0 : Math.PI;
    });
    draw();
  }
  function busyLane(z) {                            // is a bicycle about to reach this point of the crossing?
    return riders.some(function (r) { var ahead = (z - r.z) * r.side; return r.on && ahead > -2 && ahead < 13; });
  }
  function walk(a, dt, t) {
    var gx, gz, lx = laneX(a, t), slow = 1, side = 0;
    if (a.state === "out") {
      if (!a.clear) {                               // wait inside until the door has slid open, then step out
        gx = -a.side; gz = (a.door.z - a.z) * .8; a.door.call = .5; if (a.door.open < .8 && Math.abs(a.x) > Math.abs(a.door.x)) slow = 0;
        if (Math.abs(a.x) < Math.abs(a.door.x) - 1.1) a.clear = true;
      } else {
        var p = a.route[a.leg]; gx = p[0] - a.x; gz = p[1] - a.z;
        if (Math.hypot(gx, gz) < .5 && ++a.leg >= a.route.length) { a.state = "walk"; a.door = null; }
      }
    } else if (a.state === "home") {
      if (!a.turned) {                              // along the pavement to where the way to the door begins
        var off = a.route[a.route.length - 1][1] - a.z; gx = (lx - a.x) * .6; gz = off > 0 ? 1 : -1; if (Math.abs(off) < 1.5) slow = .55;
        if (Math.abs(off) < .3) { a.turned = true; a.leg = a.route.length - 1; }
      } else if (a.leg >= 0) { var q = a.route[a.leg]; gx = q[0] - a.x; gz = q[1] - a.z; if (Math.hypot(gx, gz) < .5) a.leg--; }
      else {
        var reach = Math.abs(a.door.x) - Math.abs(a.x); gx = a.side; gz = (a.door.z - a.z) * 1.4; a.door.call = .4; if (reach < 1.35 && reach > .3 && a.door.open < .8) slow = 0;
        if (Math.abs(a.x) >= Math.abs(a.door.inside) - .1) { a.on = false; a.door.call = 0; a.door = null; return; }
      }
      if (a.turned && a.leg < 1 && Math.abs(Math.abs(a.door.x) - Math.abs(a.x)) < 3.4 && Math.abs(a.door.z - a.z) < 2) a.door.call = .4;
    } else if (a.state === "look") {                // stop at a shop window for a while
      a.pause -= dt; gx = a.side; gz = 0; slow = Math.abs(a.x) < 16.55 ? .5 : 0; if (a.pause < 0) a.state = "walk";
    } else if (a.state === "wait") { gx = -a.side; gz = 0; slow = 0; if (ctx.mayWalk() && !busyLane(a.z)) { a.state = "cross"; a.side *= -1; a.cruise = Math.max(a.cruise, 2.7); } }
    else if (a.state === "cross") { gx = lx > a.x ? 1 : -1; gz = (a.cross - a.z) * .6; if (Math.abs(lx - a.x) < .5) { a.state = "walk"; a.cross = null; } }
    else {
      gx = (lx - a.x) * .55; gz = a.dir;
      if (a.cross !== null && t > CITY_AT + 6 && Math.abs(a.z - a.cross) < .4 && Math.abs(a.x - lx) < .8) a.state = "wait";
      if (!a.old && a.cross === null && a.z > -230 && a.z < -46 && t > CITY_AT + 10 && rand() < dt * .012 && (a.z > -80 || a.z < -108)) { a.state = "look"; a.pause = 3 + rand() * 5; }
      if (a.z < FAR && a.dir < 0 || a.z > NEAR && a.dir > 0) { a.dir *= -1; a.spot = rand(); plan(a); }
    }
    var n = Math.hypot(gx, gz) || 1; gx /= n; gz /= n;
    var hx = gx, hz = gz;
    for (var j = 0; j < agents.length; j++) {       // look ahead, drift aside, slow down behind others
      var b = agents[j]; if (b === a || !b.on) continue;
      var dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d > 3.6 || d < .001) continue;
      var ahead = (dx * gx + dz * gz) / d, turn = gx * dz - gz * dx; if (Math.abs(turn) < .05) turn = -.05;
      if (ahead > .3) { side = turn > 0 ? 1 : -1; var push = (1 - d / 3.6) * 1.1 * ahead; hx += gz * side * push; hz -= gx * side * push; if (d < 1.7 && ahead > .75) slow = Math.min(slow, between(.2, 1, (d - .9) / .8)); }
      if (d < .95) { var part = (.95 - d) * .5 / d; a.x -= dx * part; a.z -= dz * part; }
    }
    if (a.state === "wait" || a.state === "look" && Math.abs(a.x) >= 16.55) slow = 0;
    if (doorway(a) && Math.abs(a.x) > 17.4) { hx = gx; hz = gz; }          // nobody is pushed off line in a doorway
    n = Math.hypot(hx, hz) || 1; hx /= n; hz /= n;
    a.speed += (a.cruise * slow - a.speed) * Math.min(1, dt * 5);
    a.x += hx * a.speed * dt; a.z += hz * a.speed * dt; a.phase += a.speed * dt * Math.PI * 2 / ((a.old ? 2 : STRIDE) * a.size);
    if ((a.state === "walk" || a.state === "look") && t > CITY_AT && Math.abs(a.x) > WAYS.walk[0] && Math.abs(a.x) < 17.3) a.x = a.side * between(WAYS.walk[0] + .3, WAYS.walk[1] - .1, Math.abs(a.x));
    var door = doorway(a), floor = Math.max(WAYS.height(a.x, a.z), door ? door.level(a.x) : 0); a.y += (floor - a.y) * Math.min(1, dt * 11);        // up and down the doorstep
    var want = Math.atan2(hx, hz), diff = Math.atan2(Math.sin(want - a.yaw), Math.cos(want - a.yaw)); a.yaw += diff * Math.min(1, dt * 6);
  }
  function ride(r, dt, t) {
    if (!r.on) { if (t > CITY_AT + 17 && r.side < 0 && riders.every(function (o) { return !o.on || o.side > 0 || o.z < -44; })) { r.on = true; r.z = -22; r.x = -9.85; r.yaw = Math.PI; r.cruise = 5.5 + rand() * 2.5; r.speed = r.cruise; } else if (r.side > 0 && t > CITY_AT + 17) r.side = -1; return; }
    var gap = 99;
    riders.forEach(function (o) { var d = (o.z - r.z) * r.side; if (o !== r && o.on && o.side === r.side && d > 0) gap = Math.min(gap, d - 4.2); });
    agents.forEach(function (a) { if (a.on && a.state === "cross" && a.x * r.side > 6.5 && a.x * r.side < 13) { var d = (a.z - r.z) * r.side; if (d > 0) gap = Math.min(gap, d - 3); } });
    gap = Math.min(gap, ctx.bicycleRoom(r.side, r.z));
    var goal = r.cruise * between(0, 1, gap / 7); r.speed += (goal - r.speed) * Math.min(1, dt * (goal < r.speed ? 5 : 1.4));
    r.z += r.side * r.speed * dt; r.phase += r.speed * dt / WHEEL; r.x = r.side * (9.85 + Math.sin(r.phase * .11 + r.id) * .22);
    if (r.side < 0 && r.z < FAR) { r.side = 1; r.yaw = 0; } else if (r.side > 0 && r.z > -21) { r.on = false; r.side = -1; }
  }
  function sendHome(a, t) {
    if (!a) return false;
    var leaving = t > CITY_AT && a.old, near = !leaving && rand() < .55, door = openDoors(t, a.x).filter(function (d) {
      var way = route(d, t), z = way[way.length - 1][1]; return (leaving ? way.length < 3 : (z - a.z) * a.dir > 1) && (!near || Math.abs(d.x) < 34);
    }).map(function (d) { var way = route(d, t); return [Math.abs(way[way.length - 1][1] - a.z) + (leaving ? 0 : rand() * 25), d]; }).sort(function (p, q) { return p[0] - q[0]; }).map(function (e) { return e[1]; })[0];
    if (!door) return false;
    a.side = a.x > 0 ? 1 : -1; a.door = door; a.route = route(door, t); a.state = "home"; a.turned = false; if (t > CITY_AT && a.old) a.cruise = 3.2;
    return true;
  }
  function step(dt, t) {
    for (var left = dt; left > 0; left -= .05) {
      var h = Math.min(.05, left), nOld = 0, nNew = 0;
      clock += h; visit -= h; ctx.stepDoors(h);
      agents.forEach(function (a) { if (a.on) walk(a, h, t); if (a.on && a.state !== "home") { if (a.old) nOld++; else nNew++; } });
      riders.forEach(function (r) { ride(r, h, t); });
      if (visit < 0) {                              // ordinary comings and goings: someone goes in, and later somebody else comes out
        visit = t > CITY_AT ? 1.1 : 2.2; var able = agents.filter(function (b) { return b.on && b.state === "walk" && b.z < -36; }); sendHome(able[Math.floor(rand() * able.length)], t);
      }
      if (clock > .22) {                            // every so often someone comes out of a door, or goes home
        clock = 0;
        [[true, wantOld(t) - nOld], [false, wantNew(t) - nNew]].forEach(function (g) {
          if (g[1] > 0) { var free = agents.filter(function (a) { return !a.on && a.old === g[0]; })[0]; if (free) enter(free, t); }
          for (var k = 0; k < Math.min(3, -g[1]); k++) {
            var a = agents.filter(function (b) { return b.on && b.old === g[0] && b.state === "walk"; })[0]; if (!a) break;
            if (!sendHome(a, t)) break;
          }
        });
      }
    }
    draw();
  }
  function draw() {
    agents.concat(riders).forEach(function (a) {
      var rider = a.side && riders.indexOf(a) >= 0, y = !a.on ? 0 : rider ? .15 : a.y, s = a.on ? a.size : 0, hidden = !a.on || a.door && Math.abs(a.x) > Math.abs(a.door.x) - .2;
      still.position.set(a.x, y, a.z); still.rotation.set(0, a.yaw, 0); still.scale.set(s * (rider ? 1 : a.wide), s, s * (rider ? 1 : a.wide)); still.updateMatrix(); a.mesh.setMatrixAt(a.i, still.matrix);
      var anim = a.mesh.geometry.attributes.anim;
      anim.setXYZ(a.i, rider ? (a.phase / 2.3) % (Math.PI * 2) : a.phase % (Math.PI * 2), rider ? 0 : (a.old ? .32 : .44) * between(0, 1, a.speed / 2.2), a.phase % (Math.PI * 2));
      still.position.y = y + .07; still.rotation.y = sunYaw; still.scale.set(hidden ? 0 : rider ? 1.5 : 1.05, 1, hidden ? 0 : s * sunLen); still.updateMatrix(); shadows.setMatrixAt(a.id, still.matrix);
      a.mesh.instanceMatrix.needsUpdate = anim.needsUpdate = true;
    });
    shadows.instanceMatrix.needsUpdate = true;
  }
  function onRoad() { return agents.some(function (a) { return a.on && a.state === "cross" && Math.abs(a.x) < 11; }); }       // someone is on the car lanes or the bicycle lanes
  function look(sun, daylight, night) {             // sun: vector toward the light
    var flat = Math.hypot(sun.x, sun.z); sunYaw = Math.atan2(sun.x, sun.z); sunLen = between(1.3, 8, 3 * flat / Math.max(.05, sun.y));
    shadows.material.opacity = .25 + .5 * daylight; lampOn.value = night;
  }
  function stats() {                                // for tests: how many are out, the closest pair, and anyone off the paved strips
    var on = agents.filter(function (a) { return a.on; }), min = 99, off = 0;
    on.forEach(function (a, i) { on.slice(i + 1).forEach(function (b) { min = Math.min(min, Math.hypot(a.x - b.x, a.z - b.z)); }); if (!a.old && a.state === "walk" && paved(a.z) && (Math.abs(a.x) < WAYS.walk[0] || Math.abs(a.x) > WAYS.walk[1])) off++; });
    var bikes = riders.filter(function (r) { return r.on; }), hit = 99;
    bikes.forEach(function (r) { on.forEach(function (a) { if (Math.abs(a.x - r.x) < .8) hit = Math.min(hit, Math.max(0, Math.abs(a.z - r.z) - 1.55)); }); bikes.forEach(function (o) { if (o !== r && o.side === r.side) hit = Math.min(hit, Math.abs(o.z - r.z) - 3); }); });
    return { people: on.length, old: on.filter(function (a) { return a.old; }).length, crossing: on.filter(function (a) { return a.state === "cross"; }).length, bikes: bikes.length, closest: min, bikeGap: hit, offPavement: off };
  }
  return { route: route, step: step, settle: settle, look: look, onRoad: onRoad, stats: stats, agents: agents, riders: riders };
}
