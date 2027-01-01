'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@common/components';
import type { PetService, Product } from '@common/types';
import { formatCurrency } from '@common/utils';
import { DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../components/ui';
import { shopTime, type Campaign, type Combo } from './promotion';

type Props = {
  flash: boolean;
  item?: Campaign | Combo;
  productId: string;
  products: Product[];
  services: PetService[];
  pending: boolean;
  close: () => void;
  save: (input: object) => void;
};
const field = 'mt-1.5 block w-full min-w-0 h-10 rounded-lg border border-surface-border bg-white px-3 text-sm font-normal text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/15';

export function PromotionForm({ flash, item, productId, products, services, pending, close, save }: Props) {
  const sale = item && 'quota' in item ? item : undefined;
  const combo = item && 'comboPrice' in item ? item : undefined;
  const [product, setProduct] = useState(item?.productId ?? productId);
  const [service, setService] = useState(combo?.serviceId ?? '');
  const [price, setPrice] = useState(String(sale?.salePrice ?? combo?.comboPrice ?? ''));
  const [now] = useState(Date.now);
  const selected = products.find(p => p.id === product);
  const regular = (selected?.regularPrice ?? selected?.price ?? 0) + (services.find(s => s.id === service)?.price ?? 0);
  const savings = regular - Number(price);
  const title = flash ? 'Flash Sale' : 'combo';

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name')).trim();
    const enabled = data.has('enabled');
    const common = { productId: product, name };
    if (flash) {
      save({ ...common, salePrice: Number(price), enabled, quota: Number(data.get('quota')),
        startsAt: data.get('startsAt') + ':00+07:00', endsAt: data.get('endsAt') + ':00+07:00' });
    } else {
      save({ ...common, serviceId: service, comboPrice: Number(price), active: enabled, tagline: data.get('tagline') });
    }
  }

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{item ? 'Chỉnh sửa ' : 'Tạo '}{title}</DialogTitle>
        <DialogDescription>{flash ? 'Giờ Việt Nam (UTC+7). Khi hết giờ hoặc hết suất, sản phẩm trở về giá thường.'
          : 'Chọn một dịch vụ và một sản phẩm. Hệ thống sẽ áp dụng mức giảm có lợi hơn giữa combo và mua kèm.'}</DialogDescription>
      </DialogHeader>
      <form id="promotion-form" onSubmit={submit} className="space-y-4 overflow-y-auto px-6 py-5 text-xs font-semibold text-ink-body">
        <label className="block">Tên {title}
          <input required name="name" maxLength={flash ? 160 : 250} defaultValue={item?.name} className={field} />
        </label>
        <label className="block">Sản phẩm
          <select required disabled={!!sale} value={product} onChange={e => setProduct(e.target.value)} className={field}>
            <option value="">Chọn sản phẩm</option>
            {products.map(p => <option key={p.id} value={p.id}>{p.name} · {p.sku}</option>)}
          </select>
        </label>
        {!flash && <>
          <label className="block">Dịch vụ
            <select required value={service} onChange={e => setService(e.target.value)} className={field}>
              <option value="">Chọn dịch vụ</option>
              {services.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="block">Mô tả ngắn
            <input name="tagline" required maxLength={400} defaultValue={combo?.tagline} className={field} />
          </label>
        </>}
        <div className="grid grid-cols-2 items-end gap-3">
          <label>Giá {title} (đ)
            <input required name="price" type="number" min="1" step="1" value={price} onChange={e => setPrice(e.target.value)} className={field} />
          </label>
          <div className="rounded-lg bg-surface-subtle p-3 text-ink-muted" aria-live="polite">
            {flash ? 'Giá thường' : 'Tổng mua lẻ'} · {formatCurrency(regular)}
            {selected && flash && <p>Tồn kho · {selected.stock}</p>}
            {regular > 0 && price && <p className={savings > 0 ? 'text-emerald-700' : 'text-red-700'}>
              {savings > 0 ? 'Tiết kiệm ' + formatCurrency(savings) : 'Giá ưu đãi phải thấp hơn giá thường'}
            </p>}
          </div>
        </div>
        {flash && <div className="grid grid-cols-2 gap-3">
          <label>Bắt đầu<input type="datetime-local" name="startsAt" required defaultValue={shopTime(sale?.startsAt ?? now)} className={field} /></label>
          <label>Kết thúc<input type="datetime-local" name="endsAt" required defaultValue={shopTime(sale?.endsAt ?? now + 6 * 3600000)} className={field} /></label>
          <label className="col-span-2">Tổng số suất<input name="quota" type="number" required min={Math.max(1, sale?.sold ?? 0)} defaultValue={sale?.quota ?? 10} className={field} /></label>
        </div>}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="enabled" defaultChecked={sale?.enabled ?? combo?.active ?? true} className="size-4 accent-primary" />
          {flash ? 'Kích hoạt theo lịch' : 'Mở bán combo'}
        </label>
      </form>
      <DialogFooter>
        <Button variant="secondary" disabled={pending} onClick={close}>Hủy</Button>
        <Button form="promotion-form" type="submit" isLoading={pending}>Lưu {title}</Button>
      </DialogFooter>
    </DialogContent>
  );
}
