# Mount Fuji — 富士山 · A City Grows

_Last updated: 2026-12-24_

## Idea
An animated timelapse of a settlement growing from a village into a megacity, seen from its main street with Mount Fuji on the horizon. The mountain stays constant while the city, the seasons and the light change around it.

| Stage | What | Status |
|---|---|---|
| 1 | The idea as a **2D** page (SVG and JavaScript) | ✅ Done and live |
| 2 | The same idea in **3D** with Three.js, to replace the 2D page | 🚧 In progress: steps 0-3 of 7 done |

## Stage 1 — the 2D page (done)
Everything in the first idea is built, and more. Source in `src/`, built into one `index.html`. Live at https://juthyra.github.io/mountFuji/.

- [x] Four eras: Village (村), Town (町), City (市), Megacity (大都市)
- [x] Four seasons and a continuous day and night cycle
- [x] Fuji with a seasonal snowcap, framed by a torii gate
- [x] Farms, houses, blocks, cranes, trains, landmarks and the Kabukichō nightlife
- [x] Petals, maple leaves, snow, fireflies and fireworks
- [x] Fast-forward, pause, restart, time-of-day slider
- [x] Sound made in the browser, following the era, season and time of day

Added after the first idea:
- [x] Cars, buses, bicycles and people that follow traffic rules
- [x] Rain and typhoons; buildings collapse and are rebuilt
- [x] Automatic tests on every pull request

From now on the 2D page only gets fixes. New features go into the 3D version.

## Stage 2 — the 3D version with Three.js (now)
**Goal:** a more realistic and natural version with everything the 2D page has. When it is ready and approved, it replaces the 2D page.

**Viewpoint:** the same as in 2D. You stand in the main street and look toward Fuji.

### Done
- [x] **Step 0 — Scene:** Mount Fuji, hills and mist; village → town → city → neon street; day and night; people, cyclists and doors that open
- [x] **Step 1 — Setup:** one clock for day, season and growth (3 minutes from village to city); hold for 8x speed; Restart; 3D tests
- [x] **Step 2 — Traffic:** realistic cars, taxis, buses, motorcycles and scooters; traffic lights; people cross on the walk signal
- [x] **Step 3 — Seasons and labels:** blossom, autumn leaves and snow; natural trees and grass that sway; street trees tall enough to see the pavement; season, year and era labels

### Next, in this order
- [ ] **Step 4 — Sound** ← next: reuse the 2D sound and follow the 3D clock
- [ ] **Step 5 — Weather:** rain first, then typhoons with collapse and rebuild
- [ ] **Speed pass:** a steady 60 fps before the heaviest step
- [ ] **Step 6 — Megacity:** glass towers, LED screens, landmarks, trains
- [ ] **Step 7 — Switch over:** phone test, a message for browsers without WebGL, owner's approval, then 3D replaces 2D

### Small things the 2D page has and 3D does not yet
- [ ] Summer fireworks and fireflies, shooting stars
- [ ] District label
- [ ] Switch for seasonal particles (`P`)

### Known weak points
- Picture quality drops when the computer is busy.
- Phones and browsers other than Chrome are not tested.

## Technical approach
| | 2D page | 3D version |
|---|---|---|
| Drawing | SVG | Three.js (WebGL) |
| Source | `src/` | `prototype3d/` |
| Run it | open `index.html` | `npm install`, then `npm run dev:3d` |
| Result | one self-contained file | one self-contained file |

Both use a repeatable layout, so the city is the same on every visit, and both lower their own detail on slow devices.

## Workflow
- Changes to `main` go through a pull request, and only the owner merges.
- Branches are named `feature/<kebab-name>` or `bug/<kebab-name>`.
- `main` from before the 3D version is saved as the tag `backup-main-2026-12-24`.

Details: `PROGRESS.md` (what changed, full plan), `IMPROVEMENTS.md` (open problems), `README.md` (how to run and test).
