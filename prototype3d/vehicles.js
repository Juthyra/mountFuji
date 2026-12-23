/* Cars, taxis, buses and the traffic lights, drawn from what driving.js decides.
   createVehicles(ctx) returns { step(dt, t), settle(t), look(evening), driving }. Vehicles are built facing +z, standing on y = 0;
   each body type is one set of instanced meshes, so the whole fleet costs a few draw calls per type. */
import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DynamicDrawUsage, ExtrudeGeometry, Float32BufferAttribute, Group, InstancedMesh, Mesh,
  MeshBasicMaterial, MeshPhongMaterial, Object3D, PlaneGeometry, Shape
} from "three";
import { createDriving } from "./driving.js";

var ROAD_Y = .15, WHEEL = .58;
// side profiles as [z, y] points, front at +z. body: lower shell, cabin: the glass house on top of it
var TYPES = {
  sedan: { length: 8.2, width: 3.1, wheels: 2.45, body: [[-4.1, .5], [-4.1, 1.45], [-3.95, 1.72], [-2.7, 1.8], [1.55, 1.74], [3.55, 1.5], [4, 1.25], [4.1, .5]], cabin: [[-2.95, 1.76], [-1.75, 2.55], [.25, 2.58], [1.75, 1.72]], roof: [-1.75, .2, 2.57] },
  hatch: { length: 7, width: 3, wheels: 2.15, body: [[-3.5, .5], [-3.5, 1.75], [-3.3, 1.86], [1.5, 1.8], [3.05, 1.55], [3.42, 1.25], [3.5, .5]], cabin: [[-3.35, 1.82], [-2.75, 2.68], [.1, 2.72], [1.7, 1.78]], roof: [-2.8, .05, 2.71] },
  suv: { length: 8, width: 3.25, wheels: 2.4, body: [[-4, .68], [-4, 2], [-3.85, 2.12], [1.6, 2.04], [3.6, 1.86], [3.95, 1.55], [4, .68]], cabin: [[-3.8, 2.08], [-3.35, 3.05], [.2, 3.1], [1.65, 2.02]], roof: [-3.4, .15, 3.09] },
  kei: { length: 6, width: 2.62, wheels: 2.05, body: [[-3, .5], [-3, 1.95], [2.25, 1.9], [2.85, 1.6], [3, 1.3], [3, .5]], cabin: [[-2.95, 1.9], [-2.8, 3.15], [1.35, 3.18], [2.35, 1.88]], roof: [-2.8, 1.3, 3.17] },
  bus: { length: 18, width: 4.4, wheels: 5.4 }
};
var PAINTS = [0xe9eaec, 0xf4f3ef, 0x1d2026, 0x8d9298, 0x5c6269, 0x9c2a2a, 0x24497c, 0x3b5a48, 0xc7b48e, 0x6f4a35], LIVERY = [0x2f7d4f, 0x2a5da8, 0xa8322d];

function profile(points, width, bevel) {           // a side view pulled across the width of the car, with softened edges
  var far = Math.max.apply(null, points.map(function (p) { return Math.abs(p[0]); })), fit = (far - bevel * .6) / far;      // the bevel grows outward: draw the outline smaller so lamps and windows stay in front
  var s = new Shape(); points.forEach(function (p, i) { s[i ? "lineTo" : "moveTo"](-p[0] * fit, p[1]); }); s.closePath();
  return new ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel * .6, bevelThickness: bevel, bevelSegments: 2, steps: 1 })
    .translate(0, 0, bevel - width / 2).rotateY(Math.PI / 2);
}
function taper(geo, from, by) {                     // the cabin leans inward toward the roof
  var p = geo.attributes.position; for (var i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - by * Math.max(0, p.getY(i) - from)));
  geo.computeVertexNormals(); return geo;
}
function box(w, h, d, x, y, z) { return new BoxGeometry(w, h, d).translate(x, y, z); }
function bar(a, b, r) {                             // a thin strip between two points in a plane of constant x
  var dy = b[1] - a[1], dz = b[2] - a[2];
  return new BoxGeometry(r, r, Math.hypot(dy, dz)).rotateX(-Math.atan2(dy, dz)).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}
