import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type {
  Expense,
  Product,
  ProductStockSummary,
  Transaction,
} from '../types';
import { formatINR, generateId, getTodayISO } from '../lib/format';
import { parseQuickEntry } from '../lib/quickParser';

interface QuickTextEntryProps {
  products: Product[];
  stockMap: Map<string, ProductStockSummary>;
  enteredBy: string;
  onSaveTransaction: (tx: Transaction, newOrUpdatedProduct?: Product) => Promise<void>;
  onSaveExpense: (exp: Expense) => Promise<void>;
}

const EXAMPLE_CHIPS = [
  'Sold 1 Kirloskar 1HP openwell 6500 UPI',
  'Bought 3 Crompton 1HP borewell 5100 each from Metro',
  'Expense 800 tempo delivery cash',
];

export const QuickTextEntry: React.FC<QuickTextEntryProps> = ({
  products,
  stockMap,
  enteredBy,
  onSaveTransaction,
  onSaveExpense,
}) => {
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  const parsed = useMemo(() => parseQuickEntry(text, products), [text, products]);

  const handleConfirm = async () => {
    if (!parsed) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const today = getTodayISO();

      if (parsed.kind === 'expense') {
        if (!parsed.amount || parsed.amount <= 0) return;
        await onSaveExpense({
          id: generateId('exp'),
          category: parsed.category,
          amount: Math.round(parsed.amount),
          description: parsed.description,
          paymentMode: parsed.paymentMode,
          date: today,
          enteredBy,
          createdAt: now,
        });
        setSavedNotice(`Saved expense: ${formatINR(parsed.amount)} (${parsed.category})`);
      } else {
        if (!parsed.unitPrice || parsed.unitPrice <= 0) return;
        let product = parsed.matchedProduct;
        let productToSave: Product | undefined;

        if (!product) {
          product = {
            id: generateId('prod'),
            name: parsed.suggestedName,
            category: parsed.category,
            brand: parsed.brand,
            hp: parsed.hp,
            phase: parsed.phase,
            specs: '',
            defaultBuyPrice:
              parsed.kind === 'purchase' ? Math.round(parsed.unitPrice) : 0,
            defaultSellPrice:
              parsed.kind === 'sale'
                ? Math.round(parsed.unitPrice)
                : Math.round(parsed.unitPrice * 1.18),
            createdAt: now,
            updatedAt: now,
          };
          productToSave = product;
        } else {
          productToSave = {
            ...product,
            defaultBuyPrice:
              parsed.kind === 'purchase'
                ? Math.round(parsed.unitPrice)
                : product.defaultBuyPrice,
            defaultSellPrice:
              parsed.kind === 'sale'
                ? Math.round(parsed.unitPrice)
                : product.defaultSellPrice,
            updatedAt: now,
          };
        }

        const stockInfo = stockMap.get(product.id);
        const costUnitPrice =
          parsed.kind === 'sale' && stockInfo && stockInfo.avgBuyPrice > 0
            ? Math.round(stockInfo.avgBuyPrice)
            : parsed.kind === 'sale' && product.defaultBuyPrice > 0
              ? Math.round(product.defaultBuyPrice)
              : undefined;

        const profit =
          parsed.kind === 'sale' && costUnitPrice !== undefined && costUnitPrice > 0
            ? Math.round((parsed.unitPrice - costUnitPrice) * parsed.quantity)
            : undefined;

        await onSaveTransaction(
          {
            id: generateId('tx'),
            type: parsed.kind,
            productId: product.id,
            productName: product.name,
            quantity: parsed.quantity,
            unitPrice: Math.round(parsed.unitPrice),
            totalAmount: Math.round(parsed.quantity * parsed.unitPrice),
            costUnitPrice,
            profit,
            partyName: parsed.partyName,
            paymentMode: parsed.paymentMode,
            notes: parsed.rawText,
            date: today,
            enteredBy,
            createdAt: now,
          },
          productToSave
        );
        setSavedNotice(
          `Saved ${parsed.kind}: ${parsed.quantity} × ${product.name} (${formatINR(
            parsed.quantity * parsed.unitPrice
          )})`
        );
      }

      setText('');
      setTimeout(() => setSavedNotice(''), 3500);
    } finally {
      setSaving(false);
    }
  };

  const matchedStock =
    parsed && parsed.kind !== 'expense' && parsed.matchedProduct
      ? stockMap.get(parsed.matchedProduct.id)
      : null;

  const previewProfit =
    parsed &&
    parsed.kind === 'sale' &&
    parsed.unitPrice > 0 &&
    matchedStock &&
    matchedStock.avgBuyPrice > 0
      ? Math.round((parsed.unitPrice - matchedStock.avgBuyPrice) * parsed.quantity)
      : null;

  const canSave =
    parsed &&
    (parsed.kind === 'expense'
      ? parsed.amount > 0
      : parsed.unitPrice > 0 && parsed.quantity > 0);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-sm font-bold text-slate-800">
          <Wand2 className="h-4 w-4 text-[#0f4c81]" />
          Quick Plain-Text Entry
        </div>
        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#0f4c81]">
          Type like a diary
        </span>
      </div>

      <textarea
        rows={2}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder='e.g. "Sold 2 Kirloskar 1HP openwell 6400 UPI" or "Bought 4 CRI 1.5HP 8300"'
        className="w-full resize-none rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm leading-snug text-slate-900 placeholder:text-slate-400 focus:border-[#0f4c81] focus:bg-white focus:outline-none"
      />

      {!text.trim() && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {EXAMPLE_CHIPS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => setText(sample)}
              className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 active:bg-blue-50"
            >
              Try: {sample}
            </button>
          ))}
        </div>
      )}

      {savedNotice && (
        <div className="mt-2.5 flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {parsed && (
        <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50/50 p-3">
          {parsed.kind === 'expense' ? (
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="rounded-md bg-amber-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                    Expense
                  </span>
                  <span className="text-sm font-bold text-slate-900">
                    {parsed.category}
                  </span>
                </div>
                <div className="mt-1 text-xs text-slate-600">
                  {parsed.amount > 0
                    ? `${formatINR(parsed.amount)} • ${parsed.paymentMode}`
                    : 'Add an amount in ₹ (e.g. 1200)'}
                </div>
              </div>
              <button
                type="button"
                disabled={!canSave || saving}
                onClick={handleConfirm}
                className="shrink-0 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs disabled:opacity-40"
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase text-white ${
                        parsed.kind === 'sale' ? 'bg-emerald-600' : 'bg-[#0f4c81]'
                      }`}
                    >
                      {parsed.kind}
                    </span>
                    {parsed.matchedProduct ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        <Sparkles className="h-3 w-3" />
                        Matched from stock ({matchedStock?.currentStock ?? 0} left)
                      </span>
                    ) : (
                      <span className="rounded-md bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                        New motor (will be saved to stock)
                      </span>
                    )}
                  </div>
                  <div className="mt-1 truncate text-sm font-bold text-slate-900">
                    {parsed.quantity} × {parsed.suggestedName}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-600">
                    {parsed.unitPrice > 0
                      ? `${formatINR(parsed.unitPrice)} each = ${formatINR(
                          parsed.unitPrice * parsed.quantity
                        )}`
                      : 'Add a rupee price (e.g. 6400)'}{' '}
                    • {parsed.paymentMode}
                    {parsed.partyName ? ` • ${parsed.partyName}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!canSave || saving}
                  onClick={handleConfirm}
                  className={`shrink-0 rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-xs disabled:opacity-40 ${
                    parsed.kind === 'sale' ? 'bg-emerald-600' : 'bg-[#0f4c81]'
                  }`}
                >
                  {saving ? 'Saving...' : 'Save'}
                </button>
              </div>

              {previewProfit !== null && (
                <div
                  className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                    previewProfit < 0
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  <span className="flex items-center gap-1">
                    {previewProfit < 0 && <AlertTriangle className="h-3.5 w-3.5" />}
                    {previewProfit < 0
                      ? `Loss Warning (Avg Buy ${formatINR(matchedStock!.avgBuyPrice)})`
                      : `Auto-Matched Profit (Avg Buy ${formatINR(matchedStock!.avgBuyPrice)})`}
                  </span>
                  <span className="shrink-0 whitespace-nowrap">
                    {previewProfit >= 0 ? '+' : ''}
                    {formatINR(previewProfit)}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
