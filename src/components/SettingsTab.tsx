import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudUpload,
  Download,
  FileSpreadsheet,
  HardDrive,
  LogIn,
  LogOut,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import type { ShopBackupPayload, ShopUser } from '../types';
import { isGoogleDriveConfigured, parseBackupJson } from '../lib/backup';
import { isCloudConfigured } from '../lib/supabase';

interface SettingsTabProps {
  user: ShopUser;
  isCloudSignedIn: boolean;
  isSampleData: boolean;
  lastBackupISO: string | null;
  canInstallPWA: boolean;
  onInstallPWA: () => Promise<void>;
  onUpdateLocalUser: (user: ShopUser) => void;
  onOpenAuth: () => void;
  onSignOutCloud: () => Promise<void>;
  onExportExcel: () => Promise<void>;
  onDownloadJson: () => void;
  onBackupGoogleDrive: () => Promise<{ excelFile: string; jsonFile: string }>;
  onRestoreBackup: (payload: ShopBackupPayload) => Promise<void>;
  onClearAllData: () => void;
  onLoadSampleData: () => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  user,
  isCloudSignedIn,
  isSampleData,
  lastBackupISO,
  canInstallPWA,
  onInstallPWA,
  onUpdateLocalUser,
  onOpenAuth,
  onSignOutCloud,
  onExportExcel,
  onDownloadJson,
  onBackupGoogleDrive,
  onRestoreBackup,
  onClearAllData,
  onLoadSampleData,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [staffNameInput, setStaffNameInput] = useState(user.name);
  const [busy, setBusy] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const handleDriveBackup = async () => {
    setBusy('drive');
    setStatusMsg(null);
    try {
      const res = await onBackupGoogleDrive();
      setStatusMsg({
        type: 'ok',
        text: `Backed up to Google Drive ("Natraj Electricals Backups"): ${res.excelFile}`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Google Drive backup failed.',
      });
    } finally {
      setBusy('');
    }
  };

