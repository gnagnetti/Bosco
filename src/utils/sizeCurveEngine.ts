import type { SalesItem, StoreSummary } from '../types/sales';
import { getOrdered, getSold } from './salesHelpers';

export type MerchCategory =
  | 'Maglieria'
  | 'Capispalla'
  | 'Abiti/Cerimonia'
  | 'Pantaloni/Gonne'
  | 'Calzature'
  | 'Accessori/Taglia Unica';

export type SizeScale =
  | 'Alfanumerica (XS-XL)'
  | 'Numerica (38-50)'
  | 'Calzature (35-41)'
  | 'Taglia Unica (U)';

export type BuyerActionType = 'confirm' | 'increase' | 'cut' | 'verify';

export interface SizeCurveRow {
  storeName: string;
  storeCode: string;
  category: MerchCategory;
  scale: SizeScale;
  size: string;
  sellIn: number;
  sold: number;
  stock: number;
  hasDiscrepancy: boolean;
  netTransfers: number;
  sellOutPct: number | null;
  categoryAvgSellOutPct: number;
  currentCurvePct: number;
  recommendedCurvePct: number;
  deltaPct: number;
  actionType: BuyerActionType;
  actionLabel: string;
  simulatedOrderQty: number;
}

export interface SizeCurveGroup {
  key: string;
  category: MerchCategory;
  scale: SizeScale;
  totalSellIn: number;
  totalSold: number;
  totalStock: number;
  avgSellOutPct: number;
  rows: SizeCurveRow[];
}

export const MERCH_CATEGORIES: MerchCategory[] = [
  'Maglieria',
  'Capispalla',
  'Abiti/Cerimonia',
  'Pantaloni/Gonne',
  'Calzature',
  'Accessori/Taglia Unica',
];

export const SIZE_SCALES: SizeScale[] = [
  'Alfanumerica (XS-XL)',
  'Numerica (38-50)',
  'Calzature (35-41)',
  'Taglia Unica (U)',
];

const ALPHA_ORDER = ['XS', 'S', 'M', 'L', 'XL'];
const NUM_ORDER = ['36', '38', '40', '42', '44', '46', '48', '50'];
const SHOE_ORDER = ['35', '36', '37', '38', '39', '40', '41'];

const CAT_MAP: Record<string, MerchCategory> = {
  Pullover: 'Maglieria',
  'Polo Shirt': 'Maglieria',
  Top: 'Maglieria',
  Tunic: 'Maglieria',
  'Blouse Shirt': 'Maglieria',
  Corset: 'Maglieria',

  Cape: 'Capispalla',
  Coat: 'Capispalla',
  Fur: 'Capispalla',
  Jacket: 'Capispalla',
  Mantle: 'Capispalla',
  'Padded Jacket': 'Capispalla',
  Parka: 'Capispalla',
  'Pea Coat': 'Capispalla',
  'Quilted Jacket': 'Capispalla',
  Trench: 'Capispalla',
  Waistcoat: 'Capispalla',
  'Winter Jacket': 'Capispalla',

  Dress: 'Abiti/Cerimonia',

  Trousers: 'Pantaloni/Gonne',
  Skirt: 'Pantaloni/Gonne',

  Shoes: 'Calzature',

  Bag: 'Accessori/Taglia Unica',
  Belt: 'Accessori/Taglia Unica',
  Bracelet: 'Accessori/Taglia Unica',
  Brooch: 'Accessori/Taglia Unica',
  Cap: 'Accessori/Taglia Unica',
  Collar: 'Accessori/Taglia Unica',
  Earring: 'Accessori/Taglia Unica',
  Foulard: 'Accessori/Taglia Unica',
  Gloves: 'Accessori/Taglia Unica',
  Hat: 'Accessori/Taglia Unica',
  'Key Ring': 'Accessori/Taglia Unica',
  Necklace: 'Accessori/Taglia Unica',
  Scarf: 'Accessori/Taglia Unica',
  Sunglasses: 'Accessori/Taglia Unica',
  Tie: 'Accessori/Taglia Unica',
};

export function mapMerchCategory(rawCat: string): MerchCategory {
  return CAT_MAP[rawCat] ?? 'Accessori/Taglia Unica';
}

