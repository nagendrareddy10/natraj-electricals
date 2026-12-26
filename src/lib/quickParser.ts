import {
  COMMON_BRANDS,
  type ExpenseCategory,
  type MotorCategory,
  type PaymentMode,
  type PhaseType,
  type Product,
} from '../types';

export interface ParsedExpenseDraft {
  kind: 'expense';
  category: ExpenseCategory;
  amount: number;
  description: string;
  paymentMode: Exclude<PaymentMode, 'Credit'>;
  rawText: string;
}

export interface ParsedTransactionDraft {
  kind: 'purchase' | 'sale';
  matchedProduct: Product | null;
  matchConfidence: number; // 0..1
  suggestedName: string;
  brand: string;
  hp: string;
  category: MotorCategory;
  phase: PhaseType;
  quantity: number;
  unitPrice: number;
  partyName: string;
  paymentMode: PaymentMode;
  rawText: string;
}

export type QuickParseResult = ParsedExpenseDraft | ParsedTransactionDraft;

const EXTRA_BRANDS = [
  'KSB',
  'Lubi',
  'Texmo',
  'CRI',
  'Crompton',
  'Kirloskar',
  'V-Guard',
  'Shakti',
  'Havells',
  'Oswal',
  'Deccan',
  'Suguna',
  'Usha',
  'Falcon',
  'Varuna',
  'Grundfos',
  'Pluga',
  'Duke',
  'Bharat Bijlee',
];

function detectBrand(text: string): string {
  const lower = text.toLowerCase();
  const candidates = Array.from(new Set([...COMMON_BRANDS, ...EXTRA_BRANDS])).filter(
    (b) => b !== 'Other'
  );
  for (const brand of candidates) {
    const escaped = brand.toLowerCase().replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
    // Match "vguard" as well as "v-guard", "c.r.i" as "cri"
    const normalizedText = lower.replace(/[.\-_]/g, '');
    const normalizedBrand = brand.toLowerCase().replace(/[.\-_\s]/g, '');
    if (
      new RegExp(`\\b${escaped}\\b`, 'i').test(lower) ||
      (normalizedBrand.length >= 3 && normalizedText.includes(normalizedBrand))
    ) {
      return brand;
    }
  }
  return '';
}

function detectHP(text: string): string {
  const match = text.match(/(\d+(?:\.\d+)?)\s*(?:hp|h\.p\.?)/i);
  if (match) {
    return `${match[1]} HP`;
  }
  return '';
}

function detectPhase(text: string): PhaseType {
  const lower = text.toLowerCase();
  if (/(3\s*ph|3\s*phase|three\s*phase|3Φ|3p\b)/i.test(lower)) {
    return 'Three Phase (3Φ)';
  }
  if (/(1\s*ph|1\s*phase|single\s*phase|1Φ|1p\b)/i.test(lower)) {
    return 'Single Phase (1Φ)';
  }
  return 'Single Phase (1Φ)';
}

function detectCategory(text: string): MotorCategory {
  const lower = text.toLowerCase();
  if (/open\s*well|openwell/.test(lower)) return 'Openwell Submersible';
  if (/bore\s*well|borewell|v4\b|v6\b|v3\b|submersible|sub\b/.test(lower)) {
    return 'Borewell Submersible';
  }
  if (/mono\s*block|monoblock/.test(lower)) return 'Monoblock Pump';
  if (/self[\s-]*prim|mini\s*champ|domestic\s*pump/.test(lower)) {
    return 'Self-Priming Pump';
  }
  if (/induction|foot\s*mount|rpm|motor/.test(lower)) return 'Induction Motor';
  if (/starter|panel|capacitor|switch/.test(lower)) {
    return 'Control Panel & Starter';
  }
  return 'Borewell Submersible';
}

function detectPaymentMode(text: string): PaymentMode {
  const lower = text.toLowerCase();
  if (/\b(upi|gpay|phonepe|paytm|qr)\b/.test(lower)) return 'UPI';
  if (/\b(bank|neft|rtgs|imps|cheque|check|transfer|card)\b/.test(lower)) {
    return 'Bank';
  }
  if (/\b(credit|udhaar|udhar|due|pending|baaki)\b/.test(lower)) {
    return 'Credit';
  }
  return 'Cash';
}

function detectExpenseCategory(text: string): ExpenseCategory {
  const lower = text.toLowerCase();
  if (/\b(rent|shop rent|kiraya)\b/.test(lower)) return 'Shop Rent';
  if (/\b(transport|tempo|auto|freight|delivery|diesel|petrol|fuel|courier)\b/.test(lower)) {
    return 'Transport & Delivery';
  }
  if (/\b(electric|electricity|eb|power|current|light\s*bill)\b/.test(lower)) {
    return 'Electricity';
  }
  if (/\b(salary|staff|wages|helper)\b/.test(lower)) return 'Staff Salary';
  if (/\b(load|unload|hamali|labour|labor|coolie)\b/.test(lower)) {
    return 'Loading & Labour';
  }
  if (/\b(repair|tool|service|winding|maintenance)\b/.test(lower)) {
    return 'Repairs & Tools';
  }
  return 'Misc';
}

