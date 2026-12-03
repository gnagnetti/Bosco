import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { SalesItem, StoreSummary } from '../types/sales';
import { formatCount } from '../utils/salesHelpers';
import {
  MERCH_CATEGORIES,
  SIZE_SCALES,
  buildSizeCurveGroups,
  computeCompanyBenchmarkPct,
  exportSizeCurveToCsv,
  type BuyerActionType,
  type SizeCurveGroup,
} from '../utils/sizeCurveEngine';

interface SizeCurveOptimizerProps {
  scopedItems: SalesItem[];
  allItems: SalesItem[];
  stores: StoreSummary[];
  activeStore: StoreSummary | null;
}

const ACTION_STYLES: Record<
  BuyerActionType,
  { text: string; bg: string; Icon: typeof CheckCircle2 }
> = {
  confirm: {
    text: 'text-success',
    bg: 'bg-success/10 border-success/25',
    Icon: CheckCircle2,
  },
  increase: {
    text: 'text-sky-700',
    bg: 'bg-sky-50 border-sky-200',
    Icon: TrendingUp,
  },
  cut: {
    text: 'text-destructive',
    bg: 'bg-destructive/10 border-destructive/25',
    Icon: TrendingDown,
  },
  verify: {
    text: 'text-amber-700',
    bg: 'bg-amber-50 border-amber-200',
    Icon: AlertTriangle,
  },
};

function fmtPct(val: number): string {
  return `${val.toFixed(1).replace('.', ',')}%`;
}

