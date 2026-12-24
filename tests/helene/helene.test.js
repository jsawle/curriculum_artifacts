// Checks for helene-2024.html: things that must always be true of its models and saved data.
// Run: node --test tests/helene/helene.test.js   (Node 20 or later, nothing to install)
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loadApp, readJSON } = require("./load-app.js");

// repeatable random numbers: a failure can always be reproduced
function random(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} is not within ${tol} of ${b}`);
const A = loadApp(), rnd = random(2024);
const between = (lo, hi) => lo + rnd() * (hi - lo);
const AREA = { s: 34.6, n: 36.7, w: -84.1, e: -80.9 };   // the study area
const rain = A.loadRain().then(() => { A.G.setSources(A.rainPts); });
const rivers = readJSON("helene-rivers.json"), stages = readJSON("helene-gauges.json"), rainFile = readJSON("helene-rain.json");
const km = (a, b) => Math.hypot((b.lat - a.lat) * A.KM_LAT, (b.lon - a.lon) * A.KM_LAT * Math.cos(a.lat * Math.PI / 180));

// ---------- storm ----------
test("storm: track times run forward and Helene never moves faster than 100 km/h", () => {
  for (let i = 1; i < A.TRACK.length; i++) {
    const a = A.TRACK[i - 1], b = A.TRACK[i], h = (b.t - a.t) / A.HR;
    assert.ok(h > 0, `track point ${i} is not after the one before`);
    assert.ok(km(a, b) / h < 100, `track point ${i}: ${km(a, b) / h} km/h`);
  }
});
test("storm: passes exactly through every NHC position, and stays between them in between", () => {
  for (const p of A.TRACK) { const s = A.stormAt(p.t); near(s.lat, p.lat, 1e-9, "lat"); near(s.lon, p.lon, 1e-9, "lon"); near(s.kt, p.kt, 1e-9, "wind"); }
  for (let n = 0; n < 2000; n++) {
    const i = Math.floor(rnd() * (A.TRACK.length - 1)), a = A.TRACK[i], b = A.TRACK[i + 1], s = A.stormAt(between(a.t, b.t));
    for (const k of ["lat", "lon", "kt"]) assert.ok(s[k] >= Math.min(a[k], b[k]) - 1e-9 && s[k] <= Math.max(a[k], b[k]) + 1e-9, `${k} outside its two fixes`);
  }
});
test("storm: has a position every hour until the NHC track ends (hour 102), and none after", () => {
  for (let h = 0; h <= A.HOURS; h++) assert.equal(A.stormAt(A.tAt(h)) !== null, h <= 102, `hour ${h}`);
});
test("storm: categories change at the Saffir-Simpson limits (knots)", () => {
  for (const [kt, c] of [[64, 1], [82, 1], [83, 2], [95, 2], [96, 3], [112, 3], [113, 4], [136, 4], [137, 5]]) assert.equal(A.category(kt, "hurricane"), `Category ${c} hurricane`);
  assert.equal(A.category(63, "tropical storm"), "tropical storm");
  assert.match(A.category(A.LANDFALL.kt, A.LANDFALL.stage), /Category 4/);
});
test("storm winds: anticlockwise, angled inwards, and never stronger than the storm", () => {
  for (let n = 0; n < 5000; n++) {
    const s = { lat: between(17, 38), lon: between(-88, -81), kt: between(20, 120) }, r = between(1, 850), a = between(0, 2 * Math.PI);
    const [lon, lat] = A.offset(s.lat, s.lon, r * Math.cos(a), r * Math.sin(a)), w = A.vortexWind(s, lat, lon);
    const x = (lon - s.lon) * Math.cos(lat * Math.PI / 180), y = lat - s.lat;
    assert.ok(x * w.v - y * w.u > 0, "wind turns clockwise");
    assert.ok(x * w.u + y * w.v < 0, "wind blows outwards");
    near(Math.hypot(w.u, w.v), 1, 1e-9, "direction length");
    assert.ok(w.kt >= 0 && w.kt <= s.kt + 1e-9, `wind ${w.kt} above the storm's ${s.kt}`);
  }
});

