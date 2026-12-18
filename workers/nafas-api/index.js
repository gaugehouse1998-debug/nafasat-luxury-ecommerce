const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
};

const VALID_STATUSES = ["Pending", "Confirmed", "Processing", "Shipped", "Delivered", "Cancelled", "Returned"];
const VALID_PAYMENTS = ["cod", "bank_transfer", "easypaisa", "jazzcash"];
let googleTokenCache = { token: "", expiresAt: 0 };

class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = "ApiError";
    this.status = status || 500;
    this.code = code || "internal";
  }
}

function json(data, status, extraHeaders) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: Object.assign({}, JSON_HEADERS, extraHeaders || {}),
  });
}

function allowedOrigin(request, env) {
  const origin = request.headers.get("Origin");
  if (!origin) return "";
  return String(env.ALLOWED_ORIGINS || "").split(",").map((v) => v.trim()).filter(Boolean).includes(origin)
    ? origin : "";
}

function corsHeaders(origin) {
  if (!origin) return {};
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "Authorization,Content-Type",
    "access-control-max-age": "86400",
    "vary": "Origin",
  };
}

function base64Url(value) {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : new Uint8Array(value);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeJwtPayload(token) {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Malformed Firebase ID token.");
  const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  return JSON.parse(atob(padded));
}

async function verifyFirebaseIdToken(request, env) {
  const authorization = request.headers.get("Authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) throw new ApiError("A Firebase ID token is required.", 401, "unauthenticated");
  if (!env.FIREBASE_API_KEY) throw new ApiError("Firebase Authentication verification is not configured.", 503, "not_configured");

  let claims;
  try {
    claims = decodeJwtPayload(match[1]);
  } catch (_) {
    throw new ApiError("Invalid Firebase ID token.", 401, "unauthenticated");
  }

  const projectId = String(env.FIREBASE_PROJECT_ID || "");
  const now = Math.floor(Date.now() / 1000);
  if (!projectId || claims.aud !== projectId ||
      claims.iss !== "https://securetoken.google.com/" + projectId ||
      typeof claims.sub !== "string" || !claims.sub ||
      typeof claims.exp !== "number" || claims.exp <= now ||
      typeof claims.iat !== "number" || claims.iat > now + 300) {
    throw new ApiError("Firebase ID token claims are invalid or expired.", 401, "unauthenticated");
  }

  let response;
  try {
    response = await fetch(
      "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(env.FIREBASE_API_KEY),
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ idToken: match[1] }),
      }
    );
  } catch (_) {
    throw new ApiError("Firebase Authentication is temporarily unavailable.", 502, "auth_unavailable");
  }
  if (!response.ok) throw new ApiError("Firebase rejected the ID token.", 401, "unauthenticated");

  const lookup = await response.json();
  const firebaseUser = Array.isArray(lookup.users) ? lookup.users[0] : null;
  if (!firebaseUser || firebaseUser.localId !== claims.sub || firebaseUser.disabled === true) {
    throw new ApiError("Firebase user verification failed or the account is disabled.", 401, "unauthenticated");
  }

  return {
    uid: firebaseUser.localId,
    email: typeof firebaseUser.email === "string" ? firebaseUser.email : "",
    emailVerified: firebaseUser.emailVerified === true,
    admin: claims.admin === true,
  };
}

function serviceAccount(env) {
  if (!env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    throw new ApiError("Firestore server credentials are not configured. Add FIREBASE_SERVICE_ACCOUNT_JSON in Cloudflare Worker secrets.", 503, "backend_not_configured");
  }
  let account;
  try {
    account = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
  } catch (_) {
    throw new ApiError("FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON.", 503, "backend_not_configured");
  }
  if (!account.client_email || !account.private_key || account.project_id !== env.FIREBASE_PROJECT_ID) {
    throw new ApiError("The Firestore service account JSON is missing required fields or belongs to a different Firebase project.", 503, "backend_not_configured");
  }
  return account;
}

