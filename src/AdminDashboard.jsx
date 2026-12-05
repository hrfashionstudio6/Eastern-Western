import { listingPrices } from "../shared/unstitched-offer.js";
import { priceAmount as listingPriceAmount } from "../shared/money.js";
import { compactHeroSlides } from "../shared/hero-images.js";
import { uploadVideoFile } from "./video-upload.js";
import { useEffect, useState } from "react";
import { withLoading, updateLoadingMessage } from "./loading-state.js";
import { prepareUpload, sendPreparedImage } from "./image-upload.js";
import "./admin.css";
import { prepareProductImport } from "../shared/product-import.js";
import { formatPKR } from "../shared/money.js";
import { productLabels, productSubcategories, productSubcategory } from "../shared/product-labels.js";
import { parseSizeChart } from "../shared/size-chart.js";
import { deliveredOrders, orderRevenue } from "../shared/order-revenue.js";
import { normalizeProductVisibility, normalizeVariantVisibility, visibilityOptions } from "../shared/product-visibility.js";

const tabs = ["Overview", "Listings", "Orders", "Site Editor", "Settings"];
const tabIcons = {
  Overview: "M3 13h8V3H3v10Zm10 8h8V11h-8v10ZM3 21h8v-6H3v6Zm10-12h8V3h-8v6Z",
  Listings: "M4 5h16v4H4V5Zm0 6h16v8H4v-8Zm3 2v4m10-4v4",
  Orders: "M7 7h14l-2 8H8L7 7Zm0 0L6 4H3m6 15a1 1 0 1 0 0 .1m8-.1a1 1 0 1 0 0 .1",
  "Site Editor": "M4 5h16v14H4V5Zm4 4h8m-8 4h5m5-8v14",
  Blogs: "M5 4h10l4 4v12H5V4Zm9 0v5h5M8 13h8M8 17h8",
  Settings: "M12 15.5A3.5 3.5 0 1 0 12 8a3.5 3.5 0 0 0 0 7.5Zm0-12v2m0 13v2m8.5-8.5h-2m-13 0h-2m14.95-6.45-1.41 1.41M6.96 17.04l-1.41 1.41m12.9 0-1.41-1.41M6.96 6.96 5.55 5.55",
  Logout: "M10 17l5-5-5-5m5 5H3m8-9h8v18h-8",
};
const sectionIcons = {
  offerBar: "M4 7h16v10H4V7Zm3 0v10m10-10v10M8 12h8",
  homeHero: "M4 19V9l8-6 8 6v10h-5v-6H9v6H4Z",
  homeAbout: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0",
  newArrivals: "M12 3l2.4 5 5.6.8-4 3.9.9 5.5L12 15.4 7.1 18l.9-5.5-4-3.9 5.6-.8L12 3Z",
  bestSellers: "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Zm0 2H4v2a3 3 0 0 0 3 3m10-5h3v2a3 3 0 0 1-3 3",
  collections: "M4 5h7v7H4V5Zm9 0h7v7h-7V5ZM4 14h7v5H4v-5Zm9 0h7v5h-7v-5Z",
  review: "M5 5h14v10H8l-3 3V5Zm4 4h6m-6 3h4",
  features: "M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Zm6 11 1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2Z",
  homeBlog: "M5 4h10l4 4v12H5V4Zm9 0v5h5M8 13h8M8 17h8",
  social: "M8 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8 6a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM5 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm6-9 3 2m-7 2 1-3",
  aboutHero: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0",
  aboutTrust: "M12 3l7 4v5c0 4.4-2.9 7.5-7 9-4.1-1.5-7-4.6-7-9V7l7-4Zm-3 9 2 2 4-5",
  aboutStats: "M4 19V9m6 10V5m6 14v-7m4 7H2",
  shopHero: "M6 8h12l-1 12H7L6 8Zm3 0a3 3 0 0 1 6 0",
  shopListings: "M4 5h16v4H4V5Zm0 6h16v8H4v-8Zm3 2v4m10-4v4",
  blogHero: "M5 4h10l4 4v12H5V4Zm9 0v5h5",
  blogList: "M5 6h14M5 12h14M5 18h14",
  contactHero: "M4 5h16v14H4V5Zm2 3 6 5 6-5",
  contactInfo: "M12 21s7-4.4 7-11a7 7 0 0 0-14 0c0 6.6 7 11 7 11Zm0-8a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  footer: "M4 17h16M4 7h16M6 7v10m12-10v10",
};
const productCategories = ["UNSTITCHED NEW IN", "READY TO WEAR", "FABRIC NEW IN", "Men's Wear", "Women's Wear", "Children's Wear"];
const blankProduct = { tag: "New", isNew: true, bestSeller: false, name: "", slug: "", category: "READY TO WEAR", subcategory: "EW Prints", sku: "", price: "", oldPrice: "", image: "", hoverImage: "", mediaText: "", tagsText: "", variants: [], description: "", fabric: "", care: "", shippingTime: "", sizeChart: "", sizeChartImage: "", sizeChartTable: null, stock: 0, status: "published", featured: false, sortOrder: 0, visibility: normalizeProductVisibility() };
const blankBlog = { category: "Style Guide", title: "", slug: "", excerpt: "", readTime: "5 min read", date: "", image: "", body: "", status: "published", sortOrder: 0 };
const siteEditorSections = [
  { id: "offerBar", label: "Offer bar", page: "/", hash: "offer-bar" },
  { id: "homeHero", label: "Home hero", page: "/", hash: "home-hero" },
  { id: "homeAbout", label: "Home about", page: "/", hash: "about" },
  { id: "newArrivals", label: "New arrivals", page: "/", hash: "new-arrivals" },
  { id: "bestSellers", label: "Best sellers", page: "/", hash: "best-sellers" },
  { id: "collections", label: "Collections", page: "/", hash: "collections" },
  { id: "features", label: "Features", page: "/", hash: "features" },
  { id: "social", label: "Social", page: "/", hash: "social" },
  { id: "shopHero", label: "Shop hero", page: "/shop", hash: "shop-hero" },
  { id: "shopListings", label: "Shop listings", page: "/shop", hash: "shop-listings" },
  { id: "footer", label: "Footer", page: "/", hash: "footer" },
];

function slugify(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function AdminIcon({ name }) {
  return (
    <svg className="admin-nav-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={tabIcons[name]} />
    </svg>
  );
}

function SectionIcon({ id }) {
  return (
    <svg className="editor-section-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={sectionIcons[id] || sectionIcons.homeHero} />
    </svg>
  );
}

function lines(value) {
  return String(value || "").split(/\r?\n|,/).map((item) => item.trim()).filter(Boolean);
}

function productToForm(product) {
  const priceFields = (stitching) => {
    const { price, regularPrice } = listingPrices(product, stitching);
    return { price: price ? listingPriceAmount(price) : "", regularPrice: regularPrice ? listingPriceAmount(regularPrice) : "" };
  };
  return {
    ...blankProduct,
    ...product,
    ...productLabels(product),
    unstitchPricing: priceFields("Unstitch"),
    stitchPricing: priceFields("Stitch"),
    subcategory: productSubcategory(product),
    visibility: normalizeProductVisibility(product.visibility),
    mediaText: (product.media || []).filter((image) => image !== product.image && image !== product.hoverImage).join("\n"),
    tagsText: (product.tags || []).join(", "),
    variants: (product.variants || []).map((variant) => ({ ...variant, visibility: normalizeVariantVisibility(variant.visibility) })),
  };
}

function countBy(items, pickKey) {
  return items.reduce((counts, item) => {
    const key = pickKey(item) || "Unknown";
    counts[key] = (counts[key] || 0) + 1;
    return counts;
  }, {});
}

function chartRows(counts) {
  return Object.entries(counts).sort((a, b) => b[1] - a[1]);
}

function weeklyRevenueRows(orders) {
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (6 - index));
    return { date, label: date.toLocaleDateString("en-US", { weekday: "short" }), value: 0 };
  });
  orders.forEach((order) => {
    const created = order.createdAt ? new Date(order.createdAt) : null;
    if (!created || Number.isNaN(created.getTime())) return;
    created.setHours(0, 0, 0, 0);
    const row = days.find((day) => day.date.getTime() === created.getTime());
    if (row) row.value += Number(order.subtotal || 0);
  });
  return days;
}

function donutGradient(rows, total) {
  if (!total) return "#ededeb";
  const colors = ["#050505", "#6f6f67", "#b9b39f", "#ded7bf", "#9aa196"];
  let start = 0;
  return `conic-gradient(${rows.map(([, value], index) => {
    const end = start + (value / total) * 100;
    const segment = `${colors[index % colors.length]} ${start}% ${end}%`;
    start = end;
    return segment;
  }).join(", ")})`;
}

