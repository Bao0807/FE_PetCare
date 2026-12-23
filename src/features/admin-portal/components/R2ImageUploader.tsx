import { useEffect, useRef, useState } from 'react';
import { CloudUpload, CheckCircle2, Image as ImageIcon, Loader2, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@common/components';
import { cn, isR2ObjectKey, R2_PUBLIC_URL, resolveImageUrl } from '@common/utils';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  mediaService,
  type MediaUploadFolder,
} from '@services/media.service';

export interface R2ImageUploaderProps {
  folder: MediaUploadFolder;
  value: string;
  onChange: (nextImageKeyOrUrl: string) => void;
  presets?: Array<{ label: string; url: string }>;
  error?: string;
  onUploadingChange?: (uploading: boolean) => void;
}

export function R2ImageUploader({
  folder,
  value,
  onChange,
  presets,
  error,
  onUploadingChange,
}: R2ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [localPreview, setLocalPreview] = useState<{ key: string; url: string } | null>(null);

  useEffect(() => {
    return () => {
      if (localPreview?.url.startsWith('blob:')) {
        URL.revokeObjectURL(localPreview.url);
      }
    };
  }, [localPreview]);

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setIsUploading(true);
    setProgress(0);
    onUploadingChange?.(true);

    try {
      const uploaded = await mediaService.uploadImageToR2(file, folder, (pct) => setProgress(pct));
      setLocalPreview((prev) => {
        if (prev?.url.startsWith('blob:')) {
          URL.revokeObjectURL(prev.url);
        }
        return { key: uploaded.objectKey, url: uploaded.localPreviewUrl };
      });
      onChange(uploaded.objectKey);
      toast.success('Đã tải ảnh trực tiếp lên Cloudflare R2 thành công!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Tải ảnh lên Cloudflare R2 thất bại.');
    } finally {
      setIsUploading(false);
      onUploadingChange?.(false);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  };

  const valueIsR2Key = isR2ObjectKey(value);
  const resolvedPreviewSrc =
    localPreview && localPreview.key === value
      ? localPreview.url
      : resolveImageUrl(value, folder === 'services' ? '/images/srv-grooming-korean.webp' : '/images/prod-kibble-dog.webp');

  return (
    <div className="space-y-3 rounded-2xl border border-surface-border bg-surface-subtle/50 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-sm font-semibold text-ink">Ảnh đại diện (Cloudflare R2) *</div>
        {valueIsR2Key && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3" /> R2 Object Key
          </span>
        )}
      </div>

      {/* Preview + Direct R2 Dropzone */}
      <div className="flex flex-col sm:flex-row gap-3.5 items-stretch sm:items-center">
        <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-surface-border bg-white flex items-center justify-center">
          {resolvedPreviewSrc ? (
            <img
              src={resolvedPreviewSrc}
              alt="Xem trước ảnh"
              className="h-full w-full object-cover"
            />
          ) : (
            <ImageIcon className="w-6 h-6 text-ink-muted" />
          )}
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!isUploading) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (!isUploading) {
              void handleFileSelected(e.dataTransfer.files?.[0]);
            }
          }}
          onClick={() => !isUploading && inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !isUploading) {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={cn(
            'flex-1 rounded-xl border-2 border-dashed bg-white px-4 py-3 text-center transition-colors cursor-pointer',
            isDragging
              ? 'border-primary bg-primary/5'
              : 'border-surface-strong hover:border-ink',
            isUploading && 'pointer-events-none opacity-80'
          )}
        >
          <input
            ref={inputRef}
            type="file"
            accept={ALLOWED_IMAGE_MIME_TYPES.join(',')}
            className="hidden"
            onChange={(e) => void handleFileSelected(e.target.files?.[0])}
          />

          {isUploading ? (
            <div className="space-y-2 py-1">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
                <Loader2 className="w-4 h-4 animate-spin" />
                Đang upload trực tiếp lên Cloudflare R2 ({progress}%)...
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-ink">
                <CloudUpload className="w-4 h-4 text-primary" />
                Chọn ảnh từ máy tính hoặc kéo thả vào đây
              </div>
              <p className="text-[11px] text-ink-muted">
                JPG, PNG, WEBP, GIF, AVIF · Tối đa 5MB · Upload trực tiếp qua Presigned PUT URL
              </p>
            </div>
          )}
        </div>
      </div>

      {valueIsR2Key && !R2_PUBLIC_URL && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            Chưa cấu hình <code className="font-mono font-semibold">VITE_R2_PUBLIC_URL</code> trên Frontend. Hãy thêm Public Domain của R2 (VD: <code className="font-mono">https://pub-xxxx.r2.dev</code>) vào <code className="font-mono">.env</code> / Vercel để hiển thị ảnh trên trang sản phẩm.
          </span>
        </div>
      )}

      {/* Optional Preset Studio Picker + Object Key / Legacy Path Input */}
      <div className={cn('grid gap-3 items-end', presets && presets.length > 0 ? 'sm:grid-cols-2' : 'grid-cols-1')}>
        {presets && presets.length > 0 && (
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink-muted">Hoặc chọn nhanh ảnh studio có sẵn</label>
            <select
              value={presets.some((i) => i.url === value) ? value : ''}
              onChange={(e) => {
                if (e.target.value) onChange(e.target.value);
              }}
              className="h-11 w-full rounded-xl border border-surface-strong bg-white px-3 text-sm text-ink focus:border-ink focus:outline-none"
            >
              <option value="">-- Ảnh tải lên R2 / Nhập tay --</option>
              {presets.map((img) => (
                <option key={img.url} value={img.url}>
                  {img.label}
                </option>
              ))}
            </select>
          </div>
        )}
        <Input
          label="Object Key (R2) hoặc đường dẫn ảnh *"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="products/2026/12/xxxx-ten-anh.webp"
          error={error}
        />
      </div>
    </div>
  );
}
