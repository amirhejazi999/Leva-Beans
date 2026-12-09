import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Heart } from 'lucide-react';
import { api } from '../lib/api';
import { useLists } from '../lib/store';
import type { Paged, Product } from '../lib/types';
import ProductCard, { ProductCardSkeleton } from '../components/ProductCard';
import { Empty, useSeo } from '../components/ui';

export default function Wishlist() {
  const { wishlist } = useLists();
  useSeo('علاقه‌مندی‌ها');
  const { data, isLoading } = useQuery({
    queryKey: ['products', 'wishlist', wishlist], enabled: wishlist.length > 0,
    queryFn: () => api<Paged<Product>>(`/products?ids=${wishlist.join(',')}&limit=100`),
  });
  return (
    <div className="container-x pt-8">
      <h1 className="mb-6 text-2xl font-black text-espresso-900">علاقه‌مندی‌ها</h1>
      {!wishlist.length ? (
        <Empty icon={<Heart className="size-7" />} title="لیست علاقه‌مندی خالی است" text="روی آیکون قلب هر محصول بزنید تا اینجا ذخیره شود." action={<Link to="/shop" className="btn-primary">فروشگاه</Link>} />
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {isLoading ? wishlist.map(i => <ProductCardSkeleton key={i} />) : data?.items.map(p => <ProductCard key={p.id} p={p} />)}
        </div>
      )}
    </div>
  );
}
