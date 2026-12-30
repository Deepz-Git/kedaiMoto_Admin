import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { StoreProvider } from './context/StoreContext';
import ProtectedRoute from './components/ProtectedRoute';
import AdminLayout from './components/AdminLayout';
import LoginPage from './pages/LoginPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import { AdminCategoriesPage, AdminFiltersPage, AdminProductsPage, AdminSubCategoriesPage } from './pages/admin/AdminCatalogPages';
import {
  AdminCustomersPage,
  AdminEnquiriesPage,
  AdminInventoryPage,
  AdminOrdersPage,
  AdminPaymentsPage,
  AdminPromotionsPage,
} from './pages/admin/AdminOperationsPages';

export default function App() {
  return (
    <AuthProvider>
      <StoreProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/admin/login" element={<Navigate to="/login" replace />} />

            <Route path="/" element={<ProtectedRoute />}>
              <Route element={<AdminLayout />}>
                <Route index element={<AdminDashboardPage />} />
                <Route path="categories" element={<AdminCategoriesPage />} />
                <Route path="subcategories" element={<AdminSubCategoriesPage />} />
                <Route path="products" element={<AdminProductsPage />} />
                <Route path="inventory" element={<AdminInventoryPage />} />
                <Route path="filters" element={<AdminFiltersPage />} />
                <Route path="promotions" element={<AdminPromotionsPage />} />
                <Route path="orders" element={<AdminOrdersPage />} />
                <Route path="payments" element={<AdminPaymentsPage />} />
                <Route path="customers" element={<AdminCustomersPage />} />
                <Route path="enquiries" element={<AdminEnquiriesPage />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </StoreProvider>
    </AuthProvider>
  );
}
