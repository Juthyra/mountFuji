/* Driving rules: car-following (the Intelligent Driver Model, as in the 2D version's src/traffic.js), the signal controller and the safety counters.
   No drawing here: vehicles.js draws what this file decides.

   Traffic keeps left: side -1 (x < 0) drives away from the viewer, side +1 comes toward it. Progress along the road is p = side * z, so a
   vehicle always moves toward larger p. 1 unit is about 0.56 m; speeds are units per second. */
var PHASES = [["go", 20], ["yellow", 3], ["clear", 1.5], ["walk", 8], ["flash", 8], ["clear2", 1.5]];      // name, shortest duration in seconds
var KINDS = {
  car:  { v0: [14, 19], a: 3.2, b: 4.6, T: 1.05, s0: 2.4 },
  taxi: { v0: [15, 20], a: 3.6, b: 4.8, T: .95, s0: 2.2 },
  bus:  { v0: [11, 14], a: 2.2, b: 3.8, T: 1.3, s0: 3 },
  bike: { v0: [15, 20], a: 4, b: 5, T: 1.1, s0: 2.2 }
};
var LANE = 4.4, STEP = .05;
// for each side: where it enters and leaves, the stop line, and the zebra crossing, all as progress p
var ROADS = { "-1": { from: -8, to: 700, stop: 78.6, zone: [84, 103] }, "1": { from: -700, to: 16, stop: -108.8, zone: [-103, -84] } };

