// Runs the real model code from helene-2024.html in Node, without a browser or the ArcGIS SDK.
// Nothing is copied: each section is cut out of the page between two marker strings, so the checks always
// test the code students get. If a marker is renamed the load fails with a clear message; update it here.
"use strict";
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "..", "..");
const PAGE = process.env.HELENE_PAGE || path.join(ROOT, "helene-2024.html");
const readJSON = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, "data", name), "utf8"));

const SECTIONS = [   // [from (included), up to (left out)]
  ["const T0 = Date.UTC(", "// ---------- chapters ----------"],          // clock, storm track, category
  ["const HOLD_T =", "const HOLD_CAM ="],
  ["const PEAK_T =", "const CAM_MTN ="],
  ["const KM_LAT =", "\n"],
  ["const offset =", "\n"],
  ["const RM_KM =", "const COMPASS ="],                                    // storm winds
  ["let dataSource =", "// ---------- layer: river gauges ----------"],    // rain loading and the study grid (G)
  ["const FT_M =", "const gauges = new Map();"],   // includes goodStage
  ["async function gaugeSeries()", "let gaugesPromise ="],
  ["function stageAt(", "let labelEdits ="],
  ["function qAt(", "function data_()"]                                    // river flow
];
function cut(src, from, to) {
  const a = src.indexOf(from);
  if (a < 0) throw new Error(`"${from}" is no longer in helene-2024.html; update tests/helene/load-app.js`);
  if (src.indexOf(from, a + 1) >= 0) throw new Error(`"${from}" appears more than once in helene-2024.html`);
  const b = src.indexOf(to, a + from.length);
  if (b < 0) throw new Error(`"${to}" not found after "${from}" in helene-2024.html`);
  return src.slice(a, b);
}

// ground(lat, lon) gives the height in metres used in place of Esri World Elevation
// files replaces a saved data file, by name
function loadApp({ ground = () => 0, files = {} } = {}) {
  const src = fs.readFileSync(PAGE, "utf8");
  const code = SECTIONS.map(([a, b]) => cut(src, a, b)).join("\n");
  class Any { constructor(o) { Object.assign(this, o); } }
  class MediaLayer extends Any { constructor(o) { super(o); this.source = { elements: { removeAll() {}, add() {} } }; } }
  const canvas = () => ({ getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) });
  const env = {
    Extent: Any, ImageElement: Any, ExtentAndRotationGeoreference: Any, MediaLayer,
    map: { add() {} }, view: {}, reactiveUtils: {}, document: { createElement: canvas },
    trueElev: { load: async () => {}, queryElevation: async (m) => ({ geometry: { points: m.points.map(([lon, lat]) => [lon, lat, ground(lat, lon)]) } }) },
    mpoint: (points) => ({ points }),
    RAIN_PAL: Array(5).fill([0, 0, 0, 255]), STEEP_FILL: [0, 0, 0, 0], STEEP_EDGE: [0, 0, 0, 0],
    avail: {}, syncLegend() {}, applyVis() {}, slopeReady() {}, setStatus() {}, rainTotalNow: () => false,
    NOAA: "", locations: null, queryPaged: () => { throw new Error("the checks never use live services"); },
    console: { ...console, warn(...a) { throw new Error("page warning: " + a.join(" ")); } },
    fetch: async (u) => ({ ok: true, json: async () => files[path.basename(u)] || readJSON(path.basename(u)) }),
    gq: new Map()
  };
  const names = Object.keys(env);
  return new Function(...names, `"use strict"; let hNow = 0, rainPts = [];
${code}
return { T0, HOURS, HR, tAt, TRACK, LANDFALL, stormAt, category, landfallPhase, HOLD_T, PEAK_T, KM_LAT, offset, vortexWind, RM_KM,
  loadRain, G, setHour(h) { hNow = h; }, get rainPts() { return rainPts; }, set rainPts(v) { rainPts = v; },
  gaugeSeries, colH, stageAt, lastStage, floodClass, qAt, runFlow, gq };`)(...names.map(n => env[n]));
}
module.exports = { loadApp, readJSON, PAGE };