function collectionsFromText(value) {
  return String(value || "").split(/\r?\n/).map((line) => {
    const [tag, name, title, text, price, oldPrice, image] = line.split("|").map((part) => part?.trim() || "");
    return { tag, name, title, text, price, oldPrice, image };
  }).filter((item) => item.name || item.title || item.image);
}

function collectionsToText(collections = []) {
  return collections.map((item) => [item.tag, item.name, item.title, item.text, item.price, item.oldPrice, item.image].map((value) => value || "").join("|")).join("\n");
}

function featureCardsFromText(value) {
  return String(value || "").split(/\r?\n/).map((line) => {
    const [title, text, tags, image] = line.split("|").map((part) => part?.trim() || "");
    return { title, text, tags: tags ? lines(tags) : [], image };
  }).filter((item) => item.title || item.text || item.image);
}

function featureCardsToText(cards = []) {
  return cards.map((item) => [item.title, item.text, (item.tags || []).join(", "), item.image].map((value) => value || "").join("|")).join("\n");
}

function statCardsFromText(value) {
  return String(value || "").split(/\r?\n/).map((line) => {
    const [value, label, image] = line.split("|").map((part) => part?.trim() || "");
    return { value, label, image };
  }).filter((item) => item.value || item.label || item.image);
}

function statCardsToText(cards = []) {
  return cards.map((item) => [item.value, item.label, item.image].map((value) => value || "").join("|")).join("\n");
}

function appendTextLine(value, line) {
  return [String(value || "").trimEnd(), line].filter(Boolean).join("\n");
}

function compactImages(images = []) {
  return images.map((image) => String(image || "").trim()).filter(Boolean);
}

function compactCollections(collections = []) {
  return collections.map((item) => ({
    tag: String(item.tag || "").trim(),
    name: String(item.name || "").trim(),
    title: String(item.title || "").trim(),
    text: String(item.text || "").trim(),
    price: String(item.price || "").trim(),
    oldPrice: String(item.oldPrice || "").trim(),
    image: String(item.image || "").trim(),
  })).filter((item) => item.name || item.title || item.image);
}

function compactFeatureCards(cards = []) {
  return cards.map((item) => ({
    title: String(item.title || "").trim(),
    text: String(item.text || "").trim(),
    tags: Array.isArray(item.tags) ? item.tags.map((tag) => String(tag || "").trim()).filter(Boolean) : lines(item.tags),
    image: String(item.image || "").trim(),
  })).filter((item) => item.title || item.text || item.image);
}

function compactStatCards(cards = []) {
  return cards.map((item) => ({
    value: String(item.value || "").trim(),
    label: String(item.label || "").trim(),
    image: String(item.image || "").trim(),
  })).filter((item) => item.value || item.label || item.image);
}

function compactReviewItems(items = []) {
  return items.map((item) => ({
    rating: String(item.rating || "").trim(),
    summary: String(item.summary || "").trim(),
    quote: String(item.quote || "").trim(),
    name: String(item.name || "").trim(),
    role: String(item.role || "").trim(),
    image: String(item.image || "").trim(),
  })).filter((item) => item.quote || item.name || item.image);
}

async function request(path, token, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "Request failed");
  return payload;
}

