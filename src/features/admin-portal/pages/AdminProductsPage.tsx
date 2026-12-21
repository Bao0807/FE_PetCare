import { useEffect, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Minus, Pencil, Plus, Search, Trash2, Zap } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { Badge, Button, Card, Input, Modal, SeoHead, Skeleton } from '@common/components';
import type { PetType, Product, ProductCategory, ProductUpsertPayload } from '@common/types';
import { cn, formatCurrency } from '@common/utils';
import { adminService } from '@services/admin.service';

const PRODUCT_CATEGORIES: Array<{ value: ProductCategory; label: string }> = [
  { value: 'FOOD', label: 'Thức ăn' },
  { value: 'ACCESSORY', label: 'Phụ kiện' },
  { value: 'HYGIENE', label: 'Vệ sinh' },
  { value: 'HEALTH', label: 'Sức khỏe' },
  { value: 'TOY', label: 'Đồ chơi' },
];

const PRESET_PRODUCT_IMAGES = [
  { label: 'Hạt Royal Canin (Chó)', url: '/images/prod-kibble-dog.webp' },
  { label: 'Pate King Pet', url: '/images/prod-pate-kingpet.webp' },
  { label: 'Sữa tắm thảo dược SOS', url: '/images/prod-shampoo-sos.webp' },
  { label: 'Cát mèo Cature', url: '/images/prod-cat-litter.webp' },
  { label: 'Bánh thưởng răng miệng', url: '/images/prod-dental-chew.webp' },
  { label: 'Lược chải lông Petkit', url: '/images/prod-brush-petkit.webp' },
  { label: 'Balo vận chuyển mèo', url: '/images/prod-cat-carrier.webp' },
  { label: 'Súp thưởng mèo', url: '/images/prod-cat-treat.webp' },
  { label: 'Đồ chơi chó', url: '/images/prod-dog-toy.webp' },
];

const productSchema = z
  .object({
    sku: z.string().trim().min(3, 'Mã SKU tối thiểu 3 ký tự'),
    name: z.string().trim().min(4, 'Tên sản phẩm tối thiểu 4 ký tự'),
    brand: z.string().trim().min(2, 'Vui lòng nhập thương hiệu'),
    category: z.enum(['FOOD', 'ACCESSORY', 'HYGIENE', 'HEALTH', 'TOY']),
    petType: z.enum(['DOG', 'CAT', 'ALL']),
    price: z.coerce
      .number({ invalid_type_error: 'Giá bán không hợp lệ' })
      .int('Giá bán phải là số nguyên')
      .min(1000, 'Giá bán phải >= 1.000₫'),
    originalPrice: z.preprocess(
      (val) => (val === '' || val === null || val === undefined || Number(val) === 0 ? undefined : Number(val)),
      z
        .number({ invalid_type_error: 'Giá gốc không hợp lệ' })
        .int('Giá gốc phải là số nguyên')
        .min(1000, 'Giá gốc phải >= 1.000₫')
        .optional()
    ),
    stock: z.coerce
      .number({ invalid_type_error: 'Tồn kho không hợp lệ' })
      .int('Tồn kho phải là số nguyên')
      .min(0, 'Tồn kho không được âm'),
    imageUrl: z.string().trim().min(1, 'Vui lòng chọn hoặc nhập URL ảnh'),
    shortDescription: z.string().trim().min(6, 'Nhập mô tả ngắn'),
    description: z.string().trim().min(10, 'Nhập mô tả chi tiết'),
    isFlashSale: z.boolean(),
    flashSaleLimit: z.preprocess(
      (val) => (val === '' || val === null || val === undefined || Number(val) === 0 ? undefined : Number(val)),
      z
        .number({ invalid_type_error: 'Giới hạn suất Flash Sale không hợp lệ' })
        .int('Giới hạn suất Flash Sale phải là số nguyên')
        .min(1, 'Giới hạn suất Flash Sale tối thiểu 1')
        .optional()
    ),
  })
  .superRefine((data, ctx) => {
    if (data.originalPrice !== undefined && data.originalPrice <= data.price) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['originalPrice'],
        message: 'Giá gốc niêm yết phải lớn hơn giá bán (hoặc để 0 / trống)',
      });
    }
  });

type ProductFormValues = z.infer<typeof productSchema>;
type StockFilter = 'ALL' | 'LOW' | 'OUT' | 'FLASH';