async function getGoogleAccessToken(env) {
  if (googleTokenCache.token && googleTokenCache.expiresAt > Date.now() + 60000) {
    return googleTokenCache.token;
  }

  const account = serviceAccount(env);
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64Url(JSON.stringify({
    iss: account.client_email,
    scope: "https://www.googleapis.com/auth/datastore",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  }));
  const unsigned = header + "." + claim;
  const pem = account.private_key.replace(/-----BEGIN PRIVATE KEY-----/g, "").replace(/-----END PRIVATE KEY-----/g, "").replace(/\s/g, "");
  const binary = atob(pem);
  const keyBytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) keyBytes[i] = binary.charCodeAt(i);

  let cryptoKey;
  try {
    cryptoKey = await crypto.subtle.importKey(
      "pkcs8",
      keyBytes,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["sign"]
    );
  } catch (_) {
    throw new ApiError("The service account private key could not be loaded. Replace the Cloudflare secret with a fresh service-account JSON key.", 503, "backend_not_configured");
  }

  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", cryptoKey, new TextEncoder().encode(unsigned));
  const assertion = unsigned + "." + base64Url(signature);
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: "grant_type=" + encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer") +
      "&assertion=" + encodeURIComponent(assertion),
  });
  const tokenData = await tokenResponse.json();
  if (!tokenResponse.ok || !tokenData.access_token) {
    throw new ApiError("Google rejected the Firestore service-account credentials. Check the key and Cloud Datastore User permission.", 503, "backend_not_configured");
  }
  googleTokenCache = {
    token: tokenData.access_token,
    expiresAt: Date.now() + Number(tokenData.expires_in || 3600) * 1000,
  };
  return googleTokenCache.token;
}

function firestoreRoot(env) {
  const projectId = String(env.FIREBASE_PROJECT_ID || "");
  const databaseId = String(env.FIREBASE_DATABASE_ID || "");
  if (!projectId || !databaseId) throw new ApiError("Firebase project/database configuration is missing.", 503, "backend_not_configured");
  return "https://firestore.googleapis.com/v1/projects/" + encodeURIComponent(projectId) +
    "/databases/" + encodeURIComponent(databaseId) + "/documents";
}

async function firestoreRequest(env, method, path, body) {
  const token = await getGoogleAccessToken(env);
  let response;
  try {
    response = await fetch(firestoreRoot(env) + path, {
      method: method,
      headers: {
        authorization: "Bearer " + token,
        "content-type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (_) {
    throw new ApiError("Unable to reach Firestore. Check the project, database and network.", 502, "firestore_unavailable");
  }

  const text = await response.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch (_) { data = {}; }
  if (!response.ok) {
    const message = data && data.error && data.error.message ? data.error.message : "Firestore request failed.";
    const code = data && data.error && data.error.status ? data.error.status : "firestore_error";
    const status = response.status === 403 ? 503 : (response.status === 404 ? 404 : (response.status >= 500 ? 502 : response.status));
    throw new ApiError(
      status === 503 ? "The Firestore service account lacks database access. Grant Cloud Datastore User to the Worker service account." : message,
      status,
      code
    );
  }
  return data;
}

function encodeValue(value) {
  if (value === null || value === undefined) return { nullValue: "NULL_VALUE" };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") {
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  }
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encodeValue) } };
  if (typeof value === "object") return { mapValue: { fields: encodeFields(value) } };
  return { stringValue: String(value) };
}

function encodeFields(value) {
  const fields = {};
  Object.keys(value || {}).forEach((key) => {
    if (value[key] !== undefined) fields[key] = encodeValue(value[key]);
  });
  return fields;
}

function decodeValue(value) {
  if (!value || typeof value !== "object") return null;
  if (Object.prototype.hasOwnProperty.call(value, "stringValue")) return value.stringValue;
  if (Object.prototype.hasOwnProperty.call(value, "integerValue")) return Number(value.integerValue);
  if (Object.prototype.hasOwnProperty.call(value, "doubleValue")) return Number(value.doubleValue);
  if (Object.prototype.hasOwnProperty.call(value, "booleanValue")) return value.booleanValue;
  if (Object.prototype.hasOwnProperty.call(value, "nullValue")) return null;
  if (value.arrayValue) return (value.arrayValue.values || []).map(decodeValue);
  if (value.mapValue) return decodeFields(value.mapValue.fields || {});
  if (value.timestampValue) return value.timestampValue;
  return null;
}

function decodeFields(fields) {
  const result = {};
  Object.keys(fields || {}).forEach((key) => { result[key] = decodeValue(fields[key]); });
  return result;
}

