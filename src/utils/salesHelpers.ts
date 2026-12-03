import type { PerformanceTier, SalesDataset, SalesItem, SortKey, StoreSummary } from '../types/sales';

export const SIZE_ORDER = [
  'XS',
  'S',
  'M',
  'L',
  'XL',
  'U',
  'UNI',
  '36',
  '37',
  '38',
  '39',
  '40',
  '42',
  '44',
  '46',
  '48',
  '50',
];

export const SORT_LABELS: Record<SortKey, string> = {
  total: 'Total Sell out',
  sold: 'Продано: по убыванию',
  units: 'Количество единиц',
  whs: 'Оптовая стоимость',
  rtl: 'Розничная стоимость',
  name: 'Модель (A-Z)',
};

export const TIER_BADGES: Record<PerformanceTier, { label: string; className: string }> = {
  out: { label: 'РАСПРОДАНО', className: 'bg-primary text-primary-foreground' },
  lead: { label: 'ЛИДЕР', className: 'bg-success text-primary-foreground' },
  mid: { label: 'СРЕДНИЙ', className: 'bg-warning text-accent-foreground' },
  slow: { label: 'МЕДЛЕННЫЙ', className: 'bg-muted text-muted-foreground border border-border' },
  transfer: { label: 'ТРАНСФЕР', className: 'bg-secondary text-secondary-foreground border border-border' },
};

export function getOrdered(item: SalesItem): number {
  return Object.values(item.sizes).reduce((sum, [ordered]) => sum + ordered, 0);
}

export function getSold(item: SalesItem): number {
  return Object.values(item.sizes).reduce((sum, [, sold]) => sum + sold, 0);
}

export function getPct(sold: number, ordered: number): number {
  return ordered > 0 ? (sold / ordered) * 100 : 0;
}

export function getTier(item: SalesItem): PerformanceTier {
  const ordered = getOrdered(item);
  const sold = getSold(item);
  if (ordered === 0 && sold > 0) return 'transfer';
  if (ordered > 0 && sold >= ordered) return 'out';
  const pct = getPct(sold, ordered);
  if (pct >= 70) return 'lead';
  if (pct >= 40) return 'mid';
  return 'slow';
}

export function formatEuro(amount: number): string {
  return `€${Math.round(amount).toLocaleString('it-IT')}`;
}

export function formatCount(n: number): string {
  return n.toLocaleString('ru-RU');
}

export function sortSizeEntries(sizes: Record<string, [number, number]>): [string, [number, number]][] {
  return Object.entries(sizes).sort(([a], [b]) => {
    const idxA = SIZE_ORDER.indexOf(a);
    const idxB = SIZE_ORDER.indexOf(b);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.localeCompare(b);
  });
}

export function aggregateBySku(items: SalesItem[]): SalesItem[] {
  const map = new Map<string, SalesItem>();
  for (const item of items) {
    const key = `${item.name}|${item.cc}`;
    let existing = map.get(key);
    if (!existing) {
      existing = {
        ...item,
        store: 'Все бутики',
        sizes: {},
        po: '',
      };
      map.set(key, existing);
    }
    const pos = new Set(existing.po ? existing.po.split(', ') : []);
    if (item.po) pos.add(item.po);
    existing.po = [...pos].join(', ');

    for (const [size, [ordered, sold]] of Object.entries(item.sizes)) {
      const prev = existing.sizes[size] ?? [0, 0];
      existing.sizes[size] = [prev[0] + ordered, prev[1] + sold];
    }
  }
  return [...map.values()];
}

function normModelName(s: string): string {
  return s.toUpperCase().replace(/[\s_]+/g, '');
}

function parseCsvInt(val: string | undefined): number {
  if (!val) return 0;
  const cleaned = val.trim().replace(/\./g, '').replace(/,/g, '');
  const n = parseInt(cleaned, 10);
  return Number.isFinite(n) ? n : 0;
}

