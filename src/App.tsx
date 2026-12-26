import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart2,
  BookOpen,
  Cloud,
  CloudOff,
  Home,
  Package,
  Settings,
  Zap,
} from 'lucide-react';
import type {
  Expense,
  Product,
  ShopBackupPayload,
  ShopUser,
  Transaction,
} from './types';
import {
  computeMonthlyInsights,
  computeProductStock,
  getAvailableMonths,
} from './lib/analytics';
import {
  backupDirectlyToGoogleDrive,
  downloadExcelReport,
  downloadJsonBackup,
} from './lib/backup';
import { getCurrentMonthKey } from './lib/format';
import { buildSeedData } from './lib/seedData';
import {
  cloudDeleteExpense,
  cloudDeleteTransaction,
  cloudInsertExpense,
  cloudInsertTransaction,
  cloudUpsertProduct,
  fetchCloudData,
  getLastBackupTime,
  loadLocalState,
  loadLocalUser,
  saveLocalState,
  saveLocalUser,
  setLastBackupTime,
} from './lib/storage';
import { isCloudConfigured, supabase } from './lib/supabase';
import { AuthModal } from './components/AuthModal';
import { EntryModal, type EntryMode } from './components/EntryModal';
import { HomeTab } from './components/HomeTab';
import { InsightsTab } from './components/InsightsTab';
import { LedgerTab } from './components/LedgerTab';
import { SettingsTab } from './components/SettingsTab';
import { StockTab } from './components/StockTab';

