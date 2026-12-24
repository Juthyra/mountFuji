/* Cherry and ginkgo trees by the street, and everything that falls: petals, leaves, snow.
   createTrees(ctx) returns { grow(t), spots }; createFalling(ctx) returns { update(values, dt, light, scale) }.
   One tree is a branching skeleton with small cards of blossom or leaves on its twigs; near and far trees are two pairs of instanced meshes (wood, crown). */
import {
  BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, MeshDepthMaterial, MeshLambertMaterial, Object3D, Points, Quaternion, ShaderMaterial, Vector3
} from "three";
import { SEASON_GLSL, SNOW } from "./seasons.js";

// sprays of blossom (left half) and of leaves on a twig (right half), painted once. Green: where there is a leaf, red: its tone
function clusterMap(hash) {
  var cv = document.createElement("canvas"), g = cv.getContext("2d"), i, k; cv.width = 512; cv.height = 256; g.fillStyle = "rgb(128,0,0)"; g.fillRect(0, 0, 512, 256);
  for (i = 0; i < 44; i++) {
    var a = hash(i, 981) * 6.28, d = Math.sqrt(hash(i, 982)) * 98, tone = 40 + Math.round(hash(i, 983) * 190);
    g.save(); g.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); g.rotate(a); g.scale(1, .6 + .4 * hash(i, 984)); g.fillStyle = "rgb(" + tone + ",255,0)";
    for (k = 0; k < 5; k++) { g.rotate(Math.PI * .4); g.beginPath(); g.ellipse(10, 0, 10, 7.5, 0, 0, 6.3); g.fill(); }
    g.restore();
  }
  for (var twig = 0; twig < 7; twig++) {             // twigs fan out from the middle, leaves on both sides of each
    var dir = twig / 7 * 6.28 + hash(twig, 985);
    g.save(); g.translate(384, 128); g.rotate(dir);
    for (k = 0; k < 8; k++) {
      var side = k % 2 ? 1 : -1, len = 30 + hash(twig * 9 + k, 986) * 14, shade = 30 + Math.round(hash(twig * 9 + k, 987) * 170);
      g.save(); g.translate(14 + k * 11, side * 2); g.rotate(side * (.55 + hash(twig * 9 + k, 988) * .5));
      [[0, 0], [1, 45]].forEach(function (h) { g.fillStyle = "rgb(" + (shade + h[1]) + ",255,0)"; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * .4, h[0] ? 11 : -11, len, 0); g.closePath(); g.fill(); });      // two halves, folded along the rib
      g.restore();
    }
    g.restore();
  }
  var map = new CanvasTexture(cv); map.anisotropy = 4; return map;
}

/* One tree. street: a straight, pruned trunk that leaves the pavement clear below LIFT, with an upright oval crown.
   Otherwise an old field tree: a short trunk that divides into spreading limbs. */
