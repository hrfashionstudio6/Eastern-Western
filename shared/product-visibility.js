export const visibilityOptions = Object.freeze(["Both", "Stitched only", "Unstitched only"]);

export const productVisibilityFields = Object.freeze([
  "productName", "productCode", "category", "productType",
  "unstitchedRegularPrice", "unstitchedOfferPrice", "stitchedRegularPrice", "stitchedOfferPrice",
  "availablePieces", "productDetails", "articleFabric", "shippingTime", "careInstructions", "articleDetailInformation",
  "sizeChartText", "sizeChartExcel", "sizeChartImage", "mainPhoto", "secondPhoto", "extraPhotos",
  "newLabel", "bestSellerLabel", "showOnWebsite", "featured", "websiteLinkName", "displayOrder", "searchWords",
]);

export const variantVisibilityFields = Object.freeze([
  "size", "colour", "fabric", "optionCode", "optionPrice", "stock", "optionPhoto",
]);

function normalizeVisibility(value, fields) {
  return Object.fromEntries(fields.map((field) => [
    field,
    visibilityOptions.includes(value?.[field]) ? value[field] : "Both",
  ]));
}

export function normalizeProductVisibility(value) {
  return normalizeVisibility(value, productVisibilityFields);
}

export function normalizeVariantVisibility(value) {
  return normalizeVisibility(value, variantVisibilityFields);
}

export function isVisibleForType(value, type) {
  const setting = visibilityOptions.includes(value) ? value : "Both";
  return setting === "Both" || setting === (type === "Stitch" || type === "Stitched" ? "Stitched only" : "Unstitched only");
}

export function visibleStitchingOptions(product) {
  const visibility = normalizeProductVisibility(product?.visibility);
  return ["Unstitch", "Stitch"].filter((type) => {
    if (!isVisibleForType(visibility.showOnWebsite, type)) return false;
    const offerField = type === "Stitch" ? "stitchedOfferPrice" : "unstitchedOfferPrice";
    const basePrice = type === "Stitch"
      ? product?.stitchPrice
      : Array.isArray(product) ? product[3] : product?.price;
    const visibleVariantPrice = (product?.variants || []).some((variant) =>
      isVisibleForType(variant.visibility?.optionPrice, type) && Boolean(variant.price)
    );
    return (isVisibleForType(visibility[offerField], type) && Boolean(basePrice)) || visibleVariantPrice;
  });
}

export function productForType(product, type) {
  const result = Array.isArray(product) ? Object.assign([...product], product) : { ...product };
  const visibility = normalizeProductVisibility(product?.visibility);
  const show = (field) => isVisibleForType(visibility[field], type);
  const offerField = type === "Stitch" || type === "Stitched" ? "stitchedOfferPrice" : "unstitchedOfferPrice";
  const basePrice = type === "Stitch" || type === "Stitched"
    ? product?.stitchPrice
    : Array.isArray(product) ? product[3] : product?.price;
  const basePriceVisible = show(offerField) && Boolean(basePrice);
  const set = (property, value, index) => {
    if (Array.isArray(result) && index !== undefined) result[index] = value;
    else result[property] = value;
  };

  if (!show("productName")) set("name", "", 1);
  if (!show("productCode")) set("sku", "");
  if (!show("category")) set("category", "");
  if (!show("productType")) set("subcategory", "");
  if (!show("unstitchedOfferPrice")) set("price", "", 3);
  if (!show("unstitchedRegularPrice")) set("oldPrice", "", 4);
  if (!show("stitchedOfferPrice")) set("stitchPrice", "");
  if (!show("stitchedRegularPrice")) set("stitchRegularPrice", "");
  if (!show("availablePieces")) delete result.stock;
  if (!show("productDetails")) set("description", "", 7);
  const showArticleDetails = show("articleDetailInformation");
  if (!showArticleDetails || !show("articleFabric")) set("fabric", "");
  if (!showArticleDetails || !show("shippingTime")) set("shippingTime", "");
  if (!showArticleDetails || !show("careInstructions")) set("care", "");
  if (!showArticleDetails || !show("sizeChartText")) set("sizeChart", "");
  if (!showArticleDetails || !show("sizeChartExcel")) set("sizeChartTable", null);
  if (!showArticleDetails || !show("sizeChartImage")) set("sizeChartImage", "");
  if (!show("mainPhoto")) set("image", "", 5);
  if (!show("secondPhoto")) set("hoverImage", "", 6);
  if (!show("extraPhotos")) set("media", []);
  if (!show("newLabel")) set("isNew", false);
  if (!show("bestSellerLabel")) set("bestSeller", false);
  if (!show("featured")) set("featured", false);
  if (!show("searchWords")) set("tags", []);

  result.variants = (product?.variants || []).map((variant) => {
    const variantResult = { ...variant };
    const variantVisibility = normalizeVariantVisibility(variant.visibility);
    const variantShow = (field) => isVisibleForType(variantVisibility[field], type);
    if (!variantShow("size")) variantResult.size = "";
    if (!variantShow("colour")) variantResult.color = "";
    if (!variantShow("fabric")) variantResult.material = "";
    if (!variantShow("optionCode")) variantResult.sku = "";
    if (!variantShow("optionPrice")) variantResult.price = "";
    if (!variantShow("stock")) delete variantResult.stock;
    if (!variantShow("optionPhoto")) variantResult.image = "";
    variantResult.visibility = variantVisibility;
    return variantResult;
  }).filter((variant) => basePriceVisible || Boolean(variant.price));
  result.visibility = visibility;
  return result;
}
