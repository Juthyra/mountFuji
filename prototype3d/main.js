/* 3D prototype, step 1: sky (CSS), ground, Mount Fuji with hills and mist, the street, torii gate and village. The current app in src/ is not touched.
   The framing copies the 2D version's 1600x900 picture: horizon at y=592, summit at y=208, cropped like "slice". */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Mesh, MeshLambertMaterial, BufferGeometry, Float32BufferAttribute,
  PlaneGeometry, BoxGeometry, Group, Shape, ExtrudeGeometry, HemisphereLight, DirectionalLight, Color, Fog,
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

scene.add(new HemisphereLight(0xdff0ff, 0x59684f, 1.7));
var sun = new DirectionalLight(0xfff1d6, 2.5);
sun.position.set(-1, .55, .25);
scene.add(sun);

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
  var asphalt = flat(0x565d68), paint = flat(0xf1ead0), kerb = flat(0xd9d8d2), paving = [flat(0xaeaca6), flat(0xa3a19c)], i, z;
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
var houses = [];
(function buildVillage() {
  var walls = [0xd9c9a5, 0x9a7351, 0xc7ab80].map(flat), roofs = [0x4c5566, 0x8f7444, 0x6b4a3c].map(flat);
  var wood = flat(0x4a3322), glow = new MeshLambertMaterial({ color: 0x35404f, emissive: 0x6b4a14 }), stone = flat(0x8f8b84);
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
      part(g, new BoxGeometry(.2, 1.9, 2.1), glow, d / 2 + .05, .7 + h * .56, sd * len * .32);                                   // paper windows
      part(g, new BoxGeometry(.3, 1.9, .15), wood, d / 2 + .08, .7 + h * .56, sd * len * .32);
      part(g, new BoxGeometry(1.8, 1.7, .2), glow, 0, .7 + h * .55, sd * (len / 2 + .05));
    });
    if (hash(seed, 7) < .5) part(g, new BoxGeometry(1, 2.6, 1), stone, -d / 4, .7 + h + rise * .75, len * .22);                  // chimney
    g.position.set(x, 0, z);
    g.rotation.y = (x > 0 ? Math.PI : 0) + (hash(seed, 8) - .5) * .22;
    g.scale.y = .001; g.visible = false;
    scene.add(g);
    houses.push({ group: g, delay: .4 + (-z - 60) / 90 + hash(seed, 9) * .6 });
  }
  [-1, 1].forEach(function (sd, side) {
    var i, z;
    for (i = 0, z = -74; z > -470; i++, z -= 26 + hash(i, side + 30) * 16)                // houses by the road
      house(sd * (28 + hash(i, side + 40) * 7), z, i * 2 + side);
    for (i = 0; i < 9; i++)                                                               // scattered farmhouses behind
      house(sd * (55 + hash(i, side + 50) * 90), -120 - i * 44 - hash(i, side + 60) * 20, 100 + i * 2 + side);
  });
})();

// mist: soft horizontal sheets, painted once on a small canvas
function buildMist(z, y, width, height, opacity, seed) {
  var cv = document.createElement("canvas"); cv.width = 512; cv.height = 64;
  var g = cv.getContext("2d");
  for (var i = 0; i < 34; i++) {
    var rx = 30 + hash(i, seed) * 60, px = rx + hash(i, seed + 1) * (512 - 2 * rx), py = 34 + (hash(i, seed + 2) - .5) * 16;
    g.save(); g.translate(px, py); g.scale(1, (9 + hash(i, seed + 3) * 9) / rx);
    var grad = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    grad.addColorStop(0, "rgba(255,255,255,.3)"); grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill(); g.restore();
  }
  var map = new CanvasTexture(cv); map.colorSpace = SRGBColorSpace;
  var mesh = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map: map, transparent: true, opacity: opacity, depthWrite: false, fog: false }));
  mesh.position.set(0, y, z);
  return mesh;
}
scene.add(buildMist(-1320, 74, 1900, 130, .85, 5));
scene.add(buildMist(-1300, 26, 2900, 90, .7, 8));
scene.add(buildMist(-960, 22, 2300, 55, .55, 21));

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
  renderer.render(scene, camera);
}
window.addEventListener("resize", resize);
resize();

// ---- time: the houses rise once, then the scene rests. Press R (or click) to watch it again.
var start = 0, running = false;
var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function grow(now) {
  var t = still ? 1e9 : (now - start) / 1000, busy = false;
  houses.forEach(function (h) {
    var p = Math.min(1, Math.max(0, (t - h.delay) / 1.4)), e = 1 - Math.pow(1 - p, 3);
    h.group.visible = p > 0; h.group.scale.y = Math.max(.001, e);
    if (p < 1) busy = true;
  });
  renderer.render(scene, camera);
  running = busy;
  if (busy) requestAnimationFrame(grow);
}
function replay() {
  start = performance.now();
  if (!running) { running = true; requestAnimationFrame(grow); }
}
window.addEventListener("keydown", function (e) { if (e.code === "KeyR" && !e.ctrlKey && !e.metaKey) replay(); });
renderer.domElement.addEventListener("click", replay);
replay();
