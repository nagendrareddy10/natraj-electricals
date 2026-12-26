import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Receipt,
  Search,
  Trash2,
} from 'lucide-react';
import type { Expense, Transaction, UserRole } from '../types';
import {
  formatINR,
  formatMonthLabel,
  formatShortDate,
  formatSignedINR,
} from '../lib/format';

interface LedgerTabProps {
  transactions: Transaction[];
  expenses: Expense[];
  selectedMonth: string;
  availableMonths: string[];
  userRole: UserRole;
  onChangeMonth: (month: string) => void;
  onDeleteTransaction: (id: string) => Promise<void>;
  onDeleteExpense: (id: string) => Promise<void>;
}

type LedgerFilter = 'all' | 'sale' | 'purchase' | 'expense';

export const LedgerTab: React.FC<LedgerTabProps> = ({
  transactions,
  expenses,
  selectedMonth,
  availableMonths,
  userRole,
  onChangeMonth,
  onDeleteTransaction,
  onDeleteExpense,
}) => {
  const [filter, setFilter] = useState<LedgerFilter>('all');
  const [query, setQuery] = useState('');

  const items = useMemo(() => {
    const matchesMonth = (d: string) =>
      selectedMonth === 'all' ? true : d.startsWith(selectedMonth);
    const q = query.trim().toLowerCase();

    const merged = [
      ...transactions
        .filter((t) => matchesMonth(t.date))
        .map((t) => ({
          id: t.id,
          kind: t.type as 'sale' | 'purchase',
          date: t.date,
          createdAt: t.createdAt,
          title: t.productName,
          meta: `${t.quantity} × ${formatINR(t.unitPrice)} • ${t.paymentMode}${
            t.partyName ? ` • ${t.partyName}` : ''
          }`,
          notes: t.notes,
          amount: t.totalAmount,
          profit: t.profit,
          enteredBy: t.enteredBy,
        })),
      ...expenses
        .filter((e) => matchesMonth(e.date))
        .map((e) => ({
          id: e.id,
          kind: 'expense' as const,
          date: e.date,
          createdAt: e.createdAt,
          title: e.category,
          meta: `${e.description || e.category} • ${e.paymentMode}`,
          notes: '',
          amount: e.amount,
          profit: undefined,
          enteredBy: e.enteredBy,
        })),
    ];

    return merged
      .filter((item) => {
        if (filter !== 'all' && item.kind !== filter) return false;
        if (!q) return true;
        return `${item.title} ${item.meta} ${item.notes} ${item.enteredBy}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [transactions, expenses, selectedMonth, filter, query]);

  const handleDelete = async (kind: 'sale' | 'purchase' | 'expense', id: string) => {
    const ok = window.confirm(
      'Delete this entry permanently? Tip: Download a backup first if unsure.'
    );
    if (!ok) return;
    if (kind === 'expense') {
      await onDeleteExpense(id);
    } else {
      await onDeleteTransaction(id);
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Month & Search Controls */}
      <div className="flex gap-2">
        <select
          value={selectedMonth}
          onChange={(e) => onChangeMonth(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 focus:border-[#0f4c81] focus:outline-none"
        >
          {availableMonths.map((m) => (
            <option key={m} value={m}>
              {formatMonthLabel(m)}
            </option>
          ))}
          <option value="all">All Time</option>
        </select>

        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search motor, customer, note..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm focus:border-[#0f4c81] focus:outline-none"
          />
        </div>
      </div>

      {/* Type Filter Pills */}
      <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-slate-200/70 p-1">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'sale', label: 'Sales' },
            { id: 'purchase', label: 'Purchases' },
            { id: 'expense', label: 'Expenses' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`rounded-lg py-2 text-xs font-bold transition ${
              filter === tab.id
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Entries List */}
      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No entries found for {formatMonthLabel(selectedMonth)}.
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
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
                    <p className="text-sm font-bold text-slate-900">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">{item.meta}</p>
                    {item.notes && (
                      <p className="mt-0.5 text-[11px] italic text-slate-400">
                        "{item.notes}"
                      </p>
                    )}
                    <p className="mt-1 text-[11px] text-slate-400">
                      {formatShortDate(item.date)} • by {item.enteredBy}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span
                    className={`text-sm font-extrabold ${
                      item.kind === 'sale'
                        ? 'text-emerald-700'
                        : item.kind === 'expense'
                          ? 'text-amber-700'
                          : 'text-slate-900'
                    }`}
                  >
                    {item.kind === 'sale' ? '+' : '-'}
                    {formatINR(item.amount)}
                  </span>

                  {item.kind === 'sale' && item.profit !== undefined && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        item.profit >= 0
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {item.profit >= 0 ? 'Profit ' : 'Loss '}
                      {formatSignedINR(item.profit)}
                    </span>
                  )}

                  {userRole === 'owner' && (
                    <button
                      type="button"
                      onClick={() => handleDelete(item.kind, item.id)}
                      className="mt-1 rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Delete entry"
                      title="Delete entry (Owner only)"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
