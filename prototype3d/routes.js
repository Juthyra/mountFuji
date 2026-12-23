/* Walking routes between the doors and the street, through the gaps between buildings.
   A coarse grid (1 unit) on each side of the street marks what the buildings cover; distances spread out from the pavement edge,
   so every door only has to walk "downhill". Three maps: village, town, city.
   createRoutes(ctx) returns route(door, t): points from just outside the door to the pavement, or null when there is no way through. */
var X0 = 17, W = 150, Z0 = -40, L = 480, MARGIN = .75;

export function createRoutes(ctx) {
  var maps = {};
  function era(t) { return t < ctx.townAt ? 0 : t < ctx.cityAt ? 1 : 2; }
  function build(e, side) {
    var solid = new Uint8Array(W * L), dist = new Int32Array(W * L).fill(-1), queue = [], head = 0, i, j;
    ctx.houses.forEach(function (h) {
      var f = h.foot; if (!f || f.x * side < 0) return;
      if (e === 0 ? h.delay > ctx.townAt : e === 1 ? h.delay > ctx.cityAt || h.until < ctx.townAt : h.until < Infinity) return;
      var x0 = Math.abs(f.x) - f.hx - MARGIN - X0, x1 = Math.abs(f.x) + f.hx + MARGIN - X0, z0 = Z0 - (f.z + f.hz + MARGIN), z1 = Z0 - (f.z - f.hz - MARGIN);
      for (j = Math.max(0, Math.ceil(z0 - .5)); j <= Math.min(L - 1, Math.floor(z1 - .5)); j++) for (i = Math.max(0, Math.ceil(x0 - .5)); i <= Math.min(W - 1, Math.floor(x1 - .5)); i++) solid[j * W + i] = 1;
    });
    for (j = 0; j < L; j++) if (!solid[j * W]) { dist[j * W] = 0; queue.push(j * W); }
    while (head < queue.length) {
      var c = queue[head++], ci = c % W;
      [[ci > 0, c - 1], [ci < W - 1, c + 1], [c >= W, c - W], [c < W * (L - 1), c + W]].forEach(function (n) { if (n[0] && !solid[n[1]] && dist[n[1]] < 0) { dist[n[1]] = dist[c] + 1; queue.push(n[1]); } });
    }
    return { solid: solid, dist: dist };
  }
  function clear(map, a, b) {                       // straight line of free cells
    var n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 3);
    for (var k = 0; k <= n; k++) { var i = Math.floor(a[0] + (b[0] - a[0]) * k / n), j = Math.floor(a[1] + (b[1] - a[1]) * k / n); if (map.solid[j * W + i]) return false; }
    return true;
  }
  function find(door, e) {
    var side = door.x > 0 ? 1 : -1, face = Math.abs(door.x);
    if (face < X0 + 2.5) return [[side * (X0 + .1), door.z]];      // opens straight onto the pavement
    var id = e + "/" + side, map = maps[id] || (maps[id] = build(e, side)), i = Math.floor(face - 1.3 - X0), j = Math.floor(Z0 - door.z), tries = 0;
    while (i > 0 && map.solid[j * W + i] && tries++ < 2) i--;
    if (i < 0 || j < 0 || j >= L || map.dist[j * W + i] < 0) return null;
    var cells = [[i + .5, Z0 - door.z]], c = j * W + i;
    while (map.dist[c] > 0) {
      var next = [c - 1, c + W, c - W, c + 1].filter(function (n) { return n >= 0 && n < W * L && map.dist[n] === map.dist[c] - 1; })[0];
      c = next; cells.push([c % W + .5, Math.floor(c / W) + .5]);
    }
    var out = [cells[0]], at = 0;                   // keep only the corners
    while (at < cells.length - 1) { var k = cells.length - 1; while (k > at + 1 && !clear(map, cells[at], cells[k])) k--; at = k; out.push(cells[k]); }
    return out.map(function (p) { return [side * (X0 + p[0]), Z0 - p[1]]; });
  }
  return function route(door, t) {
    var e = era(t); door.routes = door.routes || {};
    if (door.routes[e] === undefined) door.routes[e] = find(door, e);
    return door.routes[e];
  };
}
