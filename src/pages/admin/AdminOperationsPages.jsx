import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import {
  deleteEnquiry,
  deletePromotion,
  fetchAdminPrivateData,
  fetchProductStockHistory,
  savePromotion,
  updateEnquiry,
  updateOrderStatus,
} from '../../lib/dataService';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';

// ============================================================================
// 1. INVENTORY MANAGEMENT (Automatic from /api/admin/inventory & Orders)
// ============================================================================
export function AdminInventoryPage() {
  const { products, categories } = useStore();
  const [inventoryRows, setInventoryRows] = useState([]);
  const [selectedProd, setSelectedProd] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    fetchAdminPrivateData().then((d) => setInventoryRows(d.inventory || []));
  }, [products]);

  async function loadHistory(product) {
    setSelectedProd(product);
    setHistoryLoading(true);
    try {
      const rows = await fetchProductStockHistory(product.id);
      setHistory(rows);
    } catch {
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  }

  const enrichedProducts = products.map((p) => {
    const inv = inventoryRows.find((r) => r.productId === p.id || r.Product?.id === p.id);
    const liveStock = inv ? Number(inv.quantity ?? inv.stockQuantity ?? p.stock) : p.stock;
    return { ...p, stock: liveStock };
  });

  const inStockCount = enrichedProducts.filter((p) => p.stock > (p.low_stock_threshold ?? 5)).length;
  const lowStockCount = enrichedProducts.filter((p) => p.stock > 0 && p.stock <= (p.low_stock_threshold ?? 5)).length;
  const outOfStockCount = enrichedProducts.filter((p) => p.stock <= 0).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '14px' }}>
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Total Products</div>
          <div style={{ fontSize: '1.45rem', fontWeight: 800 }}>{enrichedProducts.length}</div>
        </div>
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Healthy Stock</div>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--success)' }}>{inStockCount}</div>
        </div>
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Low Stock Alerts</div>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--warning)' }}>{lowStockCount}</div>
        </div>
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Out of Stock</div>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--danger)' }}>{outOfStockCount}</div>
        </div>
      </div>

      <div className="card table-wrap">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Automatic Product Inventory</h2>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Synced from /api/admin/inventory &amp; website Orders
          </span>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Category</th>
              <th>Current Stock</th>
              <th>Alert Status</th>
              <th>History</th>
            </tr>
          </thead>
          <tbody>
            {enrichedProducts.map((p) => {
              const cat = categories.find((c) => c.id === p.category_id);
              const isOut = p.stock <= 0;
              const isLow = p.stock > 0 && p.stock <= (p.low_stock_threshold ?? 5);
              return (
                <tr key={p.id}>
                  <td>
                    <strong>{p.name}</strong>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{p.sku}</div>
                  </td>
                  <td>{cat?.name || '—'}</td>
                  <td><strong>{p.stock}</strong></td>
                  <td>
                    <span className={`badge ${isOut ? 'badge-red' : isLow ? 'badge-amber' : 'badge-green'}`}>
                      {isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'Healthy'}
                    </span>
                  </td>
                  <td>
                    <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.8rem' }} onClick={() => loadHistory(p)}>
                      View History
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {selectedProd && (
        <div className="card table-wrap">
          <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '12px' }}>
            Stock History — {selectedProd.name}
          </h2>
          {historyLoading ? (
            <p style={{ color: 'var(--text-muted)' }}>Loading stock history...</p>
          ) : history.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>No stock history found for this product.</p>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Quantity</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h, i) => (
                  <tr key={h.id || i}>
                    <td>{new Date(h.createdAt || h.created_at || Date.now()).toLocaleString()}</td>
                    <td><span className="badge" style={{ background: '#f1f5f9' }}>{h.type || 'ADJUST'}</span></td>
                    <td><strong>{h.quantity}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 2. PROMOTIONS MANAGEMENT
// ============================================================================
export function AdminPromotionsPage() {
  const { promotions, products, refreshCatalog } = useStore();
  const { staffProfile } = useAuth();
  const [form, setForm] = useState({
    id: '',
    title: '',
    description: '',
    discount_type: 'percentage',
    discount_value: 25,
    product_ids: [],
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    is_active: true,
  });

  function toggleProd(id) {
    setForm((p) => ({
      ...p,
      product_ids: p.product_ids.includes(id) ? p.product_ids.filter((x) => x !== id) : [...p.product_ids, id],
    }));
  }

  async function handleSave(e) {
    e.preventDefault();
    await savePromotion(
      {
        ...(form.id ? { id: form.id } : {}),
        title: form.title,
        description: form.description,
        discount_type: form.discount_type,
        discount_value: Number(form.discount_value),
        product_ids: form.product_ids,
        start_date: new Date(form.start_date).toISOString(),
        end_date: new Date(`${form.end_date}T23:59:59`).toISOString(),
        is_active: form.is_active,
      },
      staffProfile?.email
    );
    setForm({
      id: '',
      title: '',
      description: '',
      discount_type: 'percentage',
      discount_value: 25,
      product_ids: [],
      start_date: new Date().toISOString().slice(0, 10),
      end_date: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
      is_active: true,
    });
    await refreshCatalog();
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '20px', alignItems: 'start' }}>
      <form onSubmit={handleSave} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>{form.id ? 'Edit Promotion' : 'Create Promotion Campaign'}</h2>
        <input className="form-input" placeholder="Campaign Title *" value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} required />
        <textarea rows={2} className="form-input" placeholder="Description" value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <select className="form-input" value={form.discount_type} onChange={(e) => setForm((p) => ({ ...p, discount_type: e.target.value }))}>
            <option value="percentage">Percentage (%)</option>
            <option value="fixed">Fixed (RM)</option>
          </select>
          <input type="number" className="form-input" value={form.discount_value} onChange={(e) => setForm((p) => ({ ...p, discount_value: e.target.value }))} required />
          <input type="date" className="form-input" value={form.start_date} onChange={(e) => setForm((p) => ({ ...p, start_date: e.target.value }))} required />
          <input type="date" className="form-input" value={form.end_date} onChange={(e) => setForm((p) => ({ ...p, end_date: e.target.value }))} required />
        </div>
        <div>
          <div className="form-label" style={{ marginBottom: '6px' }}>Select Products ({form.product_ids.length} selected)</div>
          <div style={{ maxHeight: '160px', overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {products.map((pr) => (
              <label key={pr.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem' }}>
                <input type="checkbox" checked={form.product_ids.includes(pr.id)} onChange={() => toggleProd(pr.id)} />
                <span>{pr.name}</span>
              </label>
            ))}
          </div>
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.88rem' }}>
          <input type="checkbox" checked={form.is_active} onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))} />
          Active Campaign
        </label>
        <button type="submit" className="btn btn-primary">{form.id ? 'Update Campaign' : 'Save Campaign'}</button>
      </form>

      <div className="card table-wrap">
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '12px' }}>Promotional Campaigns</h2>
        <table className="data-table">
          <thead>
            <tr>
              <th>Campaign</th>
              <th>Discount</th>
              <th>Products</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {promotions.map((pr) => (
              <tr key={pr.id}>
                <td>
                  <strong>{pr.title}</strong>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    {new Date(pr.start_date).toLocaleDateString()} – {new Date(pr.end_date).toLocaleDateString()}
                  </div>
                </td>
                <td>{pr.discount_type === 'percentage' ? `${pr.discount_value}%` : `RM ${pr.discount_value}`}</td>
                <td>{pr.product_ids?.length || 0}</td>
                <td><span className={`badge ${pr.is_active ? 'badge-green' : 'badge-amber'}`}>{pr.is_active ? 'Active' : 'Paused'}</span></td>
                <td>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ padding: '5px 10px', fontSize: '0.8rem' }}
                      onClick={() =>
                        setForm({
                          ...pr,
                          start_date: pr.start_date.slice(0, 10),
                          end_date: pr.end_date.slice(0, 10),
                        })
                      }
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ padding: '5px 8px', color: 'var(--danger)' }}
                      onClick={async () => {
                        if (!window.confirm(`Delete promotion "${pr.title}"?`)) return;
                        await deletePromotion(pr.id, pr.title, staffProfile?.email);
                        await refreshCatalog();
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================================================
// 3. ORDERS MANAGEMENT (Customer Name, Products, Qty, Delivery Status)
// ============================================================================
function getDeliveryBadge(status) {
  if (status === 'Delivered') return { label: 'Delivered (Success)', cls: 'badge-green' };
  if (status === 'Processing' || status === 'Confirmed') return { label: 'On Process', cls: 'badge-amber' };
  if (status === 'Shipped') return { label: 'Shipped', cls: 'badge-amber' };
  if (status === 'Cancelled') return { label: 'Cancelled', cls: 'badge-red' };
  return { label: 'Pending', cls: 'badge-amber' };
}

export function AdminOrdersPage() {
  const { staffProfile } = useAuth();
  const { refreshCatalog } = useStore();
  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  async function load() {
    const d = await fetchAdminPrivateData();
    setOrders(d.orders || []);
  }

  useEffect(() => {
    load();
  }, []);

  const filtered = orders.filter((o) => {
    if (statusFilter && o.order_status !== statusFilter) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      o.order_number.toLowerCase().includes(q) ||
      o.customer_name.toLowerCase().includes(q) ||
      (o.items || []).some((it) => (it.name || '').toLowerCase().includes(q))
    );
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="card" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <input
          className="form-input"
          style={{ maxWidth: '280px' }}
          placeholder="Search Order #, Customer, Product..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="form-input" style={{ width: 'auto' }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Delivery Statuses</option>
          <option value="Pending">Pending</option>
          <option value="Confirmed">Confirmed</option>
          <option value="Processing">On Process (Processing)</option>
          <option value="Shipped">Shipped</option>
          <option value="Delivered">Delivered (Success)</option>
          <option value="Cancelled">Cancelled</option>
        </select>
      </div>

      <div className="card table-wrap">
        {filtered.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)' }}>
            No website orders yet. Orders placed by customers on the website will appear here automatically.
          </p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Order #</th>
                <th>Customer Name</th>
                <th>Products & Quantity</th>
                <th>Total</th>
                <th>Delivery Status</th>
                <th>Update Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((o) => {
                const badge = getDeliveryBadge(o.order_status);
                return (
                  <tr key={o.id}>
                    <td><strong>{o.order_number}</strong></td>
                    <td>
                      <strong>{o.customer_name}</strong>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{o.customer_phone}</div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        {(o.items || []).map((it, idx) => (
                          <div key={idx} style={{ fontSize: '0.84rem' }}>
                            <strong>{it.name}</strong> × <span className="badge" style={{ background: '#f1f5f9' }}>{it.quantity}</span>
                          </div>
                        ))}
                      </div>
                    </td>
                    <td><strong>RM {Number(o.total_amount).toFixed(2)}</strong></td>
                    <td><span className={`badge ${badge.cls}`}>{badge.label}</span></td>
                    <td>
                      <select
                        className="form-input"
                        style={{ padding: '5px 8px', width: 'auto' }}
                        value={o.order_status}
                        onChange={async (e) => {
                          await updateOrderStatus(o, e.target.value, o.payment_status, staffProfile?.email);
                          await load();
                          await refreshCatalog();
                        }}
                      >
                        <option value="Pending">Pending</option>
                        <option value="Confirmed">Confirmed</option>
                        <option value="Processing">On Process</option>
                        <option value="Shipped">Shipped</option>
                        <option value="Delivered">Delivered (Success)</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 3B. PAYMENTS TAB
// ============================================================================
export function AdminPaymentsPage() {
  const { staffProfile } = useAuth();
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  async function load() {
    const d = await fetchAdminPrivateData();
    setOrders(d.orders || []);
  }

  useEffect(() => {
    load();
  }, []);

  const paidTotal = orders.filter((o) => o.payment_status === 'Paid').reduce((s, o) => s + Number(o.total_amount || 0), 0);
  const pendingTotal = orders.filter((o) => o.payment_status === 'Pending').reduce((s, o) => s + Number(o.total_amount || 0), 0);
  const refundedTotal = orders.filter((o) => o.payment_status === 'Refunded').reduce((s, o) => s + Number(o.total_amount || 0), 0);

  const filtered = orders.filter((o) => {
    if (statusFilter && o.payment_status !== statusFilter) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return o.order_number.toLowerCase().includes(q) || o.customer_name.toLowerCase().includes(q);
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Total Paid</div>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--success)' }}>RM {paidTotal.toFixed(2)}</div>
        </div>
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Pending Payments</div>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--warning)' }}>RM {pendingTotal.toFixed(2)}</div>
        </div>
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Refunded</div>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--danger)' }}>RM {refundedTotal.toFixed(2)}</div>
        </div>
      </div>

      <div className="card" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <input className="form-input" style={{ maxWidth: '280px' }} placeholder="Search Order # or Customer..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="form-input" style={{ width: 'auto' }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Payment Statuses</option>
          <option value="Paid">Paid</option>
          <option value="Pending">Pending</option>
          <option value="Failed">Failed</option>
          <option value="Refunded">Refunded</option>
        </select>
      </div>

      <div className="card table-wrap">
        {filtered.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)' }}>No payment records found.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Order #</th>
                <th>Customer</th>
                <th>Payment Method</th>
                <th>Amount</th>
                <th>Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((o) => (
                <tr key={o.id}>
                  <td><strong>{o.order_number}</strong></td>
                  <td>{o.customer_name}</td>
                  <td>{o.payment_method || 'Bank Transfer'}</td>
                  <td><strong>RM {Number(o.total_amount).toFixed(2)}</strong></td>
                  <td>{new Date(o.created_at).toLocaleDateString()}</td>
                  <td>
                    <select
                      className="form-input"
                      style={{ padding: '5px 8px', width: 'auto' }}
                      value={o.payment_status}
                      onChange={async (e) => {
                        await updateOrderStatus(o, o.order_status, e.target.value, staffProfile?.email);
                        await load();
                      }}
                    >
                      {['Pending', 'Paid', 'Failed', 'Refunded'].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}



// ============================================================================
// 4. CUSTOMERS, ENQUIRIES, SITE CONTENT & SETTINGS
// ============================================================================
export function AdminCustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchAdminPrivateData().then((d) => {
      setCustomers(d.customers || []);
      setOrders(d.orders || []);
    });
  }, []);

  const filtered = customers.filter((c) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return c.full_name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q);
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="card">
        <input className="form-input" style={{ maxWidth: '300px' }} placeholder="Search customer name or phone..." value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <div className="card table-wrap">
        {filtered.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)' }}>No customers yet. Customers are recorded when orders are placed.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr><th>Name</th><th>Phone</th><th>Email</th><th>Address</th><th>Orders</th></tr>
            </thead>
            <tbody>
              {filtered.map((c) => {
                const count = orders.filter((o) => o.customer_phone === c.phone).length;
                return (
                  <tr key={c.id}>
                    <td><strong>{c.full_name}</strong></td>
                    <td>{c.phone}</td>
                    <td>{c.email || '—'}</td>
                    <td>{c.address || '—'}</td>
                    <td><span className="badge badge-red">{count}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export function AdminEnquiriesPage() {
  const [enquiries, setEnquiries] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  async function load() {
    const d = await fetchAdminPrivateData();
    setEnquiries(d.enquiries || []);
  }

  useEffect(() => {
    load();
  }, []);

  const filtered = enquiries.filter((enq) => {
    if (statusFilter && enq.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      enq.name.toLowerCase().includes(q) ||
      enq.phone.toLowerCase().includes(q) ||
      (enq.topic || '').toLowerCase().includes(q) ||
      (enq.motorcycle_model || '').toLowerCase().includes(q)
    );
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="card" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <input
          className="form-input"
          style={{ maxWidth: '280px' }}
          placeholder="Search name, phone, model..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="form-input" style={{ width: 'auto' }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="New">New</option>
          <option value="Contacted">Contacted</option>
          <option value="In Progress">In Progress</option>
          <option value="Resolved">Resolved</option>
        </select>
      </div>

      <div className="card table-wrap">
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '12px' }}>Customer &amp; WhatsApp Enquiries</h2>
        {filtered.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)' }}>No enquiries found.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Topic / Model</th>
                <th>Message</th>
                <th>Status</th>
                <th>Admin Notes</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((enq) => (
                <tr key={enq.id}>
                  <td>
                    <strong>{enq.name}</strong>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{enq.phone}</div>
                    {enq.email && <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{enq.email}</div>}
                  </td>
                  <td>
                    <div>{enq.topic}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{enq.motorcycle_model || '—'}</div>
                  </td>
                  <td style={{ maxWidth: '260px' }}>{enq.message}</td>
                  <td>
                    <select
                      className="form-input"
                      style={{ padding: '5px 8px', width: 'auto' }}
                      value={enq.status}
                      onChange={async (e) => {
                        await updateEnquiry(enq.id, e.target.value, enq.admin_notes || '');
                        await load();
                      }}
                    >
                      {['New', 'Contacted', 'In Progress', 'Resolved'].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input
                      className="form-input"
                      style={{ padding: '5px 8px', minWidth: '160px' }}
                      defaultValue={enq.admin_notes || ''}
                      placeholder="Add internal note..."
                      onBlur={async (e) => {
                        if (e.target.value !== (enq.admin_notes || '')) {
                          await updateEnquiry(enq.id, enq.status, e.target.value);
                          await load();
                        }
                      }}
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ padding: '5px 8px', color: 'var(--danger)' }}
                      onClick={async () => {
                        if (!window.confirm(`Delete enquiry from "${enq.name}"?`)) return;
                        await deleteEnquiry(enq.id);
                        await load();
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
