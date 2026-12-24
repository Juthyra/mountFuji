/* 3D prototype, step 1: sky (CSS), ground, Mount Fuji with hills and mist, the street, torii gate and village. The current app in src/ is not touched.
   The framing copies the 2D version's 1600x900 picture: horizon at y=592, summit at y=208, cropped like "slice". */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Mesh, MeshLambertMaterial, BufferGeometry, Float32BufferAttribute,
  PlaneGeometry, BoxGeometry, Group, Points, ShaderMaterial, Vector2, Vector3, Plane, MeshPhongMaterial, PCFShadowMap, SphereGeometry, Sprite, SpriteMaterial, AdditiveBlending, Shape, ShapeGeometry, Line, LineBasicMaterial, ExtrudeGeometry, HemisphereLight, DirectionalLight, Color, Fog,
  MeshBasicMaterial, InstancedMesh, ConeGeometry, CylinderGeometry, IcosahedronGeometry, Object3D, CanvasTexture, SRGBColorSpace, DoubleSide
} from "three";
import { createPeople } from "./people.js";
import { createVehicles } from "./vehicles.js";
import { createDoors, HOUSE, SHOP, AUTO } from "./doors.js";
import { createSeasons, SEASON_GLSL, GROUND_GLSL } from "./seasons.js";
import { createTrees, createFalling } from "./trees.js";
import { createGrass } from "./grass.js";
import { createLabels } from "./labels.js";
import { createClock, TOWN_AT, CITY_AT, NEON_AT } from "./clock.js";

var REF = { w: 1600, h: 900, horizon: 592, focal: 1236 };
var seasons = createSeasons();
var EYE = 12, DIST = 2000;                        // camera height and distance to the mountain
var FUJI = { height: 632, halfTop: 45, halfBase: 690, exp: 1.5, snowFrom: .6 };

var renderer = new WebGLRenderer({ antialias: true, alpha: true });
document.body.appendChild(renderer.domElement);

var scene = new Scene();
scene.fog = new Fog(0xdcedf6, 800, 7000);         // haze toward the horizon colour

var camera = new PerspectiveCamera(40, 1, 5, 12000);
camera.position.set(0, EYE, 0);

var hemi = new HemisphereLight(0xdff0ff, 0x8a8578, 1.7);
scene.add(hemi);
var sun = new DirectionalLight(0xfff1d6, 2.5);
scene.add(sun, sun.target);
sun.target.position.set(0, 0, -230);                       // the shadow map covers the street and the city
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0006; sun.shadow.normalBias = .25;
sun.shadow.camera.left = sun.shadow.camera.bottom = -240; sun.shadow.camera.right = sun.shadow.camera.top = 240;
sun.shadow.camera.near = 50; sun.shadow.camera.far = 1100;
renderer.localClippingEnabled = true; renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap; renderer.shadowMap.autoUpdate = false;

// repeatable value noise in 0..1, so the landscape looks the same on every visit
function hash(i, j) { var v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); }
function vnoise(x, y) {
  var i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  var a = hash(i, j) + (hash(i + 1, j) - hash(i, j)) * u, b = hash(i, j + 1) + (hash(i + 1, j + 1) - hash(i, j + 1)) * u;
  return a + (b - a) * v;
}
function fbm(x, y) { return (vnoise(x, y) * 4 + vnoise(x * 2.1, y * 2.1) * 2 + vnoise(x * 4.3, y * 4.3)) / 7; }
function smooth(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

// a smooth-shaded surface from a (cols+1) x (rows+1) grid of points; point(u, v) returns [x, y, z, Color]
function surface(cols, rows, point, kind, strength) {      // kind: how the seasons colour it (seasons.js)
  var pos = [], col = [], index = [], extra = [], i, j;
  for (j = 0; j <= rows; j++) for (i = 0; i <= cols; i++) {
    var p = point(i / cols, j / rows);
    pos.push(p[0], p[1], p[2]); col.push(p[3].r, p[3].g, p[3].b); if (p[4] !== undefined) extra.push(p[4]);
  }
  for (j = 0; j < rows; j++) for (i = 0; i < cols; i++) {
    var k = j * (cols + 1) + i, below = k + cols + 1;
    index.push(k, k + 1, below, k + 1, below + 1, below);
  }
  var geo = new BufferGeometry();
  geo.setIndex(index);
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new Float32BufferAttribute(col, 3));
  if (extra.length) geo.setAttribute("snowAt", new Float32BufferAttribute(extra, 1));
  geo.computeVertexNormals();
  return new Mesh(geo, seasons.dress(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), kind, strength));
}

function buildFuji() {
  var high = new Color(0x6787b8), low = new Color(0x49699c), foot = new Color(0x46677a);
  var mesh = surface(480, 150, function (u, t) {                             // t: 0 summit, 1 foot
    var a = u * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a);
    // gullies run down the slope: noise that varies around the mountain and only slowly downward (sampled on a circle: no seam)
    var w = a + (fbm(cx * 9 + t * 7, cz * 9 - t * 7) - .5) * .34 * t;               // bend the angle on the way down
    var gx = Math.cos(w), gz = Math.sin(w);
    var wide = fbm(gx * 6 + 20, gz * 6 + t * 3), fine = fbm(gx * 19 + 50 + t * 4, gz * 19 + t * 9);
    var rough = fbm(cx * 30 + t * 38, cz * 30 - t * 38);                            // rocky grain
    var relief = ((wide - .5) * .17 + (fine - .5) * .055 + (rough - .5) * .022) * smooth(0, .3, t);
    var r = (FUJI.halfTop + (FUJI.halfBase - FUJI.halfTop) * Math.pow(t, FUJI.exp)) * (1 + relief + .035 * Math.sin(a * 2 + 1) * smooth(.15, .7, t));
    var y = FUJI.height * (1 - t) - smooth(.12, 0, t) * fbm(cx * 5, cz * 5) * 26;        // broken crater rim
    var h = y / FUJI.height;
    // snow reaches far down in long thin tongues (the gullies) and stops high on the ridges
    var tongue = Math.pow(fbm(gx * 13 + 3, gz * 13 + t * 3.5), 3), line = .73 - tongue * .7 - (fbm(cx * 4 + 9, cz * 4) - .5) * .2 + (fbm(gx * 40, gz * 40 + t * 30) - .5) * .24;
    var rock = low.clone().lerp(high, smooth(.15, .65, h)).lerp(foot, smooth(.34 + (wide - .5) * .5, .06, h));     // forest climbs unevenly
    rock.multiplyScalar(.94 + (fine - .5) * .2 + (rough - .5) * .3);
    return [cx * r, y, cz * r, rock, h - line];                                    // the shader draws the snow, its line moves with the seasons
  }, "fuji");
  mesh.position.set(0, 0, -DIST);
  return mesh;
}
scene.add(buildFuji());

// ---- trees: two shapes, built once and drawn many times (instancing). Each is about 2 units tall, standing on y = 0.
function tree(parts) {                             // parts: [geometry, brightness rgb]
  var pos = [], col = [], leaf = [];
  parts.forEach(function (part) {
    var g = part[0].index ? part[0].toNonIndexed() : part[0], p = g.attributes.position;
    for (var i = 0; i < p.count; i++) {
      var y = p.getY(i), light = .72 + .34 * Math.min(1, y / 2);             // darker low down, lighter at the top
      pos.push(p.getX(i), y, p.getZ(i)); leaf.push(part[1] === TRUNK ? 0 : 1);
      col.push(part[1][0] * light, part[1][1] * light, part[1][2] * light);
    }
  });
  var geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new Float32BufferAttribute(col, 3)); geo.setAttribute("leaf", new Float32BufferAttribute(leaf, 1));
  geo.computeVertexNormals();
  return geo;
}
var TRUNK = [1.5, .75, .55];                       // multiplied by the tree's green, this reads as brown bark
function trunk(h, r) { return [new CylinderGeometry(r * .6, r, h, 5, 1, true).translate(0, h / 2, 0), TRUNK]; }

function pineGeometry() {                          // tiers of drooping, ragged branches
  var parts = [trunk(.55, .09)];
  [[.62, .36, .66], [.56, .7, .62], [.46, 1.06, .58], [.35, 1.4, .52], [.22, 1.7, .42]].forEach(function (t, k) {      // radius, base height, tier height
    var g = new ConeGeometry(t[0], t[2], 11, 1, true), p = g.attributes.position;
    for (var i = 0; i < p.count; i++) {
      if (p.getY(i) > 0) continue;                  // the rim: alternate long and short branch tips
      var n = Math.round(Math.atan2(p.getZ(i), p.getX(i)) / (Math.PI * 2) * 11 + 11) % 11;
      var out = (n % 2 ? .7 : 1.08) + (hash(n, k) - .5) * .28;
      p.setXYZ(i, p.getX(i) * out, p.getY(i) - (n % 2 ? 0 : .09), p.getZ(i) * out);
    }
    g.rotateY(k * 1.9).translate(0, t[1] + t[2] / 2, 0);
    parts.push([g, [1, 1, 1]]);
  });
  return tree(parts);
}
function leafyGeometry() {                         // a trunk and a crown made of several uneven clumps of leaves
  var parts = [trunk(.95, .11)];
  [[0, 1.25, 0, .55], [-.42, 1.05, .1, .38], [.44, 1.1, -.05, .4], [.08, 1.66, 0, .36], [-.2, 1.45, .3, .34], [.25, .98, .32, .3]].forEach(function (c, k) {
    var g = new IcosahedronGeometry(c[3], 1), p = g.attributes.position;
    for (var i = 0; i < p.count; i++) {
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i), bump = 1 + (hash(Math.round(x * 40) + k, Math.round(y * 40) + Math.round(z * 40) * 7) - .5) * .5;
      p.setXYZ(i, x * bump, y * bump, z * bump);
    }
    g.translate(c[0], c[1], c[2]);
    parts.push([g, [1.12, 1.1, .9]]);
  });
  return tree(parts);
}
var PINE = pineGeometry(), LEAFY = leafyGeometry();
var BARK_AND_LEAF = ["pine", "leafy"].map(function (kind) { return seasons.dress(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), kind); });

// plant `spots` ([x, y, z, size]) with a mix of both kinds, each with its own green, turn and proportions
function plant(spots, color, seed) {
  var base = new Color(color), dummy = new Object3D();
  [PINE, LEAFY].forEach(function (geometry, kind) {
    var mine = spots.filter(function (p, i) { return (hash(i, seed + 7) < .68 ? 0 : 1) === kind; });
    var mesh = new InstancedMesh(geometry, BARK_AND_LEAF[kind], mine.length);
    mine.forEach(function (p, i) {
      var size = p[3] * (kind ? .88 : 1);
      dummy.position.set(p[0], p[1], p[2]);
      dummy.rotation.y = hash(i, seed + 4) * Math.PI * 2;
      dummy.scale.set(size * (.85 + .3 * hash(i, seed + 5)), size, size * (.85 + .3 * hash(i, seed + 5)));
      dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, base.clone().multiplyScalar(.7 + .6 * hash(i, seed + 3)));
    });
    scene.add(mesh);
  });
}

// Mountain ranges around Fuji. Each peak is [x, height, width]; far ranges are bluer, near ones carry trees.
function buildRange(z, depth, peaks, color, seed, trees) {
  var base = new Color(color);
  function height(x, v) {
    var h = 0;
    peaks.forEach(function (p) { h = Math.max(h, p[1] * Math.exp(-Math.pow(Math.abs(x - p[0]) / p[2], 1.8))); });
    // spurs: ridges that run from the crest down toward the viewer, shifting sideways as they descend
    var spur = 1 - Math.abs(fbm((x + (v - .5) * depth * .7) / 85 + seed, v * 2.5) * 2 - 1);
    var crest = .62 + .7 * fbm(x / 150 + seed, v * 3) + .16 * fbm(x / 34, v * 7 + seed);
    return h * Math.pow(Math.sin(v * Math.PI), .9) * crest * (.72 + .36 * spur) - 2;
  }
  scene.add(surface(420, 60, function (u, v) {
    var x = (u - .5) * 5200;
    var c = base.clone().multiplyScalar(.86 + .28 * fbm(x / 26 + seed, v * 26));
    return [x, height(x, v), z + (v - .5) * depth, c];
  }, "range", trees ? 1 : z < -2000 ? .15 : .45));
  if (!trees) return;
  var spots = [];
  for (var i = 0; spots.length < trees && i < trees * 4; i++) {
    var x = (hash(i, seed) - .5) * 3200, v = .3 + hash(i, seed + 1) * .7, y = height(x, v);
    if (y < 3 || fbm(x / 70, v * 9 + seed) < .42) continue;                 // clearings
    spots.push([x, y - 1, z + (v - .5) * depth, 5 + hash(i, seed + 2) * 3.5]);
  }
  plant(spots, color, seed);
}
// far to near
buildRange(-2900, 600, [[-1800, 250, 500], [-1330, 215, 430], [-920, 185, 390], [-520, 120, 420], [600, 125, 420], [990, 205, 380], [1400, 235, 430], [1850, 225, 500]], 0x5d7fa6, 5, 0);
buildRange(-1750, 500, [[-1250, 180, 320], [-880, 135, 290], [-560, 80, 260], [640, 90, 260], [920, 148, 280], [1290, 170, 320]], 0x4a6d78, 23, 0);
buildRange(-1150, 380, [[-790, 140, 230], [-430, 58, 150], [700, 112, 230], [1060, 135, 220]], 0x43674e, 11, 1700);
buildRange(-800, 260, [[-660, 56, 210], [-1000, 92, 220], [560, 40, 180], [920, 74, 220]], 0x3d5f3f, 37, 1400);

// a few closer groves on both sides of the future street, near enough to see the shape of each tree
var groves = [];
[[-330, -520], [-215, -640], [-500, -600], [300, -560], [440, -470], [230, -700]].forEach(function (c, g) {
  for (var i = 0; i < 13; i++) groves.push([c[0] + (hash(i, g) - .5) * 110, 0, c[1] + (hash(i, g + 20) - .5) * 90, 9 + hash(i, g + 40) * 7]);
});
plant(groves, 0x477a42, 71);

// ---- surfaces: every wall, roof and window is textured by the shader from its position (no image files) ----
var PLASTER = 1, CONCRETE = 2, WOOD = 3, TILE = 4, THATCH = 5, ASPHALT = 6, STONE = 7, GLASS = 8, LEAF = 9, PAVERS = 10, KERB = 11, TACTILE = 12, PAINT = 13, YARD = 14, DIRT = 15, CARPAINT = 16;
// what the glass mirrors: the sky colours of the moment, and the sun or moon exactly where it is drawn
var mirror = { sunDir: { value: new Vector3(0, 1, 0) }, sunTint: { value: new Color() }, sunPower: { value: 1 },
  skyTop: { value: new Color() }, skyMid: { value: new Color() }, skyLow: { value: new Color() }, trodden: { value: 0 } };       // trodden: 0 village track, 1 busy town street
