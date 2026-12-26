import type {
  Expense,
  Product,
  ShopBackupPayload,
  Transaction,
} from '../types';
import { computeMonthlyInsights, computeProductStock } from './analytics';
import { formatMonthLabel, getTodayISO } from './format';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || '';
export const isGoogleDriveConfigured = Boolean(GOOGLE_CLIENT_ID);

export function createBackupPayload(
  products: Product[],
  transactions: Transaction[],
  expenses: Expense[]
): ShopBackupPayload {
  return {
    app: 'Natraj Electricals',
    version: 1,
    exportedAt: new Date().toISOString(),
    products,
    transactions,
    expenses,
  };
}

/**
 * Lazily imports SheetJS (`xlsx`) so initial mobile bundle stays ultra-lightweight,
 * and generates a clean 5-sheet Excel workbook ready for Google Sheets or Excel.
 */
export async function buildExcelArrayBuffer(
  products: Product[],
  transactions: Transaction[],
  expenses: Expense[],
  monthKey: string
): Promise<ArrayBuffer> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();

  const insights = computeMonthlyInsights(
    products,
    transactions,
    expenses,
    monthKey
  );
  const stockMap = computeProductStock(products, transactions);

  // Sheet 1: Executive Summary
  const summaryRows = [
    ['Natraj Electricals — Business Report'],
    ['Period', formatMonthLabel(monthKey)],
    ['Generated On', new Date().toLocaleString('en-IN')],
    [],
    ['Metric', 'Amount (INR)'],
    ['Total Sales Revenue', Math.round(insights.totalRevenue)],
    ['Cost of Motors Sold (COGS)', Math.round(insights.totalCogs)],
    ['Gross Profit (from Sales)', Math.round(insights.grossProfit)],
    ['Gross Margin %', `${insights.grossMarginPct.toFixed(1)}%`],
    ['Total Shop Expenses', Math.round(insights.totalExpenses)],
    ['True Net Profit / Loss', Math.round(insights.netProfit)],
    ['Net Margin %', `${insights.netMarginPct.toFixed(1)}%`],
    ['Total Purchases Spend', Math.round(insights.totalPurchasesSpend)],
    ['Unsold Inventory Value (Current Stock)', Math.round(insights.totalStockValue)],
    [],
    ['Top Recommendations'],
    ...insights.advisorTips.map((t) => [t.title, t.detail]),
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

  // Sheet 2: Sales & Profit
  const salesRows = transactions
    .filter((t) => t.type === 'sale')
    .map((t) => ({
      Date: t.date,
      Motor_Pump: t.productName,
      Qty: t.quantity,
      Sell_Price: t.unitPrice,
      Total_Sale: t.totalAmount,
      Buy_Cost_Unit: t.costUnitPrice ?? 0,
      Profit_Loss: t.profit ?? 0,
      Customer: t.partyName,
      Payment: t.paymentMode,
      Entered_By: t.enteredBy,
      Notes: t.notes,
    }));
  const wsSales = XLSX.utils.json_to_sheet(
    salesRows.length > 0 ? salesRows : [{ Note: 'No sales recorded yet' }]
  );
  XLSX.utils.book_append_sheet(wb, wsSales, 'Sales & Profit');

  // Sheet 3: Purchases
  const purchaseRows = transactions
    .filter((t) => t.type === 'purchase')
    .map((t) => ({
      Date: t.date,
      Motor_Pump: t.productName,
      Qty: t.quantity,
      Buy_Price: t.unitPrice,
      Total_Cost: t.totalAmount,
      Supplier: t.partyName,
      Payment: t.paymentMode,
      Entered_By: t.enteredBy,
      Notes: t.notes,
    }));
  const wsPurchases = XLSX.utils.json_to_sheet(
    purchaseRows.length > 0 ? purchaseRows : [{ Note: 'No purchases recorded yet' }]
  );
  XLSX.utils.book_append_sheet(wb, wsPurchases, 'Purchases');

  // Sheet 4: Current Stock
  const stockRows = Array.from(stockMap.values()).map((s) => ({
    Motor_Pump: s.product.name,
    Brand: s.product.brand,
    Category: s.product.category,
    HP: s.product.hp,
    Phase: s.product.phase,
    Purchased_Qty: s.purchasedQty,
    Sold_Qty: s.soldQty,
    In_Stock: s.currentStock,
    Avg_Buy_Cost: Math.round(s.avgBuyPrice),
    Stock_Value: Math.round(s.stockValue),
    Total_Profit_Earned: Math.round(s.totalProfit),
    Margin_Pct: `${s.avgMarginPct.toFixed(1)}%`,
  }));
  const wsStock = XLSX.utils.json_to_sheet(
    stockRows.length > 0 ? stockRows : [{ Note: 'No stock items yet' }]
  );
  XLSX.utils.book_append_sheet(wb, wsStock, 'Current Stock');

  // Sheet 5: Shop Expenses
  const expRows = expenses.map((e) => ({
    Date: e.date,
    Category: e.category,
    Amount: e.amount,
    Description: e.description,
    Payment: e.paymentMode,
    Entered_By: e.enteredBy,
  }));
  const wsExp = XLSX.utils.json_to_sheet(
    expRows.length > 0 ? expRows : [{ Note: 'No expenses recorded yet' }]
  );
  XLSX.utils.book_append_sheet(wb, wsExp, 'Shop Expenses');

  return XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
}