export function parseUploadedBoscoCsv(csvText: string, baseDataset: SalesDataset): SalesDataset {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 3) {
    throw new Error('CSV файл слишком короткий или имеет неверный формат');
  }

  // Build metadata and order distribution reference from existing dataset
  const metaExact = new Map<string, SalesItem>();
  const metaModel = new Map<string, SalesItem>();
  const skuSizeRef = new Map<string, Record<string, number>>();
  const skuRef = new Map<string, Record<string, number>>();
  const storeTotals: Record<string, number> = {};

  for (const st of baseDataset.stores) {
    storeTotals[st.name] = st.orderedTotal;
  }

  for (const item of baseDataset.items) {
    const n = normModelName(item.name);
    const ccFull = item.cc.trim();
    const ccFirst = ccFull.split('/')[0].split(' ')[0];
    if (!metaExact.has(`${n}|${ccFull}`)) metaExact.set(`${n}|${ccFull}`, item);
    if (!metaExact.has(`${n}|${ccFirst}`)) metaExact.set(`${n}|${ccFirst}`, item);
    if (!metaModel.has(n)) metaModel.set(n, item);

    for (const [sz, [o]] of Object.entries(item.sizes)) {
      const szNorm = sz === 'U' ? 'UNI' : sz;
      const k1 = `${n}|${ccFirst}|${szNorm}`;
      const r1 = skuSizeRef.get(k1) ?? {};
      r1[item.store] = (r1[item.store] ?? 0) + o;
      skuSizeRef.set(k1, r1);

      const k2 = `${n}|${ccFirst}`;
      const r2 = skuRef.get(k2) ?? {};
      r2[item.store] = (r2[item.store] ?? 0) + o;
      skuRef.set(k2, r2);
    }
  }

  const storeNames = baseDataset.stores.map((s) => s.name);

  function allocateOrdered(totalO: number, refDict: Record<string, number>): number[] {
    if (totalO <= 0) return storeNames.map(() => 0);
    let weights = storeNames.map((name) => refDict[name] ?? 0);
    let wSum = weights.reduce((a, b) => a + b, 0);
    if (wSum === 0) {
      weights = storeNames.map((name) => storeTotals[name] ?? 0);
      wSum = weights.reduce((a, b) => a + b, 0);
    }
    if (wSum === 0) {
      return storeNames.map((_, idx) => (idx === 0 ? totalO : 0));
    }
    const exact = weights.map((w) => (totalO * w) / wSum);
    const floored = exact.map((x) => Math.floor(x));
    const rem = totalO - floored.reduce((a, b) => a + b, 0);
    const byFrac = exact
      .map((x, i) => ({ i, frac: x - floored[i] }))
      .sort((a, b) => b.frac - a.frac);
    for (let k = 0; k < rem; k++) {
      floored[byFrac[k].i] += 1;
    }
    return floored;
  }

  let curModel = '';
  let curCc = '';
  const storeItemMap = new Map<string, SalesItem>();

  for (let i = 2; i < lines.length; i++) {
    const cols = lines[i].split(';');
    if (cols.length < 12) continue;
    const c0 = cols[0].trim();
    const c1 = cols[1].trim();
    const c2 = cols[2].trim();
    if (c0.includes('????') || c1.includes('????')) continue;
    if (c0) curModel = c0.replace(/\/W27$/i, '').trim();
    if (c1) curCc = c1;
    if (!c2) continue;

    const ordered = parseCsvInt(cols[3]);
    const soldList = cols.slice(4, 11).map(parseCsvInt);
    const soldTotal = parseCsvInt(cols[11]);
    if (ordered === 0 && soldTotal === 0) continue;

    const n = normModelName(curModel);
    const ccFirst = curCc.split('/')[0].trim();
    const meta =
      metaExact.get(`${n}|${curCc}`) ??
      metaExact.get(`${n}|${ccFirst}`) ??
      metaModel.get(n);

    const ref =
      skuSizeRef.get(`${n}|${ccFirst}|${c2}`) ??
      skuRef.get(`${n}|${ccFirst}`) ??
      {};
    const orderedPerStore = allocateOrdered(ordered, ref);
    const sizeKey = c2 === 'UNI' ? 'U' : c2;

    for (let sIdx = 0; sIdx < storeNames.length; sIdx++) {
      const stO = orderedPerStore[sIdx];
      const stS = soldList[sIdx] ?? 0;
      if (stO === 0 && stS === 0) continue;

      const mapKey = `${sIdx}|${curModel}|${curCc}`;
      let entry = storeItemMap.get(mapKey);
      if (!entry) {
        entry = {
          store: storeNames[sIdx],
          name: meta?.name ?? curModel,
          num: meta?.num ?? '—',
          color: meta?.color ?? curCc,
          cc: curCc,
          cat: meta?.cat ?? 'Other',
          line: meta?.line ?? 'Fw 2026',
          img: meta?.img ?? '',
          whs: meta?.whs ?? 0,
          rtl: meta?.rtl ?? 0,
          po: meta?.po ?? '—',
          fab: meta?.fab ?? '—',
          sizes: {},
        };
        storeItemMap.set(mapKey, entry);
      }
      const prev = entry.sizes[sizeKey] ?? [0, 0];
      entry.sizes[sizeKey] = [prev[0] + stO, prev[1] + stS];
    }
  }

  const items = [...storeItemMap.values()];
  if (items.length === 0) {
    throw new Error('Не удалось найти строки моделей в CSV');
  }

  const stores: StoreSummary[] = baseDataset.stores.map((baseSt) => {
    const stItems = items.filter((it) => it.store === baseSt.name);
    const soldTotal = stItems.reduce((acc, it) => acc + getSold(it), 0);
    const orderedTotal = stItems.reduce((acc, it) => acc + getOrdered(it), 0);
    const unmatched = stItems
      .filter((it) => getOrdered(it) === 0)
      .reduce((acc, it) => acc + getSold(it), 0);
    return {
      code: baseSt.code,
      name: baseSt.name,
      soldTotal,
      orderedTotal,
      unmatched,
    };
  });

  return {
    period: baseDataset.period,
    season: baseDataset.season,
    stores,
    items,
  };
}