function decodeDocument(document) {
  const parts = String(document.name || "").split("/");
  return {
    id: parts[parts.length - 1],
    updateTime: document.updateTime,
    data: decodeFields(document.fields || {}),
  };
}

async function getDocument(env, collection, id) {
  try {
    const doc = await firestoreRequest(env, "GET", "/" + collection + "/" + encodeURIComponent(id));
    return decodeDocument(doc);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

async function queryDocuments(env, collection, filters, limit) {
  const parts = Object.keys(filters || {}).map((field) => ({
    fieldFilter: {
      field: { fieldPath: field },
      op: "EQUAL",
      value: encodeValue(filters[field]),
    },
  }));
  let where;
  if (parts.length === 1) where = parts[0];
  if (parts.length > 1) where = { compositeFilter: { op: "AND", filters: parts } };
  const structuredQuery = { from: [{ collectionId: collection }], limit: limit || 1000 };
  if (where) structuredQuery.where = where;
  const rows = await firestoreRequest(env, "POST", ":runQuery", { structuredQuery: structuredQuery });
  return (Array.isArray(rows) ? rows : []).filter((row) => row.document).map((row) => decodeDocument(row.document));
}

function documentName(env, collection, id) {
  const projectId = String(env.FIREBASE_PROJECT_ID || "");
  const databaseId = String(env.FIREBASE_DATABASE_ID || "");
  return "projects/" + projectId + "/databases/" + databaseId + "/documents/" +
    collection + "/" + encodeURIComponent(id);
}

function updateWrite(env, collection, id, data, fieldPaths, updateTime) {
  return {
    update: {
      name: documentName(env, collection, id),
      fields: encodeFields(data),
    },
    updateMask: { fieldPaths: fieldPaths },
    currentDocument: { updateTime: updateTime },
  };
}

function createWrite(env, collection, id, data) {
  return {
    update: {
      name: documentName(env, collection, id),
      fields: encodeFields(data),
    },
    currentDocument: { exists: false },
  };
}

async function commitWrites(env, writes) {
  if (!writes.length) return {};
  return firestoreRequest(env, "POST", ":commit", { writes: writes });
}

function createLog(env, admin, action, details) {
  const logId = "log-" + Date.now() + "-" + Math.floor(Math.random() * 100000);
  return createWrite(env, "activityLogs", logId, {
    id: logId,
    action: action,
    details: details,
    adminUid: admin.uid,
    adminEmail: admin.email || "admin",
    timestamp: new Date().toISOString(),
  });
}

function normalizeItems(items) {
  if (!Array.isArray(items) || items.length === 0) throw new ApiError("Order must include at least one item.", 400, "invalid_argument");
  if (items.length > 50) throw new ApiError("Maximum 50 line items allowed per order.", 400, "invalid_argument");
  const quantities = {};
  const uniqueIds = [];
  const merged = new Map();

  for (const raw of items) {
    const productId = typeof raw.productId === "string" ? raw.productId.trim() : "";
    const quantity = Number(raw.quantity);
    if (!productId || productId.length > 128 || !/^[a-zA-Z0-9_-]+$/.test(productId)) {
      throw new ApiError("Invalid product identifier in order items.", 400, "invalid_argument");
    }
    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 50) {
      throw new ApiError("Invalid quantity for product " + productId + ".", 400, "invalid_argument");
    }
    const selectedSize = typeof raw.selectedSize === "string" && raw.selectedSize.trim() ? raw.selectedSize.trim().slice(0, 64) : "";
    const selectedColor = typeof raw.selectedColor === "string" && raw.selectedColor.trim() ? raw.selectedColor.trim().slice(0, 64) : "";
    if (!quantities[productId]) {
      quantities[productId] = 0;
      uniqueIds.push(productId);
    }
    quantities[productId] += quantity;
    const lineKey = productId + "::" + selectedSize + "::" + selectedColor;
    if (merged.has(lineKey)) merged.get(lineKey).quantity += quantity;
    else merged.set(lineKey, {
      productId: productId,
      quantity: quantity,
      selectedSize: selectedSize,
      selectedColor: selectedColor,
    });
  }
  return { quantities: quantities, uniqueIds: uniqueIds, lines: Array.from(merged.values()) };
}

function validateOrderInput(input) {
  if (!input || typeof input !== "object") throw new ApiError("Invalid order payload.", 400, "invalid_argument");
  if (!input.customer || typeof input.customer.fullName !== "string" || !input.customer.fullName.trim()) {
    throw new ApiError("Recipient full name is required.", 400, "invalid_argument");
  }
  const phoneDigits = String(input.customer.phone || "").replace(/[^0-9]/g, "");
  if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    throw new ApiError("A valid contact number (10-15 digits) is required.", 400, "invalid_argument");
  }
  if (!input.shippingAddress || typeof input.shippingAddress.addressLine !== "string" || !input.shippingAddress.addressLine.trim()) {
    throw new ApiError("Complete shipping address is required.", 400, "invalid_argument");
  }
  if (typeof input.shippingAddress.city !== "string" || !input.shippingAddress.city.trim()) {
    throw new ApiError("Shipping city is required.", 400, "invalid_argument");
  }
  if (!VALID_PAYMENTS.includes(input.paymentMethod)) {
    throw new ApiError("Selected payment method is invalid.", 400, "invalid_argument");
  }
}