type TabId = 'home' | 'insights' | 'stock' | 'ledger' | 'settings';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey());

  // Local-first initial state (loads instantly even offline)
  const initialLocal = useMemo(() => loadLocalState(), []);
  const [products, setProducts] = useState<Product[]>(initialLocal.products);
  const [transactions, setTransactions] = useState<Transaction[]>(
    initialLocal.transactions
  );
  const [expenses, setExpenses] = useState<Expense[]>(initialLocal.expenses);
  const [isSampleData, setIsSampleData] = useState<boolean>(
    initialLocal.isSampleData
  );

  const [user, setUser] = useState<ShopUser>(() => loadLocalUser());
  const [isCloudSignedIn, setIsCloudSignedIn] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [entryModal, setEntryModal] = useState<{
    open: boolean;
    mode: EntryMode;
    productId?: string;
  }>({ open: false, mode: 'sale' });

  const [lastBackupISO, setLastBackupISO] = useState<string | null>(() =>
    getLastBackupTime()
  );
  const [exportingExcel, setExportingExcel] = useState(false);
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  // Capture Android/Chrome PWA install prompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Persist local state whenever running offline / local mode
  useEffect(() => {
    if (!isCloudSignedIn) {
      saveLocalState({ products, transactions, expenses, isSampleData });
    }
  }, [products, transactions, expenses, isSampleData, isCloudSignedIn]);

  // Load Supabase session & realtime updates if cloud is configured
  const syncFromCloud = useCallback(async () => {
    if (!isCloudConfigured || !supabase) return;
    const { data: sessionData } = await supabase.auth.getSession();
    const authUser = sessionData.session?.user;
    if (!authUser) {
      setIsCloudSignedIn(false);
      return;
    }

    const { data: profile } = await supabase
      .from('shop_profiles')
      .select('full_name, role, email')
      .eq('id', authUser.id)
      .maybeSingle();

    setUser({
      id: authUser.id,
      name: profile?.full_name || authUser.email?.split('@')[0] || 'Staff',
      email: profile?.email || authUser.email || '',
      role: profile?.role === 'owner' ? 'owner' : 'staff',
    });
    setIsCloudSignedIn(true);

    const cloud = await fetchCloudData();
    setProducts(cloud.products);
    setTransactions(cloud.transactions);
    setExpenses(cloud.expenses);
    setIsSampleData(false);
  }, []);

  useEffect(() => {
    if (!isCloudConfigured || !supabase) return;
    void syncFromCloud();

    const { data: authSub } = supabase.auth.onAuthStateChange(() => {
      void syncFromCloud();
    });

    const channel = supabase
      .channel('natraj-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'products' },
        () => void syncFromCloud()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'transactions' },
        () => void syncFromCloud()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'expenses' },
        () => void syncFromCloud()
      )
      .subscribe();

    return () => {
      authSub.subscription.unsubscribe();
      void supabase!.removeChannel(channel);
    };
  }, [syncFromCloud]);

  // Derived stock & monthly insights
  const stockMap = useMemo(
    () => computeProductStock(products, transactions),
    [products, transactions]
  );

  const availableMonths = useMemo(
    () => getAvailableMonths(transactions, expenses, getCurrentMonthKey()),
    [transactions, expenses]
  );

  const insights = useMemo(
    () =>
      computeMonthlyInsights(products, transactions, expenses, selectedMonth),
    [products, transactions, expenses, selectedMonth]
  );

  // Handlers
  const handleSaveTransaction = async (
    tx: Transaction,
    newOrUpdatedProduct?: Product
  ) => {
    if (isCloudSignedIn) {
      if (newOrUpdatedProduct) {
        await cloudUpsertProduct(newOrUpdatedProduct);
      }
      await cloudInsertTransaction(tx);
    }

    if (newOrUpdatedProduct) {
      setProducts((prev) => {
        const exists = prev.some((p) => p.id === newOrUpdatedProduct.id);
        return exists
          ? prev.map((p) =>
              p.id === newOrUpdatedProduct.id ? newOrUpdatedProduct : p
            )
          : [newOrUpdatedProduct, ...prev];
      });
    }
    setTransactions((prev) => [tx, ...prev]);
    setIsSampleData(false);
  };

  const handleSaveExpense = async (exp: Expense) => {
    if (isCloudSignedIn) {
      await cloudInsertExpense(exp);
    }
    setExpenses((prev) => [exp, ...prev]);
    setIsSampleData(false);
  };

  const handleDeleteTransaction = async (id: string) => {
    if (isCloudSignedIn) {
      await cloudDeleteTransaction(id);
    }
    setTransactions((prev) => prev.filter((t) => t.id !== id));
  };

  const handleDeleteExpense = async (id: string) => {
    if (isCloudSignedIn) {
      await cloudDeleteExpense(id);
    }
    setExpenses((prev) => prev.filter((e) => e.id !== id));
  };

  const handleExportExcel = async () => {
    setExportingExcel(true);
    try {
      await downloadExcelReport(products, transactions, expenses, selectedMonth);
      const now = new Date().toISOString();
      setLastBackupTime(now);
      setLastBackupISO(now);
    } finally {
      setExportingExcel(false);
    }
  };

  const handleDownloadJson = () => {
    downloadJsonBackup(products, transactions, expenses);
    const now = new Date().toISOString();
    setLastBackupTime(now);
    setLastBackupISO(now);
  };

  const handleBackupGoogleDrive = async () => {
    const result = await backupDirectlyToGoogleDrive(
      products,
      transactions,
      expenses,
      selectedMonth
    );
    const now = new Date().toISOString();
    setLastBackupTime(now);
    setLastBackupISO(now);
    return result;
  };

  const handleRestoreBackup = async (payload: ShopBackupPayload) => {
    if (isCloudSignedIn) {
      for (const p of payload.products) {
        await cloudUpsertProduct(p);
      }
      for (const tx of payload.transactions) {
        await cloudInsertTransaction(tx).catch(() => undefined);
      }
      for (const exp of payload.expenses) {
        await cloudInsertExpense(exp).catch(() => undefined);
      }
      await syncFromCloud();
      return;
    }
    setProducts(payload.products);
    setTransactions(payload.transactions);
    setExpenses(payload.expenses);
    setIsSampleData(false);
  };

  const handleClearAllData = () => {
    setProducts([]);
    setTransactions([]);
    setExpenses([]);
    setIsSampleData(false);
  };

  const handleLoadSampleData = () => {
    const seed = buildSeedData();
    setProducts(seed.products);
    setTransactions(seed.transactions);
    setExpenses(seed.expenses);
    setIsSampleData(true);
  };

  const handleInstallPWA = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const handleUpdateLocalUser = (nextUser: ShopUser) => {
    setUser(nextUser);
    saveLocalUser(nextUser);
  };

  const handleSignOutCloud = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setIsCloudSignedIn(false);
    const local = loadLocalState();
    setProducts(local.products);
    setTransactions(local.transactions);
    setExpenses(local.expenses);
    setIsSampleData(local.isSampleData);
    setUser(loadLocalUser());
  };

  const navItems: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Home', icon: <Home className="h-5 w-5" /> },
    { id: 'insights', label: 'Insights', icon: <BarChart2 className="h-5 w-5" /> },
    { id: 'stock', label: 'Stock', icon: <Package className="h-5 w-5" /> },
    { id: 'ledger', label: 'Ledger', icon: <BookOpen className="h-5 w-5" /> },
    { id: 'settings', label: 'Backup', icon: <Settings className="h-5 w-5" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      {/* Top App Bar */}
      <header className="safe-top sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0f4c81] text-white shadow-xs">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold leading-tight text-slate-900">
                Natraj Electricals
              </h1>
              <p className="text-[11px] font-medium text-slate-500">
                Motors &amp; Submersible Pumps
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              isCloudConfigured && !isCloudSignedIn
                ? setAuthModalOpen(true)
                : setActiveTab('settings')
            }
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold ${
              isCloudSignedIn
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {isCloudSignedIn ? (
              <>
                <Cloud className="h-3.5 w-3.5" />
                Cloud Synced
              </>
            ) : (
              <>
                <CloudOff className="h-3.5 w-3.5" />
                {isCloudConfigured ? 'Sign In' : 'Local Mode'}
              </>
            )}
          </button>
        </div>

        {/* Helpful Sample Mode Banner */}
        {isSampleData && !isCloudSignedIn && (
          <div className="border-t border-blue-100 bg-blue-50/90 px-4 py-1.5 text-center text-[11px] font-medium text-[#0f4c81]">
            Showing sample shop data so you can explore profits &amp; insights.{' '}
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className="font-bold underline"
            >
              Clear &amp; start fresh
            </button>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="mx-auto max-w-2xl px-4 py-4">
        {activeTab === 'home' && (
          <HomeTab
            insights={insights}
            products={products}
            transactions={transactions}
            expenses={expenses}
            stockMap={stockMap}
            enteredBy={user.name}
            onOpenEntry={(mode, productId) =>
              setEntryModal({ open: true, mode, productId })
            }
            onGoToInsights={() => setActiveTab('insights')}
            onGoToLedger={() => setActiveTab('ledger')}
            onSaveTransaction={handleSaveTransaction}
            onSaveExpense={handleSaveExpense}
          />
        )}

        {activeTab === 'insights' && (
          <InsightsTab
            insights={insights}
            selectedMonth={selectedMonth}
            availableMonths={availableMonths}
            onChangeMonth={setSelectedMonth}
            onExportExcel={handleExportExcel}
            exporting={exportingExcel}
          />
        )}

        {activeTab === 'stock' && (
          <StockTab
            products={products}
            stockMap={stockMap}
            onOpenEntry={(mode, productId) =>
              setEntryModal({ open: true, mode, productId })
            }
          />
        )}

        {activeTab === 'ledger' && (
          <LedgerTab
            transactions={transactions}
            expenses={expenses}
            selectedMonth={selectedMonth}
            availableMonths={availableMonths}
            userRole={user.role}
            onChangeMonth={setSelectedMonth}
            onDeleteTransaction={handleDeleteTransaction}
            onDeleteExpense={handleDeleteExpense}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsTab
            user={user}
            isCloudSignedIn={isCloudSignedIn}
            isSampleData={isSampleData}
            lastBackupISO={lastBackupISO}
            canInstallPWA={Boolean(installPrompt)}
            onInstallPWA={handleInstallPWA}
            onUpdateLocalUser={handleUpdateLocalUser}
            onOpenAuth={() => setAuthModalOpen(true)}
            onSignOutCloud={handleSignOutCloud}
            onExportExcel={handleExportExcel}
            onDownloadJson={handleDownloadJson}
            onBackupGoogleDrive={handleBackupGoogleDrive}
            onRestoreBackup={handleRestoreBackup}
            onClearAllData={handleClearAllData}
            onLoadSampleData={handleLoadSampleData}
          />
        )}
      </main>

      {/* Native-Style Bottom Tab Navigation */}
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto grid max-w-2xl grid-cols-5">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-bold transition ${
                  active ? 'text-[#0f4c81]' : 'text-slate-400'
                }`}
              >
                <span
                  className={`flex h-7 w-11 items-center justify-center rounded-full transition ${
                    active ? 'bg-blue-100/80 text-[#0f4c81]' : ''
                  }`}
                >
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Guided Entry Modal */}
      {entryModal.open && (
        <EntryModal
          open={entryModal.open}
          initialMode={entryModal.mode}
          initialProductId={entryModal.productId}
          products={products}
          stockMap={stockMap}
          enteredBy={user.name}
          onClose={() => setEntryModal((prev) => ({ ...prev, open: false }))}
          onSaveTransaction={handleSaveTransaction}
          onSaveExpense={handleSaveExpense}
        />
      )}

      {/* Team Cloud Auth Modal */}
      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={() => void syncFromCloud()}
      />
    </div>
  );
}

export default App;