export function exportItemsToCsv(items: SalesItem[]): string {
  const header = [
    'Модель',
    'Артикул',
    'Цвет',
    'Код цвета',
    'Категория',
    'Линия',
    'Бутик',
    'PO#',
    'Заказано',
    'Продано',
    'Sell-Out %',
    'Розница EUR',
    'Опт EUR',
    'Выручка EUR',
  ].join(';');

  const rows = items.map((item) => {
    const o = getOrdered(item);
    const s = getSold(item);
    const pct = o > 0 ? getPct(s, o).toFixed(1) : '0.0';
    const rev = Math.round(s * item.rtl);
    return [
      item.name,
      item.num,
      item.color,
      item.cc,
      item.cat,
      item.line,
      item.store,
      item.po,
      o,
      s,
      `${pct}%`,
      item.rtl,
      item.whs,
      rev,
    ]
      .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
      .join(';');
  });

  return '\uFEFF' + [header, ...rows].join('\n');
}

export function exportOrderDatabaseToCsv(items: SalesItem[]): string {
  const header = ['Retailer', 'modello', 'colore', 'quantità', 'taglia', 'acquistato', 'venduto'].join(';');
  const rows: string[] = [];

  for (const item of items) {
    const sizeEntries = sortSizeEntries(item.sizes);
    for (const [size, [ordered, sold]] of sizeEntries) {
      if (ordered === 0 && sold === 0) continue;
      rows.push(
        [item.store, item.name, item.color, ordered, size, ordered, sold]
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(';'),
      );
    }
  }

  return '\uFEFF' + [header, ...rows].join('\n');
}

