import { ChatDot } from '@features/support-chat/ChatNotifications';
import { useCallback, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Camera,
  CheckCircle2,
  Clock,
  ImageUp,
  Keyboard,
  Loader2,
  MapPin,
  MessageCircle,
  PawPrint,
  QrCode,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button, Card, Container, Input, SeoHead } from '@common/components';
import { buttonVariants } from '@common/components/ui/Button';
import { ROUTES } from '@common/constants';
import { cn, formatDateVi } from '@common/utils';
import { orderService, type CheckInResult } from '@services/order.service';
import { QrCameraScanner } from './components/QrCameraScanner';
import { QrImageUploader } from './components/QrImageUploader';

type CheckinMode = 'camera' | 'upload' | 'manual';

interface SessionCheckinLog {
  id: string;
  mode: CheckinMode;
  token: string;
  valid: boolean;
  message: string;
  orderCode?: string;
  petName?: string;
  scannedAt: string;
}

const MODE_TABS: Array<{ id: CheckinMode; label: string; icon: typeof Camera }> = [
  { id: 'camera', label: 'Quét Camera', icon: Camera },
  { id: 'upload', label: 'Tải ảnh QR', icon: ImageUp },
  { id: 'manual', label: 'Nhập mã tay', icon: Keyboard },
];

const MODE_LABELS: Record<CheckinMode, string> = {
  camera: 'Camera',
  upload: 'Ảnh QR',
  manual: 'Nhập tay',
};

function formatTimeShort(value?: string): string {
  if (!value) return '';
  return value.length >= 5 ? value.slice(0, 5) : value;
}

