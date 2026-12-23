import { API_ENDPOINTS } from '@common/constants';
import { resolveImageUrl } from '@common/utils';
import { apiRequest, USE_MOCK } from '@lib/apiClient';

export type MediaUploadFolder = 'products' | 'services';

export interface PresignUploadRequest {
  fileName: string;
  contentType: string;
  fileSize: number;
  folder: MediaUploadFolder;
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

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
] as const;

export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024; // 5MB

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
};

export function inferImageMimeType(file: File): string {
  if (file.type && file.type.trim()) {
    return file.type.trim().toLowerCase();
  }
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return EXT_TO_MIME[ext] ?? '';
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

function putFileToPresignedUrl(
  presignedUrl: string,
  file: File,
  requiredHeaders: Record<string, string>,
  onProgress?: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', presignedUrl, true);
    xhr.timeout = 60000;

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
            `Cloudflare R2 từ chối tải ảnh lên (HTTP ${xhr.status}). Hãy kiểm tra cấu hình CORS và quyền R2 API Token.`
          )
        );
      }
    };

    xhr.onerror = () => {
      reject(
        new Error(
          'Không thể gửi ảnh trực tiếp lên Cloudflare R2. Vui lòng kiểm tra CORS policy của R2 Bucket (cho phép PUT và header content-type).'
        )
      );
    };

    xhr.ontimeout = () => {
      reject(new Error('Quá thời gian tải ảnh lên Cloudflare R2, vui lòng thử lại.'));
    };

    xhr.send(file);
  });
}

export const mediaService = {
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

  /**
   * Full direct-to-R2 upload pipeline:
   * 1. Validate metadata client-side.
   * 2. Request short-lived Presigned PUT URL + Object Key from Spring Boot backend.
   * 3. Upload binary file directly from browser to Cloudflare R2 via HTTP PUT.
   * 4. Return Object Key + Public Image URL for saving with the Product/Service form.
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
};
