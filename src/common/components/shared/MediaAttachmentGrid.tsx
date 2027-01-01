'use client';

import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Film, Maximize2, Play, X } from 'lucide-react';
import type { MediaAttachmentItem } from '@common/types';
import { cn, isVideoMedia, resolveMediaUrl } from '@common/utils';

interface MediaAttachmentGridProps {
  items?: MediaAttachmentItem[] | null;
  variant?: 'chat' | 'review';
  compact?: boolean;
  className?: string;
}

export function MediaAttachmentGrid({
  items,
  variant = 'review',
  compact = false,
  className,
}: MediaAttachmentGridProps) {
  const [lightboxItem, setLightboxItem] = useState<MediaAttachmentItem | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!lightboxItem) return;
    const prevFocused = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const frame = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setLightboxItem(null);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);

    return () => {
      window.cancelAnimationFrame(frame);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown, true);
      if (prevFocused && typeof prevFocused.focus === 'function') {
        prevFocused.focus();
      }
    };
  }, [lightboxItem]);

  if (!items || items.length === 0) return null;

  const isChat = variant === 'chat';
  const isCompactReview = !isChat && compact;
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
      <div
        className={cn(
          isCompactReview ? 'flex flex-wrap items-center gap-2' : cn('grid gap-2', gridCols),
          className
        )}
      >
        {items.map((item, idx) => {
          const mediaUrl = resolveMediaUrl(item.url || item.objectKey);
          const video = isVideoMedia(item);
          const key = item.objectKey || item.url || String(idx);

          if (video) {
            if (isCompactReview) {
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setLightboxItem(item)}
                  className="group relative block h-16 w-24 sm:h-[4.5rem] sm:w-28 overflow-hidden rounded-xl border border-black/15 bg-zinc-950 text-left focus-visible:outline-primary cursor-pointer shrink-0"
                  aria-label={`Xem video ${item.fileName || idx + 1}`}
                >
                  <video
                    src={mediaUrl}
                    muted
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-cover opacity-80 transition-opacity group-hover:opacity-95"
                  />
                  <span className="absolute inset-0 grid place-items-center bg-black/20">
                    <span className="grid size-7 place-items-center rounded-full bg-black/65 text-white shadow-sm transition-transform group-hover:scale-105">
                      <Play className="size-3.5 fill-white translate-x-0.5" aria-hidden="true" />
                    </span>
                  </span>
                  <span className="absolute bottom-1 left-1 inline-flex items-center gap-0.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-white">
                    <Film className="size-2.5" aria-hidden="true" /> Video
                  </span>
                </button>
              );
            }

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
                isCompactReview
                  ? 'size-16 sm:size-[4.5rem] shrink-0'
                  : isChat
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
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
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
                  ref={closeBtnRef}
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
