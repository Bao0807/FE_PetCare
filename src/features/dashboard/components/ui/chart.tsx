'use client';

import {
  createContext,
  forwardRef,
  useContext,
  useId,
  useMemo,
  type ComponentProps,
  type ComponentType,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import * as RechartsPrimitive from 'recharts';
import type { LegendPayload, TooltipPayloadEntry } from 'recharts';
import { cn } from '@common/utils';

const THEMES = { light: '', dark: '.dark' } as const;

export type ChartConfig = {
  [k in string]: {
    label?: ReactNode;
    icon?: ComponentType;
  } & (
    | { color?: string; theme?: never }
    | { color?: never; theme: Record<keyof typeof THEMES, string> }
  );
};

interface ChartContextValue {
  config: ChartConfig;
}

const ChartContext = createContext<ChartContextValue | null>(null);

export function useChart() {
  const context = useContext(ChartContext);
  if (!context) {
    throw new Error('useChart must be used within a <ChartContainer />');
  }
  return context;
}

const SAFE_CSS_IDENT = /^[a-zA-Z0-9_-]+$/;
const SAFE_CSS_COLOR = /^(#[0-9a-fA-F]{3,8}|(rgb|rgba|hsl|hsla|oklch)\([0-9a-zA-Z.,%\s/-]+\)|var\(--[a-zA-Z0-9_-]+\)|[a-zA-Z]+)$/;

export function ChartStyle({ id, config }: { id: string; config: ChartConfig }) {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');
  const colorConfig = Object.entries(config).filter(
    ([key, cfg]) => SAFE_CSS_IDENT.test(key) && (cfg.theme || cfg.color)
  );

  if (!safeId || colorConfig.length === 0) {
    return null;
  }

  return (
    <style
      dangerouslySetInnerHTML={{
        __html: Object.entries(THEMES)
          .map(
            ([theme, prefix]) => `
${prefix} [data-chart=${safeId}] {
${colorConfig
  .map(([key, itemConfig]) => {
    const rawColor =
      itemConfig.theme?.[theme as keyof typeof itemConfig.theme] ?? itemConfig.color;
    const color = rawColor?.trim();
    return color && SAFE_CSS_COLOR.test(color) ? `  --color-${key}: ${color};` : null;
  })
  .filter(Boolean)
  .join('\n')}
}
`
          )
          .join('\n'),
      }}
    />
  );
}

interface ChartContainerProps extends HTMLAttributes<HTMLDivElement> {
  config: ChartConfig;
  children: ComponentProps<typeof RechartsPrimitive.ResponsiveContainer>['children'];
}

export const ChartContainer = forwardRef<HTMLDivElement, ChartContainerProps>(
  ({ id, className, children, config, ...props }, ref) => {
    const uniqueId = useId();
    const chartId = `chart-${(id || uniqueId).replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const value = useMemo(() => ({ config }), [config]);

    return (
      <ChartContext.Provider value={value}>
        <div
          ref={ref}
          data-slot="chart"
          data-chart={chartId}
          className={cn(
            'flex w-full justify-center text-xs',
            '[&_.recharts-cartesian-axis-tick_text]:fill-ink-muted',
            "[&_.recharts-cartesian-grid_line[stroke='#ccc']]:stroke-surface-border",
            '[&_.recharts-curve.recharts-tooltip-cursor]:stroke-surface-strong',
            '[&_.recharts-rectangle.recharts-tooltip-cursor]:fill-surface-subtle',
            '[&_.recharts-polar-grid_[stroke="#ccc"]]:stroke-surface-border',
            '[&_.recharts-reference-line_[stroke="#ccc"]]:stroke-surface-strong',
            '[&_.recharts-layer]:outline-none [&_.recharts-sector]:outline-none [&_.recharts-surface]:outline-none',
            className
          )}
          {...props}
        >
          <ChartStyle id={chartId} config={config} />
          <RechartsPrimitive.ResponsiveContainer width="100%" height="100%">
            {children}
          </RechartsPrimitive.ResponsiveContainer>
        </div>
      </ChartContext.Provider>
    );
  }
);
ChartContainer.displayName = 'ChartContainer';

export const ChartTooltip = RechartsPrimitive.Tooltip;

function getPayloadConfigFromPayload(
  config: ChartConfig,
  item: TooltipPayloadEntry | LegendPayload,
  key: string
) {
  const rawPayload =
    item && 'payload' in item && typeof item.payload === 'object' && item.payload !== null
      ? (item.payload as Record<string, unknown>)
      : undefined;

  let configLabelKey = key;
  if (rawPayload && typeof rawPayload[key] === 'string') {
    configLabelKey = rawPayload[key] as string;
  }

  return config[configLabelKey] ?? config[key];
}

interface ChartTooltipContentProps extends Omit<HTMLAttributes<HTMLDivElement>, 'content'> {
  active?: boolean;
  payload?: ReadonlyArray<TooltipPayloadEntry>;
  label?: string | number;
  hideLabel?: boolean;
  hideIndicator?: boolean;
  indicator?: 'line' | 'dot' | 'dashed';
  nameKey?: string;
  labelKey?: string;
  labelClassName?: string;
  color?: string;
  labelFormatter?: (
    label: string | number | undefined,
    payload: ReadonlyArray<TooltipPayloadEntry>
  ) => ReactNode;
  valueFormatter?: (
    value: TooltipPayloadEntry['value'],
    name: string,
    item: TooltipPayloadEntry
  ) => ReactNode;
  formatter?: (
    value: TooltipPayloadEntry['value'],
    name: TooltipPayloadEntry['name'],
    item: TooltipPayloadEntry,
    index: number,
    payload: TooltipPayloadEntry['payload']
  ) => ReactNode;
  renderFooter?: (
    payload: ReadonlyArray<TooltipPayloadEntry>,
    label?: string | number
  ) => ReactNode;
}

export const ChartTooltipContent = forwardRef<HTMLDivElement, ChartTooltipContentProps>(
  (
    {
      active,
      payload,
      className,
      indicator = 'dot',
      hideLabel = false,
      hideIndicator = false,
      label,
      labelFormatter,
      labelClassName,
      valueFormatter,
      formatter,
      renderFooter,
      color,
      nameKey,
      labelKey,
    },
    ref
  ) => {
    const { config } = useChart();

    const tooltipLabel = useMemo(() => {
      if (hideLabel || !payload?.length) return null;
      const [firstItem] = payload;
      const key = `${labelKey || firstItem?.dataKey || firstItem?.name || 'value'}`;
      const itemConfig = getPayloadConfigFromPayload(config, firstItem, key);
      const rawValue =
        !labelKey && typeof label === 'string'
          ? config[label]?.label ?? label
          : itemConfig?.label ?? label;

      if (labelFormatter) {
        return (
          <div className={cn('font-semibold text-ink', labelClassName)}>
            {labelFormatter(label, payload)}
          </div>
        );
      }

      if (rawValue === undefined || rawValue === null || rawValue === '') return null;
      return <div className={cn('font-semibold text-ink', labelClassName)}>{rawValue}</div>;
    }, [config, hideLabel, label, labelClassName, labelFormatter, labelKey, payload]);

    if (!active || !payload?.length) {
      return null;
    }

    const nestLabel = payload.length === 1 && indicator !== 'dot';
    const footerContent = renderFooter ? renderFooter(payload, label) : null;

    return (
      <div
        ref={ref}
        className={cn(
          'grid min-w-[10.5rem] items-start gap-1.5 rounded-lg border border-surface-border bg-white/95 px-3 py-2 text-xs text-ink shadow-lg backdrop-blur-sm',
          className
        )}
      >
        {!nestLabel ? tooltipLabel : null}
        <div className="grid gap-1.5">
          {payload.map((item, index) => {
            const key = `${nameKey || item.name || item.dataKey || 'value'}`;
            const itemConfig = getPayloadConfigFromPayload(config, item, key);
            const rawPayloadColor =
              item.payload && typeof item.payload === 'object' && 'fill' in item.payload
                ? String((item.payload as { fill?: unknown }).fill ?? '')
                : undefined;
            const indicatorColor =
              color ||
              (rawPayloadColor && rawPayloadColor !== 'none' ? rawPayloadColor : undefined) ||
              itemConfig?.color ||
              item.color;
            const displayLabel = itemConfig?.label || item.name || key;

            return (
              <div
                key={`${key}-${index}`}
                className={cn(
                  'flex w-full flex-wrap items-stretch gap-2 [&>svg]:h-2.5 [&>svg]:w-2.5 [&>svg]:text-ink-muted',
                  indicator === 'dot' && 'items-center'
                )}
              >
                {formatter && item.value !== undefined && item.name !== undefined ? (
                  formatter(item.value, item.name, item, index, item.payload)
                ) : (
                  <>
                    {itemConfig?.icon ? (
                      <itemConfig.icon />
                    ) : (
                      !hideIndicator && (
                        <div
                          className={cn('shrink-0 rounded-[2px] border-[--color-border] bg-[--color-bg]', {
                            'h-2.5 w-2.5 rounded-full': indicator === 'dot',
                            'w-1': indicator === 'line',
                            'w-0 border-[1.5px] border-dashed bg-transparent':
                              indicator === 'dashed',
                            'my-0.5': nestLabel && indicator === 'dashed',
                          })}
                          style={
                            {
                              '--color-bg': indicatorColor,
                              '--color-border': indicatorColor,
                            } as CSSProperties
                          }
                        />
                      )
                    )}
                    <div
                      className={cn(
                        'flex flex-1 justify-between gap-4 leading-none',
                        nestLabel ? 'items-end' : 'items-center'
                      )}
                    >
                      <div className="grid gap-1">
                        {nestLabel ? tooltipLabel : null}
                        <span className="text-ink-muted">{displayLabel}</span>
                      </div>
                      {item.value !== undefined && item.value !== null && (
                        <span className="font-semibold text-ink tabular-nums">
                          {valueFormatter
                            ? valueFormatter(item.value, String(displayLabel), item)
                            : typeof item.value === 'number'
                              ? item.value.toLocaleString('vi-VN')
                              : item.value}
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
        {footerContent && (
          <div className="mt-0.5 border-t border-surface-border pt-1.5 text-[11px] text-ink-muted">
            {footerContent}
          </div>
        )}
      </div>
    );
  }
);
ChartTooltipContent.displayName = 'ChartTooltipContent';

export const ChartLegend = RechartsPrimitive.Legend;

interface ChartLegendContentProps extends HTMLAttributes<HTMLDivElement> {
  payload?: ReadonlyArray<LegendPayload>;
  verticalAlign?: 'top' | 'bottom' | 'middle';
  hideIcon?: boolean;
  nameKey?: string;
}

export const ChartLegendContent = forwardRef<HTMLDivElement, ChartLegendContentProps>(
  ({ className, hideIcon = false, payload, verticalAlign = 'bottom', nameKey }, ref) => {
    const { config } = useChart();

    if (!payload?.length) {
      return null;
    }

    return (
      <div
        ref={ref}
        className={cn(
          'flex flex-wrap items-center justify-center gap-4 text-xs text-ink-body',
          verticalAlign === 'top' ? 'pb-3' : 'pt-3',
          className
        )}
      >
        {payload.map((item, idx) => {
          const key = `${nameKey || item.dataKey || 'value'}`;
          const itemConfig = getPayloadConfigFromPayload(config, item, key);

          return (
            <div
              key={`${key}-${idx}`}
              className="flex items-center gap-1.5 [&>svg]:h-3 [&>svg]:w-3 [&>svg]:text-ink-muted"
            >
              {itemConfig?.icon && !hideIcon ? (
                <itemConfig.icon />
              ) : (
                <div
                  className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                  style={{ backgroundColor: item.color }}
                />
              )}
              <span>{itemConfig?.label ?? item.value}</span>
            </div>
          );
        })}
      </div>
    );
  }
);
ChartLegendContent.displayName = 'ChartLegendContent';
