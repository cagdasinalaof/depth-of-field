import test from "node:test";
import assert from "node:assert/strict";
import { computeDof, buildDofCsv } from "./toolbox";
import { toImperial, toMetric } from "./utils/units";
import { cameraEV, correctShutter, formatShutter } from "./lighting";

const almost = (actual: number, expected: number, tolerance = 1e-7) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);

// Independent thin-lens blur-circle oracle. At a DoF boundary, an object at x
// projects a blur disc of exactly c at the image plane for the focused distance s.
const blur = (f: number, n: number, s: number, x: number) =>
  f * f * Math.abs(x - s) / (n * x * (s - f));

test("finite far limit past the historical drawing limit remains finite", () => {
  const result = computeDof(50, 8, 5000, 0.029);
  almost(result.nearMm, 3426.1594123451378);
  almost(result.farMm, 9248.298313110388);
  almost(result.totalMm, 5822.138900765251);
  assert.ok(result.farMm > 360 * 25.4);
  const csv = buildDofCsv(50, 8, 0.029, [5]);
  assert.equal(csv.split("\n")[1], "5.00,3.426,9.248,5.822");
});

test("exact hyperfocal threshold changes from finite to infinity", () => {
  const f = 50, n = 8, c = 0.029;
  const h = f * f / (n * c) + f;
  const below = computeDof(f, n, h - 1, c);
  const equal = computeDof(f, n, h, c);
  const above = computeDof(f, n, h + 1, c);
  assert.ok(Number.isFinite(below.farMm));
  assert.equal(equal.farMm, Infinity);
  assert.equal(equal.totalMm, Infinity);
  assert.equal(above.farMm, Infinity);
  almost(equal.nearMm, h / 2);
});

test("limit values satisfy the independent thin-lens blur oracle", () => {
  for (const f of [16, 35, 50, 85, 200]) {
    for (const n of [1.4, 4, 8, 16]) {
      for (const c of [0.015, 0.029, 0.05]) {
        const h = f * f / (n * c) + f;
        for (const s of [f + 1, (f + h) / 2, h * 1.1]) {
          const d = computeDof(f, n, s, c);
          assert.ok(d.nearMm <= s && s <= d.farMm);
          almost(blur(f, n, s, d.nearMm), c);
          if (Number.isFinite(d.farMm)) almost(blur(f, n, s, d.farMm), c);
        }
      }
    }
  }
});

test("non-real focus and zero/non-finite optical inputs never look like valid limits", () => {
  for (const values of [
    [50, 8, 50, 0.029], [50, 8, 30, 0.029], [50, 8, 5000, 0],
    [Infinity, 8, 5000, 0.029], [50, NaN, 5000, 0.029],
  ]) {
    const [f, n, s, c] = values;
    const d = computeDof(f, n, s, c);
    assert.ok(Number.isNaN(d.nearMm) && Number.isNaN(d.farMm) && Number.isNaN(d.totalMm));
  }
  assert.equal(buildDofCsv(1000, 8, 0.029, [0.5]).split("\n")[1], "0.50,,,");
});

test("unit formatting has normal carries, metre precision and unambiguous nonfinite displays", () => {
  assert.equal(toImperial(11.96), "1' 0.0\"");
  assert.equal(toImperial(23.99), "2' 0.0\"");
  assert.equal(toMetric(5000 / 25.4, 0), "5.00 m");
  assert.equal(toMetric(50 / 25.4, 1), "5.0 cm");
  assert.equal(toMetric(Infinity), "∞");
  assert.equal(toImperial(NaN), "—");
});

test("exposure math uses effective ISO and preserves listed shutter speeds", () => {
  const sceneEV = 10;
  const n = 2.8;
  const effIso = 800;
  const time = correctShutter(sceneEV, n, effIso);
  almost(cameraEV(n, time, effIso), sceneEV);
  assert.equal(formatShutter(1 / 125), "1/125");
  assert.equal(formatShutter(1 / 250), "1/250");
});
