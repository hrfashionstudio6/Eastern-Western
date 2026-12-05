// Inventory stays in admin records; storefront products remain orderable at any stock level.
import { normalizeProductVisibility, normalizeVariantVisibility } from "./product-visibility.js";

export function publicProduct(product) {
  const { stock: _stock, variants, ...visible } = product;
  visible.visibility = normalizeProductVisibility(product.visibility);
  if (Array.isArray(variants)) {
    visible.variants = variants.map(({ stock: _variantStock, ...variant }) => variant);
    visible.variants = visible.variants.map((variant) => ({
      ...variant,
      visibility: normalizeVariantVisibility(variant.visibility),
    }));
  }
  return visible;
}
