import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { api, tokens } from '../lib/api';
import type { User } from '../lib/types';
import { Spinner } from '../components/ui';
import { ConfirmProvider } from './components/kit';
import Login from './Login';
import AdminLayout from './AdminLayout';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import ProductEdit from './pages/ProductEdit';
import Categories from './pages/Categories';
import Orders from './pages/Orders';
import OrderDetail from './pages/OrderDetail';
import Customers from './pages/Customers';
import Reviews from './pages/Reviews';
import Posts from './pages/Posts';
import PostEdit from './pages/PostEdit';
import Pages from './pages/Pages';
import PageEdit from './pages/PageEdit';
import Inquiries from './pages/Inquiries';
import Coupons from './pages/Coupons';
import SettingsPage from './pages/Settings';

export default function AdminApp() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    document.documentElement.classList.add('admin');
    (async () => {
      if (tokens.getAdmin()) {
        try {
          const u = await api<User>('/me', { admin: true });
          if (u.role === 'admin') setUser(u); else tokens.setAdmin(null);
        } catch { /* token expired */ }
      }
      setReady(true);
    })();
    const h = () => setUser(null);
    window.addEventListener('leva:admin-logout', h);
    return () => { window.removeEventListener('leva:admin-logout', h); document.documentElement.classList.remove('admin'); };
  }, []);

  if (!ready) return <div className="grid min-h-screen place-items-center"><Spinner className="size-8 text-crema-500" /></div>;
  if (!user) return <Login onLogin={setUser} />;

  const logout = () => { tokens.setAdmin(null); setUser(null); };

  return (
    <ConfirmProvider>
      <Routes>
        <Route element={<AdminLayout user={user} onLogout={logout} />}>
          <Route index element={<Dashboard />} />
          <Route path="products" element={<Products />} />
          <Route path="products/new" element={<ProductEdit />} />
          <Route path="products/:id" element={<ProductEdit />} />
          <Route path="categories" element={<Categories />} />
          <Route path="orders" element={<Orders />} />
          <Route path="orders/:id" element={<OrderDetail />} />
          <Route path="customers" element={<Customers />} />
          <Route path="reviews" element={<Reviews />} />
          <Route path="posts" element={<Posts />} />
          <Route path="posts/new" element={<PostEdit />} />
          <Route path="posts/:id" element={<PostEdit />} />
          <Route path="pages" element={<Pages />} />
          <Route path="pages/:id" element={<PageEdit />} />
          <Route path="inquiries" element={<Inquiries />} />
          <Route path="coupons" element={<Coupons />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
      </Routes>
    </ConfirmProvider>
  );
}
