export const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');
const TOKEN_KEY = 'tl88_admin_token';
const USER_KEY = 'tl88_admin_user';

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setAuthSession(token, user) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function getStoredAdminUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearAuthSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export async function apiRequest(path, { method = 'GET', body, headers = {} } = {}) {
  const token = getAuthToken();
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  const finalHeaders = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...headers,
  };

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: finalHeaders,
    body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
  });

  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { message: text };
  }

  if (!res.ok) {
    if (res.status === 401) {
      clearAuthSession();
    }
    const msg = json?.message || json?.error || `Request failed (${res.status})`;
    throw new Error(msg);
  }

  return json;
}

export function unwrapData(payload, fallback = []) {
  if (payload == null) return fallback;
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.data)) return payload.data;
  if (payload.data && typeof payload.data === 'object') return payload.data;
  if (Array.isArray(payload.categories)) return payload.categories;
  if (Array.isArray(payload.subcategories)) return payload.subcategories;
  if (Array.isArray(payload.products)) return payload.products;
  if (Array.isArray(payload.filters)) return payload.filters;
  if (Array.isArray(payload.options)) return payload.options;
  if (Array.isArray(payload.orders)) return payload.orders;
  if (Array.isArray(payload.customers)) return payload.customers;
  if (Array.isArray(payload.enquiries)) return payload.enquiries;
  if (Array.isArray(payload.inventory)) return payload.inventory;
  if (Array.isArray(payload.history)) return payload.history;
  return payload;
}
