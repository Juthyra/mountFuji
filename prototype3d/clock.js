/* The one clock of the 3D scene: time of day, season and growth all advance here.
   age is measured in "growth units", the scale every building delay uses (town from 12, city from 27, neon from 45, finished at FULL).
   The opening runs in real time so the first houses rise at once; after that growth is stretched to GROWTH_SECONDS. */
export var TOWN_AT = 12, CITY_AT = 27, NEON_AT = 45, FULL = 60;
export var DAY_SECONDS = 30, YEAR_SECONDS = 80, GROWTH_SECONDS = 180, OPENING = 3;
export var ERAS = ["village", "town", "city", "neon"], SEASONS = ["spring", "summer", "autumn", "winter"];

var STRETCH = (FULL - OPENING) / (GROWTH_SECONDS - OPENING);

export function createClock(tod, age) {
  var c = { tod: tod, age: age, year: 0 };              // year: whole years passed, .0 spring, .25 summer, .5 autumn, .75 winter
  c.advance = function (dt, dayRuns, growthRuns) {      // dt: seconds, already multiplied by the fast-forward speed
    if (dayRuns) { c.tod = (c.tod + dt / DAY_SECONDS) % 1; c.year += dt / YEAR_SECONDS; }
    if (!growthRuns) return;
    var opening = Math.min(dt, Math.max(0, OPENING - c.age));
    c.age += opening + (dt - opening) * STRETCH;
  };
  c.restart = function () { c.age = 0; c.year = 0; };
  c.growth = function () { return Math.min(1, c.age / FULL); };                     // 0 empty land .. 1 finished
  c.era = function () { return c.age < TOWN_AT ? 0 : c.age < CITY_AT ? 1 : c.age < NEON_AT ? 2 : 3; };
  c.season = function () { return Math.floor(c.year % 1 * 4); };
  return c;
}
