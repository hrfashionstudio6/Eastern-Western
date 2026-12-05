import { pageSeo, renderSeo, sitemapXml, SITE_URL } from "../shared/seo.js";
import { checkoutCustomer } from "../shared/checkout-customer.js";
import { removedStorePath } from "../shared/storefront.js";
import { videoHandlers } from "./video-storage.js";
import { publicProduct } from "../shared/public-product.js";
import { productLabels, productSubcategory } from "../shared/product-labels.js";
import "dotenv/config";
import express from "express";
import nodemailer from "nodemailer";
import { contactSmtpSettings, createContactHandler } from "./contact.js";
import { getDb, databaseConfigured, closeDb } from "./database.js";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { defaultBlogs, defaultContent, defaultProducts } from "./defaultData.js";
import { prepareProductImport } from "../shared/product-import.js";
import { priceAmount } from "../shared/money.js";
import { localizeBrandContent } from "../shared/brand-copy.js";
import { storeImage } from "./image-storage.js";
import { createCustomerMailer, statusEmails } from "./customer-email.js";
import { priceOrderItems } from "./order-pricing.js";
import { cleanSizeChart } from "../shared/size-chart.js";
import { normalizeProductVisibility, normalizeVariantVisibility } from "../shared/product-visibility.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
// Only redirect known storefront aliases; preserve local development and API clients.
app.use((req, res, next) => {
  if (["www.easternwestern.net", "easternwestern.pk", "www.easternwestern.pk"].includes(req.hostname.toLowerCase()) && !req.path.startsWith("/api/") && ["GET", "HEAD"].includes(req.method)) return res.redirect(301, SITE_URL + req.originalUrl);
  next();
});
const port = Number(process.env.PORT || 5050);
const host = process.env.HOST || "0.0.0.0";
const adminPassword = process.env.ADMIN_PASSWORD;
const adminToken = process.env.ADMIN_TOKEN;
const customerSecret = process.env.CUSTOMER_TOKEN_SECRET || adminToken || "easternwestern-local-customer-secret";
const uploadDir = path.resolve(__dirname, "../public/uploads");
const localStorePath = path.resolve(__dirname, "../data/local-store.json");

app.use("/api/admin/uploads", express.raw({ type: ["image/jpeg", "image/png", "image/webp", "image/gif"], limit: "8mb" }));
const contactSettings = contactSmtpSettings(process.env);
const { fromAddress, toAddress, ...smtpOptions } = contactSettings || {};
const contactTransport = contactSettings ? nodemailer.createTransport(smtpOptions) : null;
app.get("/api/contact/status", (_req, res) => res.set("Cache-Control", "no-store").json({ available: Boolean(contactTransport) }));
app.post("/api/contact", express.json({ limit: "24kb" }), createContactHandler({
  sendMail: contactTransport ? message => contactTransport.sendMail(message) : null,
  fromAddress, toAddress,
  onError: error => console.error("Contact email delivery failed:", error.code || error.name),
}));

const customerMailer = createCustomerMailer({
  sendMail: contactTransport ? message => contactTransport.sendMail(message) : null,
  fromAddress,
  ownerAddress: toAddress,
  onError: error => console.error("Customer email delivery failed:", error.code || error.name),
});

app.use(express.json({ limit: "16mb" }));

// Keep the site available while startup validates/imports its storage. API
// requests wait for that same initialization promise, never a partial import.
app.use("/api", async (_req, res, next) => {
  if (!databaseConfigured() && process.env.NODE_ENV !== "production") return next();
  try { await getDb(); next(); }
  catch { res.status(503).json({ error: "Database unavailable" }); }
});

function priceValue(price) {
  return priceAmount(price);
}

function cleanId(doc) {
  if (!doc) return doc;
  const { _id, ...rest } = doc;
  return { id: String(_id), ...rest };
}

function objectId(id) {
  return typeof id === "string" && id.length > 0 && id.length <= 191 ? id : null;
}

function uploadExtension(mime, fileName = "") {
  const fromMime = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
  }[mime.toLowerCase()];
  if (fromMime) return fromMime;
  const ext = path.extname(fileName).toLowerCase();
  return [".jpg", ".jpeg", ".png", ".webp", ".gif"].includes(ext) ? ext : "";
}

