import { useEffect, useMemo, useState } from 'react';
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

export default function AdminDashboardPage() {
  const { products, categories, promotions } = useStore();
  const [priv, setPriv] = useState({ orders: [], customers: [], enquiries: [] });
  const [loading, setLoading] = useState(true);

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
      recentOrders: priv.orders.slice(0, 5),
      bestSelling,
    };
  }, [products, categories, promotions, priv]);

  const categoryPerformance = useMemo(() => {
    return categories.map((c) => {
      const catProducts = products.filter((p) => p.category_id === c.id);
      const totalSales = catProducts.reduce((s, p) => s + Number(p.sales_count || 0), 0);
      return { name: c.name, count: catProducts.length, sales: totalSales };
    });
  }, [categories, products]);

  const maxSales = Math.max(1, ...categoryPerformance.map((c) => c.sales));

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

      {/* Charts & Performance */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '18px' }}>
        <div className="card">
          <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <TrendingUp size={18} style={{ color: 'var(--accent)' }} /> Category Performance (Units Sold)
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {categoryPerformance.map((c) => (
              <div key={c.name}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: '4px' }}>
                  <span>{c.name} ({c.count} items)</span>
                  <strong>{c.sales} sold</strong>
                </div>
                <div style={{ height: '10px', background: '#f1f5f9', borderRadius: '999px', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${Math.round((c.sales / maxSales) * 100)}%`,
                      height: '100%',
                      background: 'var(--accent)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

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

      {/* Recent Orders */}
      <div className="card">
        <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '12px' }}>Recent Orders</h2>
        {stats.recentOrders.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            No orders recorded yet. Real customer orders placed at checkout will appear here automatically.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Customer</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Payment</th>
                </tr>
              </thead>
              <tbody>
                {stats.recentOrders.map((o) => (
                  <tr key={o.id}>
                    <td><strong>{o.order_number}</strong></td>
                    <td>{o.customer_name}</td>
                    <td>RM {Number(o.total_amount).toFixed(2)}</td>
                    <td><span className="badge badge-amber">{o.order_status}</span></td>
                    <td><span className="badge badge-green">{o.payment_status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