// ---------- rain ----------
test("rain data: complete, possible, and the 312 / 185 places the About box says", async () => {
  await rain;
  // NOAA's hourly rain dips just below zero at some river gauges (-0.12 in at most, too small to change anything on the map)
  for (const p of A.rainPts) for (const [k, low, high] of [["r", 0, 40], ["h", -0.15, 10]]) {
    assert.equal(p[k].length, A.HOURS + 1, `${p.name}: hours missing`);
    assert.ok(p[k].every(v => Number.isFinite(v) && v >= low && v < high), `${p.name}: impossible rain`);
  }
  assert.equal(A.rainPts.length, 312);
  assert.equal(A.rainPts.filter(p => p.lat >= AREA.s && p.lat <= AREA.n && p.lon >= AREA.w && p.lon <= AREA.e).length, 185);
});
test("rain data: the total never falls by more than 0.15 in in an hour, and matches the hourly rain", () => {
  // NOAA's running totals do slip back slightly at 130 places (0.12 in at most), so a small allowance is needed
  for (const p of rainFile.places) {
    for (let h = 1; h < p.r.length; h++) assert.ok(p.r[h] >= p.r[h - 1] - 15, `${p.name}, hour ${h}: ${p.r[h - 1]} to ${p.r[h]}`);
    near(p.r.at(-1), p.h.slice(1).reduce((a, b) => a + b, 0), 15, `${p.name}: storm total against the sum of its hours (hundredths of an inch)`);
  }
});
test("rain map: every value lies between the lowest and highest station within 40 km", async () => {
  await rain;
  for (let n = 0; n < 1500; n++) {
    const c = A.G.atCell(between(AREA.s, AREA.n), between(AREA.w, AREA.e)), NX = 257;
    const p = { lat: AREA.s + Math.floor(c / NX) * 0.0125, lon: AREA.w + (c % NX) * 0.0125 };
    const t = A.rainPts.filter(q => km(p, q) <= 40).map(q => q.r[A.HOURS]), v = A.G.finalTotal[c];
    assert.ok(t.length && v >= Math.min(...t) - 1e-4 && v <= Math.max(...t) + 1e-4, `${v} at ${p.lat}, ${p.lon}`);
  }
});
test("rain map: clicking the map gives the same rain as the map's colour", async () => {
  await rain;   // the page works this out in two separate places
  for (let n = 0; n < 1500; n++) {
    const j = Math.floor(rnd() * 169), i = Math.floor(rnd() * 257), lat = AREA.s + j * 0.0125, lon = AREA.w + i * 0.0125;
    near(A.G.rainAtPoint(lat, lon, A.HOURS).v, A.G.finalTotal[A.G.atCell(lat, lon)], 1e-3, `rain at ${lat}, ${lon}`);
  }
});
test("rain map: the same rain everywhere gives an even map", async () => {
  await rain; const B = loadApp(); B.setHour(50);
  B.rainPts = A.rainPts.map(p => ({ ...p, r: new Float32Array(A.HOURS + 1).fill(7), h: new Float32Array(A.HOURS + 1).fill(0.5) }));
  B.G.setSources(B.rainPts);
  assert.ok(B.G.finalTotal.every(v => Math.abs(v - 7) < 1e-4));
  near(B.G.rateAt(35.6, -82.5), 0.5, 1e-4, "hourly rain");
});

// ---------- slopes and landslides ----------
for (const deg of [0, 8, 30]) test(`steep ground: a ${deg}° test hillside is measured as ${deg}°, facing north or east`, async () => {
  const m = Math.tan(deg * Math.PI / 180) * 111320;
  for (const ground of [(lat) => (lat - 35) * m, (lat, lon) => (lon + 82) * m * Math.cos(lat * Math.PI / 180)]) {
    const B = loadApp({ ground }); await B.G.loadSlope();
    // on the 82°W line the second hillside faces exactly east
    near(B.G.slope[B.G.atCell(35.65, -82)], deg, 0.1, "slope");
  }
});
test("where it lined up: no ground or landslide is lost or counted twice, whatever the sliders say", async () => {
  await rain;
  const B = loadApp({ ground: (lat, lon) => 900 + 600 * Math.sin(lat * 40) * Math.cos(lon * 40) });
  await B.loadRain(); B.G.setSources(B.rainPts); await B.G.loadSlope();
  const slides = Array.from({ length: 2000 }, () => [between(AREA.w - 0.3, AREA.e + 0.3), between(AREA.s - 0.3, AREA.n + 0.3)]);
  const real = 257 * 0.0125 * 169 * 0.0125 * 111.32 ** 2 * Math.cos(35.65 * Math.PI / 180);
  for (let n = 0; n < 40; n++) {
    B.G.setThresholds(between(0, 25), between(0, 30)); const { cls, outside } = B.G.stats(slides), all = Object.values(cls);
    near(all.reduce((s, c) => s + c.a, 0), real, real * 0.001, "area, km²");
    assert.equal(all.reduce((s, c) => s + c.n, 0) + outside, slides.length);
  }
});