function paymentEnabled(method, settings) {
  if (method === "cod") return settings.codEnabled !== false;
  if (method === "bank_transfer") return settings.bankTransferEnabled !== false;
  if (method === "easypaisa") return settings.easypaisaEnabled !== false;
  if (method === "jazzcash") return settings.jazzcashEnabled !== false;
  return false;
}

function computeOrder(input, productsById, settings, coupon) {
  const normalized = normalizeItems(input.items);
  for (const id of normalized.uniqueIds) {
    const product = productsById[id];
    if (!product) throw new ApiError("A product in your cart is no longer available.", 409, "product_unavailable");
    if (product.status !== "Approved" || product.isPublished !== true) {
      throw new ApiError("A product in your cart is currently unavailable for order.", 409, "product_unavailable");
    }
    if (!Number.isFinite(Number(product.stock)) || Number(product.stock) < normalized.quantities[id]) {
      throw new ApiError("Only " + Math.max(0, Number(product.stock) || 0) + " unit(s) remain for " + product.title + ".", 409, "insufficient_stock");
    }
  }

  let subtotal = 0;
  const validatedItems = normalized.lines.map((line) => {
    const product = productsById[line.productId];
    const price = Number(product.price);
    const discountPrice = Number(product.discountPrice);
    const hasDiscount = product.discountPrice !== undefined && product.discountPrice !== null &&
      Number.isFinite(discountPrice) && discountPrice >= 0 && discountPrice < price;
    const unitPrice = hasDiscount ? discountPrice : price;
    if (!Number.isFinite(unitPrice) || unitPrice < 0) throw new ApiError("A product has an invalid price.", 409, "invalid_product_price");
    subtotal += unitPrice * line.quantity;
    return {
      productId: line.productId,
      title: String(product.title || "").slice(0, 200),
      image: Array.isArray(product.images) && product.images.length ? String(product.images[0]) : "",
      sku: String(product.sku || ""),
      price: unitPrice,
      quantity: line.quantity,
      ...(line.selectedSize ? { selectedSize: line.selectedSize } : {}),
      ...(line.selectedColor ? { selectedColor: line.selectedColor } : {}),
    };
  });

  let discount = 0;
  let appliedCouponCode;
  if (coupon && coupon.isActive === true) {
    const expired = coupon.expiryDate ? new Date(coupon.expiryDate).getTime() < Date.now() : false;
    if (!expired && subtotal >= Math.max(0, Number(coupon.minOrderAmount) || 0)) {
      if (coupon.discountType === "percentage") {
        const pct = Math.max(0, Math.min(100, Number(coupon.discountValue) || 0));
        discount = Math.round(subtotal * pct / 100);
      } else if (coupon.discountType === "fixed") {
        discount = Math.max(0, Math.min(subtotal, Math.round(Number(coupon.discountValue) || 0)));
      }
      if (discount > 0) appliedCouponCode = String(coupon.code || "").trim().toUpperCase();
    }
  }

  const threshold = typeof settings.freeDeliveryThreshold === "number" ? Math.max(0, settings.freeDeliveryThreshold) : 5000;
  const configuredDelivery = typeof settings.deliveryCharges === "number" ? Math.max(0, settings.deliveryCharges) : 250;
  const deliveryCharges = subtotal >= threshold && subtotal > 0 ? 0 : (subtotal === 0 ? 0 : configuredDelivery);
  return {
    normalized: normalized,
    validatedItems: validatedItems,
    subtotal: subtotal,
    discount: discount,
    deliveryCharges: deliveryCharges,
    total: Math.max(0, subtotal - discount + deliveryCharges),
    appliedCouponCode: appliedCouponCode,
  };
}