var LIFT = 7.2;
function build(hash, street, perTwig, wide) {
  var seed = street ? 5000 : 0, wood = { p: [], n: [], i: [] }, twigs = [];
  function rand() { seed++; return hash(seed, 3131); }
  function wobble(k) { return new Vector3((rand() - .5) * k, (rand() - .5) * k, (rand() - .5) * k); }
  function tube(pts, radii, sides) {                // one smooth skin over a bent limb
    var start = wood.p.length / 3, u = new Vector3(.31, .05, .95), v = new Vector3(), t = new Vector3();
    pts.forEach(function (p, i) {
      t.subVectors(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize(); u.addScaledVector(t, -u.dot(t)).normalize(); v.crossVectors(t, u);
      for (var k = 0; k < sides; k++) {
        var a = k / sides * Math.PI * 2, x = u.x * Math.cos(a) + v.x * Math.sin(a), y = u.y * Math.cos(a) + v.y * Math.sin(a), z = u.z * Math.cos(a) + v.z * Math.sin(a);
        wood.p.push(p.x + x * radii[i], p.y + y * radii[i], p.z + z * radii[i]); wood.n.push(x, y, z);
        if (i) { var q = start + (i - 1) * sides + k, w = start + (i - 1) * sides + (k + 1) % sides; wood.i.push(q, w, q + sides, w, w + sides, q + sides); }
      }
    });
  }
  function limb(at, dir, length, r, depth) {        // bends upward toward the light, then divides
    var pts = [at.clone()], radii = [r], d = dir.clone(), n = depth > 1 ? 5 : 3, i;
    for (i = 1; i <= n; i++) { d.add(wobble(.42)); d.y += .1; d.normalize(); pts.push(pts[i - 1].clone().addScaledVector(d, length / n)); radii.push(r * (1 - (depth ? .42 : .85) * i / n)); }
    tube(pts, radii, depth > 2 ? 9 : depth > 1 ? 6 : 4);
    if (depth < 2) for (i = depth ? 2 : 1; i <= n; i++) twigs.push(pts[i]);
    if (!depth) return;
    var kids = depth > 2 ? 4 : 3, turn = rand() * 6.28;
    for (i = 0; i < kids; i++) {
      var from = pts[i ? n : n - 1], a = turn + i / kids * 6.28 + (rand() - .5), open = .45 + rand() * .5, side = new Vector3(Math.cos(a), .1, Math.sin(a)), next = d.clone().multiplyScalar(Math.cos(open)).addScaledVector(side, Math.sin(open));
      next.y = Math.max(next.y, rand() * .15); limb(from, next.normalize(), length * (.62 + rand() * .22), radii[n] * .72, depth - 1);
    }
  }
  var i, a, trunk = [], radii = [];
  if (street) {
    for (i = 0; i <= 10; i++) { trunk.push(new Vector3(Math.sin(i * 1.1) * .06 * i / 4, -.1 + i * 1.3, Math.cos(i * .9) * .05 * i / 4)); radii.push(i ? .29 * (1 - i / 11) + .02 : .44); }
    trunk.splice(1, 0, new Vector3(0, .45, 0)); radii.splice(1, 0, .31); tube(trunk, radii, 10);
    for (i = 0; i < 17; i++) {
      var f = i / 16, y = LIFT + .1 + f * 5, girth = 1.15 + 1.25 * Math.sin(Math.PI * (.22 + .72 * f)); a = i * 2.4 + rand() * .5;
      limb(new Vector3(0, y, 0), new Vector3(Math.cos(a), .55 + f * .8, Math.sin(a)).normalize(), girth, .1 * (1 - f * .55), 1);
    }
    twigs.push(new Vector3(0, 13, 0), new Vector3(.2, 13.3, .1));
  } else {
    for (i = 0; i <= 5; i++) { trunk.push(new Vector3(Math.sin(i * .8) * .16, -.1 + i * .95, Math.cos(i * .7) * .12 - .12)); radii.push([.95, .62, .52, .48, .46, .46][i]); }
    tube(trunk, radii, 11); a = rand() * 6;
    for (i = 0; i < 5; i++) limb(trunk[i === 4 ? 5 : 4].clone().add(new Vector3(0, i * .12, 0)), new Vector3(Math.cos(a + i * 1.57), i === 4 ? 2.4 : .75 + rand() * .5, Math.sin(a + i * 1.57)).normalize(), 3.7 + rand() * .8, .3, 3);
  }
  var middle = new Vector3(), reach = new Vector3(); twigs.forEach(function (t) { middle.add(t); }); middle.divideScalar(twigs.length); if (!street) middle.y -= 1;
  twigs.forEach(function (t) { reach.x = Math.max(reach.x, Math.hypot(t.x - middle.x, t.z - middle.z)); reach.y = Math.max(reach.y, Math.abs(t.y - middle.y)); });
  var pos = [], nor = [], corner = [], card = [], index = [], q = new Quaternion(), n = 0;
  twigs.forEach(function (t) {
    for (var i = 0; i < perTwig; i++) {
      var c = t.clone().add(wobble(street ? 1 : 1.5)), out = c.clone().sub(middle), size = (.5 + rand() * .35) * wide, id = rand();
      if (street) c.y = Math.max(c.y, LIFT + size * .6);
      var depth = Math.min(1, Math.hypot(out.x / reach.x, out.y / reach.y, out.z / reach.x)), shade = .4 + .6 * Math.pow(depth, 1.6) * (.72 + .28 * Math.min(1, Math.max(0, out.y / reach.y * .5 + .5)));      // dark inside and underneath
      out.y = out.y * 1.2 + .6; out.normalize().addScaledVector(wobble(1), .75).normalize(); q.set(rand() - .5, rand() - .5, rand() - .5, rand() - .5).normalize();
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (e) {
        var o = new Vector3(e[0], e[1], 0).multiplyScalar(size).applyQuaternion(q); pos.push(c.x, c.y, c.z); nor.push(out.x, out.y, out.z); corner.push(o.x, o.y, o.z); card.push(e[0], e[1], id, shade);
      });
      index.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
    }
  });
  function pack(p, nn, idx) { var g = new BufferGeometry(); g.setIndex(idx); g.setAttribute("position", new Float32BufferAttribute(p, 3)); g.setAttribute("normal", new Float32BufferAttribute(nn, 3)); return g; }
  var crown = pack(pos, nor, index); crown.setAttribute("corner", new Float32BufferAttribute(corner, 3)); crown.setAttribute("card", new Float32BufferAttribute(card, 4));
  return { timber: pack(wood.p, wood.n, wood.i), crown: crown };
}

