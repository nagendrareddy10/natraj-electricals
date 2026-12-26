export type MotorCategory =
  | 'Borewell Submersible'
  | 'Openwell Submersible'
  | 'Monoblock Pump'
  | 'Induction Motor'
  | 'Self-Priming Pump'
  | 'Control Panel & Starter'
  | 'Other';

export type PhaseType = 'Single Phase (1Φ)' | 'Three Phase (3Φ)' | 'N/A';

export type PaymentMode = 'Cash' | 'UPI' | 'Bank' | 'Credit';

export type ExpenseCategory =
  | 'Shop Rent'
  | 'Transport & Delivery'
  | 'Electricity'
  | 'Staff Salary'
  | 'Loading & Labour'
  | 'Repairs & Tools'
  | 'Misc';

export type UserRole = 'owner' | 'staff';

export interface Product {
  id: string;
  name: string;
  category: MotorCategory;
  brand: string;
  hp: string;
  phase: PhaseType;
  specs: string;
  defaultBuyPrice: number;
  defaultSellPrice: number;
  createdAt: string;
  updatedAt: string;
}

export interface Transaction {
  id: string;
  type: 'purchase' | 'sale';
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  /** Weighted avg purchase cost per unit at time of sale (only for sales) */
  costUnitPrice?: number;
  /** Realized gross profit for this sale */
  profit?: number;
  partyName: string;
  paymentMode: PaymentMode;
  notes: string;
  date: string; // YYYY-MM-DD
  enteredBy: string;
  createdAt: string;
}

export interface Expense {
  id: string;
  category: ExpenseCategory;
  amount: number;
  description: string;
  paymentMode: Exclude<PaymentMode, 'Credit'>;
  date: string; // YYYY-MM-DD
  enteredBy: string;
  createdAt: string;
}

export interface ProductStockSummary {
  product: Product;
  purchasedQty: number;
  soldQty: number;
  currentStock: number;
  avgBuyPrice: number;
  lastBuyPrice: number;
  lastSellPrice: number;
  stockValue: number;
  totalRevenue: number;
  totalProfit: number;
  avgMarginPct: number;
  lastPurchaseDate: string | null;
  lastSaleDate: string | null;
  daysSinceLastMovement: number;
}

export interface ShopUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface ShopBackupPayload {
  app: 'Natraj Electricals';
  version: number;
  exportedAt: string;
  products: Product[];
  transactions: Transaction[];
  expenses: Expense[];
}

export const MOTOR_CATEGORIES: MotorCategory[] = [
  'Borewell Submersible',
  'Openwell Submersible',
  'Monoblock Pump',
  'Induction Motor',
  'Self-Priming Pump',
  'Control Panel & Starter',
  'Other',
];

export const COMMON_BRANDS: string[] = [
  'Kirloskar',
  'Crompton',
  'CRI',
  'Texmo',
  'Lubi',
  'V-Guard',
  'KSB',
  'Shakti',
  'Havells',
  'Oswal',
  'Deccan',
  'Suguna',
  'Usha',
  'Other',
];

export const COMMON_HP: string[] = [
  '0.5 HP',
  '1 HP',
  '1.5 HP',
  '2 HP',
  '3 HP',
  '5 HP',
  '7.5 HP',
  '10 HP',
  '12.5 HP',
  '15 HP',
  'N/A',
];

export const PHASE_TYPES: PhaseType[] = [
  'Single Phase (1Φ)',
  'Three Phase (3Φ)',
  'N/A',
];

export const PAYMENT_MODES: PaymentMode[] = ['Cash', 'UPI', 'Bank', 'Credit'];

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Shop Rent',
  'Transport & Delivery',
  'Electricity',
  'Staff Salary',
  'Loading & Labour',
  'Repairs & Tools',
  'Misc',
];