var SURFACE_GLSL = [
  "varying vec3 vP; varying vec3 vN; varying vec3 vW; varying vec2 vS;",
  "uniform vec3 sunDir, sunTint, skyTop, skyMid, skyLow; uniform float sunPower, trodden;", SEASON_GLSL,
  "float h2(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }",
  "float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);",
  "  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }",
  "float f2(vec2 p) { return n2(p) * .55 + n2(p * 2.1 + 3.7) * .3 + n2(p * 4.3 + 9.1) * .15; }"
].join("\n");
var PATTERN_GLSL = [
  "{",
  "  float near = 1.0 - smoothstep(110.0, 330.0, length(vViewPosition));",                      // fine detail fades out before it can flicker
  "  float u = abs(vN.x) > .5 ? vP.z : vP.x, y = vP.y, k = 1.0; vec2 s = vS;",
  "  float big = f2(vec2(u * .22, y * .3) + s);",
  "  #if KIND == 1 || KIND == 2",                                                                // plaster, concrete: stains, rain streaks, dirty foot
  "    k = .8 + .36 * big;",
  "    k *= 1.0 - .26 * smoothstep(.5, .85, n2(vec2(u * 1.5, y * .07) + s));",
  "    k *= 1.0 + (n2(vec2(u, y) * 5.0 + s) - .5) * .16 * near;",
  "    k *= mix(.68, 1.0, smoothstep(0.0, 3.2, y + big));",
  "  #endif",
  "  #if KIND == 2",
  "    k *= 1.0 - .2 * near * (1.0 - smoothstep(.0, .05, abs(fract((y - 4.4) / 3.3 + .5) - .5)));",  // casting joints
  "  #endif",
  "  #if KIND == 3",                                                                             // wood: separate weathered boards
  "    float b = u / .62; k = .62 + .5 * h2(vec2(floor(b), 3.0) + floor(s)) + (n2(vec2(u * 13.0, y * .8) + s) - .5) * .4 * near;",
  "    k *= 1.0 - .5 * near * (1.0 - smoothstep(.0, .09, .5 - abs(fract(b) - .5)));",
  "    k *= mix(.66, 1.0, smoothstep(0.0, 2.6, y));",
  "  #endif",
  "  #if KIND == 4",                                                                             // tiles: overlapping courses
  "    float c = vP.z / .7, r = abs(vP.x) / .85; k = .72 + .42 * h2(vec2(floor(c), floor(r)) + floor(s));",
  "    k = mix(.92, k, .35 + .65 * near); k *= 1.0 - .45 * near * smoothstep(.72, 1.0, fract(r));",
  "    k *= 1.0 - .35 * near * smoothstep(.3, .5, abs(fract(c) - .5)); k *= .82 + .36 * f2(vP.xz * .3 + s);",
  "  #endif",
  "  #if KIND == 5",                                                                             // thatch: combed straw, a little moss
  "    k = .62 + .7 * mix(.5, n2(vec2(vP.z * 8.0, vP.x * 1.1) + s), .35 + .65 * near); k *= .82 + .16 * smoothstep(0.0, .5, fract(abs(vP.x) / 1.5));",
  "    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .18, .06), .55 * smoothstep(.52, .75, f2(vP.xz * .35 + s)));",
  "  #endif",
  "  #if KIND == 6",                                                                             // asphalt: patches, grit, worn wheel tracks
  "    k = .78 + .36 * f2(vW.xz * vec2(.16, .05)) + (n2(vW.xz * 4.0) - .5) * .3 * near;",
  "    k *= 1.0 + .1 * (1.0 - smoothstep(.4, 1.5, abs(abs(abs(vW.x) - 4.4) - 1.5)));",
  "  #endif",
  "  #if KIND == 7",
  "    k = .8 + .32 * f2(vW.xz * .23) + (n2(vW.xz * 3.0 + vW.y * 2.0) - .5) * .2 * near;",
  "  #endif",
  "  #if KIND == 9",
  "    k = .55 + .9 * n2(vP.xz * 3.1 + vP.y * 2.3 + s);",
  "  #endif",
  "  float px = max(fwidth(vW.x), fwidth(vW.z)), side = abs(vW.x);",                           // size of a pixel on the ground: joints fade out instead of flickering
  "  #if KIND == 10",                                                                            // paving blocks in running bond, no two alike
  "    vec2 bs = vec2(.62, 1.24), q = vW.xz / bs; q.y += .5 * mod(floor(q.x), 2.0);",
  "    vec2 cell = floor(q), e = min(fract(q), 1.0 - fract(q)) * bs; float d = min(e.x, e.y), seen = clamp(.3 / px, 0.0, 1.0);",
  "    float tone = h2(cell), soil = f2(vW.xz * vec2(.45, .16));",
  "    k = mix(.93, .74 + .36 * tone, seen);",
  "    diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(1.06, .98, .9), vec3(.94, 1.0, 1.05), h2(cell + 17.0)), seen);",       // warmer and cooler stones
  "    if (h2(cell + 41.0) > .965) k *= 1.0 + .2 * seen;",                                       // a newer replacement block here and there
  "    float edge = smoothstep(16.6, 18.2, side) + (1.0 - smoothstep(12.7, 13.7, side));",       // dirt gathers by the walls and the kerb
  "    k *= .8 + .36 * soil - .2 * edge * (.4 + soil); k *= 1.0 + .07 * smoothstep(14.4, 15.2, side) * (1.0 - smoothstep(16.6, 17.4, side));",   // worn paler where feet pass
  "    k *= 1.0 - .22 * near * smoothstep(.8, .9, n2(vW.xz * 2.3));",                            // old spots
  "    k *= 1.0 + (n2(vW.xz * 9.0) - .5) * .16 * near;",
  "    float joint = (1.0 - smoothstep(.035, .05 + px, d)) * clamp(.09 / px, 0.0, 1.0);",
  "    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.1, .095, .085), vec3(.07, .11, .035), smoothstep(.5, .75, soil) * clamp(edge, 0.0, 1.0)), joint * .72);",   // sand, and moss at the edges
  "  #endif",
  "  #if KIND == 11",                                                                            // kerb stones, 1.9 long
  "    float kz = vW.z / 1.9, kd = min(fract(kz), 1.0 - fract(kz)) * 1.9;",
  "    k = .74 + .3 * h2(vec2(floor(kz), step(0.0, vW.x))) + (n2(vec2(vW.z * 3.0, vW.y * 6.0)) - .5) * .3 * near;",
  "    k *= mix(.6, 1.0, smoothstep(.14, .46, vW.y)); k *= 1.0 - .55 * (1.0 - smoothstep(.03, .05 + px, kd)) * clamp(.1 / px, 0.0, 1.0);",
  "  #endif",
  "  #if KIND == 12",                                                                            // yellow guidance blocks: bars along the way, dots at the crossing
  "    vec2 t = fract(vec2((side - 15.3) / .62, vW.z / .62)); float bar = smoothstep(.12, .2, abs(fract(t.x * 4.0) - .5));",
  "    float dots = 1.0 - smoothstep(.2, .32, length(fract(t * 4.0) - .5)); bool stop = vW.z < -82.0 && vW.z > -105.0;",
  "    k = .78 + .3 * f2(vW.xz * .8); k *= mix(.95, .72 + .36 * (stop ? dots : 1.0 - bar), clamp(.05 / px, 0.0, 1.0));",
  "    k *= 1.0 - .4 * (1.0 - smoothstep(.02, .03 + px, min(t.y, 1.0 - t.y) * .62)) * clamp(.06 / px, 0.0, 1.0);",
  "  #endif",
  "  #if KIND == 13",                                                                            // road paint, worn through to the asphalt
  "    float wear = smoothstep(.56, .8, n2(vW.xz * 2.6) * .55 + n2(vW.xz * 7.0) * .2 + f2(vW.xz * .13) * .35);",
  "    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.11, .12, .135), wear * .75); k = .88 + .16 * f2(vW.xz * .5);",
  "  #endif",
  "  #if KIND == 14",                                                                            // poured concrete yard: big bays, stains, hairline cracks
  "    vec2 b2 = vW.xz / 6.5; vec2 e2 = min(fract(b2), 1.0 - fract(b2)) * 6.5;",
  "    k = (.76 + .4 * f2(vW.xz * .13)) * (.95 + .1 * h2(floor(b2))) * (1.0 + (n2(vW.xz * 5.0) - .5) * .14 * near);",
  "    k *= 1.0 - .4 * (1.0 - smoothstep(.04, .07 + px, min(e2.x, e2.y))) * clamp(.12 / px, 0.0, 1.0);",
  "    k *= 1.0 - .13 * near * (1.0 - smoothstep(.0, .006 + px * .12, abs(f2(vW.xz * .21 + 5.0) - .5)));",
  "  #endif",
  "  #if KIND == 15",                                                                            // sandy earth: wheel ruts, pebbles, grass on the crown and along ragged edges
  "    float bend = (f2(vec2(vW.z * .022, 1.0)) - .5) * 5.0, mx = abs(vW.x - bend);",
  "    float hw = mix(10.0, 17.8, trodden) + (f2(vec2(vW.z * .06, vW.x > 0.0 ? 3.0 : 8.0)) - .5) * mix(6.0, 2.0, trodden);",
  "    float edgeA = 1.0 - smoothstep(hw - 2.4, hw + .6, side + (n2(vW.xz * 1.1) - .5) * 2.6);",
  "    float rut = 1.0 - smoothstep(.25, .95, abs(mx - 2.9) + (n2(vW.xz * vec2(1.6, .5)) - .5) * .5), rim = smoothstep(.7, 1.1, abs(mx - 2.9)) * (1.0 - smoothstep(1.1, 1.7, abs(mx - 2.9)));",
  "    k = .74 + .46 * f2(vW.xz * vec2(.3, .11)) + (n2(vW.xz * 5.5) - .5) * .26 * near; k *= 1.0 - .27 * rut + .08 * rim;",
  "    k *= 1.0 - .16 * smoothstep(.55, .75, f2(vW.xz * .09 + 4.0));",                           // damp patches
  "    vec2 pc = floor(vW.xz / .5), pp = (vec2(h2(pc + 3.0), h2(pc + 8.0)) * .6 + .2 - fract(vW.xz / .5)) * .5; float ps = .05 + .1 * h2(pc + 5.0);",
  "    float peb = step(.8, h2(pc)) * (1.0 - smoothstep(ps, ps + .03 + px * .5, length(pp))) * clamp(.12 / px, 0.0, 1.0);",
  "    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .4, .36), peb * .7);",
  "    float turf = (1.0 - smoothstep(.6, 1.7, mx)) * smoothstep(.42, .62, f2(vW.xz * vec2(.6, .25) + 2.0)) * (1.0 - trodden);",
  "    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .23, .07), turf * .7); diffuseColor.a *= edgeA;",
  "  #endif",
  "  diffuseColor.rgb *= k;", GROUND_GLSL,
  "}"
].join("\n");
var MIRROR_GLSL = [
  "#if KIND == 8",
  "{",
  "  vec3 eye = normalize(-vViewPosition);",                                                     // the camera never turns, so view space = world space
  "  vec3 gn = normalize(normal + vec3(n2(vP.zy * .9 + vS) - .5, n2(vP.yz * .8 + vS + 7.0) - .5, n2(vP.xy * .9 + vS + 3.0) - .5) * .035);",   // slightly wavy panes
  "  vec3 d = reflect(eye, gn);",
  "  vec3 sky = mix(skyLow, skyMid, smoothstep(0.0, .22, d.y)); sky = mix(sky, skyTop, smoothstep(.2, .7, d.y));",
  "  float roofline = .05 + .16 * n2(vec2(d.x * 9.0 + vW.z * .05, 2.0));",
  "  sky = mix(sky * .38, sky, smoothstep(roofline - .02, roofline + .02, d.y));",               // the street opposite, as a dark skyline
  "  float aim = max(0.0, dot(d, sunDir));",
  "  vec3 glare = sunTint * sunPower * (4.0 * smoothstep(.9965, .9992, aim) + .9 * pow(aim, 220.0) + .28 * pow(aim, 26.0));",
  "  float fresnel = .3 + .6 * pow(1.0 - max(0.0, dot(-eye, gn)), 3.0);",
  "  outgoingLight = mix(outgoingLight - totalEmissiveRadiance, sky, fresnel) + totalEmissiveRadiance + glare * (.35 + fresnel);",
  "}",
  "#endif",
  "#if KIND == 16",                                                                                // car paint: a clear coat that mirrors the sky, the street opposite and the sun
  "{",
  "  vec3 eye = normalize(vViewPosition), d = reflect(-eye, normal);",
  "  vec3 sky = mix(skyLow, skyMid, smoothstep(0.0, .3, d.y)); sky = mix(sky, skyTop, smoothstep(.3, .9, d.y));",
  "  sky = mix(sky * .3, sky, smoothstep(.02, .3, d.y));",
  "  float aim = max(0.0, dot(d, sunDir)), fresnel = .05 + .6 * pow(1.0 - max(0.0, dot(eye, normal)), 4.0);",
  "  outgoingLight = mix(outgoingLight, sky, fresnel) + sunTint * sunPower * (.5 * pow(aim, 300.0) + .1 * pow(aim, 30.0));",
  "}",
  "#endif"
].join("\n");
function mat(color, kind, extra) {
  var m = new MeshPhongMaterial(Object.assign({ color: color, specular: 0x000000 }, extra));
  m.defines = { KIND: kind };
  m.customProgramCacheKey = function () { return "surface" + kind; };
  m.onBeforeCompile = function (sh) {
    Object.assign(sh.uniforms, mirror, seasons.uniforms);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vP; varying vec3 vN; varying vec3 vW; varying vec2 vS;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvP = position; vN = normal; vS = modelMatrix[3].xz; vW = (modelMatrix * vec4(position, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\n" + SURFACE_GLSL)
      .replace("#include <color_fragment>", "#include <color_fragment>\n" + PATTERN_GLSL)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n#if KIND == 4\nnormal = normalize(normal + vec3(0.0, 0.0, sin(vP.z / .7 * 6.2832) * .4 * (1.0 - smoothstep(110.0, 330.0, length(vViewPosition)))));\n#endif")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n#if KIND == 8\ntotalEmissiveRadiance *= .45 + .85 * n2(vec2(vP.x + vP.z, vP.y) * .55 + vS);\n#endif")
      .replace("#include <opaque_fragment>", MIRROR_GLSL + "\n#include <opaque_fragment>");
  };
  return m;
}
var SHEEN = { specular: 0x4a4a4a, shininess: 22 };             // tiles and road catch the light from the sun's side

// ---- the street: road, pavements, markings and the torii gate, on the 2D version's proportions (road half-width, crossing depth)
var NEAR_Z = -20, END_Z = -760, ROAD = 11.9, WALK = 18.3, CROSS = [-84, -103];
// Room for people and bicycles, used by the next steps. Keep every fixed object out of these strips.
//   |x| 0.3-8.2 cars | 8.7-11 bicycles, on the road | 11.9-12.6 kerb | 12.6-14.7 posts and railings | 14.85-16.8 people | 17-18.3 plants, benches, doors
// Traffic keeps left as in Japan: the left side (x < 0) moves away from the viewer, the right side comes toward it.
var WAYS = { walk: [14.85, 16.8], cycle: [8.7, 11], cross: CROSS, near: NEAR_Z, end: END_Z, height: surfaceHeight };
// the paving is laid from near to far when the tall buildings arrive: everything nearer than paveFront is paved, beyond it is the old dirt road
var paveFront = 0, PAVE_SPEED = 48, DIRT_Y = .12;
var pavedSide = new Plane(new Vector3(0, 0, 1), 0), dirtSide = new Plane(new Vector3(0, 0, -1), 0);
function clipTo(group, plane) {
  group.traverse(function (o) { if (o.isMesh) { o.material.clippingPlanes = [plane]; o.material.clipShadows = true; } });
}
function surfaceHeight(x, z) { var paved = z > paveFront; return Math.abs(x) > WALK ? (paved ? .1 : 0) : paved ? groundHeight(x, z) : DIRT_Y; }
function layPaving(t) {
  paveFront = NEAR_Z + 10 - Math.max(0, t - CITY_AT - .8) * PAVE_SPEED;
  pavedSide.constant = -paveFront; dirtSide.constant = paveFront;
  pavedStreet.visible = paveFront < NEAR_Z; dirtStreet.visible = paveFront > END_Z;
  mirror.trodden.value = smooth(TOWN_AT, TOWN_AT + 9, t);
}
// height of the finished surface under (x, z): the pavement dips to the road at the crossing, for wheels
function groundHeight(x, z) {
  var a = Math.abs(x);
  if (a < ROAD) return .15;
  var dip = smooth(-80.5, -84, z) * (1 - smooth(-103, -106.5, z));
  return .46 - .27 * dip * (1 - smooth(12.6, 14.7, a));
}
function flat(color) { return seasons.dress(new MeshLambertMaterial({ color: color }), "cap"); }
function slab(x0, x1, z0, z1, y, material) {                 // a flat rectangle lying on the ground
  var m = new Mesh(new PlaneGeometry(Math.abs(x1 - x0), Math.abs(z0 - z1)), material);
  m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  scene.add(m); return m;
}
function box(w, h, d, x, y, z, material) {
  var m = new Mesh(new BoxGeometry(w, h, d), material); m.position.set(x, y, z); scene.add(m); return m;
}
var pavedStreet = new Group(), dirtStreet = new Group();
(function buildStreet() {
  var already = scene.children.length;
  var asphalt = mat(0x5c6066, ASPHALT, { specular: 0x3a3a3a, shininess: 14 }), pavers = mat(0xb9b0a2, PAVERS, { specular: 0x1c1c1c, shininess: 12 });
  var white = mat(0xe9e5d8, PAINT), blue = mat(0x2f74c4, PAINT), kerb = mat(0xb9b7b0, KERB), yellow = mat(0xcfa23a, TACTILE), gutter = mat(0x9a9a96, STONE);
  var iron = flat(0x3b3d3f), pipe = mat(0xd9dad6, STONE, { specular: 0x555555, shininess: 40 }), marks = new Group(), fence = new Group(), i, z;
  function mark(geometry, material, x, zz, turn) {           // flat things painted on the road
    var m = new Mesh(geometry, material); m.rotation.set(-Math.PI / 2, 0, turn || 0); m.position.set(x, .19, zz); marks.add(m);
  }
  function strip(x0, x1, z0, z1, material) { mark(new PlaneGeometry(Math.abs(x1 - x0), Math.abs(z0 - z1)), material, (x0 + x1) / 2, (z0 + z1) / 2); }
  function ground(x0, x1, z0, z1, cols, rows, lift, material) {      // a piece of pavement that follows groundHeight
    var geo = new PlaneGeometry(Math.abs(x1 - x0), z0 - z1, cols, rows).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2), p = geo.attributes.position;
    for (var k = 0; k < p.count; k++) p.setY(k, groundHeight(p.getX(k), p.getZ(k)) + lift);
    geo.computeVertexNormals(); scene.add(new Mesh(geo, material));
  }
  function kerbRun(z0, z1) {
    [-1, 1].forEach(function (sd) {
      var geo = new BoxGeometry(.7, 1, z0 - z1).translate(sd * (ROAD + .35), 0, (z0 + z1) / 2), p = geo.attributes.position;
      for (var k = 0; k < p.count; k++) p.setY(k, p.getY(k) < 0 ? 0 : groundHeight(12.6, p.getZ(k)) + .04);
      var m = new Mesh(geo, kerb); scene.add(m);
    });
  }
  slab(-ROAD, ROAD, NEAR_Z, END_Z, .15, asphalt);
  [[NEAR_Z, -80, 1], [-80, -107, 18], [-107, END_Z, 1]].forEach(function (r) {
    [-1, 1].forEach(function (sd) {
      ground(sd * (ROAD + .7), sd * WALK, r[0], r[1], r[2] > 1 ? 8 : 1, r[2], 0, pavers);
      ground(sd * 15.3, sd * 15.92, r[0], r[1], 1, 1, .035, yellow);
    });
  });
  [[NEAR_Z, -80.5], [-80.5, -84], [-84, -103], [-103, -106.5], [-106.5, END_Z]].forEach(function (r) { kerbRun(r[0], r[1]); });

  // road paint: centre dashes, crossing, stop lines, bicycle lanes with blue arrows
  for (z = -112; z > END_Z; z -= 34) strip(-.22, .22, z, z - 15, white);
  for (i = 0; i < 9; i++) strip(-10.4 + i * 2.4, -10.4 + i * 2.4 + 1.35, CROSS[0], CROSS[1], white);
  strip(-8.2, -.5, -79, -80.3, white); strip(.5, 8.2, -107, -108.3, white);
  var arrow = new Shape(); [[-.85, 0], [0, .95], [.85, 0], [.85, 1], [0, 1.95], [-.85, 1]].forEach(function (p, k) { arrow[k ? "lineTo" : "moveTo"](p[0], p[1]); });
  var bicycle = new MeshLambertMaterial({ map: decal(128, 256, paintBicycle), transparent: true, depthWrite: false });
  [-1, 1].forEach(function (sd) {
    [[NEAR_Z, -79], [-108.5, END_Z]].forEach(function (r) { strip(sd * 8.42, sd * 8.62, r[0], r[1], white); strip(sd * 11, sd * 11.15, r[0], r[1], white); });
    for (z = -26, i = 0; z > END_Z; z -= 7, i++) {
      if (z < -74 && z > -110) continue;
      if (i % 9 === 4) { var b = slab(sd * 8.95, sd * 10.75, z + 2.4, z - 2.6, .2, bicycle); b.rotation.z = sd < 0 ? 0 : Math.PI; }
      else mark(new ShapeGeometry(arrow), blue, sd * 9.85, z, sd < 0 ? 0 : Math.PI);
    }
    strip(sd * 11.16, sd * ROAD, NEAR_Z, END_Z, gutter);
    for (z = -31; z > -420; z -= 24) {                       // drain grates in the gutter
      if (z < CROSS[0] && z > CROSS[1]) continue;
      strip(sd * 11.22, sd * 11.84, z, z - 1.5, iron);
      for (i = 0; i < 6; i++) { var bar = new Mesh(new BoxGeometry(.6, .05, .11), gutter); bar.position.set(sd * 11.53, .21, z - .15 - i * .24); marks.add(bar); }
    }
    // guard railing between the bicycles and the people, open at the crossing and at regular gaps
    for (z = -27; z > -430; z -= 13) {
      if (z - 9 < -78 && z > -110 || z - 9 < -186 && z > -195) continue;
      for (i = 0; i < 3; i++) { var post = new Mesh(new CylinderGeometry(.1, .1, 1.75, 8), pipe); post.position.set(sd * 13.05, 1.3, z - i * 4.5); fence.add(post); }
      [1.25, 2.12].forEach(function (y) { var rail = new Mesh(new CylinderGeometry(.085, .085, 9, 8), pipe); rail.rotation.x = Math.PI / 2; rail.position.set(sd * 13.05, y, z - 4.5); fence.add(rail); });
    }
    for (z = CROSS[0] + 1.5; z > CROSS[1] - 3; z -= 5.4) {     // bollards keep cars off the dropped kerb, people and bikes pass between
      var bollard = new Mesh(new CylinderGeometry(.2, .22, 1.9, 10), pipe), cap = new Mesh(new CylinderGeometry(.21, .21, .3, 10), yellow);
      bollard.position.set(sd * 13.3, 1.2, z); cap.position.set(sd * 13.3, 1.9, z); fence.add(bollard, cap);
    }
  });
  bake(marks); marks.children.forEach(function (m) { m.castShadow = false; }); bake(fence); scene.add(marks, fence);

  // manhole covers with Mount Fuji and waves, on the road and the pavement
  var cover = new MeshPhongMaterial({ map: decal(256, 256, paintManhole), transparent: true, depthWrite: false, specular: 0x555555, shininess: 30 });
  [[-4.6, -52], [3.4, -66], [-2.8, -138], [5, -176], [-4.4, -245], [16.4, -47], [-16.5, -61], [16.3, -124], [-16.4, -152]].forEach(function (p) {
    slab(p[0] - 1, p[0] + 1, p[1] + 1, p[1] - 1, groundHeight(p[0], p[1]) + .06, cover);
  });
  scene.children.slice(already).forEach(function (m) { pavedStreet.add(m); });
  clipTo(pavedStreet, pavedSide); scene.add(pavedStreet);
})();
(function buildDirtRoad() {
  dirtStreet.add(slab(-22, 22, NEAR_Z + 10, END_Z, DIRT_Y, mat(0xc2a574, DIRT, { transparent: true, depthWrite: false })));
  clipTo(dirtStreet, dirtSide); scene.add(dirtStreet);
})();
function decal(w, h, paint) {
  var cv = document.createElement("canvas"); cv.width = w; cv.height = h; paint(cv.getContext("2d"));
  var map = new CanvasTexture(cv); map.colorSpace = SRGBColorSpace; map.anisotropy = 8; return map;
}
function paintBicycle(g) {                                   // white lane symbol, travelling toward the top of the picture
  g.strokeStyle = g.fillStyle = "#e9e5d8"; g.lineWidth = 8; g.lineCap = g.lineJoin = "round";
  [[30, 208], [98, 208]].forEach(function (c) { g.beginPath(); g.ellipse(c[0], c[1], 22, 32, 0, 0, Math.PI * 2); g.stroke(); });
  g.beginPath(); g.moveTo(30, 208); g.lineTo(46, 152); g.lineTo(84, 152); g.lineTo(62, 206); g.lineTo(30, 208); g.moveTo(62, 206); g.lineTo(42, 138); g.moveTo(34, 138); g.lineTo(52, 138);
  g.moveTo(98, 208); g.lineTo(80, 130); g.lineTo(96, 130); g.stroke();
  g.beginPath(); g.moveTo(64, 6); g.lineTo(98, 58); g.lineTo(76, 58); g.lineTo(76, 104); g.lineTo(52, 104); g.lineTo(52, 58); g.lineTo(30, 58); g.closePath(); g.fill();
  g.globalCompositeOperation = "destination-out";            // worn patches
  for (var i = 0; i < 60; i++) radial(g, hash(i, 620) * 128, hash(i, 621) * 256, 3 + hash(i, 622) * 9, [[0, "0,0,0,.75"], [1, "0,0,0,0"]]);
}
function paintManhole(g) {
  var i, x;
  g.beginPath(); g.arc(128, 128, 124, 0, Math.PI * 2); g.fillStyle = "#77746d"; g.fill();
  g.beginPath(); g.arc(128, 128, 110, 0, Math.PI * 2); g.fillStyle = "#4b4a49"; g.fill(); g.save(); g.clip();
  g.strokeStyle = "#7d7a74"; g.lineWidth = 5;
  for (i = 0; i < 6; i++) for (x = -1; x < 8; x++) { g.beginPath(); g.arc(x * 40 + i % 2 * 20, 176 + i * 16, 18, Math.PI, 0); g.stroke(); }      // waves
  g.beginPath(); g.moveTo(36, 160); g.quadraticCurveTo(92, 130, 108, 66); g.lineTo(148, 66); g.quadraticCurveTo(164, 130, 220, 160); g.closePath(); g.fillStyle = "#5e5c59"; g.fill(); g.stroke();
  g.beginPath(); g.moveTo(108, 66); g.lineTo(148, 66); g.lineTo(160, 106); g.lineTo(146, 94); g.lineTo(134, 110); g.lineTo(122, 94); g.lineTo(110, 110); g.lineTo(97, 104); g.closePath(); g.fillStyle = "#96938c"; g.fill();
  for (i = 0; i < 40; i++) radial(g, hash(i, 630) * 256, hash(i, 631) * 256, 10 + hash(i, 632) * 26, [[0, "96,60,30,.2"], [1, "96,60,30,0"]]);
  g.restore(); g.strokeStyle = "#2c2b2a"; g.lineWidth = 4; g.beginPath(); g.arc(128, 128, 112, 0, Math.PI * 2); g.stroke();
}

// a beam whose ends sweep upward, spanning the gate
function sweptBeam(halfWidth, bottom, thickness, sag, depth, z, material) {
  var sh = new Shape();
  sh.moveTo(-halfWidth, bottom + sag); sh.quadraticCurveTo(0, bottom - sag, halfWidth, bottom + sag);
  sh.lineTo(halfWidth + .6, bottom + sag + thickness); sh.quadraticCurveTo(0, bottom - sag + thickness, -halfWidth - .6, bottom + sag + thickness);
  var m = new Mesh(new ExtrudeGeometry(sh, { depth: depth, bevelEnabled: false, curveSegments: 24 }), material);
  m.position.z = z - depth / 2; scene.add(m);
}
(function buildTorii() {
  var z = -190, half = 13.6, height = 18, red = flat(0xc23b32), black = flat(0x2a2426), stone = flat(0x8f8b84);
  [-1, 1].forEach(function (sd) {
    var post = new Mesh(new CylinderGeometry(.85, 1.05, height, 16), red);
    post.position.set(sd * half, height / 2, z); scene.add(post);
    var foot = new Mesh(new CylinderGeometry(1.15, 1.2, 2.2, 16), black);
    foot.position.set(sd * half, 1.1, z); scene.add(foot);
    box(2.4, .9, 2.4, sd * half, .45, z, stone);
  });
  box(half * 2 + 6, 1.3, 1.2, 0, height - 3.6, z, red);       // lower tie beam
  box(1.6, 2.6, .7, 0, height - 1.7, z, red);                 // centre strut
  sweptBeam(half + 3.2, height - .1, 1.1, .7, 1.7, z, red);
  sweptBeam(half + 4.2, height + 1, 1, .85, 2.3, z, black);   // black top rail
})();

// ---- the village: wooden houses along both sides of the street, rising one after another ----
var houses = [];                                     // every building; delay and until are growth units (see clock.js)
// city windows: some stay dark, some light up warm or cool white in the evening; red warning lights blink on the tallest roofs
var glassDark = mat(0x222e3a, GLASS);
var glassWarm = mat(0x26323d, GLASS, { emissive: 0xffc873, emissiveIntensity: 0 });
var glassCool = mat(0x243140, GLASS, { emissive: 0xcfe2ff, emissiveIntensity: 0 });
var beacon = new MeshLambertMaterial({ color: 0x8c1f1a, emissive: 0xff2a1a, emissiveIntensity: 0 });
var cityGround = mat(0xa3a099, YARD, { transparent: true, opacity: 0, depthWrite: false });
var lanternGlow = new MeshLambertMaterial({ color: 0xc9281c, emissive: 0xff3a1c, emissiveIntensity: .1 });
var haloGlow = (function () {                        // soft light around each lantern at night
  var cv = document.createElement("canvas"); cv.width = cv.height = 64;
  radial(cv.getContext("2d"), 32, 32, 32, [[0, "255,150,90,.8"], [.35, "255,90,50,.3"], [1, "255,60,30,0"]]);
  var map = new CanvasTexture(cv); map.colorSpace = SRGBColorSpace;
  return new SpriteMaterial({ map: map, blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: 0 });
})();
// merge a building's parts into one mesh per material, so a whole street stays cheap to draw
function bake(group, single) {                       // single: fold every part into that one material, keeping each part's colour
  var byMaterial = new Map();
  group.children.slice().forEach(function (m) {
    if (!m.isMesh) return;
    m.updateMatrix();
    var g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix);
    var target = single || m.material, c = m.material.color, list = byMaterial.get(target) || { pos: [], nor: [], col: [] }, p = g.attributes.position.array, n = g.attributes.normal.array;
    for (var i = 0; i < p.length; i++) { list.pos.push(p[i]); list.nor.push(n[i]); if (single && i % 3 === 0) list.col.push(c.r, c.g, c.b); }
    byMaterial.set(target, list);
    group.remove(m);
  });
  byMaterial.forEach(function (list, material) {
    var geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(list.pos, 3));
    geo.setAttribute("normal", new Float32BufferAttribute(list.nor, 3));
    if (single) geo.setAttribute("color", new Float32BufferAttribute(list.col, 3));
    var mesh = new Mesh(geo, material); mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  });
}
var windowGlow = mat(0x35404a, GLASS, { emissive: 0xffbe55, emissiveIntensity: .15 });
var paperGlow = new MeshLambertMaterial({ color: 0xd9cfb4, emissive: 0xffb04a, emissiveIntensity: 0 });      // shoji paper
(function buildVillage() {
  var walls = [mat(0xd9ccb0, PLASTER), mat(0x8a6a4c, WOOD), mat(0x6f553f, WOOD)], roofs = [mat(0x59606c, TILE, SHEEN), mat(0xa08a5c, THATCH), mat(0x86724f, THATCH)];
  var leaves = [mat(0x4a6b34, LEAF, { side: DoubleSide }), mat(0x5d7638, LEAF, { side: DoubleSide })], pot = mat(0x8a5a42, STONE);
  function foliage(r, seed) {                           // a shrub: single leaves all over a dark, uneven core
    var pos = [], nor = [], core = new IcosahedronGeometry(r * .78, 1).toNonIndexed(), n = Math.round(60 + 90 * r), v = new Vector3(), a = new Vector3(), b = new Vector3();
    for (var i = 0; i < n; i++) {
      var up = hash(i, seed) * 1.5 - .5, ang = i * 2.4, flatR = Math.sqrt(Math.max(0, 1 - up * up)), far = r * (.72 + .34 * hash(i, seed + 1)), size = .13 + .12 * hash(i, seed + 2); v.set(Math.cos(ang) * flatR, up, Math.sin(ang) * flatR);
      a.set(hash(i, seed + 3) - .5, hash(i, seed + 4) - .5, hash(i, seed + 5) - .5).cross(v).normalize(); b.crossVectors(v, a);
      var c = [[-1, 0], [0, -.55], [1, 0], [0, .55]].map(function (e) { var out = far + (e[0] > 0 ? .5 : -.2) * size; return [v.x * out + (a.x * e[0] + b.x * e[1]) * size, v.y * out + (a.y * e[0] + b.y * e[1]) * size, v.z * out + (a.z * e[0] + b.z * e[1]) * size]; });
      [0, 1, 2, 0, 2, 3].forEach(function (k) { pos.push(c[k][0], c[k][1], c[k][2]); nor.push(v.x, v.y, v.z); });
    }
    var g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(pos.concat(Array.from(core.attributes.position.array)), 3)); g.setAttribute("normal", new Float32BufferAttribute(nor.concat(Array.from(core.attributes.normal.array).map(function (k) { return k * .5; })), 3)); return g;
  }
  function bush(g, x, y, z, r, seed) { part(g, foliage(r, seed).scale(1, .85, 1.15), leaves[seed % 2], x, y + r * .5, z); }
  var wood = mat(0x5a4230, WOOD), glow = windowGlow, stone = mat(0x8f8b84, STONE);
  function part(group, geometry, material, x, y, z) {
    var m = new Mesh(geometry, material); m.position.set(x, y, z); group.add(m); return m;
  }
  function gable(width, rise, length) {                 // triangular prism, ridge running along z
    var sh = new Shape(); sh.moveTo(-width / 2, 0); sh.lineTo(width / 2, 0); sh.lineTo(0, rise); sh.closePath();
    return new ExtrudeGeometry(sh, { depth: length, bevelEnabled: false }).translate(0, 0, -length / 2);
  }
  // the fixed frame around a door (the moving leaves are in doors.js); z is the middle, y the sill
  function doorFrame(g, spec, material) {
    [-1, 1].forEach(function (sd) { part(g, new BoxGeometry(.6, spec.h + .1, .18), material, spec.x + .27, spec.y + spec.h / 2, spec.z + sd * (spec.w / 2 + .08)); });
    part(g, new BoxGeometry(.66, .24, spec.w + .5), material, spec.x + .27, spec.y + spec.h + .12, spec.z);
    part(g, new BoxGeometry(.62, .1, spec.w + .3), material, spec.x + .28, spec.y - .03, spec.z);
    return spec;
  }
  // one house, built facing +x (its door wall), then turned toward the street
  function house(x, z, seed) {
    var g = new Group(), d = 7 + hash(seed, 1) * 2.5, len = 9 + hash(seed, 2) * 5, h = 4.6 + hash(seed, 3) * 1.6, rise = 3 + hash(seed, 4) * 1.6;
    var wall = walls[Math.floor(hash(seed, 5) * 3)], roof = roofs[Math.floor(hash(seed, 6) * 3)], k;
    part(g, new BoxGeometry(d + .6, .7, len + .6), stone, 0, .35, 0);                     // stone footing
    part(g, new BoxGeometry(d, h, len), wall, 0, .7 + h / 2, 0);
    part(g, gable(d, rise, len), wall, 0, .7 + h, 0);                                     // gable ends
    var slope = Math.atan2(rise, d / 2), run = Math.hypot(d / 2, rise) + 1.3;
    [-1, 1].forEach(function (sd) {                                                       // two roof slabs with eaves
      var r = part(g, new BoxGeometry(run, .5, len + 1.8), roof, sd * (d / 4 + .53), .7 + h + rise / 2 - .2, 0);
      r.rotation.z = -sd * slope;
    });
    part(g, new BoxGeometry(.8, .6, len + 2), wood, 0, .95 + h + rise, 0);                // ridge beam
    for (k = 0; k < 4; k++) part(g, new BoxGeometry(.4, h, .4), wood, d / 2, .7 + h / 2, -len / 2 + .2 + k * (len - .4) / 3);    // posts
    var spec = doorFrame(g, { kind: HOUSE, x: d / 2, y: 1, z: 0, w: 2.6, h: 3.25 }, wood);
    [-1, 1].forEach(function (sd) {
      part(g, new BoxGeometry(.2, 1.9, 2.1), paperGlow, d / 2 + .05, .7 + h * .56, sd * len * .32);                                   // paper windows
      part(g, new BoxGeometry(.3, 1.9, .15), wood, d / 2 + .08, .7 + h * .56, sd * len * .32);
      part(g, new BoxGeometry(1.8, 1.7, .2), paperGlow, 0, .7 + h * .55, sd * (len / 2 + .05));
    });
    [-1, 1].forEach(function (sd) {                                                       // paper-window lattice
      for (k = -1; k <= 1; k++) part(g, new BoxGeometry(.28, .1, 2.1), wood, d / 2 + .08, .7 + h * .56 + k * .5, sd * len * .32);
      part(g, new BoxGeometry(.34, 2.2, .16), wood, d / 2 + .08, .7 + h * .56, sd * len * .32 - 1.1);
      part(g, new BoxGeometry(.34, 2.2, .16), wood, d / 2 + .08, .7 + h * .56, sd * len * .32 + 1.1);
    });
    part(g, new BoxGeometry(2, .3, len * .92), wood, d / 2 + 1.2, .85, 0);                // veranda with its own small roof
    part(g, new BoxGeometry(3, .35, len + .6), roof, d / 2 + 1.2, Math.max(5.2, .7 + h * .88), 0).rotation.z = -.2;
    for (k = 0; k < 4; k++) part(g, new BoxGeometry(.26, Math.max(4.6, h * .88), .26), wood, d / 2 + 2.1, Math.max(2.4, .3 + h * .44), [-.45, -.2, .2, .45][k] * len);
    part(g, new BoxGeometry(1.1, .4, 1.6), stone, d / 2 + 2.9, .2, 0);                    // stepping stone
    bush(g, d / 2 + 2.6, 0, len * .42, 1, Math.floor(seed * 3 + 1)); bush(g, d / 2 + 2.4, 0, -len * .45, .8, Math.floor(seed * 3 + 2));
    bush(g, -d * .2, 0, len / 2 + 1.6, 1.3, Math.floor(seed * 3 + 3)); bush(g, d * .3, 0, -len / 2 - 1.5, 1.1, Math.floor(seed * 3 + 4));
    if (hash(seed, 7) < .5) part(g, new BoxGeometry(1, 2.6, 1), stone, -d / 4, .7 + h + rise * .75, len * .22);                  // chimney
    g.position.set(x, 0, z);
    g.rotation.y = (x > 0 ? Math.PI : 0) + (hash(seed, 8) - .5) * .22;
    var entry = raise(g, .4 + (-z - 60) / 90 + hash(seed, 9) * .6);
    entry.doorSpec = spec; entry.foot = { x: x, z: z, hx: d / 2 + .3, hz: len / 2 + .6 };
    return entry;
  }
  // register a finished building; it rises at `delay` seconds and, if `until` is set later, sinks again at that time
  function raise(g, delay) {
    bake(g); g.scale.y = .001; g.visible = false; scene.add(g);
    var entry = { group: g, delay: delay, until: Infinity, rise: 1.4 };
    houses.push(entry); return entry;
  }
  // a concrete block, front facing +x: punched windows, ribbon windows or balconies, with the usual rooftop clutter
  var concrete = [0xdedad0, 0xc6c8c9, 0xe6decd, 0xb8aa9b, 0xbfcad2, 0xc79c84].map(function (c) { return mat(c, CONCRETE); }), trim = mat(0x8d8e8e, STONE), tank = flat(0xb9c4c6);
  function tower(sd, frontX, z, seed, delay, floors, len, d) {
    var g = new Group(), storey = 3.3, base = 4.4, H = base + floors * storey, near = sd < 0 ? 1 : -1;       // near: the end wall that faces the viewer
    var wall = concrete[Math.floor(hash(seed, 1) * 6)], style = Math.floor(hash(seed, 2) * 3), fl, k;
    part(g, new BoxGeometry(d, H, len), wall, 0, H / 2, 0);
    function pane(w, h, x, y, zz, endWall, id) {
      var lit = hash(id, seed), geo = new PlaneGeometry(w, h).rotateY((hash(id, seed + 1) - .5) * .02).rotateX((hash(id, seed + 2) - .5) * .02);     // no two panes hang exactly alike
      geo.rotateY(endWall ? (near > 0 ? 0 : Math.PI) : Math.PI / 2);
      part(g, geo, lit < .36 ? glassWarm : lit < .54 ? glassCool : glassDark, x, y, zz);
    }
    var bays = Math.round(len / 2.9), ends = Math.round(d / 3.2), wide = style === 1 ? .92 : .62, tall = style === 1 ? 1.7 : 1.9;
    for (fl = 0; fl < floors; fl++) {
      var y = base + (fl + .52) * storey;
      for (k = 0; k < bays; k++) pane(len / bays * wide, tall, d / 2 + .08, y, ((k + .5) / bays - .5) * (len - .8), false, fl * 40 + k);
      for (k = 0; k < ends; k++) pane(d / ends * wide, tall, ((k + .5) / ends - .5) * (d - .8), y, near * (len / 2 + .08), true, fl * 40 + 20 + k);
      if (style !== 1) {                                                                                                       // window sills and lintels
        for (k = 0; k < bays; k++) part(g, new BoxGeometry(.4, .16, len / bays * .72), trim, d / 2 + .15, y - 1.02, ((k + .5) / bays - .5) * (len - .8));
        for (k = 0; k < ends; k++) part(g, new BoxGeometry(d / ends * .72, .16, .4), trim, ((k + .5) / ends - .5) * (d - .8), y - 1.02, near * (len / 2 + .15));
      }
      if (hash(fl, seed + 5) < .45) part(g, new BoxGeometry(1.3, .9, .7), tank, (hash(fl, seed + 6) - .5) * d * .7, y - 1.5, near * (len / 2 + .35));       // wall air conditioner
      if (style === 1) part(g, new BoxGeometry(d + .5, .35, len + .5), trim, 0, base + fl * storey, 0);                         // floor bands
      if (style === 2) {                                                                                                       // balconies
        part(g, new BoxGeometry(1.5, .25, len - .6), trim, d / 2 + .75, base + fl * storey + .1, 0);
        part(g, new BoxGeometry(.15, .9, len - .6), wall, d / 2 + 1.45, base + fl * storey + .6, 0);
      }
    }
    part(g, new BoxGeometry(.2, 2.8, len - 2), glow, d / 2 + .05, 1.9, 0);                                                      // ground-floor shop
    var spec = doorFrame(g, { kind: AUTO, x: d / 2, y: frontX < 20 ? .47 : .12, z: 0, w: 2.2, h: 3 }, trim);
    part(g, new BoxGeometry(1.4, .3, len - 1), trim, d / 2 + .7, 3.95, 0);
    part(g, new CylinderGeometry(.14, .14, H, 6), trim, d / 2 - .7, H / 2, near * (len / 2 + .2));                              // drainpipe
    part(g, new BoxGeometry(d + .5, 1, len + .5), trim, 0, H + .1, 0);                                                          // parapet
    part(g, new BoxGeometry(d * .4, 3, len * .3), wall, -d * .15, H + 2, len * .2);                                             // stair house
    part(g, new CylinderGeometry(1.5, 1.5, 2.6, 12), tank, d * .15, H + 3.1, -len * .22);                                       // water tank on a stand
    part(g, new BoxGeometry(2.2, 1.4, 2.2), trim, d * .15, H + 1.2, -len * .22);
    for (k = 0; k < 3; k++) part(g, new BoxGeometry(1.1, 1, 1.5), tank, d * .32, H + 1.1, len * (.08 + k * .13));                // air conditioners
    if (floors > 12) {
      part(g, new CylinderGeometry(.12, .2, 9, 6), trim, -d * .15, H + 7.5, len * .2);
      part(g, new SphereGeometry(.55, 8, 6), beacon, -d * .15, H + 12.2, len * .2);
    }
    g.position.set(sd * (frontX + d / 2), 0, z);
    g.rotation.y = sd > 0 ? Math.PI : 0;
    var entry = raise(g, delay); entry.rise = 2.4; entry.foot = { x: sd * (frontX + d / 2), z: z, hx: d / 2, hz: len / 2 };
    entry.doorSpec = spec;
    if (frontX < 42) entry.sign = { front: d / 2, near: near, len: len, from: frontX < 20 ? 6 : 15.5, to: H - 1.5 };
    return entry;
  }
  // a two-storey shophouse, front facing +x: open lit shop below, lattice windows above, lanterns under the eave
  var plaster = [mat(0xe4dbc6, PLASTER), mat(0x9a7452, WOOD), mat(0xcdbf9f, PLASTER), mat(0x75563d, WOOD)];
  var tiles = [0x4b525d, 0x585f6a, 0x66564b].map(function (c) { return mat(c, TILE, SHEEN); });
  var cloths = [0x2f4a7c, 0x8c2f2b, 0x3c6650, 0x6a3f6e].map(flat), cream = flat(0xf1e8d2);
  function shophouse(sd, z, seed, delay) {
    var g = new Group(), d = 11, len = 15 + hash(seed, 1) * 4, h1 = 5.4, h2 = 4 + hash(seed, 2) * 1.6, rise = 3 + hash(seed, 3) * 1.2, k;
    var wall = plaster[Math.floor(hash(seed, 4) * 4)], roof = tiles[Math.floor(hash(seed, 5) * 3)], cloth = cloths[Math.floor(hash(seed, 6) * 4)];
    var front = d / 2, top = .5 + h1 + h2;
    part(g, new BoxGeometry(d + .6, .5, len + .6), stone, 0, .25, 0);
    part(g, new BoxGeometry(d, h1 + h2, len), wall, 0, .5 + (h1 + h2) / 2, 0);
    part(g, gable(d, rise, len), wall, 0, top, 0);
    var slope = Math.atan2(rise, d / 2), run = Math.hypot(d / 2, rise) + 1.6;
    [-1, 1].forEach(function (s2) {
      part(g, new BoxGeometry(run, .55, len + 1.8), roof, s2 * (d / 4 + .6), top + rise / 2 - .25, 0).rotation.z = -s2 * slope;
    });
    part(g, new BoxGeometry(1, .7, len + 2.1), roof, 0, top + rise + .3, 0);
    part(g, new BoxGeometry(3, .4, len + 1), roof, front + 1.1, h1 + .7, 0).rotation.z = -.28;                    // eave over the pavement
    part(g, new BoxGeometry(.2, 3.6, len - 2), glow, front + .05, 2.5, 0);                                       // open shop front
    for (k = 0; k < 5; k++) part(g, new BoxGeometry(.45, h1, .4), wood, front + .15, .5 + h1 / 2, (k / 4 - .5) * (len - .6));
    part(g, new BoxGeometry(.35, .5, len), wood, front + .15, 4.55, 0);
    var spec = doorFrame(g, { kind: SHOP, x: front, y: .5, z: -len * .125, w: 2.8, h: 3.2 }, wood);
    for (k = 0; k < 4; k++) part(g, new BoxGeometry(.12, 1.5, (len - 3) / 4 - .25), k % 2 ? cream : cloth, front + .72, 3.95, ((k + .5) / 4 - .5) * (len - 3));   // noren
    part(g, new BoxGeometry(1.2, 1, len * .28), wood, front + .7, 1, len * .28);                                  // display bench
    [-1, 0, 1].forEach(function (c) {                                                                            // upper windows
      var wz = c * len * .31, wy = h1 + h2 * .62;
      part(g, new BoxGeometry(.2, h2 * .5, len * .23), glow, front + .05, wy, wz);
      for (k = -2; k <= 2; k++) part(g, new BoxGeometry(.2, h2 * .5, .14), wood, front + .15, wy, wz + k * len * .055);
      part(g, new BoxGeometry(.4, .25, len * .26), wood, front + .15, wy - h2 * .27, wz);
    });
    [-1, 1].forEach(function (s2) {                                                                              // side windows
      part(g, new BoxGeometry(2.4, 1.9, .2), glow, 1, h1 + h2 * .6, s2 * (len / 2 + .05));
      part(g, new BoxGeometry(.2, 1.9, .3), wood, 1, h1 + h2 * .6, s2 * (len / 2 + .08));
    });
    [-1, 1].forEach(function (s2) { part(g, new BoxGeometry(1.5, 1.3, .5), roof, 0, top + rise + .6, s2 * (len / 2 + .9)); });     // ridge-end tiles
    for (k = 0; k < 3; k++) {                                                                                    // potted plants by the door
      var pz = -len * .46 + k * 1.3;
      part(g, new CylinderGeometry(.42, .3, .8, 8), pot, front + .75, .9, pz); bush(g, front + .75, 1.2, pz, .5, Math.floor(seed * 5 + k));
    }
    var side = hash(seed, 7) < .5 ? -1 : 1;                                                                      // hanging sign
    part(g, new BoxGeometry(1.7, 3.8, .35), cloth, front + 1.2, h1 + 3.2, side * (len / 2 - .6));
    part(g, new BoxGeometry(1.1, 3.1, .42), cream, front + 1.2, h1 + 3.2, side * (len / 2 - .6));
    [-1.5, -.5, .5, 1.5].forEach(function (c) {                                                                  // red paper lanterns
      var lz = c * len * .27, lamp = part(g, new SphereGeometry(.62, 10, 8), lanternGlow, front + 2.1, 4.75, lz);
      lamp.scale.y = 1.25;
      part(g, new CylinderGeometry(.32, .32, .2, 8), wood, front + 2.1, 5.55, lz);
      part(g, new CylinderGeometry(.32, .32, .2, 8), wood, front + 2.1, 3.95, lz);
      var halo = new Sprite(haloGlow); halo.scale.set(5, 5, 1); halo.position.set(front + 2.4, 4.75, lz); g.add(halo);
    });
    g.position.set(sd * (18.4 + d / 2), 0, z);
    g.rotation.y = sd > 0 ? Math.PI : 0;
    var entry = raise(g, delay); entry.foot = { x: sd * (18.4 + d / 2), z: z, hx: d / 2, hz: len / 2 };
    entry.doorSpec = spec;
    entry.sign = { front: front, near: sd < 0 ? 1 : -1, len: len, from: h1 + 1.8, to: top + rise, board: [front + 1.2, h1 + 3.2, side * (len / 2 - .6)] };
    return entry;
  }
  [-1, 1].forEach(function (sd, side) {
    var i, z;
    for (i = 0, z = -74; z > -470; i++, z -= 26 + hash(i, side + 30) * 16)                // houses by the road
    {
      var old = house(sd * (28 + hash(i, side + 40) * 7), z, i * 2 + side);
      if (hash(i, side + 70) > .8) {                                                      // a few old houses stay until the city comes
        old.until = CITY_AT + (-z - 60) / 45;
        tower(sd, 18.4, z, 600 + i * 2 + side, old.until + .8, 6 + Math.floor(hash(i, side + 90) * 3), 14, 13);
        continue;
      }
      old.until = TOWN_AT + (-z - 60) / 45 + hash(i, side + 80) * 1.5;                     // the rest make way for shops
      shophouse(sd, z, 300 + i * 2 + side, old.until + .8);
    }
    for (i = 0; i < 9; i++)                                                               // scattered farmhouses behind
      house(sd * (55 + hash(i, side + 50) * 90), -120 - i * 44 - hash(i, side + 60) * 20, 100 + i * 2 + side).until = CITY_AT + hash(i, side + 65);
    [[36, 6, 4, 34], [62, 9, 6, 39], [94, 11, 8, 46]].forEach(function (row, r) {          // front edge, fewest floors, extra floors, spacing
      for (i = 0, z = -92 - r * 14; z > -440; i++, z -= row[3] * (.85 + .3 * hash(i, side + 200 + r)))
        tower(sd, row[0] + hash(i, side + 210 + r) * 5, z, 700 + r * 100 + i * 2 + side, CITY_AT + 1.5 + r * 1.2 + (-z - 90) / 45 + hash(i, side + 220 + r) * 2,
          row[1] + Math.floor(hash(i, side + 230 + r) * (row[2] + 1)), 17 + hash(i, side + 240 + r) * 9, 15 + hash(i, side + 250 + r) * 5);
    });
    slab(sd * WALK, sd * 175, NEAR_Z, -470, .1, cityGround);                              // paving fades in over the grass
  });
})();