export function detectSizeScale(size: string, category: MerchCategory): SizeScale {
  const s = size.trim().toUpperCase();
  if (category === 'Calzature') {
    return 'Calzature (35-41)';
  }
  if (s === 'U' || s === 'UNI') {
    return 'Taglia Unica (U)';
  }
  if (ALPHA_ORDER.includes(s)) {
    return 'Alfanumerica (XS-XL)';
  }
  if (NUM_ORDER.includes(s)) {
    return 'Numerica (38-50)';
  }
  if (SHOE_ORDER.includes(s)) {
    return 'Calzature (35-41)';
  }
  return 'Taglia Unica (U)';
}

function compareSizesWithinScale(a: string, b: string, scale: SizeScale): number {
  const order =
    scale === 'Alfanumerica (XS-XL)'
      ? ALPHA_ORDER
      : scale === 'Numerica (38-50)'
        ? NUM_ORDER
        : scale === 'Calzature (35-41)'
          ? SHOE_ORDER
          : ['U', 'UNI'];
  const ia = order.indexOf(a.toUpperCase());
  const ib = order.indexOf(b.toUpperCase());
  if (ia !== -1 && ib !== -1) return ia - ib;
  if (ia !== -1) return -1;
  if (ib !== -1) return 1;
  return a.localeCompare(b);
}

function distributeBudget(rows: SizeCurveRow[], budget: number): number[] {
  if (budget <= 0 || rows.length === 0) return rows.map(() => 0);
  const exact = rows.map((r) => (r.recommendedCurvePct / 100) * budget);
  const floored = exact.map((v) => Math.floor(v));
  const rem = budget - floored.reduce((a, b) => a + b, 0);
  const order = exact
    .map((v, i) => ({ i, frac: v - floored[i] }))
    .sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < rem && k < order.length; k++) {
    floored[order[k].i] += 1;
  }
  return floored;
}

