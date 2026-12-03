export interface StoreSummary {
  code: string | null;
  name: string;
  soldTotal: number;
  orderedTotal: number;
  unmatched: number;
}

export type SizeBreakdown = Record<string, [number, number]>; // [ordered, sold]

export interface SalesItem {
  store: string;
  name: string;
  num: string;
  color: string;
  cc: string;
  cat: string;
  line: string;
  img: string;
  whs: number;
  rtl: number;
  po: string;
  fab: string;
  sizes: SizeBreakdown;
}

export interface SalesDataset {
  period: string;
  season: string;
  stores: StoreSummary[];
  items: SalesItem[];
}

export type TabId = 'gallery' | 'table' | 'cats' | 'sizes' | 'stores';

export type SortKey = 'sold' | 'total' | 'units' | 'whs' | 'rtl' | 'name';

export type PerformanceTier = 'out' | 'lead' | 'mid' | 'slow' | 'transfer';

export type TierFilter = 'all' | 'lead' | 'mid' | 'slow' | 'out' | 'transfer';
