import React from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  CheckCircle2,
  Download,
  Lightbulb,
  PackageX,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { MonthlyInsights } from '../lib/analytics';
import { formatINR, formatMonthLabel, formatSignedINR } from '../lib/format';

interface InsightsTabProps {
  insights: MonthlyInsights;
  selectedMonth: string;
  availableMonths: string[];
  onChangeMonth: (month: string) => void;
  onExportExcel: () => Promise<void>;
  exporting: boolean;
}

export const InsightsTab: React.FC<InsightsTabProps> = ({
  insights,
  selectedMonth,
  availableMonths,
  onChangeMonth,
  onExportExcel,
  exporting,
}) => {
  const isNetPositive = insights.netProfit >= 0;
  const maxProductProfit = Math.max(
    1,
    ...insights.topProfitProducts.map((p) => Math.max(0, p.profit))
  );

  return (
    <div className="space-y-4">
      {/* Month Picker + Excel Export */}
      <div className="flex items-center justify-between gap-2">
        <select
          value={selectedMonth}
          onChange={(e) => onChangeMonth(e.target.value)}
          className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:border-[#0f4c81] focus:outline-none"
        >
          {availableMonths.map((m) => (
            <option key={m} value={m}>
              {formatMonthLabel(m)}
            </option>
          ))}
          <option value="all">All Time</option>
        </select>

        <button
          type="button"
          disabled={exporting}
          onClick={onExportExcel}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0f4c81] px-3.5 py-2.5 text-xs font-bold text-white shadow-xs active:bg-[#0c3d68] disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          {exporting ? 'Exporting...' : 'Excel Report'}
        </button>
      </div>

      {/* Profit & Loss Statement Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {formatMonthLabel(selectedMonth)} — True Net Profit
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span
                className={`text-3xl font-extrabold ${
                  isNetPositive ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {formatSignedINR(insights.netProfit)}
              </span>
              <span
                className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-bold ${
                  isNetPositive
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {isNetPositive ? (
                  <TrendingUp className="h-3.5 w-3.5" />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5" />
                )}
                {insights.netMarginPct.toFixed(1)}% net
              </span>
            </div>
          </div>
          <span className="rounded-xl bg-slate-100 px-3 py-1.5 text-right text-xs">
            <span className="block text-slate-500">Units Sold</span>
            <strong className="text-base text-slate-900">
              {insights.unitsSoldCount}
            </strong>
          </span>
        </div>

        {/* Clear P&L Waterfall */}
        <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-600">Total Sales Revenue</span>
            <span className="font-bold text-slate-900">
              {formatINR(insights.totalRevenue)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">− Purchase Cost of Sold Motors</span>
            <span className="font-semibold text-slate-700">
              -{formatINR(insights.totalCogs)}
            </span>
          </div>
          <div className="flex justify-between rounded-lg bg-emerald-50/70 px-2.5 py-1.5 font-bold">
            <span className="text-emerald-900">
              = Gross Profit ({insights.grossMarginPct.toFixed(1)}% margin)
            </span>
            <span className="text-emerald-700">
              {formatSignedINR(insights.grossProfit)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">− Shop Expenses (Rent, Transport, etc.)</span>
            <span className="font-semibold text-amber-700">
              -{formatINR(insights.totalExpenses)}
            </span>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold">
            <span className="text-slate-900">= True Net Profit / Loss</span>
            <span className={isNetPositive ? 'text-emerald-700' : 'text-rose-700'}>
              {formatSignedINR(insights.netProfit)}
            </span>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs">
          <div>
            <span className="text-slate-500">Purchases This Period</span>
            <p className="font-bold text-slate-900">
              {formatINR(insights.totalPurchasesSpend)}
            </p>
          </div>
          <div>
            <span className="text-slate-500">Cash Tied in Unsold Stock</span>
            <p className="font-bold text-[#0f4c81]">
              {formatINR(insights.totalStockValue)} ({insights.totalUnitsInStock} pcs)
            </p>
          </div>
        </div>
      </div>

      {/* Actionable Advice: How to Reduce Loss & Make More Profit */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-[#0f4c81]">
            <Lightbulb className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              How to Reduce Loss & Grow Profit
            </h3>
            <p className="text-xs text-slate-500">
              Actionable recommendations from your shop numbers
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          {insights.advisorTips.map((tip) => (
            <div
              key={tip.id}
              className={`rounded-xl border p-3 ${
                tip.severity === 'danger'
                  ? 'border-rose-200 bg-rose-50/70'
                  : tip.severity === 'warning'
                    ? 'border-amber-200 bg-amber-50/70'
                    : tip.severity === 'success'
                      ? 'border-emerald-200 bg-emerald-50/70'
                      : 'border-blue-200 bg-blue-50/60'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {tip.severity === 'danger' || tip.severity === 'warning' ? (
                    <AlertTriangle
                      className={`h-4 w-4 shrink-0 ${
                        tip.severity === 'danger'
                          ? 'text-rose-600'
                          : 'text-amber-600'
                      }`}
                    />
                  ) : (
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 ${
                        tip.severity === 'success'
                          ? 'text-emerald-600'
                          : 'text-[#0f4c81]'
                      }`}
                    />
                  )}
                  <h4 className="text-xs font-extrabold text-slate-900">
                    {tip.title}
                  </h4>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    tip.severity === 'danger'
                      ? 'bg-rose-200/80 text-rose-900'
                      : tip.severity === 'warning'
                        ? 'bg-amber-200/80 text-amber-900'
                        : tip.severity === 'success'
                          ? 'bg-emerald-200/80 text-emerald-900'
                          : 'bg-blue-200/80 text-blue-900'
                  }`}
                >
                  {tip.badge}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                {tip.detail}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Best Profit-Making Motors & Pumps */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <Award className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Which Motors Give Best Profit
            </h3>
            <p className="text-xs text-slate-500">
              Ranked by total profit earned in {formatMonthLabel(selectedMonth)}
            </p>
          </div>
        </div>

        {insights.topProfitProducts.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-500">
            No sales recorded in this period yet.
          </p>
        ) : (
          <div className="space-y-3">
            {insights.topProfitProducts.map((item, idx) => {
              const barWidth =
                item.profit > 0
                  ? Math.max(8, Math.round((item.profit / maxProductProfit) * 100))
                  : 0;
              return (
                <div key={item.productId} className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900">
                        {idx + 1}. {item.productName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Sold {item.qtySold} • Buy {formatINR(item.avgBuyPrice)} → Sell{' '}
                        {formatINR(item.avgSellPrice)} • {item.currentStock} left
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p
                        className={`text-xs font-extrabold ${
                          item.profit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {formatSignedINR(item.profit)}
                      </p>
                      <p className="text-[10px] font-semibold text-slate-500">
                        {item.marginPct.toFixed(1)}% margin
                      </p>
                    </div>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        item.profit < 0
                          ? 'bg-rose-500'
                          : item.marginPct >= 16
                            ? 'bg-emerald-500'
                            : item.marginPct >= 10
                              ? 'bg-[#0f4c81]'
                              : 'bg-amber-500'
                      }`}
                      style={{ width: `${item.profit < 0 ? 100 : barWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Category & Brand Comparison */}
      {(insights.categoryBreakdown.length > 0 ||
        insights.brandBreakdown.length > 0) && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="mb-3 flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#0f4c81]" />
              <h3 className="text-sm font-bold text-slate-900">
                Profit by Pump Type
              </h3>
            </div>
            <div className="space-y-2">
              {insights.categoryBreakdown.map((c) => (
                <div
                  key={c.label}
                  className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900">{c.label}</p>
                    <p className="text-[11px] text-slate-500">
                      {c.qtySold} sold • {formatINR(c.revenue)} sales
                    </p>
                  </div>
                  <div className="text-right">
                    <p
                      className={`font-extrabold ${
                        c.profit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {formatSignedINR(c.profit)}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-500">
                      {c.marginPct.toFixed(1)}%
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="mb-3 flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-emerald-700" />
              <h3 className="text-sm font-bold text-slate-900">
                Profit by Brand
              </h3>
            </div>
            <div className="space-y-2">
              {insights.brandBreakdown.map((b) => (
                <div
                  key={b.label}
                  className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900">{b.label}</p>
                    <p className="text-[11px] text-slate-500">
                      {b.qtySold} sold • {formatINR(b.revenue)} sales
                    </p>
                  </div>
                  <div className="text-right">
                    <p
                      className={`font-extrabold ${
                        b.profit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {formatSignedINR(b.profit)}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-500">
                      {b.marginPct.toFixed(1)}%
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Unsold / Slow-Moving Stock Alert */}
      {insights.deadStockProducts.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-xs">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <PackageX className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Unsold / Slow-Moving Stock (Cash Locked)
              </h3>
              <p className="text-xs text-slate-500">
                Purchased motors currently sitting unsold in shop
              </p>
            </div>
          </div>
          <div className="space-y-2">
            {insights.deadStockProducts.map((d) => (
              <div
                key={d.product.id}
                className="flex items-center justify-between rounded-xl bg-amber-50/70 px-3 py-2.5 text-xs"
              >
                <div className="min-w-0 pr-2">
                  <p className="truncate font-bold text-slate-900">
                    {d.product.name}
                  </p>
                  <p className="text-[11px] text-amber-900">
                    {d.currentStock} unit(s) in stock •{' '}
                    {d.soldQty === 0
                      ? 'Never sold yet'
                      : `Idle ${d.daysSinceLastMovement} days`}
                  </p>
                </div>
                <span className="shrink-0 font-extrabold text-amber-900">
                  {formatINR(d.stockValue)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Shop Expenses Breakdown */}
      {insights.expenseBreakdown.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 className="mb-3 text-sm font-bold text-slate-900">
            Shop Expenses Breakdown ({formatINR(insights.totalExpenses)})
          </h3>
          <div className="space-y-2">
            {insights.expenseBreakdown.map((e) => (
              <div key={e.category} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-slate-700">
                    {e.category}
                  </span>
                  <span className="font-bold text-slate-900">
                    {formatINR(e.amount)} ({e.sharePct.toFixed(0)}%)
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-amber-500"
                    style={{ width: `${Math.max(5, e.sharePct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
