export const stitchingOptions = ["Unstitch", "Stitch"];

// Existing product documents without an explicit value remain available in both formats.
export const stitchingAvailabilityOptions = ["Both", "Unstitch only", "Stitch only"];

export function stitchingAvailability(product) {
  const value = product?.stitchingAvailability;
  return stitchingAvailabilityOptions.includes(value) ? value : "Both";
}

export function availableStitchingOptions(product) {
  const availability = stitchingAvailability(product);
  if (availability === "Unstitch only") return ["Unstitch"];
  if (availability === "Stitch only") return ["Stitch"];
  return stitchingOptions;
}

export function supportsStitching(product, stitching) {
  return availableStitchingOptions(product).includes(stitching);
}