export default function AdminDashboard() {
  const [token, setToken] = useState(() => localStorage.getItem("ew-admin-token") || "");
  const [password, setPassword] = useState("");
  const [active, setActive] = useState("Overview");
  const [data, setData] = useState({ content: { settings: {}, heroSlides: [] }, products: [], blogs: [], orders: [] });
  const [message, setMessage] = useState("");
  const [productForm, setProductForm] = useState(blankProduct);
  const [importPreview, setImportPreview] = useState(null);
  const [importBusy, setImportBusy] = useState(false);
  const [blogForm, setBlogForm] = useState(blankBlog);
  const [settings, setSettings] = useState({});
  const [pageHeroes, setPageHeroes] = useState({});
  const [sections, setSections] = useState({});
  const [collections, setCollections] = useState([]);
  const [featureCards, setFeatureCards] = useState([]);
  const [reviewItems, setReviewItems] = useState([]);
  const [statCards, setStatCards] = useState([]);
  const [avatarImages, setAvatarImages] = useState([]);
  const [brandImages, setBrandImages] = useState([]);
  const [socialImages, setSocialImages] = useState([]);
  const [heroSlides, setHeroSlides] = useState([]);
  const [editorSection, setEditorSection] = useState("homeHero");
  const [previewMode, setPreviewMode] = useState("desktop");
  const [previewKey, setPreviewKey] = useState(0);
  const [uploadingField, setUploadingField] = useState("");

  async function load() {
    if (!token) return;
    try {
      const payload = await request("/api/admin/dashboard", token);
      setData(payload);
      setSettings(payload.content?.settings || {});
      setPageHeroes(payload.content?.pageHeroes || {});
      setSections(payload.content?.sections || {});
      setCollections(payload.content?.collections || []);
      setFeatureCards(payload.content?.featureCards || []);
      setReviewItems(payload.content?.reviewItems || []);
      setStatCards(payload.content?.statCards || []);
      setAvatarImages(payload.content?.avatarImages || []);
      setBrandImages(payload.content?.brandImages || []);
      setSocialImages(payload.content?.socialImages || []);
      setHeroSlides(payload.content?.heroSlides || []);
      setMessage("");
    } catch (error) {
      setMessage(error.message);
    }
  }

  useEffect(() => {
    load();
  }, [token]);

  async function login(event) {
    event.preventDefault();
    try {
      const payload = await request("/api/admin/login", "", { method: "POST", body: JSON.stringify({ password }) });
      localStorage.setItem("ew-admin-token", payload.token);
      setToken(payload.token);
      setPassword("");
    } catch (error) {
      setMessage(error.message);
    }
  }

  function uploadImage(file, field, applyUrl) {
    if (!file) return;
    return withLoading("Uploading photo…", () => uploadImageAction(file, field, applyUrl));
  }
  async function uploadImageAction(file, field, applyUrl) {
    if (!file) return;
    setUploadingField(field);
    try {
      setMessage("Uploading photo — please wait...");
      updateLoadingMessage("Preparing photo…");
      const photo = await prepareUpload(file);
      updateLoadingMessage("Uploading photo…");
      const payload = await sendPreparedImage(photo, file.name, token);
      applyUrl(payload.url);
      setMessage("Image uploaded");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setUploadingField("");
    }
  }

  async function readSizeChartFile(file) {
    if (!file) return;
    try {
      if (!/\.xlsx$/i.test(file.name)) throw new Error("Choose the size chart as an Excel .xlsx file.");
      const { readSheet } = await import("read-excel-file/universal");
      const sizeChartTable = parseSizeChart(await readSheet(await file.arrayBuffer()));
      setProductForm((current) => ({ ...current, sizeChartTable }));
      setMessage("Size chart loaded — save the listing to publish it.");
    } catch (error) {
      setMessage(error.message);
    }
  }

  function readProductFile(file) {
    if (!file) return;
    return withLoading("Reading Excel file…", () => readProductFileAction(file));
  }
  async function readProductFileAction(file) {
    if (!file) return;
    setImportBusy(true);
    setImportPreview(null);
    try {
      if (!/\.xlsx$/i.test(file.name)) throw new Error("Choose an Excel .xlsx file. In Google Sheets use File > Download > Microsoft Excel (.xlsx).");
      if (file.size > 5 * 1024 * 1024) throw new Error("Excel file must be smaller than 5 MB.");
      const { readSheet } = await import("read-excel-file/universal");
      const rows = await readSheet(await file.arrayBuffer(), "Products");
      const result = prepareProductImport(rows, data.products);
      setImportPreview({ ...result, rows, fileName: file.name });
    } catch (error) { setMessage(error.message); }
    finally { setImportBusy(false); }
  }

  function importProducts() {
    return withLoading("Importing products…", importProductsAction);
  }
  async function importProductsAction() {
    if (!importPreview || importPreview.errors.length || importBusy) return;
    setImportBusy(true);
    try {
      const result = await request("/api/admin/products/import", token, { method: "POST", body: JSON.stringify({ rows: importPreview.rows }) });
      setImportPreview(null);
      await load();
      setMessage(`${result.imported} products imported. Click Edit on each product to add its photos.`);
    } catch (error) { setMessage(error.message); }
    finally { setImportBusy(false); }
  }

  function saveProduct(event) {
    event.preventDefault();
    return withLoading(productForm.id ? "Updating product…" : "Adding product…", () => saveProductAction(event));
  }
  async function saveProductAction(event) {
    event.preventDefault();
    try {
      const { mediaText, tagsText, unstitchPricing, stitchPricing, ...cleanForm } = productForm;
      const existing = data.products.find((item) => item.id === productForm.id);
      const original = existing ? productToForm(existing) : null;
      const body = {
        ...cleanForm,
        slug: productForm.slug || slugify(productForm.name),
        media: lines(mediaText),
        tags: lines(tagsText),
        variants: productForm.variants || [],
      };
      for (const [key, pricing] of Object.entries({ unstitchPricing, stitchPricing })) {
        if (!original || Number(pricing.price) !== Number(original[key].price) || Number(pricing.regularPrice) !== Number(original[key].regularPrice)) body[key] = pricing;
      }
      if (!original) {
        body.price = stitchPricing.price;
        body.oldPrice = stitchPricing.regularPrice;
      }
      const url = productForm.id ? `/api/admin/products/${productForm.id}` : "/api/admin/products";
      await request(url, token, { method: productForm.id ? "PUT" : "POST", body: JSON.stringify(body) });
      setProductForm(blankProduct);
      await load();
    } catch (error) {
      setMessage(error.message);
    }
  }

  function saveBlog(event) {
    event.preventDefault();
    return withLoading(blogForm.id ? "Updating blog…" : "Adding blog…", () => saveBlogAction(event));
  }
  async function saveBlogAction(event) {
    event.preventDefault();
    try {
      const body = { ...blogForm, slug: blogForm.slug || slugify(blogForm.title) };
      const url = blogForm.id ? `/api/admin/blogs/${blogForm.id}` : "/api/admin/blogs";
      await request(url, token, { method: blogForm.id ? "PUT" : "POST", body: JSON.stringify(body) });
      setBlogForm(blankBlog);
      await load();
    } catch (error) {
      setMessage(error.message);
    }
  }

  function saveContent(event) {
    event?.preventDefault();
    return withLoading("Saving website changes…", () => saveContentAction(event));
  }
  async function saveContentAction(event) {
    event?.preventDefault();
    try {
      await request("/api/admin/content", token, {
        method: "PUT",
        body: JSON.stringify({
          ...data.content,
          settings,
          pageHeroes,
          sections,
          heroSlides: compactHeroSlides(heroSlides),
          featureCards: compactFeatureCards(featureCards),
          reviewItems: compactReviewItems(reviewItems),
          statCards: compactStatCards(statCards),
          avatarImages: compactImages(avatarImages),
          brandImages: compactImages(brandImages),
          collections: compactCollections(collections),
          socialImages: compactImages(socialImages),
        }),
      });
      setPreviewKey((key) => key + 1);
      await load();
    } catch (error) {
      setMessage(error.message);
    }
  }

  function updatePageHero(key, field, value) {
    setPageHeroes((current) => ({ ...current, [key]: { ...(current[key] || {}), [field]: value } }));
  }

  function updateSection(key, field, value) {
    setSections((current) => ({ ...current, [key]: { ...(current[key] || {}), [field]: value } }));
  }

  function updateListItem(setter, index, field, value) {
    setter((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [field]: value } : item));
  }

  function updateImageItem(setter, index, value) {
    setter((current) => current.map((item, itemIndex) => itemIndex === index ? value : item));
  }

  function removeListItem(setter, index) {
    setter((current) => current.filter((_, itemIndex) => itemIndex !== index));
  }

  function addListItem(setter, item) {
    setter((current) => [...current, item]);
  }

  function remove(kind, id) {
    const label = ({ products: "product", blogs: "blog", orders: "order" })[kind] || "item";
    return withLoading(`Deleting ${label}…`, () => removeAction(kind, id));
  }
  async function removeAction(kind, id) {
    try {
      await request(`/api/admin/${kind}/${id}`, token, { method: "DELETE" });
      await load();
    } catch (error) {
      setMessage(error.message);
    }
  }

  function removeOrder(order) {
    const label = order.orderNo || order.id;
    if (!window.confirm(`Permanently remove order ${label}? This cannot be undone. The order will also be removed from customer order history and dashboard totals.`)) return;
    return remove("orders", order.id);
  }

  function updateOrder(order, updates) {
    return withLoading("Updating order…", () => updateOrderAction(order, updates));
  }
  async function updateOrderAction(order, updates) {
    try {
      await request(`/api/admin/orders/${order.id}`, token, { method: "PATCH", body: JSON.stringify(updates) });
      await load();
    } catch (error) {
      setMessage(error.message);
    }
  }

  function heroFields(key) {
    const hero = pageHeroes[key] || {};
    return <>
      {["kicker", "companion", "title", "text"].map(field => field === "text"
        ? <textarea key={field} value={hero[field] || ""} onChange={event => updatePageHero(key, field, event.target.value)} placeholder={field} />
        : <input key={field} value={hero[field] || ""} onChange={event => updatePageHero(key, field, event.target.value)} placeholder={field} />)}
      <p className="hero-upload-hint">Upload separate desktop and mobile banners. Mobile uses the desktop banner until you add a mobile image.</p>
      {["image", "mobileImage"].map(field => <ImageInput key={field} showLabel label={field === "image" ? "Desktop banner" : "Mobile banner"} value={hero[field] || ""} uploading={uploadingField === `hero-${key}-${field}`} onChange={value => updatePageHero(key, field, value)} onUpload={file => uploadImage(file, `hero-${key}-${field}`, url => updatePageHero(key, field, url))} />)}
    </>;
  }

  function sectionFields(key, fields) {
    const section = sections[key] || {};
    return fields.map((field) => (
      ["image", "logo", "poster", "emailIcon", "phoneIcon", "addressIcon"].includes(field)
        ? <ImageInput key={field} label={field} value={section[field] || ""} uploading={uploadingField === `section-${key}-${field}`} onChange={(value) => updateSection(key, field, value)} onUpload={(file) => uploadImage(file, `section-${key}-${field}`, (url) => updateSection(key, field, url))} />
        : ["text", "quote"].includes(field)
        ? <textarea key={field} value={section[field] || ""} onChange={(event) => updateSection(key, field, event.target.value)} placeholder={field} />
        : <input key={field} value={section[field] || ""} onChange={(event) => updateSection(key, field, event.target.value)} placeholder={field} />
    ));
  }

  function uploadAboutVideo(file) {
    if (!file) return;
    return withLoading("Uploading video…", async () => {
      setUploadingField("about-video");
      try {
        const result = await uploadVideoFile(file, token, progress => updateLoadingMessage("Uploading video — " + progress + "%"));
        updateSection("about", "video", result.url);
        setMessage("Video uploaded. Choose Save changes to publish it.");
      } catch (error) { setMessage(error.message || "Video upload failed. Please try again."); }
      finally { setUploadingField(""); }
    });
  }

  function renderSiteEditor() {
    if (editorSection === "offerBar") {
      return (
        <>
          <label className="admin-check"><input type="checkbox" checked={settings.offerEnabled !== false} onChange={(event) => setSettings({ ...settings, offerEnabled: event.target.checked })} /> Show offer bar</label>
          <input value={settings.offerText || ""} onChange={(event) => setSettings({ ...settings, offerText: event.target.value })} placeholder="Offer text" />
        </>
      );
    }
    if (editorSection === "homeHero") {
      return (
        <>
          {["heroKicker", "heroCompanion", "heroTitle", "heroText"].map((field) => (
            field === "heroText" || field === "heroTitle"
              ? <textarea key={field} value={settings[field] || ""} onChange={(event) => setSettings({ ...settings, [field]: event.target.value })} placeholder={field} />
              : <input key={field} value={settings[field] || ""} onChange={(event) => setSettings({ ...settings, [field]: event.target.value })} placeholder={field} />
          ))}
          <SlideEditor
            slides={heroSlides}
            uploadingField={uploadingField}
            onAdd={() => addListItem(setHeroSlides, { label: "Slide", image: "", mobileImage: "" })}
            onRemove={(index) => removeListItem(setHeroSlides, index)}
            onChange={(index, field, value) => updateListItem(setHeroSlides, index, field, value)}
            onUpload={(index, field, file) => uploadImage(file, `hero-slide-${index}-${field}`, (url) => updateListItem(setHeroSlides, index, field, url))}
          />
        </>
      );
    }
    if (editorSection === "homeAbout") return <>
      <div className="about-video-editor" style={{ display: "grid", gap: 10 }}>
        <strong>Background video</strong>
        {sections.about?.video && <video src={sections.about.video} controls muted playsInline preload="metadata" style={{ width: "100%", maxHeight: 180, background: "#111" }} />}
        <label className="upload-picker"><input aria-label="Upload Home about video" type="file" accept="video/mp4,.mp4" disabled={Boolean(uploadingField)} onChange={event => { uploadAboutVideo(event.target.files?.[0]); event.target.value = ""; }} />{uploadingField === "about-video" ? "Uploading video…" : "Upload MP4 video"}</label>
        <small>MP4, up to 64 MB. Plays silently on the homepage. Save changes after upload.</small>
        {sections.about?.video && <button type="button" className="admin-secondary" onClick={() => updateSection("about", "video", "")}>Remove video</button>}
      </div>
      {sectionFields("about", ["logo", "poster", "year", "title", "text"])}
    </>;
    if (editorSection === "newArrivals") return <EditorNote title="New arrivals" text="Products with tag New appear here. Edit them from Listings." />;
    if (editorSection === "bestSellers") return <EditorNote title="Best sellers" text="Products with tag Best seller appear here. Edit them from Listings." />;
    if (editorSection === "aboutHero") return heroFields("about");
    if (editorSection === "aboutTrust") {
      return (
        <>
          {sectionFields("aboutTrust", ["rating", "text"])}
          <ImageListEditor
            title="Avatar images"
            images={avatarImages}
            uploadKey="avatar-images"
            uploadingField={uploadingField}
            onAdd={() => addListItem(setAvatarImages, "")}
            onRemove={(index) => removeListItem(setAvatarImages, index)}
            onChange={(index, value) => updateImageItem(setAvatarImages, index, value)}
            onUpload={(index, file) => uploadImage(file, `avatar-images-${index}`, (url) => updateImageItem(setAvatarImages, index, url))}
          />
          <ImageListEditor
            title="Brand images"
            images={brandImages}
            uploadKey="brand-images"
            uploadingField={uploadingField}
            onAdd={() => addListItem(setBrandImages, "")}
            onRemove={(index) => removeListItem(setBrandImages, index)}
            onChange={(index, value) => updateImageItem(setBrandImages, index, value)}
            onUpload={(index, file) => uploadImage(file, `brand-images-${index}`, (url) => updateImageItem(setBrandImages, index, url))}
          />
        </>
      );
    }
    if (editorSection === "aboutStats") {
      return (
        <>
          {sectionFields("aboutStats", ["kicker", "title"])}
          <StatCardsEditor
            cards={statCards}
            uploadingField={uploadingField}
            onAdd={() => addListItem(setStatCards, { value: "", label: "", image: "" })}
            onRemove={(index) => removeListItem(setStatCards, index)}
            onChange={(index, field, value) => updateListItem(setStatCards, index, field, value)}
            onUpload={(index, file) => uploadImage(file, `stat-card-${index}`, (url) => updateListItem(setStatCards, index, "image", url))}
          />
        </>
      );
    }
    if (editorSection === "shopHero") return heroFields("shop");
    if (editorSection === "shopListings") return <EditorNote title="Shop listings" text="Shop products are controlled from Listings." />;
    if (editorSection === "blogHero") return heroFields("blog");
    if (editorSection === "blogList") return <EditorNote title="Blog list" text="Blog cards are controlled from Blogs." />;
    if (editorSection === "contactHero") return heroFields("contact");
    if (editorSection === "contactInfo") {
      return (
        <>
          {["contactEmail", "contactPhone", "contactAddress"].map((field) => <input key={field} value={settings[field] || ""} onChange={(event) => setSettings({ ...settings, [field]: event.target.value })} placeholder={field} />)}
          {sectionFields("contactInfo", ["emailIcon", "phoneIcon", "addressIcon", "image"])}
        </>
      );
    }
    if (editorSection === "collections") {
      return (
        <CollectionsEditor
          collections={collections}
          uploadingField={uploadingField}
          onAdd={() => addListItem(setCollections, { tag: "New", name: "", title: "", text: "", price: "", oldPrice: "", image: "" })}
          onRemove={(index) => removeListItem(setCollections, index)}
          onChange={(index, field, value) => updateListItem(setCollections, index, field, value)}
          onUpload={(index, file) => uploadImage(file, `collection-${index}`, (url) => updateListItem(setCollections, index, "image", url))}
        />
      );
    }
    if (editorSection === "review") {
      return (
        <>
          {sectionFields("review", ["kicker", "title", "text"])}
          <ReviewItemsEditor
            items={reviewItems}
            uploadingField={uploadingField}
            onAdd={() => addListItem(setReviewItems, { rating: "5.0/5", summary: "", quote: "", name: "", role: "", image: "" })}
            onRemove={(index) => removeListItem(setReviewItems, index)}
            onChange={(index, field, value) => updateListItem(setReviewItems, index, field, value)}
            onUpload={(index, file) => uploadImage(file, `review-item-${index}`, (url) => updateListItem(setReviewItems, index, "image", url))}
          />
        </>
      );
    }
    if (editorSection === "features") {
      return (
        <>
          {sectionFields("features", ["kicker", "title", "text"])}
          <FeatureCardsEditor
            cards={featureCards}
            uploadingField={uploadingField}
            onAdd={() => addListItem(setFeatureCards, { title: "", text: "", tags: [], image: "" })}
            onRemove={(index) => removeListItem(setFeatureCards, index)}
            onChange={(index, field, value) => updateListItem(setFeatureCards, index, field, value)}
            onUpload={(index, file) => uploadImage(file, `feature-card-${index}`, (url) => updateListItem(setFeatureCards, index, "image", url))}
          />
        </>
      );
    }
    if (editorSection === "homeBlog") return sectionFields("blogList", ["kicker", "title"]);
    if (editorSection === "social") {
      return (
        <>
          {sectionFields("social", ["kicker", "title", "text"])}
          <ImageListEditor
            title="Social images"
            images={socialImages}
            uploadKey="social-images"
            uploadingField={uploadingField}
            onAdd={() => addListItem(setSocialImages, "")}
            onRemove={(index) => removeListItem(setSocialImages, index)}
            onChange={(index, value) => updateImageItem(setSocialImages, index, value)}
            onUpload={(index, file) => uploadImage(file, `social-images-${index}`, (url) => updateImageItem(setSocialImages, index, url))}
          />
        </>
      );
    }
    return ["brandName", "logoUrl", "faviconUrl", "footerText", "contactEmail", "contactPhone", "contactAddress"].map((field) => (
      ["logoUrl", "faviconUrl"].includes(field)
        ? <ImageInput key={field} label={field} value={settings[field] || ""} uploading={uploadingField === `settings-${field}`} onChange={(value) => setSettings({ ...settings, [field]: value })} onUpload={(file) => uploadImage(file, `settings-${field}`, (url) => setSettings((current) => ({ ...current, [field]: url })))} />
        : field === "footerText"
        ? <textarea key={field} value={settings[field] || ""} onChange={(event) => setSettings({ ...settings, [field]: event.target.value })} placeholder={field} />
        : <input key={field} value={settings[field] || ""} onChange={(event) => setSettings({ ...settings, [field]: event.target.value })} placeholder={field} />
    ));
  }

  if (!token) {
    return (
      <main className="admin-login">
        <form onSubmit={login}>
          <img src="/assets/easternwestern-logo.png" alt="" />
          <h1>EasternWestern Admin</h1>
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Admin password" />
          <button type="submit">Login</button>
          {message && <p>{message}</p>}
        </form>
      </main>
    );
  }

  const revenueOrders = deliveredOrders(data.orders);
  const revenue = orderRevenue(revenueOrders);
  const weeklyRevenue = weeklyRevenueRows(revenueOrders);
  const weeklyRevenueTotal = weeklyRevenue.reduce((sum, row) => sum + row.value, 0);
  const maxWeeklyRevenue = Math.max(...weeklyRevenue.map((row) => row.value), 1);
  const orderStatusRows = chartRows(countBy(data.orders, (order) => order.status || "pending"));
  const categoryRows = chartRows(countBy(data.products, (product) => product.category || "Uncategorized"));
  const maxCategoryCount = Math.max(...categoryRows.map(([, count]) => count), 1);
  const stockRows = data.products
    .slice()
    .sort((a, b) => Number(b.stock || 0) - Number(a.stock || 0))
    .slice(0, 5);
  const maxStock = Math.max(...stockRows.map((product) => Number(product.stock || 0)), 1);
  const selectedEditor = siteEditorSections.find((section) => section.id === editorSection) || siteEditorSections[0];
  const previewSrc = `${selectedEditor.page}?preview=${previewKey}#${selectedEditor.hash}`;

  return (
    <main className="admin-shell">
      <aside className="admin-sidebar">
        <a className="admin-brand" href="/"><img src="/assets/easternwestern-logo.png" alt="" /><span>EasternWestern</span></a>
        {tabs.map((tab) => <button className={active === tab ? "active" : ""} onClick={() => setActive(tab)} key={tab}><AdminIcon name={tab} /><span>{tab}</span></button>)}
        <button onClick={() => { localStorage.removeItem("ew-admin-token"); setToken(""); }}><AdminIcon name="Logout" /><span>Logout</span></button>
      </aside>

      <section className="admin-main">
        <header><div><small>Admin dashboard</small><h1>{active}</h1></div><a href="/">View site</a></header>
        {message && <p className="admin-message">{message}</p>}

        {active === "Overview" && (
          <>
            <div className="admin-cards">
              <article><span>Listings</span><b>{data.products.length}</b></article>
              <article><span>Blogs</span><b>{data.blogs.length}</b></article>
              <article><span>Orders</span><b>{data.orders.length}</b></article>
              <article><span>Delivered revenue</span><b>{formatPKR(revenue)}</b></article>
            </div>
            <div className="overview-charts">
              <article className="chart-card chart-wide">
                <div className="chart-head"><div><span>Sales graph</span><h3>Delivered revenue this week</h3></div><b>{formatPKR(weeklyRevenueTotal)}</b></div>
                <div className="bar-chart">
                  {weeklyRevenue.map((row) => <div className="bar-column" key={row.label}><i style={{ height: `${Math.max(8, (row.value / maxWeeklyRevenue) * 100)}%` }} /><span>{row.label}</span></div>)}
                </div>
              </article>
              <article className="chart-card">
                <div className="chart-head"><div><span>Orders</span><h3>Status chart</h3></div><b>{data.orders.length}</b></div>
                <div className="donut-wrap">
                  <div className="donut-chart" style={{ background: donutGradient(orderStatusRows, data.orders.length) }}><span>{data.orders.length}</span></div>
                  <div className="chart-legend">{orderStatusRows.length ? orderStatusRows.map(([label, count]) => <p key={label}><i />{label}<b>{count}</b></p>) : <p><i />No orders<b>0</b></p>}</div>
                </div>
              </article>
              <article className="chart-card">
                <div className="chart-head"><div><span>Listings</span><h3>Category chart</h3></div><b>{data.products.length}</b></div>
                <div className="horizontal-bars">
                  {categoryRows.map(([label, count]) => <div key={label}><p><span>{label}</span><b>{count}</b></p><i><em style={{ width: `${(count / maxCategoryCount) * 100}%` }} /></i></div>)}
                </div>
              </article>
              <article className="chart-card chart-wide">
                <div className="chart-head"><div><span>Inventory</span><h3>Top stock products</h3></div><b>{stockRows.reduce((sum, item) => sum + Number(item.stock || 0), 0)}</b></div>
                <div className="stock-bars">
                  {stockRows.map((product) => <div key={product.id || product.slug}><span>{product.name}</span><i><em style={{ width: `${(Number(product.stock || 0) / maxStock) * 100}%` }} /></i><b>{product.stock || 0}</b></div>)}
                </div>
              </article>
            </div>
          </>
        )}

        {active === "Listings" && (
          <AdminPanel title={productForm.id ? "Edit listing" : "Add listing"}>
            <div className="listing-import">
              <div><strong>Add products from Excel</strong><p>Sheet mein details bharein. Photos baad mein har product ke Edit se add karein.</p></div>
              <a className="admin-secondary" href="/product-import-template.xlsx" download>Download Excel template</a>
              <a className="admin-secondary" href="https://docs.google.com/spreadsheets/d/1JVCxI6MasbdAK7O52MphWbVZM7U1hYdTDJY5VvOkEQI/edit" target="_blank" rel="noreferrer">Open Google Sheet</a>
              <label className="admin-secondary import-picker">{importBusy ? "Please wait..." : "Import Excel"}<input aria-label="Import Excel file" type="file" accept=".xlsx" disabled={importBusy || Boolean(uploadingField)} onChange={(event) => { readProductFile(event.target.files?.[0]); event.target.value = ""; }} /></label>
            </div>
            {importPreview && <section className="import-preview" aria-label="Excel import preview">
              <h3>{importPreview.fileName}: {importPreview.products.length} products</h3>
              {importPreview.errors.length ? <div role="alert"><strong>Fix these rows, then choose the file again:</strong><ul>{importPreview.errors.slice(0, 20).map((error, i) => <li key={i}>{error}</li>)}</ul></div> : <><p>Ready to import. Existing products will stay as they are. Photos can be added through Edit.</p><ul>{importPreview.products.slice(0, 5).map(product => <li key={product.sku}>{product.sku} — {product.name} — {product.price} — {product.stock} pieces — {product.status}</li>)}</ul>{importPreview.products.length > 5 && <p>And {importPreview.products.length - 5} more products.</p>}</>}
              <div className="import-actions"><button type="button" disabled={importBusy || importPreview.errors.length > 0} onClick={importProducts}>{importBusy ? "Importing..." : `Import ${importPreview.products.length} products`}</button><button className="admin-secondary" type="button" disabled={importBusy} onClick={() => setImportPreview(null)}>Cancel</button></div>
            </section>}
            <form className="admin-form listing-form" onSubmit={saveProduct}>
              <fieldset className="listing-section">
                <legend>Product details</legend>
                <ProductVisibilityField field="productName" label="Product name / Naam" productForm={productForm} setProductForm={setProductForm}><input required value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} placeholder="e.g. Embroidered 3-Piece Suit" /></ProductVisibilityField>
                <ProductVisibilityField field="productCode" label="Product code (optional)" productForm={productForm} setProductForm={setProductForm}><input value={productForm.sku || ""} onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })} placeholder="e.g. EW-001" /></ProductVisibilityField>
                <ProductVisibilityField field="category" label="Category / Kis qisam ka product?" productForm={productForm} setProductForm={setProductForm}><select value={productForm.category} onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}>{productCategories.map((x) => <option key={x} value={x}>{({ "UNSTITCHED NEW IN": "Unstitched", "READY TO WEAR": "Ready to Wear", "FABRIC NEW IN": "Fabric" })[x] || x}</option>)}</select></ProductVisibilityField>
                <ProductVisibilityField field="productType" label="Product type / Print ya Embroidered?" productForm={productForm} setProductForm={setProductForm}><select value={productSubcategory(productForm)} onChange={(e) => setProductForm({ ...productForm, subcategory: e.target.value })}>{productSubcategories.map((x) => <option key={x}>{x}</option>)}</select></ProductVisibilityField>
                {[["unstitchPricing", "Unstitch"], ["stitchPricing", "Stitch"]].flatMap(([key, label]) =>
                  [["regularPrice", "regular price"], ["price", "offer price"]].map(([field, title]) => {
                    const visibilityField = `${key === "stitchPricing" ? "stitched" : "unstitched"}${field === "regularPrice" ? "RegularPrice" : "OfferPrice"}`;
                    return <ProductVisibilityField key={key + field} field={visibilityField} label={label + " " + title + " (PKR)"} productForm={productForm} setProductForm={setProductForm}>
                      <input type="number" min={field === "price" ? "0.01" : "0"} step="0.01" required={field === "price"}
                        value={productForm[key]?.[field] ?? ""}
                        onChange={(event) => {
                          const value = event.target.value;
                          setProductForm((current) => ({
                            ...current,
                            [key]: { price: "", regularPrice: "", ...current[key], [field]: value },
                          }));
                        }} />
                    </ProductVisibilityField>;
                  })
                )}
                <ProductVisibilityField field="availablePieces" label="Available pieces / Kitne pieces hain?" productForm={productForm} setProductForm={setProductForm}><input type="number" min="0" value={productForm.stock} onChange={(e) => setProductForm({ ...productForm, stock: e.target.value })} /></ProductVisibilityField>
                <ProductVisibilityField field="productDetails" label="Product details / Kya shamil hai?" wide productForm={productForm} setProductForm={setProductForm}><textarea rows="3" value={productForm.description} onChange={(e) => setProductForm({ ...productForm, description: e.target.value })} placeholder="e.g. Khaddar 3-piece suit: shirt, trouser aur dupatta. Embroidered front." /></ProductVisibilityField>
              </fieldset>
              <fieldset className="listing-section">
                <legend>Article detail information (optional)</legend>
                <div className="listing-visibility-pair"><span>Article detail information</span><ProductVisibilityControl field="articleDetailInformation" label="Article detail information" productForm={productForm} setProductForm={setProductForm} /></div>
                {[['fabric', 'Fabric / Kapra', 'articleFabric'], ['shippingTime', 'Shipping time / Delivery ka waqt', 'shippingTime'], ['care', 'Care instructions / Dhulai ki hidayat', 'careInstructions'], ['sizeChart', 'Size chart / Naap', 'sizeChartText']].map(([field, label, visibilityField]) => <ProductVisibilityField key={field} field={visibilityField} label={label} wide={field === 'care' || field === 'sizeChart'} productForm={productForm} setProductForm={setProductForm}><textarea rows="2" value={productForm[field] || ""} onChange={(e) => setProductForm({ ...productForm, [field]: e.target.value })} placeholder="Optional - khaali ho to site par nahi dikhega" /></ProductVisibilityField>)}
              </fieldset>
              <fieldset className="listing-section">
                <legend>Product photos</legend>
                <div className="listing-photo listing-size-chart"><span>Size chart (Excel)<small>Upload the Eastern Western size chart .xlsx — shown as a table from the "Size chart" button</small></span>
                  {productForm.sizeChartTable?.sections?.length ? <p>{productForm.sizeChartTable.sections.map((section) => `${section.title} (${section.rows.length} rows)`).join(" · ")} <button type="button" onClick={() => setProductForm({ ...productForm, sizeChartTable: null })}>Remove</button></p> : <p>No size chart table yet.</p>}
                  <input type="file" accept=".xlsx" aria-label="Upload size chart Excel file" onChange={(event) => { readSizeChartFile(event.target.files?.[0]); event.target.value = ""; }} />
                  <ProductVisibilityControl field="sizeChartExcel" label="Size chart Excel file" productForm={productForm} setProductForm={setProductForm} />
                </div>
                <div className="listing-photo"><span>Size chart image<small>Shown from the "Size chart" button on the product page</small></span><ImageInput label="Size chart image" value={productForm.sizeChartImage || ""} uploading={uploadingField === "product-size-chart"} onChange={(value) => setProductForm({ ...productForm, sizeChartImage: value })} onUpload={(file) => uploadImage(file, "product-size-chart", (url) => setProductForm((current) => ({ ...current, sizeChartImage: url })))} /><ProductVisibilityControl field="sizeChartImage" label="Size chart image" productForm={productForm} setProductForm={setProductForm} /></div>
                <div className="listing-photo"><span>Main photo</span><ImageInput label="Main photo" value={productForm.image || ""} uploading={uploadingField === "product-image"} onChange={(value) => setProductForm({ ...productForm, image: value })} onUpload={(file) => uploadImage(file, "product-image", (url) => setProductForm((current) => ({ ...current, image: url })))} /><ProductVisibilityControl field="mainPhoto" label="Main photo" productForm={productForm} setProductForm={setProductForm} /></div>
                <div className="listing-photo"><span>Second photo <small>Shown when the mouse moves over the product</small></span><ImageInput label="Second photo" value={productForm.hoverImage || ""} uploading={uploadingField === "product-hover"} onChange={(value) => setProductForm({ ...productForm, hoverImage: value })} onUpload={(file) => uploadImage(file, "product-hover", (url) => setProductForm((current) => ({ ...current, hoverImage: url })))} /><ProductVisibilityControl field="secondPhoto" label="Second photo" productForm={productForm} setProductForm={setProductForm} /></div>
                {[0, 1, 2, 3].map((index) => (
                  <div className="listing-photo" key={index}><span>Extra photo {index + 3}<small>Shown inside the product gallery</small></span><ImageInput label={`Photo ${index + 3}`} value={String(productForm.mediaText || "").split("\n")[index] || ""} uploading={uploadingField === `product-extra-${index}`} onChange={(value) => setProductForm((current) => { const extra = String(current.mediaText || "").split("\n"); extra[index] = value; return { ...current, mediaText: extra.join("\n") }; })} onUpload={(file) => uploadImage(file, `product-extra-${index}`, (url) => setProductForm((current) => { const extra = String(current.mediaText || "").split("\n"); extra[index] = url; return { ...current, mediaText: extra.join("\n") }; }))} /><ProductVisibilityControl field="extraPhotos" label="Extra photos" productForm={productForm} setProductForm={setProductForm} /></div>
                ))}
              </fieldset>
              <fieldset className="listing-section listing-options">
                <legend>Sizes, colours and fabric (optional)</legend>
                <p className="listing-help">Har size aur colour ke liye alag option add karein. Size nahi hai to Unstitched ya Free Size likhein.</p>
                {(productForm.variants || []).map((variant, index) => (
                  <div className="listing-variant" key={index}>
                    <div className="listing-variant-head"><strong>Option {index + 1}</strong><button className="admin-secondary" type="button" disabled={Boolean(uploadingField)} onClick={() => setProductForm((current) => ({ ...current, variants: current.variants.filter((_, i) => i !== index) }))}>Remove option</button></div>
                    {[["size", "Size", "e.g. S, M, L or Unstitched", "size"], ["color", "Colour / Rang", "e.g. Maroon", "colour"], ["material", "Fabric / Kapra", "e.g. Khaddar", "fabric"], ["sku", "Option code (optional)", "e.g. EW-001-M", "optionCode"], ["price", "Option price", "e.g. PKR 5,500", "optionPrice"], ["stock", "Available pieces", "e.g. 5", "stock"]].map(([field, label, example, visibilityField]) => (
                      <VariantVisibilityField key={field} field={visibilityField} label={label} variant={variant} index={index} setProductForm={setProductForm}><input type={field === "stock" ? "number" : "text"} min={field === "stock" ? "0" : undefined} value={variant[field] ?? ""} placeholder={example} onChange={(e) => setProductForm((current) => ({ ...current, variants: current.variants.map((item, i) => i === index ? { ...item, [field]: e.target.value } : item) }))} /></VariantVisibilityField>
                    ))}
                    <div className="listing-photo"><span>Photo for this option (optional)</span><ImageInput label={`Option ${index + 1} photo`} value={variant.image || ""} uploading={uploadingField === `product-variant-${index}`} onChange={(value) => setProductForm((current) => ({ ...current, variants: current.variants.map((item, i) => i === index ? { ...item, image: value } : item) }))} onUpload={(file) => uploadImage(file, `product-variant-${index}`, (url) => setProductForm((current) => ({ ...current, variants: current.variants.map((item, i) => i === index ? { ...item, image: url } : item) })))} /><VariantVisibilityControl field="optionPhoto" label="Option photo" variant={variant} index={index} setProductForm={setProductForm} /></div>
                  </div>
                ))}
                <button className="admin-secondary" type="button" disabled={Boolean(uploadingField)} onClick={() => setProductForm((current) => ({ ...current, variants: [...(current.variants || []), { size: "", color: "", material: "", sku: "", price: "", stock: 0, image: "", visibility: normalizeVariantVisibility() }] }))}>+ Add size / colour option</button>
              </fieldset>
              <fieldset className="listing-section">
                <legend>Website display</legend>
                <div className="listing-labels"><span>Labels on the product photo</span><div className="listing-visibility-pair"><label><input type="checkbox" checked={Boolean(productForm.isNew)} onChange={(e) => setProductForm({ ...productForm, isNew: e.target.checked })} /> New label</label><ProductVisibilityControl field="newLabel" label="New label" productForm={productForm} setProductForm={setProductForm} /></div><div className="listing-visibility-pair"><label><input type="checkbox" checked={Boolean(productForm.bestSeller)} onChange={(e) => setProductForm({ ...productForm, bestSeller: e.target.checked })} /> Best seller label</label><ProductVisibilityControl field="bestSellerLabel" label="Best seller label" productForm={productForm} setProductForm={setProductForm} /></div></div>
                <ProductVisibilityField field="showOnWebsite" label="Show on website?" productForm={productForm} setProductForm={setProductForm}><select value={productForm.status} onChange={(e) => setProductForm({ ...productForm, status: e.target.value })}><option value="published">Yes — show now</option><option value="draft">Not yet — save as draft</option></select></ProductVisibilityField>
                <div className="listing-visibility-pair"><label className="listing-featured"><input type="checkbox" checked={Boolean(productForm.featured)} onChange={(e) => setProductForm({ ...productForm, featured: e.target.checked })} /> Featured</label><ProductVisibilityControl field="featured" label="Featured" productForm={productForm} setProductForm={setProductForm} /></div>
              </fieldset>
              <details className="listing-advanced"><summary>Extra settings (optional)</summary><div className="listing-section listing-section-visibility">
                <ProductVisibilityField field="websiteLinkName" label="Website link name" productForm={productForm} setProductForm={setProductForm}><input value={productForm.slug || ""} onChange={(e) => setProductForm({ ...productForm, slug: e.target.value })} placeholder="Leave blank — made from product name" /></ProductVisibilityField>
                <ProductVisibilityField field="displayOrder" label="Display order" productForm={productForm} setProductForm={setProductForm}><input type="number" value={productForm.sortOrder} onChange={(e) => setProductForm({ ...productForm, sortOrder: e.target.value })} placeholder="Smaller number appears first" /></ProductVisibilityField>
                <ProductVisibilityField field="searchWords" label="Search words (optional)" productForm={productForm} setProductForm={setProductForm}><input value={productForm.tagsText || ""} onChange={(e) => setProductForm({ ...productForm, tagsText: e.target.value })} placeholder="e.g. winter, embroidered, khaddar" /></ProductVisibilityField>
              </div></details>
              <button className="listing-save" disabled={Boolean(uploadingField)}>{productForm.id ? "Save product changes" : "Add product"}</button>
            </form>
            <div className="listing-list-head">
              <h3>Product list</h3>
              <span>{data.products.length} items</span>
            </div>
            <AdminTable rows={data.products} fields={["image", "name", "price", "category", "status"]} onEdit={(row) => setProductForm(productToForm(row))} onDelete={(id) => remove("products", id)} />
          </AdminPanel>
        )}

        {active === "Site Editor" && (
          <AdminPanel title="Site editor">
            <div className="site-editor">
              <nav className="editor-list">
                {siteEditorSections.map((section) => <button type="button" className={editorSection === section.id ? "active" : ""} onClick={() => setEditorSection(section.id)} key={section.id}><SectionIcon id={section.id} /><span>{section.label}</span></button>)}
              </nav>
              <div className={`editor-preview editor-preview-${previewMode}`}>
                <div className="editor-preview-bar">
                  <b>{selectedEditor.label}</b>
                  <div>{["desktop", "tablet", "mobile"].map((mode) => <button type="button" className={previewMode === mode ? "active" : ""} onClick={() => setPreviewMode(mode)} key={mode}>{mode}</button>)}</div>
                </div>
                <iframe key={`${previewKey}-${editorSection}-${previewMode}`} src={previewSrc} title="Site preview" />
              </div>
              <aside className="editor-drawer" key={editorSection}>
                <form className="admin-form editor-inspector" onSubmit={saveContent}>
                  <div className="editor-drawer-head">
                    <SectionIcon id={selectedEditor.id} />
                    <h3>{selectedEditor.label}</h3>
                  </div>
                  {renderSiteEditor()}
                  <button>Save changes</button>
                </form>
              </aside>
            </div>
          </AdminPanel>
        )}

        {active === "Blogs" && (
          <AdminPanel title={blogForm.id ? "Edit blog" : "Add blog"}>
            <form className="admin-form" onSubmit={saveBlog}>
              {["title", "slug", "category", "readTime", "date"].map((field) => <input key={field} value={blogForm[field] || ""} onChange={(event) => setBlogForm({ ...blogForm, [field]: event.target.value })} placeholder={field} />)}
              <ImageInput label="image" value={blogForm.image || ""} uploading={uploadingField === "blog-image"} onChange={(value) => setBlogForm({ ...blogForm, image: value })} onUpload={(file) => uploadImage(file, "blog-image", (url) => setBlogForm((current) => ({ ...current, image: url })))} />
              <select value={blogForm.status} onChange={(event) => setBlogForm({ ...blogForm, status: event.target.value })}>{["published", "draft"].map((x) => <option key={x}>{x}</option>)}</select>
              <textarea value={blogForm.excerpt} onChange={(event) => setBlogForm({ ...blogForm, excerpt: event.target.value })} placeholder="excerpt" />
              <textarea value={blogForm.body} onChange={(event) => setBlogForm({ ...blogForm, body: event.target.value })} placeholder="body" />
              <button>{blogForm.id ? "Update blog" : "Add blog"}</button>
            </form>
            <AdminTable rows={data.blogs} fields={["title", "category", "status", "date"]} onEdit={setBlogForm} onDelete={(id) => remove("blogs", id)} />
          </AdminPanel>
        )}

        {active === "Orders" && (
          <AdminPanel title="Orders">
            <div className="admin-orders">
              {data.orders.length ? data.orders.map((order) => (
                <article key={order.id}>
                  <div className="order-main">
                    <b>{order.orderNo}</b>
                    <span>{order.customer?.name} - {order.customer?.phone}</span>
                    <small>{order.customer?.email}</small>
                    <small>{order.customer?.address}</small>
                    <small>{order.items?.map((item) => `${item.name}${item.stitching || item.size || item.color ? ` (${[item.stitching, item.size, item.color].filter(Boolean).join(" / ")})` : ""} x${item.qty}`).join(", ")}</small>
                  </div>
                  <div className="order-payment">
                    <b>{formatPKR(order.subtotal)}</b>
                    <span>{order.paymentMethod || "Cash on Delivery"}</span>
                    <span>{order.items?.length || 0} items</span>
                    {order.paymentProofUrl && <a href={order.paymentProofUrl} target="_blank" rel="noreferrer"><img src={order.paymentProofUrl} alt="Payment proof" /></a>}
                  </div>
                  <div className="order-controls">
                    <select value={order.status || "pending"} onChange={(event) => updateOrder(order, { status: event.target.value })}>{["pending", "confirmed", "shipped", "out for delivery", "delivered", "cancelled"].map((x) => <option key={x}>{x}</option>)}</select>
                    <select value={order.paymentStatus || "pending"} onChange={(event) => updateOrder(order, { paymentStatus: event.target.value })}>{["cod", "pending", "verified", "rejected", "paid", "unpaid"].map((x) => <option key={x}>{x}</option>)}</select>
                    <input type="number" min="0" defaultValue={order.deliveryDays || ""} onBlur={(event) => updateOrder(order, { deliveryDays: event.target.value })} placeholder="Delivery days" />
                    <textarea defaultValue={order.trackingNote || ""} onBlur={(event) => updateOrder(order, { trackingNote: event.target.value })} placeholder="Tracking note" />
                    {order.estimatedDeliveryDate && <small>Expected: {new Date(order.estimatedDeliveryDate).toLocaleDateString()}</small>}
                    <button type="button" className="order-remove" onClick={() => removeOrder(order)}>Remove order</button>
                  </div>
                </article>
              )) : <p className="admin-empty">No orders yet.</p>}
            </div>
          </AdminPanel>
        )}

        {active === "Settings" && (
          <AdminPanel title="Site settings">
            <form className="admin-form" onSubmit={saveContent}>
              {["brandName", "logoUrl", "faviconUrl", "footerText", "contactEmail", "contactPhone", "contactAddress"].map((field) => (
                ["logoUrl", "faviconUrl"].includes(field)
                  ? <ImageInput key={field} label={field} value={settings[field] || ""} uploading={uploadingField === `settings-${field}`} onChange={(value) => setSettings({ ...settings, [field]: value })} onUpload={(file) => uploadImage(file, `settings-${field}`, (url) => setSettings((current) => ({ ...current, [field]: url })))} />
                  : field === "footerText"
                  ? <textarea key={field} value={settings[field] || ""} onChange={(event) => setSettings({ ...settings, [field]: event.target.value })} placeholder={field} />
                  : <input key={field} value={settings[field] || ""} onChange={(event) => setSettings({ ...settings, [field]: event.target.value })} placeholder={field} />
              ))}
              <button>Save settings</button>
            </form>
          </AdminPanel>
        )}
      </section>
    </main>
  );
}