export default function AdminProductsPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const initialStockParam = searchParams.get('stock') as StockFilter | null;
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ProductCategory | 'ALL'>('ALL');
  const [stockFilter, setStockFilter] = useState<StockFilter>(
    initialStockParam && ['ALL', 'LOW', 'OUT', 'FLASH'].includes(initialStockParam)
      ? initialStockParam
      : 'ALL'
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  useEffect(() => {
    const paramStock = searchParams.get('stock') as StockFilter | null;
    setStockFilter(
      paramStock && ['ALL', 'LOW', 'OUT', 'FLASH'].includes(paramStock) ? paramStock : 'ALL'
    );
  }, [searchParams]);

  const { data: products = [], isLoading } = useQuery({
    queryKey: ['admin-products'],
    queryFn: () => adminService.getProducts(),
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
  });

  const invalidateCatalog = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin-products'] }),
      queryClient.invalidateQueries({ queryKey: ['products'] }),
      queryClient.invalidateQueries({ queryKey: ['product'] }),
      queryClient.invalidateQueries({ queryKey: ['home-products'] }),
      queryClient.invalidateQueries({ queryKey: ['related-products'] }),
      queryClient.invalidateQueries({ queryKey: ['booking-cross-sell'] }),
    ]);
  };

  const stockMutation = useMutation({
    mutationFn: ({ id, delta }: { id: string; delta: number }) =>
      adminService.adjustProductStock(id, delta),
    onSuccess: async (updated) => {
      await invalidateCatalog();
      toast.success(`Tồn kho "${updated.sku}" hiện còn ${updated.stock}`);
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể cập nhật tồn kho.'),
  });

  const flashMutation = useMutation({
    mutationFn: (id: string) => adminService.toggleProductFlashSale(id),
    onSuccess: async (updated) => {
      await invalidateCatalog();
      toast.success(
        updated.isFlashSale
          ? `Đã bật Flash Sale cho "${updated.name}"`
          : `Đã tắt Flash Sale cho "${updated.name}"`
      );
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể đổi trạng thái Flash Sale.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminService.deleteProduct(id),
    onSuccess: async () => {
      await invalidateCatalog();
      toast.success('Đã xóa sản phẩm khỏi kho và cửa hàng.');
      setDeleteTarget(null);
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể xóa sản phẩm.'),
  });

  const openCreateModal = () => {
    setEditing(null);
    reset({
      sku: `PC-NEW-${String(Date.now()).slice(-3)}`,
      name: '',
      brand: 'Royal Canin',
      category: 'FOOD',
      petType: 'ALL',
      price: 195000,
      originalPrice: 230000,
      stock: 25,
      imageUrl: '/images/prod-kibble-dog.webp',
      shortDescription: '',
      description: '',
      isFlashSale: false,
      flashSaleLimit: undefined,
    });
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditing(product);
    reset({
      sku: product.sku,
      name: product.name,
      brand: product.brand,
      category: product.category,
      petType: product.petType,
      price: product.price,
      originalPrice: product.originalPrice ?? 0,
      stock: product.stock,
      imageUrl: product.imageUrl,
      shortDescription: product.shortDescription,
      description: product.description,
      isFlashSale: Boolean(product.isFlashSale),
      flashSaleLimit: product.flashSaleLimit,
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: ProductFormValues) => {
    try {
      const payload: ProductUpsertPayload = {
        ...values,
        originalPrice: values.originalPrice && values.originalPrice > values.price ? values.originalPrice : undefined,
      };
      if (editing) {
        await adminService.updateProduct(editing.id, payload);
        toast.success(`Đã cập nhật sản phẩm "${payload.name}"`);
      } else {
        await adminService.createProduct(payload);
        toast.success(`Đã thêm sản phẩm "${payload.name}" lên cửa hàng`);
      }
      await invalidateCatalog();
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể lưu thông tin sản phẩm.');
    }
  };

  const summary = useMemo(
    () => ({
      total: products.length,
      low: products.filter((p) => p.stock > 0 && p.stock <= 5).length,
      out: products.filter((p) => p.stock <= 0).length,
      flash: products.filter((p) => p.isFlashSale).length,
    }),
    [products]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
      if (stockFilter === 'LOW' && !(p.stock > 0 && p.stock <= 5)) return false;
      if (stockFilter === 'OUT' && p.stock > 0) return false;
      if (stockFilter === 'FLASH' && !p.isFlashSale) return false;
      if (
        q &&
        !(
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [categoryFilter, products, search, stockFilter]);

  const currentImgUrl = watch('imageUrl');

  return (
    <div className="space-y-5">
      <SeoHead title="Quản trị Kho & Sản phẩm — PetCare Admin" description="Quản trị tồn kho PetCare." noIndex />

      {/* Quick Inventory Metric Filters */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(
          [
            { key: 'ALL', label: 'Tổng sản phẩm', value: summary.total, tone: 'text-ink' },
            { key: 'LOW', label: 'Sắp hết hàng (<= 5)', value: summary.low, tone: 'text-amber-700' },
            { key: 'OUT', label: 'Tạm hết hàng (0)', value: summary.out, tone: 'text-red-600' },
            { key: 'FLASH', label: 'Đang Flash Sale', value: summary.flash, tone: 'text-red-600' },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setStockFilter(item.key)}
            className={cn(
              'rounded-2xl border p-4 text-left transition-colors cursor-pointer bg-white',
              stockFilter === item.key ? 'border-ink ring-1 ring-ink' : 'border-surface-border hover:border-ink'
            )}
          >
            <div className="text-xs font-semibold text-ink-muted">{item.label}</div>
            <div className={cn('mt-1 font-heading text-2xl font-bold', item.tone)}>{item.value}</div>
          </button>
        ))}
      </div>

      {/* Filter & Add Bar */}
      <Card className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 w-4 h-4 text-zinc-400" />
          <Input
            id="admin-products-search"
            name="search"
            aria-label="Tìm sản phẩm theo tên, SKU, thương hiệu"
            placeholder="Tìm theo tên sản phẩm, mã SKU hoặc thương hiệu..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <select
          id="admin-products-category"
          name="category"
          aria-label="Lọc danh mục sản phẩm"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as ProductCategory | 'ALL')}
          className="h-11 rounded-xl border border-surface-strong bg-white px-3 text-sm font-medium text-ink focus:border-ink focus:outline-none"
        >
          <option value="ALL">Tất cả danh mục</option>
          {PRODUCT_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        <Button variant="cta" onClick={openCreateModal} className="shrink-0">
          <Plus className="w-4 h-4" /> Thêm sản phẩm
        </Button>
      </Card>

      {/* Inventory Table */}
      <Card padded={false} className="overflow-hidden">
        {isLoading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-ink-muted">
            Không tìm thấy sản phẩm phù hợp với bộ lọc.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-surface-border bg-surface-subtle text-xs text-ink-muted">
                <tr>
                  <th className="py-3 pl-5 pr-3">Sản phẩm</th>
                  <th className="py-3 px-3">Danh mục</th>
                  <th className="py-3 px-3 text-right">Giá bán</th>
                  <th className="py-3 px-3">Tồn kho</th>
                  <th className="py-3 px-3">Flash Sale</th>
                  <th className="py-3 pl-3 pr-5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-surface-subtle/60 transition-colors">
                    <td className="py-3 pl-5 pr-3">
                      <div className="flex items-center gap-3 min-w-[240px]">
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          width={44}
                          height={44}
                          className="h-11 w-11 rounded-lg border border-surface-border object-cover bg-surface-subtle shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="truncate max-w-[280px] font-semibold text-ink">{p.name}</div>
                          <div className="text-[11px] text-ink-muted font-mono">
                            {p.sku} · {p.brand}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-xs text-ink-body">
                      {PRODUCT_CATEGORIES.find((c) => c.value === p.category)?.label ?? p.category}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="font-heading font-bold text-ink">{formatCurrency(p.price)}</div>
                      {p.originalPrice !== undefined && p.originalPrice > p.price && (
                        <div className="text-[11px] text-ink-muted line-through">
                          {formatCurrency(p.originalPrice)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="inline-flex items-center rounded-lg border border-surface-strong bg-white">
                          <button
                            type="button"
                            onClick={() => stockMutation.mutate({ id: p.id, delta: -1 })}
                            disabled={p.stock <= 0}
                            aria-label={`Giảm tồn kho ${p.sku}`}
                            className="h-7 w-7 inline-flex items-center justify-center text-ink hover:bg-surface-subtle disabled:opacity-40 cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-9 text-center font-mono text-xs font-bold text-ink">{p.stock}</span>
                          <button
                            type="button"
                            onClick={() => stockMutation.mutate({ id: p.id, delta: 5 })}
                            aria-label={`Nhập thêm 5 tồn kho ${p.sku}`}
                            title="Nhập nhanh +5"
                            className="h-7 w-7 inline-flex items-center justify-center text-ink hover:bg-surface-subtle cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        {p.stock <= 0 ? (
                          <Badge variant="danger">Hết hàng</Badge>
                        ) : p.stock <= 5 ? (
                          <Badge variant="warning">Sắp hết</Badge>
                        ) : (
                          <Badge variant="success">Còn hàng</Badge>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => flashMutation.mutate(p.id)}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer',
                          p.isFlashSale
                            ? 'border-red-600 bg-red-600 text-white'
                            : 'border-surface-border bg-white text-ink-muted hover:border-ink hover:text-ink'
                        )}
                      >
                        <Zap className="w-3 h-3" /> {p.isFlashSale ? 'Đang bật' : 'Tắt'}
                      </button>
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Button variant="secondary" size="sm" onClick={() => openEditModal(p)}>
                          <Pencil className="w-3.5 h-3.5" /> Sửa
                        </Button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          aria-label={`Xóa sản phẩm ${p.name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-surface-strong text-ink-muted hover:border-red-600 hover:text-red-600 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Create / Edit Product Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Chỉnh sửa sản phẩm (${editing.sku})` : 'Thêm sản phẩm mới vào kho'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Mã SKU *" {...register('sku')} error={errors.sku?.message} />
            <Input label="Thương hiệu *" {...register('brand')} error={errors.brand?.message} />
          </div>
          <Input label="Tên sản phẩm *" {...register('name')} error={errors.name?.message} />

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-ink">Danh mục</label>
              <select
                {...register('category')}
                className="h-11 w-full rounded-xl border border-surface-strong bg-white px-3 text-sm text-ink focus:border-ink focus:outline-none"
              >
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-ink">Đối tượng</label>
              <select
                {...register('petType')}
                className="h-11 w-full rounded-xl border border-surface-strong bg-white px-3 text-sm text-ink focus:border-ink focus:outline-none"
              >
                {(['ALL', 'DOG', 'CAT'] as PetType[]).map((t) => (
                  <option key={t} value={t}>
                    {t === 'ALL' ? 'Chó & Mèo' : t === 'DOG' ? 'Cho Chó' : 'Cho Mèo'}
                  </option>
                ))}
              </select>
            </div>
            <Input label="Số lượng tồn kho *" type="number" {...register('stock')} error={errors.stock?.message} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Giá bán (VNĐ) *" type="number" {...register('price')} error={errors.price?.message} />
            <Input
              label="Giá gốc niêm yết (VNĐ)"
              type="number"
              helperText="Để 0 nếu không giảm giá"
              {...register('originalPrice')}
              error={errors.originalPrice?.message}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 items-end">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-ink">Chọn nhanh ảnh studio có sẵn</label>
              <select
                value={PRESET_PRODUCT_IMAGES.some((i) => i.url === currentImgUrl) ? currentImgUrl : ''}
                onChange={(e) => {
                  if (e.target.value) setValue('imageUrl', e.target.value, { shouldValidate: true });
                }}
                className="h-11 w-full rounded-xl border border-surface-strong bg-white px-3 text-sm text-ink focus:border-ink focus:outline-none"
              >
                <option value="">-- Hoặc nhập URL bên cạnh --</option>
                {PRESET_PRODUCT_IMAGES.map((img) => (
                  <option key={img.url} value={img.url}>
                    {img.label}
                  </option>
                ))}
              </select>
            </div>
            <Input label="Đường dẫn ảnh *" {...register('imageUrl')} error={errors.imageUrl?.message} />
          </div>

          <Input label="Mô tả ngắn *" {...register('shortDescription')} error={errors.shortDescription?.message} />
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-ink">Mô tả chi tiết *</label>
            <textarea
              rows={3}
              {...register('description')}
              className="w-full rounded-xl border border-surface-strong bg-white px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:outline-none"
            />
            {errors.description && <p className="text-xs font-medium text-red-600">{errors.description.message}</p>}
          </div>

          <div className="space-y-3">
            <label className="inline-flex items-center gap-2 text-sm font-medium text-ink cursor-pointer">
              <input type="checkbox" {...register('isFlashSale')} className="h-4 w-4 accent-red-600" />
              <span>Hiển thị nhãn Flash Sale (đỏ) ngoài cửa hàng</span>
            </label>
            {watch('isFlashSale') && (
              <Input
                label="Giới hạn tổng suất Flash Sale"
                type="number"
                helperText={
                  editing?.flashSaleSold
                    ? `Đã bán ${editing.flashSaleSold} suất — giới hạn nên lớn hơn hoặc bằng số đã bán`
                    : 'Để trống nếu dùng hạn mức mặc định theo tồn kho'
                }
                {...register('flashSaleLimit')}
                error={errors.flashSaleLimit?.message}
              />
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-surface-border pt-4">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="cta" isLoading={isSubmitting}>
              {editing ? 'Lưu thay đổi' : 'Thêm sản phẩm'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirm Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Xác nhận xóa sản phẩm"
        maxWidthClass="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm text-ink-body">
              Bạn có chắc muốn xóa <strong className="text-ink">{deleteTarget.name}</strong> ({deleteTarget.sku}) khỏi hệ thống? Sản phẩm sẽ ẩn ngay lập tức khỏi cửa hàng.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
                Hủy
              </Button>
              <Button
                variant="danger"
                isLoading={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(deleteTarget.id)}
              >
                Xóa sản phẩm
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
