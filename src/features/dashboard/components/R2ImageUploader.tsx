'use client';

import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, ImagePlus, Link2, Loader2, Trash2 } from 'lucide-react';
import { Button } from '@common/components';
import { cn, isR2ObjectKey, resolveImageUrl } from '@common/utils';
import { mediaService, type MediaUploadFolder } from '@services/media.service';

export interface ImagePresetOption {
  label: string;
  url: string;
}

interface R2ImageUploaderProps {
  folder: MediaUploadFolder;
  value: string;
  imageObjectKey?: string | null;
  onChange: (next: { imageUrl: string; imageObjectKey: string | null }) => void;
  presets: ImagePresetOption[];
  error?: string;
  onUploadingChange?: (busy: boolean) => void;
}

export function R2ImageUploader({
  folder,
  value,
  imageObjectKey,
  onChange,
  presets,
  error,
  onUploadingChange,
}: R2ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showUrlInput, setShowUrlInput] = useState(false);

  const { data: uploadConfig } = useQuery({
    queryKey: ['media-upload-config'],
    queryFn: () => mediaService.getUploadConfig(),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const resolvedPreview = resolveImageUrl(imageObjectKey || value);
  const isR2Configured = uploadConfig ? uploadConfig.r2Enabled : true;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    setProgress(5);
    onUploadingChange?.(true);

    try {
      const result = await mediaService.uploadImageToR2(file, folder, (pct) => {
        setProgress(pct);
      });
      if (result.localPreviewUrl && result.localPreviewUrl !== result.publicUrl) {
        URL.revokeObjectURL(result.localPreviewUrl);
      }
      onChange({
        imageUrl: result.publicUrl || result.objectKey,
        imageObjectKey: result.objectKey,
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Không thể tải ảnh lên R2.');
    } finally {
      setUploading(false);
      setProgress(0);
      onUploadingChange?.(false);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    void handleFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (uploading) return;
    const file = e.dataTransfer.files?.[0];
    void handleFile(file);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
          Hình ảnh hiển thị
        </span>
        <button
          type="button"
          onClick={() => setShowUrlInput((prev) => !prev)}
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded px-1 cursor-pointer"
        >
          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
          {showUrlInput ? 'Ẩn nhập URL' : 'Hoặc nhập URL trực tiếp'}
        </button>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={cn(
          'flex flex-col sm:flex-row items-start sm:items-center gap-4 rounded-xl border border-dashed p-3.5 transition-colors',
          isDragging
            ? 'border-primary bg-primary/5'
            : error || uploadError
              ? 'border-red-400 bg-red-50/30'
              : 'border-surface-strong bg-surface-subtle/50'
        )}
      >
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-surface-border bg-white">
          <img
            src={resolvedPreview}
            alt="Ảnh xem trước"
            className="h-full w-full object-cover"
          />
          {uploading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-ink/60 text-white">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span className="mt-1 text-[11px] font-semibold tabular-nums">{progress}%</span>
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
              onChange={handleInputChange}
              className="sr-only"
              aria-label="Chọn tệp hình ảnh để tải lên"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="h-8 min-h-8 px-3 text-xs"
            >
              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
              {uploading ? `Đang tải (${progress}%)` : 'Chọn ảnh / Kéo thả'}
            </Button>
            {value && (
              <button
                type="button"
                onClick={() => onChange({ imageUrl: '', imageObjectKey: null })}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-ink-muted hover:bg-white hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Xóa chọn
              </button>
            )}
          </div>

          <p className="text-xs text-ink-muted">
            {isR2Configured
              ? 'JPG, PNG, WEBP, AVIF · Tối đa 5MB (Cloudflare R2).'
              : 'R2 đang chạy chế độ nội bộ — ảnh sẽ dùng mẫu có sẵn hoặc URL nhập tay.'}
          </p>

          {uploading && (
            <div
              role="progressbar"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-1.5 w-full overflow-hidden rounded-full bg-surface-border"
            >
              <div
                className="h-full bg-primary transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}

          {imageObjectKey && isR2ObjectKey(imageObjectKey) && (
            <p className="truncate text-[11px] font-mono text-emerald-800">
              R2 key: {imageObjectKey}
            </p>
          )}
        </div>
      </div>

      {showUrlInput && (
        <div className="space-y-1">
          <label htmlFor="r2-manual-url" className="text-xs font-medium text-ink-muted">
            Đường dẫn ảnh (URL hoặc Object Key)
          </label>
          <input
            id="r2-manual-url"
            type="text"
            value={value}
            onChange={(e) => {
              const raw = e.target.value;
              onChange({
                imageUrl: raw,
                imageObjectKey: isR2ObjectKey(raw) ? raw.trim() : null,
              });
            }}
            placeholder="/images/prod-kibble-dog.webp hoặc https://..."
            className="w-full rounded-lg border border-surface-border bg-white px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
      )}

      {presets.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-ink-muted">Hoặc chọn nhanh ảnh mẫu:</p>
          <div className="flex flex-wrap gap-2">
            {presets.map((preset) => {
              const selected = value === preset.url;
              return (
                <button
                  key={preset.url}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onChange({ imageUrl: preset.url, imageObjectKey: null })}
                  className={cn(
                    'group relative flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer',
                    selected
                      ? 'border-primary bg-primary/5 font-semibold text-primary'
                      : 'border-surface-border bg-white text-ink-body hover:border-surface-strong'
                  )}
                >
                  <img
                    src={preset.url}
                    alt=""
                    aria-hidden="true"
                    className="h-5 w-5 rounded object-cover"
                  />
                  <span>{preset.label}</span>
                  {selected && <Check className="h-3 w-3 text-primary" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {(uploadError || error) && (
        <p role="alert" className="text-xs font-medium text-red-600">
          {uploadError || error}
        </p>
      )}
    </div>
  );
}