// ---------- rivers ----------
for (const [id, g] of Object.entries(rivers.gauges)) A.gq.set(id, { t: g.qt.map(m => A.T0 + m * 60000), q: g.q, qmaG: g.qmaG });
test("river flow data: in time order, always above zero, and its peak matches the USGS peak-flow file", () => {
  for (const g of Object.values(rivers.gauges)) {
    assert.equal(g.q.length, g.qt.length, g.name);
    assert.ok(g.qt.every((t, k) => !k || t > g.qt[k - 1]), `${g.name}: times out of order`);
    assert.ok(g.q.every(v => Number.isFinite(v) && v > 0 && v < 1e6), `${g.name}: impossible flow`);
    if (g.peakQ != null) assert.equal(Math.max(...g.q), g.peakQ, g.name);
    if (g.h) { assert.equal(g.h.length, (g.ht || g.qt).length, g.name); assert.ok(g.h.every(v => v > 0 && v < 6000), `${g.name}: impossible stage`); }
  }
});
test("river flow: equals each reading at its time, stays between readings, and stops at the end of the record", () => {
  for (const [id, g] of A.gq) {
    for (let n = 0; n < 200; n++) {
      const k = Math.floor(rnd() * (g.t.length - 1)), v = A.qAt(id, between(g.t[k], g.t[k + 1]));
      assert.equal(A.qAt(id, g.t[k]), g.q[k]);
      assert.ok(v >= Math.min(g.q[k], g.q[k + 1]) - 1e-6 && v <= Math.max(g.q[k], g.q[k + 1]) + 1e-6);
    }
    assert.equal(A.qAt(id, g.t[0] - 1), null); assert.equal(A.qAt(id, g.t.at(-1) + 1), null);
  }
});
test("rivers: each stretch uses a gauge of similar size (1/3 to 3 times), and flow is shared in that proportion", () => {
  for (const c of rivers.chains) for (const [, qma, id] of c.r) if (id) {
    const g = A.gq.get(id); assert.ok(g && g.qmaG, `${c.n}: no mean flow for gauge ${id}`);
    const ratio = qma / g.qmaG; assert.ok(ratio >= 1 / 3 && ratio <= 3, `${c.n}: ratio ${ratio}`);
    near(A.runFlow({ g: id, qma }, g.t[5]) / g.q[5], ratio, 1e-9, c.n);
  }
});
test("rivers: average flow does not shrink by more than 15% from one stretch to the next downstream", () => {
  // two small dips in the NHDPlus estimates: West Fork Pigeon (13%) and French Broad (2%)
  for (const c of rivers.chains) for (let k = 1; k < c.r.length; k++) assert.ok(c.r[k][1] >= 0.85 * c.r[k - 1][1], `${c.n}: ${c.r[k - 1][1]} to ${c.r[k][1]} cfs`);
});

// ---------- gauges ----------
test("gauges: flood levels rise in order, and colours follow them", () => {
  for (const g of stages.gauges) {
    assert.ok(g.minor < g.moderate && g.moderate < g.major, g.name);
    assert.equal(A.floodClass(g, g.major).t, "major flood"); assert.equal(A.floodClass(g, g.major - 0.01).t, "moderate flood");
    assert.equal(A.floodClass(g, g.minor).t, "minor flood"); assert.equal(A.floodClass(g, g.minor - 0.01).t, "below flood level");
  }
});
test("gauges: a taller column always means a higher river, and the old record sits at the white disc", () => {
  for (const g of stages.gauges) { near(A.colH(g, g.rec), 2500, 1e-6, g.name); assert.ok(A.colH(g, g.rec + 0.1) > 2500 && A.colH(g, g.rec - 0.1) < 2500, g.name); }
});
test("gauges: a reading is never shown from the future, or more than 45 minutes late", () => {
  const g = { t: [0, 15, 30, 200].map(m => m * 60000), s: [1, 2, 3, 4] }, at = (m) => A.stageAt(g, m * 60000);
  assert.deepEqual([-1, 0, 14, 15, 75, 76, 199, 200].map(at), [null, 1, 1, 2, 3, null, null, 4]);
});
test("gauges: no impossible river levels in the saved NOAA copy", () => {
  for (const g of stages.gauges) { const bad = g.s.filter(v => !(v > -20 && v < 100)); assert.equal(bad.length, 0, `${g.name}: ${bad.length} readings such as ${bad[0]} ft`); }
});

test("gauges: the page ignores NOAA's no-data code (-999999) and shows no reading instead", async () => {
  const g = { ...stages.gauges[0], t: [0, 15, 30, 90, 105], s: [5, 6, -999999, -999999, 7] };
  const [out] = await loadApp({ files: { "helene-gauges.json": { t0: A.T0, gauges: [g] } } }).gaugeSeries();
  assert.deepEqual(out.s, [5, 6, 7]); assert.deepEqual(out.t.map(t => (t - A.T0) / 60000), [0, 15, 105]);
  assert.equal(A.stageAt(out, A.T0 + 90 * 60000), null);
});

// ---------- the story against the data ----------
test("story: step 5 ends when the French Broad really peaks at Asheville, at the 24.82 ft the page quotes", () => {
  const g = rivers.gauges["03451500"];
  assert.equal(Math.round(A.PEAK_T * 60), g.qt[g.q.indexOf(Math.max(...g.q))]);
  assert.equal(Math.max(...g.h), 2482);
});
test("story: the clock stops at 9 am with Helene at the Georgia to North Carolina line (35°N)", () => {
  assert.equal(new Date(A.tAt(A.HOLD_T)).toISOString(), "2024-09-27T13:00:00.000Z");
  near(A.stormAt(A.tAt(A.HOLD_T)).lat, 35, 0.3, "Helene's latitude");
});
