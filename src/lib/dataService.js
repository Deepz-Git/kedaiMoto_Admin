import { isSupabaseConfigured, supabase } from './supabase';
import {
  INITIAL_CATEGORIES,
  INITIAL_CUSTOMERS,
  INITIAL_FILTER_OPTIONS,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_PROMOTIONS,
  INITIAL_SITE_CONTENT,
  INITIAL_SUB_CATEGORIES,
} from './seedData';

const STORE_KEY = 'tl88_store_v2';

function loadLocalStore() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore corrupted local storage
  }
  const initial = {
    categories: INITIAL_CATEGORIES,
    sub_categories: INITIAL_SUB_CATEGORIES,
    filter_options: INITIAL_FILTER_OPTIONS,
    products: INITIAL_PRODUCTS,
    product_reviews: [],
    promotions: INITIAL_PROMOTIONS,
    stock_movements: [],
    customers: INITIAL_CUSTOMERS,
    orders: INITIAL_ORDERS,
    enquiries: [],
    site_content: INITIAL_SITE_CONTENT,
    activity_logs: [],
  };
  localStorage.setItem(STORE_KEY, JSON.stringify(initial));
  return initial;
}

function saveLocalStore(store) {
  localStorage.setItem(STORE_KEY, JSON.stringify(store));
}

