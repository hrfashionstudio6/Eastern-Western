import test from "node:test";
import assert from "node:assert/strict";
import { priceOrderItems } from "./order-pricing.js";

const products = [
  { slug: "afreen", name: "Afreen", price: "PKR 6,499", image: "a.webp", sku: "EWP-06", variants: [{ color: "Warm Ivory", sku: "EWP-06-IV", price: "PKR 6,999", image: "iv.webp" }] },
  { slug: "angan", name: "Angan", price: "PKR 7,000", image: "b.webp", variants: [] },
];
const find = (slug) => products.find((product) => product.slug === slug);

test("uses saved prices and names instead of browser-supplied values", () => {
  const [item] = priceOrderItems([{ slug: "angan", name: "Free suit", price: "PKR 1", qty: 2 }], find);
  assert.deepEqual(item, { slug: "angan", size: "", color: "", sku: "", name: "Angan", image: "b.webp", price: "PKR 7,000", qty: 2 });
});

test("uses the matching variant price and photo", () => {
  const [item] = priceOrderItems([{ slug: "afreen", color: "Warm Ivory", size: "M", price: "PKR 1" }], find);
  assert.equal(item.price, "PKR 6,999");
  assert.equal(item.image, "iv.webp");
  assert.equal(item.sku, "EWP-06-IV");
});

test("rejects unknown articles and clamps quantities", () => {
  assert.throws(() => priceOrderItems([{ slug: "missing" }], find), { status: 400 });
  assert.equal(priceOrderItems([{ slug: "angan", qty: -4 }], find)[0].qty, 1);
  assert.equal(priceOrderItems([{ slug: "angan", qty: 900 }], find)[0].qty, 50);
});

test("checkout discounts each regular price, ignoring earlier offer and variant prices", () => {
  const product = {
    ...products[0],
    sku: "EWP-06 / 2 Piece",
    unstitchPricing: { price: 3700, regularPrice: 4000 },
    stitchPricing: { price: 7100, regularPrice: 8000 },
  };
  const items = ["Unstitch", "Stitch"].map((stitching) => ({
    slug: product.slug, color: "Warm Ivory", stitching, price: 1,
  }));
  assert.deepEqual(priceOrderItems(items, () => product).map(({ price }) => price), [3400, 5600]);
});

test("stitched launch price is 30% off the regular price, including paise", () => {
  const product = { ...products[0], oldPrice: "PKR 6,999" };
  const [item] = priceOrderItems([{ slug: product.slug, stitching: "Stitch", color: "Warm Ivory" }], () => product);
  assert.equal(item.price, 4899.30);
});

test("New Year sale preserves list prices and prices unstitched orders at 15% off", () => {
  const product = { slug: "gulnaar", name: "Gulnaar", sku: "EWP-04 / 2 Piece", oldPrice: 7599 };
  const order = [{ slug: product.slug, stitching: "Unstitch", price: 3599 }];
  assert.equal(priceOrderItems(order, () => product)[0].price, 3399.06);
  product.unstitchPricing = { regularPrice: 3998.89, price: 3599 };
  assert.equal(priceOrderItems(order, () => product)[0].price, 3399.06);
  assert.equal(priceOrderItems([{...order[0], stitching: "Stitch"}], () => product)[0].price, 5319.30);
});