// ---- mist: banks of drifting noise lying between the mountain ranges, thick near the ground with wispy, uneven tops ----
// ---- signs: framed lightboxes, neon tubes on metal panels, wooden shop boards, and the Kabukicho gate ----
// All faces share one picture (16 x 2 cells of 128 x 512 px), painted twice: how the sign looks in daylight, and the light it gives at night.
// Only characters listed in font.css (and plain Latin) may be used.
var GOTHIC = '"Yu Gothic UI", "Meiryo", "Hiragino Sans", "Noto Sans JP", "Noto Sans CJK JP", "FujiKanji", sans-serif';
var MINCHO = '"Yu Mincho", "Hiragino Mincho ProN", "Noto Serif JP", "FujiKanji", serif';
var WHITE_BOX = 0, COLOUR_BOX = 1, TUBES = 2;
var SIGNS = [["歌舞伎町", "#c3202b", COLOUR_BOX], ["酒", "#b3261e", WHITE_BOX], ["薬", "#1c8a55", COLOUR_BOX], ["桜湯", "#ff7ab8", TUBES], ["龍", "#ff4a34", TUBES],
  ["金龍", "#a8761a", WHITE_BOX], ["富士", "#1f5c9e", COLOUR_BOX], ["夜桜", "#b83a78", WHITE_BOX], ["ビジネス", "#1d5596", WHITE_BOX], ["大都", "#5b3f8f", COLOUR_BOX],
  ["薬店", "#187a4c", WHITE_BOX], ["酒店", "#ffab45", TUBES], ["一番街", "#b8232b", WHITE_BOX], ["春風", "#5fd0ff", TUBES], ["繁華街", "#c04a22", COLOUR_BOX],
  ["宿", "#26415f", WHITE_BOX], ["駅前", "#e0a21a", COLOUR_BOX], ["大番", "#7b2430", WHITE_BOX], ["遊", "#c48bff", TUBES], ["歌", "#ff5f8f", TUBES]];
