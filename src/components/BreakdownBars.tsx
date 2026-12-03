import { formatCount, formatEuro, getPct } from '../utils/salesHelpers';

export interface BreakdownRow {
  label: string;
  ordered: number;
  sold: number;
  revenue: number;
}

interface BreakdownBarsProps {
  rows: BreakdownRow[];
  columnLabel: string;
  showRevenue?: boolean;
  onRowClick?: (label: string) => void;
}

export function BreakdownBars({
  rows,
  columnLabel,
  showRevenue = true,
  onRowClick,
}: BreakdownBarsProps) {
  const totalOrdered = rows.reduce((sum, r) => sum + r.ordered, 0);
  const totalSold = rows.reduce((sum, r) => sum + r.sold, 0);
  const totalRevenue = rows.reduce((sum, r) => sum + r.revenue, 0);
  const totalPct = getPct(totalSold, totalOrdered);

  return (
    <div className="space-y-2 rounded-xl border border-border bg-card p-5">
      <div className="grid grid-cols-[1.5fr_85px_85px_120px_2fr] gap-3 text-xs uppercase tracking-wider text-muted-foreground pb-1">
        <span>{columnLabel}</span>
        <span className="text-right">Sell-In</span>
        <span className="text-right">Продано</span>
        <span className="text-right">{showRevenue ? 'Выручка' : 'Остаток'}</span>
        <span>Sell-Out</span>
      </div>

      {rows.map((row) => {
        const pct = getPct(row.sold, row.ordered);
        const pctLabel = row.ordered > 0 ? `${pct.toFixed(1)}%` : 'трансфер';
        return (
          <div
            key={row.label}
            onClick={() => onRowClick?.(row.label)}
            className={`grid grid-cols-[1.5fr_85px_85px_120px_2fr] items-center gap-3 border-t border-border pt-2.5 text-sm ${
              onRowClick ? 'cursor-pointer hover:bg-muted/40 rounded px-1 -mx-1' : ''
            }`}
          >
            <span className="font-medium truncate" title={row.label}>
              {row.label}
            </span>
            <span className="text-right font-mono">{formatCount(row.ordered)}</span>
            <span className="text-right font-mono font-semibold text-success">{formatCount(row.sold)}</span>
            <span className="text-right font-mono">
              {showRevenue ? formatEuro(row.revenue) : formatCount(Math.max(row.ordered - row.sold, 0))}
            </span>
            <div className="flex items-center gap-2">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-accent transition-all"
                  style={{ width: `${row.ordered > 0 ? Math.min(pct, 100) : row.sold > 0 ? 100 : 0}%` }}
                />
              </div>
              <span className="w-16 text-right font-mono text-xs text-muted-foreground">{pctLabel}</span>
            </div>
          </div>
        );
      })}

      <div className="grid grid-cols-[1.5fr_85px_85px_120px_2fr] items-center gap-3 border-t-2 border-border pt-3 text-sm font-semibold">
        <span>Итого</span>
        <span className="text-right font-mono">{formatCount(totalOrdered)}</span>
        <span className="text-right font-mono text-success">{formatCount(totalSold)}</span>
        <span className="text-right font-mono">
          {showRevenue ? formatEuro(totalRevenue) : formatCount(Math.max(totalOrdered - totalSold, 0))}
        </span>
        <div className="flex items-center gap-2">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-primary" style={{ width: `${Math.min(totalPct, 100)}%` }} />
          </div>
          <span className="w-16 text-right font-mono text-xs">{totalPct.toFixed(1)}%</span>
        </div>
      </div>
    </div>
  );
}
