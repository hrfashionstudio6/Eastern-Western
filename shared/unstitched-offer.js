import { priceAmount } from "./money.js";
import { pieceCount } from "./shop-filters.js";

function salePrice(regularPrice, percentOff) {
  const paisa = Math.round(priceAmount(regularPrice) * 100);
  return Math.round(paisa * (100 - percentOff) / 100) / 100;
}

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
  return { price: salePrice(regularPrice, 15), regularPrice };
}

const stitchedOfferArticles = new Set([
  "afreen", "gul angan", "falak noor", "mehraab", "izhar e muhabat",
  "gul zeenat", "dastaan", "angan", "gulnaar", "sunehri shaam",
  "andaaz", "muhabat", "neel gulzar",
]);

export function fixedListingPrices(product, stitching) {
  const stitched = stitching === "Stitch";
  const saved = stitched ? product.stitchPricing : product.unstitchPricing;
  if (priceAmount(saved?.regularPrice) > 0) {
    return { ...saved, price: salePrice(saved.regularPrice, stitched ? 30 : 15) };
  }
  if (saved) return saved;
  if (!stitched) return unstitchedOffer(product);
  const name = String(product.name || "").trim().toLowerCase();
  const regularPrice = priceAmount(product.oldPrice || product.compareAtPrice);
  if (!regularPrice || !stitchedOfferArticles.has(name)) return null;
  return { price: salePrice(regularPrice, 30), regularPrice };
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
