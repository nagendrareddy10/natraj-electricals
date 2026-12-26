import type {
  Expense,
  ExpenseCategory,
  MotorCategory,
  Product,
  ProductStockSummary,
  Transaction,
} from '../types';
import { daysBetween, formatINR, getTodayISO } from './format';

export interface ProductMonthPerf {
  productId: string;
  productName: string;
  brand: string;
  category: MotorCategory;
  hp: string;
  qtySold: number;
  revenue: number;
  cogs: number;
  profit: number;
  marginPct: number;
  avgBuyPrice: number;
  avgSellPrice: number;
  currentStock: number;
  stockValue: number;
}

export interface GroupBreakdown {
  label: string;
  qtySold: number;
  revenue: number;
  profit: number;
  marginPct: number;
}

export interface ExpenseBreakdownItem {
  category: ExpenseCategory;
  amount: number;
  sharePct: number;
}

export interface AdvisorTip {
  id: string;
  severity: 'danger' | 'warning' | 'success' | 'info';
  title: string;
  detail: string;
  badge: string;
}

export interface MonthlyInsights {
  monthKey: string;
  totalRevenue: number;
  totalCogs: number;
  grossProfit: number;
  grossMarginPct: number;
  totalExpenses: number;
  netProfit: number;
  netMarginPct: number;
  totalPurchasesSpend: number;
  totalStockValue: number;
  totalUnitsInStock: number;
  unitsSoldCount: number;
  salesCount: number;
  purchasesCount: number;
  productPerformance: ProductMonthPerf[];
  topProfitProducts: ProductMonthPerf[];
  lossOrThinProducts: ProductMonthPerf[];
  deadStockProducts: ProductStockSummary[];
  lowStockWinners: ProductMonthPerf[];
  categoryBreakdown: GroupBreakdown[];
  brandBreakdown: GroupBreakdown[];
  expenseBreakdown: ExpenseBreakdownItem[];
  advisorTips: AdvisorTip[];
}

/**
 * Computes consistent inventory levels and weighted-average buy cost
 * directly from the append-only transaction ledger.
 * Safe under concurrent multi-user writes (no race conditions on stock counters).
 */
export function computeProductStock(
  products: Product[],
  transactions: Transaction[],
  todayISO: string = getTodayISO()
): Map<string, ProductStockSummary> {
  const map = new Map<string, ProductStockSummary>();

  for (const p of products) {
    map.set(p.id, {
      product: p,
      purchasedQty: 0,
      soldQty: 0,
      currentStock: 0,
      avgBuyPrice: p.defaultBuyPrice || 0,
      lastBuyPrice: p.defaultBuyPrice || 0,
      lastSellPrice: p.defaultSellPrice || 0,
      stockValue: 0,
      totalRevenue: 0,
      totalProfit: 0,
      avgMarginPct: 0,
      lastPurchaseDate: null,
      lastSaleDate: null,
      daysSinceLastMovement: 0,
    });
  }

  // Sort chronologically so weighted-average purchase cost is accurate
  const sorted = [...transactions].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.createdAt.localeCompare(b.createdAt);
  });

  const buyCostTotalMap = new Map<string, number>();

  for (const tx of sorted) {
    const entry = map.get(tx.productId);
    if (!entry) continue;

    if (tx.type === 'purchase') {
      entry.purchasedQty += tx.quantity;
      entry.currentStock += tx.quantity;
      const prevCostTotal = buyCostTotalMap.get(tx.productId) ?? 0;
      const newCostTotal = prevCostTotal + tx.totalAmount;
      buyCostTotalMap.set(tx.productId, newCostTotal);
      entry.avgBuyPrice =
        entry.purchasedQty > 0 ? newCostTotal / entry.purchasedQty : tx.unitPrice;
      entry.lastBuyPrice = tx.unitPrice;
      if (!entry.lastPurchaseDate || tx.date > entry.lastPurchaseDate) {
        entry.lastPurchaseDate = tx.date;
      }
    } else {
      entry.soldQty += tx.quantity;
      entry.currentStock -= tx.quantity;
      entry.totalRevenue += tx.totalAmount;
      const unitCost =
        tx.costUnitPrice !== undefined && tx.costUnitPrice > 0
          ? tx.costUnitPrice
          : entry.avgBuyPrice;
      const profit =
        tx.profit !== undefined
          ? tx.profit
          : (tx.unitPrice - unitCost) * tx.quantity;
      entry.totalProfit += profit;
      entry.lastSellPrice = tx.unitPrice;
      if (!entry.lastSaleDate || tx.date > entry.lastSaleDate) {
        entry.lastSaleDate = tx.date;
      }
    }
  }

  for (const entry of map.values()) {
    const positiveStock = Math.max(0, entry.currentStock);
    entry.stockValue = positiveStock * entry.avgBuyPrice;
    entry.avgMarginPct =
      entry.totalRevenue > 0 ? (entry.totalProfit / entry.totalRevenue) * 100 : 0;

    const latestDate =
      entry.lastSaleDate && entry.lastPurchaseDate
        ? entry.lastSaleDate > entry.lastPurchaseDate
          ? entry.lastSaleDate
          : entry.lastPurchaseDate
        : entry.lastSaleDate || entry.lastPurchaseDate;

    entry.daysSinceLastMovement = latestDate
      ? daysBetween(latestDate, todayISO)
      : 0;
  }

  return map;
}

