import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import {
  AlertTriangle,
  Edit2,
  Flame,
  Minus,
  Package,
  PackageX,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@common/components';
import type { PetType, Product, ProductCategory, ProductUpsertPayload } from '@common/types';
import { formatCurrency, matchesVietnameseQuery, resolveImageUrl } from '@common/utils';
import { adminService } from '@services/admin.service';
import { R2ImageUploader, type ImagePresetOption } from '../components/R2ImageUploader';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  DataTable,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorState,
  QuickFilterCards,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  TableSkeleton,
  type DashboardColumnDef,
  type QuickFilterCardItem,
} from '../components/ui';

type QuickProductFilter = 'all' | 'low_stock' | 'out_of_stock' | 'flash_sale';

const PRODUCT_CATEGORY_LABELS: Record<ProductCategory, string> = {
  FOOD: 'Thức ăn dinh dưỡng',
  ACCESSORY: 'Phụ kiện',
  HYGIENE: 'Vệ sinh & Chăm sóc',
  HEALTH: 'Sức khỏe',
  TOY: 'Đồ chơi',
};

const PRODUCT_IMAGE_PRESETS: ImagePresetOption[] = [
  { label: 'Hạt chó', url: '/images/prod-kibble-dog.webp' },
  { label: 'Pate KingPet', url: '/images/prod-pate-kingpet.webp' },
  { label: 'Sữa tắm SOS', url: '/images/prod-shampoo-sos.webp' },
  { label: 'Lược chải', url: '/images/prod-brush-petkit.webp' },
  { label: 'Bánh răng', url: '/images/prod-dental-chew.webp' },
  { label: 'Cát mèo', url: '/images/prod-cat-litter.webp' },
  { label: 'Snack mèo', url: '/images/prod-cat-treat.webp' },
  { label: 'Balo vận chuyển', url: '/images/prod-cat-carrier.webp' },
];

const optionalPositiveInt = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? undefined : Number(v)),
  z.number().finite().positive('Phải lớn hơn 0').optional()
);

const productFormSchema = z.object({
  sku: z.string().trim().min(2, 'Nhập mã SKU tối thiểu 2 ký tự'),
  name: z.string().trim().min(3, 'Nhập tên sản phẩm tối thiểu 3 ký tự'),
  brand: z.string().trim().min(2, 'Nhập thương hiệu'),
  category: z.enum(['FOOD', 'ACCESSORY', 'HYGIENE', 'HEALTH', 'TOY']),
  petType: z.enum(['DOG', 'CAT', 'ALL']),
  price: z.coerce.number().min(1000, 'Giá bán tối thiểu 1.000đ'),
  originalPrice: optionalPositiveInt,
  stock: z.coerce.number().int('Số lượng tồn phải là số nguyên').min(0, 'Không thể âm'),
  imageUrl: z.string().trim().min(1, 'Vui lòng chọn hoặc tải ảnh sản phẩm'),
  imageObjectKey: z.string().nullable().optional(),
  shortDescription: z.string().trim().min(5, 'Nhập mô tả ngắn tối thiểu 5 ký tự'),
  description: z.string().trim().min(10, 'Nhập mô tả chi tiết tối thiểu 10 ký tự'),
  isFlashSale: z.boolean(),
  flashSaleLimit: optionalPositiveInt,
});

type ProductFormValues = z.infer<typeof productFormSchema>;

