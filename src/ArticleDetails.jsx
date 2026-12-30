import { trackViewContent } from "./meta-pixel.js";
import { discountPercent } from "../shared/unstitched-offer.js";
import { stitchingOptions } from "../shared/stitching.js";
import { whatsappLink } from "../shared/storefront.js";
import { useEffect, useRef, useState } from "react";
import { formatPKR, priceAmount } from "../shared/money.js";
import { descriptionSections, matchingVariant, splitSizes } from "../shared/article-options.js";
import { isVisibleForType, productForType, visibleStitchingOptions } from "../shared/product-visibility.js";

const measuredTwoPieceArticles = new Set(["afreen", "gul-angan", "falak-noor", "angan", "gulnaar", "sunehri-shaam", "andaaz"]);

function UnstitchedMeasurements() {
  return <table className="size-chart-table">
    <thead><tr><th scope="col">Measurements</th><th scope="col">Width (in)</th><th scope="col">Length (in)</th></tr></thead>
    <tbody>
      <tr><th scope="row">Shirt front</th><td>28</td><td>36</td></tr>
      <tr><th scope="row">Shirt back</th><td>28</td><td>36</td></tr>
      <tr><th scope="row">Sleeve block</th><td>24</td><td>24</td></tr>
      <tr><th scope="row">Trouser</th><td>45</td><td>40</td></tr>
    </tbody>
  </table>;
}

export function StitchingOptionLabel({ product, option, variant }) {
  const regularPrice = option === "Stitch" ? product.stitchRegularPrice : product[4];
  const discount = discountPercent(articlePrice(product, option, variant), regularPrice);
  return <>{option}{discount > 0 && <span className="stitching-discount">{discount}% OFF</span>}</>;
}

export function ColourName({ value }) {
  return <span className="colour-name">{String(value || "").trim() || "Colour as pictured"}</span>;
}

function DetailText({ text }) {
  return <div className="pdp-detail-text">{String(text || "").split(/\n\s*\n/).map(block => block.trim()).filter(Boolean).map((block, index) => {
    const colon = block.indexOf(":");
    if (colon > 0 && colon < 56) return <div className="pdp-detail-line" key={index}><strong>{block.slice(0, colon)}</strong><p>{block.slice(colon + 1).trim()}</p></div>;
    return <p key={index}>{block}</p>;
  })}</div>;
}

function selectionFor(product) {
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const first = variants[0];
  const color = String(first?.color || "").trim();
  const sizes = [...new Set(variants.filter(variant => !color || String(variant.color || "").trim() === color).flatMap(variant => splitSizes(variant.size)))];
  return { color, size: sizes.length === 1 ? sizes[0] : "" };
}

export function articlePrice(product, stitching, variant) {
  const stitched = stitching === "Stitch";
  const price = stitched ? product.stitchPrice : product[3];
  const fixed = stitched ? product.fixedStitchPrice : product.fixedUnstitchPrice;
  return fixed && price ? price : variant?.price || price;
}

