import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Package,
  PackagePlus,
  Search,
} from 'lucide-react';
import type { Product, ProductStockSummary } from '../types';
import { formatINR, formatSignedINR } from '../lib/format';
import type { EntryMode } from './EntryModal';

interface StockTabProps {
  products: Product[];
  stockMap: Map<string, ProductStockSummary>;
  onOpenEntry: (mode: EntryMode, productId?: string) => void;
}

type StockFilter = 'all' | 'in_stock' | 'low' | 'unsold';

export const StockTab: React.FC<StockTabProps> = ({
  products,
  stockMap,
  onOpenEntry,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<StockFilter>('all');

  const summaries = useMemo(() => {
    const all = products
      .map((p) => stockMap.get(p.id))
      .filter((s): s is ProductStockSummary => Boolean(s));

    const q = query.trim().toLowerCase();
    return all
      .filter((s) => {
        if (filter === 'in_stock' && s.currentStock <= 0) return false;
        if (filter === 'low' && s.currentStock > 2) return false;
        if (filter === 'unsold' && !(s.currentStock > 0 && s.soldQty === 0)) {
          return false;
        }
        if (!q) return true;
        return `${s.product.name} ${s.product.brand} ${s.product.hp} ${s.product.category} ${s.product.phase} ${s.product.specs}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => b.stockValue - a.stockValue);
  }, [products, stockMap, query, filter]);

  const totals = useMemo(() => {
    let units = 0;
    let value = 0;
    let unsoldModels = 0;
    for (const s of stockMap.values()) {
      if (s.currentStock > 0) {
        units += s.currentStock;
        value += s.stockValue;
        if (s.soldQty === 0) unsoldModels += 1;
      }
    }
    return { units, value, models: products.length, unsoldModels };
  }, [products.length, stockMap]);

  return (
    <div className="space-y-4">
      {/* Stock Summary Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs">
          <p className="text-[11px] font-semibold text-slate-500">Models Saved</p>
          <p className="mt-0.5 text-xl font-extrabold text-slate-900">
            {totals.models}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs">
          <p className="text-[11px] font-semibold text-slate-500">Units in Shop</p>
          <p className="mt-0.5 text-xl font-extrabold text-[#0f4c81]">
            {totals.units}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs">
          <p className="text-[11px] font-semibold text-slate-500">Stock Value</p>
          <p className="mt-0.5 truncate text-lg font-extrabold text-emerald-700">
            {formatINR(totals.value)}
          </p>
        </div>
      </div>

      {/* Search & Add Button */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search brand, HP, borewell, openwell..."
            className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-3 text-sm text-slate-900 focus:border-[#0f4c81] focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => onOpenEntry('purchase')}
          className="flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0f4c81] px-3.5 text-xs font-bold text-white shadow-xs active:bg-[#0c3d68]"
        >
          <PackagePlus className="h-4 w-4" />
          Add Stock
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'all', label: `All (${products.length})` },
            { id: 'in_stock', label: 'In Stock' },
            { id: 'low', label: 'Low / Out (≤2)' },
            { id: 'unsold', label: `Never Sold (${totals.unsoldModels})` },
          ] as const
        ).map((pill) => (
          <button
            key={pill.id}
            type="button"
            onClick={() => setFilter(pill.id)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              filter === pill.id
                ? 'bg-[#0f4c81] text-white'
                : 'border border-slate-200 bg-white text-slate-600'
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {/* Motor Cards */}
      {summaries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <Package className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-semibold text-slate-700">
            No motors match this filter
          </p>
          <p className="mt-1 text-xs text-slate-500">
            When you record a purchase, every motor is automatically saved here for
            easy 1-tap selling later.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {summaries.map((s) => {
            const p = s.product;
            const isUnsold = s.currentStock > 0 && s.soldQty === 0;
            return (
              <div
                key={p.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-slate-900">{p.name}</h4>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {p.category} • {p.brand} • {p.hp}
                      {p.specs ? ` • ${p.specs}` : ''}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold ${
                      s.currentStock <= 0
                        ? 'bg-rose-100 text-rose-700'
                        : s.currentStock <= 2
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {s.currentStock} in stock
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs">
                  <div>
                    <span className="text-slate-500">Avg Buy</span>
                    <p className="font-bold text-slate-900">
                      {formatINR(s.avgBuyPrice)}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Stock Cash</span>
                    <p className="font-bold text-slate-900">
                      {formatINR(s.stockValue)}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Profit Earned</span>
                    <p
                      className={`font-bold ${
                        s.totalProfit > 0
                          ? 'text-emerald-700'
                          : s.totalProfit < 0
                            ? 'text-rose-600'
                            : 'text-slate-500'
                      }`}
                    >
                      {s.soldQty > 0 ? formatSignedINR(s.totalProfit) : 'Not sold yet'}
                    </p>
                  </div>
                </div>

                {isUnsold && (
                  <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800">
                    Purchased ({s.purchasedQty} units) — never sold yet. Ready to pick
                    when a customer asks!
                  </p>
                )}

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenEntry('sale', p.id)}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white active:bg-emerald-700"
                  >
                    <ArrowUpRight className="h-4 w-4" />
                    Sell This Motor
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenEntry('purchase', p.id)}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-[#0f4c81]/30 bg-blue-50 py-2.5 text-xs font-bold text-[#0f4c81] active:bg-blue-100"
                  >
                    <ArrowDownLeft className="h-4 w-4" />
                    Restock (Buy)
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
