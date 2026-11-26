import { ChevronLeft, ChevronRight } from 'lucide-react';

export function Pager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const btn = 'rounded-full bg-white p-2 shadow-bubble disabled:opacity-40';
  return (
    <div className="mt-4 flex items-center justify-between text-sm">
      <span className="text-ink/60">{total} results</span>
      <div className="flex items-center gap-3">
        <button className={btn} aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft className="h-4 w-4" /></button>
        <span>Page {page} of {pages}</span>
        <button className={btn} aria-label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)}><ChevronRight className="h-4 w-4" /></button>
      </div>
    </div>
  );
}