export function createTrees(ctx) {                   // ctx: scene, hash, houses, seasons, wind, signs, cityAt, delayAt(z)
  var hash = ctx.hash, spots = [];
  // is a circle free of every building that stands at some time between from and until?
  function free(x, z, r, from, until) {
    return ctx.houses.every(function (h) { var f = h.foot; return !f || h.delay > until || h.until < from || Math.abs(x - f.x) > f.hx + r || Math.abs(z - f.z) > f.hz + r; });
  }
  function put(x, z, size, from, until, ginkgo) { spots.push({ x: x, z: z, size: size, from: from, until: until, ginkgo: ginkgo ? 1 : 0, on: -1 }); }
  [-1, 1].forEach(function (sd, k) {
    put(sd * (31 + k * 2), -57 - k * 2, 1, .2, Infinity); put(sd * (52 - k * 3), -72 + k * 3, 1.12, .5, Infinity);      // on the open ground in front, in every era
    var i, z;
    for (i = 0; i < 12; i++) {                      // in the fields, until the city needs the land
      z = -88 - i * 26 - hash(i, 910 + k) * 10; var x = sd * (44 + hash(i, 920 + k) * 26);
      if (free(x, z, 4.6, 0, ctx.cityAt)) put(x, z, .75 + hash(i, 930 + k) * .4, .6 + i * .15, ctx.cityAt + .3 + i * .1);
    }
    // street trees between the lamps, the poles, the crossing and the gates
    var busy = [[-94, 18], [-112, 6], [-190, 7]]; for (i = 0; i < 14; i++) { busy.push([-58 - i * 30 - (sd > 0 ? 13 : 0), 4.5]); if (sd < 0) busy.push([-46 - i * 47, 4.5]); }
    ctx.signs.forEach(function (g) { if (g[0] * sd > 0 && Math.abs(g[0]) < 19) busy.push([g[2], 3.2]); });      // and never in front of a sign
    for (z = -50, i = 0; z > -400; z -= 1) {
      if (busy.some(function (b) { return Math.abs(z - b[0]) < b[1]; })) continue;
      put(sd * 13.95, z, .95 + hash(i, 940 + k) * .1, ctx.delayAt(z), Infinity, i % 3 === 2); i++; z -= 17;
    }
  });
  // four sets: field and street trees, near and far; from FAR on, fewer leaf clusters, each one larger
  var FAR = -125, groups = [[], [], [], []], dummy = new Object3D(); spots.sort(function (a, b) { return b.z - a.z; });
  spots.forEach(function (s) { s.group = (s.z < FAR ? 1 : 0) + (Math.abs(s.x) < 18 ? 2 : 0); s.slot = groups[s.group].push(s) - 1; });
  var bark = ctx.seasons.dress(new MeshLambertMaterial({ color: 0x6a5a50 }), "bark");
  var leaves = new MeshLambertMaterial({ color: 0xffffff, side: DoubleSide }), depth = new MeshDepthMaterial({ side: DoubleSide });
  var SHAPE = "transformed += corner * step(card.z, cover * 1.02 - .01) * mix(1.0, .85, bloom);", ATTR = "\nattribute vec3 corner; attribute vec4 card;\n" + SEASON_GLSL;
  var clusters = { value: clusterMap(hash) };
  leaves.onBeforeCompile = function (sh) {
    Object.assign(sh.uniforms, ctx.seasons.uniforms, { clusters: clusters, wind: ctx.wind });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>" + ATTR + "\nattribute vec2 kind; uniform float wind; varying vec4 vCard; varying vec2 vKind;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvCard = card; vKind = kind; " + SHAPE + "\ntransformed += (vec3(.09, .03, .05) * sin(wind * 1.3 + position.x * .7 + position.y * .5 + kind.y * 9.0) + corner.yzx * .07 * sin(wind * 4.0 + card.z * 40.0)) * smoothstep(3.0, 9.0, position.y);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec4 vCard; varying vec2 vKind; uniform sampler2D clusters;\n" + SEASON_GLSL)
      .replace("#include <normal_fragment_begin>", "float faceDirection = 1.0; vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;")      // cards are lit as part of the round crown, whichever way they face
      .replace("#include <color_fragment>", [
        "{ float id = vCard.z; vec2 at = vCard.xy * .47 + .5; if (fract(id * 7.0) > .5) at.x = 1.0 - at.x; if (fract(id * 13.0) > .5) at = at.yx;",
        "  vec4 cluster = texture2D(clusters, vec2(at.x * .5 + (bloom > .5 && vKind.x < .5 ? 0.0 : .5), at.y)); if (cluster.g < .38) discard; float glow = cluster.r;",
        "  vec3 blossom = mix(vec3(.9, .5, .62), vec3(.98, .8, .85), glow), green = mix(vec3(.045, .12, .022), vec3(.15, .27, .055), glow) * mix(vec3(.85, .95, 1.0), vec3(1.25, 1.08, .8), fract(vKind.y * 7.0) * .6 + fract(id * 23.0) * .4);",
        "  vec3 red = mix(vec3(.42, .035, .02), vec3(.78, .2, .03), fract(glow + vKind.y)), gold = mix(vec3(.72, .4, .03), vec3(.9, .6, .07), glow);",
        "  float turned = smoothstep(0.0, .35, autumn * 1.35 - id * .35 - .0);",                                                 // leaves change one after another
        "  vec3 c = mix(green, mix(blossom, vec3(.26, .44, .09), vKind.x), bloom); c = mix(c, mix(red, gold, vKind.x), turned);",
        "  diffuseColor.rgb = c * mix(vCard.w, 1.0, bloom * .45) * 1.12; diffuseColor.rgb = mix(diffuseColor.rgb, " + SNOW + ", snow * .8); }"
      ].join("\n"))
      .replace("#include <opaque_fragment>", "#if NUM_DIR_LIGHTS > 0\noutgoingLight += diffuseColor.rgb * vec3(1.15, 1.1, .7) * directionalLights[0].color * .1 * vCard.w * max(0.0, .25 - dot(normal, directionalLights[0].direction));\n#endif\n#include <opaque_fragment>");      // sunlight shining through the leaves
  };
  depth.onBeforeCompile = function (sh) { Object.assign(sh.uniforms, ctx.seasons.uniforms); sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>" + ATTR).replace("#include <begin_vertex>", "#include <begin_vertex>\n" + SHAPE.replace("corner *", "corner * .75 *")); };
  var meshes = groups.map(function (list, k) {
    var geo = build(hash, k > 1, [4, 1, 7, 3][k], [1.05, 2, .82, 1.2][k]);
    geo.crown.setAttribute("kind", new InstancedBufferAttribute(new Float32Array([].concat.apply([], list.map(function (s, i) { return [s.ginkgo, hash(i, 950 + k)]; }))), 2));
    var pair = [new InstancedMesh(geo.timber, bark, list.length), new InstancedMesh(geo.crown, leaves, list.length)]; pair[1].customDepthMaterial = depth;
    pair.forEach(function (m) { m.frustumCulled = false; m.castShadow = true; ctx.scene.add(m); }); return pair;
  });
  function grow(t) {
    var changed = false;
    spots.forEach(function (s, i) {
      var p = Math.min(1, Math.max(0, (t - s.from) / 2)), gone = Math.min(1, Math.max(0, (t - s.until) / .8)), on = (1 - Math.pow(1 - p, 3)) * (1 - gone * gone);
      if (on === s.on) return; s.on = on; changed = true;
      dummy.position.set(s.x, Math.abs(s.x) < 18 ? .4 : 0, s.z); dummy.rotation.y = hash(i, 960) * 6.28; dummy.scale.set(s.size * on, s.size * on, s.size * on); dummy.updateMatrix();
      meshes[s.group].forEach(function (m) { m.setMatrixAt(s.slot, dummy.matrix); });
    });
    if (changed) meshes.forEach(function (pair) { pair.forEach(function (m) { m.instanceMatrix.needsUpdate = true; }); });
    meshes.forEach(function (pair) { pair[1].visible = ctx.seasons.values.cover > .01; });       // bare in winter: nothing to draw
  }
  var lowest = 99;                                   // lowest leaf over the pavement, for the tests
  [2, 3].forEach(function (k) { var a = meshes[k][1].geometry.attributes; for (var i = 0; i < a.position.count; i++) lowest = Math.min(lowest, (a.position.getY(i) + a.corner.getY(i)) * .95 + .4); });
  return { grow: grow, spots: spots, lowestLeaf: lowest };
}

export function createFalling(ctx) {                 // ctx: scene, hash
  var COUNT = 2600, pos = [], data = [], i, tint = new Color(), PETAL = 0, LEAF = 1, FLAKE = 2;
  for (i = 0; i < COUNT; i++) { pos.push((ctx.hash(i, 971) - .5) * 2, ctx.hash(i, 972), Math.pow(ctx.hash(i, 973), 1.4)); data.push(ctx.hash(i, 974), ctx.hash(i, 975), i / COUNT); }
  var geo = new BufferGeometry(); geo.setAttribute("position", new Float32BufferAttribute(pos, 3)); geo.setAttribute("bit", new Float32BufferAttribute(data, 3));
  var u = { time: { value: 0 }, kind: { value: 0 }, amount: { value: 0 }, light: { value: tint }, scale: { value: 1 } };
  var points = new Points(geo, new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: u,
    vertexShader: [
      "attribute vec3 bit; uniform float time, kind, amount, scale; varying vec3 vBit; varying float vSpin, vFade;",
      "void main() {",
      "  float speed = kind < 1.5 ? 2.6 + 1.8 * bit.x : 4.2 + 2.6 * bit.x, deep = 9.0 + position.z * 150.0, top = 14.0 + deep * .5, wind = kind < 1.5 ? 1.7 : 1.1;",
      "  float y = top - mod(time * speed + position.y * top, top), wide = 12.0 + deep * .75, w = 1.1 + bit.y * 1.3;",
      "  float x = mod(position.x * wide + time * wind + wide, wide * 2.0) - wide + sin(time * w + bit.x * 40.0) * (kind < 1.5 ? 1.3 : .5);",
      "  vec4 eye = modelViewMatrix * vec4(x, y + .1, -deep + cos(time * w * .8 + bit.y * 30.0) * .8, 1.0);",
      "  vBit = bit; vSpin = time * (1.2 + bit.y * 2.4) + bit.x * 20.0; vFade = step(bit.z, amount) * smoothstep(0.0, 1.5, y) * smoothstep(kind < 1.5 ? 15.0 : 8.0, kind < 1.5 ? 22.0 : 13.0, deep);",
      "  float size = kind < .5 ? .3 : kind < 1.5 ? .5 : .16 + .16 * bit.y;",
      "  gl_PointSize = vFade > 0.0 ? clamp(size * scale / -eye.z, 1.5, 48.0) : 0.0; gl_Position = projectionMatrix * eye;",
      "}"
    ].join("\n"),
    fragmentShader: [
      "uniform float kind; uniform vec3 light; varying vec3 vBit; varying float vSpin, vFade;",
      "void main() {",
      "  if (vFade <= 0.0) discard; vec2 q = gl_PointCoord * 2.0 - 1.0; float a; vec3 c;",
      "  if (kind > 1.5) { a = 1.0 - smoothstep(.35, 1.0, length(q)); c = vec3(.95, .97, 1.0); }",
      "  else {",
      "    float s = sin(vSpin * .7), k = cos(vSpin * .7); q = vec2(q.x * k - q.y * s, q.x * s + q.y * k); q.x /= .3 + .7 * abs(cos(vSpin));",        // turning over as it falls
      "    if (kind < .5) { a = 1.0 - smoothstep(.62, .74, length(q * vec2(1.35, .85)) + .35 * max(0.0, q.y - .45) * (1.0 - smoothstep(0.0, .25, abs(q.x)))); c = mix(vec3(.93, .58, .68), vec3(.99, .85, .89), vBit.y); }",
      "    else { float g = atan(q.x, q.y + (vBit.y > .66 ? .6 : 0.0)), rim = vBit.y > .66 ? 1.3 - .16 * exp(-g * g * 60.0) - 1.3 * smoothstep(.75, .95, abs(g)) : abs(g) > 2.6 ? .3 : .62 + .24 * cos(g * 3.4) * cos(g * .4) + .06 * cos(g * 17.0); a = 1.0 - smoothstep(rim - .06, rim + .04, length(q + vec2(0.0, vBit.y > .66 ? .6 : 0.0)));",        // ginkgo fan or maple star
      "      c = vBit.y > .66 ? vec3(.85, .55, .06) : mix(vec3(.5, .05, .02), vec3(.8, .25, .03), vBit.x); }",
      "  }",
      "  gl_FragColor = vec4(c * light, a * vFade * (kind > 1.5 ? .85 : .95));",
      "  #include <colorspace_fragment>",
      "}"
    ].join("\n")
  }));
  points.frustumCulled = false; points.renderOrder = 3; ctx.scene.add(points);
  return {
    update: function (v, dt, light, scale) {
      var kind = v.s < 1.5 || v.s > 3.9 ? PETAL : v.s < 3 ? LEAF : FLAKE;
      u.time.value += dt; u.kind.value = kind; u.amount.value = kind === PETAL ? v.petals * .2 : kind === LEAF ? v.leaves * .11 : v.flakes; u.scale.value = scale; tint.copy(light); points.visible = u.amount.value > 0;
      return points.visible ? ["petals", "leaves", "snow"][kind] : "";
    }
  };
}
