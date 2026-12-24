# Progress log — Mount Fuji · A City Grows

Single source of truth for **what changed** and **what to do next**.
Rule: every PR adds an entry at the top of the Changelog and updates *Next steps* (see CONTRIBUTING.md).

_Last updated: 2026-12-24 · Stack: 2D app: SVG + vanilla JS, built by Vite into one `index.html` · 3D version: Three.js in `prototype3d/`_

## Current status
- **2D app (`src/` → `index.html`): complete and live.** Roadmap phases 0, 1 and 2 are done, including random rain and typhoons.
- **3D version (`prototype3d/`): 3 of 7 steps done** (setup, traffic, seasons and labels). It is meant to replace the 2D app at step 7. Until then both live side by side and the live page stays the 2D app. The remaining steps are in *3D version — plan and progress* below.
- Backup of `main` from before the 3D work: tag `backup-main-2026-12-24` (commit `2d7a50e`).

See `IMPROVEMENTS.md` for review findings and their status.

## Changelog (newest first)

### 2026-12-24 — `feature/threejs-prototype` (3D version: scene, traffic, seasons)
- **Added — `prototype3d/`: a Three.js experiment beside the current app**, which is unchanged. Step 1 is sky, ground and a Mount Fuji framed like the 2D version (made more natural at the user's request: smooth slopes, gullies, long snow streaks, four layered mountain ranges with forest (pine and leafy tree shapes) on the near two and a few closer groves, drifting mist banks between the ranges). `npm run dev:3d` for live reload, `npm run build:3d` for one self-contained `prototype3d/dist/index.html` (not committed). `three` is a dev dependency.
- **Added — step 2: the street** (road, kerbs, paved pavements, lane markings, zebra crossing) and a red torii gate that frames Fuji.
- **Added — step 3: the village.** Wooden houses with pitched roofs rise along both sides of the street; click or press R to replay.
- **Added — step 4: day and night.** Sky, haze and light colours follow the 2D palettes; glowing sun, moon with seas and craters, twinkling stars, lit windows; Pause button, time slider and Space key.
- **Added — step 5: the town.** About 12 seconds in, two-storey shophouses with cloth curtains and glowing red lanterns replace most roadside houses. Each building is merged into one mesh per material.
- **Added — step 6: the city.** From about 27 seconds, concrete blocks rise behind and between the shops: three facade styles, rooftop tanks and aerials, windows that light up at night.
- **Changed — realism pass.** Shader-textured plaster, wood, tile, thatch, concrete and asphalt; verandas, plants, sills and pipes; shadows from the sun's side; glass mirrors the sky and the sun or moon where it is drawn.
- **Added — fast forward:** 1x, 2x, 4x, 8x (button or F) for the day and the growth together. Pause now stops both.
- **Added — step 7: neon.** From about 45 seconds, projecting signs (weathered lightboxes and neon tubes in metal frames, sunlit by day, lit from inside at night) with real words, wooden shop boards, and the red Kabukicho gate (the torii stays behind it); they light up and colour the street at night, one circuit flickers. Uses the embedded "FujiKanji" font (`prototype3d/font.css`, a copy: keep it in step with `src/style.css`).
- **Changed — pavement:** paving blocks, kerb stones, guidance blocks, gutters, railings, manhole covers, dropped kerbs at the crossing, bicycle lanes. `WAYS` in `prototype3d/main.js` lists the strips kept free for people and bicycles, `groundHeight(x, z)` the surface under them.
- **Changed — the road grows too:** a sandy dirt road with cart ruts in the village, wider and more trodden in the town; paving, railings and markings roll out from near to far when the tall buildings rise. `WAYS.height` gives the right surface at every stage.
- **Added — step 8: street life** (`prototype3d/people.js`): villagers and carriers on the dirt road, pedestrians and cyclists in the city, with jointed walking and pedalling; they come out of doors, keep apart, use the crossing, and bicycles give way there. Street lamps, power poles and wires.
- **Added — doors on every building** (`prototype3d/doors.js`): sliding wood-and-paper, lattice glass and automatic glass doors that open for people, with a room behind them. `prototype3d/routes.js` finds the way from each door to the street between the buildings.
- **Changed — more natural people:** shaped bodies and faces, seven outfits, cloth folds and kimono patterns, heel-to-toe steps, turning shoulders; detailed bicycles.
- **Added — automatic quality:** four levels of resolution and shadow detail, chosen from the measured frame time.
- **Added — one clock** (`prototype3d/clock.js`) for time of day, season and growth. Growth now takes 3 minutes (was about 50 s), a day 30 s, a year 80 s.
- **Changed — controls as in the 2D version:** press and hold the scene (or Shift) for 8x; a click no longer restarts, there is a Restart button (and R).
- **Added — step 9: traffic** (`prototype3d/driving.js` rules, `prototype3d/vehicles.js` drawing): sedans, hatchbacks, SUVs, kei cars, taxis and buses that follow each other, brake lights, headlights at night, and traffic lights. People start crossing only on the walk signal; bicycles stop at red.
- **Changed — realistic cars** (`prototype3d/carBody.js`): curved bodies with wheel arches, wrap-around lamps, see-through windows with seats and a driver, turning alloy wheels, paint that mirrors the sky, everyday colours, yellow plates on kei cars. The nose dips when braking and cars drift slightly within their lane.
- **Changed — realistic buses** (`prototype3d/busBody.js`): rounded shell with real window openings, seats, poles, passengers and a driver, a lit cabin at night, destination boards (12 富士駅前), arm mirrors, steel wheels. The doors are now on the kerb side.
- **Added — motorcycles and scooters with riders** (`prototype3d/motorbike.js`): they follow the same driving rules, lean as they drift within the lane, and the rider puts the left foot down when stopped.
- **Added — step 10: seasons** (`prototype3d/seasons.js`, `prototype3d/trees.js`): cherry and ginkgo trees by the street and in the fields (blossom, green, red and gold, bare), petals, leaves and snow in the air and on the ground, forest colours on the hills, straw-coloured grass, snow on roofs and roads with cleared tracks, and a snow line on Mount Fuji that moves through the year.
- **Changed — natural trees and grass** (`prototype3d/trees.js`, `prototype3d/grass.js`): bent limbs with bark, small leaves on twigs, darker inside the crown, light shining through, swaying in the wind. Street trees have a tall bare trunk, so the pavement and the people stay visible. The meadow has 7,000 clumps of real blades with lush and dry patches; shrubs have single leaves.
- **Added — title and labels** (`prototype3d/labels.js`): season, year, era and a growth bar. The fourth era is called "Neon city" until the megacity is built.
- **Fixed — after a jump in time a car could start too close behind a slower bus** and had to brake hard (about 3 in 100 starts).
- **Fixed — motorcycles braked almost twice as hard as needed** when the light turned yellow close to the line.
- **Fixed — vehicles driving away lifted the nose while braking** instead of dipping it.
- **Fixed — two people could come out of the same door at the same moment** and overlap.
- **Added — `npm run test:3d`** (also a CI job, `proto3d`): every era draws, clock timing, controls, season labels and ground colours, tree positions, a clear view of the pavement, and ten simulated minutes of traffic, people and bicycles with every safety counter at 0.
- **Changed — README and this log** describe the 3D version and the steps that are left.
- Known limits: see *Known issues*; speed is the main one (`IMPROVEMENTS.md` #52).

### 2026-11-20 — `feature/finish-main-split` (Phase 1 complete)
- **Changed — the last 506 lines of `main.js` moved into five modules; `main.js` is now 51 lines of wiring.** `governor.js` (frame governor and quality levels), `particles.js` (petals, leaves, snow, fireflies, fireworks, shooting stars, animation-speed sync), `frame.js` (`applyFrame`: palette, growth, HUD; and `tick`, the main loop), `controls.js` (buttons, keys, press-and-hold, scrubber, parallax, Restart) and `hooks.js` (`window.__fuji`). `paintBuilding` moved to `scene.js`, next to the buildings. `main.js` builds the modules in the order that matters (scene, traffic, weather, audio, governor, frame, controls, hooks) and starts the loop. Code unchanged; the page's own IIFE wrapper is gone because nothing is global any more.
- **Changed — the three one-line explanations of `S.simDays`, `S.dayAcc` and `S.growthOverride`** that were left as stray comments by the earlier state rewrite are back next to their values in `state.js`.
- **Verified no behaviour change:** lint, `build:check`, `test:sim`, `test:weather`, `test:sound`, 53/53 screenshots (worst 0.036 %, including the 5 weather scenes) and `test:probe` (6,263 nodes, same animation counts, timing 74–82 % of baseline).
- **Phase 1 is complete** (checklist below, all ticked). Roadmap phases 0, 1 and 2 are done; 3 (TypeScript), 4 (Canvas) and 5 (WebGL) stay optional and unstarted: the numbers so far (about 52 fps on a Mac GPU in the megacity) do not call for Canvas.
- **Process note:** the first attempt to write these files was blocked at an approval prompt that timed out; it was not retried until the user confirmed.
- Known limits: the modules are still plain JavaScript with the same `var` style as before (TypeScript is Phase 3); `scene.js` (898 lines) is the largest module and could be split further into city / street / scenery now that the seeded-order rule is understood (see `CONTRIBUTING.md`).

### 2026-11-20 — `feature/split-scenery-modules` (Phase 1: the picture)
- **Changed — the whole picture moved into `src/scene.js`** (890 lines): the growing city (buildings, trees, cranes), the street seen from the city, the village-to-megacity scenery (props, farms, shrines, machiya, blocks, expressway, LED screens, billboards) and the car / taxi / bus drawings. `main.js` **1,379 → 506 lines**. Code unchanged. The three sections are one module, not three, because they call each other (the city calls `roofGarden` from the scenery, the street calls `addBillboard` and `addScreen`, the scenery uses the street projection): across separate modules those loops would need circular imports.
- **Why a function:** `createScene()` is called at the very start of `main.js`, exactly where the code used to sit. It draws from the two seeded random generators (`rnd`, `rn`), so the build order decides where every building, tree and prop stands; a plain import would run it at a different time. 53/53 screenshots match, which is the proof that the seeded layout is unchanged.
- **Verified no behaviour change:** lint, `build:check`, `test:sim`, `test:weather`, `test:sound`, 53/53 screenshots (worst 0.086 %), `test:probe` on a quiet machine (6,263 nodes, same animation counts, timing 68–79 % of baseline; one earlier run showed the town at 184 % while other work was running, not repeatable).
- **Added — a Phase 1 checklist** (below, in the Roadmap section) so progress is visible at a glance.
- Known limits: `main.js` still holds the clocks and frame update (`applyFrame`, HUD), particles, the animation-speed sync, the frame governor, the weather wiring, the main loop, the controls and the `__fuji` test hooks (506 lines).

### 2026-11-20 — `feature/split-traffic-module` (Phase 1: traffic and people)
- **Changed — traffic, pedestrians and cyclists moved into `src/traffic.js`** (483 lines): the Intelligent Driver Model vehicles, the signal controller and level crossing, the pedestrian state machine, the per-kind clocks, and their test hooks (`simTest`, `frameTest`, `settleTraffic`). `main.js` 1,836 → 1,379 lines. Code is unchanged; it is wrapped in `createTraffic(ctx)` instead of being imported directly, because it draws people and bicycles from the **seeded city random generator**, and an ES import would run it before the city and street are built, changing every seeded position. `createTraffic` is called at the exact point where the code used to sit, so the order is identical (53/53 screenshots match).
- **Changed — the page talks to traffic through eight names** (`updateTraffic`, `resetTraffic`, `setRates`, `rates`, `info`, `sig`, `simTest` / `frameTest` / `settleTraffic`) instead of 22 variables. `perf()`, `traffic()` and the frame governor use them; the weather slow-down reaches traffic through one callback (`ctx.slow()`).
- **Verified no behaviour change:** lint, `build:check`, `test:sim` (all counters 0, same vehicles passed as before), `test:weather`, `test:sound`, 53/53 screenshots (worst 0.105 %), `test:probe` on a quiet machine (6,263 nodes, same animation counts, timing 64–83 % of baseline). One probe run during the work showed megacity timing at 154 % of baseline because another test run was using the machine at the same time; it was not repeatable on a quiet machine, which is why timing only warns.
- **Process:** this branch was started while #23 was still open (stacked on it) and moved onto `main` with `git rebase --onto` once #23 was squash-merged; no conflicts. Stacking is still the risky pattern from `IMPROVEMENTS.md` #4, so it was done only because the user asked to continue while approving.
- Known limits: scenery (era props, buildings, vehicles' drawing code), particles, the frame governor, the main loop and the controls are still in `main.js`; `drawCar`, `drawBus`, `drawBike` live there and are handed to traffic.

### 2026-11-20 — `feature/split-state-and-audio` (Phase 1: shared state, then audio)
- **Added — `src/state.js`: one shared object `S` for the timelapse clocks and controls** (`simDays`, `dayAcc`, `speed`, `paused`, `growth`, `growthApplied`, `scrubbing`, the parallax and test-pin values, and 8 more: 21 in all). These were plain variables inside one big closure; an ES import is read-only, so a variable that several modules change cannot simply be exported. They are now properties of `S`, read and written as `S.growth`, `S.paused`, … in every file. Done with a scope-aware code rewrite (not search-and-replace, so a local variable with the same name is never touched); 202 references were rewritten. One accidental clash was removed first: a loop variable in the city code was also called `px` and silently shared storage with the parallax variable (renamed `vx`; it had no effect before because it ran at start-up, before any parallax).
- **Changed — the whole soundscape moved into `src/audio.js`** (309 lines: synthesis, era levels, one-shot sounds, the offline renderer, the Sound button). `main.js` 2,125 → 1,836 lines. The page talks to it through five names (`initAudio`, `updateAudio`, `toggleSound`, `auRender`, `sfx`) instead of reading its internals; the three places that played a sound by hand (firework boom, thunder, building collapse) now call `sfx("boom" | "thunder" | "crash")`, which does the "is sound on and running?" check in one place.
- **Added — `npm run test:sound`** (~6 s, also in CI): clicks the Sound button (browsers require a real click), checks audio starts, its level clock runs at about 10 Hz, the `M` key toggles it off and on, and the firework, thunder and collapse sounds play without errors. Until now nothing automatic touched the live audio path (only the offline renderer was tested).
- **Verified no behaviour change:** lint, `build:check`, `test:sim`, `test:weather` (including the offline storm-sound levels), `test:sound`, 53/53 screenshots (worst 0.078 %) and `test:probe` (6,263 nodes, same animation counts, timing unchanged) all pass.
- Known limits: `main.js` still holds the traffic, people, scenery, particles, governor and controls (1,836 lines); the traffic variables (`trs`, `railShut`, `testMode`, `railSimT`) stay local until traffic is split; I cannot listen, so sound is verified by levels and by running without errors, not by ear.

### 2026-11-20 — `feature/rain-and-typhoon`
- **Added — random rain.** A weather state machine (`src/weather.js`, a new module written as a module from the start) starts a rain event every 25–70 s of timelapse time: it builds for 5–8 s, holds 14–22 s, eases off for 8–12 s. Rain is a streak layer on a small `<canvas>` (not SVG nodes: the node count stays flat), a blue-grey shade over the scene, a wet-tarmac sheen on the street, **umbrellas** on pedestrians (2 SVG nodes each, hidden unless it rains), lightning flashes with delayed thunder, and a rain sound. A new HUD row shows 雨 Rain / 台風 Typhoon while it lasts. Traffic slows (down to 0.83× in rain, 0.63× in a typhoon) and recovers; the IDM car-following keeps the no-overlap guarantee.
- **Added — random typhoon, and the city falls and is rebuilt.** Roughly one event in three (more likely the first time) is a typhoon, only once there is a town to hit (growth ≥ 0.3) and never twice within 90 s, so about one every five minutes on average. Wind builds for 9–12 s, then for 26–34 s it blows at full strength with heavy slanted rain, lightning every 2.5–6 s and a howling-wind layer. During that time **3–6 buildings** that are actually on screen give way one after another: each leans, accelerates, drops to a low rubble heap (7 % of its height) with a dust cloud and a crash sound, and stays down. As the storm eases, each ruin waits a random 0.5–6 s and then **grows back from the ground over 9–14 s**, the same grow-up the city timelapse already uses. Fast-forward speeds all of it up (capped at 3×, like the day cycle).
- **Added — `npm run test:weather` (~25 s).** Runs the real state machine without drawing: 12 forced typhoons (3–6 buildings down each, counts vary, every one rebuilt, none left over, no invalid sizes), the order inside one storm (rubble while it blows, rebuilding only as it eases), **4 simulated hours** (146 events, ~45 typhoons, clear sky ~59 % of the time, rain never knocks anything down), the village era (2 simulated hours: no typhoon is ever chosen), and the storm sound (rendered offline: louder than rain, peak under −5 dBFS and at most 3 dB above the clear scene).
- **Added — 5 weather screenshots** (rain in the city by day, rain in the megacity at night, typhoon at day / night / dusk with buildings down or mid-fall), frozen by `__fuji.weather.setFixed(kind, strength, ruins, falling)` so they repeat; **and a `typhoon (mega)` row in `test:probe`**. The 48 existing screenshots still match (weather is off in every test pin).
- **Changed — tests keep weather out of the way:** `pin`, `pinDays` and `pinScene` reset the weather and freeze its clock, so a random storm can never start in the middle of a measurement. `reduced-motion` visitors get no weather at all.
- **Changed — embedded font:** the three new kanji (雨 台 風) are added to the "FujiKanji" subset (41 characters, 9.2 KB), so the weather row never shows empty boxes without a Japanese system font.
- **Verified:** `test:sim` (traffic unchanged, all counters 0), `test:weather`, `test:shots`, `test:probe` and lint pass; live run in a real page (typhoon forced at 1×): collapse at t≈20 s, rubble through the storm, six buildings rebuilt after it, 0 JS errors; screenshots reviewed for rain, collapse and rebuild.
- **Found while building it (fixed):** (1) the hidden weather HUD row was visible because `#status .row` out-ranked `[hidden]`; (2) a first rain layout drew drops only along the top edge (a unit mix-up, caught by looking at the picture); (3) a first collapse picked buildings at random, mostly far-away ones nobody could see falling: it now prefers buildings that are big enough and on screen; (4) a rebuilding building leaned sideways because the fall tilt was kept: tilt now ends when it hits the ground; (5) the drop count could exceed the drop pool in a large window (only a big viewport showed it).
- **Test robustness:** a CI run failed once with "Timed out waiting for the WS endpoint" (Chrome did not start on the runner, nothing to do with the page). `tests/lib.js` now retries Chrome start up to 3 times with a 60 s timeout.
- Known limits: collapsed buildings are the existing building shapes squashed flat (no separate debris pieces); no wind sway on trees, no flooding, no rain on windows; the 4 simulated hours use fast stepping, not wall-clock time; the weather screenshots are 640×360 so small details are not covered; Linux baselines for the 5 new scenes are created by the CI "update_shots" run.

### 2026-11-20 — `feature/split-utils-module` (Phase 1: first four modules)
- **Changed — four sections moved out of `src/main.js` into ES modules, code unchanged:** `util.js` (maths, colour, SVG element factory, the two seeded random generators, main DOM handles), `palettes.js` (time-of-day and season palettes), `fujiGeometry.js` (mountain outline and snow cap), `skyline.js` (stars, tree line, water). `main.js` 2,290 → 2,080 lines. These are the first sections of the file, so top-level code still runs in the original order and the seeded city layout cannot change.
- **Added — `scripts/split.js`**, a mechanical splitter: lists each section's declarations, exports only what later code uses, imports what each module needs from earlier ones, and **refuses** when an exported name is reassigned from outside (an import is read-only). Used for this PR; the next sections can use it too.
- **Added — `npm run lint` (ESLint `no-undef`) and a lint step in the `build` CI job.** Once code is split across files a missing import only fails at runtime, in the middle of a frame; lint catches it before. Checked: deleting one import makes lint fail with `'trees' is not defined`.
- **Why not split everything now:** the rest of the file shares mutable state (`growth`, `speed`, `paused`, `dayAcc`, `sig`, …) and the audio block alone reads 12 such names. Those need a shared-state module first (planned next), not just a cut-and-paste.
- **Verified no behaviour change:** `test:sim` passes; 48/48 screenshots match (worst 0.046 %); `test:probe` identical (6,139 nodes; animations 33 / 37 / 29 / 151); no JS or console errors.

### 2026-11-20 — `feature/vite-single-file-build` (Phase 1 start + Phase 2)
- **Changed — the source now lives in `src/`; `index.html` is built from it.** `src/index.html` (markup), `src/style.css`, `src/main.js` (the former inline script, **moved unchanged**). `npm run build` (Vite 4 + `vite-plugin-singlefile`) inlines everything back into **one self-contained `index.html`** at the repo root, so "double-click to open", offline use and the tests work exactly as before. `npm run dev` starts Vite's dev server with live reload. The built file is committed on purpose; `dist/` is git-ignored.
- **Added — `npm run build:check` and a `build` CI job:** fails if the committed `index.html` is not exactly what `src/` builds to, so nobody edits the built file by hand or forgets to rebuild.
- **Verified no behaviour change:** `test:sim` passes (all counters 0, smoothness p99 ≤ 0.8); all 48 screenshots match the existing Mac baselines (worst 0.068 %, limit 0.15 %); `test:probe` identical (6,139 nodes; animations 33 / 37 / 29 / 151); no JS or console errors. Built file is 198 KB (was 208 KB: Vite minifies the CSS).
- **Workflow change:** edit files in `src/`, run `npm run build`, commit both. Do not edit root `index.html` directly.
- Known limits: `src/main.js` is still one 2,290-line closure; splitting it into modules is the next step (Phase 1 proper), one piece per PR. Vite 4 is used because the local Node is 17 (CI uses Node 20).

### 2026-11-20 — `bug/embed-missing-kanji`
- **Fixed — empty boxes instead of kanji and katakana without a Japanese system font.** The embedded "FujiSerif" subset covered only 21 characters, so the other 17 of the 38 used on the page (歌舞伎町 on the gate and caption, 商店街 / 薬 / 酒 / 金 style signs, ジスネビ…) fell back to system fonts and drew as empty boxes on Linux and some Android devices (seen on the CI runner). A second embedded font, "FujiKanji" (Noto Serif JP SemiBold instance, SIL OFL 1.1, subset to all 38 kanji and katakana used on the page, 8.6 KB woff2, `index.html` +11 KB), is now the **last** fallback in every font stack (the sans gate and neon signs cannot use "FujiSerif", so it carries all 38; a first version with only the 25 missing ones left a box for 町 on the gate sign, caught by looking at the Linux screenshot), so a system Japanese font still wins and nothing changes where one exists.
- **Verified:** with every system font overridden so that only the two embedded fonts can draw, the caption, the gate sign and all the signs render as real glyphs (screenshot reviewed); no JS errors; Mac screenshot baselines unchanged. The Linux baselines contained the empty boxes and are replaced with pictures that now show the glyphs.
- **Measured on a real machine (Mac, Chrome with a GPU, DevTools open, megacity):** about 52 fps over 10 s, quality stayed `full`, every clock at its design rate (palette 10 Hz, HUD 5 Hz, cars 30, bikes 24, people 20, signals 10). Software-rendered test numbers (15–25 fps) understated real performance. Phones and weaker laptops were **not tested, by decision**.
- Known limits: the glyphs are the serif face even where a sans sign would use a system sans font (only when no system Japanese font exists); characters added to the page later need adding to the subset (the character list is in the comment above the `@font-face`).

### 2026-11-20 — `feature/ci-tests` (Phase 0, step 0d — Phase 0 complete)
- **Added — GitHub Action `.github/workflows/tests.yml`.** On every pull request to `main` it runs three parallel jobs on `ubuntu-latest` (Node 20, the runner's own Chrome): `sim` (traffic safety + smoothness, ~45 s), `probe` (node and animation budgets fail, timing only warns; 2 runs, ~1.5 min) and `shots` (48 screenshots vs the Linux baselines, ~1.3 min). A red cross says which kind of problem it is. Failed screenshot runs upload `screenshot-diffs` (diff + actual images) and `screenshots-written-by-run` as artifacts. A manual run with `update_shots` ticked re-creates the Linux baselines.
- **Added — Linux screenshot baselines** (`tests/screenshots/linux-x64/`, 48 PNG, 7.6 MB), created on the runner itself (the macOS ones differ in fonts and anti-aliasing).
- **Verified on a real Linux runner:** `sim` passes (all safety counters 0); `probe` passes with the **same exact counts as on the Mac** (6,139 nodes; animations 33 / 37 / 29 / 151), timing within about ±25 % of the Mac baseline; `shots` first failed only with "NEW" for all 48 (no baseline yet), as intended. The baseline run is re-checked by CI on this very PR.
- **Found — missing Japanese glyphs on Linux:** on the runner the Kabukichō caption and the red gate sign (歌舞伎町) render as empty boxes, because only part of the kanji is embedded as a font subset and the rest relies on system fonts (`IMPROVEMENTS.md` #11, now confirmed). Anyone without a Japanese system font sees this. The Linux baselines contain the boxes, so they will flag the day it is fixed.
- **Fixed — the pre-push hook was never running.** `.githooks/pre-push` was committed as mode 100644 (not executable), so git silently skipped it ("hook was ignored because it's not set as executable") and the branch-name and "update PROGRESS.md" rules were not enforced locally. It is now 100755. (The server side still has no enforcement: see `IMPROVEMENTS.md` #47.)
- Known limits: the checks are not *required* yet (branch protection is an owner setting); `ubuntu-latest` updates its Chrome from time to time, which can shift anti-aliasing and need new Linux baselines; screenshots are frozen 640×360 pictures.

### 2026-11-20 — `feature/screenshot-tests` (Phase 0, step 0c)
- **Added — `npm run test:shots`.** Takes 48 pictures (4 seasons × 6 eras [village, town, city phases 1–3, megacity] × day/night) at 640×360 and compares each with a saved baseline using `pixelmatch`. A picture fails when more than **0.15 %** of its pixels differ (identical code measured 0.00–0.06 % over 3 full runs). The run takes about 55 s (4 browsers in parallel; a failed Chrome start is retried up to 3 times). Failures write `tests/screenshots/__diff__/<name>.diff.png` and `.actual.png` (git-ignored). `-- --update` rewrites the baselines after an intended change; `-- --only winter` runs a subset.
- **Added — two test-only hooks in `index.html`:** `__fuji.pinScene(growth, season, tod)` sets era, season and time of day **independently** (in the real timeline they share one clock, so a village never sees winter); `__fuji.settleTraffic(growth, secs)` produces a seeded, repeatable traffic snapshot. For each picture the page also has particles off, the main loop paused, endless CSS animations paused at their start, transitions finished, and the local train parked off-screen with the gates open.
- **Baselines are per platform** (`tests/screenshots/darwin-arm64/`, 48 PNG, 7.7 MB): system fonts and anti-aliasing differ between macOS and Linux. A different platform must create its own with `--update` (this matters for step 0d).
- **Proved the test can fail** (copies of `index.html`, 0.15 % limit): removing the `.hz0/.hz1/.hz2` haze rules (the original "black sheet" bug) fails with 12.9–18.2 % differing; moving the HUD dock 40 px fails with 3.9–10.1 %; switching the megacity LED screens off fails at 0.22–0.23 %. With the earlier 0.5 % limit that last one slipped through, which is why the limit is 0.15 %.
- **Also checked:** `test:sim` and `test:probe` still pass unchanged (6,139 nodes; animations 33 / 37 / 29 / 151).
- Known limits: a change smaller than about 350 pixels at 640×360 (for example one small sign) is not detected; kanji signs that use system fonts (`IMPROVEMENTS.md` #11) make baselines machine-specific; the pictures are frozen, so motion is covered only by `test:sim`.

### 2026-11-20 — `feature/perf-probe-and-tests` (Phase 0, steps 0a + 0b)
- **Added — `npm run test:sim` (0a).** Runs the real traffic simulation headlessly (your installed Chrome, via `puppeteer-core`) for 600 simulated seconds at 10 growth levels, each in a **fresh page**, then the frame-smoothness test at 144 / 60 / 24 Hz and jitter. Fails (exit 1) if any safety counter is not 0 (overlaps, red-light runs, vehicle/pedestrian conflicts, pedestrian overlaps, rail conflicts, rail-gate runs, jumps, hard brakes), if peak acceleration or smallest gap leaves its limit, if smoothness p99 > 1.5, or if there is any JS or console error. It also fails when traffic did not flow (fewer than 30 vehicles passed, or no pedestrian ever crossed), because a run of zeros means nothing if nothing moved. About 13 s.
- **Added — `npm run test:probe` (0b).** For four states (village, town, city phase 3, megacity night) it measures SVG node count, running CSS animations, frames per second and main-thread / style / script time per frame, 3 fresh-page runs, median. Node count (+10 %) and running animations (+20 %) are **exact hard budgets** against `tests/baseline.json`; timing is compared and only **warns** at +50 % because it varies about ±15 % between identical runs on one machine (and far more with machine load). About 2 min. `npm run test:probe -- --update` rewrites the baseline after an intended change.
- **Proved the tests can fail:** a copy with the rail gates disabled fails with 876–3,157 rail conflicts; a copy with 900 extra nodes fails the node budget (+15 %); a copy where cars never pass fails the "traffic must flow" check.
- **Found by the new checks and fixed in `index.html`:**
  - Every car logged `<rect> attribute height: A negative value is not valid ("-2")`: the driver-torso rectangle had a negative height on short bodies. Earlier "no JS errors" checks listened only for page errors, not console errors. The torso is now skipped when its height would be ≤ 0 (the picture is unchanged, since the browser never drew it); 6 fewer nodes.
  - `simTest` was not repeatable (a second run in the same page differed). `resetTraffic()` now clears stale per-vehicle rail state. Exact repeatability still needs a fresh page, which `test:sim` uses.
- **Result on a quiet re-run:** all 10 growth levels pass with 0 overlaps, 0 red-light runs, 0 conflicts and 0 rail conflicts. The rail edge case recorded earlier at growth .58 / .60 did **not** reproduce in repeatable runs; it came from state carried between runs in one page (see `IMPROVEMENTS.md` #36).
- **Measured, exact:** 6,139 scene nodes in every era (the whole city is pre-built); running animations 33 (village), 37 (town), 29 (city), 151 (megacity night, stars on).
- **Added dev tooling:** `package.json`, `package-lock.json`, `.gitignore`, `tests/`. The app is still the single `index.html` with no dependencies; Node is needed only to run the tests.
- Known limits: headless Chrome here is software-rendered, so fps and ms say nothing about a phone; timing baselines are from one Mac and must be re-recorded on another machine. No screenshot tests and no CI yet (steps 0c and 0d).

### 2026-11-20 — `feature/performance-smoothness`
- **Changed — every kind of element now runs on its own clock** instead of "everything, every frame": signals 10 Hz, vehicles 30 Hz, bicycles 24 Hz, pedestrians 20 Hz, colour palette 10 Hz, HUD 5 Hz, audio levels 10 Hz; camera parallax, sun/moon and the drawing of vehicles and people stay at display rate (interpolated). The table is in `README.md`.
- **Added — frame governor.** It watches the real frame interval and steps between three quality levels (`full` → `balanced` → `light`: slower clocks and fewer particles) after 2 s of slow frames, and steps back up after 6 s of headroom. The first 4 s are ignored (start-up is always slow). `__fuji.quality(0|1|2|"auto")` and `__fuji.perf()` expose it.
- **Changed — the palette is the expensive part.** About 60 CSS variables restyle ~6,000 SVG nodes whenever one changes. They are now written at 10 Hz and only when the value actually changed (`setVar` cache); scrubbing the slider forces 30 Hz so it stays responsive.
- **Changed — animations that cannot be seen are switched off.** In a profiling A/B (CSS injected into the live page) the always-running CSS animations were the largest single cost (megacity 24.2 → 28.4 fps with stars, beacons, LEDs, smoke and crane jibs disabled). Now: the 110 star twinkles stop by day, smoke stops after the village era, LED hue-shift runs only in the megacity, crane jibs pause while a crane is invisible, and the 90 aircraft-warning beacons blink from **two shared JS clocks** (one class toggle each) instead of 90 separate CSS animations.
- **Added — the level crossing is now part of the simulation.** The gates and train were decoration; cars drove through them. The gates now close ~4 s before the local train reaches the road and open ~0.6 s after it clears (train position measured from the rendered train: on the road for ~1.3 s). Vehicles stop at a rail stop line, and "don't block the box": they will not enter the tracks unless the queue ahead leaves room to clear them (also predictive while the pedestrian light ahead is red).
- **Fixed — new vehicles braked hard on entry.** A vehicle spawned behind a stopped queue entered at cruising speed with less than IDM's equilibrium gap and had to brake at ~3.6. It now enters already at the equilibrium gap (`s0 + v·T`).
- **Changed — test hooks:** `__fuji.pinDays(d)` freezes the era but lets day and night run; `simTest` now also reports `railConflicts` / `railRuns`.
- **Verified (10 simulated minutes at growth .3 .4 .5 .55 .58 .6 .62 .65 .75 1.0):** 0 vehicle overlaps (smallest gap 0.08–0.12 in dense traffic), 0 red-light runs, 0 vehicle/pedestrian conflicts, 0 pedestrian overlaps, 0 hard brakes, peak acceleration ≤ 1.5, 0 rail-gate runs. Rail conflicts: 0 at every level except .58/.60, where one slow car sits with its rear a few cm into the rail bed for ~2.6 s of simulated time. Frame smoothness (`frameTest`, 144/60/24 Hz) p99 render noise 0.18–0.91, same as before. No JS errors. Seeded city layout unchanged.
- **Measured (software-rendered Chrome, busy machine, megacity, 2 runs each):** 14.8 → 18.9 fps (+28 %), main-thread 21.0 → 19.8 ms per frame; an earlier A/B on the same machine gave 28.6 → 20.9 ms. Not tested on a real GPU or a phone. Per-element brightness filters, the sun/moon drop-shadow and the mist blur showed no measurable cost, so they were left alone.
- Known limits: hidden-tab pause is still open (#8); the palette's own contribution was not isolated from the animation change; the test starts with the gates open because the rail era is only ever reached through the time-lapse.

### 2026-11-20 — `feature/traffic-simulation`
- **Changed — vehicles now drive like real traffic.** Cars, taxis, buses and bicycles follow the **Intelligent Driver Model**: each accelerates toward its own speed and brakes smoothly for whatever is ahead (the vehicle in front, a red light, people on the crossing). They can no longer overlap (a "bumpers never touch" check backs the maths up). Vehicles queue at stop lines, accelerate gently when the light turns green, and show **brake lights** when slowing or stopped. Yellow is handled like a driver: if they cannot stop comfortably they go through, and the decision does not flip mid-brake. Bicycles use the same engine in their own lane and pedal in proportion to their real speed.
- **Added — a working pedestrian crossing.** Traffic-signal heads on both kerbs (vehicle red/yellow/green plus pedestrian red/green, flashing green at the end; repeaters for the oncoming lane). The cycle is vehicles green → yellow → all red → **pedestrians WALK** → flashing → all red. Pedestrians only start crossing during WALK; vehicles only get green when the crossing is empty (and the controller waits for traffic to clear before releasing people). After crossing, people step onto the pavement and fade out; new ones arrive at the kerb and wait. Before the lights exist (town era) people cross freely and cyclists still give way.
- **Changed — pedestrians never overlap.** Pavement walkers use four lanes (two kerbs × two directions) with one speed per lane, so nobody overtakes or walks through anybody; the Kabukichō crowd does the same. Every crosser has its own crossing line.
- **Added — each kind of mover has its own calculation rate.** Signals 10 Hz, vehicles 30 Hz, bicycles 24 Hz, pedestrians 20 Hz, each on a fixed-timestep clock. Drawing **interpolates** between the last two steps, so motion is smooth at any screen refresh rate and does not depend on frame rate.
- **Changed — performance-safe rendering:** depth ordering is done per lane (lanes never overlap on screen) and only moves nodes that are out of order; parked vehicles and standing people cost no DOM writes. (A first version sorted everything and cut the frame rate to a third; fixed before merging.)
- **Changed — sound:** the pedestrian "pi-po" chime now plays only while the signal shows WALK (it was random).
- **Added — test hooks:** `__fuji.simTest(seconds, growth)` runs the real simulation and reports overlaps, red-light runs, vehicle/pedestrian conflicts, pedestrians starting off WALK, pedestrian overlaps, peak acceleration and jerk. `__fuji.frameTest(frames, fps|"jitter", growth)` drives update + render at a chosen frame pacing and measures how smooth the drawn motion is. `__fuji.traffic()` shows the live signal state.
- **Verified (10 simulated minutes at 5 city stages):** 0 vehicle overlaps (smallest gap 0.08–0.12), 0 red-light runs, 0 vehicle/pedestrian conflicts, 0 pedestrians starting off WALK, 0 pedestrian overlaps, 0 hard-braking events; peak acceleration 1.5 (was hitting the 5.0 limit before the yellow-light fix), jerk-limited to 5. Rendered motion at 144 / 60 / 24 fps and jittery pacing: 99th-percentile acceleration noise 0.5–0.9 D/s². Frame rate in a software-rendered browser about 5–8 % below before (22.8 vs 24.8 city, 22.8 vs 24.0 megacity). Screenshots reviewed (WALK, green, yellow, night, town). Not tested on real GPUs or phones.
- Known limits: one signalised crossing; no lane changes, turning, overtaking or emergency vehicles; people cross only at the zebra crossing.

### 2026-11-20 — `feature/realistic-cars`
- **Changed — cars:** the 14 background cars and 5 taxis were flat side-on boxes. They are now drawn **head-on** (oncoming lane: windscreen with driver and optional passenger, wipers, mirrors, grille and badge, headlights, fog/indicator lamps, bumper, number plate) and **from behind** (receding lane: rear window with headrests, high brake light, wrap-around tail lights, plate, bumper, exhaust). Four body types (sedan, hatchback, SUV, kei van), ten paint colours, glass reflections, body sheen and edge shading, ground shadow. Taxis have a roof lamp. At night each car casts a headlight / tail-light pool on the road.
- Car variety uses its own tiny rng, so the seeded city layout is unchanged (verified: pedestrians, buildings, landmarks and street items are byte-identical to `main`).
- **Added — upgrade path in `IMPROVEMENTS.md`:** beginner-level explanation of modules, Vite and Canvas, when each is worth doing, and a phased combined plan (measure → Vite + modules → single-file build → optional TypeScript → Canvas). No code changed for this.
- **Verified:** no JS errors; close-up showcase of every body type front/rear, and in-scene day / night screenshots reviewed. SVG nodes 5,764 → 6,297. Not tested on real GPU devices.

### 2026-11-20 — `feature/realistic-vehicles`
- **Changed — buses:** the old bus was a flat side-on box with a row of windows, which is wrong for traffic driving toward and away from the viewer. Buses are now drawn **head-on** (oncoming lane: destination board, split windscreen with driver, wipers, grille, number plate, headlights and indicators, mirrors) and **from behind** (receding lane: rear window with passengers, high brake light, engine louvres, tail lights, number plate), with roof air-conditioner, livery band (green / blue / red), bumper, tyres and a ground shadow. Headlights and tail lights glow at night through the existing `carGlow` layer.
- **Changed — bicycles:** replaced the side-profile bike with a city bike (mamachari) seen **head-on** (basket with shopping bag, dynamo lamp, handlebar, fork) or **from behind** (rear rack, red reflector, optional rucksack). Riders have varied clothes, hair and skin, **pedalling legs** and a slight body sway; the left side rides toward the viewer and the right side away, matching the cars.
- **Verified:** loaded with no JS errors; close-up and in-scene screenshots reviewed (day and night); pedalling animation confirmed by sampling the transforms over time. SVG nodes 5,520 → 5,764. Taxis/cars were not changed. Not tested on real GPU devices.

### 2026-11-20 — `bug/responsive-hud-overlap`
- **Fixed — hint overlapping the controls:** the hint was pinned bottom-right while the panel is centred, so they collided on every window between ~1,000 and 1,900 px wide. Both now live in one bottom `#dock` (hint above, panel below), so they cannot overlap at any size. The hint also fades out after ~18 s.
- **Fixed — title vs fast-forward toast:** the toast moved to the top-right; on phones the title sits below it.
- **Fixed — panel running off-screen at 320 px:** the panel now wraps; on ≤560 px it spans the width with the slider on its own row.
- **Changed — touch friendly:** buttons ≥40 px (44 px on touch devices), a taller slider hit area, touch wording in the hint, icon-only buttons keep their labels for screen readers.
- **Changed — short screens:** on short windows (landscape phones) the title shrinks and the district row / hint are hidden; safe-area insets and `100dvh` are respected.
- **Verified:** a layout probe at 12 sizes (320×568 … 2560×1440, plus 844×390 and 900×300) found 0 overlaps, 0 off-screen elements, 0 undersized targets (before: overlaps at 11 of 12 sizes). Screenshots at phone, laptop and landscape sizes reviewed. Not tested on real devices.

### 2026-11-20 — `feature/era-scenery`
- **Added — Village (農村 Farming village):** rice paddies with water sheen and seedling rows, a far patchwork of fields, a stream with a wooden footbridge, thatched and tiled farmhouses (laundry lines, drying persimmons), haystacks, scarecrows, farmers in conical hats, a shrine with torii, stone lanterns and a sacred tree, utility poles with wires, vending machines and a bus stop.
- **Added — Town (商店街 Shopping street):** machiya shop-houses with noren curtains and lanterns, paper-lantern strings across the road (glow at night), market stalls, cyclists, and a railway crossing with a local train, lowering gates and blinking lights (the crossing bell in the soundscape is now synced to this train).
- **Added — City, 3 phases (駅前 Station district → ビジネス街 Business district → 繁華街 Downtown):** mid-rise blocks on the plain, a street grid, convenience-store pylon signs, rooftop billboards, a pedestrian overpass, taxis and buses, a commuter train on the viaduct, and an elevated expressway with moving headlight/taillight streams.
- **Added — Megacity (歌舞伎町 Kabukichō):** glass towers at the edges, animated LED screens on building walls, rooftop gardens on the skyline, a helicopter, and summer-night fireworks (with a synthesised boom).
- **Added — district caption:** a third HUD row that fades between the six districts.
- Day/night, season and growth all drive the new props through the existing CSS variables; new props use a second seeded rng, so the original city layout is unchanged.
- **Verified:** loaded in a browser with no JS errors; screenshots reviewed for every era; level crossing, fireworks, helicopter and audio sync exercised directly. SVG nodes 3.7k → 5.5k; frame rate in a software-rendered headless browser is similar before and after (about 18–23 fps both). **Not tested:** real GPU browsers, mobile.

### 2026-11-20 — `feature/kabukicho-soundscape`
- **Added — era-driven soundscape (WebAudio, still no audio files):** the sound now follows the timelapse instead of one static ambience.
  - Village: frogs (spring/summer nights), crickets, cicadas (summer days), temple bell, birds, wind chime, koto plucks.
  - Town: bicycle bells, muffled voices, level-crossing bell synced to the train, train rumble.
  - City (3 phases, c1/c2/c3 at growth .47/.56/.65): traffic rumble, stereo car passes, horns, crosswalk chime, crane clangs (only while cranes are visible), store chime, crowd babble growing each phase.
  - Megacity / Kabukicho at night: dense crowd, pachinko hiss and clatter, jackpot jingle, neon hum, formant-synthesised shouts and laughs, passing sirens, plane flyover synced to the plane.
- Added a safety compressor on the master bus; events pause during fast-forward as before.
- Added test hook `__fuji.renderAudio(growth, night, season, seconds)` (offline render → RMS/peak dBFS).
- **Verified:** loudness rises village ≈ −34 dB → megacity ≈ −20 dB RMS, peaks below −7 dB; live run has no errors and every era fires events. **Not auditioned by ear** — levels are in `auApply` / `auEvents` for tuning.

### 2026-11-20 — `feature/progress-log-and-haze-fix`
- **Fixed — black band behind the city:** `.hz0/.hz1/.hz2` stop-colour rules were missing on `main`, so the `#mtnHaze` gradient stops defaulted to opaque black. Restored the rules (plus `.hzm` and the middle stop in `#groundHaze`).
- **Fixed — `main` regression:** `main`'s `index.html` had lost the dense city, pedestrians and Kabukicho neon work. Brought in everything from `feature/realistic-street` (PRs #4, #5); conflicts resolved by taking that branch's `index.html`, since `main` only held older content.
- Added `IMPROVEMENTS.md` (code review findings, status and priorities).
- Added the rule that every PR updates `PROGRESS.md`; the pre-push hook now enforces it.

### 2026-11-19 — #5 `feature/building-detail-and-horizon`
- **Fixed — horizon band:** the ground-haze rectangle was drawn *on top of* the buildings, producing a pale stripe across the whole view. It now sits behind them and fades over a longer gradient.
- **Fixed — plain boxes:** near buildings gain floor-slab lines, vertical bays on long walls, ground-floor shopfronts with coloured awnings (lit at night), a lit corner edge, parapets and rooftop equipment (AC units, water tanks). Houses get a door.
- Back-row towers are narrower and vary in height; near blocks are narrower so Fuji stays the focal point.
- Skyline now extends to the screen edges as low-rise suburbs (no empty plain).
- Added this progress log and the rule to keep it updated.

### 2026-11-19 — #4 `feature/realistic-street`
- Atmospheric haze (distant buildings, ground and Fuji's base fade into sky colour, time-of-day aware).
- Lower, narrower skyline; finer window grids, fewer lit windows; sky-reflecting glass by day.
- Wall shading toward the street, building shadows on the road, calmer neon palette, 14 cars.
- Removed the sakura branch; softened sun rays; title now "Tokyo, looking west".

### 2026-11-19 — #3 `feature/dense-city-nightlife`
- Tighter blocks, second tower row, ~2.5× skyline density, 22 cars, city murmur in ambient sound.
- 62 pedestrians (walkers, crosswalk crossers, nightlife crowd) with leg animation.
- Kabukicho: red 歌舞伎町 一番街 gate, neon-signed block, red night haze.

### 2026-11-19 — #2 `feature/city-view`
- Lake, reflections, boat, shores removed. Camera moved to a perspective street looking toward Fuji.
- Houses → mid-rise → towers timelapse on both sides; trees → lamps; dirt → asphalt; traffic; torii across the road.

### 2026-11-19 — #1 `feature/branch-name-hook`
- `.githooks/pre-push`: only `feature/<action_name>` / `bug/<action_name>`; no direct push to `main`.

### Baseline (before this log)
- v2 of the reference scene: sun-side lighting on Fuji, sun rays, summit cloud, snow gullies, parallax, time slider, WebAudio ambience.
- Repo created; `main` protected by ruleset `protect-main` (PR required, no force-push/deletion, linear history); CONTRIBUTING, PR template, CODEOWNERS (@Juthyra).

## 3D version — plan and progress
Goal: a Three.js version with everything the 2D app has, then replace the 2D app with it.
| Step | What | Done when | Status |
|---|---|---|---|
| 0 | Scene: Fuji, village → town → city → neon, day and night, people, cyclists, doors | — | ✅ |
| 1 | Setup: one clock, hold for 8x, Restart, `npm run test:3d` | tests pass and the scene looks the same | ✅ |
| 2 | Traffic: cars, taxis, buses, motorcycles, scooters, signals | 10 simulated minutes without a collision or a red-light run | ✅ |
| 3 | Seasons and labels: trees, grass, petals, leaves, snow, season / year / era | all four seasons look right by day and night | ✅ |
| 4 | Sound: reuse the synthesis in `src/audio.js`, levels follow the 3D clock | every era sounds right, listened to by a person | 🔲 next |
| 5 | Weather: rain first, then typhoons with collapse and rebuild | every fallen building is rebuilt | 🔲 |
| — | Speed pass, before the megacity | steady 60 fps at 1600x900 on a retina M1, measured on a quiet machine | 🔲 |
| 6 | Megacity: glass towers, LED screens, landmarks, trains | speed stays close to what it was before | 🔲 |
| 7 | Switch over: phone test, a message for browsers without WebGL, then replace the 2D page | the owner approves it side by side | 🔲 |

Also missing compared with the 2D app: summer fireworks and fireflies, shooting stars, the district label, the switch for seasonal particles (`P`).

## Roadmap — phases of the 2D app
Detail, decision rules and risks are in `IMPROVEMENTS.md` → *Upgrade path*. Do the phases in order, one PR each, and keep the screenshot test green.
| Phase | What | Status |
|---|---|---|
| 0a | Run the traffic safety and smoothness tests headlessly with pass/fail (`npm run test:sim`) | ✅ |
| 0b | Performance probe: node count, running animations, ms per frame, baseline file (`npm run test:probe`) | ✅ |
| 0c | Screenshot tests (4 seasons × 6 eras × day/night = 48 images, `npm run test:shots`) | ✅ |
| 0d | GitHub Action runs 0a–0c on every PR, with Linux screenshot baselines | ✅ |
| 1 | Add **Vite**, move the file into `src/` unchanged, then split into **modules** one at a time (see the checklist below) | ✅ |
| 2 | Build step outputs a **single `index.html`** again (`vite-plugin-singlefile`) so "just open it" still works | ✅ |
| 3 | Optional: **TypeScript**, one module at a time | 🔲 |
| 4 | **Canvas 2D** renderer behind the same simulation (only if Phase 0 numbers show SVG is too slow) | 🔲 |
| 5 | WebGL: replaced by the 3D version above | 🔲 |

### Phase 1 checklist (Vite + modules)
- [x] Vite added; source moved to `src/` unchanged (#20)
- [x] Build writes one self-contained `index.html` (Phase 2, same PR) and CI checks it is fresh (#20)
- [x] Lint (`no-undef`) so a missing import fails before runtime (#21)
- [x] `util.js`: maths, colour, SVG factory, the two seeded random generators (#21)
- [x] `palettes.js`: time-of-day and season palettes (#21)
- [x] `fujiGeometry.js`: mountain outline and snow cap (#21)
- [x] `skyline.js`: stars, tree line, water (#21)
- [x] `weather.js`: rain, typhoon, collapse and rebuild (written as a module from the start, #22)
- [x] `state.js`: shared clocks and controls as `S` (#23)
- [x] `audio.js`: the whole soundscape (#23)
- [x] `traffic.js`: vehicles, people, signals, level crossing, safety tests (#24)
- [x] `scene.js`: city, street, era scenery, vehicle drawings (this PR)
- [x] `particles.js`: petals, leaves, snow, fireflies, fireworks, shooting stars
- [x] `governor.js`: the frame governor and quality levels
- [x] `frame.js`: `applyFrame` (palette, growth, HUD) and the main loop
- [x] `controls.js` and `hooks.js`: buttons, keys, pointer; the `__fuji` test hooks
- [x] `main.js` is only the wiring (51 lines)
Other ideas parked for later: more weather (snow in winter, fog, flooding, rain on windows, wind-swayed trees), second crossing and side streets, lane changes and turning traffic, emergency vehicles, autumn lantern festival, slow camera drift.

## Next steps (priority order)
1. **3D step 4: sound**, then step 5 (weather), the speed pass, step 6 (megacity) and step 7 (switch over). See the table above.
2. **Protect `main`** (owner setting: GitHub → Settings → Branches): it has no protection rule now. Require `build`, `sim`, `weather`, `proto3d`, `probe` and `shots` (`IMPROVEMENTS.md` #47).
3. **Update the build tools** that `npm audit` reports (`IMPROVEMENTS.md` #54). Needs a newer Node than the 17 used locally.
4. **Automate the kanji check** for `src/` and `prototype3d/` (`IMPROVEMENTS.md` #50).
5. **2D app: only fixes.** New features go into the 3D version.

## Known issues
**3D version**
- Speed: on a busy M1 at 1600x900 retina the automatic quality dropped to its lowest level, which looks softer. No reliable figure from a quiet machine since the seasons were added.
- Phones, touch and other browsers are untested, and there is no message when WebGL is missing.
- Trees on the distant hills are still simple shapes.

**2D app**
- Large far-left/right ground is a flat tone in the city eras; blocks and a street grid help but it is still plain at wide aspect ratios.
- Era props sit on the ground plane at |X| ≈ 1.5–2.4 × depth to avoid the near buildings, so they are small on screen; many are hidden at narrow aspect ratios.
- Scene is now ~5,500 SVG nodes; low-end devices may be slower (see IMPROVEMENTS.md).
- Near buildings are still simple extrusions (no real textures); tall back-row blocks can sit behind the title text.
- Verified in a desktop browser only; mobile/touch not tested. Ambient sound not auditioned by ear (levels verified numerically only).
