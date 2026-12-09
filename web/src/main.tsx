import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import './index.css';
import { StoreProvider } from './lib/store';
import { Spinner, ToastProvider } from './components/ui';
import Layout from './components/Layout';
import Home from './pages/Home';
import Shop from './pages/Shop';
import ProductPage from './pages/ProductPage';
import CartPage from './pages/CartPage';
import Checkout from './pages/Checkout';
import Payment from './pages/Payment';
import Account from './pages/Account';
import Compare from './pages/Compare';
import Guide from './pages/Guide';
import Blog from './pages/Blog';
import PostPage from './pages/PostPage';
import StaticPage from './pages/StaticPage';
import Contact from './pages/Contact';
import Wholesale from './pages/Wholesale';
import Wishlist from './pages/Wishlist';
import NotFound from './pages/NotFound';

const AdminApp = lazy(() => import('./admin/AdminApp'));

const qc = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/admin/*" element={
              <Suspense fallback={<div className="grid min-h-screen place-items-center"><Spinner className="size-8 text-crema-500" /></div>}>
                <AdminApp />
              </Suspense>
            } />
            <Route element={<StoreProvider><Layout /></StoreProvider>}>
              <Route index element={<Home />} />
              <Route path="shop" element={<Shop />} />
              <Route path="category/:slug" element={<Shop />} />
              <Route path="brand/:brand" element={<Shop />} />
              <Route path="product/:slug" element={<ProductPage />} />
              <Route path="cart" element={<CartPage />} />
              <Route path="checkout" element={<Checkout />} />
              <Route path="payment/:code" element={<Payment />} />
              <Route path="account/*" element={<Account />} />
              <Route path="wishlist" element={<Wishlist />} />
              <Route path="compare" element={<Compare />} />
              <Route path="guide" element={<Guide />} />
              <Route path="blog" element={<Blog />} />
              <Route path="blog/:slug" element={<PostPage />} />
              <Route path="about" element={<StaticPage slug="about" />} />
              <Route path="policies/:slug" element={<StaticPage />} />
              <Route path="contact" element={<Contact />} />
              <Route path="wholesale" element={<Wholesale />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  </StrictMode>,
);
