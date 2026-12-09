import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, tokens } from './api';
import type { Product, Settings, User } from './types';

/* ---------- settings ---------- */
export const useSettings = () =>
  useQuery({ queryKey: ['settings'], queryFn: () => api<Settings>('/settings'), staleTime: 5 * 60_000 });

/* ---------- persisted state helper ---------- */
function usePersisted<T>(key: string, initial: T) {
  const [v, setV] = useState<T>(() => {
    try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : initial; } catch { return initial; }
  });
  useEffect(() => { localStorage.setItem(key, JSON.stringify(v)); }, [key, v]);
  return [v, setV] as const;
}

/* ---------- auth ---------- */
interface AuthCtx {
  user: User | null;
  ready: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
  refresh: () => Promise<void>;
  loginOpen: boolean;
  openLogin: (after?: () => void) => void;
  closeLogin: () => void;
  afterLogin: (() => void) | null;
}
const Auth = createContext<AuthCtx>(null!);
export const useAuth = () => useContext(Auth);

/* ---------- cart ---------- */
export interface CartItem {
  productId: number; slug: string; name: string; image: string; price: number; variant: string; color: string; qty: number;
}
interface CartCtx {
  items: CartItem[];
  count: number;
  subtotal: number;
  add: (p: Product, opts?: { variant?: string; color?: string; qty?: number }) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  open: boolean;
  setOpen: (o: boolean) => void;
}
const Cart = createContext<CartCtx>(null!);
export const useCart = () => useContext(Cart);
export const lineKey = (i: Pick<CartItem, 'productId' | 'variant' | 'color'>) => `${i.productId}|${i.variant}|${i.color}`;

/* ---------- compare + wishlist (local for guests, synced for users) ---------- */
interface ListsCtx {
  compare: number[];
  toggleCompare: (id: number) => 'added' | 'removed' | 'full';
  clearCompare: () => void;
  wishlist: number[];
  toggleWishlist: (id: number) => boolean;
}
const Lists = createContext<ListsCtx>(null!);
export const useLists = () => useContext(Lists);

export function StoreProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [afterLogin, setAfterLogin] = useState<(() => void) | null>(null);

  const refresh = useCallback(async () => {
    if (!tokens.get()) { setUser(null); setReady(true); return; }
    try { setUser(await api<User>('/me')); } catch { setUser(null); }
    setReady(true);
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    const h = () => setUser(null);
    window.addEventListener('leva:logout', h);
    return () => window.removeEventListener('leva:logout', h);
  }, []);

  const [items, setItems] = usePersisted<CartItem[]>('leva.cart', []);
  const [cartOpen, setCartOpen] = useState(false);
  const [compare, setCompare] = usePersisted<number[]>('leva.compare', []);
  const [wishlist, setWishlist] = usePersisted<number[]>('leva.wishlist', []);

  // merge local wishlist into the account after login
  useEffect(() => {
    if (!user) return;
    (async () => {
      const remote = await api<Product[]>('/me/wishlist').catch(() => []);
      const ids = new Set(remote.map(p => p.id));
      for (const id of wishlist) if (!ids.has(id)) { await api(`/me/wishlist/${id}`, { method: 'POST' }).catch(() => {}); ids.add(id); }
      setWishlist([...ids]);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const auth: AuthCtx = {
    user, ready, refresh,
    login: (token, u) => { tokens.set(token); setUser(u); qc.invalidateQueries({ queryKey: ['me'] }); },
    logout: () => { tokens.set(null); setUser(null); qc.removeQueries({ queryKey: ['me'] }); },
    loginOpen,
    openLogin: after => { setAfterLogin(() => after ?? null); setLoginOpen(true); },
    closeLogin: () => { setLoginOpen(false); setAfterLogin(null); },
    afterLogin,
  };

  const cart: CartCtx = useMemo(() => ({
    items,
    count: items.reduce((s, i) => s + i.qty, 0),
    subtotal: items.reduce((s, i) => s + i.qty * i.price, 0),
    add: (p, o = {}) => {
      const variant = o.variant ?? '';
      const v = p.variants.find(x => x.label === variant);
      const price = v?.price ?? p.finalPrice ?? 0;
      const color = o.color ?? p.colors[0] ?? '';
      const key = lineKey({ productId: p.id, variant, color });
      setItems(s => {
        const ex = s.find(i => lineKey(i) === key);
        if (ex) return s.map(i => (lineKey(i) === key ? { ...i, qty: Math.min(20, i.qty + (o.qty ?? 1)), price } : i));
        return [...s, { productId: p.id, slug: p.slug, name: p.name, image: p.images[0] ?? '', price, variant, color, qty: o.qty ?? 1 }];
      });
      setCartOpen(true);
    },
    setQty: (key, qty) => setItems(s => s.map(i => (lineKey(i) === key ? { ...i, qty: Math.max(1, Math.min(20, qty)) } : i))),
    remove: key => setItems(s => s.filter(i => lineKey(i) !== key)),
    clear: () => setItems([]),
    open: cartOpen,
    setOpen: setCartOpen,
  }), [items, cartOpen, setItems]);

  const lists: ListsCtx = {
    compare,
    toggleCompare: id => {
      if (compare.includes(id)) { setCompare(compare.filter(x => x !== id)); return 'removed'; }
      if (compare.length >= 4) return 'full';
      setCompare([...compare, id]); return 'added';
    },
    clearCompare: () => setCompare([]),
    wishlist,
    toggleWishlist: id => {
      const has = wishlist.includes(id);
      setWishlist(has ? wishlist.filter(x => x !== id) : [...wishlist, id]);
      if (user) api(`/me/wishlist/${id}`, { method: has ? 'DELETE' : 'POST' }).catch(() => {});
      return !has;
    },
  };

  return (
    <Auth.Provider value={auth}>
      <Cart.Provider value={cart}>
        <Lists.Provider value={lists}>{children}</Lists.Provider>
      </Cart.Provider>
    </Auth.Provider>
  );
}
