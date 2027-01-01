'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider, Map as GoogleMap, Marker } from '@vis.gl/react-google-maps';
import {
  GeoComponent,
  TooltipComponent,
  type GeoComponentOption,
  type TooltipComponentOption,
} from 'echarts/components';
import { ScatterChart, type ScatterSeriesOption } from 'echarts/charts';
import {
  init as initECharts,
  registerMap,
  use as useECharts,
  type ComposeOption,
  type EChartsType,
} from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { Link } from '@lib/router-compat';
import { ArrowUpRight, MapPin } from 'lucide-react';
import type { AnalyticsFilter, BranchDistributionItem } from '@common/types';
import { cn, formatCurrency } from '@common/utils';
import { vietnamProvincesGeoJson } from '../../data/vietnamProvinces';
import { EmptyState } from '../../components/ui';
import { buildOrdersDrilldownUrl, UNASSIGNED_BRANCH } from '../../utils/drilldown';
import { usePrefersReducedMotion } from '../../utils/useReducedMotion';
import { ChartCard } from '../ChartCard';

useECharts([
  GeoComponent,
  TooltipComponent,
  ScatterChart,
  CanvasRenderer,
]);

type GeoMapOption = ComposeOption<
  GeoComponentOption | TooltipComponentOption | ScatterSeriesOption
>;

let isVietnamRegistered = false;
function ensureVietnamMapRegistered() {
  if (!isVietnamRegistered) {
    registerMap('vietnam', vietnamProvincesGeoJson);
    isVietnamRegistered = true;
  }
}

const GOOGLE_MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '';

type MapViewFocus = 'vietnam' | 'hcm' | 'hanoi' | 'gmaps';

const CAMERA_PRESETS: Record<
  Exclude<MapViewFocus, 'gmaps'>,
  { center: [number, number]; zoom: number }
> = {
  vietnam: { center: [106.15, 15.95], zoom: 1.22 },
  hcm: { center: [106.705, 10.785], zoom: 22 },
  hanoi: { center: [105.81, 21.02], zoom: 12 },
};

