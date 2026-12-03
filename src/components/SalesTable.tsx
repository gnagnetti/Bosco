import type { SalesItem } from '../types/sales';
import {
  TIER_BADGES,
  formatEuro,
  getOrdered,
  getPct,
  getSold,
  getTier,
} from '../utils/salesHelpers';

interface SalesTableProps {
  items: SalesItem[];
  showStore: boolean;
  onSelect?: (item: SalesItem) => void;
}

export function SalesTable({ items, showStore, onSelect }: SalesTableProps) {
  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
        Нет моделей, соответствующих выбранным фильтрам.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card">
      <table className="w-full text-sm">
        <thead className="bg-muted text-left text-xs uppercase tracking-wider text-muted-foreground">
          <tr>
            <th className="px-3 py-2.5 whitespace-nowrap">Модель</th>
            <th className="px-3 py-2.5 whitespace-nowrap">Цвет</th>
            <th className="px-3 py-2.5 whitespace-nowrap">Категория</th>
            {showStore && <th className="px-3 py-2.5 whitespace-nowrap">Бутик</th>}
            <th className="px-3 py-2.5 whitespace-nowrap">PO#</th>
            <th className="px-3 py-2.5 text-right whitespace-nowrap">Заказано</th>
            <th className="px-3 py-2.5 text-right whitespace-nowrap">Продано</th>
            <th className="px-3 py-2.5 text-right whitespace-nowrap">%</th>
            <th className="px-3 py-2.5 whitespace-nowrap">Статус</th>
            <th className="px-3 py-2.5 text-right whitespace-nowrap">Розница</th>
            <th className="px-3 py-2.5 text-right whitespace-nowrap">Опт</th>
            <th className="px-3 py-2.5 text-right whitespace-nowrap">Выручка</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => {
            const ordered = getOrdered(item);
            const sold = getSold(item);
            const pct = ordered > 0 ? `${getPct(sold, ordered).toFixed(0)}%` : '—';
            const tier = getTier(item);
            const badge = TIER_BADGES[tier];
            return (
              <tr
                key={`${item.store}-${item.name}-${item.cc}-${idx}`}
                onClick={() => onSelect?.(item)}
                className="cursor-pointer border-t border-border transition hover:bg-muted/50"
              >
                <td className="px-3 py-2 font-medium whitespace-nowrap">
                  <span>{item.name}</span>
                  <span className="ml-1.5 font-mono text-[11px] text-muted-foreground">#{item.num}</span>
                </td>
                <td className="px-3 py-2 text-muted-foreground max-w-[220px] truncate" title={item.color}>
                  {item.color}
                </td>
                <td className="px-3 py-2 whitespace-nowrap">{item.cat}</td>
                {showStore && (
                  <td className="px-3 py-2 text-xs whitespace-nowrap text-primary">{item.store}</td>
                )}
                <td className="px-3 py-2 font-mono text-xs whitespace-nowrap">{item.po}</td>
                <td className="px-3 py-2 text-right font-mono">{ordered}</td>
                <td className="px-3 py-2 text-right font-mono font-semibold text-success">{sold}</td>
                <td className="px-3 py-2 text-right font-mono">{pct}</td>
                <td className="px-3 py-2 whitespace-nowrap">
                  <span className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${badge.className}`}>
                    {badge.label}
                  </span>
                </td>
                <td className="px-3 py-2 text-right font-mono">{formatEuro(item.rtl)}</td>
                <td className="px-3 py-2 text-right font-mono">{formatEuro(item.whs)}</td>
                <td className="px-3 py-2 text-right font-mono">{formatEuro(sold * item.rtl)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