export function buildSizeCurveGroups(
  items: SalesItem[],
  storeName: string,
  storeCode: string,
  orderBudget = 0,
): SizeCurveGroup[] {
  // Aggregate raw Sell-In and Venduto by (MerchCategory, SizeScale, Size)
  const groupMap = new Map<
    string,
    {
      category: MerchCategory;
      scale: SizeScale;
      sizes: Map<string, { sellIn: number; sold: number }>;
    }
  >();

  for (const item of items) {
    const category = mapMerchCategory(item.cat);
    for (const [rawSize, [ordered, sold]] of Object.entries(item.sizes)) {
      if (ordered === 0 && sold === 0) continue;
      const size = rawSize === 'UNI' ? 'U' : rawSize;
      const scale = detectSizeScale(size, category);
      const groupKey = `${category}|||${scale}`;
      let group = groupMap.get(groupKey);
      if (!group) {
        group = { category, scale, sizes: new Map() };
        groupMap.set(groupKey, group);
      }
      const prev = group.sizes.get(size) ?? { sellIn: 0, sold: 0 };
      prev.sellIn += ordered;
      prev.sold += sold;
      group.sizes.set(size, prev);
    }
  }

  const groups: SizeCurveGroup[] = [];

  for (const [key, g] of groupMap.entries()) {
    const sortedSizes = [...g.sizes.entries()].sort(([a], [b]) =>
      compareSizesWithinScale(a, b, g.scale),
    );

    const totalSellIn = sortedSizes.reduce((s, [, v]) => s + v.sellIn, 0);
    const totalSold = sortedSizes.reduce((s, [, v]) => s + v.sold, 0);
    const totalStock = sortedSizes.reduce((s, [, v]) => s + Math.max(0, v.sellIn - v.sold), 0);
    const avgSellOutPct = totalSellIn > 0 ? (totalSold / totalSellIn) * 100 : 0;

    // Step 1: compute raw demand index per size using Buyer Algorithm
    const intermediate = sortedSizes.map(([size, { sellIn, sold }]) => {
      const theoreticalStock = sellIn - sold;
      const stock = Math.max(0, theoreticalStock);
      const hasDiscrepancy = theoreticalStock < 0;
      const netTransfers = hasDiscrepancy ? sold - sellIn : 0;
      const sellOutPct = sellIn > 0 ? (sold / sellIn) * 100 : null;

      const currentCurvePct =
        totalSellIn > 0
          ? (sellIn / totalSellIn) * 100
          : totalSold > 0
            ? (sold / totalSold) * 100
            : 100 / sortedSizes.length;

      const pesoVendutoPct =
        totalSold > 0 ? (sold / totalSold) * 100 : currentCurvePct;

      let multiplier = 1.0;

      if (sellOutPct === null) {
        // Sold without direct Sell-In (transfer): strong demand signal (+12%)
        multiplier = 1.12;
      } else if (sellOutPct >= 80) {
        // Rottura anticipata: lost sales correction (+10% to +15%)
        const excessRatio = Math.min(sellOutPct - 80, 20) / 20;
        multiplier = 1.1 + excessRatio * 0.05;
      } else if (sellOutPct <= 40) {
        // Sovrastock / rischio saldo: cut (-15% to -28%)
        const slowRatio = sellOutPct / 40;
        multiplier = 0.72 + slowRatio * 0.13;
      } else if (sellOutPct <= 45) {
        // Borderline slow rotation: gentle reduction (-5% to -12%)
        const borderRatio = (sellOutPct - 40) / 5;
        multiplier = 0.88 + borderRatio * 0.07;
      } else {
        // Equilibrio (45% < SO < 80%): tracks real sold weight with gentle category-relative tilt
        if (avgSellOutPct > 0 && sellOutPct > avgSellOutPct + 12) {
          multiplier = 1.05;
        } else if (avgSellOutPct > 0 && sellOutPct < avgSellOutPct - 15) {
          multiplier = 0.94;
        } else {
          multiplier = 1.0;
        }
      }

      const baseWeight =
        sold === 0 && sellIn > 0
          ? Math.max(currentCurvePct * 0.25, 0.5)
          : pesoVendutoPct;
      const rawDemand = baseWeight * multiplier;

      return {
        size,
        sellIn,
        sold,
        stock,
        hasDiscrepancy,
        netTransfers,
        sellOutPct,
        currentCurvePct,
        rawDemand,
      };
    });

    // Step 2: normalize to 100%
    const sumRaw = intermediate.reduce((s, r) => s + r.rawDemand, 0);

    const rows: SizeCurveRow[] = intermediate.map((r) => {
      const recommendedCurvePct =
        sumRaw > 0 ? (r.rawDemand / sumRaw) * 100 : r.currentCurvePct;
      const deltaPct = recommendedCurvePct - r.currentCurvePct;

      let actionType: BuyerActionType = 'confirm';
      let actionLabel = 'Confermare';

      if (r.hasDiscrepancy) {
        actionType = 'verify';
        actionLabel = `Verifica Stock (+${r.netTransfers} trasf.)`;
      } else if (
        (r.sellOutPct !== null && r.sellOutPct >= 80) ||
        (r.sellOutPct !== null &&
          avgSellOutPct > 0 &&
          r.sellOutPct >= avgSellOutPct + 15 &&
          deltaPct > 0.5)
      ) {
        actionType = 'increase';
        const inc = Math.max(1, Math.round(Math.abs(deltaPct)));
        actionLabel =
          deltaPct >= 0.5
            ? `Aumentare (+${deltaPct.toFixed(1).replace('.', ',')}%)`
            : `Aumentare (+${inc}% quota)`;
      } else if (
        r.sellOutPct !== null &&
        (r.sellOutPct <= 40 || (r.sellOutPct <= 45 && deltaPct <= -1.0))
      ) {
        actionType = 'cut';
        const cutVal = Math.abs(deltaPct) >= 0.5 ? deltaPct.toFixed(1).replace('.', ',') : '-15';
        actionLabel =
          deltaPct <= -0.5
            ? `Tagliare (${cutVal}%)`
            : `Tagliare (-${Math.round((1 - (r.sellOutPct / 45) * 0.85) * 100)}%)`;
      }

      return {
        storeName,
        storeCode,
        category: g.category,
        scale: g.scale,
        size: r.size,
        sellIn: r.sellIn,
        sold: r.sold,
        stock: r.stock,
        hasDiscrepancy: r.hasDiscrepancy,
        netTransfers: r.netTransfers,
        sellOutPct: r.sellOutPct,
        categoryAvgSellOutPct: avgSellOutPct,
        currentCurvePct: r.currentCurvePct,
        recommendedCurvePct,
        deltaPct,
        actionType,
        actionLabel,
        simulatedOrderQty: 0,
      };
    });

    const allocated = distributeBudget(rows, orderBudget);
    rows.forEach((row, idx) => {
      row.simulatedOrderQty = allocated[idx];
    });

    groups.push({
      key,
      category: g.category,
      scale: g.scale,
      totalSellIn,
      totalSold,
      totalStock,
      avgSellOutPct,
      rows,
    });
  }

  // Sort groups by MERCH_CATEGORIES order, then SIZE_SCALES order
  return groups.sort((a, b) => {
    const ci = MERCH_CATEGORIES.indexOf(a.category) - MERCH_CATEGORIES.indexOf(b.category);
    if (ci !== 0) return ci;
    return SIZE_SCALES.indexOf(a.scale) - SIZE_SCALES.indexOf(b.scale);
  });
}

