/* Working doors: sliding wood-and-paper doors for houses, lattice glass doors for shops, automatic glass doors for city blocks.
   A building asks for one with entry.doorSpec = { kind, x, y, z, w, h } in its own coordinates (x: the wall it stands in, facing +x).
   createDoors(ctx) returns { list, step(dt), update(t), look(evening) }. People set door.call (seconds) to have a door opened and wait for door.open. */
import { BoxGeometry, CanvasTexture, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from "three";

export var HOUSE = 0, SHOP = 1, AUTO = 2;

function paintRoom(shop) {                         // what is seen through the open door: a small room in perspective
  return function (g) {
    function quad(p, c) { g.fillStyle = c; g.beginPath(); p.forEach(function (q, i) { g[i ? "lineTo" : "moveTo"](q[0], q[1]); }); g.closePath(); g.fill(); }
    var i;
    quad([[0, 0], [256, 0], [190, 50], [66, 50]], shop ? "#5d5346" : "#3a2a1c"); quad([[0, 0], [66, 50], [66, 190], [0, 256]], shop ? "#8a7a60" : "#6d5233"); quad([[256, 0], [190, 50], [190, 190], [256, 256]], shop ? "#7b6c54" : "#5f472c");
    quad([[66, 50], [190, 50], [190, 190], [66, 190]], shop ? "#b09a74" : "#a98a56"); quad([[0, 256], [66, 190], [190, 190], [256, 256]], shop ? "#6a6259" : "#8c7a48");
    g.strokeStyle = "rgba(30,18,8,.45)"; g.lineWidth = 2;
    for (i = -4; i < 5; i++) { g.beginPath(); g.moveTo(128 + i * 15, 190); g.lineTo(128 + i * 34, 256); g.stroke(); }
    if (shop) for (i = 0; i < 3; i++) {             // shelves with goods
      g.fillStyle = "#3f2e1e"; g.fillRect(74, 82 + i * 30, 108, 4);
      for (var k = 0; k < 11; k++) { g.fillStyle = ["#8c3b2c", "#c9a24a", "#3f5f58", "#d8cdb4", "#5a3d5c"][(k * 3 + i) % 5]; g.fillRect(77 + k * 9.6, 82 + i * 30 - 12 - (k * 7 + i) % 6, 7, 12 + (k * 7 + i) % 6); }
    } else {                                        // paper screens and a low chest
      g.fillStyle = "#e6d6ac"; g.fillRect(80, 66, 96, 108); g.strokeStyle = "#4a321d"; g.lineWidth = 3;
      for (i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(80 + i * 24, 66); g.lineTo(80 + i * 24, 174); g.moveTo(80, 66 + i * 27); g.lineTo(176, 66 + i * 27); g.stroke(); }
      g.fillStyle = "#4b301c"; g.fillRect(134, 150, 44, 34);
    }
    var glow = g.createRadialGradient(128, 58, 2, 128, 80, 130); glow.addColorStop(0, "rgba(255,226,160,.75)"); glow.addColorStop(.35, "rgba(255,205,130,.2)"); glow.addColorStop(1, "rgba(0,0,0,.45)");
    g.fillStyle = glow; g.fillRect(0, 0, 256, 256);
  };
}

export function createDoors(ctx) {
  var scene = ctx.scene, smooth = ctx.smooth, list = [], kinds = [], m = new Matrix4(), n = new Matrix4(), none = new Matrix4().makeScale(0, 0, 0);
  function shape(boxes) {                           // boxes: [w, h, d, x, y, z] merged into one geometry
    var g = new Group(), any = ctx.wood;
    boxes.forEach(function (b) { var o = new Mesh(new BoxGeometry(b[0], b[1], b[2]), any); o.position.set(b[3], b[4], b[5]); g.add(o); });
    ctx.bake(g); return g.children[0].geometry;
  }
  function leaf(kind, w, h) {
    var b = [], i, e = kind === AUTO ? .045 : .1, t = kind === AUTO ? .07 : .09, low = kind === HOUSE ? .75 : kind === SHOP ? .6 : .12;
    [-1, 1].forEach(function (sd) { b.push([t, h, e, 0, h / 2, sd * (w - e) / 2]); });                               // stiles
    b.push([t, e * 1.3, w, 0, h - e * .65, 0], [t, e * 1.3, w, 0, e * .65, 0], [t, e, w, 0, low, 0]);                  // rails
    if (kind !== AUTO) {
      b.push([t * .5, low, w, 0, low / 2, 0]);                                                                        // solid lower panel with battens
      for (i = 1; i < 4; i++) b.push([t * .8, low, .035, 0, low / 2, (i / 4 - .5) * w]);
      var bars = kind === HOUSE ? 7 : 5, rows = kind === HOUSE ? 4 : 2;
      for (i = 1; i < bars; i++) b.push([t * .6, h - low, .03, 0, (h + low) / 2, (i / bars - .5) * w]);
      for (i = 1; i < rows; i++) b.push([t * .7, .035, w, 0, low + (h - low) * i / rows, 0]);
      b.push([t * 1.25, .34, .07, 0, 1.35, w / 2 - .06]);                                                              // finger pull
    } else b.push([t * 1.2, .7, .05, 0, 1.45, w / 2 - .1], [t * .4, .07, w * .9, 0, 1.75, 0]);                         // handle and warning strip
    return shape(b);
  }
  function instanced(geometry, material, count) {
    var mesh = new InstancedMesh(geometry, material, Math.max(1, count)); mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.frustumCulled = false; mesh.receiveShadow = true;
    for (var i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, none);
    scene.add(mesh); return mesh;
  }
  function room(shop) {
    var cv = document.createElement("canvas"); cv.width = cv.height = 256; paintRoom(shop)(cv.getContext("2d"));
    var map = new CanvasTexture(cv); map.colorSpace = SRGBColorSpace;
    return new MeshLambertMaterial({ map: map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: .2 });
  }
  var rooms = [room(false), room(true)], frames = [ctx.wood, ctx.darkWood, ctx.metal], panes = [ctx.paper, ctx.glass, ctx.glass];
  [HOUSE, SHOP, AUTO].forEach(function (kind) {
    var own = ctx.houses.filter(function (h) { return h.doorSpec && h.doorSpec.kind === kind; }); if (!own.length) { kinds.push(null); return; }
    var s = own[0].doorSpec, w = s.w / 2, low = kind === HOUSE ? .75 : kind === SHOP ? .6 : .12;
    kinds.push({
      frame: instanced(leaf(kind, w, s.h), frames[kind], own.length * 2),
      pane: instanced(new PlaneGeometry(w - .06, s.h - low).rotateY(Math.PI / 2).translate(0, (s.h + low) / 2, 0), panes[kind], own.length * 2),
      room: instanced(new PlaneGeometry(s.w, s.h).rotateY(Math.PI / 2).translate(0, s.h / 2, 0), rooms[kind ? 1 : 0], own.length)
    });
    own.forEach(function (h, i) {
      var g = h.group, side = g.position.x > 0 ? 1 : -1, r = g.rotation.y, lz = s.kind === AUTO ? h.doorSpec.z : h.doorSpec.z - w / 2, lx = h.doorSpec.x;
      var x = g.position.x + Math.cos(r) * lx + Math.sin(r) * lz, z = g.position.z - Math.sin(r) * lx + Math.cos(r) * lz;
      list.push({
        entry: h, kind: kind, i: i, w: w, x: x, z: z, inside: x + side * .95, from: h.delay + h.rise, to: h.until, open: 0, call: 0, key: "",
        level: function (ax) {                      // the floor on the way in: doorstep, and the veranda of a house
          var out = Math.abs(x) - Math.abs(ax);
          return kind === HOUSE ? out < 2.25 ? 1 : out < 3.5 ? .42 : 0 : kind === SHOP && out < .45 ? .5 : 0;
        }
      });
    });
  });
  function step(dt) {
    list.forEach(function (d) {
      d.call -= dt; var goal = d.call > 0 ? 1 : 0, rate = dt * (d.kind === AUTO ? 1.9 : 1.5);
      d.open += Math.max(-rate, Math.min(rate, goal - d.open));
    });
  }
  function update() {                               // place the leaves; only doors that changed since the last frame are touched
    list.forEach(function (d) {
      var g = d.entry.group, key = g.visible ? g.scale.y.toFixed(4) + "/" + d.open.toFixed(3) : "", k = kinds[d.kind], s = d.entry.doorSpec, slide = smooth(0, 1, d.open) * d.w * .94;
      if (key === d.key) return;
      d.key = key; if (g.visible) g.updateWorldMatrix(true, false);
      [0, 1].forEach(function (j) {                 // sliding pair: leaf 0 runs behind leaf 1; automatic: both move apart
        var z = s.z + (j ? 1 : -1) * d.w / 2 + (d.kind === AUTO ? (j ? 1 : -1) * slide : j ? 0 : slide);
        if (g.visible) m.multiplyMatrices(g.matrixWorld, n.makeTranslation(s.x + (d.kind === AUTO ? .32 : j ? .42 : .3), s.y, z)); else m.copy(none);
        k.frame.setMatrixAt(d.i * 2 + j, m); k.pane.setMatrixAt(d.i * 2 + j, m);
      });
      if (g.visible) m.multiplyMatrices(g.matrixWorld, n.makeTranslation(s.x + .2, s.y, s.z)); else m.copy(none);
      k.room.setMatrixAt(d.i, m);
      k.frame.instanceMatrix.needsUpdate = k.pane.instanceMatrix.needsUpdate = k.room.instanceMatrix.needsUpdate = true;
    });
  }
  function look(evening) { rooms.forEach(function (r) { r.emissiveIntensity = .18 + .75 * evening; }); }
  return { list: list, step: step, update: update, look: look };
}
