import test from "node:test";
import assert from "node:assert/strict";
import { publicProduct } from "../shared/public-product.js";
import {
  isVisibleForType,
  normalizeProductVisibility,
  normalizeVariantVisibility,
  productForType,
  visibilityOptions,
  visibleStitchingOptions,
} from "../shared/product-visibility.js";

test("public products hide article and variant stock while preserving purchase details", () => {
  const record = {
    id: "article-1", slug: "sample", status: "published", stock: 10,
    price: "PKR 1000", media: ["photo.webp"],
    variants: [{ size: "S, M", color: "Navy", stock: 0, price: "PKR 1100", sku: "SAMPLE", image: "navy.webp" }],
  };
  const visible = publicProduct(record);
  assert.equal(Object.hasOwn(visible, "stock"), false);
  assert.equal(Object.hasOwn(visible.variants[0], "stock"), false);
  assert.deepEqual(visible.variants[0], {
    size: "S, M", color: "Navy", price: "PKR 1100", sku: "SAMPLE", image: "navy.webp",
    visibility: normalizeVariantVisibility(),
  });
  assert.deepEqual(visible.visibility, normalizeProductVisibility());
  assert.equal(visible.price, record.price);
  assert.deepEqual(visible.media, record.media);
  assert.equal(record.stock, 10);
  assert.equal(record.variants[0].stock, 0);
});

test("zero-stock and untracked articles remain present in public data", () => {
  assert.deepEqual(publicProduct({ slug: "zero", stock: 0, variants: [] }), { slug: "zero", variants: [], visibility: normalizeProductVisibility() });
  assert.deepEqual(publicProduct({ slug: "untracked" }), { slug: "untracked", visibility: normalizeProductVisibility() });
});

test("legacy product and option fields default to Both without changing their values", () => {
  const record = {
    name: "Sample article", price: "PKR 1000", image: "main.webp", stock: 8,
    variants: [{ size: "S, M", color: "Navy", material: "Cotton", sku: "EW-1-S", price: "PKR 1100", stock: 2, image: "navy.webp" }],
  };
  const visible = publicProduct(record);
  assert.deepEqual(visible.visibility, normalizeProductVisibility());
  assert.deepEqual(visible.variants[0].visibility, normalizeVariantVisibility());
  for (const type of ["Stitch", "Unstitch"]) {
    const view = productForType(visible, type);
    assert.equal(view.name, record.name);
    assert.equal(view.price, record.price);
    assert.equal(view.image, record.image);
    assert.equal(view.variants[0].size, record.variants[0].size);
    assert.equal(view.variants[0].color, record.variants[0].color);
    assert.equal(Object.hasOwn(visible, "stock"), false);
    assert.equal(Object.hasOwn(visible.variants[0], "stock"), false);
  }
  assert.deepEqual(visibleStitchingOptions({ price: "PKR 1000", stitchPrice: "PKR 1200" }), ["Unstitch", "Stitch"]);
});