async function saveImageUpload({ dataUrl, buffer: rawBuffer, mime: rawMime, fileName, prefix = "" }) {
  const match = Buffer.isBuffer(rawBuffer) && /^image\/(jpeg|png|webp|gif)$/i.test(rawMime)
    ? [null, rawMime, null]
    : String(dataUrl || "").match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([a-z0-9+/=]+)$/i);
  if (!match) {
    const error = new Error("Only jpg, png, webp, and gif images are allowed");
    error.status = 400;
    throw error;
  }
  const [, mime, base64] = match;
  const buffer = rawBuffer || Buffer.from(base64, "base64");
  if (!buffer.length) {
    const error = new Error("Empty image");
    error.status = 400;
    throw error;
  }
  if (buffer.length > 8 * 1024 * 1024) {
    const error = new Error("Image must be under 8MB");
    error.status = 413;
    throw error;
  }
  const extension = uploadExtension(mime, fileName);
  if (!extension) {
    const error = new Error("Unsupported image type");
    error.status = 400;
    throw error;
  }
  if (databaseConfigured()) {
    const db = await getDb();
    return storeImage(db, buffer, mime, extension);
  }
  const rawName = path.parse(String(fileName || "image")).name;
  const safeName = rawName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "image";
  const finalName = `${Date.now()}-${prefix ? `${prefix}-` : ""}${safeName}${extension}`;
  await fs.mkdir(uploadDir, { recursive: true });
  await fs.writeFile(path.join(uploadDir, finalName), buffer);
  return `/uploads/${finalName}`;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, passwordHash = "") {
  const [salt, hash] = passwordHash.split(":");
  if (!salt || !hash) return false;
  const next = crypto.scryptSync(String(password), salt, 64);
  return crypto.timingSafeEqual(Buffer.from(hash, "hex"), next);
}

