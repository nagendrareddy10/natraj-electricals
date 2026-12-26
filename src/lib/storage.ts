import type { Expense, Product, ShopUser, Transaction } from '../types';
import { buildSeedData } from './seedData';
import { isCloudConfigured, supabase } from './supabase';

const STORAGE_KEY = 'natraj_electricals_data_v1';
const LAST_BACKUP_KEY = 'natraj_electricals_last_backup_v1';
const LOCAL_USER_KEY = 'natraj_electricals_local_user_v1';

export interface LocalShopState {
  products: Product[];
  transactions: Transaction[];
  expenses: Expense[];
  isSampleData: boolean;
}

export function loadLocalState(): LocalShopState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalShopState>;
      if (
        Array.isArray(parsed.products) &&
        Array.isArray(parsed.transactions) &&
        Array.isArray(parsed.expenses)
      ) {
        return {
          products: parsed.products,
          transactions: parsed.transactions,
          expenses: parsed.expenses,
          isSampleData: Boolean(parsed.isSampleData),
        };
      }
    }
  } catch {
    // fallback to seed
  }
  const seed = buildSeedData();
  const initial: LocalShopState = { ...seed, isSampleData: true };
  saveLocalState(initial);
  return initial;
}

export function saveLocalState(state: LocalShopState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota error
  }
}

export function getLastBackupTime(): string | null {
  try {
    return localStorage.getItem(LAST_BACKUP_KEY);
  } catch {
    return null;
  }
}

export function setLastBackupTime(iso: string): void {
  try {
    localStorage.setItem(LAST_BACKUP_KEY, iso);
  } catch {
    // ignore
  }
}

export function loadLocalUser(): ShopUser {
  try {
    const raw = localStorage.getItem(LOCAL_USER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ShopUser;
      if (parsed?.name && parsed?.role) return parsed;
    }
  } catch {
    // default
  }
  return {
    id: 'local_owner',
    name: 'Owner',
    email: 'owner@natrajelectricals.local',
    role: 'owner',
  };
}

export function saveLocalUser(user: ShopUser): void {
  try {
    localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(user));
  } catch {
    // ignore
  }
}

// ============================================================================
// Supabase Cloud Sync Adapters (used automatically when .env keys are set)
// ============================================================================
export async function fetchCloudData(): Promise<{
  products: Product[];
  transactions: Transaction[];
  expenses: Expense[];
}> {
  if (!isCloudConfigured || !supabase) {
    throw new Error('Cloud sync is not configured.');
  }

  const [prodRes, txRes, expRes] = await Promise.all([
    supabase.from('products').select('*').order('name', { ascending: true }),
    supabase
      .from('transactions')
      .select('*')
      .order('date', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('expenses')
      .select('*')
      .order('date', { ascending: false })
      .order('created_at', { ascending: false }),
  ]);

  if (prodRes.error) throw prodRes.error;
  if (txRes.error) throw txRes.error;
  if (expRes.error) throw expRes.error;

  const products: Product[] = (prodRes.data || []).map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category,
    brand: r.brand,
    hp: r.hp,
    phase: r.phase,
    specs: r.specs || '',
    defaultBuyPrice: Number(r.default_buy_price || 0),
    defaultSellPrice: Number(r.default_sell_price || 0),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const transactions: Transaction[] = (txRes.data || []).map((r) => ({
    id: r.id,
    type: r.type,
    productId: r.product_id,
    productName: r.product_name,
    quantity: Number(r.quantity),
    unitPrice: Number(r.unit_price),
    totalAmount: Number(r.total_amount),
    costUnitPrice:
      r.cost_unit_price !== null && r.cost_unit_price !== undefined
        ? Number(r.cost_unit_price)
        : undefined,
    profit:
      r.profit !== null && r.profit !== undefined ? Number(r.profit) : undefined,
    partyName: r.party_name || '',
    paymentMode: r.payment_mode,
    notes: r.notes || '',
    date: r.date,
    enteredBy: r.entered_by || 'Staff',
    createdAt: r.created_at,
  }));

  const expenses: Expense[] = (expRes.data || []).map((r) => ({
    id: r.id,
    category: r.category,
    amount: Number(r.amount),
    description: r.description || '',
    paymentMode: r.payment_mode,
    date: r.date,
    enteredBy: r.entered_by || 'Staff',
    createdAt: r.created_at,
  }));

  return { products, transactions, expenses };
}

export async function cloudUpsertProduct(p: Product): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('products').upsert({
    id: p.id,
    name: p.name,
    category: p.category,
    brand: p.brand,
    hp: p.hp,
    phase: p.phase,
    specs: p.specs,
    default_buy_price: p.defaultBuyPrice,
    default_sell_price: p.defaultSellPrice,
    created_at: p.createdAt,
    updated_at: p.updatedAt,
  });
  if (error) throw error;
}

export async function cloudInsertTransaction(tx: Transaction): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('transactions').insert({
    id: tx.id,
    type: tx.type,
    product_id: tx.productId,
    product_name: tx.productName,
    quantity: tx.quantity,
    unit_price: tx.unitPrice,
    total_amount: tx.totalAmount,
    cost_unit_price: tx.costUnitPrice ?? null,
    profit: tx.profit ?? null,
    party_name: tx.partyName,
    payment_mode: tx.paymentMode,
    notes: tx.notes,
    date: tx.date,
    entered_by: tx.enteredBy,
    created_at: tx.createdAt,
  });
  if (error) throw error;
}

export async function cloudDeleteTransaction(id: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('transactions').delete().eq('id', id);
  if (error) throw error;
}

export async function cloudInsertExpense(e: Expense): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('expenses').insert({
    id: e.id,
    category: e.category,
    amount: e.amount,
    description: e.description,
    payment_mode: e.paymentMode,
    date: e.date,
    entered_by: e.enteredBy,
    created_at: e.createdAt,
  });
  if (error) throw error;
}

export async function cloudDeleteExpense(id: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('expenses').delete().eq('id', id);
  if (error) throw error;
}