export async function downloadExcelReport(
  products: Product[],
  transactions: Transaction[],
  expenses: Expense[],
  monthKey: string
): Promise<void> {
  const buf = await buildExcelArrayBuffer(
    products,
    transactions,
    expenses,
    monthKey
  );
  const blob = new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const filename = `Natraj-Electricals-Report-${monthKey}-${getTodayISO()}.xlsx`;
  triggerBlobDownload(blob, filename);
}

export function downloadJsonBackup(
  products: Product[],
  transactions: Transaction[],
  expenses: Expense[]
): void {
  const payload = createBackupPayload(products, transactions, expenses);
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  triggerBlobDownload(blob, `Natraj-Electricals-Backup-${getTodayISO()}.json`);
}

export function parseBackupJson(raw: string): ShopBackupPayload {
  const parsed = JSON.parse(raw) as Partial<ShopBackupPayload>;
  if (
    !parsed ||
    !Array.isArray(parsed.products) ||
    !Array.isArray(parsed.transactions) ||
    !Array.isArray(parsed.expenses)
  ) {
    throw new Error('This file is not a valid Natraj Electricals backup.');
  }
  return {
    app: 'Natraj Electricals',
    version: parsed.version || 1,
    exportedAt: parsed.exportedAt || new Date().toISOString(),
    products: parsed.products,
    transactions: parsed.transactions,
    expenses: parsed.expenses,
  };
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ============================================================================
// Direct Google Drive Backup (Browser OAuth 2.0 via Google Identity Services)
// Uses narrowest scope `drive.file` so the app only touches its own backup files.
// ============================================================================
declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: { access_token?: string; error?: string }) => void;
          }) => { requestAccessToken: () => void };
        };
      };
    };
  }
}

function loadGoogleGisScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () =>
        reject(new Error('Failed to load Google Sign-In script'))
      );
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error('Could not reach Google Sign-In. Check internet connection.'));
    document.head.appendChild(script);
  });
}

async function getGoogleDriveAccessToken(): Promise<string> {
  if (!GOOGLE_CLIENT_ID) {
    throw new Error(
      'Google Drive Client ID is not configured yet. Add VITE_GOOGLE_CLIENT_ID in .env or use Download Excel / Backup to save to Drive.'
    );
  }
  await loadGoogleGisScript();
  return new Promise((resolve, reject) => {
    const client = window.google!.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: 'https://www.googleapis.com/auth/drive.file',
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error || 'Google Drive sign-in cancelled.'));
        } else {
          resolve(resp.access_token);
        }
      },
    });
    client.requestAccessToken();
  });
}

async function findOrCreateBackupFolder(token: string): Promise<string> {
  const q = encodeURIComponent(
    "name='Natraj Electricals Backups' and mimeType='application/vnd.google-apps.folder' and trashed=false"
  );
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!searchRes.ok) throw new Error('Could not search Google Drive.');
  const searchData = (await searchRes.json()) as { files?: Array<{ id: string }> };
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id;
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: 'Natraj Electricals Backups',
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  if (!createRes.ok) throw new Error('Could not create backup folder in Google Drive.');
  const created = (await createRes.json()) as { id: string };
  return created.id;
}

async function uploadMultipartToDrive(
  token: string,
  folderId: string,
  filename: string,
  mimeType: string,
  content: Blob
): Promise<void> {
  const metadata = { name: filename, parents: [folderId] };
  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', new Blob([content], { type: mimeType }));

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    }
  );
  if (!res.ok) {
    throw new Error(`Google Drive upload failed for ${filename}`);
  }
}

export async function backupDirectlyToGoogleDrive(
  products: Product[],
  transactions: Transaction[],
  expenses: Expense[],
  monthKey: string
): Promise<{ excelFile: string; jsonFile: string }> {
  const token = await getGoogleDriveAccessToken();
  const folderId = await findOrCreateBackupFolder(token);
  const stamp = getTodayISO();

  const excelBuf = await buildExcelArrayBuffer(
    products,
    transactions,
    expenses,
    monthKey
  );
  const excelFile = `Natraj-Electricals-Report-${stamp}.xlsx`;
  await uploadMultipartToDrive(
    token,
    folderId,
    excelFile,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    new Blob([excelBuf])
  );

  const payload = createBackupPayload(products, transactions, expenses);
  const jsonFile = `Natraj-Electricals-FullBackup-${stamp}.json`;
  await uploadMultipartToDrive(
    token,
    folderId,
    jsonFile,
    'application/json',
    new Blob([JSON.stringify(payload, null, 2)])
  );

  return { excelFile, jsonFile };
}
