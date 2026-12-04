import test from "node:test";
import assert from "node:assert/strict";
import { availableStitchingOptions, stitchingAvailability, supportsStitching } from "../shared/stitching.js";

test("legacy listings and Both expose both options", () => {
  assert.equal(stitchingAvailability({}), "Both");
  assert.deepEqual(availableStitchingOptions({}), ["Unstitch", "Stitch"]);
  assert.deepEqual(availableStitchingOptions({ stitchingAvailability: "Both" }), ["Unstitch", "Stitch"]);
});

test("single-format listings only allow their saved format", () => {
  assert.deepEqual(availableStitchingOptions({ stitchingAvailability: "Unstitch only" }), ["Unstitch"]);
  assert.deepEqual(availableStitchingOptions({ stitchingAvailability: "Stitch only" }), ["Stitch"]);
  assert.equal(supportsStitching({ stitchingAvailability: "Unstitch only" }, "Stitch"), false);
  assert.equal(supportsStitching({ stitchingAvailability: "Stitch only" }, "Stitch"), true);
});

test("unknown values safely use the legacy Both default", () => {
  assert.deepEqual(availableStitchingOptions({ stitchingAvailability: "unexpected" }), ["Unstitch", "Stitch"]);
});
