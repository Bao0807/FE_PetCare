'use client';

import jsQR from 'jsqr';

interface DetectedBarcode {
  rawValue?: string;
}

interface BarcodeDetectorInstance {
  detect(source: ImageBitmapSource): Promise<DetectedBarcode[]>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BarcodeDetectorInstance;
  getSupportedFormats?: () => Promise<string[]>;
}

let cachedDetectorPromise: Promise<BarcodeDetectorInstance | null> | null = null;

async function getNativeQrDetector(): Promise<BarcodeDetectorInstance | null> {
  if (typeof window === 'undefined') return null;
  if (cachedDetectorPromise) return cachedDetectorPromise;

  cachedDetectorPromise = (async () => {
    const DetectorCtor = (
      window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }
    ).BarcodeDetector;
    if (!DetectorCtor) return null;

    try {
      if (typeof DetectorCtor.getSupportedFormats === 'function') {
        const formats = await DetectorCtor.getSupportedFormats();
        if (!formats.includes('qr_code')) return null;
      }
      return new DetectorCtor({ formats: ['qr_code'] });
    } catch {
      return null;
    }
  })();

  return cachedDetectorPromise;
}

function scanCanvasWithJsQr(canvas: HTMLCanvasElement): string | null {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || canvas.width <= 0 || canvas.height <= 0) return null;
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: 'attemptBoth',
  });
  const text = decoded?.data?.trim();
  return text ? text : null;
}

function drawRegionWithQuietZone(
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  maxSide: number,
  quietZonePx = 28
): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(sw, sh, 1));
  const dw = Math.max(1, Math.round(sw * scale));
  const dh = Math.max(1, Math.round(sh * scale));

  const canvas = document.createElement('canvas');
  canvas.width = dw + quietZonePx * 2;
  canvas.height = dh + quietZonePx * 2;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;

  // Nền trắng + viền quiet-zone giúp đọc chuẩn cả file SVG/PNG trong suốt lẫn ảnh chụp cắt sát mép QR
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(img, sx, sy, sw, sh, quietZonePx, quietZonePx, dw, dh);
  return canvas;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không thể đọc tệp ảnh này.'));
    img.src = src;
  });
}

/**
 * Giải mã QR từ khung hình camera trực tiếp.
 * Ưu tiên BarcodeDetector phần cứng nếu trình duyệt hỗ trợ, tự fallback sang jsQR.
 */
export async function decodeQrFromVideoFrame(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement
): Promise<string | null> {
  if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return null;
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return null;

  const detector = await getNativeQrDetector();
  if (detector) {
    try {
      const results = await detector.detect(video);
      const hit = results.find((r) => Boolean(r.rawValue?.trim()))?.rawValue?.trim();
      if (hit) return hit;
    } catch {
      // Fallback sang jsQR nếu BarcodeDetector không hỗ trợ nguồn video hiện tại
    }
  }

  const maxSide = 960;
  const scale = Math.min(1, maxSide / Math.max(vw, vh));
  const targetW = Math.max(1, Math.round(vw * scale));
  const targetH = Math.max(1, Math.round(vh * scale));

  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, targetW, targetH);
  return scanCanvasWithJsQr(canvas);
}

/**
 * Giải mã QR từ tệp ảnh (PNG, JPG, WebP, SVG, ảnh chụp màn hình...).
 * Áp dụng nhiều lượt quét (BarcodeDetector + jsQR đa tỷ lệ + vùng cắt trung tâm)
 * để đọc ổn định cả file SVG tải từ PetCare lẫn ảnh chụp màn hình email/điện thoại.
 */
export async function decodeQrFromImageFile(file: File): Promise<string | null> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) return null;

    // Lượt 1: Vẽ kèm viền trắng (quiet-zone) và thử BarcodeDetector gốc nếu trình duyệt có hỗ trợ
    const primaryCanvas = drawRegionWithQuietZone(img, 0, 0, width, height, 1600, 32);
    const detector = await getNativeQrDetector();
    if (detector) {
      try {
        const nativeResults = await detector.detect(primaryCanvas);
        const hit = nativeResults.find((r) => Boolean(r.rawValue?.trim()))?.rawValue?.trim();
        if (hit) return hit;
      } catch {
        // Tiếp tục fallback jsQR
      }
    }

    // Lượt 2: jsQR ở độ phân giải chính (tối đa 1600px)
    const primaryHit = scanCanvasWithJsQr(primaryCanvas);
    if (primaryHit) return primaryHit;

    // Lượt 3: Giảm độ phân giải để giảm nhiễu ảnh chụp từ camera điện thoại
    const fallbackSizes = [960, 600];
    for (const maxSide of fallbackSizes) {
      if (Math.max(width, height) > maxSide) {
        const resized = drawRegionWithQuietZone(img, 0, 0, width, height, maxSide, 28);
        const hit = scanCanvasWithJsQr(resized);
        if (hit) return hit;
      }
    }

    // Lượt 4: Quét vùng trung tâm & nửa trên/dưới cho ảnh chụp toàn màn hình email hoặc trang đơn hàng
    const crops: Array<[number, number, number, number]> = [
      [Math.round(width * 0.15), Math.round(height * 0.15), Math.round(width * 0.7), Math.round(height * 0.7)],
      [0, 0, width, Math.round(height * 0.6)],
      [0, Math.round(height * 0.4), width, Math.round(height * 0.6)],
    ];
    for (const [sx, sy, sw, sh] of crops) {
      if (sw < 60 || sh < 60) continue;
      const cropCanvas = drawRegionWithQuietZone(img, sx, sy, sw, sh, 960, 28);
      const hit = scanCanvasWithJsQr(cropCanvas);
      if (hit) return hit;
    }

    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
