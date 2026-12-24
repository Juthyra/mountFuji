// Checks of the 3D prototype. Run: npm run test:3d (builds prototype3d/dist first).
// The page must draw every era without errors, the clock must keep its timing, and the controls must do what they say.
const path = require("path");
const { PNG } = require("pngjs");
const { ROOT, openPage } = require("./lib");

const URL_3D = "file://" + path.join(ROOT, "prototype3d", "dist", "index.html");
const SCENES = [["village day", 0.5, 8], ["town dusk", 0.75, 24], ["city day", 0.5, 42], ["neon night", 0.95, 70]];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// number of clearly different colours in a picture: a blank or broken canvas has only a handful
function colours(buffer) {
  const { data } = PNG.sync.read(buffer), seen = new Set();
  for (let i = 0; i < data.length; i += 4) seen.add((data[i] >> 4) << 8 | (data[i + 1] >> 4) << 4 | data[i + 2] >> 4);
  return seen.size;
}

// loading takes 20-30 s here: the tests draw without a graphics card (a real one needs far less)
(async () => {
  const failures = [];
  const check = (name, ok, detail) => { console.log(`${ok ? "ok  " : "FAIL"} ${name}  ${detail}`); if (!ok) failures.push(name); };
  const { browser, page, errors } = await openPage({
    url: URL_3D, ready: "window.__fuji3d && window.__fuji3d.clock", width: 480, height: 270, loadTimeout: 120000, args: ["--enable-unsafe-swiftshader"]
  });
  const age = () => page.evaluate(() => window.__fuji3d.clock.age);

  // timing, on a clock of its own: no drawing involved, so this is exact
  const t = await page.evaluate(() => {
    const c = window.__fuji3d.createClock(0.5, 0), out = { eras: [0], seasons: [0] };
    for (let s = 0; s < 260; s += 0.05) {
      c.advance(0.05, true, true);
      if (c.era() !== out.eras.length - 1) out.eras.push(+s.toFixed(0));
      if (c.year < 1 && c.season() !== out.seasons.length - 1) out.seasons.push(+s.toFixed(0));
      if (out.full === undefined && c.growth() >= 1) out.full = s;
    }
    return out;
  });
  check("growth takes 3 minutes", Math.abs(t.full - 180) < 1, `${t.full.toFixed(1)} s, eras start at ${t.eras.join(" / ")} s`);
  check("four seasons in a year", t.seasons.length === 4 && Math.abs(t.seasons[3] - 60) <= 1, `start at ${t.seasons.join(" / ")} s`);

  // controls: a click must not restart, holding fast-forwards, Restart restarts, Pause stops
  await sleep(1500);
  const before = await age();
  await page.mouse.click(240, 90);
  await sleep(300);
  const clicked = await age();
  check("a click does not restart", clicked >= before, `${before.toFixed(2)} -> ${clicked.toFixed(2)}`);
  await page.mouse.move(240, 90);
  await page.mouse.down();
  const held = await page.evaluate(() => window.__fuji3d.speed());
  await page.mouse.up();
  const released = await page.evaluate(() => window.__fuji3d.speed());
  check("holding fast-forwards", held === 8 && released === 1, `${held}x held, ${released}x released`);
  await page.click("#play");
  const p0 = await age(); await sleep(400); const p1 = await age();
  check("pause stops growth", p0 === p1, `${p0.toFixed(2)} -> ${p1.toFixed(2)}`);
  await page.click("#play");
  await page.evaluate(() => { window.__fuji3d.clock.age = 20; });
  await page.click("#restart");
  await sleep(200);
  const restarted = await age();
  check("Restart restarts", restarted < 10, `age ${restarted.toFixed(2)}`);

  // every era draws a real picture
  for (const [name, tod, seconds] of SCENES) {
    await page.evaluate((a, b) => window.__fuji3d.pin(a, b), tod, seconds);
    await sleep(1200);
    const n = colours(await page.screenshot());
    check(`draws ${name}`, n > 60, `${n} colours`);
  }

  // seasons: labels, what falls, and how the ground looks; pinned in the middle of each season
  const ground = async () => {                       // average colour of the grass beside the road in the village
    await page.evaluate(() => { document.getElementById("dock").style.visibility = "hidden"; });      // the control bar covers this spot in a small window
    const { data, width, height } = PNG.sync.read(await page.screenshot()), sum = [0, 0, 0]; let n = 0;
    for (let y = Math.floor(height * 0.93); y < height * 0.99; y++) for (let x = Math.floor(width * 0.12); x < width * 0.3; x++) { for (let c = 0; c < 3; c++) sum[c] += data[(y * width + x) * 4 + c]; n++; }
    return sum.map((v) => Math.round(v / n));
  };
  const look = {};
  for (const [name, year, falls] of [["Spring", 0.1, "petals"], ["Summer", 0.4, ""], ["Autumn", 0.65, "leaves"], ["Winter", 0.85, "snow"]]) {
    await page.evaluate((y) => window.__fuji3d.pin(0.5, 10, y), year);
    await page.evaluate(() => new Promise((done) => { let n = 0; (function next() { if (n++ > 4) done(); else requestAnimationFrame(next); })(); }));
    const got = await page.evaluate(() => ({ label: document.getElementById("seasonName").textContent, era: document.getElementById("eraName").textContent, air: window.__fuji3d.inAir() }));
    check(`${name}: labels and what falls`, got.label === name && got.era === "Village" && got.air === falls, `${got.label}, ${got.era}, in the air: ${got.air || "nothing"}`);
    look[name] = await ground();
  }
  const [su, au, wi] = [look.Summer, look.Autumn, look.Winter];
  check("grass is green in summer, straw in autumn, white in winter", su[1] > su[0] + 15 && au[0] > au[1] && Math.min(...wi) > 150 && Math.max(...wi) - Math.min(...wi) < 60, JSON.stringify(look));
  const planted = await page.evaluate(() => {
    const f = window.__fuji3d, w = f.ways, bad = f.trees.spots.filter((s) => { const x = Math.abs(s.x); return x < 13 || x > w.walk[0] - 0.4 && x < w.walk[1] + 0.4 || x < 18 && s.z < w.cross[0] + 2 && s.z > w.cross[1] - 2; });
    return { trees: f.trees.spots.length, bad: bad.length };
  });
  check("trees keep off the road, the pavement path and the crossing", planted.trees > 20 && planted.bad === 0, JSON.stringify(planted));
  // the camera is 12 high in the middle of the street; people on the pavement (3.3 tall, 14.85 from the middle) must show below the crowns
  const lowest = await page.evaluate(() => window.__fuji3d.trees.lowestLeaf), needed = 12 - (12 - 3.3) * 11 / 16.8;
  check("street trees leave the pavement visible", lowest > needed, `lowest leaf ${lowest.toFixed(1)}, needed ${needed.toFixed(1)}`);
  await page.evaluate(() => window.__fuji3d.pin(0.95, 70, 0));

  // ten simulated minutes of traffic, bicycles and people together at the crossing
  const drive = await page.evaluate(() => {
    const f = window.__fuji3d, d = f.vehicles.driving, starts = { total: 0, offWalk: 0 }, phases = {};
    f.people.settle(80); f.vehicles.settle(80);
    let was = f.people.agents.map((a) => a.state);
    for (let i = 0; i < 12000; i++) {
      f.people.step(0.05, 80); f.vehicles.step(0.05, 80);
      phases[d.signal.name] = (phases[d.signal.name] || 0) + 0.05;
      f.people.agents.forEach((a, k) => { if (a.on && was[k] === "wait" && a.state === "cross") { starts.total++; if (d.signal.name !== "walk") starts.offWalk++; } was[k] = a.state; });
    }
    return { ...d.count, starts, phases };
  });
  console.log("     " + JSON.stringify(drive));
  check("traffic flows", drive.passed > 60 && drive.starts.total > 20, `${drive.passed} vehicles passed the lights, ${drive.starts.total} people crossed`);
  const kinds = await page.evaluate(() => {
    const out = {}; window.__fuji3d.vehicles.driving.list.forEach((c) => { if (c.on) out[c.kind] = (out[c.kind] || 0) + 1; }); return out;
  });
  check("every kind of vehicle is out", ["car", "taxi", "bus", "bike"].every((k) => kinds[k] > 0), JSON.stringify(kinds));
  for (const k of ["overlaps", "redRuns", "peopleHit", "hardBrakes"]) check(`traffic: ${k} is 0`, drive[k] === 0, String(drive[k]));
  check("people start only on the walk signal", drive.starts.offWalk === 0, String(drive.starts.offWalk));

  const starts = await page.evaluate(() => {        // after a jump in time the traffic is scattered along the road: nobody may start too close
    const d = window.__fuji3d.vehicles.driving, was = d.count.hardBrakes;
    for (let r = 0; r < 600; r++) { d.settle(true); for (let i = 0; i < 40; i++) d.step(0.05, true); }
    return d.count.hardBrakes - was;
  });
  check("no hard braking after a jump in time", starts === 0, `${starts} in 600 starts`);

  // people keep apart and bicycles do not hit them, over ten simulated minutes in the finished city
  const crowd = await page.evaluate(() => {
    const f = window.__fuji3d, worst = { closest: 99, bikeGap: 99, people: 0, bikes: 0 };
    for (let i = 0; i < 12000; i++) {
      f.people.step(0.05, 80); f.vehicles.step(0.05, 80);
      if (i % 10) continue;
      const s = f.people.stats();
      worst.closest = Math.min(worst.closest, s.closest); worst.bikeGap = Math.min(worst.bikeGap, s.bikeGap);
      worst.people = Math.max(worst.people, s.people); worst.bikes = Math.max(worst.bikes, s.bikes);
    }
    return worst;
  });
  check("people and bicycles are out", crowd.people > 30 && crowd.bikes > 3, `${crowd.people} people, ${crowd.bikes} bicycles`);
  check("people never overlap", crowd.closest > 0.3, `closest two people ${crowd.closest.toFixed(2)}`);
  check("bicycles never hit anyone", crowd.bikeGap > 0, `smallest gap ${crowd.bikeGap.toFixed(2)}`);

  check("no JavaScript errors", errors.length === 0, errors[0] || "none");
  await browser.close();
  if (failures.length) { console.log("\nFAILED: " + failures.join(", ")); process.exit(1); }
  console.log("\nAll 3D checks passed.");
})().catch((e) => { console.error(e); process.exit(2); });