var BOARDS = ["酒店", "薬店", "桜湯", "大番", "金龍", "富士"];          // wooden boards for the shops
var FLOORS = ["1F", "2F", "3F", "B1", "4F", "5F"];
function cellHeight(n) { return n < SIGNS.length ? SIGNS[n][0].length * 100 + 66 : 361; }
// years of weather: blotches, streaks running down from the top edge, rust in the lower corners
function weather(g, x, y, w, h, seed, strength) {
  var i, px, len, grad;
  for (i = 0; i < 16; i++) radial(g, x + hash(i, seed) * w, y + hash(i, seed + 1) * h, 14 + hash(i, seed + 2) * w * .4, [[0, "70,58,42," + .13 * strength], [1, "70,58,42,0"]]);
  for (i = 0; i < 14; i++) {
    px = x + hash(i, seed + 3) * w; len = h * (.1 + .45 * hash(i, seed + 4));
    grad = g.createLinearGradient(0, y, 0, y + len); grad.addColorStop(0, "rgba(52,42,32," + .34 * strength + ")"); grad.addColorStop(1, "rgba(52,42,32,0)");
    g.fillStyle = grad; g.fillRect(px, y, 1.5 + hash(i, seed + 5) * 5, len);
  }
  [[0, 1], [w, 1], [0, 0], [w, 0]].forEach(function (c, k) {
    radial(g, x + c[0], y + c[1] * h, 14 + 20 * hash(k, seed + 6), [[0, "118,62,24," + .5 * strength], [1, "118,62,24,0"]]);
  });
}
function shade(g, x, y, w, h, stops, across) {     // a straight gradient laid over a rectangle
  var grad = across ? g.createLinearGradient(x, 0, x + w, 0) : g.createLinearGradient(0, y, 0, y + h);
  stops.forEach(function (s) { grad.addColorStop(s[0], "rgba(" + s[1] + ")"); });
  g.fillStyle = grad; g.fillRect(x, y, w, h);
}
function paintSign(g, n, x, y, light) {
  var word = SIGNS[n][0], c = SIGNS[n][1], style = SIGNS[n][2], h = cellHeight(n), i, foot = y + h - 23;
  function letters(font, fill) {
    g.font = font; g.fillStyle = fill;
    for (i = 0; i < word.length; i++) g.fillText(word[i], x + 64, y + 60 + i * 100);
  }
  if (style === TUBES) {
    g.fillStyle = light ? "#000" : "#2b2a2f"; g.fillRect(x, y, 128, h);
    if (light) radial(g, x + 64, y + h / 2, h * .6, [[0, "60,40,60,.45"], [1, "20,10,20,0"]]);                      // panel faintly lit by its own tubes
    else for (i = 0; i < 4; i++) { g.fillStyle = "#77767a"; g.fillRect(x + (i % 2 ? 114 : 8), i < 2 ? y + 8 : y + h - 14, 6, 6); }      // bolts
    g.lineWidth = 4; g.strokeStyle = light ? c : "#cfc4c4"; g.shadowColor = c; g.shadowBlur = light ? 16 : 0;
    g.strokeRect(x + 14, y + 12, 100, h - 24);
    letters("400 80px " + GOTHIC, light ? c : "#ddd2d0"); if (light) letters("400 80px " + GOTHIC, c);
    g.shadowBlur = 0;
    if (light) { g.globalAlpha = .6; letters("300 80px " + GOTHIC, "#fff"); g.globalAlpha = 1; }
    g.font = "600 26px " + GOTHIC; g.fillStyle = light ? c : "#ddd2d0"; g.fillText(FLOORS[n % 6], x + 64, foot - 6);
  } else {
    var white = style === WHITE_BOX;
    g.fillStyle = white ? (light ? "#fff0d2" : "#e9e3d3") : c; g.fillRect(x, y, 128, h);
    letters((n % 2 ? "700" : "600") + " 90px " + (n % 2 ? MINCHO : GOTHIC), white ? c : "#fffaf0");
    g.fillStyle = white ? c : "#f4ecda"; g.fillRect(x, y + h - 44, 128, 44);                                      // footer with the floor
    g.font = "700 30px " + GOTHIC; g.fillStyle = white ? "#fffaf0" : c; g.fillText(FLOORS[n % 6], x + 64, foot);
    if (light) {                                    // fluorescent tubes behind the acrylic: bright down the middle, dull at the edges
      shade(g, x, y, 128, h, [[0, "10,6,2,.62"], [.24, "10,6,2,.12"], [.5, "10,6,2,0"], [.76, "10,6,2,.12"], [1, "10,6,2,.62"]], true);
      shade(g, x, y, 128, h, [[0, "10,6,2,.55"], [.1, "10,6,2,.08"], [.47, "10,6,2,.05"], [.5, "10,6,2,.3"], [.53, "10,6,2,.05"], [.9, "10,6,2,.08"], [1, "10,6,2,.55"]]);
    } else shade(g, x, y, 128, h, [[0, "255,255,255,.16"], [.3, "255,255,255,0"], [1, "40,34,28,.16"]]);            // sun-faded top
  }
  weather(g, x, y, 128, h, 900 + n * 11, light ? .75 : 1);
}
function paintBoard(g, n, x, y) {                  // planed timber, cut and inked letters
  var word = BOARDS[n - SIGNS.length], h = cellHeight(n), i, dark = n % 2;
  g.fillStyle = dark ? "#4c3322" : "#a9835a"; g.fillRect(x, y, 128, h);
  for (i = 0; i < 46; i++) { g.fillStyle = hash(i, n) < .5 ? "rgba(40,22,10,.16)" : "rgba(255,226,180,.1)"; g.fillRect(x + hash(i, n + 1) * 128, y, 1 + hash(i, n + 2) * 3, h); }
  g.strokeStyle = "rgba(30,16,8,.7)"; g.lineWidth = 8; g.strokeRect(x + 4, y + 4, 120, h - 8);
  g.font = "700 96px " + MINCHO;
  for (i = 0; i < 2; i++) {
    g.fillStyle = dark ? "rgba(0,0,0,.6)" : "rgba(255,235,200,.35)"; g.fillText(word[i], x + 66, y + 107 + i * 146);
    g.fillStyle = dark ? "#d8b05a" : "#20150e"; g.fillText(word[i], x + 64, y + 104 + i * 146);
  }
  weather(g, x, y, 128, h, 990 + n * 11, .8);
}
function paintSigns(g, light) {
  g.clearRect(0, 0, 2048, 1024); g.textAlign = "center"; g.textBaseline = "middle";
  for (var n = 0; n < SIGNS.length + BOARDS.length; n++) {
    var x = n % 16 * 128, y = Math.floor(n / 16) * 512;
    g.save(); g.beginPath(); g.rect(x, y, 128, cellHeight(n)); g.clip();
    if (n < SIGNS.length) paintSign(g, n, x, y, light); else paintBoard(g, n, x, y);
    g.restore();
  }
}
function paintGate(g, light) {
  g.fillStyle = light ? "#4a0608" : "#a81b20"; g.fillRect(0, 0, 1024, 208);
  if (!light) for (var j = 1; j < 7; j++) { g.fillStyle = "rgba(40,6,6,.45)"; g.fillRect(j * 146, 0, 2, 208); }     // seams between the steel panels
  g.textAlign = "center"; g.textBaseline = "middle"; g.font = "800 122px " + GOTHIC; g.lineJoin = "round";
  "歌舞伎町一番街".split("").forEach(function (ch, i) {
    var x = 512 + (i - 3) * 136;
    if (!light) { g.fillStyle = "rgba(30,4,4,.6)"; g.fillText(ch, x + 5, 113); }                                  // raised letters throw a small shadow
    g.shadowColor = "#ff9a3c"; g.shadowBlur = light ? 20 : 0;
    g.strokeStyle = light ? "#ffb347" : "#d9a13c"; g.lineWidth = 7; g.strokeText(ch, x, 108);
    g.shadowBlur = 0; g.fillStyle = light ? "#fff3d6" : "#f0e7d4"; g.fillText(ch, x, 108);
  });
  g.strokeStyle = light ? "#ff5a48" : "#e6cfc4"; g.lineWidth = 5; g.shadowColor = "#ff3020"; g.shadowBlur = light ? 18 : 0;
  g.strokeRect(13, 13, 998, 182); g.shadowBlur = 0;
  weather(g, 0, 0, 1024, 208, 1300, light ? .5 : .9);
}
function signTexture(w, h, paint, light) {         // painted at once, and again when the embedded font is ready
  var cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  var g = cv.getContext("2d"), map = new CanvasTexture(cv);
  map.colorSpace = SRGBColorSpace; map.anisotropy = 8; paint(g, light);
  if (document.fonts) document.fonts.load('600 88px "FujiKanji"', "歌").then(function () { paint(g, light); map.needsUpdate = true; });
  return map;
}
var signDay = signTexture(2048, 1024, paintSigns, false), signLight = signTexture(2048, 1024, paintSigns, true);
function litFace(day, light) {                     // a glossy printed face, shaded by the sun, glowing from inside in the evening
  return new MeshPhongMaterial({ map: day, emissiveMap: light, emissive: 0xffffff, emissiveIntensity: 0, specular: 0x2c2c2c, shininess: 45 });
}
var neonMats = [0, 1, 2, 3].map(function () { return litFace(signDay, signLight); });      // four circuits: the last one flickers
var gateFace = litFace(signTexture(1024, 208, paintGate, false), signTexture(1024, 208, paintGate, true)), boardFace = new MeshLambertMaterial({ map: signDay });
var bulbs = new MeshLambertMaterial({ color: 0xe9dfc6, emissive: 0xffd27a, emissiveIntensity: .05 });
function signFace(n, width) {
  var h = cellHeight(n), geo = new PlaneGeometry(width, width * h / 128), uv = geo.attributes.uv;
  for (var i = 0; i < uv.count; i++) uv.setXY(i, (n % 16 + uv.getX(i)) / 16, 1 - (Math.floor(n / 16) * 512 + (1 - uv.getY(i)) * h) / 1024);
  return geo;
}
var neons = [], glowSpots = [];
(function buildNeon() {
  var casing = mat(0x3c3b40, STONE), steel = mat(0x9b9d9e, STONE, { specular: 0x555555, shininess: 30 }), cream = mat(0xcfc8b8, STONE), serial = 0;
  var fixture = mat(0xffffff, STONE, { vertexColors: true, specular: 0x333333, shininess: 30 });
  function hang(entry, bottom, along, width, n) {    // a sign sticking out over the pavement, its face toward the viewer
    var s = entry.sign, height = width * cellHeight(n) / 128, g = new Group(), style = SIGNS[n][2], sz = s.near, id = serial, k;
    if (bottom + height > s.to + 3) return 0;
    serial++;
    function add(w, h, d, x, y, z, material) { var m = new Mesh(new BoxGeometry(w, h, d), material); m.position.set(x, y, z); g.add(m); return m; }
    var deep = style === TUBES ? .35 : .9, face = sz * deep / 2, reach = 1 + hash(id, 805) * .5;
    add(width, height, deep, 0, 0, 0, style === TUBES ? casing : cream);
    [-1, 1].forEach(function (e) {                   // a raised metal frame, so the panel sits slightly inside it
      add(.16, height + .3, deep + .24, e * (width / 2 + .08), 0, 0, steel); add(width, .16, deep + .24, 0, e * (height / 2 + .08), 0, steel);
    });
    for (k = 0; k < 2; k++) {                        // brackets bolted to the wall, with a diagonal brace
      var by = (k ? -.32 : .36) * height, inner = -width / 2 - reach;
      add(reach, .16, .16, -width / 2 - reach / 2, by, 0, casing); add(.12, .8, .6, inner + .05, by, 0, steel);
      add(Math.hypot(reach, .7), .09, .09, -width / 2 - reach / 2, by - .35, 0, casing).rotation.z = Math.atan2(.7, reach);
    }
    add(.07, height * .5, .07, -width / 2 - .3, -height * .1, -face, casing);       // power cable
    bake(g, fixture);
    var panel = new Mesh(signFace(n, width), neonMats[id % 9 === 8 ? 3 : id % 3]);
    panel.position.z = face + sz * .03; panel.rotation.y = sz > 0 ? 0 : Math.PI; panel.receiveShadow = true; g.add(panel);
    g.position.set(s.front + reach + width / 2, bottom + height / 2, along);
    g.rotation.set(0, (hash(id, 806) - .5) * .09, (hash(id, 807) - .5) * .022); g.visible = false;                  // nothing hangs perfectly straight
    entry.group.add(g);
    var wx = entry.group.position.x + sz * g.position.x, wz = entry.group.position.z + sz * along;
    neons.push({ group: g, delay: NEON_AT + (-wz - 60) / 80 + hash(id, 801) * 1.5 });
    glowSpots.push([wx, bottom + height / 2, wz + .9, width, height, style === WHITE_BOX ? "#ffe2b0" : SIGNS[n][1]]);
    return height;
  }
  houses.forEach(function (entry, i) {
    var s = entry.sign, n = Math.floor(hash(i, 802) * SIGNS.length), k;
    if (!s) return;
    if (s.board) {
      k = i % BOARDS.length;
      var face = new Mesh(signFace(SIGNS.length + k, 1.1), boardFace);
      face.position.set(s.board[0], s.board[1], s.board[2] + s.near * .23); face.rotation.y = s.near > 0 ? 0 : Math.PI;
      entry.group.add(face);
    }
    // the first word that fits; taller blocks get a second sign above the first, so neither hides the other
    var along = s.board ? 0 : s.near * s.len * .32, tall = 0;
    for (k = 0; k < 8 && !tall; k++) tall = hang(entry, s.from, along, s.board ? 2 : 3 + hash(i, 803) * 1.2, (n + k) % SIGNS.length);
    if (!s.board && tall) for (k = 0; k < 8; k++) if (hang(entry, s.from + tall + .9, along, 2.7, (n + 7 + k) % SIGNS.length)) break;
  });

  // the red gate across the street, in front of the torii
  var g = new Group(), red = mat(0xb01a1f, STONE, { specular: 0x333333, shininess: 25 }), gold = mat(0xb98d42, STONE, { specular: 0x555544, shininess: 30 }), z = -112, j;
  function add(geometry, material, x, y, zz) { var m = new Mesh(geometry, material); m.position.set(x, y, zz); g.add(m); }
  [-1, 1].forEach(function (sd) {
    add(new BoxGeometry(1.5, 23, 1.5), red, sd * 13.6, 11.5, 0); add(new BoxGeometry(2, 1.6, 2), casing, sd * 13.6, .8, 0);
    add(new BoxGeometry(1.9, .5, 1.9), gold, sd * 13.6, 16, 0); add(new SphereGeometry(1.1, 12, 10), bulbs, sd * 13.6, 24, 0);
  });
  add(new BoxGeometry(28.6, 6, 1.2), red, 0, 20, 0); add(new BoxGeometry(32, .5, 1.8), gold, 0, 23.2, 0); add(new BoxGeometry(30, .4, 1.6), gold, 0, 16.8, 0);
  for (j = 0; j < 26; j++) { add(new SphereGeometry(.27, 6, 5), bulbs, -14.4 + j * 1.152, 23.75, .5); add(new SphereGeometry(.27, 6, 5), bulbs, -14.4 + j * 1.152, 16.4, .5); }
  bake(g);
  var panel = new Mesh(new PlaneGeometry(27.6, 5.6), gateFace); panel.position.set(0, 20, .65); g.add(panel);
  g.position.z = z; g.visible = false; scene.add(g);
  houses.push({ group: g, delay: NEON_AT, until: Infinity, rise: 2 });
  glowSpots.push([0, 20, z + 1.2, 26, 6, "#ff5a3a"]);
})();
// ---- street lamps on both sides, power poles and sagging wires on the left; they follow the paving down the street
var lampGlass = new MeshLambertMaterial({ color: 0xf2efe6, emissive: 0xffe3b0, emissiveIntensity: 0 }), lampSpots = [], wires = new Group();
(function buildLamps() {
  var metal = mat(0x4b4f52, STONE, { specular: 0x555555, shininess: 30 }), pole = mat(0xa7a49c, CONCRETE), box2 = mat(0x8f979b, STONE), z, sd, k;
  function fixture(x, zz) { var g = new Group(); g.position.set(x, .4, zz); return g; }
  function add(g, geometry, material, x, y, zz) { var m = new Mesh(geometry, material); m.position.set(x, y, zz); g.add(m); return m; }
  function stand(g) {
    bake(g); g.visible = false; scene.add(g);
    houses.push({ group: g, delay: CITY_AT + 1.4 + (NEAR_Z - g.position.z) / PAVE_SPEED, until: Infinity, rise: .9 });
  }
  for (k = 0, z = -58; z > -430; k++, z -= 30) for (sd = -1; sd < 2; sd += 2) {
    var lz = z - (sd > 0 ? 13 : 0); if (Math.abs(lz + 94) < 13 || Math.abs(lz + 112) < 4 || Math.abs(lz + 190) < 5) continue;
    var g = fixture(sd * 13.75, lz);
    add(g, new CylinderGeometry(.13, .2, 13, 8), metal, 0, 6.5, 0); add(g, new CylinderGeometry(.32, .38, .9, 10), metal, 0, .45, 0);
    add(g, new CylinderGeometry(.08, .1, 3.2, 6), metal, -sd * 1.5, 13.2, 0).rotation.z = sd * (Math.PI / 2 - .2);
    add(g, new BoxGeometry(1.7, .22, .6), metal, -sd * 3.4, 13.62, 0); add(g, new BoxGeometry(1.4, .1, .46), lampGlass, -sd * 3.4, 13.47, 0);
    stand(g); lampSpots.push([sd * 10.35, 13.8, lz]);
  }
  var tops = [];
  for (z = -46; z > -440; z -= 47) {
    if (Math.abs(z + 93) < 12) z = -107.5;
    var p = fixture(-14.2, z); tops.push(z);
    add(p, new CylinderGeometry(.2, .32, 19, 10), pole, 0, 9.5, 0);
    [16.2, 18].forEach(function (y) { add(p, new BoxGeometry(3.4, .18, .18), metal, 0, y, 0); [-1.5, -.5, .5, 1.5].forEach(function (x) { add(p, new CylinderGeometry(.09, .11, .34, 7), box2, x, y + .25, 0); }); });
    add(p, new CylinderGeometry(.55, .55, 1.7, 12), box2, .75, 14, 0); add(p, new BoxGeometry(.5, .8, .4), box2, .4, 5, 0);                 // transformer, meter
    stand(p);
  }
  var line = new LineBasicMaterial({ color: 0x1c1d20 });
  tops.slice(1).forEach(function (z1, i) {
    var z0 = tops[i];
    [[-1.5, 18.4], [-.5, 18.4], [1.5, 18.4], [-1.5, 16.6], [.5, 16.6], [1.5, 16.6]].forEach(function (w, n) {
      var pts = []; for (var j = 0; j <= 12; j++) { var u = j / 12; pts.push(new Vector3(-14.2 + w[0], w[1] + .4 - (1.2 + n * .12) * 4 * u * (1 - u), z0 + (z1 - z0) * u)); }
      wires.add(new Line(new BufferGeometry().setFromPoints(pts), line));
    });
  });
  scene.add(wires);
})();
// light around every sign, and its colour spilled on the ground below
var glowMap = (function () {
  var cv = document.createElement("canvas"); cv.width = cv.height = 128;
  radial(cv.getContext("2d"), 64, 64, 64, [[0, "255,255,255,.75"], [.3, "255,255,255,.32"], [.65, "255,255,255,.08"], [1, "255,255,255,0"]]);
  return new CanvasTexture(cv);
})();
function glowLayer(place, glowSpots) {
  var m = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: glowMap, blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: 0 }), glowSpots.length);
  var o = new Object3D();
  glowSpots.forEach(function (p, i) { o.rotation.set(0, 0, 0); place(o, p); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, new Color(p[5])); });
  m.renderOrder = 2; m.frustumCulled = false; scene.add(m); return m.material;
}
var airGlow = glowLayer(function (o, p) { o.position.set(p[0], p[1], p[2]); o.scale.set(p[3] * 1.8 + 4, p[4] * 1.25 + 4, 1); }, glowSpots);
var groundGlow = glowLayer(function (o, p) {
  o.position.set(p[0] * .72, .55, p[2] + 3); o.rotation.x = -Math.PI / 2; o.scale.set(p[3] + 17, 30, 1);
}, glowSpots);
lampSpots.forEach(function (p) { p.push(1, 1, "#ffdca4"); });
var lampAir = glowLayer(function (o, p) { o.position.set(p[0], p[1], p[2] + .5); o.scale.set(4.5, 4.5, 1); }, lampSpots);
var lampPool = glowLayer(function (o, p) { o.position.set(p[0] * 1.12, .56, p[2]); o.rotation.x = -Math.PI / 2; o.scale.set(19, 24, 1); }, lampSpots);

