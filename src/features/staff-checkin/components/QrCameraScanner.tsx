'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, RefreshCw, ScanLine, SwitchCamera } from 'lucide-react';
import { Button } from '@common/components';
import { decodeQrFromVideoFrame } from '../utils/qrDecoder';

export interface QrCameraScannerProps {
  /** Cho phép dừng camera tự động khi chuyển sang tab khác */
  active: boolean;
  /** Tạm ngừng đọc frame mới khi đang gọi API xác thực hoặc chờ nhân viên bấm Quét tiếp */
  paused?: boolean;
  onDetected: (qrText: string) => void;
  onResumeRequest?: () => void;
  onSwitchToUpload?: () => void;
}

interface CameraDeviceOption {
  deviceId: string;
  label: string;
}

function getCameraErrorMessage(err: unknown): string {
  if (typeof window !== 'undefined' && !window.isSecureContext) {
    return 'Trình duyệt chỉ cho phép mở camera trên kết nối HTTPS hoặc localhost. Bạn có thể chuyển sang tab "Tải ảnh QR".';
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    return 'Trình duyệt hiện tại không hỗ trợ truy cập camera. Vui lòng dùng "Tải ảnh QR" hoặc "Nhập mã tay".';
  }
  const errorName = err instanceof DOMException ? err.name : '';
  switch (errorName) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'Bạn chưa cấp quyền truy cập camera cho trình duyệt. Hãy bấm biểu tượng ổ khóa trên thanh địa chỉ để cho phép rồi thử lại.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'Không tìm thấy camera nào trên thiết bị này. Bạn có thể chuyển sang tab "Tải ảnh QR".';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'Camera đang được sử dụng bởi ứng dụng khác. Hãy đóng ứng dụng đó rồi nhấn thử lại.';
    default:
      return err instanceof Error && err.message
        ? `Không thể khởi động camera: ${err.message}`
        : 'Không thể khởi động camera lúc này. Vui lòng thử lại hoặc dùng tính năng tải ảnh QR.';
  }
}