function AdminPanel({ title, children }) {
  return <div className="admin-panel"><h2>{title}</h2>{children}</div>;
}

function AdminTable({ rows, fields, onEdit, onDelete }) {
  return (
    <div className="admin-table">
      {rows.length ? rows.map((row) => (
        <article key={row.id}>
          {fields.map((field) => field === "image" ? <img className="admin-row-thumb" src={row.image || row.media?.[0] || "/assets/easternwestern-logo.png"} alt="" key={field} /> : <span key={field}>{field === "price" ? formatPKR(row[field]) : row[field]}</span>)}
          <button onClick={() => onEdit(row)}>Edit</button>
          <button onClick={() => onDelete(row.id)}>Delete</button>
        </article>
      )) : <p className="admin-empty">No records yet.</p>}
    </div>
  );
}

function EditorNote({ title, text }) {
  return <div className="editor-note"><h3>{title}</h3><p>{text}</p></div>;
}

function StructuredHead({ title, onAdd, addLabel = "Add item" }) {
  return (
    <div className="structured-head">
      <h3>{title}</h3>
      <button type="button" onClick={onAdd}>{addLabel}</button>
    </div>
  );
}

function SlideEditor({ slides, uploadingField, onAdd, onRemove, onChange, onUpload }) {
  return (
    <div className="structured-editor wide">
      <StructuredHead title="Hero slides" onAdd={onAdd} addLabel="Add slide" /><p className="hero-upload-hint">Each slide has separate desktop and mobile banners. A blank mobile banner uses its desktop image.</p>
      {slides.length ? slides.map((slide, index) => (
        <article className="structured-card" key={`slide-${index}`}>
          <input value={slide.label || ""} onChange={(event) => onChange(index, "label", event.target.value)} placeholder="Slide label" />
          {["image", "mobileImage"].map(field => <ImageInput key={field} showLabel label={`Slide ${index + 1} ${field === "image" ? "desktop" : "mobile"} banner`} value={slide[field] || ""} uploading={uploadingField === `hero-slide-${index}-${field}`} onChange={value => onChange(index, field, value)} onUpload={file => onUpload(index, field, file)} />)}
          <button className="admin-secondary" type="button" onClick={() => onRemove(index)}>Remove</button>
        </article>
      )) : <p className="admin-empty">No slides yet.</p>}
    </div>
  );
}

