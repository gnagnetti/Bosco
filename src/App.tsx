import { useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  LayoutGrid,
  MapPin,
  PieChart,
  RotateCcw,
  Ruler,
  Search,
  Store,
  Table,
  Upload,
} from 'lucide-react';
import rawSalesData from './data/salesData.json';
import type { SalesDataset, SalesItem, SortKey, TabId, TierFilter } from './types/sales';
import {
  SORT_LABELS,
  aggregateBySku,
  exportItemsToCsv,
  exportOrderDatabaseToCsv,
  formatCount,
  formatEuro,
  getOrdered,
  getPct,
  getSold,
  getTier,
  parseUploadedBoscoCsv,
} from './utils/salesHelpers';
import { CircularGauge } from './components/CircularGauge';
import { KpiCard } from './components/KpiCard';
import { ProductCard } from './components/ProductCard';
import { SalesTable } from './components/SalesTable';
import { BreakdownBars, type BreakdownRow } from './components/BreakdownBars';
import { ModelDetailModal } from './components/ModelDetailModal';
import { SizeCurveOptimizer } from './components/SizeCurveOptimizer';

const INITIAL_DATASET = rawSalesData as unknown as SalesDataset;
const GALLERY_PAGE_SIZE = 48;

export default function App() {
  const [dataset, setDataset] = useState<SalesDataset>(INITIAL_DATASET);
  const [selectedStoreIdx, setSelectedStoreIdx] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('gallery');
  const [selectedLine, setSelectedLine] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [selectedTier, setSelectedTier] = useState<TierFilter>('all');
  const [selectedPo, setSelectedPo] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortKey>('total');
  const [galleryLimit, setGalleryLimit] = useState<number>(GALLERY_PAGE_SIZE);
  const [modalItem, setModalItem] = useState<SalesItem | null>(null);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const stores = dataset.stores;
  const activeStore = selectedStoreIdx === null ? null : stores[selectedStoreIdx] ?? null;
  const isCustomDataset = dataset !== INITIAL_DATASET;

  const lines = useMemo(
    () => [...new Set(dataset.items.map((item) => item.line))].sort(),
    [dataset],
  );

  const storeStats = useMemo(
    () =>
      stores.map((st) => {
        const stItems = dataset.items.filter((item) => item.store === st.name);
        return {
          ordered: stItems.reduce((sum, item) => sum + getOrdered(item), 0),
          sold: stItems.reduce((sum, item) => sum + getSold(item), 0),
          revenue: stItems.reduce((sum, item) => sum + getSold(item) * item.rtl, 0),
        };
      }),
    [dataset, stores],
  );

  const totalOrderedAllStores = useMemo(
    () => storeStats.reduce((sum, s) => sum + s.ordered, 0),
    [storeStats],
  );

  const scopedItems = useMemo(
    () =>
      dataset.items.filter(
        (item) =>
          (!activeStore || item.store === activeStore.name) &&
          (selectedLine === 'all' || item.line === selectedLine),
      ),
    [dataset, activeStore, selectedLine],
  );

  const categories = useMemo(() => {
    const source = sortBy === 'total' ? dataset.items : scopedItems;
    return [...new Set(source.map((item) => item.cat))].sort();
  }, [dataset.items, scopedItems, sortBy]);

  const purchaseOrders = useMemo(() => {
    const source = sortBy === 'total' ? dataset.items : scopedItems;
    return [...new Set(source.map((item) => item.po))].sort();
  }, [dataset.items, scopedItems, sortBy]);

  const displayedItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const baseList =
      sortBy === 'total' && !activeStore
        ? aggregateBySku(dataset.items.filter((item) => selectedLine === 'all' || item.line === selectedLine))
        : sortBy === 'total' && activeStore
          ? scopedItems
          : scopedItems;

    const filtered = baseList.filter((item) => {
      if (q) {
        const hay = `${item.name} ${item.num} ${item.color} ${item.fab} ${item.cc}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (selectedCat !== 'all' && item.cat !== selectedCat) return false;
      if (selectedPo !== 'all' && !item.po.split(', ').includes(selectedPo)) return false;
      if (selectedTier !== 'all' && getTier(item) !== selectedTier) return false;
      return true;
    });

    const getSortVal = (item: SalesItem): number | string => {
      switch (sortBy) {
        case 'sold':
        case 'total':
          return -getSold(item);
        case 'units':
          return -getOrdered(item);
        case 'whs':
          return -item.whs;
        case 'rtl':
          return -item.rtl;
        case 'name':
          return item.name;
      }
    };

    return [...filtered].sort((a, b) => {
      const va = getSortVal(a);
      const vb = getSortVal(b);
      if (va < vb) return -1;
      if (va > vb) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [
    dataset.items,
    scopedItems,
    activeStore,
    selectedLine,
    searchQuery,
    selectedCat,
    selectedPo,
    selectedTier,
    sortBy,
  ]);

  // KPI metrics calculated over scopedItems (so All Boutiques shows exact 4792 / 11067)
  const kpiOrdered = useMemo(
    () => scopedItems.reduce((sum, item) => sum + getOrdered(item), 0),
    [scopedItems],
  );
  const kpiSold = useMemo(
    () => scopedItems.reduce((sum, item) => sum + getSold(item), 0),
    [scopedItems],
  );
  const kpiRevenue = useMemo(
    () => scopedItems.reduce((sum, item) => sum + getSold(item) * item.rtl, 0),
    [scopedItems],
  );
  const kpiPotential = useMemo(
    () => scopedItems.reduce((sum, item) => sum + getOrdered(item) * item.rtl, 0),
    [scopedItems],
  );
  const kpiWholesale = useMemo(
    () => scopedItems.reduce((sum, item) => sum + getOrdered(item) * item.whs, 0),
    [scopedItems],
  );

  const uniqueSkuItems = useMemo(() => aggregateBySku(scopedItems), [scopedItems]);
  const leadersCount = useMemo(
    () =>
      (activeStore ? scopedItems : uniqueSkuItems).filter((item) => {
        const t = getTier(item);
        return t === 'lead' || t === 'out';
      }).length,
    [activeStore, scopedItems, uniqueSkuItems],
  );
  const slowCount = useMemo(
    () => (activeStore ? scopedItems : uniqueSkuItems).filter((item) => getTier(item) === 'slow').length,
    [activeStore, scopedItems, uniqueSkuItems],
  );
  const overallPct = getPct(kpiSold, kpiOrdered);

  const categoryRows = useMemo<BreakdownRow[]>(() => {
    const map = new Map<string, BreakdownRow>();
    for (const item of scopedItems) {
      const prev = map.get(item.cat) ?? { label: item.cat, ordered: 0, sold: 0, revenue: 0 };
      prev.ordered += getOrdered(item);
      prev.sold += getSold(item);
      prev.revenue += getSold(item) * item.rtl;
      map.set(item.cat, prev);
    }
    return [...map.values()].sort((a, b) => b.sold - a.sold || b.ordered - a.ordered);
  }, [scopedItems]);

  const storeRows = useMemo<BreakdownRow[]>(
    () =>
      stores.map((st, idx) => ({
        label: st.name,
        ordered: storeStats[idx].ordered,
        sold: storeStats[idx].sold,
        revenue: storeStats[idx].revenue,
      })),
    [stores, storeStats],
  );

  function handleSelectStore(idx: number | null) {
    setSelectedStoreIdx(idx);
    setGalleryLimit(GALLERY_PAGE_SIZE);
    if (idx !== null && sortBy === 'total') {
      setSortBy('sold');
    } else if (idx === null && sortBy === 'sold') {
      setSortBy('total');
    }
  }

  function handleCsvUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseUploadedBoscoCsv(String(reader.result ?? ''), INITIAL_DATASET);
        setDataset(parsed);
        const totSold = parsed.stores.reduce((s, st) => s + st.soldTotal, 0);
        const totOrd = parsed.stores.reduce((s, st) => s + st.orderedTotal, 0);
        setImportFeedback(`Импортировано: ${formatCount(totSold)} продано / ${formatCount(totOrd)} заказано`);
      } catch (err) {
        setImportFeedback(err instanceof Error ? err.message : 'Ошибка чтения CSV');
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  }

  function handleExportCsv() {
    const csv = exportItemsToCsv(displayedItems);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bosco-luisa-spagnoli-w27-${activeStore ? activeStore.name : 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleExportOrderDatabaseCsv() {
    const csv = exportOrderDatabaseToCsv(dataset.items);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Sell_In_Out_Database_Luisa_Spagnoli_W27.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const navTabs: [TabId, string, typeof LayoutGrid][] = [
    ['gallery', 'Галерея моделей', LayoutGrid],
    ['table', 'Таблица', Table],
    ['cats', 'Категории', PieChart],
    ['sizes', 'Размерная сетка', Ruler],
    ['stores', 'Бутики', Store],
  ];

  const visibleGalleryItems = displayedItems.slice(0, galleryLimit);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card/80">
        <div className="mx-auto max-w-7xl px-6 py-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-baseline gap-3">
                <h1 className="font-serif text-3xl tracking-wide text-foreground">BOSCO DI CILIEGI</h1>
                <span className="text-muted-foreground" aria-hidden="true">×</span>
                <span className="font-serif text-xl text-foreground">Luisa Spagnoli</span>
                <span className="text-xs uppercase tracking-[0.2em] text-primary font-medium">
                  Аналитика продаж {dataset.season}
                </span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Клиент: <b className="text-foreground">{activeStore ? activeStore.name : 'Все бутики'}</b> · Москва ·
                Sell-out {dataset.period} (W27) ·{' '}
                <span className="font-mono text-xs">(Продано / Заказано) × 100</span>
              </p>
            </div>

            <div className="flex flex-col items-stretch gap-2 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvUpload}
                className="hidden"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-accent whitespace-nowrap shrink-0"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Carica CSV / Excel
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-accent whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5" />
                  Экспорт CSV
                </button>
                {isCustomDataset && (
                  <button
                    type="button"
                    onClick={() => {
                      setDataset(INITIAL_DATASET);
                      setImportFeedback(null);
                    }}
                    className="flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs text-muted-foreground hover:text-foreground whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Сброс
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={handleExportOrderDatabaseCsv}
                className="flex items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition hover:opacity-90 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                Scarica Sell in/out CSV
              </button>
            </div>
          </div>

          {importFeedback && (
            <p className="mt-2 font-mono text-xs text-success">{importFeedback}</p>
          )}

          <nav className="mt-5 flex flex-wrap gap-1" aria-label="Разделы аналитики">
            {navTabs.map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition whitespace-nowrap shrink-0 ${
                  activeTab === id
                    ? 'bg-card shadow-sm ring-1 ring-border font-semibold text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </nav>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-xs uppercase tracking-wider text-primary font-medium">Коллекция:</span>
            {['all', ...lines].map((line) => (
              <button
                key={line}
                type="button"
                onClick={() => {
                  setSelectedLine(line);
                  setGalleryLimit(GALLERY_PAGE_SIZE);
                }}
                className={`rounded px-2.5 py-1 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                  selectedLine === line
                    ? 'bg-foreground text-background'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {line === 'all' ? 'Все линии' : line}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-6 py-8">
        <section className="rounded-xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-xl text-foreground">Навигация по бутикам</h2>
              <p className="text-xs text-muted-foreground">
                {stores.length} бутиков Bosco di Ciliegi · выберите бутик для анализа Sell-In и Sell-Out
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <button
                type="button"
                className="flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:border-accent whitespace-nowrap shrink-0"
                onClick={() => handleSelectStore(((selectedStoreIdx ?? 0) - 1 + stores.length) % stores.length)}
              >
                <ChevronLeft className="h-4 w-4" />
                Назад
              </button>
              <span className="font-mono text-xs text-muted-foreground px-1">
                {selectedStoreIdx === null ? '—' : selectedStoreIdx + 1} из {stores.length}
              </span>
              <button
                type="button"
                className="flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:border-accent whitespace-nowrap shrink-0"
                onClick={() => handleSelectStore(((selectedStoreIdx ?? -1) + 1) % stores.length)}
              >
                Вперед
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                className={`rounded-md border px-3 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                  selectedStoreIdx === null
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border hover:border-accent'
                }`}
                onClick={() => handleSelectStore(null)}
              >
                Все бутики ({formatCount(totalOrderedAllStores)} шт.)
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-7">
            {stores.map((store, idx) => {
              const st = storeStats[idx];
              const isSelected = idx === selectedStoreIdx;
              const pct = st.ordered > 0 ? getPct(st.sold, st.ordered) : 0;
              return (
                <button
                  key={store.name}
                  type="button"
                  onClick={() => handleSelectStore(idx)}
                  className={`rounded-lg border p-3 text-left transition ${
                    isSelected
                      ? 'border-accent bg-accent/10 ring-1 ring-accent'
                      : 'border-border hover:border-accent/60'
                  }`}
                >
                  <span className="font-mono text-[10px] text-muted-foreground">#{idx + 1}</span>
                  <div className="mt-1 line-clamp-2 min-h-10 text-sm font-semibold leading-tight text-foreground">
                    {store.name.replace('Luisa Spagnoli ', '')}
                  </div>
                  <div className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                    <MapPin className="h-3 w-3 shrink-0" />
                    <span className="truncate">{store.code ? store.code.split('_')[1] : 'трансфер'}</span>
                  </div>
                  <div className="mt-3 flex items-end justify-between gap-1">
                    <div className="font-mono text-[11px] leading-5">
                      <div>
                        Sell-In <b>{formatCount(st.ordered)}</b>
                      </div>
                      <div className="text-success font-semibold">Прод: {formatCount(st.sold)}</div>
                    </div>
                    <CircularGauge value={pct} size={40} empty={st.ordered === 0} />
                  </div>
                </button>
              );
            })}
          </div>

          {activeStore && activeStore.unmatched > 0 && (
            <p className="mt-3 text-xs text-muted-foreground">
              {activeStore.code
                ? `${formatCount(activeStore.unmatched)} шт. продано по моделям без прямого заказа этого бутика (перемещение / трансфер).`
                : `Для этого бутика нет прямых заказов (Sell-In) — все ${formatCount(activeStore.soldTotal)} проданных ед. учтены как трансфер и доступны в каталоге.`}
            </p>
          )}
        </section>

        <section className="grid grid-cols-2 gap-4 lg:grid-cols-6">
          <KpiCard
            title="Уровень продаж"
            value={kpiOrdered > 0 ? `${overallPct.toFixed(1)}%` : '—'}
            sub="Цель 70%"
          >
            <CircularGauge value={overallPct} size={44} empty={kpiOrdered === 0} />
          </KpiCard>
          <KpiCard
            title="Продано / заказано"
            value={`${formatCount(kpiSold)} / ${formatCount(kpiOrdered)}`}
            sub={`Остаток: ${formatCount(Math.max(kpiOrdered - kpiSold, 0))} шт.`}
          />
          <KpiCard
            title="Фактическая выручка"
            value={formatEuro(kpiRevenue)}
            sub={`Потенциал: ${formatEuro(kpiPotential)}`}
          />
          <KpiCard
            title="Оптовая стоимость"
            value={formatEuro(kpiWholesale)}
            sub={`Наценка ~${kpiWholesale > 0 ? (kpiPotential / kpiWholesale).toFixed(1) : '0'}x`}
          />
          <KpiCard
            title="Ассортимент"
            value={`${formatCount(activeStore ? scopedItems.length : uniqueSkuItems.length)}`}
            sub={`SKU · ${new Set(scopedItems.map((i) => i.po)).size} заказов`}
          />
          <KpiCard
            title="Лидеры (≥70%)"
            value={`${formatCount(leadersCount)}`}
            sub={`${formatCount(slowCount)} моделей ниже 40%`}
          />
        </section>

        {(activeTab === 'gallery' || activeTab === 'table') && (
          <>
            <section className="space-y-3 rounded-xl border border-border bg-card p-4">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setGalleryLimit(GALLERY_PAGE_SIZE);
                  }}
                  placeholder="Поиск по модели, артикулу, цвету или ткани…"
                  className="w-full rounded-md border border-input bg-background py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 text-sm">
                <label className="flex items-center gap-2 text-muted-foreground">
                  <span>Категория:</span>
                  <select
                    value={selectedCat}
                    onChange={(e) => {
                      setSelectedCat(e.target.value);
                      setGalleryLimit(GALLERY_PAGE_SIZE);
                    }}
                    className="rounded-md border border-input bg-background px-2 py-1.5 text-foreground"
                  >
                    <option value="all">Все категории</option>
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center gap-2 text-muted-foreground">
                  <span>Уровень продаж:</span>
                  <select
                    value={selectedTier}
                    onChange={(e) => {
                      setSelectedTier(e.target.value as TierFilter);
                      setGalleryLimit(GALLERY_PAGE_SIZE);
                    }}
                    className="rounded-md border border-input bg-background px-2 py-1.5 text-foreground"
                  >
                    <option value="all">Все уровни</option>
                    <option value="lead">Лидеры (≥ 70%)</option>
                    <option value="mid">Средний (40–69%)</option>
                    <option value="slow">Медленный (&lt; 40%)</option>
                    <option value="out">Распродано (100%)</option>
                    <option value="transfer">Трансфер (без Sell-In)</option>
                  </select>
                </label>

                <label className="flex items-center gap-2 text-muted-foreground">
                  <span>Заказ:</span>
                  <select
                    value={selectedPo}
                    onChange={(e) => {
                      setSelectedPo(e.target.value);
                      setGalleryLimit(GALLERY_PAGE_SIZE);
                    }}
                    className="rounded-md border border-input bg-background px-2 py-1.5 text-foreground"
                  >
                    <option value="all">Все заказы</option>
                    {purchaseOrders.map((po) => (
                      <option key={po} value={po}>
                        PO #{po}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center gap-2 text-muted-foreground">
                  <span>Сортировка:</span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortKey)}
                    className="rounded-md border border-input bg-background px-2 py-1.5 text-foreground"
                  >
                    {Object.entries(SORT_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>

                <span className="ml-auto text-xs text-muted-foreground font-mono">
                  Показано <b className="text-foreground">{formatCount(displayedItems.length)}</b> · Продано{' '}
                  <b className="text-success">
                    {formatCount(displayedItems.reduce((sum, item) => sum + getSold(item), 0))}
                  </b>{' '}
                  шт.
                </span>
              </div>
            </section>

            {activeTab === 'gallery' ? (
              <>
                {displayedItems.length === 0 ? (
                  <div className="rounded-xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
                    Нет моделей, соответствующих выбранным фильтрам.
                  </div>
                ) : (
                  <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {visibleGalleryItems.map((item, idx) => (
                      <ProductCard
                        key={`${item.store}-${item.name}-${item.cc}-${idx}`}
                        item={item}
                        showStore={!activeStore && sortBy !== 'total'}
                        onSelect={setModalItem}
                      />
                    ))}
                  </section>
                )}

                {displayedItems.length > galleryLimit && (
                  <div className="flex items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setGalleryLimit((prev) => prev + GALLERY_PAGE_SIZE)}
                      className="rounded-md border border-border bg-card px-4 py-2 text-sm font-medium hover:border-accent"
                    >
                      Показать ещё {Math.min(GALLERY_PAGE_SIZE, displayedItems.length - galleryLimit)}
                    </button>
                    <button
                      type="button"
                      onClick={() => setGalleryLimit(displayedItems.length)}
                      className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
                    >
                      Показать все ({formatCount(displayedItems.length)})
                    </button>
                  </div>
                )}
              </>
            ) : (
              <SalesTable
                items={displayedItems}
                showStore={!activeStore && sortBy !== 'total'}
                onSelect={setModalItem}
              />
            )}
          </>
        )}

        {activeTab === 'cats' && (
          <BreakdownBars
            rows={categoryRows}
            columnLabel="Категория"
            onRowClick={(cat) => {
              setSelectedCat(cat);
              setActiveTab('gallery');
            }}
          />
        )}

        {activeTab === 'sizes' && (
          <SizeCurveOptimizer
            scopedItems={scopedItems}
            allItems={dataset.items}
            stores={stores}
            activeStore={activeStore}
          />
        )}

        {activeTab === 'stores' && (
          <BreakdownBars
            rows={storeRows}
            columnLabel="Бутик"
            onRowClick={(storeName) => {
              const idx = stores.findIndex((s) => s.name === storeName);
              if (idx !== -1) {
                handleSelectStore(idx);
                setActiveTab('gallery');
              }
            }}
          />
        )}
      </main>

      <ModelDetailModal
        item={modalItem}
        allItems={dataset.items}
        onClose={() => setModalItem(null)}
      />
    </div>
  );
}
