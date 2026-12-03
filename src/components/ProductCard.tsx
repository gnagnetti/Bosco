import { useState } from 'react';
import type { SalesItem } from '../types/sales';
import {
  TIER_BADGES,
  formatEuro,
  getOrdered,
  getPct,
  getSold,
  getTier,
  sortSizeEntries,
} from '../utils/salesHelpers';

interface ProductCardProps {
  item: SalesItem;
  showStore: boolean;
  onSelect?: (item: SalesItem) => void;
}

export function ProductCard({ item, showStore, onSelect }: ProductCardProps) {
  const [imgError, setImgError] = useState(false);
  const ordered = getOrdered(item);
  const sold = getSold(item);
  const tier = getTier(item);
  const badge = TIER_BADGES[tier];
  const pct = ordered > 0 ? `${getPct(sold, ordered).toFixed(0)}%` : '—';
  const sizeEntries = sortSizeEntries(item.sizes);

  return (
    <article
      onClick={() => onSelect?.(item)}
      className="group cursor-pointer overflow-hidden rounded-xl border border-border bg-card transition hover:border-accent/70"
    >
      <div className="relative aspect-[4/5] bg-muted overflow-hidden">
        {item.img && !imgError ? (
          <img
            src={item.img}
            alt={`${item.name} — ${item.color}`}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center bg-gradient-to-br from-secondary via-muted to-background px-4 text-center">
            <span className="font-serif text-2xl text-foreground">{item.name}</span>
            <span className="mt-1 text-xs text-muted-foreground">{item.cat}</span>
          </div>
        )}
        <span className="absolute left-2 top-2 rounded bg-card/92 px-2 py-0.5 text-xs font-medium text-foreground">
          {item.cat}
        </span>
        <span className={`absolute right-2 top-2 rounded px-2 py-0.5 text-[11px] font-bold ${badge.className}`}>
          {badge.label}
        </span>
      </div>

      <div className="space-y-2 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-serif text-xl leading-snug text-foreground">{item.name}</h3>
          <span className="font-mono text-xs font-semibold text-muted-foreground">{pct}</span>
        </div>

        <p className="text-xs text-muted-foreground truncate" title={`${item.color} · #${item.num}`}>
          {item.color} · #{item.num}
        </p>

        {showStore && (
          <p className="text-xs font-medium text-primary truncate" title={item.store}>
            {item.store}
          </p>
        )}

        <div className="flex justify-between text-sm">
          <span>
            Продано: <b className="font-mono text-success">{sold} шт.</b>
          </span>
          <span className="font-mono text-muted-foreground">Заказано: {ordered}</span>
        </div>

        <div className="flex justify-between text-xs text-muted-foreground">
          <span>Розница / опт</span>
          <span className="font-mono text-foreground">
            {formatEuro(item.rtl)} / {formatEuro(item.whs)}
          </span>
        </div>

        <div className="flex flex-wrap gap-1 font-mono text-[11px]">
          {sizeEntries.map(([size, [o, s]]) => (
            <span
              key={size}
              className={`rounded px-1.5 py-0.5 ${
                s > 0 ? 'bg-secondary text-foreground' : 'bg-muted text-muted-foreground'
              }`}
            >
              {size}:{s}/{o}
            </span>
          ))}
        </div>

        <p className="font-mono text-[10px] text-muted-foreground truncate" title={`PO# ${item.po} · ${item.line}`}>
          PO# {item.po} · {item.line}
        </p>
      </div>
    </article>
  );
}
