'use client';

import { useState } from 'react';
import { ChevronDown, Download, FileSpreadsheet, FileText, LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@common/components';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';

interface ExportMenuProps {
  disabled: boolean;
  count?: number;
  onExcel: () => Promise<void>;
  onCsv: () => void;
}

export function ExportMenu({ disabled, count, onExcel, onCsv }: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function download(excel: boolean) {
    setOpen(false);
    setBusy(true);
    try {
      if (excel) {
        await onExcel();
        toast.success('Đã tạo tệp Excel.');
      } else {
        onCsv();
      }
    } catch {
      toast.error('Không thể tạo tệp. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="secondary" size="sm" disabled={disabled || busy}
          className="h-9 min-h-9 shrink-0 rounded-lg px-3.5 text-xs">
          {busy ? <LoaderCircle className="size-4 animate-spin" /> : <Download className="size-4" />}
          {busy ? 'Đang tạo tệp' : count === undefined ? 'Xuất báo cáo' : `Xuất đơn (${count})`}
          <ChevronDown className="size-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-60 p-1.5">
        <button type="button" disabled={disabled} onClick={() => download(true)}
          className="flex w-full items-center gap-3 rounded-lg p-2.5 text-left hover:bg-emerald-50">
          <FileSpreadsheet className="size-5 text-emerald-700" aria-hidden />
          <span className="text-sm font-semibold">Excel (.xlsx)
            <span className="block text-xs font-normal text-ink-muted">Bảng có định dạng và bộ lọc</span>
          </span>
        </button>
        <button type="button" disabled={disabled} onClick={() => download(false)}
          className="flex w-full items-center gap-3 rounded-lg p-2.5 text-left hover:bg-surface-subtle">
          <FileText className="size-5 text-ink-muted" aria-hidden />
          <span className="text-sm font-semibold">CSV (.csv)
            <span className="block text-xs font-normal text-ink-muted">Dữ liệu để nhập vào hệ thống</span>
          </span>
        </button>
      </PopoverContent>
    </Popover>
  );
}