function resolveProvinceGeoName(city: string): string {
  const lower = city.toLowerCase();
  if (lower.includes('hồ chí minh') || lower.includes('ho chi minh') || lower.includes('hcm')) {
    return 'TP. Hồ Chí Minh';
  }
  if (lower.includes('hà nội') || lower.includes('ha noi')) {
    return 'Hà Nội';
  }
  if (lower.includes('đà nẵng') || lower.includes('da nang')) {
    return 'Đà Nẵng';
  }
  return city;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface BranchGeoChartProps {
  data: BranchDistributionItem[];
  selectedBranchId: string;
  filter?: AnalyticsFilter;
  isAdmin?: boolean;
  onSelectBranch: (branchId: string) => void;
}

interface EChartsBranchDatum {
  name: string;
  value: [number, number, number]; // [lng, lat, revenue]
  branchId: string;
  city: string;
  orders: number;
  bookings: number;
  revenue: number;
  productRevenue: number;
  serviceRevenue: number;
  sharePct: number;
  avgUtilizationPct: number;
  isNorth: boolean;
  symbolSize: number;
  itemStyle: {
    color: string;
    borderColor: string;
    borderWidth: number;
    opacity: number;
    shadowBlur: number;
    shadowColor: string;
  };
}

function VietnamGeoCanvas({
  viewFocus,
  mappedCount,
  provinceStats,
  scatterPoints,
  reducedMotion,
  selectedBranchId,
  onSelectBranch,
}: {
  viewFocus: Exclude<MapViewFocus, 'gmaps'>;
  mappedCount: number;
  provinceStats: Map<string, { revenue: number; orders: number; sharePct: number }>;
  scatterPoints: EChartsBranchDatum[];
  reducedMotion: boolean;
  selectedBranchId: string;
  onSelectBranch: (branchId: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const instanceRef = useRef<EChartsType | null>(null);
  const selectedRef = useRef(selectedBranchId);
  selectedRef.current = selectedBranchId;
  const onSelectRef = useRef(onSelectBranch);
  onSelectRef.current = onSelectBranch;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mappedCount === 0) return;

    ensureVietnamMapRegistered();

    if (instanceRef.current && (instanceRef.current.isDisposed() || instanceRef.current.getDom() !== el)) {
      if (!instanceRef.current.isDisposed()) {
        instanceRef.current.dispose();
      }
      instanceRef.current = null;
    }

    if (!instanceRef.current) {
      const instance = initECharts(el);
      instanceRef.current = instance;
      instance.on('click', (params) => {
        const d = params.data as Partial<EChartsBranchDatum> | undefined;
        if (d?.branchId) {
          onSelectRef.current(selectedRef.current === d.branchId ? 'ALL' : d.branchId);
        }
      });
    }

    const chart = instanceRef.current;
    const camera = CAMERA_PRESETS[viewFocus];

    const regionConfigs: NonNullable<GeoComponentOption['regions']> = [...provinceStats.entries()].map(
      ([provName, stats]) => {
        const isNorthProv = provName === 'Hà Nội';
        const intensity = stats.sharePct;
        const areaColor = isNorthProv
          ? intensity > 25
            ? '#6EE7B7'
            : '#A7F3D0'
          : intensity > 50
            ? '#818CF8'
            : '#C7D2FE';

        return {
          name: provName,
          itemStyle: {
            areaColor,
            borderColor: isNorthProv ? '#059669' : '#4F46E5',
            borderWidth: 1.2,
          },
          emphasis: {
            itemStyle: {
              areaColor: isNorthProv ? '#34D399' : '#6366F1',
            },
          },
        };
      }
    );

    const seriesConfig: ScatterSeriesOption = {
      name: 'Chi nhánh Beokie PetCare',
      type: 'scatter',
      coordinateSystem: 'geo',
      data: scatterPoints,
      label: {
        show: viewFocus !== 'vietnam',
        position: 'right',
        distance: 6,
        formatter: '{b}',
        color: '#111111',
        fontSize: 11,
        fontWeight: 600,
        backgroundColor: 'rgba(255,255,255,0.88)',
        borderColor: '#E5E7EB',
        borderWidth: 1,
        borderRadius: 4,
        padding: [2, 5],
      },
      zlevel: 3,
    };

    const option: GeoMapOption = {
      animation: !reducedMotion,
      tooltip: {
        trigger: 'item',
        confine: true,
        backgroundColor: '#111111',
        borderColor: '#27272A',
        borderWidth: 1,
        padding: [10, 12],
        textStyle: {
          color: '#FFFFFF',
          fontSize: 12,
        },
        formatter: (rawParams) => {
          const params = Array.isArray(rawParams) ? rawParams[0] : rawParams;
          if (!params) return '';
          const datum = params.data as Partial<EChartsBranchDatum> | undefined;
          if (datum?.branchId) {
            const spPart = datum.productRevenue
              ? `<div style="color:#A7F3D0;">SP Online: ${escapeHtml(formatCurrency(datum.productRevenue))} · Dịch vụ: ${escapeHtml(formatCurrency(datum.serviceRevenue ?? 0))}</div>`
              : '';
            return [
              `<div style="font-weight:600;margin-bottom:4px;">${escapeHtml(datum.name ?? '')}</div>`,
              `<div style="color:#D4D4D8;">Khu vực: ${escapeHtml(datum.city ?? '')}</div>`,
              `<div>Doanh thu: <strong>${escapeHtml(formatCurrency(datum.revenue ?? 0))}</strong> (${datum.sharePct ?? 0}%)</div>`,
              spPart,
              `<div style="color:#93C5FD;">${datum.orders ?? 0} đơn · ${datum.bookings ?? 0} lịch hẹn · Công suất ${datum.avgUtilizationPct ?? 0}%</div>`,
            ].join('');
          }
          const provStats = params.name ? provinceStats.get(params.name) : undefined;
          if (provStats) {
            return [
              `<div style="font-weight:600;margin-bottom:4px;">${escapeHtml(params.name)}</div>`,
              `<div>Tổng khu vực: <strong>${escapeHtml(formatCurrency(provStats.revenue))}</strong></div>`,
              `<div style="color:#93C5FD;">${provStats.orders} đơn đã thu · ${provStats.sharePct}% doanh thu</div>`,
            ].join('');
          }
          return escapeHtml(params.name || '');
        },
      },
      geo: {
        map: 'vietnam',
        roam: true,
        zoom: camera.zoom,
        center: camera.center,
        scaleLimit: { min: 1, max: 40 },
        itemStyle: {
          areaColor: '#F1F5F9',
          borderColor: '#CBD5E1',
          borderWidth: 0.9,
        },
        emphasis: {
          label: { show: false },
          itemStyle: {
            areaColor: '#E2E8F0',
          },
        },
        regions: regionConfigs,
      },
      series: [seriesConfig],
    };

    chart.setOption(option, true);

    const observer = new ResizeObserver(() => {
      if (instanceRef.current && !instanceRef.current.isDisposed()) {
        instanceRef.current.resize();
      }
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
    };
  }, [mappedCount, provinceStats, reducedMotion, scatterPoints, viewFocus]);

  useEffect(() => {
    return () => {
      if (instanceRef.current && !instanceRef.current.isDisposed()) {
        instanceRef.current.dispose();
      }
      instanceRef.current = null;
    };
  }, []);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label="Bản đồ phân bố đơn hàng và quy mô doanh thu các chi nhánh Beokie PetCare tại Việt Nam"
      className="h-64 w-full rounded-xl border border-surface-border bg-slate-50/40"
    />
  );
}

