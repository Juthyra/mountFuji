/* Cars, taxis, buses, motorcycles and the traffic lights, drawn from what driving.js decides.
   createVehicles(ctx) returns { step(dt, t), settle(t), look(evening), driving }. Vehicles are built facing +z, standing on y = 0;
   each body type is one set of instanced meshes, so the whole fleet costs a few draw calls per type. */
import {
  AdditiveBlending, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedMesh, Mesh,
  Euler, Matrix4, MeshBasicMaterial, MeshPhongMaterial, Object3D, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3
} from "three";
import { createDriving } from "./driving.js";
import { CARS, WHEEL, box, carParts, wheelParts } from "./carBody.js";
import { BUS, busParts, busWheelParts, paintBoard } from "./busBody.js";
import { BIKES, bikeParts, bikeWheelParts } from "./motorbike.js";

var ROAD_Y = .15;
var TYPES = Object.assign({ bus: BUS, taxi: CARS.sedan }, CARS, BIKES);
// lamps for the evening glow: distance from the middle, height in front, height behind
var LAMPS = { car: [.45, 1.3, 1.4], bus: [.68, 1.45, 1.55], moto: [0, 1.7, 1.45], scooter: [0, 1.94, 1.18] };
// what people really drive: mostly white, black, silver and grey, a few muted colours
var PAINTS = [0xf1f1ee, 0xf1f1ee, 0xe9e7e0, 0x15171b, 0x15171b, 0xa9adb1, 0xa9adb1, 0x5a5f65, 0x5a5f65, 0x263a5e, 0x6e1f22, 0x8a8371, 0x35504a], LIVERY = [0x2f7d4f, 0x2a5da8, 0xa8322d];
var BIKE_PAINTS = { moto: [0x15171b, 0x9c1f22, 0x1f3f7a, 0x2f5a3c, 0xe9e7e0, 0x5a5f65], scooter: [0xf1f1ee, 0x8f2328, 0xa9adb1, 0x24344f, 0xd8cdb4] }, JACKETS = [0x1d1f24, 0x2b3a55, 0x6b6f73, 0x7a2b26, 0x4b5240, 0xc9c4b6];

