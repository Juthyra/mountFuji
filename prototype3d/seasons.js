/* Seasons: one set of values, computed from the clock's year, that every material reads.
   createSeasons() returns { values, uniforms, dress(material, kind, strength), update(year) }.
   s runs 0..4 through the year: 0 spring, 1 summer, 2 autumn, 3 winter. Each change starts before its season, so spring opens in full
   blossom and winter opens white. main.js mixes GROUND_GLSL into its own surface shader; every other material is dressed here. */
function smooth(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
function between(up0, up1, down0, down1, s) { return smooth(up0, up1, s) * (1 - smooth(down0, down1, s)); }
var FUJI_LINE = [[0, 0], [.8, .02], [1.3, .13], [2, .15], [2.6, .05], [3.1, -.12], [3.5, -.26], [3.7, -.22], [4, 0]];      // how far the snow line of Mount Fuji climbs (1 = the whole mountain)
function line(s) { for (var i = 1; i < FUJI_LINE.length; i++) if (s <= FUJI_LINE[i][0]) { var a = FUJI_LINE[i - 1], b = FUJI_LINE[i]; return a[1] + (b[1] - a[1]) * smooth(a[0], b[0], s); } return 0; }

export function seasonAt(year) {
  var s = (year % 1 + 1) % 1 * 4;
  return {
    s: s,
    bloom: Math.max(1 - smooth(.6, .98, s), smooth(3.6, 3.7, s)),              // cherry blossom instead of leaves
    autumn: between(1.82, 2.35, 3.5, 3.6, s),                                  // leaf colours
    cover: Math.max(1 - smooth(2.5, 3, s), smooth(3.68, 3.98, s)),             // how much of the crown is there
    dry: between(1.88, 2.5, 3.65, 3.98, s),                                    // grass turns to straw
    snow: between(2.92, 3.3, 3.62, 3.95, s),                                   // lying snow
    petalsDown: between(.2, .7, .95, 1.25, s), leavesDown: between(2.2, 2.8, 3, 3.3, s),       // what lies on the ground
    petals: between(.03, .25, .8, 1, s), leaves: between(2.05, 2.4, 2.85, 3, s), flakes: between(3, 3.15, 3.5, 3.75, s),      // what is in the air
    fujiLine: line(s)
  };
}
var NAMES = ["bloom", "autumn", "cover", "dry", "snow", "petalsDown", "leavesDown", "fujiLine"];
export var SEASON_GLSL = "uniform float " + NAMES.join(", ") + ";";
export var SNOW = "vec3(.8, .84, .91)";
export var NOISE = [
  "float sh(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }",
  "float sn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(sh(i), sh(i + vec2(1, 0)), f.x), mix(sh(i + vec2(0, 1)), sh(i + vec2(1, 1)), f.x), f.y); }"
].join("\n");

// the colour of grass at a place on the meadow, shared by the ground and the blades: lush and dry patches, straw in autumn
export var TURF_GLSL = [
  "vec3 turf(vec3 c, vec2 p) {",
  "  float n = sn(p / 21.0) * .6 + sn(p / 5.0) * .4, m = sn(p / 47.0 + 9.0) * .7 + sn(p / 13.0 + 4.0) * .3;",
  "  c *= mix(vec3(.66, .78, .5), vec3(1.0, .98, .62), n); c = mix(c, c * vec3(1.5, 1.14, .75), smoothstep(.5, .78, m) * .75);",
  "  return mix(c, vec3(.42, .29, .1) * (.7 + .5 * n), dry * .85);",
  "}"
].join("\n");

// for main.js's surfaces, after their pattern is applied. In scope there: KIND, vW, vN, side, px, near, h2, n2, f2
export var GROUND_GLSL = [
  "#if KIND != 8 && KIND != 16",
  "{",
  "  float bed = f2(vW.xz * .35 + 11.0), lie;",
  "  #if KIND == 6 || KIND == 13",                              // the road is cleared by traffic: slush in the gutter and along the centre line
  "    lie = .8 * smoothstep(8.6, 11.0, side + (bed - .5) * 3.0) + .3 * (1.0 - smoothstep(.3, 1.2, side + bed));",
  "  #elif KIND == 10 || KIND == 12",                            // the pavement has a trodden path
  "    lie = .92 * smoothstep(.5, 1.7, abs(side - 15.8) + (bed - .5) * 1.8);",
  "  #elif KIND == 15",
  "    lie = .95 - .6 * rut - .35 * trodden * (1.0 - smoothstep(4.0, 11.0, side));",
  "  #elif KIND == 11 || KIND == 14",
  "    lie = .94;",
  "  #elif KIND == 9",
  "    lie = .9 * smoothstep(-.1, .45, vN.y + (bed - .5) * .4);",
  "  #else",
  "    lie = smoothstep(.3, .7, vN.y);",
  "  #endif",
  "  #if KIND == 6 || KIND == 10 || KIND == 14 || KIND == 15",   // petals and leaves on the ground
  "    vec2 lc = floor(vW.xz / .45), lp = (vec2(h2(lc + 21.0), h2(lc + 34.0)) * .7 + .15 - fract(vW.xz / .45)) * .45; float lr = h2(lc + 55.0);",
  "    lp.x *= 1.0 + lr; float drift = smoothstep(.3, .75, f2(vW.xz * .4 + 40.0)), down = petalsDown + leavesDown;",
  "    float litter = step(1.0 - .75 * down * drift, lr) * (1.0 - smoothstep(.075, .09 + px * .6, length(lp))) * clamp(.12 / px, 0.0, 1.0);",
  "    #if KIND == 6",
  "      litter *= smoothstep(7.8, 11.0, side);",
  "    #endif",
  "    vec3 fallen = petalsDown > leavesDown ? vec3(.93, .6, .7) : mix(vec3(.6, .1, .025), vec3(.8, .42, .04), h2(lc + 70.0));",
  "    diffuseColor.rgb = mix(diffuseColor.rgb, fallen, litter * .9);",
  "  #endif",
  "  lie *= smoothstep(0.0, 1.0, snow * 1.9 - bed * .9);",
  "  diffuseColor.rgb = mix(diffuseColor.rgb, " + SNOW + " * (.93 + .1 * n2(vW.xz * 1.7)), clamp(lie, 0.0, 1.0));",
  "}",
  "#endif"
].join("\n");

var KINDS = {
  // forest on the ranges: strength is how strongly colours show (the far ranges are blue with distance)
  range: "float n = sn(vSea.xz / 34.0) * .6 + sn(vSea.xz / 11.0) * .4; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(vec3(2.0, .95, .5), vec3(2.5, 1.35, .45), sn(vSea.xz / 19.0 + 7.0)), autumn * STRENGTH * smoothstep(.25, .6, n));" +
    "diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.9, 1.12, 1.35), bloom * STRENGTH * smoothstep(.62, .72, n));" +
    "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .69, .8), snow * (.35 + .5 * STRENGTH) * smoothstep(.12, .42, n + vUp * .25));",
  meadow: "float n = sn(vSea.xz / 21.0) * .6 + sn(vSea.xz / 5.0) * .4, far = smoothstep(500.0, 120.0, -vSea.z), px = fwidth(vSea.x) + fwidth(vSea.z);" +
    "diffuseColor.rgb = turf(diffuseColor.rgb, vSea.xz);" +
    "float fine = sn(vSea.xz * vec2(2.6, 1.1)) * .5 + sn(vSea.xz * vec2(7.0, 2.6)) * .5; diffuseColor.rgb *= 1.0 + (fine - .55) * .75 * clamp(.5 / px, 0.0, 1.0);" +      // tufts seen from above
    "float worn = smoothstep(.6, .74, sn(vSea.xz / 7.0 + 31.0) * .75 + fine * .25) * smoothstep(46.0, 20.0, abs(vSea.x)) * far; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.27, .2, .11) * (.7 + .5 * fine), worn * .55);" +      // bare earth near the road
    "vec2 fc = floor(vSea.xz / .9); float fl = step(.8, sh(fc)) * (1.0 - smoothstep(.12, .2, length(fract(vSea.xz / .9) - .3 - .4 * vec2(sh(fc + 5.0), sh(fc + 9.0))))) * smoothstep(.4, .6, n) * far;" +
    "diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.9, .72, .12), vec3(.9, .82, .86), step(.92, sh(fc + 3.0))), fl * bloom * .85);" +                  // spring flowers
    "diffuseColor.rgb = mix(diffuseColor.rgb, " + SNOW + " * (.94 + .08 * n), smoothstep(0.0, 1.0, snow * 1.9 - n * .85) * .97);",
  fuji: "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .955, 1.0), smoothstep(-.025, .025, vSnowAt - fujiLine));",
  cap: "diffuseColor.rgb = mix(diffuseColor.rgb, " + SNOW + ", smoothstep(.5, .8, vUp) * snow);",                       // plain painted things: snow lies on top
  // bark: cracks along the trunk, pale and dark plates, a little moss low down, snow on top of the limbs
  bark: "float f = sn(vec2((vRest.x - vRest.z) * 9.0, vRest.y * 1.7)) * .6 + sn(vec2((vRest.x + vRest.z) * 21.0, vRest.y * 5.0)) * .4; diffuseColor.rgb *= .45 + 1.15 * f;" +
    "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.1, .14, .05), smoothstep(.5, .75, sn(vRest.xz * 3.0 + vRest.y * .9)) * smoothstep(5.0, .5, vRest.y) * .5);" +
    "diffuseColor.rgb = mix(diffuseColor.rgb, " + SNOW + ", smoothstep(.35, .7, vUp) * snow);",
  pine: "float n = sn(vRest.xz * 5.0 + vRest.y * 4.0 + vTree * 9.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.7, .77, .87), snow * vLeaf * smoothstep(.35, .75, n * .55 + vUp * .8));",
  // broadleaf trees on the hills: some are wild cherries, the rest turn yellow to red and stand bare in winter
  leafy: "float n = sn(vRest.xy * 9.0 + vRest.z * 7.0 + vTree * 31.0); if (vLeaf > .5 && n > cover * 1.1 + .28) discard; float tone = clamp(diffuseColor.g / .15, .35, 2.2);" +
    "vec3 fall = vTree < .4 ? vec3(.5, .07, .022) : vTree < .75 ? vec3(.6, .2, .03) : vec3(.62, .4, .045);" +
    "vec3 leaf = mix(diffuseColor.rgb, vTree < .42 ? vec3(.8, .42, .53) * (.5 + .5 * tone) : diffuseColor.rgb * vec3(1.5, 1.35, .9), bloom); leaf = mix(leaf, fall * tone, autumn);" +
    "leaf = mix(leaf, vec3(.2, .16, .14) * tone, 1.0 - cover); leaf = mix(leaf, vec3(.72, .78, .87), snow * .75 * smoothstep(.3, .7, vUp * .7 + n * .4)); diffuseColor.rgb = mix(diffuseColor.rgb, leaf, vLeaf);"
};

export function createSeasons() {
  var uniforms = {}, api = { values: seasonAt(0), uniforms: uniforms };
  NAMES.forEach(function (n) { uniforms[n] = { value: api.values[n] }; });
  api.update = function (year) { api.values = seasonAt(year); NAMES.forEach(function (n) { uniforms[n].value = api.values[n]; }); return api.values; };
  api.dress = function (material, kind, strength) {
    var tree = kind === "pine" || kind === "leafy", force = (strength === undefined ? 1 : strength).toFixed(2);
    material.customProgramCacheKey = function () { return "season-" + kind + force; };
    material.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSea, vRest; varying float vUp, vLeaf, vTree, vSnowAt;" + (tree ? " attribute float leaf;" : "") + (kind === "fuji" ? " attribute float snowAt;" : ""))
        .replace("#include <begin_vertex>", ["#include <begin_vertex>", "vRest = position; vSea = (modelMatrix * vec4(position, 1.0)).xyz; vUp = normalize(mat3(modelMatrix) * normal).y; vLeaf = " + (tree ? "leaf" : "1.0") + "; vSnowAt = " + (kind === "fuji" ? "snowAt" : "0.0") + "; vTree = 0.0;",
          "#ifdef USE_INSTANCING", "vTree = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 437.5453);", "#endif"].join("\n"));
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n#define STRENGTH " + force + "\nvarying vec3 vSea, vRest; varying float vUp, vLeaf, vTree, vSnowAt;\n" + SEASON_GLSL + "\n" + NOISE + "\n" + TURF_GLSL)
        .replace("#include <color_fragment>", "#include <color_fragment>\n{ " + KINDS[kind] + " }");
    };
    return material;
  };
  return api;
}