export function SizeCurveOptimizer({
  scopedItems,
  allItems,
  stores,
  activeStore,
}: SizeCurveOptimizerProps) {
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [scaleFilter, setScaleFilter] = useState<string>('all');
  const [orderBudgetInput, setOrderBudgetInput] = useState<string>('500');
  const [exportMultiStore, setExportMultiStore] = useState<boolean>(true);

  const orderBudget = Math.max(0, parseInt(orderBudgetInput, 10) || 0);
  const storeName = activeStore ? activeStore.name : 'Tutti i negozi (Bosco di Ciliegi)';
  const storeCode = activeStore
    ? activeStore.code
      ? (activeStore.code.split('_')[1] ?? activeStore.code)
      : 'CROCUS'
    : 'ALL';

  const allGroups = useMemo(
    () => buildSizeCurveGroups(scopedItems, storeName, storeCode, orderBudget),
    [scopedItems, storeName, storeCode, orderBudget],
  );

  const filteredGroups = useMemo(
    () =>
      allGroups.filter(
        (g) =>
          (categoryFilter === 'all' || g.category === categoryFilter) &&
          (scaleFilter === 'all' || g.scale === scaleFilter),
      ),
    [allGroups, categoryFilter, scaleFilter],
  );

  const companyBenchmarkPct = useMemo(
    () => computeCompanyBenchmarkPct(allItems),
    [allItems],
  );

  const summary = useMemo(() => {
    const sellIn = filteredGroups.reduce((s, g) => s + g.totalSellIn, 0);
    const sold = filteredGroups.reduce((s, g) => s + g.totalSold, 0);
    const stock = filteredGroups.reduce((s, g) => s + g.totalStock, 0);
    const transfers = filteredGroups
      .flatMap((g) => g.rows)
      .reduce((s, r) => s + r.netTransfers, 0);
    const sellOutPct = sellIn > 0 ? (sold / sellIn) * 100 : 0;
    const deltaVsBenchmark = sellOutPct - companyBenchmarkPct;
    return { sellIn, sold, stock, transfers, sellOutPct, deltaVsBenchmark };
  }, [filteredGroups, companyBenchmarkPct]);

  // Select multi-size groups for side-by-side comparative bar chart
  const chartGroups = useMemo(
    () => filteredGroups.filter((g) => g.rows.length > 1),
    [filteredGroups],
  );

  function handleExportCsv() {
    const { csv, filename } = exportSizeCurveToCsv(
      filteredGroups,
      stores,
      allItems,
      activeStore,
      categoryFilter,
      scaleFilter,
      orderBudget,
      exportMultiStore,
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls Toolbar */}
      <section className="rounded-xl border border-border bg-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl text-foreground">
              Analisi Sell-Out e Ottimizzazione Curva Taglie
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Cut-off 01/12/2026 (vendite a prezzo pieno al 30/11) · Punto vendita:{' '}
              <b className="text-foreground">{storeName}</b> · Scale taglie separate e normalizzate al 100%
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {!activeStore && (
              <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={exportMultiStore}
                  onChange={(e) => setExportMultiStore(e.target.checked)}
                  className="rounded border-input accent-primary"
                />
                <span>Esporta dettaglio per singolo negozio</span>
              </label>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4" />
              Esporta in CSV
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 border-t border-border pt-4 text-sm">
          <label className="flex items-center gap-2 text-muted-foreground">
            <span>Categoria:</span>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-md border border-input bg-background px-2.5 py-1.5 text-foreground"
            >
              <option value="all">Tutte le categorie</option>
              {MERCH_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2 text-muted-foreground">
            <span>Scala Taglie:</span>
            <select
              value={scaleFilter}
              onChange={(e) => setScaleFilter(e.target.value)}
              className="rounded-md border border-input bg-background px-2.5 py-1.5 text-foreground"
            >
              <option value="all">Tutte le scale</option>
              {SIZE_SCALES.map((sc) => (
                <option key={sc} value={sc}>
                  {sc}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2 text-muted-foreground ml-auto">
            <span>Simulatore Ordine (pz):</span>
            <input
              type="number"
              min={0}
              max={100000}
              step={10}
              value={orderBudgetInput}
              onChange={(e) => setOrderBudgetInput(e.target.value)}
              className="w-24 rounded-md border border-input bg-background px-2.5 py-1.5 font-mono text-right text-foreground"
            />
          </label>
        </div>
      </section>

      {/* KPI Summary Strip */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Totale Sell-In (pz)</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-foreground">
            {formatCount(summary.sellIn)}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {filteredGroups.length} curve categoria/scala attive
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Venduto al 01/12 (pz)</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-success">
            {formatCount(summary.sold)}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            Vendite nette a prezzo pieno al 30/11
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Giacenza Residua (pz)</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-foreground">
            {formatCount(summary.stock)}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {summary.transfers > 0
              ? `Incl. ${formatCount(summary.transfers)} pz da trasferimenti netti`
              : 'Quadratura Sell-In − Venduto verificata'}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Sell-Out Medio vs Benchmark</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-foreground">
              {summary.sellIn > 0 ? fmtPct(summary.sellOutPct) : 'ND'}
            </span>
            {summary.sellIn > 0 && (
              <span
                className={`font-mono text-xs font-semibold ${
                  summary.deltaVsBenchmark >= 0 ? 'text-success' : 'text-destructive'
                }`}
              >
                {summary.deltaVsBenchmark >= 0 ? '+' : ''}
                {summary.deltaVsBenchmark.toFixed(1).replace('.', ',')} pp
              </span>
            )}
          </div>
          <div className="mt-1 text-xs text-muted-foreground font-mono">
            Benchmark aziendale: {fmtPct(companyBenchmarkPct)}
          </div>
        </div>
      </section>

      {/* Side-by-side Comparative Bar Chart */}
      {chartGroups.length > 0 && (
        <section className="rounded-xl border border-border bg-card p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-serif text-xl text-foreground">
                Grafico Comparativo: Curva Attuale vs Nuova Curva Ottimizzata
              </h3>
              <p className="text-xs text-muted-foreground">
                Confronto percentuale affiancato per singola scala taglie (rotture ≥ 80% incrementate, sovrastock ≤ 40% ridotto)
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-muted-foreground/40" />
                Curva Attuale %
              </span>
              <span className="flex items-center gap-1.5 text-foreground font-medium">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-primary" />
                Nuova Curva Consigliata %
              </span>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {chartGroups.map((group) => {
              const maxPct = Math.max(
                ...group.rows.flatMap((r) => [r.currentCurvePct, r.recommendedCurvePct]),
                10,
              );
              return (
                <div key={group.key} className="rounded-lg border border-border bg-background p-4 space-y-3">
                  <div className="flex items-baseline justify-between gap-2 border-b border-border pb-2">
                    <div>
                      <span className="font-semibold text-sm text-foreground">{group.category}</span>
                      <span className="ml-2 text-xs text-muted-foreground">· {group.scale}</span>
                    </div>
                    <span className="font-mono text-xs text-muted-foreground">
                      SO media {fmtPct(group.avgSellOutPct)}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {group.rows.map((row) => {
                      const curW = (row.currentCurvePct / maxPct) * 100;
                      const recW = (row.recommendedCurvePct / maxPct) * 100;
                      return (
                        <div key={row.size} className="grid grid-cols-[44px_1fr_92px] items-center gap-2 text-xs">
                          <span className="font-mono font-semibold text-foreground">{row.size}</span>
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <div className="h-2 flex-1 rounded-sm bg-muted overflow-hidden">
                                <div
                                  className="h-full bg-muted-foreground/45"
                                  style={{ width: `${curW}%` }}
                                />
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="h-2 flex-1 rounded-sm bg-muted overflow-hidden">
                                <div
                                  className="h-full bg-primary"
                                  style={{ width: `${recW}%` }}
                                />
                              </div>
                            </div>
                          </div>
                          <div className="text-right font-mono leading-tight">
                            <div className="text-muted-foreground">{fmtPct(row.currentCurvePct)}</div>
                            <div className="font-semibold text-foreground">
                              {fmtPct(row.recommendedCurvePct)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Analytical Tables separated by Categoria + Scala Taglie */}
      {filteredGroups.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
          Nessun dato disponibile per i filtri selezionati.
        </div>
      ) : (
        <div className="space-y-6">
          {filteredGroups.map((group) => (
            <SizeCurveGroupTable
              key={group.key}
              group={group}
              orderBudget={orderBudget}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function SizeCurveGroupTable({
  group,
  orderBudget,
}: {
  group: SizeCurveGroup;
  orderBudget: number;
}) {
  const sumCurrent = group.rows.reduce((s, r) => s + r.currentCurvePct, 0);
  const sumRecommended = group.rows.reduce((s, r) => s + r.recommendedCurvePct, 0);
  const sumSimOrder = group.rows.reduce((s, r) => s + r.simulatedOrderQty, 0);

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-3">
        <div className="flex flex-wrap items-baseline gap-2">
          <h3 className="font-serif text-lg font-semibold text-foreground">{group.category}</h3>
          <span className="text-xs text-muted-foreground">· {group.scale}</span>
        </div>
        <div className="flex flex-wrap items-center gap-4 font-mono text-xs text-muted-foreground">
          <span>
            Sell-In: <b className="text-foreground">{formatCount(group.totalSellIn)}</b> pz
          </span>
          <span>
            Venduto: <b className="text-success">{formatCount(group.totalSold)}</b> pz
          </span>
          <span>
            Media SO: <b className="text-foreground">{fmtPct(group.avgSellOutPct)}</b>
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-3 py-2.5 whitespace-nowrap">Categoria</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Taglia</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">Sell-In (pz)</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">Venduto 1/12 (pz)</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">Giacenza (pz)</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">Sell-Out %</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">Curva Attuale %</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">Nuova Curva Consigliata %</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">Delta %</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Azione Buyer (Alert)</th>
              {orderBudget > 0 && (
                <th className="px-3 py-2.5 text-right whitespace-nowrap">
                  Ordine ({formatCount(orderBudget)} pz)
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {group.rows.map((row) => {
              const style = ACTION_STYLES[row.actionType];
              const ActionIcon = style.Icon;
              return (
                <tr key={row.size} className="border-t border-border hover:bg-muted/35">
                  <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">{row.category}</td>
                  <td className="px-3 py-2 font-mono font-semibold text-foreground whitespace-nowrap">
                    {row.size}
                  </td>
                  <td className="px-3 py-2 text-right font-mono">{formatCount(row.sellIn)}</td>
                  <td className="px-3 py-2 text-right font-mono font-semibold text-success">
                    {formatCount(row.sold)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono">{formatCount(row.stock)}</td>
                  <td className="px-3 py-2 text-right font-mono font-medium">
                    {row.sellOutPct !== null ? fmtPct(row.sellOutPct) : 'ND'}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-muted-foreground">
                    {fmtPct(row.currentCurvePct)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-semibold text-foreground">
                    {fmtPct(row.recommendedCurvePct)}
                  </td>
                  <td
                    className={`px-3 py-2 text-right font-mono font-medium ${
                      row.deltaPct > 0.2
                        ? 'text-sky-700'
                        : row.deltaPct < -0.2
                          ? 'text-destructive'
                          : 'text-muted-foreground'
                    }`}
                  >
                    {row.deltaPct >= 0 ? '+' : ''}
                    {row.deltaPct.toFixed(1).replace('.', ',')}%
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium ${style.bg} ${style.text}`}
                    >
                      <ActionIcon className="h-3.5 w-3.5 shrink-0" />
                      {row.actionLabel}
                    </span>
                  </td>
                  {orderBudget > 0 && (
                    <td className="px-3 py-2 text-right font-mono font-semibold text-primary">
                      {formatCount(row.simulatedOrderQty)}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
          <tfoot className="border-t-2 border-border bg-muted/30 font-mono text-xs font-semibold">
            <tr>
              <td className="px-3 py-2 font-sans" colSpan={2}>
                Totale {group.category} ({group.scale})
              </td>
              <td className="px-3 py-2 text-right">{formatCount(group.totalSellIn)}</td>
              <td className="px-3 py-2 text-right text-success">{formatCount(group.totalSold)}</td>
              <td className="px-3 py-2 text-right">{formatCount(group.totalStock)}</td>
              <td className="px-3 py-2 text-right">{fmtPct(group.avgSellOutPct)}</td>
              <td className="px-3 py-2 text-right">{fmtPct(sumCurrent)}</td>
              <td className="px-3 py-2 text-right">{fmtPct(sumRecommended)}</td>
              <td className="px-3 py-2 text-right">0,0%</td>
              <td className="px-3 py-2 font-sans text-muted-foreground font-normal">
                Curva normalizzata al 100%
              </td>
              {orderBudget > 0 && (
                <td className="px-3 py-2 text-right text-primary">{formatCount(sumSimOrder)}</td>
              )}
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