function uid(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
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

export async function uploadMediaFile(file, folder = 'products') {
  if (isSupabaseConfigured && supabase) {
    const ext = file.name.split('.').pop() || 'png';
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage.from('store-media').upload(path, file);
    if (error) throw new Error(error.message);
    const { data } = supabase.storage.from('store-media').getPublicUrl(path);
    return data.publicUrl;
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export async function logActivity(actorEmail, action, entityType, details) {
  const entry = {
    id: uid('log'),
    actor_email: actorEmail || 'admin@kedaimotorrs.my',
    action,
    entity_type: entityType,
    details,
    created_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured && supabase) {
    await supabase.from('activity_logs').insert([
      {
        actor_email: entry.actor_email,
        action: entry.action,
        entity_type: entry.entity_type,
        details: entry.details,
      },
    ]);
    return;
  }

  const store = loadLocalStore();
  store.activity_logs = [entry, ...store.activity_logs].slice(0, 150);
  saveLocalStore(store);
}

// ============================================================================
// FETCH ALL STORE DATA
// ============================================================================
export async function fetchAllStoreData() {
  if (isSupabaseConfigured && supabase) {
    const [
      catRes,
      subRes,
      foRes,
      prodRes,
      revRes,
      promoRes,
      siteRes,
    ] = await Promise.all([
      supabase.from('categories').select('*').order('sort_order'),
      supabase.from('sub_categories').select('*').order('sort_order'),
      supabase.from('filter_options').select('*').order('sort_order'),
      supabase.from('products').select('*').order('created_at', { ascending: false }),
      supabase.from('product_reviews').select('*').order('created_at', { ascending: false }),
      supabase.from('promotions').select('*').order('created_at', { ascending: false }),
      supabase.from('site_content').select('*').eq('id', 'main').maybeSingle(),
    ]);

    return {
      categories: catRes.data || [],
      sub_categories: subRes.data || [],
      filter_options: foRes.data || [],
      products: prodRes.data || [],
      product_reviews: revRes.data || [],
      promotions: promoRes.data || [],
      site_content: siteRes.data || INITIAL_SITE_CONTENT,
    };
  }

  const store = loadLocalStore();
  return {
    categories: store.categories,
    sub_categories: store.sub_categories,
    filter_options: store.filter_options,
    products: store.products,
    product_reviews: store.product_reviews,
    promotions: store.promotions,
    site_content: store.site_content,
  };
}

export async function fetchAdminPrivateData() {
  if (isSupabaseConfigured && supabase) {
    const [ordRes, custRes, enqRes, movRes, logRes] = await Promise.all([
      supabase.from('orders').select('*').order('created_at', { ascending: false }),
      supabase.from('customers').select('*').order('created_at', { ascending: false }),
      supabase.from('enquiries').select('*').order('created_at', { ascending: false }),
      supabase.from('stock_movements').select('*').order('created_at', { ascending: false }),
      supabase.from('activity_logs').select('*').order('created_at', { ascending: false }).limit(100),
    ]);

    return {
      orders: ordRes.data || [],
      customers: custRes.data || [],
      enquiries: enqRes.data || [],
      stock_movements: movRes.data || [],
      activity_logs: logRes.data || [],
    };
  }

  const store = loadLocalStore();
  return {
    orders: store.orders,
    customers: store.customers,
    enquiries: store.enquiries,
    stock_movements: store.stock_movements,
    activity_logs: store.activity_logs,
  };
}

// ============================================================================
// CATEGORIES & SUB-CATEGORIES CRUD
// ============================================================================
export async function saveCategory(payload, actorEmail) {
  const clean = {
    ...payload,
    slug: payload.slug || slugify(payload.name),
    updated_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured && supabase) {
    if (clean.id) {
      const { data, error } = await supabase.from('categories').update(clean).eq('id', clean.id).select().single();
      if (error) throw new Error(error.message);
      await logActivity(actorEmail, 'Updated Category', 'category', clean.name);
      return data;
    }
    const { data, error } = await supabase.from('categories').insert([clean]).select().single();
    if (error) throw new Error(error.message);
    await logActivity(actorEmail, 'Created Category', 'category', clean.name);
    return data;
  }

  const store = loadLocalStore();
  if (clean.id) {
    store.categories = store.categories.map((c) => (c.id === clean.id ? { ...c, ...clean } : c));
  } else {
    clean.id = uid('cat');
    clean.created_at = new Date().toISOString();
    store.categories = [...store.categories, clean];
  }
  saveLocalStore(store);
  await logActivity(actorEmail, payload.id ? 'Updated Category' : 'Created Category', 'category', clean.name);
  return clean;
}

export async function deleteCategory(id, name, actorEmail) {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('categories').delete().eq('id', id);
    if (error) throw new Error(error.message);
    await logActivity(actorEmail, 'Deleted Category', 'category', name);
    return;
  }
  const store = loadLocalStore();
  store.categories = store.categories.filter((c) => c.id !== id);
  store.sub_categories = store.sub_categories.filter((s) => s.category_id !== id);
  saveLocalStore(store);
  await logActivity(actorEmail, 'Deleted Category', 'category', name);
}

export async function saveSubCategory(payload, actorEmail) {
  const clean = {
    ...payload,
    slug: payload.slug || slugify(payload.name),
  };

  if (isSupabaseConfigured && supabase) {
    if (clean.id) {
      const { data, error } = await supabase.from('sub_categories').update(clean).eq('id', clean.id).select().single();
      if (error) throw new Error(error.message);
      return data;
    }
    const { data, error } = await supabase.from('sub_categories').insert([clean]).select().single();
    if (error) throw new Error(error.message);
    await logActivity(actorEmail, 'Added Subcategory', 'sub_category', clean.name);
    return data;
  }

  const store = loadLocalStore();
  if (clean.id) {
    store.sub_categories = store.sub_categories.map((s) => (s.id === clean.id ? { ...s, ...clean } : s));
  } else {
    clean.id = uid('sub');
    store.sub_categories = [...store.sub_categories, clean];
  }
  saveLocalStore(store);
  await logActivity(actorEmail, 'Saved Subcategory', 'sub_category', clean.name);
  return clean;
}

export async function deleteSubCategory(id) {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('sub_categories').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }
  const store = loadLocalStore();
  store.sub_categories = store.sub_categories.filter((s) => s.id !== id);
  saveLocalStore(store);
}

// ============================================================================
// FILTER OPTIONS CRUD
// ============================================================================
export async function saveFilterOption(payload) {
  if (isSupabaseConfigured && supabase) {
    if (payload.id) {
      const { data, error } = await supabase.from('filter_options').update(payload).eq('id', payload.id).select().single();
      if (error) throw new Error(error.message);
      return data;
    }
    const { data, error } = await supabase.from('filter_options').insert([payload]).select().single();
    if (error) throw new Error(error.message);
    return data;
  }
  const store = loadLocalStore();
  if (payload.id) {
    store.filter_options = store.filter_options.map((f) => (f.id === payload.id ? { ...f, ...payload } : f));
  } else {
    payload.id = uid('fo');
    store.filter_options = [...store.filter_options, payload];
  }
  saveLocalStore(store);
  return payload;
}

export async function deleteFilterOption(id) {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('filter_options').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }
  const store = loadLocalStore();
  store.filter_options = store.filter_options.filter((f) => f.id !== id);
  saveLocalStore(store);
}

