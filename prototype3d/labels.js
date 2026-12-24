/* The title and the labels for season, year and era. Only characters listed in font.css may be used here. */
var SEASONS = [["春", "Spring"], ["夏", "Summer"], ["秋", "Autumn"], ["冬", "Winter"]];
var ERAS = [["村", "Village"], ["町", "Town"], ["市", "City"], ["繁華街", "Neon city"]];
var INK = [[223, 232, 255], [255, 240, 230], [23, 58, 84], [255, 230, 208], [223, 232, 255]];       // midnight, sunrise, noon, sunset, midnight

function clamp01(v) { return Math.min(1, Math.max(0, v)); }
function ink(tod) {                                  // turns dark early in the morning and light late in the afternoon, so it stays readable
  var p = tod * 4, i = Math.min(3, Math.floor(p)), f = p - i; if (i === 1) f = clamp01(f / .35); else if (i === 2) f = clamp01((f - .55) / .45); f = f * f * (3 - 2 * f);
  return INK[i].map(function (v, k) { return Math.round(v + (INK[i + 1][k] - v) * f); });
}
export function createLabels() {
  var title = document.getElementById("title"), shown = "", tint = "";
  function put(id, text) { document.getElementById(id).textContent = text; }
  return {
    update: function (clock) {
      var season = clock.season(), era = clock.era(), year = Math.floor(clock.year) + 1, key = season + "/" + era + "/" + year;
      if (key !== shown) { shown = key; put("seasonKj", SEASONS[season][0]); put("seasonName", SEASONS[season][1]); put("yearLabel", "Year " + year); put("eraKj", ERAS[era][0]); put("eraName", ERAS[era][1]); }
      var c = ink(clock.tod), dark = c[0] < 130, colour = "rgb(" + c.join(",") + ")";
      if (colour !== tint) { tint = colour; title.style.color = colour; title.style.setProperty("--halo", dark ? "rgba(255,255,255,.75)" : "rgba(8,12,30,.7)"); }
      document.getElementById("eraBar").style.transform = "scaleX(" + clock.growth().toFixed(3) + ")";
    }
  };
}