export default function ArticleDetails({ product, onAddToCart, contactUrl = whatsappLink() }) {
  const visibleTypes = visibleStitchingOptions(product);
  const [stitching, setStitching] = useState(() => {
    const requested = new URLSearchParams(window.location.search).get("stitching");
    return visibleTypes.includes(requested) ? requested : visibleTypes[0] || stitchingOptions[0];
  });
  const activeStitching = visibleTypes.includes(stitching) ? stitching : visibleTypes[0] || stitching;
  const displayProduct = productForType(product, activeStitching);
  const variants = Array.isArray(displayProduct.variants) ? displayProduct.variants : [];
  const [selection, setSelection] = useState(() => selectionFor(displayProduct));
  const [quantity, setQuantity] = useState(1);
  const [imageIndex, setImageIndex] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const dialog = useRef(null);
  const sizeDialog = useRef(null);
  const stitched = activeStitching === "Stitch";
  const selectedSize = stitched ? selection.size : "";
  const chartSections = displayProduct.sizeChartTable?.sections || [];
  const hasSizeChart = chartSections.length > 0 || Boolean(displayProduct.sizeChartImage);
  const colors = [...new Set(variants.map(variant => String(variant.color || "").trim()).filter(Boolean))];
  const sizes = stitched ? [...new Set(variants.flatMap(variant => splitSizes(variant.size)))] : [];
  const index = matchingVariant(variants, selection.color, selectedSize, displayProduct);
  const variant = variants[index];

  const price = articlePrice(displayProduct, activeStitching, variant);
  const sizeOptions = useRef(null);
  const priceVisible = Boolean(price);
  useEffect(() => {
    if (priceVisible) trackViewContent(product, price);
  }, [product, price, priceVisible]);
  const focusSizes = () => {
    const first = sizeOptions.current?.querySelector("button:not(:disabled)");
    first?.focus({ preventScroll: true });
    first?.scrollIntoView({ block: "center" });
  };
  const oldPrice = priceAmount(stitched ? displayProduct.stitchRegularPrice : displayProduct[4]);
  const discount = oldPrice > priceAmount(price) ? Math.round((1 - priceAmount(price) / oldPrice) * 100) : 0;
  const fabric = variant?.material || displayProduct.fabric || "";
  const sections = descriptionSections(displayProduct[7]);
  // The article's colours lead its details, as listed in the product sheet.
  const productDetails = [colors.length && "Colour: " + colors.join(", "), sections.details].filter(Boolean).join("\n\n");
  const showMeasurements = !stitched && measuredTwoPieceArticles.has(product[2]);
  const careVisible = isVisibleForType(product.visibility?.careInstructions, activeStitching);
  const care = careVisible ? displayProduct.care || sections.care : "";
  const gallery = [...new Set([displayProduct[5], displayProduct[6], ...(displayProduct.media || []), ...variants.map(variant => variant.image)].filter(Boolean))];
  const activeImage = gallery[imageIndex] || gallery[0];
  const needsSize = sizes.length > 0 && !selection.size;
  const canAdd = priceVisible && !needsSize && (!variants.length || index >= 0);

  useEffect(() => {
    if (!zoomOpen) return undefined;
    const modal = dialog.current;
    modal?.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      if (modal?.open) modal.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [zoomOpen]);

  const showVariantImage = next => {
    if (!next?.image) return;
    const nextImage = gallery.indexOf(next.image);
    if (nextImage >= 0) setImageIndex(nextImage);
  };
  const changeStitching = option => {
    if (!visibleTypes.includes(option)) return;
    setStitching(option);
    setSelection(selectionFor(productForType(product, option)));
    setQuantity(1);
    setImageIndex(0);
  };
  const selectColor = color => {
    const keepSize = selectedSize && matchingVariant(variants, color, selection.size, displayProduct) >= 0;
    const nextSize = keepSize ? selection.size : "";
    setSelection({ color, size: nextSize });
    setQuantity(1);
    showVariantImage(variants[matchingVariant(variants, color, nextSize, displayProduct)]);
  };
  const selectSize = size => {
    setSelection(current => ({ ...current, size }));
    setQuantity(1);
    showVariantImage(variants[matchingVariant(variants, selection.color, size, displayProduct)]);
  };
  const nextPhoto = direction => setImageIndex(current => (current + direction + gallery.length) % gallery.length);
  const addToCart = (buyNow = false) => {
    if (!canAdd) return;
    const chosen = variant ? { ...variant, size: selectedSize } : undefined;
    onAddToCart(displayProduct, quantity, chosen, index + ":" + selectedSize, buyNow, activeStitching);
  };

  return <section className="section product-detail-page">
    <nav className="pdp-breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><a href="/shop">Shop</a><span aria-hidden="true">/</span>{displayProduct[1] && <span aria-current="page">{displayProduct[1]}</span>}</nav>
    <div className="pdp-body">
      <div className="pdp-gallery">
        <div className="pdp-main-media">
          {activeImage ? <button type="button" className="pdp-photo-button" onClick={() => setZoomOpen(true)} aria-label={"Open larger photo of " + (displayProduct[1] || "product")}><img className="pdp-photo" src={activeImage} alt={displayProduct[1] ? displayProduct[1] + " — photo " + (imageIndex + 1) : "Product photo " + (imageIndex + 1)} /><span className="pdp-zoom-hint">View larger ↗</span></button> : <div className="pdp-no-image">Photo coming soon</div>}
          {gallery.length > 1 && <><span className="pdp-photo-count">{imageIndex + 1} / {gallery.length}</span><button type="button" className="pdp-photo-arrow pdp-photo-prev" onClick={() => nextPhoto(-1)} aria-label="Previous product photo">‹</button><button type="button" className="pdp-photo-arrow pdp-photo-next" onClick={() => nextPhoto(1)} aria-label="Next product photo">›</button></>}
        </div>
        {gallery.length > 1 && <div className="pdp-thumbnails" aria-label="Product photos">{gallery.map((src, photoIndex) => <button type="button" key={src} className={photoIndex === imageIndex ? "is-active" : ""} aria-pressed={photoIndex === imageIndex} onClick={() => setImageIndex(photoIndex)} aria-label={"View photo " + (photoIndex + 1)}><img src={src} alt="" loading="lazy" /></button>)}</div>}
      </div>
      <div className="pdp-information">
        {displayProduct.category && <div className="pdp-heading-row"><p className="pdp-category">{displayProduct.category}</p></div>}
        {displayProduct[1] && <h1 className="pdp-title">{displayProduct[1]}</h1>}
        {(variant?.sku || displayProduct.sku) && <p className="pdp-code">Article code: {variant?.sku || displayProduct.sku}</p>}
        {priceVisible && <div className="pdp-price">{oldPrice > priceAmount(price) && <s>{formatPKR(oldPrice)}</s>}<strong>{formatPKR(price)}</strong>{discount > 0 && <span>{discount}% OFF</span>}</div>}
        {fabric && <p className="pdp-fabric"><span>Fabric</span>{fabric}</p>}

        {colors.length > 0 && <fieldset className="pdp-option"><legend>Colour</legend><div className="pdp-color-options">{colors.map((color, colorIndex) => {
          const available = matchingVariant(variants, color, "", displayProduct) >= 0;
          return <button type="button" className="pdp-color-choice" key={color} aria-label={"Colour option " + (colorIndex + 1) + ": " + color} aria-pressed={selection.color === color} disabled={!available} onClick={() => selectColor(color)}><ColourName value={color} />{selection.color === color && <span className="pdp-color-check" aria-hidden="true">✓</span>}</button>;
        })}</div></fieldset>}

        {visibleTypes.length > 0 && <fieldset className="pdp-option pdp-stitching">
          <legend>Stitching</legend>
          <div className="pdp-sizes">
            {visibleTypes.map((option) => {
              const optionProduct = productForType(product, option);
              const optionVariants = optionProduct.variants || [];
              const optionVariant = optionVariants[matchingVariant(optionVariants, selection.color, option === "Stitch" ? selection.size : "", optionProduct)];
              return <button type="button" key={option} aria-pressed={activeStitching === option} onClick={() => changeStitching(option)}><StitchingOptionLabel product={optionProduct} option={option} variant={optionVariant} /></button>;
            })}
          </div>
        </fieldset>}
        {sizes.length > 0 && <fieldset ref={sizeOptions} className="pdp-option"><legend>Size {selection.size && <span>— {selection.size}</span>}</legend><div className="pdp-sizes">{sizes.map(size => {
          const available = matchingVariant(variants, selection.color, size, displayProduct) >= 0;
          return <button type="button" key={size} aria-pressed={selection.size === size} disabled={!available} onClick={() => selectSize(size)}>{size}</button>;
        })}</div><div className="pdp-size-help"><span>{needsSize ? "Choose your size" : "Selected size: " + selection.size}</span><span className="pdp-size-links">{hasSizeChart && <button type="button" className="pdp-size-chart-link" onClick={() => sizeDialog.current?.showModal()}>Size chart</button>}<a href={contactUrl} target="_blank" rel="noopener noreferrer">Need help with size?</a></span></div></fieldset>}

        <div className="pdp-purchase" data-float-clear>
          <div className="pdp-quantity-label">Quantity</div>
          <div className="pdp-purchase-controls"><div className="pdp-quantity"><button type="button" disabled={quantity <= 1} onClick={() => setQuantity(current => Math.max(1, current - 1))} aria-label="Decrease quantity">−</button><output aria-label="Quantity" aria-live="polite">{quantity}</output><button type="button" onClick={() => setQuantity(current => current + 1)} aria-label="Increase quantity">+</button></div><button type="button" className="pdp-add" disabled={!canAdd && !needsSize} onClick={needsSize ? focusSizes : () => addToCart()}>{needsSize ? "Select a size" : "Add to cart"}</button></div>
          <button type="button" className="pdp-buy-now" disabled={!canAdd && !needsSize} onClick={needsSize ? focusSizes : () => addToCart(true)}>{needsSize ? "Choose a size to buy" : "Buy now"}</button>
          <p className="pdp-payment">Cash on Delivery <span aria-hidden="true">·</span> Free shipping in Pakistan</p>
        </div>

        <div className="pdp-details">
          {showMeasurements && <UnstitchedMeasurements />}
          {!showMeasurements && productDetails && <details open><summary>Product details<span aria-hidden="true">+</span></summary><DetailText text={productDetails} /></details>}
          {(fabric || care) && <details><summary>Fabric & care<span aria-hidden="true">+</span></summary>{fabric && <p className="pdp-care-fabric">{fabric}</p>}{care && <DetailText text={care} />}</details>}
          {!showMeasurements && sections.styling && <details><summary>Styling notes<span aria-hidden="true">+</span></summary><DetailText text={sections.styling} /></details>}
          {stitched && displayProduct.sizeChart && <details><summary>Size guide<span aria-hidden="true">+</span></summary><DetailText text={displayProduct.sizeChart} /></details>}
          {displayProduct.shippingTime && <details><summary>Delivery information<span aria-hidden="true">+</span></summary><DetailText text={displayProduct.shippingTime} /></details>}
        </div>
      </div>
    </div>
    {stitched && hasSizeChart && <dialog ref={sizeDialog} className="pdp-size-chart" aria-label={"Size chart for " + (displayProduct[1] || "product")} onClick={event => { if (event.target === event.currentTarget) sizeDialog.current.close(); }}>
      <div className="pdp-size-chart-content">
        <div className="pdp-zoom-toolbar"><span>Size chart{displayProduct[1] ? " · " + displayProduct[1] : ""}</span><button type="button" onClick={() => sizeDialog.current.close()} aria-label="Close size chart">✕</button></div>
        {chartSections.map((section) => <table className="size-chart-table" key={section.title}>
          <caption>{section.title}</caption>
          <thead><tr><th scope="col">Measurement</th>{section.sizes.map((size) => <th scope="col" key={size}>{size}</th>)}</tr></thead>
          <tbody>{section.rows.map(([label, ...values]) => <tr key={label}><th scope="row">{label}</th>{values.map((value, index) => <td key={index}>{value}</td>)}</tr>)}</tbody>
        </table>)}
        {displayProduct.sizeChartImage && <img src={displayProduct.sizeChartImage} alt={"Size chart for " + (displayProduct[1] || "product")} />}
      </div>
    </dialog>}
    <dialog ref={dialog} className="pdp-zoom" onCancel={() => setZoomOpen(false)} aria-label={"Photos of " + (displayProduct[1] || "product")} onClick={event => { if (event.target === event.currentTarget) setZoomOpen(false); }}>
      <div className="pdp-zoom-content"><div className="pdp-zoom-toolbar"><span>{displayProduct[1] ? displayProduct[1] + " · " : ""}{imageIndex + 1} / {gallery.length}</span><button type="button" autoFocus onClick={() => setZoomOpen(false)} aria-label="Close larger photo">✕</button></div><img src={activeImage} alt={displayProduct[1] ? displayProduct[1] + " — photo " + (imageIndex + 1) : "Product photo " + (imageIndex + 1)} />{gallery.length > 1 && <div className="pdp-zoom-controls"><button type="button" onClick={() => nextPhoto(-1)} aria-label="Previous enlarged photo">‹ Previous</button><button type="button" onClick={() => nextPhoto(1)} aria-label="Next enlarged photo">Next ›</button></div>}</div>
    </dialog>
  </section>;
}
