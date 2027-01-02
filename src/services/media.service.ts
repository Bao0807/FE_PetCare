import { API_ENDPOINTS } from '@common/constants';
import { resolveImageUrl, resolveMediaUrl } from '@common/utils';
import { apiRequest, USE_MOCK } from '@lib/apiClient';

export type MediaUploadFolder = 'products' | 'services';
export type UserMediaUploadFolder = 'chat' | 'reviews';

export interface PresignUploadRequest {
  fileName: string;
  contentType: string;
  fileSize: number;
  folder: MediaUploadFolder | UserMediaUploadFolder;
}

export interface PresignUploadResponse {
  presignedUrl: string;
  objectKey: string;
  publicUrl?: string | null;
  method: 'PUT';
  requiredHeaders: Record<string, string>;
  expiresInSeconds: number;
}

export interface MediaUploadConfig {
  r2Enabled: boolean;
  maxFileSizeBytes: number;
  presignExpirationSeconds: number;
  allowedContentTypes: string[];
  publicBaseUrl: string;
}

export interface UploadedMediaResult {
  objectKey: string;
  publicUrl: string;
  localPreviewUrl: string;
}

export interface UploadedUserMediaResult {
  objectKey: string;
  url: string;
  localPreviewUrl: string;
  mediaType: 'IMAGE' | 'VIDEO';
  contentType: string;
  fileName: string;
  fileSize: number;
}

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
] as const;

export const ALLOWED_VIDEO_MIME_TYPES = [
  'video/mp4',
  'video/webm',
  'video/quicktime',
] as const;

export const ALLOWED_USER_MEDIA_MIME_TYPES = [
  ...ALLOWED_IMAGE_MIME_TYPES,
  ...ALLOWED_VIDEO_MIME_TYPES,
] as const;

export const USER_MEDIA_ACCEPT_ATTR =
  'image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime,.jpg,.jpeg,.png,.webp,.gif,.avif,.mp4,.webm,.mov';

export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024; // 5MB (catalog)
export const MAX_USER_MEDIA_UPLOAD_BYTES = 10 * 1024 * 1024; // 10MB (chat & reviews)

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
};

export function inferImageMimeType(file: File): string {
  if (file.type && file.type.trim()) {
    return file.type.trim().toLowerCase();
  }
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return EXT_TO_MIME[ext] ?? '';
}

export function inferUserMediaMimeType(file: File): string {
  const raw = file.type?.trim().toLowerCase() ?? '';
  if (raw && (ALLOWED_USER_MEDIA_MIME_TYPES as readonly string[]).includes(raw)) {
    return raw;
  }
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return EXT_TO_MIME[ext] ?? raw;
}

export function formatFileSizeMb(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1);
}

function validateFileBeforePresign(file: File): string {
  const mime = inferImageMimeType(file);
  if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mime)) {
    throw new Error('Chỉ hỗ trợ ảnh định dạng JPG, PNG, WEBP, GIF hoặc AVIF.');
  }
  if (file.size <= 0) {
    throw new Error('File ảnh không hợp lệ (dung lượng 0 byte).');
  }
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    throw new Error('Dung lượng ảnh tối đa 5MB. Vui lòng chọn ảnh nhẹ hơn.');
  }
  return mime;
}

export function validateUserMediaFile(file: File): {
  contentType: string;
  mediaType: 'IMAGE' | 'VIDEO';
} {
  const contentType = inferUserMediaMimeType(file);
  if (!(ALLOWED_USER_MEDIA_MIME_TYPES as readonly string[]).includes(contentType)) {
    throw new Error(
      `Tệp "${file.name}" không đúng định dạng. Chỉ hỗ trợ ảnh (JPG, PNG, WEBP, GIF, AVIF) và video (MP4, WEBM, MOV).`
    );
  }
  if (file.size <= 0) {
    throw new Error(`Tệp "${file.name}" không hợp lệ (dung lượng 0 byte).`);
  }
  if (file.size > MAX_USER_MEDIA_UPLOAD_BYTES) {
    throw new Error(
      `Tệp "${file.name}" (${formatFileSizeMb(file.size)}MB) vượt quá giới hạn tối đa 10MB.`
    );
  }
  return {
    contentType,
    mediaType: contentType.startsWith('video/') ? 'VIDEO' : 'IMAGE',
  };
}

