import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Boxes,
  CreditCard,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Percent,
  ShoppingCart,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/categories', label: 'Categories', icon: FolderTree },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/inventory', label: 'Inventory', icon: Boxes },
  { to: '/filters', label: 'Filter Options', icon: SlidersHorizontal },
  { to: '/promotions', label: 'Promotions', icon: Percent },
  { to: '/orders', label: 'Orders', icon: ShoppingCart },
  { to: '/payments', label: 'Payments', icon: CreditCard },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/enquiries', label: 'Enquiries', icon: MessageSquare },
];

export default function AdminLayout() {
  const { staffProfile, isDemoMode, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  const currentItem =
    NAV_ITEMS.find((item) => (item.end ? location.pathname === item.to : location.pathname.startsWith(item.to))) ||
    NAV_ITEMS[0];

  return (
    <div className="admin-shell">
      <div className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`} onClick={() => setSidebarOpen(false)} />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="sidebar-brand" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
            <img
              src="/logo.png"
              alt="KEDAI MOTOR RS 88"
              style={{ width: '170px', height: 'auto', objectFit: 'contain' }}
            />
            <div style={{ fontSize: '0.72rem', color: '#94a3b8', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              Admin Console
            </div>
          </div>
          <button
            type="button"
            className="mobile-menu-btn"
            style={{ color: '#cbd5e1', borderColor: 'rgba(255,255,255,0.15)' }}
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Admin Navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div style={{ marginBottom: '10px' }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#ffffff' }}>
              {staffProfile?.full_name || 'Admin Staff'}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{staffProfile?.email}</div>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={logout}
            style={{
              width: '100%',
              backgroundColor: 'rgba(255,255,255,0.06)',
              color: '#f8fafc',
              borderColor: 'rgba(255,255,255,0.12)',
              padding: '8px 12px',
              fontSize: '0.85rem',
            }}
          >
            <LogOut size={16} />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button type="button" className="mobile-menu-btn" onClick={() => setSidebarOpen(true)} aria-label="Open navigation">
              <Menu size={20} />
            </button>
            <h1 style={{ fontSize: '1.1rem', fontWeight: 700 }}>{currentItem.label}</h1>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span className={`badge ${isDemoMode ? 'badge-amber' : 'badge-green'}`}>
              {isDemoMode ? 'Local Sync Mode' : 'Supabase Live'}
            </span>
            <span className="badge badge-red">Admin</span>
          </div>
        </header>

        <main className="content-container">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