var mists = [], mistTime = { value: 0 };
function buildMist(z, height, opacity, speed, seed) {
  var width = -z * 3.4;                             // always wider than the view at that distance
  var mesh = new Mesh(new PlaneGeometry(width, height), new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: mistTime, tint: { value: new Color(0xffffff) }, opacity: { value: opacity }, speed: { value: speed },
      seed: { value: seed }, size: { value: new Vector2(width, height) } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: [
      "uniform float time, opacity, speed, seed; uniform vec2 size; uniform vec3 tint; varying vec2 vUv;",
      "float hash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }",
      "float noise(vec2 p) {",
      "  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);",
      "  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);",
      "}",
      "float fbm(vec2 p) {",
      "  float v = 0.0, k = .5;",
      "  for (int i = 0; i < 5; i++) { v += k * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; k *= .5; }",
      "  return v / .97;",
      "}",
      "void main() {",
      "  float x = (vUv.x - .5) * size.x + time * speed, y = vUv.y * size.y;",
      "  vec2 p = vec2(x / 190.0, y / 62.0) + seed;",
      "  vec2 bend = vec2(fbm(p + time * .012), fbm(p + 5.2 - time * .016)) - .5;",      // swirl
      "  float wisps = fbm(p + bend * 1.7);",
      "  float bank = smoothstep(.28, .72, fbm(vec2(x / 520.0 + seed * 3.0, time * .008)));",   // where the mist gathers, and gaps
      "  float top = .22 + .62 * bank;",
      "  float body = 1.0 - smoothstep(top * .15, top, vUv.y + (wisps - .5) * .55);",
      "  float a = body * mix(.35, 1.0, bank) * smoothstep(.18, .62, wisps + .22 * (1.0 - vUv.y));",
      "  a *= smoothstep(0.0, .1, vUv.y) * (1.0 - smoothstep(.72, 1.0, vUv.y));",          // never show the edges of the sheet
      "  gl_FragColor = vec4(tint, a * opacity);",
      "  #include <colorspace_fragment>",
      "}"
    ].join("\n")
  }));
  mesh.position.set(0, height / 2 - height * .06, z);
  mists.push(mesh); scene.add(mesh);
}
// z, height, opacity, drift speed, seed: far to near
buildMist(-2250, 260, .6, 3, 1.7);
buildMist(-1420, 210, .8, 5, 4.1);
buildMist(-1340, 120, .65, -4, 9.6);
buildMist(-945, 85, .55, 6, 14.3);
buildMist(-655, 34, .32, 5, 21.8);

