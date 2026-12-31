import { apiRequest, getAuthToken, unwrapData } from './apiClient';
import { INITIAL_PROMOTIONS, INITIAL_SITE_CONTENT } from './seedData';

const LOCAL_EXTRAS_KEY = 'tl88_admin_extras_v1';

function loadExtras() {
  try {
    const raw = localStorage.getItem(LOCAL_EXTRAS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  const init = {
    promotions: INITIAL_PROMOTIONS,
    enquiries: [],
    site_content: INITIAL_SITE_CONTENT,
  };
  localStorage.setItem(LOCAL_EXTRAS_KEY, JSON.stringify(init));
  return init;
}

function saveExtras(data) {
  localStorage.setItem(LOCAL_EXTRAS_KEY, JSON.stringify(data));
}

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function computeDiscountPercent(price, oldPrice) {
  const p = Number(price);
  const o = Number(oldPrice);
  if (!o || o <= p || p < 0) return 0;
  return Math.round(((o - p) / o) * 100);
}

export async function uploadMediaFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

// ============================================================================
// NORMALIZERS (Backend camelCase -> UI fields)
// ============================================================================
function normalizeCategory(c) {
  return {
    id: c.id,
    name: c.name || '',
    slug: c.slug || slugify(c.name),
    description: c.description || '',
    image_url: c.image_url || c.imageUrl || c.image || '',
    sort_order: c.sort_order ?? c.sortOrder ?? 0,
    is_active: c.is_active ?? c.isActive ?? true,
  };
}

function normalizeSubCategory(s) {
  return {
    id: s.id,
    category_id: s.categoryId ?? s.category_id ?? s.Category?.id ?? '',
    name: s.name || '',
    slug: s.slug || slugify(s.name),
    sort_order: s.sort_order ?? s.sortOrder ?? 0,
    is_active: s.is_active ?? s.isActive ?? true,
  };
}

function normalizeProduct(p) {
  const images = Array.isArray(p.images)
    ? p.images
    : p.imageUrl
      ? [p.imageUrl]
      : p.image
        ? [p.image]
        : [];
  return {
    id: p.id,
    name: p.name || '',
    slug: p.slug || slugify(p.name),
    brand: p.brand || '',
    sku: p.sku || `SKU-${p.id}`,
    category_id: p.categoryId ?? p.category_id ?? p.Category?.id ?? '',
    sub_category_id: p.subCategoryId ?? p.sub_category_id ?? p.SubCategory?.id ?? '',
    product_type: p.productType ?? p.product_type ?? '',
    price: Number(p.price || 0),
    old_price: p.oldPrice ?? p.old_price ?? null,
    stock: Number(p.stockQuantity ?? p.stock ?? p.Inventory?.quantity ?? 0),
    low_stock_threshold: Number(p.lowStockThreshold ?? p.low_stock_threshold ?? 5),
    sales_count: Number(p.salesCount ?? p.sales_count ?? 0),
    images,
    short_description: p.shortDescription ?? p.short_description ?? p.description ?? '',
    detailed_description: p.detailedDescription ?? p.detailed_description ?? p.description ?? '',
    features: Array.isArray(p.features) ? p.features : [],
    specifications: Array.isArray(p.specifications) ? p.specifications : [],
    material_build: p.materialBuild ?? p.material_build ?? '',
    compatible_brands: Array.isArray(p.compatibleBrands) ? p.compatibleBrands : p.compatible_brands || [],
    compatible_models: Array.isArray(p.compatibleModels) ? p.compatibleModels : p.compatible_models || [],
    year_compatibility: p.yearCompatibility ?? p.year_compatibility ?? '',
    installation_info: p.installationInfo ?? p.installation_info ?? '',
    box_contents: p.boxContents ?? p.box_contents ?? '',
    warranty: p.warranty ?? '',
    gender: p.gender ?? '',
    riding_style: p.ridingStyle ?? p.riding_style ?? '',
    colour_design: p.colourDesign ?? p.colour_design ?? '',
    is_featured: Boolean(p.isFeatured ?? p.is_featured ?? false),
    is_new_arrival: Boolean(p.isNewArrival ?? p.is_new_arrival ?? false),
    is_best_seller: Boolean(p.isBestSeller ?? p.is_best_seller ?? false),
    is_visible: p.isVisible ?? p.is_visible ?? true,
    created_at: p.createdAt ?? p.created_at ?? new Date().toISOString(),
  };
}

function toDisplayOrderStatus(status) {
  const s = String(status || 'PENDING').toUpperCase();
  if (s === 'DELIVERED') return 'Delivered';
  if (s === 'PROCESSING') return 'Processing';
  if (s === 'CONFIRMED') return 'Confirmed';
  if (s === 'SHIPPED') return 'Shipped';
  if (s === 'CANCELLED') return 'Cancelled';
  return 'Pending';
}

function toApiOrderStatus(status) {
  return String(status || 'PENDING').toUpperCase();
}

function toDisplayPaymentStatus(status) {
  const s = String(status || 'PENDING').toUpperCase();
  if (s === 'PAID') return 'Paid';
  if (s === 'FAILED') return 'Failed';
  if (s === 'REFUNDED') return 'Refunded';
  return 'Pending';
}

function toApiPaymentStatus(status) {
  return String(status || 'PENDING').toUpperCase();
}

function normalizeOrder(o) {
  const rawItems = o.items || o.OrderItems || o.orderItems || [];
  const items = rawItems.map((it) => ({
    product_id: it.productId ?? it.product_id ?? it.Product?.id,
    name: it.Product?.name || it.productName || it.name || `Product #${it.productId || ''}`,
    sku: it.Product?.sku || it.sku || '',
    price: Number(it.price ?? it.unitPrice ?? it.Product?.price ?? 0),
    quantity: Number(it.quantity || 1),
  }));

  return {
    id: o.id,
    order_number: o.orderNumber ?? o.order_number ?? `ORD-${o.id}`,
    customer_id: o.customerId ?? o.customer_id ?? o.Customer?.id ?? null,
    customer_name: o.Customer?.name || o.customerName || o.customer_name || o.customer?.name || 'Customer',
    customer_phone: o.Customer?.phone || o.customerPhone || o.customer_phone || o.customer?.phone || '—',
    customer_email: o.Customer?.email || o.customerEmail || o.customer_email || '',
    shipping_address: o.shippingAddress ?? o.shipping_address ?? '',
    items,
    total_amount: Number(o.totalAmount ?? o.total_amount ?? 0),
    payment_method: o.paymentMethod ?? o.payment_method ?? 'Online / Bank Transfer',
    order_status: toDisplayOrderStatus(o.orderStatus ?? o.order_status),
    payment_status: toDisplayPaymentStatus(o.paymentStatus ?? o.payment_status),
    created_at: o.createdAt ?? o.created_at ?? new Date().toISOString(),
  };
}

function normalizeCustomer(c) {
  return {
    id: c.id,
    full_name: c.name || c.full_name || 'Customer',
    phone: c.phone || '—',
    email: c.email || '',
    address: c.address || '',
    created_at: c.createdAt ?? c.created_at ?? new Date().toISOString(),
  };
}

function normalizeEnquiry(e) {
  return {
    id: e.id,
    name: e.name || 'Customer',
    phone: e.phone || '—',
    email: e.email || '',
    topic: e.topic || 'General',
    motorcycle_model: e.motorcycleModel ?? e.motorcycle_model ?? '',
    message: e.message || '',
    status: e.status || 'New',
    admin_notes: e.adminNotes ?? e.admin_notes ?? '',
    created_at: e.createdAt ?? e.created_at ?? new Date().toISOString(),
  };
}

// ============================================================================
// FETCH ALL ADMIN STORE DATA
// ============================================================================
export async function fetchAllStoreData() {
  if (!getAuthToken()) {
    const extras = loadExtras();
    return {
      categories: [],
      sub_categories: [],
      filter_options: [],
      filters: [],
      products: [],
      product_reviews: [],
      promotions: extras.promotions,
      site_content: extras.site_content,
    };
  }

  const [catRes, subRes, prodRes, filterRes] = await Promise.all([
    apiRequest('/api/admin/categories'),
    apiRequest('/api/admin/subcategories'),
    apiRequest('/api/admin/products'),
    apiRequest('/api/admin/filters'),
  ]);

  const categories = unwrapData(catRes, []).map(normalizeCategory);
  const sub_categories = unwrapData(subRes, []).map(normalizeSubCategory);
  const products = unwrapData(prodRes, []).map(normalizeProduct);
  const rawFilters = unwrapData(filterRes, []);

  // Fetch options for each filter group
  const optionsLists = await Promise.all(
    rawFilters.map(async (f) => {
      try {
        const optRes = await apiRequest(`/api/admin/filters/${f.id}/options`);
        return unwrapData(optRes, []).map((opt) => ({
          id: opt.id,
          filter_id: f.id,
          filter_name: f.name,
          filter_type: f.slug || slugify(f.name),
          value: opt.value,
          slug: opt.slug || slugify(opt.value),
          is_active: true,
        }));
      } catch {
        return [];
      }
    })
  );

  const extras = loadExtras();
  return {
    categories,
    sub_categories,
    filters: rawFilters,
    filter_options: optionsLists.flat(),
    products,
    product_reviews: [],
    promotions: extras.promotions,
    site_content: extras.site_content,
  };
}

export async function fetchAdminPrivateData() {
  const extras = loadExtras();
  if (!getAuthToken()) {
    return {
      orders: [],
      customers: [],
      inventory: [],
      enquiries: extras.enquiries,
      stock_movements: [],
      activity_logs: [],
    };
  }

  const [ordRes, custRes, invRes, enqRes] = await Promise.all([
    apiRequest('/api/admin/orders').catch(() => []),
    apiRequest('/api/admin/customers').catch(() => []),
    apiRequest('/api/admin/inventory').catch(() => []),
    apiRequest('/api/admin/enquiries').catch(() => []),
  ]);

  const orders = unwrapData(ordRes, []).map(normalizeOrder);
  const customers = unwrapData(custRes, []).map(normalizeCustomer);
  const inventory = unwrapData(invRes, []);
  const enquiries = unwrapData(enqRes, []).map(normalizeEnquiry);

  return {
    orders,
    customers,
    inventory,
    enquiries,
    stock_movements: [],
    activity_logs: [],
  };
}

export async function fetchProductStockHistory(productId) {
  const res = await apiRequest(`/api/admin/inventory/history/${productId}`);
  return unwrapData(res, []);
}

// ============================================================================
// CATEGORIES & SUB-CATEGORIES CRUD (Admin API)
// ============================================================================
export async function saveCategory(payload) {
  const body = {
    name: payload.name,
    slug: payload.slug || slugify(payload.name),
  };
  if (payload.id) {
    const res = await apiRequest(`/api/admin/categories/${payload.id}`, { method: 'PUT', body });
    return normalizeCategory(unwrapData(res, { ...payload, ...body }));
  }
  const res = await apiRequest('/api/admin/categories', { method: 'POST', body });
  return normalizeCategory(unwrapData(res, { ...payload, ...body }));
}

export async function deleteCategory(id) {
  await apiRequest(`/api/admin/categories/${id}`, { method: 'DELETE' });
}

export async function saveSubCategory(payload) {
  const body = {
    name: payload.name,
    slug: payload.slug || slugify(payload.name),
    categoryId: Number(payload.category_id),
  };
  if (payload.id) {
    const res = await apiRequest(`/api/admin/subcategories/${payload.id}`, { method: 'PUT', body });
    return normalizeSubCategory(unwrapData(res, { ...payload, ...body }));
  }
  const res = await apiRequest('/api/admin/subcategories', { method: 'POST', body });
  return normalizeSubCategory(unwrapData(res, { ...payload, ...body }));
}

export async function deleteSubCategory(id) {
  await apiRequest(`/api/admin/subcategories/${id}`, { method: 'DELETE' });
}

// ============================================================================
// FILTERS & FILTER OPTIONS CRUD (Admin API)
// ============================================================================
export async function saveFilterGroup(name, id) {
  const body = { name, slug: slugify(name) };
  if (id) {
    return apiRequest(`/api/admin/filters/${id}`, { method: 'PUT', body });
  }
  return apiRequest('/api/admin/filters', { method: 'POST', body });
}

export async function deleteFilterGroup(id) {
  await apiRequest(`/api/admin/filters/${id}`, { method: 'DELETE' });
}

export async function saveFilterOption(payload) {
  const body = {
    value: payload.value,
    slug: payload.slug || slugify(payload.value),
  };
  if (payload.id) {
    return apiRequest(`/api/admin/filters/options/${payload.id}`, { method: 'PUT', body });
  }
  return apiRequest(`/api/admin/filters/${payload.filter_id}/options`, { method: 'POST', body });
}

export async function deleteFilterOption(id) {
  await apiRequest(`/api/admin/filters/options/${id}`, { method: 'DELETE' });
}

// ============================================================================
// PRODUCTS CRUD (Admin API)
// ============================================================================
export async function saveProduct(payload) {
  const body = {
    name: payload.name,
    slug: payload.slug || slugify(payload.name),
    price: Number(payload.price),
    categoryId: Number(payload.category_id),
    ...(payload.sub_category_id ? { subCategoryId: Number(payload.sub_category_id) } : {}),
    stockQuantity: Number(payload.stock ?? 0),
    description: payload.detailed_description || payload.short_description || '',
    brand: payload.brand || undefined,
    sku: payload.sku || undefined,
  };

  if (payload.id) {
    const res = await apiRequest(`/api/admin/products/${payload.id}`, { method: 'PUT', body });
    return normalizeProduct(unwrapData(res, payload));
  }
  const res = await apiRequest('/api/admin/products', { method: 'POST', body });
  return normalizeProduct(unwrapData(res, payload));
}

export async function deleteProduct(id) {
  await apiRequest(`/api/admin/products/${id}`, { method: 'DELETE' });
}

// ============================================================================
// ORDERS & CUSTOMERS (Admin API)
// ============================================================================
export async function updateOrderStatus(order, nextOrderStatus, nextPaymentStatus) {
  const res = await apiRequest(`/api/admin/orders/${order.id}/status`, {
    method: 'PATCH',
    body: {
      orderStatus: toApiOrderStatus(nextOrderStatus),
      paymentStatus: toApiPaymentStatus(nextPaymentStatus),
    },
  });
  return res;
}

export async function deleteOrder(id) {
  await apiRequest(`/api/admin/orders/${id}`, { method: 'DELETE' });
}

export async function deleteCustomer(id) {
  await apiRequest(`/api/admin/customers/${id}`, { method: 'DELETE' });
}

// ============================================================================
// PROMOTIONS & ENQUIRIES (Local fallback until backend adds endpoints)
// ============================================================================
export async function savePromotion(payload) {
  const extras = loadExtras();
  const clean = { ...payload };
  if (clean.id) {
    extras.promotions = extras.promotions.map((p) => (p.id === clean.id ? { ...p, ...clean } : p));
  } else {
    clean.id = `promo-${Date.now()}`;
    extras.promotions = [clean, ...extras.promotions];
  }
  saveExtras(extras);
  return clean;
}

export async function deletePromotion(id) {
  const extras = loadExtras();
  extras.promotions = extras.promotions.filter((p) => p.id !== id);
  saveExtras(extras);
}

export async function updateEnquiry(id, status, adminNotes) {
  const body = { status, adminNotes, admin_notes: adminNotes };
  try {
    return await apiRequest(`/api/admin/enquiries/${id}`, { method: 'PUT', body });
  } catch {
    return apiRequest(`/api/admin/enquiries/${id}/status`, { method: 'PATCH', body });
  }
}

export async function deleteEnquiry(id) {
  await apiRequest(`/api/admin/enquiries/${id}`, { method: 'DELETE' });
}
