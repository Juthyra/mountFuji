/* Motorcycles and scooters with their riders. bikeParts(name) returns lists of [geometry, colour] sorted by material, like carParts, plus:
   jacket (the rider's upper body, coloured per rider), ride (left leg on the peg) and stop (left leg on the ground, shown while waiting).
   A bike faces +z and stands on y = 0; its left is +x. The wheels are separate, so they can turn. */
import { CylinderGeometry, SphereGeometry, TorusGeometry } from "three";
import { box } from "./carBody.js";
import { loft, rod } from "./people.js";

export var BIKES = { moto: { length: 3.8, width: 1.3, base: 1.28, wheel: .56 }, scooter: { length: 3.3, width: 1.2, base: 1.08, wheel: .43 } };
var DARK = 0x17181b, STEEL = 0xa9adb1, CHROME = 0xd3d6d9, ENGINE = 0x54575b, JEANS = 0x27303f, BOOT = 0x121214, SKIN = 0xb98a6a;

function along(rings, seg) {                        // a body stretched along z; rings: [z, half width, half height, centre y]
  return loft(rings.map(function (r) { return [r[0], r[1], r[2], 0, -r[3]]; }), seg || 12).rotateX(Math.PI / 2);
}
function ball(r, sx, sy, sz, x, y, z) { return new SphereGeometry(r, 12, 9).scale(sx, sy, sz).translate(x, y, z); }
function arc(r, tube, wide, from, length, y, z) {   // a mudguard: part of a ring around the axle; angles run from the front (0) over the top
  return new TorusGeometry(r, tube, 5, 16, length).rotateZ(from).scale(1, 1, wide).rotateY(-Math.PI / 2).translate(0, y, z);
}
function limb(list, colour, a, b, c, r) { list.push([rod(a, b, r[0], r[1], 9), colour], [ball(r[1] * 1.03, 1, 1, 1, b[0], b[1], b[2]), colour], [rod(b, c, r[1], r[2], 9), colour]); }
function boot(list, x, y, z) { list.push([along([[-.13, .03, .04, .02], [-.1, .07, .08, .03], [.05, .075, .075, .02], [.2, .07, .05, -.01], [.27, .03, .025, -.02]], 9).translate(x, y, z), BOOT], [rod([x, y, z - .03], [x, y + .22, z - .05], .075, .085, 8), BOOT]); }

function rider(out, o) {                            // o: hip, lean (radians), grip, peg, knee
  var h = o.hip, up = [], s = Math.sin(o.lean), c = Math.cos(o.lean);
  function at(y, z) { return [h[1] + y * c - z * s, h[2] + y * s + z * c]; }      // a point of the upright torso after leaning forward
  up.push([loft([[-.12, .2, .2], [0, .25, .21], [.25, .235, .175], [.5, .28, .185], [.68, .33, .18], [.8, .29, .14], [.88, .13, .1], [.92, .09, .08]], 14), 0]);
  up.push([loft([[-.02, .256, .216], [.05, .254, .212], [.06, .2, .16]], 14), 1]);                                                                                // belt
  up.forEach(function (q) { out[q[1] ? "trim" : "jacket"].push([q[0].rotateX(o.lean).translate(0, h[1], h[2]), q[1] ? DARK : 0xffffff]); });
  var sh = at(.74, 0), head = at(1.14, .1);
  [-1, 1].forEach(function (d) {
    var a = [d * .33, sh[0], sh[1]], g = [d * o.grip[0], o.grip[1], o.grip[2]], b = [d * (.33 + o.grip[0]) / 2 + d * .12, (a[1] + g[1]) / 2 - .12, (a[2] + g[2]) / 2 - .06];
    out.jacket.push([ball(.115, 1, 1, 1, a[0], a[1], a[2]), 0xffffff]); limb(out.jacket, 0xffffff, a, b, [g[0], g[1] + .03, g[2] - .07], [.1, .082, .055]);
    out.trim.push([ball(.075, 1.15, .85, 1.1, g[0], g[1] + .015, g[2]), DARK]);                                                                                    // gloves
  });
  function leg(list, d, knee, ankle) { limb(list, JEANS, [d * .14, h[1] - .02, h[2] + .03], [d * knee[0], knee[1], knee[2]], [d * ankle[0], ankle[1] + .12, ankle[2]], [.155, .112, .085]); boot(list, d * ankle[0], ankle[1], ankle[2]); }
  leg(out.trim, -1, o.knee, o.peg); leg(out.ride, 1, o.knee, o.peg); leg(out.stop, 1, [.42, .86, h[2] + .22], [.56, .1, h[2] + .1]);
  // helmet: a full shell with a dark visor for the motorcycle, open with a clear face for the scooter
  var y = head[0], z = head[1];
  out.trim.push([rod([0, y - .3, z - .06], [0, y - .1, z - .02], .085, .08, 8), SKIN]);
  out[o.open ? "helmet" : "paint"].push([ball(.235, .94, 1.04, 1.12, 0, y + .03, z - .02), 0xffffff]);
  if (o.open) out.trim.push([ball(.17, .9, 1.05, .9, 0, y - .06, z + .1), SKIN], [ball(.21, .95, .3, .8, 0, y + .1, z + .1), 0x2b2d31], [rod([-.17, y - .02, z], [0, y - .25, z + .08], .014), DARK], [rod([.17, y - .02, z], [0, y - .25, z + .08], .014), DARK]);
  else out.trim.push([ball(.215, .93, .42, 1, 0, y + .045, z + .06), 0x0b0d10], [ball(.12, 1.1, .5, .7, 0, y - .15, z + .17), DARK]);
}