export function QrCameraScanner({
  active,
  paused = false,
  onDetected,
  onResumeRequest,
  onSwitchToUpload,
}: QrCameraScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;

  const [cameraStarted, setCameraStarted] = useState(false);
  const [starting, setStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameras, setCameras] = useState<CameraDeviceOption[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [activeCameraId, setActiveCameraId] = useState<string>('');

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  // Tự tắt camera khi người dùng rời tab Quét Camera
  useEffect(() => {
    if (!active) {
      stopStream();
      setCameraStarted(false);
      setStarting(false);
    }
  }, [active, stopStream]);

  // Khởi động / chuyển đổi camera stream (an toàn với React 18 StrictMode)
  useEffect(() => {
    if (!active || !cameraStarted) return;

    let cancelled = false;
    setStarting(true);
    setCameraError(null);

    const openCamera = async () => {
      stopStream();

      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Trình duyệt không hỗ trợ mở camera trực tiếp.');
      }

      const primaryConstraints: MediaStreamConstraints = {
        audio: false,
        video: selectedDeviceId
          ? { deviceId: { exact: selectedDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      };

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia(primaryConstraints);
      } catch (err) {
        const name = err instanceof DOMException ? err.name : '';
        // Nếu thiết bị không có camera sau hoặc không khớp độ phân giải, thử mở camera mặc định
        if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') {
          stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
        } else {
          throw err;
        }
      }

      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play();
      }

      // Liệt kê danh sách camera sau khi đã có quyền truy cập
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        if (!cancelled) {
          const videoInputs = devices
            .filter((d) => d.kind === 'videoinput')
            .map((d, idx) => ({
              deviceId: d.deviceId,
              label: d.label || `Camera ${idx + 1}`,
            }));
          setCameras(videoInputs);

          const activeTrack = stream.getVideoTracks()[0];
          const activeId = activeTrack?.getSettings?.().deviceId;
          if (activeId) {
            setActiveCameraId(activeId);
          }
        }
      } catch {
        // Không bắt buộc nếu trình duyệt hạn chế enumerateDevices
      }

      if (!cancelled) {
        setStarting(false);
      }
    };

    openCamera().catch((err) => {
      if (cancelled) return;
      stopStream();
      setStarting(false);
      setCameraStarted(false);
      setCameraError(getCameraErrorMessage(err));
    });

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [active, cameraStarted, selectedDeviceId, stopStream]);

  // Vòng lặp quét QR mỗi ~180ms khi camera đang hoạt động và không tạm dừng
  useEffect(() => {
    if (!active || !cameraStarted || starting || paused) return;

    let stopped = false;
    let busy = false;
    let timerId: number | null = null;

    const tick = async () => {
      if (stopped) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && !busy) {
        busy = true;
        try {
          const decoded = await decodeQrFromVideoFrame(video, canvas);
          if (!stopped && decoded) {
            onDetectedRef.current(decoded);
            return;
          }
        } finally {
          busy = false;
        }
      }
      if (!stopped) {
        timerId = window.setTimeout(tick, 180);
      }
    };

    timerId = window.setTimeout(tick, 150);

    return () => {
      stopped = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [active, cameraStarted, starting, paused]);

  const handleCycleCamera = () => {
    if (cameras.length <= 1) return;
    const currentId = selectedDeviceId || activeCameraId;
    const currentIdx = cameras.findIndex((c) => c.deviceId === currentId);
    const nextCamera = cameras[(currentIdx + 1) % cameras.length];
    if (nextCamera) {
      setSelectedDeviceId(nextCamera.deviceId);
    }
  };

  if (!cameraStarted) {
    return (
      <div className="rounded-2xl border border-dashed border-surface-strong bg-surface-subtle/60 p-6 text-center space-y-4">
        <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-white border border-surface-border text-ink shadow-sm">
          <Camera className="w-7 h-7" strokeWidth={1.75} />
        </div>
        <div className="space-y-1">
          <p className="font-heading text-base font-semibold text-ink">
            Quét trực tiếp mã QR bằng Camera
          </p>
          <p className="text-xs sm:text-sm text-ink-muted max-w-md mx-auto">
            Đưa mã QR trên điện thoại hoặc phiếu in của khách hàng vào trước camera. Hệ thống sẽ tự nhận diện và check-in ngay lập tức.
          </p>
        </div>

        {cameraError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-left text-xs sm:text-sm text-red-700">
            {cameraError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <Button
            type="button"
            variant="primary"
            onClick={() => {
              setCameraError(null);
              setCameraStarted(true);
            }}
          >
            <Camera className="w-4 h-4" />
            {cameraError ? 'Thử bật lại camera' : 'Bật camera quét QR'}
          </Button>
          {onSwitchToUpload && (
            <Button type="button" variant="secondary" onClick={onSwitchToUpload}>
              Tải ảnh mã QR
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-2xl border border-surface-border bg-zinc-950 aspect-square sm:aspect-[4/3] w-full">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className="h-full w-full object-cover"
        />
        <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

        {/* Khung ngắm QR */}
        {!starting && !paused && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
            <div className="relative h-48 w-48 sm:h-60 sm:w-60 rounded-2xl border border-white/30 shadow-[0_0_0_9999px_rgba(0,0,0,0.42)]">
              <span className="absolute -left-0.5 -top-0.5 h-6 w-6 rounded-tl-xl border-l-4 border-t-4 border-emerald-400" />
              <span className="absolute -right-0.5 -top-0.5 h-6 w-6 rounded-tr-xl border-r-4 border-t-4 border-emerald-400" />
              <span className="absolute -bottom-0.5 -left-0.5 h-6 w-6 rounded-bl-xl border-b-4 border-l-4 border-emerald-400" />
              <span className="absolute -bottom-0.5 -right-0.5 h-6 w-6 rounded-br-xl border-b-4 border-r-4 border-emerald-400" />
              <div className="absolute inset-x-3 top-1/2 h-0.5 -translate-y-1/2 bg-emerald-400/80 animate-pulse rounded-full" />
            </div>
          </div>
        )}

        {/* Trạng thái đang khởi động camera */}
        {starting && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-zinc-950/80 text-white">
            <RefreshCw className="w-6 h-6 animate-spin" />
            <span className="text-xs sm:text-sm font-medium">Đang mở camera...</span>
          </div>
        )}

        {/* Trạng thái đã quét xong / đang tạm dừng để tránh quét lặp */}
        {!starting && paused && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-zinc-950/65 p-4 text-center text-white backdrop-blur-[2px]">
            <ScanLine className="w-8 h-8 text-emerald-400" />
            <p className="text-sm font-semibold">Đã nhận diện mã QR — Tạm dừng quét</p>
            {onResumeRequest && (
              <Button type="button" variant="cta" size="sm" onClick={onResumeRequest}>
                Quét mã tiếp theo
              </Button>
            )}
          </div>
        )}

        {/* Nhãn trạng thái trực tiếp */}
        {!starting && !paused && (
          <div className="pointer-events-none absolute bottom-3 inset-x-0 flex justify-center">
            <span className="inline-flex items-center gap-2 rounded-full bg-zinc-950/75 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              Đưa mã QR vào khung hình để tự động check-in
            </span>
          </div>
        )}
      </div>

      {/* Thanh điều khiển camera */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {cameras.length > 1 && (
            <>
              <Button type="button" variant="secondary" size="sm" onClick={handleCycleCamera}>
                <SwitchCamera className="w-4 h-4" /> Đổi camera
              </Button>
              <select
                aria-label="Chọn thiết bị camera"
                value={selectedDeviceId || activeCameraId}
                onChange={(e) => setSelectedDeviceId(e.target.value)}
                className="h-9 max-w-[200px] truncate rounded-full border border-surface-strong bg-white px-3 text-xs font-medium text-ink focus:border-ink focus:outline-none"
              >
                {cameras.map((cam) => (
                  <option key={cam.deviceId} value={cam.deviceId}>
                    {cam.label}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            stopStream();
            setCameraStarted(false);
          }}
        >
          <CameraOff className="w-4 h-4" /> Tắt camera
        </Button>
      </div>
    </div>
  );
}
