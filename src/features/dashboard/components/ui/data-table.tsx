'use client';

import { type ReactNode } from 'react';
import {
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  useTable,
  type ColumnDef,
  type RowData,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@common/components';
import { cn } from '@common/utils';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from './table';

export const dashboardTableFeatures = tableFeatures({
  rowSortingFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortFns,
  columnMeta: {} as { align?: 'left' | 'right' | 'center'; className?: string },
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DashboardColumnDef<TData extends RowData, TValue = any> = ColumnDef<
  typeof dashboardTableFeatures,
  TData,
  TValue
>;

interface DataTableProps<TData extends RowData> {
  data: TData[];
  columns: DashboardColumnDef<TData>[];
  caption: string;
  pageSize?: number;
  emptyState?: ReactNode;
  onRowClick?: (row: TData) => void;
  getRowId?: (row: TData, index: number) => string;
  tableClassName?: string;
}

export function DataTable<TData extends RowData>({
  data,
  columns,
  caption,
  pageSize = 12,
  emptyState,
  onRowClick,
  getRowId,
  tableClassName,
}: DataTableProps<TData>) {
  const table = useTable(
    {
      features: dashboardTableFeatures,
      columns,
      data,
      getRowId,
      initialState: {
        pagination: { pageIndex: 0, pageSize },
      },
    },
    (state) => ({
      sorting: state.sorting,
      pagination: state.pagination,
    })
  );

  const rows = table.getRowModel().rows;
  const pageCount = Math.max(1, table.getPageCount());
  const currentPage = table.state.pagination.pageIndex + 1;

  if (data.length === 0 && emptyState) {
    return <>{emptyState}</>;
  }

  return (
    <div className="rounded-xl border border-surface-border bg-white overflow-hidden">
      <Table className={tableClassName}>
        <TableCaption>{caption}</TableCaption>
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id} className="hover:bg-transparent">
              {headerGroup.headers.map((header) => {
                const canSort = header.column.getCanSort();
                const sorted = header.column.getIsSorted();
                const meta = header.column.columnDef.meta;
                const align = meta?.align ?? 'left';

                return (
                  <TableHead
                    key={header.id}
                    aria-sort={
                      canSort
                        ? sorted === 'asc'
                          ? 'ascending'
                          : sorted === 'desc'
                            ? 'descending'
                            : 'none'
                        : undefined
                    }
                    className={cn(
                      align === 'right' && 'text-right',
                      align === 'center' && 'text-center',
                      meta?.className
                    )}
                  >
                    {header.isPlaceholder ? null : canSort ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className={cn(
                          'inline-flex w-full items-center gap-1.5 font-heading text-xs font-semibold uppercase tracking-wider text-ink-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:rounded cursor-pointer',
                          align === 'right' && 'justify-end',
                          align === 'center' && 'justify-center',
                          align === 'left' && 'justify-start'
                        )}
                      >
                        <table.FlexRender header={header} />
                        {sorted === 'asc' ? (
                          <ArrowUp className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                        ) : sorted === 'desc' ? (
                          <ArrowDown className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                        ) : (
                          <ArrowUpDown className="h-3 w-3 shrink-0 opacity-50" aria-hidden="true" />
                        )}
                      </button>
                    ) : (
                      <table.FlexRender header={header} />
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>

        <TableBody>
          {rows.map((row) => (
            <TableRow
              key={row.id}
              onClick={onRowClick ? () => onRowClick(row.original) : undefined}
              className={cn(onRowClick && 'cursor-pointer')}
            >
              {row.getAllCells().map((cell) => {
                const meta = cell.column.columnDef.meta;
                const align = meta?.align ?? 'left';
                return (
                  <TableCell
                    key={cell.id}
                    className={cn(
                      align === 'right' && 'text-right tabular-nums',
                      align === 'center' && 'text-center',
                      meta?.className
                    )}
                  >
                    <table.FlexRender cell={cell} />
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {data.length > pageSize && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-border bg-surface-subtle/40 px-4 py-2.5 text-xs text-ink-muted">
          <span className="tabular-nums">
            Tổng {data.length.toLocaleString('vi-VN')} dòng · Trang {currentPage} / {pageCount}
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              aria-label="Trang trước"
              className="h-8 min-h-8 px-3"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Trước
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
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
  );
}
