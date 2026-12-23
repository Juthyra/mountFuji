/* 3D prototype, step 1: sky (CSS), ground, Mount Fuji with hills and mist, the street, torii gate and village. The current app in src/ is not touched.
   The framing copies the 2D version's 1600x900 picture: horizon at y=592, summit at y=208, cropped like "slice". */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Mesh, MeshLambertMaterial, BufferGeometry, Float32BufferAttribute,
  PlaneGeometry, BoxGeometry, Group, Points, ShaderMaterial, Vector2, Vector3, MeshPhongMaterial, PCFShadowMap, SphereGeometry, Sprite, SpriteMaterial, AdditiveBlending, Shape, ExtrudeGeometry, HemisphereLight, DirectionalLight, Color, Fog,
  MeshBasicMaterial, InstancedMesh, ConeGeometry, CylinderGeometry, IcosahedronGeometry, Object3D, CanvasTexture, SRGBColorSpace, DoubleSide
} from "three";

var REF = { w: 1600, h: 900, horizon: 592, focal: 1236 };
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
renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap; renderer.shadowMap.autoUpdate = false;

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
function surface(cols, rows, point) {
  var pos = [], col = [], index = [], i, j;
  for (j = 0; j <= rows; j++) for (i = 0; i <= cols; i++) {
    var p = point(i / cols, j / rows);
    pos.push(p[0], p[1], p[2]); col.push(p[3].r, p[3].g, p[3].b);
  }
  for (j = 0; j < rows; j++) for (i = 0; i < cols; i++) {
    var k = j * (cols + 1) + i, below = k + cols + 1;
    index.push(k, k + 1, below, k + 1, below + 1, below);
  }
  var geo = new BufferGeometry();
  geo.setIndex(index);
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return new Mesh(geo, new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
}

function buildFuji() {
  var high = new Color(0x6787b8), low = new Color(0x49699c), foot = new Color(0x46677a), snow = new Color(0xf7faff);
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
    var c = rock.lerp(snow, smooth(line - .025, line + .025, h));
    return [cx * r, y, cz * r, c];
  });
  mesh.position.set(0, 0, -DIST);
  return mesh;
}
scene.add(buildFuji());

// ---- trees: two shapes, built once and drawn many times (instancing). Each is about 2 units tall, standing on y = 0.
function tree(parts) {                             // parts: [geometry, brightness rgb]
  var pos = [], col = [];
  parts.forEach(function (part) {
    var g = part[0].index ? part[0].toNonIndexed() : part[0], p = g.attributes.position;
    for (var i = 0; i < p.count; i++) {
      var y = p.getY(i), light = .72 + .34 * Math.min(1, y / 2);             // darker low down, lighter at the top
      pos.push(p.getX(i), y, p.getZ(i));
      col.push(part[1][0] * light, part[1][1] * light, part[1][2] * light);
    }
  });
  var geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new Float32BufferAttribute(col, 3));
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
var BARK_AND_LEAF = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });

// plant `spots` ([x, y, z, size]) with a mix of both kinds, each with its own green, turn and proportions
function plant(spots, color, seed) {
  var base = new Color(color), dummy = new Object3D();
  [PINE, LEAFY].forEach(function (geometry, kind) {
    var mine = spots.filter(function (p, i) { return (hash(i, seed + 7) < .68 ? 0 : 1) === kind; });
    var mesh = new InstancedMesh(geometry, BARK_AND_LEAF, mine.length);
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
  }));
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
var PLASTER = 1, CONCRETE = 2, WOOD = 3, TILE = 4, THATCH = 5, ASPHALT = 6, STONE = 7, GLASS = 8, LEAF = 9;
// what the glass mirrors: the sky colours of the moment, and the sun or moon exactly where it is drawn
var mirror = { sunDir: { value: new Vector3(0, 1, 0) }, sunTint: { value: new Color() }, sunPower: { value: 1 },
  skyTop: { value: new Color() }, skyMid: { value: new Color() }, skyLow: { value: new Color() } };