function detectPartyName(text: string, kind: 'purchase' | 'sale'): string {
  const regex =
    kind === 'purchase'
      ? /\b(?:from|supplier|dealer)\s+([a-zA-Z][a-zA-Z0-9\s.&'-]{1,35}?)(?:\s+(?:cash|upi|gpay|phonepe|bank|neft|credit|udhaar|@|for|rs|inr|\d)|$)/i
      : /\b(?:to|customer|for)\s+([a-zA-Z][a-zA-Z0-9\s.&'-]{1,35}?)(?:\s+(?:cash|upi|gpay|phonepe|bank|neft|credit|udhaar|@|rs|inr|\d)|$)/i;
  const match = text.match(regex);
  return match ? match[1].trim() : '';
}

function extractQuantityAndPrice(text: string): { quantity: number; unitPrice: number } {
  // Remove HP and phase tokens so "1.5 HP" or "3 phase" aren't mistaken for quantity/price
  const cleaned = text
    .replace(/\d+(?:\.\d+)?\s*(?:hp|h\.p\.?)/gi, ' ')
    .replace(/\b[13]\s*(?:phase|ph|p)\b/gi, ' ')
    .replace(/\bv[3468]\b/gi, ' ')
    .replace(/\b\d+\s*-?\s*stage\b/gi, ' ')
    .replace(/\b\d+\s*mm\b/gi, ' ')
    .replace(/,/g, '');

  // Explicit price pattern: "@ 4200", "rs 4200", "₹4200", "4200 each", "4200/-"
  let unitPrice = 0;
  let isTotalPrice = false;

  const totalMatch = cleaned.match(/\btotal\s*(?:rs\.?|₹)?\s*(\d+(?:\.\d+)?)/i);
  const eachMatch = cleaned.match(
    /(?:@|rs\.?|₹|rate|price)\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:each|per|\/-)/i
  );

  // Explicit qty pattern: "bought 5", "sold 2", "5 pcs", "x 3", "qty 4"
  let quantity = 1;
  const qtyVerbMatch = cleaned.match(
    /\b(?:sold|sale|sell|bought|buy|purchase|purchased|stock|in|out|qty|quantity)\s+(\d{1,3})\b/i
  );
  const qtyUnitMatch = cleaned.match(/\b(\d{1,3})\s*(?:pcs|pc|nos|no|units|unit|motors|pumps|pieces)\b/i);
  const qtyXMatch = cleaned.match(/\bx\s*(\d{1,3})\b/i);

  if (qtyUnitMatch) {
    quantity = Math.max(1, parseInt(qtyUnitMatch[1], 10));
  } else if (qtyVerbMatch) {
    const val = parseInt(qtyVerbMatch[1], 10);
    // Avoid mistaking a big rupee amount ("sold 4500") as quantity
    if (val > 0 && val <= 100) {
      quantity = val;
    }
  } else if (qtyXMatch) {
    quantity = Math.max(1, parseInt(qtyXMatch[1], 10));
  }

  if (eachMatch) {
    unitPrice = parseFloat(eachMatch[1] || eachMatch[2]);
  } else if (totalMatch) {
    unitPrice = parseFloat(totalMatch[1]);
    isTotalPrice = true;
  } else {
    // Fallback: collect remaining numbers; largest >= 100 is likely price, small integer <= 50 is likely qty
    const nums = Array.from(cleaned.matchAll(/\b(\d+(?:\.\d+)?)\b/g)).map((m) =>
      parseFloat(m[1])
    );
    const largeNums = nums.filter((n) => n >= 100);
    if (largeNums.length > 0) {
      unitPrice = largeNums[largeNums.length - 1];
    }
    if (!qtyUnitMatch && !qtyVerbMatch && !qtyXMatch) {
      const smallInt = nums.find((n) => Number.isInteger(n) && n >= 1 && n <= 50);
      if (smallInt) quantity = smallInt;
    }
  }

  if (isTotalPrice && quantity > 1 && unitPrice > 0) {
    unitPrice = Math.round(unitPrice / quantity);
  }

  return { quantity, unitPrice };
}

/**
 * Fuzzy-matches user text against previously purchased/saved catalog products.
 */
export function matchExistingProduct(
  text: string,
  products: Product[],
  detected: { brand: string; hp: string; category: MotorCategory; phase: PhaseType }
): { product: Product | null; confidence: number } {
  if (products.length === 0) return { product: null, confidence: 0 };

  const lower = text.toLowerCase();
  const queryTokens = lower
    .replace(/[^a-z0-9.\s]/g, ' ')
    .split(/\s+/)
    .filter(
      (w) =>
        w.length >= 2 &&
        ![
          'sold',
          'sale',
          'sell',
          'bought',
          'buy',
          'purchase',
          'purchased',
          'each',
          'from',
          'to',
          'cash',
          'upi',
          'bank',
          'credit',
          'rs',
          'inr',
          'pcs',
          'units',
        ].includes(w)
    );

  let bestProduct: Product | null = null;
  let bestScore = 0;

  for (const p of products) {
    let score = 0;
    const pHaystack = `${p.name} ${p.brand} ${p.hp} ${p.category} ${p.phase} ${p.specs}`.toLowerCase();

    if (detected.brand && p.brand.toLowerCase() === detected.brand.toLowerCase()) {
      score += 0.42;
    }
    if (detected.hp && p.hp.toLowerCase() === detected.hp.toLowerCase()) {
      score += 0.3;
    }
    if (p.category === detected.category) {
      score += 0.16;
    }
    if (p.phase === detected.phase) {
      score += 0.06;
    }

    // Token overlap boost
    let tokenHits = 0;
    for (const tok of queryTokens) {
      if (pHaystack.includes(tok)) tokenHits += 1;
    }
    if (queryTokens.length > 0) {
      score += (tokenHits / queryTokens.length) * 0.25;
    }

    if (score > bestScore) {
      bestScore = score;
      bestProduct = p;
    }
  }

  // Require reasonable confidence so a brand-new motor isn't falsely merged with an unrelated one
  if (bestProduct && bestScore >= 0.58) {
    return { product: bestProduct, confidence: Math.min(1, bestScore) };
  }
  return { product: null, confidence: bestScore };
}

/**
 * Parses a single plain-text line entered by shop staff into a structured
 * Sale, Purchase, or Expense draft with smart catalog matching.
 */
export function parseQuickEntry(
  rawInput: string,
  products: Product[]
): QuickParseResult | null {
  const text = rawInput.trim();
  if (!text) return null;

  const lower = text.toLowerCase();
  const paymentMode = detectPaymentMode(text);

  // Detect Expense intent first
  const isExpense =
    /^(?:expense|exp|paid|spent|rent|transport|tempo|electricity|eb\s*bill|salary|labour|labor|hamali)\b/i.test(
      lower
    ) ||
    (/\b(shop rent|electricity bill|eb bill|tempo|auto freight|staff salary|loading|unloading)\b/i.test(
      lower
    ) &&
      !/\b(sold|sale|bought|purchase|hp|submersible|monoblock|motor|pump)\b/i.test(lower));

  if (isExpense) {
    const cleaned = text.replace(/,/g, '');
    const nums = Array.from(cleaned.matchAll(/\b(\d+(?:\.\d+)?)\b/g)).map((m) =>
      parseFloat(m[1])
    );
    const amount = nums.length > 0 ? Math.max(...nums) : 0;
    const category = detectExpenseCategory(text);
    const expPay: Exclude<PaymentMode, 'Credit'> =
      paymentMode === 'Credit' ? 'Cash' : paymentMode;

    return {
      kind: 'expense',
      category,
      amount,
      description: text,
      paymentMode: expPay,
      rawText: text,
    };
  }

  // Detect Purchase vs Sale
  const isPurchase =
    /\b(bought|buy|purchase|purchased|stock\s*in|ordered|received|came|dealer|supplier|from)\b/i.test(
      lower
    ) && !/\b(sold|sale|sell)\b/i.test(lower);

  const kind: 'purchase' | 'sale' = isPurchase ? 'purchase' : 'sale';

  const brand = detectBrand(text);
  const hp = detectHP(text);
  const category = detectCategory(text);
  const phase = detectPhase(text);
  const partyName = detectPartyName(text, kind);
  const { quantity, unitPrice } = extractQuantityAndPrice(text);

  const { product: matchedProduct, confidence: matchConfidence } =
    matchExistingProduct(text, products, { brand, hp, category, phase });

  const phaseShort =
    phase === 'Three Phase (3Φ)'
      ? '(3Φ)'
      : phase === 'Single Phase (1Φ)'
        ? '(1Φ)'
        : '';

  const nameParts = [brand || 'Motor', hp, category, phaseShort].filter(Boolean);
  const suggestedName = matchedProduct?.name || nameParts.join(' ');

  return {
    kind,
    matchedProduct,
    matchConfidence,
    suggestedName,
    brand: matchedProduct?.brand || brand || 'Other',
    hp: matchedProduct?.hp || hp || '1 HP',
    category: matchedProduct?.category || category,
    phase: matchedProduct?.phase || phase,
    quantity,
    unitPrice:
      unitPrice ||
      (matchedProduct
        ? kind === 'sale'
          ? matchedProduct.defaultSellPrice
          : matchedProduct.defaultBuyPrice
        : 0),
    partyName,
    paymentMode,
    rawText: text,
  };
}