function newOrderId() {
  return "NF-" + Date.now().toString(36).toUpperCase() + "-" + Math.floor(1000 + Math.random() * 9000);
}

function isRetryableConflict(error) {
  return error instanceof ApiError && (
    error.status === 409 || error.code === "ABORTED" ||
    error.code === "FAILED_PRECONDITION" ||
    /update time|precondition|concurrent/i.test(error.message)
  );
}

async function placeOrder(env, user, input) {
  validateOrderInput(input);
  if (!user.uid) throw new ApiError("Customer authentication is required.", 401, "unauthenticated");
  const idempotencyKey = typeof input.idempotencyKey === "string" && input.idempotencyKey.trim()
    ? input.idempotencyKey.trim().slice(0, 128) : "";
  const orderId = newOrderId();

  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (idempotencyKey) {
      const existing = await queryDocuments(env, "orders", { userId: user.uid, idempotencyKey: idempotencyKey }, 1);
      if (existing.length) return Object.assign({ id: existing[0].id }, existing[0].data);
    }

    const normalized = normalizeItems(input.items);
    const settingsDoc = await getDocument(env, "settings", "general");
    const settings = settingsDoc ? settingsDoc.data : {};
    if (!paymentEnabled(input.paymentMethod, settings)) {
      throw new ApiError("The selected payment method is currently disabled by store administration.", 409, "payment_disabled");
    }

    const productDocs = await Promise.all(normalized.uniqueIds.map((id) => getDocument(env, "products", id)));
    const productsById = {};
    productDocs.forEach((doc) => { if (doc) productsById[doc.id] = Object.assign({ id: doc.id }, doc.data); });

    let coupon = null;
    const couponCode = typeof input.couponCode === "string" ? input.couponCode.trim().toUpperCase().slice(0, 30) : "";
    if (couponCode) {
      const matches = await queryDocuments(env, "coupons", { code: couponCode }, 1);
      if (matches.length) coupon = matches[0].data;
    }

    const calculation = computeOrder(input, productsById, settings, coupon);
    const nowIso = new Date().toISOString();
    const orderRecord = {
      id: orderId,
      orderNumber: orderId,
      userId: user.uid,
      isGuest: false,
      ...(idempotencyKey ? { idempotencyKey: idempotencyKey } : {}),
      customer: {
        fullName: input.customer.fullName.trim().slice(0, 120),
        phone: input.customer.phone.trim().slice(0, 30),
        whatsapp: String(input.customer.whatsapp || input.customer.phone).trim().slice(0, 30),
        email: user.email || String(input.customer.email || "").trim().slice(0, 256),
      },
      shippingAddress: {
        addressLine: input.shippingAddress.addressLine.trim().slice(0, 500),
        city: input.shippingAddress.city.trim().slice(0, 100),
        ...(input.shippingAddress.postalCode ? { postalCode: String(input.shippingAddress.postalCode).trim().slice(0, 30) } : {}),
      },
      items: calculation.validatedItems,
      subtotal: calculation.subtotal,
      discount: calculation.discount,
      deliveryCharges: calculation.deliveryCharges,
      total: calculation.total,
      ...(calculation.appliedCouponCode ? { couponCode: calculation.appliedCouponCode } : {}),
      paymentMethod: input.paymentMethod,
      status: "Pending",
      ...(typeof input.notes === "string" && input.notes.trim() ? { notes: input.notes.trim().slice(0, 1000) } : {}),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const writes = [];
    for (const id of calculation.normalized.uniqueIds) {
      const productDoc = productDocs.find((doc) => doc && doc.id === id);
      if (!productDoc) throw new ApiError("A product in your cart is no longer available.", 409, "product_unavailable");
      const currentStock = Number(productDoc.data.stock) || 0;
      writes.push(updateWrite(env, "products", id, {
        stock: currentStock - calculation.normalized.quantities[id],
        updatedAt: nowIso,
      }, ["stock", "updatedAt"], productDoc.updateTime));
    }
    writes.push(createWrite(env, "orders", orderId, orderRecord));
    try {
      await commitWrites(env, writes);
      return orderRecord;
    } catch (error) {
      if (isRetryableConflict(error) && attempt < 3) continue;
      throw error;
    }
  }
  throw new ApiError("Inventory changed while your order was being placed. Please try again.", 409, "inventory_conflict");
}

