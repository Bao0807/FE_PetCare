import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDownWideNarrow, BadgeCheck, ShieldCheck, ShoppingBag, Trash2 } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { Card, MediaAttachmentGrid, RatingStars } from '@common/components';
import { ROUTES } from '@common/constants';
import type { ReviewItem } from '@common/types';
import { cn, formatDateVi } from '@common/utils';
import { USE_MOCK } from '@lib/apiClient';
import { catalogService } from '@services/catalog.service';
import { useAuthStore } from '@stores/auth.store';

export interface ReviewsSectionProps {
  targetType: 'PRODUCT' | 'SERVICE';
  targetId: string;
  slug: string;
  ratingAvg: number;
  reviewCount: number;
  initialReviews?: ReviewItem[];
  className?: string;
}

export function ReviewsSection({
  targetType,
  targetId,
  slug,
  ratingAvg,
  reviewCount,
  initialReviews,
  className,
}: ReviewsSectionProps) {
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const location = useLocation();
  const queryClient = useQueryClient();

  const { data: apiReviews = [] } = useQuery({
    queryKey: ['reviews', targetType, targetId],
    queryFn: () => catalogService.getReviews(targetType, targetId),
    enabled: Boolean(targetId),
    initialData: !USE_MOCK && initialReviews && initialReviews.length > 0 ? initialReviews : undefined,
  });

  const adminDeleteMutation = useMutation({
    mutationFn: (reviewId: string) => catalogService.deleteReview(reviewId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['reviews', targetType, targetId] }),
        queryClient.invalidateQueries({ queryKey: ['my-reviews'] }),
        queryClient.invalidateQueries({
          queryKey: [targetType === 'PRODUCT' ? 'product' : 'service', slug],
        }),
        queryClient.invalidateQueries({ queryKey: ['products'] }),
        queryClient.invalidateQueries({ queryKey: ['services'] }),
      ]);
      toast.success('Đã xóa đánh giá và cập nhật lại điểm trung bình.');
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Không thể xóa đánh giá lúc này.');
    },
  });

  const isProduct = targetType === 'PRODUCT';
  const source = apiReviews.length > 0 ? apiReviews : (initialReviews ?? []);
  const reviews = isProduct
    ? [...source].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    : source;

  const redirectParam = encodeURIComponent(`${location.pathname}${location.search}`);
  const targetLabel = targetType === 'PRODUCT' ? 'sản phẩm' : 'dịch vụ';
  const isAdmin = Boolean(user && accessToken && user.role === 'ADMIN');

  return (
    <Card className={cn('space-y-5', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-serif text-xl font-semibold text-ink">
            Đánh giá từ khách hàng
          </h2>
          {reviewCount > reviews.length && (
            <p className="mt-0.5 text-xs text-ink-muted">
              Tổng hợp {reviewCount} lượt đánh giá tại hệ thống chi nhánh · {reviews.length} bình luận công khai trực tuyến
            </p>
          )}
        </div>
        <RatingStars rating={ratingAvg} count={reviewCount} />
      </div>

      {!isProduct && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-surface-border bg-surface-subtle px-4 py-3 text-xs sm:text-sm text-ink-body">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Chỉ khách hàng đã mua và thanh toán/hoàn tất đơn hàng chứa {targetLabel} này mới có thể đánh giá.{' '}
              {user && accessToken
                ? 'Vào mục Đơn hàng của tôi để viết, xem, sửa hoặc xóa đánh giá của bạn.'
                : 'Vui lòng đăng nhập và truy cập Đơn hàng của tôi sau khi hoàn tất đơn.'}
            </span>
          </div>
          {user && accessToken ? (
            <Link
              to={ROUTES.ACCOUNT_ORDERS}
              className="inline-flex items-center gap-1.5 rounded-full border border-primary bg-white px-3.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary hover:text-white transition-colors shrink-0"
            >
              <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
              Đơn hàng của tôi
            </Link>
          ) : (
            <Link
              to={`${ROUTES.LOGIN}?redirect=${redirectParam}`}
              className="font-semibold text-primary hover:underline shrink-0"
            >
              Đăng nhập ngay
            </Link>
          )}
        </div>
      )}

      {/* Review List */}
      {reviews.length === 0 ? (
        <div className="rounded-xl border border-surface-border bg-surface-subtle p-6 text-center text-sm text-ink-muted">
          {reviewCount > 0 ? (
            <>
              Điểm trung bình <strong className="text-ink">{ratingAvg.toFixed(1)}/5</strong> được tổng hợp từ{' '}
              <strong className="text-ink">{reviewCount} lượt đánh giá</strong> tại hệ thống chi nhánh PetCare.
              Hiện chưa có bình luận công khai trực tuyến nào cho {targetLabel} này.
            </>
          ) : (
            <>Chưa có đánh giá nào cho {targetLabel} này.</>
          )}
        </div>
      ) : (
        <div>
          {isProduct && reviews.length > 1 && (
            <p className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <ArrowDownWideNarrow className="size-4" aria-hidden="true" />
                Mới nhất trước
              </span>
              {reviews.length > 3 && <span>Cuộn để xem tất cả</span>}
            </p>
          )}
          <div
            key={targetId}
            role={isProduct ? 'region' : undefined}
            aria-label={isProduct ? 'Đánh giá sản phẩm, mới nhất trước' : undefined}
            tabIndex={isProduct ? 0 : undefined}
            data-lenis-prevent={isProduct ? '' : undefined}
            className={cn(
              'divide-y divide-surface-border',
              isProduct && 'max-h-[min(28rem,65svh)] overflow-y-auto pr-3 [scrollbar-width:thin] [overflow-wrap:anywhere]',
            )}
          >
            {reviews.map((rev) => {
              const isOwnReview = Boolean(user && rev.userId && rev.userId === user.id);
              return (
                <article key={rev.id} className="py-3.5 first:pt-1 last:pb-0 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-semibold text-ink">{rev.authorName}</span>
                      {rev.verifiedPurchase && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                          <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" /> Đã mua tại PetCare
                        </span>
                      )}
                      {isOwnReview && (
                        <Link
                          to={ROUTES.ACCOUNT_ORDERS}
                          className="rounded-full bg-surface-subtle border border-surface-border px-2 py-0.5 text-[11px] font-medium text-primary hover:underline"
                        >
                          Đánh giá của bạn · Quản lý trong Đơn hàng
                        </Link>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-ink-muted">{formatDateVi(rev.createdAt)}</span>
                      {isAdmin && (
                        <button
                          type="button"
                          disabled={adminDeleteMutation.isPending}
                          onClick={() => adminDeleteMutation.mutate(rev.id)}
                          aria-label={`Xóa đánh giá của ${rev.authorName}`}
                          title="Xóa đánh giá (Admin)"
                          className="inline-flex items-center gap-1 rounded-md border border-surface-border px-2 py-0.5 text-[11px] font-medium text-red-600 hover:border-red-300 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" /> Xóa
                        </button>
                      )}
                    </div>
                  </div>
                  <RatingStars rating={rev.rating} />
                  <p className="text-sm text-ink-body leading-relaxed">{rev.comment}</p>
                  {rev.media && rev.media.length > 0 && (
                    <MediaAttachmentGrid items={rev.media} variant="review" className="pt-1.5" />
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
}
