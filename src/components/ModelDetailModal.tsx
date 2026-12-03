import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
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

interface ModelDetailModalProps {
  item: SalesItem | null;
  allItems: SalesItem[];
  onClose: () => void;
}

export function ModelDetailModal({ item, allItems, onClose }: ModelDetailModalProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  if (!item) return null;

  const ordered = getOrdered(item);
  const sold = getSold(item);
  const pct = ordered > 0 ? `${getPct(sold, ordered).toFixed(1)}%` : 'трансфер';
  const badge = TIER_BADGES[getTier(item)];
  const sizes = sortSizeEntries(item.sizes);

  const perStore = allItems
    .filter((other) => other.name === item.name && other.cc === item.cc)
    .map((other) => ({
      store: other.store,
      ordered: getOrdered(other),
      sold: getSold(other),
    }))
    .sort((a, b) => b.sold - a.sold);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={item.name}
    >
      <div
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-serif text-2xl text-foreground">{item.name}</h2>
              <span className={`rounded px-2 py-0.5 text-[11px] font-bold ${badge.className}`}>
                {badge.label}
              </span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {item.color} · #{item.num} · {item.cat} · {item.line}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-border p-1.5 text-muted-foreground hover:text-foreground"
            aria-label="Закрыть"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid gap-6 md:grid-cols-[240px_1fr]">
          <div className="aspect-[4/5] overflow-hidden rounded-lg bg-muted">
            {item.img && !imgError ? (
              <img
                src={item.img}
                alt={item.name}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center p-4 text-center">
                <span className="font-serif text-2xl text-foreground">{item.name}</span>
                <span className="mt-1 text-xs text-muted-foreground">{item.cat}</span>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 rounded-lg border border-border bg-background p-3">
              <div>
                <div className="text-xs text-muted-foreground">Заказано</div>
                <div className="font-mono text-lg font-semibold">{ordered} шт.</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Продано</div>
                <div className="font-mono text-lg font-semibold text-success">{sold} шт.</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Sell-Out</div>
                <div className="font-mono text-lg font-semibold">{pct}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-muted-foreground">Розница / Опт: </span>
                <span className="font-mono font-medium">
                  {formatEuro(item.rtl)} / {formatEuro(item.whs)}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">Выручка: </span>
                <span className="font-mono font-medium">{formatEuro(sold * item.rtl)}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Состав: </span>
                <span className="font-mono text-xs">{item.fab}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Заказ PO#: </span>
                <span className="font-mono text-xs">{item.po}</span>
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs uppercase tracking-wider text-muted-foreground">
                Размеры (Продано / Заказано)
              </div>
              <div className="flex flex-wrap gap-1.5 font-mono text-xs">
                {sizes.map(([sz, [o, s]]) => (
                  <span
                    key={sz}
                    className={`rounded border border-border px-2 py-1 ${
                      s > 0 ? 'bg-secondary text-foreground font-medium' : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {sz}: {s}/{o}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs uppercase tracking-wider text-muted-foreground">
                Распределение по бутикам
              </div>
              <div className="divide-y divide-border rounded-lg border border-border text-xs">
                {perStore.map((st) => (
                  <div key={st.store} className="flex items-center justify-between px-3 py-1.5">
                    <span className="truncate pr-2 font-medium">{st.store}</span>
                    <span className="font-mono whitespace-nowrap">
                      <span className="text-success font-semibold">{st.sold}</span> / {st.ordered} шт.
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
