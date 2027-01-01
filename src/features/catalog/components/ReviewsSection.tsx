'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BadgeCheck,
  ChevronDown,
  Image as ImageIcon,
  ShieldCheck,
  ShoppingBag,
  Star,
  Trash2,
} from 'lucide-react';
import { Link, useLocation } from '@lib/router-compat';
import { toast } from 'sonner';
import { Button, Card, MediaAttachmentGrid, Modal, RatingStars } from '@common/components';
import { ROUTES } from '@common/constants';
import type { ReviewItem } from '@common/types';
import { cn, formatDateVi, isInternalRole } from '@common/utils';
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

type ReviewFilter = 'ALL' | 'MEDIA' | 5 | 4 | 3 | 2 | 1;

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

  const [activeFilter, setActiveFilter] = useState<ReviewFilter>('ALL');
  const [confirmDeleteReview, setConfirmDeleteReview] = useState<ReviewItem | null>(null);
  const [scrollState, setScrollState] = useState({ isScrollable: false, canScrollDown: false });
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const reviewsQuery = useQuery({
    queryKey: ['reviews', targetType, targetId],
    queryFn: () => catalogService.getReviews(targetType, targetId),
    enabled: Boolean(targetId),
    initialData: !USE_MOCK && initialReviews && initialReviews.length > 0 ? initialReviews : undefined,
  });
  const apiReviews = reviewsQuery.data ?? [];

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
  const reviews = useMemo(() => {
    const source = reviewsQuery.isSuccess ? apiReviews : (initialReviews ?? []);
    return [...source].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }, [apiReviews, initialReviews, reviewsQuery.isSuccess]);

  const { mediaCount, starCounts, distinctStarCount } = useMemo(() => {
    const counts: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let withMedia = 0;
    for (const rev of reviews) {
      if (rev.media && rev.media.length > 0) withMedia += 1;
      const rounded = Math.min(5, Math.max(1, Math.round(rev.rating))) as 1 | 2 | 3 | 4 | 5;
      counts[rounded] += 1;
    }
    const distinct = ([5, 4, 3, 2, 1] as const).filter((s) => counts[s] > 0).length;
    return { mediaCount: withMedia, starCounts: counts, distinctStarCount: distinct };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    if (activeFilter === 'ALL') return reviews;
    if (activeFilter === 'MEDIA') {
      return reviews.filter((rev) => rev.media && rev.media.length > 0);
    }
    return reviews.filter((rev) => Math.round(rev.rating) === activeFilter);
  }, [activeFilter, reviews]);

  useEffect(() => {
    setActiveFilter('ALL');
  }, [targetId]);

  useEffect(() => {
    if (activeFilter === 'ALL') return;
    if (activeFilter === 'MEDIA' && mediaCount === 0) {
      setActiveFilter('ALL');
    } else if (typeof activeFilter === 'number' && starCounts[activeFilter] === 0) {
      setActiveFilter('ALL');
    }
  }, [activeFilter, mediaCount, starCounts]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [activeFilter, targetId]);

  const updateScrollIndicators = useCallback(() => {
    const el = scrollRef.current;
    if (!el) {
      setScrollState((prev) =>
        prev.isScrollable || prev.canScrollDown
          ? { isScrollable: false, canScrollDown: false }
          : prev
      );
      return;
    }
    const isScrollable = el.scrollHeight > el.clientHeight + 8;
    const canScrollDown = isScrollable && el.scrollTop + el.clientHeight < el.scrollHeight - 10;
    setScrollState((prev) =>
      prev.isScrollable === isScrollable && prev.canScrollDown === canScrollDown
        ? prev
        : { isScrollable, canScrollDown }
    );
  }, []);

  useEffect(() => {
    updateScrollIndicators();
    const el = scrollRef.current;
    if (!el) return;

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateScrollIndicators);
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateScrollIndicators);
    return () => window.removeEventListener('resize', updateScrollIndicators);
  }, [filteredReviews, updateScrollIndicators]);

  const redirectParam = encodeURIComponent(`${location.pathname}${location.search}`);
  const targetLabel = isProduct ? 'sản phẩm' : 'dịch vụ';
  const isAdmin = Boolean(user && accessToken && user.role === 'ADMIN');
  const isInternal = isInternalRole(user?.role);
  const showFilters = reviews.length >= 2 && (mediaCount > 0 || distinctStarCount >= 2);

  return (
    <Card className={cn('flex flex-col gap-4', className)}>
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Đánh giá từ khách hàng
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            {reviewCount > reviews.length
              ? `Tổng hợp ${reviewCount} lượt đánh giá tại hệ thống · ${reviews.length} bình luận trực tuyến`
              : reviews.length > 0
                ? `${reviews.length} đánh giá đã xác thực · Mới nhất trước`
                : `Chưa có đánh giá nào cho ${targetLabel} này`}
          </p>
        </div>
        <div className="inline-flex items-center rounded-full border border-surface-border bg-surface-subtle px-3 py-1.5 shrink-0">
          <RatingStars rating={ratingAvg} count={reviewCount} />
        </div>
      </div>

      {/* Compact Filter Pills */}
      {showFilters && (
        <div
          role="group"
          aria-label="Lọc đánh giá"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
        >
          <button
            type="button"
            onClick={() => setActiveFilter('ALL')}
            className={cn(
              'inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer',
              activeFilter === 'ALL'
                ? 'border-ink bg-ink text-white'
                : 'border-surface-border bg-white text-ink-body hover:border-ink/40 hover:bg-surface-subtle'
            )}
          >
            Tất cả ({reviews.length})
          </button>

          {mediaCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveFilter('MEDIA')}
              className={cn(
                'inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer',
                activeFilter === 'MEDIA'
                  ? 'border-ink bg-ink text-white'
                  : 'border-surface-border bg-white text-ink-body hover:border-ink/40 hover:bg-surface-subtle'
              )}
            >
              <ImageIcon className="size-3.5" aria-hidden="true" />
              Có ảnh/video ({mediaCount})
            </button>
          )}

          {distinctStarCount >= 2 &&
            ([5, 4, 3, 2, 1] as const).map((star) => {
              const count = starCounts[star];
              if (count === 0) return null;
              const selected = activeFilter === star;
              return (
                <button
                  key={star}
                  type="button"
                  onClick={() => setActiveFilter(star)}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer tabular-nums',
                    selected
                      ? 'border-ink bg-ink text-white'
                      : 'border-surface-border bg-white text-ink-body hover:border-ink/40 hover:bg-surface-subtle'
                  )}
                >
                  <span>{star}</span>
                  <Star
                    className={cn(
                      'size-3',
                      selected ? 'fill-amber-300 text-amber-300' : 'fill-amber-400 text-amber-500'
                    )}
                    aria-hidden="true"
                  />
                  <span className={selected ? 'text-white/80' : 'text-ink-muted'}>({count})</span>
                </button>
              );
            })}
        </div>
      )}

      {/* Review List / Scrollable Viewport */}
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
      ) : filteredReviews.length === 0 ? (
        <div className="rounded-xl border border-surface-border bg-surface-subtle p-5 text-center text-sm text-ink-muted space-y-2">
          <p>Không có đánh giá nào phù hợp với bộ lọc đang chọn.</p>
          <button
            type="button"
            onClick={() => setActiveFilter('ALL')}
            className="text-xs font-semibold text-primary hover:underline cursor-pointer"
          >
            Xem tất cả đánh giá
          </button>
        </div>
      ) : (
        <div className="flex-1 min-h-0">
          <div className="relative">
            <div
              key={targetId}
              ref={scrollRef}
              role="region"
              aria-label={
                isProduct
                  ? 'Danh sách đánh giá sản phẩm, mới nhất trước'
                  : 'Danh sách đánh giá dịch vụ, mới nhất trước'
              }
              tabIndex={0}
              data-lenis-prevent=""
              onScroll={updateScrollIndicators}
              className={cn(
                'petcare-scrollbar overflow-y-auto sm:overscroll-y-contain rounded-xl border border-surface-border bg-surface-subtle/50 p-2.5 sm:p-3 [overflow-wrap:anywhere]',
                isProduct ? 'max-h-[min(22rem,55svh)]' : 'max-h-[min(24rem,56svh)]'
              )}
            >
              <div
                className={cn(
                  !isProduct && filteredReviews.length >= 2
                    ? 'grid gap-2.5 md:grid-cols-2'
                    : 'space-y-2.5'
                )}
              >
                {filteredReviews.map((rev) => {
                  const isOwnReview = Boolean(user && rev.userId && rev.userId === user.id);
                  return (
                    <article
                      key={rev.id}
                      className="flex flex-col gap-2 rounded-xl border border-surface-border/80 bg-white p-3 sm:p-3.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                          <span className="text-sm font-semibold text-ink leading-snug">
                            {rev.authorName}
                          </span>
                          {rev.verifiedPurchase && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                              <BadgeCheck className="size-3.5 shrink-0" aria-hidden="true" />
                              Đã mua
                            </span>
                          )}
                          {isOwnReview && (
                            <Link
                              to={ROUTES.ACCOUNT_ORDERS}
                              className="rounded-full bg-surface-subtle border border-surface-border px-2 py-0.5 text-[11px] font-medium text-primary hover:underline"
                            >
                              Của bạn · Sửa/Xóa
                            </Link>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[11px] text-ink-muted tabular-nums">
                            {formatDateVi(rev.createdAt)}
                          </span>
                          {isAdmin && (
                            <button
                              type="button"
                              disabled={adminDeleteMutation.isPending}
                              onClick={() => setConfirmDeleteReview(rev)}
                              aria-label={`Xóa đánh giá của ${rev.authorName}`}
                              title="Xóa đánh giá (Admin)"
                              className="inline-flex items-center gap-1 rounded-md border border-surface-border px-1.5 py-0.5 text-[11px] font-medium text-red-600 hover:border-red-300 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="size-3" aria-hidden="true" /> Xóa
                            </button>
                          )}
                        </div>
                      </div>

                      <RatingStars rating={rev.rating} className="text-xs" />

                      <p className="text-sm text-ink-body leading-relaxed whitespace-pre-line">
                        {rev.comment}
                      </p>

                      {rev.media && rev.media.length > 0 && (
                        <MediaAttachmentGrid
                          items={rev.media}
                          variant="review"
                          compact
                          className="pt-0.5"
                        />
                      )}
                    </article>
                  );
                })}
              </div>
            </div>

            {scrollState.canScrollDown && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-px bottom-px h-10 rounded-b-xl bg-gradient-to-t from-surface-subtle via-surface-subtle/75 to-transparent"
              />
            )}
          </div>

          {scrollState.isScrollable && (
            <div className="mt-1.5 flex items-center justify-between gap-2 px-1 text-[11px] text-ink-muted">
              <span>
                {filteredReviews.length < reviews.length
                  ? `Đang lọc ${filteredReviews.length}/${reviews.length} đánh giá`
                  : `${reviews.length} đánh giá`}
              </span>
              {scrollState.canScrollDown ? (
                <span className="inline-flex items-center gap-1 font-medium text-ink-body">
                  Cuộn để xem thêm
                  <ChevronDown className="size-3.5" aria-hidden="true" />
                </span>
              ) : (
                <span>Đã xem hết đánh giá</span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Compact Verified Purchase Footer */}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-surface-border pt-3 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="size-4 text-emerald-700 shrink-0" aria-hidden="true" />
          <span>Chỉ khách hàng đã hoàn tất đơn hàng mới có thể đánh giá {targetLabel} này.</span>
        </span>
        {!isInternal &&
          (user && accessToken ? (
            <Link
              to={ROUTES.ACCOUNT_ORDERS}
              className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline shrink-0"
            >
              <ShoppingBag className="size-3.5" aria-hidden="true" />
              Đánh giá trong Đơn hàng
            </Link>
          ) : (
            <Link
              to={`${ROUTES.LOGIN}?redirect=${redirectParam}`}
              className="font-semibold text-primary hover:underline shrink-0"
            >
              Đăng nhập để đánh giá
            </Link>
          ))}
      </div>
      <Modal
        open={Boolean(confirmDeleteReview)}
        onClose={() => !adminDeleteMutation.isPending && setConfirmDeleteReview(null)}
        title="Xác nhận xóa đánh giá"
        maxWidthClass="max-w-md"
      >
        {confirmDeleteReview && (
          <div className="space-y-4">
            <p className="text-sm text-ink-body leading-relaxed">
              Bạn có chắc muốn xóa đánh giá của{' '}
              <strong className="text-ink">{confirmDeleteReview.authorName}</strong>? Điểm đánh giá
              trung bình sẽ được tính lại ngay sau khi xóa.
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <Button
                variant="secondary"
                size="sm"
                disabled={adminDeleteMutation.isPending}
                onClick={() => setConfirmDeleteReview(null)}
              >
                Hủy
              </Button>
              <Button
                variant="cta"
                size="sm"
                isLoading={adminDeleteMutation.isPending}
                className="bg-red-600 hover:bg-red-700"
                onClick={() => {
                  const id = confirmDeleteReview.id;
                  adminDeleteMutation.mutate(id, {
                    onSettled: () => setConfirmDeleteReview(null),
                  });
                }}
              >
                Xóa đánh giá
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </Card>
  );
}