function merge(parts) {                             // parts: [geometry, colour]
  var pos = [], nor = [], col = [], c = new Color();
  parts.forEach(function (q) {
    var g = q[0].index ? q[0].toNonIndexed() : q[0], p = g.attributes.position, n = g.attributes.normal; c.set(q[1]);
    for (var i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b); }
  });
  var out = new BufferGeometry();
  out.setAttribute("position", new Float32BufferAttribute(pos, 3)); out.setAttribute("normal", new Float32BufferAttribute(nor, 3)); out.setAttribute("color", new Float32BufferAttribute(col, 3));
  if (parts[0][0].attributes.uv && !parts[0][0].index) { var uv = []; parts.forEach(function (q) { uv.push.apply(uv, q[0].attributes.uv.array); }); if (uv.length / 2 === pos.length / 3) out.setAttribute("uv", new Float32BufferAttribute(uv, 2)); }
  return out;
}
export function createVehicles(ctx) {              // ctx: scene, houses, bake, hash, carGlass, paint, cityAt, glowMap, peopleOnRoad(), slow()
  var scene = ctx.scene, seed = 0, STARTS = ctx.cityAt + 17, dummy = new Object3D(), white = new Color(1, 1, 1), tone = new Color();
  function rand() { seed++; return ctx.hash(seed, 4242); }
  var fleet = [], order = ["sedan", "kei", "moto", "taxi", "suv", "scooter", "hatch", "bus", "kei", "moto", "taxi", "sedan", "hatch", "scooter", "suv", "bus", "sedan", "kei"];
  order.forEach(function (name) { for (var k = 0; k < 2; k++) fleet.push({ name: name, type: TYPES[name], bike: !!BIKES[name], kind: BIKES[name] ? "bike" : name === "bus" || name === "taxi" ? name : "car", length: TYPES[name].length }); });
  var driving = createDriving({ random: rand, fleet: fleet, peopleOnRoad: ctx.peopleOnRoad, slow: ctx.slow || function () { return 1; } });

  var paintMat = ctx.paint, trimMat = new MeshPhongMaterial({ vertexColors: true, specular: 0x333333, shininess: 30 });
  var frontMat = new MeshBasicMaterial(), rearMat = new MeshBasicMaterial(), signMat = new MeshBasicMaterial({ color: 0xffffff }), sets = {};
  var clothMat = new MeshPhongMaterial({ vertexColors: true, specular: 0x1a1a1a, shininess: 12 }), insideMat = new MeshBasicMaterial({ vertexColors: true }), sheet = document.createElement("canvas"); sheet.width = 512; sheet.height = 96; paintBoard(sheet);
  var boardMap = new CanvasTexture(sheet); boardMap.colorSpace = SRGBColorSpace; boardMap.anisotropy = 8; var boardMat = new MeshBasicMaterial({ map: boardMap });
  if (document.fonts) document.fonts.load("700 60px \"FujiKanji\"", "富士駅前").then(function () { paintBoard(sheet); boardMap.needsUpdate = true; });
  function instanced(parts, material, n) {
    if (!parts || !parts.length) return null;
    var m = new InstancedMesh(merge(parts), material, n); m.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled = false; m.receiveShadow = true; scene.add(m); return m;
  }
  fleet.forEach(function (f, i) {
    var s = sets[f.name];
    if (!s) {
      var n = fleet.filter(function (o) { return o.name === f.name; }).length, p = f.bike ? bikeParts(f.name) : f.name === "bus" ? busParts() : carParts(f.name === "taxi" ? "sedan" : f.name, f.name === "taxi");
      s = sets[f.name] = { n: 0, rear: instanced(p.rear, rearMat, n), paint: instanced(p.paint, paintMat, n), shell: instanced(p.shell, paintMat, n), jacket: instanced(p.jacket, clothMat, n), helmet: instanced(p.helmet, paintMat, n), ride: instanced(p.ride, trimMat, n), stop: instanced(p.stop, trimMat, n), all: [] };
      s.all = [s.rear, s.paint, s.shell, s.jacket, s.helmet, instanced(p.glass, ctx.carGlass, n), instanced(p.trim, trimMat, n), instanced(p.front, frontMat, n), instanced(p.sign, signMat, n), instanced(p.inside, insideMat, n), instanced(p.board, boardMat, n)].filter(Boolean);
    }
    function pick(colours) { return tone.set(colours[Math.floor(rand() * colours.length)]); }
    var c = driving.list[i]; c.set = s; c.i = s.n++;
    s.paint.setColorAt(c.i, f.name === "taxi" ? tone.set(0xd9a514) : f.name === "bus" ? tone.set(LIVERY[c.i % 3]) : pick(f.bike ? BIKE_PAINTS[f.name] : PAINTS));
    if (s.shell) s.shell.setColorAt(c.i, tone.set(0xece8dc));
    if (s.jacket) s.jacket.setColorAt(c.i, pick(JACKETS));
    if (s.helmet) s.helmet.setColorAt(c.i, pick([0xf1f1ee, 0xe9e7e0, 0x24272c]));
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

  // wheels: one instanced mesh per kind of wheel, turned by the distance driven
  var rims = {}, body = new Matrix4(), wheel = new Matrix4(), turnBy = new Euler(), one = new Vector3(1, 1, 1), at = new Vector3(), way = new Quaternion(), counts = {};
  fleet.forEach(function (f) {
    var T = f.type, half = T.width / 2, x = f.bike ? 0 : half - (f.name === "bus" ? .3 : .2); f.rim = f.bike || f.name === "bus" ? f.name : "car"; f.radius = T.wheel || WHEEL;
    f.wheels = f.bike ? [[0, T.base], [0, -T.base]] : [[-x, T.base], [x, T.base], [-x, -T.base], [x, -T.base]]; f.first = counts[f.rim] || 0; counts[f.rim] = f.first + f.wheels.length;
  });
  Object.keys(counts).forEach(function (k) { rims[k] = instanced(k === "car" ? wheelParts() : k === "bus" ? busWheelParts() : bikeWheelParts(k), trimMat, counts[k]); });
  driving.list.forEach(function (c, k) { c.lean = 0; c.drift = rand() * 6.3; c.sway = fleet[k].bike ? .3 + rand() * .2 : .12 + rand() * .2; });
  dummy.rotation.order = "YXZ";                     // heading first, then pitch and roll of the vehicle itself
  function draw(dt) {
    driving.list.forEach(function (c, k) {
      var s = c.on ? 1 : 0, turn = c.side > 0 ? 0 : Math.PI, T = fleet[k], bike = T.bike, half = T.type.width / 2, bus = T.name === "bus", bends = bike ? .05 : .021, moving = Math.min(1, c.v / 3);
      c.lean += (Math.max(-6, Math.min(3, c.acc)) - c.lean) * Math.min(1, (dt || 0) * 5);      // the nose dips while braking and lifts while pulling away
      var a = c.p * bends + c.drift, x = c.x + (bike ? c.side * .5 : 0) + c.sway * Math.sin(a), steer = c.side * c.sway * bends * Math.cos(a);      // nobody drives along a ruler: a slow drift within the lane
      dummy.position.set(x, ROAD_Y, c.z); dummy.rotation.set(0, turn + steer, bike ? c.side * .07 * Math.sin(a) * moving - .06 * (1 - moving) : 0); dummy.scale.setScalar(s); dummy.updateMatrix(); body.copy(dummy.matrix);      // bikes lean into the drift, and onto the left foot when they stand
      way.setFromEuler(turnBy.set(c.p / T.radius % (Math.PI * 2), 0, 0));
      T.wheels.forEach(function (w, n) { rims[T.rim].setMatrixAt(T.first + n, wheel.compose(at.set(w[0], T.radius, w[1]), way, one).premultiply(body)); });
      dummy.rotation.x = -c.lean * (bus ? .003 : .0055); dummy.position.y = ROAD_Y + .012 * Math.sin(c.p * .9 + c.drift) * Math.min(1, c.v / 8); dummy.updateMatrix();
      c.set.all.forEach(function (m) { m.setMatrixAt(c.i, dummy.matrix); m.instanceMatrix.needsUpdate = true; });
      if (bike) {                                   // the left foot goes down just before the bike stands still
        var down = c.v < 1.2; [[c.set.ride, !down], [c.set.stop, down]].forEach(function (q) { dummy.scale.setScalar(q[1] ? s : 0); dummy.updateMatrix(); q[0].setMatrixAt(c.i, dummy.matrix); q[0].instanceMatrix.needsUpdate = true; });
      }
      dummy.rotation.z = 0;
      c.set.rear.setColorAt(c.i, tone.setRGB(c.brake ? 1 : .2 + .35 * evening, c.brake ? .07 : .012, c.brake ? .04 : .012)); c.set.rear.instanceColor.needsUpdate = true;
      dummy.rotation.x = 0; dummy.position.y = ROAD_Y + .06; dummy.scale.set(s * half * 2 * 1.55, 1, s * c.L * 1.2); dummy.updateMatrix(); shadows.setMatrixAt(k, dummy.matrix);
      dummy.position.set(x, .24, c.z + c.side * (c.L / 2 + 7)); dummy.scale.set(s * (bike ? 5.5 : 9), 1, s * (bike ? 15 : 19)); dummy.updateMatrix(); pools.setMatrixAt(k, dummy.matrix);
      [-1, 1].forEach(function (e, j) {             // the end that faces the viewer is always at +z
        var lamp = LAMPS[bus || bike ? T.name : "car"], size = bike && j ? 0 : s * (c.side > 0 ? 3 : c.brake ? 2.6 : 1.4) * (bike ? .8 : 1);
        dummy.position.set(x + (bike ? 0 : e * (half - lamp[0])), ROAD_Y + lamp[c.side > 0 ? 1 : 2], c.z + c.L / 2 + .3); dummy.rotation.set(0, 0, 0); dummy.scale.set(size, size, 1); dummy.updateMatrix();
        halos.setMatrixAt(k * 2 + j, dummy.matrix); halos.setColorAt(k * 2 + j, c.side > 0 ? HEAD : TAIL);
      });
    });
    [shadows, pools, halos].concat(Object.keys(rims).map(function (k) { return rims[k]; })).forEach(function (m) { m.instanceMatrix.needsUpdate = true; }); halos.instanceColor.needsUpdate = true;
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
    step: function (dt, t) { driving.step(dt, t > STARTS); showSignal(); draw(dt); },
    settle: function (t) { driving.settle(t > STARTS); showSignal(); draw(); },
    look: function (e) {
      evening = e; frontMat.color.setRGB(.62 + .38 * e, .62 + .33 * e, .6 + .2 * e); signMat.color.setRGB(.75 + .25 * e, .68 + .2 * e, .5 + .02 * e);
      insideMat.color.setRGB(.5 + .45 * e, .5 + .38 * e, .5 + .22 * e); boardMat.color.setScalar(.8 + .2 * e);
      pools.material.opacity = .3 * e; halos.material.opacity = .85 * e; shadows.material.opacity = .62 - .2 * e;
    }
  };
}
