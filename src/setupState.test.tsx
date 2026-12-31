import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSetup, serializeSetup } from "./setupState";

const SENSORS = ["35mm (full frame)", "1/1.3-inch"];

test("round-trips a setup through the query string", () => {
  const state = {
    distanceInches: 72,
    focalMm: 50,
    aperture: 1.8,
    sensor: "35mm (full frame)",
  };
  assert.deepEqual(parseSetup(serializeSetup(state), SENSORS), state);
});

test("drops out-of-range and non-numeric values", () => {
  const parsed = parseSetup("?d=5&f=abc&n=99&s=Unknown", SENSORS);
  assert.deepEqual(parsed, {});
});

test("keeps valid values and ignores missing keys", () => {
  const parsed = parseSetup("?f=6.67&n=1.7&s=1%2F1.3-inch", SENSORS);
  assert.deepEqual(parsed, { focalMm: 6.67, aperture: 1.7, sensor: "1/1.3-inch" });
});

test("rejects a sensor that is not in the known list", () => {
  assert.equal(parseSetup("?s=Imaginary", SENSORS).sensor, undefined);
});

test("custom sensor and hyperfocal precision survive a share-link round trip", () => {
  const state = {
    distanceInches: 124.123456789,
    focalMm: 50,
    aperture: 11,
    sensor: "Custom",
    customSensorWidth: 23.5,
    customSensorHeight: 15.6,
  };
  assert.deepEqual(parseSetup(serializeSetup(state), SENSORS), state);
});

test("invalid or absent custom dimensions use safe defaults", () => {
  assert.deepEqual(parseSetup("?s=Custom&w=0&h=-3", SENSORS), {
    sensor: "Custom", customSensorWidth: 36, customSensorHeight: 24,
  });
  assert.deepEqual(parseSetup("?s=Custom&w=Infinity&h=1e99", SENSORS), {
    sensor: "Custom", customSensorWidth: 36, customSensorHeight: 24,
  });
  assert.deepEqual(parseSetup("?s=Custom", SENSORS), {
    sensor: "Custom", customSensorWidth: 36, customSensorHeight: 24,
  });
});

test("empty values and custom fields on standard sensors are not applied", () => {
  assert.deepEqual(parseSetup("?d=&f=&n=&s=1%2F1.3-inch&w=30&h=20", SENSORS), {
    sensor: "1/1.3-inch",
  });
});
