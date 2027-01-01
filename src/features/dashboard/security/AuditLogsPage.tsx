'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@common/components';
import { cn, formatDateTimeVi } from '@common/utils';
import { adminService } from '@services/admin.service';
import {
  EmptyState,
  ErrorState,
  StatusBadge,
  Switch,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
} from '../components/ui';

const PAGE_SIZE = 20;

export default function AuditLogsPage() {
  const [anomalousOnly, setAnomalousOnly] = useState(false);
  const [page, setPage] = useState(1);

  const logsQuery = useQuery({
    queryKey: ['admin-audit-logs', anomalousOnly, page],
    queryFn: () =>
      adminService.getAuditLogs({
        anomalousOnly,
        page,
        pageSize: PAGE_SIZE,
      }),
  });

  const data = logsQuery.data;
  const items = data?.items ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-xl border border-surface-border bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="flex items-center gap-2 font-serif text-base sm:text-lg font-semibold text-ink">
          <ShieldAlert className="h-4 w-4 text-rose-600" aria-hidden="true" />
          Nhật ký An ninh &amp; Xác thực (SecurityAuditLog)
        </h2>

        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-2 text-sm font-medium text-ink cursor-pointer">
            <Switch
              checked={anomalousOnly}
              onCheckedChange={(checked) => {
                setAnomalousOnly(checked);
                setPage(1);
              }}
              aria-label="Chỉ hiển thị sự kiện bất thường"
            />
            <span>Chỉ bất thường</span>
          </label>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => void logsQuery.refetch()}
            isLoading={logsQuery.isFetching}
            className="h-9 min-h-9 rounded-lg px-3.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Làm mới
          </Button>
        </div>
      </div>

      {logsQuery.isError ? (
        <ErrorState
          title="Không thể tải nhật ký bảo mật"
          message={
            logsQuery.error instanceof Error
              ? logsQuery.error.message
              : 'Lỗi kết nối hoặc bạn không có quyền truy cập nhật ký quản trị.'
          }
          onRetry={() => void logsQuery.refetch()}
        />
      ) : logsQuery.isLoading ? (
        <TableSkeleton rows={8} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Không có sự kiện bảo mật"
          description={
            anomalousOnly
              ? 'Không phát hiện hành vi bất thường nào trong nhật ký hiện tại.'
              : 'Chưa có nhật ký xác thực nào được ghi nhận.'
          }
        />
      ) : (
        <div className="rounded-xl border border-surface-border bg-white overflow-hidden">
          <Table>
            <TableCaption>Nhật ký kiểm soát bảo mật hệ thống PetCare</TableCaption>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Thời gian</TableHead>
                <TableHead>Hành động</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead>Địa chỉ IP</TableHead>
                <TableHead>Chi tiết</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((log) => (
                <TableRow
                  key={log.id}
                  className={cn(log.isAnomalous && 'bg-rose-50/40 hover:bg-rose-50/70')}
                >
                  <TableCell className="whitespace-nowrap text-xs text-ink-muted tabular-nums">
                    {formatDateTimeVi(log.createdAt)}
                  </TableCell>
                  <TableCell>
                    <p className="font-mono text-xs font-semibold text-ink">{log.action}</p>
                    {log.userId && (
                      <p className="text-[11px] text-ink-subtle font-mono">UID: {log.userId}</p>
                    )}
                  </TableCell>
                  <TableCell>
                    {log.isAnomalous ? (
                      <StatusBadge
                        tone="rose"
                        icon={<AlertTriangle className="h-3 w-3" aria-hidden="true" />}
                      >
                        Bất thường · {log.status}
                      </StatusBadge>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{log.status}</span>
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-ink-body tabular-nums whitespace-nowrap">
                    {log.ipAddress}
                  </TableCell>
                  <TableCell className="max-w-md text-xs text-ink-body">
                    {log.details || '—'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {data && data.totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-border bg-surface-subtle/40 px-4 py-2.5 text-xs text-ink-muted">
              <span className="tabular-nums">
                Tổng {data.total.toLocaleString('vi-VN')} sự kiện · Trang {data.page} /{' '}
                {data.totalPages}
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  aria-label="Trang trước"
                  className="h-8 min-h-8 px-3"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Trước
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                  disabled={page >= data.totalPages}
                  aria-label="Trang sau"
                  className="h-8 min-h-8 px-3"
                >
                  Sau
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