export function computeCompanyBenchmarkPct(allItems: SalesItem[]): number {
  const totalSellIn = allItems.reduce((s, it) => s + getOrdered(it), 0);
  const totalSold = allItems.reduce((s, it) => s + getSold(it), 0);
  return totalSellIn > 0 ? (totalSold / totalSellIn) * 100 : 0;
}

function fmtDec(val: number, decimals = 1): string {
  return val.toFixed(decimals).replace('.', ',');
}

export function exportSizeCurveToCsv(
  groups: SizeCurveGroup[],
  stores: StoreSummary[],
  allItems: SalesItem[],
  activeStore: StoreSummary | null,
  categoryFilter: string,
  scaleFilter: string,
  orderBudget: number,
  exportAllStores: boolean,
): { csv: string; filename: string } {
  const header = [
    'Codice_Negozio',
    'Nome_Punto_Vendita',
    'Categoria_Merceologica',
    'Scala_Taglie',
    'Taglia',
    'Sell_In_Pz',
    'Venduto_01_12_Pz',
    'Giacenza_Attuale_Pz',
    'Sell_Out_Pct',
    'Media_Categoria_Sell_Out_Pct',
    'Curva_Attuale_Pct',
    'Nuova_Curva_Consigliata_Pct',
    'Delta_Pct',
    'Azione_Buyer',
    'Ordine_Simulato_Pz',
  ].join(';');

  let exportRows: SizeCurveRow[] = [];

  if (exportAllStores && !activeStore) {
    for (const st of stores) {
      const stItems = allItems.filter((it) => it.store === st.name);
      const stCode = st.code ? st.code.split('_')[1] ?? st.code : 'TRANSFER';
      const stGroups = buildSizeCurveGroups(stItems, st.name, stCode, orderBudget).filter(
        (g) =>
          (categoryFilter === 'all' || g.category === categoryFilter) &&
          (scaleFilter === 'all' || g.scale === scaleFilter),
      );
      exportRows.push(...stGroups.flatMap((g) => g.rows));
    }
  } else {
    exportRows = groups.flatMap((g) => g.rows);
  }

  const lines = exportRows.map((r) =>
    [
      r.storeCode,
      r.storeName,
      r.category,
      r.scale,
      r.size,
      r.sellIn,
      r.sold,
      r.stock,
      r.sellOutPct !== null ? fmtDec(r.sellOutPct, 1) : 'ND',
      fmtDec(r.categoryAvgSellOutPct, 1),
      fmtDec(r.currentCurvePct, 1),
      fmtDec(r.recommendedCurvePct, 1),
      `${r.deltaPct >= 0 ? '+' : ''}${fmtDec(r.deltaPct, 1)}`,
      r.actionLabel,
      r.simulatedOrderQty,
    ]
      .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
      .join(';'),
  );

  const codeSlug = activeStore
    ? activeStore.code
      ? (activeStore.code.split('_')[1] ?? activeStore.code)
      : 'Crocus'
    : exportAllStores
      ? 'MultiNegozio'
      : 'TuttiNegozi';
  const today = new Date().toISOString().slice(0, 10);

  return {
    csv: '\uFEFF' + [header, ...lines].join('\n'),
    filename: `Curva_Taglie_Ottimizzata_${codeSlug}_${today}.csv`,
  };
}
