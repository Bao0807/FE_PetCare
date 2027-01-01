'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from '@lib/router-compat';
import { Edit2, Flame, Gift, Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@common/components';
import { cn, formatCurrency, matchesVietnameseQuery } from '@common/utils';
import { apiRequest } from '@lib/apiClient';
import { adminService } from '@services/admin.service';
import { catalogService } from '@services/catalog.service';
import { Dialog, StatusBadge, Switch, type StatusTone } from '../components/ui';
import { PromotionForm } from './PromotionForm';
import { campaignStatus, shopDateLabel, type Campaign, type Combo } from './promotion';

const base = '/admin/promotions/';
const tones: Record<string, StatusTone> = {
  'Đang diễn ra': 'emerald', 'Sắp diễn ra': 'sky', 'Hết suất': 'orange', 'Hết hàng': 'rose',
  'Tạm dừng': 'amber', 'Đã kết thúc': 'slate', 'Đang bán': 'emerald', 'Ngừng bán': 'slate',
};

export default function PromotionsPage() {
  const [params, setParams] = useSearchParams();
  const productId = params.get('product') ?? '';
  const flash = params.get('tab') !== 'combo';
  const [search, setSearch] = useState('');
  const [editor, setEditor] = useState<{ item?: Campaign | Combo } | null>(null);
  const [now, setNow] = useState(Date.now);
  const client = useQueryClient();
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(timer);
  }, []);

  const products = useQuery({ queryKey: ['admin-products'], queryFn: () => adminService.getProducts(), staleTime: 0 });
  const services = useQuery({ queryKey: ['services'], queryFn: () => catalogService.getServices() });
  const sales = useQuery({ queryKey: ['admin-sales'], queryFn: () => apiRequest<Campaign[]>(base + 'flash-sales'),
    refetchInterval: 15000, staleTime: 0, refetchOnWindowFocus: true });
  const combos = useQuery({ queryKey: ['admin-combos'], queryFn: () => apiRequest<Combo[]>(base + 'combos'), staleTime: 0 });
  const catalog = new Map(products.data?.map(p => [p.id, p]));
  const serviceNames = new Map(services.data?.map(s => [s.id, s.name]));
  const listing = flash ? sales : combos;
  const rows = listing.data?.filter(row => (!productId || productId === row.productId)
    && (!search.trim() || matchesVietnameseQuery([row.name, catalog.get(row.productId)?.name,
      'serviceId' in row ? serviceNames.get(row.serviceId) : ''].join(' '), search))) ?? [];

  const save = useMutation({
    mutationFn: ({ id, values }: { id?: string; values: object }) =>
      apiRequest(base + (flash ? 'flash-sales' : 'combos') + (id ? '/' + id : ''),
        { method: id ? 'PUT' : 'POST', body: JSON.stringify(values) }),
    onSuccess: async () => {
      setNow(Date.now());
      setEditor(null);
      toast.success('Đã cập nhật khuyến mãi.');
      const related = ['admin-sales', 'admin-products', 'admin-combos', 'products', 'product', 'home-products',
        'cart-catalog-sync', 'combos', 'home-combos', 'campaign-combos', 'related-products', 'booking-cross-sell', 'service-cross-sell'];
      await client.invalidateQueries({ predicate: q => related.includes(String(q.queryKey[0])) });
    },
    onError: error => toast.error(error.message),
  });

  const failure = listing.error || products.error || (!flash && services.error);
  const loading = listing.isPending || products.isPending || (!flash && services.isPending);
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-xl border border-surface-border bg-white p-1 text-sm font-semibold">
          {['Flash Sale', 'Combo'].map((label, index) => {
            const Icon = index ? Gift : Flame;
            const selected = index ? !flash : flash;
            return <button key={label} aria-pressed={selected} onClick={() => {
              setSearch(''); setParams(index ? { tab: 'combo' } : {});
            }} className={cn('flex items-center gap-2 rounded-lg px-4 py-2', selected ? 'bg-primary/10 text-primary' : 'text-ink-muted hover:bg-surface-subtle')}>
              <Icon className="size-4" />{label}
            </button>;
          })}
        </div>
        <Button onClick={() => setEditor({})} disabled={!!failure || loading || save.isPending}>
          <Plus className="size-4" />{flash ? 'Tạo Flash Sale' : 'Tạo combo'}
        </Button>
      </header>

      <section className="overflow-hidden rounded-2xl border border-surface-border bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h2 className="font-serif text-xl font-semibold">{flash ? 'Lịch Flash Sale' : 'Combo dịch vụ & sản phẩm'}</h2>
            <p className="mt-1 text-xs text-ink-muted">{flash ? 'Giờ Việt Nam · Số suất đã dùng bao gồm đơn đang giữ chỗ.'
              : 'Ngừng bán để ẩn combo trên cửa hàng và giữ lịch sử đơn.'}</p>
          </div>
          <label className="flex items-center gap-2 rounded-lg border border-surface-border px-3 py-2 text-ink-muted">
            <Search className="size-4" /><input id="promotions-search" name="promotionsSearch" value={search} onChange={e => setSearch(e.target.value)}
              className="w-60 text-sm outline-none" aria-label="Tìm khuyến mãi" placeholder="Tìm tên, sản phẩm, dịch vụ…" />
          </label>
        </div>
        {productId && <button className="mx-5 mb-4 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary" onClick={() => setParams({})}>
          {catalog.get(productId)?.name ?? 'Lọc sản phẩm'} ×
        </button>}
        {failure ? <p role="alert" className="p-6 text-sm text-red-700">{failure.message}</p>
          : loading || !rows.length ? <p className="p-10 text-center text-sm text-ink-muted">{loading ? 'Đang tải…' : 'Không có ưu đãi phù hợp.'}</p>
          : <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-y border-surface-border bg-surface-subtle text-xs text-ink-muted">
                <tr>
                  {[flash ? 'Chiến dịch / Sản phẩm' : 'Tên combo', 'Giá ưu đãi', flash ? 'Thời gian' : 'Dịch vụ và sản phẩm',
                    ...(flash ? ['Đã dùng'] : [])].map(label => (
                      <th scope="col" key={label} className="whitespace-nowrap px-4 py-3 font-semibold">{label}</th>
                    ))}
                  <th scope="col" className="whitespace-nowrap px-3 py-3 text-center font-semibold">Trạng thái</th>
                  <th scope="col" className="w-24 whitespace-nowrap px-3 py-3 text-center font-semibold">Kích hoạt</th>
                  <th scope="col" className="w-24 whitespace-nowrap px-3 py-3 text-center font-semibold">Chỉnh sửa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {rows.map(row => {
                  const product = catalog.get(row.productId);
                  const state = 'quota' in row ? campaignStatus(row, now, product?.stock) : row.active ? 'Đang bán' : 'Ngừng bán';
                  const ended = state === 'Đã kết thúc';
                  const enabled = 'quota' in row ? row.enabled : row.active;
                  const toggleLabel = 'quota' in row ? (enabled ? 'Tạm dừng' : 'Bật lại') : (enabled ? 'Ngừng bán' : 'Mở bán');
                  return <tr key={row.id} className="hover:bg-surface-subtle/50">
                    <td className="max-w-64 break-words px-4 py-4 font-semibold">
                      {row.name}
                      <p className="mt-1 text-xs font-normal leading-relaxed text-ink-muted">{'quota' in row ? product?.name : row.tagline}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 font-semibold tabular-nums">
                      {formatCurrency('quota' in row ? row.salePrice : row.comboPrice)}
                      <p className="text-xs font-normal text-ink-muted line-through">{formatCurrency('quota' in row ? product?.regularPrice ?? product?.price ?? 0 : row.originalTotal)}</p>
                    </td>
                    {'quota' in row ? <>
                      <td className="whitespace-nowrap px-4 py-4 text-xs leading-5 tabular-nums">{shopDateLabel(row.startsAt)}<br />{shopDateLabel(row.endsAt)}</td>
                      <td className="whitespace-nowrap px-4 py-4 text-xs tabular-nums">{row.sold} / {row.quota}
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{
                              width: `${Math.min(100, Math.max(0, row.quota > 0 ? (100 * row.sold) / row.quota : 0))}%`,
                            }}
                          />
                        </div>
                      </td>
                    </> : <td className="max-w-72 px-4 py-4 text-xs leading-5">{serviceNames.get(row.serviceId)}<br />{product?.name}</td>}
                    <td className="whitespace-nowrap px-3 py-4 text-center">
                      <StatusBadge withDot tone={tones[state]}>{state}</StatusBadge>
                    </td>
                    <td className="px-3 py-4 text-center text-ink-muted">
                      {ended ? '—' : (
                        <Switch
                          checked={enabled}
                          disabled={save.isPending}
                          className="align-middle"
                          aria-label={`Kích hoạt ${row.name}`}
                          title={`${toggleLabel} ${row.name}`}
                          onCheckedChange={checked => save.mutate({
                            id: row.id,
                            values: 'quota' in row ? { ...row, enabled: checked } : { ...row, active: checked },
                          })}
                        />
                      )}
                    </td>
                    <td className="px-3 py-4 text-center text-ink-muted">
                      {ended ? '—' : (
                        <button type="button" disabled={save.isPending} onClick={() => setEditor({ item: row })}
                          aria-label={`Sửa ${row.name}`} title={`Sửa ${row.name}`}
                          className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-surface-border bg-white align-middle text-ink-body hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50">
                          <Edit2 className="size-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>}
      </section>
      <Dialog open={!!editor} onOpenChange={open => { if (!open && !save.isPending) setEditor(null); }}>
        {editor && <PromotionForm flash={flash} productId={productId} item={editor.item}
          products={products.data ?? []} services={services.data ?? []} pending={save.isPending}
          close={() => setEditor(null)} save={values => save.mutate({ id: editor.item?.id, values })} />}
      </Dialog>
    </div>
  );
}
