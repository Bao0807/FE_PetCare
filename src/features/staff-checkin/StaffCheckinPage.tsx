import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, QrCode, XCircle } from 'lucide-react';
import { Button, Card, Container, Input, SeoHead } from '@common/components';
import { orderService } from '@services/order.service';

export default function StaffCheckinPage() {
  const queryClient = useQueryClient();
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ valid: boolean; message: string } | null>(null);

  const handleVerify = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!token.trim()) return;
    setLoading(true);
    try {
      const res = await orderService.checkInBooking(token);
      setResult(res);
      if (res.valid) {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['my-orders'] }),
          queryClient.invalidateQueries({ queryKey: ['my-notifications'] }),
          queryClient.invalidateQueries({ queryKey: ['admin-orders'] }),
        ]);
      }
    } catch (err) {
      setResult({
        valid: false,
        message: err instanceof Error ? err.message : 'Không thể xác thực mã QR lúc này.',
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
            <QrCode className="w-6 h-6 text-ink shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink">
              Cổng Check-in QR Nhân viên
            </h1>
          </div>

          <form onSubmit={handleVerify} className="space-y-4">
            <Input
              label="Chuỗi mã QR lịch hẹn"
              placeholder="PETCARE-QR|PC123456|bk_...|br_q1|2026-12-08|09:30"
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
            <Button type="submit" variant="primary" fullWidth isLoading={loading}>
              Xác thực &amp; Check-in ngay
            </Button>
          </form>

          {result && (
            <div
              className={`flex items-start gap-2.5 rounded-xl border bg-white p-4 text-sm font-semibold ${result.valid
                ? 'border-emerald-700 text-emerald-800'
                : 'border-red-600 text-red-700'
                }`}
            >
              {result.valid ? (
                <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-700" />
              ) : (
                <XCircle className="w-5 h-5 shrink-0 text-red-600" />
              )}
              <span>{result.message}</span>
            </div>
          )}
        </Card>
      </Container>
    </>
  );
}
