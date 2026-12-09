export type Usage = 'home' | 'cafe' | 'both';

export interface Spec { key: string; value: string }
export interface Variant { label: string; sku: string; price: number | null; inStock: boolean }

export interface Product {
  id: number;
  slug: string;
  name: string;
  brand: string;
  categoryId: number | null;
  categorySlug?: string;
  categoryName?: string;
  usage: Usage;
  price: number | null;
  salePrice: number | null;
  saleEndsAt: string | null;
  finalPrice: number | null;
  inStock: boolean;
  stockQty: number | null;
  images: string[];
  specs: Spec[];
  colors: string[];
  variants: Variant[];
  excerpt: string;
  description?: string;
  warranty: string;
  featured: boolean;
  status: 'published' | 'draft';
  salesCount: number;
  rating: number | null;
  reviewCount: number;
  seoTitle?: string;
  seoDescription?: string;
  createdAt: string;
  updatedAt: string;
  reviews?: Review[];
  related?: Product[];
  breadcrumb?: { slug: string; name: string }[];
}

export interface Category {
  id: number;
  slug: string;
  name: string;
  parentId: number | null;
  description: string;
  image: string;
  count: number;
  sort?: number;
}

export interface Review {
  id: number;
  productId: number;
  productName?: string;
  productSlug?: string;
  userId: number | null;
  name: string;
  rating: number;
  body: string;
  status: 'pending' | 'approved' | 'rejected';
  reply: string;
  verifiedBuyer: boolean;
  createdAt: string;
}

export interface Paged<T> { items: T[]; total: number; page: number; pages: number; priceRange?: { min: number; max: number } }

export interface Post {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  content?: string;
  cover: string;
  tags: string[];
  status: 'published' | 'draft';
  publishedAt: string;
  updatedAt: string;
  related?: Post[];
}

export interface PageDoc { id?: number; slug: string; title: string; content: string; updatedAt: string }

export interface Address { province: string; city: string; line: string; postalCode?: string }

export interface User {
  id: number;
  phone: string | null;
  username: string | null;
  name: string;
  email: string;
  role: 'customer' | 'admin';
  addresses: Address[];
  createdAt: string;
}

export type OrderStatus = 'pending_payment' | 'failed' | 'paid' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'refunded';

export interface OrderItem {
  productId: number; slug: string; name: string; image: string; variant: string; color: string; qty: number; price: number; lineTotal?: number;
}

export interface Order {
  id: number;
  code: string;
  userId: number | null;
  status: OrderStatus;
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  discount: number;
  total: number;
  coupon: string;
  customer: { name: string; phone: string };
  address: Address;
  shippingMethod: 'yazd_express' | 'post';
  notes: string;
  adminNote: string;
  trackingCode: string;
  paymentRef: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
  user?: User | null;
}

export interface Inquiry {
  id: number;
  type: 'wholesale' | 'contact';
  name: string;
  phone: string;
  business: string;
  city: string;
  message: string;
  meta: Record<string, unknown>;
  status: 'new' | 'in_progress' | 'done';
  createdAt: string;
}

export interface Coupon {
  id: number; code: string; type: 'percent' | 'fixed'; value: number; minTotal: number; maxUses: number | null;
  used: number; expiresAt: string | null; active: boolean;
}

export interface Settings {
  store: {
    name: string; nameEn: string; tagline: string; logo: string; city: string; address: string; postalCode: string;
    hours: string; mapUrl: string; enamadUrl: string; enamadCode: string;
  };
  contact: {
    salesPhone: string; salesLabel: string; supportPhone: string; supportLabel: string; email: string;
    whatsapp: string; telegram: string; instagram: string;
  };
  shipping: { yazdExpressFee: number; postFee: number; freeThreshold: number; yazdCutoffHour: number; otherDays: string };
  home: {
    heroTitle: string; heroSubtitle: string; heroImage: string; announcement: string;
    specialOfferProductId: number | null; specialOfferEndsAt: string | null;
  };
  faq: { q: string; a: string }[];
  seo: { title: string; description: string };
}

export interface CartQuote {
  lines: (OrderItem & { lineTotal: number })[];
  subtotal: number;
  discount: number;
  coupon: string | null;
  couponError: string | null;
  shipping: number;
  total: number;
  problems: string[];
  freeShipping: boolean;
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: 'در انتظار پرداخت',
  failed: 'پرداخت ناموفق',
  paid: 'پرداخت‌شده',
  processing: 'در حال آماده‌سازی',
  shipped: 'ارسال‌شده',
  delivered: 'تحویل‌شده',
  cancelled: 'لغوشده',
  refunded: 'مرجوع/بازپرداخت',
};

export const USAGE_LABEL: Record<Usage, string> = { home: 'خانگی', cafe: 'کافه و کسب‌وکار', both: 'خانه و کافه' };
