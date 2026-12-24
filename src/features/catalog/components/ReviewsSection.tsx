import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Send, Star } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { Button, Card, RatingStars } from '@common/components';
import { ROUTES } from '@common/constants';
import type { ReviewItem } from '@common/types';
import { cn, formatDateVi } from '@common/utils';
import { USE_MOCK } from '@lib/apiClient';
import { catalogService } from '@services/catalog.service';
import { useAuthStore } from '@stores/auth.store';

const MOCK_FALLBACK_REVIEWS: ReviewItem[] = [
  {
    id: 'rev_mock_1',
    authorName: 'Trần Thu Hà',
    rating: 5,
    comment:
      'Hàng chính hãng nguyên tem, mình đặt kèm lịch tắm cho bé Poodle được giảm thêm 10% rồi nhận luôn tại quầy rất tiện.',
    verifiedPurchase: true,
    createdAt: '2026-12-08T10:00:00Z',
  },
  {
    id: 'rev_mock_2',
    authorName: 'Nguyễn Hoàng Nam',
    rating: 5,
    comment:
      'Đóng gói kỹ, hạn sử dụng còn rất dài. Bé nhà mình dùng hợp ngay từ lần đầu, sẽ tiếp tục ủng hộ PetCare.',
    verifiedPurchase: true,
    createdAt: '2026-12-02T14:30:00Z',
  },
  {
    id: 'rev_mock_3',
    authorName: 'Lê Ngọc Linh',
    rating: 5,
    comment:
      'Nhân viên tư vấn rất kỹ theo cân nặng của bé. Giá tốt hơn mua lẻ bên ngoài khi áp thêm mã giảm giá.',
    verifiedPurchase: true,
    createdAt: '2026-11-26T09:15:00Z',
  },
];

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

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [localMockReviews, setLocalMockReviews] = useState<ReviewItem[]>([]);

  const { data: apiReviews = [] } = useQuery({
    queryKey: ['reviews', targetType, targetId],
    queryFn: () => catalogService.getReviews(targetType, targetId),
    enabled: Boolean(targetId) && !USE_MOCK,
    initialData: !USE_MOCK && initialReviews && initialReviews.length > 0 ? initialReviews : undefined,
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      catalogService.createReview({
        targetType,
        targetId,
        rating,
        comment: comment.trim(),
      }),
    onSuccess: (created) => {
      setComment('');
      setRating(5);
      if (USE_MOCK) {
        setLocalMockReviews((prev) => [created, ...prev]);
      } else {
        queryClient.invalidateQueries({ queryKey: ['reviews', targetType, targetId] });
        queryClient.invalidateQueries({
          queryKey: [targetType === 'PRODUCT' ? 'product' : 'service', slug],
        });
      }
      toast.success('Cảm ơn bạn đã gửi đánh giá cho PetCare!');
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Không thể gửi đánh giá lúc này.');
    },
  });

  const reviews: ReviewItem[] = USE_MOCK
    ? [...localMockReviews, ...(initialReviews ?? []), ...(reviewCount > 0 ? MOCK_FALLBACK_REVIEWS : [])]
    : apiReviews.length > 0
      ? apiReviews
      : (initialReviews ?? []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (comment.trim().length < 5) {
      toast.error('Vui lòng nhập nội dung đánh giá tối thiểu 5 ký tự.');
      return;
    }
    submitMutation.mutate();
  };

  const redirectParam = encodeURIComponent(`${location.pathname}${location.search}`);

  const targetLabel = targetType === 'PRODUCT' ? 'sản phẩm' : 'dịch vụ';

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

      {/* Review Submission Box */}
      {user && accessToken ? (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-surface-border bg-surface-subtle p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-ink">
              Viết đánh giá của bạn ({user.fullName})
            </span>
            <div className="inline-flex items-center gap-1" role="radiogroup" aria-label="Chọn số sao">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`${star} sao`}
                  className="p-0.5 cursor-pointer transition-transform active:scale-95"
                >
                  <Star
                    className={cn(
                      'w-4 h-4',
                      star <= rating ? 'fill-amber-400 text-amber-400' : 'text-zinc-300'
                    )}
                  />
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={
              targetType === 'PRODUCT'
                ? 'Chia sẻ cảm nhận về chất lượng sản phẩm, đóng gói, phản ứng của bé...'
                : 'Chia sẻ trải nghiệm dịch vụ, thái độ nhân viên và kết quả sau buổi chăm sóc...'
            }
            className="w-full rounded-xl border border-surface-strong bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-zinc-400 focus:border-ink focus:outline-none"
          />

          <div className="flex justify-end">
            <Button type="submit" variant="cta" size="sm" isLoading={submitMutation.isPending}>
              <Send className="w-3.5 h-3.5" /> Gửi đánh giá
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-surface-border bg-surface-subtle px-4 py-3 text-xs sm:text-sm text-ink-muted">
          <span>Đăng nhập để chia sẻ cảm nhận và nhận huy hiệu "Đã mua tại PetCare".</span>
          <Link
            to={`${ROUTES.LOGIN}?redirect=${redirectParam}`}
            className="font-semibold text-primary hover:underline"
          >
            Đăng nhập ngay
          </Link>
        </div>
      )}

      {/* Review List */}
      {reviews.length === 0 ? (
        <div className="rounded-xl border border-surface-border bg-surface-subtle p-6 text-center text-sm text-ink-muted">
          {reviewCount > 0 ? (
            <>
              Điểm trung bình <strong className="text-ink">{ratingAvg.toFixed(1)}/5</strong> được tổng hợp từ{' '}
              <strong className="text-ink">{reviewCount} lượt đánh giá</strong> đã xác thực tại hệ thống chi nhánh PetCare.
              Hiện chưa có bình luận công khai trực tuyến nào cho {targetLabel} này — hãy là khách hàng đầu tiên chia sẻ nhận xét!
            </>
          ) : (
            <>
              Chưa có đánh giá nào được gửi cho {targetLabel} này. Hãy là khách hàng đầu tiên chia sẻ trải nghiệm!
            </>
          )}
        </div>
      ) : (
        <div className="divide-y divide-surface-border">
          {reviews.map((rev) => (
            <article key={rev.id} className="py-3.5 first:pt-1 last:pb-0 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-semibold text-ink">{rev.authorName}</span>
                  {rev.verifiedPurchase && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                      <BadgeCheck className="w-3.5 h-3.5" /> Đã mua tại PetCare
                    </span>
                  )}
                </div>
                <span className="text-xs text-ink-muted">{formatDateVi(rev.createdAt)}</span>
              </div>
              <RatingStars rating={rev.rating} />
              <p className="text-sm text-ink-body leading-relaxed">{rev.comment}</p>
            </article>
          ))}
        </div>
      )}
    </Card>
  );
}
