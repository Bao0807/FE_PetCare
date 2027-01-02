'use client';

import { useQuery as useMediaQuery } from '@tanstack/react-query';

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BadgeCheck,
  Film,
  ImagePlus,
  LoaderCircle,
  Pencil,
  Send,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, MediaAttachmentGrid, Modal, RatingStars } from '@common/components';
import type { MediaAttachmentItem, MediaAttachmentPayload, ReviewItem } from '@common/types';
import { cn, formatDateTimeVi, isVideoMedia, resolveMediaUrl } from '@common/utils';
import { catalogService } from '@services/catalog.service';
import {
  mediaService,
  USER_MEDIA_ACCEPT_ATTR,
  validateUserMediaFile,
} from '@services/media.service';

export interface ReviewModalTarget {
  orderId: string;
  orderCode: string;
  targetType: 'PRODUCT' | 'SERVICE';
  targetId: string;
  targetName: string;
  existingReview: ReviewItem | null;
}

interface ReviewMediaDraft {
  localId: string;
  fileName: string;
  mediaType: 'IMAGE' | 'VIDEO';
  contentType?: string | null;
  fileSize?: number | null;
  previewUrl: string;
  isBlobUrl: boolean;
  progress: number;
  status: 'uploading' | 'ready' | 'error';
  errorMessage?: string;
  objectKey?: string;
  url?: string;
}

const MAX_REVIEW_MEDIA_FILES = 5;

const RATING_LABELS: Record<number, string> = {
  1: 'Rất tệ',
  2: 'Không hài lòng',
  3: 'Bình thường',
  4: 'Hài lòng',
  5: 'Tuyệt vời',
};

function toMediaDrafts(items?: MediaAttachmentItem[] | null): ReviewMediaDraft[] {
  if (!items || items.length === 0) return [];
  return items.map((item, idx) => ({
    localId: `existing-${item.objectKey || item.url || idx}`,
    fileName: item.fileName || `Tệp ${idx + 1}`,
    mediaType: isVideoMedia(item) ? 'VIDEO' : 'IMAGE',
    contentType: item.contentType,
    fileSize: item.fileSize,
    previewUrl: resolveMediaUrl(item.url || item.objectKey),
    isBlobUrl: false,
    progress: 100,
    status: 'ready',
    objectKey: item.objectKey,
    url: item.url,
  }));
}

interface OrderItemReviewModalProps {
  target: ReviewModalTarget | null;
  onClose: () => void;
}

