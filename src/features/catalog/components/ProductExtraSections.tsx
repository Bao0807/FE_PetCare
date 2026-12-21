import { RotateCcw, ShieldCheck, Store } from 'lucide-react';
import { Card, ProductCard } from '@common/components';
import type { Product } from '@common/types';
import { ReviewsSection } from './ReviewsSection';

const CATEGORY_LABELS: Record<Product['category'], string> = {
  FOOD: 'Thức ăn & Dinh dưỡng',
  ACCESSORY: 'Phụ kiện chăm sóc',
  HYGIENE: 'Vệ sinh & Sữa tắm',
  HEALTH: 'Chăm sóc sức khỏe',
  TOY: 'Đồ chơi tương tác',
};

export interface ProductExtraSectionsProps {
  product: Product;
  relatedProducts: Product[];
}

export function ProductExtraSections({ product, relatedProducts }: ProductExtraSectionsProps) {
  const petLabel =
    product.petType === 'DOG'
      ? 'Dành cho Chó'
      : product.petType === 'CAT'
        ? 'Dành cho Mèo'
        : 'Phù hợp cả Chó & Mèo';

  return (
    <div className="mt-10 space-y-10">
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="space-y-4 lg:col-span-5">
          <h2 className="font-serif text-xl font-semibold text-ink">Thông số &amp; Cam kết chính hãng</h2>
          <dl className="divide-y divide-surface-border text-sm">
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-ink-muted">Thương hiệu</dt>
              <dd className="font-semibold text-ink">{product.brand}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-ink-muted">Mã sản phẩm (SKU)</dt>
              <dd className="font-mono text-xs font-semibold text-ink">{product.sku}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-ink-muted">Danh mục</dt>
              <dd className="font-semibold text-ink">{CATEGORY_LABELS[product.category]}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-ink-muted">Đối tượng</dt>
              <dd className="font-semibold text-ink">{petLabel}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-ink-muted">Hạn sử dụng</dt>
              <dd className="font-semibold text-ink">Tối thiểu 12 tháng</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-ink-muted">Bảo quản</dt>
              <dd className="font-semibold text-ink">Nơi khô ráo, tránh nắng trực tiếp</dd>
            </div>
          </dl>
          <div className="grid gap-2.5 border-t border-surface-border pt-4 text-xs text-ink-muted">
            <div className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-ink shrink-0" /> 100% sản phẩm chính hãng, hạn sử dụng mới nhất</div>
            <div className="flex items-center gap-2"><RotateCcw className="w-4 h-4 text-ink shrink-0" /> Đổi trả miễn phí trong 7 ngày nếu lỗi bao bì</div>
            <div className="flex items-center gap-2"><Store className="w-4 h-4 text-ink shrink-0" /> Có sẵn để nhận trực tiếp tại 4 chi nhánh PetCare</div>
          </div>
        </Card>

        <ReviewsSection
          targetType="PRODUCT"
          targetId={product.id}
          slug={product.slug}
          ratingAvg={product.ratingAvg}
          reviewCount={product.reviewCount}
          initialReviews={product.reviews}
          className="lg:col-span-7"
        />
      </div>

      {relatedProducts.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-serif text-2xl font-semibold tracking-tight text-ink">
            Sản phẩm tương tự được yêu thích
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
            {relatedProducts.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