  const handleExcelDownload = async () => {
    setBusy('excel');
    setStatusMsg(null);
    try {
      await onExportExcel();
      setStatusMsg({
        type: 'ok',
        text: 'Excel report downloaded! You can open it in Google Sheets or upload to Drive.',
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Excel export failed.',
      });
    } finally {
      setBusy('');
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy('restore');
    setStatusMsg(null);
    try {
      const text = await file.text();
      const payload = parseBackupJson(text);
      const ok = window.confirm(
        `Restore ${payload.products.length} motors, ${payload.transactions.length} transactions, and ${payload.expenses.length} expenses from backup?`
      );
      if (ok) {
        await onRestoreBackup(payload);
        setStatusMsg({
          type: 'ok',
          text: `Restored backup (${payload.products.length} motors, ${payload.transactions.length} entries).`,
        });
      }
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Invalid backup file.',
      });
    } finally {
      setBusy('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-4">
      {statusMsg && (
        <div
          className={`flex items-start gap-2 rounded-2xl border p-3.5 text-xs font-semibold ${
            statusMsg.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* 1. Google Drive & Zero Data Loss Backup */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <CloudUpload className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Google Drive & Data Backup
              </h3>
              <p className="text-xs text-slate-500">
                Keep a permanent copy so your shop records are never lost
              </p>
            </div>
          </div>
        </div>

        {lastBackupISO && (
          <p className="mt-2.5 rounded-lg bg-slate-50 px-3 py-1.5 text-[11px] font-medium text-slate-600">
            Last backup:{' '}
            <strong>{new Date(lastBackupISO).toLocaleString('en-IN')}</strong>
          </p>
        )}

        <div className="mt-3 space-y-2.5">
          <button
            type="button"
            disabled={busy === 'drive'}
            onClick={handleDriveBackup}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f4c81] py-3 text-sm font-bold text-white shadow-xs active:bg-[#0c3d68] disabled:opacity-50"
          >
            <HardDrive className="h-4 w-4" />
            {busy === 'drive'
              ? 'Uploading to Google Drive...'
              : '1-Tap Backup to Google Drive'}
          </button>

          {!isGoogleDriveConfigured && (
            <p className="text-[11px] text-slate-500">
              To enable direct 1-tap Drive upload, add{' '}
              <code className="rounded bg-slate-100 px-1">VITE_GOOGLE_CLIENT_ID</code>{' '}
              in <code className="rounded bg-slate-100 px-1">.env</code> (steps in
              README). Until then, use Download Excel or Full Backup below and save
              straight to Drive!
            </p>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy === 'excel'}
              onClick={handleExcelDownload}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 py-2.5 text-xs font-bold text-emerald-800 active:bg-emerald-100"
            >
              <FileSpreadsheet className="h-4 w-4" />
              {busy === 'excel' ? 'Building...' : 'Download Excel (.xlsx)'}
            </button>

            <button
              type="button"
              onClick={onDownloadJson}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-bold text-slate-700 active:bg-slate-50"
            >
              <Download className="h-4 w-4" />
              Full Backup (.json)
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleRestoreFile}
            className="hidden"
          />
          <button
            type="button"
            disabled={busy === 'restore'}
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 py-2.5 text-xs font-semibold text-slate-600 active:bg-slate-50"
          >
            <Upload className="h-4 w-4" />
            Restore from Backup File (.json)
          </button>
        </div>
      </div>

      {/* 2. Multi-User Cloud Sync (Up to 10 Staff on Android & iOS) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-[#0f4c81]">
            <Cloud className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Multi-User Cloud Sync (Max 10 Staff)
            </h3>
            <p className="text-xs text-slate-500">
              {isCloudConfigured
                ? isCloudSignedIn
                  ? `Connected as ${user.name} (${user.role})`
                  : 'Cloud ready — sign in to sync across phones'
                : 'Currently in Instant Local Mode on this device'}
            </p>
          </div>
        </div>

        {isCloudConfigured ? (
          <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-50 p-3">
            <div className="flex items-center gap-2 text-xs">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <div>
                <p className="font-bold text-slate-900">
                  {isCloudSignedIn ? user.email : 'Not signed in'}
                </p>
                <p className="text-slate-500">
                  Role: <strong className="uppercase">{user.role}</strong>
                </p>
              </div>
            </div>
            {isCloudSignedIn ? (
              <button
                type="button"
                onClick={onSignOutCloud}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0f4c81] px-3 py-1.5 text-xs font-bold text-white"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </button>
            )}
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="rounded-xl bg-blue-50/70 p-3 text-xs text-slate-700">
              <p className="font-bold text-[#0f4c81]">
                How to sync across up to 10 Android & iOS phones:
              </p>
              <p className="mt-1 leading-relaxed">
                Create a free Supabase project, paste{' '}
                <code className="rounded bg-white px-1">supabase/schema.sql</code>{' '}
                once, and add your URL &amp; Key to{' '}
                <code className="rounded bg-white px-1">.env</code>. All 10 users
                will share live stock, sales, and role security immediately.
              </p>
            </div>

            {/* Staff Name & Role for Local Mode */}
            <div className="space-y-2 rounded-xl border border-slate-200 p-3">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <UserCheck className="h-3.5 w-3.5 text-[#0f4c81]" />
                Your Name on Entries (Local Mode)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={staffNameInput}
                  onChange={(e) => setStaffNameInput(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  placeholder="e.g. Owner or Raju"
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = staffNameInput.trim() || 'Owner';
                    onUpdateLocalUser({ ...user, name: clean });
                    setStatusMsg({
                      type: 'ok',
                      text: `Entries will now be tagged with "${clean}".`,
                    });
                  }}
                  className="rounded-xl bg-slate-900 px-3.5 text-xs font-bold text-white"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. Install on Android & iOS */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <Smartphone className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Install on Android & iPhone
            </h3>
            <p className="text-xs text-slate-500">
              Opens full-screen from your home screen like a native app
            </p>
          </div>
        </div>

        {canInstallPWA ? (
          <button
            type="button"
            onClick={onInstallPWA}
            className="mt-3 w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-xs"
          >
            Install Natraj Electricals App
          </button>
        ) : (
          <div className="mt-3 space-y-1.5 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
            <p>
              <strong>Android (Chrome):</strong> Tap the <strong>⋮</strong> menu →{' '}
              <strong>Add to Home screen</strong> / <strong>Install app</strong>.
            </p>
            <p>
              <strong>iPhone / iPad (Safari):</strong> Tap the{' '}
              <strong>Share</strong> icon (square with ↑) →{' '}
              <strong>Add to Home Screen</strong>.
            </p>
          </div>
        )}
      </div>

      {/* 4. Sample Data vs Clean Start */}
      {!isCloudSignedIn && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900">Start Fresh</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {isSampleData
              ? 'You are currently viewing realistic sample motors & sales for Natraj Electricals. Clear them anytime to enter your real shop ledger.'
              : 'Clear device data or load sample motors to demonstrate the app to staff.'}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    'Clear all entries on this device and start with an empty shop ledger?'
                  )
                ) {
                  onClearAllData();
                  setStatusMsg({
                    type: 'ok',
                    text: 'Cleared! Ready for your real Natraj Electricals entries.',
                  });
                }
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 py-2.5 text-xs font-bold text-rose-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear & Start Fresh
            </button>
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    'Load realistic sample motors, sales, and expenses to explore reports?'
                  )
                ) {
                  onLoadSampleData();
                  setStatusMsg({
                    type: 'ok',
                    text: 'Sample Natraj Electricals data loaded.',
                  });
                }
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-bold text-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Load Sample Data
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