var meadow = new Color(0x6f9355);
scene.add(surface(400, 300, function (u, v) {                // rows are packed near the horizon-to-camera range that is visible
  var x = (u - .5) * 16000, z = -Math.pow(1 - v, 2) * 6000 + 20;
  var k = .86 + .3 * fbm(x / 160, z / 90) + (fbm(x / 14, z / 14) - .5) * .12;
  return [x, 0, z, meadow.clone().multiplyScalar(k)];
}, "meadow"));
var trees = createTrees({ scene: scene, hash: hash, houses: houses, seasons: seasons, wind: mistTime, signs: glowSpots, cityAt: CITY_AT, delayAt: function (z) { return CITY_AT + 2 + (NEAR_Z - z) / PAVE_SPEED; } });
var grass = createGrass({ scene: scene, hash: hash, houses: houses, seasons: seasons, wind: mistTime, townAt: TOWN_AT });
var falling = createFalling({ scene: scene, hash: hash }), airLight = new Color(), inAir = "", sunShare = new Color(), labels = createLabels();

// ---- quality: when frames take too long, draw fewer pixels and lighter shadows; recover when there is room again
var QUALITY = [{ ratio: 2, shadow: 4096, every: 3 }, { ratio: 1.5, shadow: 2048, every: 5 }, { ratio: 1, shadow: 2048, every: 8 }, { ratio: .75, shadow: 1024, every: 14 }];
var quality = 0, frameMs = 16, watch = 0, raises = 0;
function pixelRatio() { return Math.min(window.devicePixelRatio, QUALITY[quality].ratio); }
function setQuality(q) {
  quality = q;
  if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  sun.shadow.mapSize.set(QUALITY[q].shadow, QUALITY[q].shadow); renderer.shadowMap.needsUpdate = true; watch = 0; resize();
}
function watchSpeed(ms) {
  if (ms > 250) return;                                    // the tab was hidden
  frameMs += (ms - frameMs) * .04; watch += ms;
  if (watch > 3000 && frameMs > 22 && quality < QUALITY.length - 1) setQuality(quality + 1);
  else if (watch > 12000 && frameMs < 17.5 && quality > 0 && raises < 2) { raises++; setQuality(quality - 1); }      // at most twice, so it never swings back and forth
}
function resize() {
  var w = window.innerWidth, h = window.innerHeight, k = Math.max(w / REF.w, h / REF.h);
  renderer.setPixelRatio(pixelRatio());
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.fov = 2 * Math.atan(h / 2 / (REF.focal * k)) * 180 / Math.PI;
  camera.setViewOffset(w, h, 0, -(REF.horizon - REF.h / 2) * k, w, h);     // lens shift: horizon low, verticals stay upright
  camera.updateProjectionMatrix();
  if (stars) stars.material.uniforms.scale.value = pixelRatio() * Math.max(.8, Math.min(1.5, k));
  renderer.render(scene, camera);
}
window.addEventListener("resize", resize);
resize();

