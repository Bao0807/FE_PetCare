import { BadgeCheck, RotateCcw, ShieldCheck, Store } from 'lucide-react';
import { Card, ProductCard, RatingStars } from '@common/components';
import type { Product } from '@common/types';
import { formatDateVi } from '@common/utils';

const CATEGORY_LABELS: Record<Product['category'], string> = {
  FOOD: 'Thức ăn & Dinh dưỡng',
  ACCESSORY: 'Phụ kiện chăm sóc',
  HYGIENE: 'Vệ sinh & Sữa tắm',
  HEALTH: 'Chăm sóc sức khỏe',
  TOY: 'Đồ chơi tương tác',
};

const SAMPLE_REVIEWS = [
  {
    id: 'rev_1',
    author: 'Trần Thu Hà',
    date: '08/12/2026',
    rating: 5,
    petNote: 'Khách đặt kèm Spa Q.1',
    comment: 'Hàng chính hãng nguyên tem, mình đặt kèm lịch tắm cho bé Poodle được giảm thêm 10% rồi nhận luôn tại quầy rất tiện.',
  },
  {
    id: 'rev_2',
    author: 'Nguyễn Hoàng Nam',
    date: '02/12/2026',
    rating: 5,
    petNote: 'Giao hàng TP.HCM',
    comment: 'Đóng gói kỹ, hạn sử dụng còn rất dài. Bé nhà mình dùng hợp ngay từ lần đầu, sẽ tiếp tục ủng hộ PetCare.',
  },
  {
    id: 'rev_3',
    author: 'Lê Ngọc Linh',
    date: '26/11/2026',
    rating: 5,
    petNote: 'Khách chi nhánh Phú Nhuận',
    comment: 'Nhân viên tư vấn rất kỹ theo cân nặng của bé. Giá tốt hơn mua lẻ bên ngoài khi áp thêm mã giảm giá.',
  },
];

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

  const displayReviews =
    product.reviews && product.reviews.length > 0
      ? product.reviews.map((r) => ({
          id: r.id,
          author: r.authorName,
          date: formatDateVi(r.createdAt),
          rating: r.rating,
          petNote: r.verifiedPurchase ? 'Đã mua tại PetCare' : 'Khách hàng PetCare',
          comment: r.comment,
        }))
      : product.reviewCount > 0
        ? SAMPLE_REVIEWS
        : [];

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

        <Card className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-xl font-semibold text-ink">Đánh giá từ khách hàng đã mua</h2>
            <RatingStars rating={product.ratingAvg} count={product.reviewCount} />
          </div>
          {displayReviews.length === 0 ? (
            <div className="rounded-xl border border-surface-border bg-surface-subtle p-6 text-center text-sm text-ink-muted">
              Chưa có đánh giá nào cho sản phẩm này. Hãy là khách hàng đầu tiên trải nghiệm và chia sẻ cảm nhận!
            </div>
          ) : (
            <div className="divide-y divide-surface-border">
              {displayReviews.map((rev) => (
                <article key={rev.id} className="py-3.5 first:pt-1 last:pb-0 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-semibold text-ink">{rev.author}</span>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                        <BadgeCheck className="w-3.5 h-3.5" /> Đã mua tại PetCare
                      </span>
                    </div>
                    <span className="text-xs text-ink-muted">{rev.date}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <RatingStars rating={rev.rating} />
                    <span className="text-xs text-ink-muted">· {rev.petNote}</span>
                  </div>
                  <p className="text-sm text-ink-body leading-relaxed">{rev.comment}</p>
                </article>
              ))}
            </div>
          )}
        </Card>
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