function CollectionsEditor({ collections, uploadingField, onAdd, onRemove, onChange, onUpload }) {
  return (
    <div className="structured-editor wide">
      <StructuredHead title="Collections" onAdd={onAdd} addLabel="Add collection" />
      {collections.length ? collections.map((item, index) => (
        <article className="structured-card collection-editor-card" key={`collection-${index}`}>
          {["tag", "name", "title", "price", "oldPrice"].map((field) => <input key={field} value={item[field] || ""} onChange={(event) => onChange(index, field, event.target.value)} placeholder={field} />)}
          <textarea value={item.text || ""} onChange={(event) => onChange(index, "text", event.target.value)} placeholder="text" />
          <ImageInput label={`Collection ${index + 1} image`} value={item.image || ""} uploading={uploadingField === `collection-${index}`} onChange={(value) => onChange(index, "image", value)} onUpload={(file) => onUpload(index, file)} />
          <button className="admin-secondary" type="button" onClick={() => onRemove(index)}>Remove</button>
        </article>
      )) : <p className="admin-empty">No collections yet.</p>}
    </div>
  );
}

function FeatureCardsEditor({ cards, uploadingField, onAdd, onRemove, onChange, onUpload }) {
  return (
    <div className="structured-editor wide">
      <StructuredHead title="Feature cards" onAdd={onAdd} addLabel="Add feature" />
      {cards.length ? cards.map((card, index) => {
        const tags = Array.isArray(card.tags) ? card.tags : lines(card.tags);
        const updateTag = (tagIndex, value) => onChange(index, "tags", tags.map((tag, i) => i === tagIndex ? value : tag));
        const removeTag = (tagIndex) => onChange(index, "tags", tags.filter((_, i) => i !== tagIndex));
        return (
          <article className="structured-card" key={`feature-${index}`}>
            <input value={card.title || ""} onChange={(event) => onChange(index, "title", event.target.value)} placeholder="title" />
            <textarea value={card.text || ""} onChange={(event) => onChange(index, "text", event.target.value)} placeholder="text" />
            <div className="tag-editor">
              <div className="tag-editor-head"><b>Tags</b><button className="admin-secondary" type="button" onClick={() => onChange(index, "tags", [...tags, ""])}>Add tag</button></div>
              {tags.length ? tags.map((tag, tagIndex) => (
                <div className="tag-row" key={`feature-${index}-tag-${tagIndex}`}>
                  <input value={tag || ""} onChange={(event) => updateTag(tagIndex, event.target.value)} placeholder="Tag name" />
                  <button className="admin-secondary" type="button" onClick={() => removeTag(tagIndex)}>Remove</button>
                </div>
              )) : <p className="admin-empty">No tags yet.</p>}
            </div>
            <ImageInput label={`Feature ${index + 1} image`} value={card.image || ""} uploading={uploadingField === `feature-card-${index}`} onChange={(value) => onChange(index, "image", value)} onUpload={(file) => onUpload(index, file)} />
            <button className="admin-secondary" type="button" onClick={() => onRemove(index)}>Remove feature</button>
          </article>
        );
      }) : <p className="admin-empty">No feature cards yet.</p>}
    </div>
  );
}