function moto(out) {
  var T = BIKES.moto, r = T.wheel, f = T.base;
  // frame, engine with cooling fins, exhaust on the right
  out.trim.push([rod([0, 1.72, .82], [0, .95, .55], .05), DARK], [rod([0, 1.7, .78], [0, 1.35, -.3], .05), DARK], [rod([0, .95, .55], [0, .5, .2], .045), DARK], [rod([0, 1.35, -.3], [0, .55, -.38], .055), DARK]);
  out.trim.push([box(.46, .42, .72, 0, .72, .05), ENGINE], [rod([0, .85, .15], [0, 1.32, .34], .17, .16, 12), 0x3a3c40]);
  for (var i = 0; i < 5; i++) out.trim.push([box(.42, .022, .42, 0, 0, 0).rotateX(.38).translate(0, .95 + i * .075, .19 + i * .03), 0x7f8387]);
  [-1, 1].forEach(function (s) {
    out.trim.push([new CylinderGeometry(.2, .2, .07, 16).rotateZ(Math.PI / 2).translate(s * .26, .72, .2), 0x7d8185], [new CylinderGeometry(.14, .14, .06, 14).rotateZ(Math.PI / 2).translate(s * .26, .74, -.16), 0x6b6e72]);
    out.trim.push([rod([s * .16, .52, -.36], [s * .15, r, -f], .045), DARK], [rod([s * .19, 1.36, -.78], [s * .18, .68, -1.12], .035), CHROME], [rod([s * .19, 1.26, -.83], [s * .185, .86, -1.03], .062), 0x2a2c30], [rod([s * .16, 1.42, -.2], [s * .15, 1.42, -1.2], .03), DARK]);
    out.trim.push([rod([s * .15, r, f], [s * .15, 1.12, 1.04], .058), 0x3a3c40], [rod([s * .15, 1.12, 1.04], [s * .15, 1.95, .7], .04), CHROME], [rod([s * .2, .56, -.12], [s * .4, .56, -.12], .028), DARK]);
    // bars, levers, mirrors, indicators
    out.trim.push([rod([0, 1.98, .7], [s * .28, 2.04, .66], .024), CHROME], [rod([s * .28, 2.04, .66], [s * .62, 1.98, .46], .024), CHROME], [rod([s * .43, 2.02, .58], [s * .64, 1.975, .45], .036), DARK], [rod([s * .4, 2, .66], [s * .6, 1.95, .55], .01), CHROME]);
    out.trim.push([rod([s * .36, 2.05, .62], [s * .52, 2.32, .58], .013), DARK], [ball(.1, 1.15, .75, .25, s * .56, 2.36, .58), DARK], [box(.17, .1, .01, s * .56, 2.36, .553), 0x74818b], [ball(.055, 1, 1, 1.2, s * .3, 1.62, .98), 0xd08a2c], [ball(.05, 1, 1, 1.2, s * .24, 1.38, -1.4), 0xd08a2c]);
  });
  out.trim.push([rod([-.1, 1.1, .42], [-.2, .62, .66], .05), CHROME], [rod([-.2, .62, .66], [-.24, .42, .3], .05), CHROME], [rod([-.24, .42, .3], [-.27, .48, -.45], .05), CHROME], [rod([-.27, .48, -.45], [-.31, .68, -1.45], .085, .1, 12), CHROME], [rod([-.31, .68, -1.45], [-.312, .69, -1.48], .06), 0x0a0a0b]);
  out.trim.push([box(.03, .09, 1, .18, .62, -.82), 0x2a2c30], [new CylinderGeometry(.16, .16, .03, 14).rotateZ(Math.PI / 2).translate(.14, r, -f), STEEL]);
  // tank, seat, tail, mudguards, instruments, lamps
  out.paint.push([along([[-.36, .05, .04, 1.52], [-.33, .13, .1, 1.53], [-.15, .2, .17, 1.57], [.15, .275, .215, 1.62], [.42, .28, .22, 1.65], [.62, .21, .17, 1.67], [.7, .08, .07, 1.68]], 16), 0xffffff]);
  out.trim.push([new CylinderGeometry(.06, .06, .03, 12).translate(0, 1.87, .3), CHROME], [along([[-1.3, .05, .03, 1.58], [-1.24, .13, .07, 1.57], [-.85, .19, .09, 1.54], [-.7, .2, .08, 1.48], [-.4, .2, .08, 1.46], [-.2, .15, .08, 1.5], [-.14, .05, .04, 1.52]], 14), 0x1b1b1d]);
  out.paint.push([along([[-1.52, .04, .03, 1.52], [-1.46, .1, .06, 1.51], [-1.1, .18, .08, 1.46], [-.6, .19, .09, 1.36], [-.35, .1, .06, 1.32]], 14), 0xffffff], [arc(r + .06, .03, 4, .75, 1.75, r, f), 0xffffff]);
  out.trim.push([arc(r + .07, .03, 4, 1.35, 1.5, r, -f), DARK], [rod([0, 1.4, -1.35], [0, .98, -1.68], .05, .04), DARK], [box(.34, .2, .02, 0, 1.08, -1.68).translate(0, 0, 0), 0xf4f3ee]);
  out.trim.push([ball(.215, 1, 1, .85, 0, 1.7, .92), DARK], [new TorusGeometry(.195, .022, 6, 20).translate(0, 1.7, 1.11), CHROME], [rod([-.09, 1.98, .84], [-.09, 2.03, .8], .085, .085, 12), DARK], [rod([.09, 1.98, .84], [.09, 2.03, .8], .085, .085, 12), DARK]);
  out.front.push([new CylinderGeometry(.18, .18, .05, 18).rotateX(Math.PI / 2).translate(0, 1.7, 1.11), 0xffffff]); out.rear.push([ball(.1, 1.25, .6, .5, 0, 1.45, -1.52), 0xffffff]);
  rider(out, { hip: [0, 1.62, -.42], lean: .3, grip: [.55, 2.0, .5], knee: [.31, 1.34, .24], peg: [.32, .62, -.14] });
}
function scooter(out) {
  var T = BIKES.scooter, r = T.wheel, f = T.base;
  out.paint.push([along([[-1.46, .05, .05, 1.16], [-1.4, .16, .16, 1.12], [-1.05, .25, .29, 1.02], [-.6, .27, .34, .98], [-.3, .23, .34, .97], [-.2, .1, .22, .95]], 16), 0xffffff]);                       // rear body
  out.paint.push([loft([[.5, .16, .05, 0, .6], [.56, .27, .07, 0, .6], [.9, .33, .1, 0, .66], [1.35, .32, .12, 0, .7], [1.62, .22, .11, 0, .66], [1.72, .08, .06, 0, .62]], 16), 0xffffff], [arc(r + .06, .035, 4, .45, 2.1, r, f), 0xffffff]);      // leg shield, mudguard
  out.paint.push([ball(.24, 1.15, .62, .85, 0, 1.93, .6), 0xffffff]);
  out.trim.push([box(.5, .1, .95, 0, .5, .16), 0x2a2c30], [box(.46, .02, .85, 0, .56, .16), 0x1a1b1d], [along([[-1.25, .05, .03, 1.42], [-1.18, .17, .07, 1.41], [-.75, .22, .09, 1.39], [-.35, .19, .08, 1.36], [-.24, .06, .04, 1.35]], 14), 0x1b1b1d]);
  out.trim.push([rod([0, 1.7, .62], [0, .75, .95], .05), DARK], [box(.3, .24, .5, .1, .44, -.85), ENGINE], [rod([-.25, .5, -.5], [-.27, .56, -1.35], .075, .085, 12), 0x3a3c40], [box(.34, .2, .02, 0, .84, -1.5), 0xf2b9c4], [arc(r + .06, .03, 4, 1.7, 1.2, r, -f), DARK]);       // pink plate: a small scooter
  [-1, 1].forEach(function (s) {
    out.trim.push([rod([s * .12, .8, .93], [s * .12, r, f], .035), STEEL], [rod([s * .2, 1.96, .56], [s * .56, 1.98, .42], .022), CHROME], [rod([s * .38, 1.975, .5], [s * .58, 1.98, .41], .036), DARK]);
    out.trim.push([rod([s * .28, 2, .55], [s * .46, 2.3, .5], .012), DARK], [ball(.095, 1, 1, .25, s * .48, 2.33, .5), DARK], [box(.14, .12, .01, s * .48, 2.33, .474), 0x74818b], [ball(.06, 1.3, .8, .6, s * .24, 1.4, .78), 0xd08a2c], [ball(.05, 1, 1, .8, s * .2, 1.12, -1.38), 0xd08a2c]);
  });
  out.front.push([ball(.12, 1.35, .85, .5, 0, 1.94, .78), 0xffffff]); out.rear.push([ball(.1, 1.6, .7, .5, 0, 1.18, -1.44), 0xffffff]);
  // carrier with a box, as delivery riders and commuters use
  out.trim.push([box(.42, .03, .5, 0, 1.47, -1.32), DARK], [box(.57, .03, .55, 0, 1.86, -1.33), 0x8d9094]); out.helmet.push([box(.55, .5, .53, 0, 1.75, -1.33), 0xffffff]);
  rider(out, { hip: [0, 1.56, -.5], lean: .08, grip: [.5, 2.0, .44], knee: [.24, 1.46, .16], peg: [.19, .62, .1], open: true });
}
export function bikeParts(name) {
  var out = { paint: [], trim: [], front: [], rear: [], jacket: [], helmet: [], ride: [], stop: [] };
  (name === "moto" ? moto : scooter)(out); return out;
}
export function bikeWheelParts(name) {              // round tyre, rim, spokes (cast on the scooter) and a brake disc; the axle runs along x
  var r = BIKES[name].wheel, fat = name === "moto" ? .1 : .105, p = [], k, a, n = name === "moto" ? 20 : 5;
  p.push([new TorusGeometry(r - fat, fat, 9, 30).rotateY(Math.PI / 2), 0x151619], [new TorusGeometry(r - fat * 1.9, .032, 6, 26).scale(1, 1, 2).rotateY(Math.PI / 2), CHROME], [new CylinderGeometry(.075, .075, .2, 12).rotateZ(Math.PI / 2), STEEL], [new TorusGeometry(r * .42, .035, 4, 22).scale(1, 1, .25).rotateY(Math.PI / 2).translate(.085, 0, 0), 0x8f9397]);
  for (k = 0; k < n; k++) { a = k / n * Math.PI * 2; p.push(n > 5 ? [rod([k % 2 ? .07 : -.07, 0, 0], [0, Math.cos(a) * (r - fat * 1.9), Math.sin(a) * (r - fat * 1.9)], .008, .008, 3), CHROME] : [box(.07, r - fat * 1.9, .07, 0, (r - fat * 1.9) / 2, 0).rotateX(a), 0x6f7377]); }
  return p;
}