function validDocId(value) {
  return typeof value === "string" && value.length > 0 && value.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(value);
}

async function updateOrder(env, admin, data, isCancel) {
  const orderId = typeof data.orderId === "string" ? data.orderId.trim() : "";
  if (!validDocId(orderId)) throw new ApiError("A valid order ID is required.", 400, "invalid_argument");
  const nextStatus = isCancel ? "Cancelled" : data.status;
  if (!VALID_STATUSES.includes(nextStatus)) throw new ApiError("A valid order status is required.", 400, "invalid_argument");
  const reason = typeof data.reason === "string" ? data.reason.trim().slice(0, 500) : "";

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const orderDoc = await getDocument(env, "orders", orderId);
    if (!orderDoc) throw new ApiError("Order not found.", 404, "not_found");
    const order = orderDoc.data;
    if (order.status === "Cancelled" && nextStatus !== "Cancelled") {
      throw new ApiError("Cancelled orders cannot be reopened after stock restoration.", 409, "failed_precondition");
    }
    if (isCancel && order.status === "Cancelled") {
      throw new ApiError("Order is already cancelled.", 409, "failed_precondition");
    }

    const restock = {};
    if (nextStatus === "Cancelled" && order.status !== "Cancelled" && Array.isArray(order.items)) {
      for (const item of order.items) {
        if (validDocId(item.productId) && Number.isInteger(item.quantity) && item.quantity > 0) {
          restock[item.productId] = (restock[item.productId] || 0) + item.quantity;
        }
      }
    }
    const productIds = Object.keys(restock);
    const productDocs = await Promise.all(productIds.map((id) => getDocument(env, "products", id)));
    const nowIso = new Date().toISOString();
    const writes = [];

    productDocs.forEach((productDoc) => {
      if (!productDoc) return;
      const stock = Math.max(0, Number(productDoc.data.stock) || 0);
      writes.push(updateWrite(env, "products", productDoc.id, {
        stock: stock + restock[productDoc.id],
        updatedAt: nowIso,
      }, ["stock", "updatedAt"], productDoc.updateTime));
    });

    const orderUpdate = { status: nextStatus, updatedAt: nowIso };
    const orderMask = ["status", "updatedAt"];
    if (!isCancel && typeof data.trackingNumber === "string") {
      orderUpdate.trackingNumber = data.trackingNumber.trim().slice(0, 100);
      orderMask.push("trackingNumber");
    }
    if (isCancel) {
      orderUpdate.notes = reason ? (String(order.notes || "") + " [Cancelled: " + reason + "]").trim() : String(order.notes || "");
      orderMask.push("notes");
    }
    writes.push(updateWrite(env, "orders", orderId, orderUpdate, orderMask, orderDoc.updateTime));
    writes.push(createLog(env, admin, isCancel ? "CANCEL_ORDER" : "UPDATE_ORDER_STATUS",
      isCancel
        ? "Cancelled order " + orderId + " and restocked inventory. Reason: " + (reason || "N/A")
        : "Order #" + orderId + " marked as " + nextStatus + " (Tracking: " + (data.trackingNumber || "N/A") + ")"
    ));

    try {
      await commitWrites(env, writes);
      return { ok: true, orderId: orderId, status: nextStatus };
    } catch (error) {
      if (isRetryableConflict(error) && attempt < 2) continue;
      throw error;
    }
  }
  throw new ApiError("The order changed while it was being updated. Refresh and try again.", 409, "order_conflict");
}