export function createDriving(ctx) {               // ctx: random(), fleet [{ kind, length }], peopleOnRoad()
  var rand = ctx.random, list = [], on = false;
  var signal = { i: 0, t: 0, clock: 0, name: "go" };
  var count = { passed: 0, overlaps: 0, redRuns: 0, peopleHit: 0, hardBrakes: 0, minGap: 99 };
  function range(r) { return r[0] + (r[1] - r[0]) * rand(); }

  ctx.fleet.forEach(function (f, i) {
    var k = KINDS[f.kind];
    list.push({ id: i, kind: f.kind, L: f.length, side: i % 2 ? 1 : -1, x: 0, z: 0, p: 0, v: 0, acc: 0, v0: range(k.v0), a: k.a * range([.92, 1.08]), b: k.b, T: k.T * range([.92, 1.15]), s0: k.s0,
      on: false, wait: range([0, 14]), choice: 0, brake: false });
  });

  function peopleBusy() { return ctx.peopleOnRoad(); }
  function inZone() {
    return list.some(function (c) { var z = ROADS[c.side].zone; return c.on && c.p + c.L / 2 > z[0] && c.p - c.L / 2 < z[1]; });
  }
  function stepSignal(dt) {
    signal.t += dt; signal.clock += dt;
    var phase = PHASES[signal.i];
    if (signal.t < phase[1]) return;
    var next = (signal.i + 1) % PHASES.length, name = PHASES[next][0];
    if (name === "walk" && inZone() || name === "go" && peopleBusy()) return;       // nobody is released into someone still on the crossing
    signal.i = next; signal.t = 0; signal.name = name;
  }

  function sameLane(side) { return list.filter(function (c) { return c.on && c.side === side; }).sort(function (a, b) { return a.p - b.p; }); }      // last car first, leader last
  function enter(c) {
    var start = ROADS[c.side].from - c.L / 2, lane = sameLane(c.side), lead = lane[0], v = c.v0 * .9;
    if (lead) {                                     // come in no faster than the queue ahead allows
      var gap = lead.p - lead.L / 2 - (start + c.L / 2);
      if (gap < c.s0 + 3) return;
      v = Math.min(v, .9 * Math.sqrt(lead.v * lead.v + 2 * c.b * Math.max(0, gap - c.s0)), (gap - c.s0) / c.T);
    }
    c.p = start; c.v = v; c.acc = 0; c.choice = 0; c.brake = false; c.on = true; place(c);
  }
  function place(c) { c.x = c.side * LANE; c.z = c.side * c.p; }
  function leave(c) { c.on = false; c.wait = range([.4, 6]); }

  function drive(dt) {
    var red = on && signal.name !== "go" && signal.name !== "yellow", yellow = on && signal.name === "yellow", busy = peopleBusy();
    [-1, 1].forEach(function (side) {
      var lane = sameLane(side), road = ROADS[side], i, c;
      for (i = lane.length - 1; i >= 0; i--) {
        c = lane[i];
        var lead = lane[i + 1], root = 2 * Math.sqrt(c.a * c.b), free = 1 - Math.pow(c.v / (c.v0 * ctx.slow()), 4), acc = c.a * free, front = c.p + c.L / 2, was = front, gap;
        if (lead) {
          gap = Math.max(.05, lead.p - lead.L / 2 - front);
          var want = c.s0 + Math.max(0, c.v * c.T + c.v * (c.v - lead.v) / root);
          acc = c.a * (free - want / gap * (want / gap));
        }
        var toLine = road.stop - front, held = red || yellow || busy;
        if (!held || toLine < -.3) c.choice = 0;
        else {                                      // a red light, or people on the crossing, act like a stopped car at the line
          var need = .8 + Math.max(0, c.v * c.T * .6 + c.v * c.v / root), stopping = c.a * (free - Math.pow(need / Math.max(.3, toLine + .8), 2));
          var hard = c.v * c.v / 2 / Math.max(.3, toLine);
          if (!c.choice) c.choice = yellow && !busy && hard > c.b * 1.1 ? 2 : 1;      // 2: too close to stop comfortably, drive through. The choice sticks
          if (c.choice === 1) acc = Math.min(acc, Math.max(stopping, -Math.max(c.b, hard * 1.3)));      // no harder than the distance asks for
        }
        acc = Math.max(-16, Math.min(c.a, acc));
        var jerk = acc > c.acc ? 9 : acc < -7 ? 400 : 24;          // pedals move at a limited speed, except in an emergency
        c.acc += Math.max(-jerk * dt, Math.min(jerk * dt, acc - c.acc));
        var v1 = Math.max(0, c.v + c.acc * dt);
        c.p += (c.v + v1) / 2 * dt; c.v = v1;
        if (lead) {                                 // safety net: bumpers never touch
          var limit = lead.p - lead.L / 2 - c.L / 2 - .3;
          if (c.p > limit) { c.p = limit; c.v = Math.min(c.v, lead.v); }
          gap = lead.p - lead.L / 2 - c.p - c.L / 2; count.minGap = Math.min(count.minGap, gap); if (gap < .1) count.overlaps++;
        }
        c.brake = c.acc < -1.2 || c.v < .2;
        front = c.p + c.L / 2;
        if (was <= road.stop + .3 && front > road.stop + .3) { count.passed++; if (red && signal.t > .5 || busy) count.redRuns++; }
        if (busy && c.v > .3 && front > road.zone[0] && c.p - c.L / 2 < road.zone[1]) count.peopleHit++;
        if (c.acc < -9 && c.v > .5) count.hardBrakes++;
        place(c);
        if (c.p - c.L / 2 > road.to) leave(c);
      }
    });
  }
  function step(dt, active) {
    if (on && !active) { list.forEach(leave); signal.i = 0; signal.t = 0; signal.name = "go"; }
    on = active; if (!on) return;
    for (var left = dt; left > 1e-6; left -= STEP) {
      var h = Math.min(STEP, left);
      stepSignal(h); drive(h);
      list.forEach(function (c) { if (!c.on && (c.wait -= h) <= 0) enter(c); });
    }
  }
  function settle(active) {                         // after a jump in time: spread the traffic along the road, at rest near the crossing
    list.forEach(leave); signal.i = 0; signal.t = 0; signal.name = "go"; on = active; if (!on) return;
    [-1, 1].forEach(function (side) {
      var road = ROADS[side], own = list.filter(function (c) { return c.side === side; }), room = (road.to - road.from) / own.length;
      own.forEach(function (c, i) {
        c.p = road.from + room * (i + .2 + .5 * rand()); c.v = c.v0 * .7; c.acc = 0; c.choice = 0; c.brake = false;
        c.on = c.p + c.L / 2 < road.zone[0] - 14 || c.p - c.L / 2 > road.zone[1]; place(c);
      });
      var lane = sameLane(side);                    // nobody starts faster than the gap ahead allows
      for (var i = lane.length - 2; i >= 0; i--) { var c = lane[i], lead = lane[i + 1], gap = lead.p - lead.L / 2 - c.p - c.L / 2; c.v = Math.max(0, Math.min(c.v, (gap - c.s0) / c.T * .8, lead.v + gap * .2)); }
    });
  }
  return {
    list: list, signal: signal, count: count, step: step, settle: settle,
    active: function () { return on; },
    mayWalk: function () { return !on || signal.name === "walk" && signal.t < 5; },                       // late arrivals wait for the next green
    // how far a bicycle at z may still roll before its stop line; Infinity when the light is green or the line is behind it
    bicycleRoom: function (side, z) {
      var room = ROADS[side].stop - side * z - 1.7;
      return !on || signal.name === "go" || room < -.4 || signal.name === "yellow" && room < 4 ? Infinity : room;
    }
  };
}