// ---- the sky: sun, moon and stars, placed with the 2D version's screen coordinates at a great distance ----
function skyPoint(sx, sy, dist) { return [(sx - REF.w / 2) / REF.focal * dist, EYE + (REF.horizon - sy) / REF.focal * dist, -dist]; }
// a square picture painted on a canvas, shown flat in the sky
function skyPicture(world, size, paint) {
  var cv = document.createElement("canvas"); cv.width = cv.height = size;
  paint(cv.getContext("2d"), size / 2);
  var map = new CanvasTexture(cv); map.colorSpace = SRGBColorSpace;
  var m = new Mesh(new PlaneGeometry(world, world), new MeshBasicMaterial({ map: map, transparent: true, depthWrite: false, fog: false }));
  scene.add(m); return m;
}
// soft round gradient; stops: [distance 0..1, "r,g,b,a"]
function radial(g, x, y, r, stops) {
  var grad = g.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach(function (s) { grad.addColorStop(s[0], "rgba(" + s[1] + ")"); });
  g.fillStyle = grad; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
}
// sun: a white-hot core that melts into a wide glow (tinted by the time of day through material.color)
var sunDisc = skyPicture(1500, 512, function (g, c) {
  radial(g, c, c, c, [[0, "255,255,255,.75"], [.18, "255,246,215,.45"], [.45, "255,232,180,.14"], [1, "255,220,160,0"]]);
  radial(g, c, c, c * .21, [[0, "255,255,255,1"], [.72, "255,253,240,1"], [1, "255,244,205,0"]]);
});
// moon: pale disc with darker "seas", craters, a darkened edge and a faint halo
var moonDisc = skyPicture(700, 512, function (g, c) {
  var r = c * .38, i;
  radial(g, c, c, c, [[0, "190,210,255,.45"], [.4, "170,195,255,.2"], [.7, "160,185,255,.06"], [1, "160,185,255,0"]]);
  g.save(); g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.clip();
  g.fillStyle = "#e6e8ea"; g.fillRect(c - r, c - r, r * 2, r * 2);
  [[-.35, -.35, .34], [-.1, -.52, .22], [.2, -.28, .27], [.38, -.02, .24], [-.48, .02, .3], [-.3, .28, .2], [.05, .05, .18], [.55, -.35, .13]].forEach(function (p, k) {
    for (i = 0; i < 9; i++) radial(g, c + (p[0] + (hash(i, k + 400) - .5) * p[2]) * r, c + (p[1] + (hash(i, k + 420) - .5) * p[2]) * r,
      p[2] * r * (.45 + .4 * hash(i, k + 440)), [[0, "112,122,140,.3"], [.6, "118,128,146,.18"], [1, "125,135,150,0"]]);
  });
  for (i = 0; i < 90; i++) {                        // small craters: dark floor, light rim
    var a = hash(i, 501) * Math.PI * 2, d = Math.sqrt(hash(i, 502)) * r * .94, x = c + Math.cos(a) * d, y = c + Math.sin(a) * d;
    var size = 1.5 + Math.pow(hash(i, 503), 3) * r * .09;
    radial(g, x, y, size, [[0, "105,112,125,.35"], [.7, "110,118,130,.2"], [.85, "255,255,255,.35"], [1, "255,255,255,0"]]);
  }
  radial(g, c - r * .12, c + r * .66, r * .16, [[0, "255,255,255,.9"], [1, "255,255,255,0"]]);      // the bright young crater
  for (i = 0; i < 9; i++) {                         // and its rays
    var ray = -Math.PI * (.1 + .8 * i / 8) + (hash(i, 504) - .5) * .3;
    g.strokeStyle = "rgba(255,255,255,.16)"; g.lineWidth = 2; g.beginPath(); g.moveTo(c - r * .12, c + r * .66);
    g.lineTo(c - r * .12 + Math.cos(ray) * r, c + r * .66 + Math.sin(ray) * r); g.stroke();
  }
  radial(g, c - r * .25, c - r * .25, r * 1.4, [[0, "0,0,0,0"], [.55, "20,30,60,0"], [1, "20,30,60,.55"]]);     // rounded, darker edge
  g.restore();
});