// ============================================================================
// PRODUCTS & INVENTORY CRUD
// ============================================================================
export async function saveProduct(payload, actorEmail) {
  const clean = {
    ...payload,
    slug: payload.slug || `${slugify(payload.name)}-${slugify(payload.sku)}`,
    price: Number(payload.price),
    old_price: payload.old_price ? Number(payload.old_price) : null,
    stock: Number(payload.stock || 0),
    low_stock_threshold: Number(payload.low_stock_threshold ?? 5),
    updated_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured && supabase) {
    if (clean.id) {
      const { data, error } = await supabase.from('products').update(clean).eq('id', clean.id).select().single();
      if (error) throw new Error(error.message);
      await logActivity(actorEmail, 'Updated Product', 'product', `${clean.name} (${clean.sku})`);
      return data;
    }
    const { data, error } = await supabase.from('products').insert([clean]).select().single();
    if (error) throw new Error(error.message);
    await logActivity(actorEmail, 'Created Product', 'product', `${clean.name} (${clean.sku})`);
    return data;
  }

  const store = loadLocalStore();
  if (clean.id) {
    store.products = store.products.map((p) => (p.id === clean.id ? { ...p, ...clean } : p));
  } else {
    clean.id = uid('prod');
    clean.sales_count = 0;
    clean.created_at = new Date().toISOString();
    store.products = [clean, ...store.products];
  }
  saveLocalStore(store);
  await logActivity(actorEmail, payload.id ? 'Updated Product' : 'Created Product', 'product', `${clean.name} (${clean.sku})`);
  return clean;
}

export async function deleteProduct(id, name, actorEmail) {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('products').delete().eq('id', id);
    if (error) throw new Error(error.message);
    await logActivity(actorEmail, 'Deleted Product', 'product', name);
    return;
  }
  const store = loadLocalStore();
  store.products = store.products.filter((p) => p.id !== id);
  saveLocalStore(store);
  await logActivity(actorEmail, 'Deleted Product', 'product', name);
}

export async function adjustProductStock(product, delta, reason, actorEmail) {
  const previousStock = Number(product.stock || 0);
  const newStock = Math.max(0, previousStock + Number(delta));

  const movement = {
    id: uid('mov'),
    product_id: product.id,
    product_name: product.name,
    change_qty: Number(delta),
    previous_stock: previousStock,
    new_stock: newStock,
    reason: reason || 'Manual stock adjustment',
    actor_email: actorEmail || 'admin',
    created_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured && supabase) {
    const { error: uErr } = await supabase.from('products').update({ stock: newStock }).eq('id', product.id);
    if (uErr) throw new Error(uErr.message);
    await supabase.from('stock_movements').insert([
      {
        product_id: movement.product_id,
        product_name: movement.product_name,
        change_qty: movement.change_qty,
        previous_stock: movement.previous_stock,
        new_stock: movement.new_stock,
        reason: movement.reason,
        actor_email: movement.actor_email,
      },
    ]);
    await logActivity(actorEmail, 'Adjusted Stock', 'inventory', `${product.name}: ${previousStock} -> ${newStock}`);
    return newStock;
  }

  const store = loadLocalStore();
  store.products = store.products.map((p) => (p.id === product.id ? { ...p, stock: newStock } : p));
  store.stock_movements = [movement, ...store.stock_movements];
  saveLocalStore(store);
  await logActivity(actorEmail, 'Adjusted Stock', 'inventory', `${product.name}: ${previousStock} -> ${newStock}`);
  return newStock;
}