function merge(parts) {                             // parts: [geometry, colour]
  var pos = [], nor = [], col = [], c = new Color();
  parts.forEach(function (q) {
    var g = q[0].index ? q[0].toNonIndexed() : q[0], p = g.attributes.position, n = g.attributes.normal; c.set(q[1]);
    for (var i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b); }
  });
  var out = new BufferGeometry();
  out.setAttribute("position", new Float32BufferAttribute(pos, 3)); out.setAttribute("normal", new Float32BufferAttribute(nor, 3)); out.setAttribute("color", new Float32BufferAttribute(col, 3));
  return out;
}
function wheels(trim, base, half, r) {
  [-1, 1].forEach(function (sx) { [-base, base].forEach(function (z) {
    trim.push([new CylinderGeometry(r, r, .42, 20).rotateZ(Math.PI / 2).translate(sx * (half - .2), r, z), 0x15161a], [new CylinderGeometry(r * .62, r * .62, .44, 12).rotateZ(Math.PI / 2).translate(sx * (half - .195), r, z), 0x9a9da2],
      [new CylinderGeometry(r * .2, r * .2, .46, 8).rotateZ(Math.PI / 2).translate(sx * (half - .19), r, z), 0x3a3c40], [new CylinderGeometry(r * 1.2, r * 1.2, .1, 20).rotateZ(Math.PI / 2).translate(sx * (half - .035), r + .02, z), 0x0c0d0f]);
  }); });
}
function carParts(T, taxi) {
  var half = T.width / 2, end = T.length / 2, paint = [], glass = [], trim = [], front = [], rear = [], sign = [];
  var belt = T.cabin[0][1], cab = T.cabin, lamp = T.body[T.body.length - 2][1], hood = T.body[1][1];
  paint.push([profile(T.body, T.width, .16), 0xffffff]);
  glass.push([taper(profile(cab, T.width - .24, .1), belt, .11), 0xffffff]);
  var roofW = (T.width - .3) * (1 - .11 * (T.roof[2] - belt));
  paint.push([box(roofW, .1, T.roof[1] - T.roof[0], 0, T.roof[2] + .05, (T.roof[0] + T.roof[1]) / 2), 0xffffff]);
  [-1, 1].forEach(function (s) {
    var low = s * (half - .1), high = s * (roofW / 2 + .01), mid = (T.roof[0] + T.roof[1]) / 2;
    paint.push([bar([low, belt, cab[3][0]], [high, T.roof[2], cab[2][0]], .13), 0xffffff], [bar([low, belt, cab[0][0]], [high, T.roof[2], cab[1][0]], .2), 0xffffff]);      // front and rear pillars
    trim.push([bar([low + s * .02, belt, mid - .1], [high + s * .02, T.roof[2], mid - .1], .16), 0x16171a]);                                                           // door pillar
    paint.push([box(.32, .24, .2, s * (half + .16), belt + .16, cab[3][0] - .45), 0xffffff]);                                                                         // mirror
    trim.push([box(.03, belt - .85, .035, s * (half + .005), (belt + .8) / 2, mid - .1), 0x1c1d20], [box(.03, belt - .85, .035, s * (half + .005), (belt + .8) / 2, cab[3][0] - .3), 0x1c1d20], [box(.05, .07, .3, s * (half + .02), belt - .28, mid - .5), 0xb9bbbe]);
    trim.push([box(.06, .16, T.length - 2.6, s * (half - .01), T.body[0][1] + .08, 0), 0x202226]);                                                                    // sill
    front.push([box(.62, .26, .12, s * (half - .5), lamp + .02, end + .04), 0xffffff]);
    rear.push([box(.5, .34, .1, s * (half - .38), hood - .3, -end - .05), 0xffffff]);
  });
  rear.push([box(.5, .06, .05, 0, T.roof[2] - .12, cab[1][0] - .12), 0xffffff]);                                                                                     // high brake light
  trim.push([box(T.width * .46, .3, .08, 0, lamp - .02, end + .05), 0x17181b], [box(T.width * .8, .2, .1, 0, .72, end + .06), 0x26282c], [box(T.width * .84, .24, .1, 0, .74, -end - .06), 0x26282c]);
  [end + .12, -end - .12].forEach(function (z) { trim.push([box(.62, .3, .03, 0, z > 0 ? .82 : hood - .42, z), taxi ? 0x2f7d4f : 0xf2f1ea]); });                            // number plate
  wheels(trim, T.wheels, half, WHEEL);
  if (taxi) { sign.push([box(1, .3, .42, 0, T.roof[2] + .28, -.5), 0xffffff]); trim.push([box(1.1, .06, .5, 0, T.roof[2] + .12, -.5), 0x202226]); [-1, 1].forEach(function (s) { trim.push([box(.03, .22, T.length - 2.4, s * (half + .01), 1.32, 0), 0x2c6b3f]); }); }
  return { paint: paint, glass: glass, trim: trim, front: front, rear: rear, sign: sign };
}
function busParts(T) {                              // white body with a coloured band (the instance colour), big windows, a lit destination board
  var half = T.width / 2, end = T.length / 2, paint = [], glass = [], trim = [], front = [], rear = [], sign = [], i;
  trim.push([profile([[-end, .75], [-end, 5.35], [-end + .25, 5.6], [end - .3, 5.6], [end, 5.2], [end, .75]], T.width, .2), 0xf1efe8]);
  [-1, 1].forEach(function (s) {
    var x = s * (half + .02);
    paint.push([box(.04, .75, T.length - .5, x, 1.75, 0), 0xffffff], [box(.04, .16, T.length - .5, x, 2.4, 0), 0xffffff]);
    for (i = 0; i < 6; i++) glass.push([box(.05, 1.75, 2.35, x, 3.75, -6.9 + i * 2.6), 0xffffff]);
    trim.push([box(.03, .05, T.length - 1, x, 4.75, 0), 0x55585c]);
    front.push([box(.7, .34, .1, s * (half - .7), 1.35, end + .05), 0xffffff]); rear.push([box(.34, .85, .1, s * (half - .4), 1.9, -end - .05), 0xffffff]);
    trim.push([box(.14, .7, .3, s * (half + .32), 4.1, end - .1), 0x17181b], [box(.4, .06, .08, s * (half + .15), 4.45, end - .1), 0x17181b]);                             // mirrors
  });
  [6.95, -1.2].forEach(function (z) { glass.push([box(.06, 3.2, 1.7, -half - .035, 2.75, z), 0xffffff]); trim.push([box(.08, 3.2, .07, -half - .05, 2.75, z), 0x3b3d41]); });   // doors, on the kerb side
  glass.push([box(T.width - .5, 2.2, .08, 0, 3.3, end + .03), 0xffffff], [box(T.width - 1.1, 1.4, .08, 0, 3.9, -end - .03), 0xffffff]);
  sign.push([box(T.width - 1, .62, .1, 0, 4.9, end + .05), 0xffffff], [box(1.9, .4, .1, 0, 4.98, -end - .05), 0xffffff]);
  paint.push([box(T.width - .3, .42, .05, 0, 1.85, end + .03), 0xffffff], [box(T.width - .3, .75, .05, 0, 2.75, -end - .03), 0xffffff]);
  trim.push([box(T.width * .94, .4, .12, 0, .92, end + .05), 0x2a2c30], [box(T.width * .94, .4, .12, 0, .92, -end - .05), 0x2a2c30], [box(.8, .38, .04, 0, 1.3, end + .08), 0xe9f0e6], [box(.8, .38, .04, 0, 1.35, -end - .08), 0xe9f0e6]);
  trim.push([box(2.6, .4, 4, 0, 5.8, -2), 0xd9d8d2], [box(.07, 1.5, .05, -.6, 3.1, end + .09), 0x17181b], [box(.07, 1.5, .05, 1, 3.1, end + .09), 0x17181b]);                 // roof cooler, wipers
  for (i = 0; i < 5; i++) trim.push([box(1.7, .05, .05, 0, 1.75 + i * .13, -end - .05), 0x35373b]);
  wheels(trim, T.wheels, half, .86);
  return { paint: paint, glass: glass, trim: trim, front: front, rear: rear, sign: sign };
}