var SURFACE_GLSL = [
  "varying vec3 vP; varying vec3 vN; varying vec3 vW; varying vec2 vS;",
  "uniform vec3 sunDir, sunTint, skyTop, skyMid, skyLow; uniform float sunPower;",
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
  "    k *= 1.0 + .1 * (1.0 - smoothstep(.4, 1.5, abs(abs(abs(vW.x) - 5.8) - 1.9)));",
  "  #endif",
  "  #if KIND == 7",
  "    k = .8 + .32 * f2(vW.xz * .23) + (n2(vW.xz * 3.0 + vW.y * 2.0) - .5) * .2 * near;",
  "  #endif",
  "  #if KIND == 9",
  "    k = .55 + .9 * n2(vP.xz * 3.1 + vP.y * 2.3 + s);",
  "  #endif",
  "  diffuseColor.rgb *= k;",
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
  "#endif"
].join("\n");
function mat(color, kind, extra) {
  var m = new MeshPhongMaterial(Object.assign({ color: color, specular: 0x000000 }, extra));
  m.defines = { KIND: kind };
  m.customProgramCacheKey = function () { return "surface" + kind; };
  m.onBeforeCompile = function (sh) {
    Object.assign(sh.uniforms, mirror);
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
var NEAR_Z = -20, END_Z = -760, ROAD = 11.9, WALK = 17.1;
function flat(color) { return new MeshLambertMaterial({ color: color }); }
function slab(x0, x1, z0, z1, y, material) {                 // a flat rectangle lying on the ground
  var m = new Mesh(new PlaneGeometry(Math.abs(x1 - x0), Math.abs(z0 - z1)), material);
  m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  scene.add(m); return m;
}
function box(w, h, d, x, y, z, material) {
  var m = new Mesh(new BoxGeometry(w, h, d), material); m.position.set(x, y, z); scene.add(m); return m;
}
(function buildStreet() {
  var asphalt = mat(0x5c6066, ASPHALT, { specular: 0x3a3a3a, shininess: 14 }), paint = flat(0xf1ead0), kerb = flat(0xd9d8d2), paving = [mat(0xb4b1a9, STONE), mat(0xa6a39c, STONE)], i, z;
  slab(-ROAD, ROAD, NEAR_Z, END_Z, .15, asphalt);
  [-1, 1].forEach(function (sd) {
    box(.7, .5, NEAR_Z - END_Z, sd * (ROAD + .35), .25, (NEAR_Z + END_Z) / 2, kerb);
    for (i = 0, z = NEAR_Z; z > END_Z; i++, z -= 6) slab(sd * (ROAD + .7), sd * WALK, z, z - 5.85, .3, paving[i % 2]);     // paving stones
    slab(sd * (ROAD - .9), sd * (ROAD - .6), NEAR_Z, END_Z, .3, paint);                                                      // edge line
  });
  for (z = -112; z > END_Z; z -= 34) slab(-.25, .25, z, z - 15, .3, paint);                                                  // centre dashes
  for (i = 0; i < 9; i++) slab(-10.4 + i * 2.4, -10.4 + i * 2.4 + 1.35, -84, -103, .3, paint);                                // zebra crossing
})();

// a beam whose ends sweep upward, spanning the gate
function sweptBeam(halfWidth, bottom, thickness, sag, depth, z, material) {
  var sh = new Shape();
  sh.moveTo(-halfWidth, bottom + sag); sh.quadraticCurveTo(0, bottom - sag, halfWidth, bottom + sag);
  sh.lineTo(halfWidth + .6, bottom + sag + thickness); sh.quadraticCurveTo(0, bottom - sag + thickness, -halfWidth - .6, bottom + sag + thickness);
  var m = new Mesh(new ExtrudeGeometry(sh, { depth: depth, bevelEnabled: false, curveSegments: 24 }), material);
  m.position.z = z - depth / 2; scene.add(m);
}
(function buildTorii() {
  var z = -190, half = 14, height = 18, red = flat(0xc23b32), black = flat(0x2a2426), stone = flat(0x8f8b84);
  [-1, 1].forEach(function (sd) {
    var post = new Mesh(new CylinderGeometry(.85, 1.05, height, 16), red);
    post.position.set(sd * half, height / 2, z); scene.add(post);
    var foot = new Mesh(new CylinderGeometry(1.35, 1.45, 2.2, 16), black);
    foot.position.set(sd * half, 1.1, z); scene.add(foot);
    box(3.8, .8, 3.8, sd * half, .4, z, stone);
  });
  box(half * 2 + 6, 1.3, 1.2, 0, height - 3.6, z, red);       // lower tie beam
  box(1.6, 2.6, .7, 0, height - 1.7, z, red);                 // centre strut
  sweptBeam(half + 3.2, height - .1, 1.1, .7, 1.7, z, red);
  sweptBeam(half + 4.2, height + 1, 1, .85, 2.3, z, black);   // black top rail
})();

// ---- the village: wooden houses along both sides of the street, rising one after another ----
var houses = [], CITY_AT = 27, TOWN_AT = 12;                    // seconds after the start when the town begins to replace the village
// city windows: some stay dark, some light up warm or cool white in the evening; red warning lights blink on the tallest roofs
var glassDark = mat(0x222e3a, GLASS);
var glassWarm = mat(0x26323d, GLASS, { emissive: 0xffc873, emissiveIntensity: 0 });
var glassCool = mat(0x243140, GLASS, { emissive: 0xcfe2ff, emissiveIntensity: 0 });
var beacon = new MeshLambertMaterial({ color: 0x8c1f1a, emissive: 0xff2a1a, emissiveIntensity: 0 });
var cityGround = mat(0x96958f, STONE, { transparent: true, opacity: 0, depthWrite: false });
var lanternGlow = new MeshLambertMaterial({ color: 0xc9281c, emissive: 0xff3a1c, emissiveIntensity: .1 });
var haloGlow = (function () {                        // soft light around each lantern at night
  var cv = document.createElement("canvas"); cv.width = cv.height = 64;
  radial(cv.getContext("2d"), 32, 32, 32, [[0, "255,150,90,.8"], [.35, "255,90,50,.3"], [1, "255,60,30,0"]]);
  var map = new CanvasTexture(cv); map.colorSpace = SRGBColorSpace;
  return new SpriteMaterial({ map: map, blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: 0 });
})();
// merge a building's parts into one mesh per material, so a whole street stays cheap to draw
function bake(group) {
  var byMaterial = new Map();
  group.children.slice().forEach(function (m) {
    if (!m.isMesh) return;
    m.updateMatrix();
    var g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix);
    var list = byMaterial.get(m.material) || { pos: [], nor: [] }, p = g.attributes.position.array, n = g.attributes.normal.array;
    for (var i = 0; i < p.length; i++) { list.pos.push(p[i]); list.nor.push(n[i]); }
    byMaterial.set(m.material, list);
    group.remove(m);
  });
  byMaterial.forEach(function (list, material) {
    var geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(list.pos, 3));
    geo.setAttribute("normal", new Float32BufferAttribute(list.nor, 3));
    var mesh = new Mesh(geo, material); mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  });
}
var windowGlow = mat(0x35404a, GLASS, { emissive: 0xffbe55, emissiveIntensity: .15 });
var paperGlow = new MeshLambertMaterial({ color: 0xd9cfb4, emissive: 0xffb04a, emissiveIntensity: 0 });      // shoji paper
(function buildVillage() {
  var walls = [mat(0xd9ccb0, PLASTER), mat(0x8a6a4c, WOOD), mat(0x6f553f, WOOD)], roofs = [mat(0x59606c, TILE, SHEEN), mat(0xa08a5c, THATCH), mat(0x86724f, THATCH)];
  var leaves = [mat(0x4f7a3a, LEAF), mat(0x67863f, LEAF)], pot = mat(0x8a5a42, STONE);
  function bush(g, x, y, z, r, seed) {                  // a few overlapping clumps
    for (var i = 0; i < 4; i++) part(g, new IcosahedronGeometry(r * (.6 + .4 * hash(i, seed)), 1), leaves[seed % 2], x + (hash(i, seed + 1) - .5) * r * 1.3, y + r * .45 + hash(i, seed + 2) * r * .5, z + (hash(i, seed + 3) - .5) * r * 1.6);
  }
  var wood = mat(0x5a4230, WOOD), glow = windowGlow, stone = mat(0x8f8b84, STONE);
  function part(group, geometry, material, x, y, z) {
    var m = new Mesh(geometry, material); m.position.set(x, y, z); group.add(m); return m;
  }
  function gable(width, rise, length) {                 // triangular prism, ridge running along z
    var sh = new Shape(); sh.moveTo(-width / 2, 0); sh.lineTo(width / 2, 0); sh.lineTo(0, rise); sh.closePath();
    return new ExtrudeGeometry(sh, { depth: length, bevelEnabled: false }).translate(0, 0, -length / 2);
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
    part(g, new BoxGeometry(.25, h * .68, 2), wood, d / 2 + .05, .7 + h * .34, 0);        // door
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
    part(g, new BoxGeometry(3, .35, len + .6), roof, d / 2 + 1.2, .7 + h * .86, 0).rotation.z = -.3;
    for (k = 0; k < 4; k++) part(g, new BoxGeometry(.26, h * .8, .26), wood, d / 2 + 2.1, .4 + h * .4, (k / 3 - .5) * len * .9);
    part(g, new BoxGeometry(1.1, .4, 1.6), stone, d / 2 + 2.9, .2, 0);                    // stepping stone
    bush(g, d / 2 + 2.6, 0, len * .42, 1, Math.floor(seed * 3 + 1)); bush(g, d / 2 + 2.4, 0, -len * .45, .8, Math.floor(seed * 3 + 2));
    bush(g, -d * .2, 0, len / 2 + 1.6, 1.3, Math.floor(seed * 3 + 3)); bush(g, d * .3, 0, -len / 2 - 1.5, 1.1, Math.floor(seed * 3 + 4));
    if (hash(seed, 7) < .5) part(g, new BoxGeometry(1, 2.6, 1), stone, -d / 4, .7 + h + rise * .75, len * .22);                  // chimney
    g.position.set(x, 0, z);
    g.rotation.y = (x > 0 ? Math.PI : 0) + (hash(seed, 8) - .5) * .22;
    return raise(g, .4 + (-z - 60) / 90 + hash(seed, 9) * .6);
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
    part(g, new BoxGeometry(1.4, .3, len - 1), trim, d / 2 + .7, 3.7, 0);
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
    var entry = raise(g, delay); entry.rise = 2.4;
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
    for (k = 0; k < 4; k++) part(g, new BoxGeometry(.12, 1.5, (len - 3) / 4 - .25), k % 2 ? cream : cloth, front + .5, 3.6, ((k + .5) / 4 - .5) * (len - 3));   // noren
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
      part(g, new CylinderGeometry(.42, .3, .8, 8), pot, front + 1.2, .9, pz); bush(g, front + 1.2, 1.2, pz, .5, Math.floor(seed * 5 + k));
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
    return raise(g, delay);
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
}));