function StatCardsEditor({ cards, uploadingField, onAdd, onRemove, onChange, onUpload }) {
  return (
    <div className="structured-editor wide">
      <StructuredHead title="Stat cards" onAdd={onAdd} addLabel="Add stat" />
      {cards.length ? cards.map((card, index) => (
        <article className="structured-card" key={`stat-${index}`}>
          <input value={card.value || ""} onChange={(event) => onChange(index, "value", event.target.value)} placeholder="value" />
          <input value={card.label || ""} onChange={(event) => onChange(index, "label", event.target.value)} placeholder="label" />
          <ImageInput label={`Stat ${index + 1} image`} value={card.image || ""} uploading={uploadingField === `stat-card-${index}`} onChange={(value) => onChange(index, "image", value)} onUpload={(file) => onUpload(index, file)} />
          <button className="admin-secondary" type="button" onClick={() => onRemove(index)}>Remove</button>
        </article>
      )) : <p className="admin-empty">No stats yet.</p>}
    </div>
  );
}

function ReviewItemsEditor({ items, uploadingField, onAdd, onRemove, onChange, onUpload }) {
  return (
    <div className="structured-editor wide">
      <StructuredHead title="Review slider" onAdd={onAdd} addLabel="Add review" />
      {items.length ? items.map((item, index) => (
        <article className="structured-card review-editor-card" key={`review-${index}`}>
          <input value={item.rating || ""} onChange={(event) => onChange(index, "rating", event.target.value)} placeholder="rating" />
          <input value={item.summary || ""} onChange={(event) => onChange(index, "summary", event.target.value)} placeholder="summary" />
          <input value={item.name || ""} onChange={(event) => onChange(index, "name", event.target.value)} placeholder="name" />
          <input value={item.role || ""} onChange={(event) => onChange(index, "role", event.target.value)} placeholder="role" />
          <textarea value={item.quote || ""} onChange={(event) => onChange(index, "quote", event.target.value)} placeholder="review text" />
          <ImageInput label={`Reviewer ${index + 1} image`} value={item.image || ""} uploading={uploadingField === `review-item-${index}`} onChange={(value) => onChange(index, "image", value)} onUpload={(file) => onUpload(index, file)} />
          <button className="admin-secondary" type="button" onClick={() => onRemove(index)}>Remove</button>
        </article>
      )) : <p className="admin-empty">No reviews yet.</p>}
    </div>
  );
}