export function createVehicles(ctx) {              // ctx: scene, houses, bake, hash, glass, cityAt, glowMap, peopleOnRoad(), slow()
  var scene = ctx.scene, seed = 0, STARTS = ctx.cityAt + 17, dummy = new Object3D(), white = new Color(1, 1, 1), tone = new Color();
  function rand() { seed++; return ctx.hash(seed, 4242); }
  var fleet = [], order = ["sedan", "kei", "taxi", "suv", "hatch", "bus", "kei", "taxi", "sedan", "hatch", "suv", "bus", "sedan", "kei"];
  order.forEach(function (name) { for (var k = 0; k < 2; k++) fleet.push({ name: name, kind: name === "bus" || name === "taxi" ? name : "car", length: TYPES[name === "taxi" ? "sedan" : name].length }); });
  var driving = createDriving({ random: rand, fleet: fleet, peopleOnRoad: ctx.peopleOnRoad, slow: ctx.slow || function () { return 1; } });

  var paintMat = new MeshPhongMaterial({ color: 0xffffff, specular: 0x8a8a8a, shininess: 70 }), trimMat = new MeshPhongMaterial({ vertexColors: true, specular: 0x333333, shininess: 30 });
  var frontMat = new MeshBasicMaterial(), rearMat = new MeshBasicMaterial(), signMat = new MeshBasicMaterial({ color: 0xffffff }), sets = {};
  function instanced(parts, material, n) {
    if (!parts.length) return null;
    var m = new InstancedMesh(merge(parts), material, n); m.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled = false; m.receiveShadow = true; scene.add(m); return m;
  }
  fleet.forEach(function (f, i) {
    var s = sets[f.name];
    if (!s) {
      var n = fleet.filter(function (o) { return o.name === f.name; }).length, p = f.name === "bus" ? busParts(TYPES.bus) : carParts(TYPES[f.name === "taxi" ? "sedan" : f.name], f.name === "taxi");
      s = sets[f.name] = { n: 0, rear: instanced(p.rear, rearMat, n), paint: instanced(p.paint, paintMat, n), all: [] };
      s.all = [s.rear, s.paint, instanced(p.glass, ctx.glass, n), instanced(p.trim, trimMat, n), instanced(p.front, frontMat, n), instanced(p.sign, signMat, n)].filter(Boolean);
    }
    var c = driving.list[i]; c.set = s; c.i = s.n++;
    s.paint.setColorAt(c.i, tone.set(f.name === "taxi" ? 0xd9a514 : f.name === "bus" ? LIVERY[c.i % 3] : PAINTS[Math.floor(rand() * PAINTS.length)]));
    s.rear.setColorAt(c.i, white);
  });

  // soft shadow under each vehicle, and light in the evening: a halo at the lamps the viewer can see, a pool on the road ahead
  var shade = document.createElement("canvas"); shade.width = 64; shade.height = 128;
  (function (g) { g.filter = "blur(7px)"; g.fillStyle = "#000"; g.fillRect(12, 12, 40, 104); })(shade.getContext("2d"));
  function layer(geometry, material, n) { var m = new InstancedMesh(geometry, material, n); m.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled = false; m.renderOrder = 2; scene.add(m); return m; }
  function glow(color) { return new MeshBasicMaterial({ map: ctx.glowMap, color: color, blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: 0 }); }
  var N = fleet.length, flatPlane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  var shadows = layer(flatPlane, new MeshBasicMaterial({ map: new CanvasTexture(shade), transparent: true, depthWrite: false, opacity: .62 }), N); shadows.renderOrder = 1;
  var pools = layer(flatPlane, glow(0xffe9c0), N), halos = layer(new PlaneGeometry(1, 1), glow(0xffffff), N * 2), HEAD = new Color(0xfff0cf), TAIL = new Color(0xff2a1c), evening = 0;
  for (var h = 0; h < N * 2; h++) halos.setColorAt(h, white);

  function draw() {
    driving.list.forEach(function (c, k) {
      var s = c.on ? 1 : 0, turn = c.side > 0 ? 0 : Math.PI, T = fleet[k], half = TYPES[T.name === "taxi" ? "sedan" : T.name].width / 2, bus = T.name === "bus";
      dummy.position.set(c.x, ROAD_Y, c.z); dummy.rotation.set(0, turn, 0); dummy.scale.setScalar(s); dummy.updateMatrix();
      c.set.all.forEach(function (m) { m.setMatrixAt(c.i, dummy.matrix); m.instanceMatrix.needsUpdate = true; });
      c.set.rear.setColorAt(c.i, tone.setRGB(c.brake ? 1 : .2 + .35 * evening, c.brake ? .07 : .012, c.brake ? .04 : .012)); c.set.rear.instanceColor.needsUpdate = true;
      dummy.position.y = ROAD_Y + .06; dummy.scale.set(s * half * 2 * 1.55, 1, s * c.L * 1.2); dummy.updateMatrix(); shadows.setMatrixAt(k, dummy.matrix);
      dummy.position.set(c.x, .24, c.z + c.side * (c.L / 2 + 7)); dummy.scale.set(s * 9, 1, s * 19); dummy.updateMatrix(); pools.setMatrixAt(k, dummy.matrix);
      [-1, 1].forEach(function (e, j) {             // the end that faces the viewer is always at +z
        var size = s * (c.side > 0 ? 3 : c.brake ? 2.6 : 1.4);
        dummy.position.set(c.x + e * (half - (bus ? .6 : .45)), ROAD_Y + (bus ? c.side > 0 ? 1.35 : 1.9 : c.side > 0 ? 1.3 : 1.4), c.z + c.L / 2 + .3); dummy.rotation.set(0, 0, 0); dummy.scale.set(size, size, 1); dummy.updateMatrix();
        halos.setMatrixAt(k * 2 + j, dummy.matrix); halos.setColorAt(k * 2 + j, c.side > 0 ? HEAD : TAIL);
      });
    });
    [shadows, pools, halos].forEach(function (m) { m.instanceMatrix.needsUpdate = true; }); halos.instanceColor.needsUpdate = true;
  }

  // ---- traffic lights: horizontal heads over the lanes, as in Japan, and red / green men at the four corners
  var OFF = { r: 0x3a0d0b, y: 0x3a2a08, g: 0x0a2f22 }, ON = { r: 0xff3a2a, y: 0xffc21f, g: 0x2fe8b0 }, lamps = {}, men = { r: new MeshBasicMaterial(), g: new MeshBasicMaterial() };
  ["r", "y", "g"].forEach(function (k) { lamps[k] = new MeshBasicMaterial(); });
  var metal = new MeshPhongMaterial({ color: 0x8d9296, specular: 0x444444, shininess: 25 }), dark = new MeshPhongMaterial({ color: 0x24282b, specular: 0x222222, shininess: 15 });
  function signalPole(sx, z, face) {                // face: the direction (along z) the head looks, toward the traffic it stops
    var g = new Group();
    function add(geometry, material) { g.add(new Mesh(geometry, material)); }
    add(new CylinderGeometry(.15, .22, 12.6, 10).translate(0, 6.3, 0), metal); add(new CylinderGeometry(.09, .12, 8.4, 8).rotateZ(Math.PI / 2).translate(-sx * 4.2, 12, 0), metal); add(bar2(-sx, 10.6), metal);
    add(box(4.3, 1.45, .55, -sx * 8.2, 12, 0), dark); add(box(4.6, 1.75, .06, -sx * 8.2, 12, -face * .1), metal);
    ["g", "y", "r"].forEach(function (k, i) {       // green on the left and red on the right, as the driver sees it
      var x = -sx * 8.2 + face * (i - 1) * 1.32;
      add(new CylinderGeometry(.52, .52, .1, 20).rotateX(Math.PI / 2).translate(x, 12, face * .3), lamps[k]); add(box(1.15, .07, .7, x, 12.58, face * .6), dark);
    });
    add(box(.7, 1.9, .8, -sx * .1, 7, 0), dark);    // the head for people, looking across the road
    add(box(.06, .72, .62, -sx * .48, 7.45, 0), men.r); add(box(.06, .72, .62, -sx * .48, 6.55, 0), men.g);
    ctx.bake(g); g.children.forEach(function (m) { if (m.material.isMeshBasicMaterial) m.castShadow = false; });
    g.position.set(sx * 13.7, .4, z); g.visible = false; scene.add(g);
    ctx.houses.push({ group: g, delay: ctx.cityAt + 1.4 + (-20 - z) / 48, until: Infinity, rise: .9 });
  }
  function bar2(dir, y) { return new CylinderGeometry(.06, .06, 3, 6).rotateZ(dir * -1.05).translate(dir * 1.25, y + .7, 0); }      // brace under the arm
  signalPole(-1, -106.2, 1); signalPole(1, -80.9, -1);
  var shown = "";
  function showSignal() {
    var name = driving.active() ? driving.signal.name : "go", blink = name === "flash" && Math.floor(driving.signal.clock * 2.4) % 2, key = name + blink; if (key === shown) return; shown = key;
    var car = name === "go" ? "g" : name === "yellow" ? "y" : "r", man = name === "walk" || name === "flash" ? "g" : "r";
    ["r", "y", "g"].forEach(function (k) { lamps[k].color.set(k === car ? ON[k] : OFF[k]); });
    men.r.color.set(man === "r" ? ON.r : OFF.r); men.g.color.set(man === "g" && !blink ? ON.g : OFF.g);
  }
  showSignal(); draw();

  return {
    driving: driving,
    step: function (dt, t) { driving.step(dt, t > STARTS); showSignal(); draw(); },
    settle: function (t) { driving.settle(t > STARTS); showSignal(); draw(); },
    look: function (e) {
      evening = e; frontMat.color.setRGB(.62 + .38 * e, .62 + .33 * e, .6 + .2 * e); signMat.color.setRGB(.75 + .25 * e, .68 + .2 * e, .5 + .02 * e);
      pools.material.opacity = .3 * e; halos.material.opacity = .85 * e; shadows.material.opacity = .62 - .2 * e;
    }
  };
}