export function BranchGeoChart({
  data,
  selectedBranchId,
  filter,
  isAdmin = false,
  onSelectBranch,
}: BranchGeoChartProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [viewFocus, setViewFocus] = useState<MapViewFocus>('vietnam');

  const mappedBranches = useMemo(() => data.filter(
    (branch): branch is BranchDistributionItem & { lat: number; lng: number } =>
      branch.branchId !== UNASSIGNED_BRANCH && branch.lat !== null && branch.lng !== null
  ), [data]);
  const maxRevenue = Math.max(...mappedBranches.map((d) => d.revenue), 1);
  const totalRevenue = data.reduce((total, branch) => total + branch.revenue, 0);

  const provinceStats = useMemo(() => {
    const map = new Map<string, { revenue: number; orders: number; sharePct: number }>();
    mappedBranches.forEach((b) => {
      const provName = resolveProvinceGeoName(b.city);
      const cur = map.get(provName) ?? { revenue: 0, orders: 0, sharePct: 0 };
      cur.revenue += b.revenue;
      cur.orders += b.orders;
      cur.sharePct = totalRevenue > 0 ? Number((100 * cur.revenue / totalRevenue).toFixed(1)) : 0;
      map.set(provName, cur);
    });
    return map;
  }, [mappedBranches, totalRevenue]);

  const scatterPoints: EChartsBranchDatum[] = useMemo(() => {
    return mappedBranches.map((branch) => {
      const isNorth = branch.city.includes('Hà Nội') || branch.lat > 18;
      const active = selectedBranchId === branch.branchId;
      const dimmed = selectedBranchId !== 'ALL' && !active;
      const ratio = branch.revenue > 0 ? branch.revenue / maxRevenue : 0;
      const symbolSize = Math.round(16 + Math.sqrt(ratio) * 30);

      const baseColor = active ? '#1A73E8' : isNorth ? '#059669' : '#4F46E5';
      return {
        name: branch.shortName,
        value: [branch.lng, branch.lat, branch.revenue],
        branchId: branch.branchId,
        city: branch.city,
        orders: branch.orders,
        bookings: branch.bookings,
        revenue: branch.revenue,
        productRevenue: branch.productRevenue ?? 0,
        serviceRevenue: branch.serviceRevenue ?? 0,
        sharePct: branch.sharePct,
        avgUtilizationPct: branch.avgUtilizationPct,
        isNorth,
        symbolSize,
        itemStyle: {
          color: baseColor,
          borderColor: active ? '#111111' : '#FFFFFF',
          borderWidth: active ? 2.5 : 1.5,
          opacity: dimmed ? 0.32 : 0.95,
          shadowBlur: active ? 12 : 6,
          shadowColor: active ? 'rgba(26, 115, 232, 0.45)' : 'rgba(17, 17, 17, 0.16)',
        },
      };
    });
  }, [mappedBranches, maxRevenue, selectedBranchId]);

  const activeBranch =
    selectedBranchId !== 'ALL'
      ? data.find((b) => b.branchId === selectedBranchId)
      : undefined;

  const tableData = {
    caption: 'Phân bố đơn hàng và doanh thu theo chi nhánh và khu vực địa lý',
    headers: ['Chi nhánh', 'Khu vực', 'Tọa độ', 'Đơn đã thu', 'Doanh thu', 'Công suất', 'Tỷ trọng doanh thu'],
    rows: data.map((b) => [
      b.shortName,
      b.city || '—',
      b.lat !== null && b.lng !== null ? `${b.lat.toFixed(3)}, ${b.lng.toFixed(3)}` : '—',
      b.orders.toLocaleString('vi-VN'),
      formatCurrency(b.revenue),
      b.branchId === UNASSIGNED_BRANCH ? '—' : `${b.avgUtilizationPct}%`,
      `${b.sharePct}%`,
    ]),
  };

  const controls = (
    <div
      role="group"
      aria-label="Chọn vùng phóng to bản đồ Việt Nam"
      className="inline-flex rounded-lg border border-surface-border bg-surface-subtle p-0.5"
    >
      {(
        [
          { key: 'vietnam', label: 'Việt Nam' },
          { key: 'hcm', label: 'TP.HCM' },
          { key: 'hanoi', label: 'Hà Nội' },
        ] as const
      ).map((item) => (
        <button
          key={item.key}
          type="button"
          aria-pressed={viewFocus === item.key}
          onClick={() => setViewFocus(item.key)}
          className={cn(
            'rounded-md px-2 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer',
            viewFocus === item.key
              ? 'bg-white text-ink shadow-sm font-semibold'
              : 'text-ink-muted hover:text-ink'
          )}
        >
          {item.label}
        </button>
      ))}
      {GOOGLE_MAPS_KEY && (
        <button
          type="button"
          aria-pressed={viewFocus === 'gmaps'}
          onClick={() => setViewFocus('gmaps')}
          className={cn(
            'rounded-md px-2 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer',
            viewFocus === 'gmaps'
              ? 'bg-white text-ink shadow-sm font-semibold'
              : 'text-ink-muted hover:text-ink'
          )}
        >
          Maps
        </button>
      )}
    </div>
  );

  const mapCenter = mappedBranches.find((b) => b.branchId === selectedBranchId) ?? mappedBranches[0];

  return (
    <ChartCard
      title="Bản đồ Phân bố"
      icon={<MapPin className="h-4 w-4 text-rose-600" />}
      infoTooltip="So sánh doanh thu giữa các chi nhánh theo kỳ, danh mục, kênh và loại đơn đang chọn. Tỷ trọng tính trên cả doanh thu chưa gắn chi nhánh. Bấm một nhóm để lọc báo cáo."
      controls={controls}
      tableData={tableData}
    >
      {data.length === 0 ? (
        <EmptyState
          title="Chưa có dữ liệu địa lý chi nhánh"
          description="Kiểm tra danh sách chi nhánh trong hệ thống."
          className="py-8"
        />
      ) : (
        <div className="space-y-3">
          {viewFocus === 'gmaps' && GOOGLE_MAPS_KEY && mapCenter ? (
            <div className="h-64 w-full overflow-hidden rounded-xl border border-surface-border">
              <APIProvider apiKey={GOOGLE_MAPS_KEY}>
                <GoogleMap
                  defaultCenter={{ lat: mapCenter.lat, lng: mapCenter.lng }}
                  defaultZoom={selectedBranchId === 'ALL' ? 5 : 13}
                  gestureHandling="cooperative"
                  disableDefaultUI={false}
                  className="h-full w-full"
                >
                  {mappedBranches.map((branch) => (
                    <Marker
                      key={branch.branchId}
                      position={{ lat: branch.lat, lng: branch.lng }}
                      title={`${branch.shortName} · ${formatCurrency(branch.revenue)} (${branch.orders} đơn)`}
                      onClick={() =>
                        onSelectBranch(
                          selectedBranchId === branch.branchId ? 'ALL' : branch.branchId
                        )
                      }
                    />
                  ))}
                </GoogleMap>
              </APIProvider>
            </div>
          ) : (
            <VietnamGeoCanvas
              viewFocus={viewFocus === 'gmaps' ? 'vietnam' : viewFocus}
              mappedCount={mappedBranches.length}
              provinceStats={provinceStats}
              scatterPoints={scatterPoints}
              reducedMotion={reducedMotion}
              selectedBranchId={selectedBranchId}
              onSelectBranch={onSelectBranch}
            />
          )}

          <div className="grid gap-2 sm:grid-cols-2">
            {data.map((branch) => {
              const active = selectedBranchId === branch.branchId;
              const dimmed = selectedBranchId !== 'ALL' && !active;
              const isNorth = branch.city.includes('Hà Nội') || (branch.lat ?? 0) > 18;
              return (
                <button
                  key={branch.branchId}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectBranch(active ? 'ALL' : branch.branchId)}
                  className={cn(
                    'flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer',
                    active
                      ? 'border-primary bg-primary/5 font-semibold text-ink'
                      : dimmed
                        ? 'border-surface-border bg-white text-ink-muted opacity-45 hover:opacity-100'
                        : 'border-surface-border bg-white text-ink-body hover:border-surface-strong'
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className={cn(
                        'h-2.5 w-2.5 shrink-0 rounded-full',
                        active ? 'bg-primary' : isNorth ? 'bg-emerald-600' : branch.branchId === UNASSIGNED_BRANCH ? 'bg-slate-500' : 'bg-indigo-600'
                      )}
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium text-ink">{branch.shortName}</span>
                  </span>
                  <span className="shrink-0 font-medium text-ink tabular-nums">
                    {branch.sharePct}% · {formatCurrency(branch.revenue)}
                  </span>
                </button>
              );
            })}
          </div>

          {isAdmin && filter && activeBranch && (
            <div className="flex items-center justify-between border-t border-surface-border pt-2 text-xs">
              <span className="text-ink-muted">
                Đang lọc <strong className="text-ink">{activeBranch.shortName}</strong>
              </span>
              <Link
                to={buildOrdersDrilldownUrl(filter, { revenueOnly: true, branchId: activeBranch.branchId })}
                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded"
              >
                <span>Xem {activeBranch.orders} đơn đã thu</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      )}
    </ChartCard>
  );
}