async function moderateReview(env, admin, data) {
  const reviewId = typeof data.reviewId === "string" ? data.reviewId.trim() : "";
  const decision = data.decision;
  if (!validDocId(reviewId)) throw new ApiError("A valid review ID is required.", 400, "invalid_argument");
  if (!["approved", "rejected", "pending"].includes(decision)) {
    throw new ApiError("A valid moderation decision is required.", 400, "invalid_argument");
  }

  const reviewDoc = await getDocument(env, "reviews", reviewId);
  if (!reviewDoc) throw new ApiError("Review not found.", 404, "not_found");
  const review = reviewDoc.data;
  const productId = validDocId(review.productId) ? review.productId : "";
  const nowIso = new Date().toISOString();
  const writes = [];
  writes.push(updateWrite(env, "reviews", reviewId, {
    status: decision,
    isApproved: decision === "approved",
    moderatedBy: admin.email || admin.uid,
    moderatedAt: nowIso,
  }, ["status", "isApproved", "moderatedBy", "moderatedAt"], reviewDoc.updateTime));

  if (productId) {
    const [allProductReviews, productDoc] = await Promise.all([
      queryDocuments(env, "reviews", { productId: productId }, 1000),
      getDocument(env, "products", productId),
    ]);
    if (productDoc) {
      const ratings = allProductReviews
        .filter((entry) => entry.id === reviewId ? decision === "approved" : entry.data.status === "approved")
        .map((entry) => Number(entry.id === reviewId ? review.rating : entry.data.rating))
        .filter((rating) => Number.isFinite(rating) && rating >= 1 && rating <= 5);
      const count = ratings.length;
      const average = count > 0 ? Math.round((ratings.reduce((sum, rating) => sum + rating, 0) / count) * 10) / 10 : 5.0;
      writes.push(updateWrite(env, "products", productId, {
        rating: average,
        reviewCount: count,
        updatedAt: nowIso,
      }, ["rating", "reviewCount", "updatedAt"], productDoc.updateTime));
    }
  }

  writes.push(createLog(env, admin, "MODERATE_REVIEW", "Marked review " + reviewId + " as " + decision));
  await commitWrites(env, writes);
  return { ok: true, reviewId: reviewId, status: decision };
}

async function readJsonBody(request) {
  const text = await request.text();
  if (!text || text.length > 65536) throw new ApiError("Request body is empty or too large.", 413, "payload_too_large");
  try { return JSON.parse(text); } catch (_) { throw new ApiError("Request body must be valid JSON.", 400, "invalid_json"); }
}

export default {
  async fetch(request, env) {
    const origin = allowedOrigin(request, env);
    const cors = corsHeaders(origin);

    if (request.method === "OPTIONS") {
      if (request.headers.get("Origin") && !origin) return json({ error: "Origin is not allowed." }, 403);
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);
    if (request.headers.get("Origin") && !origin) return json({ error: "Origin is not allowed." }, 403);

    try {
      if (url.pathname === "/health" && request.method === "GET") {
        return json({
          ok: true,
          service: "nafasat-api",
          stage: "firestore-backend",
          firebaseProject: env.FIREBASE_PROJECT_ID || null,
          firestoreDatabase: env.FIREBASE_DATABASE_ID || null,
          authConfigured: Boolean(env.FIREBASE_API_KEY),
          firestoreCredentialsConfigured: Boolean(env.FIREBASE_SERVICE_ACCOUNT_JSON),
        }, 200, cors);
      }

      if (url.pathname === "/v1/auth/verify" && request.method === "POST") {
        const user = await verifyFirebaseIdToken(request, env);
        return json({ ok: true, user: user }, 200, cors);
      }

      if (request.method !== "POST") return json({ error: "Not found." }, 404, cors);
      const user = await verifyFirebaseIdToken(request, env);
      const body = await readJsonBody(request);

      if (url.pathname === "/v1/orders") {
        const order = await placeOrder(env, user, body);
        return json({ ok: true, order: order }, 200, cors);
      }

      if (url.pathname.startsWith("/v1/admin/")) {
        if (user.admin !== true) throw new ApiError("Administrator custom claim is required.", 403, "permission_denied");
        if (url.pathname === "/v1/admin/orders/status") {
          const result = await updateOrder(env, user, body, false);
          return json(result, 200, cors);
        }
        if (url.pathname === "/v1/admin/orders/cancel") {
          const result = await updateOrder(env, user, body, true);
          return json(result, 200, cors);
        }
        if (url.pathname === "/v1/admin/reviews/moderate") {
          const result = await moderateReview(env, user, body);
          return json(result, 200, cors);
        }
      }

      return json({ error: "Not found." }, 404, cors);
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 500;
      const code = error instanceof ApiError ? error.code : "internal";
      const message = error instanceof Error ? error.message : "Unexpected server error.";
      return json({ error: message, code: code }, status, cors);
    }
  },
};