function resize() {
  var w = window.innerWidth, h = window.innerHeight, k = Math.max(w / REF.w, h / REF.h);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.fov = 2 * Math.atan(h / 2 / (REF.focal * k)) * 180 / Math.PI;
  camera.setViewOffset(w, h, 0, -(REF.horizon - REF.h / 2) * k, w, h);     // lens shift: horizon low, verticals stay upright
  camera.updateProjectionMatrix();
  if (stars) stars.material.uniforms.scale.value = Math.min(window.devicePixelRatio, 2) * Math.max(.8, Math.min(1.5, k));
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

// ---- time passing: the houses rise once, the day keeps turning ----
var DAY_SECONDS = 30;
var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
var slider = document.getElementById("tod"), playBtn = document.getElementById("play");
var tod = .5, paused = still, last = performance.now();
var held = false, age = still ? 1e9 : 0;                  // age: seconds of growth; held: growth is paused too
var SPEEDS = [1, 2, 4, 8], speed = 1, speedBtn = document.getElementById("speed");
function nextSpeed() {                                     // fast forward: day and growth together
  speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
  speedBtn.textContent = "\u25B6\u25B6 " + speed + "\u00D7";
  speedBtn.classList.toggle("on", speed > 1);
  if (paused && speed > 1) setPaused(false);
}
function setPaused(v, growthToo) { paused = v; if (growthToo || !v) held = v; playBtn.textContent = v ? "Play" : "Pause"; }
var shadowKey = "", frames = 0;
function clamp01(v) { return Math.min(1, Math.max(0, v)); }
function tick(now) {
  var dt = Math.min(.1, Math.max(0, (now - last) / 1000)); last = now;
  if (!paused) tod = (tod + dt * speed / DAY_SECONDS) % 1;
  if (!held) age += dt * speed;
  var t = age;
  houses.forEach(function (h) {
    var p = clamp01((t - h.delay) / h.rise), gone = clamp01((t - h.until) / .9);
    h.group.visible = p > 0 && gone < 1; h.group.scale.y = Math.max(.001, (1 - Math.pow(1 - p, 3)) * (1 - gone * gone));
  });
  var key = tod + "/" + Math.min(t, 60);                     // redraw shadows only while something moves, and then on every third frame
  if (key !== shadowKey && frames++ % 3 === 0) { shadowKey = key; renderer.shadowMap.needsUpdate = true; }
  cityGround.opacity = smooth(CITY_AT, CITY_AT + 5, t);
  setTime(tod);
  beacon.emissiveIntensity = stars.material.uniforms.fade.value * (still ? 1 : .15 + 1.6 * smooth(.2, .8, Math.sin(now / 480)));
  mistTime.value = still ? 0 : now / 1000;
  stars.material.uniforms.time.value = still ? 0 : now / 1000;     // keeps twinkling while the day is paused
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
function replay() { if (!still) { age = 0; held = false; } }
slider.addEventListener("input", function () { setPaused(true); tod = slider.value / 1000 % 1; });
playBtn.addEventListener("click", function () { setPaused(!paused, true); });
speedBtn.addEventListener("click", nextSpeed);
window.addEventListener("keydown", function (e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === "KeyR") replay();
  else if (e.code === "KeyF" && !e.repeat) nextSpeed();
  else if (e.code === "Space" && e.target.tagName !== "BUTTON") { e.preventDefault(); setPaused(!paused, true); }
});
renderer.domElement.addEventListener("click", replay);
scene.traverse(function (o) {                             // everything solid takes shadows; the gate and kerbs also cast them
  if (!o.isMesh || !o.material.isMeshLambertMaterial && !o.material.isMeshPhongMaterial) return;
  o.receiveShadow = true;
  if (o.geometry.type !== "BufferGeometry" && o.geometry.type !== "PlaneGeometry") o.castShadow = true;
});
window.__fuji3d = { pin: function (v, seconds) { setPaused(true); tod = v % 1; if (seconds !== undefined) { age = seconds; held = true; } } };   // test hook: freeze time of day and growth (seconds)
setPaused(paused);
requestAnimationFrame(tick);