export default function StaffCheckinPage() {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<CheckinMode>('camera');
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [cameraPaused, setCameraPaused] = useState(false);
  const [lastSource, setLastSource] = useState<CheckinMode | null>(null);
  const [result, setResult] = useState<CheckInResult | null>(null);
  const [history, setHistory] = useState<SessionCheckinLog[]>([]);

  const verifyToken = useCallback(
    async (rawToken: string, source: CheckinMode) => {
      const normalized = rawToken.trim();
      if (!normalized) return;

      setToken(normalized);
      setLastSource(source);
      setLoading(true);
      setResult(null);

      try {
        const res = await orderService.checkInBooking(normalized);
        setResult(res);
        setHistory((prev) => [
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            mode: source,
            token: normalized,
            valid: res.valid,
            message: res.message,
            orderCode: res.orderCode,
            petName: res.petName,
            scannedAt: new Date().toLocaleTimeString('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            }),
          },
          ...prev.slice(0, 4),
        ]);

        if (res.valid) {
          toast.success(res.orderCode ? `Check-in thành công đơn #${res.orderCode}` : 'Check-in thành công!');
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ['my-orders'] }),
            queryClient.invalidateQueries({ queryKey: ['my-notifications'] }),
            queryClient.invalidateQueries({ queryKey: ['admin-orders'] }),
          ]);
        } else {
          toast.error(res.message);
        }
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : 'Không thể xác thực mã QR lúc này.';
        setResult({
          valid: false,
          message: errorMessage,
        });
        toast.error(errorMessage);
      } finally {
        setLoading(false);
      }
    },
    [queryClient]
  );

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    void verifyToken(token, 'manual');
  };

  const handleCameraDetected = useCallback(
    (decodedText: string) => {
      setCameraPaused(true);
      void verifyToken(decodedText, 'camera');
    },
    [verifyToken]
  );

  const handleImageDecoded = useCallback(
    (decodedText: string) => {
      void verifyToken(decodedText, 'upload');
    },
    [verifyToken]
  );

  const handleResetForNext = () => {
    setResult(null);
    setToken('');
    setLastSource(null);
    setCameraPaused(false);
  };

  return (
    <>
      <SeoHead
        title="Check-in QR tại Chi nhánh"
        description="Xác thực mã QR lịch hẹn tại cửa hàng PetCare."
        noIndex
      />
      <Container className="py-6 sm:py-10">
        <div className="mx-auto max-w-2xl space-y-5 sm:space-y-6">
          <Card className="space-y-4 sm:space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="inline-flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl bg-surface-subtle border border-surface-border text-ink shrink-0">
                  <QrCode className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={1.75} aria-hidden="true" />
                </div>
                <div>
                  <h1 className="font-serif text-xl sm:text-2xl font-semibold tracking-tight text-ink">
                    Cổng Check-in QR Nhân viên
                  </h1>
                  <p className="text-xs sm:text-sm text-ink-muted">
                    Quét trực tiếp bằng camera, tải ảnh mã QR hoặc nhập tay mã vé lịch hẹn.
                  </p>
                </div>
              </div>
              <Link to={ROUTES.STAFF_ORDERS} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
                Đơn tại quầy
              </Link>
              <Link to={ROUTES.STAFF_MESSAGES} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
                <MessageCircle className="size-4" aria-hidden="true" /> Hộp thư hỗ trợ <ChatDot />
              </Link>
            </div>

            {/* 3 chế độ check-in */}
            <div
              role="tablist"
              aria-label="Phương thức check-in QR"
              className="grid grid-cols-3 gap-1 sm:gap-1.5 rounded-2xl border border-surface-border bg-surface-subtle p-1"
            >
              {MODE_TABS.map((tab) => {
                const Icon = tab.icon;
                const isSelected = mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => {
                      setMode(tab.id);
                      if (tab.id !== 'camera') {
                        setCameraPaused(false);
                      }
                    }}
                    className={cn(
                      'inline-flex min-h-11 sm:min-h-10 flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 rounded-xl px-1.5 sm:px-3 py-2 text-[11px] sm:text-sm font-heading font-semibold leading-tight transition-all cursor-pointer',
                      isSelected
                        ? 'bg-white text-ink shadow-sm border border-surface-border'
                        : 'text-ink-muted hover:text-ink'
                    )}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="text-center">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Khu vực thực thi theo chế độ đang chọn */}
            {mode === 'camera' && (
              <QrCameraScanner
                active={mode === 'camera'}
                paused={cameraPaused || loading}
                onDetected={handleCameraDetected}
                onResumeRequest={() => {
                  setResult(null);
                  setCameraPaused(false);
                }}
                onSwitchToUpload={() => setMode('upload')}
              />
            )}

            {mode === 'upload' && (
              <QrImageUploader
                active={mode === 'upload'}
                disabled={loading}
                onDecoded={handleImageDecoded}
              />
            )}

            {mode === 'manual' && (
              <form onSubmit={handleManualSubmit} className="space-y-4">
                <Input
                  label="Chuỗi mã QR lịch hẹn"
                  placeholder="PETCARE-QR|PC123456|BR-Q1|2026-12-26|09:30|..."
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                />
                <Button type="submit" variant="primary" fullWidth isLoading={loading}>
                  Xác thực &amp; Check-in ngay
                </Button>
              </form>
            )}

            {/* Trạng thái đang gọi API xác thực (dành cho Camera / Ảnh QR) */}
            {loading && mode !== 'manual' && (
              <div className="flex items-center justify-center gap-2.5 rounded-xl border border-surface-border bg-surface-subtle px-4 py-3 text-sm font-medium text-ink">
                <Loader2 className="w-4 h-4 animate-spin text-primary" />
                <span>Đang xác thực mã QR với hệ thống...</span>
              </div>
            )}

            {/* Chuỗi QR vừa giải mã (hiển thị gọn cho Camera & Upload) */}
            {token && mode !== 'manual' && !loading && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-surface-border bg-surface-subtle/60 px-3.5 py-2 text-xs">
                <div className="min-w-0 flex-1">
                  <span className="text-ink-muted">Mã đã đọc ({lastSource ? MODE_LABELS[lastSource] : 'QR'}): </span>
                  <code className="break-all font-mono font-medium text-ink">{token}</code>
                </div>
              </div>
            )}

            {/* Kết quả Check-in */}
            {result && (
              <div
                className={cn(
                  'rounded-2xl border bg-white p-4 sm:p-5 space-y-3',
                  result.valid ? 'border-emerald-700' : 'border-red-600'
                )}
              >
                <div
                  className={cn(
                    'flex items-start gap-2.5 text-sm font-semibold',
                    result.valid ? 'text-emerald-800' : 'text-red-700'
                  )}
                >
                  {result.valid ? (
                    <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-700 mt-0.5" />
                  ) : (
                    <XCircle className="w-5 h-5 shrink-0 text-red-600 mt-0.5" />
                  )}
                  <span>{result.message}</span>
                </div>

                {(result.orderCode || result.petName || result.serviceName || result.branchName) && (
                  <div className="grid gap-2 sm:grid-cols-2 rounded-xl border border-surface-border bg-surface-subtle/70 p-3 text-xs text-ink">
                    {result.orderCode && (
                      <div className="flex items-center gap-1.5">
                        <QrCode className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                        <span className="text-ink-muted">Mã đơn:</span>
                        <Link className="font-mono font-bold text-primary underline" to={ROUTES.STAFF_ORDERS + '?open=' + encodeURIComponent(result.orderCode)}>
                          #{result.orderCode}
                        </Link>
                      </div>
                    )}
                    {result.petName && (
                      <div className="flex items-center gap-1.5">
                        <PawPrint className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                        <span className="text-ink-muted">Thú cưng:</span>
                        <strong>{result.petName}</strong>
                      </div>
                    )}
                    {result.serviceName && (
                      <div className="flex items-center gap-1.5 sm:col-span-2">
                        <Sparkles className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                        <span className="text-ink-muted">Dịch vụ:</span>
                        <strong>{result.serviceName}</strong>
                      </div>
                    )}
                    {result.branchName && (
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                        <span className="text-ink-muted">Chi nhánh:</span>
                        <strong className="truncate">{result.branchName}</strong>
                      </div>
                    )}
                    {result.bookingDate && (
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                        <span className="text-ink-muted">Lịch hẹn:</span>
                        <strong>
                          {formatTimeShort(result.startTime)}
                          {result.endTime ? ` - ${formatTimeShort(result.endTime)}` : ''} ·{' '}
                          {formatDateVi(result.bookingDate)}
                        </strong>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <Button type="button" variant="secondary" size="sm" onClick={handleResetForNext}>
                    <RotateCcw className="w-3.5 h-3.5" />
                    {mode === 'camera' ? 'Quét mã tiếp theo' : 'Check-in lượt mới'}
                  </Button>
                </div>
              </div>
            )}
          </Card>

          {/* Lịch sử check-in gần đây trong phiên làm việc */}
          {history.length > 0 && (
            <Card className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-sm font-bold text-ink">
                  Lịch sử quét trong phiên ({history.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setHistory([])}
                  className="text-xs font-medium text-ink-muted hover:text-ink transition-colors cursor-pointer"
                >
                  Xóa lịch sử
                </button>
              </div>
              <div className="divide-y divide-surface-border">
                {history.map((entry) => (
                  <div key={entry.id} className="flex items-start justify-between gap-3 py-2.5 text-xs">
                    <div className="flex items-start gap-2 min-w-0">
                      {entry.valid ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-medium text-ink break-words">{entry.message}</div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink-muted">
                          <Badge variant="neutral">{MODE_LABELS[entry.mode]}</Badge>
                          {entry.orderCode && <span className="font-mono">#{entry.orderCode}</span>}
                          <span>· {entry.scannedAt}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </Container>
    </>
  );
}