// ============================================================================
// PROMOTIONS CRUD
// ============================================================================
export async function savePromotion(payload, actorEmail) {
  const clean = { ...payload };
  if (isSupabaseConfigured && supabase) {
    if (clean.id) {
      const { data, error } = await supabase.from('promotions').update(clean).eq('id', clean.id).select().single();
      if (error) throw new Error(error.message);
      await logActivity(actorEmail, 'Updated Promotion', 'promotion', clean.title);
      return data;
    }
    const { data, error } = await supabase.from('promotions').insert([clean]).select().single();
    if (error) throw new Error(error.message);
    await logActivity(actorEmail, 'Created Promotion', 'promotion', clean.title);
    return data;
  }

  const store = loadLocalStore();
  if (clean.id) {
    store.promotions = store.promotions.map((p) => (p.id === clean.id ? { ...p, ...clean } : p));
  } else {
    clean.id = uid('promo');
    clean.created_at = new Date().toISOString();
    store.promotions = [clean, ...store.promotions];
  }
  saveLocalStore(store);
  await logActivity(actorEmail, payload.id ? 'Updated Promotion' : 'Created Promotion', 'promotion', clean.title);
  return clean;
}

export async function deletePromotion(id, title, actorEmail) {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('promotions').delete().eq('id', id);
    if (error) throw new Error(error.message);
    await logActivity(actorEmail, 'Deleted Promotion', 'promotion', title);
    return;
  }
  const store = loadLocalStore();
  store.promotions = store.promotions.filter((p) => p.id !== id);
  saveLocalStore(store);
  await logActivity(actorEmail, 'Deleted Promotion', 'promotion', title);
}

// ============================================================================
// ORDERS, CUSTOMERS, ENQUIRIES, REVIEWS, SITE CONTENT
// ============================================================================
export async function submitOrder(orderPayload) {
  const orderNumber = `TL88-${Date.now().toString().slice(-6)}`;
  const record = {
    ...orderPayload,
    order_number: orderNumber,
    order_status: 'Pending',
    payment_status: orderPayload.payment_status || 'Pending',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured && supabase) {
    const { data: cust } = await supabase
      .from('customers')
      .insert([
        {
          full_name: orderPayload.customer_name,
          phone: orderPayload.customer_phone,
          email: orderPayload.customer_email || null,
          address: orderPayload.shipping_address,
        },
      ])
      .select()
      .maybeSingle();

    const { data, error } = await supabase
      .from('orders')
      .insert([{ ...record, customer_id: cust?.id || null }])
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  }

  const store = loadLocalStore();
  const custId = uid('cust');
  const existingCust = store.customers.find((c) => c.phone === orderPayload.customer_phone);
  if (!existingCust) {
    store.customers = [
      {
        id: custId,
        full_name: orderPayload.customer_name,
        phone: orderPayload.customer_phone,
        email: orderPayload.customer_email || '',
        address: orderPayload.shipping_address,
        created_at: new Date().toISOString(),
      },
      ...store.customers,
    ];
  }
  record.id = uid('ord');
  record.customer_id = existingCust ? existingCust.id : custId;
  store.orders = [record, ...store.orders];
  saveLocalStore(store);
  return record;
}