function ImageListEditor({ title, images, uploadingField, onAdd, onRemove, onChange, onUpload }) {
  return (
    <div className="structured-editor wide">
      <StructuredHead title={title} onAdd={onAdd} addLabel="Add image" />
      <div className="image-list-grid">
        {images.length ? images.map((image, index) => (
          <article className="image-list-card" key={`${title}-${index}`}>
            <ImageInput label={`${title} ${index + 1}`} value={image || ""} uploading={uploadingField === `${title.toLowerCase().replace(/\s+/g, "-")}-${index}`} onChange={(value) => onChange(index, value)} onUpload={(file) => onUpload(index, file)} />
            <button className="admin-secondary" type="button" onClick={() => onRemove(index)}>Remove</button>
          </article>
        )) : <p className="admin-empty">No images yet.</p>}
      </div>
    </div>
  );
}

function ListingField({ label, children, wide = false }) {
  return <label className={`listing-field${wide ? " listing-wide" : ""}`}><span>{label}</span>{children}</label>;
}

function VisibilitySelector({ field, value, onChange }) {
  return <label className="listing-visibility"><span>Visible for</span><select aria-label={`Visibility for ${field}`} value={value} onChange={(event) => onChange(event.target.value)}>{visibilityOptions.map((option) => <option key={option} value={option}>{option}</option>)}</select></label>;
}

