import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Pencil, Send, Star, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Modal, RatingStars } from '@common/components';
import type { ReviewItem } from '@common/types';
import { cn, formatDateTimeVi } from '@common/utils';
import { catalogService } from '@services/catalog.service';

export interface ReviewModalTarget {
  orderId: string;
  orderCode: string;
  targetType: 'PRODUCT' | 'SERVICE';
  targetId: string;
  targetName: string;
  existingReview: ReviewItem | null;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Rất tệ',
  2: 'Không hài lòng',
  3: 'Bình thường',
  4: 'Hài lòng',
  5: 'Tuyệt vời',
};

interface OrderItemReviewModalProps {
  target: ReviewModalTarget | null;
  onClose: () => void;
}

export function OrderItemReviewModal({ target, onClose }: OrderItemReviewModalProps) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<'create' | 'view' | 'edit'>('create');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [activeReview, setActiveReview] = useState<ReviewItem | null>(null);

  useEffect(() => {
    if (!target) return;
    setConfirmDelete(false);
    if (target.existingReview) {
      setActiveReview(target.existingReview);
      setMode('view');
      setRating(target.existingReview.rating);
      setComment(target.existingReview.comment);
    } else {
      setActiveReview(null);
      setMode('create');
      setRating(5);
      setComment('');
    }
  }, [target]);

  const invalidateReviewQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['my-reviews'] }),
      queryClient.invalidateQueries({ queryKey: ['reviews'] }),
      queryClient.invalidateQueries({ queryKey: ['product'] }),
      queryClient.invalidateQueries({ queryKey: ['products'] }),
      queryClient.invalidateQueries({ queryKey: ['home-products'] }),
      queryClient.invalidateQueries({ queryKey: ['related-products'] }),
      queryClient.invalidateQueries({ queryKey: ['admin-products'] }),
      queryClient.invalidateQueries({ queryKey: ['service'] }),
      queryClient.invalidateQueries({ queryKey: ['services'] }),
      queryClient.invalidateQueries({ queryKey: ['home-services'] }),
    ]);
  };

  const createMutation = useMutation({
    mutationFn: () => {
      if (!target) throw new Error('Thiếu thông tin mục cần đánh giá.');
      return catalogService.createReview({
        targetType: target.targetType,
        targetId: target.targetId,
        orderId: target.orderId,
        rating,
        comment: comment.trim(),
      });
    },
    onSuccess: async () => {
      await invalidateReviewQueries();
      toast.success('Cảm ơn bạn! Đánh giá đã được gửi và cập nhật.');
      onClose();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Không thể gửi đánh giá lúc này.');
    },
  });

  const updateMutation = useMutation({
    mutationFn: () => {
      if (!activeReview) throw new Error('Không tìm thấy đánh giá để cập nhật.');
      return catalogService.updateReview(activeReview.id, {
        rating,
        comment: comment.trim(),
      });
    },
    onSuccess: async (updated) => {
      await invalidateReviewQueries();
      setActiveReview(updated);
      setMode('view');
      toast.success('Đã cập nhật đánh giá của bạn.');
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Không thể cập nhật đánh giá lúc này.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => {
      if (!activeReview) throw new Error('Không tìm thấy đánh giá để xóa.');
      return catalogService.deleteReview(activeReview.id);
    },
    onSuccess: async () => {
      await invalidateReviewQueries();
      toast.success('Đã xóa đánh giá và cập nhật lại điểm sản phẩm/dịch vụ.');
      onClose();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Không thể xóa đánh giá lúc này.');
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = comment.trim();
    if (trimmed.length < 5) {
      toast.error('Vui lòng nhập nội dung đánh giá tối thiểu 5 ký tự.');
      return;
    }
    if (mode === 'create') {
      createMutation.mutate();
    } else if (mode === 'edit') {
      updateMutation.mutate();
    }
  };

  const modalTitle = !target
    ? ''
    : mode === 'create'
      ? `Đánh giá ${target.targetType === 'PRODUCT' ? 'sản phẩm' : 'dịch vụ'}`
      : mode === 'edit'
        ? 'Chỉnh sửa đánh giá'
        : 'Đánh giá của bạn';

  return (
    <Modal
      open={Boolean(target)}
      onClose={onClose}
      title={modalTitle}
      maxWidthClass="max-w-lg"
    >
      {target && (
        <div className="space-y-4">
          <div className="rounded-xl border border-surface-border bg-surface-subtle px-3.5 py-2.5 text-xs sm:text-sm">
            <div className="font-semibold text-ink">{target.targetName}</div>
            <div className="mt-0.5 text-xs text-ink-muted">
              Đơn hàng <span className="font-mono font-semibold text-ink">#{target.orderCode}</span> ·{' '}
              {target.targetType === 'PRODUCT' ? 'Sản phẩm' : 'Dịch vụ'}
            </div>
          </div>

          {mode === 'view' && activeReview ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-surface-border bg-white p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <RatingStars rating={activeReview.rating} />
                    <span className="text-xs font-medium text-amber-700">
                      {RATING_LABELS[activeReview.rating] ?? ''}
                    </span>
                  </div>
                  <span className="text-xs text-ink-muted">
                    {formatDateTimeVi(activeReview.createdAt)}
                  </span>
                </div>
                {activeReview.verifiedPurchase && (
                  <div className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                    <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    Đã mua tại PetCare
                  </div>
                )}
                <p className="text-sm text-ink-body leading-relaxed whitespace-pre-line">
                  {activeReview.comment}
                </p>
              </div>

              {confirmDelete ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 space-y-3">
                  <p className="text-xs sm:text-sm text-red-800">
                    Bạn có chắc muốn xóa đánh giá này? Sau khi xóa, điểm trung bình và số lượt đánh giá sẽ được tự động tính lại và bạn có thể viết đánh giá mới cho đơn hàng này.
                  </p>
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setConfirmDelete(false)}
                      disabled={deleteMutation.isPending}
                    >
                      Hủy
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      isLoading={deleteMutation.isPending}
                      onClick={() => deleteMutation.mutate()}
                    >
                      Xác nhận xóa
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-surface-border pt-3">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 className="w-3.5 h-3.5 text-red-600" aria-hidden="true" />
                    <span className="text-red-600">Xóa đánh giá</span>
                  </Button>
                  <div className="flex items-center gap-2">
                    <Button type="button" variant="secondary" size="sm" onClick={onClose}>
                      Đóng
                    </Button>
                    <Button
                      type="button"
                      variant="cta"
                      size="sm"
                      onClick={() => {
                        setRating(activeReview.rating);
                        setComment(activeReview.comment);
                        setMode('edit');
                      }}
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" /> Sửa đánh giá
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-ink">Mức độ hài lòng *</span>
                  <span className="text-xs font-semibold text-amber-700">
                    {rating}/5 — {RATING_LABELS[rating]}
                  </span>
                </div>
                <div
                  className="inline-flex items-center gap-1.5"
                  role="radiogroup"
                  aria-label="Chọn số sao đánh giá"
                >
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      aria-label={`${star} sao - ${RATING_LABELS[star]}`}
                      aria-pressed={star === rating}
                      onClick={() => setRating(star)}
                      className="p-1 cursor-pointer transition-transform active:scale-95"
                    >
                      <Star
                        className={cn(
                          'w-7 h-7 transition-colors',
                          star <= rating
                            ? 'fill-amber-400 text-amber-500'
                            : 'text-zinc-300 hover:text-amber-300'
                        )}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="order-review-comment" className="text-sm font-medium text-ink">
                    Nhận xét của bạn *
                  </label>
                  <span className="text-[11px] text-ink-muted">{comment.length}/1000</span>
                </div>
                <textarea
                  id="order-review-comment"
                  rows={4}
                  maxLength={1000}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={
                    target.targetType === 'PRODUCT'
                      ? 'Chia sẻ cảm nhận về chất lượng sản phẩm, đóng gói, phản ứng của bé...'
                      : 'Chia sẻ trải nghiệm dịch vụ, thái độ nhân viên và kết quả sau buổi chăm sóc...'
                  }
                  className="w-full rounded-xl border border-surface-strong bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-zinc-400 focus:border-ink focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-surface-border pt-3">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    if (mode === 'edit' && activeReview) {
                      setMode('view');
                    } else {
                      onClose();
                    }
                  }}
                >
                  {mode === 'edit' ? 'Quay lại' : 'Hủy'}
                </Button>
                <Button
                  type="submit"
                  variant="cta"
                  size="sm"
                  isLoading={createMutation.isPending || updateMutation.isPending}
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  {mode === 'edit' ? 'Lưu thay đổi' : 'Gửi đánh giá'}
                </Button>
              </div>
            </form>
          )}
        </div>
      )}
    </Modal>
  );
}
