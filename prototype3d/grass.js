/* Meadow grass in the foreground: clumps of bent blades that sway in the wind. Farther away the ground shader (seasons.js, "meadow") takes over with the same colours.
   createGrass(ctx) returns { update(growth, trodden) }: growth 1 full meadow .. 0 gone (the city paves it), trodden 0..1 as the village track widens. */
import { BufferGeometry, DoubleSide, Float32BufferAttribute, InstancedMesh, MeshLambertMaterial, Object3D } from "three";
import { SEASON_GLSL, SNOW, NOISE, TURF_GLSL } from "./seasons.js";

function clump(hash) {                               // nine blades, each three segments long, leaning outward
  var pos = [], index = [], n = 0;
  for (var b = 0; b < 9; b++) {
    var a = b * 2.4 + hash(b, 1201), d = .12 + Math.sqrt(hash(b, 1202)) * .75, x = Math.cos(a) * d, z = Math.sin(a) * d, h = .55 + hash(b, 1203) * .6, lean = .15 + hash(b, 1204) * .45, face = a + 1.57 + (hash(b, 1205) - .5) * 1.6, w = .045 + hash(b, 1206) * .02;
    for (var k = 0; k < 3; k++) {
      var t = k / 3, bend = lean * t * t * h, half = w * (1 - t * .45);
      [-1, 1].forEach(function (s) { pos.push(x + Math.cos(a) * bend + Math.cos(face) * half * s, h * t, z + Math.sin(a) * bend + Math.sin(face) * half * s); });
    }
    pos.push(x + Math.cos(a) * lean * h, h * (1 - lean * .25), z + Math.sin(a) * lean * h);
    index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4, n + 3, n + 5, n + 4, n + 4, n + 5, n + 6); n += 7;
  }
  var g = new BufferGeometry(), up = pos.map(function (v, i) { return i % 3 === 1 ? 1 : 0; });
  g.setIndex(index); g.setAttribute("position", new Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new Float32BufferAttribute(up, 3)); return g;
}
export function createGrass(ctx) {                   // ctx: scene, hash, houses, seasons, wind, townAt
  var COUNT = 7000, hash = ctx.hash, o = new Object3D(), n = 0, u = { wind: ctx.wind, growth: { value: 1 }, trodden: { value: 0 } };
  var feet = ctx.houses.filter(function (h) { return h.foot && h.delay < ctx.townAt; }).map(function (h) { return h.foot; });
  var m = new MeshLambertMaterial({ color: 0xffffff, side: DoubleSide });
  m.onBeforeCompile = function (sh) {
    Object.assign(sh.uniforms, ctx.seasons.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float wind, growth, trodden; varying vec2 vRoot; varying float vTall;\n" + SEASON_GLSL + "\n" + NOISE)
      .replace("#include <begin_vertex>", [
        "#include <begin_vertex>",
        "vRoot = instanceMatrix[3].xz; vTall = position.y; float edge = abs(vRoot.x) + (sn(vRoot * .3) - .5) * 4.0;",
        "transformed *= growth * mix(1.0, smoothstep(17.0, 19.5, edge), trodden) * smoothstep(10.0, 13.5, edge);",
        "transformed.y *= (.55 + .9 * sn(vRoot / 9.0 + 3.0)) * (1.0 - .6 * snow); transformed *= 1.0 - snow * step(.22, sh(vRoot + 2.0));",      // taller and shorter patches; most of it lies under the snow
        "float gust = sn(vRoot * .06 + vec2(wind * .55, 0.0)); vec3 push = vec3(.1 + .5 * gust + .07 * sin(wind * 3.1 + vRoot.x * 1.7 + vRoot.y), 0.0, .1 * sin(wind * 2.3 + vRoot.y * 1.3)) * position.y * position.y * .55;",
        "mat3 turn = mat3(instanceMatrix); transformed += push * turn / dot(turn[0], turn[0]);"
      ].join("\n"));
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vRoot; varying float vTall;\n" + SEASON_GLSL + "\n" + NOISE + "\n" + TURF_GLSL)
      .replace("#include <normal_fragment_begin>", "float faceDirection = 1.0; vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;")
      .replace("#include <color_fragment>", [
        "float tall = clamp(vTall, 0.0, 1.0), own = sh(vRoot);",
        "diffuseColor.rgb = turf(vec3(.159, .292, .091), vRoot) * mix(.5, 1.45, tall) * (.8 + .4 * own);",
        "diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.7, 1.25, .8), smoothstep(.55, 1.0, tall) * step(.6, own) * .6);",      // some tips are already yellow
        "diffuseColor.rgb = mix(diffuseColor.rgb, " + SNOW + ", snow * smoothstep(.1, .6, tall) * .75);"
      ].join("\n"));
  };
  var mesh = new InstancedMesh(clump(hash), m, COUNT);
  for (var i = 0; n < COUNT && i < COUNT * 4; i++) {        // spread over what the camera sees, denser near it
    var d = 43 + 135 * Math.pow(hash(i, 1211), 1.5), x = (hash(i, 1212) * 2 - 1) * (d * .69 + 4), size = (.75 + .6 * hash(i, 1213)) * (1 + d / 260);
    if (Math.abs(x) < 10 || feet.some(function (f) { return Math.abs(x - f.x) < f.hx + (x * f.x > 0 && Math.abs(x) < Math.abs(f.x) ? 3.4 : .3) && Math.abs(d + f.z) < f.hz + .3; })) continue;
    o.position.set(x, 0, -d); o.rotation.y = hash(i, 1214) * 6.28; o.scale.setScalar(size); o.updateMatrix(); mesh.setMatrixAt(n++, o.matrix);
  }
  mesh.count = n; mesh.frustumCulled = false; mesh.receiveShadow = true; ctx.scene.add(mesh);
  return { mesh: mesh, update: function (growth, trodden) { u.growth.value = growth; u.trodden.value = trodden; mesh.visible = growth > .01; } };
}