function ProductVisibilityControl({ field, label, productForm, setProductForm }) {
  return <VisibilitySelector field={label} value={productForm.visibility?.[field] || "Both"} onChange={(value) => setProductForm((current) => ({ ...current, visibility: { ...normalizeProductVisibility(current.visibility), [field]: value } }))} />;
}

function VariantVisibilityControl({ field, label, variant, index, setProductForm }) {
  return <VisibilitySelector field={label} value={variant.visibility?.[field] || "Both"} onChange={(value) => setProductForm((current) => ({ ...current, variants: current.variants.map((item, i) => i === index ? { ...item, visibility: { ...normalizeVariantVisibility(item.visibility), [field]: value } } : item) }))} />;
}

function ProductVisibilityField({ field, label, productForm, setProductForm, wide = false, children }) {
  return <div className={`listing-field-group${wide ? " listing-wide" : ""}`}><ListingField label={label}>{children}</ListingField><ProductVisibilityControl field={field} label={label} productForm={productForm} setProductForm={setProductForm} /></div>;
}

function VariantVisibilityField({ field, label, variant, index, setProductForm, children }) {
  return <div className="listing-field-group"><ListingField label={label}>{children}</ListingField><VariantVisibilityControl field={field} label={label} variant={variant} index={index} setProductForm={setProductForm} /></div>;
}

function ImageInput({ label, value, onChange, onUpload, uploading, showLabel = false }) {
  return (
    <div className="admin-image-field">
      {showLabel && <strong className="hero-upload-label">{label}</strong>}
      <div className="image-preview-box">
        {value ? <img src={value} alt="" /> : <span>{label}</span>}
      </div>
      <div className="image-actions">
        <label className="upload-picker">
          <input aria-label={`Upload ${label}`} type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(event) => { onUpload(event.target.files?.[0]); event.target.value = ""; }} />
          {uploading ? "Uploading..." : "Upload"}
        </label>
        {value && <button className="admin-secondary" type="button" onClick={() => onChange("")}>Remove</button>}
      </div>
    </div>
  );
}

function UploadTextarea({ ariaLabel, className = "", value, onChange, onUpload, uploading, placeholder }) {
  return (
    <div className={`upload-textarea ${className}`}>
      <textarea aria-label={ariaLabel} value={value || ""} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
      <label className="upload-picker">
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(event) => { onUpload(event.target.files?.[0]); event.target.value = ""; }} />
        {uploading ? "Uploading..." : "Upload image"}
      </label>
    </div>
  );
}

