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
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
              <QrCode className="w-6 h-6" />
            </span>
            <div>
              <h1 className="font-heading text-xl font-extrabold text-ink">Cổng Check-in QR Nhân viên</h1>
              <p className="text-xs text-ink-muted">Nhập hoặc quét mã QR từ vé/Email khách hàng để xác nhận lịch hẹn tại quầy.</p>
            </div>
          </div>

          <Input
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
              className={`flex items-start gap-2.5 rounded-xl p-4 text-sm font-semibold ${
                result.valid ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'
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
