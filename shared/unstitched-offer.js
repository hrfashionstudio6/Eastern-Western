import { priceAmount } from "./money.js";
import { pieceCount } from "./shop-filters.js";

const offerPrices = {
  "gul zeenat": 4899,
  dastaan: 4199,
  "izhar e muhabat": 4599,
  muhabat: 4599,
  "neel gulzar": 4599,
  mehraab: 4499,
};

export function unstitchedOffer(product) {
  const name = String(product.name || "").trim().toLowerCase();
  const price = Object.hasOwn(offerPrices, name) ? offerPrices[name] : pieceCount(product) === "2" ? 3599 : null;
  if (price === null) return null;
  // Preserve the original list price from the previous 10% offer.
  const regularPrice = Math.round(price / 0.9 * 100) / 100;
  return { price: Math.round(regularPrice * 85) / 100, regularPrice };
}

const stitchedOfferArticles = new Set([
  "afreen", "gul angan", "falak noor", "mehraab", "izhar e muhabat",
  "gul zeenat", "dastaan", "angan", "gulnaar", "sunehri shaam",
  "andaaz", "muhabat", "neel gulzar",
]);

export function fixedListingPrices(product, stitching) {
  if (stitching !== "Stitch") {
    const saved = product.unstitchPricing;
    if (!saved) return unstitchedOffer(product);
    if (![10, 20].includes(discountPercent(saved.price, saved.regularPrice))) return saved;
    return { ...saved, price: Math.round(priceAmount(saved.regularPrice) * 85) / 100 };
  }
  const name = String(product.name || "").trim().toLowerCase();
  const saved = product.stitchPricing;
  // The confirmed launch offer replaces Gul Angan’s previous admin price.
  const previousGulAnganPrice = name === "gul angan" && saved?.price === 6999 && saved.regularPrice === 7698 && !saved.editedAfterLaunchOffer;
  if (saved && !previousGulAnganPrice) {
    if (discountPercent(saved.price, saved.regularPrice) !== 25) return saved;
    return { ...saved, price: Math.round(priceAmount(saved.regularPrice) * 70) / 100 };
  }
  const regularPrice = priceAmount(product.oldPrice || product.compareAtPrice);
  if (!regularPrice || !stitchedOfferArticles.has(name)) return null;
  return { price: Math.round(regularPrice * 70) / 100, regularPrice };
}

export function listingPrices(product, stitching) {
  return fixedListingPrices(product, stitching) ?? {
    price: product.price,
    regularPrice: product.oldPrice || product.compareAtPrice || "",
  };
}

export function discountPercent(price, regularPrice) {
  const regular = priceAmount(regularPrice);
  return regular > priceAmount(price) ? Math.round((1 - priceAmount(price) / regular) * 100) : 0;
}
