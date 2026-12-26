import { describe, expect, it } from 'vitest';
import { computeMonthlyInsights, computeProductStock } from '../analytics';
import { parseQuickEntry } from '../quickParser';
import { buildSeedData } from '../seedData';

describe('Natraj Electricals — Plain-Text Quick Parser', () => {
  const { products } = buildSeedData();

  it('matches an existing stocked motor on a natural sale entry', () => {
    const res = parseQuickEntry(
      'Sold 2 Kirloskar 1HP openwell 6400 to Ramesh UPI',
      products
    );
    expect(res).not.toBeNull();
    expect(res?.kind).toBe('sale');
    if (res?.kind === 'sale') {
      expect(res.matchedProduct?.id).toBe('prod_kirloskar_1hp_ow');
      expect(res.quantity).toBe(2);
      expect(res.unitPrice).toBe(6400);
      expect(res.paymentMode).toBe('UPI');
      expect(res.partyName).toBe('Ramesh');
    }
  });

  it('creates a clean new motor draft when buying a motor not yet in catalog', () => {
    const res = parseQuickEntry(
      'Bought 4 Shakti 3HP 3phase borewell 14500 each from Shree Dealers bank',
      products
    );
    expect(res).not.toBeNull();
    expect(res?.kind).toBe('purchase');
    if (res?.kind === 'purchase') {
      expect(res.matchedProduct).toBeNull();
      expect(res.brand).toBe('Shakti');
      expect(res.hp).toBe('3 HP');
      expect(res.phase).toBe('Three Phase (3Φ)');
      expect(res.category).toBe('Borewell Submersible');
      expect(res.quantity).toBe(4);
      expect(res.unitPrice).toBe(14500);
      expect(res.paymentMode).toBe('Bank');
      expect(res.partyName).toBe('Shree Dealers');
    }
  });

  it('parses shop expenses accurately', () => {
    const res = parseQuickEntry('Paid 8500 shop rent bank', products);
    expect(res).not.toBeNull();
    expect(res?.kind).toBe('expense');
    if (res?.kind === 'expense') {
      expect(res.category).toBe('Shop Rent');
      expect(res.amount).toBe(8500);
      expect(res.paymentMode).toBe('Bank');
    }
  });
});

describe('Natraj Electricals — Stock & Monthly Profit Insights Engine', () => {
  const { products, transactions, expenses } = buildSeedData();

  it('computes accurate stock counts and never-sold detection', () => {
    const stock = computeProductStock(products, transactions);
    // Havells 3HP: purchased 3, sold 0 -> 3 in stock, ₹29,400 tied up
    const havells = stock.get('prod_havells_3hp_ind');
    expect(havells?.currentStock).toBe(3);
    expect(havells?.soldQty).toBe(0);
    expect(havells?.stockValue).toBe(29400);

    // Kirloskar 1HP: purchased 6, sold 3 + 2 = 5 -> 1 in stock
    const kirloskar = stock.get('prod_kirloskar_1hp_ow');
    expect(kirloskar?.currentStock).toBe(1);
    expect(kirloskar?.avgBuyPrice).toBe(5200);
  });

  it('calculates true net profit (gross profit - expenses) and detects losses & dead stock', () => {
    const insights = computeMonthlyInsights(
      products,
      transactions,
      expenses,
      'all'
    );

    expect(insights.totalRevenue).toBeGreaterThan(0);
    expect(insights.totalExpenses).toBe(8500 + 2450 + 1350 + 900);
    expect(insights.netProfit).toBe(insights.grossProfit - insights.totalExpenses);

    // Must flag V-Guard 1HP sold below cost (-₹450 loss)
    expect(
      insights.lossOrThinProducts.some(
        (p) => p.productId === 'prod_vguard_1hp_mb' && p.profit < 0
      )
    ).toBe(true);

    // Must flag Havells 3HP as unsold/dead stock
    expect(
      insights.deadStockProducts.some(
        (d) => d.product.id === 'prod_havells_3hp_ind'
      )
    ).toBe(true);

    // Must produce concrete loss-reduction & profit-growth tips
    expect(insights.advisorTips.some((t) => t.severity === 'danger')).toBe(true);
    expect(insights.advisorTips.some((t) => t.severity === 'success')).toBe(true);
  });
});