export function getAvailableMonths(
  transactions: Transaction[],
  expenses: Expense[],
  currentMonthKey: string
): string[] {
  const months = new Set<string>([currentMonthKey]);
  for (const t of transactions) {
    if (t.date?.length >= 7) months.add(t.date.slice(0, 7));
  }
  for (const e of expenses) {
    if (e.date?.length >= 7) months.add(e.date.slice(0, 7));
  }
  return Array.from(months).sort((a, b) => b.localeCompare(a));
}

export function computeMonthlyInsights(
  products: Product[],
  transactions: Transaction[],
  expenses: Expense[],
  monthKey: string,
  todayISO: string = getTodayISO()
): MonthlyInsights {
  const stockMap = computeProductStock(products, transactions, todayISO);

  const matchesMonth = (date: string) =>
    monthKey === 'all' ? true : date.startsWith(monthKey);

  const monthTx = transactions.filter((t) => matchesMonth(t.date));
  const monthExpenses = expenses.filter((e) => matchesMonth(e.date));

  let totalRevenue = 0;
  let totalCogs = 0;
  let grossProfit = 0;
  let totalPurchasesSpend = 0;
  let unitsSoldCount = 0;
  let salesCount = 0;
  let purchasesCount = 0;

  const perfMap = new Map<string, ProductMonthPerf>();

  for (const tx of monthTx) {
    if (tx.type === 'purchase') {
      totalPurchasesSpend += tx.totalAmount;
      purchasesCount += 1;
      continue;
    }

    salesCount += 1;
    unitsSoldCount += tx.quantity;
    totalRevenue += tx.totalAmount;

    const stockInfo = stockMap.get(tx.productId);
    const unitCost =
      tx.costUnitPrice !== undefined && tx.costUnitPrice > 0
        ? tx.costUnitPrice
        : stockInfo?.avgBuyPrice || 0;
    const cogs = unitCost * tx.quantity;
    const profit =
      tx.profit !== undefined ? tx.profit : tx.totalAmount - cogs;

    totalCogs += cogs;
    grossProfit += profit;

    const existing = perfMap.get(tx.productId);
    if (existing) {
      existing.qtySold += tx.quantity;
      existing.revenue += tx.totalAmount;
      existing.cogs += cogs;
      existing.profit += profit;
    } else {
      const prod = stockInfo?.product;
      perfMap.set(tx.productId, {
        productId: tx.productId,
        productName: prod?.name || tx.productName,
        brand: prod?.brand || 'Other',
        category: prod?.category || 'Other',
        hp: prod?.hp || 'N/A',
        qtySold: tx.quantity,
        revenue: tx.totalAmount,
        cogs,
        profit,
        marginPct: 0,
        avgBuyPrice: stockInfo?.avgBuyPrice || unitCost,
        avgSellPrice: tx.unitPrice,
        currentStock: stockInfo?.currentStock ?? 0,
        stockValue: stockInfo?.stockValue ?? 0,
      });
    }
  }

  const productPerformance: ProductMonthPerf[] = Array.from(perfMap.values()).map(
    (p) => ({
      ...p,
      marginPct: p.revenue > 0 ? (p.profit / p.revenue) * 100 : 0,
      avgSellPrice: p.qtySold > 0 ? p.revenue / p.qtySold : p.avgSellPrice,
    })
  );

  const topProfitProducts = [...productPerformance].sort(
    (a, b) => b.profit - a.profit
  );

  const lossOrThinProducts = productPerformance
    .filter((p) => p.profit < 0 || p.marginPct < 10)
    .sort((a, b) => a.marginPct - b.marginPct);

  // Dead / Slow-moving stock: items currently in stock with 0 sales ever OR idle > 25 days
  const deadStockProducts = Array.from(stockMap.values())
    .filter(
      (s) =>
        s.currentStock > 0 &&
        (s.soldQty === 0 || (s.daysSinceLastMovement >= 25 && s.lastSaleDate !== null))
    )
    .sort((a, b) => b.stockValue - a.stockValue);

  // Fast-moving profitable motors running low on stock (<= 2 left)
  const lowStockWinners = topProfitProducts.filter(
    (p) => p.profit > 0 && p.marginPct >= 14 && p.currentStock <= 2
  );

  // Category & Brand breakdowns
  const buildGroup = (
    keyFn: (p: ProductMonthPerf) => string
  ): GroupBreakdown[] => {
    const grp = new Map<string, GroupBreakdown>();
    for (const p of productPerformance) {
      const k = keyFn(p) || 'Other';
      const item = grp.get(k);
      if (item) {
        item.qtySold += p.qtySold;
        item.revenue += p.revenue;
        item.profit += p.profit;
      } else {
        grp.set(k, {
          label: k,
          qtySold: p.qtySold,
          revenue: p.revenue,
          profit: p.profit,
          marginPct: 0,
        });
      }
    }
    return Array.from(grp.values())
      .map((g) => ({
        ...g,
        marginPct: g.revenue > 0 ? (g.profit / g.revenue) * 100 : 0,
      }))
      .sort((a, b) => b.profit - a.profit);
  };

  const categoryBreakdown = buildGroup((p) => p.category);
  const brandBreakdown = buildGroup((p) => p.brand);

  // Expenses breakdown
  let totalExpenses = 0;
  const expMap = new Map<ExpenseCategory, number>();
  for (const e of monthExpenses) {
    totalExpenses += e.amount;
    expMap.set(e.category, (expMap.get(e.category) ?? 0) + e.amount);
  }
  const expenseBreakdown: ExpenseBreakdownItem[] = Array.from(expMap.entries())
    .map(([category, amount]) => ({
      category,
      amount,
      sharePct: totalExpenses > 0 ? (amount / totalExpenses) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const grossMarginPct = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;
  const netProfit = grossProfit - totalExpenses;
  const netMarginPct = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

  let totalStockValue = 0;
  let totalUnitsInStock = 0;
  for (const s of stockMap.values()) {
    if (s.currentStock > 0) {
      totalStockValue += s.stockValue;
      totalUnitsInStock += s.currentStock;
    }
  }

  // Generate actionable, plain-English recommendations for Natraj Electricals
  const advisorTips = buildAdvisorTips({
    totalRevenue,
    grossProfit,
    grossMarginPct,
    totalExpenses,
    netProfit,
    topProfitProducts,
    lossOrThinProducts,
    deadStockProducts,
    lowStockWinners,
    categoryBreakdown,
    expenseBreakdown,
  });

  return {
    monthKey,
    totalRevenue,
    totalCogs,
    grossProfit,
    grossMarginPct,
    totalExpenses,
    netProfit,
    netMarginPct,
    totalPurchasesSpend,
    totalStockValue,
    totalUnitsInStock,
    unitsSoldCount,
    salesCount,
    purchasesCount,
    productPerformance,
    topProfitProducts,
    lossOrThinProducts,
    deadStockProducts,
    lowStockWinners,
    categoryBreakdown,
    brandBreakdown,
    expenseBreakdown,
    advisorTips,
  };
}

function buildAdvisorTips(ctx: {
  totalRevenue: number;
  grossProfit: number;
  grossMarginPct: number;
  totalExpenses: number;
  netProfit: number;
  topProfitProducts: ProductMonthPerf[];
  lossOrThinProducts: ProductMonthPerf[];
  deadStockProducts: ProductStockSummary[];
  lowStockWinners: ProductMonthPerf[];
  categoryBreakdown: GroupBreakdown[];
  expenseBreakdown: ExpenseBreakdownItem[];
}): AdvisorTip[] {
  const tips: AdvisorTip[] = [];

  // 1. Direct Loss Sales
  const actualLosses = ctx.lossOrThinProducts.filter((p) => p.profit < 0);
  for (const item of actualLosses.slice(0, 2)) {
    const suggestedPrice = Math.ceil((item.avgBuyPrice * 1.15) / 50) * 50;
    tips.push({
      id: `loss_${item.productId}`,
      severity: 'danger',
      title: `Stop selling ${item.brand} ${item.hp} below cost`,
      detail: `You lost ${formatINR(Math.abs(item.profit))} on ${item.productName} (bought at ${formatINR(item.avgBuyPrice)}, sold around ${formatINR(item.avgSellPrice)}). Set a floor price of at least ${formatINR(suggestedPrice)} to earn a healthy 15% margin, or negotiate a lower dealer rate.`,
      badge: `Loss ${formatINR(Math.abs(item.profit))}`,
    });
  }

  // 2. Thin Margin Sales (0% to 10%)
  const thinItems = ctx.lossOrThinProducts.filter(
    (p) => p.profit >= 0 && p.marginPct < 10
  );
  if (thinItems.length > 0) {
    const worst = thinItems[0];
    const targetPrice = Math.ceil((worst.avgBuyPrice * 1.14) / 50) * 50;
    tips.push({
      id: `thin_${worst.productId}`,
      severity: 'warning',
      title: `Thin margin (${worst.marginPct.toFixed(1)}%) on ${worst.productName}`,
      detail: `After shop rent & transport, margins under 10% barely break even. Try pricing ${worst.productName} near ${formatINR(targetPrice)} or bundle a starter/cable with it to lift profit per sale.`,
      badge: `${worst.marginPct.toFixed(1)}% margin`,
    });
  }

  // 3. Dead / Unsold Stock locking up cash
  if (ctx.deadStockProducts.length > 0) {
    const topDead = ctx.deadStockProducts[0];
    const totalDeadCash = ctx.deadStockProducts.reduce(
      (sum, d) => sum + d.stockValue,
      0
    );
    tips.push({
      id: `dead_${topDead.product.id}`,
      severity: 'warning',
      title: `${formatINR(totalDeadCash)} cash locked in unsold stock`,
      detail: `${topDead.product.name} has ${topDead.currentStock} unit(s) sitting unsold (${formatINR(topDead.stockValue)}). Pause re-ordering this model, offer plumbers/contractors a small referral incentive, or clear it near cost to free up cash for fast movers.`,
      badge: `${topDead.currentStock} unsold`,
    });
  }

  // 4. Star Profit Maker + Restock Alert
  if (ctx.topProfitProducts.length > 0 && ctx.topProfitProducts[0].profit > 0) {
    const star = ctx.topProfitProducts[0];
    tips.push({
      id: `star_${star.productId}`,
      severity: 'success',
      title: `Top money-maker: ${star.productName}`,
      detail: `Earned ${formatINR(star.profit)} profit (${star.marginPct.toFixed(1)}% margin across ${star.qtySold} unit${star.qtySold > 1 ? 's' : ''}).${
        star.currentStock <= 2
          ? ` Only ${star.currentStock} left in stock — restock soon so you don't lose profitable sales!`
          : ` Keep steady stock and display it prominently.`
      }`,
      badge: `+${formatINR(star.profit)} profit`,
    });
  }

  // 5. Category Winner
  if (ctx.categoryBreakdown.length >= 2 && ctx.categoryBreakdown[0].profit > 0) {
    const bestCat = ctx.categoryBreakdown[0];
    tips.push({
      id: `cat_${bestCat.label}`,
      severity: 'info',
      title: `${bestCat.label} is your strongest category`,
      detail: `Brought in ${formatINR(bestCat.profit)} profit (${bestCat.marginPct.toFixed(1)}% avg margin). Prioritize working capital toward fast-selling ${bestCat.label} models.`,
      badge: `${bestCat.marginPct.toFixed(1)}% avg`,
    });
  }

  // 6. Expense vs Profit Health
  if (ctx.totalExpenses > 0 && ctx.grossProfit > 0) {
    const expShare = (ctx.totalExpenses / ctx.grossProfit) * 100;
    const topExp = ctx.expenseBreakdown[0];
    if (expShare > 65) {
      const breakEvenSales =
        ctx.grossMarginPct > 0
          ? ctx.totalExpenses / (ctx.grossMarginPct / 100)
          : 0;
      tips.push({
        id: 'expense_heavy',
        severity: 'danger',
        title: `Shop expenses eat ${expShare.toFixed(0)}% of your motor profit`,
        detail: `Expenses total ${formatINR(ctx.totalExpenses)} (largest: ${topExp?.category} at ${formatINR(topExp?.amount || 0)}). At your current ${ctx.grossMarginPct.toFixed(1)}% gross margin, you need at least ${formatINR(breakEvenSales)} in monthly sales just to cover expenses.`,
        badge: `${expShare.toFixed(0)}% overhead`,
      });
    } else if (topExp && topExp.category === 'Transport & Delivery' && topExp.sharePct > 25) {
      tips.push({
        id: 'transport_tip',
        severity: 'info',
        title: `Combine supplier pickups to cut transport cost`,
        detail: `Transport & Delivery is ${topExp.sharePct.toFixed(0)}% of expenses (${formatINR(topExp.amount)}). Grouping weekly dealer restocks into 1–2 trips saves freight directly into net profit.`,
        badge: formatINR(topExp.amount),
      });
    }
  }

  if (tips.length === 0) {
    tips.push({
      id: 'getting_started',
      severity: 'info',
      title: 'Log a few purchases, sales, and expenses to unlock insights',
      detail:
        'As soon as you enter daily motor purchases and sales, Natraj Electricals will automatically rank your highest-profit pumps, warn you about losses, and flag slow-moving stock.',
      badge: 'Ready',
    });
  }

  return tips;
}
