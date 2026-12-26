import React from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  Lightbulb,
  Receipt,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type {
  Expense,
  Product,
  ProductStockSummary,
  Transaction,
} from '../types';
import type { MonthlyInsights } from '../lib/analytics';
import {
  formatINR,
  formatMonthLabel,
  formatShortDate,
  formatSignedINR,
} from '../lib/format';
import { QuickTextEntry } from './QuickTextEntry';
import type { EntryMode } from './EntryModal';

interface HomeTabProps {
  insights: MonthlyInsights;
  products: Product[];
  transactions: Transaction[];
  expenses: Expense[];
  stockMap: Map<string, ProductStockSummary>;
  enteredBy: string;
  onOpenEntry: (mode: EntryMode, productId?: string) => void;
  onGoToInsights: () => void;
  onGoToLedger: () => void;
  onSaveTransaction: (tx: Transaction, newOrUpdatedProduct?: Product) => Promise<void>;
  onSaveExpense: (exp: Expense) => Promise<void>;
}

export const HomeTab: React.FC<HomeTabProps> = ({
  insights,
  products,
  transactions,
  expenses,
  stockMap,
  enteredBy,
  onOpenEntry,
  onGoToInsights,
  onGoToLedger,
  onSaveTransaction,
  onSaveExpense,
}) => {
  // Combine recent 6 entries across transactions & expenses
  const recentFeed = [
    ...transactions.map((t) => ({
      id: t.id,
      date: t.date,
      createdAt: t.createdAt,
      kind: t.type as 'sale' | 'purchase',
      title: t.productName,
      subtitle: `${t.quantity} unit${t.quantity > 1 ? 's' : ''} • ${t.paymentMode}${
        t.partyName ? ` • ${t.partyName}` : ''
      }`,
      amount: t.totalAmount,
      profit: t.profit,
      enteredBy: t.enteredBy,
    })),
    ...expenses.map((e) => ({
      id: e.id,
      date: e.date,
      createdAt: e.createdAt,
      kind: 'expense' as const,
      title: e.category,
      subtitle: `${e.description || e.category} • ${e.paymentMode}`,
      amount: e.amount,
      profit: undefined,
      enteredBy: e.enteredBy,
    })),
  ]
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.createdAt.localeCompare(a.createdAt);
    })
    .slice(0, 6);

  const urgentTip =
    insights.advisorTips.find((t) => t.severity === 'danger') ||
    insights.advisorTips.find((t) => t.severity === 'warning') ||
    insights.advisorTips[0];

  const isProfit = insights.netProfit >= 0;

  return (
    <div className="space-y-4">
      {/* Big 1-Tap Action Buttons */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => onOpenEntry('sale')}
          className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 px-3 py-4 text-white shadow-sm transition active:scale-[0.98]"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20">
            <ArrowUpRight className="h-6 w-6" />
          </span>
          <span className="text-sm font-bold">+ Sale</span>
          <span className="text-[11px] text-emerald-100">Motor Out</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenEntry('purchase')}
          className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-[#0f4c81] px-3 py-4 text-white shadow-sm transition active:scale-[0.98]"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20">
            <ArrowDownLeft className="h-6 w-6" />
          </span>
          <span className="text-sm font-bold">+ Purchase</span>
          <span className="text-[11px] text-blue-100">Stock In</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenEntry('expense')}
          className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-amber-600 px-3 py-4 text-white shadow-sm transition active:scale-[0.98]"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20">
            <Receipt className="h-6 w-6" />
          </span>
          <span className="text-sm font-bold">+ Expense</span>
          <span className="text-[11px] text-amber-100">Rent / Auto</span>
        </button>
      </div>

      {/* Plain-Text Quick Entry Box */}
      <QuickTextEntry
        products={products}
        stockMap={stockMap}
        enteredBy={enteredBy}
        onSaveTransaction={onSaveTransaction}
        onSaveExpense={onSaveExpense}
      />

      {/* Month Profit Snapshot Card */}
      <div
        onClick={onGoToInsights}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onGoToInsights();
        }}
        className="cursor-pointer rounded-2xl bg-gradient-to-br from-[#0f4c81] to-[#16365c] p-4 text-white shadow-md transition active:scale-[0.99]"
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-blue-200">
              {formatMonthLabel(insights.monthKey)} • Net Profit
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold tracking-tight">
                {formatSignedINR(insights.netProfit)}
              </span>
              <span
                className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-bold ${
                  isProfit
                    ? 'bg-emerald-400/20 text-emerald-200'
                    : 'bg-rose-400/25 text-rose-200'
                }`}
              >
                {isProfit ? (
                  <TrendingUp className="h-3.5 w-3.5" />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5" />
                )}
                {insights.netMarginPct.toFixed(1)}%
              </span>
            </div>
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10">
            <ChevronRight className="h-5 w-5" />
          </span>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/15 pt-3 text-xs">
          <div>
            <p className="text-blue-200">Total Sales</p>
            <p className="mt-0.5 text-sm font-bold">
              {formatINR(insights.totalRevenue)}
            </p>
          </div>
          <div>
            <p className="text-blue-200">Motor Profit</p>
            <p className="mt-0.5 text-sm font-bold text-emerald-300">
              {formatSignedINR(insights.grossProfit)}
            </p>
          </div>
          <div>
            <p className="text-blue-200">Shop Expenses</p>
            <p className="mt-0.5 text-sm font-bold text-amber-300">
              -{formatINR(insights.totalExpenses)}
            </p>
          </div>
        </div>
      </div>

      {/* Top Advisor Alert */}
      {urgentTip && (
        <button
          type="button"
          onClick={onGoToInsights}
          className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition active:scale-[0.99] ${
            urgentTip.severity === 'danger'
              ? 'border-rose-200 bg-rose-50'
              : urgentTip.severity === 'warning'
                ? 'border-amber-200 bg-amber-50'
                : 'border-blue-200 bg-blue-50'
          }`}
        >
          <span
            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
              urgentTip.severity === 'danger'
                ? 'bg-rose-100 text-rose-700'
                : urgentTip.severity === 'warning'
                  ? 'bg-amber-100 text-amber-700'
                  : 'bg-blue-100 text-[#0f4c81]'
            }`}
          >
            {urgentTip.severity === 'danger' || urgentTip.severity === 'warning' ? (
              <AlertTriangle className="h-4 w-4" />
            ) : (
              <Lightbulb className="h-4 w-4" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Profit Tip
              </span>
              <span className="text-xs font-bold text-[#0f4c81]">
                View All Insights →
              </span>
            </div>
            <p className="mt-0.5 text-sm font-bold text-slate-900">
              {urgentTip.title}
            </p>
            <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
              {urgentTip.detail}
            </p>
          </div>
        </button>
      )}

      {/* Recent Activity */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Recent Entries</h3>
          <button
            type="button"
            onClick={onGoToLedger}
            className="text-xs font-semibold text-[#0f4c81]"
          >
            See All →
          </button>
        </div>

        {recentFeed.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            No entries yet. Tap <strong>+ Purchase</strong> or <strong>+ Sale</strong>{' '}
            above to start!
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentFeed.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      item.kind === 'sale'
                        ? 'bg-emerald-50 text-emerald-700'
                        : item.kind === 'purchase'
                          ? 'bg-blue-50 text-[#0f4c81]'
                          : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {item.kind === 'sale' ? (
                      <ArrowUpRight className="h-4 w-4" />
                    ) : item.kind === 'purchase' ? (
                      <ArrowDownLeft className="h-4 w-4" />
                    ) : (
                      <Receipt className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {item.title}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {formatShortDate(item.date)} • {item.subtitle}
                    </p>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <p
                    className={`text-sm font-bold ${
                      item.kind === 'sale'
                        ? 'text-emerald-700'
                        : item.kind === 'expense'
                          ? 'text-amber-700'
                          : 'text-slate-900'
                    }`}
                  >
                    {item.kind === 'sale' ? '+' : '-'}
                    {formatINR(item.amount)}
                  </p>
                  {item.kind === 'sale' && item.profit !== undefined && (
                    <p
                      className={`text-[11px] font-bold ${
                        item.profit >= 0 ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {item.profit >= 0 ? 'Profit ' : 'Loss '}
                      {formatSignedINR(item.profit)}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