function putFileToPresignedUrl(
  presignedUrl: string,
  file: File,
  requiredHeaders: Record<string, string>,
  onProgress?: (percent: number) => void,
  timeoutMs = 60000
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', presignedUrl, true);
    xhr.timeout = timeoutMs;

    Object.entries(requiredHeaders).forEach(([header, val]) => {
      xhr.setRequestHeader(header, val);
    });

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        reject(
          new Error(
            `Cloudflare R2 từ chối tải tệp lên (HTTP ${xhr.status}). Hãy kiểm tra cấu hình CORS và quyền R2 API Token.`
          )
        );
      }
    };

    xhr.onerror = () => {
      reject(
        new Error(
          'Không thể gửi tệp trực tiếp lên Cloudflare R2. Vui lòng kiểm tra CORS policy của R2 Bucket (cho phép PUT và header content-type).'
        )
      );
    };

    xhr.ontimeout = () => {
      reject(new Error('Quá thời gian tải tệp lên Cloudflare R2, vui lòng thử lại.'));
    };

    xhr.send(file);
  });
}

export const mediaService = {
  async userMediaAvailable(): Promise<boolean> {
    if (USE_MOCK) return true;
    return (await apiRequest<MediaUploadConfig>(API_ENDPOINTS.MEDIA.CONFIG)).r2Enabled;
  },

  async getUploadConfig(): Promise<MediaUploadConfig> {
    if (USE_MOCK) {
      return {
        r2Enabled: true,
        maxFileSizeBytes: MAX_IMAGE_UPLOAD_BYTES,
        presignExpirationSeconds: 300,
        allowedContentTypes: [...ALLOWED_IMAGE_MIME_TYPES],
        publicBaseUrl: '',
      };
    }
    return apiRequest<MediaUploadConfig>(API_ENDPOINTS.ADMIN.MEDIA_CONFIG);
  },

  async requestPresignedUrl(payload: PresignUploadRequest): Promise<PresignUploadResponse> {
    return apiRequest<PresignUploadResponse>(API_ENDPOINTS.ADMIN.MEDIA_PRESIGN, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async requestUserMediaPresignedUrl(payload: PresignUploadRequest): Promise<PresignUploadResponse> {
    return apiRequest<PresignUploadResponse>(API_ENDPOINTS.MEDIA.PRESIGN, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  /**
   * Admin catalog direct-to-R2 image upload (5MB max, products/services).
   */
  async uploadImageToR2(
    file: File,
    folder: MediaUploadFolder,
    onProgress?: (percent: number) => void
  ): Promise<UploadedMediaResult> {
    const contentType = validateFileBeforePresign(file);

    if (USE_MOCK) {
      onProgress?.(40);
      await new Promise((r) => setTimeout(r, 200));
      const localUrl = URL.createObjectURL(file);
      onProgress?.(100);
      return {
        objectKey: localUrl,
        publicUrl: localUrl,
        localPreviewUrl: localUrl,
      };
    }

    onProgress?.(5);
    const presign = await this.requestPresignedUrl({
      fileName: file.name,
      contentType,
      fileSize: file.size,
      folder,
    });

    const headers: Record<string, string> = {
      'Content-Type': contentType,
      ...(presign.requiredHeaders ?? {}),
    };

    await putFileToPresignedUrl(presign.presignedUrl, file, headers, onProgress);

    const localPreviewUrl = URL.createObjectURL(file);
    const publicUrl = presign.publicUrl || resolveImageUrl(presign.objectKey);

    return {
      objectKey: presign.objectKey,
      publicUrl,
      localPreviewUrl,
    };
  },

  /**
   * Authenticated user direct-to-R2 image/video upload (10MB max, chat/reviews).
   */
  async uploadUserMediaToR2(
    file: File,
    folder: UserMediaUploadFolder,
    onProgress?: (percent: number) => void
  ): Promise<UploadedUserMediaResult> {
    const { contentType, mediaType } = validateUserMediaFile(file);

    if (USE_MOCK) {
      onProgress?.(45);
      await new Promise((r) => setTimeout(r, 180));
      const localUrl = URL.createObjectURL(file);
      const ext = file.name.split('.').pop()?.toLowerCase() || (mediaType === 'VIDEO' ? 'mp4' : 'jpg');
      onProgress?.(100);
      return {
        objectKey: `${folder}/mock/${Date.now()}.${ext}`,
        url: localUrl,
        localPreviewUrl: localUrl,
        mediaType,
        contentType,
        fileName: file.name,
        fileSize: file.size,
      };
    }

    onProgress?.(5);
    const presign = await this.requestUserMediaPresignedUrl({
      fileName: file.name,
      contentType,
      fileSize: file.size,
      folder,
    });

    const headers: Record<string, string> = {
      'Content-Type': contentType,
      ...(presign.requiredHeaders ?? {}),
    };

    await putFileToPresignedUrl(presign.presignedUrl, file, headers, onProgress, 180000);

    const localPreviewUrl = URL.createObjectURL(file);
    const url = presign.publicUrl || resolveMediaUrl(presign.objectKey);

    return {
      objectKey: presign.objectKey,
      url,
      localPreviewUrl,
      mediaType,
      contentType,
      fileName: file.name,
      fileSize: file.size,
    };
  },
};
