'use client';

import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

export function usePagination<T>(
  items: T[],
  defaultPageSize = 10,
  resetKey?: string | number
) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  // Reset to page 1 when filters/search change
  useEffect(() => {
    setPage(1);
  }, [resetKey]);

  // Clamp page when item count or page size changes
  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const paginatedItems = useMemo(() => {
    const start = (page - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, page, pageSize]);

  const handlePageSizeChange = (nextSize: number) => {
    setPageSize(nextSize);
    setPage(1);
  };

  return {
    page,
    setPage,
    pageSize,
    setPageSize: handlePageSizeChange,
    totalItems,
    totalPages,
    paginatedItems,
    startIndex: totalItems === 0 ? 0 : (page - 1) * pageSize + 1,
    endIndex: Math.min(page * pageSize, totalItems),
  };
}

function getPageNumbers(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | 'ellipsis')[] = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);

  if (left > 2) pages.push('ellipsis');
  for (let i = left; i <= right; i++) pages.push(i);
  if (right < total - 1) pages.push('ellipsis');
  pages.push(total);

  return pages;
}

interface BentoPaginationProps {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  itemLabel?: string;
  className?: string;
  alwaysShow?: boolean;
}

export function BentoPagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [5, 10, 20, 50],
  itemLabel = 'items',
  className,
  alwaysShow = false,
}: BentoPaginationProps) {
  if (totalItems === 0) return null;
  if (!alwaysShow && totalPages <= 1 && !onPageSizeChange) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);
  const pages = getPageNumbers(page, totalPages);

  return (
    <div
      className={cn(
        'flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-white/[0.06] pt-4',
        className
      )}
    >
      {/* Left: Count + Page size */}
      <div className="flex flex-wrap items-center justify-between sm:justify-start gap-3 text-xs text-white/45">
        <span className="tabular-nums">
          Showing <span className="font-medium text-white/80">{start}–{end}</span> of{' '}
          <span className="font-medium text-white/80">{totalItems}</span> {itemLabel}
        </span>

        {onPageSizeChange && (
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-white/35">Per page</span>
            <Select
              value={String(pageSize)}
              onValueChange={(val) => onPageSizeChange(Number(val))}
            >
              <SelectTrigger className="h-7 w-[68px] rounded-lg border-white/[0.1] bg-[#050507] px-2 text-xs text-white/80 tabular-nums">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-white/[0.1] bg-[#0B0B0D] text-white/85 min-w-[68px]">
                {pageSizeOptions.map((opt) => (
                  <SelectItem key={opt} value={String(opt)} className="text-xs tabular-nums">
                    {opt}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {/* Right: Page navigation */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center sm:justify-end gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => onPageChange(1)}
            disabled={page <= 1}
            aria-label="First page"
            className="hidden sm:inline-flex h-8 w-8 rounded-lg border-white/[0.08] bg-[#050507] text-white/60 hover:bg-white/[0.06] hover:text-white disabled:opacity-30"
          >
            <ChevronsLeft className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            aria-label="Previous page"
            className="h-8 w-8 rounded-lg border-white/[0.08] bg-[#050507] text-white/70 hover:bg-white/[0.06] hover:text-white disabled:opacity-30"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>

          <div className="flex items-center gap-1 px-1">
            {pages.map((p, idx) =>
              p === 'ellipsis' ? (
                <span key={`e-${idx}`} className="px-1 text-xs text-white/30 select-none">
                  …
                </span>
              ) : (
                <button
                  key={p}
                  type="button"
                  onClick={() => onPageChange(p)}
                  aria-current={p === page ? 'page' : undefined}
                  className={cn(
                    'h-8 min-w-[32px] rounded-lg px-2 text-xs font-medium tabular-nums transition-all',
                    p === page
                      ? 'bg-[#4285F4]/20 text-[#8AB4F8] shadow-[inset_0_0_0_1px_rgba(66,133,244,0.4)]'
                      : 'text-white/55 hover:bg-white/[0.06] hover:text-white'
                  )}
                >
                  {p}
                </button>
              )
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            aria-label="Next page"
            className="h-8 w-8 rounded-lg border-white/[0.08] bg-[#050507] text-white/70 hover:bg-white/[0.06] hover:text-white disabled:opacity-30"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => onPageChange(totalPages)}
            disabled={page >= totalPages}
            aria-label="Last page"
            className="hidden sm:inline-flex h-8 w-8 rounded-lg border-white/[0.08] bg-[#050507] text-white/60 hover:bg-white/[0.06] hover:text-white disabled:opacity-30"
          >
            <ChevronsRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
}