export async function updateOrderStatus(order, nextOrderStatus, nextPaymentStatus, actorEmail) {
  const wasConfirmed = ['Confirmed', 'Processing', 'Shipped', 'Delivered'].includes(order.order_status);
  const willBeConfirmed = ['Confirmed', 'Processing', 'Shipped', 'Delivered'].includes(nextOrderStatus);

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('orders')
      .update({
        order_status: nextOrderStatus,
        payment_status: nextPaymentStatus,
        updated_at: new Date().toISOString(),
      })
      .eq('id', order.id)
      .select()
      .single();
    if (error) throw new Error(error.message);

    // Deduct stock once when transitioning from Pending to Confirmed/Processing/etc.
    if (!wasConfirmed && willBeConfirmed && Array.isArray(order.items)) {
      for (const item of order.items) {
        const { data: prod } = await supabase.from('products').select('*').eq('id', item.product_id).maybeSingle();
        if (prod) {
          await adjustProductStock(prod, -Number(item.quantity), `Order ${order.order_number} confirmed`, actorEmail);
        }
      }
    }
    await logActivity(actorEmail, 'Updated Order', 'order', `${order.order_number} -> ${nextOrderStatus}`);
    return data;
  }

  const store = loadLocalStore();
  store.orders = store.orders.map((o) =>
    o.id === order.id
      ? {
          ...o,
          order_status: nextOrderStatus,
          payment_status: nextPaymentStatus,
          updated_at: new Date().toISOString(),
        }
      : o
  );

  if (!wasConfirmed && willBeConfirmed && Array.isArray(order.items)) {
    for (const item of order.items) {
      const prod = store.products.find((p) => p.id === item.product_id);
      if (prod) {
        const prev = Number(prod.stock || 0);
        const next = Math.max(0, prev - Number(item.quantity));
        prod.stock = next;
        prod.sales_count = Number(prod.sales_count || 0) + Number(item.quantity);
        store.stock_movements = [
          {
            id: uid('mov'),
            product_id: prod.id,
            product_name: prod.name,
            change_qty: -Number(item.quantity),
            previous_stock: prev,
            new_stock: next,
            reason: `Order ${order.order_number} confirmed`,
            actor_email: actorEmail || 'admin',
            created_at: new Date().toISOString(),
          },
          ...store.stock_movements,
        ];
      }
    }
  }
  saveLocalStore(store);
  await logActivity(actorEmail, 'Updated Order', 'order', `${order.order_number} -> ${nextOrderStatus}`);
  return { ...order, order_status: nextOrderStatus, payment_status: nextPaymentStatus };
}

export async function submitEnquiry(payload) {
  const record = {
    ...payload,
    status: 'New',
    admin_notes: '',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.from('enquiries').insert([record]).select().single();
    if (error) throw new Error(error.message);
    return data;
  }

  const store = loadLocalStore();
  record.id = uid('enq');
  store.enquiries = [record, ...store.enquiries];
  saveLocalStore(store);
  return record;
}

export async function updateEnquiry(id, status, adminNotes, actorEmail) {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('enquiries')
      .update({ status, admin_notes: adminNotes, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    await logActivity(actorEmail, 'Updated Enquiry', 'enquiry', `Status -> ${status}`);
    return data;
  }

  const store = loadLocalStore();
  store.enquiries = store.enquiries.map((e) =>
    e.id === id ? { ...e, status, admin_notes: adminNotes, updated_at: new Date().toISOString() } : e
  );
  saveLocalStore(store);
  await logActivity(actorEmail, 'Updated Enquiry', 'enquiry', `Status -> ${status}`);
}

export async function submitReview(payload) {
  const record = {
    ...payload,
    is_approved: true,
    created_at: new Date().toISOString(),
  };
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.from('product_reviews').insert([record]).select().single();
    if (error) throw new Error(error.message);
    return data;
  }
  const store = loadLocalStore();
  record.id = uid('rev');
  store.product_reviews = [record, ...store.product_reviews];
  saveLocalStore(store);
  return record;
}

export async function saveSiteContent(payload, actorEmail) {
  const clean = { ...payload, id: 'main', updated_at: new Date().toISOString() };
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.from('site_content').upsert([clean]).select().single();
    if (error) throw new Error(error.message);
    await logActivity(actorEmail, 'Updated Site Content', 'site_content', 'Updated storefront configuration');
    return data;
  }

  const store = loadLocalStore();
  store.site_content = clean;
  saveLocalStore(store);
  await logActivity(actorEmail, 'Updated Site Content', 'site_content', 'Updated storefront configuration');
  return clean;
}
