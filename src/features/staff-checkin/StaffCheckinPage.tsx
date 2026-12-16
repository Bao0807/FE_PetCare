import { useState } from 'react';
import { CheckCircle2, QrCode, XCircle } from 'lucide-react';
import { Button, Card, Container, Input, SeoHead } from '@common/components';
import { orderService } from '@services/order.service';

export default function StaffCheckinPage() {
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ valid: boolean; message: string } | null>(null);

  const handleVerify = async () => {
    if (!token.trim()) return;
    setLoading(true);
    try {
      const res = await orderService.checkInBooking(token);
      setResult(res);
    } catch (err) {
      setResult({
        valid: false,
        message: err instanceof Error ? err.message : 'Mã QR không hợp lệ hoặc không thể check-in.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <SeoHead title="Check-in QR tại Chi nhánh" description="Xác thực mã QR lịch hẹn tại cửa hàng PetCare." noIndex />
      <Container className="py-10">
        <Card className="mx-auto max-w-xl space-y-5">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-ink text-white shrink-0">
              <QrCode className="w-5 h-5" />
            </span>
            <div>
              <h1 className="font-heading text-xl font-bold tracking-tight text-ink">Cổng Check-in QR Nhân viên</h1>
              <p className="text-xs text-ink-muted">Nhập hoặc quét mã QR từ vé/Email khách hàng để xác nhận lịch hẹn tại quầy.</p>
            </div>
          </div>

          <Input
            id="qr-token-input"
            name="qrToken"
            label="Chuỗi mã QR lịch hẹn"
            placeholder="PETCARE-QR|PC123456|br_q1|2026-12-08|09:30"
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
          <Button variant="primary" fullWidth onClick={handleVerify} isLoading={loading}>
            Xác thực &amp; Check-in ngay
          </Button>

          {result && (
            <div
              className={`flex items-start gap-2.5 rounded-xl p-4 text-sm font-semibold text-white ${
                result.valid ? 'bg-emerald-700' : 'bg-red-600'
              }`}
            >
              {result.valid ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <XCircle className="w-5 h-5 shrink-0" />}
              <span>{result.message}</span>
            </div>
          )}
        </Card>
      </Container>
    </>
  );
}