// stars: each has its own size, colour and twinkling rhythm; the brightest ones flash a small cross
var stars = (function () {
  var COUNT = 650, pos = [], col = [], data = [], tints = [new Color(0xffffff), new Color(0xbcd4ff), new Color(0xffe6bd)];
  for (var i = 0; i < COUNT; i++) {
    pos.push.apply(pos, skyPoint(-200 + hash(i, 301) * 2000, -150 + Math.pow(hash(i, 302), 1.3) * 660, 6000));
    var c = tints[Math.floor(Math.pow(hash(i, 303), 2) * 3)];
    col.push(c.r, c.g, c.b);
    data.push(i < 28 ? 11 + hash(i, 304) * 8 : 1.6 + Math.pow(hash(i, 304), 3) * 3.4, hash(i, 305) * 6.283, 1.2 + hash(i, 306) * 3.5);
  }
  var geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setAttribute("tint", new Float32BufferAttribute(col, 3));
  geo.setAttribute("star", new Float32BufferAttribute(data, 3));          // size, phase, speed
  var p = new Points(geo, new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 }, fade: { value: 0 }, scale: { value: 1 } },
    vertexShader: [
      "attribute vec3 tint; attribute vec3 star; uniform float time; uniform float scale;",
      "varying vec3 vTint; varying float vLight; varying float vCross;",
      "void main() {",
      "  float wave = .6 * sin(time * star.z + star.y) + .4 * sin(time * star.z * 2.7 + star.y * 3.1);",
      "  vTint = tint; vLight = .65 + .35 * wave; vCross = step(8.0, star.x);",
      "  gl_PointSize = star.x * (.85 + .25 * wave) * scale;",
      "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
      "}"
    ].join("\n"),
    fragmentShader: [
      "uniform float fade; varying vec3 vTint; varying float vLight; varying float vCross;",
      "void main() {",
      "  vec2 q = gl_PointCoord * 2.0 - 1.0; float d = length(q);",
      "  float soft = 1.0 - smoothstep(.2, 1.0, d);",
      "  float core = 1.0 - smoothstep(.12, .3, d); float halo = pow(max(0.0, 1.0 - d), 3.0) * .6;",
      "  float rays = (max(0.0, 1.0 - abs(q.x) * 9.0) + max(0.0, 1.0 - abs(q.y) * 9.0)) * pow(max(0.0, 1.0 - d), 1.5);",
      "  float a = mix(soft, min(1.0, core + halo + rays), vCross);",
      "  gl_FragColor = vec4(vTint, a * vLight * fade);",
      "}"
    ].join("\n")
  }));
  scene.add(p); return p;
})();

// ---- time of day: 0 midnight, .25 sunrise, .5 noon, .75 sunset (colours taken from the 2D palettes) ----
function keys(a, b, c, d) { return [a, b, c, d, a].map(function (h) { return new Color(h); }); }
var PAL = {
  skyTop: keys(0x080e2c, 0x47549b, 0x6db9e8, 0x393d78), skyMid: keys(0x152047, 0xd78ba1, 0xa9d9f2, 0xc96a70),
  skyLow: keys(0x2a3a66, 0xffd9ae, 0xeef8fc, 0xff9e5e), haze: keys(0x243258, 0xf0c9b8, 0xdcedf6, 0xd99a86),
  light: keys(0x8fa8e0, 0xffc08a, 0xfff1d6, 0xff9a5c), ambient: keys(0x5a6cae, 0xc9b6d8, 0xdff0ff, 0xc3a0c0),
  sun: keys(0xffb36b, 0xffb36b, 0xfff4c1, 0xff8c4a), mist: keys(0x5a6a9c, 0xffe0d0, 0xffffff, 0xffc4a8)
};
var LEVEL = { sun: [.8, 2.2, 3, 2.3], ambient: [.75, 1.75, 2.5, 1.7] };
var tmp = {};
function at(name, tod) {                             // colour between the two nearest keyframes
  var p = tod * 4, i = Math.min(3, Math.floor(p)), f = p - i;
  return (tmp[name] || (tmp[name] = new Color())).copy(PAL[name][i]).lerp(PAL[name][i + 1], f * f * (3 - 2 * f));
}
function level(name, tod) {
  var p = tod * 4, i = Math.min(3, Math.floor(p)), k = LEVEL[name];
  return k[i] + (k[(i + 1) % 4] - k[i]) * smooth(0, 1, p - i);
}
var moonTint = new Color(0xcdd9ff);
function setTime(tod) {
  var night = smooth(.35, .8, (Math.cos(tod * Math.PI * 2) + 1) / 2);
  document.body.style.background = "linear-gradient(#" + at("skyTop", tod).getHexString() + ", #" + at("skyMid", tod).getHexString() +
    " 36%, #" + at("skyLow", tod).getHexString() + " 66%)";
  scene.fog.color.copy(at("haze", tod));
  hemi.color.copy(at("ambient", tod)); hemi.intensity = level("ambient", tod);
  // the sun crosses from right to left between sunrise and sunset, the moon does the same at night
  var p = (tod - .25) / .5, q = ((tod - .75 + 1) % 1) / .5, day = p >= 0 && p <= 1, k = day ? p : Math.min(1, q);
  var sx = 1350 - 1100 * k, sy = 592 - 470 * Math.sin(Math.PI * k);
  var body = day ? sunDisc : moonDisc, other = day ? moonDisc : sunDisc;
  body.visible = true; other.visible = false;
  body.position.fromArray(skyPoint(sx, sy, 5000));
  sunDisc.material.color.copy(at("sun", tod));
  sun.color.copy(at("light", tod));
  sun.intensity = level("sun", tod) * smooth(0, .22, Math.sin(Math.PI * k));      // fades out at the horizon, where sun and moon swap
  // light comes from the side and height where the sun (or moon) is drawn, slightly from behind the scene: shadows lean toward the viewer
  sun.position.set((sx - 800) / 550, .22 + .75 * Math.sin(Math.PI * k), -.32).normalize().multiplyScalar(550).add(sun.target.position);
  mirror.sunDir.value.set((sx - 800) / REF.focal, (592 - sy) / REF.focal, -1).normalize();      // reflections use its exact place in the sky
  mirror.sunTint.value.copy(day ? at("sun", tod) : moonTint); mirror.sunPower.value = (day ? 1 : .3) * smooth(0, .12, Math.sin(Math.PI * k));
  mirror.skyTop.value.copy(at("skyTop", tod)); mirror.skyMid.value.copy(at("skyMid", tod)); mirror.skyLow.value.copy(at("skyLow", tod));
  stars.material.uniforms.fade.value = smooth(.55, .9, (Math.cos(tod * Math.PI * 2) + 1) / 2);
  windowGlow.emissiveIntensity = .08 + 1.1 * night; paperGlow.emissiveIntensity = .95 * night;
  glassWarm.emissiveIntensity = .95 * night; glassCool.emissiveIntensity = .8 * night;
  lanternGlow.emissiveIntensity = .1 + 1.3 * night; haloGlow.opacity = .75 * night;
  mists.forEach(function (m) { m.material.uniforms.tint.value.copy(at("mist", tod)); });
  slider.value = Math.round(tod * 1000);
}

// ---- time passing: the houses rise once, the day and the seasons keep turning (clock.js) ----
var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
var slider = document.getElementById("tod"), playBtn = document.getElementById("play");
var clock = createClock(.5, still ? 1e9 : 0), paused = still, last = performance.now();
var held = false;                                          // held: growth is paused too
var SPEEDS = [1, 2, 4, 8], HOLD_SPEED = 8, speed = 1, holding = false, speedBtn = document.getElementById("speed");
function speedNow() { return holding ? HOLD_SPEED : speed; }
function showSpeed() { speedBtn.textContent = "\u25B6\u25B6 " + speedNow() + "\u00D7"; speedBtn.classList.toggle("on", speedNow() > 1); }
function hold(on) { if (holding !== on) { holding = on; showSpeed(); } }
function nextSpeed() {                                     // fast forward: day and growth together
  speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
  showSpeed();
  if (paused && speed > 1) setPaused(false);
}
function setPaused(v, growthToo) { paused = v; if (growthToo || !v) held = v; playBtn.textContent = v ? "Play" : "Pause"; }
var shadowKey = "", frames = 0;
function clamp01(v) { return Math.min(1, Math.max(0, v)); }
var vehicles = createVehicles({ scene: scene, houses: houses, bake: bake, hash: hash, cityAt: CITY_AT, glowMap: glowMap, carGlass: mat(0x141b20, GLASS, { transparent: true, opacity: .62 }), paint: mat(0xffffff, CARPAINT, { specular: 0x777777, shininess: 90 }), peopleOnRoad: function () { return people.onRoad(); } });
var doors = createDoors({ scene: scene, houses: houses, smooth: smooth, bake: bake, wood: mat(0x6b4c33, WOOD), darkWood: mat(0x46301f, WOOD), metal: mat(0x8d9296, STONE, { specular: 0x666666, shininess: 40 }), paper: paperGlow, glass: windowGlow });
var people = createPeople({ scene: scene, houses: houses, hash: hash, ways: WAYS, townAt: TOWN_AT, cityAt: CITY_AT, paveFront: function () { return paveFront; },
  doors: function () { return doors.list; }, stepDoors: doors.step, mayWalk: vehicles.driving.mayWalk, bicycleRoom: vehicles.driving.bicycleRoom });
var lastAge = -1, toSun = new Vector3();
function tick(now) {
  watchSpeed(now - last);
  var dt = Math.min(.1, Math.max(0, (now - last) / 1000)); last = now;
  clock.advance(dt * speedNow(), !paused, !held);
  var t = clock.age, tod = clock.tod;
  houses.forEach(function (h) {
    var p = clamp01((t - h.delay) / h.rise), gone = clamp01((t - h.until) / .9);
    h.group.visible = p > 0 && gone < 1; h.group.scale.y = Math.max(.001, (1 - Math.pow(1 - p, 3)) * (1 - gone * gone));
  });
  var key = tod + "/" + Math.min(t, 60);                     // redraw shadows only while something moves, and then on every third frame
  if (key !== shadowKey && frames++ % QUALITY[quality].every === 0) { shadowKey = key; renderer.shadowMap.needsUpdate = true; }
  neons.forEach(function (n) { var p = clamp01((t - n.delay) / .45); n.group.visible = p > 0; n.group.scale.y = Math.max(.001, p); });
  layPaving(t); trees.grow(t); grass.update(1 - smooth(CITY_AT, CITY_AT + 3, t), mirror.trodden.value); labels.update(clock);
  cityGround.opacity = smooth(CITY_AT, CITY_AT + 5, t);
  setTime(tod);
  airLight.copy(hemi.color).multiplyScalar(.2 * hemi.intensity).add(sunShare.copy(sun.color).multiplyScalar(.14 * sun.intensity));
  inAir = falling.update(seasons.update(clock.year), paused ? 0 : dt * Math.min(2.5, speedNow()), airLight, still ? 0 : renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360)));
  var lit = stars.material.uniforms.fade.value, evening = smooth(.3, .62, (Math.cos(tod * Math.PI * 2) + 1) / 2), on = smooth(NEON_AT + 1, NEON_AT + 6, t);
  neonMats.forEach(function (m, i) {
    var f = still ? 1 : i === 3 ? (Math.sin(now / 90) + Math.sin(now / 37 + 2) + Math.sin(now / 1300) * 1.6 < -1.3 ? .35 : 1) : .95 + .05 * Math.sin(now / 700 + i * 2);
    m.emissiveIntensity = 1.02 * evening * f;
  });
  gateFace.emissiveIntensity = evening; bulbs.emissiveIntensity = .05 + evening * (still ? 1 : .85 + .15 * Math.sin(now / 260));
  wires.visible = t > CITY_AT + 11;
  var lampsOn = smooth(CITY_AT + 9, CITY_AT + 13, t) * evening;
  lampGlass.emissiveIntensity = evening; lampAir.opacity = .6 * lampsOn; lampPool.opacity = .24 * lampsOn;
  people.look(toSun.subVectors(sun.position, sun.target.position).normalize(), Math.min(1, sun.intensity / 2.2), evening);
  if (Math.abs(t - lastAge) > 1.5) { people.settle(t); vehicles.settle(t); } else if (!held && !still) { people.step(dt * speedNow(), t); vehicles.step(dt * speedNow(), t); }
  lastAge = t; vehicles.look(evening); doors.look(evening); doors.update();
  airGlow.opacity = .28 * evening * on; groundGlow.opacity = .3 * evening * on;
  beacon.emissiveIntensity = lit * (still ? 1 : .15 + 1.6 * smooth(.2, .8, Math.sin(now / 480)));
  mistTime.value = still ? 0 : now / 1000;
  stars.material.uniforms.time.value = still ? 0 : now / 1000;     // keeps twinkling while the day is paused
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
function restart() { if (!still) { clock.restart(); setPaused(false); } }
slider.addEventListener("input", function () { setPaused(true); clock.tod = slider.value / 1000 % 1; });
playBtn.addEventListener("click", function () { setPaused(!paused, true); });
speedBtn.addEventListener("click", nextSpeed);
document.getElementById("restart").addEventListener("click", restart);
window.addEventListener("keydown", function (e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "Shift") hold(true);
  else if (e.code === "KeyR") restart();
  else if (e.code === "KeyF" && !e.repeat) nextSpeed();
  else if (e.code === "Space" && e.target.tagName !== "BUTTON") { e.preventDefault(); setPaused(!paused, true); }
});
window.addEventListener("keyup", function (e) { if (e.key === "Shift") hold(false); });
// press and hold anywhere on the scene to fast-forward, as in the 2D version
renderer.domElement.addEventListener("pointerdown", function (e) { if (e.button === 0) hold(true); });
renderer.domElement.addEventListener("contextmenu", function (e) { e.preventDefault(); });      // a long press on a phone
["pointerup", "pointercancel", "blur"].forEach(function (name) { window.addEventListener(name, function () { hold(false); }); });
scene.traverse(function (o) {                             // everything solid takes shadows; the gate and kerbs also cast them
  if (!o.isMesh || !o.material.isMeshLambertMaterial && !o.material.isMeshPhongMaterial) return;
  o.receiveShadow = true;
  if (o.geometry.type !== "BufferGeometry" && o.geometry.type !== "PlaneGeometry") o.castShadow = true;
});
window.__fuji3d = { scene: scene, renderer: renderer, seasons: seasons, trees: trees, inAir: function () { return inAir; }, ways: WAYS, people: people, vehicles: vehicles, doors: doors, camera: camera, quality: function () { return [quality, frameMs]; }, clock: clock, createClock: createClock, speed: speedNow,
  pin: function (v, growthUnits, year) { setPaused(true); clock.tod = v % 1; if (growthUnits !== undefined) { clock.age = growthUnits; held = true; } if (year !== undefined) clock.year = year; } };   // test hook: freeze time of day, growth and season
setPaused(paused);
requestAnimationFrame(tick);