export function OrderItemReviewModal({ target, onClose }: OrderItemReviewModalProps) {
  const queryClient = useQueryClient();
  const { data: uploadsEnabled } = useMediaQuery({
    queryKey: ['user-media-config'], queryFn: mediaService.userMediaAvailable, enabled: Boolean(target), retry: false,
  });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const blobUrlsRef = useRef<Set<string>>(new Set());

  const [mode, setMode] = useState<'create' | 'view' | 'edit'>('create');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [mediaDrafts, setMediaDrafts] = useState<ReviewMediaDraft[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [activeReview, setActiveReview] = useState<ReviewItem | null>(null);

  const revokeAllBlobs = () => {
    blobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    blobUrlsRef.current.clear();
  };

  useEffect(() => {
    return () => {
      revokeAllBlobs();
    };
  }, []);

  useEffect(() => {
    if (!target) {
      revokeAllBlobs();
      setMediaDrafts([]);
      return;
    }
    revokeAllBlobs();
    setConfirmDelete(false);
    if (target.existingReview) {
      setActiveReview(target.existingReview);
      setMode('view');
      setRating(target.existingReview.rating);
      setComment(target.existingReview.comment);
      setMediaDrafts(toMediaDrafts(target.existingReview.media));
    } else {
      setActiveReview(null);
      setMode('create');
      setRating(5);
      setComment('');
      setMediaDrafts([]);
    }
  }, [target]);

  const isUploadingMedia = mediaDrafts.some((m) => m.status === 'uploading');

  const buildMediaPayload = (): MediaAttachmentPayload[] =>
    mediaDrafts
      .filter((m) => m.status === 'ready' && m.objectKey)
      .map((m) => ({
        objectKey: m.objectKey!,
        url: m.url,
        contentType: m.contentType ?? undefined,
        fileName: m.fileName,
        fileSize: m.fileSize ?? undefined,
      }));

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
        media: buildMediaPayload(),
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
        media: buildMediaPayload(),
      });
    },
    onSuccess: async (updated) => {
      await invalidateReviewQueries();
      setActiveReview(updated);
      setMediaDrafts(toMediaDrafts(updated.media));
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

  const handleFilesSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (picked.length === 0) return;

    const remainingSlots = MAX_REVIEW_MEDIA_FILES - mediaDrafts.length;
    if (remainingSlots <= 0) {
      toast.error(`Mỗi đánh giá chỉ tải lên tối đa ${MAX_REVIEW_MEDIA_FILES} ảnh/video.`);
      return;
    }

    const batch = picked.slice(0, remainingSlots);
    if (picked.length > remainingSlots) {
      toast.warning(`Chỉ thêm được tối đa ${MAX_REVIEW_MEDIA_FILES} tệp cho mỗi đánh giá.`);
    }

    for (const file of batch) {
      let validated: { contentType: string; mediaType: 'IMAGE' | 'VIDEO' };
      try {
        validated = validateUserMediaFile(file);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Tệp không hợp lệ.');
        continue;
      }

      const localId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `rev_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      const previewUrl = URL.createObjectURL(file);
      blobUrlsRef.current.add(previewUrl);

      setMediaDrafts((prev) => [
        ...prev,
        {
          localId,
          fileName: file.name,
          mediaType: validated.mediaType,
          contentType: validated.contentType,
          fileSize: file.size,
          previewUrl,
          isBlobUrl: true,
          progress: 5,
          status: 'uploading',
        },
      ]);

      try {
        const uploaded = await mediaService.uploadUserMediaToR2(file, 'reviews', (pct) => {
          setMediaDrafts((prev) =>
            prev.map((item) => (item.localId === localId ? { ...item, progress: pct } : item))
          );
        });
        if (uploaded.localPreviewUrl && uploaded.localPreviewUrl !== uploaded.url) {
          URL.revokeObjectURL(uploaded.localPreviewUrl);
        }
        setMediaDrafts((prev) =>
          prev.map((item) =>
            item.localId === localId
              ? {
                ...item,
                status: 'ready',
                progress: 100,
                objectKey: uploaded.objectKey,
                url: uploaded.url,
              }
              : item
          )
        );
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Không thể tải ảnh/video lên máy chủ.';
        toast.error(message);
        setMediaDrafts((prev) =>
          prev.map((item) =>
            item.localId === localId ? { ...item, status: 'error', errorMessage: message } : item
          )
        );
      }
    }
  };

  const removeMediaDraft = (localId: string) => {
    setMediaDrafts((prev) => {
      const found = prev.find((m) => m.localId === localId);
      if (found?.isBlobUrl) {
        URL.revokeObjectURL(found.previewUrl);
        blobUrlsRef.current.delete(found.previewUrl);
      }
      return prev.filter((m) => m.localId !== localId);
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isUploadingMedia) {
      toast.info('Vui lòng đợi tải xong ảnh/video rồi gửi đánh giá.');
      return;
    }
    if (mediaDrafts.some((m) => m.status === 'error')) {
      toast.error('Có tệp ảnh/video tải lên bị lỗi. Vui lòng xóa tệp lỗi trước khi gửi đánh giá.');
      return;
    }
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
                {activeReview.media && activeReview.media.length > 0 && (
                  <MediaAttachmentGrid items={activeReview.media} variant="review" className="pt-1" />
                )}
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
                        setMediaDrafts(toMediaDrafts(activeReview.media));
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

              {/* Image & Video Uploader (max 10MB per file, up to 5 files) */}
              {(uploadsEnabled || mediaDrafts.length > 0) && <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-ink">
                    Hình ảnh / Video thực tế (tùy chọn)
                  </span>
                  <span className="text-[11px] text-ink-muted">
                    {mediaDrafts.length}/{MAX_REVIEW_MEDIA_FILES} tệp · tối đa 10MB/tệp
                  </span>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={USER_MEDIA_ACCEPT_ATTR}
                  onChange={(e) => void handleFilesSelected(e)}
                  className="hidden"
                />

                <div className="flex flex-wrap items-center gap-2.5">
                  {mediaDrafts.map((item) => (
                    <div
                      key={item.localId}
                      className={cn(
                        'relative size-20 overflow-hidden rounded-xl border bg-surface-subtle',
                        item.status === 'error' ? 'border-red-400' : 'border-surface-border'
                      )}
                      title={item.errorMessage || item.fileName}
                    >
                      {item.mediaType === 'VIDEO' ? (
                        <div className="relative flex size-full items-center justify-center bg-zinc-900">
                          <video
                            src={item.previewUrl}
                            muted
                            playsInline
                            className="size-full object-cover opacity-75"
                          />
                          <Film
                            className="absolute size-5 text-white drop-shadow"
                            aria-hidden="true"
                          />
                        </div>
                      ) : (
                        <img
                          src={item.previewUrl}
                          alt={item.fileName}
                          className="size-full object-cover"
                        />
                      )}

                      {item.status === 'uploading' && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 text-[11px] font-bold text-white">
                          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                          <span>{item.progress}%</span>
                        </div>
                      )}

                      {item.status === 'error' && (
                        <div className="absolute inset-0 flex items-center justify-center bg-red-600/80 px-1 text-center text-[10px] font-bold text-white">
                          Lỗi tải
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => removeMediaDraft(item.localId)}
                        aria-label={`Xóa ${item.fileName}`}
                        className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-black/70 text-white hover:bg-black cursor-pointer"
                      >
                        <X className="size-3" aria-hidden="true" />
                      </button>
                    </div>
                  ))}

                  {uploadsEnabled && mediaDrafts.length < MAX_REVIEW_MEDIA_FILES && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex size-20 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-surface-strong bg-surface-subtle/60 px-2 text-center text-[11px] font-medium text-ink-muted transition-colors hover:border-primary hover:bg-primary/5 hover:text-primary cursor-pointer"
                    >
                      <ImagePlus className="size-5" aria-hidden="true" />
                      <span>Thêm ảnh/video</span>
                    </button>
                  )}
                </div>

                <p className="text-[11px] text-ink-muted">
                  Hỗ trợ ảnh (JPG, PNG, WEBP, GIF, AVIF) và video (MP4, WEBM, MOV), dung lượng mỗi tệp tối đa 10MB.
                </p>
              </div>}

              <div className="flex justify-end gap-2 border-t border-surface-border pt-3">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    if (mode === 'edit' && activeReview) {
                      setMediaDrafts(toMediaDrafts(activeReview.media));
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
                  disabled={isUploadingMedia}
                  isLoading={createMutation.isPending || updateMutation.isPending}
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  {isUploadingMedia
                    ? 'Đang tải tệp…'
                    : mode === 'edit'
                      ? 'Lưu thay đổi'
                      : 'Gửi đánh giá'}
                </Button>
              </div>
            </form>
          )}
        </div>
      )}
    </Modal>
  );
}