test("each product and option field is filtered by the selected stitching type", () => {
  const product = Object.assign(
    ["New", "Sample article", "sample-article", "PKR 1000", "PKR 1200", "main.webp", "hover.webp", "Description"],
    {
      visibility: {
        productName: "Stitched only",
        productCode: "Unstitched only",
        category: "Both",
        unstitchedOfferPrice: "Unstitched only",
        unstitchedRegularPrice: "Unstitched only",
        stitchedOfferPrice: "Stitched only",
        stitchedRegularPrice: "Stitched only",
        productDetails: "Stitched only",
        articleDetailInformation: "Both",
        articleFabric: "Both",
        shippingTime: "Unstitched only",
        careInstructions: "Stitched only",
        sizeChartText: "Both",
        sizeChartExcel: "Stitched only",
        sizeChartImage: "Stitched only",
        mainPhoto: "Stitched only",
        secondPhoto: "Unstitched only",
        extraPhotos: "Stitched only",
        newLabel: "Stitched only",
        bestSellerLabel: "Unstitched only",
        featured: "Stitched only",
        searchWords: "Unstitched only",
      },
      category: "Ready to Wear",
      subcategory: "Print",
      sku: "EW-1",
      stitchPrice: "PKR 900",
      stitchRegularPrice: "PKR 1200",
      stock: 8,
      description: "Description",
      fabric: "Cotton",
      shippingTime: "3 days",
      care: "Hand wash",
      sizeChart: "Size note",
      sizeChartTable: { sections: [{ title: "Size", rows: [] }] },
      sizeChartImage: "chart.webp",
      media: ["extra.webp"],
      isNew: true,
      bestSeller: true,
      featured: true,
      tags: ["winter"],
      variants: [{
        size: "M", color: "Red", material: "Silk", sku: "EW-1-M", price: "PKR 950", stock: 3, image: "red.webp",
        visibility: { size: "Unstitched only", colour: "Stitched only", fabric: "Both", optionCode: "Unstitched only", optionPrice: "Stitched only", stock: "Stitched only", optionPhoto: "Stitched only" },
      }],
    }
  );

  const stitched = productForType(product, "Stitch");
  assert.equal(stitched[1], "Sample article");
  assert.equal(stitched.sku, "");
  assert.equal(stitched[3], "");
  assert.equal(stitched[4], "");
  assert.equal(stitched.stitchPrice, "PKR 900");
  assert.equal(stitched[5], "main.webp");
  assert.equal(stitched[6], "");
  assert.equal(stitched[7], "Description");
  assert.deepEqual(stitched.media, ["extra.webp"]);
  assert.equal(stitched.shippingTime, "");
  assert.equal(stitched.care, "Hand wash");
  assert.equal(stitched.sizeChartTable.sections.length, 1);
  assert.equal(stitched.isNew, true);
  assert.equal(stitched.bestSeller, false);
  assert.deepEqual(stitched.tags, []);
  assert.equal(stitched.variants[0].size, "");
  assert.equal(stitched.variants[0].color, "Red");
  assert.equal(stitched.variants[0].material, "Silk");
  assert.equal(stitched.variants[0].sku, "");
  assert.equal(stitched.variants[0].price, "PKR 950");
  assert.equal(stitched.variants[0].stock, 3);
  assert.equal(stitched.variants[0].image, "red.webp");

  const unstitched = productForType(product, "Unstitch");
  assert.equal(unstitched[1], "");
  assert.equal(unstitched.sku, "EW-1");
  assert.equal(unstitched[3], "PKR 1000");
  assert.equal(unstitched.stitchPrice, "");
  assert.equal(unstitched[5], "");
  assert.equal(unstitched[6], "hover.webp");
  assert.equal(unstitched[7], "");
  assert.deepEqual(unstitched.media, []);
  assert.equal(unstitched.shippingTime, "3 days");
  assert.equal(unstitched.care, "");
  assert.equal(unstitched.bestSeller, true);
  assert.equal(unstitched.variants[0].size, "M");
  assert.equal(unstitched.variants[0].color, "");
  assert.equal(unstitched.variants[0].price, "");
  assert.equal(Object.hasOwn(unstitched.variants[0], "stock"), false);
  assert.equal(unstitched.variants[0].image, "");

  const articleHidden = Object.assign([...product], product, {
    visibility: { ...product.visibility, articleDetailInformation: "Unstitched only" },
  });
  const stitchedArticleHidden = productForType(articleHidden, "Stitch");
  assert.equal(stitchedArticleHidden.fabric, "");
  assert.equal(stitchedArticleHidden.shippingTime, "");
  assert.equal(stitchedArticleHidden.sizeChartTable, null);
});

test("visibility choices are exact and website visibility controls available type options", () => {
  assert.deepEqual(visibilityOptions, ["Both", "Stitched only", "Unstitched only"]);
  assert.equal(isVisibleForType("Stitched only", "Stitch"), true);
  assert.equal(isVisibleForType("Stitched only", "Unstitch"), false);
  assert.deepEqual(visibleStitchingOptions({
    price: "PKR 1000",
    stitchPrice: "PKR 1200",
    visibility: { showOnWebsite: "Stitched only" },
  }), ["Stitch"]);
});