export default function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const initialQuick = (searchParams.get('filter') as QuickProductFilter) || 'all';
  const initialCat = searchParams.get('category') as ProductCategory | null;
  const [quickFilter, setQuickFilter] = useState<QuickProductFilter>(
    ['all', 'low_stock', 'out_of_stock', 'flash_sale'].includes(initialQuick) ? initialQuick : 'all'
  );
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '');
  const [categoryFilter, setCategoryFilter] = useState<ProductCategory | 'ALL'>(
    initialCat && initialCat in PRODUCT_CATEGORY_LABELS ? initialCat : 'ALL'
  );
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [isImageUploading, setIsImageUploading] = useState(false);

  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null) setSearch(q);
    const f = searchParams.get('filter') as QuickProductFilter | null;
    if (f && ['all', 'low_stock', 'out_of_stock', 'flash_sale'].includes(f)) {
      setQuickFilter(f);
    }
    const cat = searchParams.get('category') as ProductCategory | null;
    if (cat && cat in PRODUCT_CATEGORY_LABELS) {
      setCategoryFilter(cat);
    }
  }, [searchParams]);

  const productsQuery = useQuery({
    queryKey: ['admin-products'],
    queryFn: () => adminService.getProducts(),
  });

  const products = productsQuery.data ?? [];

  const counts = useMemo(
    () => ({
      all: products.length,
      low_stock: products.filter((p) => p.stock > 0 && p.stock <= 15).length,
      out_of_stock: products.filter((p) => p.stock <= 0).length,
      flash_sale: products.filter((p) => Boolean(p.isFlashSale)).length,
    }),
    [products]
  );

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (quickFilter === 'low_stock' && !(p.stock > 0 && p.stock <= 15)) return false;
      if (quickFilter === 'out_of_stock' && p.stock > 0) return false;
      if (quickFilter === 'flash_sale' && !p.isFlashSale) return false;
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
      if (search.trim()) {
        return matchesVietnameseQuery(`${p.name} ${p.sku} ${p.brand}`, search);
      }
      return true;
    });
  }, [products, quickFilter, categoryFilter, search]);

  const invalidateCatalog = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-products'] });
    void queryClient.invalidateQueries({ queryKey: ['products'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-analytics'] });
    void queryClient.invalidateQueries({ queryKey: ['service-cross-sell'] });
    void queryClient.invalidateQueries({ queryKey: ['booking-cross-sell'] });
  };

  const stockMutation = useMutation({
    mutationFn: ({ id, delta }: { id: string; delta: number }) =>
      adminService.adjustProductStock(id, delta),
    onSuccess: () => invalidateCatalog(),
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Lỗi cập nhật tồn kho.'),
  });

  const flashSaleMutation = useMutation({
    mutationFn: (id: string) => adminService.toggleProductFlashSale(id),
    onSuccess: (updated) => {
      toast.success(
        updated.isFlashSale
          ? `Đã bật Flash Sale cho "${updated.name}".`
          : `Đã tắt Flash Sale cho "${updated.name}".`
      );
      invalidateCatalog();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể đổi Flash Sale.'),
  });

  const saveMutation = useMutation({
    mutationFn: ({ id, payload }: { id?: string; payload: ProductUpsertPayload }) =>
      id ? adminService.updateProduct(id, payload) : adminService.createProduct(payload),
    onSuccess: (_, vars) => {
      toast.success(vars.id ? 'Đã cập nhật sản phẩm.' : 'Đã thêm sản phẩm mới.');
      setDialogOpen(false);
      setEditingProduct(null);
      invalidateCatalog();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể lưu sản phẩm.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminService.deleteProduct(id),
    onSuccess: () => {
      toast.success('Đã xóa sản phẩm.');
      setDeletingProduct(null);
      invalidateCatalog();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể xóa sản phẩm.'),
  });

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      sku: '',
      name: '',
      brand: '',
      category: 'FOOD',
      petType: 'DOG',
      price: 150000,
      originalPrice: undefined,
      stock: 20,
      imageUrl: '/images/prod-kibble-dog.webp',
      imageObjectKey: null,
      shortDescription: '',
      description: '',
      isFlashSale: false,
      flashSaleLimit: undefined,
    },
  });

  const openCreateDialog = () => {
    setEditingProduct(null);
    form.reset({
      sku: '',
      name: '',
      brand: '',
      category: 'FOOD',
      petType: 'DOG',
      price: 150000,
      originalPrice: undefined,
      stock: 20,
      imageUrl: '/images/prod-kibble-dog.webp',
      imageObjectKey: null,
      shortDescription: '',
      description: '',
      isFlashSale: false,
      flashSaleLimit: undefined,
    });
    setDialogOpen(true);
  };

  const openEditDialog = (prod: Product) => {
    setEditingProduct(prod);
    form.reset({
      sku: prod.sku,
      name: prod.name,
      brand: prod.brand,
      category: prod.category,
      petType: prod.petType,
      price: prod.price,
      originalPrice: prod.originalPrice,
      stock: prod.stock,
      imageUrl: prod.imageUrl,
      imageObjectKey: prod.imageObjectKey ?? null,
      shortDescription: prod.shortDescription,
      description: prod.description,
      isFlashSale: Boolean(prod.isFlashSale),
      flashSaleLimit: prod.flashSaleLimit,
    });
    setDialogOpen(true);
  };

  const handleQuickFilterClick = (val: QuickProductFilter) => {
    setQuickFilter(val);
    const next = new URLSearchParams(searchParams);
    if (val === 'all') next.delete('filter');
    else next.set('filter', val);
    setSearchParams(next, { replace: true });
  };

  const columns: DashboardColumnDef<Product>[] = [
    {
      accessorKey: 'name',
      header: 'Sản phẩm',
      meta: { className: 'w-[33%]' },
      cell: ({ row }) => {
        const p = row.original;
        return (
          <div className="flex items-center gap-3 min-w-[240px]">
            <img
              src={resolveImageUrl(p.imageObjectKey || p.imageUrl)}
              alt=""
              aria-hidden="true"
              className="h-10 w-10 shrink-0 rounded-lg border border-surface-border object-cover bg-surface-subtle"
            />
            <div className="min-w-0">
              <p className="font-medium leading-snug text-ink">{p.name}</p>
              <p className="text-xs text-ink-muted font-mono">
                {p.sku} · {p.brand}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: 'category',
      header: 'Phân loại',
      meta: { className: 'w-[16%]' },
      cell: ({ row }) => (
        <div className="text-xs text-ink-body space-y-0.5 whitespace-nowrap">
          <p>{PRODUCT_CATEGORY_LABELS[row.original.category]}</p>
          <p className="text-ink-muted">
            {row.original.petType === 'DOG'
              ? 'Chó'
              : row.original.petType === 'CAT'
                ? 'Mèo'
                : 'Chó & Mèo'}
          </p>
        </div>
      ),
    },
    {
      accessorKey: 'price',
      header: 'Giá bán',
      meta: { align: 'right', className: 'w-[12%]' },
      cell: ({ row }) => (
        <div className="text-right tabular-nums whitespace-nowrap">
          <p className="font-semibold text-ink">{formatCurrency(row.original.price)}</p>
          {row.original.originalPrice && row.original.originalPrice > row.original.price && (
            <p className="text-xs text-ink-subtle line-through">
              {formatCurrency(row.original.originalPrice)}
            </p>
          )}
        </div>
      ),
    },
    {
      accessorKey: 'stock',
      header: 'Tồn kho',
      meta: { align: 'center', className: 'w-[16%]' },
      cell: ({ row }) => {
        const p = row.original;
        return (
          <div className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
            <button
              type="button"
              aria-label={`Giảm 1 tồn kho ${p.name}`}
              disabled={p.stock <= 0 || stockMutation.isPending}
              onClick={() => stockMutation.mutate({ id: p.id, delta: -1 })}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-surface-border bg-white text-ink hover:bg-surface-subtle disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer"
            >
              <Minus className="h-3 w-3" aria-hidden="true" />
            </button>
            {p.stock <= 0 ? (
              <span
                title="Hết hàng"
                className="min-w-[44px] text-center text-xs font-semibold text-rose-600 tabular-nums"
              >
                Hết
              </span>
            ) : p.stock <= 15 ? (
              <span
                title="Sắp hết hàng (<= 15)"
                className="min-w-[44px] text-center text-sm font-semibold text-amber-700 tabular-nums"
              >
                {p.stock}
              </span>
            ) : (
              <span className="min-w-[44px] text-center text-sm font-semibold text-ink tabular-nums">
                {p.stock}
              </span>
            )}
            <button
              type="button"
              aria-label={`Nhập thêm 5 tồn kho ${p.name}`}
              disabled={stockMutation.isPending}
              onClick={() => stockMutation.mutate({ id: p.id, delta: 5 })}
              className="inline-flex h-7 px-2 items-center justify-center rounded-md border border-surface-border bg-white text-xs font-medium text-ink hover:bg-surface-subtle disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer"
            >
              +5
            </button>
          </div>
        );
      },
    },
    {
      accessorKey: 'isFlashSale',
      header: 'Flash Sale',
      meta: { align: 'center', className: 'w-[13%]' },
      cell: ({ row }) => {
        const p = row.original;
        return (
          <div className="inline-flex items-center justify-center gap-2 whitespace-nowrap">
            <Switch
              checked={Boolean(p.isFlashSale)}
              disabled={flashSaleMutation.isPending}
              onCheckedChange={() => flashSaleMutation.mutate(p.id)}
              aria-label={`Bật hoặc tắt Flash Sale cho ${p.name}`}
            />
            <span className="w-9 text-left text-xs font-medium text-ink-muted tabular-nums">
              {p.isFlashSale && p.flashSaleLimit
                ? `${p.flashSaleSold ?? 0}/${p.flashSaleLimit}`
                : '—'}
            </span>
          </div>
        );
      },
    },
    {
      id: 'actions',
      header: 'Thao tác',
      enableSorting: false,
      meta: { align: 'center', className: 'w-[10%]' },
      cell: ({ row }) => (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openEditDialog(row.original)}
            aria-label={`Chỉnh sửa ${row.original.name}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-surface-border bg-white text-ink-body hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer"
          >
            <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setDeletingProduct(row.original)}
            aria-label={`Xóa ${row.original.name}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-surface-border bg-white text-red-700 hover:border-red-300 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ),
    },
  ];

  const isFlashSaleWatched = form.watch('isFlashSale');

  const quickFilterItems: QuickFilterCardItem<QuickProductFilter>[] = [
    { key: 'all', label: 'Tất cả sản phẩm', count: counts.all, icon: Package },
    {
      key: 'low_stock',
      label: 'Sắp hết (<= 15)',
      count: counts.low_stock,
      icon: AlertTriangle,
      iconClassName: 'text-amber-600',
    },
    {
      key: 'out_of_stock',
      label: 'Hết hàng (0)',
      count: counts.out_of_stock,
      icon: PackageX,
      iconClassName: 'text-rose-600',
    },
    {
      key: 'flash_sale',
      label: 'Đang Flash Sale',
      count: counts.flash_sale,
      icon: Flame,
      iconClassName: 'text-orange-600',
    },
  ];

  return (
    <div className="space-y-5">
      <QuickFilterCards
        items={quickFilterItems}
        activeKey={quickFilter}
        onSelect={handleQuickFilterClick}
        ariaLabel="Lọc nhanh tồn kho và khuyến mãi"
      />

      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-surface-border bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên sản phẩm, SKU, hãng..."
              aria-label="Tìm kiếm sản phẩm"
              className="h-9 w-full rounded-lg border border-surface-border bg-white pl-9 pr-3 text-sm text-ink placeholder:text-ink-subtle focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="w-full sm:w-56">
            <Select
              value={categoryFilter}
              onValueChange={(v) => {
                const nextCat = v as ProductCategory | 'ALL';
                setCategoryFilter(nextCat);
                const next = new URLSearchParams(searchParams);
                if (nextCat === 'ALL') next.delete('category');
                else next.set('category', nextCat);
                setSearchParams(next, { replace: true });
              }}
            >
              <SelectTrigger aria-label="Lọc danh mục sản phẩm">
                <SelectValue placeholder="Tất cả danh mục" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Tất cả danh mục</SelectItem>
                {(Object.keys(PRODUCT_CATEGORY_LABELS) as ProductCategory[]).map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {PRODUCT_CATEGORY_LABELS[cat]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <Button
          variant="cta"
          size="sm"
          onClick={openCreateDialog}
          className="h-9 min-h-9 rounded-lg px-4 text-xs"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Thêm sản phẩm
        </Button>
      </div>

      {/* DataTable */}
      {productsQuery.isError ? (
        <ErrorState
          title="Không thể tải danh mục sản phẩm"
          message={
            productsQuery.error instanceof Error
              ? productsQuery.error.message
              : 'Lỗi kết nối máy chủ.'
          }
          onRetry={() => void productsQuery.refetch()}
        />
      ) : productsQuery.isLoading ? (
        <TableSkeleton rows={8} />
      ) : (
        <DataTable
          data={filteredProducts}
          columns={columns}
          caption="Danh sách sản phẩm và tồn kho PetCare"
          tableClassName="min-w-[980px]"
          getRowId={(p) => p.id}
          emptyState={
            <EmptyState
              title="Chưa có sản phẩm phù hợp"
              description="Thử xóa bộ lọc tìm kiếm hoặc thêm sản phẩm mới vào kho."
            />
          }
        />
      )}

      {/* Upsert Product Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingProduct ? `Chỉnh sửa: ${editingProduct.name}` : 'Thêm sản phẩm mới'}
            </DialogTitle>
            <DialogDescription>
              Cập nhật giá bán, tồn kho, Flash Sale và hình ảnh R2 đồng bộ ngay lên cửa hàng.
            </DialogDescription>
          </DialogHeader>

          <form
            id="product-upsert-form"
            onSubmit={form.handleSubmit((values) => {
              const payload: ProductUpsertPayload = {
                sku: values.sku.trim().toUpperCase(),
                name: values.name.trim(),
                brand: values.brand.trim(),
                category: values.category,
                petType: values.petType as PetType,
                price: values.price,
                originalPrice: values.originalPrice,
                stock: values.stock,
                imageUrl: values.imageUrl,
                imageObjectKey: values.imageObjectKey ?? null,
                shortDescription: values.shortDescription.trim(),
                description: values.description.trim(),
                isFlashSale: values.isFlashSale,
                flashSaleLimit: values.isFlashSale ? values.flashSaleLimit : undefined,
              };
              saveMutation.mutate({ id: editingProduct?.id, payload });
            })}
            className="flex-1 overflow-y-auto px-6 py-5 space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="prod-sku" className="text-xs font-semibold text-ink-body">
                  Mã SKU *
                </label>
                <input
                  id="prod-sku"
                  {...form.register('sku')}
                  placeholder="VD: PC-FOOD-001"
                  className="h-9 w-full rounded-lg border border-surface-border px-3 font-mono text-sm uppercase focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                {form.formState.errors.sku && (
                  <p className="text-xs text-red-600">{form.formState.errors.sku.message}</p>
                )}
              </div>

              <div className="space-y-1">
                <label htmlFor="prod-brand" className="text-xs font-semibold text-ink-body">
                  Thương hiệu *
                </label>
                <input
                  id="prod-brand"
                  {...form.register('brand')}
                  placeholder="Royal Canin, Petkit..."
                  className="h-9 w-full rounded-lg border border-surface-border px-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                {form.formState.errors.brand && (
                  <p className="text-xs text-red-600">{form.formState.errors.brand.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="prod-name" className="text-xs font-semibold text-ink-body">
                Tên sản phẩm *
              </label>
              <input
                id="prod-name"
                {...form.register('name')}
                className="h-9 w-full rounded-lg border border-surface-border px-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              {form.formState.errors.name && (
                <p className="text-xs text-red-600">{form.formState.errors.name.message}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <span className="text-xs font-semibold text-ink-body">Danh mục</span>
                <Controller
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger aria-label="Chọn danh mục sản phẩm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.keys(PRODUCT_CATEGORY_LABELS) as ProductCategory[]).map((cat) => (
                          <SelectItem key={cat} value={cat}>
                            {PRODUCT_CATEGORY_LABELS[cat]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <div className="space-y-1">
                <span className="text-xs font-semibold text-ink-body">Dành cho</span>
                <Controller
                  control={form.control}
                  name="petType"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger aria-label="Chọn loại thú cưng">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="DOG">Chó</SelectItem>
                        <SelectItem value="CAT">Mèo</SelectItem>
                        <SelectItem value="ALL">Chó &amp; Mèo</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1">
                <label htmlFor="prod-price" className="text-xs font-semibold text-ink-body">
                  Giá bán (đ) *
                </label>
                <input
                  id="prod-price"
                  type="number"
                  {...form.register('price')}
                  className="h-9 w-full rounded-lg border border-surface-border px-3 text-sm tabular-nums focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                {form.formState.errors.price && (
                  <p className="text-xs text-red-600">{form.formState.errors.price.message}</p>
                )}
              </div>

              <div className="space-y-1">
                <label htmlFor="prod-orig" className="text-xs font-semibold text-ink-body">
                  Giá niêm yết cũ
                </label>
                <input
                  id="prod-orig"
                  type="number"
                  {...form.register('originalPrice')}
                  placeholder="Tùy chọn"
                  className="h-9 w-full rounded-lg border border-surface-border px-3 text-sm tabular-nums focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                {form.formState.errors.originalPrice && (
                  <p className="text-xs text-red-600">
                    {form.formState.errors.originalPrice.message}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label htmlFor="prod-stock" className="text-xs font-semibold text-ink-body">
                  Tồn kho *
                </label>
                <input
                  id="prod-stock"
                  type="number"
                  {...form.register('stock')}
                  className="h-9 w-full rounded-lg border border-surface-border px-3 text-sm tabular-nums focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                {form.formState.errors.stock && (
                  <p className="text-xs text-red-600">{form.formState.errors.stock.message}</p>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-3 rounded-xl border border-surface-border bg-surface-subtle/50 p-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <Controller
                  control={form.control}
                  name="isFlashSale"
                  render={({ field }) => (
                    <Switch
                      id="prod-flash-sale"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  )}
                />
                <label htmlFor="prod-flash-sale" className="text-sm font-medium text-ink cursor-pointer">
                  Kích hoạt Flash Sale giới hạn suất
                </label>
              </div>
              {isFlashSaleWatched && (
                <div className="flex items-center gap-2">
                  <label htmlFor="prod-flash-limit" className="text-xs font-medium text-ink-muted">
                    Giới hạn suất:
                  </label>
                  <input
                    id="prod-flash-limit"
                    type="number"
                    {...form.register('flashSaleLimit')}
                    placeholder="VD: 30"
                    className="h-8 w-24 rounded-lg border border-surface-border bg-white px-2.5 text-sm tabular-nums focus:border-primary focus:outline-none"
                  />
                </div>
              )}
            </div>

            <R2ImageUploader
              folder="products"
              value={form.watch('imageUrl')}
              imageObjectKey={form.watch('imageObjectKey')}
              presets={PRODUCT_IMAGE_PRESETS}
              onUploadingChange={setIsImageUploading}
              error={form.formState.errors.imageUrl?.message}
              onChange={({ imageUrl, imageObjectKey }) => {
                form.setValue('imageUrl', imageUrl, { shouldValidate: true });
                form.setValue('imageObjectKey', imageObjectKey);
              }}
            />

            <div className="space-y-1">
              <label htmlFor="prod-short" className="text-xs font-semibold text-ink-body">
                Mô tả ngắn *
              </label>
              <input
                id="prod-short"
                {...form.register('shortDescription')}
                className="h-9 w-full rounded-lg border border-surface-border px-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              {form.formState.errors.shortDescription && (
                <p className="text-xs text-red-600">
                  {form.formState.errors.shortDescription.message}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label htmlFor="prod-desc" className="text-xs font-semibold text-ink-body">
                Mô tả chi tiết *
              </label>
              <textarea
                id="prod-desc"
                rows={3}
                {...form.register('description')}
                className="w-full rounded-lg border border-surface-border px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              {form.formState.errors.description && (
                <p className="text-xs text-red-600">{form.formState.errors.description.message}</p>
              )}
            </div>
          </form>

          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setDialogOpen(false)}
              className="rounded-lg"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              form="product-upsert-form"
              variant="cta"
              size="sm"
              isLoading={saveMutation.isPending || isImageUploading}
              className="rounded-lg"
            >
              {editingProduct ? 'Lưu thay đổi' : 'Tạo sản phẩm'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog
        open={Boolean(deletingProduct)}
        onOpenChange={(open) => {
          if (!open) setDeletingProduct(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận xóa sản phẩm</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn chắc chắn muốn xóa &ldquo;{deletingProduct?.name}&rdquo; (
              {deletingProduct?.sku})? Thao tác này sẽ gỡ sản phẩm khỏi gian hàng.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy bỏ</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteMutation.isPending}
              onClick={() => deletingProduct && deleteMutation.mutate(deletingProduct.id)}
            >
              Xóa sản phẩm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
