import { useState } from 'react';
import { ExternalLink, Film, Maximize2, X } from 'lucide-react';
import type { MediaAttachmentItem } from '@common/types';
import { cn, isVideoMedia, resolveMediaUrl } from '@common/utils';

interface MediaAttachmentGridProps {
  items?: MediaAttachmentItem[] | null;
  variant?: 'chat' | 'review';
  className?: string;
}

export function MediaAttachmentGrid({
  items,
  variant = 'review',
  className,
}: MediaAttachmentGridProps) {
  const [lightboxItem, setLightboxItem] = useState<MediaAttachmentItem | null>(null);

  if (!items || items.length === 0) return null;

  const isChat = variant === 'chat';
  const gridCols = isChat
    ? items.length === 1
      ? 'grid-cols-1'
      : 'grid-cols-2'
    : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4';

  const lightboxUrl = lightboxItem
    ? resolveMediaUrl(lightboxItem.url || lightboxItem.objectKey)
    : '';

  return (
    <>
      <div className={cn('grid gap-2', gridCols, className)}>
        {items.map((item, idx) => {
          const mediaUrl = resolveMediaUrl(item.url || item.objectKey);
          const video = isVideoMedia(item);
          const key = item.objectKey || item.url || String(idx);

          if (video) {
            return (
              <div
                key={key}
                className={cn(
                  'relative overflow-hidden rounded-xl border border-black/15 bg-black',
                  isChat && items.length > 1 && 'col-span-2'
                )}
              >
                <video
                  src={mediaUrl}
                  controls
                  playsInline
                  preload="metadata"
                  className={cn(
                    'w-full bg-black object-contain',
                    isChat ? 'max-h-56' : 'max-h-48'
                  )}
                />
                <div className="flex items-center justify-between gap-2 bg-zinc-900/90 px-2.5 py-1 text-[10px] text-zinc-200">
                  <span className="inline-flex min-w-0 items-center gap-1 truncate">
                    <Film className="size-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.fileName || 'Video đính kèm'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setLightboxItem(item)}
                    className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-white hover:bg-white/15 cursor-pointer"
                    aria-label="Phóng to video"
                  >
                    <Maximize2 className="size-3" aria-hidden="true" /> Phóng to
                  </button>
                </div>
              </div>
            );
          }

          return (
            <button
              key={key}
              type="button"
              onClick={() => setLightboxItem(item)}
              className={cn(
                'group relative block overflow-hidden rounded-xl border border-black/10 bg-zinc-100 text-left focus-visible:outline-primary cursor-pointer',
                isChat
                  ? items.length === 1
                    ? 'max-h-60'
                    : 'aspect-square'
                  : 'aspect-square'
              )}
              aria-label={`Xem ảnh ${item.fileName || idx + 1}`}
            >
              <img
                src={mediaUrl}
                alt={item.fileName || 'Hình ảnh đính kèm'}
                loading="lazy"
                className={cn(
                  'w-full transition-transform duration-200 group-hover:scale-[1.03]',
                  isChat && items.length === 1 ? 'max-h-60 object-cover' : 'h-full object-cover'
                )}
              />
            </button>
          );
        })}
      </div>

      {lightboxItem && lightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItem.fileName || 'Xem chi tiết tệp đính kèm'}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="relative flex max-h-[90dvh] max-w-4xl flex-col overflow-hidden rounded-2xl bg-zinc-950 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5 text-xs text-white">
              <span className="truncate font-medium">
                {lightboxItem.fileName || (isVideoMedia(lightboxItem) ? 'Video đính kèm' : 'Hình ảnh đính kèm')}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={lightboxUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/20"
                >
                  <ExternalLink className="size-3.5" aria-hidden="true" /> Mở tab mới
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxItem(null)}
                  aria-label="Đóng xem trước"
                  className="grid size-8 place-items-center rounded-lg bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="flex items-center justify-center overflow-auto bg-black p-2">
              {isVideoMedia(lightboxItem) ? (
                <video
                  src={lightboxUrl}
                  controls
                  autoPlay
                  playsInline
                  className="max-h-[78dvh] max-w-full rounded-lg"
                />
              ) : (
                <img
                  src={lightboxUrl}
                  alt={lightboxItem.fileName || 'Hình ảnh đính kèm'}
                  className="max-h-[78dvh] max-w-full rounded-lg object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
