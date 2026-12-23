import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  DollarSign,
  FolderTree,
  Package,
  Percent,
  ShoppingCart,
  TrendingUp,
  Users,
} from 'lucide-react';
import { fetchAdminPrivateData } from '../../lib/dataService';
import { useStore } from '../../context/StoreContext';

const BAR_COLORS = ['#ef4444', '#3b82f6', '#f59e0b', '#10b981', '#8b5cf6', '#0d9488'];

function getStatusBadgeStyle(status) {
  if (status === 'Delivered') return { bg: '#dcfce7', color: '#166534', label: 'Delivered' };
  if (status === 'Shipped') return { bg: '#dbeafe', color: '#1e40af', label: 'Shipped' };
  if (status === 'Cancelled') return { bg: '#fee2e2', color: '#991b1b', label: 'Cancelled' };
  if (status === 'Processing' || status === 'Confirmed') return { bg: '#fef3c7', color: '#92400e', label: 'On Process' };
  return { bg: '#fef3c7', color: '#92400e', label: 'Pending' };
}

function buildSmoothPath(points) {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

export default function AdminDashboardPage() {
  const { products, categories, promotions } = useStore();
  const [priv, setPriv] = useState({ orders: [], customers: [], enquiries: [] });
  const [loading, setLoading] = useState(true);
  const [rangeMode, setRangeMode] = useState('30d');
  const [startDate, setStartDate] = useState('2026-12-01');
  const [endDate, setEndDate] = useState('2026-12-23');
  const [hoveredIdx, setHoveredIdx] = useState(null);

  useEffect(() => {
    fetchAdminPrivateData()
      .then((d) => setPriv(d))
      .finally(() => setLoading(false));
  }, []);

  const stats = useMemo(() => {
    const lowStock = products.filter((p) => p.stock > 0 && p.stock <= (p.low_stock_threshold ?? 5));
    const outOfStock = products.filter((p) => p.stock <= 0);
    const pendingOrders = priv.orders.filter((o) => o.order_status === 'Pending');
    const revenue = priv.orders
      .filter((o) => o.order_status !== 'Cancelled' && (o.payment_status === 'Paid' || o.order_status === 'Delivered'))
      .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

    const now = Date.now();
    const activePromos = promotions.filter(
      (pr) => pr.is_active && now >= new Date(pr.start_date).getTime() && now <= new Date(pr.end_date).getTime()
    );

    const bestSelling = [...products]
      .sort((a, b) => Number(b.sales_count || 0) - Number(a.sales_count || 0))
      .slice(0, 5);

    return {
      totalProducts: products.length,
      totalCategories: categories.length,
      totalOrders: priv.orders.length,
      totalCustomers: priv.customers.length,
      totalRevenue: revenue,
      pendingOrders: pendingOrders.length,
      lowStock,
      outOfStock,
      activePromotions: activePromos.length,
      recentOrders: priv.orders.slice(0, 6),
      bestSelling,
    };
  }, [products, categories, promotions, priv]);

  // Build real-data Revenue vs Orders timeline for 7 days, 30 days, or Custom Date Range
  const chartData = useMemo(() => {
    const anchor = priv.orders.length
      ? new Date(Math.max(...priv.orders.map((o) => new Date(o.created_at).getTime())))
      : new Date();

    let rangeStart;
    let rangeEnd;
    if (rangeMode === 'custom' && startDate && endDate) {
      rangeStart = new Date(`${startDate}T00:00:00`);
      rangeEnd = new Date(`${endDate}T23:59:59`);
      if (rangeEnd < rangeStart) {
        const tmp = rangeStart;
        rangeStart = rangeEnd;
        rangeEnd = tmp;
      }
    } else {
      const days = rangeMode === '7d' ? 7 : 30;
      rangeEnd = new Date(anchor);
      rangeEnd.setHours(23, 59, 59, 999);
      rangeStart = new Date(rangeEnd);
      rangeStart.setHours(0, 0, 0, 0);
      rangeStart.setDate(rangeStart.getDate() - (days - 1));
    }

    const totalDays = Math.max(1, Math.round((rangeEnd - rangeStart) / 86400000));
    const bucketCount = totalDays <= 10 ? totalDays : 8;
    const stepMs = (rangeEnd.getTime() - rangeStart.getTime()) / bucketCount;

    const buckets = [];
    for (let i = 0; i < bucketCount; i += 1) {
      const bStart = new Date(rangeStart.getTime() + i * stepMs);
      const bEnd = new Date(i === bucketCount - 1 ? rangeEnd.getTime() : rangeStart.getTime() + (i + 1) * stepMs - 1);

      const matched = priv.orders.filter((o) => {
        if (o.order_status === 'Cancelled') return false;
        const t = new Date(o.created_at).getTime();
        return t >= bStart.getTime() && t <= bEnd.getTime();
      });

      const revenue = matched.reduce((s, o) => s + Number(o.total_amount || 0), 0);
      buckets.push({
        label: bEnd.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
        revenue,
        orders: matched.length,
      });
    }
    return buckets;
  }, [priv.orders, rangeMode, startDate, endDate]);

  const categoryPerformance = useMemo(() => {
    return categories.map((c, idx) => {
      const catProducts = products.filter((p) => p.category_id === c.id);
      const totalSales = catProducts.reduce((s, p) => s + Number(p.sales_count || 0), 0);
      return {
        name: c.name,
        count: catProducts.length,
        sales: totalSales,
        color: BAR_COLORS[idx % BAR_COLORS.length],
      };
    });
  }, [categories, products]);

  const maxSales = Math.max(1, ...categoryPerformance.map((c) => c.sales));

  // SVG chart geometry
  const W = 760;
  const H = 220;
  const padL = 58;
  const padR = 20;
  const padT = 18;
  const padB = 30;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const maxRev = Math.max(100, ...chartData.map((d) => d.revenue));
  const maxOrd = Math.max(1, ...chartData.map((d) => d.orders));

  const revPoints = chartData.map((d, i) => ({
    x: padL + (chartData.length > 1 ? (i / (chartData.length - 1)) * innerW : innerW / 2),
    y: padT + innerH - (d.revenue / maxRev) * innerH,
  }));

  const ordPoints = chartData.map((d, i) => ({
    x: padL + (chartData.length > 1 ? (i / (chartData.length - 1)) * innerW : innerW / 2),
    y: padT + innerH - (d.orders / maxOrd) * (innerH * 0.85),
  }));

  const revPath = buildSmoothPath(revPoints);
  const ordPath = buildSmoothPath(ordPoints);
  const revAreaPath = revPoints.length
    ? `${revPath} L ${revPoints[revPoints.length - 1].x} ${padT + innerH} L ${revPoints[0].x} ${padT + innerH} Z`
    : '';
  const ordAreaPath = ordPoints.length
    ? `${ordPath} L ${ordPoints[ordPoints.length - 1].x} ${padT + innerH} L ${ordPoints[0].x} ${padT + innerH} Z`
    : '';

  if (loading) {
    return <div className="card">Loading real-time store analytics...</div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* KPI Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
        {[
          { label: 'Total Products', value: stats.totalProducts, icon: Package, color: '#0f172a' },
          { label: 'Total Categories', value: stats.totalCategories, icon: FolderTree, color: '#0d9488' },
          { label: 'Total Orders', value: stats.totalOrders, icon: ShoppingCart, color: '#dc2626' },
          { label: 'Total Customers', value: stats.totalCustomers, icon: Users, color: '#2563eb' },
          { label: 'Total Revenue', value: `RM ${stats.totalRevenue.toFixed(2)}`, icon: DollarSign, color: '#16a34a' },
          { label: 'Pending Orders', value: stats.pendingOrders, icon: ShoppingCart, color: '#d97706' },
          { label: 'Low Stock Items', value: stats.lowStock.length, icon: AlertTriangle, color: '#d97706' },
          { label: 'Out of Stock', value: stats.outOfStock.length, icon: AlertTriangle, color: '#dc2626' },
          { label: 'Active Promotions', value: stats.activePromotions, icon: Percent, color: '#0d9488' },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>{kpi.label}</div>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, marginTop: '4px' }}>{kpi.value}</div>
              </div>
              <Icon size={24} style={{ color: kpi.color }} />
            </div>
          );
        })}
      </div>

      {/* Sales & Revenue Analytics (Revenue vs Orders) */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap', marginBottom: '12px' }}>
          <div>
            <h2 style={{ fontSize: '1.08rem', fontWeight: 700 }}>Sales &amp; Revenue Analytics</h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Revenue vs Orders</p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: '12px', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#10b981' }} /> Revenue (RM)
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#3b82f6' }} /> Orders
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <div style={{ display: 'inline-flex', background: '#f1f5f9', borderRadius: '8px', padding: '3px' }}>
                {[
                  { id: '7d', label: '7 days' },
                  { id: '30d', label: '30 days' },
                  { id: 'custom', label: 'Custom' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRangeMode(opt.id)}
                    style={{
                      border: 'none',
                      borderRadius: '6px',
                      padding: '5px 12px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      background: rangeMode === opt.id ? '#ffffff' : 'transparent',
                      color: rangeMode === opt.id ? 'var(--text-primary)' : 'var(--text-muted)',
                      boxShadow: rangeMode === opt.id ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <input
                  type="date"
                  aria-label="Start date"
                  className="form-input"
                  style={{ width: 'auto', padding: '4px 8px', fontSize: '0.8rem' }}
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setRangeMode('custom');
                  }}
                />
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>to</span>
                <input
                  type="date"
                  aria-label="End date"
                  className="form-input"
                  style={{ width: 'auto', padding: '4px 8px', fontSize: '0.8rem' }}
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setRangeMode('custom');
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        <div style={{ width: '100%', overflowX: 'auto' }}>
          <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', minWidth: '520px', height: 'auto', display: 'block' }}>
            <defs>
              <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id="ordFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Horizontal Gridlines & Y-Axis Labels */}
            {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
              const y = padT + innerH - t * innerH;
              const val = Math.round(maxRev * t);
              return (
                <g key={idx}>
                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#e2e8f0" strokeDasharray="3 3" />
                  <text x={padL - 8} y={y + 4} textAnchor="end" fill="#64748b" fontSize="11">
                    RM{val}
                  </text>
                </g>
              );
            })}

            {/* Area Fills */}
            {revAreaPath && <path d={revAreaPath} fill="url(#revFill)" />}
            {ordAreaPath && <path d={ordAreaPath} fill="url(#ordFill)" />}

            {/* Curves */}
            {revPath && <path d={revPath} fill="none" stroke="#10b981" strokeWidth="2.4" />}
            {ordPath && <path d={ordPath} fill="none" stroke="#3b82f6" strokeWidth="2.4" />}

            {/* Data Points & X-Axis Labels */}
            {chartData.map((d, i) => {
              const rp = revPoints[i];
              const op = ordPoints[i];
              return (
                <g
                  key={d.label + i}
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  style={{ cursor: 'pointer' }}
                >
                  <circle cx={rp.x} cy={rp.y} r={hoveredIdx === i ? 5.5 : 3.5} fill="#10b981" stroke="#ffffff" strokeWidth="1.5" />
                  <circle cx={op.x} cy={op.y} r={hoveredIdx === i ? 5.5 : 3.5} fill="#3b82f6" stroke="#ffffff" strokeWidth="1.5" />
                  <text x={rp.x} y={H - 8} textAnchor="middle" fill="#64748b" fontSize="11">
                    {d.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {hoveredIdx !== null && chartData[hoveredIdx] && (
          <div style={{ marginTop: '8px', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            <strong>{chartData[hoveredIdx].label}:</strong> RM {chartData[hoveredIdx].revenue.toFixed(2)} revenue ·{' '}
            {chartData[hoveredIdx].orders} order(s)
          </div>
        )}
      </div>

      {/* Recent Orders (Left) + Category Performance (Right) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '18px', alignItems: 'start' }}>
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <h2 style={{ fontSize: '1.05rem', fontWeight: 700 }}>Recent Orders</h2>
            <Link to="/orders" style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--accent)' }}>
              View All
            </Link>
          </div>

          {stats.recentOrders.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              No orders recorded yet. Website orders will appear here automatically.
            </p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Customer Name</th>
                    <th>Status</th>
                    <th>Items</th>
                    <th>Amount</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.recentOrders.map((o) => {
                    const st = getStatusBadgeStyle(o.order_status);
                    const totalItems = (o.items || []).reduce((s, it) => s + Number(it.quantity || 1), 0);
                    return (
                      <tr key={o.id}>
                        <td><strong>#{o.order_number}</strong></td>
                        <td>{o.customer_name}</td>
                        <td>
                          <span className="badge" style={{ backgroundColor: st.bg, color: st.color }}>
                            {st.label}
                          </span>
                        </td>
                        <td>{totalItems} item{totalItems === 1 ? '' : 's'}</td>
                        <td><strong>RM {Number(o.total_amount).toFixed(2)}</strong></td>
                        <td>
                          <Link to="/orders" style={{ color: '#2563eb', fontWeight: 600, fontSize: '0.85rem' }}>
                            View
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <TrendingUp size={18} style={{ color: 'var(--accent)' }} /> Category Performance (Units Sold)
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {categoryPerformance.map((c) => (
              <div key={c.name}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: '5px' }}>
                  <span>{c.name} ({c.count} items)</span>
                  <strong>{c.sales} sold</strong>
                </div>
                <div style={{ height: '8px', background: '#f1f5f9', borderRadius: '999px', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${Math.max(6, Math.round((c.sales / maxSales) * 100))}%`,
                      height: '100%',
                      background: c.color,
                      borderRadius: '999px',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Best Selling Products */}
      <div className="card">
        <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '14px' }}>Best Selling Products</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Stock</th>
                <th>Sold</th>
              </tr>
            </thead>
            <tbody>
              {stats.bestSelling.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{p.name}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>RM {Number(p.price).toFixed(2)}</div>
                  </td>
                  <td>{p.stock}</td>
                  <td><strong>{p.sales_count || 0}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