function encodeToken(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", customerSecret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function decodeToken(token = "") {
  try {
    const [body, sig] = String(token).split(".");
    if (!body || !sig) return null;
    const expected = crypto.createHmac("sha256", customerSecret).update(body).digest("base64url");
    if (Buffer.byteLength(sig) !== Buffer.byteLength(expected)) return null;
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    return JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

function customerToken(customer) {
  return encodeToken({ id: String(customer.id || customer._id), email: customer.email, iat: Date.now() });
}

function cleanCustomer(customer) {
  if (!customer) return customer;
  const clean = cleanId(customer);
  const { passwordHash, ...rest } = clean;
  return rest;
}

async function customerFromRequest(req) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  const payload = decodeToken(token);
  if (!payload?.id) return null;
  try {
    const db = await getDb();
    const id = objectId(payload.id);
    const query = id ? { _id: id } : { id: payload.id };
    return cleanCustomer(await db.get("customers", query));
  } catch {
    const store = await readLocalStore();
    return cleanCustomer(store.customers.find((customer) => customer.id === payload.id || customer.email === payload.email));
  }
}

async function requireCustomer(req, res, next) {
  const customer = await customerFromRequest(req);
  if (!customer) return res.status(401).json({ error: "Customer login required" });
  req.customer = customer;
  next();
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function mergeContent(content = {}) {
  return {
    ...clone(defaultContent),
    ...content,
    settings: { ...defaultContent.settings, ...(content.settings || {}) },
    pageHeroes: { ...defaultContent.pageHeroes, ...(content.pageHeroes || {}) },
    sections: { ...defaultContent.sections, ...(content.sections || {}) },
    heroSlides: Array.isArray(content.heroSlides) && content.heroSlides.length ? content.heroSlides : defaultContent.heroSlides,
    reviewItems: Array.isArray(content.reviewItems) && content.reviewItems.length ? content.reviewItems : defaultContent.reviewItems,
    featureCards: Array.isArray(content.featureCards) && content.featureCards.length ? content.featureCards : defaultContent.featureCards,
    statCards: Array.isArray(content.statCards) && content.statCards.length ? content.statCards : defaultContent.statCards,
    avatarImages: Array.isArray(content.avatarImages) && content.avatarImages.length ? content.avatarImages : defaultContent.avatarImages,
    brandImages: Array.isArray(content.brandImages) && content.brandImages.length ? content.brandImages : defaultContent.brandImages,
    collections: Array.isArray(content.collections) && content.collections.length ? content.collections : defaultContent.collections,
    socialImages: Array.isArray(content.socialImages) && content.socialImages.length ? content.socialImages : defaultContent.socialImages,
  };
}

async function readLocalStore() {
  if (databaseConfigured() || process.env.NODE_ENV === "production") {
    const error = new Error("Database unavailable");
    error.status = 503;
    throw error;
  }
  try {
    const store = JSON.parse(await fs.readFile(localStorePath, "utf8"));
    return {
      content: mergeContent(store.content),
      products: Array.isArray(store.products) ? store.products : [],
      blogs: Array.isArray(store.blogs) ? store.blogs : [],
      orders: Array.isArray(store.orders) ? store.orders : [],
      customers: Array.isArray(store.customers) ? store.customers : [],
    };
  } catch {
    return { content: mergeContent(), products: [], blogs: [], orders: [], customers: [] };
  }
}

async function writeLocalStore(store) {
  await fs.mkdir(path.dirname(localStorePath), { recursive: true });
  await fs.writeFile(localStorePath, JSON.stringify(store, null, 2));
}

function localId() {
  return `local-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

async function removeLegacyDemoCatalog(db) {
  if (await db.get("systemFlags", { key: "removedDemoListings" })) return;
  const productSlugs = defaultProducts.map((product) => product.slug).filter(Boolean);
  const blogSlugs = defaultBlogs.map((blog) => blog.slug).filter(Boolean);
  await Promise.all([
    productSlugs.length ? db.remove("products", { slug: { $in: productSlugs } }) : Promise.resolve(),
    blogSlugs.length ? db.remove("blogs", { slug: { $in: blogSlugs } }) : Promise.resolve(),
  ]);
  await db.update("systemFlags",
    { key: "removedDemoListings" },
    { key: "removedDemoListings", completedAt: new Date(), updatedAt: new Date() },
    { upsert: true }
  );
}

async function ensureContent(db) {
  let existing = await db.get("siteContent", { key: "main" });
  if (existing && existing.brandCopyVersion !== 1) {
    existing = { ...localizeBrandContent(existing), updatedAt: new Date() };
    await db.update("siteContent", { key: "main" }, existing);
  }
  if (existing && existing.heroBannerVersion !== defaultContent.heroBannerVersion) {
    existing = { ...existing, heroSlides: defaultContent.heroSlides, heroBannerVersion: defaultContent.heroBannerVersion, updatedAt: new Date() };
    await db.update("siteContent", { key: "main" }, {
      heroSlides: existing.heroSlides, heroBannerVersion: existing.heroBannerVersion, updatedAt: existing.updatedAt,
    });
  }
  if (!existing) {
    await db.update("siteContent", { key: "main" }, { ...defaultContent, key: "main", updatedAt: new Date() }, { upsert: true });
  } else {
    await db.update("siteContent", { key: "main" }, {
        settings: { ...defaultContent.settings, ...(existing.settings || {}) },
        pageHeroes: { ...defaultContent.pageHeroes, ...(existing.pageHeroes || {}) },
        sections: { ...defaultContent.sections, ...(existing.sections || {}) },
        heroSlides: Array.isArray(existing.heroSlides) && existing.heroSlides.length ? existing.heroSlides : defaultContent.heroSlides,
        reviewItems: Array.isArray(existing.reviewItems) && existing.reviewItems.length ? existing.reviewItems : defaultContent.reviewItems,
        featureCards: Array.isArray(existing.featureCards) && existing.featureCards.length ? existing.featureCards : defaultContent.featureCards,
        statCards: Array.isArray(existing.statCards) && existing.statCards.length ? existing.statCards : defaultContent.statCards,
        avatarImages: Array.isArray(existing.avatarImages) && existing.avatarImages.length ? existing.avatarImages : defaultContent.avatarImages,
        brandImages: Array.isArray(existing.brandImages) && existing.brandImages.length ? existing.brandImages : defaultContent.brandImages,
        collections: Array.isArray(existing.collections) && existing.collections.length ? existing.collections : defaultContent.collections,
        socialImages: Array.isArray(existing.socialImages) && existing.socialImages.length ? existing.socialImages : defaultContent.socialImages,
        updatedAt: existing.updatedAt || new Date(),
    });
  }
  await removeLegacyDemoCatalog(db);
}

async function getPublicData() {
  try {
    const db = await getDb();
    await ensureContent(db);
    const [content, products, blogs] = await Promise.all([
      db.get("siteContent", { key: "main" }),
      db.list("products", { status: "published" }, { sortOrder: 1, createdAt: 1 }),
      db.list("blogs", { status: "published" }, { sortOrder: 1, createdAt: 1 }),
    ]);
    return { content: cleanId(content), products: products.map(product => publicProduct(cleanId(product))), blogs: blogs.map(cleanId), database: "mysql", usingDatabase: true };
  } catch (error) {
    const store = await readLocalStore();
    return {
      content: store.content,
      products: store.products.filter((product) => product.status === "published").map(publicProduct),
      blogs: store.blogs.filter((blog) => blog.status === "published"),
      database: "local", usingDatabase: false,
      error: error.message,
    };
  }
}

async function publishedProducts() {
  if (databaseConfigured()) {
    const db = await getDb();
    return (await db.list("products", { status: "published" })).map(cleanId);
  }
  return (await readLocalStore()).products.filter((product) => product.status === "published");
}

// Sends the customer's status email once per status, then records that it went out.
async function sendStatusEmail(db, id, order, status) {
  const copy = statusEmails[status];
  if (!copy || order?.[copy.flag]) return;
  if (await customerMailer.orderStatus(order, status)) await db.update("orders", { _id: id }, { [copy.flag]: new Date() });
}

function requireAdmin(req, res, next) {
  if (!adminToken) return res.status(503).json({ error: "Admin token is not configured" });
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "") || req.headers["x-admin-token"];
  if (token !== adminToken) return res.status(401).json({ error: "Unauthorized" });
  next();
}

app.get("/api/health", async (_req, res) => {
  try {
    const db = await getDb();
    await db.ping();
    res.json({ ok: true, database: "mysql" });
  } catch {
    res.status(503).json({ ok: false, database: "mysql", error: "Database unavailable" });
  }
});

app.get("/api/public-data", async (_req, res) => {
  res.json(await getPublicData());
});

app.get("/api/products/:slug", async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    let product;
    if (databaseConfigured()) {
      const db = await getDb();
      product = await db.get("products", { slug: req.params.slug, status: "published" });
      product = cleanId(product);
    } else {
      const store = await readLocalStore();
      product = store.products.find(item => item.slug === req.params.slug && item.status === "published");
    }
    if (!product) return res.status(404).json({ error: "Product not found" });
    res.json({ product: publicProduct(product) });
  } catch {
    res.status(503).json({ error: "Product could not be loaded. Please try again." });
  }
});

app.post("/api/uploads/payment-proof", async (req, res) => {
  try {
    const url = await saveImageUpload({ dataUrl: req.body.dataUrl, fileName: req.body.fileName, prefix: "proof" });
    res.status(201).json({ url });
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message });
  }
});

app.post("/api/customers/register", async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const name = String(req.body.name || "").trim();
  const phone = String(req.body.phone || "").trim();
  const password = String(req.body.password || "");
  if (!name || !email || !password) return res.status(400).json({ error: "Name, email, and password required" });
  const customer = { name, email, phone, passwordHash: hashPassword(password), createdAt: new Date(), updatedAt: new Date() };
  try {
    const db = await getDb();
    const exists = await db.get("customers", { email });
    if (exists) return res.status(409).json({ error: "Email already registered" });
    const result = await db.insert("customers", customer);
    const saved = cleanCustomer({ _id: result.insertedId, ...customer });
    res.status(201).json({ customer: saved, token: customerToken(saved) });
    void customerMailer.welcome(saved);
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") return res.status(409).json({ error: "Email already registered" });
    const store = await readLocalStore();
    if (store.customers.some((item) => item.email === email)) return res.status(409).json({ error: "Email already registered" });
    const saved = { id: localId(), ...customer };
    store.customers.push(saved);
    await writeLocalStore(store);
    res.status(201).json({ customer: cleanCustomer(saved), token: customerToken(saved), database: "local", usingDatabase: false, error: error.message });
    void customerMailer.welcome(saved);
  }
});

app.post("/api/customers/login", async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  try {
    const db = await getDb();
    const customer = await db.get("customers", { email });
    if (!customer || !verifyPassword(password, customer.passwordHash)) return res.status(401).json({ error: "Wrong email or password" });
    const clean = cleanCustomer(customer);
    res.json({ customer: clean, token: customerToken(clean) });
  } catch (error) {
    const store = await readLocalStore();
    const customer = store.customers.find((item) => item.email === email);
    if (!customer || !verifyPassword(password, customer.passwordHash)) return res.status(401).json({ error: "Wrong email or password" });
    const clean = cleanCustomer(customer);
    res.json({ customer: clean, token: customerToken(clean), database: "local", usingDatabase: false, error: error.message });
  }
});

app.get("/api/customer/me", requireCustomer, (req, res) => {
  res.json({ customer: req.customer });
});

app.get("/api/customer/orders", requireCustomer, async (req, res) => {
  try {
    const db = await getDb();
    const orders = await db.list("orders", { $or: [{ customerId: req.customer.id }, { "customer.email": req.customer.email }] }, { createdAt: -1 });
    res.json({ orders: orders.map(cleanId) });
  } catch (error) {
    const store = await readLocalStore();
    const orders = store.orders.filter((order) => order.customerId === req.customer.id || order.customer?.email === req.customer.email);
    res.json({ orders, database: "local", usingDatabase: false, error: error.message });
  }
});

app.post("/api/orders", async (req, res) => {
  const items = Array.isArray(req.body.items) ? req.body.items : [];
  if (!items.length) return res.status(400).json({ error: "Cart is empty" });
  const account = await customerFromRequest(req);
  let customer;
  try { customer = checkoutCustomer(req.body.customer, account); }
  catch (error) { return res.status(400).json({ error: error.message }); }
  const paymentMethod = String(req.body.paymentMethod || "Cash on Delivery").trim();
  if (paymentMethod !== "Cash on Delivery") return res.status(400).json({ error: "Only Cash on Delivery is available right now" });
  const paymentProofUrl = String(req.body.paymentProofUrl || "").trim();
  if (paymentMethod !== "Cash on Delivery" && !paymentProofUrl) return res.status(400).json({ error: "Payment proof required" });
  let orderItems;
  try {
    const products = await publishedProducts();
    orderItems = priceOrderItems(items, (slug) => products.find((product) => product.slug === slug));
  } catch (error) {
    return res.status(error.status || 503).json({ error: error.status ? error.message : "Your order could not be placed. Please try again." });
  }
  const subtotal = orderItems.reduce((sum, item) => sum + priceValue(item.price) * item.qty, 0);
  const order = {
    orderNo: `EW-${Date.now()}`,
    customerId: account?.id || "",
    customer,
    items: orderItems,
    subtotal,
    status: "pending",
    paymentMethod,
    paymentStatus: paymentMethod === "Cash on Delivery" ? "cod" : "pending",
    paymentProofUrl,
    deliveryDays: "",
    estimatedDeliveryDate: "",
    trackingNote: "",
    notes: String(req.body.notes || ""),
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  try {
    const db = await getDb();
    await ensureContent(db);
    const result = await db.insert("orders", order);
    res.status(201).json({ order: cleanId({ _id: result.insertedId, ...order }) });
    void customerMailer.orderPlaced(order);
  } catch (error) {
    const store = await readLocalStore();
    const localOrder = { id: localId(), ...order };
    store.orders.unshift(localOrder);
    await writeLocalStore(store);
    res.status(201).json({ order: localOrder, database: "local", usingDatabase: false, error: error.message });
    void customerMailer.orderPlaced(localOrder);
  }
});

app.post("/api/admin/login", (req, res) => {
  if (!adminPassword || !adminToken) return res.status(503).json({ error: "Admin credentials are not configured" });
  if (req.body.password !== adminPassword) return res.status(401).json({ error: "Wrong password" });
  res.json({ token: adminToken });
});

const videos = videoHandlers(getDb);
app.post("/api/admin/videos/start", requireAdmin, videos.start);
app.post("/api/admin/videos/:name/chunks/:index", requireAdmin, videos.chunk);
app.post("/api/admin/videos/:name/complete", requireAdmin, videos.complete);
app.get("/api/videos/:name", videos.serve);

app.post("/api/admin/uploads", requireAdmin, async (req, res) => {
  try {
    const upload = Buffer.isBuffer(req.body)
      ? { buffer: req.body, mime: req.get("content-type").split(";")[0], fileName: decodeURIComponent(req.get("x-file-name") || "photo") }
      : req.body;
    const url = await saveImageUpload(upload);
    res.status(201).json({ url });
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message });
  }
});

app.get("/api/admin/dashboard", requireAdmin, async (_req, res) => {
  try {
    const db = await getDb();
    await ensureContent(db);
    const [content, products, blogs, orders] = await Promise.all([
      db.get("siteContent", { key: "main" }),
      db.list("products", {}, { sortOrder: 1, createdAt: 1 }),
      db.list("blogs", {}, { sortOrder: 1, createdAt: 1 }),
      db.list("orders", {}, { createdAt: -1 }),
    ]);
    res.json({ content: cleanId(content), products: products.map(cleanId), blogs: blogs.map(cleanId), orders: orders.map(cleanId) });
  } catch (error) {
    const store = await readLocalStore();
    res.json({ ...store, database: "local", usingDatabase: false, error: error.message });
  }
});

app.put("/api/admin/content", requireAdmin, async (req, res) => {
  const next = { ...req.body, key: "main", updatedAt: new Date() };
  try {
    const db = await getDb();
    await db.update("siteContent", { key: "main" }, next, { upsert: true });
    res.json({ content: cleanId(await db.get("siteContent", { key: "main" })) });
  } catch (error) {
    const store = await readLocalStore();
    store.content = mergeContent(next);
    await writeLocalStore(store);
    res.json({ content: store.content, database: "local", usingDatabase: false, error: error.message });
  }
});

function cleanStringArray(value) {
  if (Array.isArray(value)) return value.map((item) => String(item || "").trim()).filter(Boolean);
  return String(value || "").split(/\r?\n|,/).map((item) => item.trim()).filter(Boolean);
}

function cleanVariants(value) {
  if (!Array.isArray(value)) return [];
  return value.map((variant) => ({
    size: String(variant.size || "").trim(),
    color: String(variant.color || "").trim(),
    material: String(variant.material || "").trim(),
    sku: String(variant.sku || "").trim(),
    price: String(variant.price || "").trim(),
    stock: Number(variant.stock) || 0,
    image: String(variant.image || "").trim(),
    visibility: normalizeVariantVisibility(variant.visibility),
  })).filter((variant) => variant.size || variant.color || variant.sku || variant.material);
}

function productPayload(body) {
  const media = cleanStringArray(body.media || body.images);
  const image = body.image || media[0] || "";
  const hoverImage = body.hoverImage || media[1] || image;
  const compareAtPrice = body.compareAtPrice || body.oldPrice || "";
  const { isNew, bestSeller } = productLabels(body);
  return {
    // `tag` stays in sync for older readers of the single-label field.
    tag: bestSeller ? "Best seller" : isNew ? "New" : String(body.tag || "").trim(),
    isNew,
    bestSeller,
    name: body.name || "Untitled product",
    slug: body.slug || String(body.name || "product").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
    category: body.category || "UNSTITCHED NEW IN",
    subcategory: productSubcategory(body),
    sku: String(body.sku || "").trim(),
    price: body.price || "PKR 0",
    compareAtPrice,
    oldPrice: compareAtPrice,
    ...Object.fromEntries(["unstitchPricing", "stitchPricing"].filter((key) => body[key]).map((key) => [key, {
      ...(key === "stitchPricing" ? { editedAfterLaunchOffer: true } : {}),
      price: Number(body[key].price),
      regularPrice: body[key].regularPrice === "" ? "" : Number(body[key].regularPrice),
    }])),
    image,
    hoverImage,
    media: [...new Set([image, hoverImage, ...media].filter(Boolean))],
    tags: cleanStringArray(body.tags),
    variants: cleanVariants(body.variants),
    visibility: normalizeProductVisibility(body.visibility),
    description: body.description || "",
    ...Object.fromEntries(["fabric", "care", "shippingTime", "sizeChart", "sizeChartImage"].map(field => [field, String(body[field] || "").trim()])),
    sizeChartTable: cleanSizeChart(body.sizeChartTable),
    stock: Number(body.stock) || 0,
    status: body.status || "published",
    featured: Boolean(body.featured),
    sortOrder: Number(body.sortOrder) || 0,
    updatedAt: new Date(),
  };
}

app.post("/api/admin/products/import", requireAdmin, async (req, res) => {
  try {
    const db = await getDb();
    const { products, errors } = prepareProductImport(req.body.rows, await db.list("products"));
    if (errors.length) return res.status(400).json({ error: errors.slice(0, 20).join("\n") });
    await db.insertMany("products", products.map(product => ({ ...productPayload(product), createdAt: new Date() })));
    res.status(201).json({ imported: products.length });
  } catch (error) { res.status(error.message?.includes("sheet") || error.message?.includes("heading") || error.message?.includes("rows") ? 400 : 503).json({ error: error.message }); }
});

function validateListingPrices(req, res, next) {
  for (const key of ["unstitchPricing", "stitchPricing"]) {
    const pricing = req.body[key];
    if (pricing === undefined) continue;
    const price = Number(pricing?.price);
    const regular = pricing?.regularPrice === "" ? price : Number(pricing?.regularPrice);
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(regular) || regular < price) {
      return res.status(400).json({ error: "Enter a positive offer price and a regular price at least as high, or leave the regular price blank." });
    }
  }
  next();
}

app.post("/api/admin/products", requireAdmin, validateListingPrices, async (req, res) => {
  const product = { ...productPayload(req.body), createdAt: new Date() };
  try {
    const db = await getDb();
    const result = await db.insert("products", product);
    res.status(201).json({ product: cleanId({ _id: result.insertedId, ...product }) });
  } catch (error) {
    const store = await readLocalStore();
    const localProduct = { id: localId(), ...product };
    store.products.push(localProduct);
    await writeLocalStore(store);
    res.status(201).json({ product: localProduct, database: "local", usingDatabase: false, error: error.message });
  }
});

app.put("/api/admin/products/:id", requireAdmin, validateListingPrices, async (req, res) => {
  const id = objectId(req.params.id);
  const next = productPayload(req.body);
  try {
    if (!id) throw new Error("Local id");
    const db = await getDb();
    await db.update("products", { _id: id }, next);
    res.json({ product: cleanId(await db.get("products", { _id: id })) });
  } catch (error) {
    const store = await readLocalStore();
    store.products = store.products.map((product) => product.id === req.params.id ? { ...product, ...next } : product);
    await writeLocalStore(store);
    res.json({ product: store.products.find((product) => product.id === req.params.id), database: "local", usingDatabase: false, error: error.message });
  }
});

app.delete("/api/admin/products/:id", requireAdmin, async (req, res) => {
  const id = objectId(req.params.id);
  try {
    if (!id) throw new Error("Local id");
    const db = await getDb();
    await db.remove("products", { _id: id });
    res.json({ ok: true });
  } catch (error) {
    const store = await readLocalStore();
    store.products = store.products.filter((product) => product.id !== req.params.id);
    await writeLocalStore(store);
    res.json({ ok: true, database: "local", usingDatabase: false, error: error.message });
  }
});

function blogPayload(body) {
  return {
    category: body.category || "Style Guide",
    title: body.title || "Untitled post",
    slug: body.slug || String(body.title || "post").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
    excerpt: body.excerpt || "",
    readTime: body.readTime || "5 min read",
    date: body.date || new Date().toLocaleDateString("en-US"),
    image: body.image || "/assets/38.jpg",
    body: body.body || "",
    status: body.status || "published",
    sortOrder: Number(body.sortOrder) || 0,
    updatedAt: new Date(),
  };
}

app.post("/api/admin/blogs", requireAdmin, async (req, res) => {
  const blog = { ...blogPayload(req.body), createdAt: new Date() };
  try {
    const db = await getDb();
    const result = await db.insert("blogs", blog);
    res.status(201).json({ blog: cleanId({ _id: result.insertedId, ...blog }) });
  } catch (error) {
    const store = await readLocalStore();
    const localBlog = { id: localId(), ...blog };
    store.blogs.push(localBlog);
    await writeLocalStore(store);
    res.status(201).json({ blog: localBlog, database: "local", usingDatabase: false, error: error.message });
  }
});

app.put("/api/admin/blogs/:id", requireAdmin, async (req, res) => {
  const id = objectId(req.params.id);
  const next = blogPayload(req.body);
  try {
    if (!id) throw new Error("Local id");
    const db = await getDb();
    await db.update("blogs", { _id: id }, next);
    res.json({ blog: cleanId(await db.get("blogs", { _id: id })) });
  } catch (error) {
    const store = await readLocalStore();
    store.blogs = store.blogs.map((blog) => blog.id === req.params.id ? { ...blog, ...next } : blog);
    await writeLocalStore(store);
    res.json({ blog: store.blogs.find((blog) => blog.id === req.params.id), database: "local", usingDatabase: false, error: error.message });
  }
});

app.delete("/api/admin/blogs/:id", requireAdmin, async (req, res) => {
  const id = objectId(req.params.id);
  try {
    if (!id) throw new Error("Local id");
    const db = await getDb();
    await db.remove("blogs", { _id: id });
    res.json({ ok: true });
  } catch (error) {
    const store = await readLocalStore();
    store.blogs = store.blogs.filter((blog) => blog.id !== req.params.id);
    await writeLocalStore(store);
    res.json({ ok: true, database: "local", usingDatabase: false, error: error.message });
  }
});

app.delete("/api/admin/orders/:id", requireAdmin, async (req, res) => {
  const id = objectId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid order id" });
  if (databaseConfigured()) {
    const db = await getDb();
    const order = await db.get("orders", { _id: id });
    if (!order) return res.status(404).json({ error: "Order not found" });
    await db.remove("orders", { _id: id });
  } else {
    const store = await readLocalStore();
    if (!store.orders.some((order) => order.id === id)) return res.status(404).json({ error: "Order not found" });
    store.orders = store.orders.filter((order) => order.id !== id);
    await writeLocalStore(store);
  }
  res.json({ ok: true });
});

app.patch("/api/admin/orders/:id", requireAdmin, async (req, res) => {
  const id = objectId(req.params.id);
  const next = { updatedAt: new Date() };
  if (req.body.status) next.status = req.body.status;
  if (req.body.paymentStatus) next.paymentStatus = req.body.paymentStatus;
  if (req.body.deliveryDays !== undefined) {
    next.deliveryDays = String(req.body.deliveryDays || "").trim();
    const days = Number(next.deliveryDays);
    if (days > 0) {
      const date = new Date();
      date.setDate(date.getDate() + days);
      next.estimatedDeliveryDate = date.toISOString();
    } else {
      next.estimatedDeliveryDate = "";
    }
  }
  if (req.body.trackingNote !== undefined) next.trackingNote = String(req.body.trackingNote || "").trim();
  try {
    if (!id) throw new Error("Local id");
    const db = await getDb();
    await db.update("orders", { _id: id }, next);
    const order = await db.get("orders", { _id: id });
    res.json({ order: cleanId(order) });
    if (next.status) void sendStatusEmail(db, id, order, next.status).catch(error => console.error("Order status email failed:", error.code || error.name));
  } catch (error) {
    const store = await readLocalStore();
    store.orders = store.orders.map((order) => order.id === req.params.id ? { ...order, ...next } : order);
    await writeLocalStore(store);
    res.json({ order: store.orders.find((order) => order.id === req.params.id), database: "local", usingDatabase: false, error: error.message });
  }
});

app.use((error, _req, res, _next) => {
  if (error.code === "ER_DUP_ENTRY") return res.status(409).json({ error: "Record already exists" });
  res.status(error.status || 503).json({ error: error.status === 400 ? error.message : "Database unavailable" });
});

const distPath = path.resolve(__dirname, "../dist");
app.get("/api/media/:name", async (req, res) => {
  try {
    const db = await getDb();
    const image = await db.get("uploads", { _id: req.params.name });
    if (!image) return res.status(404).end();
    res.set("Content-Type", image.mime);
    res.set("Cache-Control", "public, max-age=31536000, immutable");
    res.set("X-Content-Type-Options", "nosniff");
    res.send(Buffer.from(image.base64, "base64"));
  } catch { res.status(503).end(); }
});
app.use("/uploads", express.static(uploadDir));
app.get(removedStorePath, (_req, res) => res.redirect(301, "/shop"));
app.get("/robots.txt", (_req, res) => res.type("text/plain").send("User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /checkout\nSitemap: " + SITE_URL + "/sitemap.xml\n"));
app.get("/sitemap.xml", async (_req, res) => {
  try { res.type("application/xml").send(sitemapXml(await publishedProducts())); }
  catch { res.status(503).type("text/plain").send("Sitemap temporarily unavailable"); }
});
app.use(express.static(distPath, { index: false }));
app.get(/.*/, async (req, res) => {
  try {
    if (req.path.startsWith("/api/") || /\.[a-z0-9]+$/i.test(req.path)) return res.status(404).end();
    const products = req.path.startsWith("/shop/") ? await publishedProducts() : [];
    const seo = pageSeo(req.path, products);
    const html = await fs.readFile(path.join(distPath, "index.html"), "utf8");
    res.status(seo.known || req.path.startsWith("/admin") ? 200 : 404).type("html").send(renderSeo(html, seo));
  } catch { res.status(503).set("X-Robots-Tag", "noindex").send("Page temporarily unavailable"); }
});

export { app };

let server;
async function start() {
  // LiteSpeed requires listen() synchronously, within three seconds of require().
  server = app.listen(port, host, () => {
  console.log(`EasternWestern API running on http://${host}:${port}`);
  });
  for (const signal of ["SIGTERM", "SIGINT"]) process.once(signal, () => {
    server.close(async () => { await closeDb(); process.exit(0); });
  });
  if (databaseConfigured() || process.env.NODE_ENV === "production") {
    try { await getDb(); }
    catch (error) {
      const reason = error.reason?.servers ? [...error.reason.servers.values()].map((item) => item.error?.cause?.code || item.error?.code || item.error?.name).filter(Boolean).join(",") : "";
      console.error("Database initialization failed:", error.code || error.name, reason);
    }
  }
}

if (process.env.NODE_ENV !== "test") start().catch((error) => {
  console.error("Database initialization failed:", error.code || error.name);
  process.exit(1);
});

