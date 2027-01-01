'use client';

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { ImageUp, Loader2, RefreshCw, X } from 'lucide-react';
import { Button } from '@common/components';
import { cn } from '@common/utils';
import { decodeQrFromImageFile } from '../utils/qrDecoder';

export interface QrImageUploaderProps {
  /** Bật lắng nghe dán ảnh nhanh bằng Ctrl+V khi tab Tải ảnh QR đang mở */
  active: boolean;
  disabled?: boolean;
  onDecoded: (qrText: string, fileName: string) => void;
}

export function QrImageUploader({ active, disabled = false, onDecoded }: QrImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const onDecodedRef = useRef(onDecoded);
  onDecodedRef.current = onDecoded;

  const [dragging, setDragging] = useState(false);
  const [decoding, setDecoding] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const clearPreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setFileName(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const processFile = useCallback(async (file: File) => {
    const isImage =
      file.type.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(file.name);

    if (!isImage) {
      setError('Vui lòng chọn tệp hình ảnh hợp lệ (PNG, JPG, WebP hoặc SVG).');
      return;
    }

    setError(null);
    setDecoding(true);
    setFileName(file.name || 'anh-qr-da-dan.png');
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });

    try {
      const decoded = await decodeQrFromImageFile(file);
      if (!decoded) {
        setError(
          'Không tìm thấy mã QR hợp lệ trong ảnh này. Hãy chọn ảnh rõ nét hơn hoặc cắt gần vào vùng mã QR.'
        );
        return;
      }
      onDecodedRef.current(decoded, file.name || 'anh-qr.png');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể đọc tệp ảnh mã QR. Vui lòng thử ảnh khác.'
      );
    } finally {
      setDecoding(false);
    }
  }, []);

  // Hỗ trợ dán ảnh trực tiếp bằng Ctrl+V (rất tiện khi chụp màn hình từ Gmail/Zalo)
  useEffect(() => {
    if (!active || disabled) return;

    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void processFile(blob);
            break;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [active, disabled, processFile]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (disabled || decoding) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/*,.svg"
        className="hidden"
        disabled={disabled || decoding}
        onChange={handleFileChange}
      />

      <div
        role="button"
        tabIndex={0}
        onClick={() => {
          if (!disabled && !decoding) inputRef.current?.click();
        }}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !disabled && !decoding) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled && !decoding) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(
          'rounded-2xl border-2 border-dashed p-6 text-center transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/20',
          dragging
            ? 'border-primary bg-primary/5'
            : 'border-surface-strong bg-surface-subtle/60 hover:border-ink hover:bg-surface-subtle',
          (disabled || decoding) && 'opacity-70 cursor-wait'
        )}
      >
        {previewUrl ? (
          <div className="flex flex-col items-center gap-3">
            <div className="relative">
              <img
                src={previewUrl}
                alt="Ảnh mã QR đã tải lên"
                className="max-h-48 max-w-full rounded-xl border border-surface-border bg-white p-2 object-contain shadow-sm"
              />
              {decoding && (
                <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-white/80">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
              )}
            </div>
            <div className="text-xs text-ink-muted">
              {decoding ? 'Đang giải mã QR từ ảnh...' : fileName}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-white border border-surface-border text-ink shadow-sm">
              {decoding ? (
                <Loader2 className="w-7 h-7 animate-spin text-primary" />
              ) : (
                <ImageUp className="w-7 h-7" strokeWidth={1.75} />
              )}
            </div>
            <div className="space-y-1">
              <p className="font-heading text-base font-semibold text-ink">
                Chọn ảnh mã QR hoặc kéo thả vào đây
              </p>
              <p className="text-xs sm:text-sm text-ink-muted">
                Hỗ trợ tệp <strong>PNG, JPG, WebP, SVG</strong> (vé tải từ PetCare hoặc ảnh chụp màn hình Email/Zalo). Có thể nhấn{' '}
                <kbd className="rounded border border-surface-strong bg-white px-1.5 py-0.5 font-mono text-[11px] text-ink">
                  Ctrl + V
                </kbd>{' '}
                để dán ảnh nhanh.
              </p>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm text-red-700">
          {error}
        </div>
      )}

      {previewUrl && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={disabled || decoding}
            onClick={() => inputRef.current?.click()}
          >
            <RefreshCw className="w-3.5 h-3.5" /> Chọn ảnh khác
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={decoding}
            onClick={clearPreview}
          >
            <X className="w-3.5 h-3.5" /> Xóa ảnh
          </Button>
        </div>
      )}
    </div>
  );
}
